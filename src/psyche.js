// What stays with a person, and how they feel today. A few things mattered to them (a theft, a kindness, a
// tremor): each is kept as a scar, which is a kind and an id and the name of whoever it was about, never a
// sentence, so that it reads in whatever language is running and a save holds nothing to translate. They
// fade, the light ones in a day and the grave ones over weeks, and what is left of them, with an empty
// belly and a fright, sets the mood they drift towards.
//
// This does not decide anything. What anyone does is still weighed in agents.js; this only keeps the memory
// the weighing may ask of. (And it does not import agents.js: what it needs of the city comes in as ctx.)
import { clock, DAY } from "./time.js";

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
// theirs, which outlives them; `at` is only where, and is not kept.
export function feel(p, { kind, who, name }) {
  const e = EVENTS[kind];
  if (!e) return;
  const scars = (p.scars ||= []);
  scars.push({ kind, who: who ?? null, name: name ?? null, t: clock.t, w: e.w, good: e.good });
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
