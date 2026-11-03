// What stays with a person: the few things that mattered, fading by their weight, and the mood they leave.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import { feel, EVENTS, scarsOf, stepPsyche } from "../src/psyche.js";
import { clock, DAY } from "../src/time.js";
import { applyTalk } from "../src/talk.js";

const person = (o = {}) => ({ id: 1, name: "Ana", mood: 0, hunger: 0, fear: 0, ...o });
const ctx = { fearOf: (p) => p.fear || 0 };
// a person's mind, run on for this long in the steps the game takes
function run(p, secs, step = 5) {
  for (let s = 0; s < secs; s += step) (clock.t += step), stepPsyche(p, step, ctx);
}

test("what matters is kept; a greeting is not", () => {
  clock.t = 0;
  const p = person();
  feel(p, { kind: "talk", who: 2, name: "Rui" });
  feel(p, { kind: "agree", who: 2, name: "Rui" });
  feel(p, { kind: "nonsense" });
  assert.equal(p.scars?.length || 0, 0);
  feel(p, { kind: "theft", who: 2, name: "Rui" });
  assert.equal(p.scars.length, 1);
  assert.deepEqual({ kind: p.scars[0].kind, who: p.scars[0].who, name: p.scars[0].name, good: p.scars[0].good }, { kind: "theft", who: 2, name: "Rui", good: false });
  assert.equal(p.scars[0].w, -0.9);
  assert.equal(EVENTS.helped.w, 0.6);
});

test("never more than 30: the weakest goes", () => {
  clock.t = 0;
  const p = person();
  feel(p, { kind: "fish", who: 9 }); // the lightest
  for (let i = 0; i < 40; i++) feel(p, { kind: "theft", who: i + 10 });
  assert.equal(p.scars.length, 30);
  assert.ok(!p.scars.some((s) => s.kind === "fish"), "the light one was the first to go");
});

test("a light thing is half gone in a day, a grave one in eight", () => {
  clock.t = 0;
  const light = person(),
    mid = person(),
    grave = person();
  feel(light, { kind: "fish" }); // 0.2
  feel(mid, { kind: "refused" }); // 0.3, light too
  feel(grave, { kind: "theft" }); // 0.9
  const half = (p, days) => {
    clock.t = days * DAY;
    return Math.abs(scarsOf(p)[0]?.now ?? 0);
  };
  assert.ok(Math.abs(half(light, 1) - 0.1) < 0.005);
  assert.ok(Math.abs(half(grave, 8) - 0.45) < 0.005);
  assert.ok(half(grave, 1) > 0.8, "a grave thing is hardly touched after a day");
  const med = person();
  feel(med, { kind: "tremor" }); // -0.8: grave
  const mid2 = person();
  feel(mid2, { kind: "voteLost" }); // -0.3: light
  feel(mid2, { kind: "beam" });
  const m = person();
  clock.t = 0;
  feel(m, { kind: "launch" }); // 0.5: three days
  clock.t = 3 * DAY;
  assert.ok(Math.abs(scarsOf(m)[0].now - 0.25) < 0.005);
});

test("below 0.05 it is forgotten", () => {
  clock.t = 0;
  const p = person();
  feel(p, { kind: "fish" }); // 0.2 -> 0.05 after two days
  run(p, 3 * DAY, 60);
  assert.equal(p.scars.length, 0);
});

test("a bad day lowers the mood, and it drifts back", () => {
  clock.t = 0;
  const p = person();
  feel(p, { kind: "tremor", at: [1, 2] });
  run(p, 20);
  const low = p.mood;
  assert.ok(low < -0.2, "mood " + low);
  run(p, 40 * DAY, 60);
  assert.ok(Math.abs(p.mood) < 0.05, "mood " + p.mood);
});

test("a good word lifted by talk does not last for ever", () => {
  clock.t = 0;
  const p = person();
  applyTalk({ effects: [{ on: p, mood: 0.05 }] }, {});
  assert.equal(p.mood, 0.05);
  const q = person({ mood: 0.9 });
  run(q, 2 * DAY, 30);
  assert.ok(q.mood < 0.1, "mood " + q.mood);
});

test("hunger and fear pull the mood down while they last", () => {
  clock.t = 0;
  const hungry = person({ hunger: 1 }),
    scared = person({ fear: 1 }),
    fine = person();
  run(hungry, 120);
  run(scared, 120);
  run(fine, 120);
  assert.ok(hungry.mood < -0.15);
  assert.ok(scared.mood < -0.15);
  assert.equal(fine.mood, 0);
  hungry.hunger = 0;
  scared.fear = 0;
  run(hungry, DAY * 3, 30);
  run(scared, DAY * 3, 30);
  assert.ok(Math.abs(hungry.mood) < 0.05 && Math.abs(scared.mood) < 0.05, "and it passes");
});

test("mood updates only every few seconds", () => {
  clock.t = 0;
  const p = person({ hunger: 1 });
  for (let i = 0; i < 10; i++) stepPsyche(p, 0.1, ctx);
  assert.equal(p.mood, 0);
  for (let i = 0; i < 60; i++) stepPsyche(p, 0.1, ctx);
  assert.ok(p.mood < 0, "after the few seconds it does");
});

test("memories hold keys and ids, not sentences", () => {
  clock.t = 0;
  const p = person();
  for (const kind of Object.keys(EVENTS)) feel(p, { kind, who: 3, name: "Rui Gomes", at: [4, 5] });
  for (const s of p.scars) {
    assert.deepEqual(Object.keys(s).sort(), ["good", "kind", "name", "t", "w", "who"]);
    assert.ok(typeof s.kind === "string" && /^[a-zA-Z]+$/.test(s.kind));
  }
});

test("feel on someone who is gone, or without a who, does not throw", () => {
  const p = person();
  feel(p, { kind: "hurt" });
  feel(p, { kind: "theft", who: 999 });
  assert.equal(p.scars.length, 2);
  assert.equal(scarsOf(p, { who: 999 }).length, 1);
  assert.equal(scarsOf(p, { good: false }).length, 2);
});

test("a run with people replaced stays bounded", () => {
  clock.t = 0;
  const p = person();
  const kinds = Object.keys(EVENTS);
  for (let i = 0; i < 10000; i++) {
    clock.t += 7;
    feel(p, { kind: kinds[i % kinds.length], who: i, name: "N" + i });
    if (i % 50 === 0) stepPsyche(p, 5, ctx);
  }
  assert.ok(p.scars.length <= 30);
  assert.ok(p.mood >= -1 && p.mood <= 1);
});

test("a quarrel in talk is an argued scar, through the city's own hand", () => {
  const p = person(),
    q = person({ id: 2 });
  const got = [];
  applyTalk({ effects: [{ on: p, with: q, rel: -0.3, why: "words", mood: -0.05, scar: "argued" }] }, { relate() {}, feel: (...a) => got.push(a) });
  assert.deepEqual(got, [[p, { kind: "argued", who: 2, name: q.name }]]);
});

test("a tremor is remembered by everyone who felt it", async () => {
  const E = await import("../src/economy.js");
  const { initPeople, people, feelQuake } = await import("../src/agents.js");
  initPeople(E.createCity(E.makeSites()), {}, 12);
  feelQuake(false);
  const felt = people.filter((p) => p.scars?.some((s) => s.kind === "tremor"));
  assert.ok(felt.length >= people.length - 2, felt.length + " of " + people.length);
});
