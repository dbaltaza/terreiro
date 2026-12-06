// Draws each building complex as pixel-art sprites by ray-marching a height field.
// A complex is a set of lots; its roof follows the L-infinity distance to the outside,
// which gives hip roofs, courtyards and valleys for any shape made of rectangles.
// The colour of a wall is in fronts.js and that of a roof in roofs.js.
import { TW, TH, hash, noise, shade, mix, hex, frac, toScreen } from "./iso.js";
import { M, matAt, BELFRY, LANTERN } from "./world.js";
import { rowRuns } from "./light.js";
import { AR, archAt, belfry, BELL, CANT, CANT_D, DARK, frontState, G, GLASS, GLASS_HI, LEAF, LIGHT, LIME, OUT, stoneWall, TIMBER, vault, wall } from "./fronts.js";
import { capColor, capTop, chimneyColor, CLAY, dormerColor, FLAT, gableColor, isDome, roof, SLATE, slateOf, TILE, toneOf, TOWER_SLATE } from "./roofs.js";

export { wall, gableEnd } from "./fronts.js";
export { roofClay, GABLE_SHADE, gableColor } from "./roofs.js";

const ORANGES = ["#e8902e", "#d9761f"].map(hex);

const SEAM = 1.05; // how much lighter a ridge or hip is than its slopes
// Finished houses side by side share one roof, as in the Baixa: the ridge runs on along the street from
// house to house, and only the party walls (firewalls, drawn in addFeatures) rise through it. Each lot's
// `rg` is its roof group; a lot that cannot join keeps its building's group.
const JOINS = new Set(["pombal", "eclectic", "old"]);
const joinable = (a, b) => a.state === "done" && b.state === "done" && a.roof === b.roof && a.slope === b.slope && a.roof !== "flat" && ((JOINS.has(a.style) && JOINS.has(b.style)) || (a.style === "praca" && b.style === "praca" && a.roof === "tile"));
const touching = (a, b) => {
  const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0),
    oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return (Math.abs(ox) < 0.01 && oy > 0.2) || (Math.abs(oy) < 0.01 && ox > 0.2);
};
function roofGroups(c) {
  const up = c.lots.map((_, k) => k);
  const find = (k) => (up[k] === k ? k : (up[k] = find(up[k])));
  c.lots.forEach((a, i) => {
    for (let j = 0; j < i; j++) if (joinable(a, c.lots[j]) && touching(a, c.lots[j])) up[find(i)] = find(j);
  });
  c.lots.forEach((l, k) => {
    const root = find(k);
    l.rg = root === k && !c.lots.some((_, j) => j !== k && find(j) === k) ? l.group : -1 - root;
    l.rs = l.slope; // the roof's real pitch (roofs too wide for their height are laid lower: see below)
    l.rt = null;
  });
}

function prepare(c) {
  roofGroups(c);
  const blk = [CLAY[Math.floor(hash(c.bbox[0] * 4, c.bbox[1] * 4, 76) * CLAY.length)], hash(c.bbox[0] * 4, c.bbox[1] * 4, 75)];
  for (const l of c.lots) (l.cs = stageOf(l)), (l.blk = blk);
  const [bx0, by0, bx1, by1] = c.bbox;
  const nx = Math.round((bx1 - bx0) * G),
    ny = Math.round((by1 - by0) * G);
  const id = new Int16Array(nx * ny).fill(-1);
  const fill = (x0, y0, x1, y1, v) => {
    for (let j = Math.round((y0 - by0) * G); j < Math.round((y1 - by0) * G); j++)
      for (let i = Math.round((x0 - bx0) * G); i < Math.round((x1 - bx0) * G); i++) id[j * nx + i] = v;
  };
  c.lots.forEach((l, k) => fill(l.x0, l.y0, l.x1, l.y1, k));
  for (const h of c.holes) fill(...h, -1);

  // Distance from each cell to the outside of its roof group (its building), in cells. For a building
  // that runs with the grid, Chebyshev: straight courses of tiles, sharp hips and valleys, as a Pombaline
  // roof. For one that does not (its outline cut into many thin strips by the grid), Euclidean and
  // smoothed, so its roof slopes evenly over the steps of the outline instead of rippling.
  const d = new Float32Array(nx * ny);
  const grp = (k) => (k < 0 ? -1e9 : c.lots[k].rg);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = id[j * nx + i];
      if (k < 0) continue;
      let v = 1e9;
      for (const [di, dj] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) {
        const ii = i + di,
          jj = j + dj;
        const w = ii < 0 || jj < 0 || ii >= nx || grp(id[jj * nx + ii]) !== grp(k) ? 0 : d[jj * nx + ii];
        v = Math.min(v, w + 1);
      }
      d[j * nx + i] = v;
    }
  for (let j = ny - 1; j >= 0; j--)
    for (let i = nx - 1; i >= 0; i--) {
      const k = id[j * nx + i];
      if (k < 0) continue;
      let v = d[j * nx + i];
      for (const [di, dj] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
        const ii = i + di,
          jj = j + dj;
        const w = ii < 0 || jj < 0 || ii >= nx || jj >= ny || grp(id[jj * nx + ii]) !== grp(k) ? 0 : d[jj * nx + ii];
        v = Math.min(v, w + 1);
      }
      d[j * nx + i] = v;
    }
  const boxes = new Map();
  c.lots.forEach((l) => {
    if (l.x1 <= l.x0 || l.y1 <= l.y0) return; // (a house swallowed by a great building)
    const b = boxes.get(l.rg) || { box: [nx, ny, 0, 0], n: 0, thin: 0 };
    b.box = [Math.min(b.box[0], Math.round((l.x0 - bx0) * G)), Math.min(b.box[1], Math.round((l.y0 - by0) * G)), Math.max(b.box[2], Math.round((l.x1 - bx0) * G)), Math.max(b.box[3], Math.round((l.y1 - by0) * G))];
    b.n++;
    if (Math.min(l.x1 - l.x0, l.y1 - l.y0) <= 1) b.thin++;
    boxes.set(l.rg, b);
  });
  for (const [gr, { box, n: count, thin }] of boxes) {
    if (count < 5 || thin < count * 0.6) continue; // runs with the grid: keep the Chebyshev roof
    const [i0, j0, i1, j1] = box;
    const w = i1 - i0 + 2,
      h = j1 - j0 + 2;
    const f = new Float64Array(w * h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const ii = i0 + i - 1,
          jj = j0 + j - 1;
        const k = ii < 0 || jj < 0 || ii >= nx || jj >= ny ? -1 : id[jj * nx + ii];
        f[j * w + i] = k >= 0 && c.lots[k].rg === gr ? 1e12 : 0;
      }
    edt(f, w, h);
    const e = new Float32Array(w * h);
    for (let n = 0; n < w * h; n++) e[n] = Math.sqrt(f[n]);
    for (let j = 1; j < h - 1; j++)
      for (let i = 1; i < w - 1; i++) {
        const n = (j0 + j - 1) * nx + i0 + i - 1,
          k = id[n];
        if (k < 0 || c.lots[k].rg !== gr) continue;
        let v = e[j * w + i];
        // smooth away from the eaves
        if (v >= 2.5) {
          let sum = 0,
            cnt = 0;
          for (let b = -2; b <= 2; b++)
            for (let a = -2; a <= 2; a++) {
              const jj = j + b,
                ii = i + a;
              if (jj < 0 || ii < 0 || jj >= h || ii >= w || f[jj * w + ii] === 0) continue;
              sum += e[jj * w + ii];
              cnt++;
            }
          v = Math.min(v, sum / cnt + 0.35);
        }
        d[n] = v;
      }
  }
  for (let n = 0; n < d.length; n++) d[n] = (d[n] - 0.5) / G; // tiles from cell centre to the eave line
  lowerWideRoofs(c, id, d);

  const g = { c, bx0, by0, nx, ny, id, d, ext: new Float32Array(nx * ny), extT: new Uint8Array(nx * ny) };
  addFeatures(g);
  // highest point of each cell, so the march can skip air cheaply
  g.top = new Float32Array(nx * ny);
  for (let n = 0; n < nx * ny; n++) {
    const k = id[n];
    if (k < 0) continue;
    const l = c.lots[k];
    g.top[n] = Math.max(g.ext[n], l.eave + Math.min(l.slope * (d[n] + 1 / G), l.cap)) + 0.5;
  }
  return g;
}

// A roof that would top out at its cap before reaching its ridge would end in a flat plateau: it is laid at
// a lower pitch instead, so that its slopes meet. And the river towers get their domes.
const DOME_IN = 0.33; // (tiles)
function lowerWideRoofs(c, id, d) {
  const most = new Map();
  for (let n = 0; n < d.length; n++) if (id[n] >= 0) most.set(c.lots[id[n]].rg, Math.max(most.get(c.lots[id[n]].rg) || 0, d[n]));
  const scale = new Map();
  c.lots.forEach((l) => {
    const m = most.get(l.rg) || 0;
    if (l.state === "cage" && isDome(l) && m) return void scale.set(l.rg, 30 / (m * l.slope)); // the tower going up: a low frame for now, not the height of its dome
    if ((l.state !== "done" && l.state !== "cage") || (l.roof !== "tile" && l.roof !== "slate") || !l.slope || scale.has(l.rg)) return; // (a roof frame meets at its ridge too)
    if (isDome(l)) scale.set(l.rg, l.cap / (m * l.slope));
    else scale.set(l.rg, l.slope * m > l.cap ? Math.max(l.cap / (m * l.slope), 0.35) : 1);
  });
  c.lots.forEach((l) => {
    if (scale.has(l.rg)) l.rs = l.slope * scale.get(l.rg);
  });
  for (let n = 0; n < d.length; n++) {
    if (id[n] < 0) continue;
    const l = c.lots[id[n]],
      f = scale.get(l.rg);
    if (f === undefined || d[n] <= 0) continue;
    d[n] *= f;
    if (isDome(l) && l.state === "done") {
      // a quarter circle: rising sheer from a walk of lead a third of a tile inside the balustrade (from the eaves themselves, its
      // shoulder stood on the rail and read as a soft ramp), rounding over to the top
      const m = most.get(l.rg) * f,
        ins = Math.min(DOME_IN * G * f, m * 0.3),
        e = Math.max(0, d[n] - ins) / (m - ins);
      d[n] = m * Math.sqrt(Math.max(0, 1 - (1 - e) ** 2));
    }
  }
}

// Squared Euclidean distance transform of f in place (0 = outside, large = inside), rows then columns.
function edt(f, w, h) {
  const m = Math.max(w, h);
  const line = new Float64Array(m),
    out = new Float64Array(m),
    v = new Int32Array(m),
    z = new Float64Array(m + 1);
  const pass = (n) => {
    let k = 0;
    v[0] = 0;
    z[0] = -Infinity;
    z[1] = Infinity;
    for (let q = 1; q < n; q++) {
      let s = (line[q] + q * q - (line[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k--;
        s = (line[q] + q * q - (line[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      out[q] = (q - v[k]) ** 2 + line[v[k]];
    }
  };
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) line[i] = f[j * w + i];
    pass(w);
    for (let i = 0; i < w; i++) f[j * w + i] = out[i];
  }
  for (let i = 0; i < w; i++) {
    for (let j = 0; j < h; j++) line[j] = f[j * w + i];
    pass(h);
    for (let j = 0; j < h; j++) f[j * w + i] = out[j];
  }
}

// Probe results, kept in module state to avoid allocations in the inner loop.
let pK = -1,
  pH = 0,
  pT = 0,
  pD = 0;

function dAt(g, i, j, gr) {
  if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return -0.5 / G;
  const kk = g.id[j * g.nx + i];
  return kk < 0 || g.c.lots[kk].rg !== gr ? -0.5 / G : g.d[j * g.nx + i];
}

function roofDist(g, x, y, k) {
  const gr = g.c.lots[k].rg;
  const fx = (x - g.bx0) * G - 0.5,
    fy = (y - g.by0) * G - 0.5;
  const i0 = Math.floor(fx),
    j0 = Math.floor(fy),
    tx = fx - i0,
    ty = fy - j0;
  const a = dAt(g, i0, j0, gr),
    b = dAt(g, i0 + 1, j0, gr),
    cc = dAt(g, i0, j0 + 1, gr),
    e = dAt(g, i0 + 1, j0 + 1, gr);
  return a + (b - a) * tx + (cc - a) * ty + (a - b - cc + e) * tx * ty;
}

function probe(g, x, y) {
  const i = Math.floor((x - g.bx0) * G),
    j = Math.floor((y - g.by0) * G);
  if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return (pK = -1);
  const n = j * g.nx + i;
  pK = g.id[n];
  if (pK < 0) return pK;
  const l = g.c.lots[pK];
  pD = roofDist(g, x, y, pK);
  pH = l.eave + Math.min(l.slope * Math.max(pD, 0), l.cap);
  pT = 0;
  if (g.extT[n] === 2) {
    const h = dormerH(g.dormers[g.dormAt[n] - 1], x, y);
    if (h > pH) (pH = h), (pT = 2);
  } else if (g.extT[n] === 8) {
    const h = boxH(g.boxes[g.boxAt[n] - 1], x, y);
    if (h > pH) (pH = h), (pT = 8);
  } else if (g.ext[n] > pH) {
    pH = g.ext[n];
    pT = g.extT[n];
  }
  return pK;
}

// A dormer: a small gabled window standing on a slope that faces the viewer. `ax` is the eave it looks over
// (S or E), `c` its middle along that eave, `f` the plane of its front; behind that its little roof runs back
// until it dies into the big one.
// What stands up from a roof, square in plan, walled to `wall` and rising `rise` above that to a point: a
// mirante, the glazed lookout of a Lisbon house; the lantern on a dome; the spire on a church tower.
const SPIRE = 54;
const RAIL = 12; // the stone balustrade round a river tower's dome
// A church tower ends in a spire with a gilt ball and a cross; so does the bell tower of a parish house (BELFRY, world.js).
const hasSpire = (l) => (l.style === "church" || l.tower) && (l.tower || (l.eave >= 70 && !l.front));
const spireTop = (l) => (l.tower ? BELFRY.wall + BELFRY.rise : l.eave + SPIRE);
// What stands on the cornice at the middle of a front, over its balustrade: a pediment, as a wedge of stone two cells thick that is
// `rise` px higher in the middle than at its ends, `half` tiles each way. On the river towers 3 bays wide (48 px) and 12 px high over the
// 12 px balustrade; on a public work a little broader, 10 px over the 4 px one.
// And on the church's front, between its towers, a stone gable against its roof, so that it reads as a Lisbon church and not a
// northern one: 1.2 tiles each way, 12 px high on a base of 2.
const churchFront = (l) => l.style === "church" && l.front;
const pedimentOf = (l) => (isDome(l) ? { half: 1.5, rise: 12, base: RAIL } : churchFront(l) ? { half: 1.2, rise: 12, base: 2 } : { half: 2, rise: 10, base: 4 });
const hasPediment = (l) => isDome(l) || l.pavilion || churchFront(l);
function boxH(b, x, y) {
  const a = Math.max(Math.abs(x - b.x) / b.hw, Math.abs(y - b.y) / b.hw);
  if (a >= 1) return -1;
  // a bell tower's cupola: a low dome, on it a small lantern with a cap
  if (b.kind === "belfry") return b.wall + capProfile(b.cap, a);
  // the lantern of a river tower: an onion cap, steep at its foot and drawn out to a point
  if (b.kind === "lantern") return b.wall + b.rise * Math.pow(1 - a, 0.6);
  return b.wall + (1 - a) * b.rise;
}
// The cap of a parish bell tower, px over its cornice at `a` of the way from its middle to its edge: a lead cupola, a low dome with a
// small lantern on it; a stone pyramid on a low drum, a gilt ball at its point; or an open lantern, a square stage of stone arches on a
// ledge, under a small dome and its ball.
export function capProfile(kind, a) {
  if (kind === "pyramid") return a < 0.1 ? 34 : 3 + (1 - a) * 29;
  if (kind === "lantern") return a < 0.12 ? 34 : a < 0.72 ? 23 + 7 * Math.sqrt(Math.max(0, 1 - (a / 0.72) ** 2)) : 3;
  return a < 0.4 ? 28 + ((0.4 - a) / 0.4) * 6 : 18 * Math.sqrt(Math.max(0, 1 - ((a - 0.4) / 0.6) ** 2));
}
const DORMER = { w: 0.27, q: 0.3, wall: 5.6, gable: 2.6 };
function dormerH(dm, x, y) {
  const p = dm.ax === "S" ? x - dm.c : y - dm.c,
    q = dm.ax === "S" ? y - dm.f : dm.f - x;
  if (q < 0 || Math.abs(p) >= DORMER.w) return -1;
  return dm.wall + ((DORMER.w - Math.abs(p)) / DORMER.w) * DORMER.gable;
}

// The courtyard of a Pombaline block, the ground inside its four ranges of houses ([x0, y0, x1, y1]), or null.
export function yardOf(c) {
  if (c.lots.length < 4 || !c.lots.every((l) => l.style === "pombal")) return null;
  const yd = [c.bbox[0] + 3.5, c.bbox[1] + 3.5, c.bbox[2] - 3.5, c.bbox[3] - 3.5];
  if (yd[2] - yd[0] < 1 || yd[3] - yd[1] < 1) return null;
  if (c.lots.some((l) => l.x0 < yd[2] && l.x1 > yd[0] && l.y0 < yd[3] && l.y1 > yd[1])) return null;
  return yd;
}
// A stone pine's crown: a flat umbrella `r` tiles across its middle and `crown` px thick; a short pine's top, `short` px up.
export const PINE = { r: 0.9, crown: 6, short: 26, cover: 8 }; // (`cover`: how much of the trunk under it its own front rim hides, px)
const pinesIn = (c) => hash(c.bbox[0], c.bbox[1], 81) < 0.5; // (a courtyard with pines in it, about half: see addFeatures)
export const LINE_Z = 32; // how high the washing lines are strung, px
export const ORANGE_TOP = 22; // and the top of an orange tree's crown, under them
// Which courtyards have washing strung across them, and where (chosen by where the block stands, so always the same ones):
// about one in three (half of those with no pines, where a line of 4 to 8 tiles fits). One or two lines 32 px up, near the far side of the yard,
// where they are seen over the houses in front; and a vine or an orange tree at the far corner.
export function yardLines(c) {
  const yd = yardOf(c);
  const [bx, by] = c.bbox;
  if (!yd || pinesIn(c) || hash(bx, by, 84) >= 0.5) return null;
  const [x0, y0, x1, y1] = yd,
    okX = x1 - x0 >= 4 && x1 - x0 <= 8,
    okY = y1 - y0 >= 4 && y1 - y0 <= 8;
  if (!okX && !okY) return null;
  const alongX = okX && (!okY || hash(bx, by, 85) < 0.5),
    two = hash(bx, by, 86) < 0.5 && (alongX ? y1 - y0 : x1 - x0) >= 3;
  const lines = [];
  for (let k = 0; k < (two ? 2 : 1); k++) {
    const off = 0.8 + k * 1.05,
      sag = 2 + Math.round(hash(bx, by, 90 + k));
    lines.push(alongX ? { a: [x0, y1 - off], b: [x1, y1 - off], z: LINE_Z, sag } : { a: [x0 + off, y0], b: [x0 + off, y1], z: LINE_Z, sag });
  }
  return { yard: yd, lines, green: hash(bx, by, 104) < 0.5 ? "vine" : "orange" };
}

function addFeatures(g) {
  const { c, nx, ny, id, d, ext, extT } = g;
  c.chimneys = [];
  const set = (i, j, h, t) => {
    if (i < 0 || j < 0 || i >= nx || j >= ny) return;
    const n = j * nx + i;
    if (h > ext[n]) (ext[n] = h), (extT[n] = t);
  };
  const roofAt = (i, j) => {
    const l = c.lots[id[j * nx + i]];
    return l.eave + Math.min(l.slope * d[j * nx + i], l.cap);
  };
  const cellOf = (x, y) => [Math.floor((x - g.bx0) * G), Math.floor((y - g.by0) * G)];
  const lotAt = (x, y) => {
    const [i, j] = cellOf(x, y);
    return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : id[j * nx + i];
  };
  const dAtPt = (x, y) => {
    const [i, j] = cellOf(x, y);
    return d[j * nx + i];
  };
  // Dormers: over every second or third window, on the slopes that face the viewer (those behind would show
  // only the backs of them), and only where the slope runs true: not on a hip, a valley or a shared wall.
  g.dormers = [];
  g.dormAt = new Int16Array(nx * ny);
  c.lots.forEach((l, k) => {
    if (l.state !== "done" || l.roof !== "tile" || (l.style !== "pombal" && l.style !== "praca")) return;
    const seen = hash(l.b, 3, 70);
    if (l.style === "pombal" && seen < 0.2) return; // (not every house has its attic lived in)
    const stride = l.style === "praca" ? 2 : seen < 0.6 ? 2 : 3,
      own = l.rs / l.slope;
    const add = (ax, x0, x1, base) => {
      const len = x1 - x0,
        bays = Math.max(1, Math.round(len)),
        bw = len / bays;
      for (let b = (l.style === "praca" ? 0 : Math.floor(seen * 7)) % stride; b < bays; b += stride) {
        const c0 = x0 + (b + 0.5) * bw,
          dq = (ax === "S" ? 1 : -1) * DORMER.q,
          f = base + dq;
        const pt = (p, q) => (ax === "S" ? [c0 + p, base + (dq > 0 ? q : -q)] : [base - q, c0 + p]);
        const true_ = (p, q) => {
          const [px, py] = pt(p, q);
          return lotAt(px, py) === k && Math.abs(dAtPt(px, py) / own - q) < 0.1;
        };
        if (!true_(0, DORMER.q) || !true_(-DORMER.w - 0.05, DORMER.q) || !true_(DORMER.w + 0.05, DORMER.q) || !true_(0, 0.9)) continue;
        const sill = l.rs * DORMER.q,
          dm = { ax, c: c0, f, wall: l.eave + sill + DORMER.wall, sill: l.eave + sill };
        g.dormers.push(dm);
        const peak = dm.wall + DORMER.gable,
          back = (peak - l.eave) / l.rs + 0.1; // how far back from the eave it dies into the roof
        const [x_0, y_0] = ax === "S" ? [c0 - DORMER.w, f] : [base - back, c0 - DORMER.w],
          [x_1, y_1] = ax === "S" ? [c0 + DORMER.w, base + back] : [f, c0 + DORMER.w];
        const [i0, j0] = cellOf(x_0, y_0),
          [i1, j1] = cellOf(x_1, y_1);
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            if (i < 0 || j < 0 || i >= nx || j >= ny || id[j * nx + i] !== k) continue;
            const n = j * nx + i;
            if (ext[n] < peak) (ext[n] = peak), (extT[n] = 2), (g.dormAt[n] = g.dormers.length);
          }
      }
    };
    add("S", l.x0, l.x1, l.y0);
    add("E", l.y0, l.y1, l.x1);
  });
  // Firewalls: the party wall between two houses under one roof rises through it, capped with stone, as the
  // rules of the rebuilding demanded, to keep a fire to the house it starts in.
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const k = id[j * nx + i];
      if (k < 0) continue;
      const l = c.lots[k];
      for (const m of [j * nx + i + 1, (j + 1) * nx + i]) {
        const q = id[m] < 0 ? null : c.lots[id[m]];
        if (!q || q.rg !== l.rg || q.b === l.b || q.eave !== l.eave || q.style === "praca") continue;
        set(i, j, Math.max(roofAt(i, j), roofAt(m % nx, Math.floor(m / nx))) + 1.4, 5);
      }
    }
  // A stone balustrade along the eaves of the grand roofs: the river towers, the palace, the theatre.
  c.lots.forEach((l, k) => {
    const grand = l.state === "done" && ((l.style === "praca" && l.roof === "slate") || l.style === "palace" || l.style === "theatre" || l.pavilion || churchFront(l));
    if (!grand) return;
    const [i0, j0] = cellOf(l.x0, l.y0),
      [i1, j1] = cellOf(l.x1 - 0.01, l.y1 - 0.01);
    const ped = hasPediment(l) ? pedimentOf(l) : null;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        if (i < 0 || j < 0 || i >= nx || j >= ny || id[j * nx + i] !== k) continue;
        if (churchFront(l)) {
          // the church: its pediment only, on its south front (no balustrade round it)
          const x = g.bx0 + (i + 0.5) / G,
            r = ped.rise * (1 - Math.abs(x - (l.x0 + l.x1) / 2) / ped.half);
          if (j - j0 < 2 && r > 0) set(i, j, l.eave + ped.base + r, 6);
          continue;
        }
        if (!(isDome(l) ? Math.min(i - i0, i1 - i, j - j0, j1 - j) < 2 : (d[j * nx + i] * l.slope) / l.rs < 0.2)) continue;
        let h = l.eave + (isDome(l) ? RAIL : 4);
        if (ped) {
          // on each of the two fronts the camera sees (the one on y0 and the one on x1), the pediment over its middle
          const x = g.bx0 + (i + 0.5) / G,
            y = g.by0 + (j + 0.5) / G;
          if (j - j0 < 2) h = Math.max(h, l.eave + ped.base + Math.max(0, ped.rise * (1 - Math.abs(x - (l.x0 + l.x1) / 2) / ped.half)));
          if (i1 - i < 2) h = Math.max(h, l.eave + ped.base + Math.max(0, ped.rise * (1 - Math.abs(y - (l.y0 + l.y1) / 2) / ped.half)));
        }
        set(i, j, h, 6);
      }
  });
  // Spires, lanterns and mirantes.
  g.boxes = [];
  g.boxAt = new Int16Array(nx * ny);
  const box = (l, k, kind, x, y, hw, wall, rise) => {
    g.boxes.push({ kind, x, y, hw, wall, rise, cap: l.capKind });
    const [i0, j0] = cellOf(x - hw, y - hw),
      [i1, j1] = cellOf(x + hw, y + hw);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        if (i < 0 || j < 0 || i >= nx || j >= ny || id[j * nx + i] !== k) continue;
        const n = j * nx + i;
        ext[n] = Math.max(ext[n], wall + rise);
        extT[n] = 8;
        g.boxAt[n] = g.boxes.length;
      }
  };
  c.lots.forEach((l, k) => {
    if (l.state !== "done" || l.x1 <= l.x0 || l.y1 <= l.y0) return;
    const mx = (l.x0 + l.x1) / 2,
      my = (l.y0 + l.y1) / 2;
    if (l.tower) box(l, k, "belfry", l.side === "E" ? l.x1 - BELFRY.hw : mx, l.side === "S" ? l.y0 + BELFRY.hw : my, BELFRY.hw, BELFRY.wall, BELFRY.rise);
    else if (l.pavilion) box(l, k, "pavilion", mx, my, 2.2, l.eave + l.cap + 4, 14); // a public work's roof is broken by a pavilion in the middle, over its central bay
    else if (hasSpire(l)) box(l, k, "spire", mx, my, Math.min(l.x1 - l.x0, l.y1 - l.y0) / 2 - 0.1, l.eave, SPIRE);
    else if (isDome(l)) box(l, k, "lantern", mx, my, 0.7, l.eave + l.cap + LANTERN.wall, LANTERN.rise);
    else if (l.style === "pombal" && l.roof === "tile" && hash(l.b, 9, 80) < 0.2 && lotAt(mx, my) === k && dAtPt(mx, my) * (l.slope / l.rs) > 1.1) {
      const [i, j] = cellOf(mx, my);
      box(l, k, "mirante", mx, my, 0.55, roofAt(i, j) + 8, 5);
    }
  });
  // Stone pines on the castle's hilltop: those on the map, and more among them every few tiles.
  g.trees = [];
  c.lots.forEach((l, k) => {
    if (l.fort !== "hill") return;
    const spots = [];
    for (let y = Math.ceil(l.y0 / 2.6) * 2.6; y < l.y1; y += 2.6)
      for (let x = Math.ceil(l.x0 / 2.6) * 2.6; x < l.x1; x += 2.6) if (hash(Math.round(x * 3), Math.round(y * 3), 60) < 0.45) spots.push([x + hash(x, y, 61) - 0.5, y + hash(y, x, 62) - 0.5]);
    for (const [x, y] of spots) {
      if (x < l.x0 + 0.8 || x > l.x1 - 0.8 || y < l.y0 + 0.8 || y > l.y1 - 0.8) continue;
      if (g.trees.some(([a, b]) => Math.hypot(a - x, b - y) < 1.6)) continue;
      const top = l.eave + 19 + Math.round(hash(x, y, 63) * 6); // (trunks of 10 to 15 px)
      g.trees.push([x, y, top]);
      for (let j = Math.floor((y - PINE.r - g.by0) * G); j <= Math.floor((y + PINE.r - g.by0) * G); j++)
        for (let i = Math.floor((x - PINE.r - g.bx0) * G); i <= Math.floor((x + PINE.r - g.bx0) * G); i++) if (i >= 0 && j >= 0 && i < nx && j < ny && id[j * nx + i] === k) set(i, j, top, 3);
    }
  });
  // A stone pine or two in the courtyards, at the far end. Where the houses in front stand finished and hide its trunk, its crown
  // just clears them (worked out along the line down the screen from the trunk: what stands t tiles nearer hides it up to its height
  // less 16 px a tile); where its foot is seen, over a cage, a ruin, a cleared plot or a yard big enough to see into, it is a short
  // pine on the yard's floor. (A crown 60 px up on a bare pole over the open ground in front read as a lollipop.)
  const yard = c.parts.length === 1 && yardOf(c);
  if (yard) {
    const [x0, y0, x1, y1] = yard;
    const hidden = (x, y) => {
      let hz = 0;
      for (let t = 0; t < 8; t += 1 / (2 * G)) {
        const [i, j] = cellOf(x + t, y - t);
        if (i < 0 || j < 0 || i >= nx || j >= ny) break;
        const k = id[j * nx + i];
        if (k >= 0 && c.lots[k].state === "done") hz = Math.max(hz, roofAt(i, j) - 16 * t);
      }
      return hz;
    };
    if (x1 - x0 >= 1.6 && y1 - y0 >= 1.6 && pinesIn(c)) {
      const many = x1 - x0 > 3 && hash(c.bbox[0], c.bbox[1], 82) < 0.25 ? 2 : 1,
        inX = Math.min(0.9, (x1 - x0) / 2),
        inY = Math.min(0.9, (y1 - y0) / 2);
      for (let t = 0; t < many; t++) {
        const x = x0 + inX + t * 1.9,
          y = y1 - inY - t * 0.5,
          hz = hidden(x, y),
          top = hz > PINE.short - PINE.cover ? Math.min(70, Math.ceil(hz) + PINE.crown + PINE.cover + Math.round(hash(x, y, 83) * 3)) : PINE.short + Math.round(hash(x, y, 83) * 4);
        g.trees.push([x, y, top, undefined, top - PINE.crown - 13]); // (the trunk forks 13 px under the crown, so that the fork shows under its front rim)
        const [i0, j0] = cellOf(x - PINE.r - 0.1, y - PINE.r - 0.1),
          [i1, j1] = cellOf(x + PINE.r + 0.1, y + PINE.r + 0.1);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (i >= 0 && j >= 0 && i < nx && j < ny && id[j * nx + i] < 0) (ext[j * nx + i] = top), (extT[j * nx + i] = 3);
      }
    }
  }
  // Life at height in one courtyard in three, since most of a courtyard's floor is hidden by the houses in front of it:
  // washing on a line or two across it, each tied between two finished houses, and at its far corner a vine up the
  // wall or a little orange tree. (No courtyard of the map is 8 x 8 tiles or more, so none has a scene on its floor.)
  g.lines = [];
  g.vines = [];
  const yl = c.parts.length === 1 ? yardLines(c) : null;
  if (yl) {
    const [x0, , , y1] = yl.yard;
    const done = (x, y) => {
      const k = lotAt(x, y);
      return k >= 0 && c.lots[k].state === "done";
    };
    for (const ln of yl.lines) {
      const [ax, ay] = ln.a,
        [bx, by] = ln.b,
        len = Math.hypot(bx - ax, by - ay),
        [dx, dy] = [(bx - ax) / len, (by - ay) / len];
      if (done(ax - dx * 0.2, ay - dy * 0.2) && done(bx + dx * 0.2, by + dy * 0.2)) g.lines.push(ln);
    }
    if (yl.green === "orange") {
      const x = x0 + 0.65,
        y = y1 - 0.65;
      g.trees.push([x, y, ORANGE_TOP, "orange"]);
      const [i0, j0] = cellOf(x - 0.7, y - 0.7),
        [i1, j1] = cellOf(x + 0.7, y + 0.7);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (i >= 0 && j >= 0 && i < nx && j < ny && id[j * nx + i] < 0) (ext[j * nx + i] = ORANGE_TOP), (extT[j * nx + i] = 3);
    } else if (done(x0 + 0.5, y1 + 0.2)) {
      // up the far wall (the inside of the range at the back, which faces the viewer) from the corner: a tile or two of it,
      // to a ragged top two or three storeys up
      g.vines.push({ y: y1, u0: x0, u1: x0 + 1.1 + hash(x0, y1, 88) * 0.9, top: 28 + Math.round(hash(y1, x0, 89) * 10) });
    }
  }
  // A lift room on the flat roof of a modern block.
  c.lots.forEach((l, k) => {
    if (l.roof !== "flat" || l.state !== "done" || (l.x1 - l.x0) * (l.y1 - l.y0) < 4) return;
    const mx = (l.x0 + l.x1) / 2,
      my = (l.y0 + l.y1) / 2;
    for (let j = Math.floor((my - 0.3 - g.by0) * G); j < Math.floor((my + 0.3 - g.by0) * G); j++)
      for (let i = Math.floor((mx - 0.4 - g.bx0) * G); i < Math.floor((mx + 0.4 - g.bx0) * G); i++) if (i >= 0 && j >= 0 && i < nx && j < ny && id[j * nx + i] === k) set(i, j, l.eave + 7, 4);
  });
  // Chimneys near the ridge of each finished house.
  const groupArea = new Map(),
    biggest = new Map();
  c.lots.forEach((l, k) => {
    if (l.x1 <= l.x0 || l.y1 <= l.y0) return; // (a house swallowed by a great building)
    const a = (l.x1 - l.x0) * (l.y1 - l.y0);
    groupArea.set(l.group, (groupArea.get(l.group) || 0) + a);
    const b = biggest.get(l.group);
    if (b === undefined || a > (c.lots[b].x1 - c.lots[b].x0) * (c.lots[b].y1 - c.lots[b].y0)) biggest.set(l.group, k);
  });
  c.lots.forEach((l, k) => {
    if (l.state !== "done" || l.roof !== "tile" || l.style === "shed" || l.style === "church" || biggest.get(l.group) !== k) return;
    const n = l.style === "warehouse" ? 1 : Math.max(1, Math.round(groupArea.get(l.group) / 14));
    for (let m = 0; m < n; m++) {
      let best = -1,
        bi = 0,
        bj = 0;
      for (let t = 0; t < 30; t++) {
        const i = Math.floor((l.x0 - g.bx0) * G + hash(k, m, t) * (l.x1 - l.x0) * G),
          j = Math.floor((l.y0 - g.by0) * G + hash(m, t, k) * (l.y1 - l.y0) * G);
        if (i < 1 || j < 1 || i >= nx - 3 || j >= ny - 3 || id[j * nx + i] !== k) continue;
        const cx = g.bx0 + (i + 1) / G,
          cy = g.by0 + (j + 1) / G;
        if (extT[j * nx + i] === 8 || extT[j * nx + i + 2] === 8 || extT[(j + 2) * nx + i] === 8) continue;
        if (c.chimneys.some(([a, b]) => Math.hypot(a - cx, b - cy) < 2.5)) continue;
        const v = d[j * nx + i] + hash(t, k, m) * 0.3;
        if (v > best) (best = v), (bi = i), (bj = j);
      }
      if (best < 0) continue;
      const top = roofAt(bi, bj) + 6;
      (c.chimneys ||= []).push([g.bx0 + (bi + 1) / G, g.by0 + (bj + 1) / G, top]);
      // a plain rectangular stack, longer one way than the other
      const long = hash(k, m, 72) < 0.5;
      for (let a = 0; a < (long ? 3 : 2); a++) for (let b = 0; b < (long ? 2 : 3); b++) set(bi + a, bj + b, top, 1);
    }
  });
}

// How far in from the outside the last probe was, in tiles, whatever pitch its roof was laid at.
const inFrom = (l) => (l.rs ? (pD * l.slope) / l.rs : pD);
// Is (x, y, z) inside solid matter? Timber frames and ruins are mostly air.
function solid(g, x, y, z) {
  const i = Math.floor((x - g.bx0) * G),
    j = Math.floor((y - g.by0) * G);
  if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return (pK = -1), false;
  const n = j * g.nx + i;
  if (g.id[n] < 0 && g.extT[n] === 3 && z <= g.ext[n] && tree(g, x, y, z)) return (pK = 0), (pT = 3), true; // a courtyard's tree
  if (g.id[n] < 0 || z > g.top[n]) return (pK = g.id[n]), false;
  const lt = g.c.lots[g.id[n]];
  if (lt.state === "plan") return (pK = g.id[n]), false;
  if (lt.style === "arch") return (pK = g.id[n]), (pT = 0), arch(lt, x, y, z);
  if (lt.style === "castle") {
    pK = g.id[n];
    pT = 0;
    if (castle(lt, x, y, z)) return true;
    if (g.extT[n] === 3 && z <= g.ext[n] && tree(g, x, y, z)) return (pT = 3), true;
    return false;
  }
  if (lt.state === "done" && z <= lt.eave) return (pK = g.id[n]), (pT = 0), true;
  if (probe(g, x, y) < 0) return false;
  const l = g.c.lots[pK];
  if (pT && z <= pH) return true;
  if (l.cs) return cage(g, l, l.cs, x, y, z);
  if (z > pH) return false;
  if (l.state === "done") return true;
  const ex = Math.min(x - l.x0, l.x1 - x),
    ey = Math.min(y - l.y0, l.y1 - y);
  const B = l.build; // the work in hand on it, and how far it has gone
  if (l.state === "ruin") {
    if (Math.min(ex, ey) > 0.22) return false;
    // what the earthquake left: walls broken off in courses, the corners standing highest, the empty
    // openings of doors and windows still in them
    const along = ex < ey ? y : x,
      fromCorner = ex < ey ? Math.min(y - l.y0, l.y1 - y) : Math.min(x - l.x0, l.x1 - x);
    const raw = 9 + 24 * noise(along * 1.1, l.x0 + l.y0, 7) + 16 * Math.max(0, 1 - fromCorner / 1.1) - 7 * hash(Math.floor(along * 3), 3);
    const top = Math.min(Math.floor(raw / 3) * 3, l.eave - 4) * (B?.ph === "clear" ? 1 - 0.65 * B.f : 1); // the rubble carted away
    if (z > top) return false;
    const fa = frac(along);
    if (fa > 0.32 && fa < 0.68) {
      if (z > 16) {
        const lv = (z - 16) % 12;
        if (lv > 2 && lv < 9.5 && z < top - 1.5) return false;
      } else if (Math.floor(along) % 2 === 0 && z < 12 && z < top - 1.5) return false;
    }
    return true;
  }
  return false;
}

// ---- Houses going up ----
// What stands of a house being built, worked out each time its block is drawn and kept on the lot (`l.cs`): how
// high its stone ground floor has risen (`stone`, px), how many storeys of its timber cage are raised (`up`, of `n`,
// each `sh` px tall, the last ending at the eave), how far the lime has come up the panels (`lime`, in storeys:
// see limeOf), whether the rafters are on, and how far up them the tiles have come (a share of the roof). Null for a
// lot not going up. The stages follow the work in hand (`l.build`): the walls of the ground floor, the frame rising
// storey by storey with the lime filling its panels from the bottom a storey and a half behind, then the rafters and
// the tiles from the eaves up. (`l.found`: what the lot was when the city was laid out, or "ruin" once it fell to one.)
export function stageOf(l) {
  const B = l.build;
  const n = Math.max(1, Math.round((l.eave - 16) / 12)),
    st = { stone: 16, up: n, n, sh: (l.eave - 16) / n, lime: 0, rafters: false, tiles: 0 };
  if (l.state === "ruin") return B?.ph === "walls" ? { ...st, stone: Math.min(16, Math.ceil((16 * B.f) / 3) * 3), up: 0 } : null;
  if (l.state !== "cage") return null;
  // a cage as the city found it, with no work in hand: framed to the eaves, its panels filled from a little of the
  // way up to all of it, and the rafters on most (each its own, so that the cages of 1765 show every stage there is)
  const h = hash(Math.round(l.x0 * 8), Math.round(l.y0 * 8), 93),
    found = { ...st, lime: n * (0.45 + 0.8 * h), rafters: h > 0.3 };
  // (a cage found standing has its frame up: its frame stage is the lime filling it, going on from where it was found,
  // never back; a house come up from a ruin raises its frame storey by storey)
  if (B?.ph === "frame") return l.found === "cage" ? { ...found, lime: Math.max(found.lime, n * (0.3 + 0.9 * B.f)) } : { ...st, up: Math.max(1, Math.ceil(n * B.f - 1e-6)), lime: n * B.f };
  if (B?.ph === "roof") return { ...st, lime: 2 * n + 2, rafters: true, tiles: B.f };
  return found;
}
// How high a scaffold against a house stands: 8 px over what stands of a house going up (never under a storey and a
// half), and so at last its eaves and 8 px more; a finished house being done up, its eaves and 8.
export function scaffoldTop(l) {
  const st = stageOf(l);
  return st ? Math.max(24, (st.up ? 16 + st.up * st.sh : st.stone) + 8) : l.eave + 8;
}
// How full of lime the panels of storey k are (1 for the first above the stone), filled panel by panel: none until
// the lime (counted in storeys, as the frame is) has come past the storey's top, all a storey and a half after.
export const limeOf = (st, k) => Math.min(1, Math.max(0, (st.lime - k) / 1.5));

// Which member of a cage the last point found solid is, for its colour; whether it is seen from inside (the far
// walls, through the near ones); and, for each ray, how long it has gone through the empty inside of a cage.
const C = { TIMBER: 1, LIME: 2, JOIST: 3, RAFTER: 4, STONE: 5, TILE: 6 };
let pC = 0,
  pIn = false,
  pSide = "S",
  pAir = 0;
const FRAME = 0.06, // the depth of a cage's timbers, in tiles
  INFILL = 0.11; // and of the lime between them, from a little behind their face
const PITCH = 8; // posts, joists and rafters every half tile (8 px)
const near = (v, pitch, half) => Math.abs(v - Math.round(v / pitch) * pitch) < half; // within `half` of a multiple of `pitch`

// Which way the wall of lot l at (x, y) faces ("S", "E", "N" or "W"), from the slope of the distance to the outside:
// a lot's own edges would not know of a courtyard cut out of it, and would run its walls the wrong way.
function sideAt(g, l, x, y) {
  const i = Math.floor((x - g.bx0) * G),
    j = Math.floor((y - g.by0) * G),
    gr = l.rg;
  const gx = dAt(g, i + 1, j, gr) - dAt(g, i - 1, j, gr),
    gy = dAt(g, i, j + 1, gr) - dAt(g, i, j - 1, gr);
  return Math.abs(gx) > Math.abs(gy) ? (gx > 0 ? "W" : "E") : gy > 0 ? "S" : "N";
}
// A house going up, at (x, y, z) in lot l, at stage st. The stone ground floor, walled round; on it the gaiola,
// the Pombaline cage: on each face posts every half tile, a beam at each floor, and a St Andrew's cross in every panel
// between them, the panels filled with lime as the work goes on; inside, the joists of the first floor and of the
// last across the shorter span, half a tile apart, and nothing else, so that the ground shows through; on
// top, the rafters every half tile with a purlin every 9 px up the slope, and the tiles laid from the eaves.
function cage(g, l, st, x, y, z) {
  const ex = Math.min(x - l.x0, l.x1 - x),
    ey = Math.min(y - l.y0, l.y1 - y);
  // which way the wall at hand faces, and so which way it runs; seen from inside, the north and west walls, whose outer
  // faces look away from the viewer
  pSide = sideAt(g, l, x, y);
  const runsY = pSide === "E" || pSide === "W",
    inner = inFrom(l);
  pIn = (pSide === "N" || pSide === "W") && inner < (z <= 16 ? 0.22 : INFILL);
  if (z <= st.stone) {
    pC = C.STONE;
    if (inner <= 0.22) {
      if (st.stone >= 16) return true;
      // the walls still rising: the corners laid a course ahead, a block here and there still to come on the top course
      const along = runsY ? y : x;
      return z <= st.stone - 3 + (Math.max(ex, ey) < 0.5 ? 3 : hash(Math.floor(along * 4), Math.floor(st.stone), 96) < 0.6 ? 3 : 0);
    }
    if (partition(l, x, y)) return (pIn = true), true;
    pAir++;
    return false;
  }
  const top = st.up ? 16 + st.up * st.sh : st.stone;
  if (z > top + 1.5) {
    // the roof
    if (!st.rafters || pH - z >= 1.5) return false;
    if (z - l.eave < st.tiles * (l.cap || 12)) return (pC = C.TILE), true;
    pC = C.RAFTER;
    if (Math.abs(ex - ey) < 0.06) return true; // a hip
    if (near((runsY ? y : x) * 16, PITCH, 0.85)) return true; // a rafter
    return (z - l.eave) % 9 < 1; // a purlin
  }
  if (z <= 16) return (pAir++, false); // (the ground floor not yet floored over)
  const zz = z - 16,
    k = Math.floor(zz / st.sh),
    v = zz - k * st.sh;
  if (v < 1.5) {
    // a floor: the beam round it on the walls; the joists across it on the first floor, over the stone, and on the
    // last, where the work is (the floors between are left open, so that the ground shows through the frame)
    if (inner < FRAME) return (pC = C.TIMBER), true;
    pC = C.JOIST;
    if ((k === 0 || k === st.up) && near((l.x1 - l.x0 >= l.y1 - l.y0 ? x : y) * 16, PITCH, 0.85)) return true;
    pAir++;
    return false;
  }
  if (k >= st.up || inner >= INFILL) return (pAir++, false);
  const a = (runsY ? y : x) * 16;
  if (inner < FRAME) {
    pC = C.TIMBER;
    if (ex < FRAME && ey < FRAME) return true; // the corner post
    if (near(a, PITCH, 1)) return true; // a post
    // the cross (not on the far walls, seen through the near ones: two layers of crosses one over the other read as a
    // mesh; their posts and beams are enough)
    const s = ((((a % PITCH) + PITCH) % PITCH) / PITCH) * st.sh;
    if (!pIn && (Math.abs(s - v) < 0.75 || Math.abs(st.sh - s - v) < 0.75)) return true;
  }
  // the panel, filled or not (the lime set back a little behind the face of the timbers, and as deep again behind them)
  if (inner > 0.025 && hash(Math.floor(a / PITCH), k, runsY ? 94 : 95) < limeOf(st, k + 1)) return (pC = C.LIME), true;
  pAir++;
  return false;
}

// The inner walls of a house's stone ground floor: a spine wall down its length and cross walls about every 1.6 tiles,
// a doorway through the spine into each room. Laid with the outer walls, so that a ground floor going up reads as a
// house's plan, not a yard.
function partition(l, x, y) {
  const wide = l.x1 - l.x0 >= l.y1 - l.y0,
    along = wide ? x - l.x0 : y - l.y0,
    across = wide ? y - l.y0 : x - l.x0,
    len = wide ? l.x1 - l.x0 : l.y1 - l.y0,
    dep = wide ? l.y1 - l.y0 : l.x1 - l.x0;
  const n = Math.max(1, Math.round(len / 1.6)),
    room = len / n,
    u = along / room;
  if (Math.abs(across - dep / 2) < 0.1) return Math.abs(frac(u) - 0.5) * room > 0.22; // the spine, and its doorways
  return dep > 2 && Math.abs(u - Math.round(u)) * room < 0.1 && Math.round(u) > 0 && Math.round(u) < n;
}

// The colour of a cage at the point last found solid, seen from `face`, in the light it is drawn in. The far walls,
// seen from inside through the near ones, and the lower floors are in the cage's own shade.
function cageColor(l, face, x, y, z) {
  const st = l.cs;
  let col;
  if (pC === C.STONE) {
    const u = face === "S" ? x : y;
    // (the doorways only once the wall is up to their lintels, and on the street side)
    const street = st.stone >= 16 && !pIn && (face === "S" ? matAt(x, y - 0.3) : matAt(x + 0.3, y)) !== M.LOT;
    col = face === "top" ? CANT : stoneWall(u, z, frac(u), street);
  } else if (pC === C.LIME) col = shade(LIME, 0.96 + 0.06 * hash(Math.floor(x * 2), Math.floor(y * 2), Math.floor(z / 6)));
  else col = TIMBER;
  // (a wall's face from the lot's own lines, not from the probe: the side of a thin timber on a south wall is not an
  // east wall; the lime's rough top, between the timbers, is in their shade)
  const wallFace = pSide === "E" || pSide === "W" ? "E" : "S";
  col = shade(col, face !== "top" ? LIGHT[wallFace] : pC === C.LIME ? 0.84 : 1.06);
  if (pIn) col = shade(col, 0.72);
  if (pC === C.JOIST) col = shade(col, 0.7 + 0.3 * Math.min(1, z / (16 + st.up * st.sh)));
  return col;
}
function arch(l, x, y, z) {
  const { s, t, half } = archAt(l, x, y);
  const a = Math.abs(s);
  const done = l.state === "done";
  if (!done) {
    // the piers and the vault, the east side a few courses lower; the centering at the south face
    if (t < AR.face) return false;
    const top = s < 0 ? AR.cornice - 8 : AR.cornice - 18;
    if (a >= AR.open) return z <= top;
    const zi = vault(s);
    if (z >= zi) return s < 0 ? z <= top : z <= zi + 4 && Math.atan2((z - AR.spring) / AR.rise, s / AR.open) < 0.55;
    if (t - AR.face > 0.16) return false;
    return z > zi - 1.5 || Math.abs(a - 0.6) < 0.07; // its rib and two posts
  }
  // the statue group on the attic: Glory standing with her arms out, Genius and Valour seated
  if (z > AR.attic) {
    if (t < AR.face + 0.5 || t > AR.face + 1.4) return false;
    const u = t - AR.face - 0.95;
    if (Math.hypot(s, u) < 0.17 && z < AR.top - 4) return true; // her robe
    if (Math.hypot(s, u) < 0.1 && z < AR.top) return true; // her head
    if (z > AR.top - 9 && z < AR.top - 7 && a < 0.5 && Math.abs(u) < 0.06) return true; // her arms, holding out the wreaths
    if (a > 0.32 && a < 0.62 && Math.abs(u) < 0.2 && z < AR.attic + 11 - (a - 0.32) * 10) return true; // the seated figures
    return false;
  }
  // the attic, narrower than the arch, set back from the cornice
  if (z > AR.cornice) {
    if (a < half - 0.75 && t > AR.face + 0.12 && z <= AR.attic) return true;
    // the four statues on the cornice, above the columns
    for (const c of [half - 0.62, half - 0.22]) {
      const r = Math.hypot(a - c, t - AR.face - 0.1);
      if (r < 0.13 && z < AR.cornice + 12) return true;
      if (r < 0.08 && z < AR.cornice + 15) return true;
    }
    return false;
  }
  if (t < AR.face - 0.26) return false;
  // the entablature runs out over the columns
  if (z > AR.cornice - 7) return true;
  // the columns, on their pedestals, a pair either side of the opening
  if (t < AR.face) {
    for (const c of [half - 0.62, half - 0.22]) if (Math.hypot(a - c, t - AR.face + 0.12) < (z < 8 ? 0.15 : 0.11)) return true;
    return false;
  }
  if (a >= AR.open) return true;
  return z >= vault(s);
}
function castle(l, x, y, z) {
  if (z <= l.eave) return true;
  if (l.fort === "hill") return false;
  if (!l.restored) return z <= l.eave + 4 * noise(x * 1.7 + y * 1.3, 0, 51) - 1; // worn and broken
  const e = Math.min(x - l.x0, l.x1 - x, y - l.y0, l.y1 - y);
  if (l.fort !== "wall" && l.fort !== "city" && e > 0.2) return false; // a tower's top is a walk behind its parapet
  return z <= l.eave + 5 && frac((x + y) * 2.2) < 0.55; // merlon and crenel
}
// A stone pine on the castle's hilltop: a bare trunk and a broad flat crown of needles.
let treePart = "crown";
function tree(g, x, y, z) {
  for (const [tx, ty, top, kind, fork] of g.trees) {
    const r = Math.hypot(x - tx, y - ty);
    if (r > PINE.r) continue;
    if (kind === "orange") {
      // an orange tree in a courtyard: a round crown 12 px tall on a short trunk
      const k = (z - (top - 6)) / 6;
      if (Math.abs(k) <= 1 && r < 0.5 * Math.sqrt(1 - k * k) * (0.9 + 0.1 * hash(Math.floor(Math.atan2(y - ty, x - tx) * 3), Math.floor(z / 2), 57))) return (treePart = "orange"), true;
      if (z < top - 11 && r < 0.07) return (treePart = "trunk"), true;
      continue;
    }
    // a stone pine: a flat umbrella of needles, its underside flat and dark, its top a low dome, its rim ragged; a trunk under it that
    // forks into two limbs a little under the crown (`fork`, px up, where there is one)
    const cz = top - PINE.crown;
    if (z > cz) {
      const k = (z - cz) / PINE.crown,
        prof = k < 0.4 ? 0.86 + 0.35 * k : Math.sqrt(Math.max(0, 1 - ((k - 0.4) / 0.6) ** 2)),
        rag = 0.74 + 0.26 * noise((Math.atan2(y - ty, x - tx) + 4) * 2.4, z / 3 + tx * 7, 59); // (in clumps)
      if (r < PINE.r * prof * rag) return (treePart = k < 0.3 ? "under" : "crown"), true;
      continue;
    }
    if (fork !== undefined && z > fork) {
      // the two limbs, spread across the screen ((1, 1) is along it), up into the crown
      const s = ((z - fork) / (cz - fork)) * 0.34;
      for (const sg of [-1, 1]) if (Math.hypot(x - tx - sg * s, y - ty - sg * s * 0.6) < 0.07) return (treePart = "trunk"), true;
    } else if (r < 0.08) return (treePart = "trunk"), true;
  }
  return false;
}

// Is (x, y) in the same building as the wall being drawn? For corner pilasters at a building's true
// corners, not where two of its rectangles meet.

function feature(l, t, face, x, y, z) {
  if (t === 3) {
    // a pine: dark green needles, lighter where the sun catches the top
    const n = hash(Math.floor(x * 10), Math.floor(y * 10 + z / 2), 58);
    if (treePart === "trunk") return face === "E" ? hex("#56392a") : hex("#6e4a33"); // its trunk, under the crown, the shade side darker
    if (treePart === "under") return n < 0.5 ? hex("#26381d") : LEAF[2]; // the underside of the umbrella, in its own shade
    if (treePart === "orange") {
      // glossy dark leaves, lighter on top, and the fruit here and there
      const f = hash(Math.floor(x * 16), Math.floor(y * 16 + z), 56);
      if (f < 0.07) return ORANGES[f < 0.035 ? 0 : 1];
      return face === "top" ? (n < 0.35 ? hex("#6f9a48") : hex("#4f7a3a")) : n < 0.45 ? hex("#3d6630") : hex("#4f7a3a");
    }
    if (treePart === "crown") {
      // the umbrella's top in clumps, each lit on its sunny side, crumbs of light among them; its rim in shade
      const q = noise(x * 5.5, y * 5.5, 61);
      if (face === "top") return q > 0.62 ? (n < 0.5 ? hex("#7f9a46") : hex("#6f8a3e")) : q > 0.42 ? (n < 0.25 ? hex("#6f8a3e") : LEAF[1]) : n < 0.2 ? LEAF[1] : LEAF[0];
      return n < 0.55 ? LEAF[2] : q > 0.6 ? LEAF[1] : LEAF[0];
    }
    return face === "top" ? (n < 0.3 ? LEAF[1] : n < 0.4 ? hex("#6f8a3e") : LEAF[0]) : n < 0.5 ? LEAF[2] : LEAF[0];
  }
  if (t === 4) return face === "top" ? FLAT.base : shade(hex("#d9d4ca"), 0.95); // a lift room on a flat roof
  if (t === 1) return chimneyColor(l, face, z, pH);
  if (t === 8) {
    const b = frontState.g.boxes[frontState.g.boxAt[Math.floor((y - frontState.g.by0) * G) * frontState.g.nx + Math.floor((x - frontState.g.bx0) * G)] - 1];
    const p = ((face === "S" ? x : y) - (face === "S" ? b.x : b.y)) * 16,
      a = Math.abs(p),
      v = z - b.wall;
    if (b.kind === "spire") {
      if (v > b.rise - 4) return BELL; // a gilt ball under the cross
      if (v > 10 && v < 18 && a < 2.4) return a > 1.4 || v > 17 ? CANT : DARK; // a little opening in it
      if (v < 2.5) return CANT_D;
      return frac(z / 3.5) < 0.28 ? SLATE.line : frac(z / 3.5) > 0.8 ? SLATE.hi : SLATE.base;
    }
    if (b.kind === "pavilion") {
      if (v > 0) return frac(z / 3.5) < 0.28 ? SLATE.line : frac(z / 3.5) > 0.8 ? SLATE.hi : SLATE.base;
      if (v > -1.5) return CANT;
      if (v > -3) return shade(l.color, 0.8);
      if (a < b.hw * 16 - 4 && v > -15 && v < -5 && Math.abs((a % 10) - 5) < 2.2) return v > -7 ? CANT : v > -13 && Math.abs((a % 10) - 5) < 1.2 ? (p < 0 ? GLASS_HI : GLASS) : CANT;
      return a > b.hw * 16 - 3 ? CANT : mix(l.color, CANT, 0.18); // (pilasters in the corners)
    }
    if (b.kind === "belfry") {
      // the cupola on the tower: lead-grey dome, over it a small lantern of stone with one opening to a face
      if (v > 0) return capColor(b.cap, a, v);
      return belfry(l, face, p, a, z, face === l.side);
    }
    if (b.kind === "lantern") {
      if (v > -1.5) return v > 0 ? shade(TOWER_SLATE.base, 1) : CANT;
      // two arched openings to a face, open to the sky behind them, between stone piers; a plinth under, a band over
      const c = Math.abs(a - 5.6);
      if (a > 3.1 && a < 8.1 && v > -20 && v < -7 && (v < -12 ? c < 2.5 : Math.hypot(c, v + 12) < 2.5)) return DARK;
      if (a > 2.2 && a < 9 && v > -21.5 && v < -5.6 && (v < -12 ? c < 3.4 : Math.hypot(c, v + 12) < 3.4)) return CANT_D;
      return v < -23 ? CANT_D : v > -4 && v < -2.8 ? CANT_D : CANT;
    }
    // a mirante: glazed on every side, under a little roof of its own
    if (v > -1.2) return CANT;
    if (v > -6.2 && v < -1.6 && a < 7) return Math.round(a) % 3 === 0 ? CANT : v > -3 ? GLASS_HI : GLASS;
    return mix(l.color, CANT, 0.25);
  }
  if (t === 5) return mix((l.roof === "slate" ? SLATE : toneOf(l)).base, CANT_D, face === "top" ? 0.38 : 0.2); // a firewall, its coping, weathered to the roof's tone
  if (t === 6) {
    // a balustrade: its rail, its balusters
    const u = face === "S" ? x : y;
    const ped = hasPediment(l) ? pedimentOf(l) : null;
    if (churchFront(l) && z - l.eave <= ped.base + 0.2) return face === "top" ? CANT : CANT_D; // (its base)
    if (ped && face !== "top" && z - l.eave > ped.base + 0.2) {
      // the pediment: a raking cornice 2 px thick over a 1 px dark line, its field a little darker than the wall, a base of stone
      const v = z - l.eave - ped.base,
        mid = face === "S" ? (l.x0 + l.x1) / 2 : (l.y0 + l.y1) / 2,
        top = ped.rise * (1 - Math.abs(u - mid) / ped.half);
      if (v < 1.2) return CANT;
      if (v > top - 2) return CANT;
      if (v > top - 3) return CANT_D;
      return shade(l.color, 0.82);
    }
    if (isDome(l)) {
      // a tall balustrade: a plinth, balusters 2 px wide with a pixel of dark between, a stone rail, and a pier at each tile
      const v = z - l.eave;
      if (face === "top" || v > RAIL - 2) return CANT;
      if (v < 2) return CANT_D;
      if (frac(u) < 0.07 || frac(u) > 0.93) return v > RAIL - 3 ? CANT : CANT_D; // the pier
      return frac(u * 16 / 3) < 0.66 ? shade(CANT, 0.93) : shade(slateOf(l).base, 0.7);
    }
    if (face === "top" || z > l.eave + 2.8) return CANT;
    return frac(u * 5) < 0.45 ? CANT_D : shade(l.roof === "slate" ? SLATE.base : TILE.base, 0.8);
  }
  // dormer: a small gabled window standing on the slope
  return dormerColor(l, face, x, y, z, face === "top" ? null : frontState.g.dormers[frontState.g.dormAt[Math.floor((y - frontState.g.by0) * G) * frontState.g.nx + Math.floor((x - frontState.g.bx0) * G)] - 1]);
}

// Render the part of complex c that lies inside rect, as a sprite.
function renderPart(g, rect) {
  frontState.g = g;
  const c = g.c;
  const [px0, py0, px1, py1] = rect;
  const [bx0, by0, bx1, by1] = c.bbox;
  // How tall this part stands: the highest point of any cell of it (`g.top` already has the roofs, the lanterns, the bell towers and
  // the pavilions in it), and 12 px more for what is drawn over the sprite (the gilt ball and the cross). A sprite made for the tallest
  // lot of its complex carried rows of nothing, and every pixel of them was marched for.
  let zmax = 0;
  for (let j = Math.max(0, Math.floor((py0 - by0) * G)); j < Math.min(g.ny, Math.ceil((py1 - by0) * G)); j++)
    for (let i = Math.max(0, Math.floor((px0 - bx0) * G)); i < Math.min(g.nx, Math.ceil((px1 - bx0) * G)); i++) if (g.id[j * g.nx + i] >= 0) zmax = Math.max(zmax, g.top[j * g.nx + i]);
  zmax = Math.ceil(zmax) + 12;
  const sx0 = Math.floor(TW * (px0 + py0)),
    sx1 = Math.ceil(TW * (px1 + py1));
  const sy0 = Math.floor(TH * (px0 - py1) - zmax),
    sy1 = Math.ceil(TH * (px1 - py0)) + 1;
  const w = sx1 - sx0,
    h = sy1 - sy0;
  const rgb = new Float32Array(w * h * 3);
  const sid = new Int32Array(w * h); // surface id, 0 = empty
  const pane = new Uint8Array(w * h); // window glass on a finished house, for the lights at night
  const paneAt = new Map(), // for the top-left pixel of each pane, what the night needs to know of it
    spots = new Map(); // lit rooms in the ground floor (shops, cafes), each a spot that lights the street in front
  const zs = new Float32Array(w * h).fill(-1), // the height of what is seen at each pixel, and which way it faces
    kinds = new Uint8Array(w * h),
    unders = new Uint8Array(w * h).fill(255); // how far below its eaves a wall's pixel is
  const open = new Uint8Array(w * h); // the timbers, lime and stone of a cage: drawn as they are, with no accents
  const step = c.lots.some((l) => l.state !== "done") ? 0.5 : 1;

  for (let j = 0; j < h; j++) {
    const sy = sy0 + j + 0.5;
    for (let i = 0; i < w; i++) {
      const sx = sx0 + i + 0.5;
      const A = sx / TW;
      const Bmin = Math.max(2 * bx0 - A, A - 2 * by1),
        Bmax = Math.min(2 * bx1 - A, A - 2 * by0);
      if (Bmin > Bmax) continue;
      let zt = Math.min(zmax, TH * Bmax - sy),
        zb = Math.max(0.3, TH * Bmin - sy);
      if (zt < zb) continue;
      let hit = false,
        zp = zt,
        z = zt;
      pAir = 0;
      for (; z >= zb; z -= step) {
        const B = (sy + z) / TH;
        if (solid(g, (A + B) / 2, (A - B) / 2, z)) {
          hit = true;
          break;
        }
        zp = z;
      }
      if (!hit) {
        if (pAir > 8) sid[j * w + i] = -2; // the ground seen through a cage: no outline round it
        continue;
      }
      // refine between the last empty sample and the first solid one
      let lo = z,
        hi = zp;
      for (let n = 0; n < 6; n++) {
        const m = (lo + hi) / 2,
          B = (sy + m) / TH;
        if (solid(g, (A + B) / 2, (A - B) / 2, m)) lo = m;
        else hi = m;
      }
      z = lo;
      const B = (sy + z) / TH,
        x = (A + B) / 2,
        y = (A - B) / 2;
      if (x < px0 || x >= px1 || y < py0 || y >= py1) {
        sid[j * w + i] = -1; // another part of the same complex: no outline against it
        continue;
      }
      solid(g, x, y, z);
      const k = pK,
        t = pT,
        l = c.lots[k];
      const e = 0.07;
      let face, col;
      if (!solid(g, x + e, y, z - 1.2)) face = "E";
      else if (!solid(g, x, y - e, z - 1.2)) face = "S";
      else face = "top";
      solid(g, x, y, z);
      let code;
      if (t) {
        col = feature(l, t, face, x, y, z);
        if (t === 2 && face === "top") {
          // the dormer's own little roof, its two slopes lit as the big ones are
          const dm = g.dormers[g.dormAt[Math.floor((y - g.by0) * G) * g.nx + Math.floor((x - g.bx0) * G)] - 1];
          const plane = dm.ax === "S" ? (x > dm.c ? "rE" : "rW") : y < dm.c ? "rS" : "rN";
          col = shade(roof(l, x, y, z, plane), LIGHT[plane]);
        } else if (t === 8 && face === "top") {
          const b = g.boxes[g.boxAt[Math.floor((y - g.by0) * G) * g.nx + Math.floor((x - g.bx0) * G)] - 1],
            dx = x - b.x,
            dy = y - b.y;
          const plane = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "rE" : "rW") : dy < 0 ? "rS" : "rN";
          col = b.kind === "belfry" ? shade(capTop(b.cap, z - b.wall, Math.max(Math.abs(dx), Math.abs(dy)) / b.hw), LIGHT[plane]) : shade(roof(l, x, y, z, plane), LIGHT[plane]);
        } else {
          if (t === 8 && col === GLASS) pane[j * w + i] = 1; // (a mirante is lit at night too)
          col = shade(col, face === "top" ? 1.05 : LIGHT[face]);
        }
        code = 8 + t;
      } else if (l.cs && pC !== C.TILE) {
        col = cageColor(l, face, x, y, z);
        code = face === "S" ? 1 : face === "E" ? 2 : 7;
        open[j * w + i] = 1;
      } else if (face !== "top" && z > l.eave + 0.2 && l.state === "done" && l.style !== "castle" && l.roof !== "flat" && !isDome(l)) {
        // where a taller house stands beside a lower one under the same run of roof: its blind gable end
        col = gableColor(l, !solid(g, x, y, z + 1.5)); // (with a 1 px coping of stone along its top)
        code = face === "S" ? 1 : 2;
      } else if (face !== "top" && (z <= l.eave + 0.2 || l.style === "castle")) {
        frontState.lit = false;
        const wc = wall(l, k, face, x, y, z);
        if ((wc === GLASS || wc === GLASS_HI) && l.state === "done" && z > 15) {
          pane[j * w + i] = 1;
          // which house it is, how high, which way it faces, how far along the front: what the night needs to decide who lives there
          const u = face === "S" ? (x - l.x0) / (l.x1 - l.x0) : (y - l.y0) / (l.y1 - l.y0);
          paneAt.set(j * w + i, [Math.round(hash(Math.round(l.x0 * 8), Math.round(l.y0 * 8), 91) * 65535), Math.round(z), face === "S" ? 0 : 1, Math.round(Math.min(1, Math.max(0, u)) * 255), l.shops || l.arcade ? 1 : 0]);
        }
        if (frontState.lit && l.state === "done" && z > 1) {
          // one lit spot for each half tile along the front: the box of its pixels, and the foot of the front on the ground
          const along = face === "S" ? x : y;
          const key = k * 4096 + (face === "S" ? 0 : 2048) + Math.floor(along * 2);
          const o = spots.get(key) || (spots.set(key, { foot: j + z, face: face === "S" ? 0 : 1, cols: new Map() }), spots.get(key));
          const c = o.cols.get(i);
          if (!c) o.cols.set(i, [j, j]);
          else (c[0] = Math.min(c[0], j)), (c[1] = Math.max(c[1], j));
        }
        col = shade(wc, LIGHT[face]);
        // the light falls off towards the street, down in the shade of the houses opposite
        if (l.state === "done" && l.style !== "castle") col = shade(col, z < 3 ? 0.8 : 0.84 + 0.16 * Math.min(1, z / 34));
        code = face === "S" ? 1 : 2;
      } else {
        const d = 0.08;
        probe(g, x + d, y);
        const hx1 = pH;
        probe(g, x - d, y);
        const hx0 = pH;
        probe(g, x, y + d);
        const hy1 = pH;
        probe(g, x, y - d);
        const hy0 = pH;
        const gx = hx1 - hx0,
          gy = hy1 - hy0;
        let plane = "flat";
        if (Math.abs(gx) + Math.abs(gy) > 0.3) plane = Math.abs(gx) > Math.abs(gy) ? (gx < 0 ? "rE" : "rW") : gy > 0 ? "rS" : "rN";
        if (l.state !== "done" && face !== "top") plane = face === "S" ? "rS" : "rE";
        if (l.style === "castle") plane = face === "top" ? "flat" : face === "S" ? "rS" : "rE";
        col = shade(roof(l, x, y, z, plane), LIGHT[plane]);
        code = { rS: 3, rE: 4, rW: 5, rN: 6, flat: 7 }[plane];
      }
      const n = j * w + i;
      zs[n] = z;
      kinds[n] = t ? (face === "S" ? 1 : face === "E" ? 2 : 7) : code;
      if (!t && code <= 2 && l.state === "done" && l.style !== "castle" && l.style !== "arch") unders[n] = Math.min(254, Math.max(0, l.eave - z));
      rgb[n * 3] = col[0];
      rgb[n * 3 + 1] = col[1];
      rgb[n * 3 + 2] = col[2];
      sid[n] = (k + 1) * 32 + code;
    }
  }

  // Outline and edge accents, then write the pixels.
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const px = img.data;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const n = j * w + i,
        s = sid[n];
      if (s <= 0) continue;
      let f = 1;
      const up = j > 0 ? sid[n - w] : 0,
        right = i < w - 1 ? sid[n + 1] : 0,
        left = i > 0 ? sid[n - 1] : 0,
        down = j < h - 1 ? sid[n + w] : 0;
      const code = s & 31,
        isWall = code <= 2;
      let col = [rgb[n * 3], rgb[n * 3 + 1], rgb[n * 3 + 2]];
      // (the ground seen through a cage, -2, has no outline round the cage's own timbers, but a house beside it keeps its
      // edge against it; a cage's outer edge is most of the way to the dark outline, keeping a little of its timber's colour)
      const empty = (q) => !q || (q === -2 && !open[n]);
      if (empty(up) || empty(right) || empty(left) || empty(down)) col = open[n] ? mix(OUT, col, 0.4) : OUT;
      else if (up > 0 && right > 0 && down > 0 && !open[n]) {
        if (isWall && up !== s && ((up & 31) > 2 || up >> 5 !== s >> 5)) f = 0.72; // shadow under the eave
        else if (code === 1 && (right & 31) === 2) f = 1.12; // lit corner
        else if (code >= 3 && code <= 7 && up !== s && (up & 31) >= 3 && (up & 31) <= 7 && (up & 31) !== code) f = SEAM; // ridge and hip caps, where one slope meets another (not where one house's tiles meet the next's: that was a zipper)
        else if (code >= 3 && code <= 7 && (down & 31) <= 2 && down >> 5 === s >> 5 && c.lots[(s >> 5) - 1].state === "done") f = 0.8; // eave edge
        col = shade(col, f);
      }
      px[n * 4] = col[0];
      px[n * 4 + 1] = col[1];
      px[n * 4 + 2] = col[2];
      px[n * 4 + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  crosses(ctx, c, rect, sx0, sy0);
  // the top-left pixel of each window pane, in map pixels, to light at night
  // (and how wide and tall each pane is, a pair for each, since the floors' panes differ in size)
  const windows = [],
    paneSizes = [],
    paneInfo = [],
    paneRuns = [],
    lamps = [];
  // Each pane is found whole, as the glass pixels joined to its first: its size, and its pixels, the wall pixels round
  // it and under its sill, as runs along rows from its top-left pixel. (The night draws these, and so lights nothing that
  // is not glass or wall: a pane cut by a roof's edge, or a spill that would fall on the roof, is only what is there.)
  const seen = new Uint8Array(w * h);
  const wallAt = (m, x, y) => x >= 0 && y >= 0 && x < w && y < h && !pane[m] && sid[m] > 0 && (kinds[m] === 1 || kinds[m] === 2);
  const runsOf = (idx, i0, j0) => rowRuns(idx, w, i0, j0);
  for (let j = 1; j < h; j++)
    for (let i = 1; i < w; i++) {
      const n = j * w + i;
      if (!pane[n] || seen[n]) continue;
      const comp = [n],
        stack = [n];
      seen[n] = 1;
      while (stack.length) {
        const m = stack.pop(),
          mx = m % w,
          my = Math.floor(m / w);
        for (const [q, qx, qy] of [[m - 1, mx - 1, my], [m + 1, mx + 1, my], [m - w, mx, my - 1], [m + w, mx, my + 1]]) {
          if (qx < 0 || qy < 0 || qx >= w || qy >= h || seen[q] || !pane[q] || Math.abs(qx - i) > 7 || qy - j > 9) continue;
          seen[q] = 1;
          comp.push(q);
          stack.push(q);
        }
      }
      if (!(sid[n] > 0)) continue;
      let x0 = 1e9, x1 = -1, y1 = -1;
      for (const m of comp) (x0 = Math.min(x0, m % w)), (x1 = Math.max(x1, m % w)), (y1 = Math.max(y1, Math.floor(m / w)));
      const glass = new Set(comp),
        below1 = new Set(),
        below2 = new Set(),
        ring = new Set();
      for (const m of comp) {
        const mx = m % w,
          my = Math.floor(m / w);
        if (!glass.has(m + w)) {
          if (wallAt(m + w, mx, my + 1)) below1.add(m + w);
          if (!glass.has(m + 2 * w) && wallAt(m + 2 * w, mx, my + 2)) below2.add(m + 2 * w);
        }
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const q = m + dy * w + dx;
            if ((dx || dy) && !glass.has(q) && wallAt(q, mx + dx, my + dy)) ring.add(q);
          }
      }
      for (const m of below1) ring.delete(m);
      for (const m of below2) ring.delete(m);
      windows.push(sx0 + i, sy0 + j);
      paneSizes.push(Math.min(6, x1 - x0 + 1), Math.min(8, y1 - j + 1));
      paneInfo.push(...(paneAt.get(n) || [0, 20, 0, 128, 0]));
      paneRuns.push([runsOf(comp, i, j), runsOf(ring, i, j), runsOf(below1, i, j), runsOf(below2, i, j)]);
    }
  // each lit spot: the foot of its front on the ground, which way it faces, and its lit pixels as columns (x, top, bottom), in map pixels
  for (const o of spots.values()) {
    const cols = [];
    for (const [i, [j0, j1]] of o.cols) cols.push(sx0 + i, sy0 + j0, j1 - j0 + 1);
    lamps.push({ foot: Math.round(sy0 + o.foot), face: o.face, x: sx0 + Math.round([...o.cols.keys()].reduce((a, b) => a + b, 0) / o.cols.size), cols });
  }
  const wash = washMasks(g, rect, zs, w, h, sx0, sy0);
  return { canvas, sx: sx0, sy: sy0, rect, windows, paneSizes, paneInfo, paneRuns, lamps, zs, kinds, unders, wash };
}

// The washing lines of a courtyard, to be hung and swayed over the block's picture as it is drawn (life.js, washOf): for each, its
// two ends on the screen (map pixels, at the line's height), how far it sags, its middle on the map, and which pixels of the
// sheet it hangs in are seen: those where the line's upright plane lies in front of whatever of the block the sprite shows there.
// So the houses in front of a line cut it, and a line is never drawn over them.
export const HANG = 9; // the longest a piece of washing hangs below its line, px (with a pixel of sway to either side)
function washMasks(g, rect, zs, w, h, sx0, sy0) {
  const out = [];
  for (const ln of g.lines || []) {
    const [ax, ay] = ln.a,
      [bx, by] = ln.b,
      along = ay === by; // (a line runs along x or along y)
    if ((ax + bx) / 2 < rect[0] || (ax + bx) / 2 >= rect[2] || (ay + by) / 2 < rect[1] || (ay + by) / 2 >= rect[3]) continue;
    const pa = toScreen(ax, ay, ln.z),
      pb = toScreen(bx, by, ln.z);
    const i0 = Math.floor(Math.min(pa[0], pb[0])),
      i1 = Math.ceil(Math.max(pa[0], pb[0])),
      j0 = Math.floor(Math.min(pa[1], pb[1])) - 2,
      j1 = Math.ceil(Math.max(pa[1], pb[1])) + ln.sag + HANG + 2;
    const mw = i1 - i0,
      mh = j1 - j0,
      mask = new Uint8Array(mw * mh);
    for (let j = 0; j < mh; j++)
      for (let i = 0; i < mw; i++) {
        const sx = i0 + i + 0.5,
          sy = j0 + j + 0.5,
          A = sx / TW;
        // the point of the line's plane on this pixel's ray: its height there, which is how near the eye it lies
        const x = along ? A - ay : ax,
          y = along ? ay : A - ax;
        if (along ? x < Math.min(ax, bx) || x > Math.max(ax, bx) : y < Math.min(ay, by) || y > Math.max(ay, by)) continue;
        const z = TH * (x - y) - sy;
        if (z <= 0) continue;
        const si = Math.floor(sx) - sx0,
          sj = Math.floor(sy) - sy0;
        const seen = si < 0 || sj < 0 || si >= w || sj >= h || zs[sj * w + si] < z - 0.5;
        if (seen) mask[j * mw + i] = 1;
      }
    out.push({ sx: i0, sy: j0, w: mw, h: mh, a: [pa[0] - i0, pa[1] - j0], b: [pb[0] - i0, pb[1] - j0], sag: ln.sag, at: [(ax + bx) / 2, (ay + by) / 2, ln.z], seed: Math.round(hash(ax * 8, ay * 8, 95) * 1e6), mask });
  }
  return out;
}

// The iron cross on the top of each church tower (too fine for the height field: drawn over the sprite).
function crosses(ctx, c, rect, sx0, sy0) {
  for (const l of c.lots) {
    const dome = isDome(l) && l.state === "done";
    if (!dome && (!hasSpire(l) || l.state !== "done")) continue;
    // (a bell tower stands on the front of its house, not in the middle of it)
    const x = l.tower && l.side === "E" ? l.x1 - BELFRY.hw : (l.x0 + l.x1) / 2,
      y = l.tower && l.side === "S" ? l.y0 + BELFRY.hw : (l.y0 + l.y1) / 2;
    if (x < rect[0] || x >= rect[2] || y < rect[1] || y >= rect[3]) continue;
    const top = dome ? l.eave + l.cap + LANTERN.wall + LANTERN.rise : spireTop(l);
    const sx = Math.round(TW * (x + y)) - sx0,
      sy = Math.round(TH * (x - y) - top) - sy0;
    if (dome) {
      // the gilt ball on the lantern's point, 4 px across, outlined; the flag's staff stands on it (life.js)
      ctx.fillStyle = `rgb(${OUT.join(",")})`;
      ctx.fillRect(sx - 2, sy - 3, 4, 4);
      ctx.fillStyle = `rgb(${BELL.join(",")})`;
      ctx.fillRect(sx - 1, sy - 2, 2, 2);
      continue;
    }
    if (l.tower) {
      // a bell tower: a gilt ball on the cupola's point, and over it a cross
      ctx.fillStyle = `rgb(${OUT.join(",")})`;
      ctx.fillRect(sx - 2, sy - 3, 4, 4);
      ctx.fillRect(sx, sy - 12, 1, 9);
      ctx.fillRect(sx - 2, sy - 10, 5, 1);
      ctx.fillStyle = `rgb(${BELL.join(",")})`;
      ctx.fillRect(sx - 1, sy - 2, 2, 2);
      continue;
    }
    ctx.fillStyle = `rgb(${OUT.join(",")})`;
    ctx.fillRect(sx, sy - 8, 1, 9);
    ctx.fillRect(sx - 2, sy - 6, 5, 1);
  }
}

// The height field of a complex made ready to read its walls' colours, without drawing it (for the tests).
export function prepareWalls(c) {
  frontState.g = c.g = prepare(c);
}

export function renderComplex(c) {
  const g = (c.g = prepare(c));
  return c.parts.map((p) => renderPart(g, p));
}

// The height a house going up casts its shadow from at (x, y), a cell of the shadows' grid (an eighth of a tile):
// its stone walls their height; its posts (a cell in each four along its faces) and corners the frame's; between
// the posts, the storeys whose panels the lime has filled; the rafters, the hips and the tiles where they are; and
// inside, nothing. So the shadow is as tall as what stands, and broken as the frame is.
function castOf(g, l, x, y) {
  const st = l.cs,
    ex = Math.min(x - l.x0, l.x1 - x),
    ey = Math.min(y - l.y0, l.y1 - y);
  const top = st.up ? 16 + st.up * st.sh + 1.5 : st.stone;
  probe(g, x, y);
  const side = sideAt(g, l, x, y),
    a = (side === "E" || side === "W" ? y : x) * 16;
  if (st.rafters && pH > top && (pH - l.eave < st.tiles * (l.cap || 12) || Math.abs(ex - ey) < 0.07 || frac(a / PITCH) < 0.25)) return pH;
  const edge = inFrom(l);
  if (edge > 0.22) return 0;
  if (edge > 0.125 || !st.up) return st.stone;
  if ((ex < 0.125 && ey < 0.125) || frac(a / PITCH) < 0.25) return top;
  let filled = 0;
  while (filled < st.up && limeOf(st, filled + 1) >= 1) filled++;
  return filled ? 16 + filled * st.sh : st.stone;
}

// Heights of all buildings on a grid of r cells per tile, for cast shadows.
// Heights of a complex's buildings on a grid of r cells per tile, for cast shadows: a small grid over
// the complex's own box, placed at (i0, j0) on the map's grid.
export function heightGrid(c, w, r) {
  const [x0, y0, x1, y1] = c.bbox;
  const i0 = Math.floor((x0 - w.x0) * r),
    j0 = Math.floor((y0 - w.y0) * r);
  const nx = Math.ceil((x1 - w.x0) * r) - i0,
    ny = Math.ceil((y1 - w.y0) * r) - j0;
  const data = new Float32Array(nx * ny);
  const g = c.g;
  for (let j = 0; j < ny; j++) {
    const y = w.y0 + (j0 + j + 0.5) / r,
      gj = Math.floor((y - g.by0) * G);
    if (gj < 0 || gj >= g.ny) continue;
    for (let i = 0; i < nx; i++) {
      const x = w.x0 + (i0 + i + 0.5) / r,
        gi = Math.floor((x - g.bx0) * G);
      if (gi < 0 || gi >= g.nx) continue;
      const n = gj * g.nx + gi,
        k = g.id[n];
      if (k < 0) continue;
      const l = c.lots[k]; // walls and roof, and all that stands on it: chimneys, dormers, firewalls, spires
      if (l.style === "arch") data[j * nx + i] = AR.cornice;
      else if (l.cs) data[j * nx + i] = castOf(g, l, x, y);
      else if (g.extT[n]) {
        probe(g, x, y); // (only what stands on the roof needs working out exactly)
        data[j * nx + i] = pT ? pH : l.state === "done" ? l.eave + Math.min(l.slope * Math.max(pD, 0), l.cap) : 0;
      } else data[j * nx + i] = l.state === "done" ? l.eave + Math.min(l.slope * Math.max(g.d[n], 0), l.cap) : 0;
    }
  }
  return { i0, j0, nx, ny, data };
}

