// The shadow of a boat on the water, as geometry: her picture is a hull low on the water and what stands above it.
import test from "node:test";
import assert from "node:assert/strict";
import { shadowRun, heightOf, hullTop, hullBand, rigStrip, runLimit } from "../src/boatshadow.js";
import { sunAt } from "../src/time.js";

test("the shadow runs away from the sun, and long when the sun is low", () => {
  const noon = shadowRun(sunAt(12)),
    late = shadowRun(sunAt(17));
  assert.ok(noon[0] > 0 && noon[1] < 0, `at noon up and to the right on the screen: ${noon}`);
  assert.ok(late[0] > 0 && late[1] > 0, `in the evening down and to the right: ${late}`);
  assert.ok(Math.hypot(...late) > 2 * Math.hypot(...noon), "and longer");
  const morning = shadowRun(sunAt(7));
  assert.ok(morning[0] < 0 && morning[1] < 0, `in the morning up and to the left: ${morning}`);
});

test("a point of her picture stands as high as it is above the line of her keel, not above the row of her middle", () => {
  // a ship lying along the map's x axis goes down the screen as she goes right, half a pixel to the pixel
  assert.equal(heightOf(0, 10, 0.5), 10, "over her middle");
  assert.equal(heightOf(20, 0, 0.5), 10, "her far end lies lower on the screen, so a point level with her middle is higher up her");
  assert.equal(heightOf(-20, 0, -0.5), 10, "and the same, lying the other way");
});

test("the hull is the low broad part of her; what rises from it, narrower, is rig", () => {
  assert.equal(hullTop([40, 42, 41, 40, 6, 5, 4, 30, 28], 99), 4, "stops where the width falls away");
  assert.equal(hullTop([40, 42, 41, 40, 39, 38], 99), 6, "a ship that is all box stands as tall as she is");
  assert.equal(hullTop([40, 42, 41, 40, 39, 38], 3), 3, "but a sailing ship's hull is never taller than its limit");
  assert.equal(hullTop([], 9), 0);
});

test("a row of the rig lands along her length, moved by the sun as far as it stands high", () => {
  const run = [2, -1];
  const s = rigStrip(10, run, 0.5);
  assert.deepEqual([s.a, s.b], [1, 0.5], "along her length");
  assert.deepEqual([s.x, s.y], [20, -10], "ten pixels up, carried along the run");
  assert.deepEqual([s.c, s.d], [2, -1], "one row deep along the run");
});

test("with the sun along her length the shadow still has some width: the sails are not a flat card", () => {
  const s = rigStrip(10, [2, 1], 0.5); // the run lies exactly along her
  assert.ok(Math.abs(s.a * s.d - s.b * s.c) >= 0.3, `area of a row: ${s.a * s.d - s.b * s.c}`);
});

test("the lowest sun does not throw her shadow across the river", () => {
  const long = [8, 4];
  const limited = runLimit(long, 60);
  assert.ok(Math.hypot(...limited) * 60 <= 60 * 2.6 + 1e-6);
  assert.ok(Math.abs(limited[1] / limited[0] - 0.5) < 1e-9, "the same way, only shorter");
  assert.deepEqual(runLimit([1, 0.5], 60), [1, 0.5], "a shadow in reason is left as it is");
});

test("her deck is seen from above and is no height at all: only her side throws the hull's shadow", () => {
  // the broad part of her picture is 30 pixels high, but her side is 8 and her deck, half a tile each way, the rest
  const broad = new Array(30).fill(50).concat([5, 5, 5, 5]);
  const { fb, band } = hullBand(broad, 8, 0.85);
  assert.equal(fb, 8, "her side");
  assert.ok(band > fb && band <= 8 + 16 * 0.85 + 1, `the band of picture that is hull and deck: ${band}`);
  assert.equal(hullBand([50, 50, 5, 5], 8, 0.85).band, 2, "a low boat is as low as her picture says");
  assert.equal(hullBand([50, 50, 5, 5], 8, 0.85).fb, 2);
});
