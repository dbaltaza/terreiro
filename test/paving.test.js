// The Terreiro's ground: trodden earth until the city paves it, by a public work or, if none is made, as
// it was in 1875; then the car park of 1952 to 2010, and the lioz slabs after.
import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/economy.js";
import { pavingFor } from "../src/ground.js";
import { possibleWorks, WORKS } from "../src/works.js";
import { clock, DAY } from "../src/time.js";

test("earth until 1875, white calçada, the car park from 1952, lioz slabs from 2010", () => {
  assert.equal(pavingFor(1765), "earth");
  assert.equal(pavingFor(1874.9), "earth");
  assert.equal(pavingFor(1875), "calcada");
  assert.equal(pavingFor(1951.9), "calcada");
  assert.equal(pavingFor(1960), "parking");
  assert.equal(pavingFor(2010), "stone");
});

test("paved by the city's own work, it is calçada from then on, and history takes it from there", () => {
  assert.equal(pavingFor(1790, 1788), "calcada");
  assert.equal(pavingFor(1787, 1788), "earth");
  assert.equal(pavingFor(1960, 1788), "parking");
});

test("the paving can be ordered while the square is earth: not once it is paved, nor from 1875", () => {
  const t0 = clock.t;
  const city = E.createCity(E.makeSites());
  const has = () => possibleWorks(city).some((w) => w.kind === "pave");
  assert.ok(has(), "on the first day");
  assert.ok(WORKS.pave.open, "an open site: the square is not fenced off");
  city.paved = 1770;
  assert.ok(!has(), "not once paved");
  city.paved = null;
  clock.t = (110 * 12 - 4) * DAY; // (1875)
  assert.ok(!has(), "not once history has paved it");
  clock.t = t0;
});
