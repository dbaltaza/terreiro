// The river's own light: what it mirrors and what it does with the sun. A boat lies upside down under herself, every
// other row dropped so she is half as tall in it, her rows shaken by the ripples. The sun, when it is low, lays a path of gold along the river, and
// at evening the whole of it takes the light. Drawn on the water under everything, before the tint of the hour.
import { TW, TH, hash, noise, BAYER } from "./iso.js";
import { W, R, WATER_Z } from "./world.js";
import { maskOfWater, offWater, canvasFor, cutToWater } from "./boatshadow.js";
import { darkness, skyTint } from "./time.js";
import { FAR_RIM, FAR_WATER } from "./backdrop.js";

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

// The water's own colour at evening. The hour's tint takes blue fastest, and the river is mostly blue: what is left of it
// is mostly green, a dark sage. So under the tint, on the water alone, a colour is laid that the tint then brings to the
// colour wanted: a dark gold-bronze towards the sun, a dusky rose between, a mauve away from it. Water at evening is
// darker than the sky and the stone, with one bright path under the sun: so the grade is dark, and only half covers
// the river's own tones (its teal, its bands and ripples show through), and the light is the path's (the glow, the glints).
const SUN_SIDE = [140, 110, 86],
  MIDDLE = [124, 100, 100],
  AWAY_SIDE = [80, 60, 82],
  GRADE_ALPHA = 0.5, // how much of the river's own tones is covered: enough to turn them, and they still show
  GRADE_REACH = 120; // over how many tiles either way along the sun, from the middle of the river (smooth: in flat bands it is stripes across the river)
const DEEP = [47, 95, 115];
// (Quickly up: part way from blue to gold it is grey, and the less time it spends there the better.)
export const waterGrade = (h) => Math.min(between(16.9, 17.6, h), 1 - between(19.8, 21, h)); // (held into the dusk: the teal under the violet tint is a cold grey)
// What to lay on the deep tone, at alpha `alpha`, for the tint `t` to bring it to a colour.
const gradeFor = (t, final) => final.map((v, i) => Math.max(0, Math.min(255, Math.round(((v * 255) / t[i] - (1 - GRADE_ALPHA) * DEEP[i]) / GRADE_ALPHA))));
// (As the dusk darkens the tint, the colours wanted go down with it: else what must be laid under the tint to reach them
// passes white, is cut there, and the river goes back to a cold grey-teal as the grade fades out.)
const DUSK = skyTint(19.2).reduce((a, v) => a + v, 0);
const dimmed = (t, c) => {
  const k = Math.min(1, t.reduce((a, v) => a + v, 0) / DUSK);
  return c.map((v) => v * k);
};
export const eveningWater = (t) => ({ near: gradeFor(t, dimmed(t, SUN_SIDE)), middle: gradeFor(t, dimmed(t, MIDDLE)), far: gradeFor(t, dimmed(t, AWAY_SIDE)), alpha: GRADE_ALPHA });
// (On the plane of the water, `unit` to the tile, with its corner at (ox, oy).)
function gradeAlong(g, sun, h, unit, ox, oy) {
  const n = Math.hypot(sun.dx, sun.dy) || 1,
    ax = (sun.dx / n) * GRADE_REACH * unit,
    ay = (sun.dy / n) * GRADE_REACH * unit,
    cx = (PIVOT[0] - ox) * unit,
    cy = (PIVOT[1] - oy) * unit,
    grad = g.createLinearGradient(cx + ax, cy + ay, cx - ax, cy - ay),
    w = eveningWater(skyTint(h));
  grad.addColorStop(0, `rgba(${w.near},${GRADE_ALPHA})`);
  grad.addColorStop(0.5, `rgba(${w.middle},${GRADE_ALPHA})`);
  grad.addColorStop(1, `rgba(${w.far},${GRADE_ALPHA})`);
  return grad;
}
// The glow along the path: lighter than the rest of the river, its glints lighter still; and as the sun goes down it
// deepens and grows, so the path is gold under the tint of the dusk and not a white haze.
const GLOW = [255, 190, 110],
  GLOW_LOW = [255, 140, 60],
  GLOW_HALF = 4; // narrow, in tiles either way
export function pathGlow(h) {
  const k = between(18.4, 19.4, h);
  return { rgb: GLOW.map((v, i) => Math.round(v + (GLOW_LOW[i] - v) * k)), alpha: waterGlow(h) * (0.14 + 0.12 * k) };
}
function onWaterPicture(mask, key, slot, paint) {
  if (key === slot.key) return slot.layer;
  slot.key = key;
  slot.layer ||= new OffscreenCanvas(mask.width, mask.height);
  const g = slot.layer.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "copy";
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = paint(g);
  g.fillRect(0, 0, mask.width, mask.height);
  return slot.layer;
}
const gradeSlot = {},
  glowSlot = {};
const sunKey = (mask, sun) => `${mask.stamp}|${Math.round(Math.atan2(sun.dy, sun.dx) * 40)}`;
// Soft across the sun's path, and nothing past its edges.
function glowAcross(g, sun, unit, ox, oy, rgb) {
  const n = Math.hypot(sun.dx, sun.dy) || 1,
    ax = (-sun.dy / n) * unit * GLOW_HALF,
    ay = (sun.dx / n) * unit * GLOW_HALF,
    cx = (PIVOT[0] - ox) * unit,
    cy = (PIVOT[1] - oy) * unit,
    grad = g.createLinearGradient(cx - ax, cy - ay, cx + ax, cy + ay);
  grad.addColorStop(0, `rgba(${rgb},0)`);
  grad.addColorStop(0.5, `rgb(${rgb})`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  return grad;
}
// The way from the water's picture, a cell to a tile's fourth, to the screen.
const waterPlane = (ctx) => ctx.transform(TW / R, TH / R, TW / R, -TH / R, TW * (W.x0 + W.y0), TH * (W.x0 - W.y0) - WATER_Z);
export function drawRiverLight(ctx, h, sun, now) {
  const grade = waterGrade(h),
    glow = pathGlow(h);
  if (!grade && !glow.alpha) return;
  const mask = maskOfWater(now);
  ctx.save();
  waterPlane(ctx);
  if (grade) {
    ctx.globalAlpha = grade;
    ctx.drawImage(onWaterPicture(mask, `${sunKey(mask, sun)}|${Math.round(h * 20)}`, gradeSlot, (g) => gradeAlong(g, sun, h, R, W.x0, W.y0)), 0, 0);
  }
  if (glow.alpha) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = glow.alpha;
    ctx.drawImage(onWaterPicture(mask, `${sunKey(mask, sun)}|${glow.rgb}`, glowSlot, (g) => glowAcross(g, sun, R, W.x0, W.y0, glow.rgb)), 0, 0);
  }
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

// The river beyond the map takes all of it, the same way and in the same order, so no line shows where it meets the map's.
// `paths`: the river's shape (backdrop.js), in tiles, on the plane of the water.
export function drawRiverBeyond(ctx, paths, h, sun, dark) {
  ctx.save();
  ctx.transform(TW, TH, TW, -TH, 0, -WATER_Z);
  ctx.fillStyle = FAR_RIM;
  ctx.fill(paths.rim);
  ctx.fillStyle = FAR_WATER;
  ctx.fill(paths.deep);
  const grade = waterGrade(h),
    glow = pathGlow(h);
  if (grade) {
    ctx.globalAlpha = grade;
    ctx.fillStyle = gradeAlong(ctx, sun, h, 1, 0, 0);
    ctx.fill(paths.rim);
  }
  if (glow.alpha) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = glow.alpha;
    ctx.fillStyle = glowAcross(ctx, sun, 1, 0, 0, glow.rgb);
    ctx.fill(paths.rim);
    ctx.globalCompositeOperation = "source-over";
  }
  if (dark) {
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = dark;
    ctx.fillStyle = NIGHT_WATER;
    ctx.fill(paths.rim);
  }
  ctx.restore();
}

// The swell's colour: a shade lighter than the water by day, a pale gold on the evening's, and by degrees between, as the
// evening comes on (a jump shows in a time-lapse). [r, g, b, alpha]
const SWELL_DAY = [120, 170, 176, 0.35],
  SWELL_EVENING = [232, 190, 140, 0.26];
export const swellColour = (h) => {
  const k = waterGrade(h);
  return SWELL_DAY.map((v, i) => (i < 3 ? Math.round(v + (SWELL_EVENING[i] - v) * k) : v + (SWELL_EVENING[i] - v) * k));
};

// ---- the evening's own marks on the water ----
// Under the grade the ripples baked into the water by day are half lost, and away from the path the river would be an
// empty sheet. So at evening short darker rows are laid on it: 1 px, 3 to 7 long, every other row on a lattice 12 px
// across, thinned by a hash and clumped by a slow noise, as chop is, a few hundredths of the water. Flat, in threes: x, y,
// length, on the screen of the map; `area` how much water was looked over, in pixels. (Once, and drawn as one path.)
const CHOP_W = 12,
  CHOP_H = 2;
export function eveningRipples(isWater) {
  const out = [];
  let cells = 0;
  // (the map's river and the river beyond it, as far out as the camera goes at evening's zooms)
  const FAR = 60,
    FADE = 30,
    x0 = TW * (W.x0 - FAR + W.y0 - FAR),
    x1 = TW * (W.x1 + FAR + 6),
    y0 = TH * (W.x0 - FAR - 6),
    y1 = TH * (W.x1 + FAR - W.y0 + FAR);
  for (let sy = Math.ceil(y0 / CHOP_H) * CHOP_H; sy < y1; sy += CHOP_H) {
    const r = sy / CHOP_H,
      shift = Math.floor(hash(r, 1, 80) * CHOP_W),
      B = (sy - 8) / TH;
    for (let sx = Math.floor(x0 / CHOP_W) * CHOP_W + shift; sx < x1; sx += CHOP_W) {
      const A = sx / TW,
        x = (A + B) / 2,
        y = (A - B) / 2;
      if (y > 6 || x < W.x0 - FAR || x > W.x1 + FAR || y < W.y0 - FAR) continue; // (the river lies south of the quays)
      const c = Math.floor(sx / CHOP_W),
        roll = hash(c, r, 82);
      // (how much water was looked over is counted on one cell in four, for the cost)
      if (!(c & 3) && isWater(x, y)) cells += 4;
      // (thinning out over the last tiles before FAR, so that where they end is not a line at the camera's limits)
      const past = Math.max(W.x0 - x, x - W.x1, W.y0 - y, 0),
        fade = Math.min(1, (FAR - past) / FADE);
      if (roll >= 0.28 * fade || roll >= (0.12 + 0.16 * noise(x * 0.12, y * 0.3, 81)) * fade || !isWater(x, y)) continue;
      out.push(sx + Math.floor(hash(c, r, 83) * 5), sy, 3 + Math.floor(hash(c, r, 84) * 5));
    }
  }
  out.area = cells * CHOP_W * CHOP_H;
  return out;
}
const CHOP = "rgb(40,40,66)",
  PIECE = 512; // (kept in pieces of the screen of the map, so only those in view are drawn)
// How many of the two sets of chop rows are drawn: from afar (zoom under 0.75) only one, the rows then half a pixel tall,
// so they are as dense to the eye. The zoom is the drawing's scale over the screen's pixel density, or a density-2
// screen would draw them all at zoom 0.5.
export const chopHalves = (scale, dpr = 1) => (scale / (dpr || 1) < 0.75 ? 1 : 2);
let chop = null;
export function drawEveningRipples(ctx, h, v, isWater) {
  const grade = waterGrade(h);
  if (!grade) return;
  if (!chop) {
    chop = new Map();
    const list = eveningRipples(isWater);
    for (let k = 0; k < list.length; k += 3) {
      const key = `${Math.floor(list[k] / PIECE)},${Math.floor(list[k + 1] / PIECE)},${(k / 3) & 1}`;
      let p = chop.get(key);
      if (!p) chop.set(key, (p = new Path2D()));
      p.rect(list[k], list[k + 1], list[k + 2], 1);
    }
  }
  const half = chopHalves(ctx.getTransform().a, globalThis.devicePixelRatio);
  ctx.save();
  ctx.globalAlpha = grade * 0.45;
  ctx.fillStyle = CHOP;
  for (let j = Math.floor(v.y0 / PIECE); j <= Math.floor(v.y1 / PIECE); j++)
    for (let i = Math.floor((v.x0 - 8) / PIECE); i <= Math.floor(v.x1 / PIECE); i++) {
      for (let n = 0; n < half; n++) {
        const p = chop.get(`${i},${j},${n}`);
        if (p) ctx.fill(p);
      }
    }
  ctx.restore();
}

// ---- the sun's path: light broken on the water ----
// Rows of glints on the pixel grid, every ROW pixels down and COL across, each row shifted half a step, thinned by an ordered
// dither from thick down the middle of the path to none at its edge, and broken up by the same long noise as the river's own
// glints. Flat, in fours: x, y, length and when it shines; on the screen of the map. (Worked out for each way the sun stands.)
const ROW = 6,
  COL = 10,
  PATH_FAR = 230; // how far along the sun from the middle of the river, in tiles
export function pathRows(sun, isWater) {
  const out = [],
    n = Math.hypot(sun.dx, sun.dy) || 1,
    ux = sun.dx / n,
    uy = sun.dy / n,
    ends = [-1, 1].map((k) => [PIVOT[0] + ux * PATH_FAR * k, PIVOT[1] + uy * PATH_FAR * k]).map(([x, y]) => [TW * (x + y), TH * (x - y) + 8]),
    pad = PATH_HALF * 24,
    x0 = Math.min(ends[0][0], ends[1][0]) - pad,
    x1 = Math.max(ends[0][0], ends[1][0]) + pad,
    y0 = Math.floor((Math.min(ends[0][1], ends[1][1]) - pad) / ROW) * ROW,
    y1 = Math.max(ends[0][1], ends[1][1]) + pad;
  for (let sy = y0; sy < y1; sy += ROW) {
    const r = sy / ROW,
      B = (sy - 8) / TH;
    // (only the stretch of the row inside the path: this runs on the main thread as the sun moves)
    const k = (uy - ux) / 2,
      mid = Math.abs(k) > 0.05 ? (-(B * (uy + ux)) / 2 + PIVOT[0] * uy - PIVOT[1] * ux) / k : 0,
      reach = Math.abs(k) > 0.05 ? PATH_HALF / Math.abs(k) : Infinity,
      from = Math.max(x0, TW * (mid - reach)) - COL,
      to = Math.min(x1, TW * (mid + reach)) + COL;
    for (let c = Math.floor(from / COL); c * COL < to; c++) {
      const sx = c * COL + (r & 1 ? COL >> 1 : 0),
        A = sx / TW,
        x = (A + B) / 2,
        y = (A - B) / 2,
        off = Math.abs((x - PIVOT[0]) * uy - (y - PIVOT[1]) * ux);
      if (off >= PATH_HALF) continue;
      const along = Math.abs((x - PIVOT[0]) * ux + (y - PIVOT[1]) * uy),
        thick = (1 - off / PATH_HALF) ** 1.3 * (1 - between(150, PATH_FAR, along)) * (0.6 + noise(x * 0.05, y * 0.35, 30));
      if (thick <= (BAYER[(r & 3) * 4 + (c & 3)] + 0.5) / 16 || !isWater(x, y)) continue;
      // shaken off the lattice by up to half a step, and of three lengths, the long ones down the middle of the path: so it
      // sparkles, and does not tile
      const centre = 1 - off / PATH_HALF,
        l = hash(c, r, 65),
        len = l < 0.08 + 0.55 * centre * centre ? 6 : l > 0.55 + 0.4 * centre ? 1 : 3;
      out.push(sx + Math.round((hash(c, r, 67) - 0.5) * COL), sy, len, hash(c, r, 66) * 3);
    }
  }
  return out;
}
const BRIGHT = "#ffe7b0",
  WARM = "#f7c27a";
let rows = null,
  rowsKey = null;
export function drawSunPath(ctx, h, sun, t, v, isWater) {
  const gold = goldenHour(h);
  if (!gold) return;
  const key = Math.round(Math.atan2(sun.dy, sun.dx) * 20);
  if (key !== rowsKey) (rowsKey = key), (rows = pathRows(sun, isWater));
  const m = ctx.getTransform(),
    tall = Math.max(1, Math.round(m.a)),
    every = m.a < 0.4 ? 8 : 4; // (from the far zoom every other one is enough: they lie a pixel or two apart)
  // The glints are laid out in screen rows. Start at the first visible one
  // without changing which glints the far zoom skips.
  let first = 0, end = Math.ceil(rows.length / every);
  while (first < end) {
    const mid = Math.floor((first + end) / 2);
    if (rows[mid * every + 1] < v.y0) first = mid + 1;
    else end = mid;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = gold * (h < 12 ? 0.65 : 1); // (the morning's is thinner than the evening's: the water is dark under it)
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass ? BRIGHT : WARM;
    for (let k = first * every; k < rows.length; k += every) {
      const sx = rows[k],
        sy = rows[k + 1];
      if (sy > v.y1) break;
      if (sx > v.x1 || sx + 8 < v.x0) continue;
      const ph = (t * 0.45 + rows[k + 3]) % 3;
      if (ph > 1.8 || (ph > 0.35 && ph < 1.3) !== (pass === 1)) continue;
      ctx.fillRect(Math.round(sx * m.a + m.e), Math.round(sy * m.d + m.f), Math.max(1, Math.round(rows[k + 2] * m.a)), tall);
    }
  }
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
// Her picture, turned over and laid on the water, every other row of it dropped: a bitmap of the picture's width (a bitmap
// costs less to draw than a canvas, and this one is drawn every frame), with `top`, the row of her picture where its first
// row lies. Each column turns about where that column meets the water: the lowest of her hull there, or the line of her
// keel where only spars or sails stand over the water. So she sits in it from bow to stern, on a slant as she lies. (Once
// for each picture and the way it is turned.)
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
