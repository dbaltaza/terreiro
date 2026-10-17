// The governor reads the city's ledger and decides. That is Sebastião José de Carvalho e Melo, Count
// of Oeiras and from 1769 Marquis of Pombal, played by Claude through the local server when a key is set.
// Each decision is an edict for the day (what the ships should bring, prices, soldiers, alms, which
// district comes first) and may carry more: a new district to rebuild, a public work, a campaign over a
// district. Claude decides differently each run, so each run's city takes its own shape. Without a key
// the same choices are made by rules, drawing on the run's seed.
import * as E from "./economy.js";
import { sanction } from "./council.js";
import { T, LANG, gist, res as resName, districtName } from "./text.js";
import { clock, year, dayNo, hour } from "./time.js";
import { governorFor, mediumFor } from "./eras.js";
import { rng } from "./iso.js";
import { seeded } from "./run.js";
import { CAMPAIGNS, LOOKS } from "./works.js";

const rand = rng(seeded(1769));
const ASK_EVERY = 20e3; // ms: Claude is asked at most this often, however fast the run goes
let askedAt = -Infinity;

const EVERY = 90; // seconds between edicts in quiet times
const SOON = 70; // the soonest a crisis can bring the next one: time for the last to be heard and acted on
let city, onDecree, people;
let next = 18; // the first edict comes early in the first morning
let pending = false;
let offlineUntil = 0; // after the server says it has no key, ask again only now and then
export const status = { source: null, error: null, busy: false };
// A key has just been given: ask at once, instead of waiting out the pause after a refusal.
export function retryGovernor() {
  offlineUntil = 0;
  askedAt = 0;
  soon();
}
// the council has voted: the governor sits again soon, to sanction it or not
export const soon = () => (next = Math.min(next, 4));

export function initGovernor(c, ppl, cb) {
  city = c;
  people = ppl;
  onDecree = cb;
}

function crisis() {
  const fc = E.forecast(city, people.length);
  return fc.grain.stock < 4 || city.unrest > 0.45 || city.queue > 12 || (city.idle > 12 && !city.ships.length);
}

export function stepGovernor(dt) {
  if (pending) return;
  const h = hour();
  if (h < 7 || h > 18) return; // edicts are cried by day, when someone is there to hear them
  next -= dt;
  const since = clock.t - (city.decree?.at ?? -999);
  if (next <= 0 || (since > SOON && crisis() && next < EVERY - SOON)) {
    // Claude was asked a moment ago (the run is going fast): the last decision stands a little longer
    if (Date.now() >= offlineUntil && Date.now() - askedAt < ASK_EVERY) return void (next = 2);
    next = EVERY;
    issue();
  }
}

export async function issue() {
  pending = true;
  status.busy = true;
  const gov = governorFor(year());
  const medium = mediumFor(year());
  const sum = E.summary(city, { people: people.length, year: Math.floor(year()), day: dayNo() + 1 });
  let d = null;
  try {
    if (Date.now() < offlineUntil) throw new Error(status.error || "offline");
    // no key on the server: the rules decide, without asking (and without an error in the console)
    const ready = await fetch("/api/governor/status").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (ready?.ready && !ready.ready[ready.provider === "openai" ? "openai" : "anthropic"]) {
      offlineUntil = Date.now() + 5 * 60e3;
      throw new Error("no key set; the governor follows his rules");
    }
    askedAt = Date.now();
    const res = await fetch("/api/governor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ summary: sum, governor: gov.id, lang: LANG, medium }),
      // (a reply that never comes must not hold up every edict after it: the rules decide this one)
      signal: AbortSignal.timeout(45e3),
    });
    if (res.ok) {
      const j = await res.json();
      d = check(j, sum);
      if (d) (d.source = j.by === "openai" ? "openai" : "claude"), (status.error = null);
    } else {
      status.error = (await res.json().catch(() => ({}))).error || `HTTP ${res.status}`;
      if (res.status === 503 || res.status === 404) offlineUntil = Date.now() + 5 * 60e3;
    }
  } catch (e) {
    status.error = e.message;
  }
  if (!d) {
    d = E.ruleDecree(sum);
    rulePlan(sum, d);
    d.source = "rules";
    d.text = ruleText(d, gov, medium);
    d.headline = cap(T("edict.head." + medium, { gist: gist(d).split(";")[0] }));
    d.reason = ruleReason(sum);
  }
  d.governor = gov;
  d.medium = medium;
  d.id = ++city.decrees;
  d.at = clock.t;
  d.year = Math.floor(year());
  city.decree = d;
  // the council's choice, sanctioned or vetoed in this edict
  if (city.council?.pending) sanction(d, sum);
  city.ordered = {};
  city.capped = d.capped;
  status.source = d.source;
  status.busy = false;
  pending = false;
  E.note(city, "decree", T("ev.decree", { gist: gist(d) }));
  onDecree(d);
  return d;
}

// Only what the scene understands gets through: a district first that is on show, goods it knows, a
// work that can be built, a campaign in a part of the city that has the houses for it.
function check(j, sum) {
  if (!j || typeof j !== "object") return null;
  const shown = Object.keys(sum.districts);
  const priority = shown.includes(j.priority) ? j.priority : null;
  if (!priority) return null;
  const orders = (Array.isArray(j.orders) ? j.orders : [])
    .filter((o) => o && E.RES[o.res] && Number.isFinite(o.qty))
    .slice(0, 4)
    .map((o) => ({ res: o.res, qty: Math.max(E.UNIT, Math.min(160, Math.round(o.qty / E.UNIT) * E.UNIT)) }));
  const capped = (Array.isArray(j.capped) ? j.capped : []).filter((r) => E.RES[r] && E.RES[r].use !== "build");
  const works = j.works && sum.worksPossible.some((w) => w.kind === j.works.kind && w.district === j.works.district) ? { kind: j.works.kind, district: j.works.district } : null;
  const c = j.campaign;
  const campaign = !sum.campaign && c && CAMPAIGNS.includes(c.kind) && shown.includes(c.district) && (c.kind === "clear" || LOOKS.includes(c.look)) ? { kind: c.kind, district: c.district, look: c.kind === "renovate" ? c.look : undefined } : null;
  return {
    priority,
    orders,
    capped,
    guard: !!j.guard,
    alms: !!j.alms,
    works,
    campaign,
    sanction: ["approve", "veto"].includes(j.sanction) ? j.sanction : null,
    text: String(j.edict || "").slice(0, 600),
    headline: String(j.headline || "").slice(0, 140),
    reason: String(j.reason || "").slice(0, 300),
  };
}

// What a careful minister would decide besides the day's edict, by rule, with this run's chance in the
// choice: rebuild a new district once the work in hand is mostly done (or builders stand idle, or homes
// are crowded); now and then a public work when none is under way; a campaign where the people ask for
// one, or to clear the ruins of a district that has many.
export function rulePlan(sum, d) {
  const pick = (a) => a[Math.floor(rand() * a.length)];
  // a preacher stirring up the people: soldiers to the square, who will take him away
  if (sum.preacher) d.guard = true;
  // a fright or a thief: soldiers too, and bread for the frightened poor
  if (sum.fear > 0.3 || sum.thefts) (d.guard = true), (d.alms = d.alms || sum.fear > 0.3);
  // the council proposes most of the works now; the governor orders one of his own only now and then
  if (!sum.worksUnderWay.length && sum.worksPossible.length && rand() < 0.12) {
    const own = sum.worksPossible.filter((w) => !w.kind.startsWith("fate"));
    d.works = pick(own.length ? own : sum.worksPossible);
  }
  if (!sum.campaign) {
    const asked = Object.entries(sum.petitions).filter(([k, v]) => sum.districts[k] && (v.renovate || 0) >= 2).sort((a, b) => b[1].renovate - a[1].renovate)[0];
    const ruined = Object.entries(sum.districts).filter(([, v]) => v.ruins >= 6).sort((a, b) => b[1].ruins - a[1].ruins)[0];
    const standing = Object.entries(sum.districts).filter(([, v]) => v.done >= 8);
    if (asked) d.campaign = { kind: "renovate", district: asked[0], look: pick(LOOKS) };
    else if (ruined && rand() < 0.3) d.campaign = { kind: "clear", district: ruined[0] };
    // a quiet city with streets of finished houses: time to make them handsome
    else if (standing.length && sum.unrest < 0.35 && rand() < 0.25) d.campaign = { kind: "renovate", district: pick(standing)[0], look: pick(LOOKS) };
  }
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function ruleText(d, gov, medium) {
  return cap(T("edict." + (medium === "crier" ? "rule" : medium), { who: gov.title[LANG], gist: gist(d) }));
}
function ruleReason(s) {
  const low = Object.entries(s.stock)
    .filter(([, v]) => v.daysLeft < 1)
    .sort((a, b) => a[1].daysLeft - b[1].daysLeft)
    .slice(0, 3)
    .map(([r]) => resName(r));
  const parts = [];
  if (low.length) parts.push(T("edict.low", { res: low.join(", ") }));
  if (s.hungry) parts.push(T("edict.hungry", { n: s.hungry }));
  if (s.unrest > 0.2) parts.push(T("edict.unrest", { n: Math.round(s.unrest * 100) }));
  if (s.idleBuilders) parts.push(T("edict.idle", { n: s.idleBuilders }));
  const asked = (k) => Object.entries(s.petitions || {}).filter(([, v]) => v[k] >= 2).sort((a, b) => b[1][k] - a[1][k])[0];
  if (asked("dust")) parts.push(T("edict.dust", { district: districtName(asked("dust")[0]) }));
  if (asked("renovate")) parts.push(T("edict.asked", { district: districtName(asked("renovate")[0]) }));
  if (s.preacher) parts.push(T("edict.preacher"));
  if (s.fear > 0.3) parts.push(T("edict.fear"));
  if (s.fires?.length) parts.push(T("edict.fire"));
  return parts.join(" ") || T("edict.calm");
}
