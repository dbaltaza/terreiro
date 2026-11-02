// The walking grid (2 cells per tile), A* paths and the cells people stand on.
import { W, M, matAt } from "./world.js";

export const N = 2,
  GX = (W.x1 - W.x0) * N,
  GY = (W.y1 - W.y0) * N;
export const walk = new Uint8Array(GX * GY);
const WALKABLE = new Set([M.QUAY, M.SQUARE, M.STREET, M.YARD, M.SLIP, M.SITE, M.GRASS, M.GRAVEL, M.STEPS, M.PIER, M.BEACH]);
export const cellXY = (n) => [W.x0 + ((n % GX) + 0.5) / N, W.y0 + (Math.floor(n / GX) + 0.5) / N];
export const cellAt = (x, y) =>
  x < W.x0 || x >= W.x1 || y < W.y0 || y >= W.y1 ? -1 : Math.floor((y - W.y0) * N) * GX + Math.floor((x - W.x0) * N);
// people keep off the wet beach at the water's edge
const walkable = (x, y) => (WALKABLE.has(matAt(x, y)) && matAt(x, y) !== M.BEACH ? 1 : 0);
for (let n = 0; n < walk.length; n++) walk[n] = walkable(...cellXY(n));
// which cells were on show when their walk was worked out: a district shown later gets its walk then
const shownWhen = Uint8Array.from(walk, (_, n) => (matAt(...cellXY(n)) === -1 ? 0 : 1));
// bumped whenever who can walk where changes, for what is worked out from it once and kept
export const walkState = { v: 0 };
// cells closed only because nothing on show led to them: a district opening next door may reach them again
const cut = new Uint8Array(walk.length);
export function openWalk(x0, y0, x1, y1) {
  walkState.v++;
  for (let n = 0; n < walk.length; n++) if (cut[n]) (walk[n] = 1), (cut[n] = 0);
  // every cell touching the rectangle (its edges need not fall on a cell's)
  const i0 = Math.max(0, Math.floor((x0 - W.x0) * N) - 1),
    i1 = Math.min(GX - 1, Math.ceil((x1 - W.x0) * N)),
    j0 = Math.max(0, Math.floor((y0 - W.y0) * N) - 1),
    j1 = Math.min(GY - 1, Math.ceil((y1 - W.y0) * N));
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const c = j * GX + i,
        [x, y] = cellXY(c);
      if (shownWhen[c] || matAt(x, y) === -1) continue;
      shownWhen[c] = 1;
      walk[c] = walkable(x, y);
    }
}
// Land won from the river becomes walkable.
export function rewalk(x0, y0, x1, y1) {
  walkState.v++;
  for (let y = y0 + 0.25; y < y1; y += 0.5)
    for (let x = x0 + 0.25; x < x1; x += 0.5) {
      const c = cellAt(x, y);
      if (c >= 0) walk[c] = walkable(x, y);
    }
}
// Walking a road costs more, and nobody stops to stand in one.
export const cost = new Float32Array(walk.length).fill(1);
export const noStand = new Uint8Array(walk.length);
export function block(x, y, rad) {
  walkState.v++;
  for (let yy = y - rad; yy <= y + rad; yy += 0.5) for (let xx = x - rad; xx <= x + rad; xx += 0.5) walk[cellAt(xx, yy)] = cut[cellAt(xx, yy)] = 0;
}
export function blockRect(x0, y0, x1, y1) {
  walkState.v++;
  // every cell the rectangle touches, edges included (stepping by half a tile from an edge that is not on
  // a cell's own edge would miss the last row)
  const i0 = Math.max(0, Math.floor((x0 - W.x0) * N)),
    i1 = Math.min(GX - 1, Math.floor((x1 - W.x0) * N)),
    j0 = Math.max(0, Math.floor((y0 - W.y0) * N)),
    j1 = Math.min(GY - 1, Math.floor((y1 - W.y0) * N));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) walk[j * GX + i] = cut[j * GX + i] = 0;
}

// A* with a binary heap, 8 directions.
const g = new Float64Array(walk.length),
  came = new Int32Array(walk.length),
  seen = new Uint32Array(walk.length);
let stamp = 0;
export function path(from, to) {
  if (from < 0 || to < 0 || !walk[from] || !walk[to]) return null;
  stamp++;
  const heap = [[0, from]];
  g[from] = 0;
  seen[from] = stamp;
  came[from] = -1;
  const tx = to % GX,
    ty = Math.floor(to / GX);
  const hcost = (n) => {
    const dx = Math.abs((n % GX) - tx),
      dy = Math.abs(Math.floor(n / GX) - ty);
    return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
  };
  let steps = 0;
  // a search that has looked at this many cells without arriving gives up: no walk in this city is longer
  while (heap.length && steps++ < 40000) {
    const [f, n] = popHeap(heap);
    if (f > g[n] + hcost(n) + 1e-9) continue; // a stale entry, already reached more cheaply
    if (n === to) {
      const out = [];
      for (let m = to; m !== from; m = came[m]) out.push(m);
      return out.reverse();
    }
    const x = n % GX,
      y = Math.floor(n / GX);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const xx = x + dx,
          yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= GX || yy >= GY) continue;
        const m = yy * GX + xx;
        if (!walk[m] || (dx && dy && (!walk[y * GX + xx] || !walk[yy * GX + x]))) continue;
        const ng = g[n] + (dx && dy ? 1.414 : 1) * cost[m];
        if (seen[m] !== stamp || ng < g[m]) {
          seen[m] = stamp;
          g[m] = ng;
          came[m] = n;
          pushHeap(heap, [ng + hcost(m), m]);
        }
      }
  }
  return null;
}
function pushHeap(h, v) {
  h.push(v);
  for (let i = h.length - 1; i > 0; ) {
    const p = (i - 1) >> 1;
    if (h[p][0] <= h[i][0]) break;
    [h[p], h[i]] = [h[i], h[p]];
    i = p;
  }
}
function popHeap(h) {
  const top = h[0],
    last = h.pop();
  if (h.length) {
    h[0] = last;
    for (let i = 0; ; ) {
      const a = 2 * i + 1,
        b = a + 1;
      let m = i;
      if (a < h.length && h[a][0] < h[m][0]) m = a;
      if (b < h.length && h[b][0] < h[m][0]) m = b;
      if (m === i) break;
      [h[m], h[i]] = [h[i], h[m]];
      i = m;
    }
  }
  return top;
}

// The cells that can be walked to from the open ground of the square (several points, in case one is
// fenced off by works).
function flood(into) {
  into.fill(0);
  const q = [[76, 26], [69, 30], [84, 24], [66, 10], [86, 30], [64, 20]].map(([x, y]) => cellAt(x, y)).filter((c) => walk[c]);
  for (const c of q) into[c] = 1;
  for (let h = 0; h < q.length; h++) {
    const n = q[h],
      x = n % GX;
    for (const m of [x > 0 ? n - 1 : -1, x < GX - 1 ? n + 1 : -1, n - GX, n + GX])
      if (m >= 0 && m < walk.length && walk[m] && !into[m]) (into[m] = 1), q.push(m);
  }
  return into;
}
// Close off walkable pockets that cannot be reached from the square.
export function keepReachable() {
  walkState.v++;
  const seenR = flood(new Uint8Array(walk.length));
  for (let n = 0; n < walk.length; n++) if (!seenR[n] && walk[n]) (walk[n] = 0), (cut[n] = 1);
}
// Whether a cell can be walked to from the square as the city stands now: a lot fenced off, a statue or
// a fountain put up where someone stood, can leave them on a cell nobody can walk out of. Worked out
// again only when the walk has changed.
const reach = new Uint8Array(walk.length);
let reachV = -1;
export function reachable(c) {
  if (c < 0 || c >= walk.length) return false;
  if (reachV !== walkState.v) flood(reach), (reachV = walkState.v);
  return reach[c] === 1;
}

// Cells someone is heading for or standing on. A cell is free only if a figure standing there
// would not cover anyone on screen: figures are 14 px wide and 21 px tall, and one cell is 8 px across.
// Someone straight above another, even without touching, reads as a column of heads, so the
// vertical gap must be well over a figure's height.
export const taken = new Set();
export function free(c, loose = false) {
  if (c < 0 || !walk[c] || noStand[c]) return false;
  const v = loose ? 16 : 28; // a queue may stand a little tighter than a crowd at rest
  for (let dj = -7; dj <= 7; dj++)
    for (let di = -7; di <= 7; di++) {
      const m = c + dj * GX + di;
      if (taken.has(m) && Math.abs(8 * (di + dj)) < 13 && Math.abs(4 * (di - dj)) < v) return false;
    }
  return true;
}

// The free walkable cell nearest to (x, y), searched ring by ring (`reached`: one that can be walked to
// from the square).
export function nearestFree(x, y, maxR = 8, loose = false, reached = false) {
  const c0 = cellAt(x, y);
  if (c0 < 0) return -1;
  const cx = c0 % GX,
    cy = Math.floor(c0 / GX);
  for (let r = 0; r <= maxR * N; r++) {
    let best = -1,
      bd = Infinity;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const xx = cx + dx,
          yy = cy + dy;
        if (xx < 0 || yy < 0 || xx >= GX || yy >= GY) continue;
        const m = yy * GX + xx;
        if (!free(m, loose) || (reached && !reachable(m))) continue;
        const d = dx * dx + dy * dy;
        if (d < bd) (bd = d), (best = m);
      }
    if (best >= 0) return best;
  }
  return -1;
}

// The nearest walkable cell, free or not.
export function nearestWalk(x, y, maxR = 6) {
  const c0 = cellAt(x, y);
  if (c0 >= 0 && walk[c0]) return c0;
  const cx = c0 % GX,
    cy = Math.floor(c0 / GX);
  for (let r = 1; r <= maxR * N; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const xx = cx + dx,
          yy = cy + dy;
        if (xx < 0 || yy < 0 || xx >= GX || yy >= GY) continue;
        if (walk[yy * GX + xx]) return yy * GX + xx;
      }
  return -1;
}
