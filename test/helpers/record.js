// What the base fixtures record, and how: the same functions make the fixtures (tools/record-fixtures.mjs, run once on the
// base 6e59168, seed 7) and check them in tests. Import test/helpers/seed7.js before this file.
import { createHash } from "node:crypto";
import { renderTestHouse, phaseInstability, patchMeans, imgHash, stripHash } from "./pixels.js";
import { KINDS, personStrip } from "../../src/people.js";
import { complexes } from "../../src/world.js";
import { renderComplex } from "../../src/buildings.js";

export const LOOKS = [1, 77, 4242]; // the seeds of the three looks of each kind
export const ERAS = [1765, 1850];
export const ACTIONS = [null, "run", "hammer", "saw", "lift", "pray", "cry", "bucket", "talk"];

// personStrip's hash for every kind, 3 looks, every load the kind can carry (and none), the two eras and the actions.
export function recordStrips() {
  const out = {};
  for (const kind of Object.keys(KINDS))
    for (const look of LOOKS)
      for (const load of [undefined, ...new Set([null, ...(KINDS[kind].load || [])])])
        for (const era of ERAS)
          for (const action of ACTIONS) out[[kind, look, load === undefined ? "own" : load, era, action].join("|")] = stripHash(personStrip(kind, look, load, era, action));
  return out;
}

export const HOUSE_LOOKS = {
  cream: { color: "#e8dcbf" },
  pink: { color: "#e6b9ae" },
  plain: { color: "#e8dcbf", template: "plain" },
  narrow: { color: "#e8dcbf", template: "narrow", w: 2.2 },
  corner: { color: "#e8dcbf", template: "corner" },
  worn: { color: "#e8dcbf", worn: true },
};

// The hash of the picture of each of 6 looks of a test house, how much it shimmers and its patch means; and a hash of the
// parts of each of the first 40 complexes of the map.
export function recordHouses() {
  const looks = {};
  for (const [name, o] of Object.entries(HOUSE_LOOKS)) {
    const img = renderTestHouse(o);
    looks[name] = { hash: imgHash(img), phaseInstability: Math.round(phaseInstability(img) * 1e4) / 1e4, patchMeans: patchMeans(img, 16) };
  }
  const complexHashes = complexes.slice(0, 40).map((c) => {
    const h = createHash("sha1");
    for (const p of renderComplex(c)) h.update(p.canvas.img.data);
    return h.digest("hex");
  });
  return { looks, complexes: complexHashes };
}

// initPeople on seed 7 as test/people.test.js sets up its city, 600 steps of 1/30 s, then a hash of who is where, as what.
export async function recordRun() {
  const E = await import("../../src/economy.js");
  const { initPeople, stepPeople, people } = await import("../../src/agents.js");
  const { clock } = await import("../../src/time.js");
  const city = E.createCity(E.makeSites(), { stock: { grain: 40, fish: 40 } });
  initPeople(city, {}, 160);
  clock.t = 360 * 0.2;
  for (let i = 0; i < 600; i++) stepPeople(1 / 30);
  const h = createHash("sha1");
  for (const p of people) h.update(JSON.stringify([p.id, p.x.toFixed(3), p.y.toFixed(3), p.role, p.kind]));
  return { count: people.length, hash: h.digest("hex") };
}
