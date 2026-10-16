// The governor's public works: built like houses, phase by phase, and supplied first by the ships.
import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/economy.js";
import { possibleWorks, makeWork, WORKS } from "../src/works.js";
import { rng } from "../src/iso.js";
import { matAt, M } from "../src/world.js";

test("the street works can be ordered on the first day, on open ground; the great buildings need standing", () => {
  const city = E.createCity(E.makeSites());
  city.prestige = 0;
  const first = possibleWorks(city);
  for (const k of ["statue", "arch", "columns", "fountain", "market", "lamps", "granary"]) assert.ok(first.some((w) => w.kind === k), k);
  for (const w of first) if (!WORKS[w.kind].block) assert.notEqual(matAt(...w.at), M.LOT, `${w.key} stands on a house`);
  for (const k of ["theatre", "garden", "fatePalace"]) assert.ok(!first.some((w) => w.kind === k), `${k} needs the city's standing`);
  city.prestige = 60;
  city.t = 360 * 7; // and a week of the city's life
  const later = possibleWorks(city);
  for (const k of ["theatre", "garden", "hospital", "fatePombal", "fatePalace", "fateGarden"]) assert.ok(later.some((w) => w.kind === k), k);
});

test("the market moves once: under a roof of iron and glass, or under the arcades, not both", async () => {
  const { venue } = await import("../src/places.js");
  const city = E.createCity(E.makeSites());
  const kinds = () => possibleWorks(city).map((w) => w.kind);
  assert.ok(kinds().includes("market") && kinds().includes("arcadeMarket"));
  const w = possibleWorks(city).find((q) => q.kind === "arcadeMarket");
  assert.notEqual(matAt(...w.at), M.LOT);
  city.sites.push(makeWork(w.kind, w.district, w.at));
  assert.ok(!kinds().includes("market"), "not the covered market while the arcades are being fitted out");
  city.sites.length = 0;
  venue.kind = "arcades";
  assert.ok(!kinds().includes("market") && !kinds().includes("arcadeMarket"), "nor once it has moved");
  venue.kind = "stalls";
});

test("more for the people to choose: an embankment, fire pumps, a poorhouse, a school of commerce", () => {
  const city = E.createCity(E.makeSites());
  city.prestige = 0;
  const kinds = () => new Set(possibleWorks(city).map((w) => w.kind));
  for (const k of ["seawall", "pumps", "poorhouse"]) assert.ok(kinds().has(k), k);
  assert.ok(!kinds().has("school"), "the school needs the city's standing");
  city.prestige = 30;
  assert.ok(kinds().has("school"));
  for (const w of possibleWorks(city)) if (!WORKS[w.kind].block) assert.notEqual(matAt(...w.at), M.LOT, w.key);
  city.seawall = true;
  assert.ok(!kinds().has("seawall"), "built once");
});

test("a work is finished when each phase has had its goods and its labour", () => {
  const city = E.createCity([]);
  const w = possibleWorks(city).find((q) => q.kind === "statue");
  const s = makeWork(w.kind, w.district, w.at);
  city.sites.push(s);
  let result = null;
  for (let guard = 0; guard < 1000 && !result; guard++) {
    for (const [r, n] of Object.entries(E.missing(s))) for (let k = 0; k < n; k++) assert.ok(E.deliver(s, r));
    result = E.work(city, s, 1) || result;
  }
  assert.equal(result, "finished");
  assert.ok(city.worksDone.includes(s.id));
  assert.ok(!possibleWorks(city).some((q) => q.key === s.id), "a finished work cannot be ordered again");
  assert.equal(WORKS.statue.phases.length, 2);
});

test("merchant ships bring first what the King's works lack", () => {
  const city = E.createCity([], { stock: { grain: 60, fish: 60 } });
  const w = possibleWorks(city).find((q) => q.kind === "columns");
  const s = makeWork(w.kind, w.district, w.at);
  city.sites.push(s);
  const lack = E.missing(s).stone * E.UNIT;
  const cargo = E.manifest(city, rng(7));
  assert.ok((cargo.stone || 0) >= lack, `stone ${cargo.stone || 0} < ${lack}`);
});

test("when the market is short, half a merchant's hold is grain and fish", () => {
  const city = E.createCity([], { stock: { grain: 0, fish: 0 } });
  const cargo = E.manifest(city, rng(3));
  assert.ok((cargo.grain || 0) + (cargo.fish || 0) >= E.HOLD * 0.4);
  assert.equal(Object.values(E.manifest(city, rng(3), "build")).length && E.manifest(city, rng(3), "build").grain, undefined, "a builders' ship carries no food");
});
