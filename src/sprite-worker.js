// Draws, once and ahead of time, the structures the governor may order (the columns of the Cais da
// Pedra, the covered market), so the frame they first appear in is not held up. Each is sent back as
// soon as it is done; then the worker closes.
import { renderMarketHall, renderColumn } from "./solids.js";

onmessage = ({ data }) => {
  for (const job of data) {
    const s = job.kind === "hall" ? renderMarketHall(...job.args) : renderColumn(...job.args);
    const bmp = s.canvas.transferToImageBitmap();
    postMessage({ kind: job.kind, key: job.key, s: { canvas: bmp, sx: s.sx, sy: s.sy, w: s.w, h: s.h, rect: s.rect, zs: s.zs } }, [bmp]);
  }
  close();
};
