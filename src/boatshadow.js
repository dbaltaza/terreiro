// The shadow of a boat on the water. Her picture is taken apart: the hull, low and broad, throws a short dark
// shadow hugging her side; what rises from it (sails, masts, funnels, a liner's decks) lies in the plane of her
// length and falls away from her along the way the sun sends it, lighter the further it goes, shaken row by row
// by the ripples, and broken where the crests catch the light. Only the water takes it.
import { TW, TH, hash } from "./iso.js";
import { W, M, R, NX, NY, matAt, groundH, WATER_Z, version } from "./world.js";

// The way a shadow runs on the screen, in pixels for each pixel of height.
export const shadowRun = (sun) => [(TW * (-sun.dx - sun.dy)) / sun.rise, (TH * (-sun.dx + sun.dy)) / sun.rise];
// How high a point of her picture stands: `up` pixels above her middle, `u` pixels along the screen from it, on
// a ship whose length goes `slope` pixels down the screen for each pixel across.
export const heightOf = (u, up, slope) => up + slope * u;
// The hull's height, from how many pixels of her picture stand at each height from the water up: the low broad
// part of her, until the width falls away. (`limit`: a sailing ship's hull is never taller than that.)
export function hullTop(counts, limit) {
  if (!counts.length) return 0;
  const enough = 0.55 * Math.max(...counts);
  let h = 0;
  while (h < counts.length && counts[h] >= enough) h++;
  return Math.min(h, limit);
}
// In her picture the hull and the deck seen from above make one broad band, but the deck is no height at all:
// `band` is how far up the picture that goes (never further than her side, `F` pixels, and her half-beam `B` in
// tiles, as seen on the screen), `fb` the height of her side, the only part of it that throws a shadow.
export function hullBand(counts, F, B) {
  const band = hullTop(counts, Math.floor(F + 16 * B + 1));
  return { band, fb: Math.min(band, F) };
}
// Where a row of the rig `h` pixels up lands on the water, as a transform from her picture's columns and the
// row's depth. (Sails belly and have some breadth: with the sun straight along her, still a sliver of shadow.)
const SLIVER = 0.3;
export function rigStrip(h, run, slope) {
  const area = run[1] - slope * run[0];
  const d = Math.abs(area) >= SLIVER ? run[1] : run[1] + (area < 0 ? -1 : 1) * (SLIVER - Math.abs(area));
  return { a: 1, b: slope, c: run[0], d, x: run[0] * h, y: run[1] * h };
}
// How long a shadow is allowed, per pixel of what throws it: the lowest sun would send it right across the river.
export function runLimit(run, tall) {
  const most = Math.max(2.6, 40 / Math.max(1, tall)),
    len = Math.hypot(...run);
  return len <= most ? run : [(run[0] * most) / len, (run[1] * most) / len];
}

// ---- her picture, taken apart, once for each picture ----
const anatomies = new WeakMap();
function anatomy(d) {
  let forPic = anatomies.get(d.canvas);
  if (!forPic) anatomies.set(d.canvas, (forPic = new Map()));
  const key = `${d.flip ? 1 : 0}|${d.axis}|${d.clipH ?? ""}|${d.w}`;
  let a = forPic.get(key);
  if (a) return a;
  const w = d.w,
    h = Math.min(d.h, d.clipH ?? d.h),
    pic = new OffscreenCanvas(w, h),
    g = pic.getContext("2d", { willReadFrequently: true });
  if (d.flip) g.setTransform(-1, 0, 0, 1, w, 0);
  g.drawImage(d.canvas, 0, 0, w, h, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data;
  const [ax, ay] = d.water;
  const hAt = (i, j) => Math.round(heightOf(i - ax, ay - j, d.axis));
  const counts = [];
  let tallest = 0;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (px[(j * w + i) * 4 + 3] < 128) continue;
      const v = hAt(i, j);
      if (v < 0) continue;
      counts[v] = (counts[v] || 0) + 1;
      if (v > tallest) tallest = v;
    }
  for (let v = 0; v <= tallest; v++) counts[v] ||= 0;
  const { fb, band } = hullBand(counts, d.side?.[0] ?? 8, d.side?.[1] ?? 0.7);
  const solid = (i, j) => i >= 0 && j >= 0 && i < w && j < h && px[(j * w + i) * 4 + 3] >= 128 && hAt(i, j) <= band;
  // the hull's footprint on the water: its outline, less the height of its side seen above the waterline
  const foot = new OffscreenCanvas(w, h),
    fg = foot.getContext("2d"),
    fi = fg.createImageData(w, h);
  // (the rig's rows begin at her side's height, not at the top of the band of hull and deck: a mast stands on
  // the deck, and its shadow must run on unbroken from the hull's)
  const rows = Math.max(1, tallest - fb),
    rig = new OffscreenCanvas(w, rows),
    rg = rig.getContext("2d"),
    ri = rg.createImageData(w, rows);
  const white = (img, n) => img.data.set([255, 255, 255, 255], n * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (px[(j * w + i) * 4 + 3] < 128) continue;
      const v = hAt(i, j);
      if (v <= band) {
        if (solid(i, j - fb)) white(fi, j * w + i);
      } else {
        white(ri, (tallest - v) * w + i); // (row by row of height, her lean along the screen taken out)
        if (v <= band + 2) for (let f = fb + 1; f <= band; f++) white(ri, (tallest - f) * w + i); // what stands there goes down to the deck
      }
    }
  fg.putImageData(fi, 0, 0);
  rg.putImageData(ri, 0, 0);
  a = { foot, rig, fb, band, tallest, ax, ay, w, h };
  forPic.set(key, a);
  return a;
}

// ---- where the water is, as a picture, to cut the shadow by ----
let waterMask = null,
  waterV = -1,
  waterAt = -99;
// Water lies 8 pixels below the ground: a pier or a step stands in front of what lies just behind it on the screen, up
// to half a tile off. That part of the water cannot be seen, and is not in the picture.
export function hiddenWater(x, y) {
  for (let d = 0.125; d <= 0.5; d += 0.125) if (groundH(x + d, y - d) >= WATER_Z + 16 * d) return true;
  return false;
}
export function maskOfWater(now) {
  if (waterMask && (waterV === version.mat || now - waterAt < 3)) return waterMask;
  waterV = version.mat;
  waterAt = now;
  waterMask ||= new OffscreenCanvas(NX, NY);
  waterMask.stamp = (waterMask.stamp || 0) + 1;
  const g = waterMask.getContext("2d"),
    img = g.createImageData(NX, NY);
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const x = W.x0 + (i + 0.5) / R,
        y = W.y0 + (j + 0.5) / R;
      if (matAt(x, y) === M.WATER && !hiddenWater(x, y)) img.data[(j * NX + i) * 4 + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  return waterMask;
}
// Cuts what is on `g`, whose corner lies at (wx0, wy0) on the screen, to the water.
export function cutToWater(g, wx0, wy0, now) {
  g.globalCompositeOperation = "destination-in";
  g.globalAlpha = 1;
  g.setTransform(TW / R, TH / R, TW / R, -TH / R, TW * (W.x0 + W.y0) - wx0, TH * (W.x0 - W.y0) - WATER_Z - wy0);
  g.drawImage(maskOfWater(now), 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
}

// ---- her shadow ----
// The box it all lands in, relative to where she meets the water.
function boxOf(a, run, axis) {
  const pts = [];
  for (const [i, j] of [[0, 0], [a.w, 0], [0, a.h], [a.w, a.h]]) pts.push([i - a.ax, j - a.ay], [i - a.ax + run[0] * a.fb, j - a.ay + run[1] * a.fb]);
  for (const i of [0, a.w])
    for (const h of [a.fb, a.tallest]) {
      const u = i - a.ax;
      pts.push([u + run[0] * h, axis * u + run[1] * h]);
    }
  const x0 = Math.floor(Math.min(...pts.map((p) => p[0]))) - 6,
    y0 = Math.floor(Math.min(...pts.map((p) => p[1]))) - 6;
  return { x0, y0, w: Math.ceil(Math.max(...pts.map((p) => p[0]))) + 6 - x0, h: Math.ceil(Math.max(...pts.map((p) => p[1]))) + 6 - y0 };
}
// What stands above the hull, its shape whole, shaken by the ripples more the further it falls (`t`: the moment;
// none, still), then thinned: the further from her, the more the water's own light fills it in. (Laid down at full
// strength and thinned afterwards: rows at part strength would overlap in stripes.) `RIG_LEFT`: how much of it is left
// close to her and far off. It is a faint thing, not a stain: her hull's shadow is what holds her to the water.
export const RIG_LEFT = [0.35, 0.1];
function layRig(g, a, run, axis, box, t, phase) {
  const len = Math.hypot(...run);
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  for (let h = a.fb + 1; h <= a.tallest; h++) {
    const s = rigStrip(h, run, axis);
    let wob = 0;
    if (t !== null) {
      const amp = Math.min(1.5, (h * len) / 40);
      wob = Math.round(Math.sin(h * 0.16 + t * 1.1 + phase) * amp + Math.sin(h * 0.05 - t * 0.6) * amp);
    }
    g.setTransform(s.a, s.b, s.c, s.d, s.x - box.x0 + wob, s.y - box.y0);
    g.drawImage(a.rig, 0, a.tallest - h, a.w, 1, -a.ax, 0, a.w, 1);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "destination-out";
  const fade = g.createRadialGradient(-box.x0, -box.y0, 0, -box.x0, -box.y0, Math.max(40, a.tallest * len));
  fade.addColorStop(0, `rgba(0,0,0,${1 - RIG_LEFT[0]})`);
  fade.addColorStop(1, `rgba(0,0,0,${1 - RIG_LEFT[1]})`);
  g.fillStyle = fade;
  g.fillRect(0, 0, box.w, box.h);
}
// The crests of the ripples catch the light and break it up, drifting with the water, more of them further off.
function layCrests(g, box, wx0, wy0, t) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "destination-out";
  g.globalAlpha = 0.6;
  g.fillStyle = "#000";
  const tick = Math.floor(t * 0.7);
  for (let y = 0; y < box.h; y++) {
    const wy = wy0 + y;
    if (((wy % 4) + 4) % 4) continue;
    const drift = Math.floor(t * 2.2) + wy * 5;
    for (let x = -(((wx0 + drift) % 9) + 9) % 9; x < box.w; x += 9) {
      const cell = Math.floor((wx0 + x + drift) / 9);
      if (hash(cell, wy, tick) > 0.05 + Math.min(0.2, Math.hypot(x + box.x0, y + box.y0) / 400)) continue;
      g.fillRect(x, y, 3 + (cell & 3), 1);
    }
  }
}
// The hull's own: dark and close, its footprint swept along the run by the height of its side.
function layHull(g, a, run, box) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 0.65;
  const steps = Math.min(30, Math.ceil(a.fb * Math.hypot(...run)));
  for (let k = 0; k <= steps; k++) {
    const f = steps ? (k / steps) * a.fb : 0;
    g.drawImage(a.foot, Math.round(run[0] * f - a.ax - box.x0), Math.round(run[1] * f - a.ay - box.y0));
  }
}
// In the colour of the hour, deep in the water.
function tintIt(g, box, tint) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.globalAlpha = 1;
  g.fillStyle = `rgb(${Math.round(tint[0] * 0.55)},${Math.round(tint[1] * 0.66)},${Math.round(tint[2] * 0.78)})`;
  g.fillRect(0, 0, box.w, box.h);
}
// Does any of the box lie off the water? (Most of the time none of it does, and the cutting can be spared.)
export function offWater(wx0, wy0, box) {
  const nx = Math.ceil(box.w / 24),
    ny = Math.ceil(box.h / 24);
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const A = (wx0 + (i / nx) * box.w) / TW,
        B = (wy0 + (j / ny) * box.h + WATER_Z) / TH;
      if (matAt((A + B) / 2, (A - B) / 2) !== M.WATER) return true;
    }
  return false;
}
export function canvasFor(slot, w, h) {
  if (!slot.g || slot.g.canvas.width < w || slot.g.canvas.height < h) {
    slot.g = new OffscreenCanvas(Math.max(w, slot.g?.canvas.width || 0, 64), Math.max(h, slot.g?.canvas.height || 0, 64)).getContext("2d");
    slot.g.imageSmoothingEnabled = false;
  }
  return slot.g;
}
const scratch = {};
// Seen from afar: her shadow standing still, worked out once for each way the sun stands, shared by all alike.
function stillShape(a, run, axis, tint) {
  // (the sun moves on by small steps: from this far off, one in a good while is enough)
  run = [Math.round(run[0] * 8) / 8, Math.round(run[1] * 8) / 8];
  const key = `${run},${axis},${tint.map((v) => v >> 3)}`;
  if (a.still?.key === key) return a.still;
  const box = boxOf(a, run, axis);
  const g = canvasFor((a.stillSlot ||= {}), box.w, box.h);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  layRig(g, a, run, axis, box, null, 0);
  layHull(g, a, run, box);
  tintIt(g, box, tint);
  return (a.still = { key, box, canvas: g.canvas });
}
export function drawBoatShadow(ctx, d, sun, t, view, base) {
  const a = anatomy(d);
  const [fx, fy] = d.foot,
    run = runLimit(shadowRun(sun), a.tallest),
    near = view.s >= 1.5;
  let box, pic;
  if (near) box = boxOf(a, run, d.axis);
  else {
    const still = stillShape(a, run, d.axis, sun.tint);
    box = still.box;
    pic = still.canvas;
  }
  const wx0 = fx + box.x0,
    wy0 = fy + box.y0;
  if (wx0 > view.x1 || wx0 + box.w < view.x0 || wy0 > view.y1 || wy0 + box.h < view.y0) return;
  const cut = offWater(wx0, wy0, box);
  if (near || cut) {
    const g = canvasFor(scratch, box.w, box.h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.clearRect(0, 0, box.w, box.h);
    if (near) {
      layRig(g, a, run, d.axis, box, t, (d.boat?.phase ?? 0) * 3);
      layCrests(g, box, wx0, wy0, t);
      layHull(g, a, run, box);
    } else g.drawImage(pic, 0, 0, box.w, box.h, 0, 0, box.w, box.h);
    if (cut) {
      cutToWater(g, wx0, wy0, t); // only on the water
    }
    if (near) tintIt(g, box, sun.tint);
    pic = g.canvas;
  }
  ctx.setTransform(base);
  ctx.globalAlpha = sun.strength;
  ctx.drawImage(pic, 0, 0, box.w, box.h, wx0, wy0, box.w, box.h);
}
