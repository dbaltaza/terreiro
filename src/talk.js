// Two people stop in the street and talk. One says what weighs on them most; the other answers as they feel
// about the one speaking, in their own mood and nature; it goes back and forth until someone loses interest,
// has somewhere to be or gets angry, and it leaves its mark on them both.
//
// What is settled (who answers how, and so what it leaves behind) comes from the run's chance, c.rng. The words
// themselves change nothing, and come from another chance, so that fast forward can leave them unsaid.
//
// c holds all this knows of the city: { h, year, month, fearOf, rng, session, news, speed, near, aloud, dear, edict, relate }.
// session(p) is what p thinks of the question before the council, { key, what }, or nothing.
// news is { teller, key, vars, also? }, already said to be told; also is what the other has to tell in return.
import { line } from "./lines.js";
import { T, hullStage } from "./text.js";

const GAP = 1.9; // seconds between one balloon and the next
const MOST = 5; // nobody goes on for longer than this
const COLD = -0.5; // who feels worse than this about the other has nothing to say to them
const FAST = 8; // above this speed the moment has passed before it could be answered

const feels = (a, b) => a.rel?.get(b.id)?.n || 0;
const hostile = (a, b) => feels(a, b) < COLD || feels(b, a) < COLD;
const clamp = (v) => Math.max(-1, Math.min(1, v));

// What people talk about, most pressing first. Each row is one subject: to add one is to add a row.
//   intent:  what line() is asked for; or words(p, q, c) gives the sentence itself, and intent only names it
//   kind:    what sort of remark it is, and so how it may be answered: "trouble" (a thing that ails them, to
//            be consoled or shared), "claim" (a view of the world, to be agreed with, doubted or laughed at),
//            "small" (the weather, answered in kind), "hail" (a greeting, answered with one)
//   weighs:  how much it is on p's mind when talking to q; nothing or 0 means not at all
//   vars:    what the line needs to know
export const SUBJECTS = [
  { intent: "fear", kind: "trouble", weighs: (p, q, c) => c.fearOf(p) > 0.3 && 1 + c.fearOf(p) },
  { intent: "hunger", kind: "trouble", weighs: (p) => p.hunger > 0.5 && 0.4 + p.hunger },
  { intent: "anger", kind: "trouble", weighs: (p) => p.anger > 0.3 && 0.6 + p.anger },
  { intent: "tired", kind: "trouble", weighs: (p) => p.energy < 0.35 && 0.3 + (1 - p.energy) * 0.7 },
  { intent: "envy", kind: "claim", weighs: (p) => !!p.wants && 0.6, words: (p, q, c) => T((c.aloud || Math.random)() < 0.5 ? "say.envy" : "say.envy2") },
  { intent: "workView", kind: "claim", weighs: (p, q, c) => !!c.session?.(p) && 0.65, vars: (p, q, c) => ({ work: c.session(p).what }) },
  { intent: "governor", kind: "claim", weighs: (p, q, c) => !!c.session?.(p) && 0.35 },
  { intent: "proud", kind: "claim", weighs: (p) => p.proud > 0.3 && 0.45 + p.proud },
  { intent: "dear", kind: "trouble", weighs: (p, q, c) => !!c.dear && 0.25 + 0.4 * (p.hunger || 0), vars: (p, q, c) => ({ res: c.dear }) },
  { intent: "edict", kind: "claim", weighs: (p, q, c) => !!c.edict?.(p) && 0.42 },
  { intent: "hull", kind: "claim", weighs: (p) => p.role === "shipwright" && p.hullAt?.stage >= 0 && p.hullAt.stage <= 2 && 0.5, words: (p) => T("say.hull", { stage: hullStage(p.hullAt.kind, p.hullAt.stage) }) },
  { intent: "work", kind: "claim", weighs: (p) => p.role !== "resident" && 0.36 }, // (those with a trade)
  { intent: "weather", kind: "small", weighs: () => 0.32 },
  { intent: "greet", kind: "hail", weighs: (p, q) => !hostile(p, q) && 0.48 },
];
const NEWS = { intent: "news", kind: "news", weighs: () => 0 }; // (told when there is some, whatever weighs on them)
const heaviest = (p, q, c) => Math.max(0, ...SUBJECTS.map((s) => +s.weighs(p, q, c) || 0));

// What is most on their mind that has not come up yet; `only` narrows it to one sort of thing.
function onTheirMind(s, who, other, only) {
  let best = null,
    top = 0;
  for (const sub of SUBJECTS) {
    if (s.used.has(sub.intent) || (only && sub.kind !== only)) continue;
    const w = +sub.weighs(who, other, s.c) || 0;
    if (w <= 0) continue;
    const v = w * (0.75 + 0.5 * s.c.rng()); // (what weighs most, give or take: nobody is a table)
    if (v > top) (top = v), (best = sub);
  }
  return best;
}
function choose(options, rng) {
  const live = options.filter(([what, w]) => what && w > 0);
  let at = rng() * live.reduce((a, [, w]) => a + w, 0);
  for (const [what, w] of live) if ((at -= w) <= 0) return what;
  return live.at(-1)?.[0];
}

// What someone says to what was just said to them, as they feel about the one who said it, in their own mood and
// nature. The answer is an intent, or a row of the table when they bring up a subject.
function answer(said, by, to, s) {
  const { c } = s;
  const t = by.traits,
    warm = Math.min(1.5, Math.max(0, feels(by, to))),
    cool = feels(by, to) < 0 ? 1 : 0,
    hot = 1 - t.patience,
    glad = Math.max(0, by.mood || 0),
    sour = Math.max(0, -(by.mood || 0));
  // the same trouble, or the same trade: said back in kind, once
  const inKind = said.row && !s.echoed && (+said.row.weighs(by, to, c) || 0) > 0 && said.row;
  const own = () => onTheirMind(s, by, to, "trouble");
  switch (said.row?.kind || said.subject) {
    case "hail":
      return "greet";
    case "greet":
    case "agree": // and now that that is said, what is on their own mind; not so late that nobody could answer
      return (s.turns.length < MOST - 2 && onTheirMind(s, by, to)) || "part";
    case "trouble": {
      // a fright told: the frightened share it, the steady talk them down
      if (said.subject === "fear") {
        if (inKind) return inKind;
        if (t.patience >= 0.5 && c.fearOf(by) < 0.3) return "console";
      }
      return choose([[inKind, 1.4], ["agree", 0.6 + 1.4 * warm + 0.3 * glad], ["console", 0.15 + 0.6 * t.piety + 0.5 * warm + 0.2 * glad], ["mock", hot * (warm > 0.5 ? 0.08 : 0.25) * (1 + sour)], ["deflect", 0.2 + 0.3 * (1 - t.sociability)]], c.rng);
    }
    case "claim": {
      // on the council's question they know where they stand
      const mine = said.subject === "workView" && c.session?.(by),
        theirs = mine && c.session?.(to);
      const same = theirs ? (mine.key === theirs.key ? 3 : 0.3) : 1,
        differ = theirs ? (mine.key === theirs.key ? 0.2 : 3) : 1;
      return choose([[inKind, 0.5], [own(), 0.45], ["agree", (0.5 + 1.5 * warm + 0.3 * glad) * same], ["disagree", (0.15 + 0.5 * hot + 0.4 * cool + 0.2 * sour) * differ], ["doubt", 0.15 + 0.35 * t.curiosity + 0.3 * cool], ["mock", 0.04 + 0.25 * hot * t.pride], ["deflect", 0.15 + 0.25 * (1 - t.sociability)]], c.rng);
    }
    case "news": // a plain fact: nobody laughs at it, they believe it or they do not
      return choose([[own(), 0.5], ["agree", 0.7 + 1.5 * warm], ["doubt", 0.2 + 0.3 * t.curiosity + 0.4 * cool], ["disagree", 0.04 + 0.3 * cool], ["deflect", 0.1]], c.rng);
    case "small":
      return choose([[inKind, 0.9], [own(), 0.4], ["agree", 0.7 + warm], ["deflect", 0.15]], c.rng);
    case "console":
      return choose([["agree", 1], ["part", 1]], c.rng);
    case "disagree":
      if (warm > 0.5 && t.patience >= 0.5 && c.rng() < 0.5) return "apology"; // not worth falling out over
      return choose([["disagree", 1.2 * hot], ["mock", 0.4 * hot], ["cutShort", 0.5 * hot], ["deflect", 0.45 * t.patience], ["agree", 0.3 * t.patience], ["doubt", 0.15]], c.rng);
    case "mock":
      return choose([["mock", 0.8 * hot], ["cutShort", 0.9 * hot], ["disagree", 0.3], ["deflect", 0.3 * t.patience], ["part", 0.4 * t.patience]], c.rng);
    case "doubt":
      return choose([["agree", 0.5], ["disagree", 0.2 + 0.5 * t.pride], ["deflect", 0.3]], c.rng);
    case "deflect":
      return choose([[own(), 1], ["part", 1]], c.rng);
    case "apology":
      return "forgive";
    default:
      return "part";
  }
}
// The last word: a goodbye, or one left in anger, or none at all.
function lastWord(said, by, s) {
  const { rng } = s.c;
  if (said.subject === "part") return rng() < 0.6 ? "part" : null;
  if (said.subject === "apology") return "forgive";
  if (["disagree", "mock"].includes(said.subject)) return by.traits.patience < 0.4 ? "cutShort" : "part";
  return rng() < (by.voice === "talkative" ? 0.85 : by.voice === "blunt" ? 0.35 : 0.6) ? "part" : null;
}
// Whether it goes on, after this many turns: less likely each time, and talkers keep it going.
function goesOn(n, p, q) {
  const talkers = (p.voice === "talkative") + (q.voice === "talkative"),
    blunt = (p.voice === "blunt") + (q.voice === "blunt");
  return 0.7 - 0.2 * (n - 2) + 0.18 * talkers - 0.12 * blunt;
}

// Who says what, in what order: settled here, before a word of it is put into a sentence.
function plan(p, q, c) {
  const turns = [];
  const s = { c, turns, used: new Set(), echoed: false };
  const add = (who, what) => {
    const r = typeof what === "string" ? null : what;
    if (r) {
      s.used.add(r.intent);
      if (turns.at(-1)?.row === r) s.echoed = true;
    }
    turns.push({ who, subject: r ? r.intent : what, row: r });
  };
  const { news } = c;
  if (news) {
    turns.push({ who: news.teller, subject: "news", row: NEWS, news });
    const other = news.teller === p ? q : p;
    if (news.also && news.also.teller === other && !hostile(p, q)) turns.push({ who: other, subject: "news", row: NEWS, news: news.also });
  } else {
    // whoever has most on their mind speaks first; someone with no wish to speak to the other leaves it to them
    let [a, b] = heaviest(q, p, c) > heaviest(p, q, c) + 0.2 ? [q, p] : [p, q];
    if (feels(a, b) < COLD) [a, b] = [b, a];
    add(a, onTheirMind(s, a, b));
  }
  s.used.add("greet"); // only the first thing said is a good day
  while (turns.length < MOST) {
    const said = turns.at(-1),
      by = said.who === p ? q : p,
      to = said.who,
      n = turns.length;
    if (said.subject === "cutShort" || said.subject === "forgive") break;
    if (said.subject === "part" && turns.at(-2)?.subject === "part") break;
    let next;
    if (feels(by, to) < COLD) next = "cutShort";
    // (something just brought up is answered, whatever else: nobody is left talking to the air)
    else if (said.subject === "part" || n === MOST - 1 || (n >= 2 && !said.row && c.rng() >= goesOn(n, p, q))) next = lastWord(said, by, s);
    else next = answer(said, by, to, s);
    if (!next) break;
    add(by, next);
    if (next === "cutShort") break;
  }
  return turns;
}

const NOT_AN_ANSWER = new Set(["agree", "disagree", "doubt", "console", "mock", "forgive"]);
// How much each kind of turn warms or cools the two of them.
const TONE = { agree: 1, console: 2, forgive: 2, apology: 1, greet: 0.5, doubt: -0.25, disagree: -1, mock: -1.5, cutShort: -2 };
function marks(turns, p, q) {
  const went = turns.reduce((a, t) => a + (TONE[t.subject] || 0), 0);
  const rel = went < 0 ? Math.max(-0.6, -0.15 + 0.15 * went) : went === 0 ? 0.1 : Math.min(0.4, 0.15 + 0.05 * went);
  const mood = went < 0 ? Math.max(-0.1, -0.03 + 0.02 * went) : Math.min(0.05, 0.01 + 0.01 * went);
  const why = went < 0 ? "words" : "talk";
  const effects = [{ on: p, with: q, rel, why, mood }, { on: q, with: p, rel, why, mood }];
  // one who was consoled remembers it
  const eased = turns.find((t) => t.subject === "console");
  if (eased) effects.push({ on: eased.who === p ? q : p, with: eased.who, rel: 0.1, why: "comfort", mood: 0.05 });
  return effects;
}

export function converse(p, q, c) {
  const planned = plan(p, q, c);
  const effects = marks(planned, p, q);
  const shown = c.speed > FAST ? planned.slice(0, 1) : planned;
  const said = [];
  const turns = [];
  for (const [i, t] of shown.entries()) {
    const other = t.who === p ? q : p;
    // a question wants an answer: not the last thing said, and not one that the next turn could only nod at
    const next = planned[i + 1]?.subject;
    const noQuestion = !next || NOT_AN_ANSWER.has(next);
    const env = { year: c.year, h: c.h, month: c.month, lang: c.lang, r: c.aloud || Math.random, near: (w) => said.some((x) => x.includes(w) || w.includes(x)) || !!c.near?.(w) || (noQuestion && w.endsWith("?")) };
    let text;
    if (t.news) text = T("say." + t.news.key, t.news.vars || {});
    else if (t.row?.words) text = t.row.words(t.who, other, c);
    else text = line(t.who, t.subject, t.row?.vars?.(t.who, other, c) || {}, env);
    if (!text) continue;
    text = text[0].toUpperCase() + text.slice(1);
    said.push(text);
    turns.push({ who: t.who, text, after: turns.length * GAP, subject: t.subject });
  }
  return { turns, effects };
}

export function applyTalk({ effects }, c) {
  for (const e of effects) {
    if (e.rel && e.with) c.relate(e.on, e.with, e.rel, e.why);
    if (e.mood) e.on.mood = clamp((e.on.mood || 0) + e.mood);
  }
}

// At ordinary speed the balloons are given their time to be read, and the two stand as long as that takes in the
// clock's seconds; faster than that they hurry, keeping the same few seconds on the clock.
export const pace = (speed) => Math.max(1, speed / 2);
export const talkTime = (turns, speed = 1) => 1.2 + turns * GAP * (speed > FAST ? 1 : Math.min(speed, 2));
