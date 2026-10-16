// Renders building complexes off the main thread, a few at a time, so the city can appear as it is drawn.
// `lots` carries what has changed in each lot since the map was laid out.
import { complexes, W, R, showAll } from "./world.js";
import { renderComplex, heightGrid } from "./buildings.js";

showAll();

onmessage = ({ data }) => {
  const { ids, lots = {}, parts: partsOf = {}, tag } = data;
  // what has changed since the map was laid out: a ruin caged, a house finished, a front tiled, a storey added
  for (const [id, list] of Object.entries(lots)) list.forEach((patch, k) => Object.assign(complexes[id].lots[k], patch));
  for (const [id, p] of Object.entries(partsOf)) complexes[id].parts = p; // a block rebuilt as one is drawn as one
  const parts = [],
    heights = [],
    chimneys = [];
  for (const id of ids) {
    for (const p of renderComplex(complexes[id])) parts.push({ id, bmp: p.canvas.transferToImageBitmap(), sx: p.sx, sy: p.sy, rect: p.rect, windows: p.windows });
    heights.push({ id, ...heightGrid(complexes[id], W, R) });
    chimneys.push(complexes[id].chimneys || []);
  }
  postMessage({ tag, ids, parts, heights, chimneys }, [...parts.map((p) => p.bmp), ...heights.map((h) => h.data.buffer)]);
};
