// The public works the governor can order. Each stands in a district on show, is built by the builders
// like a house (its own phases, each waiting for goods from the yard and then for labour), and when it is
// finished it changes the city: a statue to gather round, a fountain the water carriers go to, lamps
// that keep a street out after dark, a covered market over the open stalls.
// Two other orders are campaigns over a whole district rather than one site: clearing its ruins, and
// doing up its houses (tiled fronts, fresh paint, a storey more).
import { AREAS, opened, findBuilding, complexes, buildings, areaAt, matAt, M } from "./world.js";
import { STATUE, MERCADO_HALL, COLUMNS, ARCADE_SHOPS, venue } from "./places.js";
import { year } from "./time.js";
import { PAVE_AT } from "./ground.js";
import { nextYardWork, ENGINE_SHOP, FOUNDRY, GANTRY_X } from "./ribeira.js";

const centreOf = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
export const STATUES = { statue: "statue", statueSaint: "statue-saint", statueCommerce: "statue-commerce" };
const statueFree = (city) => ((city.worksDone || []).some((k) => k.startsWith("statue")) || city.sites.some((s) => s.job?.startsWith("statue") && !s.done) ? {} : { terreiro: [STATUE] });
// the market moves once, one way or the other: under a roof of iron and glass, or under the arcades
const marketFree = (city, other) => venue.kind === "stalls" && !city.sites.some((s) => s.job === other && !s.done);
// the arcades' counters, along the north wing, built from the square in front of them
const ARCADE_RECT = [ARCADE_SHOPS[0].x - 1, 34.4, ARCADE_SHOPS[ARCADE_SHOPS.length - 1].x + 1, 35.9];
// where a fountain can go: a crossing or a small square of each part of the scene
const FOUNTAIN_AT = { baixa: [[64.75, 62.2], [103.5, 62.2]], alfandega: [[117, 29.2]], ribeira: [[48.5, 33]] };
// the yard's next step, offered once the one before it is done and its earliest year has come
const yardWork = (kind, at) => (city) => (nextYardWork(year(), city.yardDone || {}) === kind ? { ribeira: [at] } : {});
// lamps: the middle of each part (the lamp posts themselves go along its streets)
const LAMPS_AT = { terreiro: [76, 30], baixa: [76.5, 62.2], ribeira: [48.5, 25], alfandega: [117, 46.2] };

export const WORKS = {
  // the statue for the middle of the square: one of three, as the people choose (one only, ever)
  statue: { places: (city) => statueFree(city), size: 1.6, phases: [{ name: "plinth", need: { stone: 4, lime: 2 }, work: 16 }, { name: "bronze", need: { iron: 4 }, work: 22 }] },
  statueSaint: { places: (city) => statueFree(city), size: 1.6, phases: [{ name: "plinth", need: { stone: 4, lime: 2 }, work: 16 }, { name: "marble", need: { stone: 3, lime: 1 }, work: 24 }] },
  statueCommerce: { places: (city) => statueFree(city), size: 1.6, phases: [{ name: "plinth", need: { stone: 4, lime: 2 }, work: 16 }, { name: "bronze", need: { iron: 3, oil: 1 }, work: 22 }] },
  arch: {
    places: () => {
      const b = findBuilding(/Arco do Triunfo/);
      return b && b.state !== "done" ? { terreiro: [centreOf(b.bbox)] } : {};
    },
    size: 1.8,
    phases: [{ name: "vault", need: { stone: 5, lime: 3 }, work: 22 }, { name: "attic", need: { stone: 3, iron: 2 }, work: 22 }],
  },
  columns: { places: () => ({ terreiro: [centreOf([COLUMNS[0][0], COLUMNS[0][1], COLUMNS[1][0], COLUMNS[1][1]])] }), size: 1.2, phases: [{ name: "columns", need: { stone: 3, lime: 1 }, work: 14 }] },
  fountain: { places: () => FOUNTAIN_AT, size: 1, phases: [{ name: "basin", need: { stone: 2, lime: 1 }, work: 12 }, { name: "spout", need: { iron: 1 }, work: 10 }] },
  market: { places: (city) => (marketFree(city, "arcadeMarket") ? { terreiro: [centreOf(MERCADO_HALL)] } : {}), rect: MERCADO_HALL, phases: [{ name: "frame", need: { timber: 4, iron: 3 }, work: 24 }, { name: "roof", need: { tiles: 3, iron: 1 }, work: 20 }] },
  arcadeMarket: { places: (city) => (marketFree(city, "market") ? { terreiro: [[82.5, 34.6]] } : {}), rect: ARCADE_RECT, open: true, phases: [{ name: "counters", need: { timber: 2, stone: 1 }, work: 14 }, { name: "awnings", need: { cloth: 1, iron: 1 }, work: 12 }] },
  // a stone embankment along the quay, against the river in a great tremor; a house of fire pumps
  seawall: { places: (city) => (city.seawall ? {} : { terreiro: [[86, 1.8]] }), size: 1, open: true, phases: [{ name: "foundations", need: { stone: 4, lime: 2 }, work: 20 }, { name: "parapet", need: { stone: 3, lime: 1 }, work: 16 }] },
  pumps: { places: (city) => (city.pumps ? {} : { terreiro: [[91, 30]] }), size: 1.2, phases: [{ name: "shed", need: { timber: 2, tiles: 1 }, work: 12 }, { name: "pumps", need: { iron: 2 }, work: 10 }] },
  // the Terreiro paved in white calçada, while it is still trodden earth (from 1875 it is paved anyway); its
  // builders work out on the square, with no fence across it
  pave: { places: (city) => (city.paved || year() >= 1875 ? {} : { terreiro: [PAVE_AT] }), size: 1, open: true, phases: [{ name: "levelling", need: { lime: 1 }, work: 14 }, { name: "setts", need: { stone: 6 }, work: 30 }] },
  // the Ribeira das Naus, a step at a time (ribeira.js): an engine shop, a foundry, an electric gantry over
  // the slipways, and at last, the Arsenal gone, the riverside given back to the city
  engineShop: { places: yardWork("engineShop", centreOf(ENGINE_SHOP)), rect: ENGINE_SHOP, phases: [{ name: "walls", need: { stone: 3, lime: 2 }, work: 18 }, { name: "machines", need: { iron: 3 }, work: 16 }] },
  foundry: { places: yardWork("foundry", centreOf(FOUNDRY)), rect: FOUNDRY, phases: [{ name: "walls", need: { stone: 4, lime: 2 }, work: 20 }, { name: "furnaces", need: { iron: 3, stone: 1 }, work: 18 }] },
  gantry: { places: yardWork("gantry", [GANTRY_X, 6]), size: 1, open: true, phases: [{ name: "girders", need: { iron: 6 }, work: 22 }, { name: "rails", need: { iron: 2, timber: 1 }, work: 12 }] },
  riverfront: { places: yardWork("riverfront", [24, 10]), size: 1, open: true, phases: [{ name: "clearing", need: {}, work: 14 }, { name: "steps", need: { stone: 4, lime: 1 }, work: 20 }] },
  lamps: { places: () => Object.fromEntries(Object.entries(LAMPS_AT).map(([d, p]) => [d, [p]])), size: 1, phases: [{ name: "lamps", need: { iron: 2, oil: 2 }, work: 12 }] },
};

// ---- buildings that take a whole block ----
// In place of a block still mostly ruins, the city may raise one great building: a theatre like the
// Opera of the Tagus the earthquake destroyed, a public granary like the Terreiro do Trigo, a royal
// hospital, a convent, or a public garden like the Passeio Público. The families still living in the block
// are found homes elsewhere. Each goes up in four stages (a garden in two), and changes daily life.
export const BLOCKS = {
  theatre: { style: "theatre", eave: 76, color: "#e8dcc4", roof: "slate", slope: 9, cap: 24, prestige: 20 },
  granary: { style: "warehouse", eave: 56, color: "#d6ccb2", roof: "tile", slope: 8, cap: 17, prestige: 0 },
  hospital: { style: "praca", eave: 62, color: "#e6e0d0", roof: "tile", slope: 9, cap: 17, prestige: 10 },
  convent: { style: "church", eave: 58, color: "#e2dccb", roof: "slate", slope: 10, cap: 22, prestige: 5 },
  // a house for the poor (like the Casa Pia), and a school of commerce (the Aula do Comércio of 1759)
  poorhouse: { style: "praca", eave: 56, color: "#d8cfb8", roof: "tile", slope: 8, cap: 15, prestige: 0 },
  school: { style: "palace", eave: 66, color: "#e6d2b0", roof: "slate", slope: 9, cap: 20, prestige: 25 },
  garden: { garden: true, prestige: 15 },
};
const BLOCK_PHASES = [
  { name: "foundations", need: { stone: 3, lime: 2 }, work: 18 },
  { name: "walls", need: { stone: 4, lime: 2 }, work: 24 },
  { name: "roofing", need: { timber: 4, tiles: 3 }, work: 22 },
  { name: "finishing", need: { lime: 2, iron: 2 }, work: 18 },
];
const GARDEN_PHASES = [
  { name: "clearing", need: {}, work: 14 },
  { name: "planting", need: { timber: 1, lime: 1 }, work: 16 },
];
// The blocks that could be given over: a Pombaline block, half or more of it still ruins, cages or plots.
// The two most ruined in each part of the city are offered.
const blockOf = (at) => complexes.findIndex((c) => at[0] > c.bbox[0] && at[0] < c.bbox[2] && at[1] > c.bbox[1] && at[1] < c.bbox[3]);
export { blockOf };
function freeBlocks(city) {
  const out = {};
  complexes.forEach((c, ci) => {
    if (c.taken || c.lots.length < 3 || !c.lots.every((l) => l.style === "pombal")) return;
    if (c.lots.some((l) => l.tower || buildings[l.b]?.landmark)) return; // a parish tower stands in this block: it is not pulled down for a great work
    const states = c.lots.map((l) => buildings[l.b]?.state);
    const done = states.filter((st) => st === "done").length;
    if (done > c.lots.length * 0.5 || city.sites.some((s) => s.job && s.ci === ci)) return;
    const at = centreOf(c.bbox);
    const d = areaAt(...at)?.id;
    if (d) (out[d] ||= []).push([done / c.lots.length, at]);
  });
  return Object.fromEntries(Object.entries(out).map(([d, list]) => [d, list.sort((a, b) => a[0] - b[0]).slice(0, 2).map(([, at]) => at)]));
}
for (const [kind, b] of Object.entries(BLOCKS))
  WORKS[kind] = {
    block: true,
    ...b,
    phases: b.garden ? GARDEN_PHASES : BLOCK_PHASES,
    // one of each, and not while one is going up
    places: (city) => ((city.prestige || 0) >= b.prestige && !(city.worksDone || []).some((k) => k.startsWith(kind + ":")) && !city.sites.some((s) => s.job === kind && !s.done) ? freeBlocks(city) : {}),
  };

// ---- what becomes of the Terreiro do Paço ----
// Once the city has the standing for it, it can decide what its great square is to be: Pombal's plan
// finished (the east wing and its tower completed, then the statue, the arch and the columns), the royal
// palace rebuilt on the west side, a garden laid out on the square, or a covered market over it. Once
// chosen it is chosen.
export const FATES = {
  fatePombal: { phases: [{ name: "walls", need: { stone: 5, lime: 3 }, work: 26 }, { name: "roofing", need: { timber: 4, tiles: 4 }, work: 24 }] },
  fatePalace: { phases: [{ name: "walls", need: { stone: 6, lime: 3 }, work: 28 }, { name: "roofing", need: { timber: 4, tiles: 3, iron: 2 }, work: 26 }, { name: "finishing", need: { lime: 2, iron: 2 }, work: 20 }] },
  fateGarden: { phases: [{ name: "clearing", need: {}, work: 14 }, { name: "planting", need: { timber: 2, lime: 1 }, work: 20 }] },
};
for (const [kind, f] of Object.entries(FATES))
  WORKS[kind] = { fate: true, size: 2, ...f, places: (city) => ((city.prestige || 0) >= 60 && (city.t || 0) > 360 * 6 && !city.squareFate && !city.sites.some((s) => s.job?.startsWith("fate") && !s.done) ? { terreiro: [[76, 26]] } : {}) };

export const CAMPAIGNS = ["clear", "renovate"];
export const LOOKS = ["tiles", "paint", "storey"];
// what a district's worn houses can be given, by the fashion of the years: tiled fronts come in from 1790
export const looksOf = (year) => (year >= 1790 ? ["paint", "storey", "tiles"] : ["paint", "storey"]);
export const RENEW = { paint: "renewPaint", tiles: "renewTiles", storey: "renewStorey" };
// A house that can be done up: finished, an ordinary house (not a palace, a church or a monument), its
// front on a street, where the scaffolding can stand and the builders work.
export const renewable = (b) => b.state === "done" && !b.landmark && ["pombal", "eclectic", "praca", "old"].includes(b.style) && matAt(b.x, b.bbox[1] - 0.55) === M.STREET;

const key = (kind, district, [x, y]) => `${kind}:${district}:${x},${y}`;
// What could be ordered now: works in districts on show, not built and not under way.
export function possibleWorks(city) {
  const out = [];
  for (const [kind, w] of Object.entries(WORKS))
    for (const [district, spots] of Object.entries(w.places(city)))
      if (opened.has(district))
        for (const at of spots) {
          const k = key(kind, district, at);
          if (!(city.worksDone || []).includes(k) && !city.sites.some((s) => s.id === k)) out.push({ kind, district, at, key: k });
        }
  return out;
}
// A work as a building site.
export function makeWork(kind, district, at) {
  const w = WORKS[kind];
  const ci = w.block ? blockOf(at) : -1;
  const r = w.block ? complexes[ci].bbox : w.rect || [at[0] - (w.size || 1) / 2, at[1] - (w.size || 1) / 2, at[0] + (w.size || 1) / 2, at[1] + (w.size || 1) / 2];
  return { id: key(kind, district, at), job: kind, district, x: at[0], y: at[1], ci: w.block ? ci : undefined, block: !!w.block, lot: { x0: r[0], y0: r[1], x1: r[2], y1: r[3], eave: w.eave || 40 }, state: "work", phases: w.phases, phase: 0, got: {}, work: 0, workers: 0, done: false };
}
export const districtRect = (id) => AREAS.find((a) => a.id === id)?.rect;
