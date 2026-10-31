// The Ribeira das Naus through the eras: wood and sail, steam, iron, steel, the Arsenal gone to the Alfeite,
// and the riverside given back to the city; each step brought on by a work of the city's, or in its year.
import test from "node:test";
import assert from "node:assert/strict";
import { yardEra, nextYardWork, hullKind, riverEra, fleetFor, shipName, YARD_ERAS } from "../src/ribeira.js";

test("by history alone: wood, then steam in 1850, iron in 1875, steel in 1905, closed in 1939, public in 2014", () => {
  assert.equal(yardEra(1765), "wood");
  assert.equal(yardEra(1849.9), "wood");
  assert.equal(yardEra(1850), "steam");
  assert.equal(yardEra(1875), "iron");
  assert.equal(yardEra(1905), "steel");
  assert.equal(yardEra(1939), "closed");
  assert.equal(yardEra(2013), "closed");
  assert.equal(yardEra(2014), "public");
});

test("a work of the city's brings its era on, from the year it was finished", () => {
  assert.equal(yardEra(1830, { engineShop: 1828 }), "steam");
  assert.equal(yardEra(1827, { engineShop: 1828 }), "wood");
  assert.equal(yardEra(1860, { engineShop: 1828, foundry: 1855 }), "iron");
  assert.equal(yardEra(1890, { engineShop: 1828, foundry: 1855, gantry: 1888 }), "steel");
  // the closure is history's alone, and the riverside cannot come before it
  assert.equal(yardEra(1939, { engineShop: 1828, foundry: 1855, gantry: 1888 }), "closed");
  assert.equal(yardEra(1950, { riverfront: 1948 }), "public");
});

test("the works are offered one after another, and never before their earliest year", () => {
  assert.equal(nextYardWork(1765), null, "no steam engines in 1765");
  assert.equal(nextYardWork(1820), "engineShop");
  assert.equal(nextYardWork(1830, { engineShop: 1825 }), null, "no iron before 1850");
  assert.equal(nextYardWork(1851, { engineShop: 1825 }), "foundry");
  assert.equal(nextYardWork(1886, { engineShop: 1825, foundry: 1851 }), "gantry");
  assert.equal(nextYardWork(1900, { engineShop: 1825, foundry: 1851, gantry: 1890 }), null, "nothing until the closure");
  assert.equal(nextYardWork(1946), "riverfront");
  assert.equal(nextYardWork(1960, { riverfront: 1950 }), null);
  // a work history has already brought is not offered
  assert.equal(nextYardWork(1860), "foundry");
});

test("each era of the yard builds its own kind of ship, and none once it is closed", () => {
  assert.deepEqual(YARD_ERAS.map((e) => hullKind(e.id)), ["wood", "paddle", "iron", "steel", null, null]);
});

test("the river's ships follow the years", () => {
  assert.equal(riverEra(1765), "sail");
  assert.equal(riverEra(1860), "paddle");
  assert.equal(riverEra(1900), "steam");
  assert.equal(riverEra(1950), "motor");
  assert.equal(riverEra(2015), "modern");
  const sail = fleetFor(1765),
    now = fleetFor(2015);
  assert.deepEqual(sail.lanes, ["fragata", "falua", "fragata", "falua"]);
  assert.equal(sail.merchant, "fragata");
  assert.ok(now.anchored.includes("cruise"));
  assert.ok(!now.lanes.includes("fragata"));
  for (const y of [1765, 1860, 1900, 1950, 2015]) {
    const f = fleetFor(y);
    assert.equal(f.lanes.length, 4);
    assert.equal(f.anchored.length, 3);
  }
});

test("the ships launched are named for their era", () => {
  assert.notEqual(shipName("wood", 0), shipName("steel", 0));
  assert.equal(shipName("iron", 0), shipName("iron", 0));
  assert.ok(shipName("paddle", 99));
});

test("the yard's works are offered in the Ribeira when their time has come, on open ground", async () => {
  const E = await import("../src/economy.js");
  const { possibleWorks } = await import("../src/works.js");
  const { clock, DAY } = await import("../src/time.js");
  const { matAt, M } = await import("../src/world.js");
  const t0 = clock.t;
  const at = (y) => (clock.t = ((y - 1765) * 12 - 4) * DAY);
  const city = E.createCity(E.makeSites());
  const yard = () => possibleWorks(city).filter((w) => ["engineShop", "foundry", "gantry", "riverfront"].includes(w.kind));
  at(1765.5);
  assert.deepEqual(yard(), [], "nothing of the sort in 1765");
  at(1821);
  const [shop] = yard();
  assert.equal(shop?.kind, "engineShop");
  assert.equal(shop.district, "ribeira");
  assert.notEqual(matAt(...shop.at), M.LOT);
  city.yardDone = { engineShop: 1821 };
  at(1851);
  assert.equal(yard()[0]?.kind, "foundry");
  clock.t = t0;
});

test("a shipwright's trade goes to the young one who takes their place: the Arsenal keeps its hands", async () => {
  await import("./seed.js");
  const E = await import("../src/economy.js");
  const { initPeople, people, stepPeople } = await import("../src/agents.js");
  const city = E.createCity(E.makeSites(), { stock: { grain: 40, fish: 40 } });
  initPeople(city, {}, 60);
  const wrights = () => people.filter((p) => p.role === "shipwright");
  const n = wrights().length;
  assert.ok(n > 0);
  for (const p of wrights()) Object.assign(p, { dies: 1700, inside: true, task: null, act: null, carry: null, follow: null });
  stepPeople(1.1);
  assert.ok(wrights().every((p) => p.dies > 1765), "the old ones are gone");
  assert.equal(wrights().length, n);
});
