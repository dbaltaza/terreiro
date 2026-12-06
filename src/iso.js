// World: x runs east, y runs north, in tiles of 4 m. Heights are in screen pixels.
// The camera looks north-west from the south-east, so the river lies at the lower left.
export const TW = 16; // screen x per tile along x or y
export const TH = 8; // screen y per tile along x or y

export const toScreen = (x, y, z = 0) => [TW * (x + y), TH * (x - y) - z];

export function hash(i, j, k = 0) {
  let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth value noise in [0, 1).
export function noise(x, y, k = 0) {
  const i = Math.floor(x),
    j = Math.floor(y),
    fx = x - i,
    fy = y - j,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j, k),
    b = hash(i + 1, j, k),
    c = hash(i, j + 1, k),
    d = hash(i + 1, j + 1, k);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// An ordered dither of 4 x 4, thresholds 0 to 15. Its coarse order is in the 2 x 2 blocks and its fine order within them, not
// the usual way about: from zoom 1/2 the screen takes every other pixel, and the usual matrix's every other pixel holds only
// its four lowest thresholds, so a dither would close to a hard, smooth line. Each of these four lattices holds thresholds
// spread evenly.
export const BAYER = [0, 2, 8, 10, 3, 1, 11, 9, 12, 14, 4, 6, 15, 13, 7, 5];
export const frac = (v) => v - Math.floor(v);
export const shade = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
export const mix = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
