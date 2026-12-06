// The builders' dust: a puff is one of a few small pictures, made once and drawn again, not a new canvas each frame.
import test from "node:test";
import assert from "node:assert/strict";

let made = 0;
globalThis.OffscreenCanvas = class {
  constructor(w, h) {
    made++;
    this.width = w;
    this.height = h;
  }
  getContext() {
    return { fillRect() {}, fillStyle: "", createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} };
  }
};

const { dustDrawables } = await import("../src/life.js");

test("a builder's puff, frame after frame, draws from a handful of stamps", () => {
  const puffs = [{ x: 100, y: 50, z: 6, t: 0 }, { x: 104, y: 52, z: 8, t: 0.3 }];
  made = 0;
  const seen = new Set();
  for (let f = 0; f < 3 * 84; f++) {
    for (const d of puffs) d.t = (d.t + 1 / 60) % 1.4;
    for (const o of dustDrawables(puffs)) {
      // the same place and size as before: a pixel's margin round the puff, seven pixels square
      assert.equal(o.w, 7);
      assert.equal(o.h, 7);
      seen.add(o.canvas);
    }
  }
  // (three sizes, the alpha in hundredths: at most 86 levels over the puff's life, shared by every puff)
  assert.ok(made <= 3 * 86, `made ${made} canvases`);
  assert.equal(made, seen.size);
  const again = dustDrawables([{ x: 1, y: 1, z: 6, t: 0.5 }])[0].canvas;
  assert.equal(dustDrawables([{ x: 30, y: 9, z: 2, t: 0.5 }])[0].canvas, again, "the same age, the same stamp");
});

test("the earthquake's dust, many puffs on a tile, still drawn together", () => {
  const list = [0, 0.2, 0.4].map((t, k) => ({ x: 60.2 + k * 0.1, y: 20.5, z: 2, t, quake: true }));
  const out = dustDrawables(list);
  assert.equal(out.length, 1);
  assert.ok(out[0].w >= 7 && out[0].h >= 7);
});
