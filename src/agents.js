// The townspeople: what each one knows, wants and does, and how they meet.
//
// Every person has needs (hunger, household goods), a trade (porter, builder, fishwife, soldier,
// friar, townsman) and a set of beliefs about the city: which stall has bread, what the works yard
// holds, which ship is in, what the last edict said. Beliefs come from seeing a place, hearing the
// crier, or being told by someone else, so news spreads through the square rather than reaching
// everyone at once. Decisions are made from beliefs, not from the true state, and are checked again
// as the walk goes on: when a belief changes, the plan can change.
import { toScreen, rng, hash } from "./iso.js";
import { personFx } from "./npcfx.js";
import { M, matAt } from "./world.js";
import { cellAt, cellXY, path, taken, free, nearestFree, nearestWalk, walk, walkState, reachable } from "./grid.js";
import { personStrip, pickKind, fashionOf, FW, FH, WALK, ACT, IDLE, PER_VIEW } from "./people.js";
import * as E from "./economy.js";
import { voiceFor, line } from "./lines.js";
import { feel, stepPsyche, bend, makeHabits, keptHabits, shiftedHour, habitPlace, pauseRate, distraction, viewOf as view, swayView, aimOf, endAim, keptAim, standing, AIM_KINDS } from "./psyche.js";
import { converse, applyTalk, talkTime, pace } from "./talk.js";
import { T, LANG, waysOf, workName, res as resName, stallName, districtName, nameFor, femOf, gist, hullStage } from "./text.js";
import { STALLS, venue, front, behind, stallFor, depot, BOARD, PACO, GUARD_POST, PATROL, CHURCH, FOUNTAINS, STROLL, BERTHS, FISH_LANDING, CAFES, RADIO, stand, landing, STATUE, COLUMNS } from "./places.js";
import { shops, nearestShop, marketDoor, marketShop, isOpen, shut, initShops } from "./shops.js";
import { buildings, buildingLots } from "./world.js";
import { clock, hour, month, isNight, DAY, year, anim } from "./time.js";
import { heat, inShadeAt, shadeNear } from "./shade.js";
import { quench, endPreacher } from "./events.js";
import { seeded } from "./run.js";

const r = rng(seeded(1758)); // this run's chance
const rHabit = rng(seeded(1759)); // and for what habits a person is born with, so that these do not change who else is born, or how
const pick = (a) => a[Math.floor(r() * a.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const ICON = { ALERT: 10, COIN: 11, SCROLL: 12, HEART: 13, ZZZ: 14, TALK: 15, HAMMER: 16, ASK: 17, EMPTY: 18, WATER: 19, BREAD: 20, HAT: 21, ANCHOR: 22, CROSS: 23, FLOWER: 24, CAMERA: 25, PAPER: 33, RADIO: 34, PHONE: 35, TV: 36, BELL: 37, PLANE: 38 };
export { RADIO };
// What visitors come to see.
const SIGHTS = [STATUE, [76.5, 33.5], COLUMNS[0], [82.25, 61.6], [136.5, 3.6], [23, 15], [56, 2]]; // the arch, the steps, the church, the Casa dos Bicos, the slipways
// Only the city on show can be gone to: a place in a district not yet shown is no place at all.
const onShow = (pt) => matAt(pt[0], pt[1]) !== -1;
const shownOf = (list, or) => {
  const ok = list.filter(onShow);
  return ok.length ? ok : or;
};

export const people = [];
let city = null;
let hooks = {};
let homes = [];
let nextId = 1;

const ROLE = { galego: "porter", sailor: "porter", fisherman: "porter", labourer: "builder", varina: "varina", soldier: "guard", friar: "friar", nun: "friar", gentleman: "merchant", lady: "resident", capote: "resident", maid: "resident", elder: "resident", beggar: "resident", crier: "crier", marques: "marques", tourist: "tourist" };

// ---- the strips, one per look and load ----
const strips = new Map();
function stripOf(p) {
  const load = loadOf(p);
  const action = p.moving ? (running(p) ? "run" : null) : p.act?.anim || null;
  const key = `${p.kind}:${p.look}:${load}:${p.era}:${action}`;
  if (!strips.has(key)) strips.set(key, personStrip(p.kind, p.look, load, p.era, action));
  return strips.get(key);
}
// Running, not walking: away from the river or a fire, after a thief, or away with what he snatched.
const RUNNING = new Set(["flee", "fleeFire", "runAway", "chase"]);
const running = (p) => RUNNING.has(p.whyKey);
// The frame to draw: the walk (by the ground covered, or by the clock at speed, so the legs never blur),
// the work in hand at its own pace, or standing, with a blink now and then.
function frameOf(p) {
  const base = p.view * PER_VIEW;
  if (p.moving) {
    const run = running(p);
    const step = anim.fast ? Math.floor(anim.t * (run ? 14 : 9) + p.id) : Math.floor(p.walked / (run ? 0.13 : 0.11));
    return base + (step % WALK);
  }
  if (p.act?.anim) return base + ACT + (Math.floor((anim.t * 1000) / (140 + (p.id % 5) * 15) + p.id) % 4);
  return base + IDLE + ((anim.t + p.id * 0.37) % 4.3 < 0.13 ? 1 : 0);
}
function loadOf(p) {
  if (p.carry) return E.RES[p.carry.res].load;
  switch (p.role) {
    case "guard":
      return "musket";
    case "crier":
      return "scroll";
    case "marques":
      return "cane";
    case "varina":
      return p.fish > 0 ? undefined : "empty";
    case "friar":
      return p.bread > 0 ? "bread" : null;
  }
  if (p.water) return "barrel";
  if (p.bag && p.bag.until > clock.t) return p.bag.load;
  return null;
}

// ---- the people's knowledge ----
function learn(p, key, v, from) {
  const old = p.know[key];
  const same = old && JSON.stringify(old.v) === JSON.stringify(v);
  // where it came from: who told them, who told that one, and so on back to whoever saw it
  // (the crier, crying an edict, is only a voice: his name and no more)
  const person = from && typeof from === "object";
  const chain = person ? [{ who: from.name, id: from.id, t: clock.t }, ...(from.know?.[key]?.chain || [{ saw: from.name, id: from.id, t: from.know?.[key]?.t ?? clock.t }])].slice(0, 5) : from ? [{ who: from, t: clock.t }] : null;
  p.know[key] = { v, t: clock.t, from: person ? from.name : from ?? null, fromId: person ? from.id : undefined, chain };
  if (!same && WATCHED.test(key)) p.rethink = true; // news that bears on their plans: they think again
  return !same;
}
const knows = (p, key) => p.know[key]?.v;
// News that goes stale. A wrong done, a thief, a works or a house done up is told for a few days (a day is a month of the
// calendar) and a rumour for fewer, and then it is not passed on; whoever only heard of it forgets it, and whoever saw it
// for themselves keeps what they saw.
const NEWS_FOR = 4 * DAY,
  RUMOUR_FOR = 3 * DAY;
const STALES = /^(hurt|thief|jailed|reno|works):/;
const staleNews = (k, kv) => (k === "rumour" ? clock.t - kv.t > RUMOUR_FOR : STALES.test(k) && clock.t - kv.t > NEWS_FOR);
function forgetNews(p) {
  for (const [k, kv] of Object.entries(p.know)) if (kv.from != null && staleNews(k, kv)) delete p.know[k];
}

// Everything a person can see from where they stand.
function look(p) {
  for (const s of shops) {
    if (Math.abs(p.x - s.door[0]) >= 7 || Math.abs(p.y - s.door[1]) >= 7 || !isOpen(s)) continue;
    // a shop with scaffolding over its door is shut; one they thought shut and see open again, open
    if (shut(s)) learn(p, "shut:" + s.key, true);
    else (p.know["shut:" + s.key]?.v && learn(p, "shut:" + s.key, false), learn(p, "stall:" + s.id, stallHas(s)));
  }
  seeWorks(p);
  // a soldier hears a cry of thief and drops what he was doing
  if (p.role === "guard" && !p.inside && !p.chasing && (city.thefts || []).some((t) => !t.guard && clock.t - t.t < 30 && Math.hypot(t.x - p.x, t.y - p.y) < 28)) {
    drop(p);
    interrupt(p);
    answerTheft(p);
  }
  for (const f of city.fires || []) if (Math.abs(f.x - p.x) < 16 && Math.abs(f.y - p.y) < 16 && learn(p, "fire:" + f.bid, true) && !p.inside) bubble(p, ICON.ALERT, 2), hush(p);
  if (city.preacher && !p.know.preacher) {
    const q = people.find((x) => x.id === city.preacher.id);
    if (q && dist(p, q) < 12) learn(p, "preacher", q.name);
  }
  if (Math.hypot(p.x - depot.x, p.y - depot.y) < 8) for (const rr of E.BUILD) learn(p, "yard:" + rr, city.stock[rr] >= E.UNIT);
  for (const b of BERTHS) if (Math.hypot(p.x - b.x, p.y - b.y) < 26) learn(p, "ship:" + b.id, shipSeen(b.id));
  if (Math.hypot(p.x - FISH_LANDING.x, p.y - FISH_LANDING.y) < 16) learn(p, "falua", !!(city.falua && city.falua.state === "docked" && city.falua.fish > 0));
  if (city.decree && city.decree.posted && Math.hypot(p.x - BOARD.x, p.y - BOARD.y) < 3.5 && (knows(p, "decree") || 0) < city.decree.id) {
    learn(p, "decree", city.decree.id);
    judge(p, city.decree);
    remember(p, T("told.decree", { gist: gist(city.decree) }));
  }
}
// An edict that put bread in the mouths of the city is judged by who was fed and who was not: once per edict, when it
// reaches them, a fed person thinks a little better of the governor and a hungry one a little worse.
const FED = ["grain", "fish"];
function judge(p, decree) {
  if ((p.judged || 0) >= decree.id) return;
  p.judged = decree.id;
  if (!decree.alms && !decree.orders?.some((o) => FED.includes(o.res))) return;
  const h = p.hunger || 0;
  swayView(p, "gov", h > 0.5 ? -0.08 : h < 0.3 ? 0.08 : 0);
}
function stallHas(s) {
  return s.goods.some((g) => city.stock[g] >= 1);
}
function shipSeen(berth) {
  const s = city.ships.find((sh) => sh.berth === berth && sh.state === "docked");
  if (!s) return null;
  const goods = Object.keys(s.cargo).filter((k) => s.cargo[k] > 0);
  return goods.length ? { name: s.name, goods } : null;
}
// Where in the world a belief is about, and what is there: the same that someone would see who went and
// looked (for the map, which shows the watcher what the person followed cannot know). Null for beliefs
// that have no place (the edict, a rumour).
export function beliefAt(key, p) {
  const [kind, id] = key.split(":");
  if (kind === "stall") {
    // the one they are going to, if they are going to one; else the one they would go to
    const s = p.task ? nearestShop(id, p.task.x, p.task.y) : nearestShop(id, p.x, p.y);
    return s && { at: s.door, truth: stallHas(s) };
  }
  if (kind === "ship") {
    const b = BERTHS.find((q) => q.id === id);
    return b && { at: [b.x, b.y], truth: shipSeen(b.id) };
  }
  if (kind === "yard") return { at: [depot.x, depot.y], truth: city.stock[id] >= E.UNIT };
  if (kind === "falua") return { at: [FISH_LANDING.x, FISH_LANDING.y], truth: !!(city.falua && city.falua.state === "docked" && city.falua.fish > 0) };
  if (kind === "fire") {
    const f = (city.fires || []).find((q) => String(q.bid) === id);
    return f && { at: [f.x, f.y], truth: true };
  }
  return null;
}

// Word passing from one to another, for the watcher: who told whom, what, and when (in real seconds),
// drawn as a pulse between them (life.js). Not part of the run: nothing reads it back.
export const hops = [];
// News that can go against what someone believed: they had heard one thing, and are now told another.
const GAINSAID = /^(stall|shut|yard):/;
// Two people compare what they know; the fresher news wins. Returns the news that changed hands. A cry of alarm
// is said on the spot; ordinary news is said too, unless `tell` is there to take it and work it into a conversation.
function exchange(a, b, tell = null) {
  const told = [];
  const hop = new Map(); // (for the watcher: the word each one took from the other, news that changed their mind first)
  for (const [x, y] of [[a, b], [b, a]])
    for (const [k, kv] of Object.entries(x.know)) {
      const yv = y.know[k];
      if (yv && yv.t >= kv.t) continue;
      if (staleNews(k, kv)) continue; // (old news is not worth the telling)
      if (k === "decree" && (yv?.v || 0) >= kv.v) continue;
      // they do not take the word of someone they have quarrelled with
      if (((y.rel.get(x.id)?.n || 0) <= -1.5 || aimOf(y, "score", x.id)) && yv) {
        if (!told.some(([a]) => a === y)) told.push([y, x, T("told.distrust", { who: x.name }), true]);
        continue;
      }
      const changed = learn(y, k, kv.v, x);
      if (k === "decree" && city?.decree && kv.v >= city.decree.id) judge(y, city.decree); // (heard from a neighbour, it is judged too)
      y.know[k].t = kv.t; // news is as old as when it was seen, not when it was heard
      if ((changed || !hop.has(y)) && !hop.get(y)?.changed && newsLine(k, kv.v)) hop.set(y, { from: x.id, to: y.id, key: k, v: kv.v, changed });
      // set right: they had it from the very one who sent the teller to an empty stall
      if (kv.contra && yv?.v && yv.fromId === kv.contra.id && y.id !== kv.contra.id) relate(y, people.find((q) => q.id === kv.contra.id) || { id: kv.contra.id, name: kv.contra.who }, -0.3, "misled", { heard: true });
      if (changed) {
        const line = newsLine(k, kv.v);
        if (line) told.push([y, x, line, false, k, kv.v, yv && GAINSAID.test(k) ? "against" : "new"]);
        if (k.startsWith("reno:") && kv.v !== "on") envy(y, +k.slice(5), kv.v, 0.5);
        // a rumour of a worse tremor frightens as much as the teller is trusted; a thief named is thought the less of
        if (k === "rumour") (y.fear = Math.min(1, fearOf(y) + 0.3 * trust(y, x.id) * (0.4 + y.traits.piety))), (y.fearWhy = { k: "rumour", who: x.name, t: clock.t });
        if (k.startsWith("thief:")) {
          const th = people.find((q) => q.id === +k.slice(6));
          if (th && th !== y) relate(y, th, -0.5, "theft", { heard: true });
        }
      }
    }
  for (const [y, x, line, own] of told) remember(y, own ? line : `${x.name}: ${line}`);
  for (const h of hop.values()) if (!a.inside && !b.inside && hops.push({ ...h, at: speechNow() }) > 200) hops.shift();
  // aloud, each says the most pressing of what they told (or that they do not believe a word)
  for (const x of [a, b]) {
    const best = told.filter(([y, t]) => t === x && !y.inside).map(([y, , , own, k, v, heard]) => (own ? { rank: 0, key: "distrust", vars: { who: x.name }, sayer: y, claim: true } : { ...sayNews(k, v, x), sayer: x, heard })).filter((o) => o.key).sort((m, n) => m.rank - n.rank)[0];
    if (!best) continue;
    if (tell && (best.rank === 0 || best.rank > 2)) tell({ teller: best.sayer, key: best.key, vars: best.vars, rank: best.rank, heard: best.heard, claim: best.claim });
    else say(best.sayer, best.key, best.vars, best.rank <= 2);
  }
  return told.length;
}
// "lime, timber and tiles", in the language running.
const listOf = (names) => new Intl.ListFormat(LANG, { style: "long", type: "conjunction" }).format(names).replace(", and ", " and ");
// News as it is said, most pressing first: a fire, a worse tremor coming, a thief, someone hurt, food.
function sayNews(k, v, teller) {
  if (k.startsWith("fire:") && v) {
    const b = buildings[+k.slice(5)];
    return { rank: 1, key: "fire", vars: { district: districtName(E.districtOf(b.x, b.y)) } };
  }
  if (k === "rumour") return { rank: 2, key: "rumour" };
  if (k.startsWith("thief:")) return { rank: 3, key: "thief", vars: { who: v } };
  if (k.startsWith("jailed:")) return { rank: 4, key: "jailed", vars: { who: v } };
  if (k.startsWith("hurt:")) return { rank: 4, key: "hurt", vars: { who: v } };
  if (k.startsWith("stall:")) {
    const st = STALLS.find((q) => "stall:" + q.id === k);
    // the one who went on a false word says whose word it was
    const contra = !v && teller?.know[k]?.contra;
    if (contra) return { rank: 4, key: "contradict", vars: { stall: stallName(st.id), who: contra.who } };
    return v ? { rank: 5, key: "hasFood", vars: { stall: stallName(st.id), res: listOf(st.goods.map(resName)) } } : { rank: 5, key: "noBread", vars: { stall: stallName(st.id) } };
  }
  if (k.startsWith("ship:") && v) return { rank: 5, key: "ship", vars: { res: listOf(v.goods.map(resName)) } };
  if (k === "preacher") return { rank: 6, key: "preacher" };
  if (k === "decree") return { rank: 7, key: "decree" };
  if (k.startsWith("shut:")) {
    const sh = shops.find((q) => "shut:" + q.key === k);
    return sh ? { rank: 7, key: v ? "shut" : "reopened", vars: { shop: stallName(sh) } } : {};
  }
  if (k.startsWith("yard:") && !v) return { rank: 8, key: "noMat", vars: { res: resName(k.slice(5)) } };
  if (k.startsWith("works:")) return { rank: 8, key: "works", vars: { work: T("work." + k.slice(6).split(":")[0], { ship: "" }) } };
  if (k.startsWith("reno:")) {
    const b = buildings[+k.slice(5)];
    return { rank: 9, key: v === "on" ? "renoOn" : "renovated", vars: { district: districtName(E.districtOf(b.x, b.y)) } };
  }
  return {};
}
// What is said aloud is for the watcher only and changes nothing, so it does not draw on the run's seed.
const aloud = Math.random;
const SAY_FOR = 3.4; // seconds a balloon stays up
// The clock the balloons and the turns of a talk run on: real seconds, but it stands still while the game is
// paused, so that a balloon stays up to be read and no turn comes late. (The drawing asks for it every frame, paused or not.)
let heldFor = 0, // seconds spent paused so far
  heldAt = null; // when the pause began, if there is one
export function speechNow() {
  const real = performance.now() / 1000;
  if (clock.paused) heldAt ??= real;
  else if (heldAt !== null) (heldFor += real - heldAt), (heldAt = null);
  return (heldAt ?? real) - heldFor;
}
const ALARM_HEARD = 5; // how far a cry stops the talk of those around it, in tiles
// A cry of something really wrong stops the talk around it: loud as they are, a quarrel in a queue or a preacher do not.
// Fire, a rumour, a thief and a soldier's call are the run's own doing, and end the talk. Whether someone shouts
// "run" or "buckets" is left to the speech's own chance, so those stop the words and do not move anybody: the tremor
// or the fire itself does that, everywhere it happens (feelQuake, look).
const ENDS_TALK = new Set(["fire", "rumour", "robbed", "halt"]);
const STOPS_WORDS = new Set(["run", "run2", "run3", "run4", "wave", "buckets"]);
// What has just been said, and where: the city does not say the same thing twice in the same place.
const lately = [];
const LATELY = 160,
  LATELY_FOR = 25, // seconds
  LATELY_NEAR = 12; // tiles
function saidNear(p) {
  const now = speechNow();
  const here = new Set(lately.filter((l) => now - l.t < LATELY_FOR && Math.hypot(l.x - p.x, l.y - p.y) < LATELY_NEAR).map((l) => l.text));
  return (text) => here.has(text);
}
// A few words said aloud, over the head for a moment (in real seconds, whatever the speed). If they are to be said
// after a pause they wait in turn on p.sayNext, and do not cut off what the person is saying now. `to` is the one
// they are talking to: the turn is said only if the two are still talking when it comes.
function sayText(p, text, alarm = false, after = 0, to = null) {
  if (p.inside) return;
  const now = speechNow();
  const words = text[0].toUpperCase() + text.slice(1);
  if (lately.push({ text: words, x: p.x, y: p.y, t: now }) > LATELY) lately.shift();
  if (alarm) {
    hush(p); // raising their voice, they stop what they were saying
    p.say = { text: words, from: now + after, until: now + after + SAY_FOR, alarm };
  } else if (after > 0) (p.sayNext ||= []).push({ text: words, at: now + after, to });
  else {
    p.say = { text: words, from: now, until: now + SAY_FOR, alarm };
    if (to) followed(p, to, words);
  }
}
function say(p, key, vars = {}, alarm = false, after = 0) {
  if (p.inside) return;
  const ways = waysOf(key); // (there may be more than one way of saying it, and the way changes nothing)
  sayText(p, T("say." + ways[Math.floor(aloud() * ways.length)], vars), alarm, after);
  const ends = ENDS_TALK.has(key);
  if (!ends && !STOPS_WORDS.has(key)) return;
  p.say.emergency = true;
  for (const q of around(p, ALARM_HEARD)) {
    if (ends) hush(q);
    else q.sayNext = null;
  }
}
// What is said to the person followed, or by them, for the panel only. It is finished text, in the language of the
// moment: it is not saved, and nothing that decides anything reads it.
const TALK_LOG = 6;
function followed(who, to, text) {
  for (const x of [who, to]) {
    if (!x || x !== selected) continue;
    (x.talkLog ||= []).unshift({ t: clock.t, text: `${who.name}: ${text}` });
    if (x.talkLog.length > TALK_LOG) x.talkLog.length = TALK_LOG;
  }
}
// What they had still to say goes unsaid, and they do not stand there as if they meant to say it.
function hush(p) {
  p.sayNext = null;
  if (p.act?.kind === "talk") p.act.t = Math.min(p.act.t, 0.2);
}
// The next turn of a conversation, when its moment comes. It goes unsaid if the speaker has gone indoors, if the two
// are no longer talking to each other, or if the moment has passed (a tab out of sight, or a hitch). The clock of the balloons stands still while the game is paused, so a pause does not make a turn late.
const STALE = 2; // seconds
function speakDue(p, now) {
  const next = p.sayNext[0];
  if (!p.inside && next.at > now) return;
  const to = next.to;
  if (p.inside || now - next.at > STALE || (to && (to.inside || p.act?.with !== to || to.act?.with !== p || !people.includes(to)))) {
    p.sayNext = null;
    if (to) to.sayNext = null; // (and the other will not answer what was never said)
    return;
  }
  p.sayNext.shift();
  if (!p.sayNext.length) p.sayNext = null;
  p.say = { text: next.text, from: next.at, until: next.at + SAY_FOR, alarm: false };
  if (to) followed(p, to, next.text);
}
function newsLine(k, v) {
  if (k.startsWith("stall:")) {
    const s = STALLS.find((st) => "stall:" + st.id === k);
    return v ? T("told.hasFood", { stall: stallName(s.id), res: s.goods.map(resName).join(", ") }) : T("told.noBread", { stall: stallName(s.id) });
  }
  if (k.startsWith("ship:") && v) return T("told.ship", { res: v.goods.map(resName).join(", ") });
  if (k === "decree" && city.decree) return T("told.decree", { gist: gist(city.decree) });
  if (k.startsWith("yard:") && !v) return T("told.noMat", { res: resName(k.slice(5)) });
  if (k.startsWith("shut:")) {
    const s = shops.find((q) => "shut:" + q.key === k);
    return s && T(v ? "told.shut" : "told.reopened", { shop: stallName(s) });
  }
  if (k.startsWith("works:")) {
    const [kind, district] = k.slice(6).split(":");
    return T("told.works", { work: T("work." + kind), district: districtName(district), phase: T("phase." + v) });
  }
  if (k === "rumour") return T("told.rumour");
  if (k === "preacher") return T("told.preacherNews", { who: v });
  if (k.startsWith("fire:")) {
    const b = buildings[+k.slice(5)];
    return v && T("told.fireNews", { district: districtName(E.districtOf(b.x, b.y)) });
  }
  if (k.startsWith("hurt:")) return T("told.hurtNews", { who: v });
  if (k.startsWith("thief:")) return T("told.thiefNews", { who: v });
  if (k.startsWith("jailed:")) return T("told.jailedNews", { who: v });
  if (k.startsWith("reno:")) {
    const b = buildings[+k.slice(5)];
    const district = districtName(E.districtOf(b.x, b.y));
    return v === "on" ? T("told.renoOn", { district }) : T("told.renovated", { district, look: T("look." + v) });
  }
  return null;
}

function remember(p, text) {
  if (p.hist[0]?.text === text) return;
  p.hist.unshift({ t: clock.t, text });
  if (p.hist.length > 8) p.hist.length = 8;
}
// Once a month a friendship wears a little thinner and a quarrel mends, unless there is talk to keep it up; and the
// dead are not kept in mind (nor in the save).
const RATE = { fade: 0.99, forgotten: 0.15 }; // (an object so that the probe in tools/ can try other values)
function fadeRelations() {
  const alive = new Set(people.map((q) => q.id));
  for (const p of people)
    for (const [id, o] of p.rel) {
      o.n *= RATE.fade;
      if (!alive.has(id) || Math.abs(o.n) < RATE.forgotten) p.rel.delete(id);
    }
}
function relate(p, q, d, why, more = {}) {
  const had = standing(p.rel.get(q.id)); // (as they stood before this)
  const o = p.rel.get(q.id) || { n: 0, name: q.name, why: "" };
  o.n += d;
  o.why = why;
  p.rel.set(q.id, o);
  // what mattered is kept (a greeting is not); carrying water together is the fire's own memory, not the fire's loss
  if (why !== "fire") feel(p, { kind: why, who: q.id, name: q.name, at: [p.x, p.y], ...had, ...more });
}

// ---- plans: walking somewhere, then doing something there ----
function why(p, key, vars = {}) {
  if (!key) return;
  const text = T("why." + key, vars);
  if (p.why !== text) {
    p.why = text;
    p.whyKey = key;
    remember(p, text);
  }
}
// Walk to (x, y), then call arrive(p). check(p) is asked along the way; false drops the plan.
function go(p, x, y, key, vars, arrive, o = {}) {
  why(p, key, vars);
  p.task = { x, y, arrive, check: o.check, loose: o.loose, near: o.near ?? 6 };
  p.path = null;
  p.needPath = true;
}
// Stay put for t seconds; tick(p, dt) runs meanwhile and may end the stay by returning false.
function stay(p, t, key, vars, o = {}) {
  interrupt(p);
  if (key) why(p, key, vars);
  p.act = { t, tick: o.tick, end: o.end, face: o.face, icon: o.icon, kind: o.kind || key, anim: o.anim };
  if (o.icon !== undefined) bubble(p, o.icon, Math.min(t, o.iconT ?? t));
}
function bubble(p, icon, t = 2.5) {
  p.bubble = { icon, t };
}
// Whatever they were doing is broken off: the stay ends without its reward, and lets go of what it held
// (a place at a building site, a soldier's post at a fire).
function interrupt(p) {
  const a = p.act;
  p.act = null;
  a?.cancel?.(p);
}
// Somewhere nobody can walk out of (a lot fenced off round them, a statue or a fountain put up where they
// stood): they step out to the nearest open ground that leads somewhere.
export function stepOut(p) {
  const c = nearestFree(p.x, p.y, 12, true, true);
  if (c < 0) return false;
  taken.delete(p.cell);
  taken.add((p.cell = c));
  [p.x, p.y] = cellXY(c);
  p.path = null;
  return true;
}
function drop(p) {
  // give up the current plan and free the cell it was heading for
  if (p.task) {
    taken.delete(p.cell);
    p.cell = cellAt(p.x, p.y);
    taken.add(p.cell);
  }
  p.task = null;
  p.path = null;
  p.needPath = false;
}

// ---- needs and decisions ----
function decide(p) {
  const h = hour();
  if (p.role === "crier" || p.role === "marques") return p.script?.(p);
  if (p.role === "preacher") return preach(p);
  if (p.role === "leaving") return go(p, ...(p.leaveTo || [PACO.x, PACO.y]), "leaving", {}, (p) => remove(p), { near: 3 });
  if (p.role === "seller") return seller(p);
  // where the oil lamps are lit, the evening goes on until ten
  const lit = city.lit?.length && city.lit.includes(E.districtOf(p.x, p.y)) && h >= 6;
  if (isNight(h) && p.role !== "guard" && !(lit && h < 22.5 && !p.carry)) return goHome(p);
  if (h >= (lit ? 22.5 : 19.5) && p.role !== "guard" && !p.carry) return goHome(p);
  // carrying something always comes first
  if (p.carry) return p.carry.next(p);
  // a soldier answers a quarrel in sight, or a cry of thief, before anything else; ordered to the market,
  // he takes away a preacher stirring up the crowd
  if (p.role === "guard" && (answerFight(p) || answerTheft(p) || (city.preacher && !city.preacher.taker && ordered(p) && silence(p)))) return;
  deliberate(p);
}

// Shopping comes before everything else once someone is hungry enough.

// Visitors, and now and then a townsman, eat at a café table under the arcade.

function buyFood(p) {
  const f = bestFood(p);
  if (!f) return false;
  f.run(p);
  return true;
}
const foodInHand = (q) => q.bag && q.bag.until > clock.t && (q.bag.load === "bread" || q.bag.load === "fishbasket");
// One gives part of their food to another: hunger moves from one to the other, and so does friendship.
function share(q, p) {
  p.hunger = Math.max(0, p.hunger - 0.45);
  q.hunger = Math.min(1.2, q.hunger + 0.25);
  q.bag = null;
  relate(p, q, 1, "shared");
  relate(q, p, 0.5, "shared", { gave: true });
  bubble(p, ICON.HEART, 2);
  bubble(q, ICON.BREAD, 2);
  remember(p, T("told.shared", { who: q.name }));
  remember(q, T("told.gave", { who: p.name }));
  E.note(city, "shared", T("ev.shared", { who: q.name, to: p.name }), { at: [q.x, q.y], who: [q.id, p.id] });
}
// Asking a friend to share: the friend decides, by their own hunger, the friendship and their charity.
function askToShare(p, q) {
  go(p, q.x + 0.6, q.y - 0.4, "askFriend", { who: q.name }, (p) => {
    if (dist(p, q) > 3 || q.inside || !foodInHand(q)) return;
    face(q, p.x, p.y);
    say(p, "ask");
    const yes = q.hunger < 0.6 && (q.rel.get(p.id)?.n || 0) + q.traits.piety * 1.5 + r() > 1.4;
    if (yes) share(q, p), say(q, "share", {}, false, 1.4);
    else {
      say(q, "refuse", {}, false, 1.4);
      relate(p, q, -0.6, "refused");
      bubble(p, ICON.EMPTY, 2);
      remember(p, T("told.refused", { who: q.name }));
      remember(q, T(q.hunger >= 0.6 ? "told.refusedHungry" : "told.refusedQ", { who: p.name }));
    }
    stay(p, 2, null, null, { icon: ICON.TALK, iconT: 1, face: [q.x, q.y] });
  }, { loose: true, near: 2, check: () => !q.inside && dist(p, q) < 30 });
}
function goVarina(p, v) {
  v.waitUntil = clock.t + 14;
  go(p, v.x - 0.6, v.y - 0.4, "buyHeard", { who: v.name, stall: T("role.varina"), res: resName("fish") }, (p) => buyFromVarina(p, v), { check: () => v.fish > 0 && !v.inside, near: 2 });
}
function goBuy(p, target, heard) {
  const vars = { stall: stallName(target), res: target.goods.map(resName).join(", "), who: heard };
  // going on someone's word that it has food: should it have none, they will know whom they have to thank
  const k = p.know["stall:" + target.id];
  const tip = k?.v && k.from && k.fromId != null ? { name: k.from, id: k.fromId } : null;
  go(p, ...front(target), heard ? "buyHeard" : "buy", vars, (p) => atStall(p, target, "food", undefined, tip), {
    loose: true,
    near: 4,
    // turn back if word comes that the stall is empty, and try the other one
    check: (p) => {
      const k = p.know["stall:" + target.id];
      if (k && !k.v && k.from && Math.hypot(p.x - target.x, p.y - target.y) > 6) return false;
      return true;
    },
  });
}
function eatBasket(p) {
  // a fishwife who has not eaten keeps one of her fish for herself
  p.fish--;
  p.hunger = Math.max(0, p.hunger - 0.8);
  stay(p, 3, "eatBasket", {}, { icon: E.iconOf("fish"), kind: "idle" });
}
function eatAlms(p) {
  p.bread--;
  p.hunger = Math.max(0, p.hunger - 0.7);
  stay(p, 3, "eatAlms", {}, { icon: ICON.BREAD, kind: "idle" });
}
function eatConvent(p, at) {
  go(p, at[0], at[1] - 0.6, "eatConvent", {}, (p) => {
    p.hunger = Math.max(0, p.hunger - (E.take(city, "grain", 1) ? 0.8 : 0.4)); // thin soup when the city has no bread
    stay(p, 5, null, null, { icon: ICON.BREAD, kind: "idle" });
  }, { loose: true, near: 3 });
}

function buyHome(p) {
  const want = pick(E.HOME);
  const s = nearestShop(stallFor(want).id, p.x, p.y, (q) => knows(p, "shut:" + q.key));
  if (!s) return false;
  const k = p.know["stall:" + s.id];
  if (k && !k.v) return false;
  go(p, ...front(s), "buyHome", { res: resName(want), stall: stallName(s) }, (p) => atStall(p, s, "home", want), { loose: true, near: 4 });
  return true;
}

function atStall(p, s, what, want, tip) {
  // scaffolding over the door: the shop is shut for the works. They will know next time, and say so.
  if (shut(s)) {
    learn(p, "shut:" + s.key, true);
    return stay(p, 2, "shut", { shop: stallName(s) }, { icon: ICON.EMPTY, face: [s.x, s.y], end: (p) => (what === "food" ? buyFood(p) : buyHome(p)) || stroll(p) });
  }
  const goods = s.goods.filter((g) => city.stock[g] >= 1);
  learn(p, "stall:" + s.id, goods.length > 0);
  if (!goods.length && tip) misled(p, tip, s);
  const seller = (s.stall || s.arcade) && people.find((q) => q.role === "seller" && q.stall === s.id);
  if (goods.length) {
    const g = want && goods.includes(want) ? want : pick(goods);
    stay(p, 2.2, null, null, {
      icon: ICON.COIN,
      face: [s.x, s.y],
      end: (p) => {
        if (E.take(city, g, 1) < 1) return atStall(p, s, what, want);
        const price = Math.round(city.price[g] * 10) * 10;
        why(p, "bought", { res: resName(g), price });
        if (seller) bubble(seller, ICON.COIN, 1.5);
        if (what === "food") (p.hunger = Math.max(0, p.hunger - 0.9)), (p.anger *= 0.4);
        else p.needs = 0;
        p.bag = { load: g === "grain" ? "bread" : g === "fish" ? "fishbasket" : E.RES[g].load, until: clock.t + (what === "food" ? 60 : 30) };
        p.waitedAt = null;
        if (city.stock[g] < 1 && !s.goods.some((x) => city.stock[x] >= 1)) E.note(city, "sold_out", T("ev.sold_out", { stall: stallName(s) }), { at: [s.x, s.y] });
      },
    });
    return;
  }
  // the stall is empty. Wait if a ship with these goods is said to be in or the edict caps the price; else leave.
  if (seller) bubble(seller, ICON.EMPTY, 3);
  const hope = BERTHS.some((b) => (knows(p, "ship:" + b.id)?.goods || []).some((g) => s.goods.includes(g))) || (city.decree && knows(p, "decree") >= city.decree.id && city.decree.orders?.some((o) => s.goods.includes(o.res)));
  // someone who knows the other food stall has food goes there instead
  if (what === "food") {
    const other = nearestShop(s.id === "bread" ? "fish" : "bread", p.x, p.y);
    if (other && knows(p, "stall:" + other.id) && p.switched !== s.id) {
      p.switched = s.id;
      return go(p, ...front(other), "buy", { stall: stallName(other) }, (p) => atStall(p, other, what), { loose: true, near: 4 });
    }
  }
  const patience = (what === "food" ? (hope ? 50 : 22) + r() * 15 : 6) * (0.6 + 0.8 * p.traits.patience);
  queue(p, s, what, want, patience);
}

// Sent to an empty stall on someone's word. The news was only stale, but it is the teller they blame:
// they think the less of him (twice, and they stop believing him), say so there and then, and set others
// right as they pass the truth on.
function misled(p, tip, s) {
  const q = people.find((x) => x.id === tip.id) || { id: tip.id, name: tip.name };
  relate(p, q, -0.8, "misled", { stall: s.id }); // (and where it was)
  p.know["stall:" + s.id].contra = { who: tip.name, id: tip.id };
  p.misledT = clock.t;
  remember(p, T("told.misled", { who: tip.name, stall: stallName(s) }));
  say(p, "misled", { who: tip.name }, true);
  bubble(p, ICON.EMPTY, 2);
  E.note(city, "misled", T("ev.misled", { who: p.name, teller: tip.name, stall: stallName(s) }), { at: [p.x, p.y], who: [p.id, tip.id] });
}

// The place of the k-th in a queue: a line out from the counter, or from the front of a stall into the
// open square.
export function queueSlot(s, k) {
  const [fx, fy] = front(s);
  const [dx, dy] = s.line || (s.stall ? [-1, 0] : [0, 0]);
  return [fx + dx * 0.8 * k, fy + dy * 0.8 * k];
}
// Those ahead in the queue: whoever came first.
const ahead = (p, s) => people.filter((q) => q !== p && q.act?.kind === "queue" && q.waitedAt === s.key && q.queuedT < p.queuedT).length;
function queue(p, s, what, want, patience) {
  if (p.waitedAt !== s.key) p.queuedT = clock.t;
  p.waitedAt = s.key;
  stay(p, patience, "queue", { stall: stallName(s) }, {
    icon: ICON.EMPTY,
    iconT: 3,
    face: [s.x, s.y],
    kind: "queue",
    tick: (p, dt) => {
      if (!isOpen(s)) return (p.waitedAt = null), false; // the market has moved: they go and find it
      // shuffle up to their place in the line as those ahead are served or give up
      if (s.line || s.stall) {
        const [tx, ty] = queueSlot(s, ahead(p, s));
        const d = Math.hypot(tx - p.x, ty - p.y);
        if (d > 0.12 && d < 8) {
          const k = Math.min(1, (dt * 0.8) / d),
            nx = p.x + (tx - p.x) * k,
            ny = p.y + (ty - p.y) * k;
          if (walk[cellAt(nx, ny)]) (p.walked += Math.hypot(nx - p.x, ny - p.y)), (p.x = nx), (p.y = ny), (p.moving = true), orient(p, tx - p.x, ty - p.y);
        }
      }
      if (s.goods.some((g) => city.stock[g] >= 1)) {
        atStall(p, s, what, want);
        return false;
      }
      // nobody waits at a shut stall through the night
      if (isNight()) {
        why(p, "leaveEmpty", { stall: stallName(s) });
        p.waitedAt = null;
        goHome(p, true);
        return false;
      }
      if (what === "food") {
        p.anger = Math.min(1, p.anger + dt * (0.02 + p.hunger * 0.03) * (1.5 - p.traits.patience)); // the short-tempered boil over first
        if (p.anger > 0.55 && p.whyKey !== "angry") why(p, "angry", { stall: stallName(s) }), bubble(p, ICON.ALERT, 2);
        // a quarrel vents the temper for a while: the same two do not go at it again straight away
        if (p.anger > 0.65 && clock.t > (p.calmUntil || 0) && r() < dt * 0.4) quarrel(p, s);
      }
      return true;
    },
    end: (p) => {
      why(p, "leaveEmpty", { stall: stallName(s) });
      p.gaveUp = clock.t + 40;
      p.waitedAt = null;
      goHome(p, true);
    },
  });
}

function quarrel(p, s) {
  const q = people.find((o) => o !== p && o.act?.kind === "queue" && o.anger > 0.45 && clock.t > (o.calmUntil || 0) && dist(p, o) < 1.6);
  if (!q) return;
  for (const [a, b] of [[p, q], [q, p]]) {
    relate(a, b, -2, "quarrel");
    interrupt(a);
    a.anger *= 0.6;
    a.calmUntil = clock.t + 45;
    a.sour = { stall: s.id, until: clock.t + DAY * 0.5, who: b.name, t: clock.t };
    stay(a, 5, null, null, { icon: ICON.ALERT, face: [b.x, b.y], kind: "quarrel" });
    // afterwards one in two has had enough and goes home; the other goes back to the end of the queue
    a.act.end = (a) => (r() < 0.5 ? (why(a, "leaveEmpty", { stall: stallName(s) }), (a.gaveUp = clock.t + 40), goHome(a, true)) : queue(a, s, "food", null, 12 + r() * 10));
  }
  say(p, "queue", {}, true);
  city.unrest = Math.min(1, city.unrest + 0.06);
  const fight = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, a: p, b: q, t: clock.t, stall: s };
  city.fights.push(fight);
  E.note(city, "quarrel", T("ev.quarrel", { a: p.name, b: q.name, stall: stallName(s) }), { at: [fight.x, fight.y], who: [p.id, q.id] });
}

function buyFromVarina(p, v) {
  if (v.fish <= 0 || v.inside) return;
  stay(p, 2, null, null, {
    icon: ICON.COIN,
    face: [v.x, v.y],
    end: (p) => {
      if (v.fish <= 0) return;
      v.fish--;
      bubble(v, ICON.COIN, 1.5);
      p.hunger = Math.max(0, p.hunger - 0.7);
      p.anger *= 0.5;
      p.bag = { load: "fishbasket", until: clock.t + 25 };
      why(p, "bought", { res: resName("fish"), price: Math.round(city.price.fish * 8) * 10 });
      relate(p, v, 1, "fish");
    },
  });
}

function goHome(p, hungry) {
  if (!p.home) return stroll(p);
  go(p, ...p.home, hungry ? null : "home", {}, (p) => {
    if (isNight() || hour() >= 19.5) {
      p.inside = true;
      taken.delete(p.cell);
      why(p, "asleep");
    } else stay(p, 6 + r() * 10, null);
  });
  if (hungry) p.task.check = undefined;
  return true;
}

// Into the shade, and there until the sun comes round to them or the day cools.
const canStand = (x, y) => {
  const c = cellAt(x, y);
  return free(c) && reachable(c);
};
function seekShade(p) {
  const sit = (p) => {
    if (r() < 0.45) say(p, p.kind === "elder" ? "shadeOld" : "shade");
    stay(p, 10 + r() * 12, "shade", {}, {
      kind: "idle",
      tick: (p) => {
        if (inShadeAt(p.x, p.y)) return true;
        if (r() < 0.5) say(p, "shadeGone"); // it has moved off them
        return false;
      },
    });
  };
  if (inShadeAt(p.x, p.y)) return sit(p);
  const spot = shadeNear(p.x, p.y, 16, canStand);
  if (!spot) {
    p.noShadeT = clock.t + 30; // not a scrap of it about: no use going on looking
    if (r() < 0.5) say(p, "noShade");
    return stroll(p);
  }
  go(p, spot[0], spot[1], "seekShade", {}, sit, { loose: true, near: 2 });
}
function stroll(p) {
  const spots = shownOf(STROLL, [STATUE]);
  const near = spots.filter(([x, y]) => Math.hypot(x - p.x, y - p.y) < 30);
  // two strolls in three go to one of their own places, when they have one they can go to
  const mine = r() < 2 / 3 ? habitPlace(p, r, onShow) : null;
  const [x, y] = mine || (near.length ? pick(near) : pick(spots));
  const place = matAt(x, y) === M.SQUARE ? "square" : y < 4 ? "quay" : x < 47 ? "yard" : "baixa";
  go(p, x + (r() - 0.5) * 4, y + (r() - 0.5) * 3, "stroll", { place: T("place." + place) }, (p) => stay(p, 3 + r() * 8, null, null, { kind: "idle" }), { near: 3 });
  return true;
}

// ---- the trades ----
// A day to remember: a crowd gathers in the square.
function festival(p, f = city.fest) {
  if (!f || clock.t > f.until) return stroll(p);
  const a = r() * Math.PI * 2,
    d = 2 + r() * 6;
  go(p, f.at[0] + Math.cos(a) * d, f.at[1] + Math.sin(a) * d * 0.7, "fest", { what: f.what }, (p) => stay(p, 15 + r() * 15, null, null, { icon: ICON[f.icon], iconT: 3, face: f.at, kind: "idle" }), { loose: true, near: 4 });
  return true;
}

function sightsee(p) {
  const [x, y] = pick(shownOf(SIGHTS, [STATUE]));
  go(p, x + (r() - 0.5) * 3, y - 1 - r() * 2, "sightsee", {}, (p) => stay(p, 6 + r() * 8, null, null, { icon: ICON.CAMERA, iconT: 2, face: [x, y], kind: "idle" }), { loose: true, near: 4 });
}


// A porter picks among the ships he knows are in: one with food when the market is short of it or he
// is hungry himself (he can eat from its hold), otherwise the one with fewest hands already on it.
function pickBerth(p) {
  const short = E.FOOD.some((g) => city.stock[g] < 20);
  let best = null,
    bs = -Infinity;
  for (const b of BERTHS) {
    const k = knows(p, "ship:" + b.id);
    if (!k) continue;
    const food = k.goods.some((g) => E.RES[g].use === "food");
    const hands = people.filter((q) => q.berth === b.id && q !== p && q.role === "porter").length;
    const sc = (food && (short || p.hunger > 0.6) ? 6 : 0) - hands * 0.5 - Math.hypot(p.x - b.x, p.y - b.y) / 30;
    if (sc > bs) (bs = sc), (best = b);
  }
  return best;
}
function unload(p, b) {
  p.berth = b.id;
  go(p, ...stand(b), "unload", { ship: knows(p, "ship:" + b.id).name, berth: T("berth." + b.id) }, (p) => takeCargo(p, b), { loose: true, near: 5, check: (p) => !!knows(p, "ship:" + b.id) });
}
// between ships, the galegos carry water from the fountains; the others wait on the quay
function carryWater(p) {
  const f = FOUNTAINS.filter(onShow).reduce((a, b) => (Math.hypot(a[0] - p.x, a[1] - p.y) < Math.hypot(b[0] - p.x, b[1] - p.y) ? a : b));
  go(p, f[0] + 1.2, f[1] - 1.2, "water", {}, (p) =>
    stay(p, 3, null, null, {
      icon: ICON.WATER,
      end: (p) => {
        p.water = true;
        const to = pick(homes);
        go(p, ...to, "water", {}, (p) => ((p.water = false), stay(p, 2, null)));
      },
    }), { near: 4 });
}
function waitOnQuay(p) {
  go(p, ...landing(60 + r() * 40, -4), "waitShip", {}, (p) => stay(p, 4 + r() * 6, null, null, { kind: "idle" }), { near: 3 });
}

function takeCargo(p, b) {
  const ship = city.ships.find((s) => s.berth === b.id && s.state === "docked");
  learn(p, "ship:" + b.id, shipSeen(b.id));
  if (!ship) return;
  // food first when the market is short of it, then whatever the hold has most of
  const goods = Object.keys(ship.cargo).filter((g) => ship.cargo[g] > 0);
  if (!goods.length) return;
  goods.sort((a, c) => (E.RES[a].use === "food" && city.stock[a] < 20 ? -100 : 0) - (E.RES[c].use === "food" && city.stock[c] < 20 ? -100 : 0) || ship.cargo[c] - ship.cargo[a]);
  // a hungry porter takes his bite from a hold of food before he carries it
  const bite = p.hunger > 0.6 && goods.find((g) => E.RES[g].use === "food");
  if (bite) {
    ship.cargo[bite] -= 1;
    p.hunger = Math.max(0, p.hunger - 0.7);
    remember(p, T("told.bite", { res: resName(bite), ship: ship.name }));
    if (!ship.cargo[bite]) goods.splice(goods.indexOf(bite), 1);
    if (!goods.length) return;
  }
  const g = goods[0];
  const n = Math.min(E.UNIT, ship.cargo[g]);
  ship.cargo[g] -= n;
  stay(p, 1.4, null, null, {
    icon: E.iconOf(g),
    anim: "lift",
    end: (p) => {
      const toYard = E.RES[g].use === "build";
      const s = stallFor(g);
      const [x, y] = toYard ? depot.door : marketDoor(g);
      p.carry = {
        res: g,
        n,
        next: (p) =>
          go(p, x, y, toYard ? "carryDepot" : "carryMarket", { res: resName(g), ship: ship.name, stall: s && stallName(s) }, (p) => {
            const was = s && stallHas(s);
            E.put(city, g, n - Math.min(n, p.carry.stolen || 0));
            if (s && !was) E.note(city, "restock", T("ev.restock", { stall: stallName(s) }), { at: [s.x, s.y] });
            p.carry = null;
            ship.landed[g] = (ship.landed[g] || 0) + n;
            stay(p, 0.8, null);
            look(p);
          }, { loose: true, near: 5 }),
      };
      p.carry.next(p);
    },
  });
}

// Builders pick a site from what they know: the edict's district first, a site they started,
// one that has what it needs, and one whose goods the yard is believed to hold.
// A little for a site near home, or where a friend works: never more than LEAN, which is less than any edict or public work.
const LEAN = 0.8;
function friendSites(p) {
  const out = new Set();
  for (const [id, o] of p.rel) if (o.n > 0.5) out.add(people.find((q) => q.id === id)?.site);
  return out;
}
function siteLean(p, s, friends = friendSites(p)) {
  const home = p.home ? 0.5 * Math.max(0, 1 - Math.hypot(p.home[0] - s.x, p.home[1] - s.y) / 20) : 0;
  return Math.min(LEAN, home + (friends.has(s) ? 0.3 : 0));
}
function chooseSite(p) {
  const prio = knows(p, "decree") && city.decree && knows(p, "decree") >= city.decree.id ? city.decree.priority : null;
  const friends = friendSites(p);
  let best = null,
    bs = -Infinity;
  for (const s of city.sites) {
    if (s.done || (s.b && !s.b.shown) || !doorsOf(s).length) continue;
    const m = E.missing(s);
    const wants = Object.keys(m);
    const inYard = wants.filter((g) => p.know["yard:" + g]?.v !== false);
    let sc = -Math.hypot(s.x - p.x, s.y - p.y) / 25 - Math.hypot(s.x - depot.x, s.y - depot.y) / 40;
    if (prio && s.district === prio) sc += 4;
    if (s.job) sc += 2; // a public work is the governor's own order
    if (s === p.site) sc += 1.5;
    sc += siteLean(p, s, friends);
    if (E.ready(s)) sc += 2.5 - s.workers * 0.8;
    else if (inYard.length) sc += 1 - Object.values(s.coming || {}).reduce((a, n) => a + n, 0) * 0.6;
    else sc -= 4;
    if (sc > bs) (bs = sc), (best = s);
  }
  return { site: best, prio };
}

function buildAt(p, s, prio) {
  p.site = s;
  const door = siteSpot(s, p);
  if (E.ready(s)) {
    const ph = E.phaseOf(s);
    return go(p, ...door, "work", { district: districtName(s.district), phase: T("phase." + ph.name) }, (p) => workAt(p, s), { loose: true, near: 1.5, check: () => !s.done });
  }
  const m = E.missing(s);
  const wants = Object.keys(m).filter((g) => p.know["yard:" + g]?.v !== false);
  if (!wants.length) return waitForGoods(p, Object.keys(m)[0]);
  const g = wants.sort((a, b) => m[b] - (s.coming?.[b] || 0) - (m[a] - (s.coming?.[a] || 0)))[0];
  go(p, ...depot.door, prio && s.district === prio ? "fetchPrio" : "fetch", { res: resName(g), district: districtName(s.district) }, (p) => fetchGoods(p, s, g), {
    loose: true,
    near: 5,
    // a builder who hears the yard has run dry turns round
    check: (p) => p.know["yard:" + g]?.v !== false,
  });
}

// Where builders stand to work a site: beside it, on ground that can be walked to. None means no street
// reaches it (a lot shut in behind other houses), and nobody is sent there.
function doorsOf(s) {
  if (s.doorsV === walkState.v) return s.doors;
  s.doorsV = walkState.v;
  const l = s.lot;
  s.doors = [
    [(l.x0 + l.x1) / 2, l.y0 - 0.6],
    [(l.x0 + l.x1) / 2, l.y1 + 0.6],
    [l.x0 - 0.6, (l.y0 + l.y1) / 2],
    [l.x1 + 0.6, (l.y0 + l.y1) / 2],
  ].filter(([x, y]) => walk[cellAt(x, y)]);
  if (!s.doors.length) {
    const c = nearestWalk((l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2, Math.max(l.x1 - l.x0, l.y1 - l.y0) / 2 + 2);
    if (c >= 0) s.doors = [cellXY(c)];
  }
  return s.doors;
}
function siteDoor(s, p) {
  const doors = doorsOf(s);
  // (a site the streets no longer reach, shut in by what has been built round it: they go as near as they can)
  if (!doors.length) return [s.x, s.y];
  return doors.reduce((a, b) => (Math.hypot(a[0] - p.x, a[1] - p.y) < Math.hypot(b[0] - p.x, b[1] - p.y) ? a : b));
}
// Where along the site's fronts each builder works: a post every pace and a bit, so a crew spreads out
// along the house instead of crowding one door. Each keeps his post till he leaves it.
function spotsOf(s) {
  if (s.spotsV === walkState.v) return s.spots;
  s.spotsV = walkState.v;
  const l = s.lot,
    out = [];
  // the fronts that face the onlooker (south and east) first: the back ones only when those are full
  for (let x = l.x0 + 0.6; x < l.x1 - 0.3; x += 1.25) out.push([x, l.y0 - 0.6, 0], [x, l.y1 + 0.6, 1]);
  for (let y = l.y0 + 0.6; y < l.y1 - 0.3; y += 1.25) out.push([l.x1 + 0.6, y, 0], [l.x0 - 0.6, y, 1]);
  s.spots = out.filter(([x, y]) => walk[cellAt(x, y)]);
  if (!s.spots.length) s.spots = doorsOf(s).map(([x, y]) => [x, y, 0]);
  return s.spots;
}
function siteSpot(s, p) {
  const spots = spotsOf(s);
  if (!spots.length) return siteDoor(s, p);
  s.claims ||= new Map();
  for (const [id] of s.claims) if (!people.some((q) => q.id === id && q.site === s)) s.claims.delete(id);
  const held = s.claims.get(p.id);
  if (held !== undefined && spots[held]) return spots[held].slice(0, 2);
  const used = new Set(s.claims.values());
  let best = -1,
    bd = Infinity;
  spots.forEach(([x, y, back], k) => {
    const d = Math.hypot(x - p.x, y - p.y) * 0.1 + (back ? 8 : 0) + (used.has(k) ? 100 : 0);
    if (d < bd) (bd = d), (best = k);
  });
  s.claims.set(p.id, best);
  return spots[best].slice(0, 2);
}

function fetchGoods(p, s, g) {
  const has = city.stock[g] >= E.UNIT;
  learn(p, "yard:" + g, has);
  if (!has) return waitForGoods(p, g);
  E.take(city, g, E.UNIT);
  s.coming = s.coming || {};
  s.coming[g] = (s.coming[g] || 0) + 1;
  const carry = (p) =>
    go(p, ...siteDoor(s, p), "haul", { res: resName(g), district: districtName(s.district) }, (p) => {
      s.coming[g]--;
      if (!E.deliver(s, g)) E.put(city, g, E.UNIT); // not wanted any more: it goes back on the books
      p.carry = null;
      if (E.ready(s)) workAt(p, s);
      else stay(p, 1, null);
    }, { loose: true, near: 3 });
  p.carry = { res: g, n: E.UNIT, next: carry };
  // a timber beam is a two-man load: call for a hand if another builder is about the yard
  if (g === "timber") {
    const mate = people.find((q) => q !== p && q.role === "builder" && !q.carry && !q.inside && dist(p, q) < 7 && (q.act?.kind === "noMat" || q.act?.kind === "idle" || (q.task && q.whyKey === "stroll")));
    const pal = mate || people.find((q) => q !== p && q.role === "builder" && !q.carry && !q.inside && dist(p, q) < 5);
    if (pal) return beam(p, pal, s, carry);
    return stay(p, 3, "beamWait", {}, { icon: ICON.ASK, end: carry });
  }
  stay(p, 1, null, null, { icon: E.iconOf(g), iconT: 1, end: carry });
}

// Two builders carry a beam: the helper drops what he was doing and walks at the other end.
function beam(p, q, s, carry) {
  drop(q);
  interrupt(q);
  q.carry = { res: "timber", n: 0, next: () => {} };
  why(q, "helpBeam", { who: p.name });
  q.follow = p;
  relate(q, p, 1, "beam");
  relate(p, q, 2, "beam");
  bubble(p, ICON.TALK, 1.5);
  bubble(q, ICON.HEART, 1.5);
  E.note(city, "helped", T("ev.helped", { a: p.name, b: q.name }), { who: [p.id, q.id], at: [p.x, p.y] });
  stay(p, 1.2, null, null, { end: carry });
}

function waitForGoods(p, g) {
  if (p.hired && city.idle >= 6 && r() < 0.3) {
    p.role = "resident";
    p.hired = false;
    city.builders--;
    return stay(p, 2, "laidOff", {}, { icon: ICON.EMPTY });
  }
  const shipComing = city.ships.some((sh) => (sh.cargo[g] || 0) > 0) || BERTHS.some((b) => (knows(p, "ship:" + b.id)?.goods || []).includes(g));
  if (!shipComing && p.waitedFor === g) {
    // nothing will come soon: clear rubble on a ruin instead
    p.waitedFor = null;
    const ruin = city.sites.filter((s) => !s.done && s.b?.shown !== false && s.state === "ruin" && E.phaseOf(s).name === "clear" && doorsOf(s).length).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (ruin) {
      why(p, "giveUp", { res: resName(g) });
      p.site = ruin;
      return go(p, ...siteDoor(ruin, p), "work", { district: districtName(ruin.district), phase: T("phase.clear") }, (p) => workAt(p, ruin), { loose: true, near: 3 });
    }
    return stroll(p);
  }
  p.waitedFor = g;
  go(p, depot.door[0] + 1 + r() * 3, depot.door[1] + (r() - 0.5) * 5, "noMat", { res: resName(g) }, (p) =>
    stay(p, 12 + r() * 10, null, null, {
      icon: E.iconOf(g),
      iconT: 4,
      kind: "noMat",
      tick: (p) => !(city.stock[g] >= E.UNIT && Math.hypot(p.x - depot.x, p.y - depot.y) < 9 && learn(p, "yard:" + g, true)),
    }), { loose: true, near: 4 });
}

// Now and then a builder stops to drink, rest or talk, the slack and the tired and the low more often than the rest:
// the hands are still, nothing is built, and the panel says so. Then back to it.
const PAUSES = [["pauseDrink", ICON.WATER], ["pauseTalk", ICON.TALK]];
function pause(p, dt) {
  const a = p.act;
  if (a.pauseT > 0) {
    p.energy = Math.min(1, p.energy + (dt / DAY) * 2.5);
    if ((a.pauseT -= dt) > 0) return true;
    a.anim = a.pausedFrom;
    [p.why, p.whyKey] = a.pausedFor;
    return false;
  }
  if (p.role !== "builder" || r() >= dt * pauseRate(p)) return false;
  const tired = p.energy < 0.5 && r() < 0.7;
  const [key, icon] = tired ? ["pauseRest", ICON.ZZZ] : pick(PAUSES);
  Object.assign(a, { pauseT: 1.5 + r() * 2, pausedFrom: a.anim, pausedFor: [p.why, p.whyKey], anim: null });
  [p.why, p.whyKey] = [T("why." + key), key]; // (a pause is not a memory: it stays out of what they remember)
  bubble(p, icon, 2);
  return true;
}
function workAt(p, s) {
  if (s.done) return;
  s.workers++;
  const ph = E.phaseOf(s);
  stay(p, 16 + r() * 8, "work", { district: districtName(s.district), phase: T("phase." + (ph?.name || "roof")) }, {
    face: [s.x, s.y],
    kind: "work",
    anim: ph?.name === "frame" || ph?.name === "scaffold" ? (p.id % 2 ? "saw" : "hammer") : "hammer",
    tick: (p, dt) => {
      if (s.done || !E.ready(s)) return false;
      if (pause(p, dt)) return true;
      if (r() < dt * 0.8) bubble(p, ICON.HAMMER, 0.6), (city.dust = city.dust || []).push({ x: s.x + (r() - 0.5) * 1.5, y: s.y + (r() - 0.5) * 1.5, t: 0 });
      const changed = E.work(city, s, dt);
      if (changed === "finished") (hooks.onWork?.(s), seenDone(p, s), workFinished(s)); // a public work: the city comes to see it
      else if (changed) {
        const ev = changed === "renovated" ? (s.look.raised ? "ev.raised" : s.look.tiles ? "ev.tiled" : "ev.painted") : changed === "done" ? "ev.built" : "ev.caged";
        E.note(city, changed === "done" ? "built" : changed === "renovated" ? "built" : "caged", T(ev, { district: districtName(s.district) }), { at: [s.x, s.y] });
        hooks.onLot?.(s);
        if (changed === "renovated") moveBack(s);
        city.prestige = (city.prestige || 0) + (changed === "renovated" ? 1 : changed === "done" ? 0.5 : 0);
      } else if (s.work === 0 && s.phase > 0) {
        hooks.onWorkPhase?.(s);
        E.note(city, "phase", T("ev.phase", { district: districtName(s.district), phase: T("phase." + E.phaseOf(s).name) }), { at: [s.x, s.y] });
      }
      return true;
    },
    end: (p) => s.workers--,
  });
  const end = p.act.end;
  const act = p.act;
  act.cancel = () => {
    end(p);
    if (act.pauseT > 0) [p.why, p.whyKey] = act.pausedFor; // (broken off in a pause: the pause's reason goes with it)
  };
}

function cryFish(p) {
  {
    // cry the fish from one corner of the square to the next; in the heat, from where there is some shade
    const spots = shownOf(STROLL.filter(([x, y]) => x > 55 && x < 125 && y < 50), [STATUE]);
    const cool = heat() > 0.5 ? spots.filter(([x, y]) => inShadeAt(x, y)) : [];
    const [x, y] = pick(cool.length ? cool : spots);
    return go(p, x + (r() - 0.5) * 3, y + (r() - 0.5) * 3, "varinaSell", {}, (p) =>
      stay(p, 9, "varinaSell", {}, {
        icon: E.iconOf("fish"),
        kind: "varinaSell",
        anim: "cry",
        tick: (p) => {
          if (p.fish <= 0) return false;
          if (!p.act.cried) (p.act.cried = true), say(p, "varina");
          if (clock.t < (p.waitUntil || 0) && p.act.t < 1) p.act.t = 1; // hold on while someone walks up
          return true;
        },
        end: (p) => {
          p.cries = (p.cries || 0) + 1;
          if (p.cries > 3 && p.fish > 0) {
            // what is left goes to the fish stall
            go(p, ...marketDoor("fish"), "carryMarket", { res: resName("fish"), ship: "falua", stall: stallName("fish") }, (p) => {
              E.put(city, "fish", p.fish);
              p.fish = 0;
              p.cries = 0;
            }, { loose: true });
          }
        },
      }), { loose: true, near: 3 });
  }
}
function fetchFish(p) {
  go(p, ...landing(FISH_LANDING.x, FISH_LANDING.y + 1), "varinaFetch", {}, (p) => {
      const f = city.falua;
      learn(p, "falua", !!(f && f.state === "docked" && f.fish > 0));
      if (!f || f.state !== "docked" || f.fish <= 0) return stay(p, 3, null);
      const n = Math.min(5, f.fish);
      f.fish -= n;
      p.fish = n;
      p.cries = 0;
      stay(p, 1.5, null, null, { icon: 1 });
    }, { loose: true, near: 4, check: (p) => knows(p, "falua") !== false });
}
// waiting for the boat on the quay, where the gossip is
function waitForFalua(p) {
  go(p, ...landing(FISH_LANDING.x - 6 + r() * 8, FISH_LANDING.y + 1), "waitFalua", {}, (p) => stay(p, 5 + r() * 8, null, null, { kind: "idle" }), { near: 3 });
}

// A soldier on his round keeps an eye out: a quarrel in sight, or a new order, breaks off the round.
const trouble = (p) => city.fights.some((f) => !f.guard && Math.hypot(f.x - p.x, f.y - p.y) < 18);
const ordered = (p) => city.decree && knows(p, "decree") >= city.decree.id && city.decree.guard;
function answerFight(p) {
  const f = city.fights.find((f) => !f.guard && Math.hypot(f.x - p.x, f.y - p.y) < 18);
  if (f) {
    f.guard = p;
    go(p, f.x + 0.8, f.y - 0.8, "guardFight", { stall: stallName(f.stall) }, (p) => {
      for (const q of [f.a, f.b]) {
        q.anger *= 0.2;
        relate(q, p, -1, "guard");
        if (q.act?.kind === "quarrel" || q.act?.kind === "queue") interrupt(q), goHome(q, true);
      }
      city.unrest = Math.max(0, city.unrest - 0.05);
      f.done = true;
      E.note(city, "calmed", T("ev.calmed", { who: p.name }), { at: [p.x, p.y], who: [p.id] });
      say(p, "calm");
      stay(p, 4, null, null, { icon: ICON.ALERT, face: [f.x, f.y] });
    }, { loose: true, near: 3 });
  }
  return !!f;
}
// at the market when ordered there, or when a crowd stands at an empty stall
function keepWatch(p) {
  {
    go(p, GUARD_POST[0] + (r() - 0.5) * 6, GUARD_POST[1] + r() * 2, "guardMarket", {}, (p) => stay(p, 20 + r() * 10, null, null, { kind: "post", face: venue.kind === "arcades" ? [GUARD_POST[0], GUARD_POST[1] + 4] : [STALLS[0].x, STALLS[0].y], tick: (p) => !trouble(p) }), { loose: true, near: 4, check: (p) => !trouble(p) });
  }
}
// A sentry at the door of the Paço, one either side, looking out over the square.
function guardDoor(p) {
  const side = people.some((q) => q !== p && q.whyKey === "guardDoor" && q.y < PACO.y) ? 1 : -1;
  go(p, PACO.x + 1.2, PACO.y + side * 1.1, "guardDoor", {}, (p) => stay(p, 30 + r() * 20, null, null, { kind: "post", face: [PACO.x + 8, PACO.y + side * 1.1], tick: (p) => !trouble(p) }), { near: 1.2, check: (p) => !trouble(p) });
}
function patrol(p) {
  const [x, y] = pick(shownOf(PATROL, [STATUE]));
  const wasOrdered = ordered(p);
  go(p, x, y, "guardPatrol", {}, (p) => stay(p, 4 + r() * 6, null, null, { kind: "idle", tick: (p) => !trouble(p) }), { near: 4, check: (p) => !trouble(p) && ordered(p) === wasOrdered });
}

function giveAlms(p, q) {
  q.almsFrom = p;
  go(p, q.x, q.y, "almsGive", { who: q.name }, (p) => {
    q.almsFrom = null;
    if (dist(p, q) > 2.5 || q.inside) return;
    p.bread--;
    q.hunger = Math.max(0, q.hunger - 0.6);
    q.anger *= 0.3;
    relate(q, p, 2, "alms");
    bubble(q, ICON.HEART, 2);
    remember(q, T("ev.alms", { who: p.name, to: q.name }));
    E.note(city, "alms", T("ev.alms", { who: p.name, to: q.name }), { at: [p.x, p.y], who: [p.id, q.id] });
    stay(p, 2, null, null, { icon: ICON.BREAD, face: [q.x, q.y] });
  }, { loose: true, near: 2, check: () => !q.inside && dist(p, q) < 16 && q.hunger > 0.5 });
}
// with bread and nobody hungry in sight: by the market, where the hungry come
function offerAlms(p) {
  go(p, GUARD_POST[0] - 6 + r() * 4, GUARD_POST[1] - 2 + r() * 3, "alms", {}, (p) => stay(p, 6, null, null, { kind: "idle", icon: ICON.BREAD, iconT: 2 }), { loose: true, near: 4 });
}
// the friars' house is São Domingos, on the Rossio; while the Rossio is not shown they beg at the Paço
const churchDoor = () => city.projects?.convent || CHURCH;
// the hurt are taken to the hospital once the city has one, else to the friars
const careDoor = () => city.projects?.hospital || churchDoor();
function collectAlms(p) {
  // the alms come out of the city's bread: what the friars give, the market does not sell
  const church = churchDoor();
  go(p, church[0], church[1] - 0.6, "alms", {}, (p) => {
    p.bread = E.take(city, "grain", 3);
    if (p.bread) stay(p, 2, null, null, { icon: ICON.BREAD });
    else why(p, "almsNone"), stay(p, 6, null, null, { icon: ICON.EMPTY, iconT: 2, kind: "idle" });
  }, { loose: true, near: 3 });
}
function pray(p) {
  const church = churchDoor();
  go(p, church[0] + (r() - 0.5) * 6, church[1] - 1 - r() * 2, "pray", {}, (p) => stay(p, 8, null, null, { icon: ICON.CROSS, iconT: 2, kind: "idle", anim: "pray", face: church }), { loose: true });
}

function seller(p) {
  const s = marketShop(p.stall) || STALLS.find((x) => x.id === p.stall);
  if (isNight()) return goHome(p);
  if (p.hunger > 0.8) {
    const g = s.goods.find((g) => E.RES[g].use === "food" && city.stock[g] >= 1);
    if (g) {
      E.take(city, g, 1);
      p.hunger = Math.max(0, p.hunger - 0.8);
      return stay(p, 3, "eatStall", { res: resName(g) }, { icon: E.iconOf(g), kind: "stall", face: [s.x, s.y - 3] });
    }
    if (buyFood(p)) return;
  }
  // the worst of the heat, nobody waiting, and the stall out in the sun: they step into the shade for a while
  if (heat() > 0.7 && !(p.shadeNext > clock.t) && !inShadeAt(...behind(s)) && !people.some((q) => q.act?.kind === "queue" && dist(q, s) < 5)) {
    p.shadeNext = clock.t + 45;
    const spot = shadeNear(...behind(s), 10, canStand);
    if (spot) {
      say(p, "sellerShade");
      return go(p, spot[0], spot[1], "sellerShade", { stall: stallName(s) }, (p) => stay(p, 10 + r() * 6, "sellerShade", { stall: stallName(s) }, { kind: "idle", face: [s.x, s.y], tick: (p) => !people.some((q) => q.act?.kind === "queue" && dist(q, s) < 5) }), { loose: true, near: 2 });
    }
  }
  if (Math.hypot(p.x - behind(s)[0], p.y - behind(s)[1]) > 0.8) return go(p, ...behind(s), "stroll", { place: stallName(s) }, () => {}, { near: 2 });
  stay(p, 5, null, null, {
    kind: "stall",
    face: [s.x, s.y - 3],
    tick: (p) => {
      if (!stallHas(s) && city.queue > 2 && r() < 0.01) bubble(p, ICON.EMPTY, 2);
      return true;
    },
  });
}

// ---- the crier and the Marquis ----
export function proclaim(decree) {
  const m = decree.medium || "crier";
  if (m === "radio" || m === "tv" || m === "social") return broadcast(decree, m);
  const p = spawnAt("crier", PACO.x, PACO.y);
  if (!p) return;
  p.script = (p) => {
    if (p.stage === undefined) {
      p.stage = 0;
      return go(p, ...BOARD.listen, "crier", {}, (p) => {
        decree.posted = true;
        E.note(city, "read", T("ev.read"), { at: [BOARD.x, BOARD.y], who: [p.id] });
        p.stage = 1;
        say(p, "crier");
        stay(p, 14, m === "paper" ? "paperSell" : "crierRead", {}, {
          icon: m === "paper" ? ICON.PAPER : ICON.SCROLL,
          face: [BOARD.x, BOARD.y + 3],
          tick: (p) => {
            // everyone within earshot hears the edict
            for (const q of around(p, 9)) {
              if (q === p || q.inside || (knows(q, "decree") || 0) >= decree.id) continue;
              learn(q, "decree", decree.id, p.name);
              judge(q, decree);
              remember(q, `${p.name}: ${T("told.decree", { gist: gist(decree) })}`);
              bubble(q, m === "paper" ? ICON.PAPER : ICON.SCROLL, 2);
              if (!q.carry && !q.act && q.role !== "seller" && q.whyKey !== "flee") stay(q, 4 + r() * 4, "listen", {}, { face: [p.x, p.y] }); // nobody running from the river stops
            }
            return true;
          },
        });
      });
    }
    if (p.stage === 1) {
      p.stage = 2;
      return go(p, PACO.x, PACO.y, "crier", {}, (p) => remove(p));
    }
  };
}

// From the radio age on, the order reaches people where they are: those at home and those by the café
// radio (or television) hear it at once; online, most see it on their phones within the minute.
function broadcast(decree, m) {
  decree.posted = true;
  const icon = m === "radio" ? ICON.RADIO : m === "tv" ? ICON.TV : ICON.PHONE;
  const who = T("ui.medium." + m);
  city.broadcast = { at: RADIO, icon, until: clock.t + 20 };
  let n = 0;
  for (const q of people) {
    if ((knows(q, "decree") || 0) >= decree.id) continue;
    const near = Math.hypot(q.x - RADIO[0], q.y - RADIO[1]) < 10;
    const hears = m === "social" ? q.era >= 1960 && r() < 0.75 : q.inside || near;
    if (!hears) continue;
    learn(q, "decree", decree.id, who);
    judge(q, decree);
    remember(q, `${who}: ${T("told.decree", { gist: gist(decree) })}`);
    if (!q.inside) bubble(q, icon, 2.5);
    if (!q.inside && !q.carry && !q.act && near && m !== "social") stay(q, 4 + r() * 4, "listen", {}, { face: RADIO });
    n++;
  }
  E.note(city, "read", T("ev.broadcast." + m, { n }), { at: RADIO });
}

// The minister himself comes out to see the works the edict spoke of: the yard, the market, the board.
export function inspection(decree) {
  if (people.some((q) => q.role === "marques")) return;
  const p = spawnAt("marques", PACO.x, PACO.y);
  if (!p) return;
  p.name = decree.governor?.short?.[T("role.friar") === "frade" ? "pt" : "en"] || "Pombal";
  p.born = 1699; // Sebastião José de Carvalho e Melo
  const stops = [[depot.door[0] + 1.5, depot.door[1], "yard"], [...(venue.kind === "arcades" ? [GUARD_POST[0], GUARD_POST[1]] : [STALLS[0].x - 2, STALLS[0].y - 2.5]), "market"], [BOARD.listen[0] + 1.5, BOARD.listen[1], "board"]];
  p.script = (p) => {
    const s = stops.shift();
    if (!s) return go(p, PACO.x, PACO.y, "inspectBack", {}, (p) => remove(p));
    go(p, s[0], s[1], "inspect", { place: T("insp." + s[2]) }, (p) => {
      stay(p, 6, null, null, { icon: ICON.SCROLL, iconT: 2 });
      // builders idling in sight of the minister find something to do
      for (const q of around(p, 7)) if (q.role === "builder" && q.act?.kind === "idle") interrupt(q), bubble(q, ICON.HAMMER, 1.5);
    }, { loose: true, near: 4 });
  };
}

// A tram bell or a horn: whoever stands in the road ahead of a vehicle steps out of the way.
export function nudge(list) {
  for (const p of list) {
    if (p.carry || p.follow || p.role === "crier" || p.role === "marques") continue;
    bubble(p, ICON.ALERT, 1);
    if (p.act && p.act.kind !== "work") interrupt(p);
    if (!p.task) stroll(p);
  }
}

// ---- spawning ----
function spawnAt(kind, x, y, o = {}) {
  const c = nearestFree(x, y, 6, false, true);
  if (c < 0) return null;
  return makePerson(kind, c, o);
}
function makePerson(kind, cell, o = {}) {
  taken.add(cell);
  const [cx, cy] = cellXY(cell);
  const seed = Math.floor(r() * 1e9);
  const p = {
    id: nextId++,
    kind,
    role: o.role || ROLE[kind] || "resident",
    ...nameFor(kind, r),
    // (an elder is old, newcomer or not: sixty to eighty)
    born: Math.floor(year()) - (kind === "elder" ? 60 + Math.floor(r() * 20) : o.young ? 16 + Math.floor(r() * 10) : kind === "crier" ? 30 : 16 + Math.floor(r() * 44)),
    look: (seed % 24) * 7919 + 13,
    x: cx,
    y: cy,
    cell,
    path: null,
    task: null,
    act: null,
    walked: r(),
    view: 0,
    flip: r() < 0.5,
    speed: (kind === "soldier" ? 0.75 : 0.6) + r() * 0.2,
    jx: (r() - 0.5) * 0.16,
    jy: (r() - 0.5) * 0.16,
    hunger: 0.2 + r() * 0.45, // a first morning: most have not eaten since yesterday
    energy: 0.75 + r() * 0.25,
    lonely: r() * 0.4,
    needs: r() * 0.9,
    anger: 0,
    pref: r() < 0.35 ? "fish" : "bread",
    know: {},
    hist: [],
    rel: new Map(),
    talkCd: 5 + r() * 20,
    seeT: r() * 0.5,
    thinkT: r() * 1.5,
    fish: 0,
    bread: 0,
    ...o,
  };
  p.traits = o.traits || traitsFor(p);
  p.voice = voiceFor(p.traits);
  // a day of their own: hours, places they go (the church for the devout, the quay for those of the river), and so on (psyche.js)
  const dear = [];
  if (p.traits.piety > 0.6) dear.push(CHURCH);
  if (p.kind === "fisherman" || p.role === "porter" || p.role === "varina") dear.push([120, 2]);
  if (p.traits.sociability > 0.6) dear.push([FOUNTAINS[0][0] + 1.2, FOUNTAINS[0][1] - 1.2]);
  p.habits = makeHabits(rHabit, p, STROLL, dear);
  p.scars = []; // what mattered to them (psyche.js)
  p.mood = 0;
  p.views = { gov: 0, works: {}, trades: {} }; // what they think of the governor, of works and of trades (psyche.js)
  p.aims = []; // what they have set their mind on, for days (psyche.js)
  p.spoken = []; // the last lines they said, so they do not say them again
  // they dress as people did when they were twenty, and live their three score years and ten, more or less
  p.era = fashionOf(p.born + 20);
  p.dies = p.born + 55 + Math.floor(r() * 30);
  if (p.dies <= year() + 1) p.dies = Math.floor(year()) + 2 + Math.floor(r() * 25); // nobody is born to die on the first day
  // what they know when the scene opens: the market and the yard as they were this morning
  for (const s of STALLS) p.know["stall:" + s.id] = { v: stallHas(s), t: -60, from: null }; // (one belief for each trade)
  if (p.role === "builder") for (const g of E.BUILD) p.know["yard:" + g] = { v: city.stock[g] >= E.UNIT, t: -60, from: null };
  people.push(p);
  return p;
}
function remove(p) {
  taken.delete(p.cell);
  const i = people.indexOf(p);
  if (i >= 0) people.splice(i, 1);
  if (selected === p) selected = null;
}

// Doors of finished houses: where people live.
// Doors of houses standing today: where people live.
export function findHomes() {
  const out = [[PACO.x, PACO.y]]; // the Paço's door, if nowhere else: the palace houses its clerks
  homeOwner.clear();
  for (const b of buildings) {
    if (b.state !== "done" || !["pombal", "old", "eclectic", "praca"].includes(b.style)) continue;
    for (const [x, y] of [[b.x, b.bbox[1] - 0.55], [b.x, b.bbox[3] + 0.55], [b.bbox[0] - 0.55, b.y], [b.bbox[2] + 0.55, b.y]])
      if (walk[cellAt(x, y)] && matAt(x, y) === M.STREET) {
        out.push([x, y]);
        homeOwner.set(x + "," + y, b.id);
        break;
      }
  }
  return out;
}
// The shipyard grows: a few more of the labourers are taken on as shipwrights.
// The Arsenal has gone across the river: its shipwrights stay in the city and find work on its houses.
export function closeArsenal() {
  for (const p of people.filter((q) => q.role === "shipwright")) (p.role = "builder"), (p.site = null), (p.hullAt = null), interrupt(p), drop(p);
}
export function moreShipwrights(n = 3) {
  for (const p of people.filter((q) => q.kind === "labourer" && q.role === "builder" && !q.inside && !q.carry).slice(0, n)) (p.role = "shipwright"), (p.site = null), interrupt(p), drop(p);
}
// The market moves under the arcade: the stallholders take their goods to their arches, and those waiting
// at the old stalls go and find where it has gone.
export function marketToArcades() {
  for (const p of people) {
    if (p.inside) continue;
    if (p.role === "seller" || (p.act?.kind === "queue" && String(p.waitedAt).startsWith("stall-"))) interrupt(p), drop(p), (p.waitedAt = null);
    for (const s of STALLS) if (p.know["stall:" + s.id] && dist(p, { x: 76, y: 34 }) < 14) learn(p, "stall:" + s.id, p.know["stall:" + s.id].v); // the news goes round the square
  }
}
// The market moves indoors in 1882: the stallholders of the Ribeira Velha go back to being townsfolk.
export function marketMoved() {
  for (const p of people) if (p.role === "seller") (p.role = "resident"), interrupt(p), drop(p);
}

export function initPeople(c, h, count = 420, saved = null) {
  city = c;
  hooks = h;
  initShops();
  city.fights = [];
  homes = findHomes();
  for (const s of city.sites) if (s.state === "renovate" && !s.done && s.b) s.b.works = true;
  if (saved?.length) {
    restorePeople(saved);
    city.people0 ||= settled().length;
    return;
  }
  const cells = [...walk.keys()].filter((n) => walk[n]);
  const era = fashionOf(year());
  for (let k = 0; k < count; k++) {
    const kind = pickKind(r, era);
    for (let tries = 0; tries < 20; tries++) {
      const n = cells[Math.floor(r() * cells.length)];
      if (!free(n)) continue;
      const p = makePerson(kind, n);
      const [x, y] = cellXY(n);
      const near = homes.filter(([hx, hy]) => Math.abs(hx - x) + Math.abs(hy - y) < 35);
      p.home = pick(near.length ? near : homes);
      break;
    }
  }
  // a few of the labourers are shipwrights of the Arsenal, working on the ships on the slipways
  for (const p of people.filter((q) => q.kind === "labourer").slice(0, 6)) p.role = "shipwright";
  city.builders = people.filter((p) => p.role === "builder").length;
  // the stallholders of the Ribeira market
  for (const s of STALLS) {
    const p = spawnAt(s.id === "fish" ? "varina" : s.id === "cloth" ? "gentleman" : pick(["lady", "capote"]), ...behind(s), { role: "seller", stall: s.id });
    if (p) p.home = pick(homes);
  }
  city.people0 ||= settled().length;
}

// The same people as last time, where they were, with what they remembered.
function restorePeople(saved) {
  for (const s of saved) {
    const c = nearestFree(s.x, s.y, 6, false, true);
    if (c < 0) continue;
    // (a preacher the city no longer counts as preaching, kept by a save from before it counted him, would
    // stand at the statue for ever: he goes)
    const p = makePerson(s.kind, c, { role: s.role === "preacher" && city.preacher?.id !== s.id ? "leaving" : s.role });
    Object.assign(p, { id: s.id, name: s.name, born: s.born, dies: s.dies, era: s.era, look: s.look, home: s.home, hunger: s.hunger, needs: s.needs, pref: s.pref, stall: s.stall, displaced: s.displaced, hired: s.hired, fem: s.fem ?? femOf(s.kind, s.name), traits: s.traits || p.traits, energy: s.energy ?? p.energy, lonely: s.lonely ?? p.lonely, fear: s.fear || 0, fearWhy: s.fearWhy || null, proud: s.proud || 0, proudWhy: s.proudWhy || null, hist: s.hist || [], rel: new Map(s.rel || []) });
    p.voice = s.voice || voiceFor(p.traits);
    p.scars = (s.scars || []).filter((c) => c?.kind).map((c) => ({ kind: c.kind, who: c.who ?? null, name: c.name ?? null, t: c.t || 0, w: c.w, good: !!c.good, thought: true, ...(c.stall && { stall: c.stall }), ...(c.known && { known: true }), ...(c.sour && { sour: true }), ...(c.heard && { heard: true }), ...(c.gave && { gave: true }), ...(Array.isArray(c.at) && c.at.length === 2 && c.at.every(Number.isFinite) && { at: c.at }) }));
    p.habits = keptHabits(s.habits) || p.habits; // (an older save has none: those it drew at birth will do)
    p.mood = s.mood || 0;
    p.judged = s.judged || 0;
    p.views = { gov: s.views?.gov || 0, works: { ...s.views?.works }, trades: { ...s.views?.trades } };
    p.aims = (Array.isArray(s.aims) ? s.aims : []).map(keptAim).filter(Boolean).slice(0, 2);
    p.aimRest = Object.fromEntries(AIM_KINDS.filter((k) => Number.isFinite(s.aimRest?.[k])).map((k) => [k, s.aimRest[k]]));
    p.lonelyFor = s.lonelyFor || 0;
    p.wretchedFor = s.wretchedFor || 0;
    if (s.inside) (p.inside = true), taken.delete(p.cell);
    nextId = Math.max(nextId, p.id + 1);
  }
  city.builders = people.filter((p) => p.role === "builder").length;
}

// ---- the generations ----
// Someone whose time has come leaves the scene at home, and a younger person moves in, dressed for today.
let turnT = 0;
function turnover(dt) {
  if ((turnT -= dt) > 0) return;
  turnT = 1;
  const y = year();
  for (const p of [...people]) {
    if (p.role === "crier" || p.role === "marques" || p === selected || y < p.dies) continue;
    if (!(p.inside || (!p.carry && !p.task && !p.follow && (!p.act || p.act.kind === "idle")))) continue;
    // (a stallholder's stall, and a shipwright's trade, go to the young one: the Arsenal keeps its hands)
    const trade = p.role === "seller" || p.role === "shipwright";
    const kind = trade ? p.kind : pickKind(r, fashionOf(y));
    // the young one takes the home over; if its door can no longer be reached, another home
    let home = p.home,
      c = home ? nearestFree(...home, 4, false, true) : -1;
    if (c < 0 && homes.length) (home = pick(homes)), (c = nearestFree(...home, 4, false, true));
    const was = p.inside;
    remove(p);
    if (c < 0) continue;
    const q = makePerson(kind, c, p.role === "seller" ? { young: true, role: "seller", stall: p.stall } : p.role === "shipwright" ? { young: true, role: "shipwright" } : { young: true });
    q.home = home;
    if (was) (q.inside = true), taken.delete(q.cell);
    city.counts.born = (city.counts.born || 0) + 1;
  }
}

// 1834: the friars leave; the sisters of the Misericórdia carry on with the alms.
export function dissolveOrders() {
  for (const p of people.filter((q) => q.kind === "friar")) {
    const c = p.cell;
    remove(p);
    if (r() < 0.5) continue;
    const q = makePerson("lady", c, { role: "friar", young: true });
    q.name = q.name.replace(/^D\. /, LANG_SISTER());
    q.home = p.home;
  }
}
const LANG_SISTER = () => (T("role.friar") === "frade" ? "Irmã " : "Sister ");

// Newcomers: visitors off a ship, or families moving into a district as it is rebuilt. They turn up
// somewhere in `rect` (by default the Praça) and take a home there if there is one.
export const MAX_PEOPLE = 250; // the scene's limit: beyond it the city is full and nobody else moves in
// How many the city has room for: those it began with, more as houses are rebuilt and storeys raised.
let homes0 = 0,
  people0 = 0;
export function room() {
  homes0 ||= homes.length;
  people0 ||= people.length;
  const raised = buildings.filter((b) => b.state === "done" && buildingLots(b)[0]?.raised).length;
  return Math.min(MAX_PEOPLE, people0 + Math.round((homes.length - homes0) * 0.25) + Math.round(raised * 0.5));
}
// Once a month people come and go: families from the provinces when there are homes, bread and a city
// worth coming to; and, after hungry or restless months, a few townsfolk take ship for Brazil (never the
// porters and builders who keep the city going, and never so many that it empties).
let lean = 0;
export function migrate() {
  fadeRelations();
  for (const p of people) forgetNews(p);
  people0 ||= people.length;
  const here = people.filter((p) => !["crier", "marques", "leaving", "preacher", "tourist"].includes(p.role));
  const hungry = (city.hungry || 0) / Math.max(1, here.length);
  const free = room() - here.length;
  lean = hungry > 0.3 || city.unrest > 0.6 ? lean + 1 : 0;
  if (lean >= 2 && here.length > people0 * 0.75) {
    const go = here.filter((p) => p.role === "resident" && !p.inside && r() < 0.05).slice(0, 2);
    for (const p of go) (p.role = "leaving"), (p.leaveTo = [77.5, -2]), (p.aims = []), interrupt(p), drop(p), remember(p, T("told.emigrate"));
    if (go.length) E.note(city, "sailed", T("ev.emigrate", { n: go.length }), { at: [77.5, -2] });
  } else if (free > 0 && hungry < 0.2 && city.unrest < 0.45 && (city.prestige || 0) > 20) {
    const n = Math.min(free, 1 + Math.floor(r() * 3));
    const before = people.length;
    welcome(n, null, [62, 3, 92, 9]); // off the boats at the Cais da Pedra
    if (people.length > before) E.note(city, "docked", T("ev.arrive", { n: people.length - before }), { at: [77, 5] });
  }
}
export function welcome(n, kind, rect = [62, 6, 90, 33]) {
  n = Math.min(n, MAX_PEOPLE - people.length);
  for (let k = 0; k < n; k++) {
    let p = null;
    for (let tries = 0; tries < 24 && !p; tries++) {
      const x = rect[0] + r() * (rect[2] - rect[0]),
        y = rect[1] + r() * (rect[3] - rect[1]);
      const k = kind ? (Array.isArray(kind) ? pick(kind) : kind) : pickKind(r, fashionOf(year())); // dressed for the day
      if (onShow([x, y])) p = spawnAt(k, x, y, { young: true });
    }
    if (!p) continue;
    const near = homes.filter(([hx, hy]) => hx >= rect[0] && hx < rect[2] && hy >= rect[1] && hy < rect[3]);
    p.home = pick(near.length ? near : homes);
  }
}
// A district has come into view: its houses are homes now.
export function refreshHomes() {
  homes = findHomes();
}

// ---- deciding ----
// Nobody follows a script. Each time someone is free, they weigh what they could do: eat, get on with
// their trade, rest, find a friend, go and see, speak up. An option is worth what their needs and their
// character make it, times how sure they are it will come off (what they believe, how fresh it is, who
// told them), less the walk. The best wins, with a little whim; the options and the reasons for them
// stay on view in the inspector. News that bears on a plan makes them think again on the way, and they
// change their mind when something else has become clearly better.
const TRAITS = ["diligence", "sociability", "curiosity", "patience", "piety", "pride"];
function traitsFor(p) {
  const t = Object.fromEntries(TRAITS.map((k) => [k, Math.round(r() * 100) / 100]));
  if (p.role === "friar") t.piety = Math.round((0.6 + t.piety * 0.4) * 100) / 100;
  if (p.kind === "gentleman") t.pride = Math.round((0.5 + t.pride * 0.5) * 100) / 100;
  return t;
}
// beliefs that bear on plans: when one of these changes, its holder thinks again
const WATCHED = /^(stall|ship|falua|yard|shut|works|fire|hurt|thief):|^(decree|preacher|rumour)$/;
// How far they trust what someone told them: a friend's word, a stranger's, an enemy's.
function trust(p, id) {
  if (id && aimOf(p, "score", id)) return 0.3; // they have a score to settle with them
  const n = id ? p.rel.get(id)?.n || 0 : 0;
  return n >= 1 ? 0.85 : n <= -1 ? 0.3 : 0.65;
}
// How sure they are of a belief: what they saw themselves is sure, what they heard is as good as who
// said it, and all of it goes stale (by half in about half a day).
function sure(p, key) {
  const k = p.know[key];
  if (!k) return 0;
  return (k.from ? trust(p, k.fromId) : 1) * Math.exp(((k.t - clock.t) / DAY) * 1.4);
}
const ago = (t) => {
  const s = Math.max(0, Math.round(clock.t - t));
  return s < 3 ? T("ui.now") : T("ui.ago", { n: s < 90 ? `${s}s` : `${Math.round(s / 60)}m` });
};
// The beliefs an option being weighed rests on, gathered as its reasons are put into words: the watcher
// can then follow each one back to whoever saw the thing.
let cited = [];
const cite = (key) => (cited.push(key), null);
const takeCited = () => {
  const out = [...new Set(cited)];
  cited = [];
  return out;
};
// the reason a belief gives, in words: who said it or that they saw it, and when
function said(p, key, seen, heard, vars = {}) {
  const k = p.know[key];
  if (!k) return null;
  cite(key);
  const line = k.from ? T("mind." + heard, { ...vars, who: k.from }) : T("mind." + seen, { ...vars, ago: ago(k.t) });
  if (!k.from) return line;
  // a friend's word is taken, an enemy's doubted: said with what made them so
  const t = trust(p, k.fromId),
    o = p.rel.get(k.fromId);
  const because = aimOf(p, "score", k.fromId) ? ` (${T("mind.aim.score", { who: k.from })})` : o?.why ? ` (${T("rel." + o.why)})` : "";
  return t < 0.5 ? line + T("mind.distrust", { who: k.from }) + because : t > 0.8 ? line + T("mind.trusted", { who: k.from }) + because : line;
}
// What frightened them, and what made them proud of their city: said beside the fear and the work they
// weigh. (A rumour is said already, by whoever spread it.)
const fearSince = (p) => (p.fearWhy && !(p.fearWhy.k === "rumour" && p.know.rumour) ? T("mind.fearOf." + p.fearWhy.k, { who: p.fearWhy.who, ago: ago(p.fearWhy.t) }) : "");
const afraid = (p) => T("mind.afraid", { n: pct(fearOf(p)) }) + fearSince(p);
const prideIn = (p) => (p.proud > 0.15 && p.proudWhy ? T("mind.prideOf." + p.proudWhy.k, { what: p.proudWhy.what }) : null);
const IDLE_GOALS = new Set(["stroll", "company", "curious", "shop", "sights", "pray", "fear", "shade"]); // plans held loosely
const urge = (h) => Math.max(0, (h - 0.3) / 0.7) ** 1.4 * 1.2; // how much hunger presses
const pct = (v) => Math.round(Math.min(1, v) * 100);

// Where to eat, as they see it: the likeliest place to find food, against the walk.
function bestFood(p) {
  const h = hour();
  const out = [];
  const add = (prob, d, label, why, run, about = null) => out.push({ prob, d, label, why, run, about, keys: takeCited(), v: urge(p.hunger) * prob - d / 120 });
  if (p.role === "varina" && p.fish > 0) add(1, 0, T("goal.eatBasket"), T("mind.basket"), (p) => eatBasket(p));
  if (p.role === "friar") {
    if (p.bread > 0) add(1, 0, T("goal.eatAlms"), T("mind.alms"), (p) => eatAlms(p));
    const at = onShow(CHURCH) ? CHURCH : [PACO.x + 2, PACO.y + 0.6];
    add(city.stock.grain >= 1 ? 0.8 : 0.5, Math.hypot(at[0] - p.x, at[1] - p.y), T("goal.eatConvent"), T("mind.convent"), (p) => eatConvent(p, at));
  }
  // the poorhouse's soup, for whoever is hungry enough to go and stand for it
  if (city.projects?.poorhouse && p.hunger > 0.6 && p.role !== "seller") {
    const at = city.projects.poorhouse;
    add(city.stock.grain >= 1 ? 0.8 : 0.55, Math.hypot(at[0] - p.x, at[1] - p.y) * (p.kind === "beggar" || p.kind === "elder" ? 0.6 : 1.3), T("goal.eatPoorhouse"), T("mind.poorhouse"), (p) => eatConvent(p, at));
  }
  if (h < 6.5 || h > 19) return out.sort((a, b) => b.v - a.v)[0];
  // a fishwife crying her fish within earshot is the surest meal
  const v = people.find((q) => q.role === "varina" && q.fish > 0 && q.act?.kind === "varinaSell" && dist(p, q) < 10);
  if (v) add(0.95, dist(p, v), T("goal.eatVarina", { who: v.name }), T("mind.crying", { who: v.name }), (p) => goVarina(p, v), { who: v.id });
  // a friend in sight with food in hand may share it, if asked
  if (p.hunger > 0.7)
    for (const [id, o] of p.rel) {
      if (o.n < 0.6) continue;
      const q = people.find((x) => x.id === id);
      if (!q || q.inside || !foodInHand(q) || dist(p, q) > 16) continue;
      add(0.35 + 0.12 * Math.min(3, o.n), dist(p, q), T("goal.askFriend", { who: q.name }), T("mind.friendFood", { who: q.name }), (p) => askToShare(p, q), { who: q.id });
      break;
    }
  for (const id of ["bread", "fish"]) {
    const s = nearestShop(id, p.x, p.y, (q) => knows(p, "shut:" + q.key));
    if (!s) continue;
    const k = p.know["stall:" + id],
      c = sure(p, "stall:" + id);
    // nothing known: one chance in three; believed stocked: likelier the surer; believed empty: a slim
    // chance, which grows again as the news gets old, or if a ship has come in with what it sells
    let prob = !k ? 0.35 : k.v ? 0.35 + 0.6 * c : 0.35 - 0.3 * c;
    const ship = BERTHS.some((b) => (knows(p, "ship:" + b.id)?.goods || []).some((g) => s.goods.includes(g)));
    if (k && !k.v && ship) prob += 0.2;
    const gaveUp = p.gaveUp > clock.t;
    if (gaveUp) prob *= 0.3;
    const sour = p.sour?.stall === id && p.sour.until > clock.t; // where they quarrelled this morning, they would rather not go back
    if (sour) prob *= 0.6;
    if (p.pref === (id === "fish" ? "fish" : "bread")) prob += 0.05;
    const stall = stallName(s);
    const why = !k ? T("mind.noIdea", { stall }) : k.v ? said(p, "stall:" + id, "sawHas", "heardHas", { stall }) : said(p, "stall:" + id, "sawEmpty", "heardEmpty", { stall }) + (ship ? T("mind.butShip") : "");
    add(prob, Math.hypot(s.door[0] - p.x, s.door[1] - p.y), T("goal.eatStall", { stall }), why + (sour ? T("mind.sour", { who: p.sour.who, ago: ago(p.sour.t) }) : "") + (gaveUp ? T("mind.gaveUp", { ago: ago(p.gaveUp - 40) }) : ""), (p) => goBuy(p, s, k?.v ? k.from : null), { stall: id });
  }
  return out.sort((a, b) => b.v - a.v)[0];
}

// Everything they could do now, each with its worth and its reasons.
function weigh(p) {
  const opts = [];
  cited = [];
  // (`at`: what the work is on, a ship, a site or a hull, so the same work is known again once its
  // stage, and so its label, has moved on)
  // `about`, when there is one, is who or what it concerns ({ who }, { stall }, { home }), for bend() to read
  const add = (key, u, label, why, run, keys = [], at = null, about = null) => {
    const k = [...new Set([...takeCited(), ...keys])];
    if (u > 0.01) opts.push({ key, u: Math.round(u * 100) / 100, label, why: why.filter(Boolean), run, keys: k, at, ...(about && { about }) });
  };
  const t = p.traits,
    h = hour();
  // a tired body gives less to its work; pride in the city gives more
  const fit = 0.55 + 0.45 * p.energy + 0.15 * (p.proud || 0),
    pr = prideIn(p);
  // eating
  if (p.hunger > 0.3) {
    const f = bestFood(p);
    if (f) add("eat", f.v, f.label, [T("mind.hungry", { n: pct(p.hunger) }), f.why], f.run, f.keys, null, f.about);
  }
  // the trade
  if (p.role === "porter") {
    const b = pickBerth(p);
    if (b) {
      const k = knows(p, "ship:" + b.id);
      const food = k.goods.some((g) => E.RES[g].use === "food");
      const short = E.FOOD.some((g) => city.stock[g] < 20);
      const river = p.riverFear > clock.t; // since the wave, the quay frightens them
      add("work", (0.35 + 0.45 * t.diligence) * fit + (food && short ? 0.3 : 0) + (food && p.hunger > 0.6 ? 0.3 : 0) - (river ? 0.3 : 0), T("goal.unload", { ship: k.name }),
        [said(p, "ship:" + b.id, "shipIn", "shipHeard", { ship: k.name, berth: T("berth." + b.id) }), food && short && T("mind.marketShort"), food && p.hunger > 0.6 && T("mind.bite"), river && T("mind.riverFear"), pr], (p) => unload(p, b), [], b, { quay: true });
    } else if (p.kind === "galego" && FOUNTAINS.some(onShow)) add("work", (0.2 + 0.25 * t.diligence) * fit, T("goal.water"), [T("mind.noShip"), pr], (p) => carryWater(p));
    else add("work", 0.12 + 0.1 * t.diligence, T("goal.waitShip"), [T("mind.noShip")], (p) => waitOnQuay(p), [], null, { quay: true });
  }
  if (p.role === "builder" && shiftedHour(p, h) <= 18.5) {
    const c = chooseSite(p),
      s = c.site;
    if (s) {
      const first = c.prio && s.district === c.prio && T("mind.edictFirst", { district: districtName(s.district) });
      const king = s.job && T("mind.kingsWork");
      const district = districtName(s.district);
      if (E.ready(s)) add("work", (0.4 + 0.45 * t.diligence) * fit + (first ? 0.12 : 0) + (king ? 0.08 : 0), T("goal.build", { district, phase: T("phase." + E.phaseOf(s).name) }), [T("mind.siteReady", { district, phase: T("phase." + E.phaseOf(s).name) }), first || king, pr], (p) => buildAt(p, s, c.prio), [], s);
      else {
        const m = E.missing(s);
        const g = Object.keys(m).filter((g) => p.know["yard:" + g]?.v !== false).sort((a, b) => m[b] - m[a])[0];
        if (g) add("work", (0.35 + 0.4 * t.diligence) * fit + (first ? 0.12 : 0), T("goal.fetch", { res: resName(g), district }), [T("mind.siteNeeds", { res: resName(g), district }), said(p, "yard:" + g, "yardSaw", "yardHeard", { res: resName(g) }) || T("mind.yardHope", { res: resName(g) }), first, pr], (p) => buildAt(p, s, c.prio), [], s);
        else {
          const g0 = Object.keys(m)[0];
          add("work", 0.12 + 0.1 * t.diligence, T("goal.waitGoods", { res: resName(g0) }), [said(p, "yard:" + g0, "yardOutSaw", "yardOutHeard", { res: resName(g0) })], (p) => waitForGoods(p, g0));
        }
      }
    }
  }
  if (p.role === "shipwright" && h <= 18.5) {
    const hull = (hooks.hulls || []).filter((q) => q.stage >= 0 && q.stage <= 2 && !q.launchAt).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (hull) add("work", (0.4 + 0.45 * t.diligence) * fit, T("goal.shipwork", { stage: hullStage(hull.kind, hull.stage) }), [T("mind.hullStage", { stage: hullStage(hull.kind, hull.stage), pct: pct(hull.work / (hooks.hullWork || 90)) }), pr], (p) => shipwork(p, hull), [], hull);
  }
  if (p.role === "varina") {
    if (p.fish > 0) add("work", 0.5 + 0.35 * t.diligence, T("goal.sell"), [T("mind.basket")], (p) => cryFish(p));
    else if (knows(p, "falua")) add("work", (0.5 + 0.4 * t.diligence) * fit, T("goal.falua"), [said(p, "falua", "faluaSaw", "faluaHeard"), pr], (p) => fetchFish(p));
    else add("work", 0.12 + 0.1 * t.diligence, T("goal.waitFalua"), [T("mind.noFalua")], (p) => waitForFalua(p));
  }
  if (p.role === "guard") {
    const told = ordered(p);
    const crowd = (p.know["stall:bread"]?.v === false || p.know["stall:fish"]?.v === false) && city.queue > 6;
    if (told || crowd) add("work", 0.55 + 0.35 * t.diligence, T("goal.guardPost"), [told ? T("mind.ordered") : T("mind.crowd")], (p) => keepWatch(p));
    add("work", 0.25 + 0.3 * t.diligence, T("goal.patrol"), [T("mind.round")], (p) => patrol(p));
    // two sentries at the door of the Paço, when there are not two there already
    if (people.filter((q) => q !== p && q.whyKey === "guardDoor").length < 2) add("work", 0.22 + 0.3 * t.pride, T("goal.guardDoor"), [T("mind.sentry")], (p) => guardDoor(p));
  }
  if (p.role === "friar") {
    const hungry = people.filter((q) => !q.inside && q.hunger > 0.9 && q.role !== "friar" && dist(p, q) < 14 && !q.almsFrom).sort((a, b) => dist(p, a) - dist(p, b));
    if (p.bread > 0 && hungry.length) add("work", 0.45 + 0.55 * t.piety, T("goal.giveAlms", { who: hungry[0].name }), [T("mind.hungryNear", { who: hungry[0].name })], (p) => giveAlms(p, hungry[0]));
    else if (p.bread > 0) add("work", 0.2 + 0.3 * t.piety, T("goal.offerAlms"), [T("mind.hasBread")], (p) => offerAlms(p));
    const told = city.decree && knows(p, "decree") >= city.decree.id && city.decree.alms;
    if (!p.bread && (told || hungry.length > 2)) add("work", 0.35 + 0.45 * t.piety, T("goal.collectAlms"), [told ? T("mind.almsAsked") : T("mind.poorNear")], (p) => collectAlms(p));
    add("pray", 0.1 + 0.3 * t.piety, T("goal.pray"), [T("mind.devotion")], (p) => pray(p));
  }
  if (p.role === "tourist") add("sights", 0.35, T("goal.sightsee"), [], (p) => sightsee(p));
  if (p.role === "resident" && p.kind === "capote" && canHire(p)) add("job", 0.2 + 0.5 * t.diligence, T("goal.askWork"), [T("mind.handsShort")], (p) => askForWork(p));
  if ((p.role === "resident" || p.role === "merchant") && p.needs > 1 && h >= 6.5 && h <= 19) add("shop", 0.12 + 0.35 * Math.min(1, p.needs - 1), T("goal.shop"), [T("mind.needsHome")], (p) => buyHome(p) || stroll(p));
  // rest
  if (p.energy < 0.6) {
    const home = p.home && Math.hypot(p.home[0] - p.x, p.home[1] - p.y) < 25;
    add("rest", (1 - p.energy) ** 1.5 * 1.1, T(home ? "goal.restHome" : "goal.restHere"), [T("mind.tired", { n: pct(1 - p.energy) })], (p) => rest(p, home), [], null, home ? { home: true } : null);
  }
  // company
  if (p.lonely > 0.25 && p.role !== "seller") {
    const news = Object.values(p.know).some((k) => clock.t - k.t < 30 && !k.from);
    const f = friendFor(p);
    const u = p.lonely * (0.2 + 0.55 * t.sociability) + (news ? 0.12 * t.sociability : 0);
    if (f) add("company", u + 0.05, T("goal.friend", { who: f.name }), [T("mind.lonely"), T("mind.friend", { who: f.name, why: T("rel." + p.rel.get(f.id).why) }), news && T("mind.news")], (p) => seekFriend(p, f), [], null, { who: f.id });
    else add("company", u, T("goal.company"), [T("mind.lonely"), news && T("mind.news")], (p) => seekCompany(p));
  }
  // curiosity
  if (city.decree?.posted && (knows(p, "decree") || 0) < city.decree.id && p.role !== "guard")
    add("curious", 0.15 + 0.45 * t.curiosity + (p.role === "merchant" ? 0.15 : 0), T("goal.readEdict"), [T("mind.edictNew")], (p) => readEdict(p));
  const w = p.watchT > clock.t ? null : worksToWatch(p);
  if (w) add("curious", 0.08 + 0.45 * t.curiosity, w.job ? T("goal.watch", { work: T("work." + w.job) }) : T("goal.watchReno"), [w.job ? T("mind.worksNear", { work: T("work." + w.job) }) : T("mind.scaffold")], (p) => watchWorks(p, w), [], null, w.job ? { work: w.job } : null);
  if (city.fest && clock.t < city.fest.until) add("curious", 0.4 + 0.35 * t.curiosity, T("goal.fest", { what: city.fest.what }), [T("mind.fest")], (p) => festival(p));
  // the theatre, if the city has one, in the late afternoon
  if (city.projects?.theatre && h >= 16 && h < 19.3 && !["guard", "seller", "preacher"].includes(p.role) && p.hunger < 0.7)
    add("theatre", 0.08 + 0.4 * t.curiosity + 0.25 * t.sociability + 0.2 * p.lonely, T("goal.theatre"), [T("mind.theatre"), p.lonely > 0.5 && T("mind.lonely")], (p) => toTheatre(p));
  // the school of commerce, in the morning: the merchants and the curious go to hear the lessons
  if (city.projects?.school && h >= 9 && h < 12.5 && (p.role === "merchant" || t.curiosity > 0.6) && p.hunger < 0.7)
    add("school", 0.1 + 0.45 * t.curiosity + (p.role === "merchant" ? 0.25 : 0), T("goal.school"), [T("mind.school")], (p) => toSchool(p));
  // the council: on the day, go and vote; before it, talk a friend round
  const sess = session();
  if (sess && !["seller", "preacher", "crier", "marques"].includes(p.role)) {
    const ops = opinion(p, sess),
      mine = ops[0],
      margin = mine.score - (ops[1]?.score || 0);
    const what = workName(mine.o);
    if (clock.t > sess.voteAt - DAY * 0.15 && p.ballot?.sid !== sess.id)
      add("vote", 0.3 + 0.25 * t.pride + 0.2 * t.sociability + 0.4 * margin, T("goal.vote", { what }), mine.why, (p) => goVote(p, mine));
    else if (clock.t < sess.voteAt - DAY * 0.1 && t.sociability > 0.5 && margin > 0.2) {
      const f = [...p.rel].filter(([, o]) => o.n >= 0.6).map(([id]) => people.find((q) => q.id === id)).find((q) => q && !q.inside && dist(p, q) < 30 && opinion(q, sess)[0].o.key !== mine.o.key);
      if (f) add("campaign", 0.12 + 0.35 * t.sociability + 0.25 * margin, T("goal.persuade", { who: f.name, what }), [T("mind.voteFor", { what }), ...mine.why], (p) => persuade(p, f), [], null, { who: f.id });
    }
  }
  // speaking up
  if (p.wants) add("speak", 0.25 + 0.5 * t.pride, T("goal.petition", { look: T("look." + p.wants.look) }), [T("mind.envy", { look: T("look." + p.wants.look) })], (p) => askForWorks(p));
  // fear: after a tremor, open ground; the devout pray
  if (fearOf(p) > 0.3) {
    const open = p.y > INLAND; // already inland, away from the river
    const rumour = p.know.rumour && (cite("rumour"), p.know.rumour.from ? T("mind.rumourHeard", { who: p.know.rumour.from }) : T("mind.rumourOwn"));
    // by the river while the ground still shakes, getting away outweighs anything else
    const panic = !open && shaking();
    // and once inland, they stay there until it is over; still badly shaken once it is, they keep to the
    // open crossings a while longer, and by the river they will not stay, whatever the work
    const shaken = !panic && fearOf(p) > 0.45;
    const pull = panic ? 1 : open ? (shaking() ? 0.6 : fearOf(p) > 0.55 ? 0.1 : -0.3) : shaken ? 0.9 * (fearOf(p) - 0.45) : 0;
    add("fear", fearOf(p) * 1.1 + pull, T(open ? "goal.stayOpen" : "goal.flee"), [afraid(p), panic && T("mind.shaking"), !open && shaken && T("mind.stillShaken"), rumour], (p) => flee(p));
    if (t.piety > 0.55) add("pray", fearOf(p) * t.piety, T("goal.pray"), [afraid(p), T("mind.devotion")], (p) => pray(p));
  }
  // a fire they know of: fetch water, keep away, or (a soldier) take charge
  for (const f of city.fires || []) {
    if (!p.know["fire:" + f.bid] || p.role === "seller" || p.role === "preacher") continue;
    const d = Math.hypot(f.x - p.x, f.y - p.y);
    const district = districtName(f.district);
    const near = p.home && Math.hypot(p.home[0] - f.x, p.home[1] - f.y) < 12;
    const soldier = people.some((q) => q.firePost === f.bid && dist(p, q) < 20);
    if (p.role === "guard") add("fire", 0.9, T("goal.fireGuard", { district }), [said(p, "fire:" + f.bid, "fireSaw", "fireHeard", { district })], (p) => fireGuard(p, f));
    else
      add("fire", 0.3 + 0.4 * t.diligence + 0.15 * t.sociability + (near ? 0.3 : 0) + (soldier ? 0.15 : 0) - 0.4 * fearOf(p) - d / 150, T("goal.fire", { district }),
        [said(p, "fire:" + f.bid, "fireSaw", "fireHeard", { district }), near && T("mind.fireNearHome"), soldier && T("mind.soldierCalls")], (p) => fightFire(p, f));
    if (d < 9 && p.role !== "guard") add("flee", 0.25 + 0.4 * (1 - t.diligence) + 0.3 * fearOf(p), T("goal.fleeFire"), [T("mind.fireClose")], (p) => fleeFrom(p, f));
    break;
  }
  // a preacher they have heard: the devout and the frightened go to listen
  if (city.preacher && p.know.preacher && !["guard", "preacher"].includes(p.role)) {
    const q = people.find((x) => x.id === city.preacher.id);
    if (q) add("curious", 0.05 + 0.6 * t.piety + 0.3 * fearOf(p) + 0.1 * t.curiosity, T("goal.listenPreacher", { who: q.name }), [said(p, "preacher", "preacherSaw", "preacherHeard", { who: q.name }), t.piety > 0.6 && T("mind.devout"), fearOf(p) > 0.3 && afraid(p)], (p) => listen(p, q), [], null, { who: q.id });
  }
  // a friend hurt and nobody with him: help him to the friars (a friar helps anyone)
  if (!injured(p))
    for (const q of people) {
      if (!injured(q) || q.carer || q === p || q.inside || dist(p, q) > 40) continue;
      const n = p.rel.get(q.id)?.n || 0;
      if (p.role !== "friar" && (n < 0.6 || !p.know["hurt:" + q.id])) continue;
      add("help", 0.45 + 0.3 * t.piety + 0.1 * Math.min(3, n), T("goal.helpFriend", { who: q.name }), [T(p.role === "friar" ? "mind.hurtSomeone" : "mind.friendHurt", { who: q.name })], (p) => takeToChurch(p, q));
      break;
    }
  // desperate: no food to be had, as far as they know, and someone in sight carrying some
  if (p.hunger > 0.85 && !injured(p) && t.piety < 0.45 && !["guard", "friar", "seller"].includes(p.role) && h >= 6.5 && h <= 19) {
    const f = bestFood(p);
    if (!f || f.prob < 0.4) {
      const q = around(p, 12).find((q) => q !== p && !q.inside && foodCarried(q) && q.role !== "guard");
      if (q) add("steal", (p.hunger - 0.65) * 2 * (1 - t.piety) * (1.3 - t.patience) * (city.projects?.poorhouse ? 0.4 : 1), T("goal.steal", { what: foodCarried(q), who: q.name }), [T("mind.hungry", { n: pct(p.hunger) }), T("mind.noFoodAnywhere"), T("mind.carrying", { who: q.name, what: foodCarried(q) })], (p) => steal(p, q));
    }
  }
  // the heat of the day: whoever is out in it with nothing pressing looks for the shade, the old first; those
  // already in it are in no hurry to leave
  const hot = heat(h, month());
  if (hot > 0.3 && !["guard", "seller", "crier", "marques", "preacher"].includes(p.role) && !(p.noShadeT > clock.t)) {
    const old = p.kind === "elder" || p.kind === "beggar",
      here = inShadeAt(p.x, p.y);
    add("shade", hot * (0.34 + 0.3 * (1 - p.energy) + (old ? 0.28 : 0)) * (here ? 0.85 : 1), T(here ? "goal.stayShade" : "goal.shade"), [T("mind.hot"), old && T("mind.oldBones"), here && T("mind.shadeHere")], (p) => seekShade(p));
  }
  // and there is always a turn about the square
  add("stroll", 0.1 + 0.08 * t.curiosity, T("goal.stroll"), [T("mind.nothing")], (p) => stroll(p));
  // hurt, they do no work: they rest, or go to the friars if nobody takes them
  if (injured(p)) {
    const skip = new Set(["work", "job", "fire", "steal", "help", "shop"]);
    for (let k = opts.length - 1; k >= 0; k--) if (skip.has(opts[k].key)) opts.splice(k, 1);
    if (!p.carer) add("rest", 0.6, T("goal.toFriars"), [T("mind.hurt")], (p) => takeToChurch(p, p));
  }
  // last, what they remember and how they feel: the worth of what is on the table, and nothing new on it
  // (`add` and `injured` are there for whoever adds an option of their own to bend)
  return bend(p, opts, { add, injured, fearOf, hour: h, people, ...ofCity });
}

// Something that happens to them (their house shut for works, a grievance boiling over) takes over
// from whatever they had decided: held firmly, not open to second thoughts on the way.
function commit(p, key, vars = {}) {
  p.goal = { key, label: T("why." + key, vars), u: 1 };
}
function deliberate(p) {
  const opts = weigh(p);
  for (const o of opts) o.s = o.u + (r() - 0.5) * 0.06; // a little whim
  opts.sort((a, b) => b.s - a.s);
  const best = opts[0];
  p.mind = { t: clock.t, opts: opts.slice(0, 4).map(({ key, u, label, why, keys }) => ({ key, u, label, why, keys })) };
  p.goal = { key: best.key, label: best.label, u: best.u, at: best.at };
  p.rethinkT = 4 + r() * 3;
  if (best.key !== "work") p.berth = null;
  best.run(p);
}
// On the way somewhere, with news that bears on the plan (or now and then, for an idle plan): is
// something else now clearly better? Then they turn round, and remember why.
function rethink(p) {
  p.rethink = false;
  p.rethinkT = 4 + r() * 3;
  const opts = weigh(p);
  // the plan in hand, as it stands now (the same work on the same ship, site or hull, whatever its stage)
  const same = (o) => o.label === p.goal.label || (o.at && o.at === p.goal.at && o.key === p.goal.key);
  const now = opts.find(same)?.u ?? 0;
  const best = opts.sort((a, b) => b.u - a.u)[0];
  // a clear gain, and not twice in half an hour: people do not dither
  if (!best || same(best) || best.u < now + 0.25 || (p.changedT != null && clock.t < p.changedT + 30)) return;
  p.changedT = clock.t;
  // giving up a real plan is a change of mind, remembered and shown; leaving off a stroll is not
  const real = !IDLE_GOALS.has(p.goal.key);
  if (real) remember(p, T("mind.changed", { now: best.label, was: p.goal.label, because: best.why[0] || "" }));
  city.counts[real ? "changed" : "drifted"] = (city.counts[real ? "changed" : "drifted"] || 0) + 1;
  drop(p);
  interrupt(p);
  p.waitedAt = null;
  if (real) bubble(p, ICON.ASK, 1.5);
  p.mind = { t: clock.t, opts: opts.slice(0, 4).map(({ key, u, label, why, keys }) => ({ key, u, label, why, keys })), changed: real, was: real ? p.goal.label : null }; // (leaving off a stroll is no change of mind)
  p.goal = { key: best.key, label: best.label, u: best.u, at: best.at };
  best.run(p);
}

// A shipwright at the ship on the slipway: frames, planking, decks; the stage done, the next begins.
function shipwork(p, h) {
  p.hullAt = h;
  const side = r() < 0.5 ? -1 : 1;
  go(p, h.x + side * 1.9, h.y - 3 + r() * 6, "shipwork", { stage: hullStage(h.kind, h.stage) }, (p) =>
    stay(p, 16 + r() * 8, null, null, {
      face: [h.x, p.y],
      kind: "work",
      anim: p.id % 3 ? "hammer" : "saw",
      tick: (p, dt) => {
        if (h.stage < 0 || h.stage > 2 || h.launchAt) return false;
        if (r() < dt * 0.8) bubble(p, ICON.HAMMER, 0.6);
        h.work += dt;
        if (h.work >= (hooks.hullWork || 90)) hooks.onHull?.(h);
        return true;
      },
    }), { loose: true, near: 3 });
}

// Away from roofs and walls, to the open square, and stand there till the fright passes.
// Away from the river, which came up over the quays in 1755, and from roofs and walls: inland, to the wide
// crossings of the Baixa, and stand there till the fright passes.
const INLAND = 50;
const shaking = () => city.quake && clock.t - city.quake.t < (city.quake.strong ? 60 : 30);
const REFUGES = [[12, 62.2], [38, 62.2], [64.75, 62.2], [76.5, 62.2], [87.75, 62.2], [103.5, 62.2], [117, 62.2], [64.75, 78.2], [76.5, 78.2], [103.5, 78.2]];
function flee(p) {
  const near = REFUGES.filter(([x, y]) => walk[cellAt(x, y)]).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y)).slice(0, 2);
  const [x, y] = near.length ? pick(near) : [76.5, 62.2];
  go(p, x + (r() - 0.5) * 3, y + (r() - 0.5) * 3, "flee", {}, (p) => stay(p, 10 + r() * 8, null, null, { icon: ICON.ALERT, iconT: 2, kind: "idle", face: [x, y - 20] }), { loose: true, near: 4 });
}
// The wave: whoever is on the quay or the beach is soaked, some knocked down and hurt; all who saw it
// keep away from the river for days.
export function waveHits(reach) {
  for (const p of people) {
    if (p.inside) continue;
    if (p.y < reach + 0.5) {
      remember(p, T("told.waveCaught"));
      if (r() < 0.25) (p.injured = clock.t + DAY * 0.5), (p.carer = null), (p.wasHurt = true), (city.hurtCount = (city.hurtCount || 0) + 1), feel(p, { kind: "hurt", at: [p.x, p.y] }), learn(p, "hurt:" + p.id, p.name);
      p.fear = 1;
      p.fearWhy = { k: "wave", t: clock.t };
    } else if (p.y < 45) remember(p, T("told.waveSaw"));
    if (p.y < INLAND && p.whyKey !== "flee") bolt(p);
    if (p.y < 45) p.riverFear = clock.t + DAY * 2;
  }
}

function toTheatre(p) {
  const [x, y] = city.projects.theatre;
  go(p, x + (r() - 0.5) * 4, y - 0.5 - r() * 2, "theatre", {}, (p) =>
    stay(p, 18 + r() * 8, null, null, {
      kind: "idle",
      face: [x, y + 2],
      end: (p) => {
        p.lonely = Math.max(0, p.lonely - 0.4);
        p.proud = Math.min(1, (p.proud || 0) + 0.15);
        p.proudWhy = { k: "theatre" };
        remember(p, T("told.theatre"));
      },
    }), { loose: true, near: 4 });
}

function toSchool(p) {
  const [x, y] = city.projects.school;
  go(p, x + (r() - 0.5) * 3, y - 0.5 - r() * 1.5, "school", {}, (p) =>
    stay(p, 16 + r() * 8, null, null, {
      kind: "idle",
      face: [x, y + 2],
      end: (p) => {
        p.proud = Math.min(1, (p.proud || 0) + 0.1);
        p.proudWhy = { k: "school" };
        remember(p, T("told.school"));
      },
    }), { loose: true, near: 4 });
}
// A block is given over to a great building: its families are found homes elsewhere, and remember why.
export function rehouse(bids, what) {
  homes = findHomes().filter((h) => !bids.includes(homeOwner.get(h[0] + "," + h[1])));
  const moved = [];
  for (const p of people) {
    const was = p.displaced?.bid ?? homeBid(p);
    if (!bids.includes(was)) continue;
    p.home = pick(homes);
    p.displaced = null;
    p.anger = Math.min(1, p.anger + 0.1);
    remember(p, T("told.rehoused", { what }));
    moved.push(p);
  }
  if (moved.length) E.note(city, "moved", T("ev.rehoused", { n: moved.length, what }), { who: moved.slice(0, 3).map((p) => p.id), at: [moved[0].x, moved[0].y] });
}

// The best friend in reach who is out and about.
function friendFor(p) {
  let best = null,
    bn = 0.9;
  for (const [id, o] of p.rel) {
    if (o.n <= bn) continue;
    const q = people.find((x) => x.id === id);
    if (!q || q.inside || Math.hypot(q.x - p.x, q.y - p.y) > 40) continue;
    (best = q), (bn = o.n);
  }
  return best;
}
function seekFriend(p, q, chases = 0) {
  go(p, q.x + (r() - 0.5) * 2, q.y + (r() - 0.5) * 2, "seekFriend", { who: q.name }, (p) => {
    if (dist(p, q) >= 3 && chases > 0 && !q.inside) return seekFriend(p, q, chases - 1); // they have moved on: after them
    // there: if the friend is free, they talk; if not, a wave and on their way
    if (dist(p, q) < 3 && !q.inside && !q.carry && !["work", "queue", "quarrel", "talk", "post"].includes(q.act?.kind)) return talk(p, q);
    stay(p, 2, null, null, { icon: ICON.HAT, iconT: 1.2, face: [q.x, q.y], kind: "idle" });
  }, { loose: true, near: 3, check: () => !q.inside && dist(p, q) < 50 });
}
function seekCompany(p) {
  const [x, y] = pick(shownOf([BOARD.listen, ...CAFES, STATUE], [STATUE]));
  go(p, x + (r() - 0.5) * 5, y - 1 - r() * 3, "company", {}, (p) => stay(p, 8 + r() * 8, null, null, { kind: "idle" }), { loose: true, near: 4 });
}
function rest(p, home) {
  const sit = (p) => stay(p, 14 + r() * 8, "rest", {}, { icon: ICON.ZZZ, iconT: 2, kind: "rest" });
  if (home) return go(p, ...p.home, "restHome", {}, sit, { near: 3 });
  sit(p);
}
function readEdict(p) {
  go(p, BOARD.listen[0] + (r() - 0.5) * 4, BOARD.listen[1] - r() * 2, "goBoard", {}, (p) => stay(p, 3, null, null, { face: [BOARD.x, BOARD.y], icon: ICON.SCROLL }), { loose: true, near: 4 });
}

// ---- when something happens ----
// The earth shakes, a cage burns, a Jesuit preaches doom, a hungry man snatches bread. Each is felt,
// seen or heard of, and each person weighs what to do about it like anything else: run to open ground
// or stay at work, fetch water for the fire or keep away, go and listen or shrug, help a hurt friend,
// chase the thief. Nothing here decides for them; it only gives them something to weigh.
const injured = (p) => p.injured > clock.t;
const fearOf = (p) => p.fear || 0;

// An aftershock: everyone feels it, the anxious most. Some are sure a bigger one is coming, and say so.
export function feelQuake(strong) {
  for (const p of people) {
    if (p.role === "crier" || p.role === "marques") continue;
    hush(p); // nobody finishes what they were saying
    // by the water they remember the wave of 1755 and run first
    const shore = p.y < 15 ? 0.25 : 0;
    p.fear = Math.min(1, Math.max(fearOf(p), 0.4 + 0.45 * (1 - p.traits.patience) + 0.15 * p.traits.piety + shore + (strong ? 0.15 : 0)));
    p.fearWhy = { k: "quake", t: clock.t };
    feel(p, { kind: "tremor" });
    remember(p, T("told.quake"));
    if (p.inside) continue;
    bubble(p, ICON.ALERT, 2.5);
    if (p.fear > 0.8 && r() < 0.25) learn(p, "rumour", "quake");
    if (p.y < INLAND) bolt(p);
    else (p.rethink = true), (p.changedT = null); // (a tremor overrides the half hour's grace against dithering)
  }
}
// By the river when the ground shakes nobody finishes what they were doing first: they put it down and
// decide there and then, and running inland now outweighs everything (a load in hand comes along, and
// is delivered after). Giving up a real plan for it is remembered.
function bolt(p) {
  if (p.follow || p.inside || ["crier", "marques", "preacher", "leaving"].includes(p.role)) return;
  const was = p.goal;
  drop(p);
  interrupt(p);
  p.waitedAt = null;
  p.rethink = false;
  deliberate(p);
  if (p.whyKey === "flee" && aloud() < 0.3) say(p, city.wave && !city.wave.hit ? "wave" : "run" + ["", "2", "3", "4"][Math.floor(aloud() * 4)], {}, true, aloud() * 0.8);
  if (was && p.goal.key !== was.key && !IDLE_GOALS.has(was.key)) {
    remember(p, T("mind.changed", { now: p.goal.label, was: was.label, because: p.mind.opts[0]?.why[0] || "" }));
    p.mind.changed = true;
    p.changedT = clock.t;
    city.counts.changed = (city.counts.changed || 0) + 1;
  }
}
// A stage that came down in the tremor: one of those working on it is hurt, and those who saw it know.
export function hurtAt(s) {
  const here = people.filter((p) => p.site === s && p.act?.kind === "work");
  const p = here[Math.floor(r() * here.length)];
  if (!p) return;
  p.injured = clock.t + DAY * 0.6;
  p.carer = null;
  p.wasHurt = true;
  feel(p, { kind: "hurt", at: [p.x, p.y] });
  city.hurtCount = (city.hurtCount || 0) + 1;
  drop(p);
  interrupt(p);
  commit(p, "hurt");
  stay(p, 5, "hurt", {}, { icon: ICON.ALERT, kind: "hurt" });
  remember(p, T("told.hurt", { district: districtName(s.district) }));
  E.note(city, "hurt", T("ev.hurt", { who: p.name, district: districtName(s.district) }), { who: [p.id], at: [p.x, p.y] });
  for (const q of people) if (q !== p && !q.inside && dist(p, q) < 16) learn(q, "hurt:" + p.id, p.name);
}
// Hurt, someone is taken to the friars at the church by whoever comes to help (or goes alone).
function takeToChurch(p, q) {
  q.carer = p;
  if (p === q) {
    // nobody came: they go by themselves, slowly
    const church = careDoor();
    commit(q, "toFriars");
    return go(q, church[0] + 0.8, church[1] - 0.8, "toFriars", {}, (q) => (heal(q), stay(q, 30, "tended", {}, { icon: ICON.CROSS, iconT: 3, kind: "rest" })), { near: 3 });
  }
  go(p, q.x + 0.6, q.y - 0.4, "helpFriend", { who: q.name }, (p) => {
    if (!injured(q) || q.inside) return;
    const church = careDoor();
    drop(q);
    interrupt(q);
    commit(q, "ledToChurch", { who: p.name });
    go(q, church[0] + 0.8, church[1] - 0.8, "ledToChurch", { who: p.name }, (q) => (heal(q), stay(q, 30, "tended", {}, { icon: ICON.CROSS, iconT: 3, kind: "rest" })), { near: 3 });
    go(p, church[0] - 0.8, church[1] - 0.8, "helpFriend", { who: q.name }, (p) => stay(p, 5, null, null, { face: [q.x, q.y], kind: "idle" }), { near: 3 });
    relate(q, p, 1.5, "helped");
    relate(p, q, 0.5, "helped", { gave: true });
    remember(q, T("told.carried", { who: p.name }));
    E.note(city, "helped", T("ev.carried", { who: p.name, to: q.name }), { who: [p.id, q.id], at: [q.x, q.y] });
  }, { loose: true, near: 2, check: () => injured(q) && !q.inside });
}

// at the hospital the hurt mend in a third of the time
const heal = (q) => city.projects?.hospital && (q.injured = Math.min(q.injured, clock.t + DAY * 0.2));

// ---- fire ----
function fightFire(p, f) {
  const s = city.sites.find((q) => q.bid === f.bid);
  const at = s ? siteDoor(s, p) : [f.x, f.y];
  // the nearest water: a fountain, or the river from the quay
  const water = [...FOUNTAINS.filter(onShow).map(([x, y]) => [x + 1.2, y - 1.2]), landing(Math.min(150, Math.max(46, at[0])), -3)].reduce((a, b) => (Math.hypot(a[0] - at[0], a[1] - at[1]) < Math.hypot(b[0] - at[0], b[1] - at[1]) ? a : b));
  const burning = () => city.fires.includes(f);
  go(p, ...water, "fetchWater", { district: districtName(f.district) }, (p) =>
    stay(p, 1.5, null, null, {
      icon: ICON.WATER,
      anim: "lift",
      end: (p) => {
        p.water = true;
        go(p, ...at, "throwWater", { district: districtName(f.district) }, (p) => {
          p.water = false;
          if (!burning()) return;
          quench(f, p);
          bubble(p, ICON.WATER, 1.2);
          stay(p, 1.6, null, null, { face: [f.x, f.y], anim: "bucket" });
        }, { loose: true, near: 3, check: (p) => burning() || ((p.water = false), false) });
      },
    }), { loose: true, near: 3, check: burning });
}
// A soldier at a fire stands by it and calls for water: those who see him are readier to help.
function fireGuard(p, f) {
  go(p, f.x + 2, f.y - 3, "fireGuard", { district: districtName(f.district) }, (p) => {
    p.firePost = f.bid;
    stay(p, 25, null, null, {
      kind: "post",
      face: [f.x, f.y],
      tick: (p, dt) => {
        if (r() < dt * 0.3) bubble(p, ICON.WATER, 1.5);
        if (aloud() < dt * 0.12) say(p, "buckets", {}, true);
        return city.fires.includes(f);
      },
      end: (p) => (p.firePost = null),
    });
    p.act.cancel = (p) => (p.firePost = null);
  }, { loose: true, near: 4, check: () => city.fires.includes(f) });
}
function fleeFrom(p, f) {
  const a = Math.atan2(p.y - f.y, p.x - f.x);
  go(p, p.x + Math.cos(a) * 12, p.y + Math.sin(a) * 12, "fleeFire", {}, (p) => stay(p, 6, null, null, { face: [f.x, f.y], kind: "idle", icon: ICON.ALERT, iconT: 1.5 }), { loose: true, near: 6 });
}
// The fire is out, or the cage has burnt: those who carried water together remember it of each other.
export function fireOut(f, saved) {
  const helpers = f.helpers.map((id) => people.find((q) => q.id === id)).filter(Boolean);
  for (const a of helpers) {
    remember(a, T(saved ? "told.fireSaved" : "told.fireLost", { n: helpers.length - 1 }));
    for (const b of helpers) if (a !== b && dist(a, b) < 20) relate(a, b, 0.6, "fire");
  }
  for (const p of people) {
    if (!p.know["fire:" + f.bid]) continue;
    delete p.know["fire:" + f.bid];
    if (!saved && p.home && Math.hypot(p.home[0] - f.x, p.home[1] - f.y) < 12) feel(p, { kind: "fire" });
    if (!saved && p.home && Math.hypot(p.home[0] - f.x, p.home[1] - f.y) < 12) (p.fear = Math.min(1, fearOf(p) + 0.25)), (p.fearWhy = { k: "fireHome", t: clock.t }), remember(p, T("told.fireLost", { n: 0 }));
  }
}

// ---- the preacher ----
const JESUITS = ["Padre Gabriel Moreira", "Padre João de Azevedo", "Padre Inácio Pereira", "Padre Manuel Teixeira"];
export function spawnPreacher() {
  const p = spawnAt("friar", STATUE[0] + 2.5, STATUE[1] - 3, { role: "preacher" });
  if (!p) return null;
  p.name = pick(JESUITS);
  p.traits.piety = 1;
  return p;
}
function preach(p) {
  if (aloud() < 0.5) say(p, "repent", {}, true);
  stay(p, 10, "preach", {}, { icon: ICON.CROSS, iconT: 3, kind: "preach", face: [STATUE[0], STATUE[1] - 8] });
}
export function removePreacher(id, how) {
  const p = people.find((q) => q.id === id);
  if (!p) return;
  p.role = "leaving";
  drop(p);
  interrupt(p);
  for (const q of people) {
    if (!q.know.preacher || q === p) continue;
    if (how === "silenced") {
      // the devout take it ill of the soldiers; the rest think it high time
      const g = people.find((x) => x.id === p.takenBy);
      if (q.traits.piety > 0.6 && g) relate(q, g, -1, "silenced"), remember(q, T("told.silencedBad", { who: p.name }));
      else remember(q, T("told.silencedGood", { who: p.name }));
    }
    delete q.know.preacher;
  }
}
function listen(p, q) {
  const a = Math.atan2(p.y - q.y, p.x - q.x) + (r() - 0.5);
  go(p, q.x + Math.cos(a) * (2.5 + r() * 2), q.y + Math.sin(a) * (2.5 + r() * 2), "listenPreacher", { who: q.name }, (p) =>
    stay(p, 12 + r() * 8, null, null, {
      face: [q.x, q.y],
      kind: "idle",
      end: (p) => {
        if (!city.preacher) return;
        p.fear = Math.min(1, fearOf(p) + 0.3 * p.traits.piety);
        p.fearWhy = { k: "preacher", who: q.name, t: clock.t };
        learn(p, "rumour", "quake", q);
        remember(p, T("told.preached", { who: q.name }));
      },
    }), { loose: true, near: 3, check: () => !!city.preacher });
}
// Ordered to the market, a soldier who knows of the preacher takes him away.
function silence(p) {
  const q = people.find((x) => x.id === city.preacher.id);
  if (!q) return false;
  city.preacher.taker = p.id;
  q.takenBy = p.id;
  go(p, q.x + 0.8, q.y - 0.5, "silence", { who: q.name }, (p) => {
    stay(p, 3, null, null, { icon: ICON.ALERT, face: [q.x, q.y] });
    endPreacher("silenced");
  }, { loose: true, near: 2 });
  return true;
}

// ---- theft ----
// Someone carrying food in sight of a desperate man: a porter's sack, a fishwife's basket, a friar's alms.
function foodCarried(q) {
  if (q.carry && E.RES[q.carry.res].use === "food") return resName(q.carry.res);
  if (q.role === "varina" && q.fish > 0) return resName("fish");
  if (q.role === "friar" && q.bread > 0) return resName("grain");
  return null;
}
function steal(p, q) {
  go(p, q.x, q.y, "snatch", { who: q.name }, (p) => {
    const what = foodCarried(q);
    if (!what || dist(p, q) > 2.5) return;
    if (q.carry) q.carry.stolen = (q.carry.stolen || 0) + 1;
    else if (q.role === "varina") q.fish--;
    else q.bread--;
    p.hunger = Math.max(0, p.hunger - 0.6);
    bubble(q, ICON.ALERT, 3);
    say(q, "robbed", {}, true);
    why(q, "robbed", { who: p.name });
    relate(q, p, -2, "theft");
    E.note(city, "theft", T("ev.theft", { who: p.name, from: q.name, what }), { who: [p.id, q.id], at: [p.x, p.y] });
    (city.thefts ||= []).push({ thief: p, x: p.x, y: p.y, t: clock.t });
    city.theftsAll = (city.theftsAll || 0) + 1;
    city.prestige = Math.max(0, (city.prestige || 0) - 1);
    remember(p, T("told.stole", { what, from: q.name }));
    // those who saw it know who did it, and think the less of him
    for (const w of around(p, 10)) {
      if (w === p || w === q || w.inside) continue;
      learn(w, "thief:" + p.id, p.name);
      relate(w, p, -1, "theft", { heard: true });
      if (r() < 0.4) bubble(w, ICON.ALERT, 1.5);
    }
    // and off he runs, as far from here as he can
    commit(p, "runAway");
    const far = STROLL.reduce((a, b) => (Math.hypot(b[0] - p.x, b[1] - p.y) > Math.hypot(a[0] - p.x, a[1] - p.y) ? b : a));
    go(p, ...far, "runAway", {}, (p) => stay(p, 6, null, null, { kind: "idle" }), { loose: true, near: 4 });
  }, { loose: true, near: 1.5, check: () => !!foodCarried(q) && !q.inside });
}
// A soldier who hears a cry of "thief" in reach gives chase; caught, the thief spends half a day in
// the Paço's cells; if he gets clean away, everyone who saw him still knows.
function answerTheft(p) {
  const th = (city.thefts || []).find((t) => !t.guard && clock.t - t.t < 30 && Math.hypot(t.x - p.x, t.y - p.y) < 28 && !t.thief.jailed);
  if (!th) return false;
  th.guard = p;
  say(p, "halt", {}, true);
  chase(p, th);
  return true;
}
function chase(p, th) {
  const q = th.thief;
  p.chasing = true;
  if (clock.t - th.t > 70 || q.inside) {
    p.chasing = false;
    // he has got away
    remember(q, T("told.escaped", { who: p.name }));
    E.note(city, "theft", T("ev.escaped", { who: q.name }), { who: [q.id], at: [q.x, q.y] });
    return;
  }
  go(p, q.x, q.y, "chase", { who: q.name }, (p) => {
    if (dist(p, q) < 2 && !q.inside) return arrest(p, q);
    chase(p, th);
  }, { loose: true, near: 1.2 });
}
function arrest(p, q) {
  p.chasing = false;
  q.jailed = clock.t + DAY * 0.5;
  drop(q);
  interrupt(q);
  commit(q, "arrested", { who: p.name });
  relate(q, p, -1.5, "arrest");
  remember(q, T("told.arrested", { who: p.name }));
  E.note(city, "theft", T("ev.arrested", { who: q.name, by: p.name }), { who: [q.id, p.id], at: [q.x, q.y] });
  for (const f of people) if ((f.rel.get(q.id)?.n || 0) >= 1 && !f.inside) learn(f, "jailed:" + q.id, q.name), relate(f, p, -0.5, "arrest");
  go(q, PACO.x, PACO.y, "arrested", { who: p.name }, (q) => {
    q.inside = true;
    taken.delete(q.cell);
  }, { near: 2 });
  go(p, PACO.x + 1, PACO.y - 0.6, "escort", { who: q.name }, (p) => stay(p, 3, null, null, { kind: "idle" }), { near: 3 });
}

// A ship goes down the slipway: those who saw it are proud of their city for days; those who built her,
// prouder still.
export function launchSeen(h) {
  for (const p of people) {
    if (p.inside || Math.hypot(p.x - h.x, p.y - h.y) > 32) continue;
    const built = p.role === "shipwright";
    p.proud = Math.min(1, (p.proud || 0) + (built ? 1 : 0.7));
    p.proudWhy = { k: built ? "launchBuilt" : "launch", what: h.name };
    feel(p, { kind: "launch" });
    remember(p, T(built ? "told.launchBuilt" : "told.launchSaw", { ship: h.name }));
    bubble(p, ICON.HAT, 2.5);
    if (aloud() < 0.12) say(p, "launch", { ship: h.name }, false, aloud());
  }
}

// ---- the council ----
// What someone thinks of each work put to the vote: their character, what they have lived through (a
// hungry month, a hurt, a fright, a launch), whether it is in their part of town, what their friends have
// talked them into, and a little of their own fancy. The best liked is their vote; the reasons go with it.
function like(p, kind) {
  const t = p.traits,
    fear = fearOf(p);
  switch (kind) {
    case "granary":
      return [0.3 + 0.15 * Math.min(4, p.starved || 0), p.starved ? "voteHunger" : "voteSensible"];
    case "hospital":
      return [0.2 + (p.wasHurt ? 0.6 : 0) + 0.3 * t.piety + 0.2 * fear, p.wasHurt ? "voteHurt" : "voteCare"];
    case "renewPaint":
      return [0.25 + 0.2 * t.pride + 0.15 * t.diligence, "voteFresh"];
    case "renewTiles":
      return [0.15 + 0.45 * t.pride + 0.2 * t.curiosity, "voteTiles"];
    case "renewStorey":
      return [0.2 + 0.3 * t.diligence + (p.role === "builder" ? 0.3 : 0), "voteRoom"];
    case "engineShop":
    case "foundry":
    case "gantry": {
      // the Arsenal keeping up with the times: its shipwrights and the merchants for it, and the curious
      const own = p.role === "shipwright";
      return [0.1 + (own ? 0.55 : 0) + (p.role === "merchant" ? 0.25 : 0) + 0.25 * t.curiosity + 0.15 * t.pride, own ? "voteCraft" : "voteModern"];
    }
    case "riverfront":
      return [0.2 + 0.3 * t.sociability + 0.2 * t.pride + (["elder", "lady"].includes(p.kind) ? 0.2 : 0), "voteRiver"];
    case "pave":
      // no more mud on the square in winter: the proud, and those who trade on it, are all for it
      return [0.15 + 0.35 * t.pride + 0.1 * t.diligence + (["merchant", "seller", "varina"].includes(p.role) ? 0.3 : 0), "votePave"];
    case "seawall": {
      // whoever the river caught, or saw come up over the quay, wants a wall against it
      const caught = p.hist.some((h) => /wave|vaga/i.test(h.text));
      return [0.15 + (caught ? 0.55 : 0) + 0.35 * fear + (p.riverFear > clock.t ? 0.2 : 0), caught ? "voteWave" : "voteSafe"];
    }
    case "pumps": {
      const fought = p.hist.some((h) => /fire|fogo/i.test(h.text));
      return [0.15 + (fought ? 0.5 : 0) + 0.2 * t.diligence, fought ? "voteFire" : "voteSafe"];
    }
    case "poorhouse":
      return [0.15 + 0.45 * t.piety + 0.12 * Math.min(3, p.starved || 0) + (["beggar", "elder"].includes(p.kind) ? 0.5 : 0), "votePoor"];
    case "school":
      return [0.45 * t.curiosity + (p.role === "merchant" ? 0.4 : 0) + 0.2 * t.pride, "voteLearning"];
    case "theatre":
      return [0.6 * t.curiosity + 0.4 * t.sociability + 0.2 * p.lonely - 0.3 * t.piety, "voteCurious"];
    case "garden":
    case "fateGarden":
      return [0.45 * t.sociability + 0.35 * t.curiosity + 0.15 * (1 - t.diligence), "voteWalk"];
    case "convent":
      return [0.9 * t.piety - 0.2 * t.pride, "votePious"];
    case "statueSaint":
      return [0.2 + 0.7 * t.piety + (p.kind === "friar" || p.kind === "nun" ? 0.4 : 0), "voteSaint"];
    case "statueCommerce":
      return [0.15 + (["merchant", "seller", "porter"].includes(p.role) ? 0.45 : 0) + 0.3 * t.diligence, "voteCommerce"];
    case "statue":
      return [0.2 + 0.5 * t.pride + 0.2 * (p.proud || 0) + (p.role === "guard" ? 0.3 : 0), "voteKing"];
    case "arch":
    case "columns":
      return [(kind === "columns" ? 0.4 : 0.7) * t.pride + 0.25 * (p.proud || 0), "votePride"];
    case "fountain":
      return [0.3 + (p.kind === "galego" || p.role === "varina" ? 0.4 : 0) + 0.2 * t.sociability, "voteWater"];
    case "lamps":
      return [0.25 + 0.3 * t.sociability + 0.3 * fear, "voteLight"];
    case "market":
      return [["merchant", "seller", "varina"].includes(p.role) ? 0.8 : 0.3 + 0.3 * p.hunger, "voteTrade"];
    case "arcadeMarket": {
      // the stallholders want a roof over their goods and a wall at their backs; whoever has stood in a
      // queue in the sun, or quarrelled in one, wants it in the shade; those who like a square to walk in
      // want the stalls off it
      const queued = p.hist.some((h) => /queue|fila|quarrel|discut/i.test(h.text)) ? 0.25 : 0;
      return [(["seller", "varina"].includes(p.role) ? 0.75 : 0.2) + queued + 0.2 * t.curiosity + 0.15 * (1 - t.patience), "voteShade"];
    }
    case "fatePombal":
      return [0.4 * t.pride + 0.4 * t.diligence + (p.role === "builder" ? 0.2 : 0), "voteOrder"];
    case "fatePalace":
      return [0.6 * t.pride + 0.3 * t.piety, "voteKing"];
  }
  return [0.2, "voteSensible"];
}
export function opinion(p, s) {
  return s.options
    .map((o) => {
      const [base, why] = like(p, o.kind);
      // (their own district's houses done up: those who live there care most)
      const home = p.home && E.districtOf(...p.home) === o.district ? (o.kind.startsWith("renew") ? 0.45 : 0.15) : 0;
      const lean = p.leaning?.[o.key] || 0;
      const fancy = hash(p.id, s.id, o.kind.length) * 0.25;
      // what they think of this sort of work, for or against, weighs a little more than a whim and less than a home
      const seen = view(p, "work:" + o.kind) * 0.3;
      return { o, score: base + home + lean + fancy + seen, why: [T("mind." + why), home && T("mind.voteHome"), lean > 0.1 && T("mind.voteFriends"), seen > 0.03 && T("mind.voteViewFor"), seen < -0.03 && T("mind.voteViewAgainst")].filter(Boolean) };
    })
    .sort((a, b) => b.score - a.score);
}
const session = () => city.council?.session;
// One hears the other say how they will vote: a nudge, as strong as the trust between them and as the
// listener is open to it (the proud the least). Two short tempers who disagree end up arguing.
function sway(a, b) {
  const s = session();
  if (!s) return;
  const ca = opinion(a, s)[0],
    cb = opinion(b, s)[0];
  if (ca.o.key === cb.o.key) return relate(a, b, 0.1, "agree");
  if (a.traits.patience < 0.3 && b.traits.patience < 0.3 && ca.score - opinion(a, s)[1].score > 0.2) {
    relate(a, b, -0.6, "argued");
    relate(b, a, -0.6, "argued");
    bubble(a, ICON.ALERT, 1.5);
    bubble(b, ICON.ALERT, 1.5);
    say(b, "argue", { what: workName(ca.o) }, true, 1.2);
    remember(b, T("told.argued", { who: a.name, what: workName(ca.o) }));
    return;
  }
  b.leaning ||= {};
  b.leaning[ca.o.key] = (b.leaning[ca.o.key] || 0) + 0.14 * trust(b, a.id) * (1.2 - b.traits.pride);
  if (opinion(b, s)[0].o.key !== cb.o.key) remember(b, T("told.swayed", { who: a.name, what: workName(ca.o) }));
}
// A convinced and sociable person goes to talk a friend round before the vote.
function persuade(p, q) {
  go(p, q.x + 0.7, q.y - 0.5, "persuade", { who: q.name }, (p) => {
    if (dist(p, q) > 3 || q.inside) return;
    const s = session(),
      mine = s && opinion(p, s)[0];
    const backing = aimOf(p, "work");
    if (backing) backing.spoke = true;
    sway(p, q);
    sway(p, q);
    talk(p, q, mine && { teller: p, key: "vote", vars: { what: workName(mine.o) }, view: true });
  }, { loose: true, near: 2, check: () => !q.inside && !!session() });
}
// At the hour of the vote, those who care enough come to the square and stand with their choice.
function goVote(p, choice) {
  const s = session();
  go(p, 69 + (r() - 0.5) * 16, 26 + (r() - 0.5) * 10, "vote", { what: workName(choice.o) }, (p) => {
    if (!session() || session().id !== s.id) return;
    p.ballot = { sid: s.id, key: choice.o.key, n: s.options.indexOf(choice.o) };
    stay(p, 40, null, null, { kind: "idle", face: [69, 34] });
  }, { loose: true, near: 4 });
}
export function onSession(s) {
  for (const p of people) (p.leaning = {}), (p.ballot = null), formViews(p, s);
}
// A work finished before their eyes moves their view of that sort of work a little, by whether it serves them.
function seenDone(p, s) {
  const serves = like(p, s.job)[0];
  swayView(p, "work:" + s.job, serves > 0.4 ? 0.05 : serves < 0.15 ? -0.05 : 0);
}
// Faced with the question, each forms a view of the works from their own scores, once per session: the kind they
// lean to most gains a little, by how much it stands out, and the one they like least loses a little.
function formViews(p, s) {
  if (p.viewedSid === s.id || ["seller", "preacher", "crier", "marques"].includes(p.role)) return;
  p.viewedSid = s.id;
  const ops = opinion(p, s);
  if (ops.length < 2) return;
  const [top, next, last, before] = [ops[0], ops[1], ops.at(-1), ops.at(-2)];
  swayView(p, "work:" + top.o.kind, Math.min(0.2, 0.4 * (top.score - next.score)));
  swayView(p, "work:" + last.o.kind, -Math.min(0.15, 0.4 * (before.score - last.score)));
}
export function ballots(s) {
  const out = {};
  for (const p of people) if (p.ballot?.sid === s.id) out[p.ballot.key] = (out[p.ballot.key] || 0) + 1;
  return out;
}
export function voted(s, win) {
  for (const p of people) {
    if (p.ballot?.sid !== s.id) continue;
    if (p.ballot.key === win.key) (p.proud = Math.min(1, (p.proud || 0) + 0.25)), (p.proudWhy = { k: "vote", what: workName(win) }), remember(p, T("told.voteWon", { what: workName(win) })), feel(p, { kind: "voteWon" }), bubble(p, ICON.HAT, 2);
    else (p.anger = Math.min(1, p.anger + 0.05)), feel(p, { kind: "voteLost" }), remember(p, T("told.voteLost", { what: workName(win) }));
    p.ballot = { ...p.ballot, done: true };
  }
  // those who had set their mind on the winner now want to see it built (the others find out when they think it over)
  for (const p of people) for (const a of p.aims || []) if (a.kind === "work" && a.key === win.key) a.won = true;
}
export function vetoed(result) {
  for (const p of people)
    if (p.ballot?.sid === result.id && p.ballot.key === result.winner.key) (p.anger = Math.min(1, p.anger + 0.2)), remember(p, T("told.vetoed", { what: workName(result.winner) }));
  for (const p of people) for (const a of [...(p.aims || [])]) if (a.kind === "work" && a.key === result.winner.key) endAim(p, a, a.spoke ? false : null, ofCity);
}
// A public work is up: whoever had set their mind on seeing one of the kind has seen it.
function workFinished(s) {
  for (const p of people) for (const a of [...(p.aims || [])]) if (a.kind === "work" && a.work === s.job) endAim(p, a, true, ofCity);
}

// ---- the works around them ----
// What a run brings that nobody planned for: works on a house that stands, a public work going up.
// The people of the house move out to a friend's; the neighbours lose patience with the dust and say so
// at the notice board; passers-by stop to watch; men without a trade ask to be taken on; a shop under
// scaffolding is found shut; and a house done up makes the street want the same. The petitions reach the
// governor with the day's summary, and what he orders next brings works of its own.
const homeOwner = new Map(); // a home's door → the building it opens into
const homeBid = (p) => p.home && homeOwner.get(p.home[0] + "," + p.home[1]);
const NEIGHBOURS = new Set(["resident", "merchant"]);
const lookKey = (l) => (l?.raised ? "storey" : l?.tiles ? "tiles" : "paint");
let busy = [], // sites being worked right now
  wanted = 0, // sites ready for work that nobody is working
  surveyT = 0,
  hiring = 0; // the yard takes one man on at a time
function surveyWorks(dt) {
  if ((surveyT -= dt) > 0) return;
  surveyT = 1;
  busy = city.sites.filter((s) => !s.done && s.workers > 0);
  wanted = city.sites.filter((s) => !s.done && !s.workers && (!s.b || s.b.shown) && E.ready(s)).length;
  city.crowding = Math.round((people.filter((p) => p.home).length / Math.max(1, homes.length)) * 10) / 10;
  // a petition nobody has added to for a day loses half its weight; the governor's answer clears it
  for (const pt of Object.values(city.petitions || {}))
    if (clock.t - pt.t > DAY) (pt.dust = Math.floor(pt.dust / 2)), (pt.renovate = Math.floor(pt.renovate / 2)), (pt.t = clock.t);
}

// A renovation begins: whoever lives in the house moves out until it is done.
export function moveOut(s) {
  if (!s.b) return;
  s.b.works = true;
  const out = people.filter((p) => homeBid(p) === s.bid && !p.displaced && p.role !== "crier" && p.role !== "marques");
  for (const p of out) {
    // the closest friend whose own house is not under works takes them in; failing that, the Paço
    let host = null,
      best = 0;
    for (const [id, o] of p.rel) {
      if (o.n <= best) continue;
      const q = people.find((x) => x.id === id);
      if (q && q !== p && q.name !== p.name && q.home && !q.displaced && homeBid(q) !== s.bid) (host = q), (best = o.n);
    }
    p.displaced = { bid: s.bid, home: p.home, host: host?.id ?? null };
    p.home = host ? host.home : [PACO.x, PACO.y];
    learn(p, "reno:" + s.bid, "on");
    if (host) {
      relate(p, host, 1, "tookIn");
      relate(host, p, 0.5, "tookIn", { gave: true });
      remember(p, T("told.movedOut", { host: host.name }));
      remember(host, T("told.hosting", { who: p.name }));
    } else remember(p, T("told.movedOutPaco"));
    if (p.inside || p.carry || !NEIGHBOURS.has(p.role)) continue;
    // out and about: back to the house for their things, then to where they will sleep
    drop(p);
    interrupt(p);
    commit(p, "packUp");
    go(p, ...p.displaced.home, "packUp", {}, (p) =>
      stay(p, 2.5, null, null, {
        icon: ICON.ALERT,
        face: [s.x, s.y],
        end: (p) => {
          p.bag = { load: "bundle", until: clock.t + 90 };
          go(p, ...p.home, host ? "moveIn" : "moveInPaco", { host: host?.name }, (p) => stay(p, 3, null, null, { icon: host ? ICON.HEART : undefined, kind: "idle" }), { near: 4 });
        },
      }), { near: 4 });
  }
  if (!out.length) return;
  const host = out[0].displaced.host && people.find((q) => q.id === out[0].displaced.host);
  E.note(city, "moved", T(host ? "ev.movedOut" : "ev.movedOutPaco", { who: out[0].name, n: out.length - 1, host: host?.name, district: districtName(s.district) }), { who: out.map((p) => p.id), at: [s.x, s.y] });
}
// The house is done up: its people go home and see what it has become.
function moveBack(s) {
  if (s.b) s.b.works = false;
  const look = lookKey(s.look);
  (city.renovated ||= []).unshift({ bid: s.bid, x: s.x, y: s.y, t: clock.t, look });
  city.renovated.length = Math.min(city.renovated.length, 12);
  const back = people.filter((p) => p.displaced?.bid === s.bid);
  for (const p of back) {
    const host = p.displaced.host && people.find((q) => q.id === p.displaced.host);
    p.home = p.displaced.home;
    p.displaced = null;
    learn(p, "reno:" + s.bid, look);
    remember(p, T("told.movedBack", { look: T("look." + look) }));
    if (host) relate(p, host, 0.5, "tookIn"), remember(host, T("told.guestLeft", { who: p.name }));
    if (p.inside || p.carry || !NEIGHBOURS.has(p.role) || isNight()) continue;
    drop(p);
    interrupt(p);
    commit(p, "goBack", { look: T("look." + look) });
    go(p, ...p.home, "goBack", { look: T("look." + look) }, (p) => stay(p, 4, null, null, { icon: ICON.HEART, iconT: 2, face: [s.x, s.y], kind: "idle" }), { near: 4 });
  }
  if (back.length) E.note(city, "moved", T("ev.movedBack", { who: back[0].name, look: T("look." + look), district: districtName(s.district) }), { who: back.map((p) => p.id), at: [s.x, s.y] });
}

// What the works look like from where someone stands.
function seeWorks(p) {
  for (const s of busy) {
    if (Math.abs(s.x - p.x) >= 10 || Math.abs(s.y - p.y) >= 10) continue;
    if (s.job && !s.done) learn(p, "works:" + s.id, E.phaseOf(s).name);
    if (Math.abs(s.x - p.x) < 6 && Math.abs(s.y - p.y) < 6 && NEIGHBOURS.has(p.role) && !p.carry) annoyed(p, s);
  }
  for (const h of city.renovated || [])
    if (clock.t - h.t < DAY * 2 && Math.abs(h.x - p.x) < 7 && Math.abs(h.y - p.y) < 7 && !p.know["reno:" + h.bid]) {
      learn(p, "reno:" + h.bid, h.look);
      remember(p, newsLine("reno:" + h.bid, h.look));
      envy(p, h.bid, h.look, 1);
    }
}
// Dust and hammering: the ruins being rebuilt are everyone's hope, but works on a house that stood, a
// public work, or anything by their own door try a neighbour's patience.
function annoyed(p, s) {
  const mine = p.home && Math.hypot(p.home[0] - s.x, p.home[1] - s.y) < 8;
  if (!mine && !s.job && s.state !== "renovate") return;
  p.dust = (p.dust || 0) + (mine ? 1 : 0.5) * (p.moving ? 0.5 : 1); // passing through it is less than living in it
  if (p.dust < 3 + 6 * p.traits.patience || p.dustT > clock.t || ["queue", "quarrel", "talk", "work"].includes(p.act?.kind)) return;
  p.dust = 0;
  p.dustT = clock.t + DAY * 0.5;
  p.anger = Math.min(1, p.anger + 0.12);
  drop(p);
  interrupt(p);
  const district = districtName(s.district);
  commit(p, "complain", { district });
  if (r() < 0.15 + 0.6 * p.traits.pride)
    // the proud go and say so where the governor's men will read it
    return go(p, BOARD.listen[0] + (r() - 0.5) * 4, BOARD.listen[1] - r() * 2, "complain", { district }, (p) =>
      stay(p, 3, null, null, { face: [BOARD.x, BOARD.y], icon: ICON.SCROLL, end: (p) => petition(p, s.district, "dust", T("plea.dust", { district })) }), { loose: true, near: 4 });
  stay(p, 2.5, "dust", {}, { icon: ICON.ALERT, face: [s.x, s.y], kind: "dust" });
}
// Seeing or hearing of a house done up, while their own is not: twice, and they will ask for theirs.
function envy(p, bid, look, n) {
  if (!NEIGHBOURS.has(p.role) || p.displaced || p.askedT > clock.t) return;
  const mine = homeBid(p);
  if (mine == null || mine === bid || city.renovated?.some((h) => h.bid === mine)) return;
  p.envy = (p.envy || 0) + n;
  if (p.envy < 2.4 - 1.4 * p.traits.pride) return; // the proud want theirs sooner
  p.envy = 0;
  p.askedT = clock.t + DAY * 2;
  p.wants = { district: E.districtOf(...p.home), look };
}
function askForWorks(p) {
  const w = p.wants;
  p.wants = null;
  p.wanted = w; // (asked once, the want is not over: see thinkOverAims)
  const look = T("look." + w.look);
  go(p, BOARD.listen[0] + (r() - 0.5) * 4, BOARD.listen[1] - r() * 2, "petition", { district: districtName(w.district), look }, (p) =>
    stay(p, 3, null, null, { face: [BOARD.x, BOARD.y], icon: ICON.SCROLL, end: (p) => petition(p, w.district, "renovate", T("plea.renovate", { look })) }), { loose: true, near: 4 });
}
// A petition left at the notice board: counted by district, with the last few in the people's words.
function petition(p, district, kind, line) {
  const pt = ((city.petitions ||= {})[district] ||= { dust: 0, renovate: 0, lines: [] });
  pt[kind] = (pt[kind] || 0) + 1;
  pt.t = clock.t;
  pt.lines = [`${p.name}: ${line}`, ...(pt.lines || [])].slice(0, 3);
  remember(p, T("told.petition." + kind, { district: districtName(district) }));
  E.note(city, "petition", T("ev.petition." + kind, { who: p.name, district: districtName(district) }), { who: [p.id], at: [p.x, p.y] });
}
// Passers-by stop to watch a public work going up, or the scaffolding on a house.
// The nearest public work going up, or house under scaffolding, worth stopping for.
function worksToWatch(p) {
  let s = null,
    bd = 22;
  for (const q of busy) {
    if ((!q.job && q.state !== "renovate") || q.done) continue;
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bd) (bd = d), (s = q);
  }
  return s;
}
function watchWorks(p, s) {
  p.watchT = clock.t + DAY * 0.4;
  const a = Math.atan2(p.y - s.y, p.x - s.x) + (r() - 0.5),
    d = (s.job ? 4.5 : 3) + r() * 2;
  go(p, s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, s.job ? "watch" : "watchReno", { work: s.job && T("work." + s.job) }, (p) =>
    stay(p, 8 + r() * 8, null, null, { face: [s.x, s.y], kind: "idle", end: (p) => s.job && !s.done && learn(p, "works:" + s.id, E.phaseOf(s).name) }), { loose: true, near: 3 });
}
// Someone without a trade who has seen the sites short of hands asks the master of the yard for work.
// Someone without a trade who has seen the sites short of hands may ask the master of the yard for work.
const canHire = (p) => hiring <= clock.t && wanted >= 3 && city.builders < people.length * 0.3 && (busy.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 14) || Object.keys(p.know).some((k) => k.startsWith("works:")));
function askForWork(p) {
  hiring = clock.t + 20;
  go(p, depot.door[0] + 1, depot.door[1] + (r() - 0.5) * 3, "askWork", {}, (p) =>
    stay(p, 3, null, null, {
      icon: ICON.ASK,
      face: [depot.x, depot.y],
      end: (p) => {
        if (wanted < 2) return why(p, "noJob");
        p.role = "builder";
        p.hired = true;
        city.builders = (city.builders || 0) + 1;
        for (const g of E.BUILD) learn(p, "yard:" + g, city.stock[g] >= E.UNIT);
        bubble(p, ICON.HAMMER, 2);
        why(p, "hired");
        E.note(city, "hired", T("ev.hired", { who: p.name }), { who: [p.id], at: [p.x, p.y] });
      },
    }), { loose: true, near: 4 });
}

// Having had enough, someone gives up on Lisbon and takes ship: one a day in the whole city at most, never so many
// that it falls below four in five of those it began with, and only someone with no trade or part to play, as in migrate(). They walk to the quay
// and are gone. Their door stays among the homes for whoever comes next, and whoever had an aim about them finds them
// gone when they next think it over. migrate() brings newcomers as there is room, as for anyone who has left.
const NOT_SETTLED = new Set(["crier", "marques", "leaving", "preacher", "tourist"]);
const LEAVE_FROM = [77.5, -2]; // the Cais das Colunas
function settled() {
  return people.filter((p) => !NOT_SETTLED.has(p.role));
}
function canLeave(p) {
  return p.role === "resident" && clock.t - (city.leftT ?? -Infinity) >= DAY && settled().length - 1 >= 0.8 * city.people0;
}
function leaveLisbon(p) {
  if (!canLeave(p)) return stroll(p);
  city.leftT = clock.t;
  city.counts.left = (city.counts.left || 0) + 1;
  const a = aimOf(p, "leave");
  if (a) endAim(p, a, true, ofCity);
  p.aims = [];
  p.role = "leaving";
  p.leaveTo = LEAVE_FROM;
  interrupt(p);
  drop(p);
  remember(p, T("told.emigrate"));
  E.note(city, "sailed", T("ev.leftLisbon", { who: p.name }), { who: [p.id], at: LEAVE_FROM });
  p.thinkT = 0;
}
// Said aloud, when something they had set their mind on comes to something or nothing. Not over anyone else's words.
function sayAim(p, intent) {
  if (p.inside || p.act?.kind === "talk" || p.sayNext || crying(p, speechNow())) return;
  const text = line(p, intent, {}, { year: year(), h: hour(), month: month(), near: saidNear(p), r: aloud });
  if (text) sayText(p, text);
}
const findPerson = (id) => people.find((q) => q.id === id);
const homeDone = (p, since) => {
  const mine = homeBid(p);
  return mine != null && !!city.renovated?.some((h) => h.bid === mine && h.t >= since);
};
// What of the city a mind may ask of, for psyche.js, which does not import this file.
const ofCity = { fearOf, find: findPerson, canHire, session, opinion, homeDone, say: sayAim, shareHolding: (kind) => people.filter((q) => aimOf(q, kind)).length / Math.max(1, people.length), shaking: () => !!(city.quake && shaking()), fest: () => city.fest && clock.t < city.fest.until, festival, launch: (ship) => (hooks.hulls || []).find((h) => h.name === ship && launching(h)), seeLaunch: (p, h) => festival(p, { at: [h.x + 5, h.y + 8], icon: "HAT", what: T("work.launch", { ship: h.name }) }), siteOf: (kind) => busy.find((s) => s.job === kind && !s.done), canLeave, leaveLisbon, seekFriend, seekCompany, askForWork, askForWorks, watchWorks, pray };

// ---- the step ----
const near = new Map(); // people by tile, rebuilt each frame
function around(p, rad) {
  const out = [];
  for (let gy = Math.floor(p.y - rad); gy <= Math.floor(p.y + rad); gy++)
    for (let gx = Math.floor(p.x - rad); gx <= Math.floor(p.x + rad); gx++)
      for (const q of near.get(gx * 1024 + gy) || []) if (Math.hypot(q.x - p.x, q.y - p.y) <= rad) out.push(q);
  return out;
}

let budget = 0,
  minds = 0,
  psy = 0; // whose turn it is to have their mood looked at
export function stepPeople(dt) {
  turnover(dt);
  surveyWorks(dt);
  near.clear();
  for (const p of people) {
    if (p.inside) continue;
    const k = Math.floor(p.x) * 1024 + Math.floor(p.y);
    if (!near.has(k)) near.set(k, []);
    near.get(k).push(p);
  }
  // paths worked out this step: more in a tremor, when everyone by the river needs a way out at once, and
  // more for a longer step, so that at speed people are not kept waiting for one
  budget = Math.ceil((shaking() ? 30 : 10) * Math.max(1, dt / 0.25));
  minds = 8; // second thoughts per frame
  city.queue = 0;
  city.idleNow = 0;
  let hungry = 0,
    anger = 0,
    fear = 0,
    proud = 0,
    awake = 0;
  const now = speechNow();
  // how they feel is thought over every few seconds, for as many people a step as that takes
  for (let n = Math.ceil((people.length * dt) / 5), i = 0; i < n && people.length; i++) {
    const p = people[psy++ % people.length];
    stepPsyche(p, Math.max(0, clock.t - (p.psyAt ?? clock.t)), ofCity);
    p.psyAt = clock.t;
  }
  for (const p of [...people]) {
    if (p.sayNext) speakDue(p, now);
    p.hunger = Math.min(1.2, p.hunger + (dt / DAY) * 0.36);
    p.needs += dt / DAY / 2.5;
    // carrying and building tire; a rest, a seat or a night at home restore; company is missed in between
    const k = p.act?.kind;
    const effort = p.carry ? 1.3 : k === "work" ? 1.1 : p.moving ? 0.4 : 0;
    const ease = p.inside ? 3 : k === "rest" ? 5 : k === "idle" || k === "talk" || k === "stall" ? 0.4 : 0;
    p.energy = Math.max(0, Math.min(1, p.energy + (dt / DAY) * (ease - effort)));
    if (!p.inside) p.lonely = Math.min(1, p.lonely + (dt / DAY) * (0.3 + p.traits.sociability));
    if (p.fear) (p.fear = Math.max(0, p.fear - (dt / DAY) * (sure(p, "rumour") > 0.4 ? 0.6 : 1.8))), (fear += p.fear);
    if (p.proud) (p.proud = Math.max(0, p.proud - (dt / DAY) * 0.5)), (proud += p.proud);
    if (p.bubble && (p.bubble.t -= dt) <= 0) p.bubble = null;
    if (p.inside && p.jailed) {
      if (clock.t < p.jailed) continue;
      // let out of the Paço's cells, chastened, or not
      p.jailed = null;
      remember(p, T("told.released"));
    }
    if (p.inside) {
      // out of the house again in the morning, a few at a time
      if (!isNight() && hour() < 19 && shiftedHour(p, hour()) >= 6 && r() < dt * 0.3) {
        const c = nearestFree(p.x, p.y, 3, false, true);
        if (c >= 0) {
          p.inside = false;
          p.cell = c;
          taken.add(c);
          [p.x, p.y] = cellXY(c);
          why(p, "morning");
        }
      }
      continue;
    }
    awake++;
    if (p.hunger > 0.9) hungry++, p.starving || ((p.starving = true), (p.starved = (p.starved || 0) + 1));
    else if (p.hunger < 0.5) p.starving = false;
    anger += p.anger;
    if (p.act?.kind === "queue" || p.act?.kind === "quarrel") city.queue++;
    if (p.act?.kind === "noMat") city.idleNow++;
    if ((p.seeT -= dt) <= 0) (p.seeT = 0.5), look(p), meet(p), mutter(p), thinkAloud(p), distract(p);
    step(p, dt);
  }
  city.hungry = hungry;
  city.fear = people.length ? fear / people.length : 0;
  city.pride = people.length ? proud / people.length : 0;
  if (city.thefts) city.thefts = city.thefts.filter((t) => clock.t - t.t < 90);
  city.idle = city.idleNow;
  // unrest follows the mood of the people, slowly
  // unrest follows anger in the queues more than plain hunger
  const mood = awake ? Math.max(0, (anger / awake) * 3 + (hungry / awake) * 0.6 + Math.min(0.4, city.queue / 40) - city.pride * 0.4) : 0;
  city.unrest += (Math.min(1, mood) - city.unrest) * Math.min(1, dt * 0.05);
  city.fights = city.fights.filter((f) => !f.done && clock.t - f.t < 40);
}

// The badly frightened mutter to themselves: a prayer, or what they fear. (For the watcher only: no more
// than one in a second and a half across the scene, in real time, so a fright is heard but not a din.)
let mutterAt = 0;
function mutter(p) {
  if (fearOf(p) < 0.5 || p.inside || p.act?.kind === "talk" || ["crier", "marques", "preacher"].includes(p.role)) return;
  const now = speechNow();
  if (now < mutterAt + 1.5 || (p.say && p.say.until > now - 5) || aloud() > 0.08) return;
  mutterAt = now;
  const lines = p.traits.piety > 0.6 ? ["alone", "alone3", "alone2"] : ["alone2", "alone4", "alone5", ...(p.y < INLAND ? ["alone6"] : [])];
  say(p, lines[Math.floor(aloud() * lines.length)]);
}

// Someone alone and idle may think aloud now and then, to nobody: once in a good while, never in an emergency. The
// time is the clock's, so that fast forward does not make a chatterbox of anyone; the words are only for the ear, and
// stay out of what anyone remembers.
// An earthquake, a fire not far off, or a cry of alarm close by (p themselves included).
const emergency = (p, now = speechNow()) => !!city.quake || (city.fires || []).some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 40) || around(p, ALARM_HEARD).some((q) => crying(q, now));
const ALONE = 4; // tiles
const MUTTER_GAP = (2 * DAY) / 24;
const MUTTER_CHANCE = 1 / 60; // each look (twice a second), once the gap is over
function thinkAloud(p) {
  if (clock.t < (p.mutterAt ?? 0) || aloud() >= MUTTER_CHANCE) return;
  const now = speechNow();
  const idle = p.act?.kind === "idle" || (!p.act && p.whyKey === "stroll");
  if (!idle || p.inside || p.sayNext || (p.say && p.say.until > now) || scripted(p) || p.role === "preacher") return;
  if (emergency(p, now)) return;
  if (around(p, ALONE).some((q) => q !== p)) return;
  p.mutterAt = clock.t + MUTTER_GAP;
  const text = line(p, "mutter", {}, { year: year(), h: hour(), month: month(), near: saidNear(p), r: aloud });
  if (!text) return;
  sayText(p, text);
  followed(p, null, text);
}

// Someone out for a walk, or at their ease, may turn aside to see what has caught the eye (a friend a long way off, a
// boat coming in), and then go back to what they were about: nothing here decides anything, the plan stays as it was
// and the next thing they do is weighed as ever. Not carrying, not in an emergency, not very hungry, and not twice a day.
const LOOK_FAR = 16; // tiles
function distract(p, chance) {
  if (p.inside || p.carry || scripted(p) || ["preacher", "guard", "seller", "leaving"].includes(p.role)) return false;
  // (running or caught up in something: not to be turned aside)
  if (RUNNING.has(p.whyKey) || CAUGHT_UP.has(p.whyKey)) return false;
  if (!(p.act?.kind === "idle" || p.task?.loose || (p.task && IDLE_GOALS.has(p.goal?.key)))) return false;
  const sights = () => {
    const out = [];
    for (const [id, o] of p.rel) {
      const q = o.n > 0.5 && people.find((x) => x.id === id);
      const d = q && !q.inside && dist(p, q);
      if (d > 5 && d < LOOK_FAR) out.push({ key: "distractFriend", at: [q.x, q.y], vars: { who: q.name } });
    }
    for (const sh of city.ships || []) {
      const at = sh.state === "sailing" && stand(BERTHS.find((b) => b.id === sh.berth));
      if (at && Math.hypot(at[0] - p.x, at[1] - p.y) < 3 * LOOK_FAR) out.push({ key: "distractBoat", at, vars: { ship: sh.name } });
    }
    return out;
  };
  const d = distraction(p, { r, chance, emergency: () => emergency(p), sights });
  if (!d) return false;
  drop(p);
  interrupt(p);
  const [x, y] = d.at;
  go(p, x + 0.6, y - 0.6, d.why.key, d.why.vars, (p) => stay(p, 2 + r() * 3, null, null, { kind: "idle", icon: ICON.ASK, iconT: 1.5, face: [x, y] }), { loose: true, near: 3 });
  return true;
}

// Conversations: two people at leisure who meet stop to talk, and the news passes between them.
const TALK_AGAIN = DAY / 6; // how long before the same two stop to talk again, with nothing new to tell
function meet(p) {
  // a gentleman passing a lady raises his hat; everyone bows to the minister
  if (p.moving && !p.bubble && (p.kind === "gentleman" || p.kind === "marques"))
    for (const q of around(p, 1.6)) {
      if (q === p || q.bubble) continue;
      if (p.kind === "marques") bubble(q, ICON.HAT, 1.5);
      else if (q.kind === "lady" && r() < 0.5) bubble(p, ICON.HAT, 1.2);
    }
  // food in hand and a hungry acquaintance passing: the kind offer some, unasked
  if (foodInHand(p) && p.hunger < 0.5 && !p.carry)
    for (const q of around(p, 1.8)) {
      if (q === p || q.hunger < 0.75 || q.inside || (p.rel.get(q.id)?.n || 0) < 0.3 || r() > (0.15 + 0.6 * p.traits.piety) * 0.5) continue;
      face(p, q.x, q.y);
      share(p, q);
      break;
    }
  if ((p.talkCd -= 0.5) > 0 || p.carry || p.role === "crier" || p.role === "seller") return;
  const leisure = (q) => !q.carry && (q.act ? q.act.kind === "idle" || q.act.kind === "queue" || q.act.kind === "noMat" : q.whyKey === "stroll" || q.whyKey === "home");
  if (!leisure(p)) return;
  for (const q of around(p, 1.4)) {
    if (q === p || q.talkCd > 0 || !leisure(q) || q.role === "seller") continue;
    const news = Object.entries(p.know).some(([k, v]) => !q.know[k] || q.know[k].t < v.t - 5) || Object.entries(q.know).some(([k, v]) => !p.know[k] || p.know[k].t < v.t - 5);
    const friends = (p.rel.get(q.id)?.n || 0) > 0;
    if (!news && !friends && r() > 0.04 + 0.16 * p.traits.sociability) continue;
    if (!news && p.lastTalk?.with === q.id && clock.t - p.lastTalk.t < TALK_AGAIN) continue; // (they have only just said goodbye)
    if ((p.rel.get(q.id)?.n || 0) < -1 && !aimOf(p, "peace", q.id)) continue; // they do not talk to someone they quarrelled with, unless they mean to make it up
    return talk(p, q);
  }
}
// Fixed parts in the city's play: they keep to their script, and what passes between them and anyone else is only news.
const scripted = (p) => p.role === "crier" || p.role === "marques";
const crying = (p, now) => p.say?.emergency && p.say.until > now;
// Something pressing: work with a site waiting, real hunger, a load, or being expected home.
const hurried = (p) => !!p.carry || p.hunger > 0.8 || p.goal?.key === "eat" || (p.goal?.key === "work" && p.act?.kind !== "idle") || (p.whyKey === "home" && (hour() >= 18 || hour() < 6));
// News they both have already, lately come by: now and then one of them tells it all the same.
function sharedNews(p, q) {
  let best = null;
  for (const [k, kv] of Object.entries(p.know)) {
    const qv = q.know[k];
    if (!qv || clock.t - kv.t > 60 || clock.t - qv.t > 60 || JSON.stringify(qv.v) !== JSON.stringify(kv.v)) continue;
    const n = sayNews(k, kv.v, p);
    if (n.key && n.rank > 2 && (!best || n.rank < best.rank)) best = n;
  }
  return best && { teller: p, key: best.key, vars: best.vars, rank: best.rank, heard: "known" };
}
// What they think of the question before the council, for the talk.
function viewOf(p) {
  const s = session(),
    o = s && opinion(p, s)[0];
  return o && { key: o.o.key, what: workName(o.o), kind: o.o.kind };
}
// What someone could ask a friend along to see just now: a launch or a feast, or a public work going up near them.
const LAUNCH_OVER = DAY * 0.05; // (as long as life.js keeps the feast up after the slide)
const launching = (h) => !!h.launchAt && clock.t < h.launchAt + LAUNCH_OVER;
function whatIsOn(p) {
  const h = (hooks.hulls || []).filter(launching).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (h) return { kind: "launch", ship: h.name, place: [h.x + 5, h.y + 8], name: T("work.launch", { ship: h.name }) };
  const f = city.fest;
  if (f && clock.t < f.until) return { kind: "fest", place: f.at, name: f.what };
  const s = worksToWatch(p);
  return s?.job ? { kind: "work", job: s.job, place: [s.x, s.y], name: T("place.works", { work: T("work." + s.job) }) } : null;
}
function talkWith(p, news) {
  const dear = ["grain", "fish"].find((g) => (city.price[g] || 1) > 1.4);
  return { h: hour(), year: year(), month: month(), fearOf, rng: r, aloud, session: session() ? viewOf : null, news, speed: anim.speed, near: saidNear(p), dear: dear && resName(dear), edict: (x) => !!city.decree && (knows(x, "decree") || 0) >= city.decree.id, hurried, relate, feel, invitable: whatIsOn };
}
// Two people talk: the news passes between them, and then whatever each has to say, a turn at a time. Whoever has
// come to say something in particular (`opening`) says that first.
function talk(p, q, opening = null) {
  for (const a of [p, q]) a.sayNext = null; // whatever they were saying to someone else stays unsaid
  const told = [];
  exchange(p, q, (n) => told.push(n));
  const now = speechNow();
  let result = null,
    ctx = null;
  // (no time for talk if a cry of alarm has gone up, or one of them has just raised it)
  if (scripted(p) || scripted(q)) for (const n of told) say(n.teller, n.key, n.vars);
  else if (!crying(p, now) && !crying(q, now)) {
    told.sort((a, b) => a.rank - b.rank);
    if (!told.length && !opening && r() < 0.25) {
      const old = sharedNews(p, q);
      if (old) told.push(old);
    }
    const [news, also] = opening ? [opening, ...told] : told;
    ctx = talkWith(p, news ? { ...news, also: also && also.teller !== news.teller ? also : null } : null);
    result = converse(p, q, ctx);
  }
  const speed = anim.speed;
  for (const [a, b] of [[p, q], [q, p]]) {
    drop(a);
    const prev = a.act;
    interrupt(a);
    stay(a, result ? talkTime(result.turns.length, speed) : 3.5, "talk", { who: b.name }, {
      icon: ICON.TALK,
      iconT: 2.5,
      face: [b.x, b.y],
      kind: "talk",
      anim: "talk",
      end: (a) => {
        if (a === p) sway(p, q), sway(q, p);
        if (prev?.kind === "queue" && a.waitedAt) {
          const s = shops.find((q) => q.key === a.waitedAt);
          if (s && isOpen(s)) queue(a, s, "food", null, 15);
        }
      },
    });
    a.act.with = b;
    a.talkCd = 14 + r() * 24 * (1.2 - a.traits.sociability); // the sociable stop to talk more often
    a.lonely = Math.max(0, a.lonely - 0.45);
    a.lastTalk = { with: b.id, t: clock.t };
  }
  if (!result) {
    relate(p, q, 0.2, "talk");
    relate(q, p, 0.2, "talk");
    return;
  }
  applyTalk(result, ctx);
  for (const e of result.effects) if (e.aim && e.on === p) city.counts[e.aim.forgiven ? "forgiven" : "refusedPeace"] = (city.counts[e.aim.forgiven ? "forgiven" : "refusedPeace"] || 0) + 1;
  for (const t of result.turns) sayText(t.who, t.text, false, t.after / pace(speed), t.who === p ? q : p);
}

function step(p, dt) {
  if (p.follow) return follow(p, dt);
  if (p.act) {
    const a = p.act;
    p.moving = false;
    if (a.face) face(p, ...a.face);
    a.t -= dt;
    // waiting in a queue or standing about, news can still change their mind
    if (p.rethink && p.goal && minds > 0 && (a.kind === "queue" || a.kind === "idle")) {
      minds--;
      rethink(p);
      if (p.act !== a) return;
    }
    const keep = a.tick ? a.tick(p, dt) !== false : true;
    if (p.act !== a) return; // the tick started something else
    if (!keep || a.t <= 0) {
      p.act = null;
      if (keep) a.end?.(p);
      else a.cancel?.(p);
    }
    return;
  }
  if (!p.task) {
    if ((p.thinkT -= dt) > 0) return;
    p.thinkT = 0.3 + r() * 0.6;
    decide(p);
    if (!p.task && !p.act) p.thinkT = 1 + r() * 2;
    return;
  }
  // on the way: news that bears on the plan, or now and then for a plan that was only idling
  if (p.goal && !p.carry) {
    if (!p.rethink && (p.rethinkT -= dt) <= 0 && IDLE_GOALS.has(p.goal.key)) p.rethink = true;
    if (p.rethink && minds > 0) {
      minds--;
      rethink(p);
      if (!p.task) return;
    }
  }
  if (p.needPath) {
    if (budget <= 0) return;
    budget--;
    p.needPath = false;
    const t = p.task;
    const to = nearestFree(t.x, t.y, t.near, t.loose, true);
    taken.delete(p.cell);
    p.path = to < 0 ? null : path(cellAt(p.x, p.y), to);
    if (!p.path) {
      taken.add(p.cell);
      p.task = null;
      p.thinkT = 1 + r() * 2;
      // no way from where they stand: out to open ground first, then to wherever they were going
      if (!reachable(cellAt(p.x, p.y))) stepOut(p);
      return;
    }
    taken.add((p.cell = to));
    p.checkT = 0.6;
  }
  if ((p.checkT -= dt) <= 0) {
    p.checkT = 0.6;
    if (p.task.check && !p.task.check(p)) {
      drop(p);
      p.thinkT = 0.2;
      return;
    }
  }
  if (!p.path.length) return arrive(p);
  moveAlong(p, dt);
}

function arrive(p) {
  const t = p.task;
  p.task = null;
  p.path = null;
  p.moving = false;
  t?.arrive?.(p);
}

function moveAlong(p, dt) {
  const [tx, ty] = cellXY(p.path[0]);
  const gx = tx + p.jx,
    gy = ty + p.jy;
  const dx = gx - p.x,
    dy = gy - p.y;
  // running from the river, at two and a half times a walk (less with a load)
  const run = running(p) ? (p.carry ? 1.8 : 2.5) : 1;
  const s = p.speed * dt * run * (p.carry && p.carry.res === "timber" && !p.helped ? 0.8 : 1) * (injured(p) ? 0.55 : 1);
  // the ground covered this step, from cell to cell along the path (at speed one step may pass several)
  let left = s;
  while (left > 0 && p.path.length) {
    const [cx, cy] = cellXY(p.path[0]);
    const tx = cx + p.jx,
      ty = cy + p.jy,
      ex = tx - p.x,
      ey = ty - p.y,
      e = Math.hypot(ex, ey);
    if (e <= left) {
      p.x = tx;
      p.y = ty;
      p.path.shift();
      left -= e;
      p.walked += e;
    } else {
      p.x += (ex / e) * left;
      p.y += (ey / e) * left;
      p.walked += left;
      left = 0;
    }
  }
  p.moving = true;
  // step aside from anyone closer than half a tile: to the side, never back the way they came (pushed
  // back harder than they walk, someone coming up behind a person standing in the way would stand there
  // for good)
  const dd = Math.hypot(dx, dy) || 1,
    fx = dx / dd,
    fy = dy / dd;
  for (const q of around(p, 0.5)) {
    if (q === p || q.follow === p || p.follow === q) continue;
    const ox = p.x - q.x,
      oy = p.y - q.y,
      o = Math.hypot(ox, oy);
    if (o < 1e-6) continue;
    let px = (ox / o) * (0.5 - o) * dt * 2,
      py = (oy / o) * (0.5 - o) * dt * 2;
    const back = px * fx + py * fy;
    if (back < 0) (px -= back * fx), (py -= back * fy);
    const nx = p.x + px,
      ny = p.y + py;
    if (walk[cellAt(nx, ny)]) (p.walked += Math.hypot(nx - p.x, ny - p.y)), (p.x = nx), (p.y = ny);
  }
  // which way they face: along the path a cell ahead (not the small sideways offset of each step), and
  // only once the new way has held for a moment, so nobody flickers about on a zig-zag
  const next = p.path?.[1] ?? p.path?.[0];
  if (next != null) {
    const [ax, ay] = cellXY(next);
    turn(p, ax - p.x, ay - p.y, dt);
  } else turn(p, dx, dy, dt);
}
function turn(p, dx, dy, dt) {
  const vx = dx + dy,
    vy = dx - dy;
  const view = Math.abs(vy) > 0.15 ? (vy > 0 ? 0 : 1) : p.view,
    flip = Math.abs(vx) > 0.15 ? vx < 0 : p.flip;
  if (view === p.view && flip === p.flip) return void (p.turnT = 0);
  p.turnT = (p.turnT || 0) + dt;
  // a real turn about (both ways at once) is made at once; a wobble has to last to count
  if (p.turnT > 0.15 || (view !== p.view && flip !== p.flip)) (p.view = view), (p.flip = flip), (p.turnT = 0);
}
function orient(p, dx, dy) {
  // screen direction picks the view and the mirror
  const vx = dx + dy,
    vy = dx - dy;
  if (Math.abs(vy) > 0.05) p.view = vy > 0 ? 0 : 1;
  if (Math.abs(vx) > 0.05) p.flip = vx < 0;
}
function face(p, x, y) {
  orient(p, (x - p.x) * 0.2, (y - p.y) * 0.2);
}

// The helper walks a step behind the builder he is helping, until the beam is down.
function follow(p, dt) {
  const q = p.follow;
  if (!q.carry || q.carry.res !== "timber" || q.inside || !people.includes(q)) {
    p.follow = null;
    p.carry = null;
    q.helped = false;
    taken.delete(p.cell);
    p.cell = cellAt(p.x, p.y);
    taken.add(p.cell);
    return;
  }
  q.helped = true;
  // stand at the far end of the beam, behind the leader along his heading
  const hx = q.x - (q.flip ? -1 : 1) * 0.55,
    hy = q.y + (q.view ? -1 : 1) * 0.35;
  const dx = hx - p.x,
    dy = hy - p.y,
    d = Math.hypot(dx, dy);
  const s = Math.min(d, (q.speed + 0.15) * dt);
  if (d > 0.02) (p.x += (dx / d) * s), (p.y += (dy / d) * s), orient(p, q.x - p.x, q.y - p.y);
  p.walked += s;
  p.moving = q.moving;
}

// ---- drawing ----
export function personDrawables() {
  const out = [];
  for (const p of people) {
    if (p.inside) continue;
    const [sx, sy] = toScreen(p.x, p.y);
    const f = frameOf(p);
    out.push({
      canvas: stripOf(p),
      src: f * FW,
      flip: p.flip,
      sx: Math.round(sx) - FW / 2,
      sy: Math.round(sy) - (FH - 2),
      w: FW,
      h: FH,
      rect: [p.x, p.y, p.x, p.y],
      shadow: [Math.round(sx), Math.round(sy), 9],
      person: p,
    });
    if (!anim.fast) out.push(...personFx(p, sx, sy, anim.t, p.moving && running(p), 140 + (p.id % 5) * 15));
  }
  return out;
}

// Draw someone at three times their size into a small canvas (for the inspector).
export function portrait(p, cv) {
  const g = cv.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, cv.width, cv.height);
  const f = frameOf(p);
  g.save();
  if (p.flip) g.translate(cv.width, 0), g.scale(-1, 1);
  g.drawImage(stripOf(p), f * FW, 0, FW, FH, 0, 0, FW * 3, FH * 3);
  g.restore();
}
export let selected = null;
export function select(p) {
  selected = p;
}
// The person under a screen point (in map pixels), front-most first.
export function personAt(mx, my) {
  let best = null,
    bd = Infinity;
  for (const p of people) {
    if (p.inside) continue;
    const [sx, sy] = toScreen(p.x, p.y);
    if (mx < sx - FW / 2 - 2 || mx > sx + FW / 2 + 2 || my < sy - FH || my > sy + 3) continue;
    const d = Math.abs(mx - sx) + Math.abs(my - (sy - FH / 2)) * 0.5 - (p.x - p.y) * 0.01;
    if (d < bd) (bd = d), (best = p);
  }
  return best;
}

// Someone worth following just now, for a watcher who does not know whom to click: whoever has just been
// sent to an empty stall on someone's word, has just changed their mind, is acting on what they were told
// (the longer the chain, the better), or is caught up in what is happening; not the same few again.
const CAUGHT_UP = new Set(["fetchWater", "throwWater", "fireGuard", "fleeFire", "chase", "snatch", "runAway", "robbed", "flee", "helpFriend", "ledToChurch", "toFriars", "hurt", "vote", "persuade", "listenPreacher", "silence", "guardFight", "angry", "askFriend", "complain", "petition", "arrested"]);
const pickedLately = [];
const OPEN_GROUND = new Set([M.SQUARE, M.QUAY, M.YARD, M.SLIP, M.PIER, M.STEPS, M.BEACH, M.GRASS, M.GRAVEL]);
export function interesting() {
  let best = null,
    bs = 0,
    why = "busy";
  const now = speechNow();
  for (const p of people) {
    if (p.inside || ["crier", "marques", "leaving"].includes(p.role) || pickedLately.includes(p.id)) continue;
    const fresh = p.mind && clock.t - p.mind.t < 45,
      o = fresh && p.mind.opts?.[0];
    let s = 0,
      w = "";
    if (p.misledT > clock.t - 60) (s = 14), (w = "misled"); // (the rarest, and always first)
    else if (fresh && p.mind.changed) (s = 8), (w = "changed");
    else if (o?.keys?.some((k) => p.know[k]?.from)) (s = 5 + Math.max(...o.keys.map((k) => p.know[k]?.chain?.length || 0))), (w = "heard");
    else if (CAUGHT_UP.has(p.whyKey)) (s = 4), (w = "event");
    else if (p.say && p.say.from <= now && p.say.until > now) (s = 2), (w = "talking");
    if (!s) continue;
    // on open ground they can be seen; in a street of the Baixa the houses stand in front of them
    if (OPEN_GROUND.has(matAt(p.x, p.y))) s += 1.5;
    s += aloud() * 0.8; // (for the watcher only: no draw on the run's seed)
    if (s > bs) (bs = s), (best = p), (why = w);
  }
  // nobody stands out (or nobody has decided anything yet): anyone out and about
  if (!best) {
    const out = people.filter((p) => !p.inside && !["crier", "marques", "leaving"].includes(p.role) && !pickedLately.includes(p.id));
    best = out[Math.floor(aloud() * out.length)] || null;
  }
  if (!best) return null;
  pickedLately.push(best.id);
  if (pickedLately.length > 10) pickedLately.shift();
  return { p: best, why };
}

export function ageOf(p) {
  return Math.floor(year()) - p.born;
}
export { why as setWhy, remember, exchange, learn, newsLine };
// the workings of a mind, for the tests and for poking at from the console
export const mind = { stroll, distract, decide, chooseSite, siteLean, workAt, thinkAloud, thinkOver: (p, dt = 6) => stepPsyche(p, dt, ofCity), relate, survey: () => ((surveyT = 0), surveyWorks(0)), voted, vetoed, workFinished, canLeave, leaveLisbon, drop, remove, judge, opinion, sway, ballots, weigh, deliberate, rethink, sure, trust, bestFood, homeBid, moveBack, petition, envy, share, steal, arrest, takeToChurch, misled, talk, say, sayText, speakDue, saidNear, lately, meet, stepPeople, select, talkWith, exchangeFor: exchange, hurried, migrate, fadeRelations, forgetNews, RATE };
