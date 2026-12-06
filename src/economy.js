// The city's ledger: what the ships bring, what the market and the works yard hold,
// what the people eat and what each building site still needs. Pure logic, no drawing.
import { buildings, buildingLots, setBuilding, AREAS, areaAt, opened } from "./world.js";
import { possibleWorks } from "./works.js";
import { hash } from "./iso.js";
import { year } from "./time.js";

// Goods for the households and goods for the rebuilding. `load` is what a porter carries on his back.
export const RES = {
  grain: { use: "food", load: "sack", base: 4, icon: 0 },
  fish: { use: "food", load: "fishbasket", base: 3, icon: 1 },
  wine: { use: "home", load: "barrel", base: 6, icon: 2 },
  oil: { use: "home", load: "barrel", base: 7, icon: 3 },
  cloth: { use: "home", load: "crate", base: 9, icon: 4 },
  timber: { use: "build", load: "plank", base: 5, icon: 5 },
  stone: { use: "build", load: "stone", base: 4, icon: 6 },
  lime: { use: "build", load: "lime", base: 3, icon: 7 },
  iron: { use: "build", load: "crate", base: 10, icon: 8 },
  tiles: { use: "build", load: "crate", base: 4, icon: 9 },
};
// The same goods change with the times: the icon shown in a bubble follows the name in text.js.
const ICON_ERA = { 1880: { oil: 27 }, 1950: { grain: 20, oil: 26, cloth: 30, lime: 28, tiles: 29 }, 2000: { grain: 31, oil: 26, cloth: 32, lime: 28, tiles: 29 } };
export const iconOf = (r) => {
  const y = year();
  const e = y >= 2000 ? 2000 : y >= 1950 ? 1950 : y >= 1880 ? 1880 : 0;
  return ICON_ERA[e]?.[r] ?? RES[r].icon;
};
export const FOOD = ["grain", "fish"];
export const HOME = ["wine", "oil", "cloth"];
export const BUILD = ["timber", "stone", "lime", "iron", "tiles"];
export const UNIT = 4; // units in one porter's load
export const HOLD = 96; // units in a merchant ship's hold

// What one building lot needs, phase by phase. Ruins are cleared and walled in stone,
// then get their timber cage (the gaiola pombalina) and finally a tiled roof.
export const PHASES = {
  ruin: [
    { name: "clear", need: {}, work: 14 },
    { name: "walls", need: { stone: 3, lime: 2 }, work: 12 },
  ],
  cage: [
    { name: "frame", need: { timber: 3, iron: 1 }, work: 12 },
    { name: "roof", need: { tiles: 2, timber: 1 }, work: 10 },
  ],
  // a finished house given a new front or a storey more, in the later years
  renovate: [
    { name: "scaffold", need: {}, work: 8 },
    { name: "facade", need: { lime: 1, tiles: 1 }, work: 10 },
  ],
};

// How a finished Pombaline house changes with the times. Deterministic per building, so a jump in time
// and a city that lived through the years end up alike.
// (blue and yellow together is the loudest front there is: one tiled house in twenty, no more)
export const TILE_KINDS = [...Array(9).fill("blue"), ...Array(5).fill("green"), ...Array(5).fill("pink"), "yellow"];
export const FRESH = ["#e8c46a", "#e7d9c2", "#e4a98f", "#f0e8d8", "#c7d3a8", "#b9cdd6", "#f2d9a0"];
const hexColor = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
// `l` is the building's first lot (all its lots share a look); `k` its id.
export function nextLook(y, k, l) {
  if (!["pombal", "eclectic"].includes(l.style) || l.state !== "done") return null;
  if (y >= 1880 && !l.raised && hash(k, 0, 41) < 0.3) return { eave: l.eave + 12, raised: true };
  if (y >= 1850 && !l.tiles && hash(k, 0, 42) < 0.45) return { tiles: TILE_KINDS[Math.floor(hash(k, 0, 44) * TILE_KINDS.length)] };
  if (y >= 1990 && !l.repainted && hash(k, 0, 43) < 0.5) return { color: hexColor(FRESH[Math.floor(hash(k, 0, 45) * FRESH.length)]), repainted: true };
  return null;
}
// A city that has lived to year y: the looks a building has had by then.
export function ageLook(y, k, l) {
  const share = (from, span) => Math.min(1, Math.max(0, (y - from) / span));
  if (!["pombal", "eclectic"].includes(l.style) || l.state !== "done") return null;
  const look = {};
  if (hash(k, 0, 42) < 0.45 * share(1850, 40)) look.tiles = TILE_KINDS[Math.floor(hash(k, 0, 44) * TILE_KINDS.length)];
  if (hash(k, 0, 41) < 0.3 * share(1880, 40)) (look.eave = l.eave + 12), (look.raised = true);
  if (hash(k, 0, 43) < 0.5 * share(1990, 25)) (look.color = hexColor(FRESH[Math.floor(hash(k, 0, 45) * FRESH.length)])), (look.repainted = true);
  return look;
}

// The city's quarters, for the governor's priorities: the districts the city is shown in, the Terreiro
// first. An edict can only put first a district that is on show.
export const DISTRICTS = AREAS.map((a) => a.id);
export const districtOf = (x, y) => areaAt(x, y)?.id ?? "terreiro";

// A site is a whole building: all its lots change together.
export function makeSite(bid, state) {
  const b = buildings[bid];
  const lots = buildingLots(b);
  const big = lots.reduce((a, l) => ((l.x1 - l.x0) * (l.y1 - l.y0) > (a.x1 - a.x0) * (a.y1 - a.y0) ? l : a), lots[0]);
  return {
    id: bid,
    bid,
    b,
    ci: b.ci,
    lots,
    lot: big,
    x: b.x,
    y: b.y,
    district: districtOf(b.x, b.y),
    state: state || b.state,
    phase: 0,
    got: {},
    work: 0,
    workers: 0,
    done: false,
  };
}

// One site per building that is still a ruin or a timber cage.
export function makeSites() {
  const sites = [];
  for (const b of buildings) {
    if ((b.state !== "ruin" && b.state !== "cage") || b.ruinUntil) continue;
    const s = makeSite(b.id);
    s.phase = hash(b.id, 0, 3) < 0.45 ? 1 : 0; // ten years into the rebuilding, many sites are part way through
    sites.push(s);
  }
  for (const s of sites) {
    const ph = PHASES[s.state][s.phase];
    for (const [r, n] of Object.entries(ph.need)) s.got[r] = Math.floor(hash(s.bid, 0, r.length) * (n + 1));
    if (hash(s.bid, 0, 9) < 0.06) for (const [r, n] of Object.entries(ph.need)) s.got[r] = n; // all there, only the work is left
  }
  return sites;
}
// The lots of a site take its state (a test site may have a single lot and no building).
export function setSite(s, state) {
  if (s.b) setBuilding(s.b, state);
  else s.lot.state = state;
}

// a site's phases: a house's by its state, a public work's its own
const phasesOf = (s) => s.phases || PHASES[s.state];
export const phaseOf = (s) => (s.done ? null : phasesOf(s)[s.phase]);
// Loads of each good the site still waits for in its current phase.
export function missing(s) {
  const ph = phaseOf(s),
    out = {};
  if (!ph) return out;
  for (const [r, n] of Object.entries(ph.need)) if ((s.got[r] || 0) < n) out[r] = n - (s.got[r] || 0);
  return out;
}
export const ready = (s) => !s.done && Object.keys(missing(s)).length === 0;

export function createCity(sites, o = {}) {
  const stock = {};
  for (const r of Object.keys(RES)) stock[r] = 0;
  // the first morning: bread for an hour or two of the market, the night's fish not in yet
  Object.assign(stock, { grain: 10, fish: 6, wine: 30, oil: 24, cloth: 16, timber: 24, stone: 32, lime: 16, iron: 12, tiles: 16 }, o.stock);
  const price = {};
  for (const [r, d] of Object.entries(RES)) price[r] = d.base;
  return {
    t: 0,
    stock,
    price,
    capped: [], // goods whose price the governor has fixed
    use: Object.fromEntries(Object.keys(RES).map((r) => [r, 0])), // units used per life-day, smoothed
    used: Object.fromEntries(Object.keys(RES).map((r) => [r, 0])), // units used since the last sample
    sites,
    ships: [],
    unrest: 0,
    hungry: 0,
    queue: 0,
    idle: 0,
    decree: null,
    decrees: 0,
    ordered: {}, // units shipped against the standing orders since the last decree
    log: [],
    built: 0,
    prestige: 10, // the city's standing: ships launched, works finished, houses done up; fires and thefts take from it
    counts: {}, // how often each kind of event has happened
  };
}

export function note(city, kind, text, extra = {}) {
  city.counts[kind] = (city.counts[kind] || 0) + 1;
  city.log.unshift({ t: city.t, kind, text, ...extra });
  if (city.log.length > 60) city.log.length = 60;
}

// Take up to n units from the stock. Returns what was taken.
export function take(city, r, n) {
  const k = Math.min(n, Math.floor(city.stock[r]));
  city.stock[r] -= k;
  city.used[r] += k;
  return k;
}
export const put = (city, r, n) => void (city.stock[r] += n);

// A porter brings one load to a site; returns true if the site wanted it.
export function deliver(s, r) {
  const m = missing(s);
  if (!m[r]) return false;
  s.got[r] = (s.got[r] || 0) + 1;
  return true;
}

// Builders add work while the phase has all it needs. Returns "cage" or "done" when the lot changes state.
export function work(city, s, dt) {
  if (!ready(s)) return null;
  s.work += dt * (s.boost || 1);
  if (s.work < phaseOf(s).work) return null;
  s.work = 0;
  s.got = {};
  s.phase++;
  if (s.phase < phasesOf(s).length) return null;
  s.phase = 0;
  if (s.state === "work") {
    // a public work is finished
    s.done = true;
    (city.worksDone ||= []).push(s.id);
    return "finished";
  }
  if (s.state === "renovate") {
    s.state = "done";
    s.done = true;
    for (const l of s.lots || [s.lot]) Object.assign(l, s.look, { worn: false });
    if (s.b) (s.b.worn = false), (s.b.builtT = city.t); // as good as new
    return "renovated";
  }
  if (s.state === "ruin") s.state = "cage";
  else (s.state = "done"), (s.done = true), city.built++, s.b && (s.b.builtT = city.t);
  setSite(s, s.state);
  return s.state;
}

// Prices drift towards what scarcity says, unless the governor has fixed them.
export function updatePrices(city, dt) {
  for (const [r, d] of Object.entries(RES)) {
    const days = city.stock[r] / Math.max(4, city.use[r]);
    const want = city.capped.includes(r) ? d.base : d.base * Math.min(3, Math.max(0.7, 1.6 - 0.35 * days));
    city.price[r] += (want - city.price[r]) * Math.min(1, dt * 0.2);
  }
}

// Once per life-day, fold the units used into a smoothed daily rate.
export function sampleUse(city) {
  for (const r of Object.keys(RES)) {
    city.use[r] = city.use[r] ? city.use[r] * 0.5 + city.used[r] * 0.5 : city.used[r];
    city.used[r] = 0;
  }
}

// Loads every unfinished site would still swallow, counting the phases after this one.
export function siteDemand(sites, district) {
  const out = Object.fromEntries(BUILD.map((r) => [r, 0]));
  for (const s of sites) {
    if (s.done || (district && s.district !== district)) continue;
    const phases = s.state === "ruin" ? [...PHASES.ruin.slice(s.phase), ...PHASES.cage] : phasesOf(s).slice(s.phase);
    phases.forEach((ph, k) => {
      for (const [r, n] of Object.entries(ph.need)) out[r] += (n - (k === 0 ? s.got[r] || 0 : 0)) * UNIT;
    });
  }
  return out;
}

// What the city will need over the next life-day, and how many days each stock lasts.
export function forecast(city, people = 0) {
  const prio = city.decree?.priority;
  const near = siteDemand(city.sites, prio);
  const all = siteDemand(city.sites);
  const out = {};
  for (const [r, d] of Object.entries(RES)) {
    let need;
    if (d.use === "food") need = Math.max(city.use[r], people * 0.35 * (r === "grain" ? 0.65 : 0.35));
    else if (d.use === "home") need = Math.max(city.use[r], people * 0.06);
    else {
      // the builders can only carry so much in a day: share what they can carry by what the sites want
      const carry = (city.builders || 60) * 1.4 * UNIT;
      const want = near[r] + all[r] * 0.15,
        wantAll = BUILD.reduce((s, g) => s + near[g] + all[g] * 0.15, 0) || 1;
      need = Math.min(all[r], Math.max(city.use[r], (carry * want) / wantAll));
    }
    const coming = city.ships.reduce((s, sh) => s + (sh.cargo[r] || 0), 0);
    out[r] = { stock: Math.floor(city.stock[r]), need: Math.round(need), hasDemand: need > 0, days: need ? city.stock[r] / need : 99, coming, price: city.price[r] };
  }
  return out;
}

// A merchant fills the hold with what the governor ordered, then with whatever sells dearest.
// `only`: the goods this ship deals in ("build" for a ship chartered for the rebuilding), or all.
export function manifest(city, rand, only) {
  const deals = (r) => only !== "build" || RES[r].use === "build";
  const cargo = {};
  let room = HOLD;
  const add = (r, n) => {
    n = Math.min(room, Math.round(n / UNIT) * UNIT);
    if (n <= 0) return;
    cargo[r] = (cargo[r] || 0) + n;
    room -= n;
  };
  // when the market is short, a merchant fills half his hold with grain and fish: that is what sells
  const short = FOOD.reduce((a, g) => a + city.stock[g], 0) < 30;
  if (short && only !== "build") for (const g of FOOD) add(g, HOLD * (0.2 + rand() * 0.1));
  // the King's works are supplied first: what they still lack comes with any ship that deals in it
  for (const s of city.sites) if (s.job && !s.done) for (const [r, n] of Object.entries(missing(s))) if (deals(r)) add(r, n * UNIT);
  const orders = city.decree?.orders || [];
  // each ship carries a share of the standing orders; what earlier ships took counts against them
  for (const o of orders) {
    if (!deals(o.res)) continue;
    const left = o.qty - (city.ordered[o.res] || 0);
    if (left > 0) add(o.res, Math.min(left, HOLD * (0.35 + rand() * 0.3)));
  }
  while (room > 0) {
    const goods = Object.keys(RES).filter(deals);
    const score = goods.map((r) => (city.price[r] / RES[r].base) * (0.5 + rand()));
    const r = goods[score.indexOf(Math.max(...score))];
    add(r, Math.max(UNIT, Math.min(room, 8 + rand() * 20)));
    if (room < UNIT) break;
  }
  return cargo;
}

const SHIP_NAMES = ["Nossa Senhora da Conceição", "São José", "Santo António de Lisboa", "Bom Jesus", "Nossa Senhora do Cabo", "São Francisco de Paula", "Santa Ana", "Princesa do Brasil", "Esperança", "São Pedro de Alcântara", "Rainha dos Anjos", "Nossa Senhora da Penha"];
const ORIGINS = ["Hamburgo", "Bahia", "Riga", "Londres", "Génova", "Porto", "Rio de Janeiro", "Danzig", "Setúbal", "Amesterdão"];
let shipNo = 0;
export function newShip(city, berth, rand, only) {
  const s = { id: shipNo++, name: SHIP_NAMES[shipNo % SHIP_NAMES.length], from: ORIGINS[Math.floor(rand() * ORIGINS.length)], berth, cargo: manifest(city, rand, only), state: "sailing", landed: {} };
  for (const [r, n] of Object.entries(s.cargo)) city.ordered[r] = (city.ordered[r] || 0) + n;
  city.ships.push(s);
  return s;
}

// How many sites wait on each building good the yard cannot supply.
export function blockedBy(sites, stock) {
  const out = Object.fromEntries(BUILD.map((r) => [r, 0]));
  for (const s of sites) for (const [r, n] of Object.entries(missing(s))) if (stock[r] < n * UNIT) out[r]++;
  return out;
}

// A summary of the city for the governor, small enough to read at a glance.
export function summary(city, extra = {}) {
  const fc = forecast(city, extra.people || 0);
  const districts = {};
  for (const d of DISTRICTS) if (opened.has(d)) districts[d] = { ruins: 0, cages: 0, done: 0, waiting: [] };
  for (const s of city.sites) {
    const d = districts[s.district];
    if (!d || s.state === "renovate" || (s.b && !s.b.shown)) continue; // only the city on show
    if (s.done) d.done++;
    else if (s.state === "ruin") d.ruins++;
    else d.cages++;
    for (const r of Object.keys(missing(s))) if (!d.waiting.includes(r)) d.waiting.push(r);
  }
  return {
    year: extra.year,
    day: extra.day,
    stock: Object.fromEntries(Object.entries(fc).map(([r, f]) => [r, { stock: f.stock, needPerDay: f.need, daysLeft: Math.round(f.days * 10) / 10, onShips: f.coming, price: Math.round(f.price * 10) / 10 }])),
    unrest: Math.round(city.unrest * 100) / 100,
    hungry: city.hungry,
    queue: city.queue,
    idleBuilders: city.idle,
    blocked: blockedBy(city.sites, city.stock), // sites held up by each building good
    built: city.built,
    districts,
    ships: city.ships.map((s) => ({ name: s.name, state: s.state, cargo: s.cargo })),
    lastDecree: city.decree ? { priority: city.decree.priority, orders: city.decree.orders, capped: city.decree.capped, guard: city.decree.guard, alms: city.decree.alms } : null,
    events: city.log.slice(0, 8).map((e) => e.text),
    // what the governor can decide besides the edict
    worksUnderWay: city.sites.filter((s) => s.job && !s.done).map((s) => ({ kind: s.job, district: s.district, waitingFor: Object.keys(missing(s)) })),
    worksDone: (city.worksDone || []).map((k) => k.split(":").slice(0, 2).join(" in ")),
    worksPossible: possibleWorks(city).map((w) => ({ kind: w.kind, district: w.district })),
    campaign: city.campaign ? { kind: city.campaign.kind, district: city.campaign.district, look: city.campaign.look } : null,
    // what has happened: how frightened the people are, fires burning, a preacher on the square, thieves
    fear: Math.round((city.fear || 0) * 100) / 100,
    fires: (city.fires || []).map((f) => f.district),
    preacher: city.preacher?.name || null,
    thefts: (city.thefts || []).length,
    prestige: Math.round(city.prestige || 0),
    // the council's latest choice, waiting for the governor's sanction
    councilVote: city.council?.pending ? { work: city.council.pending.winner.kind, district: city.council.pending.winner.district, votes: Object.fromEntries(city.council.pending.options.map((o, i) => [o.kind, city.council.pending.counts[i]])) } : null,
    pride: Math.round((city.pride || 0) * 100) / 100,
    shipsLaunched: city.launches || 0,
    // what the people are asking for, and how crowded their homes are
    petitions: city.petitions || {},
    peoplePerHome: city.crowding || 0,
  };
}

// The governor by rule: what a careful intendant would decree from the same summary.
export function ruleDecree(sum) {
  const st = sum.stock;
  const short = Object.entries(st)
    .map(([r, s]) => ({ r, gap: s.needPerDay * 1.5 - s.stock - s.onShips, days: s.daysLeft }))
    .filter((g) => g.gap > 0)
    .sort((a, b) => (RES[b.r].use === "food") - (RES[a.r].use === "food") || b.gap - a.gap);
  const qty = (n) => Math.min(96, Math.max(UNIT * 4, Math.ceil(n / UNIT) * UNIT));
  // food that will not last, then the building goods that hold up the most sites
  const orders = short
    .filter((g) => RES[g.r].use === "food")
    .slice(0, 2)
    .map((g) => ({ res: g.r, qty: qty(g.gap) }));
  const blocking = Object.entries(sum.blocked || {})
    .filter(([r, n]) => n > 0 && st[r].stock + st[r].onShips < n * UNIT)
    .sort((a, b) => b[1] - a[1]);
  for (const [r, n] of blocking.slice(0, 3 - orders.length)) orders.push({ res: r, qty: qty(n * UNIT - st[r].stock - st[r].onShips) });
  // finish one district before starting on the next: the one with least left to do, cages before ruins
  let priority = Object.keys(sum.districts)[0] || "terreiro",
    best = -Infinity;
  for (const [d, v] of Object.entries(sum.districts)) {
    const left = v.ruins + v.cages;
    if (!left) continue;
    const score = -left - v.ruins + (d === "terreiro" ? 4 : 0);
    if (score > best) (best = score), (priority = d);
  }
  const breadDays = st.grain.daysLeft;
  const capped = breadDays < 1 || st.grain.price > 6 ? ["grain"] : [];
  if (st.fish.daysLeft < 0.6) capped.push("fish");
  const guard = sum.unrest > 0.35 || sum.queue > 8;
  const alms = sum.hungry > 10 || breadDays < 0.5;
  return { priority, orders, capped, guard, alms, text: null, reason: null };
}
