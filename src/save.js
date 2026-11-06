// The city is kept in the browser between visits: the run's seed, the clock, the building sites, the
// districts on show, the governor's plans, the ledger and every person with their name, age and
// memories. A new run starts the city afresh in 1765, with a new seed.
import { buildings, buildingLots, setBuilding, opened } from "./world.js";
import { makeSite } from "./economy.js";
import { RUN, SAVE_KEY as KEY } from "./run.js";
import { left } from "./psyche.js";

export function loadSave() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}
export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

function keptViews(v) {
  const pick = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, x]) => x));
  const out = { works: pick(v?.works), trades: pick(v?.trades) };
  if (v?.gov) out.gov = v.gov;
  return out;
}

export function writeSave({ clock, city, people, era }) {
  const alive = new Set(people.map((p) => p.id));
  const data = {
    v: 1,
    seed: RUN.seed,
    at: Date.now(),
    clock: { t: clock.t, speed: clock.speed },
    sites: city.sites.map((s) => [s.bid, s.state, s.phase, s.got, Math.round(s.work * 10) / 10, s.look]),
    // what each building has become: its state, and whether its plot has been opened
    states: buildings.filter((b) => b.state !== b.state0 || b.opened).map((b) => [b.id, b.state, b.opened ? 1 : 0]),
    // tiled fronts, raised storeys and new paint
    looks: buildings
      .map((b) => [b.id, buildingLots(b)[0]])
      .filter(([, l]) => l.tiles || l.raised || l.repainted)
      .map(([id, l]) => [id, { tiles: l.tiles, eave: l.eave, color: l.color, raised: l.raised, repainted: l.repainted }]),
    // when each house was last built or done up, and whether the years have worn it
    aged: buildings.filter((b) => b.builtT != null).map((b) => [b.id, Math.round(b.builtT), b.worn ? 1 : 0]),
    city: { stock: city.stock, price: city.price, capped: city.capped, use: city.use, built: city.built, counts: city.counts, decrees: city.decrees, ordered: city.ordered, unrest: city.unrest, log: city.log.slice(0, 20), worksDone: city.worksDone, worksMade: city.worksMade, campaign: city.campaign, openedAt: city.openedAt, petitions: city.petitions, prestige: city.prestige, launches: city.launches, yard: city.yard, campaignQueue: city.campaignQueue, wornSaid: city.wornSaid, squareFate: city.squareFate, granary: city.granary, council: city.council, hurtCount: city.hurtCount, waves: city.waves, firesSeen: city.firesSeen, theftsAll: city.theftsAll, nextEvent: city.nextEvent, preacher: city.preacher, paved: city.paved, yardDone: city.yardDone, leftT: city.leftT, people0: city.people0 },
    // public works under way: [kind, district, x, y, phase, got, work]
    works: city.sites.filter((s) => s.job && !s.done).map((s) => [s.job, s.district, s.x, s.y, s.phase, s.got, Math.round(s.work * 10) / 10]),
    decree: city.decree && { ...city.decree, governor: city.decree.governor?.id },
    era: era.applied,
    areas: [...opened], // the districts on show
    people: people
      .filter((p) => p.role !== "crier")
      .map((p) => ({
        id: p.id,
        kind: p.kind,
        role: p.role,
        name: p.name,
        born: p.born,
        dies: p.dies,
        era: p.era,
        look: p.look,
        home: p.home,
        hunger: Math.round(p.hunger * 100) / 100,
        needs: Math.round(p.needs * 100) / 100,
        pref: p.pref,
        stall: p.stall,
        displaced: p.displaced,
        hired: p.hired,
        traits: p.traits,
        energy: Math.round(p.energy * 100) / 100,
        lonely: Math.round(p.lonely * 100) / 100,
        fear: Math.round((p.fear || 0) * 100) / 100,
        fearWhy: p.fearWhy || null,
        proud: Math.round((p.proud || 0) * 100) / 100,
        proudWhy: p.proudWhy || null,
        inside: !!p.inside,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        // (who is still alive, and n to a hundredth: the dead and the fine print only make the save longer)
        rel: [...p.rel.entries()].filter(([id, o]) => alive.has(id) && Math.abs(o.n) >= 0.9).map(([id, o]) => [id, { ...o, n: Math.round(o.n * 100) / 100 }]),
        hist: p.hist.slice(0, 5),
        // (what mattered, as kinds and ids and a name; never the lines they have said, which are in the language running)
        // (the ten with most left of them today, not the ten that began heaviest)
        scars: (p.scars || []).map((s) => [s, Math.abs(left(s))]).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([s]) => s),
        mood: Math.round((p.mood || 0) * 100) / 100,
        // what they think of the governor, of works and of trades: only those that are not nothing
        views: keptViews(p.views),
        judged: p.judged || 0,
        // what they have set their mind on: kinds, ids, names and numbers; and how long they have been lonely, or wretched
        aims: p.aims || [],
        aimRest: p.aimRest || {},
        lonelyFor: Math.round(p.lonelyFor || 0),
        wretchedFor: Math.round(p.wretchedFor || 0),
        voice: p.voice,
        fem: p.fem,
        habits: p.habits,
      })),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    console.warn("Terreiro: the save could not be written (" + JSON.stringify(data).length + " characters)", e?.name);
  }
}

export function restoreSites(sites, saved, looks = [], states = [], aged = []) {
  for (const [id, t, worn] of aged) {
    const b = buildings[id];
    if (!b) continue;
    b.builtT = t;
    b.worn = !!worn;
    for (const l of buildingLots(b)) l.worn = !!worn;
  }
  for (const [id, state, opened] of states) {
    const b = buildings[id];
    if (!b) continue;
    setBuilding(b, state);
    b.opened = !!opened;
  }
  for (const [id, patch] of looks) if (buildings[id]) for (const l of buildingLots(buildings[id])) Object.assign(l, patch);
  sites.length = 0;
  for (const [bid, state, phase, got, work, look] of saved) {
    if (!buildings[bid]) continue;
    const s = makeSite(bid, state);
    Object.assign(s, { phase, got, work, look, done: state === "done" });
    sites.push(s);
  }
}
