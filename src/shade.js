// Where the sun is and where the shade falls, as the people in the scene can tell: the heat of the hour, and
// whether a spot on the ground lies in the shade of the buildings. (The shadows that are drawn are worked out
// apart, in a worker: this is the same geometry, plainer, for the simulation to reason with.)
import { complexes, W, R, NX, NY, version } from "./world.js";
import { hour, month, sunAt } from "./time.js";

// How hot it is at hour h in month m (0 = January), from 0 to 1: the middle of a summer's day is the worst of it.
const SEASON = [0.15, 0.2, 0.3, 0.45, 0.7, 0.9, 1, 1, 0.85, 0.55, 0.3, 0.15];
export function heat(h = hour(), m = month()) {
  return Math.max(0, 1 - ((h - 13.5) / 3) ** 2) * SEASON[m];
}

// The buildings' heights on the ground grid, made again when the map changes.
const heights = new Float32Array(NX * NY);
let seen = -1,
  tallest = 0;
function refresh() {
  if (seen === version.mat) return;
  seen = version.mat;
  heights.fill(0);
  tallest = 0;
  for (const c of complexes)
    for (const l of c.lots) {
      const top = l.state === "done" ? l.eave + (l.cap || 0) * 0.6 : l.state === "cage" ? l.eave : 0;
      if (top <= 0) continue;
      if (top > tallest) tallest = top;
      for (let j = Math.max(0, Math.round((l.y0 - W.y0) * R)); j < Math.min(NY, Math.round((l.y1 - W.y0) * R)); j++)
        for (let i = Math.max(0, Math.round((l.x0 - W.x0) * R)); i < Math.min(NX, Math.round((l.x1 - W.x0) * R)); i++) heights[j * NX + i] = top;
    }
}

// Is this spot of ground out of the sun at hour h? (With no sun up, everywhere is.)
export function inShadeAt(x, y, h = hour()) {
  const sun = sunAt(h);
  if (sun.strength <= 0) return true;
  refresh();
  const reach = Math.min(tallest / sun.rise, 14);
  for (let t = 0.25; t < reach; t += 0.25) {
    const a = Math.floor((x + sun.dx * t - W.x0) * R),
      b = Math.floor((y + sun.dy * t - W.y0) * R);
    if (a < 0 || b < 0 || a >= NX || b >= NY) return false;
    if (heights[b * NX + a] > t * sun.rise) return true;
  }
  return false;
}

// The nearest spot within `reach` tiles that is in the shade now and will still be in half an hour, among those
// `ok` allows. Worked outwards ring by ring, a little round each.
export function shadeNear(x, y, reach, ok, h = hour()) {
  for (let r = 1.5; r <= reach; r += 1.5) {
    const n = Math.round(4 + r * 2);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI + r,
        px = x + Math.cos(a) * r,
        py = y + Math.sin(a) * r;
      if (ok(px, py) && inShadeAt(px, py, h) && inShadeAt(px, py, h + 0.5)) return [px, py];
    }
  }
  return null;
}
