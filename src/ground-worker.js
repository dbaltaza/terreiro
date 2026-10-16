// Draws the ground off the main thread: chunks of it as the camera needs them, and the overview's
// picture of it. It keeps its own copy of what the ground depends on (the materials, the part on show,
// the buildings' heights for their shadows, how the squares are paved), brought up to date by messages
// from the main thread, which always come before the chunks that need them.
import { mat, shown, NX, NY } from "./world.js";
import { renderChunk, buildShore, setShadowCasters, paving, CHUNK } from "./ground.js";
import { overviewGround } from "./overview.js";

const heights = new Float32Array(NX * NY);
setShadowCasters(heights);

onmessage = ({ data }) => {
  if (data.mat) mat.set(data.mat);
  if (data.shown) shown.set(data.shown);
  if (data.water) buildShore(); // where the river's edge is, for its bands of colour
  if (data.paving) Object.assign(paving, data.paving);
  for (const h of data.heights || [])
    for (let j = 0; j < h.ny; j++)
      for (let i = 0; i < h.nx; i++) heights[(h.j0 + j) * NX + h.i0 + i] = h.data[j * h.nx + i];
  if (data.chunks) {
    const out = data.chunks.map(([i, j]) => {
      const c = renderChunk(i, j);
      return { i, j, sx: i * CHUNK, sy: j * CHUNK, bmp: c ? c.canvas.transferToImageBitmap() : null };
    });
    postMessage({ chunks: out }, out.filter((o) => o.bmp).map((o) => o.bmp));
  }
  if (data.overview) {
    const bmp = overviewGround().transferToImageBitmap();
    postMessage({ overview: bmp, id: data.overview }, [bmp]);
  }
};
