// buildings.js was split into fronts.js and roofs.js with not one pixel changed: the 6 looks of the test house and the first
// 40 complexes of the seed-7 map hash as they did at the base (test/fixtures/houses-base.json).
import "./helpers/seed7.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { recordHouses } from "./helpers/record.js";
import * as B from "../src/buildings.js";

const base = JSON.parse(readFileSync(new URL("./fixtures/houses-base.json", import.meta.url), "utf8"));

test("all 46 renders hash as at the base", () => {
  const now = recordHouses();
  for (const k of Object.keys(base.looks)) assert.deepEqual(now.looks[k], base.looks[k], "look " + k);
  assert.deepEqual(now.complexes, base.complexes);
  assert.equal(Object.keys(now.looks).length + now.complexes.length, 46);
});

test("buildings.js still exports what the others import", () => {
  for (const n of ["wall", "roofClay", "gableEnd", "gableColor", "GABLE_SHADE", "capProfile"]) assert.ok(n in B, n);
});
