// Ground, quay walls, water surface and the cut edges of the map, rendered into screen chunks.
import { TW, TH, hash, noise, shade, mix, hex, frac } from "./iso.js";
import { W, M, R, NX, NY, matAt, groundH, WATER_Z } from "./world.js";

export const CHUNK = 256;
const SLAB = 40; // depth of the cut edge below the water
const SUN = { dx: -0.7071, dy: -0.7071, rise: 19 }; // towards the sun (south-west), px of height per tile

const C = {
  sand: [hex("#cfb98f"), hex("#c6af84"), hex("#d7c39b")],
  cobble: [hex("#9e9381"), hex("#8f8472"), hex("#aca18d")],
  gap: hex("#6f665a"),
  quay: hex("#cdc4ad"),
  quayLine: hex("#a59c86"),
  earth: [hex("#8f7457"), hex("#836a4f"), hex("#9b8061")],
  plank: hex("#9a6a3e"),
  plankD: hex("#6e4a33"),
  beach: hex("#b39d73"),
  wet: hex("#8d7c5c"),
  grass: [hex("#646b31"), hex("#505f2b"), hex("#727a39")],
  site: [hex("#a48a68"), hex("#968060"), hex("#b29875")],
  water: [hex("#5b9ac0"), hex("#4583ae"), hex("#3c76a0"), hex("#356b94")],
  soil: [hex("#6b5040"), hex("#57412f"), hex("#433226"), hex("#33271f")],
  wallStone: hex("#b3a88f"),
  algae: hex("#55684a"),
  rim: hex("#9fd0e0"),
  cutTop: hex("#3e7ba3"),
  cutBottom: hex("#1f3f5c"),
};


// Building heights on a 1 m grid, for cast shadows.
const S2 = 2 * R; // shadow mask cells per tile
let shade2;
export function setShadowCasters(heights) {
  const nx = (W.x1 - W.x0) * S2,
    ny = (W.y1 - W.y0) * S2;
  shade2 = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = W.x0 + (i + 0.5) / S2,
        y = W.y0 + (j + 0.5) / S2;
      for (let t = 0.25; t < 7; t += 0.25) {
        const a = Math.floor((x + SUN.dx * t - W.x0) * R),
          b = Math.floor((y + SUN.dy * t - W.y0) * R);
        if (a < 0 || b < 0 || a >= NX || b >= NY) break;
        if (heights[b * NX + a] > t * SUN.rise) {
          shade2[j * nx + i] = 1;
          break;
        }
      }
    }
}
const inShadow = (x, y) => shade2[Math.floor((y - W.y0) * S2) * (W.x1 - W.x0) * S2 + Math.floor((x - W.x0) * S2)];

// Distance to land in tiles, for the colour of the water (chamfer distance, 4 cells per tile).
const SD = 4;
let shoreD;
function buildShore() {
  const nx = (W.x1 - W.x0) * SD,
    ny = (W.y1 - W.y0) * SD;
  shoreD = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) shoreD[j * nx + i] = matAt(W.x0 + (i + 0.5) / SD, W.y0 + (j + 0.5) / SD) === M.WATER ? 1e9 : 0;
  const pass = (j0, j1, dj, i0, i1, di) => {
    for (let j = j0; j !== j1; j += dj)
      for (let i = i0; i !== i1; i += di) {
        const n = j * nx + i;
        let v = shoreD[n];
        for (const [a, b, w] of [[-di, 0, 1], [0, -dj, 1], [-di, -dj, 1.414], [di, -dj, 1.414]]) {
          const ii = i + a,
            jj = j + b;
          if (ii >= 0 && jj >= 0 && ii < nx && jj < ny) v = Math.min(v, shoreD[jj * nx + ii] + w);
        }
        shoreD[n] = v;
      }
  };
  pass(0, ny, 1, 0, nx, 1);
  pass(ny - 1, -1, -1, nx - 1, -1, -1);
}
function shoreDist(x, y) {
  const nx = (W.x1 - W.x0) * SD;
  const i = Math.floor((x - W.x0) * SD),
    j = Math.floor((y - W.y0) * SD);
  if (i < 0 || j < 0 || i >= nx || j >= (W.y1 - W.y0) * SD) return 99;
  return shoreD[j * nx + i] / SD;
}

const tri = (a, n) => a[Math.min(a.length - 1, Math.floor(n * a.length))];

// One rule for every ground: a flat base and up to two large patches, no speckle.
function patches(x, y, k, base, dark, light) {
  const n = noise(x * 0.32, y * 0.32, k) * 0.75 + noise(x * 0.9, y * 0.9, k + 1) * 0.25;
  return n < 0.3 ? dark : light && n > 0.72 ? light : base;
}

function top(m, x, y) {
  switch (m) {
    case M.SQUARE: // trodden sand: flat, with a few broad worn patches
      return noise(x * 0.12, y * 0.12, 1) < 0.28 ? C.sand[1] : C.sand[0];
    case M.STREET: {
      // irregular cobbles: offset rows of stones about 1 m wide
      const row = Math.floor(y * 3),
        cx = x * 3 + (row % 2) * 0.5 + hash(row, 4) * 0.4;
      const fx = cx - Math.floor(cx),
        fy = y * 3 - row;
      if (fx < 0.14 || fy < 0.2) return C.gap;
      return tri(C.cobble, hash(Math.floor(cx), row, 3));
    }
    case M.QUAY: {
      const row = Math.floor(y * 1.5),
        cx = x * 0.75 + (row % 2) * 0.5;
      if (frac(cx) < 0.06 || frac(y * 1.5) < 0.1) return C.quayLine;
      return shade(C.quay, 0.96 + hash(Math.floor(cx), row, 5) * 0.08);
    }
    case M.STEPS:
      return frac((y * 4) / 3) < 0.12 ? C.quayLine : C.quay;
    case M.YARD:
      return patches(x, y, 6, C.earth[0], C.earth[1], C.earth[2]);
    case M.LOT:
      return patches(x, y, 6, C.earth[1], C.grass[1]);
    case M.SLIP:
    case M.PIER: {
      const along = m === M.SLIP ? y : x;
      if (frac(along * 2) < 0.18) return C.plankD;
      if (m === M.SLIP && frac(x / 4) > 0.15 && frac(x / 4) < 0.85) return shade(C.earth[1], y < 0 ? 0.8 : 0.9);
      return shade(C.plank, 0.92 + hash(Math.floor(along * 2), Math.floor(x * 2), 8) * 0.12);
    }
    case M.BEACH:
      return y > -1.4 ? C.beach : y > -2.8 ? mix(C.beach, C.wet, 0.5) : C.wet; // flat bands, wetter towards the water
    case M.GRASS:
      return patches(x, y, 9, C.grass[0], C.grass[1], C.grass[2]);
    case M.SITE:
      return patches(x, y, 11, C.site[0], C.site[1], C.site[2]);
  }
  return C.sand[0];
}

// Flat bands of water: a light rim at the shore, then darker with distance.
function water(x, y) {
  const d = shoreDist(x, y);
  return C.water[d < 1 ? 0 : d < 6 ? 1 : d < 14 ? 2 : 3];
}

// Colour of a vertical face of the ground: quay walls, steps and the cut edges.
function face(x, y, z, edge) {
  if (edge) {
    if (matAt(Math.min(x, W.x1 - 0.01), Math.max(y, W.y0 + 0.01)) === M.WATER && z > -SLAB) {
      if (z > WATER_Z - 1) return C.rim;
      const t = (WATER_Z - z) / (SLAB + WATER_Z);
      return mix(C.cutTop, C.cutBottom, Math.min(1, Math.floor(t * 4) / 3));
    }
    const t = -z / SLAB;
    if (z > -1.5) return shade(top(matAt(x, y), x, y), 0.7);
    return C.soil[Math.max(0, Math.min(3, Math.floor(t * 3.2 + (noise((x + y) * 0.5, 0, 13) - 0.5) * 0.5)))];
  }
  // quay wall: cut stone courses with weed at the waterline
  const u = x + y;
  if (z < WATER_Z + 2) return C.algae;
  const row = Math.floor(z / 2.5);
  if (frac(z / 2.5) < 0.28 || frac(u * 2 + (row & 1) * 0.5) < 0.08) return shade(C.wallStone, 0.78);
  return shade(C.wallStone, 0.94 + hash(Math.floor(u * 2 + (row & 1) * 0.5), row, 14) * 0.1);
}

const inWorld = (x, y) => x >= W.x0 && x < W.x1 && y >= W.y0 && y < W.y1;

function pixel(sx, sy) {
  const A = sx / TW;
  const Bmin = Math.max(2 * W.x0 - A, A - 2 * W.y1),
    Bmax = Math.min(2 * W.x1 - A, A - 2 * W.y0);
  if (Bmin > Bmax) return null;
  const zt = Math.min(0, TH * Bmax - sy),
    zb = Math.max(-SLAB, TH * Bmin - sy);
  if (zt < zb) return null;
  let prevIn = false; // a ray that enters below the top came in through a cut edge
  for (let z = Math.ceil(zt * 2) / 2; z >= zb - 0.5; z -= 0.5) {
    const B = (sy + z) / TH,
      x = (A + B) / 2,
      y = (A - B) / 2;
    if (!inWorld(x, y)) {
      prevIn = false;
      continue;
    }
    const h = groundH(x, y);
    if (z > h) {
      prevIn = true;
      continue;
    }
    // Hit. A surface if we came down onto it, a vertical face if we crossed into it sideways.
    if (z > h - 0.75 && (prevIn || z === 0)) {
      const m = matAt(x, y);
      if (m === M.WATER) return water(x, y);
      let c = top(m, x, y);
      if (h === 0 && inShadow(x, y)) c = [c[0] * 0.74, c[1] * 0.7, c[2] * 0.7]; // warm shade
      return c;
    }
    const edge = !prevIn;
    const lit = edge ? (y < W.y0 + 0.05 ? 0.95 : 0.75) : matAt(x + 0.05, y) === M.WATER || matAt(x + 0.05, y) === -1 ? 0.78 : 0.95;
    return shade(face(x, y, z, edge), lit);
  }
  return null;
}

export function screenBounds() {
  return {
    x0: TW * (W.x0 + W.y0),
    x1: TW * (W.x1 + W.y1),
    y0: TH * (W.x0 - W.y1) - 140,
    y1: TH * (W.x1 - W.y0) + SLAB + 2,
  };
}

export function renderGround() {
  buildShore();
  const b = screenBounds();
  const chunks = [];
  for (let cy = Math.floor(b.y0 / CHUNK); cy * CHUNK < b.y1; cy++)
    for (let cx = Math.floor(b.x0 / CHUNK); cx * CHUNK < b.x1; cx++) {
      const canvas = new OffscreenCanvas(CHUNK, CHUNK);
      const ctx = canvas.getContext("2d");
      const img = ctx.createImageData(CHUNK, CHUNK);
      let any = false;
      for (let j = 0; j < CHUNK; j++)
        for (let i = 0; i < CHUNK; i++) {
          const c = pixel(cx * CHUNK + i + 0.5, cy * CHUNK + j + 0.5);
          if (!c) continue;
          const n = (j * CHUNK + i) * 4;
          img.data[n] = c[0];
          img.data[n + 1] = c[1];
          img.data[n + 2] = c[2];
          img.data[n + 3] = 255;
          any = true;
        }
      if (!any) continue;
      ctx.putImageData(img, 0, 0);
      chunks.push({ canvas, sx: cx * CHUNK, sy: cy * CHUNK });
    }
  return chunks;
}
