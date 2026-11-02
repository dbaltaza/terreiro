// The whole city at a glance, for the farthest zoom: a miniature at a quarter of the map's scale, the
// ground in its colours and every building as drawn up close, shrunk and laid on it from the back to the
// front. The ground alone also lies under the ground drawn up close, wherever that is not ready yet.
import { toScreen, hex, hash } from "./iso.js";
import { W, M, mat, shown, NX, NY, R, WATER_Z } from "./world.js";
import { screenBounds } from "./ground.js";

export const SCALE = 4; // map pixels to one overview pixel
const GROUND = {
  [M.WATER]: hex("#4583ae"),
  [M.QUAY]: hex("#cdc4ad"),
  [M.SQUARE]: hex("#ddd5c3"),
  [M.STREET]: hex("#9e9381"),
  [M.YARD]: hex("#8f7457"),
  [M.SLIP]: hex("#836a4f"),
  [M.BEACH]: hex("#b39d73"),
  [M.LOT]: hex("#8f8472"),
  [M.GRASS]: hex("#646b31"),
  [M.GRAVEL]: hex("#dcd2b6"),
  [M.SITE]: hex("#a48a68"),
  [M.PIER]: hex("#9a6a3e"),
  [M.STEPS]: hex("#cdc4ad"),
};

// The ground's picture: drawn by a ground worker when the land or the part on show changes.
function drawGround(b, w, h) {
  const img = new ImageData(w, h);
  const px = img.data;
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const m = mat[j * NX + i];
      if (m === M.VOID || !shown[j * NX + i]) continue;
      const x = W.x0 + (i + 0.5) / R,
        y = W.y0 + (j + 0.5) / R;
      const [sx, sy] = toScreen(x, y, m === M.WATER ? WATER_Z : 0);
      const c = GROUND[m] || GROUND[M.STREET],
        f = m === M.WATER ? 0.94 + hash(i >> 4, j >> 4) * 0.06 : 1;
      // each ground cell covers a few overview pixels: fill them all, so there are no gaps
      for (let dy = 0; dy < 2; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const pi = Math.floor((sx - b.x0) / SCALE) + dx,
            pj = Math.floor((sy - b.y0) / SCALE) + dy;
          if (pi < 0 || pj < 0 || pi >= w || pj >= h) continue;
          const n = (pj * w + pi) * 4;
          px[n] = c[0] * f;
          px[n + 1] = c[1] * f;
          px[n + 2] = c[2] * f;
          px[n + 3] = 255;
        }
    }
  return img;
}
const frame = () => {
  const b = screenBounds();
  return { b, w: Math.ceil((b.x1 - b.x0) / SCALE), h: Math.ceil((b.y1 - b.y0) / SCALE) };
};
// The ground alone, as a picture to send back from a worker.
export function overviewGround() {
  const { b, w, h } = frame();
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext("2d").putImageData(drawGround(b, w, h), 0, 0);
  return canvas;
}
// The whole city: the ground with every building on show laid on it, back to front, shrunk smoothly.
export function composeOverview(ground, sprites = []) {
  const { b, w, h } = frame();
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d");
  if (ground) ctx.drawImage(ground, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "medium";
  for (const s of [...sprites].sort((p, q) => p.sy + p.h - (q.sy + q.h))) ctx.drawImage(s.canvas, (s.sx - b.x0) / SCALE, (s.sy - b.y0) / SCALE, s.w / SCALE, s.h / SCALE);
  return canvas;
}
// Where the overview's pictures sit, in map pixels.
export function overviewPlace() {
  const { b, w, h } = frame();
  return { x0: b.x0, y0: b.y0, w: w * SCALE, h: h * SCALE };
}
