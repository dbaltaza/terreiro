// Two people in the street: what they say to each other, how it ends, and what it leaves behind.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import { rng } from "../src/iso.js";
import { converse, applyTalk, SUBJECTS, talkTime, pace } from "../src/talk.js";
import { T, waysOf } from "../src/text.js";
import * as E from "../src/economy.js";
import { initPeople, people, learn, mind, feelQuake } from "../src/agents.js";
import { clock, anim } from "../src/time.js";
import en from "../src/linedata.en.js";

let nextId = 1;
const TRAITS = { patience: 0.5, piety: 0.3, pride: 0.5, sociability: 0.5, curiosity: 0.5, diligence: 0.5 };
const person = (o = {}) => {
  const id = nextId++;
  return { id, name: "N" + id, voice: "blunt", role: "resident", kind: "capote", fem: false, rel: new Map(), hunger: 0, energy: 1, ...o, traits: { ...TRAITS, ...o.traits } };
};
const ctx = (seed, o = {}) => ({ h: 10, year: 1770, month: 5, fearOf: (p) => p.fear || 0, rng: rng(seed), session: null, news: null, speed: 1, ...o });
const feels = (a, b, n) => a.rel.set(b.id, { n, name: b.name, why: "talk" });
const say = (intent) => (t) => t.subject === intent;

test("a conversation has two to five turns, by two people in turn, and always ends", () => {
  const r = rng(5);
  for (let i = 0; i < 2000; i++) {
    const traits = () => ({ patience: r(), piety: r(), pride: r(), sociability: r(), curiosity: r(), diligence: r() });
    const mood = () => r() * 2 - 1;
    const p = person({ traits: traits(), voice: ["blunt", "devout", "talkative", "complaining"][i % 4], mood: mood(), hunger: r(), energy: r(), fear: r() < 0.3 ? r() : 0, anger: r() < 0.3 ? r() : 0 });
    const q = person({ traits: traits(), voice: ["talkative", "blunt", "complaining", "devout"][i % 4], mood: mood(), hunger: r(), energy: r(), fear: r() < 0.3 ? r() : 0 });
    if (i % 3 === 0) feels(q, p, r() * 4 - 2);
    if (i % 5 === 0) feels(p, q, r() * 4 - 2);
    const { turns } = converse(p, q, ctx(i));
    assert.ok(turns.length >= 2 && turns.length <= 5, `${turns.length} turns`);
    turns.forEach((t, k) => {
      assert.ok(t.who === p || t.who === q);
      assert.ok(t.text && t.text.length <= 90, t.text);
      assert.equal(t.after, k * 1.9);
      if (k) assert.notEqual(t.who, turns[k - 1].who, "they speak in turn");
    });
  }
});

test("someone they fell out with gets short answers", () => {
  for (const both of [false, true])
    for (const who of ["listener", "opener"])
      for (let i = 0; i < 300; i++) {
        const [p, q] = [person(), person()];
        if (who === "listener" || both) feels(q, p, -0.8);
        if (who === "opener" || both) feels(p, q, -0.8);
        const { turns } = converse(p, q, ctx(i));
        assert.equal(turns.at(-1).subject, "cutShort");
        assert.ok(turns.length <= 3, `${turns.length} turns`);
        assert.ok(!turns.some(say("greet")), "no good morning for them");
      }
});

test("friends agree more than strangers", () => {
  const share = (rel) => {
    let n = 0;
    for (let i = 0; i < 500; i++) {
      const [p, q] = [person({ proud: 0.9 }), person()]; // (something said to agree with or not)
      if (rel) feels(q, p, rel);
      const { turns } = converse(p, q, ctx(i));
      if (["agree", "reply.proud"].includes(turns[1].subject)) n++;
    }
    return n / 500;
  };
  const friends = share(2),
    strangers = share(0);
  assert.ok(friends > strangers + 0.15, `${friends} against ${strangers}`);
});

test("the frightened are consoled by the steady", () => {
  let consoled = 0;
  for (let i = 0; i < 300; i++) {
    const p = person({ fear: 0.9 }),
      q = person({ traits: { patience: 0.85 } });
    const { turns } = converse(p, q, ctx(i));
    assert.equal(turns[0].who, p);
    assert.equal(turns[0].subject, "fear", "the fright comes first");
    if (["console", "reply.fear"].includes(turns[1].subject)) consoled++;
  }
  assert.equal(consoled, 300);
  // and the frightened share it
  const { turns } = converse(person({ fear: 0.9 }), person({ fear: 0.8 }), ctx(3));
  assert.equal(turns[1].subject, "fear");
});

test("nobody is left talking to the air: the last turn is never something just brought up", () => {
  const raised = new Set(SUBJECTS.map((r) => r.intent).filter((i) => i !== "greet"));
  for (let i = 0; i < 5000; i++) {
    const talky = i % 2 ? "talkative" : "blunt";
    const { turns } = converse(person({ hunger: 0.8, voice: talky, proud: 0.5 }), person({ energy: 0.2, fear: i % 3 ? 0 : 0.5, voice: talky, anger: 0.5 }), ctx(i));
    assert.ok(!raised.has(turns.at(-1).subject), turns.map((t) => t.subject).join(">"));
  }
});

test("usually a reply is about the thing said: about two in three of the friendly ones name it", () => {
  let named = 0,
    plain = 0;
  for (let i = 0; i < 1500; i++) {
    const { turns } = converse(person({ hunger: 0.9 }), person(), ctx(i));
    const reply = turns[1].subject;
    if (reply === "reply.hunger") named++;
    if (["agree", "console"].includes(reply)) plain++;
  }
  const share = named / (named + plain);
  assert.ok(share > 0.55 && share < 0.78, `${share}`);
});

test("each subject has its own reply", () => {
  const cases = { fear: { fear: 0.9 }, hunger: { hunger: 0.9 }, anger: { anger: 0.9 }, tired: { energy: 0.1 }, proud: { proud: 0.9 } };
  for (const [subject, o] of Object.entries(cases)) {
    let seen = false;
    for (let i = 0; i < 200 && !seen; i++) seen = converse(person(o), person({ traits: { patience: 0.9 } }), ctx(i)).turns[1].subject === "reply." + subject;
    assert.ok(seen, subject);
  }
  // the good that is dear can be named in the answer
  let named = false;
  for (let i = 0; i < 2000 && !named; i++) {
    const { turns } = converse(person({ hunger: 0.4 }), person(), ctx(i, { dear: "saffron" }));
    named = turns.some((t) => t.subject === "reply.dear" && /saffron/i.test(t.text));
  }
  assert.ok(named);
});

test("after a reply on the subject, one with more to say on it stays on it", () => {
  let stayed = 0,
    moved = 0;
  for (let i = 0; i < 1500; i++) {
    const { turns } = converse(person({ hunger: 0.9, voice: "talkative", energy: 0.1 }), person({ voice: "talkative" }), ctx(i));
    if (turns[1].subject !== "reply.hunger" || !turns[2]) continue;
    if (turns[2].subject === "hunger") stayed++;
    else if (SUBJECTS.some((r) => r.intent === turns[2].subject)) moved++;
  }
  assert.ok(stayed > 100, `${stayed} stayed`);
  assert.equal(moved, 0, "no other subject straight after");
});

test("the answer to news depends on what the listener knows", () => {
  const replies = (heard) => {
    const seen = {};
    for (let i = 0; i < 600; i++) {
      const [p, q] = [person(), person()];
      const r = converse(p, q, ctx(i, { news: { teller: p, key: "ship", vars: { res: "stone" }, heard } }));
      seen[r.turns[1].subject] = (seen[r.turns[1].subject] || 0) + 1;
    }
    return seen;
  };
  const among = (o, k) => (o[k] || 0) / Object.values(o).reduce((a, b) => a + b, 0);
  assert.ok(among(replies("new"), "reply.newsNew") > 0.45);
  assert.ok(among(replies("known"), "reply.newsKnown") > 0.45);
  assert.ok(among(replies("against"), "reply.newsAgainst") > 0.45);
  assert.equal(replies("new")["reply.newsKnown"], undefined);
  assert.equal(replies("known")["reply.newsNew"], undefined);
  assert.equal(replies("against")["reply.newsKnown"], undefined);
});

test("the hurried have shorter talks than the idle", () => {
  const mean = (hurried) => {
    let n = 0;
    for (let i = 0; i < 800; i++) {
      const [p, q] = [person({ voice: "talkative" }), person({ voice: "talkative" })];
      n += converse(p, q, ctx(i, { hurried: (x) => hurried === "both" || (hurried === "one" && x === p) })).turns.length;
    }
    return n / 800;
  };
  const idle = mean("none");
  assert.ok(idle > mean("one") + 0.4, `${idle} against ${mean("one")}`);
  assert.ok(mean("one") >= mean("both"));
});

test("those in a hurry bring up nothing new, and go with a goodbye or a short word", () => {
  for (let i = 0; i < 500; i++) {
    const [p, q] = [person({ voice: "talkative" }), person({ voice: "talkative" })];
    const { turns } = converse(p, q, ctx(i, { hurried: () => true }));
    assert.ok(turns.length <= 4, turns.map((t) => t.subject).join(">"));
    for (const [k, t] of turns.entries()) if (k > 1) assert.ok(["part", "cutShort"].includes(t.subject), turns.map((x) => x.subject).join(">"));
  }
});

test("being in a hurry is no reason to be rude: a short word only after hard words", () => {
  for (let i = 0; i < 800; i++) {
    const quick = { voice: "talkative", traits: { patience: 0.1 } };
    const { turns } = converse(person(quick), person(quick), ctx(i, { hurried: () => true }));
    turns.forEach((t, k) => {
      if (t.subject === "cutShort") assert.ok(["disagree", "mock"].includes(turns[k - 1].subject), turns.map((x) => x.subject).join(">"));
    });
  }
});

test("a greeting that promises more is not said when nothing follows it", () => {
  const PROMISES = /very person|so much to tell|looking for you all|at last, /i;
  let bare = 0;
  for (let i = 0; i < 3000; i++) {
    const { turns } = converse(person({ voice: "talkative" }), person({ voice: "blunt" }), ctx(i));
    if (turns.some((t) => t.subject !== "greet" && t.subject !== "part")) continue;
    bare++;
    for (const t of turns) assert.ok(!PROMISES.test(t.text), t.text);
  }
  assert.ok(bare > 20, `${bare} with nothing in them`);
});

test("whoever has most on their mind speaks first", () => {
  const p = person(),
    q = person({ fear: 0.9 });
  const { turns } = converse(p, q, ctx(1));
  assert.equal(turns[0].who, q);
});

test("the talkative go on longer than the blunt", () => {
  const mean = (voice) => {
    let n = 0;
    for (let i = 0; i < 800; i++) n += converse(person({ voice }), person({ voice }), ctx(i)).turns.length;
    return n / 800;
  };
  const talkers = mean("talkative"),
    blunt = mean("blunt");
  assert.ok(talkers > blunt + 0.4, `${talkers} against ${blunt}`);
});

test("a friendly talk raises the relationship, a quarrel lowers it", () => {
  const on = (r, a, b) => r.effects.filter((e) => e.on === a && e.with === b).reduce((s, e) => s + (e.rel || 0), 0);
  let warm = 0,
    cold = 0;
  for (let i = 0; i < 500; i++) {
    const [p, q] = [person(), person()];
    feels(q, p, i % 2 ? -0.8 : 1.5);
    const r = converse(p, q, ctx(i));
    const quarrel = r.turns.some((t) => ["cutShort", "mock", "disagree"].includes(t.subject));
    const friendly = r.turns.some((t) => t.subject === "agree" || t.subject.startsWith("reply.")) && !quarrel;
    if (friendly) (warm++, assert.ok(on(r, p, q) > 0 && on(r, q, p) > 0, JSON.stringify(r.turns.map((t) => t.subject))));
    if (r.turns.at(-1).subject === "cutShort") (cold++, assert.ok(on(r, p, q) < 0 && on(r, q, p) < 0));
    assert.ok(r.effects.every((e) => !e.mood || Math.abs(e.mood) <= 0.15), "mood moves by a small amount");
  }
  assert.ok(warm > 20 && cold > 20, `${warm} warm, ${cold} cold`);
});

test("applying a talk changes the relation through the city's own hand, and keeps mood within bounds", () => {
  const [p, q] = [person({ mood: 0.99 }), person({ mood: -0.99 })];
  const calls = [];
  applyTalk({ turns: [], effects: [{ on: p, with: q, rel: 0.3, why: "talk", mood: 0.5 }, { on: q, with: p, rel: -0.2, why: "words", mood: -0.5 }, { on: person(), mood: 0.05 }] }, { relate: (...a) => calls.push(a) });
  assert.equal(p.mood, 1);
  assert.equal(q.mood, -1);
  assert.deepEqual(calls, [[p, q, 0.3, "talk"], [q, p, -0.2, "words"]]);
});

test("news told comes as the first turn, in the teller's words", () => {
  const [p, q] = [person(), person()];
  const vars = { res: "stone" };
  const { turns } = converse(p, q, ctx(2, { news: { teller: q, key: "ship", vars } }));
  assert.equal(turns[0].who, q, "the teller speaks first, whoever stopped whom");
  const ship = waysOf("ship").map((k) => T("say." + k, vars));
  assert.ok(ship.length >= 3 && ship.includes(turns[0].text), turns[0].text);
  assert.equal(turns[0].subject, "news");
  // what someone comes to say about the vote is a view, and answered as one
  const view = converse(p, q, ctx(2, { news: { teller: p, key: "vote", vars: { what: "A fountain" }, view: true } }));
  assert.equal(view.turns[0].subject, "workView");
  assert.equal(view.turns[0].text, T("say.vote", { what: "A fountain" }));
  // and news is answered with news, when the other has some
  const both = converse(p, q, ctx(2, { news: { teller: p, key: "ship", vars, also: { teller: q, key: "preacher", vars: {} } } }));
  assert.deepEqual(both.turns.slice(0, 2).map((t) => t.who), [p, q]);
  assert.ok(ship.includes(both.turns[0].text), both.turns[0].text);
  assert.ok(waysOf("preacher").map((k) => T("say." + k)).includes(both.turns[1].text), both.turns[1].text);
});

test("above speed 8 there is one turn and the same effects", () => {
  for (let i = 0; i < 200; i++) {
    const make = () => [person({ id: 1, hunger: 0.8, voice: "talkative" }), person({ id: 2, voice: "talkative" })];
    const slow = make(),
      fast = make();
    const a = converse(...slow, ctx(i)),
      b = converse(...fast, ctx(i, { speed: 16 }));
    assert.equal(b.turns.length, 1);
    assert.equal(b.turns[0].after, 0);
    const plain = (r, [x]) => r.effects.map((e) => ({ ...e, on: e.on === x ? 1 : 2, with: e.with && (e.with === x ? 1 : 2) }));
    assert.deepEqual(plain(b, fast), plain(a, slow));
  }
});

test("at speed 8 and below the turns are all shown; the stay lasts as long as they do, and is cut down at speed", () => {
  assert.equal(talkTime(3, 1), 1.2 + 3 * 1.9);
  assert.equal(talkTime(3, 2), 1.2 + 3 * 1.9 * 2, "at speed 2 they stand long enough to be read");
  assert.equal(talkTime(3, 8), talkTime(3, 2), "and no longer at speed 8");
  assert.equal(talkTime(1, 32), 1.2 + 1.9);
  assert.equal(pace(1), 1);
  assert.equal(pace(2), 1);
  assert.equal(pace(4), 2);
});

test("nobody answers a greeting by agreeing with it, or goes on after a cold word", () => {
  for (let i = 0; i < 1000; i++) {
    const q = person({ voice: "talkative" }),
      p = person({ voice: "talkative" });
    if (i % 4 === 0) feels(p, q, 1);
    const { turns } = converse(p, q, ctx(i));
    turns.forEach((t, k) => {
      if (!k) return;
      const before = turns[k - 1].subject;
      if (before === "greet" && k === 1) assert.equal(t.subject, "greet");
      assert.notEqual(before, "cutShort");
      assert.notEqual(before, "forgive");
      if (before === "apology") assert.ok(["forgive", "cutShort"].includes(t.subject));
      if (before === "part") assert.equal(t.subject, "part");
    });
    assert.ok(turns.filter(say("part")).length <= 2);
  }
});

test("nobody says the same thing as the other in one conversation, nor what was just said nearby", () => {
  for (let i = 0; i < 300; i++) {
    const { turns } = converse(person({ voice: "talkative" }), person({ voice: "talkative" }), ctx(i));
    assert.equal(new Set(turns.map((t) => t.text)).size, turns.length, turns.map((t) => t.text).join(" / "));
  }
  const asked = [];
  const { turns } = converse(person(), person(), ctx(1, { near: (t) => (asked.push(t), false) }));
  assert.ok(asked.length && turns.every((t) => asked.includes(t.text)), "the neighbours are asked about the very sentence said");
});

// (a close such as "Who listens?" wants no answer)
const rhetorical = Object.values(en).flat().filter((f) => f.part === "close").map((f) => f.t);
test("a question is answered by more than a nod, and nobody leaves on one", () => {
  for (let i = 0; i < 1500; i++) {
    const { turns } = converse(person({ voice: i % 2 ? "talkative" : "complaining" }), person({ voice: i % 3 ? "talkative" : "blunt" }), ctx(i));
    turns.forEach((t, k) => {
      if (!t.text.endsWith("?") || rhetorical.some((c) => t.text.endsWith(c))) return;
      const next = turns[k + 1];
      assert.ok(next, `the last word was a question: ${t.text}`);
      assert.ok(!["agree", "disagree", "doubt", "console", "mock"].includes(next.subject), `${t.text} / ${next.text}`);
    });
  }
});

test("plain news is believed or not, and nobody laughs at it", () => {
  for (let i = 0; i < 500; i++) {
    const [p, q] = [person(), person({ traits: { patience: 0.1, pride: 0.9 } })];
    const { turns } = converse(p, q, ctx(i, { news: { teller: p, key: "ship", vars: { res: "stone" } } }));
    assert.notEqual(turns[1].subject, "mock");
  }
});

test("nobody says what was just said to them, with an opening or without; and a goodbye is no answer to a question", () => {
  const r = rng(12);
  for (let i = 0; i < 1500; i++) {
    const traits = () => ({ patience: r(), piety: r(), pride: r(), sociability: r(), curiosity: r(), diligence: r() });
    const voice = () => ["blunt", "devout", "talkative", "complaining"][Math.floor(r() * 4)];
    const p = person({ traits: traits(), voice: voice(), kind: "elder", hunger: r(), energy: r() }),
      q = person({ traits: traits(), voice: voice(), kind: "elder", hunger: r(), energy: r() });
    const { turns } = converse(p, q, ctx(i, { aloud: r }));
    turns.forEach((t, k) => {
      for (const o of turns.slice(0, k)) assert.ok(!t.text.toLowerCase().includes(o.text.toLowerCase()), `${o.text} / ${t.text}`);
      // (and not with an opening on one and a close on the other)
      for (const o of turns.slice(0, k)) {
        const words = (s) => new Set(s.toLowerCase().match(/\p{L}+/gu) || []);
        const [a, b] = [words(o.text), words(t.text)];
        if (Math.min(a.size, b.size) >= 4) assert.ok([...a].filter((w) => b.has(w)).length / Math.min(a.size, b.size) < 0.75, `${o.text} / ${t.text}`);
      }
      if (turns[k + 1]?.subject === "part") assert.ok(!t.text.endsWith("?"), `${t.text} / ${turns[k + 1].text}`);
    });
  }
});

test("the council's question comes up only among those with a view on it", () => {
  const seen = (session) => {
    const out = new Set();
    for (let i = 0; i < 400; i++) for (const t of converse(person(), person(), ctx(i, { session })).turns) out.add(t.subject);
    return out;
  };
  assert.ok(!seen(null).has("workView") && !seen(null).has("governor"));
  const views = seen((p) => ({ key: p.id % 2 ? "a" : "b", what: "a marble fountain" }));
  assert.ok(views.has("workView"));
  // holding different views they argue it, holding the same they agree
  const replyTo = (same) => {
    let n = 0, all = 0;
    for (let i = 0; i < 600; i++) {
      const r = converse(person(), person(), ctx(i, { session: (p) => ({ key: same ? "a" : p.id, what: "a fountain" }) }));
      const at = r.turns.findIndex((t) => t.subject === "workView");
      if (at < 0 || !r.turns[at + 1]) continue;
      all++;
      if (r.turns[at + 1].subject === "agree") n++;
    }
    return n / all;
  };
  assert.ok(replyTo(true) > replyTo(false) + 0.3);
});

test("a new subject is one row in the table", () => {
  const row = { intent: "edict", kind: "claim", weighs: (p) => (p.hasOrder ? 9 : 0) };
  SUBJECTS.push(row);
  try {
    const { turns } = converse(person({ hasOrder: true }), person(), ctx(1));
    assert.equal(turns[0].subject, "edict");
    assert.ok(turns[0].text);
  } finally {
    SUBJECTS.pop();
  }
});

test("in Portuguese too", () => {
  const { turns } = converse(person(), person(), ctx(1, { lang: "pt" }));
  assert.ok(turns.every((t) => t.text));
});

test("what a conversation does not show draws nothing from the run's chance", () => {
  let draws = 0;
  const counted = (seed) => {
    const r = rng(seed);
    return () => (draws++, r());
  };
  converse(person({ id: 1 }), person({ id: 2 }), ctx(9, { rng: counted(9) }));
  const a = draws;
  draws = 0;
  converse(person({ id: 1 }), person({ id: 2 }), ctx(9, { rng: counted(9), speed: 32 }));
  assert.equal(draws, a);
});

// ---- in the city ----
const city = E.createCity(E.makeSites(), { stock: { grain: 40, fish: 40 } });
initPeople(city, {}, 160);
clock.t = 360 * 0.2;
const residents = people.filter((p) => p.role === "resident");
const calm = (p) => Object.assign(p, { hunger: 0, energy: 1, lonely: 0, needs: 0, know: {}, rel: new Map(), hist: [], goal: null, task: null, act: null, inside: false, say: null, sayNext: null, fear: 0, talkCd: 0 });
const pair = (n) => {
  const at = n % (residents.length - 3);
  const [p, q] = residents.slice(at, at + 2).map(calm);
  q.x = p.x + 1;
  q.y = p.y;
  return [p, q];
};
// someone else, near the pair at that number
const third = (n) => calm(residents[n % (residents.length - 3) + 2]);
// everything said in a talk at ordinary speed: one now, the rest waiting their turn
const pending = (p) => p.sayNext?.length || 0;
const waiting = (p, q) => pending(p) + pending(q);
const nearTalk = (n) => {
  // a seed's luck decides how long they go on: the first pair with something left to say
  for (let i = 0; i < 40; i++) {
    const [p, q] = pair(n);
    mind.talk(p, q);
    if (waiting(p, q) >= 1) return [p, q];
  }
  throw new Error("nobody had anything to say");
};

test("two who have only just said goodbye do not stop to talk again, with nothing new to tell", () => {
  const [p, q] = pair(3);
  const standing = (x) => Object.assign(x, { act: null, task: null, whyKey: "stroll", talkCd: 0, carry: null, inside: false, sayNext: null });
  const friends = () => (p.rel.set(q.id, { n: 1, name: q.name, why: "talk" }), q.rel.set(p.id, { n: 1, name: p.name, why: "talk" }));
  q.know = p.know; // (nothing to tell each other)
  friends();
  mind.talk(p, q);
  const said = p.lastTalk.t;
  assert.equal(p.lastTalk.with, q.id);
  assert.equal(q.lastTalk.with, p.id);
  // (who is near whom is worked out as the city steps)
  const readyToMeet = () => (mind.stepPeople(0), standing(p), standing(q), friends(), q.x = p.x + 1, q.y = p.y);
  readyToMeet();
  mind.stepPeople(0);
  standing(p), standing(q);
  mind.meet(p);
  assert.equal(p.act, null, "they walk on");
  // and later on, they may
  const t = clock.t;
  clock.t = said + 61;
  readyToMeet();
  mind.stepPeople(0);
  standing(p), standing(q);
  mind.meet(p);
  assert.equal(p.act?.kind, "talk", "time has passed");
  clock.t = t;
});

test("what is heard in the street does not change a vote, nor crowd out what happened to them", () => {
  const [p, q] = pair(47);
  const s = { id: 99, options: [{ key: "wall", kind: "seawall" }] };
  p.hist = [{ t: 1, text: "kept" }];
  const before = mind.opinion(p, s)[0].score;
  mind.select(p);
  try {
    mind.sayText(q, "És mesmo quem eu queria! Tens vagar?", false, 0, p);
    mind.sayText(q, "Fire and the wave, the queue!", false, 0, p);
  } finally {
    mind.select(null);
  }
  assert.deepEqual(p.hist, [{ t: 1, text: "kept" }]);
  assert.equal(mind.opinion(p, s)[0].score, before);
  assert.ok(p.talkLog.some((l) => l.text === `${q.name}: Fire and the wave, the queue!`), "the one followed has it in a list of its own");
  // and only the one followed
  const [a, b] = pair(49);
  mind.sayText(b, "Good day", false, 0, a);
  assert.equal(a.talkLog, undefined);
  assert.equal(b.talkLog, undefined);
  // and a talk puts nothing in the memory votes read
  const [c, d] = pair(51);
  const was = c.hist.length;
  mind.talk(c, d);
  assert.ok(!c.hist.slice(0, c.hist.length - was).some((h) => h.text.startsWith(d.name + ":")));
});

test("the list of the one followed stays short", () => {
  const [p, q] = pair(53);
  mind.select(p);
  try {
    for (let i = 0; i < 100; i++) mind.sayText(q, "Line " + i, false, 0, p);
  } finally {
    mind.select(null);
  }
  assert.ok(p.talkLog.length <= 6);
  assert.match(p.talkLog[0].text, /Line 99/);
});

test("stepPeople brings each turn when its moment comes", async () => {
  const [p] = pair(55);
  mind.sayText(p, "in good time", false, 0.002);
  await new Promise((r) => setTimeout(r, 10));
  mind.stepPeople(0.01);
  assert.equal(p.say?.text, "In good time");
  assert.equal(p.sayNext, null);
});

test("a turn gone stale leaves the other with nothing to answer", () => {
  const [p, q] = nearTalk(57);
  p.sayNext = [{ text: "first", at: 100, to: q }];
  q.sayNext = [{ text: "second", at: 101, to: p }];
  mind.speakDue(p, 110);
  assert.equal(p.sayNext, null);
  assert.equal(q.sayNext, null);
});

test("the clock speeded up in the middle of a talk: nothing is said after the moment, and nothing throws", () => {
  const [p, q] = nearTalk(59);
  const speaker = pending(p) ? p : q,
    other = speaker === p ? q : p;
  const was = speaker.say,
    due = speaker.sayNext[0].at + 0.01;
  anim.speed = 32;
  try {
    speaker.act.t = other.act.t = 0.01; // (what is left of the stay, at this speed)
    const [a, b] = [speaker.act, other.act];
    mind.stepPeople(0.25);
    assert.ok(speaker.act !== a && other.act !== b, "the stay has run out");
    if (speaker.sayNext) mind.speakDue(speaker, due);
    assert.equal(speaker.sayNext, null);
    assert.equal(speaker.say, was);
  } finally {
    anim.speed = 1;
  }
});

test("a quarrel in the queue is loud, and the talk beside it goes on", () => {
  const [p, q] = nearTalk(61);
  const shouter = (third(63));
  Object.assign(shouter, { x: p.x, y: p.y + 1 });
  mind.stepPeople(0.01);
  const pend = waiting(p, q),
    t = p.act.t;
  mind.say(shouter, "queue", {}, true);
  assert.ok(shouter.say.alarm, "it is said loud");
  assert.equal(waiting(p, q), pend);
  assert.equal(p.act.t, t);
  // nor does it stop those two talking in the first place
  const other = third(64);
  mind.talk(shouter, other);
  assert.equal(shouter.act.with, other);
});

test("the preacher's cry stops nobody's talk", () => {
  const [p, q] = nearTalk(65);
  const shouter = (third(67));
  Object.assign(shouter, { x: p.x, y: p.y + 1 });
  mind.stepPeople(0.01);
  const pend = waiting(p, q);
  mind.say(shouter, "repent", {}, true);
  assert.equal(waiting(p, q), pend);
});

test("a cry left to chance silences those around it but does not move them; only a settled cry cuts the stay", () => {
  const [p, q] = nearTalk(68);
  const shouter = (third(70));
  Object.assign(shouter, { x: p.x, y: p.y + 1 });
  mind.stepPeople(0.01);
  const t = p.act.t;
  mind.say(shouter, "run", {}, true);
  assert.equal(waiting(p, q), 0, "the words stop");
  assert.equal(p.act.t, t, "the stay is as it was");
});

test("distrust is a turn in the talk, not an alarm that ends it", () => {
  const [a, b] = pair(71);
  b.rel.set(a.id, { n: -2, name: a.name, why: "quarrel" });
  learn(a, "stall:bread", false);
  learn(b, "stall:bread", true);
  b.know["stall:bread"].t = -100;
  mind.talk(a, b);
  assert.ok(new RegExp(a.name).test(b.say?.text || ""), "says so");
  assert.ok(!b.say.alarm);
  assert.ok(waiting(a, b) >= 1, "and the other answers");
});

test("news the other has already: told and answered as known", () => {
  let known = 0;
  for (let i = 0; i < 80 && !known; i++) {
    const [p, q] = pair(73);
    learn(p, "stall:fish", true);
    learn(q, "stall:fish", true);
    mind.talk(p, q);
    const first = p.say || q.say;
    if (first && /fish|peixe/i.test(first.text)) known++;
  }
  assert.ok(known, "told now and then");
  // and news nobody had is "new"; news against what they believed is "against"
  const told = [];
  const [a, b] = pair(75);
  learn(a, "stall:fish", true);
  mind.exchangeFor(a, b, (n) => told.push(n));
  assert.equal(told[0].heard, "new");
  const [c, d] = pair(77);
  learn(c, "stall:fish", true);
  learn(d, "stall:fish", false);
  d.know["stall:fish"].t = -100;
  told.length = 0;
  mind.exchangeFor(c, d, (n) => told.push(n));
  assert.equal(told[0].heard, "against");
});

test("those with something pressing are known to be in a hurry", () => {
  const [p] = pair(79);
  const h = mind.talkWith(p, null).hurried;
  assert.equal(h(p), false);
  p.hunger = 0.9;
  assert.equal(h(p), true);
  p.hunger = 0;
  p.goal = { key: "eat" };
  assert.equal(h(p), true);
  p.goal = null;
  p.carry = { res: "stone" };
  assert.equal(h(p), true);
});

test("in the street: the first is said at once, the rest wait, and each comes in its time", () => {
  const [p, q] = nearTalk(10);
  const first = p.say || q.say;
  assert.ok(first?.text, "the first turn is on someone's lips");
  assert.ok(!(p.say && q.say), "and only one speaks first");
  assert.ok(p.act.kind === "talk" && q.act.kind === "talk");
  const next = p.say ? q : p;
  const now = next.sayNext[0].at + 0.01;
  mind.speakDue(next, now);
  assert.ok(next.say?.text, "the other answers");
  assert.ok(next.say.from <= now && next.say.until > now);
  assert.ok(p.rel.has(q.id) && q.rel.has(p.id), "and it left its mark straight away");
});

test("a person's second turn waits and does not overwrite their first", () => {
  const [p] = pair(12);
  mind.sayText(p, "one");
  mind.sayText(p, "two", false, 3);
  assert.equal(p.say.text, "One");
  assert.equal(p.sayNext.length, 1);
  mind.speakDue(p, p.sayNext[0].at + 0.01);
  assert.equal(p.say.text, "Two");
  assert.equal(p.sayNext, null);
});

test("a turn pending when an alarm is said is dropped", () => {
  const [p] = pair(14);
  mind.sayText(p, "still talking", false, 2);
  mind.say(p, "robbed", {}, true);
  assert.equal(p.sayNext, null);
  assert.ok(p.say.alarm);
  // and through sayText too
  mind.sayText(p, "still talking", false, 2);
  mind.sayText(p, "Fire!", true);
  assert.equal(p.sayNext, null);
  assert.equal(p.say.text, "Fire!");
});

test("an alarm near a conversation ends it, for both", () => {
  const [p, q] = nearTalk(16);
  // (the grid of who is where is made in each step)
  mind.stepPeople(0.01);
  const shouter = third(18);
  Object.assign(shouter, { x: p.x, y: p.y + 1 });
  mind.stepPeople(0.01);
  mind.say(shouter, "robbed", {}, true);
  assert.equal(pending(p) + pending(q), 0, "nothing more is said");
  assert.ok(p.act == null || p.act.t <= 0.2, "and they do not stand about");
});

test("one who hears an alarm leaves the other with nothing to answer", () => {
  const [p, q] = nearTalk(19);
  const speaker = pending(p) ? p : q,
    other = speaker === p ? q : p;
  other.sayNext = null;
  other.act = null; // called away
  const due = speaker.sayNext[0].at + 0.01,
    was = speaker.say;
  mind.speakDue(speaker, due);
  assert.equal(speaker.sayNext, null);
  assert.equal(speaker.say, was);
});

test("a talk in which one has just cried an alarm is no conversation", () => {
  const [p, q] = pair(21);
  mind.say(q, "robbed", {}, true);
  p.sayNext = [{ text: "from before", at: performance.now() / 1000 + 5 }];
  mind.talk(p, q);
  assert.equal(p.sayNext, null);
  assert.equal(q.sayNext, null);
  assert.equal(p.say, null, "nothing said back");
});

test("a fire or a rumour cried in the telling is an alarm, and nothing follows it", () => {
  const [p, q] = pair(23);
  learn(p, "rumour", "quake");
  mind.talk(p, q);
  assert.ok(p.say?.alarm, "the rumour is cried");
  assert.equal(waiting(p, q), 0);
});

test("ordinary news becomes the first turn, and the talk goes on from it", () => {
  const [p, q] = pair(25);
  learn(p, "stall:fish", true);
  mind.talk(p, q);
  assert.match(p.say.text, /fish|peixe/i);
  assert.ok(!p.say.alarm);
  assert.ok(pending(q) >= 1, "and the other answers");
});

test("a tremor stops every conversation", () => {
  const [p, q] = nearTalk(27);
  Object.assign(p, { y: Math.max(p.y, 60) });
  Object.assign(q, { y: Math.max(q.y, 60) });
  feelQuake(false);
  assert.equal(waiting(p, q), 0);
  assert.ok(!p.act || p.act.kind !== "talk" || p.act.t <= 0.2, "they do not stand finishing it");
});

test("a turn for someone gone indoors is dropped without throwing", () => {
  const [p, q] = nearTalk(29);
  const speaker = pending(p) ? p : q,
    other = speaker === p ? q : p;
  other.inside = true;
  const was = speaker.say;
  mind.speakDue(speaker, speaker.sayNext[0].at + 0.01);
  assert.equal(speaker.sayNext, null);
  assert.equal(speaker.say, was);
  // gone indoors themselves
  const [a, b] = nearTalk(31);
  const s = pending(a) ? a : b;
  s.inside = true;
  mind.speakDue(s, s.sayNext[0].at + 0.01);
  assert.equal(s.sayNext, null);
});

test("a turn for someone gone from the city is dropped without throwing", () => {
  const [p, q] = nearTalk(33);
  const speaker = pending(p) ? p : q,
    other = speaker === p ? q : p;
  people.splice(people.indexOf(other), 1);
  mind.speakDue(speaker, speaker.sayNext[0].at + 0.01);
  assert.equal(speaker.sayNext, null);
  people.push(other);
});

test("turns left after a pause are not said: the moment has passed", () => {
  const [p, q] = nearTalk(35);
  const speaker = pending(p) ? p : q;
  const was = speaker.say;
  mind.speakDue(speaker, speaker.sayNext[0].at + 60);
  assert.equal(speaker.sayNext, null);
  assert.equal(speaker.say, was);
});

test("the fast-forward speed: one turn, nothing pending, and the mark still left", () => {
  anim.speed = 32;
  try {
    const [p, q] = pair(37);
    mind.talk(p, q);
    assert.equal(waiting(p, q), 0);
    assert.ok((p.say ? 1 : 0) + (q.say ? 1 : 0) === 1);
    assert.ok(p.rel.has(q.id));
    assert.ok(p.act.t <= 1.2 + 1.9);
  } finally {
    anim.speed = 1;
  }
});

test("the stay in a talk lasts as long as the turns", () => {
  const [p, q] = nearTalk(39);
  const turns = 1 + waiting(p, q);
  assert.ok(Math.abs(p.act.t - talkTime(turns, 1)) < 1e-9, `${p.act.t} for ${turns} turns`);
  assert.equal(p.act.with, q);
  assert.equal(q.act.with, p);
});

test("the crier and the minister keep to their script: news passes, and no conversation", () => {
  const [p, crier] = pair(41);
  crier.role = "crier";
  try {
    mind.talk(p, crier);
    assert.equal(waiting(p, crier), 0);
    assert.equal(crier.say, null);
    assert.equal(p.say, null);
  } finally {
    crier.role = "resident";
  }
});

test("what has just been said nearby is kept in a short ring", () => {
  const [p] = pair(43);
  for (let i = 0; i < 1000; i++) mind.sayText(p, "line " + i);
  assert.ok(mind.lately.length <= 160);
  const heard = mind.saidNear(p);
  assert.ok(heard("Line 999"));
  assert.ok(!heard("Line 0"), "the ring has let it go");
  const far = { x: p.x + 80, y: p.y };
  assert.ok(!mind.saidNear(far)("Line 999"), "and nobody heard it over there");
});

// ---- what they remember, in what they say ----
import { feel, bend } from "../src/psyche.js";

test("a strong memory of someone comes up, with that person's real name", () => {
  clock.t = 0;
  const bad = SUBJECTS.find((x) => x.intent === "scarBad"),
    good = SUBJECTS.find((x) => x.intent === "scarGood");
  assert.ok(bad && good, "both subjects exist");
  const p = person(),
    q = person();
  assert.ok(!(bad.weighs(p, q, ctx(1)) > 0), "nothing remembered, nothing said");
  feel(p, { kind: "theft", who: 900, name: "Rui Gomes" });
  assert.ok(bad.weighs(p, q, ctx(1)) > 0);
  assert.equal(bad.vars(p, q, ctx(1)).who, "Rui Gomes");
  feel(p, { kind: "helped", who: 901, name: "Eva Dias" });
  assert.equal(good.vars(p, q, ctx(1)).who, "Eva Dias");
  let spoke = 0;
  for (let i = 0; i < 300; i++) {
    const a = person({ voice: "blunt" }),
      b = person();
    feel(a, { kind: "theft", who: 900, name: "Rui Gomes" });
    a.hunger = 0;
    const { turns } = converse(a, b, ctx(i));
    if (turns.some((t) => t.subject === "scarBad")) {
      spoke++;
      assert.ok(turns.find((t) => t.subject === "scarBad").text.includes("Rui Gomes"));
    }
  }
  assert.ok(spoke > 30, "it does come up: " + spoke);
});

test("a memory of the listener is not spoken of in the third person, but shows in the tone", () => {
  clock.t = 0;
  const bad = SUBJECTS.find((x) => x.intent === "scarBad");
  const p = person(),
    q = person();
  feel(p, { kind: "theft", who: q.id, name: q.name });
  assert.ok(!(bad.weighs(p, q, ctx(1)) > 0), "to their face, not as a tale of someone else");
  const sour = (withScar) => {
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const a = person({ voice: "blunt" }),
        b = person({ voice: "blunt", proud: 0.9 }); // (b has a boast to make: a claim, which may be doubted)
      feels(a, b, 0);
      if (withScar) feel(a, { kind: "theft", who: b.id, name: b.name });
      const { turns } = converse(b, a, ctx(i)); // b speaks first; a answers
      n += turns.filter((t) => t.who === a && ["disagree", "mock", "doubt", "cutShort"].includes(t.subject)).length;
    }
    return n;
  };
  assert.ok(sour(true) > sour(false) * 1.3, `${sour(true)} against ${sour(false)}`);
});

test("a scar of someone who has died is spoken of without throwing", () => {
  clock.t = 0;
  const bad = SUBJECTS.find((x) => x.intent === "scarBad");
  const p = person();
  feel(p, { kind: "quarrel", who: 424242, name: "Zé Morto" }); // nobody has this id any more
  const q = person();
  for (let i = 0; i < 100; i++) converse(p, q, ctx(i));
  assert.equal(bad.vars(p, q, ctx(1)).who, "Zé Morto");
  feel(person(), { kind: "theft" }); // and one with no name at all
  const nameless = person();
  feel(nameless, { kind: "theft", who: 5 });
  assert.ok(!(bad.weighs(nameless, q, ctx(1)) > 0));
  converse(nameless, q, ctx(2));
});

// ---- invitations and thinking aloud ----
const ON = { kind: "fest", place: [10, 10], name: "the launching of the São João" };
const friendsOf = (a, b) => (feels(a, b, 1.5), feels(b, a, 1.5));
const asking = (seed, a, b, o = {}) => ctx(seed, { invitable: (x) => (x === a ? ON : null), hurried: (x) => x === b && !!o.pressed, ...o });
// the pair, a at hand with something on and b who may be asked, as many times as it takes to see what comes of it
function rounds(n, o = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = person({ traits: { sociability: 0.9 } }),
      b = person({ traits: { curiosity: 0.8, sociability: 0.8 } });
    friendsOf(a, b);
    out.push({ a, b, ...converse(a, b, asking(i, a, b, o)) });
  }
  return out;
}

test("with a launch or a work in sight of the talk, a friend may ask the other along", () => {
  clock.t = 0;
  const all = rounds(400);
  const asked = all.filter((x) => x.turns.some(say("invite")));
  assert.ok(asked.length > 40 && asked.length < 300, "now and then: " + asked.length);
  for (const x of asked) {
    const i = x.turns.findIndex(say("invite"));
    assert.equal(x.turns[i].who, x.a, "the one with something on asks");
    assert.ok(x.turns[i].text.includes("São João"), "it names the place: " + x.turns[i].text);
    assert.ok(x.turns.length <= 5);
  }
  // nothing on, nothing asked; strangers and the hostile are not asked
  for (let i = 0; i < 200; i++) {
    const a = person(),
      b = person();
    friendsOf(a, b);
    assert.ok(!converse(a, b, ctx(i, { invitable: () => null })).turns.some(say("invite")));
    assert.ok(!converse(a, b, ctx(i)).turns.some(say("invite")));
    const c = person(),
      d = person();
    assert.ok(!converse(c, d, asking(i, c, d)).turns.some(say("invite")), "strangers");
  }
});

test("asked, they go together if nothing presses, or say why not", () => {
  clock.t = 0;
  const free = rounds(600).filter((x) => x.turns.some(say("invite")));
  const yes = free.filter((x) => x.turns.some(say("inviteYes")));
  assert.ok(yes.length > free.length * 0.6 && yes.length < free.length, `${yes.length} of ${free.length}`);
  for (const x of yes) {
    const going = x.effects.filter((e) => e.invite);
    assert.deepEqual(going.map((e) => e.on).sort((m, n) => m.id - n.id), [x.a, x.b].sort((m, n) => m.id - n.id), "both go");
    for (const e of going) {
      assert.deepEqual(e.invite.place, ON.place);
      assert.ok(e.invite.until > clock.t && e.invite.until <= clock.t + talkTime(8, 1) + (2 * 360) / 24) // (the hour, and up to as much again, after the talk itself);
    }
    applyTalk(x, { relate() {}, feel() {} });
    assert.equal(x.a.invited.who, x.b.id);
    assert.equal(x.b.invited.who, x.a.id);
    // each is told whom they go with, and the guest whose asking it was
    assert.equal(x.a.invited.host, true);
    assert.equal(x.a.invited.by, x.b.name, "the host goes with the guest");
    assert.ok(!x.b.invited.host);
    assert.equal(x.b.invited.by, x.a.name, "the guest was asked by the host");
  }
  // and whoever has something pressing does not stop to ask
  assert.ok(!rounds(300, { hurried: () => true }).some((x) => x.turns.some(say("invite"))));
  // pressed, the one asked says no, and nobody sets out
  const pressed = rounds(600, { pressed: true }).filter((x) => x.turns.some(say("invite")));
  assert.ok(pressed.length > 20);
  for (const x of pressed) {
    assert.ok(x.turns.some(say("inviteNo")) && !x.turns.some(say("inviteYes")));
    assert.ok(!x.effects.some((e) => e.invite));
  }
});

test("an invitation is weighed like anything else, under real work, and lapses", () => {
  const p = people.find((q) => q.role === "resident");
  const calm = () => {
    clock.t = 360 * 0.3;
    Object.assign(p, { hunger: 0, energy: 1, lonely: 0, fear: 0, mood: 0, anger: 0, scars: [], aims: [], goal: null, act: null, inside: false, carry: null, injured: 0, watchT: 0 });
    city.fest = { at: [p.x + 10, p.y], icon: "HAT", until: clock.t + 360 * 0.1, what: "the launching of the São João" };
  };
  calm();
  const before = mind.weigh(p).length;
  p.invited = { kind: "fest", place: city.fest.at, name: city.fest.what, until: clock.t + 15, who: 4242, by: "Ana" };
  const o = mind.weigh(p).find((x) => x.key === "curious" && x.about?.who === 4242);
  assert.ok(o, "on the table");
  assert.ok(o.why.some((w) => w.includes("Ana")), "with its reason: " + o.why);
  assert.equal(mind.weigh(p).length, before + 1, "one more option, and no other change to the table");
  // the host's reason names the guest
  p.invited = { ...p.invited, host: true };
  assert.ok(mind.weigh(p).find((x) => x.about?.who === 4242).why.some((w) => w.includes("with Ana")), "the host goes with them");
  p.invited = { ...p.invited, host: false };
  // under real work: it does not rise above the trade
  const eager = { ...p, traits: { ...p.traits, sociability: 1, curiosity: 1 } };
  const table = (trade) => {
    const opts = trade ? [{ key: "work", u: trade, why: [], about: null }] : [];
    return bend(eager, opts, { add: (key, u, label, why, run, keys, at, about) => opts.push({ key, u, label, why, run, about }), siteOf: () => null, fest: () => true }).find((x) => x.about?.who === 4242);
  };
  assert.ok(table(0).u > 0.8, "unhindered it is worth more than this work");
  assert.ok(table(0.8).u < 0.8, "but not above real work: " + table(0.8).u);
  // hurt, they do not go
  p.injured = clock.t + 100;
  assert.ok(!mind.weigh(p).some((x) => x.about?.who === 4242));
  p.injured = 0;
  // it lapses
  clock.t += 16;
  assert.ok(!mind.weigh(p).some((x) => x.about?.who === 4242));
  assert.equal(p.invited, null);
  // and so does the feast it was for
  calm();
  p.invited = { kind: "fest", place: city.fest.at, name: "x", until: clock.t + 100, who: 4242, by: "Ana" };
  city.fest = null;
  assert.ok(!mind.weigh(p).some((x) => x.about?.who === 4242));
  assert.equal(p.invited, null);
});

test("someone alone mutters rarely: at most once in a good while", () => {
  const p = people.find((q) => q.role === "resident");
  Object.assign(p, { inside: false, act: { kind: "idle" }, x: -300, y: -300, say: null, sayNext: null, mutterAt: undefined, fear: 0, hist: [], scars: [] });
  city.quake = null;
  city.fires = [];
  const gap = (2 * 360) / 24,
    said = [];
  const before = p.hist.length;
  for (let t = 0; t < 360 * 10; t += 0.5) {
    clock.t = t;
    const n = p.say;
    mind.thinkAloud(p);
    if (p.say && p.say !== n) said.push(t), (p.say = null);
  }
  assert.ok(said.length >= 3, "it does happen: " + said.length);
  for (let i = 1; i < said.length; i++) assert.ok(said[i] - said[i - 1] >= gap, "gap " + (said[i] - said[i - 1]));
  assert.ok((said.at(-1) - said[0]) / (said.length - 1) >= gap);
  assert.equal(p.hist.length, before, "not a thing anyone remembers");
  // not with someone beside them
  const q = people.find((x) => x !== p && x.role === "resident");
  Object.assign(q, { x: p.x + 1, y: p.y, inside: false });
  mind.stepPeople(0.01);
  p.mutterAt = 0;
  p.act = { kind: "idle" };
  p.say = null;
  for (let t = 0; t < 600; t++) (clock.t += 0.5), mind.thinkAloud(p);
  assert.equal(p.say, null);
  Object.assign(q, { x: 300, y: 300 }); // (and out of the way again)
  mind.stepPeople(0.01);
});

test("nobody mutters in an emergency", () => {
  const p = people.find((q) => q.role === "resident");
  const tries = () => {
    Object.assign(p, { inside: false, act: { kind: "idle" }, x: -300, y: -300, say: null, sayNext: null, mutterAt: 0 });
    mind.stepPeople(0.01); // (the people are seen to again)
    Object.assign(p, { x: -300, y: -300, act: { kind: "idle" }, say: null, mutterAt: 0 });
    let n = 0;
    for (let t = 0; t < 1200; t++) {
      clock.t += 0.5;
      mind.thinkAloud(p);
      if (p.say) n++, (p.say = null), (p.mutterAt = 0);
    }
    return n;
  };
  city.quake = null;
  city.fires = [];
  assert.ok(tries() > 5, "on an ordinary day they do");
  city.fires = [{ bid: 1, x: p.x + 3, y: p.y }];
  assert.equal(tries(), 0, "a fire near");
  city.fires = [];
  city.quake = { t: clock.t };
  assert.equal(tries(), 0, "a quake");
  city.quake = null;
  p.say = { text: "Fire!", from: 0, until: Infinity, emergency: true };
  const cry = people.find((q) => q.role === "resident" && q !== p);
  Object.assign(cry, { x: p.x + 4.6, y: p.y, inside: false }); // (within earshot, but not close)
  cry.say = { text: "Fire!", from: 0, until: performance.now() / 1000 + 1000, emergency: true };
  assert.equal(tries(), 0, "someone crying out within hearing");
  cry.say = null;
  Object.assign(cry, { x: 300, y: 300 });
  mind.stepPeople(0.01);
  city.quake = null;
});

test("a launch is something to ask a friend along to see, while it lasts", () => {
  const hull = { x: 40, y: 50, stage: 3, kind: "carrack", name: "São Jorge", launchAt: 100 };
  initPeople(city, { hulls: [hull] }, 160);
  clock.t = 90;
  const on = mind.talkWith(people[0], null).invitable(people[0]);
  assert.equal(on.kind, "launch");
  assert.deepEqual(on.place, [45, 58]);
  assert.ok(on.name.includes("São Jorge"));
  // two friends talking make the invitation, and it is in their words
  let said = 0;
  for (let i = 0; i < 300; i++) {
    const a = person({ traits: { sociability: 0.9 } }),
      b = person({ traits: { curiosity: 0.8, sociability: 0.8 } });
    friendsOf(a, b);
    Object.assign(a, { x: 40, y: 50 });
    const c = { ...mind.talkWith(a, null), rng: rng(i), hurried: () => false, fest: undefined };
    const { turns, effects } = converse(a, b, c);
    if (turns.some(say("invite"))) {
      said++;
      assert.ok(turns.find(say("invite")).text.includes("São Jorge"));
      if (turns.some(say("inviteYes"))) assert.ok(effects.some((e) => e.invite?.kind === "launch" && e.invite.ship === "São Jorge"));
    }
  }
  assert.ok(said > 20, "now and then: " + said);
  // it lapses with the launch: once the ship is on the water, or the feast over, there is nothing to ask
  hull.launchAt = 100;
  clock.t = 100 + 360 * 0.05 + 1;
  assert.equal(mind.talkWith(people[0], null).invitable(people[0]), null);
  clock.t = 90;
  hull.launchAt = null;
  assert.equal(mind.talkWith(people[0], null).invitable(people[0]), null);
});
