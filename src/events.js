// Things that happen to the city now and then, by this run's chance: the earth shakes again, a timber
// cage catches fire, a Jesuit preaches the end of the world on the square. This file only does what
// happens to the stones and the timber; what the people make of it (who runs, who fetches water, who
// listens, who helps a friend) is theirs to decide, in agents.js, and the governor's, in his edict.
import { rng } from "./iso.js";
import { seeded } from "./run.js";
import { clock, DAY, hour } from "./time.js";
import * as E from "./economy.js";
import { T, districtName } from "./text.js";

const r = rng(seeded(1761));
let city = null,
  hooks = {};
export function initEvents(c, h) {
  city = c;
  hooks = h;
  city.fires ||= [];
  city.nextEvent ??= clock.t + DAY * (0.3 + r() * 0.15); // the first on the first afternoon (or, a save from before it was kept, a while after it is opened)
}

export function stepEvents(dt) {
  stepFires(dt);
  if (city.wave && !city.wave.hit && clock.t > city.wave.t + city.wave.len / 2) {
    city.wave.hit = true;
    // the ships alongside lose part of what is still in their holds, the fish at the landing is lost
    for (const sh of city.ships) if (sh.state === "docked") for (const g of Object.keys(sh.cargo)) sh.cargo[g] = Math.floor(sh.cargo[g] * 0.8);
    if (city.falua?.state === "docked") city.falua.fish = 0;
    E.note(city, "quake", T(city.seawall ? "ev.waveWall" : "ev.wave"), { at: [76, 1] });
    hooks.onWave?.(city.wave.reach);
  }
  if (city.preacher && clock.t > city.preacher.until) endPreacher("left");
  if (clock.t < city.nextEvent) return;
  const h = hour();
  if (h < 8 || h > 17.5) return; // they happen by day, when there is someone to see
  city.nextEvent = clock.t + DAY * (0.7 + r() * 0.8);
  const cages = city.sites.filter((s) => s.b && !s.done && s.state === "cage" && !city.fires.some((f) => f.bid === s.bid));
  const kinds = [
    ["quake", 1],
    ["fire", cages.length ? 1.3 : 0],
    ["preacher", city.preacher ? 0 : 0.9],
  ];
  let x = r() * kinds.reduce((a, [, w]) => a + w, 0);
  const kind = kinds.find(([, w]) => (x -= w) < 0)?.[0] || "quake";
  if (kind === "quake") quake();
  else if (kind === "fire") fire(cages[Math.floor(r() * cages.length)]);
  else preacher();
}

// ---- an aftershock ----
// The ground shakes for a few seconds. Everyone feels it; a house in its timber cage, or a scaffold,
// may come down, and whoever was working on it may be hurt.
export function quake(strong = r() < 0.35) {
  city.quake = { t: clock.t, n: (city.quake?.n || 0) + 1, strong };
  const text = T(strong ? "ev.quakeStrong" : "ev.quake");
  E.note(city, "quake", text, { at: [76, 30] });
  hooks.focus?.(76, 30, 0.5, text);
  hooks.onQuake?.(strong);
  hooks.alarm?.();
  // dust goes up from every ruin
  for (const s of city.sites) if (s.b && !s.done && s.state === "ruin") for (let k = 0; k < 5; k++) (city.dust ||= []).push({ x: s.x + (r() - 0.5) * 3, y: s.y + (r() - 0.5) * 3, t: -r() * 0.8, quake: 1 });
  // a great one sends the river up over the quay, as in 1755: a few seconds later, and back again
  // (with the embankment built, it comes up to the parapet and no further)
  if (strong) (city.wave = { t: clock.t + 5, len: 26, reach: city.seawall ? 0.15 : 4.5, hit: false }), (city.waves = (city.waves || 0) + 1);
  const busy = city.sites.filter((s) => s.b && !s.done && s.workers > 0 && (s.state === "cage" || s.state === "ruin"));
  if (!busy.length || r() > 0.7) return;
  const s = busy[Math.floor(r() * busy.length)];
  // the stage in hand is lost: what was put up comes down, the goods brought for it are spoilt
  s.got = {};
  s.work = 0;
  hooks.unscaffold?.(s);
  E.note(city, "collapse", T("ev.collapse", { district: districtName(s.district) }), { at: [s.x, s.y] });
  hooks.onCollapse?.(s);
}

// ---- a fire ----
// A timber cage catches fire. It grows by itself; each bucket of water thrown on it beats it back.
// If it is not put out the cage burns down to a ruin.
export function fire(s) {
  const f = { bid: s.bid, x: s.x, y: s.y, heat: 0.45, t: clock.t, district: s.district, helpers: [] };
  city.fires.push(f);
  city.firesSeen = (city.firesSeen || 0) + 1;
  const text = T("ev.fire", { district: districtName(s.district) });
  E.note(city, "fire", text, { at: [f.x, f.y] });
  hooks.focus?.(f.x, f.y, 1.5, text);
  return f;
}
export function quench(f, p) {
  f.heat -= city.pumps ? 0.1 : 0.05; // a pump throws as much as two buckets
  if (!f.helpers.includes(p.id)) f.helpers.push(p.id);
}
function stepFires(dt) {
  for (const f of [...city.fires]) {
    f.heat = Math.min(1.2, f.heat + dt * 0.004 * (f.heat > 0.6 ? 1.5 : 1)); // it spreads faster once it has hold
    if (f.heat > 0 && f.heat < 1) continue;
    city.fires.splice(city.fires.indexOf(f), 1);
    const s = city.sites.find((q) => q.bid === f.bid && !q.done);
    if (f.heat >= 1 && s) {
      // burnt down: a ruin again, to be cleared and built all over
      s.state = "ruin";
      s.phase = 0;
      s.got = {};
      s.work = 0;
      E.setSite(s, "ruin");
      hooks.unscaffold?.(s);
      hooks.onLot?.(s);
      E.note(city, "fire", T("ev.burnt", { district: districtName(f.district) }), { at: [f.x, f.y] });
      city.prestige = Math.max(0, (city.prestige || 0) - 3);
    } else E.note(city, "fireOut", T("ev.fireOut", { district: districtName(f.district), n: f.helpers.length }), { at: [f.x, f.y], who: f.helpers.slice(0, 3) });
    hooks.onFireOut?.(f, f.heat < 1);
  }
}

// ---- a preacher ----
// A Jesuit stands by the statue's place and preaches that the earthquake was God's punishment and that
// another is coming. He stays half a day, unless the governor has him taken away.
function preacher() {
  const p = hooks.spawnPreacher?.();
  if (!p) return;
  city.preacher = { id: p.id, name: p.name, t: clock.t, until: clock.t + DAY * 0.5 };
  const text = T("ev.preacher", { who: p.name });
  E.note(city, "preacher", text, { at: [p.x, p.y], who: [p.id] });
  hooks.focus?.(p.x, p.y, 2, text);
}
export function endPreacher(how) {
  if (!city.preacher) return;
  E.note(city, "preacher", T(how === "silenced" ? "ev.silenced" : "ev.preacherGone", { who: city.preacher.name }));
  hooks.removePreacher?.(city.preacher.id, how);
  city.preacher = null;
}
