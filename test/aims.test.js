// Purposes of their own: what a person sets their mind on for days, how it comes and goes, and what it changes.
// Wherever it can be, this goes through the real weigh and the real thinking over.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as E from "../src/economy.js";
import { rng } from "../src/iso.js";
import { initPeople, people, mind, learn, exchange } from "../src/agents.js";
import { AIM_KINDS, aimLine, aimOf, stepPsyche, feel, bend, swayView } from "../src/psyche.js";
import { BERTHS } from "../src/places.js";
import { converse, applyTalk } from "../src/talk.js";
import { clock, DAY } from "../src/time.js";
import { T } from "../src/text.js";
import { nearestShop } from "../src/shops.js";

const city = E.createCity(E.makeSites(), { stock: { grain: 40, fish: 40 } });
initPeople(city, {}, 170);
city.council = { session: null }; // (what council.js would set up)
const NOON = DAY * 0.3;
clock.t = NOON;

const TRAITS = { diligence: 0.5, sociability: 0.5, curiosity: 0.5, patience: 0.5, piety: 0.3, pride: 0.5 };
// someone with nothing on their mind, at a calm moment of the day
let used = 0;
const blank = (p, traits = {}) => {
  Object.assign(p, { hunger: 0, energy: 1, lonely: 0, needs: 0, fear: 0, mood: 0, anger: 0, know: {}, rel: new Map(), hist: [], scars: [], aims: [], goal: null, task: null, act: null, inside: false, carry: null, jailed: null, wants: null, wanted: null, psyche: 0, aimRest: undefined, lonelyFor: 0, wretchedFor: 0, say: null, sayNext: null, watchT: 0, injured: 0 });
  p.traits = { ...TRAITS, ...traits };
  return p;
};
const someone = (role = "resident", traits, kind) => {
  const all = people.filter((p) => p.role === role && (!kind || p.kind === kind));
  assert.ok(all.length, "nobody of the role " + role);
  return blank(all[used++ % all.length], traits);
};
const beside = (p, q) => Object.assign(q, { x: p.x + 1, y: p.y });
const think = (p) => mind.thinkOver(p, 6);
const days = (p, n, step = 6) => {
  for (let s = 0; s < n * DAY; s += step) (clock.t += step), mind.thinkOver(p, step);
};
const at = (t = NOON) => (clock.t = t);
const opt = (p, test) => mind.weigh(p).find(test);
const hold = (p, kind, o = {}) => {
  const aim = { kind, ...o, born: clock.t, until: clock.t + 6 * DAY };
  (p.aims ||= []).push(aim);
  return aim;
};
const scarred = (p, kind) => (p.scars || []).filter((s) => s.kind === kind).length;
// the yard short of hands, and this person knowing it
function shortOfHands(p) {
  const shown = city.sites.filter((s) => !s.done && (!s.b || s.b.shown)).slice(0, 4);
  for (const s of shown) {
    s.workers = 0;
    for (const [g, n] of Object.entries(E.missing(s))) s.got[g] = (s.got[g] || 0) + n;
  }
  city.builders = 0;
  mind.survey();
  p.know["works:x"] = { v: "frame", t: clock.t, from: null };
}

test("the kinds are the eight, and everyone starts with none", () => {
  assert.deepEqual(AIM_KINDS, ["peace", "score", "job", "friend", "work", "house", "fear", "leave"]);
  assert.ok(people.every((p) => Array.isArray(p.aims)));
});

test("peace is born of what happened, and ends when it should", () => {
  at();
  const p = someone("resident", { patience: 0.8 }), q = someone("merchant", { patience: 1, piety: 1, pride: 0 });
  p.rel.set(q.id, { n: 0.6, name: q.name, why: "talk" });
  mind.relate(p, q, -2, "quarrel");
  think(p);
  const a = aimOf(p, "peace", q.id);
  assert.ok(a, "fell out with someone they knew, and is patient enough");
  assert.equal(a.name, q.name);
  assert.equal(a.until, a.born + 6 * DAY);

  const impatient = someone("resident", { patience: 0.4 });
  impatient.rel.set(q.id, { n: 0.8, name: q.name });
  mind.relate(impatient, q, -2, "quarrel");
  think(impatient);
  assert.ok(!aimOf(impatient, "peace"), "the impatient do not go looking to make it up");

  const stranger = someone("resident", { patience: 0.8 });
  mind.relate(stranger, q, -2, "quarrel");
  think(stranger);
  assert.ok(!aimOf(stranger, "peace"), "nor over a stranger in a queue");

  // hard words will do it too, with anyone they knew, however slightly
  const slight = someone("resident", { patience: 0.45 });
  slight.rel.set(q.id, { n: 0.05, name: q.name });
  applyTalk({ effects: [{ on: slight, with: q, rel: -0.3, why: "words", scar: "argued" }] }, mind.talkWith(slight, null));
  think(slight);
  assert.ok(aimOf(slight, "peace", q.id), "from words as well as a quarrel");

  // face to face: the first word is the apology, and the answer ends it for both
  beside(p, q);
  const c = { ...mind.talkWith(p, null), rng: rng(3) };
  const r = converse(p, q, c);
  assert.equal(r.turns[0].subject, "apology");
  assert.equal(r.turns[0].who, p);
  assert.equal(r.turns[1].subject, "forgive");
  applyTalk(r, c);
  assert.ok(!aimOf(p, "peace"), "made up");
  assert.ok(scarred(p, "aimMet") >= 1);
  assert.ok(p.rel.get(q.id).n > -1, "and they can talk again: " + p.rel.get(q.id).n);
  assert.ok(!(p.scars || []).some((s) => s.kind === "quarrel" && s.who === q.id), "what is forgiven is let go");
});

test("peace refused to their face has failed", () => {
  at();
  const p = someone("resident", { patience: 0.8 }), q = someone("merchant", { patience: 0, piety: 0, pride: 1 });
  p.rel.set(q.id, { n: -1, name: q.name });
  q.rel.set(p.id, { n: -1.2, name: p.name });
  hold(p, "peace", { who: q.id, name: q.name });
  const c = { ...mind.talkWith(p, null), rng: () => 0.99 };
  const r = converse(p, q, c);
  assert.deepEqual(r.turns.slice(0, 2).map((t) => t.subject), ["apology", "cutShort"]);
  applyTalk(r, c);
  assert.ok(!aimOf(p, "peace"));
  assert.equal(scarred(p, "aimFailed"), 1);
  assert.equal(p.scars.find((x) => x.kind === "aimFailed").w, -0.3);
});

test("score is born of what happened, and ends when it should", () => {
  at();
  const p = someone("resident", { pride: 0.8 }), q = someone("merchant"), humble = someone("resident", { pride: 0.7 }), witness = someone("resident", { pride: 0.8 });
  feel(p, { kind: "misled", who: q.id, name: q.name, stall: "bread" });
  feel(humble, { kind: "theft", who: q.id, name: q.name });
  feel(witness, { kind: "theft", who: q.id, name: q.name, heard: true });
  for (const x of [p, humble, witness]) think(x);
  assert.ok(aimOf(p, "score", q.id), "misled, and proud");
  assert.ok(!aimOf(humble, "score"), "the humble let it go");
  assert.ok(!aimOf(witness, "score"), "and a wrong only heard of is not their own");
  // jailed
  q.jailed = clock.t + 100;
  clock.t += 6;
  think(p);
  assert.ok(!aimOf(p, "score"), "he is in the cells");
  assert.equal(scarred(p, "aimMet"), 1);
  q.jailed = null;
  // at until
  const r = someone("resident", { pride: 0.8 });
  feel(r, { kind: "theft", who: q.id, name: q.name });
  think(r);
  assert.ok(aimOf(r, "score", q.id));
  r.say = null;
  days(r, 6.1);
  assert.ok(!aimOf(r, "score"), "six days at most");
  assert.equal(scarred(r, "aimFailed"), 0, "time passing leaves nothing to remember");
  assert.equal(r.say, null, "and nothing to say");
  // on an apology
  at();
  const s = someone("resident", { pride: 0.8, patience: 1, piety: 1 }), t = someone("merchant", { patience: 0.8 });
  feel(s, { kind: "theft", who: t.id, name: t.name });
  think(s);
  hold(t, "peace", { who: s.id, name: s.name });
  const c = { ...mind.talkWith(s, null), rng: rng(5) };
  const talked = converse(s, t, c);
  assert.deepEqual(talked.turns.slice(0, 2).map((x) => x.subject), ["apology", "forgive"]);
  applyTalk(talked, c);
  assert.ok(!aimOf(s, "score"), "apologised to, and forgiven");
  assert.ok(!aimOf(t, "peace"));
});

test("a quarrel in talk starts a score only where it had already gone bad", () => {
  at();
  const q = someone("merchant"), c = mind.talkWith(q, null);
  const words = (p) => (applyTalk({ effects: [{ on: p, with: q, rel: -0.3, why: "words", mood: -0.05, scar: "argued" }] }, c), think(p), p);
  assert.ok(!aimOf(words(someone("resident", { pride: 0.9 })), "score"), "one bad talk with a stranger is no score");
  const fine = someone("resident", { pride: 0.9, patience: 0.2 });
  fine.rel.set(q.id, { n: 0.1, name: q.name });
  assert.ok(!aimOf(words(fine), "score"), "nor with someone they were on good terms with");
  const sour = someone("resident", { pride: 0.8, patience: 0.2 });
  sour.rel.set(q.id, { n: -0.6, name: q.name });
  assert.ok(aimOf(words(sour), "score", q.id), "it had gone bad already");
  const meek = someone("resident", { pride: 0.3, patience: 0.2 });
  meek.rel.set(q.id, { n: -0.6, name: q.name });
  assert.ok(!aimOf(words(meek), "score"), "and they have the pride for it");
  // and between those who know each other, in the patient, it is peace they want
  const f = someone("resident", { patience: 0.8, pride: 0.8 });
  f.rel.set(q.id, { n: -0.6, name: q.name });
  assert.ok(aimOf(words(f), "peace", q.id));
  assert.ok(!aimOf(f, "score"));
});

test("job is born of what happened, and ends when it should", () => {
  at();
  const p = someone("resident", {}, "capote");
  shortOfHands(p);
  think(p);
  assert.ok(aimOf(p, "job"), "no trade, and the sites short of hands");
  const builder = someone("builder");
  shortOfHands(builder);
  think(builder);
  assert.ok(!aimOf(builder, "job"), "someone with a trade wants no work");
  p.role = "builder";
  clock.t += 6;
  think(p);
  p.role = "resident";
  assert.ok(!aimOf(p, "job"), "hired");
  assert.equal(scarred(p, "aimMet"), 1);
});

test("friend is born of what happened, and ends when it should", () => {
  at();
  const p = someone("resident", { sociability: 0.8 }), shy = someone("resident", { sociability: 0.3 }), q = someone("merchant");
  p.lonely = shy.lonely = 0.8;
  days(p, 0.9);
  assert.ok(!aimOf(p, "friend"), "not before a whole day of it");
  p.lonely = 0.2;
  think(p);
  p.lonely = 0.8;
  days(p, 0.9);
  assert.ok(!aimOf(p, "friend"), "and a talk in between starts it over");
  days(p, 0.2);
  assert.ok(aimOf(p, "friend"), "a whole day");
  shy.lonely = 0.8;
  days(shy, 1.1);
  assert.ok(!aimOf(shy, "friend"), "the unsociable keep to themselves");
  const known = someone("resident", { sociability: 0.8 });
  known.rel.set(q.id, { n: 2, name: q.name });
  known.lonely = 0.8;
  days(known, 1.1);
  assert.ok(!aimOf(known, "friend"), "someone with a friend is not looking for one");
  p.rel.set(q.id, { n: 1.2, name: q.name });
  clock.t += 6;
  think(p);
  assert.ok(!aimOf(p, "friend"), "has a friend now");
  assert.equal(scarred(p, "aimMet"), 1);
});

test("work is born of what happened, and ends when it should", () => {
  at();
  const sess = { id: 901, options: [{ kind: "granary", district: "baixa", key: "granary:baixa" }, { kind: "theatre", district: "baixa", key: "theatre:baixa" }], voteAt: clock.t + DAY };
  city.council.session = sess;
  const keen = (traits, o = {}) => Object.assign(someone("resident", traits), { starved: 4, home: null }, o); // (the granary: 0.9 and more)
  try {
    const p = keen({ diligence: 0.8 }), lost = keen({ pride: 0.7, curiosity: 0.5 }), spoke = keen({ diligence: 0.8 });
    for (const x of [p, lost, spoke]) think(x);
    const a = aimOf(p, "work");
    assert.ok(a, "feels strongly, and the sort to take it up");
    assert.equal(a.work, "granary");
    assert.ok(aimOf(lost, "work"), "pride and curiosity will do for it");
    const idle = keen({ diligence: 0.5, pride: 0.5, curiosity: 0.5 });
    think(idle);
    assert.ok(!aimOf(idle, "work"), "feeling strongly is not enough without the character");
    // an opinion like most people's is no purpose; a view long held is
    const mild = keen({ diligence: 0.8 }, { starved: 0 });
    const top = mind.opinion(mild, sess)[0];
    assert.ok(top.score <= 0.85 - 0.18, "score " + top.score);
    think(mild);
    assert.ok(!aimOf(mild, "work"));
    clock.t += 6;
    swayView(mild, "work:" + top.o.kind, 0.6);
    assert.ok(mind.opinion(mild, sess)[0].score <= 0.85);
    think(mild);
    assert.equal(aimOf(mild, "work")?.work, top.o.kind, "it comes of the view");

    // the line itself, either side of it
    const says = (score) => ({ fearOf: () => 0, session: () => sess, opinion: () => [{ o: sess.options[0], score }] });
    const under = someone("resident", { diligence: 0.8 }), over = someone("resident", { diligence: 0.8 });
    stepPsyche(under, 6, says(0.85));
    stepPsyche(over, 6, says(0.86));
    assert.ok(!aimOf(under, "work") && aimOf(over, "work"), "above 0.85");

    // neither at rest from the last one, nor when plenty hold it, is the question even asked of them
    let asked = 0;
    const count = { fearOf: () => 0, session: () => sess, opinion: (...x) => (asked++, mind.opinion(...x)) };
    const rested = keen({ diligence: 0.8 });
    rested.aimRest = { work: clock.t + 100 };
    stepPsyche(rested, 6, count);
    assert.equal(asked, 0, "at rest");
    assert.ok(!aimOf(rested, "work"));
    const crowded = keen({ diligence: 0.8 });
    stepPsyche(crowded, 6, { ...count, shareHolding: () => 0.15 });
    assert.equal(asked, 0, "the city has its share");
    assert.ok(!aimOf(crowded, "work"));
    stepPsyche(crowded, 6, { ...count, shareHolding: () => 0.14 });
    assert.equal(asked, 1);
    assert.ok(aimOf(crowded, "work"), "and with room, it is");
    // the real count, in the real city
    const given = people.filter((x) => !x.aims?.length).slice(0, Math.ceil(people.length * 0.16));
    for (const x of given) x.aims = [{ kind: "work", work: "granary", district: "baixa", key: "k", sid: 901, born: clock.t, until: clock.t + 100 }];
    const late = keen({ diligence: 0.8 });
    think(late);
    for (const x of given) x.aims = [];
    assert.ok(!aimOf(late, "work"), "at most about 15% of the city");

    // to speak up for it is to stake something on it
    const c = (i) => ({ ...mind.talkWith(spoke, null), rng: rng(i), speed: 1, near: null });
    const other = someone("merchant");
    for (let i = 0; i < 60 && !aimOf(spoke, "work").spoke; i++) {
      spoke.spoken = [];
      const r = converse(spoke, other, c(i));
      if (r.turns.some((t) => t.subject === "aim.work" && t.who === spoke)) applyTalk(r, c(i));
    }
    assert.equal(aimOf(spoke, "work").spoke, true, "said so to someone");

    // the vote: won, it stands until the work is up; lost, it is let go, a failure only for whoever spoke for it
    a.key = "granary:baixa";
    for (const x of [lost, spoke]) Object.assign(aimOf(x, "work"), { key: "theatre:baixa", work: "theatre" });
    for (const x of [p, lost, spoke]) (x.ballot = null), (x.say = null);
    city.council.session = null;
    mind.voted(sess, sess.options[0]);
    clock.t += 6;
    for (const x of [p, lost, spoke]) think(x);
    assert.ok(aimOf(p, "work"), "it won: now to see it built");
    assert.ok(!aimOf(lost, "work"), "it lost");
    assert.equal(scarred(lost, "aimFailed"), 0, "and they already have the vote to remember");
    assert.equal(lost.say, null, "no chorus");
    assert.ok(!aimOf(spoke, "work"));
    assert.equal(scarred(spoke, "aimFailed"), 1, "having gone about saying so");
    assert.ok(spoke.say?.text);
    mind.workFinished({ job: "granary" });
    assert.ok(!aimOf(p, "work"), "built");
    assert.equal(scarred(p, "aimMet"), 1);
    // and the governor's veto ends it, on the same terms
    const vetoed = someone("resident"), loud = someone("resident");
    hold(vetoed, "work", { work: "granary", district: "baixa", key: "granary:baixa", sid: 901, won: true });
    hold(loud, "work", { work: "granary", district: "baixa", key: "granary:baixa", sid: 901, won: true, spoke: true });
    mind.vetoed({ id: 901, winner: sess.options[0] });
    assert.ok(!aimOf(vetoed, "work") && !aimOf(loud, "work"));
    assert.equal(scarred(vetoed, "aimFailed"), 0);
    assert.equal(scarred(loud, "aimFailed"), 1);
    // back from a save: the question still open, it is theirs again; settled, they let it go with nothing to remember
    const back = someone("resident"), gone = someone("resident");
    hold(back, "work", { work: "granary", district: "baixa", key: "granary:baixa", sid: null, spoke: true });
    hold(gone, "work", { work: "granary", district: "baixa", key: "old", sid: null, spoke: true });
    city.council.session = sess;
    think(back);
    think(gone);
    assert.equal(aimOf(back, "work")?.sid, 901);
    assert.ok(!aimOf(gone, "work"));
    assert.equal(scarred(gone, "aimFailed"), 0);
  } finally {
    city.council.session = null;
  }
});

test("house is born of what happened, and ends when it should", () => {
  at();
  const p = someone("resident");
  p.wants = { district: "baixa", look: "tiles" };
  think(p);
  const a = aimOf(p, "house");
  assert.ok(a, "envies the neighbour's front");
  assert.equal(a.look, "tiles");
  assert.equal(a.district, "baixa");
  // even if they had already gone and asked before they thought it over
  const quick = someone("resident");
  quick.wants = { district: "baixa", look: "paint" };
  opt(quick, (o) => o.key === "speak").run(quick);
  mind.drop(quick);
  assert.equal(quick.wants, null);
  think(quick);
  assert.ok(aimOf(quick, "house"), "asking is not forgetting");
  // the house done up
  const homed = people.find((x) => mind.homeBid(x) != null);
  p.home = homed.home;
  (city.renovated ||= []).unshift({ bid: mind.homeBid(p), x: p.x, y: p.y, t: clock.t + 1, look: "tiles" });
  clock.t += 6;
  think(p);
  city.renovated.shift();
  assert.ok(!aimOf(p, "house"), "done up");
  assert.equal(scarred(p, "aimMet"), 1);
});

test("fear is born of what happened, and ends when it should", () => {
  at();
  const p = someone("resident", { patience: 0.2 }), steady = someone("resident", { patience: 0.3 });
  p.fear = steady.fear = 0.8;
  think(p);
  think(steady);
  assert.ok(aimOf(p, "fear"), "frightened, and no patience with it");
  assert.ok(!aimOf(steady, "fear"));
  // and however many are frightened, only so many make a purpose of it
  const late = someone("resident", { patience: 0.1 });
  late.fear = 0.8;
  stepPsyche(late, 6, { fearOf: (x) => x.fear, shareHolding: () => 0.2 });
  assert.ok(!aimOf(late, "fear"), "no more than a fifth of the city");
  p.fear = 0.05;
  clock.t += 6;
  think(p);
  assert.ok(aimOf(p, "fear"), "it does not pass in a moment");
  clock.t += DAY;
  think(p);
  assert.ok(!aimOf(p, "fear"), "the fear has passed");
  assert.equal(scarred(p, "aimMet"), 1);
});

test("leave is born of what happened, and ends when it should", () => {
  at();
  const p = someone("resident"), fed = someone("resident");
  const wretched = (x) => Object.assign(x, { hunger: 0.7, mood: -0.7 });
  // (mood drifts as it is thought over: it is held down for the length of the test)
  const hold3 = (x, n, gate = wretched) => {
    for (let s = 0; s < n * DAY; s += 6) (clock.t += 6), gate(x), mind.thinkOver(x, 6);
  };
  hold3(p, 2.9);
  assert.ok(!aimOf(p, "leave"), "not before three days of it");
  hold3(p, 0.2);
  assert.ok(aimOf(p, "leave"), "three days hungry and low");
  hold3(fed, 3.2, (x) => Object.assign(x, { hunger: 0.2, mood: -0.7 }));
  assert.ok(!aimOf(fed, "leave"), "low, but fed, they stay");
  for (const role of ["porter", "builder", "guard", "friar", "shipwright", "merchant"]) {
    const x = people.find((y) => y.role === role) ? someone(role) : null;
    if (!x) continue;
    hold3(x, 3.1);
    assert.ok(!aimOf(x, "leave"), role + " stays by the trade");
  }
  // a meal does not wipe out days of it
  const dips = someone("resident");
  hold3(dips, 2);
  hold3(dips, 0.5, (x) => Object.assign(x, { hunger: 0.2, mood: -0.7 }));
  hold3(dips, 1.4);
  assert.ok(!aimOf(dips, "leave"), "what the meal took off has still to be made up");
  hold3(dips, 0.2);
  assert.ok(aimOf(dips, "leave"));
  // life improves: it is dropped, and is no failure
  const failedBefore = scarred(p, "aimFailed");
  Object.assign(p, { hunger: 0.2, mood: 0 });
  clock.t += 6;
  think(p);
  assert.ok(!aimOf(p, "leave"));
  assert.equal(scarred(p, "aimFailed"), failedBefore);
});

test("fixed roles keep their script: no aims", () => {
  at();
  for (const role of ["crier", "marques", "preacher", "leaving", "seller"]) {
    const p = blank({ id: 88000 + role.length, name: "X", role, kind: "capote", rel: new Map(), x: 70, y: 30, know: {} }, { patience: 0.1, pride: 0.9 });
    p.fear = 0.9;
    p.wants = { district: "baixa", look: "tiles" };
    feel(p, { kind: "theft", who: 1, name: "Rui" });
    think(p);
    assert.deepEqual(p.aims, [], role);
  }
});

test("never more than two aims", () => {
  at();
  const p = someone("resident", { patience: 0.2, pride: 0.9, sociability: 0.9 }, "capote"), q = someone("merchant");
  shortOfHands(p);
  p.fear = 0.9;
  p.wants = { district: "baixa", look: "tiles" };
  feel(p, { kind: "theft", who: q.id, name: q.name });
  for (let i = 0; i < 20; i++) (clock.t += 6), (p.fear = 0.9), think(p);
  assert.equal(p.aims.length, 2);
});

test("an aim about someone who has gone ends, and says so", () => {
  at();
  const p = someone("resident", { pride: 0.8 });
  hold(p, "peace", { who: 987654, name: "Rui Morto" });
  assert.match(aimLine(p), /Rui Morto/, "the name was kept: it is there when the person is not");
  clock.t += 6;
  assert.doesNotThrow(() => think(p));
  assert.equal(p.aims.length, 0);
  assert.equal(scarred(p, "aimFailed"), 1);
  assert.ok(p.say?.text, "says so");
  assert.ok(!p.say.alarm, "not as an alarm");
  // weigh does not stumble on one either, between one thinking over and the next
  hold(p, "score", { who: 987654, name: "Rui Morto" });
  hold(p, "peace", { who: 987655, name: "Ana Morta" });
  assert.doesNotThrow(() => mind.weigh(p));
  assert.equal(aimLine(p).includes("Morto") || aimLine(p).includes("Morta"), true);
});

test("aims hold ids and keys, not text: a save holds nothing to translate, and an old save opens", async () => {
  at();
  const p = someone("resident", { patience: 0.8 }), q = someone("merchant");
  p.rel.set(q.id, { n: 0.8, name: q.name });
  mind.relate(p, q, -2, "quarrel");
  think(p);
  const [a] = p.aims;
  assert.deepEqual(Object.keys(a).sort(), ["born", "kind", "name", "until", "who"]);
  assert.equal(a.name, q.name);
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const { writeSave, loadSave } = await import("../src/save.js");
  p.lonelyFor = 120;
  p.aimRest = { job: clock.t + 200 };
  city.leftT = 50;
  writeSave({ clock, city, people, era: { applied: [] } });
  const data = loadSave();
  const s = data.people.find((x) => x.id === p.id);
  assert.deepEqual(s.aims, [a]);
  assert.equal(s.lonelyFor, 120);
  assert.deepEqual(s.aimRest, p.aimRest);
  assert.equal(data.city.leftT, 50);
  // restored, with rubbish and an old save's nothing
  const before = [...people];
  people.length = 0;
  const c2 = E.createCity(E.makeSites());
  const old = data.people.slice(0, 3).map((x) => ({ ...x }));
  delete old[0].aims;
  delete old[0].lonelyFor;
  old[1].aims = [{ kind: "nonsense" }, null, 7, { kind: "peace", who: "x", name: 5, born: 1, until: 2 }, { kind: "score", who: 3, born: 1, until: 2 }, { kind: "work", work: 7, district: "baixa", born: 1, until: 2 }, { kind: "work", work: "granary", born: 1, until: 2 }, { kind: "house", born: 1, until: 2 }, { kind: "job", born: "soon", until: 2 }, a, { ...a, kind: "friend" }, { ...a, kind: "job" }];
  old[1].aimRest = { job: 500, nonsense: 9, friend: "soon" };
  old[1].scars = [{ kind: "misled", who: 3, name: "R", t: 1, w: -0.7, good: false, stall: "bread", known: true, sour: true, heard: true }];
  old[2].aims = "corrupt";
  old[2].aimRest = 7;
  const saved = old[0];
  saved.aims = [{ kind: "work", work: "granary", district: "baixa", key: "k", sid: 901, born: 1, until: 2e9, spoke: true, won: true, junk: "x" }];
  try {
    initPeople(c2, {}, 0, old);
    assert.deepEqual(people[0].aims, [{ kind: "work", born: 1, until: 2e9, work: "granary", district: "baixa", key: "k", sid: null, won: true, spoke: true }], "the question it was before is asked again");
    assert.equal(people[0].lonelyFor, 0);
    assert.deepEqual(people[0].aimRest, {});
    assert.deepEqual(people[1].aims, [a, { kind: "friend", born: a.born, until: a.until }], "two at most, whole, of kinds that exist");
    assert.deepEqual(people[1].aimRest, { job: 500 });
    assert.deepEqual(people[2].aims, []);
    assert.deepEqual(people[2].aimRest, {});
    for (const x of people) assert.doesNotThrow(() => aimLine(x));
    const { stall, known, sour, heard, thought } = people[1].scars[0];
    assert.deepEqual({ stall, known, sour, heard, thought }, { stall: "bread", known: true, sour: true, heard: true, thought: true }, "a scar comes back as it went");
  } finally {
    people.length = 0;
    people.push(...before);
    initPeople(city, {}, 0, null);
    people.length = 0;
    people.push(...before);
  }
});

test("each aim changes what they would do, and the option says why", () => {
  at();
  // peace: going to X is worth more, for the reason; and X need not be a friend any longer for it to be on the table
  {
    const p = someone("resident", { patience: 0.7 }), q = someone("merchant");
    beside(p, q);
    p.lonely = 0.8;
    p.rel.set(q.id, { n: 1.5, name: q.name, why: "talk" });
    const without = opt(p, (o) => o.about?.who === q.id);
    hold(p, "peace", { who: q.id, name: q.name });
    const withAim = opt(p, (o) => o.about?.who === q.id);
    assert.ok(withAim.u > without.u, `${withAim.u} > ${without.u}`);
    assert.ok(withAim.why.some((w) => w.includes(q.name) && !without.why.includes(w)), withAim.why.join(" | "));
    // fallen out, with no friend option at all: the aim puts it there, and it can win
    const r = someone("resident", { patience: 0.7 }), x = someone("merchant");
    beside(r, x);
    r.rel.set(x.id, { n: -1.4, name: x.name, why: "quarrel" });
    feel(r, { kind: "quarrel", who: x.id, name: x.name });
    assert.ok(!opt(r, (o) => o.about?.who === x.id), "no reason to go without it");
    hold(r, "peace", { who: x.id, name: x.name });
    const seek = opt(r, (o) => o.about?.who === x.id);
    assert.ok(seek && seek.u >= 0.4, "u " + seek?.u);
    assert.ok(seek.why.some((w) => w.includes(x.name)));
    seek.run(r);
    assert.equal(r.whyKey, "seekFriend");
    // moved on by the time they get there: after them, twice, and then they let it be for now
    for (const chase of [true, true, false]) {
      x.x += 8;
      const { arrive } = r.task;
      r.task = null; // (as the walk does on getting there)
      arrive(r);
      assert.equal(!!r.task, chase);
    }
    r.act = null;
    assert.ok(!opt(r, (o) => o.about?.who === x.id), "and not again straight away");
    mind.drop(r);
  }
  // score: X's word is trusted less, what rests on it is worth less, and it says so; and it is not taken in talk
  {
    const p = someone("resident"), q = someone("merchant");
    p.hunger = 0.6;
    const k = { v: true, t: clock.t, from: q.name, fromId: q.id };
    p.know["stall:bread"] = { ...k };
    p.know["stall:fish"] = { v: false, t: clock.t, from: null };
    p.pref = "bread";
    Object.assign(p, { x: nearestShop("bread", p.x, p.y).door[0], y: nearestShop("bread", p.x, p.y).door[1] }); // (no walk to weigh against it)
    const without = mind.trust(p, q.id);
    const u0 = opt(p, (o) => o.key === "eat" && o.about?.stall === "bread")?.u;
    hold(p, "score", { who: q.id, name: q.name });
    assert.ok(mind.trust(p, q.id) < without);
    const eat = opt(p, (o) => o.key === "eat" && o.about?.stall === "bread");
    assert.ok(eat.u < u0, `${eat.u} < ${u0}`);
    assert.ok(eat.why.join(" ").includes(T("mind.aim.score", { who: q.name })), eat.why.join(" | "));
    p.know["stall:cloth"] = { v: true, t: clock.t - 50, from: null };
    q.know["stall:cloth"] = { v: false, t: clock.t, from: null };
    exchange(p, q);
    assert.equal(p.know["stall:cloth"].v, true, "they do not take his word");
  }
  // job: asking at the yard is worth more
  {
    const p = someone("resident", { diligence: 0.4 }, "capote");
    shortOfHands(p);
    const u0 = opt(p, (o) => o.key === "job").u;
    hold(p, "job");
    const o = opt(p, (o) => o.key === "job");
    assert.ok(o.u > u0, `${o.u} > ${u0}`);
    assert.ok(o.why.length >= 2);
  }
  // friend: company is worth more, and there is company to seek even when they have just talked
  {
    const p = someone("resident", { sociability: 0.8 });
    p.lonely = 0.7;
    const u0 = opt(p, (o) => o.key === "company").u;
    hold(p, "friend");
    const o = opt(p, (o) => o.key === "company");
    assert.ok(o.u > u0, `${o.u} > ${u0}`);
    p.lonely = 0;
    assert.ok(opt(p, (o) => o.key === "company"), "still looking");
  }
  // work: goes to watch the work they backed, for that reason
  {
    const p = someone("resident");
    const s = city.sites.find((x) => !x.done);
    const job = s.job;
    s.job = "granary";
    s.workers = 1;
    mind.survey();
    Object.assign(p, { x: s.x + 3, y: s.y });
    const u0 = opt(p, (o) => o.key === "curious" && o.about?.work === "granary")?.u;
    assert.ok(u0, "works nearby to watch");
    hold(p, "work", { work: "granary", district: s.district, key: "k", sid: 0, won: true });
    const o = opt(p, (o) => o.key === "curious" && o.about?.work === "granary");
    assert.ok(o.u > u0, `${o.u} > ${u0}`);
    assert.ok(o.why.length >= 2, o.why.join(" | "));
    s.job = job;
    s.workers = 0;
    mind.survey();
  }
  // house: asks again for it, and not every moment
  {
    const p = someone("resident", { pride: 0.5 });
    p.wants = { district: "baixa", look: "tiles" };
    const u0 = opt(p, (o) => o.key === "speak").u;
    const a = hold(p, "house", { district: "baixa", look: "tiles", tried: clock.t });
    const o = opt(p, (o) => o.key === "speak");
    assert.ok(o.u > u0, `${o.u} > ${u0}`);
    p.wants = null;
    assert.ok(!opt(p, (o) => o.key === "speak"), "just asked");
    a.tried = clock.t - DAY - 1;
    const again = opt(p, (o) => o.key === "speak");
    assert.ok(again, "a day on, they ask again");
    again.run(p);
    assert.ok(a.tried >= clock.t - 1);
    mind.drop(p);
    p.wants = null;
  }
  // fear: the quay less, the church more
  {
    const p = someone("porter", { piety: 0.5, diligence: 0.5 }, "sailor");
    const u0 = opt(p, (o) => o.key === "work").u;
    assert.ok(!opt(p, (o) => o.key === "pray"), "they do not pray as a rule");
    hold(p, "fear");
    const work = opt(p, (o) => o.key === "work"), pray = opt(p, (o) => o.key === "pray");
    assert.ok(work.u < u0, `${work.u} < ${u0}`);
    assert.ok(work.why.length >= 1);
    assert.ok(pray.u > 0.2, "u " + pray?.u);
    assert.ok(pray.why.length >= 1);
    // a ship to unload is the quay too
    p.aims = [];
    p.know["ship:" + BERTHS[0].id] = { v: { name: "Santa Rita", goods: ["timber"] }, t: clock.t, from: null };
    const u1 = opt(p, (o) => o.key === "work").u;
    hold(p, "fear");
    assert.ok(opt(p, (o) => o.key === "work").u < u1);
  }
  // leave: in the end, an option of its own
  {
    const p = someone("resident");
    const a = hold(p, "leave");
    a.born = clock.t - 2 * DAY;
    city.leftT = -Infinity;
    assert.ok(opt(p, (o) => o.key === "leave")?.why.length, "the option says why");
    a.born = clock.t;
    assert.ok(!opt(p, (o) => o.key === "leave"), "it takes them a while to go through with it");
  }
});

test("at most two reasons are added to any one option, and each change has its reason", () => {
  at();
  const p = someone("resident", { sociability: 0.9 }), q = someone("merchant");
  beside(p, q);
  p.lonely = 0.9;
  p.rel.set(q.id, { n: 1.5, name: q.name, why: "talk" });
  const plain = opt(p, (o) => o.about?.who === q.id);
  p.mood = -0.9;
  feel(p, { kind: "helped", who: q.id, name: q.name });
  hold(p, "friend");
  hold(p, "peace", { who: q.id, name: q.name });
  const o = opt(p, (o) => o.about?.who === q.id);
  assert.equal(o.why.length, plain.why.length + 2, o.why.join(" | "));
  assert.ok(o.u > plain.u * 1.5 * 1.5 - 0.01, "the third, which it had no room to give a reason for, was not made: " + o.u);
});

test("urgency comes first", () => {
  at();
  const aims = (p, q) => {
    hold(p, "peace", { who: q.id, name: q.name });
    hold(p, "friend");
  };
  // hunger above 0.85: every option as it would be
  {
    const p = someone("resident", { sociability: 0.9, patience: 0.8 }), q = someone("merchant");
    beside(p, q);
    p.hunger = 0.9;
    learn(p, "stall:bread", true);
    const without = mind.weigh(p).map((o) => [o.key, o.u]);
    aims(p, q);
    const all = mind.weigh(p);
    assert.deepEqual(all.map((o) => [o.key, o.u]), without);
    assert.equal([...all].sort((a, b) => b.u - a.u)[0].key, "eat");
  }
  // a fire they know of: nothing the aims offer stands in its way
  {
    const p = someone("resident", { sociability: 0.9, patience: 0.8, diligence: 0.2 }), q = someone("merchant");
    beside(p, q);
    const fire = { bid: 3, x: p.x + 6, y: p.y, district: "baixa" };
    (city.fires ||= []).push(fire);
    p.know["fire:3"] = { v: true, t: clock.t, from: null };
    const without = mind.weigh(p).map((o) => [o.key, o.u]);
    aims(p, q);
    const all = mind.weigh(p);
    city.fires.pop();
    assert.deepEqual(all.map((o) => [o.key, o.u]), without);
    assert.ok(all.find((o) => o.key === "fire"));
    assert.equal([...all].sort((a, b) => b.u - a.u)[0].key, without.sort((a, b) => b[1] - a[1])[0][0]);
    assert.ok(!all.some((o) => o.about?.who === q.id), "the aim offers nothing of its own");
  }
  // the ground shaking
  {
    const p = someone("resident", { patience: 0.8 }), q = someone("merchant");
    beside(p, q);
    p.y = 60; // (inland)
    city.quake = { t: clock.t, strong: true, n: 1 };
    aims(p, q);
    const all = mind.weigh(p);
    city.quake = null;
    assert.ok(!all.some((o) => o.about?.who === q.id), "not while the ground shakes");
  }
  // hurt: they rest, whatever they had in mind
  {
    const p = someone("resident", { patience: 0.8 }), q = someone("merchant");
    beside(p, q);
    p.injured = clock.t + 100;
    aims(p, q);
    assert.ok(!mind.weigh(p).some((o) => o.about?.who === q.id));
  }
  // hungry enough to go and eat: it can wait, leaving apart
  {
    const p = someone("resident", { patience: 0.8 }), q = someone("merchant");
    beside(p, q);
    p.hunger = 0.75;
    aims(p, q);
    assert.ok(!mind.weigh(p).some((o) => o.about?.who === q.id));
  }
});

test("work stays above 80% of its worth with an aim in hand", () => {
  at();
  const p = someone("porter", { diligence: 0.9 }, "sailor");
  const worth = opt(p, (o) => o.key === "work").u;
  assert.ok(worth > 0.1);
  hold(p, "fear");
  hold(p, "leave");
  feel(p, { kind: "theft", who: 1, name: "Rui" });
  p.mood = -1;
  const now = opt(p, (o) => o.key === "work").u;
  assert.ok(now >= Math.floor(worth * 80) / 100, `${now} of ${worth}`);
  assert.ok(now < worth, "and it did lower it");
  // a fright and a wrong together would take it lower: the floor is what holds it
  const held = bend(p, [{ key: "work", u: 0.5, label: "w", why: [], run() {}, keys: [], at: null, about: { quay: true, who: 1 } }], { injured: () => false, fearOf: () => 0 });
  assert.equal(held[0].u, 0.4);
  // and no aim of a builder's takes the top place from good work
  const b = someone("builder", { diligence: 1, patience: 0.8 }), q = someone("merchant");
  beside(b, q);
  const site = city.sites.find((s) => !s.done && (!s.b || s.b.shown));
  for (const [g, n] of Object.entries(E.missing(site))) site.got[g] = (site.got[g] || 0) + n;
  hold(b, "peace", { who: q.id, name: q.name });
  hold(b, "friend");
  const all = mind.weigh(b).sort((x, y) => y.u - x.u);
  assert.equal(all[0].key, "work", all.map((o) => o.key + o.u).join(" "));
  // nor from indifferent work: the aim waits for when the work is done
  const idle = someone("builder", { diligence: 0.2, patience: 0.9, sociability: 0.9 }), r = someone("merchant");
  beside(idle, r);
  hold(idle, "peace", { who: r.id, name: r.name });
  hold(idle, "friend");
  const some = mind.weigh(idle).sort((x, y) => y.u - x.u);
  assert.equal(some[0].key, "work", some.map((o) => o.key + o.u).join(" "));
  assert.ok(some[1].u <= some[0].u - 0.05 + 0.001, "and not so close that a whim would do it");
  assert.ok(some.some((o) => o.about?.who === r.id), "it is still there to be done");
  // what they would do anyway is lifted only as far as the work
  const lifted = someone("builder", { diligence: 0.2, sociability: 0.6 });
  lifted.lonely = 0.75;
  const alone = opt(lifted, (o) => o.key === "company").u, job = opt(lifted, (o) => o.key === "work").u;
  assert.ok(alone * 1.5 > job && alone < job - 0.05, `company ${alone}, work ${job}`);
  hold(lifted, "friend");
  assert.ok(Math.abs(opt(lifted, (o) => o.key === "company").u - (job - 0.05)) < 0.011);
  // and someone waiting about for a ship has nothing to leave
  const waiting = someone("porter", { diligence: 0, patience: 0.9 }, "sailor"), t = someone("merchant");
  beside(waiting, t);
  hold(waiting, "peace", { who: t.id, name: t.name });
  assert.equal(mind.weigh(waiting).sort((x, y) => y.u - x.u)[0].about?.who, t.id);
});

test("leaving is rare: at most one a day, never below 80%", () => {
  at();
  city.leftT = -Infinity;
  const settled = () => people.filter((p) => !["crier", "marques", "leaving", "preacher", "tourist"].includes(p.role)).length;
  const was = city.people0;
  try {
    city.people0 = settled();
    const a = someone("resident"), b = someone("resident"), c = someone("resident");
    const crier = people.find((p) => p.role === "crier") || blank({ id: 88100, name: "C", role: "crier", rel: new Map(), know: {}, x: 70, y: 30 });
    assert.equal(mind.canLeave(crier), false, "never a fixed role");
    for (const role of ["porter", "builder", "guard", "friar", "shipwright", "merchant", "seller"]) {
      const x = people.find((y) => y.role === role);
      if (x) assert.equal(mind.canLeave(x), false, "nor " + role);
    }
    // and it stays under real work in hand, should someone with some hold it all the same
    const added = [];
    const worker = someone("resident");
    hold(worker, "leave").born = clock.t - 2 * DAY;
    bend(worker, [{ key: "work", u: 0.5, label: "w", why: [], run() {}, keys: [], at: null }], { add: (key, u) => added.push([key, u]), canLeave: () => true, injured: () => false });
    assert.deepEqual(added, [["leave", 0.45]]);
    worker.aims = [];
    assert.equal(mind.canLeave(a), true);
    const home = a.home;
    mind.leaveLisbon(a);
    assert.equal(a.role, "leaving");
    assert.ok(a.leaveTo);
    assert.equal(a.home, home, "their door stays where it is, for whoever comes next");
    assert.equal(mind.canLeave(b), false, "one a day in the city");
    mind.leaveLisbon(b);
    assert.equal(b.role, "resident", "and asking does not make it so");
    clock.t += DAY - 1;
    assert.equal(mind.canLeave(b), false);
    clock.t += 2;
    assert.equal(mind.canLeave(b), true, "the next day, another may");
    // one short of the floor
    city.people0 = Math.floor((settled() - 1) / 0.8) + 1;
    assert.ok(settled() - 1 < city.people0 * 0.8);
    assert.equal(mind.canLeave(c), false, "never below 80%");
    city.people0 = settled();
    assert.equal(mind.canLeave(c), true);
    // through the real weighing: chosen, they go; and the leaver's aim counts as met
    city.leftT = -Infinity;
    const l = hold(c, "leave");
    l.born = clock.t - 2 * DAY;
    const o = opt(c, (x) => x.key === "leave");
    o.run(c);
    assert.equal(c.role, "leaving");
    assert.equal(scarred(c, "aimMet"), 1);
    assert.deepEqual(c.aims, [], "goes with nothing left to want");
    // anyone with an aim about them is told by their absence
    const z = someone("merchant", { pride: 0.8 });
    hold(z, "score", { who: a.id, name: a.name });
    mind.remove(a);
    clock.t += 6;
    think(z);
    assert.ok(!aimOf(z, "score"));
    assert.equal(scarred(z, "aimFailed"), 1);
  } finally {
    city.people0 = was;
    city.leftT = -Infinity;
    for (const p of people) if (p.role === "leaving") p.role = "resident";
  }
});

test("meeting an aim leaves a memory and raises the mood; failing lowers it", () => {
  at();
  const steady = (p) => {
    for (let i = 0; i < 40; i++) (clock.t += 6), mind.thinkOver(p, 6);
    return p.mood;
  };
  const glad = someone("resident"), sad = someone("resident"), same = someone("resident");
  hold(glad, "friend");
  glad.rel.set(same.id, { n: 2, name: same.name });
  hold(sad, "peace", { who: 987654, name: "Rui" });
  const [g, s, n] = [steady(glad), steady(sad), steady(same)];
  assert.equal(scarred(glad, "aimMet"), 1);
  assert.equal(scarred(sad, "aimFailed"), 1);
  assert.ok(g > n + 0.1, `${g} against ${n}`);
  assert.ok(s < n - 0.03, `${s} against ${n}`);
});

test("one tremor behind them, a fed person sits near -0.3; more of them, and what was only heard of, add little", () => {
  at();
  const settle = (p) => {
    for (let i = 0; i < 25; i++) (clock.t += 6), mind.thinkOver(p, 6);
    return p.mood;
  };
  const one = someone("merchant");
  feel(one, { kind: "tremor" });
  const m1 = settle(one);
  assert.ok(m1 < -0.2 && m1 > -0.35, "one tremor: " + m1);
  const three = someone("merchant");
  for (let i = 0; i < 3; i++) feel(three, { kind: "tremor" });
  const m3 = settle(three);
  assert.ok(m3 > -0.5 && m3 < m1, "three: " + m3);
  // a thief talked of all over town
  const told = someone("merchant", { pride: 0.1 });
  for (let i = 0; i < 6; i++) feel(told, { kind: "theft", who: 5000 + i, name: "T" + i, heard: true });
  assert.equal(told.scars[0].w, -0.9 * 0.25);
  const mt = settle(told);
  assert.ok(mt > -0.2, "hearsay: " + mt);
  const robbed = someone("merchant", { pride: 0.1 });
  feel(robbed, { kind: "theft", who: 5000, name: "T" });
  assert.ok(settle(robbed) < mt - 0.1, "being robbed is another thing");
});

test("they talk of it, in their own words, and of a person only behind their back", () => {
  at();
  const says = (p, q, subject) => {
    let n = 0;
    for (let i = 0; i < 80; i++) {
      p.spoken = [];
      const r = converse(p, q, { ...mind.talkWith(p, null), rng: rng(i), speed: 1, near: null });
      for (const t of r.turns) if (t.subject === subject && t.who === p) (n++, assert.ok(!/\{\w+\}/.test(t.text), t.text));
    }
    return n;
  };
  const q = someone("merchant"), target = someone("merchant");
  for (const [kind, o] of [
    ["peace", { who: target.id, name: target.name }],
    ["score", { who: target.id, name: target.name }],
    ["job", {}],
    ["friend", {}],
    ["work", { work: "granary", district: "baixa", key: "k", sid: 1 }],
    ["house", { district: "baixa", look: "tiles" }],
    ["fear", {}],
    ["leave", {}],
  ]) {
    const p = someone("resident");
    assert.equal(says(p, q, "aim." + kind), 0, kind + " unheld");
    hold(p, kind, o);
    assert.ok(says(p, q, "aim." + kind) > 0, kind + " comes up");
    if (o.who) {
      if (kind === "peace") assert.equal(says(p, target, "aim." + kind), 0, "not to the very one");
      else assert.equal(says(p, target, "aim." + kind), 0, "not to the very one");
    }
  }
  // the name, in the sentence
  const p = someone("resident");
  hold(p, "score", { who: target.id, name: target.name });
  let named = false;
  for (let i = 0; i < 60 && !named; i++) named = converse(p, q, { ...mind.talkWith(p, null), rng: rng(i), speed: 1, near: null }).turns.some((t) => t.subject === "aim.score" && t.text.includes(target.name));
  assert.ok(named);
});

test("aimLine is one line, or nothing", () => {
  at();
  const p = someone("resident");
  assert.equal(aimLine(p), null);
  assert.equal(aimLine({}), null);
  for (const [kind, o] of [["peace", { who: 1, name: "Dom António da Silva" }], ["score", { who: 1, name: "Dom António da Silva" }], ["job", {}], ["friend", {}], ["work", { work: "granary", district: "baixa" }], ["house", { look: "tiles", district: "baixa" }], ["fear", {}], ["leave", {}]]) {
    p.aims = [];
    hold(p, kind, o);
    const line = aimLine(p);
    assert.equal(typeof line, "string");
    assert.ok(line.length > 8 && line.length <= 46, `${kind}: ${line}`); // (what the panel holds on one line)
    assert.ok(!line.includes("\n") && !line.includes("{") && !line.startsWith("ui."), line);
    if (o.who) assert.ok(line.includes(o.name), line);
  }
  // two in hand: still the one line
  p.aims = [];
  hold(p, "job");
  hold(p, "fear");
  assert.ok(!aimLine(p).includes("\n"));
  assert.equal(aimLine(p), (p.aims = [p.aims[0]], aimLine(p)));
});

test("every aim line reads in both languages", () => {
  const script = `globalThis.location = { search: "?lang=" + process.argv[1] };
    const { T } = await import(${JSON.stringify(new URL("../src/text.js", import.meta.url).href)});
    const kinds = ${JSON.stringify(AIM_KINDS)};
    console.log(JSON.stringify([...kinds.flatMap((k) => ["ui.aim." + k, "mind.aim." + k]), "goal.peace", "goal.leave", "ev.leftLisbon"].map((k) => [k, T(k, { who: "Rui", work: "x" })])));`;
  const read = (lang) => JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", script, lang], { encoding: "utf8" }));
  const en = read("en"), pt = read("pt");
  for (const [i, [k, v]] of en.entries()) {
    assert.notEqual(v, k, "no English for " + k);
    assert.notEqual(pt[i][1], k, "no Portuguese for " + k);
    assert.notEqual(pt[i][1], v, k + " is not translated");
    assert.ok(!/\{\w+\}/.test(v + pt[i][1]), k);
  }
});

test("the psyche alone, with no city at hand, still does no harm", () => {
  const p = { id: 1, name: "Ana", mood: 0, hunger: 0, fear: 0 };
  clock.t += 6;
  assert.doesNotThrow(() => stepPsyche(p, 6, { fearOf: () => 0 }));
  assert.equal(p.aims, undefined);
});
