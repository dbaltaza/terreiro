// The Ribeira das Naus through the eras. The royal shipyard builds wooden naus when the scene opens; then
// paddle steamers in an engine shop's smoke, iron hulls riveted in a foundry's, steel ones under an
// electric gantry; in 1939 the Arsenal goes across the river to the Alfeite, and in the end the place is
// given back to the city, a lawn and stone steps down into the Tejo. Each step of the yard is a public work
// the city can make sooner (`works.js`), or comes in its year. The river's ships follow the years alone.
// Pure: no drawing here (life.js and solids.js draw what this decides).

// the yard's eras, each with the work that brings it on, the earliest year it can, and its year in history
export const YARD_ERAS = [
  { id: "wood", hull: "wood" },
  { id: "steam", work: "engineShop", earliest: 1820, year: 1850, hull: "paddle" },
  { id: "iron", work: "foundry", earliest: 1850, year: 1875, hull: "iron" },
  { id: "steel", work: "gantry", earliest: 1885, year: 1905, hull: "steel" },
  { id: "closed", year: 1939, hull: null },
  { id: "public", work: "riverfront", earliest: 1945, year: 2014, hull: null },
];
export const YARD_WORKS = YARD_ERAS.filter((e) => e.work).map((e) => e.work);
// where the yard's new buildings stand: the engine shop on the yard east of the third slipway, the foundry
// west of the first; the gantry straddles the middle slipway
export const ENGINE_SHOP = [39.5, 3.5, 46.5, 9.5];
export const FOUNDRY = [1, 1, 8, 7.5];
export const GANTRY_X = 23;

const reached = (e, year, done) => year >= e.year || (e.work && done[e.work] != null && year >= done[e.work]);
// The era the yard is in: the furthest reached in order, by the works finished (`done`: the year each was
// finished) or by history.
export function yardEra(year, done = {}) {
  let k = 0;
  while (k + 1 < YARD_ERAS.length && reached(YARD_ERAS[k + 1], year, done)) k++;
  return YARD_ERAS[k].id;
}
// The work that can be ordered now, if any: the next era's, once its earliest year has come.
export function nextYardWork(year, done = {}) {
  const k = YARD_ERAS.findIndex((e) => e.id === yardEra(year, done));
  const next = YARD_ERAS[k + 1];
  return next?.work && year >= next.earliest ? next.work : null;
}
export const hullKind = (era) => YARD_ERAS.find((e) => e.id === era)?.hull ?? null;
// what a ship of each kind of hull becomes once fitted out at the anchorage
export const FITTED = { wood: "nau", paddle: "paddle", iron: "steamer", steel: "warship" };

// ---- the river ----
export function riverEra(year) {
  return year < 1850 ? "sail" : year < 1880 ? "paddle" : year < 1930 ? "steam" : year < 1990 ? "motor" : "modern";
}
// The kinds of ship on the river in an era: on each of the four lanes (life.js LANES), at each of the three
// anchorages (ANCHORED), coming in to the berths, and on the run out from the Cais da Pedra (the falua to
// the ships at anchor; later the cacilheiro).
const FLEETS = {
  sail: { lanes: ["fragata", "falua", "fragata", "falua"], anchored: ["nau", "nau", "caravel"], merchant: "fragata", ferry: "falua" },
  paddle: { lanes: ["paddle", "falua", "fragata", "falua"], anchored: ["nau", "paddle", "caravel"], merchant: "fragata", ferry: "falua" },
  steam: { lanes: ["steamer", "falua", "steamer", "fragata"], anchored: ["steamer", "steamer", "paddle"], merchant: "steamer", ferry: "cacilheiro" },
  motor: { lanes: ["cargo", "tug", "cargo", "falua"], anchored: ["cargo", "steamer", "tug"], merchant: "cargo", ferry: "cacilheiro" },
  // (the cruise ship at the anchorage off the Ribeira, lying along the river: she is too long for the others)
  modern: { lanes: ["container", "ferry", "cargo", "ferry"], anchored: ["cruise", "cargo", "tug"], merchant: "cargo", ferry: "ferry" },
};
export const fleetFor = (year) => FLEETS[riverEra(year)];
// the kinds that are drawn by the code (solids.js renderVessel) rather than from a picture, and burn coal
// or oil (they smoke)
export const VESSELS = ["paddle", "steamer", "warship", "cacilheiro", "tug", "cargo", "container", "ferry", "cruise"];
export const SMOKES = new Set(["paddle", "steamer", "warship", "cacilheiro", "tug", "cargo"]);

// ---- the ships launched, named for their era ----
const NAMES = {
  wood: ["Nossa Senhora da Ajuda", "São Sebastião", "Princesa da Beira", "Rainha de Portugal", "Nossa Senhora do Monte do Carmo", "São João Baptista", "Pérola do Tejo", "Nossa Senhora da Graça", "Conde de Oeiras", "São Vicente"],
  paddle: ["Tejo", "Lisbonense", "Aurora", "Esperança", "Restauração", "Boa Viagem"],
  iron: ["Douro", "Mondego", "Tâmega", "Sado", "Guadiana", "Zêzere"],
  steel: ["Cabo da Roca", "Cabo Espichel", "Sagres", "Cabo de São Vicente", "Cabo Carvoeiro", "Berlenga"],
};
export const shipName = (kind, n) => (NAMES[kind] || NAMES.wood)[n % (NAMES[kind] || NAMES.wood).length];
