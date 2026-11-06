// Two people stop in the street and talk. One says what weighs on them most; the other answers as they feel
// about the one speaking, in their own mood and nature; it goes back and forth until someone loses interest,
// has somewhere to be or gets angry, and it leaves its mark on them both.
//
// What is settled (who answers how, and so what it leaves behind) comes from the run's chance, c.rng. The words
// themselves change nothing, and come from another chance, so that fast forward can leave them unsaid.
//
// c holds all this knows of the city: { h, year, month, fearOf, rng, session, news, speed, near, aloud, dear, edict, hurried, relate, feel }.
// feel(p, { kind, who, name }) is what they keep of it (see psyche.js); nothing is kept without it.
// session(p) is what p thinks of the question before the council, { key, what }, or nothing.
// hurried(p) is whether p has something pressing, and would sooner be off.
// news is { teller, key, vars, heard, also? }: what the teller has to tell, and what the listener knew of it, "new", "known"
// or "against" (they had heard otherwise). view: it is the teller's view of the vote; claim: it is their own opinion.
// also is what the other has to tell in return.
// invitable(p) is what p could ask someone to come and see just now, { kind, place: [x, y], name, job? }, or nothing.
import { line } from "./lines.js";
import { T, hullStage, waysOf } from "./text.js";
import { clock, DAY } from "./time.js";
import { scarsOf, viewOf, swayView, aimOf, aimWords, settleAims, standing, AIM_KINDS } from "./psyche.js";

const GAP = 1.9; // seconds between one balloon and the next
const MOST = 5; // nobody goes on for longer than this
const COLD = -0.5; // who feels worse than this about the other has nothing to say to them
const FAST = 8; // above this speed the moment has passed before it could be answered

const feels = (a, b) => a.rel?.get(b.id)?.n || 0;
// A memory strong enough to be told about, of someone other than the one being talked to (said of "them" to their
// face it would read wrong; of the listener, it shows in how they answer instead). The name was kept in the memory,
// so it is there when the person is not.
const STRONG = 0.4;
const tale = (p, q, good) => scarsOf(p, (m) => m.name && !m.gave && m.who !== q.id && m.good === good && Math.abs(m.now) >= STRONG).sort((a, b) => Math.abs(b.now) - Math.abs(a.now))[0];
// How the listener's own memories of the speaker tip how they feel: kindness warms, a wrong cools.
const lean = (by, to) => scarsOf(by, (m) => m.who === to.id).reduce((a, m) => a + m.now, 0);
const hostile = (a, b) => feels(a, b) < COLD || feels(b, a) < COLD;
const clamp = (v) => Math.max(-1, Math.min(1, v));
// What p thinks of the work before the council (the view they hold of it, if any).
const workTopic = (p, c) => {
  const kind = c.session?.(p)?.kind;
  return kind ? "work:" + kind : null;
};
const workOf = (p, c) => viewOf(p, workTopic(p, c));
// What they have set their mind on, and how much it is on it. Someone it concerns is not told of it in the third
// person: to them it is an apology, or nothing.
const AIM_TALK = { peace: ["trouble", 0.55], score: ["claim", 0.6], job: ["trouble", 0.55], friend: ["trouble", 0.5], work: ["claim", 0.55], house: ["claim", 0.5], fear: ["trouble", 0.6], leave: ["trouble", 0.65] };
const aimToTell = (p, q, kind) => {
  const a = aimOf(p, kind);
  return a && a.who !== q.id ? a : null;
};

// What people talk about, most pressing first. Each row is one subject: to add one is to add a row.
//   intent:  what line() is asked for; or words(p, q, c) gives the sentence itself, and intent only names it
//   kind:    what sort of remark it is, and so how it may be answered: "trouble" (a thing that ails them, to
//            be consoled or shared), "claim" (a view of the world, to be agreed with, doubted or laughed at),
//            "small" (the weather, answered in kind), "hail" (a greeting, answered with one)
//   weighs:  how much it is on p's mind when talking to q; nothing or 0 means not at all
//   vars:    what the line needs to know
//   reply:   what is said back about this subject in particular, rather than a general "true enough"
export const SUBJECTS = [
  { intent: "fear", reply: "reply.fear", kind: "trouble", weighs: (p, q, c) => c.fearOf(p) > 0.3 && 1 + c.fearOf(p) },
  { intent: "hunger", reply: "reply.hunger", kind: "trouble", weighs: (p) => p.hunger > 0.5 && 0.4 + p.hunger },
  { intent: "anger", reply: "reply.anger", kind: "trouble", weighs: (p) => p.anger > 0.3 && 0.6 + p.anger },
  { intent: "tired", reply: "reply.tired", kind: "trouble", weighs: (p) => p.energy < 0.35 && 0.3 + (1 - p.energy) * 0.7 },
  { intent: "envy", kind: "claim", weighs: (p) => !!p.wants && 0.6, words: (p, q, c) => T((c.aloud || Math.random)() < 0.5 ? "say.envy" : "say.envy2") },
  { intent: "workView", kind: "claim", weighs: (p, q, c) => !!c.session?.(p) && 0.65 + 0.1 * Math.abs(workOf(p, c)), vars: (p, q, c) => ({ work: c.session(p).what }), topic: (p, c) => workTopic(p, c) },
  // (a firm view of the governor is brought up whether or not there is a session, but never ahead of a trouble)
  { intent: "governor", kind: "claim", weighs: (p, q, c) => {
      const v = Math.abs(viewOf(p, "gov"));
      // (with no session it stays under the lightest trouble, a dear market's 0.25, and just high enough to beat the weather
      // now and then, give or take; two edicts felt are enough to have a view)
      return Math.max(!!c.session?.(p) && 0.35 + 0.1 * v, v >= 0.15 && 0.23 + 0.01 * v);
    }, topic: () => "gov" },
  ...AIM_KINDS.map((aim) => ({ intent: "aim." + aim, kind: AIM_TALK[aim][0], weighs: (p, q) => !!aimToTell(p, q, aim) && AIM_TALK[aim][1], vars: (p, q) => aimWords(aimToTell(p, q, aim) || {}) })),
  { intent: "scarBad", kind: "trouble", weighs: (p, q) => { const m = tale(p, q, false); return !!m && 0.3 + 0.5 * Math.abs(m.now); }, vars: (p, q) => ({ who: tale(p, q, false)?.name }) },
  { intent: "scarGood", kind: "small", weighs: (p, q) => { const m = tale(p, q, true); return !!m && 0.25 + 0.4 * Math.abs(m.now); }, vars: (p, q) => ({ who: tale(p, q, true)?.name }) },
  { intent: "proud", reply: "reply.proud", kind: "claim", weighs: (p) => p.proud > 0.3 && 0.45 + p.proud },
  { intent: "dear", reply: "reply.dear", kind: "trouble", weighs: (p, q, c) => !!c.dear && 0.25 + 0.4 * (p.hunger || 0), vars: (p, q, c) => ({ res: c.dear }) },
  { intent: "edict", reply: "reply.edict", kind: "claim", weighs: (p, q, c) => !!c.edict?.(p) && 0.42 },
  { intent: "hull", reply: "reply.work", kind: "claim", weighs: (p) => p.role === "shipwright" && p.hullAt?.stage >= 0 && p.hullAt.stage <= 2 && 0.5, words: (p) => T("say.hull", { stage: hullStage(p.hullAt.kind, p.hullAt.stage) }) },
  { intent: "work", reply: "reply.work", kind: "claim", weighs: (p) => p.role !== "resident" && 0.36 }, // (those with a trade)
  { intent: "weather", reply: "reply.weather", kind: "small", weighs: () => 0.32 },
  { intent: "greet", kind: "hail", weighs: (p, q) => !hostile(p, q) && 0.48 },
];
// (news is told when there is some, whatever weighs on them; what someone came to say of the vote, or of the one who
// told them, is said in the same way but answered as a view)
const NEWS = { intent: "news", kind: "news", weighs: () => 0 };
const VOTE = { intent: "workView", kind: "claim", weighs: () => 0 };
const OPINION = { intent: "news", kind: "claim", weighs: () => 0 };
const rowOfNews = (n) => (n.view ? VOTE : n.claim ? OPINION : NEWS);
const NEWS_REPLY = { new: "reply.newsNew", known: "reply.newsKnown", against: "reply.newsAgainst" };
const FRIENDLY = new Set(["agree", "console"]); // (two in three of these name what was said)
const rushed = (p, c) => !!c.hurried?.(p);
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
    mem = lean(by, to), // (what they remember of that person, besides what they feel)
    heart = feels(by, to) + 0.6 * mem,
    warm = Math.min(1.5, Math.max(0, heart)),
    cool = (heart < 0 ? 1 : 0) + Math.min(1, Math.max(0, -mem)),
    hot = 1 - t.patience,
    glad = Math.max(0, by.mood || 0),
    sour = Math.max(0, -(by.mood || 0));
  // nothing new is brought up so late that nobody could answer it, nor by someone with somewhere to be
  const quiet = s.turns.length >= MOST - 2 || rushed(by, c);
  // the same trouble, or the same trade: said back in kind, once
  const inKind = !quiet && said.row && !s.echoed && (+said.row.weighs(by, to, c) || 0) > 0 && said.row;
  const own = () => (quiet ? null : onTheirMind(s, by, to, "trouble"));
  // usually about the thing said, when it is taken well
  const onIt = (what) => (said.row?.reply && FRIENDLY.has(what) && c.rng() < 2 / 3 ? said.row.reply : what);
  // the one who brought it up has been answered: on it some more, if they have more to say, and only then on to another thing
  if (said.subject.startsWith("reply.")) {
    const more = !quiet && s.topic && (+s.topic.weighs(by, to, c) || 0) > 0;
    return more ? choose([[s.topic, 1], ["part", 0.3]], c.rng) : (!quiet && onTheirMind(s, by, to)) || "part";
  }
  switch (said.row?.kind || said.subject) {
    case "hail":
      return "greet";
    case "greet":
    case "agree": // and now that that is said, what is on their own mind; not so late that nobody could answer
      return (!quiet && onTheirMind(s, by, to)) || "part";
    case "trouble": {
      // a fright told: the frightened share it, the steady talk them down
      if (said.subject === "fear") {
        if (inKind) return inKind;
        if (t.patience >= 0.5 && c.fearOf(by) < 0.3) return onIt("console");
      }
      return onIt(choose([[inKind, 1.4], ["agree", 0.6 + 1.4 * warm + 0.3 * glad], ["console", 0.15 + 0.6 * t.piety + 0.5 * warm + 0.2 * glad], ["mock", hot * (warm > 0.5 ? 0.08 : 0.25) * (1 + sour)], ["deflect", 0.2 + 0.3 * (1 - t.sociability)]], c.rng));
    }
    case "claim": {
      // on the council's question they know where they stand
      const mine = said.subject === "workView" && c.session?.(by),
        theirs = mine && c.session?.(to);
      const same = theirs ? (mine.key === theirs.key ? 3 : 0.3) : 1,
        differ = theirs ? (mine.key === theirs.key ? 0.2 : 3) : 1;
      return onIt(choose([[inKind, 0.5], [own(), 0.45], ["agree", (0.5 + 1.5 * warm + 0.3 * glad) * same], ["disagree", (0.15 + 0.5 * hot + 0.4 * cool + 0.2 * sour) * differ], ["doubt", 0.15 + 0.35 * t.curiosity + 0.3 * cool], ["mock", 0.04 + 0.25 * hot * t.pride], ["deflect", 0.15 + 0.25 * (1 - t.sociability)]], c.rng));
    }
    case "news": {
      // a plain fact: nobody laughs at it. They had not heard, or they knew, or they had heard otherwise
      const heard = said.news?.heard || "new";
      const reply = NEWS_REPLY[heard] || NEWS_REPLY.new;
      if (heard === "against") return choose([[reply, 2.4 + warm], ["disagree", 0.3 + 0.5 * cool], ["doubt", 0.4], [own(), 0.2]], c.rng);
      if (heard === "known") return choose([[reply, 2.4 + warm], ["agree", 0.6], [own(), 0.3]], c.rng);
      return choose([[reply, 1.8 + warm], ["doubt", 0.15 + 0.3 * t.curiosity + 0.4 * cool], [own(), 0.3], ["deflect", 0.1]], c.rng);
    }
    case "small":
      return onIt(choose([[inKind, 0.9], [own(), 0.4], ["agree", 0.7 + warm], ["deflect", 0.15]], c.rng));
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
// Whether it goes on, after this many turns: less likely each time, and talkers keep it going, unless someone has to go.
function goesOn(n, p, q, c) {
  const talkers = (p.voice === "talkative") + (q.voice === "talkative"),
    blunt = (p.voice === "blunt") + (q.voice === "blunt");
  return 0.7 - 0.2 * (n - 2) + 0.18 * talkers - 0.12 * blunt - 0.35 * (rushed(p, c) + rushed(q, c));
}

const forgiving = (p) => 0.4 + 0.5 * p.traits.patience + 0.2 * p.traits.piety - 0.3 * p.traits.pride;

// Who says what, in what order: settled here, before a word of it is put into a sentence.
function plan(p, q, c) {
  const turns = [];
  const s = { c, turns, used: new Set(), echoed: false, topic: null };
  const add = (who, what) => {
    const r = typeof what === "string" ? null : what;
    if (r) {
      s.used.add(r.intent);
      if (turns.at(-1)?.row === r) s.echoed = true;
      s.topic = r;
    }
    turns.push({ who, subject: r ? r.intent : what, row: r, about: s.topic });
  };
  const { news } = c;
  // whoever has come to make it up says so before anything else
  const sorry = aimOf(p, "peace", q.id) ? p : aimOf(q, "peace", p.id) ? q : null;
  if (sorry) add(sorry, "apology");
  else if (news) {
    const told = (who, n) => {
      const r = rowOfNews(n);
      s.topic = r;
      turns.push({ who, subject: r.intent, row: r, about: r, news: n });
    };
    told(news.teller, news);
    const other = news.teller === p ? q : p;
    if (news.also && news.also.teller === other && !hostile(p, q)) told(other, news.also);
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
    // an apology they came to make is heard out, and taken or not, whatever stands between them
    if (said.subject === "apology" && aimOf(to, "peace", by.id)) next = c.rng() < forgiving(by) ? "forgive" : "cutShort";
    else if (feels(by, to) < COLD) next = "cutShort";
    // whoever has somewhere to be goes, with a goodbye; shortly only if there have been hard words
    else if (n >= 2 && rushed(by, c)) next = said.subject === "part" || ["disagree", "mock"].includes(said.subject) ? lastWord(said, by, s) : "part";
    // (something just brought up is answered, whatever else: nobody is left talking to the air)
    else if (said.subject === "part" || n === MOST - 1 || (n >= 2 && !said.row && c.rng() >= goesOn(n, p, q, c))) next = lastWord(said, by, s);
    else next = answer(said, by, to, s);
    if (!next) break;
    add(by, next);
    if (next === "cutShort") break;
  }
  invite(turns, p, q, c);
  return turns;
}

// A friend who has something on to go and see may ask the other along, in place of saying goodbye. The other comes
// if nothing presses, mostly, and says why not if it does. It takes two turns, so only where there is room for them.
const ASK = 0.3; // how likely, between friends with a launch or a work in sight
const FRIENDS = 0.5;
const ASKED_FOR = DAY / 24; // an hour of the clock, and up to as much again
function invite(turns, p, q, c) {
  if (!c.invitable || turns.some((t) => t.subject === "apology")) return;
  let rest = turns.length;
  while (rest && turns[rest - 1].subject === "part") rest--;
  if (rest < 2 || rest + 2 > MOST || ["cutShort", "forgive", "mock", "disagree"].includes(turns[rest - 1].subject)) return;
  const guest = turns[rest - 1].who,
    host = guest === p ? q : p;
  if (feels(host, guest) < FRIENDS || feels(guest, host) < FRIENDS || rushed(host, c)) return;
  const on = c.invitable(host);
  if (!on || c.rng() >= ASK + 0.2 * host.traits.sociability) return;
  turns.length = rest;
  turns.push({ who: host, subject: "invite", row: null, about: null, vars: { place: on.name } });
  const yes = !rushed(guest, c) && c.rng() < Math.min(0.95, 0.55 + 0.3 * guest.traits.curiosity + 0.2 * guest.traits.sociability);
  const until = clock.t + talkTime(rest + 2, c.speed) + ASKED_FOR * (1 + c.rng()); // (the talk itself takes time on the clock too)
  const going = { kind: on.kind, job: on.job, ship: on.ship, place: on.place, name: on.name, until };
  turns.push({ who: guest, subject: yes ? "inviteYes" : "inviteNo", row: null, about: null, going: yes && [{ ...going, who: host.id, by: host.name }, { ...going, who: guest.id, by: guest.name, host: true }] });
}

const NOT_AN_ANSWER = new Set(["agree", "disagree", "doubt", "console", "mock", "forgive", "part", "cutShort"]);
// One line said again inside another, with an opening or a close to it, is still the same thing said twice.
const ALL_BUT = 0.75; // (of the shorter one's words, once it has a few)
const sameWords = (a, b) => {
  const x = a.toLowerCase(),
    y = b.toLowerCase();
  if (x.includes(y) || y.includes(x)) return true;
  const inX = new Set(x.match(/\p{L}+/gu) || []),
    inY = new Set(y.match(/\p{L}+/gu) || []);
  const fewer = Math.min(inX.size, inY.size);
  return fewer >= 4 && [...inX].filter((w) => inY.has(w)).length / fewer >= ALL_BUT;
};
// A greeting of this sort is not said if there is then nothing to tell.
const PROMISES = /very person|so much to tell|looking for you all|at last, |quem eu queria|tanto para te contar|à tua procura|alguém com quem falar/i;
// How much each kind of turn warms or cools the two of them. (An answer about the thing itself counts as agreeing,
// unless the two of them heard it differently.)
const TONE = { agree: 1, console: 2, forgive: 2, apology: 1, greet: 0.5, doubt: -0.25, disagree: -1, mock: -1.5, cutShort: -2, "reply.fear": 2, inviteYes: 1, "reply.newsNew": 0.5, "reply.newsKnown": 0.5, "reply.newsAgainst": -0.25 };
const toneOf = (subject) => TONE[subject] ?? (subject.startsWith("reply.") ? 1 : 0);
function marks(turns, p, q, c) {
  const went = turns.reduce((a, t) => a + toneOf(t.subject), 0);
  const rel = went < 0 ? Math.max(-0.6, -0.15 + 0.15 * went) : went === 0 ? 0.1 : Math.min(0.4, 0.15 + 0.05 * went);
  const mood = went < 0 ? Math.max(-0.1, -0.03 + 0.02 * went) : Math.min(0.05, 0.01 + 0.01 * went);
  const why = went < 0 ? "words" : "talk";
  // words that went as far as a quarrel are not forgotten with the next breath
  const scar = went <= -3 ? "argued" : undefined;
  const effects = [{ on: p, with: q, rel, why, mood, scar }, { on: q, with: p, rel, why, mood, scar }];
  // one who was consoled remembers it
  const eased = turns.find((t) => t.subject === "console" || t.subject === "reply.fear");
  if (eased) effects.push({ on: eased.who === p ? q : p, with: eased.who, rel: 0.1, why: "comfort", mood: 0.05 });
  // asked along and said yes: both are going, each for the other's sake
  const yes = turns.find((t) => t.going);
  if (yes) {
    const [forGuest, forHost] = yes.going;
    effects.push({ on: yes.who === p ? q : p, invite: forHost }, { on: yes.who, invite: forGuest });
  }
  // an apology: taken, it ends what they had set their minds on about each other and mends things; refused, they have
  // tried, and it has failed. (One that only came up in talk, with no aim behind it, changes nothing more.)
  const sorry = turns.find((t) => t.subject === "apology");
  if (sorry) {
    const to = sorry.who === p ? q : p;
    const meant = !!(aimOf(sorry.who, "peace", to.id) || aimOf(to, "peace", sorry.who.id) || aimOf(to, "score", sorry.who.id));
    if (meant && turns.some((t) => t.subject === "forgive")) {
      for (const [a, b] of [[sorry.who, to], [to, sorry.who]]) effects.push({ on: a, aim: { kinds: ["peace", "score"], who: b.id, met: true, forgiven: true } }, { on: a, with: b, rel: 1, why: "talk" });
    } else if (meant) effects.push({ on: sorry.who, aim: { kinds: ["peace"], who: to.id, met: false } });
  }
  // whoever speaks up for a work has staked something on it (a lost vote is then felt as a failure)
  for (const t of turns) if (t.subject === "aim.work") effects.push({ on: t.who, spoke: "work" });
  // a view said and taken in (agreed with) moves the listener's a little towards it: as far as they are friends, and
  // as far as they are not too proud to be told. Disagreeing moves no one (the cost of it is in the tone above).
  for (const [i, t] of turns.entries()) {
    const topic = t.row?.topic?.(t.who, c);
    if (!topic || t.news || turns[i + 1]?.subject !== "agree") continue;
    const v = viewOf(t.who, topic);
    if (Math.abs(v) < 0.1) continue;
    const to = t.who === p ? q : p;
    const friend = Math.min(1, Math.max(0, feels(to, t.who) / 2));
    const step = Math.min(1, 2 * Math.abs(v)) * (0.01 + 0.1 * friend) * (1.2 - to.traits.pride) * (0.75 + 0.5 * c.rng());
    // towards the speaker's view, and no further than it
    const gap = v - viewOf(to, topic);
    const by = Math.sign(gap) * Math.min(step, Math.abs(gap));
    if (!by) continue;
    effects.push({ on: to, view: { topic, by } });
  }
  return effects;
}

// News in the words of whoever tells it, not those just heard nearby: there is more than one way of saying it, and the
// way changes nothing.
function told(n, env) {
  const all = waysOf(n.key).map((k) => T("say." + k, n.vars || {}));
  const pool = all.filter((w) => !env.near(w));
  const from = pool.length ? pool : all;
  return from[Math.floor(env.r() * from.length)];
}

export function converse(p, q, c) {
  const planned = plan(p, q, c);
  const effects = marks(planned, p, q, c);
  const shown = c.speed > FAST ? planned.slice(0, 1) : planned;
  const said = [];
  const turns = [];
  for (const [i, t] of shown.entries()) {
    const other = t.who === p ? q : p;
    // a question wants an answer: not the last thing said, and not one that the next turn could only nod at
    const next = planned[i + 1]?.subject;
    const noQuestion = !next || NOT_AN_ANSWER.has(next);
    // and a greeting that promises news has to have something after it
    const noPromise = t.subject === "greet" && !planned.slice(i + 1).some((x) => x.subject !== "greet" && x.subject !== "part");
    const env = { year: c.year, h: c.h, month: c.month, lang: c.lang, r: c.aloud || Math.random, near: (w) => said.some((x) => sameWords(x, w)) || !!c.near?.(w) || (noQuestion && w.endsWith("?")) || (noPromise && PROMISES.test(w)) };
    let text;
    if (t.news) text = told(t.news, env);
    else if (t.row?.words) text = t.row.words(t.who, other, c);
    else {
      // what they think of the governor or of a work shows in how they say it: the view is their mood for this line
      const topic = t.row?.topic?.(t.who, c);
      const who = topic ? ((t.who.spoken ||= []), { ...t.who, mood: viewOf(t.who, topic), spoken: t.who.spoken }) : t.who;
      text = line(who, t.subject, t.vars || t.about?.vars?.(t.who, other, c) || {}, env);
    }
    if (!text) continue;
    text = text[0].toUpperCase() + text.slice(1);
    said.push(text);
    turns.push({ who: t.who, text, after: turns.length * GAP, subject: t.subject });
  }
  return { turns, effects };
}

export function applyTalk({ effects }, c) {
  for (const e of effects) {
    if (e.invite) e.on.invited = e.invite;
    if (e.view) swayView(e.on, e.view.topic, e.view.by);
    if (e.aim) settleAims(e.on, e.aim);
    if (e.spoke && aimOf(e.on, e.spoke)) aimOf(e.on, e.spoke).spoke = true;
    const had = e.with ? standing(e.on.rel?.get(e.with.id)) : {}; // (as they stood before these words)
    if (e.rel && e.with) c.relate(e.on, e.with, e.rel, e.why);
    if (e.mood) e.on.mood = clamp((e.on.mood || 0) + e.mood);
    if (e.scar && c.feel) c.feel(e.on, { kind: e.scar, who: e.with?.id, name: e.with?.name, at: [e.on.x, e.on.y], ...had }); // (a quarrel is remembered)
  }
}

// At ordinary speed the balloons are given their time to be read, and the two stand as long as that takes in the
// clock's seconds; faster than that they hurry, keeping the same few seconds on the clock.
export const pace = (speed) => Math.max(1, speed / 2);
export const talkTime = (turns, speed = 1) => 1.2 + turns * GAP * (speed > FAST ? 1 : Math.min(speed, 2));
