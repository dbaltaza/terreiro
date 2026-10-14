// Renders a share of the building complexes off the main thread.
import { complexes, W, R } from "./world.js";
import { renderComplex, heightGrid } from "./buildings.js";

onmessage = ({ data: ids }) => {
  const parts = [];
  for (const id of ids)
    for (const p of renderComplex(complexes[id])) parts.push({ id, bmp: p.canvas.transferToImageBitmap(), sx: p.sx, sy: p.sy, rect: p.rect });
  const heights = heightGrid(ids.map((i) => complexes[i]), W, R);
  const chimneys = ids.map((i) => complexes[i].chimneys || []);
  postMessage({ ids, parts, heights, chimneys }, [...parts.map((p) => p.bmp), heights.buffer]);
};
