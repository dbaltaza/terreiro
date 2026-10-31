// The why drawn on the map: where the person followed is going, what they believe about it and whether
// it is so, and who told them, where those people are now.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/economy.js";
import { initPeople, people, learn } from "../src/agents.js";
import { threadFor } from "../src/thread.js";
import { clock } from "../src/time.js";

const city = E.createCity(E.makeSites(), { stock: { grain: 40, fish: 40 } });
initPeople(city, {}, 160);
clock.t = 360 * 0.2;
const residents = people.filter((p) => p.role === "resident");
const calm = (p) => Object.assign(p, { inside: false, know: {}, rel: new Map(), hist: [], goal: null, task: null, act: null, mind: null });
// what they chose, resting on these beliefs
const chose = (p, ...keys) => (p.mind = { t: clock.t, opts: [{ key: "eat", u: 1, label: "eat", why: [], keys }] });

test("told the fish stall has food when it has none: the truth at the stall, and a thread from the teller", () => {
  const [p, b] = residents.slice(0, 2).map(calm);
  Object.assign(b, { x: 70, y: 20 });
  learn(b, "stall:fish", true);
  learn(p, "stall:fish", true, b);
  chose(p, "stall:fish");
  p.task = { x: 88, y: 8 };
  city.stock.fish = 0;
  const t = threadFor(p);
  assert.deepEqual(t.to, [88, 8]);
  const fish = t.beliefs.find((x) => x.key === "stall:fish");
  assert.ok(fish, "the belief has its place on the map");
  assert.ok(fish.truth, "and the truth, which differs");
  assert.equal(t.tellers.length, 1);
  assert.deepEqual(t.tellers[0].at, [70, 20], "the thread starts where the teller is now");
  assert.deepEqual(t.tellers[0].to, [p.x, p.y]);
  assert.match(t.tellers[0].label, new RegExp(b.name));
  city.stock.fish = 40;
});

test("a belief that is right carries no truth", () => {
  const p = calm(residents[2]);
  learn(p, "stall:bread", true);
  chose(p, "stall:bread");
  const bread = threadFor(p).beliefs.find((x) => x.key === "stall:bread");
  assert.ok(bread);
  assert.equal(bread.truth, null);
});

test("a teller who has gone indoors gives no thread", () => {
  const [p, b] = residents.slice(3, 5).map(calm);
  learn(b, "stall:bread", true);
  learn(p, "stall:bread", true, b);
  chose(p, "stall:bread");
  b.inside = true;
  assert.equal(threadFor(p).tellers.length, 0);
  b.inside = false;
});

test("someone with nowhere to go has no line, but still their beliefs", () => {
  const p = calm(residents[5]);
  learn(p, "stall:bread", true);
  chose(p, "stall:bread");
  const t = threadFor(p);
  assert.equal(t.to, null);
  assert.equal(t.beliefs.length, 1);
});

test("the line to where they are going follows the path they will walk, not a straight line through the houses", async () => {
  const { path, cellAt, cellXY, nearestFree } = await import("../src/grid.js");
  const p = calm(residents[6]);
  const from = nearestFree(76, 20, 6, true, true),
    to = nearestFree(60, 40, 6, true, true);
  [p.x, p.y] = cellXY(from);
  p.path = path(cellAt(p.x, p.y), to);
  p.task = { x: 60, y: 40 };
  const t = threadFor(p);
  assert.ok(t.route.length > 2, "a route with its turns");
  assert.deepEqual(t.route[0], [p.x, p.y]);
  assert.deepEqual(t.route[t.route.length - 1], cellXY(to), "it ends where the walk ends");
  // every corner of the route is a cell of the path
  const cells = new Set(p.path.map((c) => cellXY(c).join()));
  assert.ok(t.route.slice(1).every((q) => cells.has(q.join())));
  p.path = null;
});
