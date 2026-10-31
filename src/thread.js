// The why of the person followed, drawn on the map: where they are going, what they believe about the
// places their choice rests on (and, when the world says otherwise, what is really there), and who told
// them, from where those people stand now. Everything in world coordinates; life.js draws it.
import { people, beliefAt } from "./agents.js";
import { T, stallName, res as resName } from "./text.js";
import { DAY } from "./time.js";
import { cellXY } from "./grid.js";

const hhmm = (h) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`;
// the hour something was seen or said, as the clock bar has it (what they knew when the scene opened was
// seen before it: before daybreak)
export const whenSaid = (t) => (t < 0 ? T("ui.why.early") : T("ui.why.at", { t: hhmm((((t / DAY) * 24 + 6.5) % 24 + 24) % 24) }));

// the place a belief is about, and its value, in words
function place(key) {
  const [kind, id] = key.split(":");
  if (kind === "stall") return stallName(id);
  if (kind === "ship") return T("berth." + id);
  if (kind === "yard") return `${T("ui.yard")} · ${resName(id)}`;
  if (kind === "falua") return T("ui.fishboat");
  return T("thread.fire");
}
function value(key, v) {
  if (key.startsWith("ship:")) return v ? v.name : T("ui.noShip");
  if (key.startsWith("fire:")) return T("thread.burning");
  return v ? T("ui.has") : T("ui.empty");
}
// whether the world says otherwise (a fire they know of is a fire: nothing to set right)
function differs(key, v, truth) {
  if (key.startsWith("fire:")) return false;
  if (key.startsWith("ship:")) return (v?.name ?? null) !== (truth?.name ?? null);
  return !!v !== !!truth;
}

// Who told them, then who told that one, as far as three people back; each thread from where the teller
// stands now to the one they told. Someone indoors, or gone from the city, breaks the thread there.
function tellersOf(p, b) {
  const out = [];
  const steps = b.chain || [];
  let prev = p;
  for (let i = 0; i < steps.length; i++) {
    const c = steps[i];
    // the last of them saw it: said beside their name
    if (c.saw !== undefined) {
      const last = out[out.length - 1];
      if (last?.id === c.id) last.label += T("thread.sawToo", { t: whenSaid(c.t) });
      continue;
    }
    if (out.length >= 3) break;
    const q = people.find((x) => x.id === c.id);
    const to = prev;
    prev = q && !q.inside ? q : null;
    if (!prev || !to) continue;
    out.push({ id: q.id, at: [q.x, q.y], to: [to.x, to.y], label: i ? T("thread.toldTo", { who: c.who, to: steps[i - 1].who, t: whenSaid(c.t) }) : T("thread.told", { who: c.who, t: whenSaid(c.t) }) });
  }
  return out;
}

// The walk ahead: from where they stand through each turn of the path they will walk, to its end. None
// until that path is found (a straight line would cut through the houses).
function routeOf(p) {
  if (!p.task || !p.path?.length) return null;
  const cells = p.path.map(cellXY);
  const out = [[p.x, p.y]];
  const dir = (a, b) => `${Math.sign(Math.round((b[0] - a[0]) * 100))},${Math.sign(Math.round((b[1] - a[1]) * 100))}`;
  for (let i = 0; i < cells.length - 1; i++) if (dir(i ? cells[i - 1] : out[0], cells[i]) !== dir(cells[i], cells[i + 1])) out.push(cells[i]);
  out.push(cells[cells.length - 1]);
  return out;
}

export function threadFor(p) {
  const beliefs = [],
    tellers = [];
  for (const key of p.mind?.opts?.[0]?.keys || []) {
    const b = p.know[key];
    const w = b && beliefAt(key, p);
    if (!w) continue;
    beliefs.push({
      key,
      at: w.at,
      label: place(key),
      believes: T("thread.believes", { what: value(key, b.v) }),
      truth: differs(key, b.v, w.truth) ? T("thread.inFact", { what: value(key, w.truth) }) : null,
    });
    for (const t of tellersOf(p, b)) if (!tellers.some((u) => u.id === t.id && u.to[0] === t.to[0] && u.to[1] === t.to[1])) tellers.push(t);
  }
  const route = routeOf(p);
  return { from: [p.x, p.y], to: route ? route[route.length - 1] : p.task ? [p.task.x, p.task.y] : null, route, beliefs, tellers };
}

// ---- rumours made visible ----
// What is really there, when it is not what they believe ("in fact: empty"); null when they are right, or
// when the belief has no place the map can look at (the edict, a rumour).
export function inFact(key, v, p) {
  const w = beliefAt(key, p);
  return w && differs(key, v, w.truth) ? T("thread.inFact", { what: value(key, w.truth) }) : null;
}
// the same belief: a ship by its name, yes or no by whether there is anything, the rest as it is said
function same(key, a, b) {
  if (key.startsWith("ship:")) return (a?.name ?? null) === (b?.name ?? null);
  if (typeof a === "boolean" || typeof b === "boolean" || a == null || b == null) return !!a === !!b;
  return JSON.stringify(a) === JSON.stringify(b);
}
// Who else has word of it: those who believe it as `v`, and those who heard otherwise.
export function believers(key, v) {
  const out = { same: [], other: [] };
  for (const q of people) if (q.know[key]) (same(key, q.know[key].v, v) ? out.same : out.other).push(q);
  return out;
}
// The belief shown across the city ("who else believes this"), as the person followed holds it: off
// while `key` is null.
export const rumour = { key: null, v: null, of: null };
export function showBelievers(p, key) {
  if (!p || !key || !p.know[key] || (rumour.key === key && rumour.of === p.id)) return void Object.assign(rumour, { key: null, v: null, of: null });
  Object.assign(rumour, { key, v: p.know[key].v, of: p.id });
}
