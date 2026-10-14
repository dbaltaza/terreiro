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

  // Chebyshev distance to the outside of each lot's roof group, in cells.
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
  // Chimneys near the ridge of each finished house.
  c.lots.forEach((l, k) => {
    if (l.state !== "done" || l.roof !== "tile" || l.style === "shed") return;
    const n = Math.max(1, Math.round(((l.x1 - l.x0) * (l.y1 - l.y0)) / 14));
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
  if (lt.style === "arch") return (pK = g.id[n]), (pT = 0), arch(lt, x, y, z);
  if (lt.state === "done" && z <= lt.eave) return (pK = g.id[n]), (pT = 0), true;
  if (probe(g, x, y) < 0 || z > pH) return false;
  const l = g.c.lots[pK];
  if (l.state === "done" || pT) return true;
  const ex = Math.min(x - l.x0, l.x1 - x),
    ey = Math.min(y - l.y0, l.y1 - y);
  if (l.state === "ruin") {
    if (Math.min(ex, ey) > 0.22) return false;
    const along = ex < ey ? y : x;
    const top = 8 + 30 * noise(along * 1.1, l.x0 + l.y0, 7) - 6 * hash(Math.floor(along * 4), 3);
    return z <= top;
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

// Colour of a wall pixel. u runs along the wall in tiles, v is the height in pixels.
// The arch under construction: a facade of two piers, the vault and the masonry above it closed on
// the west half up to the west pier's top, the east half only to its haunch, and a plain timber
// centering (one rib on two posts) under the opening.
const SPRING = 34,
  RISE = 18,
  RING = 4,
  OPEN = 1; // half the width of the opening, in tiles
const ARCH = hex("#d6ccb3");
const ARCH_D = hex("#b9ad94");
const pierTop = (s, l) => (s < 0 ? l.eave : l.eave - 10);
const vault = (s) => SPRING + RISE * Math.sqrt(1 - (s / OPEN) ** 2); // underside of the vault
function arch(l, x, y, z) {
  const s = x - (l.x0 + l.x1) / 2;
  if (Math.abs(s) >= OPEN) return z <= pierTop(s, l);
  const zi = vault(s);
  if (z >= zi) return s < 0 ? z <= l.eave : z <= zi + RING && Math.atan2((z - SPRING) / RISE, s / OPEN) < 0.55;
  if (y - l.y0 > 0.16) return false; // the centering stands at the south face
  return z > zi - 1.5 || Math.abs(Math.abs(s) - 0.6) < 0.07; // its rib and two posts
}
function archColor(l, x, y, v, face) {
  const s = x - (l.x0 + l.x1) / 2,
    open = Math.abs(s) < OPEN;
  if (open && v < vault(s) - 0.05) return TIMBER;
  if (open && v <= vault(s) + RING) return Math.floor(Math.atan2((v - SPRING) / RISE, s / OPEN) / 0.26) % 2 ? ARCH_D : CANT; // wedge stones
  const top = open ? l.eave : pierTop(s, l);
  if (v < 3) return ARCH_D; // base
  if (v > top - 3) return CANT_D; // top course
  if (face === "S" && !open) {
    if (v > SPRING - 2 && v <= SPRING) return CANT; // impost band, lit on top
    if (v > SPRING - 3 && v <= SPRING - 2) return OUT; // and its shadow
    const across = Math.abs(s) - OPEN; // 0 at the opening, 1.5 at the outer edge
    if (Math.abs(across - 0.75) < 0.12) return across > 0.81 ? ARCH_D : CANT; // a pilaster with a shadow side
  }
  // ashlar: courses 5 px tall, blocks half a tile long, joints shifted on every other course
  const u = face === "S" ? x : y;
  return frac(v / 5) < 0.2 || frac(u * 2 + (Math.floor(v / 5) % 2) * 0.5) < 0.07 ? ARCH_D : ARCH;
}

function wall(l, k, face, x, y, v) {
  if (l.style === "arch") return archColor(l, x, y, v, face);
  const u = face === "S" ? x : y;
  const fu = u - Math.floor(u),
    bay = Math.floor(u);
  const edge = face === "S" ? Math.min(x - l.x0, l.x1 - x) : Math.min(y - l.y0, l.y1 - y);
  const outside = face === "S" ? matAt(x, y - 0.3) : matAt(x + 0.3, y);
  const street = outside !== M.LOT;
  let col = l.color;

  if (l.state === "cage") return v <= 16 ? stoneWall(u, v, fu, street) : pD > 0.25 ? CAGE_IN : TIMBER;
  if (l.state === "ruin") return hash(Math.floor(u * 8), Math.floor(v / 2)) < 0.12 ? CANT_D : RUBBLE;

  if (v > l.eave - 2.5) return v > l.eave - 1 ? CANT : CANT_D; // cornice
  if (edge < 0.14 && l.style !== "shed") return CANT; // corner pilasters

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
  const ground = l.style === "praca" ? 18 : 16;
  if (v < ground) {
    if (l.style === "praca" && street) {
      // arcade: round arches on stone piers
      if (fu < 0.18 || fu > 0.82) return v < 1.5 ? CANT_D : CANT;
      const r = Math.hypot((fu - 0.5) * 16, v - 11.5);
      if (v < 11.5 || r < 5.1) return v < 3 ? shade(DARK, 1.4) : DARK;
      return r < 6.2 ? CANT : col;
    }
    if (v < 1.5) return CANT_D;
    if (!street) return col;
    if (l.style === "warehouse") {
      if (bay % 2 === 0 && fu > 0.1) {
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
  if (l.style === "warehouse" && bay % 2) return col;
  if (fu > 0.28 && fu < 0.72 && lv > 1.5 && lv < top) {
    if (fu < 0.34 || fu > 0.66 || lv < 2.5 || lv > top - 1) return CANT;
    if (fu > 0.47 && fu < 0.53) return CANT;
    return lv > top - 2.2 && fu < 0.47 ? GLASS_HI : GLASS;
  }
  if (s === 0 && street && l.style === "pombal" && fu > 0.25 && fu < 0.75 && lv < 1.5) return IRON; // balcony
  if (s === 0 && street && l.style === "pombal" && lv >= 1.5 && lv < 2.6 && hash(bay, k, 15) < 0.3 && (fu > 0.25 && fu < 0.31)) return POTS[Math.floor(hash(bay, k, 16) * 3)]; // flower pots
  if (s > 0 && l.style === "pombal" && lv >= 0.2 && lv < 1.4 && fu > 0.22 && fu < 0.78 && hash(bay, k, s + 20) < (street ? 0.05 : 0.2)) {
    const piece = Math.floor(fu * 16);
    return piece % 3 === 2 ? col : LAUNDRY[(piece + bay) % 4]; // washing hung under a window
  }
  if (l.style === "praca" && fu > 0.25 && fu < 0.75 && lv >= top && lv < top + 1.2) return CANT; // pediment
  return col;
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

function roof(l, x, y, z, plane) {
  const p = l.roof === "slate" ? SLATE : TILE;
  const along = plane === "rE" || plane === "rW" ? y : x;
  if (l.state === "ruin") return RUBBLE;
  if (l.style === "arch") return CANT;
  // rafters down each slope; slopes facing away are seen almost edge-on, so they stay plain
  if (l.state === "cage") return plane !== "rN" && plane !== "rW" && frac(along * 1.5) < 0.16 ? TIMBER : CAGE_IN;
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
      } else if (face !== "top" && z <= l.eave + 0.2) {
        col = shade(wall(l, k, face, x, y, z), LIGHT[face]);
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
        col = shade(roof(l, x, y, z, plane), l.state === "cage" ? 0.95 : LIGHT[plane]);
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
  return { canvas, sx: sx0, sy: sy0, rect };
}

export function renderComplex(c) {
  const g = (c.g = prepare(c));
  return c.parts.map((p) => renderPart(g, p));
}

// Heights of all buildings on a grid of r cells per tile, for cast shadows.
export function heightGrid(complexes, w, r) {
  const nx = (w.x1 - w.x0) * r,
    out = new Float32Array(nx * (w.y1 - w.y0) * r);
  for (const c of complexes) {
    const [x0, y0, x1, y1] = c.bbox;
    for (let j = (y0 - w.y0) * r; j < (y1 - w.y0) * r; j++)
      for (let i = (x0 - w.x0) * r; i < (x1 - w.x0) * r; i++) {
        if (probe(c.g, w.x0 + (i + 0.5) / r, w.y0 + (j + 0.5) / r) < 0) continue;
        const l = c.lots[pK]; // walls and roof only: dormers and chimneys would fray the shadow edge
        out[j * nx + i] = l.state === "done" ? l.eave + Math.min(l.slope * Math.max(pD, 0), l.cap) : l.state === "cage" ? l.eave : 0;
      }
  }
  return out;
}
