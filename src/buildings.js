// Draws each building complex as pixel-art sprites by ray-marching a height field.
// A complex is a set of lots; its roof follows the L-infinity distance to the outside,
// which gives hip roofs, courtyards and valleys for any shape made of rectangles.
import { TW, TH, hash, noise, shade, mix, hex, frac } from "./iso.js";
import { M, matAt } from "./world.js";

const G = 8; // height-field cells per tile
const OUT = hex("#2a1e1f");
const CANT = hex("#e2d9c2"); // cut limestone: frames, pilasters, cornices
const CANT_D = hex("#b9ad94");
const GLASS = hex("#34505c");
const GLASS_HI = hex("#7fb2b5");
const IRON = hex("#2c2a31");
const DOOR = hex("#6e4a33");
const DARK = hex("#2f2523");
const FLOOR = hex("#b98a55"); // new floorboards
const WORN = hex("#a39782"); // weathered plaster
const TIMBER = hex("#9a6a3e");
const CAGE_IN = hex("#3b2c25"); // inside of a building under construction
const TILE = { base: hex("#b2573a"), line: hex("#7f3a26"), hi: hex("#cc7448") };
const SLATE = { base: hex("#5a5f6a"), line: hex("#3a3d46"), hi: hex("#7c818a") };
const RUBBLE = hex("#b4a68c");
const BICOS = hex("#f2ecdc"); // lit faces of the diamond stones
const BELL = hex("#c9a13c");
const ASHLAR = [hex("#c9bea4"), hex("#d6ccb3")];
const DOORS = ["#6e4a33", "#3f6b4a", "#8a3b30", "#3d5a80", "#6e4a33"].map(hex);
const SIGNS = ["#c9a13c", "#3f6b4a", "#8a3b30", "#e2d9c2"].map(hex);
const POTS = ["#c4553f", "#5f8a3e", "#d8b25a"].map(hex);
const SHUTTERS = ["#3f6b4a", "#6e4a33"].map(hex); // (green on one floor, brown on the next)
const LAUNDRY = ["#efe9da", "#9ab8d0", "#c4553f", "#efe9da"].map(hex);

const LIGHT = { S: 1, E: 0.8, rS: 1.04, rE: 0.82, rW: 0.95, rN: 0.75, flat: 1 };

function prepare(c) {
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
  const grp = (k) => (k < 0 ? -1 : c.lots[k].group);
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
    const b = boxes.get(l.group) || { box: [nx, ny, 0, 0], n: 0, thin: 0 };
    b.box = [Math.min(b.box[0], Math.round((l.x0 - bx0) * G)), Math.min(b.box[1], Math.round((l.y0 - by0) * G)), Math.max(b.box[2], Math.round((l.x1 - bx0) * G)), Math.max(b.box[3], Math.round((l.y1 - by0) * G))];
    b.n++;
    if (Math.min(l.x1 - l.x0, l.y1 - l.y0) <= 1) b.thin++;
    boxes.set(l.group, b);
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
        f[j * w + i] = k >= 0 && c.lots[k].group === gr ? 1e12 : 0;
      }
    edt(f, w, h);
    const e = new Float32Array(w * h);
    for (let n = 0; n < w * h; n++) e[n] = Math.sqrt(f[n]);
    for (let j = 1; j < h - 1; j++)
      for (let i = 1; i < w - 1; i++) {
        const n = (j0 + j - 1) * nx + i0 + i - 1,
          k = id[n];
        if (k < 0 || c.lots[k].group !== gr) continue;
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
  return kk < 0 || g.c.lots[kk].group !== gr ? -0.5 / G : g.d[j * g.nx + i];
}

function roofDist(g, x, y, k) {
  const gr = g.c.lots[k].group;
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
  if (g.ext[n] > pH) {
    pH = g.ext[n];
    pT = g.extT[n];
  }
  return pK;
}

function addFeatures(g) {
  const { c, nx, ny, id, d, ext, extT } = g;
  const set = (i, j, h, t) => {
    if (i < 0 || j < 0 || i >= nx || j >= ny) return;
    const n = j * nx + i;
    if (h > ext[n]) (ext[n] = h), (extT[n] = t);
  };
  const roofAt = (i, j) => {
    const l = c.lots[id[j * nx + i]];
    return l.eave + Math.min(l.slope * d[j * nx + i], l.cap);
  };
  for (let j = 1; j < ny - 1; j++)
    for (let i = 1; i < nx - 1; i++) {
      const n = j * nx + i,
        k = id[n];
      if (k < 0) continue;
      const l = c.lots[k];
      if (l.state !== "done" || l.roof !== "tile") continue;
      const x = g.bx0 + (i + 0.5) / G,
        y = g.by0 + (j + 0.5) / G;
      // Dormers: one per bay, in the lower part of each roof slope.
      if (l.style === "pombal" || l.style === "praca") {
        if (d[n] < 0.45) {
          const gx = Math.abs(d[n + 1] - d[n - 1]),
            gy = Math.abs(d[n + nx] - d[n - nx]);
          const along = gx > gy ? y : x;
          const f = along - Math.floor(along);
          if (Math.max(gx, gy) > 1.5 * Math.min(gx, gy) && f > 0.31 && f < 0.69 && Math.floor(along) % 2 === 0)
            set(i, j, l.eave + 7 + 3 * (1 - Math.abs(f - 0.5) / 0.19), 2);
        }
      }
    }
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
      const top = l.eave + 24 + Math.round(hash(x, y, 63) * 8);
      g.trees.push([x, y, top]);
      for (let j = Math.floor((y - 0.8 - g.by0) * G); j <= Math.floor((y + 0.8 - g.by0) * G); j++)
        for (let i = Math.floor((x - 0.8 - g.bx0) * G); i <= Math.floor((x + 0.8 - g.bx0) * G); i++) if (i >= 0 && j >= 0 && i < nx && j < ny && id[j * nx + i] === k) set(i, j, top, 3);
    }
  });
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
    const a = (l.x1 - l.x0) * (l.y1 - l.y0);
    groupArea.set(l.group, (groupArea.get(l.group) || 0) + a);
    const b = biggest.get(l.group);
    if (b === undefined || a > (c.lots[b].x1 - c.lots[b].x0) * (c.lots[b].y1 - c.lots[b].y0)) biggest.set(l.group, k);
  });
  c.lots.forEach((l, k) => {
    if (l.state !== "done" || l.roof !== "tile" || l.style === "shed" || biggest.get(l.group) !== k) return;
    const n = Math.max(1, Math.round(groupArea.get(l.group) / 14));
    for (let m = 0; m < n; m++) {
      let best = -1,
        bi = 0,
        bj = 0;
      for (let t = 0; t < 30; t++) {
        const i = Math.floor((l.x0 - g.bx0) * G + hash(k, m, t) * (l.x1 - l.x0) * G),
          j = Math.floor((l.y0 - g.by0) * G + hash(m, t, k) * (l.y1 - l.y0) * G);
        if (i < 1 || j < 1 || i >= nx - 2 || j >= ny - 2 || id[j * nx + i] !== k) continue;
        const v = d[j * nx + i] + hash(t, k, m) * 0.3;
        if (v > best) (best = v), (bi = i), (bj = j);
      }
      if (best < 0) continue;
      const top = roofAt(bi, bj) + 7;
      (c.chimneys ||= []).push([g.bx0 + (bi + 1) / G, g.by0 + (bj + 1) / G, top]);
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) set(bi + a, bj + b, top, 1);
    }
  });
}

// Is (x, y, z) inside solid matter? Timber frames and ruins are mostly air.
function solid(g, x, y, z) {
  const i = Math.floor((x - g.bx0) * G),
    j = Math.floor((y - g.by0) * G);
  if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return (pK = -1), false;
  const n = j * g.nx + i;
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
  if (probe(g, x, y) < 0 || z > pH) return false;
  const l = g.c.lots[pK];
  if (l.state === "done" || pT) return true;
  const ex = Math.min(x - l.x0, l.x1 - x),
    ey = Math.min(y - l.y0, l.y1 - y);
  const B = l.build; // the work in hand on it, and how far it has gone
  // a house going up: the stone ground floor, and on it the timber cage rising storey by storey, open
  if (B?.ph === "walls" && l.state === "ruin") return skeleton(l, ex, ey, x, y, z, 0.34 * B.f);
  if (B?.ph === "frame" && l.state === "cage") return skeleton(l, ex, ey, x, y, z, 0.34 + 0.66 * B.f);
  if (l.state === "ruin") {
    if (Math.min(ex, ey) > 0.22) return false;
    const along = ex < ey ? y : x;
    const top = 8 + 30 * noise(along * 1.1, l.x0 + l.y0, 7) - 6 * hash(Math.floor(along * 4), 3);
    return z <= top * (B?.ph === "clear" ? 1 - 0.65 * B.f : 1); // the rubble carted away
  }
  // Timber cage (gaiola pombalina) above a stone ground floor.
  // The frame stands in front of a dark core, so no ray passes through the building.
  if (z <= 16) return true;
  const zz = z - 16;
  // pD is the distance to the outside of the whole block, so walls shared by two lots get no frame
  if (z > l.eave + 0.5) return pH - z < 1.5; // roof frame; rafters are painted in roof()
  if (pD > 0.3) return true;
  if (pD < 0.16) {
    const along = ex < ey ? y : x;
    if (zz % 12 < 1.4 || along % 1 < 0.12) return true; // storey beams and posts
    if (Math.floor(along) % 2) return false;
    const s = (along % 1) * 16 * 0.75,
      t = zz % 12;
    return Math.abs(s - t) < 1.1 || Math.abs(12 - s - t) < 1.1; // St Andrew's cross bracing
  }
  return false;
}

// The house as it goes up, `share` of its cage raised: its stone ground floor walled round and floored,
// and above it the timber cage, whole storeys of it (each finished storey closed by its floor, the frame
// ending on a level beam): posts, beams and St Andrew's crosses on its faces.
function skeleton(l, ex, ey, x, y, z, share) {
  const storeys = Math.max(1, Math.floor((l.eave - 16) / 12)),
    up = Math.round(storeys * Math.min(1, share));
  const top = 16 + 12 * up + 1.4;
  if (z > top) return false;
  if (z <= 16) return Math.min(ex, ey) <= 0.22 || z > 15;
  const zz = z - 16,
    along = ex < ey ? y : x;
  if (pD < 0.16) {
    if (zz % 12 < 1.4 || along % 1 < 0.12) return true; // the floor beams and the posts
    if (Math.floor(along) % 2) return false;
    const s = (along % 1) * 16 * 0.75,
      t = zz % 12;
    return Math.abs(s - t) < 1.1 || Math.abs(12 - s - t) < 1.1; // the crosses
  }
  return zz % 12 < 1.2; // each storey's floor
}

// Colour of a wall pixel. u runs along the wall in tiles, v is the height in pixels.

// The Arco da Rua Augusta, the gate from the square into the Baixa. Begun in 1765, finished in 1875:
// an opening between two piers, a pair of columns either side of it on the square's face, a cornice
// with four statues (Viriato, Nuno Álvares, Pombal, Vasco da Gama), an attic with the royal arms, and
// on top Glory crowning Genius and Valour. While it is building, only the piers and the vault stand,
// the east one lower, with a timber centering under the opening.
const AR = { open: 0.85, spring: 36, rise: 15, cornice: 60, attic: 76, top: 98, face: 0.32 };
const ARCH = hex("#d6ccb3");
const ARCH_D = hex("#b9ad94");
const STATUE = hex("#9c958a");
const STATUE_D = hex("#7d776d");
const ARMS = hex("#c9a13c");
const vault = (s) => AR.spring + AR.rise * Math.sqrt(Math.max(0, 1 - (s / AR.open) ** 2)); // underside of the vault
function archAt(l, x, y) {
  const [x0, y0, x1] = l.ab || [l.x0, l.y0, l.x1];
  return { s: x - (x0 + x1) / 2, t: y - y0, half: (x1 - x0) / 2 };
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
function archColor(l, x, y, v, face) {
  const { s, t, half } = archAt(l, x, y);
  const a = Math.abs(s);
  const done = l.state === "done";
  if (done && v > AR.attic) return frac(v / 3) < 0.25 ? STATUE_D : STATUE;
  if (done && v > AR.cornice && !(a < half - 0.75 && t > AR.face + 0.1)) return v > AR.cornice + 12 ? STATUE_D : STATUE; // the four statues
  if (done && v > AR.cornice) {
    // the attic: plain ashlar, and the arms in the middle of the square's face
    if (face === "S" && Math.hypot(s * 16, v - (AR.cornice + AR.attic) / 2) < 5) return Math.hypot(s * 16, v - (AR.cornice + AR.attic) / 2) < 3.6 ? ARMS : CANT_D;
    if (v > AR.attic - 2) return CANT;
    return ARCH;
  }
  if (!done && a < AR.open && v < vault(s) - 0.05) return TIMBER;
  if (a < AR.open + 0.03 && t > AR.face + 0.02 && v < vault(s) - 0.5) return shade(frac(v / 5) < 0.2 ? ARCH_D : ARCH, 0.62); // inside the passage, in shade
  if (a < AR.open && v <= vault(s) + 4) return Math.floor(Math.atan2((v - AR.spring) / AR.rise, s / AR.open) / 0.26) % 2 ? ARCH_D : CANT; // wedge stones
  if (done && v > AR.cornice - 7) {
    // the entablature: architrave, frieze with its inscription, and the cornice lit on top
    if (v > AR.cornice - 1.5) return CANT;
    if (v > AR.cornice - 2.5) return OUT;
    if (face === "S" && v > AR.cornice - 5.5 && v < AR.cornice - 3.5 && a < half - 0.9 && frac(s * 6) < 0.6) return ARCH_D; // VIRTVTIBVS MAIORVM…
    return v < AR.cornice - 5.5 ? CANT_D : ARCH;
  }
  if (done && t < AR.face - 0.01) return v < 8 ? ARCH_D : frac(x * 10) < 0.3 ? CANT_D : CANT; // a column: fluted shaft on its pedestal
  if (v < 3) return ARCH_D; // base
  if (face === "S") {
    if (v > AR.spring - 2 && v <= AR.spring) return CANT; // impost band, lit on top
    if (v > AR.spring - 3 && v <= AR.spring - 2) return OUT; // and its shadow
  }
  // ashlar: courses 5 px tall, blocks half a tile long, joints shifted on every other course
  const u = face === "S" ? x : y;
  return frac(v / 5) < 0.2 || frac(u * 2 + (Math.floor(v / 5) % 2) * 0.5) < 0.07 ? ARCH_D : ARCH;
}

// The Castle of São Jorge and the old town walls. The castle stands on its rock: the lower `base` px
// of every wall and tower are the hill itself, rough and dark, and its precinct is a raised hilltop.
// Above, rubble masonry with arrow slits in the towers; on top, battlements: the merlons the 1940
// restoration rebuilt, or before it a broken, uneven top.
const ROCK = [hex("#8f846e"), hex("#7c725f"), hex("#9d927a")];
const MASONRY = [hex("#c4b99f"), hex("#b7ab90"), hex("#cfc5ad")];
const LEAF = [hex("#3f5a2c"), hex("#4f6b33"), hex("#2f4523")];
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
  for (const [tx, ty, top] of g.trees) {
    const r = Math.hypot(x - tx, y - ty);
    if (r > 0.8) continue;
    if (z > top - 9) {
      const k = (z - (top - 4.5)) / 4.5;
      if (r < 0.75 * Math.sqrt(Math.max(0, 1 - k * k)) * (0.85 + 0.15 * hash(Math.floor(Math.atan2(y - ty, x - tx) * 3), Math.floor(z), 59))) return (treePart = "crown"), true;
    } else if (r < 0.08) return (treePart = "trunk"), true;
  }
  return false;
}
function castleColor(l, x, y, v, face) {
  const u = face === "S" ? x : y;
  if (v < l.base) {
    // the rock of the hill, in broad uneven blocks, with a tuft of grass at the top
    if (v > l.base - 1.5) return hash(Math.floor(u * 6), 3, 52) < 0.6 ? LEAF[1] : ROCK[2];
    const n = noise(u * 2.2, v * 0.18, 53);
    return ROCK[n < 0.35 ? 1 : n > 0.68 ? 2 : 0];
  }
  if (l.fort === "hill") return ROCK[0];
  const fu = frac(u),
    w = v - l.base;
  // arrow slits in the towers, one above another
  if ((l.fort === "tower" || l.fort === "keep") && fu > 0.46 && fu < 0.54 && w > 8 && frac(w / 16) > 0.35 && frac(w / 16) < 0.75 && v < l.eave - 6) return DARK;
  if (v > l.eave && l.restored) return v > l.eave + 4 ? CANT : MASONRY[2]; // merlons
  // rubble masonry: irregular courses of stone, darker joints
  const row = Math.floor(w / 3.2),
    blk = Math.floor(u * (3 + (row % 3)) + hash(row, 7, 54) * 2);
  if (frac(w / 3.2) < 0.22) return shade(MASONRY[1], 0.86);
  const h = hash(blk, row, 55);
  return h < 0.06 ? shade(MASONRY[1], 0.8) : MASONRY[h < 0.5 ? 0 : h < 0.85 ? 1 : 2];
}

// Is (x, y) in the same building as the wall being drawn? For corner pilasters at a building's true
// corners, not where two of its rectangles meet.
let curG = null;
function sameGroup(x, y, gr) {
  const g = curG;
  const i = Math.floor((x - g.bx0) * G),
    j = Math.floor((y - g.by0) * G);
  if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return false;
  const k = g.id[j * g.nx + i];
  return k >= 0 && g.c.lots[k].group === gr;
}
// How far the wall runs on from here to its nearer end, along the face; a short step in a slanting
// outline (under a tile of wall) gets no pilasters, or the front would be striped with them.
function cornerDist(l, face, x, y) {
  const gr = l.group,
    step = 0.035;
  const run = [0, 0];
  // walk along the face both ways while the wall goes on: inside behind it, outside in front of it
  [-1, 1].forEach((dir, k) => {
    let t = 0;
    while (t < 1) {
      const [px, py] = face === "S" ? [x + dir * (t + step), y] : [x, y + dir * (t + step)];
      const inside = face === "S" ? sameGroup(px, py + 0.05, gr) : sameGroup(px - 0.05, py, gr);
      const outside = face === "S" ? !sameGroup(px, py - 0.05, gr) : !sameGroup(px + 0.05, py, gr);
      if (!inside || !outside) break;
      t += step;
    }
    run[k] = t;
  });
  if (run[0] + run[1] < 0.9) return 1;
  return Math.min(run[0], run[1]);
}

// The modern blocks of the 1950s to the 80s: light concrete with long bands of windows, and shops
// behind glass at street level. Offices and the newest buildings are glass from top to bottom.
function modern(l, u, v, fu, bay) {
  if (v < 2) return CANT_D;
  if (l.glass) {
    if (frac(u * 1.5) < 0.06 || v % 9 < 0.8) return shade(l.color, 0.7);
    return v > l.eave - 6 ? GLASS_HI : GLASS;
  }
  const concrete = mix(l.color, hex("#d9d4ca"), 0.6);
  if (v < 14) return fu > 0.08 && fu < 0.92 && v > 2.5 && v < 12 ? (v > 10.5 ? GLASS_HI : frac(u * 4) < 0.08 ? IRON : GLASS) : shade(concrete, 0.85);
  const lv = (v - 14) % 11;
  if (lv > 3 && lv < 9) return frac(u * 2) < 0.08 ? shade(concrete, 0.8) : lv > 7.8 ? GLASS_HI : GLASS; // a band of windows
  if (lv < 1) return shade(concrete, 0.78); // the floor slab's edge
  return concrete;
}

// The arms of the Kingdom: a white shield with the five blue quinas, a red bordure with gold castles, the
// crown over it; carved in a panel of stone with a moulded frame. (px across from its middle, y up from its
// foot, in pixels.)
const QUINA = hex("#2f5d8a"),
  BORDURE = hex("#a8352e"),
  GOLD = hex("#d8b25a");
function royalArms(px, y) {
  const a = Math.abs(px);
  if (a > 7.2 || y < 0.6 || y > 13.4) return CANT_D; // the frame
  // the crown: a band and five points
  if (y >= 10.4 && y < 12.6 && a < 4.2) return y >= 11.6 && Math.round(a) % 2 === 1 ? CANT : GOLD;
  const shield = y >= 1 && y <= 10 && a < 4.8 && a < (y - 0.4) * 1.7;
  if (!shield) return CANT;
  const inner = y >= 2.3 && y <= 9 && a < 3.4 && a < (y - 1.8) * 1.7;
  if (!inner) return (Math.round(y) === 8 || Math.round(y) === 4) && a > 2.4 ? GOLD : BORDURE; // the bordure, and its castles
  for (const [qx, qy] of [[0, 6], [-2, 6], [2, 6], [0, 8], [0, 4]]) if (Math.abs(px - qx) < 0.7 && Math.abs(y - qy) < 0.7) return QUINA;
  return PAPER;
}

// The life of the arcades of the Terreiro: about one arch in four has something going on at the back of it,
// lit from inside (a café, as the Martinho da Arcada would open there in 1782; a bookseller; a clerk at his
// desk; a tailor's cloths); a few others have a lantern hung in the head of the arch; the rest stand open
// and dark. Which arch has what is fixed by where it is. With the years (`era`, set by life.js from the
// calendar) more of them are shops: from the 1850s glazed shopfronts under painted boards, and from the
// 1950s lit shop windows.
const LIFE = ["cafe", "books", "clerk", "tailor"];
const SKIN = hex("#c9926a"),
  COAT = hex("#2f3a52"),
  LAMP = hex("#f2c46a"),
  COUNTER = hex("#7a4a2a"),
  PAPER = hex("#efe9da");
const BOTTLES = ["#3f6b4a", "#8a5a32", "#c9a13c", "#5a2a2a"].map(hex),
  SPINES = ["#8a3b30", "#3d5a80", "#3f6b4a", "#c9a13c", "#6e4a33", "#e2d9c2"].map(hex),
  CLOTHS = ["#a8324a", "#2f5d8a", "#d8c08a", "#4f7a3a"].map(hex);
function arcadeLife(bay, k, fu, v, era = 0) {
  const pick = hash(bay, k, 50),
    X = Math.floor(fu * 16); // the column, in pixels across the bay
  const busy = [0.26, 0.45, 0.6][era];
  if (era && pick < busy) {
    // a shop of the later years: its board in the head of the arch, its front glazed in a frame
    if (v >= 11.5) return v < 13.5 && Math.abs(fu - 0.5) < 0.24 ? (v < 11.9 || v > 13.1 ? OUT : SIGNS[Math.floor(hash(bay, k, 53) * SIGNS.length)]) : CANT_D;
    if (v < 1) return CANT_D;
    if (v < 2.2 || X === 3 || X === 12 || (era === 1 && X === 8 && v < 11)) return era === 2 ? IRON : DOOR; // the frame, and its mullion
    const inside = scene(bay, k, fu, v, X);
    if (era === 2) return frac((X + v) / 9) < 0.12 ? GLASS_HI : mix(inside, hex("#f2e6c4"), 0.35); // lit, behind plate glass
    return Math.round(v) % 4 === 0 ? shade(inside, 0.8) : inside; // (the glazing bars)
  }
  return olderLife(pick, bay, k, fu, v, X);
}
function olderLife(pick, bay, k, fu, v, X) {
  const lantern = () => (Math.abs(fu - 0.5) < 0.05 && v > 12 && v < 13 ? OUT : Math.abs(fu - 0.5) < 0.09 && v >= 10.5 && v <= 12 ? (Math.abs(fu - 0.5) < 0.04 ? LAMP : OUT) : null);
  if (pick >= 0.26) {
    if (pick < 0.4) return lantern() || (v < 3 ? shade(DARK, 1.4) : DARK);
    return v < 3 ? shade(DARK, 1.4) : DARK;
  }
  if (v < 1) return CANT_D;
  return scene(bay, k, fu, v, X);
}
// what is going on at the back of an arch: a café, a bookseller's, a clerk, a tailor's
function scene(bay, k, fu, v, X) {
  const lantern = () => (Math.abs(fu - 0.5) < 0.05 && v > 12 && v < 13 ? OUT : Math.abs(fu - 0.5) < 0.09 && v >= 10.5 && v <= 12 ? (Math.abs(fu - 0.5) < 0.04 ? LAMP : OUT) : null);
  const back = Math.abs(fu - 0.5) < 0.2 && v > 4 ? SHOP_LIT : SHOP_BACK;
  switch (LIFE[Math.floor(hash(bay, k, 51) * LIFE.length)]) {
    case "cafe": {
      if (lantern()) return lantern();
      if (v < 4.5) return v > 3.7 ? shade(COUNTER, 1.25) : COUNTER; // the counter
      if (v > 7.5 && v < 9.5 && X > 3 && X < 13) return X % 2 ? BOTTLES[(X >> 1) % BOTTLES.length] : back; // the bottles on their shelf
      if (Math.round(v) === 7) return SHELF;
      if (Math.abs(fu - 0.38) < 0.05 && v >= 4.5 && v < 7) return SKIN; // a cup raised at the counter
      return back;
    }
    case "books": {
      if (Math.round(v) === 3 || Math.round(v) === 6 || Math.round(v) === 9) return SHELF;
      if (v > 1 && v < 10 && X > 3 && X < 13) return SPINES[Math.floor(hash(X, Math.floor(v / 3), bay + 52) * SPINES.length)];
      return back;
    }
    case "clerk": {
      if (v < 4) return COUNTER; // his desk
      if (v < 4.7 && fu > 0.3 && fu < 0.55) return PAPER; // and his papers
      if (Math.abs(fu - 0.62) < 0.07 && v >= 7 && v < 8.8) return SKIN; // the clerk himself
      if (Math.abs(fu - 0.62) < 0.11 && v >= 4 && v < 7) return COAT;
      if (v > 9.5 && v < 11 && X > 3 && X < 13) return X % 3 ? shade(PAPER, 0.85) : SHELF; // the ledgers behind him
      return back;
    }
    default: {
      // the tailor's: cloths hung from a rod
      if (Math.round(v) === 11) return IRON;
      if (v > 4 && v < 11 && X > 3 && X < 13 && X % 3) return CLOTHS[Math.floor(X / 3) % CLOTHS.length];
      return back;
    }
  }
}

// A market stall in an arch of the arcade: a lamplit back wall, shelves of the trade's goods, a painted
// board hung in the head of the arch.
const SHOP_GOODS = {
  bread: ["#d9a35b", "#b9773a", "#e8c07a"],
  fish: ["#b9c6cc", "#8fa3ad", "#dfe6e8"],
  grocer: ["#8a4b2c", "#c9b26b", "#5d6b3a"],
  cloth: ["#a8324a", "#2f5d8a", "#d8c08a"],
};
const SHOP_BOARD = { bread: "#b0552f", fish: "#3d6aa8", grocer: "#6b7a32", cloth: "#7a3a6a" };
for (const k of Object.keys(SHOP_GOODS)) (SHOP_GOODS[k] = SHOP_GOODS[k].map(hex)), (SHOP_BOARD[k] = hex(SHOP_BOARD[k]));
const SHOP_BACK = hex("#4a3022"),
  SHOP_LIT = hex("#6e4a2c"),
  SHELF = hex("#8a5a32");
function arcadeShop(look, fu, v, r) {
  if (v > 9.5 && r < 4.2 && fu > 0.32 && fu < 0.68) return v > 10 && v < 12.5 ? SHOP_BOARD[look] : CANT_D; // the board
  if (v < 1) return CANT_D;
  if (Math.round(v) === 4 || Math.round(v) === 8) return SHELF;
  if ((v > 4.5 && v < 7.5) || (v > 8.5 && v < 10)) {
    const k = Math.floor(fu * 9);
    if (k > 1 && k < 8 && (k + Math.floor(v)) % 3 !== 0) return SHOP_GOODS[look][(k + Math.floor(v / 4)) % 3];
  }
  return Math.abs(fu - 0.5) < 0.18 && v > 6 ? SHOP_LIT : SHOP_BACK;
}

function wall(l, k, face, x, y, v) {
  if (l.style === "arch") return archColor(l, x, y, v, face);
  if (l.style === "castle") return castleColor(l, x, y, v, face);
  const u = face === "S" ? x : y;
  const fu = u - Math.floor(u),
    bay = Math.floor(u);
  const edge = face === "S" ? Math.min(x - l.x0, l.x1 - x) : Math.min(y - l.y0, l.y1 - y);
  const outside = face === "S" ? matAt(x, y - 0.3) : matAt(x + 0.3, y);
  const street = outside !== M.LOT;
  let col = l.color;

  const rising = (l.build?.ph === "walls" && l.state === "ruin") || (l.build?.ph === "frame" && l.state === "cage");
  if (rising) {
    if (pD > 0.25 && (v - 16) % 12 < 1.4 && v > 15) return frac(x * 3) < 0.14 ? shade(FLOOR, 0.8) : FLOOR; // the boards of each floor
    return v <= 16 ? stoneWall(u, v, fu, street) : shade(TIMBER, pD > 0.25 ? 0.75 : 1); // (open: the joists inside are timber too)
  }
  if (l.state === "cage") return v <= 16 ? stoneWall(u, v, fu, street) : pD > 0.25 ? CAGE_IN : TIMBER;
  if (l.state === "ruin") return hash(Math.floor(u * 8), Math.floor(v / 2)) < 0.12 ? CANT_D : RUBBLE;

  if (v > l.eave - 2.5 && l.style !== "modern") return v > l.eave - 1 ? CANT : CANT_D; // cornice
  if (l.style !== "shed" && l.style !== "modern" && edge < 0.14 && cornerDist(l, face, x, y) < 0.14) return CANT; // corner pilasters

  if (l.style === "shed") {
    if (fu > 0.16 && fu < 0.84 && v < 15) return v < 2 ? DARK : shade(DARK, 1.25);
    return (u * 4) % 1 < 0.25 ? shade(col, 0.82) : col;
  }
  if (l.style === "bicos") {
    // diamond-pointed stones, each a small pyramid lit on its upper left
    if (v < 13 && fu > 0.3 && fu < 0.7 && bay % 4 === 1) return v > 12 ? CANT : DOOR;
    if (v > 18 && v < 27 && fu > 0.36 && fu < 0.64 && bay % 2 === 0) return GLASS;
    const su = frac(u * 2) * 8 - 4,
      sv = (v % 6) - 3;
    if (Math.abs(su) / 4 + Math.abs(sv) / 3 > 1) return shade(col, 0.9);
    return su + sv * 1.33 < 0 ? BICOS : col;
  }

  if (l.style === "church") return church(l, u, v, fu, bay, street, col);
  if (l.style === "palace") {
    // a royal front: a stone ground floor with its portals, pink walls above with stone quoins every
    // other bay, an iron balcony, and windows crowned by pediments, pointed and flat by turns
    if (v < 16) {
      if (v < 1.5) return CANT_D;
      if (street && fu > 0.3 && fu < 0.7 && v < 11) return v > 9.5 ? CANT : DARK;
      return Math.floor(v / 3) % 2 ? shade(CANT, 0.94) : CANT;
    }
    if (v < 17) return CANT_D;
    if ((fu < 0.08 || fu > 0.92) && bay % 2 === 0) return Math.floor(v / 3) % 2 ? CANT : shade(CANT, 0.9); // quoins
    if (v > l.eave - 6) return v > l.eave - 4 ? CANT : col;
    const top = l.eave - 13;
    if (fu > 0.3 && fu < 0.7 && v > 20.5 && v < top) {
      if (fu < 0.35 || fu > 0.65) return CANT;
      return v > top - 3 ? GLASS_HI : GLASS;
    }
    if (v >= top && v < top + 3) {
      const half = bay % 2 ? 0.24 - (v - top) * 0.08 : 0.24;
      if (Math.abs(fu - 0.5) < half && (bay % 2 || v < top + 1.4)) return CANT;
    }
    if (fu > 0.27 && fu < 0.73 && v > 18.5 && v < 20) return IRON; // balcony
    return col;
  }
  if (l.style === "theatre") {
    // a front in the new neoclassical manner: a rusticated ground floor with arched doors, a giant order
    // of pilasters, tall windows over a balustrade, and a plain frieze under the cornice
    if (v < 16) {
      if (v < 1.5) return CANT_D;
      const r = Math.hypot((fu - 0.5) * 16, v - 9);
      if (street && fu > 0.27 && fu < 0.73 && (v < 9 || r < 4.4)) return r > 3.4 && v > 9 ? CANT : v < 2.5 ? shade(DARK, 1.4) : DARK;
      return (Math.floor(v / 2.6) + (Math.floor(u * 4) & 1)) % 2 ? shade(col, 0.92) : col; // rusticated courses
    }
    if (v < 17.5) return CANT;
    if (fu < 0.13 || fu > 0.87) return frac(v / 7) < 0.08 ? CANT_D : CANT; // giant pilasters
    if (v > l.eave - 8) return v > l.eave - 6.5 && v < l.eave - 5 ? CANT_D : col; // frieze
    if (fu > 0.29 && fu < 0.71 && v > 19 && v < 20.8) return frac(fu * 12) < 0.4 ? CANT : col; // balustrade
    if (fu > 0.31 && fu < 0.69 && v > 21 && v < l.eave - 11) {
      if (fu < 0.36 || fu > 0.64 || v > l.eave - 12.5) return CANT;
      return v > l.eave - 16 ? GLASS_HI : GLASS;
    }
    return col;
  }
  if (l.style === "market") {
    // the market hall: tall round-headed windows in iron frames, one to a bay
    if (v < 2) return CANT_D;
    const r = Math.hypot((fu - 0.5) * 16, v - (l.eave - 10));
    if (fu > 0.18 && fu < 0.82 && v > 4 && (v < l.eave - 10 || r < 5.2)) return frac(u * 6) < 0.15 || v % 6 < 0.8 ? IRON : v > l.eave - 14 ? GLASS_HI : GLASS;
    return col;
  }
  if (l.style === "modern") return v > l.eave - 2 ? shade(mix(col, hex("#d9d4ca"), 0.6), 1.08) : modern(l, u, v, fu, bay);
  // azulejos: from the 1850s many fronts are tiled, in a two-colour pattern with a small motif
  // a house worn by the years: its paint faded and stained, streaked below the windows
  if (l.worn) col = shade(mix(col, WORN, 0.42), hash(Math.floor(u * 6), Math.floor(v / 3), 71) < 0.18 ? 0.86 : frac(u * 1.7) < 0.08 && v > 20 ? 0.9 : 1);
  if (l.tiles) col = tile(l.tiles, u, v, col);
  const ground = l.style === "praca" ? 18 : 16;
  // over the door of the Paço, on the square (PACO, places.js), the royal arms carved in a stone panel
  if (l.style === "praca" && face === "E" && Math.abs(x - 59) < 0.3 && Math.abs(u - 26) < 0.55 && v >= ground + 1 && v < ground + 15) return royalArms((u - 26) * 16, v - ground - 1);
  if (v < ground) {
    if (l.style === "praca" && street) {
      // arcade: round arches on stone piers
      if (fu < 0.18 || fu > 0.82) return v < 1.5 ? CANT_D : CANT;
      const r = Math.hypot((fu - 0.5) * 16, v - 11.5);
      const shop = face === "S" && l.shops?.find(([sx]) => Math.abs(sx - (bay + 0.5)) < 0.1);
      if (v < 11.5 || r < 5.1) return shop ? arcadeShop(shop[1], fu, v, r) : arcadeLife(bay, k, fu, v, l.arcade || 0);
      return r < 6.2 ? CANT : col;
    }
    if (v < 1.5) return CANT_D;
    if (!street) return col;
    if (l.style === "warehouse") {
      if ((bay & 1) === 0 && fu > 0.1) {
        const r = Math.hypot((fu - 0.55) * 16, v - 9);
        if (v < 9 || r < 6) return hash(bay, k) < 0.5 ? DARK : DOOR;
        if (r < 7) return CANT;
      }
      return col;
    }
    // shop doors with stone frames
    if (fu > 0.24 && fu < 0.76 && v < 13) {
      const r = Math.hypot((fu - 0.5) * 16, v - 9.5);
      if (fu < 0.31 || fu > 0.69 || r > 3.4) return r > 4.2 && v > 9.5 ? col : CANT;
      if (hash(bay, k, 9) < 0.45) return v < 7 && hash(bay, k, 10) < 0.5 ? shade(SIGNS[Math.floor(hash(bay, k, 12) * 3)], 0.8) : DARK; // open shop with goods
      const door = DOORS[Math.floor(hash(k, 13) * DOORS.length)];
      return (fu * 16) % 2 < 1 ? door : shade(door, 0.86);
    }
    if (v >= 13.2 && v < 14.8 && fu > 0.27 && fu < 0.73 && hash(bay, k, 11) < 0.22) return fu < 0.33 || fu > 0.67 ? OUT : SIGNS[Math.floor(hash(bay, k, 14) * SIGNS.length)]; // shop sign
    return v > ground - 1.5 ? CANT : col;
  }

  // upper floors
  const fh = l.style === "praca" ? 14 : 12;
  const s = Math.floor((v - ground) / fh),
    lv = v - ground - s * fh;
  const top = fh - 3;
  if (l.style === "warehouse" && bay & 1) return col;
  // the windows of the Terreiro's wings: some with their shutters closed, a pot or two of flowers on the
  // sill, and here and there someone looking out at the square
  if (l.style === "praca" && street && fu > 0.34 && fu < 0.66 && lv >= 1.2 && lv < top - 1) {
    const w = hash(bay, k, s + 40);
    if (lv >= 2.5 && w < 0.22) return Math.abs(fu - 0.5) < 0.03 ? shade(SHUTTERS[s % 2], 0.7) : frac(lv / 1.5) < 0.35 ? shade(SHUTTERS[s % 2], 0.82) : SHUTTERS[s % 2];
    if (w > 0.7 && w < 0.8 && lv < 3.2) return lv < 2.4 ? POTS[Math.floor(fu * 5) % 3] : frac(fu * 6) < 0.5 ? hex("#4f7a3a") : hex("#5f8a3e"); // pots, and their leaves
    if (s === 0 && w > 0.93 && lv >= 2.5) {
      if (Math.abs(fu - 0.5) < 0.06 && lv >= 5 && lv < 7) return SKIN;
      if (Math.abs(fu - 0.5) < 0.11 && lv >= 2.5 && lv < 5) return CLOTHS[Math.floor(hash(bay, k, 44) * CLOTHS.length)];
    }
  }
  if (fu > 0.28 && fu < 0.72 && lv > 1.5 && lv < top) {
    if (fu < 0.34 || fu > 0.66 || lv < 2.5 || lv > top - 1) return CANT;
    if (fu > 0.47 && fu < 0.53) return CANT;
    return lv > top - 2.2 && fu < 0.47 ? GLASS_HI : GLASS;
  }
  if (s === 0 && street && l.style === "pombal" && fu > 0.25 && fu < 0.75 && lv < 1.5) return IRON; // balcony
  if (s === 0 && street && l.style === "pombal" && lv >= 1.5 && lv < 2.6 && hash(bay, k, 15) < 0.3 && (fu > 0.25 && fu < 0.31)) return POTS[Math.floor(hash(bay, k, 16) * 3)]; // flower pots
  if (s > 0 && l.style === "pombal" && lv >= 0.2 && lv < 1.4 && fu > 0.22 && fu < 0.78 && hash(bay, k, s + 20) < (street ? 0.05 : 0.2)) {
    const piece = Math.floor(fu * 16);
    return piece % 3 === 2 ? col : LAUNDRY[(((piece + bay) % 4) + 4) % 4]; // washing hung under a window
  }
  if (l.style === "praca" && fu > 0.25 && fu < 0.75 && lv >= top && lv < top + 1.2) return CANT; // pediment
  return col;
}

const TILES = {
  blue: [hex("#3d6aa8"), hex("#e9e4d6")],
  green: [hex("#3f7a5a"), hex("#e6dfcc")],
  yellow: [hex("#d8b25a"), hex("#3d5a80")],
  pink: [hex("#c97a7a"), hex("#efe9da")],
};
function tile(kind, u, v, col) {
  const [a, b] = TILES[kind] || TILES.blue;
  const i = Math.floor(u * 8),
    j = Math.floor(v / 2);
  const cu = frac(u * 8),
    cv = frac(v / 2);
  if (Math.abs(cu - 0.5) + Math.abs(cv - 0.5) < 0.3) return (i + j) & 1 ? b : a; // the motif at the tile's heart
  return (i + j) & 1 ? a : b;
}

// Church: stone pilasters, tall arched windows, a portal and open belfries.
function church(l, u, v, fu, bay, street, col) {
  const tower = l.eave >= 70;
  if (fu < 0.12 || fu > 0.88) return CANT;
  if (Math.abs(v - 16) < 1 || Math.abs(v - 40) < 1) return CANT; // string courses
  if (tower && v > l.eave - 18) {
    const r = Math.hypot((fu - 0.5) * 16, v - (l.eave - 9));
    if (v < l.eave - 9 ? fu > 0.3 && fu < 0.7 && v > l.eave - 17 : r < 3.3) return v < l.eave - 13 && fu > 0.42 && fu < 0.58 ? BELL : DARK; // bell
    return r < 4.3 && v > l.eave - 9 ? CANT : col;
  }
  if (v < 16) {
    if (!street || bay % 3 !== 1) return col;
    const r = Math.hypot((fu - 0.5) * 16, v - 9);
    return v < 9 ? (fu > 0.22 && fu < 0.78 ? (fu < 0.28 || fu > 0.72 ? CANT : DOOR) : col) : r < 4.5 ? DOOR : r < 5.6 ? CANT : col;
  }
  const r = Math.hypot((fu - 0.5) * 16, v - 30);
  if ((v > 20 && v < 30 && fu > 0.36 && fu < 0.64) || (v >= 30 && r < 2.3)) return GLASS;
  if ((v > 19 && v < 30 && fu > 0.3 && fu < 0.7) || (v >= 30 && r < 3.4)) return CANT;
  return col;
}

function stoneWall(u, v, fu, street) {
  if (street && fu > 0.3 && fu < 0.7 && v < 12) return DARK;
  const row = Math.floor(v / 3),
    brick = Math.floor(u * 4 + (row % 2) * 0.5);
  return v % 3 < 0.9 || (u * 4 + (row % 2) * 0.5) % 1 < 0.15 ? CANT_D : hash(brick, row) < 0.3 ? ASHLAR[0] : ASHLAR[1];
}

const FLAT = { base: hex("#a7a196"), line: hex("#8f897f") };
function roof(l, x, y, z, plane) {
  const p = l.roof === "slate" ? SLATE : TILE;
  const along = plane === "rE" || plane === "rW" ? y : x;
  // a house going up: the boards of its floors, the tops of its beams
  if ((l.build?.ph === "walls" && l.state === "ruin") || (l.build?.ph === "frame" && l.state === "cage")) return z > 16.5 ? TIMBER : frac(x * 3) < 0.14 ? shade(FLOOR, 0.8) : FLOOR;
  if (l.state === "ruin") return RUBBLE;
  if (l.style === "arch") return CANT;
  if (l.style === "castle") {
    if (l.fort !== "hill") return z > l.eave + 0.5 ? CANT : MASONRY[1]; // the wall-walk and the merlons' tops
    // the hilltop: worn grass and the paths of beaten earth between the trees
    const n = noise(x * 0.8, y * 0.8, 56);
    return n < 0.3 ? hex("#a48a68") : n < 0.4 ? LEAF[0] : hex("#5e6b30");
  }
  if (l.roof === "flat") {
    // gravel and concrete, with the joints of the slabs
    if (frac(x * 1.5) < 0.05 || frac(y * 1.5) < 0.05) return FLAT.line;
    return shade(FLAT.base, 0.97 + hash(Math.floor(x * 1.5), Math.floor(y * 1.5), 57) * 0.06);
  }
  // rafters down each slope; slopes facing away are seen almost edge-on, so they stay plain
  // (the roof being tiled: the courses laid from the eaves up, the bare rafters above them)
  if (l.state === "cage" && !(l.build?.ph === "roof" && z - l.eave < l.build.f * (l.cap || 12))) return plane !== "rN" && plane !== "rW" && frac(along * 1.5) < 0.16 ? TIMBER : CAGE_IN;
  const h = z - l.eave;
  const course = h % 3 < 0.9;
  const chan = (along * 4) % 1 < 0.25;
  let col = course ? p.line : chan ? shade(p.base, 0.9) : p.base;
  const w = hash(Math.floor(along * 4), Math.floor(h / 3), 5);
  if (!course && w < 0.035) col = mix(col, p.hi, 0.6);
  else if (!course && w > 0.97) col = mix(col, p.line, 0.6);
  return col;
}

function feature(l, t, face, x, y, z) {
  if (t === 3) {
    // a pine: dark green needles, lighter where the sun catches the top
    const n = hash(Math.floor(x * 10), Math.floor(y * 10 + z / 2), 58);
    if (treePart === "trunk") return hex("#6e4a33"); // its trunk, under the crown
    return face === "top" ? (n < 0.3 ? LEAF[1] : n < 0.4 ? hex("#6f8a3e") : LEAF[0]) : n < 0.5 ? LEAF[2] : LEAF[0];
  }
  if (t === 4) return face === "top" ? FLAT.base : shade(hex("#d9d4ca"), 0.95); // a lift room on a flat roof
  if (t === 1) return z > pH - 1.5 || face === "top" ? DARK : l.color; // chimney
  // dormer: a small gabled window standing on the cornice
  if (face === "top") return TILE.base;
  const u = face === "S" ? x : y;
  const fu = u - Math.floor(u),
    v = z - l.eave;
  if (v > 1 && v < 6.5 && fu > 0.38 && fu < 0.62) return fu < 0.44 || fu > 0.56 || v < 2 ? CANT : GLASS;
  return l.color;
}

// Render the part of complex c that lies inside rect, as a sprite.
function renderPart(g, rect) {
  curG = g;
  const c = g.c;
  const [px0, py0, px1, py1] = rect;
  const [bx0, by0, bx1, by1] = c.bbox;
  const zmax = Math.max(...c.lots.map((l) => l.eave + l.cap)) + 12;
  const sx0 = Math.floor(TW * (px0 + py0)),
    sx1 = Math.ceil(TW * (px1 + py1));
  const sy0 = Math.floor(TH * (px0 - py1) - zmax),
    sy1 = Math.ceil(TH * (px1 - py0)) + 1;
  const w = sx1 - sx0,
    h = sy1 - sy0;
  const rgb = new Float32Array(w * h * 3);
  const sid = new Int32Array(w * h); // surface id, 0 = empty
  const pane = new Uint8Array(w * h); // window glass on a finished house, for the lights at night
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
      for (; z >= zb; z -= step) {
        const B = (sy + z) / TH;
        if (solid(g, (A + B) / 2, (A - B) / 2, z)) {
          hit = true;
          break;
        }
        zp = z;
      }
      if (!hit) continue;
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
        if (t === 2 && face === "top") col = roof(l, x, y, z, "rS");
        col = shade(col, face === "top" ? 1.05 : LIGHT[face]);
        code = 8 + t;
      } else if (face !== "top" && (z <= l.eave + 0.2 || l.style === "castle")) {
        const wc = wall(l, k, face, x, y, z);
        if ((wc === GLASS || wc === GLASS_HI) && l.state === "done" && z > 15) pane[j * w + i] = 1;
        col = shade(wc, LIGHT[face]);
        if (z < 3 && l.state === "done") col = shade(col, 0.9);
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
        col = shade(roof(l, x, y, z, plane), l.state === "cage" || (l.state === "ruin" && l.build?.ph === "walls") ? 0.95 : LIGHT[plane]); // (a floor going up is flat: one light)
        code = { rS: 3, rE: 4, rW: 5, rN: 6, flat: 7 }[plane];
      }
      const n = j * w + i;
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
      if (!up || !right || !left || !down) col = OUT;
      else if (up > 0 && right > 0 && down > 0) {
        if (isWall && up !== s && ((up & 31) > 2 || up >> 5 !== s >> 5)) f = 0.72; // shadow under the eave
        else if (code === 1 && (right & 31) === 2) f = 1.12; // lit corner
        else if (code >= 3 && code <= 7 && up !== s && (up & 31) >= 3 && (up & 31) <= 7) {
          if (c.lots[(s >> 5) - 1].state === "cage") col = TIMBER; // a solid ridge or hip beam on an open roof frame
          else f = 1.14; // ridge and hip caps
        }
        else if (code >= 3 && code <= 7 && (down & 31) <= 2 && down >> 5 === s >> 5 && c.lots[(s >> 5) - 1].state === "done") f = 0.8; // eave edge
        col = shade(col, f);
      }
      px[n * 4] = col[0];
      px[n * 4 + 1] = col[1];
      px[n * 4 + 2] = col[2];
      px[n * 4 + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  // the top-left pixel of each window pane, in map pixels, to light at night
  const windows = [];
  for (let j = 1; j < h; j++)
    for (let i = 1; i < w; i++) {
      const n = j * w + i;
      if (pane[n] && !pane[n - 1] && !pane[n - w] && sid[n] > 0) windows.push(sx0 + i, sy0 + j);
    }
  return { canvas, sx: sx0, sy: sy0, rect, windows };
}

export function renderComplex(c) {
  const g = (c.g = prepare(c));
  return c.parts.map((p) => renderPart(g, p));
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
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      if (probe(c.g, w.x0 + (i0 + i + 0.5) / r, w.y0 + (j0 + j + 0.5) / r) < 0) continue;
      const l = c.lots[pK]; // walls and roof only: dormers and chimneys would fray the shadow edge
      data[j * nx + i] = l.style === "arch" ? AR.cornice : l.state === "done" ? l.eave + Math.min(l.slope * Math.max(pD, 0), l.cap) : l.state === "cage" ? l.eave : 0;
    }
  return { i0, j0, nx, ny, data };
}
