// What stays with a person, and how they feel today. A few things mattered to them (a theft, a kindness, a
// tremor): each is kept as a scar, which is a kind and an id and the name of whoever it was about, never a
// sentence, so that it reads in whatever language is running and a save holds nothing to translate. They
// fade, the light ones in a day and the grave ones over weeks, and what is left of them, with an empty
// belly and a fright, sets the mood they drift towards.
//
// This does not decide anything. What anyone does is still weighed in agents.js; this only keeps the memory
// the weighing may ask of. (And it does not import agents.js: what it needs of the city comes in as ctx.)
import { clock, DAY } from "./time.js";
import { T } from "./text.js";

// What each kind of event weighs on whoever lived it: its sign is whether it was good. A greeting, or being
// agreed with, is not on the list: it is not remembered.
const W = { misled: -0.7, theft: -0.9, quarrel: -0.8, refused: -0.3, arrest: -0.9, silenced: -0.4, argued: -0.3, shared: 0.5, alms: 0.5, helped: 0.6, tookIn: 0.7, beam: 0.3, fish: 0.2, tremor: -0.8, fire: -0.7, hurt: -0.8, launch: 0.5, voteWon: 0.4, voteLost: -0.3, aimMet: 0.6, aimFailed: -0.5 };
export const EVENTS = Object.fromEntries(Object.entries(W).map(([kind, w]) => [kind, { w, good: w > 0 }]));

const MOST = 30; // nobody keeps more than this
const GONE = 0.05; // what weighs less than this is forgotten
const EVERY = 5; // seconds of the clock between one thinking over of how they feel and the next
const TAU = 15; // seconds the mood takes to come most of the way to where it is headed

// Days for a scar to be half gone: a light thing in one, a heavy one in three, a grave one in eight.
const halfLife = (w) => (Math.abs(w) < 0.4 ? 1 : Math.abs(w) < 0.7 ? 3 : 8);
const left = (s, t = clock.t) => s.w * 0.5 ** ((t - s.t) / DAY / halfLife(s.w));
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));

// Something happened to p that they will remember. `who` is the id of the other party, if any, and `name`
// theirs, which outlives them; `at` is only where, and is not kept. `stall` is the id of a stall, when the
// memory is of a place and not only of a person.
export function feel(p, { kind, who, name, stall }) {
  const e = EVENTS[kind];
  if (!e) return;
  const scars = (p.scars ||= []);
  const scar = { kind, who: who ?? null, name: name ?? null, t: clock.t, w: e.w, good: e.good };
  if (stall) scar.stall = stall;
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
  let target = 0;
  for (const s of p.scars || []) target += left(s) * 0.6;
  target = clamp(target, -0.8, 0.8);
  target -= Math.max(0, (p.hunger || 0) - 0.5) * 0.6;
  target -= 0.5 * (ctx?.fearOf?.(p) ?? p.fear ?? 0);
  p.mood = clamp((p.mood || 0) + (clamp(target) - (p.mood || 0)) * (1 - Math.exp(-gap / TAU)));
}

// What they remember, and how they feel, bends what they are about to do. Each option of weigh() may say what
// it is about, { stall } (an id), { who } (an id) or { home: true }, and is then worth less where they were
// wronged or misled and more where they were done good, and a heavy mood takes the taste from strolling and
// company and sends them home. A reason is added for each change (two at most).
// Nothing urgent is touched: fire, flight, fear, someone hurt, a hurt body's own rest, and a hunger above 0.85;
// and the trade keeps four parts in five of its worth, whatever they remember.
// ctx: { injured(p) }. (It only reads ctx: the city's own functions come in through it, not by import.)
const URGENT = new Set(["fire", "flee", "fear", "help", "steal"]);
const LEISURE = new Set(["stroll", "company", "curious", "sights", "theatre", "school"]);
const LOW = -0.3; // a mood worse than this is felt in what they choose
const share = (now, full) => Math.min(1, Math.abs(now) / full);

export function bend(p, opts, ctx = {}) {
  if ((p.hunger || 0) > 0.85) return opts;
  const hurt = !!ctx.injured?.(p);
  const mood = p.mood || 0;
  const scars = scarsOf(p, (s) => Math.abs(s.now) >= GONE);
  if (!scars.length && mood >= LOW) return opts;
  for (const o of opts) {
    if (URGENT.has(o.key) || (hurt && o.key === "rest")) continue;
    const before = o.u;
    let u = o.u;
    const a = o.about;
    if (a?.stall) {
      const s = scars.filter((x) => x.stall === a.stall && !x.good).sort((m, n) => Math.abs(n.now) - Math.abs(m.now))[0];
      if (s) (u *= 1 - 0.5 * share(s.now, 0.7)), o.why.push(T("mind.scarStall", { who: s.name || "?" }));
    } else if (a?.who != null) {
      const mine = scars.filter((x) => x.who === a.who && x.name != null).sort((m, n) => Math.abs(n.now) - Math.abs(m.now))[0];
      if (mine?.good) (u *= 1 + 0.3 * share(mine.now, 0.7)), o.why.push(T("mind.scarKind", { who: mine.name }));
      else if (mine) (u *= 1 - 0.6 * share(mine.now, 0.9)), o.why.push(T("mind.scarWronged", { who: mine.name }));
    }
    if (mood < LOW) {
      const heavy = Math.min(1, (LOW - mood) / 0.7); // 0 at the edge, 1 at -1
      if (LEISURE.has(o.key)) (u *= 1 - 0.4 * heavy), o.why.push(T("mind.lowMood"));
      else if (o.key === "rest" && a?.home) (u *= 1 + 0.4 * heavy), o.why.push(T("mind.lowMoodHome"));
    }
    if (o.key === "work") u = Math.max(u, before * 0.8);
    o.u = Math.max(0.01, Math.round(u * 100) / 100);
  }
  return opts;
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
