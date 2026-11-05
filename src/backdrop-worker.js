// Draws the far city once, off the main thread, by day with the evening air, then at evening, and closes.
import { backdropLayout, renderBackdrop, renderSky } from "./backdrop.js";

const layout = backdropLayout();
const bmp = renderBackdrop(layout).transferToImageBitmap();
const sky = renderSky().transferToImageBitmap();
const lights = Int16Array.from(layout.lights.flat());
postMessage({ bmp, sky, lights }, [bmp, sky, lights.buffer]);
const evening = renderBackdrop(layout, true).transferToImageBitmap();
postMessage({ evening }, [evening]);
close();
