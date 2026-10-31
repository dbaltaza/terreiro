// The Casa dos Vinte e Quatro: the guilds' council of Lisbon. Every few days it puts two or three works
// before the people (what the city needs and what it could afford), they argue it out among themselves
// for a day, and on the day those who come to the square vote. The governor then sanctions the choice, or
// vetoes it. What the city becomes is the sum of these choices, and so of its people's tempers and
// memories: a run with a hungry first month may vote a granary where another votes a theatre.
// Everything here depends on the run's seed and on what has happened; replaying a seed without Claude
// replays the city.
import { rng } from "./iso.js";
import { seeded } from "./run.js";
import { clock, DAY, hour } from "./time.js";
import * as E from "./economy.js";
import { T, workName, districtName } from "./text.js";
import { possibleWorks, looksOf, RENEW, districtRect, renewable } from "./works.js";
import { buildings } from "./world.js";

const r = rng(seeded(24));
let city = null,
  hooks = {};
export function initCouncil(c, h) {
  city = c;
  hooks = h;
  city.council ||= { next: DAY * 0.08, history: [], session: null, id: 0 }; // the first sitting on the first morning
}

// How much the city seems to need each kind of work, from its ledger (the people weigh it their own way).
function need(kind, sum) {
  const hungry = sum.hungry / Math.max(1, sum.people || 170);
  return (
    {
      granary: 0.4 + hungry * 3,
      hospital: 0.2 + (city.hurtCount || 0) * 0.15,
      theatre: 0.2 + (city.prestige || 0) / 100,
      garden: 0.2 + (city.prestige || 0) / 120,
      convent: 0.25,
      statue: 0.3,
      statueSaint: 0.3,
      statueCommerce: 0.3,
      arch: 0.35,
      columns: 0.15,
      fountain: 0.3,
      lamps: 0.25,
      market: 0.3 + hungry,
      renewPaint: 0.25,
      renewTiles: 0.25,
      renewStorey: 0.2,
      seawall: 0.15 + (city.waves || 0) * 0.45,
      pave: 0.25 + (city.prestige || 0) / 150,
      engineShop: 0.25 + (city.launches || 0) * 0.04,
      foundry: 0.25 + (city.launches || 0) * 0.03,
      gantry: 0.25 + (city.prestige || 0) / 200,
      riverfront: 0.3 + (city.prestige || 0) / 150,
      pumps: 0.15 + (city.firesSeen || 0) * 0.2,
      poorhouse: 0.2 + hungry * 1.5 + (city.theftsAll || 0) * 0.08,
      school: 0.15 + (city.prestige || 0) / 160,
      arcadeMarket: 0.3 + Math.min(0.5, (city.fights || []).length * 0.05) + hungry * 0.5,
    }[kind] ?? (kind.startsWith("fate") ? 1 : 0.2)
  );
}

export function stepCouncil() {
  if (!city) return;
  const c = city.council;
  const h = hour();
  if (c.session) {
    if (clock.t >= c.session.voteAt && h >= 10 && h < 18) tally();
    return;
  }
  if (clock.t < c.next || h < 9 || h > 16) return;
  propose();
}

// Two or three works put before the people: the square's own future when the city has the standing for
// it, else the likeliest of what can be built, one of each kind.
// The districts whose houses are wearing: the share of their houses gone shabby with the years.
function wornShares() {
  const out = {};
  for (const b of buildings) {
    if (!renewable(b)) continue;
    const d = E.districtOf(b.x, b.y);
    const o = (out[d] ||= { n: 0, worn: 0 });
    o.n++;
    if (b.worn) o.worn++;
  }
  return Object.fromEntries(Object.entries(out).map(([d, o]) => [d, o.worn / Math.max(1, o.n)]));
}
// Doing up a district's worn houses, as the fashion of the day has it: a work that is never done once
// and for all, for the houses go on wearing.
function renewals(sum) {
  const yr = 1765 + (4 + clock.t / DAY) / 12;
  const crowded = (hooks.people?.().length || 0) > (hooks.room?.() || Infinity) * 0.95;
  return Object.entries(wornShares())
    .filter(([d, share]) => share > 0.18 || (crowded && d === "baixa"))
    .flatMap(([d, share]) => {
      const r0 = districtRect(d),
        at = [(r0[0] + r0[2]) / 2, (r0[1] + Math.max(r0[1], 3) + r0[3]) / 2];
      return looksOf(yr).map((look) => ({ kind: RENEW[look], district: d, at, key: `${RENEW[look]}:${d}:${Math.floor(yr)}`, worn: share, crowded }));
    })
    .sort((a, b) => b.worn - a.worn); // the most worn district first
}
function propose() {
  const c = city.council;
  const sum = E.summary(city, { people: hooks.people?.().length });
  // a work the governor vetoed is not put again for a few days
  const all = [...possibleWorks(city), ...renewals(sum)].filter((w) => !(c.vetoed?.[w.kind] > clock.t) && !(w.kind.startsWith("renew") && (city.campaign || city.campaignQueue?.length)));
  const fates = all.filter((w) => w.kind.startsWith("fate"));
  let options;
  if (fates.length >= 2) options = fates.slice(0, 3);
  else {
    const kinds = new Map();
    for (const w of all) if (!w.kind.startsWith("fate") && !kinds.has(w.kind)) kinds.set(w.kind, w);
    options = [...kinds.values()]
      .map((w) => ({ w, s: (need(w.kind, sum) + (w.worn || 0) * 1.4 + (w.kind === "renewStorey" && w.crowded ? 0.6 : 0)) * (0.6 + r() * 0.8) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 3)
      .map((o) => o.w);
  }
  if (options.length < 2) return void (c.next = clock.t + DAY);
  c.id++; // (the first vote is the same afternoon, the others the next day)
  c.session = { id: c.id, options: options.map(({ kind, district, at, key }) => ({ kind, district, at, key })), voteAt: clock.t + DAY * (c.id === 1 ? 0.3 : 0.7), great: fates.length >= 2 };
  const what = c.session.options.map((o) => workName(o)).join(T("ui.or"));
  const text = T(c.session.great ? "ev.councilGreat" : "ev.council", { what, when: T(c.id === 1 ? "ui.thisAfternoon" : "ui.tomorrow") });
  E.note(city, "vote", text, { at: [69, 32] });
  hooks.focus?.(69, 32, 1, text);
  hooks.onSession?.(c.session);
}

// The vote: those who came to the square, by what each has come to think.
function tally() {
  const c = city.council,
    s = c.session;
  const votes = hooks.ballots?.(s) || {};
  const counts = s.options.map((o) => votes[o.key] || 0);
  const best = counts.indexOf(Math.max(...counts));
  const total = counts.reduce((a, b) => a + b, 0);
  c.session = null;
  c.next = clock.t + DAY * (2.5 + r() * 1.5);
  if (!total) {
    E.note(city, "vote", T("ev.voteNobody"));
    return;
  }
  const win = s.options[best];
  const result = { id: s.id, t: clock.t, options: s.options, counts, winner: win, sanction: null };
  c.history.unshift(result);
  c.history.length = Math.min(c.history.length, 12);
  c.pending = result;
  const text = T("ev.voted", { what: workName(win), district: districtName(win.district), tally: counts.join("–") });
  E.note(city, "vote", text, { at: [69, 32] });
  hooks.focus?.(69, 32, 1, text);
  hooks.onVoted?.(s, win);
  hooks.askGovernor?.(); // the governor is asked to sanction it at his next sitting, soon
}

// The governor's answer: by Claude in his edict, or by rule. A vetoed choice sours those who voted for it.
export function sanction(d, sum) {
  const c = city.council,
    p = c.pending;
  if (!p) return;
  c.pending = null;
  let ok = d.sanction ? d.sanction !== "veto" : true;
  if (!d.sanction) {
    // by rule: bread before ornaments, when the city is badly hungry or near riot (his own plan he never refuses)
    const luxury = ["theatre", "garden", "fatePalace", "fateGarden", "statue", "statueSaint", "statueCommerce", "columns"].includes(p.winner.kind);
    if (luxury && (sum.hungry > (sum.people || 170) * 0.3 || sum.unrest > 0.6)) ok = false;
  }
  p.sanction = ok ? "approved" : "vetoed";
  const what = workName(p.winner);
  if (ok) {
    E.note(city, "vote", T("ev.approved", { what }), { at: p.winner.at });
    hooks.build?.(p.winner);
  } else {
    E.note(city, "veto", T("ev.vetoed", { what }), { at: [69, 32] });
    (c.vetoed ||= {})[p.winner.kind] = clock.t + DAY * 4;
    city.unrest = Math.min(1, city.unrest + 0.1);
    hooks.onVeto?.(p);
  }
}
