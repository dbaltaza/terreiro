import test from "node:test";
import assert from "node:assert/strict";
import { complexes, matAt, groundH, M, WATER_Z } from "../src/world.js";
import { readdirSync } from "node:fs";
import { path, cellAt, LANES, ANCHORED, BOAT_RAD, NAMES } from "../src/life.js";

const overlap = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const box = (l) => [l.x0, l.y0, l.x1, l.y1];

test("no two lots overlap, inside one complex or across complexes", () => {
  const lots = complexes.flatMap((c) => c.lots);
  for (let i = 0; i < lots.length; i++)
    for (let j = i + 1; j < lots.length; j++) assert.ok(!overlap(box(lots[i]), box(lots[j])), `lots ${i} and ${j} overlap`);
});

test("the sprite parts of each complex cover all its lots, and parts do not overlap", () => {
  const parts = complexes.flatMap((c) => c.parts);
  for (let i = 0; i < parts.length; i++)
    for (let j = i + 1; j < parts.length; j++) assert.ok(!overlap(parts[i], parts[j]), `parts ${i} and ${j} overlap`);
  const area = (a) => Math.max(0, a[2] - a[0]) * Math.max(0, a[3] - a[1]);
  const meet = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  for (const c of complexes)
    for (const l of c.lots) {
      const covered = c.parts.reduce((s, p) => s + area(meet(box(l), p)), 0);
      assert.ok(Math.abs(covered - area(box(l))) < 1e-9, `lot ${box(l)} is not covered by its parts`);
    }
});

test("people walk under the arch but not through its piers or the posts of its centering", () => {
  assert.ok(path(cellAt(76.5, 30), cellAt(76.5, 42)));
  for (const [x, y] of [[74.75, 35.5], [78.25, 35.5], [75.9, 35.1], [77.1, 35.1]]) assert.equal(path(cellAt(76.5, 30), cellAt(x, y)), null, `${x},${y} is walkable`);
});

test("the square opens onto a quay above the river", () => {
  assert.equal(matAt(76, 20), M.SQUARE);
  assert.equal(matAt(76, 1), M.QUAY);
  assert.equal(groundH(90, -5), WATER_Z);
  assert.equal(groundH(76, -2.9), -7); // last step of the Cais da Pedra
});

test("people can walk from the square to the shipyard but not into a building", () => {
  const route = path(cellAt(76, 20), cellAt(20, 8));
  assert.ok(route && route.length > 50);
  assert.equal(path(cellAt(76, 20), cellAt(54, 25)), null); // inside the west wing
});

test("a path crosses the whole map, and cells past the edge do not wrap", () => {
  assert.ok(path(cellAt(2, 10), cellAt(150.5, 62))?.length > 150);
  assert.equal(cellAt(152.3, 70), -1);
  assert.equal(cellAt(-0.1, 70), -1);
});

test("boat lanes keep clear of the pier, the ships at anchor and each other", () => {
  const box = (x, y, r) => [x - r, y - r, x + r, y + r];
  for (const [type, y, x0, x1] of LANES) {
    const r = BOAT_RAD[type];
    for (let x = x0; x <= x1; x += 0.25) {
      for (let dx = -r; dx <= r; dx += 0.25) for (let dy = -r; dy <= r; dy += 0.25) assert.equal(matAt(x + dx, y + dy), M.WATER, `${type} lane ${y} leaves the water at x ${x}`);
      for (const [t, sx, sy] of ANCHORED) assert.ok(!overlap(box(x, y, r), box(sx, sy, BOAT_RAD[t])), `${type} lane ${y} hits the ship at ${sx}`);
    }
  }
  for (const a of LANES)
    for (const b of LANES)
      if (a !== b && a[2] < b[3] && b[2] < a[3]) assert.ok(Math.abs(a[1] - b[1]) > BOAT_RAD[a[0]] + BOAT_RAD[b[0]], `lanes ${a[1]} and ${b[1]} are too close`);
});

test("every sprite the map loads exists, and no sprite file is left unused", () => {
  const files = readdirSync(new URL("../assets/sprites/", import.meta.url)).map((f) => f.replace(/\.png$/, ""));
  assert.deepEqual([...NAMES].sort(), files.sort());
});
