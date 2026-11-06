// What stays with a person, and how they feel today. A few things mattered to them (a theft, a kindness, a
// tremor): each is kept as a scar, which is a kind and an id and the name of whoever it was about, never a
// sentence, so that it reads in whatever language is running and a save holds nothing to translate. They
// fade, the light ones in a day and the grave ones over weeks, and what is left of them, with an empty
// belly and a fright, sets the mood they drift towards.
//
// This does not decide anything. What anyone does is still weighed in agents.js; this only keeps the memory
// the weighing may ask of. (And it does not import agents.js: what it needs of the city comes in as ctx.)
import { clock, DAY } from "./time.js";
import { T, workName } from "./text.js";

// How two people stood before whatever has just happened: what feel() wants to know of it. (A relation is there once
// they have had anything to do with each other.)
export const standing = (o) => (o ? { known: true, ...(o.n < -0.5 && { sour: true }) } : {});

// What each kind of event weighs on whoever lived it: its sign is whether it was good. A greeting, or being
// agreed with, is not on the list: it is not remembered.
const W = { misled: -0.7, theft: -0.9, quarrel: -0.8, refused: -0.3, arrest: -0.9, silenced: -0.4, argued: -0.3, shared: 0.5, alms: 0.5, helped: 0.6, tookIn: 0.7, beam: 0.3, fish: 0.2, tremor: -0.8, fire: -0.7, hurt: -0.8, launch: 0.5, voteWon: 0.4, voteLost: -0.3, aimMet: 0.6, aimFailed: -0.3 };
export const EVENTS = Object.fromEntries(Object.entries(W).map(([kind, w]) => [kind, { w, good: w > 0 }]));

const MOST = 30; // nobody keeps more than this
const GONE = 0.05; // what weighs less than this is forgotten
const HEARD = 0.25; // what a wrong done to someone else weighs, against one done to them
const SCAR_SHARE = 0.375; // how much of what they carry is felt in the mood: one tremor behind them, about -0.3
const MORE_OF_IT = 0.25; // and of more of the same kind, how much: a fourth aftershock is not four times the fright
const EVERY = 5; // seconds of the clock between one thinking over of how they feel and the next
const TAU = 15; // seconds the mood takes to come most of the way to where it is headed

// Days for a scar to be half gone: a light thing in one, a heavy one in three, a grave one in eight.
const halfLife = (w) => (Math.abs(w) < 0.4 ? 1 : Math.abs(w) < 0.7 ? 3 : 8);
export const left = (s, t = clock.t) => s.w * 0.5 ** ((t - s.t) / DAY / halfLife(s.w));
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));

// Something happened to p that they will remember. `who` is the id of the other party, if any, and `name`
// theirs, which outlives them; `at` is where, kept (in whole numbers) only for what can drive someone from a place or make
// it dear to them (see below). `stall` is the id of a stall, when the
// memory is of a place and not only of a person. `known`: they knew each other before this. `sour`: and it had
// already gone bad between them. `heard`: it was done to someone else, and they only saw it or were told. (These bear
// on what they set their mind on, below.) `gave`: it was they who gave.
export function feel(p, { kind, who, name, stall, known, sour, heard, gave, at }) {
  const e = EVENTS[kind];
  if (!e) return;
  const scars = (p.scars ||= []);
  // (what was only seen or heard of is not what was done to them: it weighs little, and fades in a day)
  const scar = { kind, who: who ?? null, name: name ?? null, t: clock.t, w: heard ? e.w * HEARD : e.w, good: e.good };
  if (stall) scar.stall = stall;
  if (known) scar.known = true;
  if (sour) scar.sour = true;
  if (heard) scar.heard = true;
  if (gave) scar.gave = true; // (it was theirs to give: no kindness to them, and nothing they owe)
  const where = at && (AT_BAD.has(kind) || AT_GOOD.has(kind)) ? spot(at) : null;
  if (where) scar.at = where;
  // a wrong done to them in a place they went to is not soon given up, however it fades in the mind
  if (where && !heard && AT_BAD.has(kind) && scar.w <= LASTING) avoidFor(p).push([...where, Math.round(clock.t)]);
  scars.push(scar);
  if (scars.length > MOST) {
    let weakest = 0;
    for (let i = 1; i < scars.length; i++) if (Math.abs(left(scars[i])) < Math.abs(left(scars[weakest]))) weakest = i;
    scars.splice(weakest, 1);
  }
}

// What p still carries, as { ...scar, now } with now what is left of its weight. filter: a function, or an
// object whose fields must all match ({ kind: "theft", who: 3 }).
export function scarsOf(p, filter) {
  const test = typeof filter === "function" ? filter : filter ? (s) => Object.entries(filter).every(([k, v]) => s[k] === v) : () => true;
  return (p.scars || []).map((s) => ({ ...s, now: left(s) })).filter(test);
}

// Every few seconds of the clock: let go of what is forgotten, and move the mood towards what the day, the
// belly and the fear make of it. The caller may call as often as it likes: dt only adds up till it is time.
export function stepPsyche(p, dt, ctx) {
  p.psyche = (p.psyche || 0) + dt;
  if (p.psyche < EVERY) return;
  const gap = p.psyche;
  p.psyche = 0;
  if (p.scars?.length) p.scars = p.scars.filter((s) => Math.abs(left(s)) >= GONE);
  let target = clamp(feltFromScars(p), -0.8, 0.8);
  target -= Math.max(0, (p.hunger || 0) - 0.5) * 0.6;
  target -= 0.5 * (ctx?.fearOf?.(p) ?? p.fear ?? 0);
  p.mood = clamp((p.mood || 0) + (clamp(target) - (p.mood || 0)) * (1 - Math.exp(-gap / TAU)));
  thinkOverAims(p, gap, ctx || {});
}

// What they carry, as the mood feels it: the heaviest of each kind in full, and the rest of that kind only a little.
function feltFromScars(p) {
  const top = {},
    all = {};
  for (const s of p.scars || []) {
    const now = left(s);
    all[s.kind] = (all[s.kind] || 0) + now;
    if (Math.abs(now) > Math.abs(top[s.kind] || 0)) top[s.kind] = now;
  }
  let felt = 0;
  for (const k in top) felt += top[k] + (all[k] - top[k]) * MORE_OF_IT;
  return felt * SCAR_SHARE;
}

// What they have set their mind on, for days: at most two at a time, each a kind and ids and numbers and perhaps the
// name of whoever it is about, which outlives them, and never a sentence.
//   peace  { who, name }                 make it up with a friend they fell out with
//   score  { who, name }                 settle with someone who misled or robbed them
//   job                                  find work
//   friend                               find a friend
//   work   { work, district, key, sid, won?, spoke? }  see a work built, one they care about before the council
//   house  { district, look, tried }     get the house done up
//   fear                                 keep away from what frightened them
//   leave                                leave Lisbon
// Born and ended here, when they think things over; what it changes is in bend(), and what they say of it in talk.js.
// A purpose is someone's own, not a crowd's: only so many in the city hold the same kind at once.
// ctx (all optional): { fearOf, find(id), canHire(p), session(), opinion(p, s), homeDone(p, since), say(p, intent), shareHolding(kind) }.
export const AIM_KINDS = ["peace", "score", "job", "friend", "work", "house", "fear", "leave"];
const AIM_FOR = 6 * DAY; // the longest anyone keeps at one
const AIM_REST = 2 * DAY; // how long before they set their mind on the same sort of thing again
const AIMS_AT_ONCE = 2;
const KIND_SHARE = 0.2; // of the city, at most, holding any one kind
const WORK_SHARE = 0.15; // (and of the works, fewer)
const LEAVE_AFTER = 3 * DAY; // of hunger and a bad mood together
const NO_AIMS = new Set(["crier", "marques", "preacher", "leaving", "seller", "tourist"]); // (a part to play, or only passing through)

export const aimOf = (p, kind, who) => p.aims?.find((a) => a.kind === kind && (who === undefined || a.who === who));
const hasFriend = (p, ctx) => [...(p.rel || [])].some(([id, o]) => o.n >= 1 && (!ctx.find || ctx.find(id)));

function roomFor(p, kind, who, ctx) {
  const aims = p.aims || [];
  if (aims.length >= AIMS_AT_ONCE) return false;
  if (who != null ? aims.some((a) => a.who === who) : aimOf(p, kind) || p.aimRest?.[kind] > clock.t) return false;
  return (ctx.shareHolding?.(kind) ?? 0) < (kind === "work" ? WORK_SHARE : KIND_SHARE);
}
function setMind(p, kind, o, ctx) {
  if (roomFor(p, kind, o.who, ctx)) (p.aims ||= []).push({ kind, ...o, born: clock.t, until: clock.t + AIM_FOR });
}
// An aim is over: met (true), failed (false) or simply dropped (null). What is met or failed is kept, of no one in
// particular (or it would come up in talk as what that person did), and may be said aloud.
export function endAim(p, aim, met, ctx) {
  p.aims = (p.aims || []).filter((a) => a !== aim);
  (p.aimRest ||= {})[aim.kind] = clock.t + AIM_REST;
  if (met == null) return;
  const kind = met ? "aimMet" : "aimFailed";
  feel(p, { kind });
  ctx?.say?.(p, kind);
}
// Said to their face: an apology taken ends what stood between them, and what was forgiven is let go of.
const GRUDGES = new Set(["quarrel", "argued", "misled", "theft", "refused"]);
export function settleAims(p, { kinds, who, met, forgiven }) {
  for (const a of [...(p.aims || [])]) if (a.who === who && kinds.includes(a.kind)) endAim(p, a, met);
  if (forgiven && p.scars) p.scars = p.scars.filter((s) => !(s.who === who && GRUDGES.has(s.kind)));
}
// Whether it is over, and how; undefined while it stands.
function howItEnds(p, a, fear, ctx) {
  if (a.who != null && ctx.find && !ctx.find(a.who)) return false; // they have died, or gone away
  if (a.kind === "score" && ctx.find?.(a.who)?.jailed > clock.t) return true;
  if (a.kind === "job" && p.role !== "resident") return true;
  if (a.kind === "friend" && hasFriend(p, ctx)) return true;
  if (a.kind === "work" && !a.won && ctx.session) {
    const now = ctx.session();
    if (a.sid == null && now?.options?.some((o) => o.key === a.key)) a.sid = now.id; // (back from a save, the question still open)
    if (a.sid == null) return null;
    // the vote went against it: a failure only for someone who had gone about saying so
    if (now?.id !== a.sid) return a.spoke ? false : null;
  }
  if (a.kind === "house" && ctx.homeDone?.(p, a.born)) return true;
  if (a.kind === "fear" && fear < 0.2 && clock.t - a.born >= DAY) return true;
  if (a.kind === "leave" && (p.hunger || 0) < 0.4 && (p.mood || 0) > -0.3) return null; // life has improved
  if (clock.t >= a.until) return null; // time passes, and they let it go: nothing to remember
}
function thinkOverAims(p, gap, ctx) {
  if (!p.traits) return;
  if (NO_AIMS.has(p.role)) {
    for (const s of p.scars || []) s.thought = true; // (whoever takes up a life of their own later starts from then)
    return;
  }
  const t = p.traits,
    fear = ctx.fearOf?.(p) ?? p.fear ?? 0;
  p.lonelyFor = (p.lonely || 0) > 0.6 ? (p.lonelyFor || 0) + gap : 0;
  // (a meal does not wipe out days of it: it wears off as slowly as it came)
  p.wretchedFor = Math.max(0, (p.wretchedFor || 0) + ((p.hunger || 0) > 0.6 && (p.mood || 0) < -0.5 ? gap : -gap));
  for (const a of [...(p.aims || [])]) {
    const end = howItEnds(p, a, fear, ctx);
    if (end !== undefined) endAim(p, a, end, ctx);
  }
  // what has happened to them since they last thought it over
  for (const s of p.scars || []) {
    if (s.thought) continue;
    s.thought = true;
    if (s.who == null || s.heard) continue;
    const fellOut = s.kind === "quarrel" || s.kind === "argued";
    if (fellOut && s.known && t.patience > 0.4) setMind(p, "peace", { who: s.who, name: s.name }, ctx);
    // (a wrong done to them, in the proud; hard words only with someone it had already gone bad with)
    else if (s.kind === "argued" ? s.sour && t.pride > 0.5 : (s.kind === "misled" || s.kind === "theft") && t.pride > 0.7) setMind(p, "score", { who: s.who, name: s.name }, ctx);
  }
  // and how things stand
  if (fear > 0.6 && t.patience < 0.3) setMind(p, "fear", {}, ctx);
  if (p.wretchedFor >= LEAVE_AFTER && p.role === "resident") setMind(p, "leave", {}, ctx); // (those with a trade stay by it)
  // (someone may have gone and asked already, before they thought it over: the want is still theirs)
  const want = p.wants || p.wanted;
  p.wanted = null;
  if (want) setMind(p, "house", { district: want.district, look: want.look, tried: clock.t }, ctx);
  if (p.lonelyFor >= DAY && t.sociability > 0.5 && !hasFriend(p, ctx)) setMind(p, "friend", {}, ctx);
  if (p.role === "resident" && (p.kind === "capote" || p.hired) && ctx.canHire?.(p)) setMind(p, "job", {}, ctx);
  // a work: only for someone of the character to take it up, who holds a view of it or feels strongly
  const s = ctx.session?.();
  if (s && (t.pride + t.curiosity > 1.1 || t.diligence > 0.6) && roomFor(p, "work", null, ctx)) {
    const top = ctx.opinion(p, s)[0];
    if (top && (viewOf(p, "work:" + top.o.kind) > 0.5 || top.score > 0.85)) setMind(p, "work", { work: top.o.kind, district: top.o.district, key: top.o.key, sid: s.id }, ctx);
  }
}
// An aim as a save has it, or nothing if it is not one: whatever else a save holds, it cannot throw later. The question
// a work was before may be long settled by the time they are back, so that is asked again (howItEnds).
const isText = (v) => typeof v === "string" && v.length > 0;
export function keptAim(a) {
  if (!a || !AIM_KINDS.includes(a.kind) || !Number.isFinite(a.born) || !Number.isFinite(a.until)) return null;
  const out = { kind: a.kind, born: a.born, until: a.until };
  if (Number.isFinite(a.tried)) out.tried = a.tried;
  if (a.kind === "peace" || a.kind === "score") {
    if (!Number.isFinite(a.who) || !isText(a.name)) return null;
    Object.assign(out, { who: a.who, name: a.name });
  } else if (a.kind === "work") {
    if (!isText(a.work) || !isText(a.district)) return null;
    Object.assign(out, { work: a.work, district: a.district, key: isText(a.key) ? a.key : null, sid: null });
    if (a.won === true) out.won = true;
    if (a.spoke === true) out.spoke = true;
  } else if (a.kind === "house") {
    if (!isText(a.look) || !isText(a.district)) return null;
    Object.assign(out, { look: a.look, district: a.district });
  }
  return out;
}
// The one line for the panel, in the language running: the first thing they set their mind on, and why.
export function aimLine(p) {
  const a = p.aims?.[0];
  return a ? T("ui.aim." + a.kind, aimWords(a)) : null;
}
export const aimWords = (a) => (a.kind === "work" ? { work: workName({ kind: a.work, district: a.district }) } : a.name ? { who: a.name } : {});

// What they remember, and how they feel, bends what they are about to do. Each option of weigh() may say what
// it is about, { stall } (an id), { who } (an id) or { home: true }, and is then worth less where they were
// wronged or misled and more where they were done good, and a heavy mood takes the taste from strolling and
// company and sends them home. A reason is added for each change (two at most).
// What they have set their mind on bends it too, and may add an option of its own.
// Nothing urgent is touched: fire, flight, fear, someone hurt, a hurt body's own rest, and a hunger above 0.85;
// and the trade keeps four parts in five of its worth, whatever they remember or want.
// ctx: { injured(p), add, and for aims find, canHire, canLeave, shaking, siteOf and what they can go and do }.
// (It only reads ctx: the city's own functions come in through it, not by import.)
const URGENT = new Set(["fire", "flee", "fear", "help", "steal"]);
const LEISURE = new Set(["stroll", "company", "curious", "sights", "theatre", "school"]);
const LOW = -0.3; // a mood worse than this is felt in what they choose
const share = (now, full) => Math.min(1, Math.abs(now) / full);

export function bend(p, opts, ctx = {}) {
  if ((p.hunger || 0) > 0.85) return opts;
  const hurt = !!ctx.injured?.(p);
  const mood = p.mood || 0;
  const scars = scarsOf(p, (s) => Math.abs(s.now) >= GONE);
  const aims = aimsInPlay(p, opts, ctx, hurt);
  const asked = askedTo(p, opts, ctx, hurt);
  if (!scars.length && mood >= LOW && !aims.length && !asked) return opts;
  // goals turn people aside, but do not stop the works: nothing an aim lifts or offers rises above real work in hand
  const trade = Math.max(0, ...opts.filter((o) => o.key === "work").map((o) => o.u));
  const under = (u) => (trade >= REAL_WORK ? Math.min(u, trade - WORK_FIRST) : u);
  for (const o of opts) {
    if (URGENT.has(o.key) || (hurt && o.key === "rest")) continue;
    const before = o.u;
    let u = o.u,
      told = 0; // (no change without its reason, and two at most)
    const change = (by, why) => {
      if (told >= 2) return;
      told++;
      u *= by;
      o.why.push(by < 1 ? T("mind.though", { why }) : why); // (a reason that held them back is not the reason they went)
    };
    for (const aim of aims) {
      const by = aimBears(aim, o);
      if (by !== 1) change(by, T("mind.aim." + aim.kind, aimWords(aim)));
    }
    if (o.key !== "work" && u > before) u = Math.max(before, under(u));
    const a = o.about;
    if (a?.stall) {
      const s = scars.filter((x) => x.stall === a.stall && !x.good).sort((m, n) => Math.abs(n.now) - Math.abs(m.now))[0];
      if (s) change(1 - 0.5 * share(s.now, 0.7), T("mind.scarStall", { who: s.name || "?" }));
    } else if (a?.who != null && !aimOf(p, "peace", a.who)) {
      // (and going to make it up with someone, the wrong is no reason to stay away)
      const mine = scars.filter((x) => x.who === a.who && x.name != null && !x.gave).sort((m, n) => Math.abs(n.now) - Math.abs(m.now))[0];
      if (mine?.good) change(1 + 0.3 * share(mine.now, 0.7), T("mind.scarKind", { who: mine.name }));
      else if (mine) change(1 - 0.6 * share(mine.now, 0.9), T("mind.scarWronged", { who: mine.name }));
    }
    if (mood < LOW) {
      const heavy = Math.min(1, (LOW - mood) / 0.7); // 0 at the edge, 1 at -1
      if (LEISURE.has(o.key)) change(1 - 0.4 * heavy, T("mind.lowMood"));
      else if (o.key === "rest" && a?.home) change(1 + 0.4 * heavy, T("mind.lowMoodHome"));
    }
    if (o.key === "work") u = Math.max(u, before * 0.8);
    o.u = Math.max(0.01, Math.round(u * 100) / 100);
  }
  offerAims(p, opts, aims, ctx, under);
  if (asked) offerInvite(p, asked, ctx, under);
  return opts;
}

// Aims give way to anything urgent: fire, a thief, someone hurt, the ground shaking, a real fright, their own hurt
// body. And someone hungry enough to go and eat eats first (leaving apart, which hunger is the reason for).
const AIMS_FED = 0.7;
const REAL_WORK = 0.3; // (waiting about on a quay for a ship is worth less than this, and can be left)
const WORK_FIRST = 0.05; // enough that a whim does not tip it
function aimsInPlay(p, opts, ctx, hurt) {
  if (hurt || !p.aims?.length || ctx.shaking?.()) return [];
  if (opts.some((o) => URGENT.has(o.key) && (o.key !== "fear" || o.u >= 0.5))) return [];
  return (p.hunger || 0) > AIMS_FED ? p.aims.filter((a) => a.kind === "leave") : p.aims;
}
// Asked along by a friend to something that is on (a launch, a work going up): while it lasts, and it is still there
// to see, and nothing urgent is on the table. It lapses, and is not saved. Going is the same as going alone.
function askedTo(p, opts, ctx, hurt) {
  const a = p.invited;
  if (!a) return null;
  if (clock.t >= a.until) return void (p.invited = null);
  if (hurt || ctx.shaking?.() || opts.some((o) => URGENT.has(o.key) && (o.key !== "fear" || o.u >= 0.5))) return null;
  if (a.kind === "launch") return ctx.launch?.(a.ship) ? a : void (p.invited = null);
  if (a.kind === "fest") return ctx.fest?.() ? a : void (p.invited = null);
  const site = ctx.siteOf?.(a.job);
  return site ? a : void (p.invited = null);
}
function offerInvite(p, a, ctx, under) {
  if (!ctx.add) return;
  const t = p.traits || {};
  const go = (p) => {
    p.invited = null;
    if (a.kind === "launch") return ctx.seeLaunch(p, ctx.launch(a.ship));
    return a.kind === "fest" ? ctx.festival(p) : ctx.watchWorks(p, ctx.siteOf(a.job));
  };
  ctx.add("curious", under(0.55 + 0.25 * (t.sociability || 0) + 0.1 * (t.curiosity || 0)), T(a.host ? "goal.invitedWith" : "goal.invited", { place: a.name, who: a.by }), [T(a.host ? "mind.invitedWith" : "mind.invited", { place: a.name, who: a.by })], go, [], null, { who: a.who });
}
// What an aim makes of what is already on the table: how many times its worth.
function aimBears(a, o) {
  switch (a.kind) {
    case "peace":
      return o.key === "company" && o.about?.who === a.who ? 1.5 : 1;
    case "job":
      return o.key === "job" ? 1.4 : 1;
    case "friend":
      return o.key === "company" ? 1.5 : 1;
    case "work":
      return o.key === "campaign" ? 1.3 : o.key === "curious" && o.about?.work === a.work ? 1.6 : 1;
    case "house":
      return o.key === "speak" ? 1.4 : 1;
    case "fear":
      return o.key === "pray" ? 1.5 : o.about?.quay ? 0.8 : 1;
  }
  return 1;
}
// And what it puts on the table that was not there. Through weigh's own add: it is weighed with the rest, and nobody
// goes without weighing it. What they have just tried they do not try again straight away.
const AIM_AGAIN = DAY / 4;
const PEACE_CHASES = 2; // someone who has moved on by the time they get there is gone after, this many times
const LEAVE_WORTH = 0.75; // once they have made up their mind, above most of what a day holds
function offerAims(p, opts, aims, ctx, under) {
  if (!ctx.add) return;
  const t = p.traits || {};
  const offer = (key, u, ...rest) => ctx.add(key, under(u), ...rest);
  const has = (test) => opts.some(test);
  const rested = (a, gap = AIM_AGAIN) => clock.t - (a.tried ?? -Infinity) >= gap;
  for (const a of aims) {
    const why = [T("mind.aim." + a.kind, aimWords(a))];
    const trying = (run) => (p) => ((a.tried = clock.t), run(p));
    if (a.kind === "peace") {
      const q = ctx.find?.(a.who);
      if (q && !q.inside && rested(a) && Math.hypot(q.x - p.x, q.y - p.y) < 50 && !has((o) => o.key === "company" && o.about?.who === a.who)) offer("company", 0.35 + 0.3 * (t.patience || 0), T("goal.peace", { who: a.name }), why, trying((p) => ctx.seekFriend(p, q, PEACE_CHASES)), [], null, { who: a.who });
    } else if (a.kind === "job") {
      if (ctx.canHire?.(p) && !has((o) => o.key === "job")) offer("job", 0.3 + 0.5 * (t.diligence || 0), T("goal.askWork"), why, (p) => ctx.askForWork(p));
    } else if (a.kind === "friend") {
      if (!has((o) => o.key === "company")) offer("company", 0.2 + 0.3 * (t.sociability || 0), T("goal.company"), why, (p) => ctx.seekCompany(p));
    } else if (a.kind === "work") {
      const s = ctx.siteOf?.(a.work);
      if (s && !(p.watchT > clock.t) && !has((o) => o.key === "curious" && o.about?.work === a.work)) offer("curious", 0.2 + 0.35 * (t.curiosity || 0), T("goal.watch", aimWords(a)), why, (p) => ctx.watchWorks(p, s), [], null, { work: a.work });
    } else if (a.kind === "house") {
      if (!p.wants && rested(a, DAY)) offer("speak", 0.25 + 0.4 * (t.pride || 0), T("goal.petition", { look: T("look." + a.look) }), why, trying((p) => ((p.wants = { district: a.district, look: a.look }), ctx.askForWorks(p))));
    } else if (a.kind === "fear") {
      if (!has((o) => o.key === "pray") && rested(a)) offer("pray", 0.25 + 0.4 * (t.piety || 0), T("goal.pray"), why, trying((p) => ctx.pray(p)));
    } else if (a.kind === "leave") {
      if (clock.t - a.born >= DAY && ctx.canLeave?.(p)) offer("leave", LEAVE_WORTH, T("goal.leave"), why, (p) => ctx.leaveLisbon(p));
    }
  }
}

// What they make of the governor, of a public work and of a trade, each from -1 (against) to 1 (for), and none
// until something gives them one. A topic is "gov", "work:<kind>" or "trade:<role>"; p.views keeps numbers under
// those keys and no words. A view is changed by what happens to them (an edict that fed them or left them
// hungry) and by what a friend says to them, a little at a time.
const slot = (p, topic) => {
  const v = (p.views ||= { gov: 0, works: {}, trades: {} });
  v.works ||= {};
  v.trades ||= {};
  const [kind, name] = String(topic).split(":");
  return kind === "work" ? [v.works, name] : kind === "trade" ? [v.trades, name] : [v, "gov"];
};
export function viewOf(p, topic) {
  if (!p.views) return 0;
  const [o, k] = slot(p, topic);
  return o[k] || 0;
}
// `by` is signed, and a view stays within [-1, 1].
export function swayView(p, topic, by) {
  if (!by || !topic) return 0;
  const [o, k] = slot(p, topic);
  o[k] = Math.round(clamp((o[k] || 0) + by) * 1000) / 1000;
  return o[k];
}

// ---- habits: a day of their own ----
// Hours kept a little early or late, a few places they go, what turns them aside, and what makes them stop at work. None
// of this decides what anyone does (that is weigh, in agents.js): it colours how a choice already made is carried out.
const AT_BAD = new Set(["theft", "hurt", "quarrel", "misled"]); // where these happened can drive them from it
const AT_GOOD = new Set(["shared", "helped", "launch"]); // and where these did can make it a place of theirs
const LASTING = -0.8; // a wrong this heavy keeps them away longer than it weighs on them
const AVOID_NEAR = 8; // tiles
const AVOID_FOR = DAY * 20;
const AVOID_MOST = 3;
const DISTRACT_CHANCE = 1 / 40; // each look (twice a second), once the day is over
const spot = (a) => (Array.isArray(a) && Number.isFinite(a[0]) && Number.isFinite(a[1]) ? [Math.round(a[0]), Math.round(a[1])] : null);
const tenth = (n) => Math.round(n * 10) / 10;
function avoidFor(p) {
  const h = (p.habits ||= { shift: 0, places: [], avoid: [], distractAt: 0 });
  h.avoid ||= [];
  if (h.avoid.length >= AVOID_MOST) h.avoid.splice(0, h.avoid.length - AVOID_MOST + 1);
  return h.avoid;
}
// What they keep at birth: hours within an hour either way, and two to four places among those they could reach
// (`spots`), the ones the kind of person favours first (`dear`: the church for the devout, the quay for a fisherman).
export function makeHabits(r, from, spots, dear = []) {
  const reach = spots.filter(([x, y]) => Math.hypot(x - from.x, y - from.y) < 45);
  const pool = (reach.length >= 2 ? reach : spots).map(([x, y]) => [tenth(x), tenth(y)]);
  const places = [];
  const take = (pt) => pt && !places.some((q) => q[0] === pt[0] && q[1] === pt[1]) && places.push([tenth(pt[0]), tenth(pt[1])]);
  const n = 2 + Math.floor(r() * 3);
  for (const d of dear) if (places.length < n - 1 && r() < 0.75) take(d);
  while (places.length < n && pool.length) take(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return { shift: Math.round((r() * 2 - 1) * 100) / 100, places, avoid: [], distractAt: 0 };
}
// A saved person's habits, or nothing if they are not any: whatever else a save holds, it cannot throw later.
export function keptHabits(h) {
  if (!h || !Number.isFinite(h.shift)) return null;
  const places = (Array.isArray(h.places) ? h.places : []).filter((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).map(([x, y]) => [x, y]).slice(0, 4);
  if (places.length < 2) return null;
  const avoid = (Array.isArray(h.avoid) ? h.avoid : []).filter((q) => Array.isArray(q) && q.length >= 3 && q.slice(0, 3).every(Number.isFinite)).map(([x, y, t]) => [x, y, t]).slice(0, AVOID_MOST);
  return { shift: clamp(h.shift), places, avoid, distractAt: Number.isFinite(h.distractAt) ? h.distractAt : 0 };
}
// The hour as their routine reads it: an hour early or late, round the clock. (The curfew reads the clock's own.)
export const shiftedHour = (p, h) => (((h + (p.habits?.shift || 0)) % 24) + 24) % 24;
// A place of their own to go to: one of theirs, or one a kindness has made theirs, never one near where they were wronged.
// ok(pt) is the caller's say on whether it is there to go to at all.
export function habitPlace(p, r, ok = () => true) {
  const h = p.habits;
  if (!h?.places?.length) return null;
  const keep = (s) => s.at && !s.heard;
  const away = [
    ...(h.avoid || []).filter((a) => clock.t - a[2] < AVOID_FOR),
    ...scarsOf(p, (s) => AT_BAD.has(s.kind) && keep(s) && s.now <= -0.15).map((s) => s.at),
  ];
  const dear = scarsOf(p, (s) => AT_GOOD.has(s.kind) && keep(s) && s.now >= 0.15).map((s) => s.at);
  const pool = [...h.places, ...dear].filter((pt) => ok(pt) && !away.some((a) => Math.hypot(a[0] - pt[0], a[1] - pt[1]) < AVOID_NEAR));
  return pool.length ? pool[Math.floor(r() * pool.length)] : null;
}
// How often, in the second, a builder takes a breath instead of working: the slack more than the keen, the tired more
// than the rested, the low in spirits more than the cheerful.
export function pauseRate(p) {
  const lazy = 1 - (p.traits?.diligence ?? 0.5),
    tired = Math.max(0, 0.6 - (p.energy ?? 1)) / 0.6,
    low = Math.max(0, -(p.mood || 0));
  return 0.002 + 0.012 * lazy + 0.015 * tired + 0.006 * low;
}
// Something seen from afar that turns them aside, once in a while: a friend, a boat coming in. ctx: r (the seeded
// chance), emergency (anyone's cry, a tremor, a fire), chance (each look), and sights, a function for what there is to
// see, which is only asked when it comes to it: [{ key, at, vars }]. Not while carrying, hurried by hunger or in an
// emergency, and not twice in a day.
export function distraction(p, ctx) {
  const h = p.habits;
  if (!h || p.carry || p.inside || (p.hunger || 0) > 0.8 || clock.t < (h.distractAt || 0)) return null;
  if (ctx.r() >= (ctx.chance ?? DISTRACT_CHANCE) || ctx.emergency?.()) return null;
  const sights = ctx.sights?.() || [];
  if (!sights.length) return null;
  const s = sights[Math.floor(ctx.r() * sights.length)];
  h.distractAt = clock.t + DAY;
  return { at: s.at, why: { key: s.key, vars: s.vars || {} } };
}
