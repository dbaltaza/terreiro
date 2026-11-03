// What people think of the governor and of works, and how a friend can change it.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import { rng } from "../src/iso.js";
import { viewOf, swayView } from "../src/psyche.js";
import { converse, applyTalk } from "../src/talk.js";
import * as E from "../src/economy.js";
import { initPeople, people, mind, proclaim } from "../src/agents.js";

let nextId = 1000;
const TRAITS = { patience: 0.5, piety: 0.3, pride: 0.5, sociability: 0.5, curiosity: 0.5, diligence: 0.5 };
const person = (o = {}) => {
  const id = nextId++;
  return { id, name: "N" + id, voice: "blunt", role: "resident", kind: "capote", fem: false, rel: new Map(), hunger: 0, energy: 1, ...o, traits: { ...TRAITS, ...o.traits } };
};
const ctx = (seed, o = {}) => ({ h: 10, year: 1770, month: 5, fearOf: () => 0, rng: rng(seed), session: null, news: null, speed: 1, relate: () => {}, ...o });
const sess = (kind) => (p) => ({ key: kind + "1", what: "a fountain", kind });

test("an edict that fed them raises their view of the governor; one that left them hungry lowers it", () => {
  const city = E.createCity(E.makeSites());
  initPeople(city, {}, 20);
  const [fed, hungry] = people.filter((p) => p.role !== "crier").slice(0, 2);
  const again = person({ hunger: 0.1 });
  Object.assign(fed, { hunger: 0.1, inside: true });
  Object.assign(hungry, { hunger: 0.9, inside: true });
  const decree = { id: 9001, medium: "radio", alms: true, orders: [{ res: "grain", qty: 40 }] };
  proclaim(decree);
  assert.ok(viewOf(fed, "gov") > 0, "the fed think better of him");
  assert.ok(viewOf(hungry, "gov") < 0, "the hungry think worse");
  const before = viewOf(fed, "gov");
  mind.judge(fed, decree);
  assert.equal(viewOf(fed, "gov"), before, "once per edict");
  const bare = { id: 9002, medium: "radio", orders: [{ res: "wood", qty: 3 }] };
  mind.judge(again, bare);
  assert.equal(viewOf(again, "gov"), 0, "an edict that fed no one judges no one");
});

test("friends move each other's views a little; strangers hardly at all", () => {
  const moved = (n) => {
    let sum = 0;
    for (let i = 0; i < 60; i++) {
      const a = person(), b = person();
      a.rel.set(b.id, { n: 0, name: b.name });
      b.rel.set(a.id, { n, name: a.name });
      swayView(a, "work:fountain", 0.8);
      const c = ctx(i, { session: sess("fountain") });
      const r = converse(a, b, c);
      applyTalk(r, c);
      sum += viewOf(b, "work:fountain");
    }
    return sum;
  };
  const friends = moved(3), strangers = moved(0);
  assert.ok(friends > 0.2, `friends ${friends}`);
  assert.ok(friends > strangers * 4, `friends ${friends} strangers ${strangers}`);
  const a = person(), b = person();
  swayView(a, "work:fountain", 0.8);
  const c = ctx(1, { session: sess("fountain") });
  applyTalk(converse(a, b, c), c);
  assert.ok(Math.abs(viewOf(b, "work:fountain")) <= 0.15, "one talk is only a little");
  assert.ok(viewOf(b, "work:fountain") >= 0);
});

test("a view on a work bears on how they would vote", () => {
  const city = E.createCity(E.makeSites());
  initPeople(city, {}, 20);
  const p = people[0];
  const s = { id: 5, options: [{ kind: "statue", district: "baixa", key: "statue:1" }, { kind: "garden", district: "baixa", key: "garden:1" }] };
  const score = (k) => mind.opinion(p, s).find((x) => x.o.kind === k);
  const base = score("statue").score;
  swayView(p, "work:statue", 1);
  const up = score("statue");
  assert.ok(up.score > base + 0.2 && up.score < base + 0.4, "moderate in size");
  assert.ok(up.why.includes("they think well of such works") || up.why.some((w) => /think well|pensa bem/.test(w)));
  swayView(p, "work:statue", -2);
  assert.ok(score("statue").score < base - 0.2);
  // enough of a view flips the order, and none of it leaves the order as it was
  const q = people[1];
  const gap = mind.opinion(q, s);
  swayView(q, "work:" + gap[1].o.kind, 1);
  assert.equal(mind.opinion(q, s)[0].o.kind === gap[0].o.kind, gap[0].score - gap[1].score > 0.3);
  const r = people[2];
  assert.deepEqual(mind.opinion(r, s).map((x) => x.o.key), mind.opinion(r, s).map((x) => x.o.key));
});

test("disagreeing does not move anyone, and costs a little goodwill", () => {
  let n = 0;
  for (let i = 0; i < 400 && n < 5; i++) {
    const a = person(), b = person({ traits: { patience: 0.1 } });
    swayView(a, "work:fountain", 0.9);
    const rel = [];
    const c = ctx(i, { session: sess("fountain"), relate: (x, y, d) => rel.push(d) });
    const r = converse(a, b, c);
    const at = r.turns.findIndex((t) => t.subject === "workView");
    if (at < 0 || r.turns[at + 1]?.subject !== "disagree") continue;
    n++;
    applyTalk(r, c);
    assert.equal(viewOf(b, "work:fountain"), 0, "no one moved");
    assert.equal(viewOf(a, "work:fountain"), 0.9);
    assert.ok(rel.some((d) => d < 0), "a little goodwill gone");
  }
  assert.ok(n >= 3, "such a talk happens");
});

test("a firm view of the governor is raised, but never ahead of a trouble", () => {
  const a = person();
  const said = (o) => {
    const out = new Set();
    for (let i = 0; i < 300; i++) for (const t of converse(person(o), person(), ctx(i)).turns) out.add(t.subject);
    return out;
  };
  assert.ok(!said().has("governor"));
  const p = person();
  swayView(p, "gov", 0.8);
  let first = 0;
  for (let i = 0; i < 300; i++) if (converse(p, person(), ctx(i)).turns[0]?.subject === "governor") first++;
  assert.ok(first > 20, `firm view comes up (${first})`);
  const starving = person({ hunger: 0.95 });
  swayView(starving, "gov", 1);
  for (let i = 0; i < 200; i++) assert.notEqual(converse(starving, person(), ctx(i)).turns[0]?.subject, "governor");
  assert.ok(a);
});

test("views are clamped, and never carry words", () => {
  const p = person();
  swayView(p, "gov", 5);
  swayView(p, "trade:baker", -5);
  assert.equal(viewOf(p, "gov"), 1);
  assert.equal(viewOf(p, "trade:baker"), -1);
  assert.equal(viewOf(person(), "work:x"), 0);
  assert.ok(Object.values(p.views.trades).every((x) => typeof x === "number"));
});
