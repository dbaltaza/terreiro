// Draws the ground off the main thread: chunks of it as the camera needs them, and the overview's
// picture of it. It keeps its own copy of what the ground depends on (the materials, the part on show,
// the buildings' heights for their shadows, how the squares are paved), brought up to date by messages
// from the main thread, which always come before the chunks that need them.
import { mat, shown, NX, NY } from "./world.js";
import { renderChunk, renderShadows, renderShadeOver, buildShore, setShadowCasters, paving, CHUNK, groundChanged } from "./ground.js";
import { overviewGround } from "./overview.js";

const receivers = new Map(); // what takes the shadows on itself, as well as the ground
const heights = new Float32Array(NX * 2 * NY * 2); // (on the shadows' grid, twice as fine as the ground's)
setShadowCasters(heights);

onmessage = ({ data }) => {
  if (data.mat) {
    mat.set(data.mat);
    groundChanged(); // (the footways are found again along the fronts)
  }
  if (data.shown) shown.set(data.shown);
  if (data.water) buildShore(); // where the river's edge is, for its bands of colour
  if (data.paving) Object.assign(paving, data.paving);
  for (const h of data.heights || [])
    for (let j = 0; j < h.ny; j++)
      for (let i = 0; i < h.nx; i++) heights[(h.j0 + j) * NX * 2 + h.i0 + i] = h.data[j * h.nx + i];
  if (data.chunks) {
    const out = data.chunks.map(([i, j]) => {
      const c = renderChunk(i, j);
      return { i, j, sx: i * CHUNK, sy: j * CHUNK, bmp: c ? c.canvas.transferToImageBitmap() : null };
    });
    postMessage({ chunks: out }, out.filter((o) => o.bmp).map((o) => o.bmp));
  }
  if (data.receiver) receivers.set(data.receiver.id, data.receiver);
  if (data.forget !== undefined) receivers.delete(data.forget);
  if (data.shadows) {
    const out = { lit: true, over: [] },
      moved = [];
    if (data.ground) {
      const { canvas, shade } = renderShadows(data.shadows);
      out.shadows = canvas.transferToImageBitmap();
      out.shade = shade;
      moved.push(out.shadows, shade.buffer);
    }
    // what stands on the ground, in the order asked for, as many as time allows: the rest next time
    const t0 = performance.now();
    for (const id of data.over) {
      const r = receivers.get(id);
      if (!r) continue;
      const bmp = renderShadeOver(data.shadows, r).transferToImageBitmap();
      out.over.push({ id, bmp });
      moved.push(bmp);
      if (performance.now() - t0 > 90) break;
    }
    postMessage(out, moved);
  }
  if (data.overview) {
    const bmp = overviewGround().transferToImageBitmap();
    postMessage({ overview: bmp, id: data.overview }, [bmp]);
  }
};
