// Renders building complexes off the main thread, a few at a time, so the city can appear as it is drawn.
// `lots` carries what has changed in each lot since the map was laid out.
import { complexes, W, R, showAll } from "./world.js";
import { renderComplex, heightGrid } from "./buildings.js";

showAll();

onmessage = ({ data }) => {
  const { ids, lots = {}, parts: partsOf = {}, tag } = data;
  // what has changed since the map was laid out: a ruin caged, a house finished, a front tiled, a storey added
  // (and what each lot was when the city was laid out: a cage found standing in 1765 has its frame up already)
  for (const [id, list] of Object.entries(lots)) list.forEach((patch, k) => Object.assign(complexes[id].lots[k], { found: complexes[id].lots[k].found ?? complexes[id].lots[k].state }, patch));
  for (const [id, p] of Object.entries(partsOf)) complexes[id].parts = p; // a block rebuilt as one is drawn as one
  const parts = [],
    heights = [],
    chimneys = [];
  for (const id of ids) {
    for (const p of renderComplex(complexes[id])) parts.push({ id, bmp: p.canvas.transferToImageBitmap(), sx: p.sx, sy: p.sy, rect: p.rect, windows: p.windows, paneSizes: p.paneSizes, paneInfo: p.paneInfo, paneRuns: p.paneRuns, lamps: p.lamps, zs: p.zs, kinds: p.kinds, unders: p.unders });
    heights.push({ id, ...heightGrid(complexes[id], W, R * 2) });
    chimneys.push(complexes[id].chimneys || []);
  }
  postMessage({ tag, ids, parts, heights, chimneys }, [...parts.map((p) => p.bmp), ...parts.map((p) => p.zs.buffer), ...parts.map((p) => p.kinds.buffer), ...parts.map((p) => p.unders.buffer), ...heights.map((h) => h.data.buffer)]);
};
