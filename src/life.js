// Everything that moves or stands on the ground: props, people, boats, gulls, smoke and glints.
import { toScreen, rng, noise } from "./iso.js";
import { W, M, matAt, complexes, empties, WATER_Z } from "./world.js";
import { personStrip, pickKind, FW, FH } from "./people.js";
import { renderHull, renderScaffold, renderFountain, renderCrane, renderStall, renderStones, renderRubble, renderTimber } from "./solids.js";

const r = rng(1755);
const pick = (a) => a[Math.floor(r() * a.length)];

// ---- sprites ----
export const NAMES = "anchor anchor2 barrels barrels2 caravel-e cauldron falua-n falua-s falua-w fragata-n fragata-s fragata-w nau-e nau-s oxcart rope sawpit".split(" ");
const img = {};
export async function loadSprites() {
  await Promise.all(
    NAMES.map(
      (n) =>
        new Promise((ok, fail) => {
          const i = new Image();
          i.onload = () => ok((img[n] = i));
          i.onerror = () => fail(new Error(`missing sprite ${n}`));
          i.src = `assets/sprites/${n}.png`;
        }),
    ),
  );
}

// ---- walking grid, 2 cells per tile ----
const N = 2,
  GX = (W.x1 - W.x0) * N,
  GY = (W.y1 - W.y0) * N;
const walk = new Uint8Array(GX * GY);
const WALKABLE = new Set([M.QUAY, M.SQUARE, M.STREET, M.YARD, M.SLIP, M.SITE, M.GRASS, M.STEPS, M.PIER, M.BEACH]);
const cellXY = (n) => [W.x0 + ((n % GX) + 0.5) / N, W.y0 + (Math.floor(n / GX) + 0.5) / N];
export const cellAt = (x, y) =>
  x < W.x0 || x >= W.x1 || y < W.y0 || y >= W.y1 ? -1 : Math.floor((y - W.y0) * N) * GX + Math.floor((x - W.x0) * N);
for (let n = 0; n < walk.length; n++) {
  const [x, y] = cellXY(n);
  walk[n] = WALKABLE.has(matAt(x, y)) && y > -1.6 ? 1 : 0;
}
function block(x, y, rad) {
  for (let yy = y - rad; yy <= y + rad; yy += 0.5) for (let xx = x - rad; xx <= x + rad; xx += 0.5) walk[cellAt(xx, yy)] = 0;
}

// A* with a binary heap, 8 directions.
export function path(from, to) {
  if (!walk[from] || !walk[to]) return null;
  const g = new Float64Array(walk.length).fill(Infinity),
    came = new Int32Array(walk.length).fill(-1);
  const heap = [[0, from]];
  g[from] = 0;
  const tx = to % GX,
    ty = Math.floor(to / GX);
  const hcost = (n) => Math.hypot((n % GX) - tx, Math.floor(n / GX) - ty);
  let steps = 0;
  while (heap.length && steps++ < 60000) {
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
        const ng = g[n] + (dx && dy ? 1.414 : 1);
        if (ng < g[m]) {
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

// ---- props ----
const props = [];
function prop(name, x, y, o = {}) {
  const i = img[name];
  const [sx, sy] = toScreen(x, y);
  const rad = o.rad ?? i.width / 44;
  props.push({
    canvas: i,
    flip: o.flip,
    sx: Math.round(sx - i.width / 2),
    sy: Math.round(sy - i.height + (o.lift ?? Math.round(i.height * 0.12))),
    w: i.width,
    h: i.height,
    rect: [x - rad, y - rad, x + rad, y + rad],
    shadow: [Math.round(sx), Math.round(sy), Math.round(i.width * 0.55)],
  });
  if (o.solid !== false) block(x, y, o.block ?? Math.max(0.25, rad * 0.8));
}
// Structures drawn in code (solids.js) stand among the image props.
function solidProp(s, x, y, rad, shadow) {
  const [sx, sy] = toScreen(x, y);
  if (shadow) s.shadow = [Math.round(sx), Math.round(sy), shadow];
  props.push(s);
  block(x, y, rad);
}


function blockRect(x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y += 0.5) for (let x = x0; x <= x1; x += 0.5) walk[cellAt(x, y)] = 0;
}

// A pile of timber, cut stone or rubble on a building site.
function sitePile(kind, x, y) {
  const seed = Math.floor(r() * 1e9);
  if (kind === "timber") return solidProp(renderTimber(x, y), x, y, 0.7, 24);
  solidProp(kind === "stones" ? renderStones(x, y, seed) : renderRubble(x, y, seed), x, y, 0.5, 18);
}

function placeProps() {
  // Ribeira das Naus: two ships at different stages on the slipways, walkers kept off their whole length
  for (const [x, y, stage] of [[11, 5, 0], [35, 4.5, 1]]) {
    props.push(renderHull(x, y, 8, 1.15, stage));
    blockRect(x - 1.5, y - 4.5, x + 1.5, y + 4.5);
  }
  // tall props keep walkers a step away, so nobody seems to stand on a crane
  for (const [x, y] of [[16.5, 8.5], [29.5, 2.5]]) solidProp(renderCrane(x, y), x, y, 1.1, 20);
  for (const [x, y] of [[18.5, 12.5], [27, 11.5], [41.5, 9], [5, 8.5], [24, 1]]) sitePile("timber", x, y);
  prop("sawpit", 6, 12.5);
  prop("sawpit", 42.5, 13);
  prop("anchor", 44.5, 5.5, { solid: false });
  prop("anchor2", 46, 7, { solid: false });
  prop("rope", 45.2, 4, { solid: false });
  prop("barrels", 30.5, 12.5);
  prop("cauldron", 32, 12.8);
  // building the arch at the head of Rua Augusta
  solidProp(renderScaffold(73.4, 35.4, 40), 73.4, 35.4, 0.45, 14);
  solidProp(renderScaffold(79.6, 35.4, 32), 79.6, 35.4, 0.45, 14);
  solidProp(renderCrane(71.4, 32.4), 71.4, 32.4, 1.1, 20);
  sitePile("stones", 80.8, 32.6);
  sitePile("timber", 82, 31);
  // quays and the market
  for (const [x, y] of [[108, 2.6], [119.5, 2.8], [133, 2.6], [146, 2.8], [116, 1.2]]) prop("barrels2", x, y);
  for (const [x, y] of [[110.5, 1.6], [125.5, 1.8], [128.5, 1.7], [89.5, 33]]) solidProp(renderStall(x, y, "fish"), x, y, 0.6, 22);
  for (const [x, y] of [[87, 31.5], [90.3, 29.3]]) solidProp(renderStall(x, y, "fruit"), x, y, 0.6, 22);
  prop("oxcart", 103.5, 21);
  prop("oxcart", 48.5, 31, { flip: true });
  for (const [x, y] of [[76.5, 62.2], [103.5, 12.2]]) solidProp(renderFountain(x, y), x, y, 0.75, 20);

  // building sites: scaffolds against timber cages, stone and rubble in the street
  for (const c of complexes)
    for (const l of c.lots) {
      if (l.state !== "cage" && l.state !== "ruin") continue;
      const sides = [
        [(l.x0 + l.x1) / 2, l.y0 - 0.7, 0, -1],
        [l.x1 + 0.7, (l.y0 + l.y1) / 2, 1, 0],
        [(l.x0 + l.x1) / 2, l.y1 + 0.7, 0, 1],
        [l.x0 - 0.7, (l.y0 + l.y1) / 2, -1, 0],
      ];
      for (const [x, y, dx, dy] of sides) {
        if (matAt(x, y) !== M.STREET || r() < 0.4) continue;
        if (l.state === "cage" && r() < 0.6) solidProp(renderScaffold(x - dx * 0.15, y - dy * 0.15), x - dx * 0.15, y - dy * 0.15, 0.45, 14);
        else sitePile(pick(["stones", "rubble", "timber"]), x + dx * 0.3, y + dy * 0.3);
      }
    }
  for (const [x0, y0, x1, y1] of empties) {
    const n = Math.round(((x1 - x0) * (y1 - y0)) / 10);
    for (let k = 0; k < n; k++) sitePile(pick(["rubble", "rubble", "stones", "timber"]), x0 + 0.8 + r() * (x1 - x0 - 1.6), y0 + 0.8 + r() * (y1 - y0 - 1.6));
  }
}

// ---- people ----
// People have no goals: each walks to a random reachable spot nearby, pauses, and walks on.
const people = [];
const strips = new Map();
let cells = []; // every walkable cell
function randomCell(p) {
  for (let k = 0; k < 20; k++) {
    const c = cells[Math.floor(r() * cells.length)],
      [x, y] = cellXY(c);
    if (Math.hypot(x - p.x, y - p.y) < 20 && free(c)) return c;
  }
  return -1;
}

function spawn(kind) {
  for (let tries = 0; tries < 20; tries++) {
    const n = cells[Math.floor(r() * cells.length)];
    if (!free(n)) continue;
    taken.add(n);
    const [cx, cy] = cellXY(n);
    const seed = Math.floor(r() * 1e9);
    const key = kind + (seed % 24);
    if (!strips.has(key)) strips.set(key, personStrip(kind, seed));
    people.push({ kind, x: cx, y: cy, cell: n, path: null, wait: r() * 0.25, strip: strips.get(key), walked: r(), view: 0, flip: r() < 0.5, speed: 0.4 + r() * 0.2, jx: (r() - 0.5) * 0.16, jy: (r() - 0.5) * 0.16 });
    return;
  }
}

// Cells someone is heading for or standing on. A cell is free only if a figure standing there
// would not cover anyone on screen: figures are 14 px wide and 21 px tall, and one cell is 8 px across.
// Someone straight above another, even without touching, reads as a column of heads, so the
// vertical gap must be well over a figure's height.
const taken = new Set();
function free(c) {
  for (let dj = -7; dj <= 7; dj++)
    for (let di = -7; di <= 7; di++) {
      const m = c + dj * GX + di;
      if (taken.has(m) && Math.abs(8 * (di + dj)) < 13 && Math.abs(4 * (di - dj)) < 28) return false;
    }
  return true;
}

function stepPerson(p, dt) {
  if (p.wait > 0) {
    p.wait -= dt;
    p.moving = false;
    return;
  }
  if (!p.path) {
    taken.delete(p.cell);
    const to = randomCell(p);
    p.path = to < 0 ? null : path(cellAt(p.x, p.y), to);
    if (!p.path || !p.path.length) {
      p.path = null;
      taken.add(p.cell);
      p.wait = 1 + r() * 3;
      return;
    }
    taken.add((p.cell = to));
  }
  const [tx, ty] = cellXY(p.path[0]);
  const gx = tx + p.jx,
    gy = ty + p.jy;
  const dx = gx - p.x,
    dy = gy - p.y,
    d = Math.hypot(dx, dy);
  const s = p.speed * dt;
  if (d <= s) {
    p.x = gx;
    p.y = gy;
    p.path.shift();
    if (!p.path.length) {
      p.path = null;
      p.wait = 1 + r() * 5;
    }
  } else {
    p.x += (dx / d) * s;
    p.y += (dy / d) * s;
  }
  p.walked += Math.min(d, s);
  p.moving = true;
  // step aside from anyone closer than half a tile
  for (let gy = Math.floor(p.y) - 1; gy <= Math.floor(p.y) + 1; gy++)
    for (let gx = Math.floor(p.x) - 1; gx <= Math.floor(p.x) + 1; gx++)
      for (const q of near.get(gx * 1024 + gy) || []) {
        const ox = p.x - q.x,
          oy = p.y - q.y,
          o = Math.hypot(ox, oy);
        if (q === p || o > 0.5 || o < 1e-6) continue;
        const nx = p.x + (ox / o) * (0.5 - o) * dt * 2,
          ny = p.y + (oy / o) * (0.5 - o) * dt * 2;
        if (walk[cellAt(nx, ny)]) (p.x = nx), (p.y = ny);
      }
  // screen direction picks the view and the mirror
  const vx = dx + dy,
    vy = dx - dy;
  if (Math.abs(vy) > 0.05) p.view = vy > 0 ? 0 : 1;
  if (Math.abs(vx) > 0.05) p.flip = vx < 0;
}

function personDrawable(p) {
  const [sx, sy] = toScreen(p.x, p.y);
  const f = p.view * 4 + (p.moving ? Math.floor(p.walked / 0.16) % 4 : 1);
  return {
    canvas: p.strip,
    src: f * FW,
    flip: p.flip,
    sx: Math.round(sx) - FW / 2,
    sy: Math.round(sy) - (FH - 2),
    w: FW,
    h: FH,
    rect: [p.x, p.y, p.x, p.y],
    shadow: [Math.round(sx), Math.round(sy), 9],
  };
}

// ---- boats ----
const boats = [];
const VIEWS = {
  // sprite and mirror for each screen direction: e = lower right, s = lower left, w = upper left, n = upper right
  fragata: { e: ["fragata-s", true], s: ["fragata-s", false], w: ["fragata-w", false], n: ["fragata-n", false] },
  falua: { e: ["falua-s", true], s: ["falua-s", false], w: ["falua-w", false], n: ["falua-n", false] },
};
// Footprint radius of each boat in tiles, for depth sorting and for keeping the lanes apart.
export const BOAT_RAD = { nau: 3, caravel: 1.4, fragata: 1.8, falua: 1.2 };
export const ANCHORED = [["nau", 34, -23, "nau-e"], ["nau", 100, -23, "nau-s"], ["caravel", 136, -23, "caravel-e"]];
// River traffic: type, lane y, west end, east end, start x, heading east or not. The pier splits the lane nearest the quay.
export const LANES = [["fragata", -10, 4, 109, 30, true], ["fragata", -10, 118, 148, 130, false], ["fragata", -30.5, 4, 148, 70, true], ["falua", -16.5, 4, 148, 90, false], ["falua", -34.5, 4, 148, 20, true]];

function addBoats() {
  for (const [type, x, y, still] of ANCHORED) boats.push({ type, x, y, still });
  for (const [type, y, x0, x1, x, east] of LANES) boats.push({ type, x, y, route: [[x0, y], [x1, y]], leg: east ? 1 : 0, speed: type === "falua" ? 0.9 : 0.6 });
}

const wakes = [];
function stepBoat(b, dt, t) {
  if (!b.route) return;
  if (b.wait > 0) return void (b.wait -= dt);
  const [tx, ty] = b.route[b.leg];
  const dx = tx - b.x,
    dy = ty - b.y,
    d = Math.hypot(dx, dy),
    s = b.speed * dt;
  b.vx = dx / d;
  b.vy = dy / d;
  if (d <= s) {
    b.leg = 1 - b.leg;
    b.wait = b.pause || 0;
  } else {
    b.x += b.vx * s;
    b.y += b.vy * s;
    const stern = b.type === "fragata" ? 1.2 : 0.9;
    if (Math.floor(t * 6) !== Math.floor((t - dt) * 6)) wakes.push({ x: b.x - b.vx * stern, y: b.y - b.vy * stern, age: 0 });
  }
}

function boatDrawable(b, t) {
  let name = b.still,
    flip = false;
  if (!name) {
    const sx = (b.vx ?? 1) + (b.vy ?? 0),
      sy = (b.vx ?? 1) - (b.vy ?? 0);
    const dir = sx >= 0 ? (sy >= 0 ? "e" : "n") : sy >= 0 ? "s" : "w";
    [name, flip] = VIEWS[b.type][dir];
  }
  const i = img[name];
  const [px, py] = toScreen(b.x, b.y, WATER_Z);
  const bob = Math.sin(t * 1.3 + b.x) > 0.2 ? 1 : 0;
  const rad = BOAT_RAD[b.type];
  return { canvas: i, flip, sx: Math.round(px - i.width / 2), sy: Math.round(py - i.height + 5 + bob), w: i.width, h: i.height, rect: [b.x - rad, b.y - rad, b.x + rad, b.y + rad] };
}

// ---- water glints, gulls and smoke ----
const glints = [];
const gulls = [];
const smokes = [];
const puffs = [];
function addAmbient() {
  for (let k = 0; k < 6000 && glints.length < 700; k++) {
    const x = W.x0 + r() * (W.x1 - W.x0),
      y = W.y0 + r() * -W.y0;
    if (matAt(x, y) === M.WATER && noise(x * 0.05, y * 0.35, 30) > 0.6) glints.push({ x, y, p: r() * 10, len: 2 + Math.floor(r() * 2) });
  }
  for (let k = 0; k < 14; k++) gulls.push({ cx: 10 + r() * 132, cy: -30 + r() * 34, rx: 4 + r() * 10, ry: 3 + r() * 6, z: 40 + r() * 50, p: r() * 6, w: 0.08 + r() * 0.1 });
  for (const c of complexes) for (const ch of c.chimneys || []) if (r() < 0.12) smokes.push(ch);
  smokes.push([32, 12.8, 10]); // tar cauldron in the shipyard
}

// Close off walkable pockets that cannot be reached from the square.
function keepReachable() {
  const seen = new Uint8Array(walk.length),
    q = [cellAt(76, 20)];
  seen[q[0]] = 1;
  for (let h = 0; h < q.length; h++) {
    const n = q[h],
      x = n % GX;
    for (const m of [x > 0 ? n - 1 : -1, x < GX - 1 ? n + 1 : -1, n - GX, n + GX])
      if (m >= 0 && m < walk.length && walk[m] && !seen[m]) (seen[m] = 1), q.push(m);
  }
  for (let n = 0; n < walk.length; n++) if (!seen[n]) walk[n] = 0;
}

export function initLife() {
  placeProps();
  keepReachable();
  cells = [...walk.keys()].filter((n) => walk[n]);
  for (let k = 0; k < 300; k++) spawn(pickKind(r));
  addBoats();
  addAmbient();
}

const near = new Map(); // people by tile, rebuilt each frame
export function stepLife(dt, t) {
  near.clear();
  for (const p of people) {
    const k = Math.floor(p.x) * 1024 + Math.floor(p.y);
    if (!near.has(k)) near.set(k, []);
    near.get(k).push(p);
  }
  for (const p of people) stepPerson(p, dt);
  for (const b of boats) stepBoat(b, dt, t);
  for (let k = wakes.length - 1; k >= 0; k--) if ((wakes[k].age += dt) > 2.4) wakes.splice(k, 1);
  if (Math.floor(t * 2) !== Math.floor((t - dt) * 2))
    for (const [x, y, z] of smokes) if (r() < 0.6) puffs.push({ x, y, z, age: 0, dx: 0.1 + r() * 0.15 });
  for (let k = puffs.length - 1; k >= 0; k--) {
    const p = puffs[k];
    p.age += dt;
    p.z += dt * 5;
    p.x += dt * p.dx;
    p.y += dt * p.dx * 0.5;
    if (p.age > 5) puffs.splice(k, 1);
  }
}

export function drawables(t) {
  return [...props, ...people.map(personDrawable), ...boats.map((b) => boatDrawable(b, t))];
}

// Drawn on the water, under every sprite.
export function drawWater(ctx, v, t) {
  for (const g of glints) {
    const [sx, sy] = toScreen(g.x + Math.sin(t * 0.2 + g.p) * 0.3, g.y, WATER_Z);
    if (sx < v.x0 - 4 || sx > v.x1 || sy < v.y0 || sy > v.y1) continue;
    const ph = (t * 0.45 + g.p) % 3;
    if (ph > 1) continue;
    ctx.fillStyle = ph > 0.3 && ph < 0.7 ? "#d6eef2" : "#8cc3d8";
    ctx.fillRect(Math.round(sx), Math.round(sy), g.len + (ph > 0.3 && ph < 0.7 ? 1 : 0), 1);
  }
  for (const w of wakes) {
    const [sx, sy] = toScreen(w.x, w.y, WATER_Z + 3); // at the hull's waterline, not under it
    ctx.fillStyle = w.age < 1.2 ? "#e3f2f4" : "#9fcde0";
    const spread = Math.round(w.age * 2.5);
    ctx.fillRect(Math.round(sx) - spread, Math.round(sy), 2, 1);
    ctx.fillRect(Math.round(sx) + spread, Math.round(sy), 2, 1);
  }
  // gull shadows on the water or the ground
  ctx.fillStyle = "rgba(20,30,40,0.25)";
  for (const g of gulls) {
    const [x, y] = gullAt(g, t);
    const [sx, sy] = toScreen(x, y, matAt(x, y) === M.WATER ? WATER_Z : 0);
    ctx.fillRect(Math.round(sx) - 2, Math.round(sy), 4, 1);
  }
}

function gullAt(g, t) {
  const a = t * g.w + g.p;
  return [g.cx + Math.cos(a) * g.rx, g.cy + Math.sin(a) * g.ry];
}

// Drawn above every sprite.
export function drawAir(ctx, v, t) {
  for (const p of puffs) {
    const [sx, sy] = toScreen(p.x, p.y, p.z);
    if (sx < v.x0 || sx > v.x1 || sy < v.y0 || sy > v.y1) continue;
    const a = 1 - p.age / 5,
      s = 2 + Math.floor(p.age * 0.8);
    ctx.fillStyle = `rgba(226,222,212,${(0.75 * a).toFixed(2)})`;
    ctx.fillRect(Math.round(sx - s / 2), Math.round(sy - s / 2), s, s);
  }
  for (const g of gulls) {
    const [x, y] = gullAt(g, t);
    const [sx, sy] = toScreen(x, y, g.z + Math.sin(t + g.p) * 3);
    const X = Math.round(sx),
      Y = Math.round(sy);
    const up = Math.sin(t * 7 + g.p * 5) > 0;
    ctx.fillStyle = "#2a1e1f";
    ctx.fillRect(X - 3, Y - (up ? 2 : 0), 1, 1);
    ctx.fillRect(X + 3, Y - (up ? 2 : 0), 1, 1);
    ctx.fillStyle = "#f2efe6";
    ctx.fillRect(X - 2, Y - (up ? 1 : 0), 2, 1);
    ctx.fillRect(X + 1, Y - (up ? 1 : 0), 2, 1);
    ctx.fillRect(X, Y, 1, 1);
  }
}
