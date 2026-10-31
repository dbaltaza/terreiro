// What a visit leaves for the next: a preacher preaching when the run was saved is still that preacher
// on the next visit, and goes when his half day is up; one the save has lost track of goes at once.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/economy.js";
import { initPeople, people, spawnPreacher } from "../src/agents.js";
import { writeSave, loadSave } from "../src/save.js";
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
