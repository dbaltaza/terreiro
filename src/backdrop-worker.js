// Draws the far city once, off the main thread, and closes.
import { backdropLayout, renderBackdrop } from "./backdrop.js";

const layout = backdropLayout();
const bmp = renderBackdrop(layout).transferToImageBitmap();
const lights = Int16Array.from(layout.lights.flat());
postMessage({ bmp, lights }, [bmp, lights.buffer]);
close();
