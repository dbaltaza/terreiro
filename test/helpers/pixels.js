// Helpers for tests and tools that look at drawn pixels in node, with no browser: a minimal OffscreenCanvas that keeps its
// pixels (installed on import), CIE lightness, how much a picture shimmers between two half-size samplings, patch means,
// and one test house. The game's seed is the caller's business: import a seed file (test/seed.js, or test/helpers/seed7.js) before this one.
import { createHash } from "node:crypto";
import { hex } from "../../src/iso.js";
import { renderComplex } from "../../src/buildings.js";

globalThis.OffscreenCanvas ??= class {
  constructor(w, h) {
    this.width = w;
    this.height = h;
    this.img = null;
  }
  getContext() {
    const c = this;
    return {
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (img) => (c.img = img),
      fillRect() {},
      fillStyle: "",
    };
  }
};

// CIE L* (0 to 100) of an [r, g, b] colour in sRGB, 0 to 255.
export function lum([r, g, b]) {
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y;
}

// How much a picture changes if the camera moves by one pixel at half zoom: the picture is sampled at every second
// pixel from (0, 0) and from (1, 1) (nearest, as the canvas does), and the absolute L* difference is taken pixel by
// pixel, averaged over each block of 8 x 8, then over the blocks that hold anything drawn. Clear pixels count as L* 50.
// `img` is {width, height, data} (RGBA).
export function phaseInstability(img) {
  const { width: w, height: h, data } = img;
  const n = Math.floor((w - 1) / 2),
    m = Math.floor((h - 1) / 2);
  const L = (x, y) => {
    const i = (y * w + x) * 4;
    return data[i + 3] ? lum([data[i], data[i + 1], data[i + 2]]) : null;
  };
  let sum = 0,
    blocks = 0;
  for (let by = 0; by < m; by += 8)
    for (let bx = 0; bx < n; bx += 8) {
      let d = 0,
        c = 0,
        any = false;
      for (let y = by; y < Math.min(by + 8, m); y++)
        for (let x = bx; x < Math.min(bx + 8, n); x++) {
          const a = L(2 * x, 2 * y),
            b = L(2 * x + 1, 2 * y + 1);
          if (a !== null || b !== null) any = true;
          d += Math.abs((a ?? 50) - (b ?? 50));
          c++;
        }
      if (any) (sum += d / c), blocks++;
    }
  return blocks ? sum / blocks : 0;
}

// The mean colour of the drawn pixels in each patch of size x size, row by row ([r, g, b], or null for a patch with none).
export function patchMeans(img, size = 16) {
  const { width: w, height: h, data } = img;
  const out = [];
  for (let py = 0; py < h; py += size)
    for (let px = 0; px < w; px += size) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = py; y < Math.min(py + size, h); y++)
        for (let x = px; x < Math.min(px + size, w); x++) {
          const i = (y * w + x) * 4;
          if (data[i + 3]) (r += data[i]), (g += data[i + 1]), (b += data[i + 2]), n++;
        }
      out.push(n ? [r / n, g / n, b / n].map((v) => Math.round(v * 100) / 100) : null);
    }
  return out;
}

// A hash of the pixels of an image or of a shimmed canvas.
export const imgHash = (img) => createHash("sha1").update(img.data).digest("hex");
export const stripHash = (canvas) => imgHash(canvas.img);

// One Pombaline house of three storeys and a tiled hip roof, alone, as in cages.test.js. Options: color ("#e8dcbf"),
// template (null, "plain", "narrow", "corner"), worn (bool), tiles (a tile kind, or null), year (kept on the lot for
// the groups that make fronts follow the years: nothing reads it yet), state ("done"), eave, w, d.
// Returns the image of the first part of renderComplex.
export function renderTestHouse(opts = {}) {
  const { color = "#e8dcbf", template = null, worn = false, year, tiles = null, state = "done", eave = 52, w = 3, d = 3.5 } = opts;
  const l = { x0: 0, y0: 0, x1: w, y1: d, eave, slope: 9, cap: 17, roof: "tile", style: "pombal", state, group: 0, b: 0, color: hex(color), tpl: template, worn, tiles, year };
  const c = { lots: [l], holes: [], bbox: [0, 0, w, d], parts: [[0, 0, w, d]], shown: true };
  return renderComplex(c)[0].canvas.img;
}
