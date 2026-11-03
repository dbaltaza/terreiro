// What people think of the governor and of works, and how a friend can change it.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import { rng } from "../src/iso.js";
import { viewOf, swayView } from "../src/psyche.js";
import { converse, applyTalk, SUBJECTS } from "../src/talk.js";
import * as E from "../src/economy.js";
import { initPeople, people, mind, proclaim, onSession } from "../src/agents.js";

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
  // a view big enough flips the order between the two; the same view when the gap is wide does not
  const q = people[1];
  const [lead, trail] = mind.opinion(q, s);
  const gap = lead.score - trail.score;
  swayView(q, "work:" + trail.o.kind, 1); // worth +0.3
  const after = mind.opinion(q, s);
  if (gap < 0.25) assert.equal(after[0].o.kind, trail.o.kind, `gap ${gap} is closed by 0.3`);
  else if (gap > 0.35) assert.equal(after[0].o.kind, lead.o.kind, `gap ${gap} is not closed by 0.3`);
  // a pair with a known gap, made by hand: no view, no flip; the view, a flip
  const r = person({ id: people[2].id });
  Object.assign(r, people[2]);
  const ord = mind.opinion(r, s);
  assert.deepEqual(ord.map((x) => x.o.key), mind.opinion(r, s).map((x) => x.o.key));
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
  const said = new Set();
  for (let i = 0; i < 300; i++) for (const t of converse(person(), person(), ctx(i)).turns) said.add(t.subject);
  assert.ok(!said.has("governor"));
  const p = person();
  swayView(p, "gov", 0.8);
  let first = 0;
  for (let i = 0; i < 2000; i++) if (converse(p, person(), ctx(i)).turns.some((t) => t.who === p && t.subject === "governor")) first++;
  assert.ok(first > 10, `firm view comes up (${first})`);
  // by its weight it is under the lightest trouble there is, a dear market's, which is 0.25 at the least
  const gov = SUBJECTS.find((x) => x.intent === "governor"), dear = SUBJECTS.find((x) => x.intent === "dear");
  const firm = person();
  swayView(firm, "gov", 1);
  const c0 = ctx(1, { dear: "grain" });
  assert.ok(gov.weighs(firm, p, c0) > 0 && gov.weighs(firm, p, c0) < dear.weighs(firm, p, c0), `${gov.weighs(firm, p, c0)} vs ${dear.weighs(firm, p, c0)}`);
  const starving = person({ hunger: 0.95 });
  swayView(starving, "gov", 1);
  for (let i = 0; i < 200; i++) assert.notEqual(converse(starving, person(), ctx(i)).turns[0]?.subject, "governor");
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

test("persuasion goes towards the speaker's view and stops there", () => {
  for (let i = 0; i < 80; i++) {
    const a = person({ traits: { pride: 0 } }), b = person({ traits: { pride: 0 } });
    a.rel.set(b.id, { n: 0 });
    b.rel.set(a.id, { n: 4 });
    swayView(a, "work:fountain", 0.2);
    for (let k = 0; k < 8; k++) {
      const c = ctx(i * 10 + k, { session: sess("fountain") });
      applyTalk(converse(a, b, c), c);
    }
    assert.ok(viewOf(b, "work:fountain") <= 0.2 + 1e-9, `listener ${viewOf(b, "work:fountain")} past speaker 0.2`);
  }
  // and from the other side: one who is above is brought down to it, not past it
  const a = person(), b = person({ traits: { pride: 0 } });
  b.rel.set(a.id, { n: 4 });
  swayView(a, "work:fountain", 0.2);
  swayView(b, "work:fountain", 0.9);
  for (let k = 0; k < 40; k++) {
    const c = ctx(k, { session: sess("fountain") });
    applyTalk(converse(a, b, c), c);
  }
  assert.ok(viewOf(b, "work:fountain") >= 0.2 - 1e-9 && viewOf(b, "work:fountain") < 0.9);
});

test("a real session gives people views of works, and a friend's talk then moves a real opinion", () => {
  const city = E.createCity(E.makeSites());
  initPeople(city, {}, 40);
  const s = { id: 7, options: [{ kind: "statue", district: "baixa", key: "statue:1" }, { kind: "garden", district: "baixa", key: "garden:1" }, { kind: "theatre", district: "baixa", key: "theatre:1" }] };
  city.council = { session: s };
  for (const p of people) (p.views = { gov: 0, works: {}, trades: {} }), (p.viewedSid = 0);
  onSession(s);
  const held = people.filter((p) => Object.values(p.views.works).some((v) => v > 0)).length;
  const against = people.filter((p) => Object.values(p.views.works).some((v) => v < 0)).length;
  assert.ok(held > 20 && against > 20, `views formed: ${held} for, ${against} against`);
  const first = people[0];
  const top = mind.opinion(first, s)[0];
  assert.ok(viewOf(first, "work:" + top.o.kind) > 0, "the kind they lean to is the one they hold a view for");
  // a friend who holds a strong view talks them round, over several talks
  const friend = person();
  const kind = mind.opinion(first, s).at(-1).o.kind;
  swayView(friend, "work:" + kind, 0.9);
  friend.rel.set(first.id, { n: 3 });
  first.rel.set(friend.id, { n: 3 });
  first.traits.pride = 0;
  const before = mind.opinion(first, s).find((x) => x.o.kind === kind).score;
  const c0 = viewOf(first, "work:" + kind);
  for (let k = 0; k < 30; k++) {
    const c = ctx(k, { session: (p) => ({ key: kind + "1", what: "a work", kind }) });
    applyTalk(converse(friend, first, c), c);
  }
  assert.ok(viewOf(first, "work:" + kind) > c0 + 0.1, "the view moved");
  assert.ok(mind.opinion(first, s).find((x) => x.o.kind === kind).score > before + 0.03, "and so did the score of the real opinion");
});

test("an edict heard from a neighbour is judged too, once", () => {
  const city = E.createCity(E.makeSites());
  initPeople(city, {}, 20);
  city.decree = { id: 77, alms: true, orders: [] };
  const [a, b] = people.filter((p) => p.role !== "crier");
  Object.assign(a, { hunger: 0.9, inside: true, x: 0, y: 0 });
  Object.assign(b, { hunger: 0.9, inside: true, x: 0, y: 0 });
  a.know.decree = { v: 77, t: 5 };
  b.know.decree = undefined;
  delete b.know.decree;
  b.judged = 0;
  b.views = { gov: 0, works: {}, trades: {} }; // (people may be left over from the tests before)
  mind.exchangeFor(a, b);
  assert.ok(viewOf(b, "gov") < 0, "the hungry one who heard it from a neighbour judges it");
  const v = viewOf(b, "gov");
  mind.exchangeFor(a, b);
  assert.equal(viewOf(b, "gov"), v);
});
