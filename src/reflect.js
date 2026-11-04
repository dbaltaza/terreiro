// The river's own light: what it mirrors and what it does with the sun. A boat lies upside down under herself, squashed
// to half her height, her rows shaken by the ripples. The sun, when it is low, lays a path of gold along the river, and
// at evening the whole of it takes the light. Drawn on the water under everything, before the tint of the hour.
import { TW, TH } from "./iso.js";
import { W, M, R, matAt, WATER_Z, version } from "./world.js";
import { maskOfWater, offWater, canvasFor, cutToWater } from "./boatshadow.js";
import { darkness } from "./time.js";

// ---- the sun on the water, by the hour ----
export const PIVOT = [76, -18]; // the middle of the river off the square: the sun's path goes through here
const PATH_HALF = 9; // half its breadth, in tiles
const PATH_SOFT = 2; // over how many tiles of that it thins out
const between = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));
// How golden the hour is: 0 by day and by night, 1 from 7 to 8 and from 17 to 19.
export const goldenHour = (h) => Math.max(Math.min(between(6.5, 7, h), 1 - between(8, 8.5, h)), Math.min(between(16.5, 17, h), 1 - between(19.2, 19.7, h)));
const plainGlints = (h) => 1 - 0.7 * darkness(h);
// How much of the river's whole store of glints shows at a point of it: 1 is as many as ever. Four times that in the
// band along the sun when the sun is low, a third of it at night.
export function glintWeight(h, x, y, sun) {
  const base = plainGlints(h),
    gold = goldenHour(h);
  if (!gold) return base;
  const n = Math.hypot(sun.dx, sun.dy) || 1,
    off = Math.abs((x - PIVOT[0]) * sun.dy - (y - PIVOT[1]) * sun.dx) / n;
  const inBand = 1 - between(PATH_HALF - PATH_SOFT, PATH_HALF + PATH_SOFT, off);
  return base + (4 - base) * gold * inBand;
}
// The most any point of the river can have at this hour.
export const glintsMost = (h) => plainGlints(h) + (4 - plainGlints(h)) * goldenHour(h);
// How much the evening adds to the water, over the whole of it: at its most about half past six.
export const waterGlow = (h) => Math.min(between(16.8, 18.3, h), 1 - between(18.7, 20.1, h));

// (Redder than the sky's own colour, which the tint then has the green of the water turn to sage: it wants more red than
// that to go gold.)
const GLOW = [255, 136, 64];
const GLOW_ALL = 0.22, // the river as a whole, at its most
  GLOW_PATH = 0.44; // and along the sun's path
let glowLayer = null,
  glowKey = "";
function glowOf(sun, now) {
  const mask = maskOfWater(now),
    key = `${mask.stamp}|${Math.round(Math.atan2(sun.dy, sun.dx) * 40)}`;
  if (key === glowKey) return glowLayer;
  glowKey = key;
  glowLayer ||= new OffscreenCanvas(mask.width, mask.height);
  const g = glowLayer.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "copy";
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = "source-in";
  // across the path, soft: the river's own light at the sides, the path's down the middle
  const n = Math.hypot(sun.dx, sun.dy) || 1,
    ax = (-sun.dy / n) * R * (PATH_HALF + PATH_SOFT),
    ay = (sun.dx / n) * R * (PATH_HALF + PATH_SOFT),
    cx = (PIVOT[0] - W.x0) * R,
    cy = (PIVOT[1] - W.y0) * R,
    grad = g.createLinearGradient(cx - ax, cy - ay, cx + ax, cy + ay),
    side = `rgba(${GLOW},${GLOW_ALL / GLOW_PATH})`;
  grad.addColorStop(0, side);
  grad.addColorStop(0.5, `rgb(${GLOW})`);
  grad.addColorStop(1, side);
  g.fillStyle = grad;
  g.fillRect(0, 0, mask.width, mask.height);
  return glowLayer;
}
// The way from the water's picture, a cell to a tile's fourth, to the screen.
const waterPlane = (ctx) => ctx.transform(TW / R, TH / R, TW / R, -TH / R, TW * (W.x0 + W.y0), TH * (W.x0 - W.y0) - WATER_Z);
export function drawRiverLight(ctx, h, sun, now) {
  const k = waterGlow(h);
  if (!k) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = k * GLOW_PATH;
  waterPlane(ctx);
  ctx.drawImage(glowOf(sun, now), 0, 0);
  ctx.restore();
}

// At night the water goes down further than the land, and its blue with it: the tint alone would leave it the most
// saturated thing on the screen.
const NIGHT_WATER = "rgb(214,214,184)";
let nightLayer = null,
  nightStamp = -1;
export function drawRiverDark(ctx, dark, now) {
  if (!dark) return;
  const mask = maskOfWater(now);
  if (nightStamp !== mask.stamp) {
    nightStamp = mask.stamp;
    nightLayer ||= new OffscreenCanvas(mask.width, mask.height);
    const g = nightLayer.getContext("2d");
    g.globalCompositeOperation = "copy";
    g.drawImage(mask, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = NIGHT_WATER;
    g.fillRect(0, 0, mask.width, mask.height);
  }
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = dark;
  waterPlane(ctx);
  ctx.drawImage(nightLayer, 0, 0);
  ctx.restore();
}

// ---- a boat, upside down ----
// Where a row `j` of her picture lands, for a waterline at row `line`: every other row dropped, and what lies below the
// waterline not there at all (-1).
export const mirrored = (line, j) => {
  const up = line - j;
  return up < 0 || up % 2 ? -1 : line + up / 2;
};
// How far the ripples shift a row of the reflection, in pairs of rows.
export const rowShift = (row, t, phase = 0) => Math.round(Math.sin((row & ~1) * 0.7 + t * 2 + phase));

const ALPHA = 0.3; // how strongly the water mirrors her
const FADE_TO = 0.55; // of that, what is left at the top of her masts: the further from her, the more broken the image
const reflections = new WeakMap();
// Her picture, turned over and laid on the water: a bitmap of the picture's width (a bitmap costs less to draw than a
// canvas, and this one is drawn every frame), with `top`, the row of her picture where its first row lies. Each column turns about where that column meets the water: the lowest of her hull there,
// or the line of her keel where only spars or sails stand over the water. So she sits in it from bow to stern, on a
// slant as she lies. (Once for each picture and the way it is turned.)
export function reflectionOf(d) {
  let forPic = reflections.get(d.canvas);
  if (!forPic) reflections.set(d.canvas, (forPic = new Map()));
  const key = `${d.flip ? 1 : 0}|${d.axis}|${d.clipH ?? ""}|${d.w}`;
  let c = forPic.get(key);
  if (c) return c;
  const w = d.w,
    h = Math.min(d.h, d.clipH ?? d.h),
    pic = new OffscreenCanvas(w, h),
    g = pic.getContext("2d", { willReadFrequently: true });
  if (d.flip) g.setTransform(-1, 0, 0, 1, w, 0);
  g.drawImage(d.canvas, 0, 0, w, h, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data,
    [ax, ay] = d.water,
    lines = new Int32Array(w);
  let top = Infinity,
    bottom = -Infinity,
    highest = 1;
  for (let i = 0; i < w; i++) {
    const keel = Math.round(ay + d.axis * (i - ax));
    let low = -1;
    for (let j = h - 1; j >= 0 && low < 0; j--) if (px[(j * w + i) * 4 + 3] >= 128) low = j;
    lines[i] = low < 0 ? -1 : Math.max(low, Math.min(h - 1, keel));
    if (low < 0) continue;
    for (let j = 0; j < h; j++) {
      if (px[(j * w + i) * 4 + 3] < 128) continue;
      const to = mirrored(lines[i], j);
      if (to < 0) continue;
      if (to < top) top = to;
      if (to > bottom) bottom = to;
      if (lines[i] - j > highest) highest = lines[i] - j;
    }
  }
  if (top > bottom) (top = 0), (bottom = 0);
  const flat = new OffscreenCanvas(w, bottom - top + 1),
    o = flat.getContext("2d"),
    img = o.createImageData(w, flat.height);
  for (let i = 0; i < w; i++) {
    if (lines[i] < 0) continue;
    for (let j = 0; j < h; j++) {
      const n = (j * w + i) * 4;
      if (px[n + 3] < 128) continue;
      const to = mirrored(lines[i], j);
      if (to < 0) continue;
      const m = ((to - top) * w + i) * 4;
      img.data[m] = px[n];
      img.data[m + 1] = px[n + 1];
      img.data[m + 2] = px[n + 2];
      img.data[m + 3] = 255 * (1 - ((1 - FADE_TO) * (lines[i] - j)) / highest);
    }
  }
  o.putImageData(img, 0, 0);
  c = flat.transferToImageBitmap();
  c.top = top;
  forPic.set(key, c);
  return c;
}
const scratch = {};
// Lays a picture of rows on `g`, the rows shaken in pairs.
function layRows(g, c, x, y, t, phase) {
  for (let r = 0; r < c.height; r += 2) g.drawImage(c, 0, r, c.width, 2, x + rowShift(r, t, phase), y + r, c.width, 2);
}
// `still`, from afar: the picture as it is, for the ripples would not show and a boat costs one drawing.
function drawMirror(ctx, c, x, y, still, t, phase, alpha, now) {
  const box = { x0: -1, y0: 0, w: c.width + 2, h: c.height };
  ctx.globalAlpha = alpha;
  if (!offWater(x - 1, y, box)) {
    if (still) ctx.drawImage(c, x, y);
    else layRows(ctx, c, x, y, t, phase);
    return;
  }
  // only on the water
  const g = canvasFor(scratch, box.w, box.h);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  g.clearRect(0, 0, box.w, box.h);
  if (still) g.drawImage(c, 1, 0);
  else layRows(g, c, 1, 0, t, phase);
  cutToWater(g, x - 1, y, now);
  ctx.drawImage(g.canvas, 0, 0, box.w, box.h, x - 1, y, box.w, box.h);
}
export function drawBoatReflection(ctx, d, t, view) {
  const c = reflectionOf(d),
    x = d.sx,
    y = d.sy + c.top;
  if (x > view.x1 || x + c.width < view.x0 || y > view.y1 || y + c.height < view.y0) return;
  drawMirror(ctx, c, x, y, view.s < 1.5, t, (d.boat?.phase ?? 0) * 3, ALPHA * (1 - 0.4 * darkness()), t);
}

// ---- the two towers ----
// A tower stands 4 tiles back from the quay's edge, and the eye sees the water at a slant: only the top of it, above about
// 56 pixels, reaches the water at all. A point of it at height z lies mirrored 2z + 16 pixels straight below where it is
// drawn: the true place, for squashed as the boats are the roof falls short of the water and makes a band along the
// wall, which reads as a stain. It thins out away from the quay, so it has no hard far edge, and lies only on the water.
// (One bitmap for each, made when the tower is drawn anew, and cut again when the quay changes. Not a tower in its cage:
// timber and sky make no image worth the name.)
const TOWER_ALPHA = 0.2,
  TOWER_REACH = 56; // over how many pixels from the water's edge it has thinned out
const towers = new Map();
export function mirrorTower(id, parts, caged) {
  towers.get(id)?.canvas?.close();
  towers.delete(id);
  if (caged) return;
  const pics = parts.map((p) => {
    const w = p.bmp.width,
      h = p.bmp.height,
      c = new OffscreenCanvas(w, h),
      g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(p.bmp, 0, 0);
    return { sx: p.sx, sy: p.sy, w, h, px: g.getImageData(0, 0, w, h).data, zs: p.zs.slice() };
  });
  towers.set(id, { pics, canvas: null, matV: -1, x: 0, y: 0 });
}
const seesWater = (sx, sy) => {
  const A = sx / TW,
    B = (sy + WATER_Z) / TH;
  return matAt((A + B) / 2, (A - B) / 2) === M.WATER;
};
function bakeTower(t) {
  t.matV = version.mat;
  const x0 = Math.min(...t.pics.map((p) => p.sx)),
    x1 = Math.max(...t.pics.map((p) => p.sx + p.w)),
    y0 = Math.min(...t.pics.map((p) => p.sy)),
    y1 = Math.max(...t.pics.map((p) => p.sy + p.h));
  // where the water begins in each column, below the tower
  const starts = new Int32Array(x1 - x0).fill(-1);
  for (let i = 0; i < starts.length; i++)
    for (let y = y0; y < y1 + 200; y++)
      if (seesWater(x0 + i + 0.5, y + 0.5)) {
        starts[i] = y;
        break;
      }
  const dots = [];
  let top = Infinity,
    bottom = -Infinity;
  for (const p of t.pics)
    for (let j = 0; j < p.h; j++)
      for (let i = 0; i < p.w; i++) {
        const n = j * p.w + i,
          z = p.zs[n];
        if (z < 0 || p.px[n * 4 + 3] < 128) continue;
        const col = p.sx + i - x0,
          start = starts[col];
        if (start < 0) continue;
        const under = p.sy + j + 2 * z + 16 - start; // how far into the water its true image lies
        if (under < 0) continue;
        const y = start + Math.round(under);
        if (!seesWater(x0 + col + 0.5, y + 0.5)) continue;
        dots.push(col, y, p.px[n * 4], p.px[n * 4 + 1], p.px[n * 4 + 2], 255 * Math.max(0, 1 - under / TOWER_REACH));
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
  t.canvas?.close();
  t.canvas = null;
  if (top > bottom) return;
  const c = new OffscreenCanvas(x1 - x0, bottom - top + 1),
    g = c.getContext("2d"),
    img = g.createImageData(c.width, c.height);
  for (let k = 0; k < dots.length; k += 6) img.data.set(dots.slice(k + 2, k + 6), ((dots[k + 1] - top) * c.width + dots[k]) * 4);
  g.putImageData(img, 0, 0);
  Object.assign(t, { canvas: c.transferToImageBitmap(), x: x0, y: top });
}
export function drawTowerReflections(ctx, t, view, shown) {
  for (const [id, o] of towers) {
    if (!shown(id)) continue;
    if (o.matV !== version.mat) bakeTower(o);
    const c = o.canvas;
    if (!c || o.x > view.x1 || o.x + c.width < view.x0 || o.y > view.y1 || o.y + c.height < view.y0) continue;
    ctx.globalAlpha = TOWER_ALPHA * (1 - 0.4 * darkness());
    if (view.s < 1.5) ctx.drawImage(c, o.x, o.y);
    else layRows(ctx, c, o.x, o.y, t, 0);
  }
}
