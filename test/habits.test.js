// Habits: each person has a day of their own, the places they go, the hours they keep, the pauses they take and the
// things that turn them aside. Wherever it can be, this goes through the real weigh, stroll, chooseSite and workAt.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/economy.js";
import { initPeople, people, mind } from "../src/agents.js";
import { shiftedHour, habitPlace, distraction, feel, scarsOf } from "../src/psyche.js";
import { STROLL, depot } from "../src/places.js";
import { matAt } from "../src/world.js";
import { clock, DAY } from "../src/time.js";
import { T, setLang } from "../src/text.js";
import { writeSave, loadSave } from "../src/save.js";

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const city = E.createCity(E.makeSites(), { stock: { grain: 40, fish: 40, timber: 60, stone: 60, lime: 60, iron: 60, tiles: 60 } });
initPeople(city, {}, 170);
city.council = { session: null };
const at = (h) => (clock.t = ((h - 6.5) / 24) * DAY + DAY * 4); // the hour, on the fifth day
const TRAITS = { diligence: 0.5, sociability: 0.5, curiosity: 0.5, patience: 0.5, piety: 0.3, pride: 0.5 };
let used = 0;
const blank = (p, traits = {}) => {
  Object.assign(p, { hunger: 0, energy: 1, lonely: 0, needs: 0, fear: 0, mood: 0, anger: 0, know: {}, rel: new Map(), hist: [], scars: [], aims: [], goal: null, task: null, act: null, inside: false, carry: null, jailed: null, wants: null, wanted: null, psyche: 0, say: null, sayNext: null, watchT: 0, injured: 0, site: null });
  p.traits = { ...TRAITS, ...traits };
  return p;
};
const someone = (role = "resident", traits) => {
  const all = people.filter((p) => p.role === role);
  assert.ok(all.length, "nobody of the role " + role);
  return blank(all[used++ % all.length], traits);
};
// a place on show that is nowhere near the general list of places
const apart = (n) => {
  const out = [];
  for (let x = 10; x < 150 && out.length < n * 12; x += 3) for (let y = 4; y < 80; y += 3) if (matAt(x, y) !== -1 && STROLL.every(([a, b]) => Math.hypot(a - x, b - y) > 9)) out.push([x, y]);
  assert.ok(out.length >= n, "no room for apart places");
  return Array.from({ length: n }, (_, i) => out[Math.floor((i * out.length) / n)]);
};
const near = (a, b, d = 4) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;

test("each has hours of their own, within an hour either way, and the curfew does not move", () => {
  const shifts = people.filter((p) => p.habits).map((p) => p.habits.shift);
  assert.equal(shifts.length, people.length, "everyone has habits");
  for (const s of shifts) assert.ok(s >= -1 && s <= 1, "within an hour: " + s);
  assert.ok(new Set(shifts).size > 20, "hours of their own, not a handful");
  assert.ok(shifts.some((s) => s < -0.3) && shifts.some((s) => s > 0.3));
  const p = someone();
  p.habits.shift = 0.75;
  assert.equal(shiftedHour(p, 12), 12.75);
  p.habits.shift = -1;
  assert.equal(shiftedHour(p, 0.5), 23.5, "round the clock");
  // the builder who keeps late hours still works at six, and the early one has stopped
  const early = someone("builder"),
    late = someone("builder");
  early.habits.shift = 1;
  late.habits.shift = -1;
  const site = city.sites.find((s) => !s.done && (!s.b || s.b.shown));
  for (const [g, n] of Object.entries(E.missing(site))) site.got[g] = (site.got[g] || 0) + n;
  city.builders = 0;
  at(18);
  for (const q of [early, late]) Object.assign(q, { x: site.x + 2, y: site.y + 2 });
  const works = (q) => mind.weigh(q).some((o) => o.key === "work");
  assert.ok(works(late), "the late riser is still at it at six");
  assert.ok(!works(early), "the early one has put his tools down");
  // and neither is spared the curfew
  for (const q of [early, late]) {
    at(19.7);
    q.task = null;
    q.act = null;
    mind.decide(q);
    assert.equal(q.whyKey, "home", "home at half past seven, whatever their hours: " + q.habits.shift);
  }
});

test("the morning is theirs: those who keep late hours are out of the house later", () => {
  const a = someone(),
    b = someone();
  a.habits.shift = 1;
  b.habits.shift = -1;
  for (const q of [a, b]) q.inside = true;
  at(6.6);
  mind.stepPeople(10);
  assert.ok(!a.inside, "the early one is out");
  assert.ok(b.inside, "the late one is not");
  at(8.2);
  mind.stepPeople(10);
  assert.ok(!b.inside, "and out by eight");
});

test("they go to their own places more than to the general list", () => {
  const p = someone();
  const mine = apart(3);
  p.habits.places = mine.map(([x, y]) => [x, y]);
  p.habits.avoid = [];
  Object.assign(p, { x: 76, y: 46 });
  let own = 0;
  const strolls = 200;
  for (let k = 0; k < strolls; k++) {
    p.task = null;
    mind.stroll(p);
    if (mine.some((m) => near(m, [p.task.x, p.task.y]))) own++;
  }
  assert.ok(own > strolls * 0.5, `own places on ${own} of ${strolls} strolls`);
  assert.ok(own < strolls * 0.85, `and not every time: ${own}`);
  p.habits.places = [];
  let none = 0;
  for (let k = 0; k < strolls; k++) {
    p.task = null;
    mind.stroll(p);
    if (mine.some((m) => near(m, [p.task.x, p.task.y]))) none++;
  }
  assert.ok(none < strolls * 0.1, "without habits the list rules: " + none);
});

test("a bad memory at a place drives them from it; a good one makes it a habit", () => {
  const p = someone();
  const [a, b, c, d] = apart(4);
  p.habits.places = [a, b, c];
  p.habits.avoid = [];
  const seen = (n = 200) => {
    const s = new Set();
    for (let k = 0; k < n; k++) s.add(String(habitPlace(p, Math.random)));
    return s;
  };
  assert.ok(seen().has(String(a)), "before, it was one of theirs");
  clock.t = DAY;
  feel(p, { kind: "theft", who: 9, name: "Rui", at: [a[0] + 2.4, a[1] - 1.2] });
  const s = scarsOf(p, { kind: "theft" })[0];
  assert.deepEqual(s.at, [Math.round(a[0] + 2.4), Math.round(a[1] - 1.2)], "the scar keeps where, in whole numbers");
  assert.ok(!seen().has(String(a)), "now they keep away from it");
  assert.ok(seen().has(String(b)));
  // a kind that cannot drive anyone from a place does not keep where
  feel(p, { kind: "tremor", at: [5, 5] });
  assert.equal(scarsOf(p, { kind: "tremor" })[0].at, undefined);
  // a good memory at a place that was not theirs adds it
  assert.ok(!seen().has(String(d)));
  feel(p, { kind: "shared", who: 3, name: "Ana", at: d });
  assert.ok(seen().has(String(d)), "a kindness there makes it a place of theirs");
  // what is long forgotten no longer keeps them away
  clock.t += DAY * 60;
  assert.ok(seen().has(String(a)), "and in time it is forgotten");
});

test("what a heavy wrong keeps from them, and where, is saved and opens again", () => {
  const p = someone();
  const [a, b] = apart(2);
  p.habits = { shift: 0.4, places: [a, b], avoid: [] };
  feel(p, { kind: "hurt", at: a });
  assert.ok(p.habits.avoid.length, "a heavy wrong is not soon given up");
  writeSave({ clock, city, people, era: { applied: [] } });
  const data = loadSave();
  const saved = data.people.find((q) => q.id === p.id);
  assert.deepEqual(saved.habits.places, [a, b]);
  assert.deepEqual(saved.scars.find((s) => s.kind === "hurt").at, a);
  // an older save, with no habits, still opens, and the person has some
  const old = JSON.parse(JSON.stringify(data));
  for (const q of old.people) delete q.habits;
  people.length = 0;
  const c2 = E.createCity(E.makeSites());
  initPeople(c2, {}, 0, old.people);
  const again = people.find((q) => q.id === p.id);
  assert.ok(again.habits && Math.abs(again.habits.shift) <= 1 && again.habits.places.length >= 2, "defaults on loading");
  // and a new one gives back what was saved
  people.length = 0;
  initPeople(c2, {}, 0, data.people);
  const back = people.find((q) => q.id === p.id);
  assert.equal(back.habits.shift, 0.4);
  assert.deepEqual(back.habits.places, [a, b]);
  assert.deepEqual(back.scars.find((s) => s.kind === "hurt").at, a);
  people.length = 0;
  initPeople(city, {}, 170);
});

// a site made ready, whoever works on it
const ready = (s) => {
  for (const [g, n] of Object.entries(E.missing(s))) s.got[g] = (s.got[g] || 0) + n;
  s.workers = 0;
};
test("a builder pauses, as often as diligence and mood say", () => {
  const site = city.sites.find((s) => !s.done && !s.job && (!s.b || s.b.shown));
  ready(site);
  const pauses = (traits, energy, mood) => {
    const p = someone("builder", traits);
    Object.assign(p, { energy, mood, x: site.x + 2, y: site.y + 2 });
    mind.workAt(p, site);
    let still = 0,
      ticks = 0;
    for (let k = 0; k < 480; k++) {
      ready(site); // (goods for the phase, and never so far on that it is finished, so that it is only the hands that stop)
      site.work = 0.1;
      assert.notEqual(p.act.tick(p, 0.25), false);
      p.energy = energy;
      ticks++;
      if (site.work === 0.1) still++;
      assert.equal(site.work === 0.1, p.whyKey.startsWith("pause"), "nothing is built while they are stopped, and it is while they are not");
    }
    p.act?.end?.(p);
    return { still, ticks, why: p.whyKey };
  };
  const keen = pauses({ diligence: 0.95 }, 1, 0.5);
  const slack = pauses({ diligence: 0.05 }, 0.3, -0.6);
  assert.ok(slack.still > 0, "the slack one stops");
  assert.ok(slack.still > keen.still * 2 + 3, `slack ${slack.still} of ${slack.ticks}, keen ${keen.still} of ${keen.ticks}`);
  assert.ok(slack.still < slack.ticks * 0.4, "but he does work: " + slack.still + "/" + slack.ticks);
  // the pause has its reason, in both languages, and the work is back in the panel afterwards
  for (const lang of ["en", "pt"]) {
    setLang(lang);
    for (const k of ["why.pauseRest", "why.pauseDrink", "why.pauseTalk", "why.distractFriend", "why.distractBoat"]) assert.ok(!T(k, { who: "Rui", ship: "Santa" }).startsWith("why."), k + lang);
  }
  setLang("en");
});

test("a pause is a reason on the panel, and the work's reason comes back", () => {
  const site = city.sites.find((s) => !s.done && !s.job && (!s.b || s.b.shown));
  ready(site);
  const p = someone("builder", { diligence: 0.05 });
  Object.assign(p, { energy: 0.2, mood: -0.6, x: site.x + 2, y: site.y + 2 });
  mind.workAt(p, site);
  const first = p.why;
  const keys = new Set();
  for (let k = 0; k < 400; k++) {
    ready(site);
    site.work = 0.1;
    p.act.tick(p, 0.25);
    keys.add(p.whyKey);
  }
  assert.ok([...keys].some((k) => k?.startsWith("pause")), "paused: " + [...keys]);
  assert.ok(p.hist.length <= 8);
  assert.ok(keys.has("work"), "and at work again");
  p.act.end(p);
  assert.equal(p.why, first);
});

test("near home or friends counts a little in choosing a site, never above the edict's priority", () => {
  const eligible = city.sites.filter((s) => !s.done && (!s.b || s.b.shown));
  assert.ok(eligible.length >= 2);
  for (const s of eligible) ready(s);
  const saved = eligible.map((s) => s.done);
  // two sites that are a dead heat for someone standing where they are: found by walking along the line between them
  const score = (s, x, y) => -Math.hypot(s.x - x, s.y - y) / 25 - Math.hypot(s.x - depot.x, s.y - depot.y) / 40;
  let pair = null;
  for (const A of eligible)
    for (const B of eligible) {
      if (A === B || A.district === B.district || Math.hypot(A.x - B.x, A.y - B.y) < 30) continue;
      for (let t = 0; t <= 1.0001; t += 0.01) {
        const m = [A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t];
        const diff = Math.abs(score(A, ...m) - score(B, ...m));
        if (diff < 0.2 && (!pair || diff < pair.diff)) pair = { A, B, m, diff };
      }
    }
  assert.ok(pair, "two sites in different districts, a near tie for someone");
  const { A, B, m } = pair;
  const only = (fn) => {
    for (const s of eligible) s.done = !(s === A || s === B);
    try {
      return fn();
    } finally {
      eligible.forEach((s, i) => (s.done = saved[i]));
    }
  };
  const p = someone("builder");
  Object.assign(p, { x: m[0], y: m[1], home: null, rel: new Map() });
  const choice = () => only(() => mind.chooseSite(p).site);
  const base = choice();
  assert.ok(base === A || base === B, "one of the two");
  const other = base === A ? B : A;
  // home beside the one that was not chosen: a little in its favour, enough when it was a near thing
  const gap = (s) => score(s, ...m);
  const lean = mind.siteLean(p, other);
  assert.equal(lean, 0, "no home, no friends, no lean");
  p.home = [other.x, other.y + 2];
  const leanHome = mind.siteLean(p, other);
  assert.ok(leanHome > 0.3 && leanHome <= 0.8, "near home: " + leanHome);
  p.home = [other.x + 80, other.y + 80];
  assert.equal(mind.siteLean(p, other), 0, "far from home counts for nothing");
  // friends at the site, and home beside it: the most it can be is eight tenths
  p.home = [other.x, other.y];
  const friend = someone("builder");
  friend.site = other;
  p.rel.set(friend.id, { n: 3, name: friend.name, why: "" });
  const most = mind.siteLean(p, other);
  assert.ok(most > leanHome && most <= 0.8 + 1e-9, "at most 0.8: " + most);
  assert.ok(Math.abs(gap(base) - gap(other)) < most, "it is a near thing");
  assert.equal(choice(), other, "a near thing goes to the one near home and friends");
  // but not against an edict that puts the other district first
  city.decree = { id: 5, priority: base.district };
  p.know.decree = { v: 5, t: clock.t };
  assert.equal(choice(), base, "the edict's priority is worth more than all the lean");
  city.decree = null;
  delete p.know.decree;
  // nor against a public work
  base.job = "statue";
  assert.equal(choice(), base, "nor a public work");
  delete base.job;
});

test("two people of the same trade and character do not end up with the same day", () => {
  const builders = people.filter((p) => p.role === "builder");
  assert.ok(builders.length >= 12);
  for (const p of builders) p.traits = { ...TRAITS };
  const day = (p) => JSON.stringify([p.habits.shift, p.habits.places]);
  assert.ok(new Set(builders.map(day)).size >= builders.length * 0.95, "their habits differ");
  assert.ok(new Set(builders.map((p) => p.habits.shift)).size >= builders.length * 0.7, "and their hours");
  assert.ok(new Set(builders.map((p) => String(p.habits.places[0]))).size >= builders.length * 0.25, "and where they go first");
  for (const p of builders) assert.ok(p.habits.places.length >= 2 && p.habits.places.length <= 4);
});

// ---- distractions ----
// someone out for a walk, a friend in sight from afar
function withFriend(p) {
  const q = someone("resident");
  Object.assign(p, { x: 76, y: 46 });
  Object.assign(q, { x: 76 + 11, y: 46, inside: false });
  p.rel.set(q.id, { n: 2, name: q.name, why: "" });
  return q;
}
test("a distraction is rare, has its reason, and they go back to what they were doing", () => {
  const p = someone("resident");
  const f = { key: "distractFriend", at: [87, 46], vars: { who: "Rui" } };
  // the rule, on its own: at most about once a day, however many looks
  p.habits.distractAt = 0;
  let got = [];
  for (let day = 0; day < 6; day++)
    for (let k = 0; k < DAY * 2; k++) {
      clock.t = DAY * (10 + day) + k * 0.5;
      const d = distraction(p, { r: Math.random, sights: () => [f], emergency: () => false });
      if (d) got.push(d);
    }
  assert.ok(got.length >= 3 && got.length <= 7, "about one a day: " + got.length);
  for (const d of got) assert.ok(d.at.length === 2 && d.why.key === "distractFriend" && d.why.vars.who === "Rui");
  // in the real thing: they turn aside, say why, and then are about their business again
  const q = withFriend(p);
  p.task = null;
  p.act = null;
  p.habits.distractAt = 0;
  at(10);
  mind.stroll(p);
  p.goal = { key: "stroll", label: "stroll", u: 0.2 };
  const goal = p.goal.key;
  p.habits.distractAt = 0;
  const did = mind.distract(p, 1);
  assert.ok(did, "they were distracted");
  assert.equal(p.whyKey, "distractFriend");
  assert.ok(p.why.includes(q.name), p.why);
  assert.ok(Math.hypot(p.task.x - q.x, p.task.y - q.y) < 4, "towards the friend");
  assert.equal(p.goal.key, goal, "no new decision was made");
  p.task.arrive(p);
  assert.ok(p.act, "they stand and look");
  p.act.end?.(p);
  p.act = null;
  p.task = null;
  mind.deliberate(p);
  assert.ok(p.goal && p.whyKey !== "distractFriend", "and they go back to it: " + p.whyKey);
  assert.ok(p.habits.distractAt >= clock.t + DAY * 0.5, "not again today");
});

test("no distraction while carrying, in an emergency or very hungry", () => {
  const f = { key: "distractFriend", at: [87, 46], vars: { who: "Rui" } };
  const ask = (p, o = {}) => distraction(p, { r: () => 0, sights: () => [f], emergency: () => false, ...o });
  const p = someone("resident");
  p.habits.distractAt = 0;
  assert.ok(ask(p), "left alone they would turn aside");
  p.habits.distractAt = 0;
  p.carry = { res: "fish", n: 1, next() {} };
  assert.equal(ask(p), null, "not carrying");
  p.carry = null;
  assert.equal(ask(p, { emergency: () => true }), null, "not in an emergency");
  p.hunger = 0.9;
  assert.equal(ask(p), null, "not very hungry");
  p.hunger = 0;
  // in the real thing too
  const q = withFriend(p);
  assert.ok(q);
  mind.stroll(p);
  p.goal = { key: "stroll", label: "stroll", u: 0.2 };
  const was = [p.task, p.why];
  p.carry = { res: "fish", n: 1, next() {} };
  assert.ok(!mind.distract(p, 1));
  p.carry = null;
  city.quake = { t: clock.t, strong: true };
  p.habits.distractAt = 0;
  assert.ok(!mind.distract(p, 1), "the earth is shaking");
  city.quake = null;
  p.hunger = 0.95;
  assert.ok(!mind.distract(p, 1), "starving");
  p.hunger = 0;
  // running from something, with nobody crying out, is not to be turned aside either
  for (const key of ["flee", "fleeFire", "helpFriend"]) {
    const [t, w] = [p.task, p.whyKey];
    p.whyKey = key;
    p.habits.distractAt = 0;
    assert.ok(!mind.distract(p, 1), key);
    assert.equal(p.task, t, "their plan is not thrown away");
    p.whyKey = w;
  }
  // the cooldown is looked at before anything dear is asked
  let asked = 0;
  p.habits.distractAt = clock.t + 100;
  assert.equal(distraction(p, { r: () => 0, sights: () => [f], emergency: () => (asked++, false) }), null);
  assert.equal(asked, 0, "not asked in the cooldown");
  assert.deepEqual([p.task, p.why], was);
  p.habits.distractAt = 0;
  assert.ok(mind.distract(p, 1), "and when all is calm, they do");
});
