// Draws the shipyard's structures ahead of time, off the main thread: each ship on the stocks at every
// stage and tenth of her work, launched or not, the sail loft and the great crane. Each is sent back as an
// image as soon as it is done, so the scene never waits for one.
import { renderHull, renderLoft, renderCrane, renderWorkshop, renderSteamCrane, renderGantrySide, renderVessel } from "./solids.js";

const DRAW = { hull: renderHull, loft: renderLoft, crane: renderCrane, workshop: renderWorkshop, steamCrane: renderSteamCrane, gantrySide: renderGantrySide, vessel: renderVessel };
onmessage = ({ data }) => {
  for (const [key, fn, args] of data) {
    const s = DRAW[fn](...args);
    const bmp = s.canvas.transferToImageBitmap();
    postMessage({ key, s: { canvas: bmp, sx: s.sx, sy: s.sy, w: s.w, h: s.h, rect: s.rect } }, [bmp]);
  }
};
