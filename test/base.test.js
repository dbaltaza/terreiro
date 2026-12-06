// The helpers of test/helpers/pixels.js, and the one base fixture that must never change: the headless people run (the visual
// work is drawing only). The strip and house fixtures (strips-base.json, houses-base.json) are checked by the groups that own
// those pictures, where a change is meant: test/helpers/record.js makes the same numbers.
import "./helpers/seed7.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lum, phaseInstability, patchMeans, renderTestHouse, imgHash } from "./helpers/pixels.js";
import { recordRun } from "./helpers/record.js";

const fixture = (n) => JSON.parse(readFileSync(new URL("./fixtures/" + n, import.meta.url), "utf8"));
const img = (w, h, f) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([...f(x, y), 255], (y * w + x) * 4);
  return { width: w, height: h, data };
};

test("lum is CIE L*: black 0, white 100, mid grey about 53", () => {
  assert.equal(Math.round(lum([0, 0, 0])), 0);
  assert.equal(Math.round(lum([255, 255, 255])), 100);
  assert.ok(Math.abs(lum([128, 128, 128]) - 53.6) < 0.5);
});

test("phaseInstability: a flat picture is steady, a one pixel stripe shimmers", () => {
  assert.equal(phaseInstability(img(64, 64, () => [120, 90, 60])), 0);
  const stripe = img(64, 64, (x) => (x % 2 ? [255, 255, 255] : [0, 0, 0]));
  assert.ok(phaseInstability(stripe) > 50);
});

test("patchMeans gives the mean colour of each patch", () => {
  const m = patchMeans(img(32, 16, (x) => (x < 16 ? [10, 20, 30] : [200, 100, 0])), 16);
  assert.deepEqual(m, [[10, 20, 30], [200, 100, 0]]);
});

test("renderTestHouse draws the same house every time, and the looks differ", () => {
  const a = renderTestHouse({}),
    b = renderTestHouse({});
  assert.equal(imgHash(a), imgHash(b));
  assert.notEqual(imgHash(a), imgHash(renderTestHouse({ worn: true })));
  assert.notEqual(imgHash(a), imgHash(renderTestHouse({ color: "#e6b9ae" })));
});

test("the fixtures exist: 17 kinds of strips, the 6 looks of houses and 40 complexes", () => {
  const strips = fixture("strips-base.json"),
    houses = fixture("houses-base.json");
  assert.ok(Object.keys(strips).length > 2000);
  assert.equal(Object.keys(houses.looks).length, 6);
  assert.equal(houses.complexes.length, 40);
});

test("the people's run on seed 7 is what it was at the base (drawing only)", async () => {
  assert.deepEqual(await recordRun(), fixture("run-base.json"));
});
