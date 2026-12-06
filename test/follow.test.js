// Following someone: is their footing hidden behind a building, as the camera sees it?
import test from "node:test";
import assert from "node:assert/strict";
import { feetHidden, heightLookup } from "../src/seen.js";

// a block 10 tiles each way from (20, 20), 60 px tall, on a lookup of made-up heights
const block = (x, y) => (x >= 20 && x < 30 && y >= 20 && y < 30 ? 60 : 0);

test("a point just north-west of a tall block is hidden", () => {
  // the camera looks north-west from the south-east: the block stands between it and the point
  assert.equal(feetHidden(19.5, 30.5, block), true);
  assert.equal(feetHidden(21, 38, block), false, "too far behind: its wall does not reach so far up the screen");
  assert.equal(feetHidden(20.2, 29.8, block), true, "inside its footprint, at the back");
});

test("a point south-east of it, or in the open, is not", () => {
  assert.equal(feetHidden(31, 19, block), false);
  assert.equal(feetHidden(25, 15, block), false);
  assert.equal(feetHidden(5, 5, block), false);
});

test("height 0 hides nothing, and a low wall hides only what is close", () => {
  assert.equal(feetHidden(25, 25, () => 0), false);
  const low = (x, y) => (x >= 20 && x < 30 && y >= 20 && y < 30 ? 6 : 0);
  assert.equal(feetHidden(19.9, 30.1, low), true);
  assert.equal(feetHidden(18, 32, low), false);
});

test("a lookup over a block's grid answers in pixels at a point, and 0 beyond it", () => {
  // two cells to the tile, from tile (10, 10): a 4 x 2 cell block of 30 px
  const at = heightLookup(10, 10, 2, [{ i0: 0, j0: 0, nx: 4, ny: 2, data: new Float32Array(8).fill(30) }]);
  assert.equal(at(10.1, 10.1), 30);
  assert.equal(at(11.9, 10.9), 30);
  assert.equal(at(12.1, 10.1), 0);
  assert.equal(at(9, 9), 0);
});
