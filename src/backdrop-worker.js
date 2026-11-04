// Draws the far city once, off the main thread, by day and then at evening, and closes.
import { backdropLayout, renderBackdrop } from "./backdrop.js";

const layout = backdropLayout();
const bmp = renderBackdrop(layout).transferToImageBitmap();
const lights = Int16Array.from(layout.lights.flat());
postMessage({ bmp, lights }, [bmp, lights.buffer]);
const evening = renderBackdrop(layout, true).transferToImageBitmap();
postMessage({ evening }, [evening]);
close();
