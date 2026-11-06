// What the review of the whole branch asked to be put right, one test for each thing that can be pinned.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/economy.js";
import { rng } from "../src/iso.js";
import { initPeople, people, mind, learn, speechNow } from "../src/agents.js";
import { feel, scarsOf, bend } from "../src/psyche.js";
import { converse, SUBJECTS, talkTime } from "../src/talk.js";
import { writeSave, loadSave } from "../src/save.js";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { clock, DAY, anim } from "../src/time.js";

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const city = E.createCity(E.makeSites(), { stock: { grain: 40, fish: 40 } });
initPeople(city, {}, 120);
const residents = people.filter((p) => p.role === "resident");
let used = 0;
const calm = (p) => Object.assign(p, { hunger: 0, energy: 1, lonely: 0, needs: 0, fear: 0, mood: 0, know: {}, rel: new Map(), hist: [], scars: [], aims: [], goal: null, task: null, act: null, inside: false, carry: null, say: null, sayNext: null, talkCd: 0 });
const one = () => calm(residents[used++ % residents.length]);
const atHour = (h) => (clock.t = ((h - 6.5 + 24) % 24) * (DAY / 24) + DAY * 3);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- M-1: walking home after midnight is being in a hurry ----
test("walking home at one in the morning is as hurried as at nine in the evening, and the afternoon is not", () => {
  const p = one();
  p.whyKey = "home";
  for (const h of [18.5, 21, 0.4, 1, 5.5]) {
    atHour(h);
    assert.equal(mind.hurried(p), true, "at " + h);
  }
  for (const h of [9, 12, 17]) {
    atHour(h);
    assert.equal(mind.hurried(p), false, "at " + h);
  }
});

// ---- M-2: whoever gave is not the one who owes ----
test("the one who gave food does not carry it as kindness shown to them", () => {
  const giver = one(),
    taker = one();
  giver.bag = { load: "bread", until: clock.t + 100 };
  mind.share(giver, taker);
  const mine = scarsOf(giver, { kind: "shared" })[0];
  assert.ok(mine?.gave, "the giver's scar says it was theirs to give");
  assert.ok(!scarsOf(taker, { kind: "shared" })[0].gave, "the one given to remembers kindness");
  const opt = (id) => ({ key: "company", u: 0.5, label: "c", why: ["a reason"], run() {}, keys: [], at: null, about: { who: id } });
  const [out] = bend(giver, [opt(taker.id)], { injured: () => false, fearOf: () => 0 });
  assert.equal(out.u, 0.5, "no warmth for the one they fed");
  const [kind] = bend(taker, [opt(giver.id)], { injured: () => false, fearOf: () => 0 });
  assert.ok(kind.u > 0.5, "but the one fed is drawn to the giver");
  // and it is not told as a kindness done to them
  const row = SUBJECTS.find((r) => r.intent === "scarGood");
  const stranger = one();
  assert.ok(!(row.weighs(giver, stranger) > 0), "nothing to tell of it");
  assert.ok(row.weighs(taker, stranger) > 0 || scarsOf(taker, { kind: "shared" })[0].now < 0.4, "(the other may tell it if it weighs enough)");
  // the save and the load keep what it was
  writeSave({ clock, city, people, era: { applied: [] } });
  const data = loadSave();
  assert.equal(data.people.find((x) => x.id === giver.id).scars.find((s) => s.kind === "shared").gave, true);
});

// ---- M-5: an invitation does not lapse before the talk is over ----
test("an invitation lasts past the end of the talk, at any speed", () => {
  const ON = { kind: "fest", place: [10, 10], name: "the launching of the São João" };
  clock.t = 0;
  let yes = 0;
  for (const speed of [1, 2, 4, 6]) {
    for (let i = 0; i < 300; i++) {
      const a = { id: 9000 + i, name: "A", voice: "blunt", role: "resident", kind: "capote", fem: false, hunger: 0, energy: 1, rel: new Map(), traits: { patience: 0.5, piety: 0.3, pride: 0.5, sociability: 0.9, curiosity: 0.5, diligence: 0.5 } };
      const b = { ...a, id: 9500 + i, name: "B", rel: new Map(), traits: { ...a.traits, curiosity: 0.8, sociability: 0.8 } };
      a.rel.set(b.id, { n: 1.5, name: "B", why: "talk" });
      b.rel.set(a.id, { n: 1.5, name: "A", why: "talk" });
      const { turns, effects } = converse(a, b, { h: 10, year: 1770, month: 5, fearOf: () => 0, rng: rng(i), session: null, news: null, speed, hurried: () => false, invitable: (x) => (x === a ? ON : null) });
      const going = effects.filter((e) => e.invite).map((e) => e.invite);
      if (!going.length) continue;
      yes++;
      assert.ok(going[0].until >= clock.t + talkTime(turns.length, speed), `speed ${speed}, turn ${i}: ${going[0].until} against ${talkTime(turns.length, speed)}`);
    }
  }
  assert.ok(yes > 20, "enough yeses to mean something: " + yes);
});

// ---- M-7: one who sails with the monthly migration drops their aim ----
test("those who emigrate under the monthly migration show no aim as they walk to the quay", () => {
  for (const p of residents) (p.inside = false), (p.aims = [{ kind: "peace", who: 1, name: "X", born: 0, until: clock.t + 1e6 }]);
  city.hungry = 1e6;
  city.unrest = 1;
  let gone = [];
  for (let i = 0; i < 12 && !gone.length; i++) {
    mind.migrate();
    gone = people.filter((p) => p.role === "leaving");
  }
  assert.ok(gone.length, "someone sailed");
  for (const p of gone) assert.deepEqual(p.aims, []);
});

// ---- M-8: the save keeps what is left, not what was heaviest ----
test("a recent fright is saved over ten old ones that have mostly faded", () => {
  const p = one();
  clock.t = 0;
  for (let i = 0; i < 12; i++) feel(p, { kind: "theft", who: 100 + i, name: "T" + i });
  clock.t = 20 * DAY;
  feel(p, { kind: "misled", who: 7, name: "Rui" });
  writeSave({ clock, city, people, era: { applied: [] } });
  const saved = loadSave().people.find((x) => x.id === p.id);
  assert.equal(saved.scars.length, 10);
  assert.ok(saved.scars.some((s) => s.kind === "misled"), "being misled today is kept");
});

// ---- I-1: pausing in the middle of a talk ----
test("the clock of the balloons stops while the game is paused", async () => {
  clock.paused = false;
  const a = speechNow();
  clock.paused = true;
  speechNow();
  await sleep(40);
  const during = speechNow();
  clock.paused = false;
  const after = speechNow();
  assert.ok(Math.abs(after - during) < 0.02, "no time went by while paused: " + (after - during));
  assert.ok(after - a < 0.03, "the pause is not counted: " + (after - a));
});

test("a pause in the middle of a talk loses no turn", async () => {
  const [p, q] = [one(), one()];
  q.x = p.x + 1;
  q.y = p.y;
  p.act = { kind: "talk", with: q, t: 30 };
  q.act = { kind: "talk", with: p, t: 30 };
  mind.sayText(p, "first", false, 0);
  mind.sayText(q, "second", false, 0.02, p);
  mind.sayText(p, "third", false, 0.04, q);
  clock.paused = true;
  speechNow();
  await sleep(2600); // (longer than the time a turn may be late by)
  speechNow();
  clock.paused = false;
  speechNow(); // (the drawing asks every frame)
  await sleep(120);
  mind.stepPeople(0.01);
  assert.equal(q.say?.text, "Second", "the answer still came");
  await sleep(120);
  mind.stepPeople(0.01);
  assert.equal(p.say?.text, "Third");
});

// ---- I-2: friendship fades, and the dead are not kept ----
test("a month on, a relation is a little less, and the dead are dropped", () => {
  const p = one(),
    q = one();
  p.rel.set(q.id, { n: 2, name: q.name, why: "talk" });
  p.rel.set(999999, { n: 3, name: "Dead", why: "talk" });
  p.rel.set(q.id + 1, { n: -2, name: "x", why: "words" });
  mind.fadeRelations();
  const o = p.rel.get(q.id);
  assert.ok(o.n < 2 && o.n > 1.5, "n " + o.n);
  assert.ok(!p.rel.has(999999), "the dead are not remembered in the relations");
  const q2 = p.rel.get(q.id + 1);
  if (q2) assert.ok(q2.n > -2, "and a quarrel mends too");
});

test("the save leaves out the dead and rounds what it keeps", () => {
  const p = one(),
    q = one();
  p.rel.clear();
  p.rel.set(q.id, { n: 1.23456789, name: q.name, why: "talk" });
  p.rel.set(999998, { n: 2, name: "Dead", why: "talk" });
  writeSave({ clock, city, people, era: { applied: [] } });
  const saved = loadSave().people.find((x) => x.id === p.id);
  assert.deepEqual(saved.rel.map(([id]) => id), [q.id]);
  assert.equal(saved.rel[0][1].n, 1.23);
});

// ---- M-11: old news is forgotten, and not passed on ----
test("news heard of long ago is forgotten; what they lived themselves is not", () => {
  const p = one(),
    q = one();
  clock.t = 10 * DAY;
  learn(p, "thief:" + 5, "Rui", q); // heard
  learn(p, "hurt:" + 6, "Ana"); // seen
  learn(p, "rumour", "quake", q);
  learn(p, "stall:bread", true, q);
  p.know["thief:5"].t = p.know["hurt:6"].t = p.know.rumour.t = p.know["stall:bread"].t = clock.t - 5 * DAY;
  mind.forgetNews(p);
  assert.ok(!p.know["thief:5"], "heard of a thief, months ago");
  assert.ok(p.know["hurt:6"], "seen with their own eyes");
  assert.ok(!p.know.rumour, "a rumour of days ago");
  assert.ok(p.know["stall:bread"], "and what is not that kind of news is left");
  // lately heard stays
  learn(p, "thief:8", "Eva", q);
  mind.forgetNews(p);
  assert.ok(p.know["thief:8"]);
});

test("news of a thief long ago is not told to someone who has not heard it", () => {
  const p = one(),
    q = one();
  clock.t = 10 * DAY;
  learn(p, "thief:5", "Rui"); // they saw it
  p.know["thief:5"].t = clock.t - 6 * DAY;
  mind.exchangeFor(p, q);
  assert.ok(!q.know["thief:5"]);
  learn(p, "thief:6", "Eva");
  mind.exchangeFor(p, q);
  assert.ok(q.know["thief:6"], "but the fresh kind is");
});

// ---- M-12: a launch has more than three cheers ----
test("a launch is cheered in at least six ways, in both languages", () => {
  for (const lang of ["en", "pt"]) {
    const code = `globalThis.localStorage = { getItem: () => ${JSON.stringify(lang)} === "pt" ? "pt" : "en" }; const { waysOf } = await import("./src/text.js"); console.log(waysOf("launch").length);`;
    const n = Number(execFileSync(process.execPath, ["--input-type=module", "-e", code], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8" }));
    assert.ok(n >= 6, lang + ": " + n);
  }
});

// ---- M-6: a reason that held them back is not written as the reason they went ----
test("a wrong done to them that lowers going to someone reads as 'though', not as the reason", () => {
  const p = one(),
    q = one();
  feel(p, { kind: "theft", who: q.id, name: q.name });
  const opt = { key: "company", u: 0.5, label: "c", why: [], run() {}, keys: [], at: null, about: { who: q.id } };
  const [out] = bend(p, [opt], { injured: () => false, fearOf: () => 0 });
  assert.ok(out.u < 0.5);
  assert.ok(out.why.some((w) => w.startsWith("though ") && w.includes(q.name)), JSON.stringify(out.why));
});

// ---- M-4: the Marquis is not talked of after he is dead ----
test("nobody speaks of the Marquis as living after 1782", async () => {
  for (const file of ["en", "pt"]) {
    const data = Object.values((await import(`../src/linedata.${file}.js`)).default).flat(3);
    const about = data.filter((l) => l && typeof l.t === "string" && /Marqu[êei]s/.test(l.t) && l.to);
    assert.ok(about.length > 0, file);
    for (const l of about) assert.ok(l.to <= 1782, file + ": " + l.t + " to " + l.to);
  }
});

// ---- M-3: the panel's Portuguese is not given a gender it may not have ----
test("the panel's Portuguese has no gendered words for everyone, and no o/a mix-up for the ship", () => {
  const src = readFileSync(new URL("../src/text.js", import.meta.url), "utf8");
  for (const bad of ["estafado", "convidou-o", "farto de Lisboa", "a ver o {ship}", "isFemale"]) assert.ok(!src.includes(bad), bad);
});
