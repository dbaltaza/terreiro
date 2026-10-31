// The why drawn on the map: where the person followed is going, what they believe about it and whether
// it is so, and who told them, where those people are now.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/economy.js";
import { initPeople, people, learn, exchange, hops } from "../src/agents.js";
import { threadFor, believers, inFact, rumour, showBelievers } from "../src/thread.js";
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

// Rumours made visible: word passing from one to another, and who else believes what someone believes.

test("word that changes hands is a hop from the teller to the one told, false when the world says otherwise", () => {
  const [a, b] = residents.slice(7, 9).map(calm);
  learn(a, "stall:fish", true);
  city.stock.fish = 0;
  const n = hops.length;
  exchange(a, b);
  const h = hops.slice(n).find((q) => q.key === "stall:fish");
  assert.ok(h, "the hop is recorded");
  assert.equal(h.from, a.id);
  assert.equal(h.to, b.id);
  assert.equal(h.v, true);
  assert.ok(inFact(h.key, h.v, b), "the fish stall has nothing: the word is false");
  city.stock.fish = 40;
  assert.equal(inFact(h.key, h.v, b), null, "and true once it has fish again");
});

test("nothing that changes hands, no hop", () => {
  const [a, b] = residents.slice(9, 11).map(calm);
  const n = hops.length;
  exchange(a, b);
  assert.equal(hops.length, n);
});

test("who else believes it: those who believe the same, and those who heard otherwise", () => {
  const [a, b, c] = residents.slice(11, 14).map(calm);
  learn(a, "stall:bread", true);
  learn(b, "stall:bread", true);
  learn(c, "stall:bread", false);
  const { same, other } = believers("stall:bread", true);
  assert.ok(same.includes(a) && same.includes(b));
  assert.ok(other.includes(c) && !same.includes(c));
  assert.ok(!same.includes(residents[14]) || residents[14].know["stall:bread"]?.v, "only those who have word of it");
});

test("a ship is the same belief by its name, whatever it carries", () => {
  const [a, b, c] = residents.slice(14, 17).map(calm);
  learn(a, "ship:cais", { name: "São José", goods: ["grain"] });
  learn(b, "ship:cais", { name: "São José", goods: ["fish"] });
  learn(c, "ship:cais", { name: "Pérola do Tejo", goods: ["grain"] });
  const { same, other } = believers("ship:cais", { name: "São José", goods: [] });
  assert.ok(same.includes(a) && same.includes(b) && other.includes(c));
});

test("the believers view: on for a belief of the person followed, off when asked again or for nothing", () => {
  const p = calm(residents[17]);
  learn(p, "stall:bread", false);
  showBelievers(p, "stall:bread");
  assert.deepEqual(rumour, { key: "stall:bread", v: false, of: p.id });
  showBelievers(p, "stall:bread");
  assert.equal(rumour.key, null, "the same again: off");
  showBelievers(p, "stall:wine");
  assert.equal(rumour.key, null, "a belief they do not hold: off");
});

test("word that only confirms what they knew is a hop too; one each way, news that changed their mind first", () => {
  const [a, b] = residents.slice(18, 20).map(calm);
  learn(b, "stall:bread", true);
  learn(b, "stall:fish", true);
  clock.t += 5;
  learn(a, "stall:bread", true); // (fresher, and the same)
  learn(a, "stall:fish", false); // (fresher, and not the same)
  clock.t += 10;
  const n = hops.length;
  exchange(a, b);
  const mine = hops.slice(n);
  assert.equal(mine.length, 1, "b took word from a, a nothing from b");
  assert.equal(mine[0].key, "stall:fish", "the news that changed b's mind");
  assert.equal(mine[0].changed, true);
});
