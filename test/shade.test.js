// The heat of the day, the shade on the ground, and what people do about them.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/economy.js";
import { heat, inShadeAt, shadeNear } from "../src/shade.js";
import { initPeople, people, mind } from "../src/agents.js";
import { clock, hour, month } from "../src/time.js";

test("the middle of a summer's day is the hottest; a winter's morning is not hot at all", () => {
  assert.ok(heat(13.5, 6) > 0.95);
  assert.ok(heat(13.5, 0) < 0.2);
  assert.equal(heat(8, 6), 0);
  assert.ok(heat(12, 6) > heat(11, 6));
});

// The north wing of the Terreiro runs along y = 36 to 45, x = 59 to 93. At noon the sun is south of it.
test("the shade lies on the far side of a building from the sun", () => {
  assert.equal(inShadeAt(70, 46.5, 12), true, "north of the wing at noon");
  assert.equal(inShadeAt(70, 34, 12), false, "south of it, on the square, at noon");
  assert.equal(inShadeAt(70, 34, 1), true, "there is no sun at night");
});

test("the shade moves round through the day", () => {
  // the Paço, along x = 50 to 59: to its east in the afternoon, not in the morning
  assert.equal(inShadeAt(60.5, 25, 17), true);
  assert.equal(inShadeAt(60.5, 25, 9), false);
});

test("the nearest shade is found, and only where it will last", () => {
  const spot = shadeNear(60.5, 25, 16, () => true, 17);
  assert.ok(spot, "there is shade by the Paço in the afternoon");
  assert.equal(inShadeAt(...spot, 17), true);
  assert.equal(shadeNear(76, 20, 16, () => false, 17), null, "none, where nowhere will do");
});

const city = E.createCity(E.makeSites(), { stock: { grain: 40, fish: 40 } });
initPeople(city, {}, 160);
const calm = (p) => Object.assign(p, { hunger: 0, energy: 1, lonely: 0, needs: 0, know: {}, rel: new Map(), hist: [], goal: null, task: null, act: null });
const julyAt = (h) => (clock.t = 360 * 2 + ((h - 6.5) / 24) * 360);

test("in the heat of a summer's noon, someone out in the sun with nothing to do thinks of the shade", () => {
  julyAt(13.5);
  assert.equal(month(), 6);
  assert.ok(Math.abs(hour() - 13.5) < 0.01);
  const p = calm(people.find((q) => q.role === "resident"));
  Object.assign(p, { x: 76, y: 20 }); // the open square
  const o = mind.weigh(p).find((q) => q.key === "shade");
  assert.ok(o, "the shade is among their thoughts");
  assert.ok(o.why.length > 0, "and they can say why");
  assert.ok(o.u > mind.weigh(p).find((q) => q.key === "stroll").u, "it beats a turn about the square");
});

test("the old feel it more; and nobody thinks of it on a cool morning", () => {
  julyAt(13.5);
  const young = calm(people.find((q) => q.role === "resident" && q.kind !== "elder"));
  Object.assign(young, { x: 76, y: 20 });
  const old = { ...young, kind: "elder" };
  assert.ok(mind.weigh(old).find((q) => q.key === "shade").u > mind.weigh(young).find((q) => q.key === "shade").u);
  julyAt(8);
  assert.equal(mind.weigh(young).find((q) => q.key === "shade"), undefined);
});

test("a soldier does not leave his post for it", () => {
  julyAt(13.5);
  const g = calm(people.find((q) => q.role === "guard"));
  Object.assign(g, { x: 76, y: 20 });
  assert.equal(mind.weigh(g).find((q) => q.key === "shade"), undefined);
});

test("going for the shade, they set off for a spot that is in it", () => {
  julyAt(13.5);
  const p = calm(people.find((q) => q.role === "resident"));
  Object.assign(p, { x: 76, y: 20 });
  // (at noon the square itself has no shade: from a street beside a wing there is)
  Object.assign(p, { x: 64.5, y: 47 });
  const o = mind.weigh(p).find((q) => q.key === "shade");
  o.run(p);
  assert.ok(p.act || p.task, "they stay or go");
  if (p.task) assert.equal(inShadeAt(p.task.x, p.task.y), true);
});
