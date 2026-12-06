// Draws shipyard structures and wall scaffolds off the main thread. Each finished
// image is sent back immediately so the scene can keep drawing while the work runs.
import { renderHull, renderLoft, renderCrane, renderWorkshop, renderSteamCrane, renderGantrySide, renderVessel, renderWallScaffold } from "./solids.js";

const DRAW = { hull: renderHull, loft: renderLoft, crane: renderCrane, workshop: renderWorkshop, steamCrane: renderSteamCrane, gantrySide: renderGantrySide, vessel: renderVessel, wallScaffold: renderWallScaffold };
onmessage = ({ data }) => {
  for (const [key, fn, args] of data) {
    const s = DRAW[fn](...args);
    const bmp = s.canvas.transferToImageBitmap();
    postMessage({ key, s: { canvas: bmp, sx: s.sx, sy: s.sy, w: s.w, h: s.h, rect: s.rect } }, [bmp]);
  }
};
