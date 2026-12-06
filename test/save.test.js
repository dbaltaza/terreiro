// What a visit leaves for the next: a preacher preaching when the run was saved is still that preacher
// on the next visit, and goes when his half day is up; one the save has lost track of goes at once.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/economy.js";
import { initPeople, people, spawnPreacher } from "../src/agents.js";
import { writeSave, loadSave, restoreSites } from "../src/save.js";
import { clock, DAY } from "../src/time.js";

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

// the next visit: the city as saved, its people as saved
function reload(data) {
  people.length = 0;
  const city = E.createCity(E.makeSites());
  Object.assign(city, data.city);
  initPeople(city, {}, 0, data.people);
  return city;
}

test("a preacher preaching when the run was saved is still preaching, and still due to go", () => {
  const city = E.createCity(E.makeSites());
  initPeople(city, {}, 20);
  const p = spawnPreacher();
  city.preacher = { id: p.id, name: p.name, t: clock.t, until: clock.t + DAY * 0.5 };
  writeSave({ clock, city, people, era: { applied: [] } });
  const again = reload(loadSave());
  assert.deepEqual(again.preacher, city.preacher, "the city still knows he is there, and until when");
  assert.equal(people.find((q) => q.id === p.id)?.role, "preacher");
});

test("a preacher the save has lost track of (an older save) leaves instead of preaching for ever", () => {
  const city = E.createCity(E.makeSites());
  initPeople(city, {}, 20);
  const p = spawnPreacher();
  writeSave({ clock, city, people, era: { applied: [] } });
  const data = loadSave();
  delete data.city.preacher;
  reload(data);
  assert.equal(people.find((q) => q.id === p.id)?.role, "leaving");
});

test("a person saved from before memory and mood opens with no scars, a neutral mood and a fem deduced", () => {
  const city = E.createCity(E.makeSites());
  initPeople(city, {}, 20);
  writeSave({ clock, city, people, era: { applied: [] } });
  const data = loadSave();
  const old = data.people[0];
  for (const k of ["scars", "mood", "voice", "fem"]) delete old[k];
  old.kind = "varina";
  const again = reload(data);
  const p = people.find((q) => q.id === old.id);
  assert.deepEqual(p.scars, []);
  assert.equal(p.mood, 0);
  assert.equal(p.fem, true);
  assert.ok(p.voice);
  assert.ok(again);
});

test("scars, mood, voice and fem are saved; what they said is not; a scar of someone long gone does no harm", () => {
  const city = E.createCity(E.makeSites());
  initPeople(city, {}, 20);
  const p = people[0];
  p.mood = -0.4;
  p.spoken = ["Some sentence in the language running"];
  for (let i = 0; i < 14; i++) p.scars.push({ kind: "theft", who: 9000 + i, name: "Gone " + i, t: clock.t, w: -0.5 - i * 0.01, good: false });
  writeSave({ clock, city, people, era: { applied: [] } });
  const raw = JSON.stringify(loadSave());
  assert.ok(!raw.includes("Some sentence"), "no spoken line in the save");
  const data = loadSave();
  const s = data.people.find((q) => q.id === p.id);
  assert.equal(s.scars.length, 10);
  assert.equal(s.mood, -0.4);
  reload(data);
  const back = people.find((q) => q.id === p.id);
  assert.equal(back.scars.length, 10);
  assert.equal(back.scars[0].name.startsWith("Gone"), true);
  assert.equal(back.mood, -0.4);
  assert.equal(back.voice, p.voice);
  assert.deepEqual(back.spoken, []);
});

test("views are saved, only the ones that are not nothing; an old save opens with none", () => {
  const city = E.createCity(E.makeSites());
  initPeople(city, {}, 20);
  const p = people[0];
  p.views.gov = 0.4;
  p.views.works.statue = -0.3;
  p.views.works.garden = 0;
  writeSave({ clock, city, people, era: { applied: [] } });
  const data = loadSave();
  const s = data.people.find((q) => q.id === p.id);
  assert.deepEqual(s.views, { gov: 0.4, works: { statue: -0.3 }, trades: {} });
  assert.deepEqual(data.people.find((q) => q.id !== p.id).views, { works: {}, trades: {} }, "none for those with none");
  for (const q of data.people) delete q.views;
  reload(data);
  const back = people.find((q) => q.id === p.id);
  assert.deepEqual(back.views, { gov: 0, works: {}, trades: {} });
  assert.deepEqual(back.views && Object.keys(back.views.works), []);
});

test("a save with a site on the house a parish tower stands on comes back whole: the site as it was, the tower still a tower", async () => {
  const W = await import("../src/world.js");
  const tower = W.buildings.find((b) => /^Torre /.test(b.name));
  const [l] = W.buildingLots(tower);
  const site = E.makeSite(tower.id, "ruin");
  Object.assign(site, { phase: 1, got: { stone: 2, lime: 1 }, work: 7.5 });
  // saved as the game saves a site, and a look from the years of the house (a storey more, tiles) as an older save gave it
  const saved = [[site.bid, site.state, site.phase, site.got, site.work, site.look]];
  const sites = [];
  restoreSites(sites, JSON.parse(JSON.stringify(saved)), [[tower.id, { tiles: "blue", eave: 99, raised: true }]], [], []);
  assert.equal(sites.length, 1);
  assert.equal(sites[0].bid, tower.id);
  assert.equal(sites[0].phase, 1);
  assert.deepEqual(sites[0].got, { stone: 2, lime: 1 });
  assert.equal(sites[0].work, 7.5);
  assert.equal(l.tower, true, "the tower is still a tower");
  assert.equal(tower.landmark, true);
  assert.equal(W.buildings.length, 456, "the same buildings, in the same order: a save names a house by its number");
});
