// The map: ground materials, building complexes and their lots. The Terreiro do Paço and the streets
// around it in 1765, ten years after the earthquake, drawn by hand: the square with its arcaded wings
// and the arch begun at the head of the Rua Augusta, the royal shipyard of the Ribeira das Naus to the
// west, the customs warehouses and the Casa dos Bicos to the east, and the new grid of the Baixa going
// up to the north, house by house, among ruins and timber cages.
import { rng, hex, hash } from "./iso.js";

export const R = 4; // ground cells per tile
export const W = { x0: 0, x1: 152, y0: -36, y1: 92 };
export const M = {
  WATER: 0,
  QUAY: 1,
  SQUARE: 2,
  STREET: 3,
  YARD: 4,
  SLIP: 5,
  BEACH: 6,
  LOT: 7,
  GRASS: 8,
  SITE: 9,
  PIER: 10,
  STEPS: 11,
  VOID: 12, // (none on this map)
  GRAVEL: 13, // the walks of a garden
};
export const WATER_Z = -8;

export const NX = (W.x1 - W.x0) * R,
  NY = (W.y1 - W.y0) * R;
export const mat = new Uint8Array(NX * NY).fill(M.STREET);

export function matAt(x, y) {
  const i = Math.floor((x - W.x0) * R),
    j = Math.floor((y - W.y0) * R);
  return i < 0 || j < 0 || i >= NX || j >= NY ? -1 : mat[j * NX + i];
}
// What has changed, and how often: the workers that draw the ground keep a copy of it.
export const version = { mat: 0, water: 0, shown: 0 };
export function paint(m, x0, y0, x1, y1) {
  version.mat++;
  for (let j = Math.max(0, Math.round((y0 - W.y0) * R)); j < Math.min(NY, Math.round((y1 - W.y0) * R)); j++)
    for (let i = Math.max(0, Math.round((x0 - W.x0) * R)); i < Math.min(NX, Math.round((x1 - W.x0) * R)); i++) mat[j * NX + i] = m;
}
// The river's edge runs along y = 0: the beach and the slipways go down into the water south of it.
export const shoreY = () => 0;

// Ground height in pixels. Water is a flat surface below the quays.
export function groundH(x, y) {
  switch (matAt(x, y)) {
    case -1:
      return -Infinity;
    case M.WATER:
      return WATER_Z;
    case M.BEACH:
    case M.SLIP:
      return y < 0 ? Math.max(-7, y * 1.75) : 0;
    case M.STEPS:
      return y < 0 ? -1.75 * Math.ceil(-y / 0.75) : 0;
    case M.PIER:
      return -1;
    default:
      return 0;
  }
}

const r = rng(1765); // the city of 1765 is the same in every run
const pick = (a) => a[Math.floor(r() * a.length)];

// Lisbon plaster colours: limewash whites, ochres, rose, sea-green and blue.
export const FACADES = ["#d9b878", "#e8dcbf", "#d8867a", "#efe9db", "#9fc096", "#9db5c3", "#e4c376", "#c4775a"].map(hex);
const OCHRE = hex("#dcae5c");
const WHITE = hex("#e2dccb");
const STONE = hex("#cfc6ae");

// The blocks of the grid, west to east; the streets that run north from the river between them.
const COLS = [[0, 11], [13, 24], [26, 37], [39, 47], [50, 63.5], [66, 75], [78, 86.5], [89, 102], [105, 116], [118, 129], [131, 142], [144, 150]];
// Each of those streets has its own three plasters, neighbours among the eight (as FACADES' places: the first is the
// street's own, on about four houses in five), and its houses draw from those alone, so that from afar the quarters show as bands
// of colour along their streets: golds, reds, sea-greens and blues, whites. The Rua Augusta keeps the one plaster of its
// fronts (frame, below); the houses of its quarter that are not on it take the pale straws and whites round that plaster.
const GOLDS = [0, 6, 1], // ochre, yellow, cream
  REDS = [7, 2, 0], // terracotta, rose, ochre
  COOLS = [4, 5, 3], // sea-green, blue, white
  WHITES = [3, 1, 5], // white, cream, blue
  STRAWS = [1, 6, 3]; // cream, yellow, white
export const STREETS = COLS.slice(1).map(([a], k) => {
  const x0 = COLS[k][1];
  return { x0, x1: a, x: (x0 + a) / 2, pal: [GOLDS, COOLS, REDS, GOLDS, REDS, STRAWS, COOLS, GOLDS, REDS, WHITES, GOLDS][k] };
});
// The street a house belongs to: the nearest of those to its middle (the houses on the short streets across, between
// them, go with the nearer end). Its front's template depends on where it stands and nothing else.
export function streetOf(l) {
  const mx = (l.x0 + l.x1) / 2;
  return STREETS.reduce((a, s) => (Math.abs(s.x - mx) < Math.abs(a.x - mx) ? s : a));
}
// The quarter a block is of, and so whose plasters its houses take: the street on its east side, which its east front looks
// on (the front that is seen, with its south one); the last blocks, with no street east of them, the last street. A block is of
// one quarter all through: split down its middle between the streets either side of it, it read from afar as a patchwork.
export function quarterOf([, , x1]) {
  return STREETS.reduce((a, s) => (Math.abs(s.x0 - x1) < Math.abs(a.x0 - x1) ? s : a));
}
const lotHash = (l, k) => hash(Math.round(l.x0 * 8), Math.round(l.y0 * 8), k);
export function streetColor(l, bbox) {
  const h = lotHash(l, 90),
    pal = quarterOf(bbox).pal;
  return FACADES[pal[h < 0.82 ? 0 : h < 0.95 ? 1 : 2]];
}
// Which of three fronts a house of a block has, by where it stands in its block: on a corner, seen from two streets,
// the noble house with a stone balcony across its first floor; on a lot of two and a half tiles of front or less,
// the narrow tall house with an iron balcony on every floor; on a back street (two tiles wide), most often the plain
// house with no balcony at all. The rest keep the Pombaline front as it was. (`bbox`: the block.)
export function templateOf(l, [x0, y0, x1, y1]) {
  const row = l.y0 === y0 || l.y1 === y1,
    col = l.x0 === x0 || l.x1 === x1;
  if (row && col) return "corner";
  if ((row ? l.x1 - l.x0 : l.y1 - l.y0) <= 2.5) return "narrow";
  const s = streetOf(l);
  if (s.x1 - s.x0 <= 2 && lotHash(l, 92) < 0.6) return "plain";
  return null;
}

export const complexes = [];
export const empties = []; // (kept for old callers: cleared plots are buildings in the "plan" state)
export const buildings = [];

// The parts of the scene by name, for the edicts, the petitions and the news. All of it is on show.
export const AREAS = [
  { id: "terreiro", rect: [48, -36, 104, 47], next: [] }, // the square, its wings and the Cais da Pedra
  { id: "ribeira", rect: [0, -36, 48, 47], next: [] }, // the Ribeira das Naus and the Arsenal behind it
  { id: "alfandega", rect: [104, -36, 152, 47], next: [] }, // the customs quay, the warehouses, the Casa dos Bicos
  { id: "baixa", rect: [0, 47, 152, 92], next: [] }, // the new grid north of the square
];
export const areaAt = (x, y) => AREAS.find((a) => x >= a.rect[0] && x < a.rect[2] && y >= a.rect[1] && y < a.rect[3]);
export const zoneOf = (x, y) => (areaAt(x, y)?.id === "baixa" ? "baixa" : areaAt(x, y)?.id === "terreiro" ? "praca" : "other");
export const opened = new Set(AREAS.map((a) => a.id));
export const frontier = () => [];
export const openArea = () => [];
export const shown = new Uint8Array(NX * NY).fill(1);
export function showAll() {}

function lot(x0, y0, x1, y1, o) {
  return { x0, y0, x1, y1, eave: 52, slope: 9, cap: 17, roof: "tile", style: "pombal", state: "done", group: 0, ...o };
}
// A building of one or more lots, in the complex being laid out.
function building(lots, o = {}) {
  const bbox = lots.reduce((b, l) => [Math.min(b[0], l.x0), Math.min(b[1], l.y0), Math.max(b[2], l.x1), Math.max(b[3], l.y1)], [Infinity, Infinity, -Infinity, -Infinity]);
  const b = {
    id: buildings.length,
    ci: complexes.length,
    lis: [],
    name: o.name || "",
    style: lots[0].style,
    state: lots[0].state,
    state0: lots[0].state,
    zone: zoneOf((bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2),
    x: (bbox[0] + bbox[2]) / 2,
    y: (bbox[1] + bbox[3]) / 2,
    bbox,
    from: 1765,
    levels: Math.round((lots[0].eave - 16) / 12) + 1,
    landmark: !!o.landmark,
    shown: true,
  };
  buildings.push(b);
  return b;
}
// A complex: its buildings (each a list of lots), sorted for drawing in `parts`.
function complex(groups, opts = {}) {
  const lots = [];
  for (const g of groups) {
    const b = building(g.lots, g);
    g.lots.forEach((l, k) => {
      b.lis.push(lots.length);
      lots.push({ ...l, b: b.id, group: g.lots.length > 1 ? b.id * 4 + k : b.id, found: l.state }); // (`found`: what it was in 1765, for how it goes up)
    });
  }
  const bbox = lots.reduce((b, l) => [Math.min(b[0], l.x0), Math.min(b[1], l.y0), Math.max(b[2], l.x1), Math.max(b[3], l.y1)], [Infinity, Infinity, -Infinity, -Infinity]);
  complexes.push({ lots, holes: opts.holes || [], bbox, parts: opts.parts || [bbox], shown: true });
  for (const l of lots) paint(l.state === "plan" ? M.SITE : M.LOT, l.x0, l.y0, l.x1, l.y1);
}

function cuts(a, b, sizes = [2.5, 3, 3.5, 4]) {
  const out = [];
  let p = a;
  while (b - p > 5) {
    const q = p + pick(sizes);
    out.push([p, q]);
    p = q;
  }
  out.push([p, b]);
  return out;
}

// What a house is in 1765: rebuilt, in its timber cage, a ruin, or a plot cleared and waiting.
const STATE = {
  done: () => "done",
  mixed: () => (r() < 0.55 ? "done" : r() < 0.45 ? "cage" : r() < 0.55 ? "ruin" : "plan"),
  site: () => (r() < 0.3 ? "cage" : r() < 0.55 ? "ruin" : "plan"),
};

// The Rua Augusta is the street the Baixa is built to show: the fronts on both its sides stand 64 px to the eave, and
// the lots at the corners of a block, which are seen from two streets, 8 px higher, each under a hip roof of its own
// (a steeper pitch keeps it from joining the run of roof beside it). This changes heights only: no lot is added,
// moved or dropped, and nothing here draws from `r`, so the city is laid out as it was.
const AUGUSTA = hex("#e6d6a8");
function frame(groups, x0, y0, x1, y1) {
  for (const g of groups) {
    const l = g.lots[0];
    if (l.x1 === 75 || l.x0 === 78) (l.eave = 64), (l.color = AUGUSTA); // one plaster all along it, so that the street reads as a band from afar
    const sides = (l.x0 === x0 || l.x1 === x1) + (l.y0 === y0 || l.y1 === y1);
    if (sides === 2) (l.eave += 8), (l.slope = 10);
  }
}

// A Pombaline block: lots around an inner courtyard. Cleared plots in it are walked into, so a block
// with plots is sorted lot by lot, not as one box.
function block(x0, y0, x1, y1, o = {}) {
  const d = 3.5,
    state = STATE[o.state || "done"],
    groups = [];
  const add = (a, b, c, e) => {
    const s = state();
    groups.push({
      lots: [lot(a, b, c, e, { state: s, eave: o.eave || pick([52, 52, 52, 52, 40, 64]), color: o.color || pick(FACADES), style: o.style || "pombal" })],
    });
  };
  if (x1 - x0 >= 2 * d + 1.5 && y1 - y0 >= 2 * d + 1.5) {
    for (const [a, b] of cuts(x0, x1)) add(a, y1 - d, b, y1);
    for (const [a, b] of cuts(x0, x1)) add(a, y0, b, y0 + d);
    for (const [a, b] of cuts(y0 + d, y1 - d)) add(x0, a, x0 + d, b);
    for (const [a, b] of cuts(y0 + d, y1 - d)) add(x1 - d, a, x1, b);
  } else if (x1 - x0 > y1 - y0) for (const [a, b] of cuts(x0, x1)) add(a, y0, b, y1);
  else for (const [a, b] of cuts(y0, y1)) add(x0, a, x1, b);
  paint(M.LOT, x0, y0, x1, y1);
  // Each house takes its street's plaster, and its front's template. (A colour is still drawn from `r` in `add`, so that the
  // rest of the city is laid out as it was; the street's is the one used.)
  for (const g of groups) {
    const l = g.lots[0];
    if (!o.color) l.color = streetColor(l, [x0, y0, x1, y1]);
    l.tpl = templateOf(l, [x0, y0, x1, y1]);
  }
  if (y0 >= 47.5) frame(groups, x0, y0, x1, y1);
  const plots = groups.some((g) => g.lots[0].state === "plan");
  complex(groups, { parts: plots ? groups.map((g) => [g.lots[0].x0, g.lots[0].y0, g.lots[0].x1, g.lots[0].y1]) : undefined });
}

// ---- Ground ----
paint(M.WATER, W.x0, W.y0, W.x1, 0);
// Ribeira das Naus: the royal shipyard and its beach.
paint(M.YARD, 0, 0, 47, 20);
paint(M.BEACH, 0, -4, 44, 0);
export const SLIPS = [9, 21, 33]; // the slipways running down into the river
for (const x of SLIPS) paint(M.SLIP, x, -4, x + 4, 14);
paint(M.QUAY, 44, 0, 152, 3.5);
export const PRACA = [59, 3.5, 93, 36];
paint(M.SQUARE, ...PRACA);
paint(M.STEPS, 72.5, -3, 79.5, 0); // Cais da Pedra
paint(M.STEPS, 121, -3, 124, 0);
paint(M.PIER, 112, -14, 114.5, 0);

// ---- Terreiro do Paço: the arcaded wings around the square ----
{
  const wing = { style: "praca", color: OCHRE, eave: 48 };
  const groups = [];
  // the west wing is the Paço, the King's ministries; the north wing stands either side of the arch;
  // of the east wing only the north end is finished, the rest is still in its timber cage
  for (const [a, b] of cuts(12.5, 45, [6, 7, 8])) groups.push({ name: "Paço da Ribeira", lots: [lot(50, a, 59, b, wing)] });
  for (const [x0, x1] of [[59, 63.5], [66, 75], [78, 86.5], [89, 93]]) groups.push({ lots: [lot(x0, 36, x1, 45, wing)] });
  for (const [a, b] of cuts(12.5, 45, [6, 7, 8])) groups.push({ lots: [lot(93, a, 102, b, { ...wing, state: b <= 25 ? "cage" : "done" })] });
  complex(groups, {
    holes: [
      [53.5, 16, 55.5, 41.5],
      [55.5, 39.5, 62, 41.5],
      [67.5, 39.5, 73.5, 41.5],
      [79.5, 39.5, 85, 41.5],
      [90.5, 39.5, 96.5, 41.5],
      [96.5, 16, 98.5, 41.5],
    ],
    parts: [
      [50, 12.5, 59, 45],
      [59, 36, 63.5, 45],
      [66, 36, 75, 45],
      [78, 36, 86.5, 45],
      [89, 36, 93, 45],
      [93, 12.5, 102, 45],
    ],
  });
  // The two towers on the river front, with steep slate roofs.
  // (84 to the eave and a dome of 56 on it, 46 in the spec: with the 12 px balustrade hiding its steep foot, 46 read as a pyramid. About one and three quarter times the wing, so that they stand out over the roofs from far off)
  const tower = { ...wing, eave: 84, slope: 13, cap: 56, roof: "slate" };
  complex([{ name: "Torreão do Paço", lots: [lot(50, 4, 59, 12.5, tower)] }]);
  complex([{ name: "Torreão Oriental", lots: [lot(93, 4, 102, 12.5, { ...tower, state: "cage" })] }]);
}

// The Arco da Rua Augusta, begun but far from finished: a wide facade standing on the square in front of
// the head of Rua Augusta. People walk under it, so it is sorted in four pieces: each pier, the timber
// centering at its south face, and the vault.
complex([{ name: "Arco do Triunfo da Rua Augusta", landmark: true, lots: [lot(74, 35, 79, 36, { style: "arch", state: "building", color: STONE, eave: 70, cap: 0, slope: 0, ab: [74, 35, 79, 36] })] }], {
  parts: [
    [74, 35, 75.5, 36],
    [75.5, 35, 77.5, 35.2],
    [75.5, 35.2, 77.5, 36],
    [77.5, 35, 79, 36],
  ],
});
// The street runs on through the arch's opening.
function archOpening(b) {
  if (b.style !== "arch") return;
  paint(M.STREET, 75.5, 35, 77.5, 36);
  if (b.state !== "done") for (const x of [75.75, 77.25]) paint(M.LOT, x, 35, x + 0.25, 35.5); // footings of the two centering posts
}
archOpening(buildings[buildings.length - 1]);

// ---- Baixa: the new grid north of the square ----
const cols = COLS;
const rows = [[47.5, 61], [63.5, 77], [79.5, 90]];
for (const [y0, y1] of rows)
  for (const [x0, x1] of cols) {
    if (x0 === 78 && y0 === 63.5) continue; // church
    const near = y0 === 47.5 && x0 >= 50 && x1 <= 102;
    block(x0, y0, x1, y1, { state: near ? "done" : pick(["done", "mixed", "mixed", "site"]) }); // most of the Baixa was still being built
  }

// The parish church of São Julião, rebuilt, with two bell towers.
complex([
  {
    name: "Igreja de São Julião",
    landmark: true,
    lots: [
      lot(79, 66, 85.5, 76, { style: "church", color: WHITE, eave: 56, slope: 10, cap: 22 }),
      // the towers two tiles wide with a porch of two and a half tiles between them, so that the portal is seen
      lot(79, 63.5, 81, 66, { style: "church", color: WHITE, eave: 112, slope: 16, cap: 58, roof: "slate" }),
      lot(83.5, 63.5, 85.5, 66, { style: "church", color: WHITE, eave: 112, slope: 16, cap: 58, roof: "slate" }),
      // The front of the church between the towers, flush with theirs, so that it is seen whole: the portal, its pediment and the
      // round window over it. People come to it across the forecourt painted in front.
      lot(81, 63.5, 83.5, 66, { style: "church", color: WHITE, eave: 84, slope: 8, cap: 12, front: true }),
    ],
  },
]);
paint(M.LOT, 78, 63.5, 86.5, 77);
paint(M.SQUARE, 80, 62.5, 84.5, 63.5); // the forecourt (adro) in front of the portal, a tile deep

// Three parish towers over the roofs of the Baixa, each in the place of one house (a house finished in 1765, the nearest
// to the place given: one that was a ruin or a plot stays what it was, so no home, shop or building site is lost).
// The house keeps its number, its door, its shop and its roof; a bell tower rises out of the middle of the roof (a campanário,
// as on the parish houses of Lisbon), two tiles square, with its belfry, a clock and a spire. (Over the whole lot, which is
// three or four tiles wide, a tower of this height came out as a squat block, not a tower.)
// A tall slender tower, 1.2 tiles square, on the front of the house on the street: from the cobbles to the cupola, the portal at its
// foot (the house's front being flush with it). Walls to 120, a bell cupola of 34 on them; seen over the 64 to 72 px roofs of the Augusta.
// The lantern on a river tower's dome: 26 px of wall and a cap of 12 over it, 38 over the dome, with a gilt ball on the point.
export const LANTERN = { wall: 26, rise: 12 };
export const BELFRY = { wall: 120, rise: 34, hw: 0.6 };
function parishTower(at, name, cap) {
  const [px, py] = at;
  const sideOf = (l) => (matAt((l.x0 + l.x1) / 2, l.y0 - 0.3) === M.STREET ? "S" : matAt(l.x1 + 0.3, (l.y0 + l.y1) / 2) === M.STREET ? "E" : null);
  const best = buildings
    .filter((b) => b.zone === "baixa" && b.style === "pombal" && b.state === "done" && !b.landmark && b.lis.length === 1)
    .map((b) => ({ b, l: complexes[b.ci].lots[b.lis[0]] }))
    .filter(({ l }) => Math.min(l.x1 - l.x0, l.y1 - l.y0) >= 2.5 && l.x1 !== 75 && l.x0 !== 78 && sideOf(l))
    .sort((p, q) => Math.hypot(p.b.x - px, p.b.y - py) - Math.hypot(q.b.x - px, q.b.y - py))[0];
  best.l.tower = true;
  best.l.capKind = cap; // (each its own cap: a lead cupola, a stone pyramid, an open lantern)
  best.l.side = sideOf(best.l); // which of the two faces the camera sees is on the street: the tower stands flush with it
  Object.assign(best.b, { name, landmark: true });
}
parishTower([65, 62], "Torre de Santa Justa", "cupola");
parishTower([112, 58], "Torre da Madalena", "pyramid");
parishTower([92, 70], "Torre de São Nicolau", "lantern");

// ---- West: the Arsenal behind the shipyard ----
for (const [y0, y1] of [[22.5, 33], [35.5, 45]])
  for (const [x0, x1] of [[0, 11], [13, 24], [26, 37], [39, 47]])
    block(x0, y0, x1, y1, { color: pick([WHITE, WHITE, STONE, FACADES[1]]), eave: pick([40, 52]) });
// Open sheds where the timber is cut.
for (const [x0, x1] of [[1, 8], [14.5, 20], [26.5, 32], [38.5, 46]]) complex([{ name: "Telheiro do Arsenal", lots: [lot(x0, 15, x1, 19.5, { style: "shed", color: hex("#9a7a58"), eave: 20, slope: 8, cap: 14 })] }]);

// ---- East: customs warehouses, Casa dos Bicos and the Alfândega blocks ----
for (const [x0, x1] of [[105, 116], [118, 129], [144, 150]]) complex([{ name: "Armazém da Alfândega", lots: [lot(x0, 4.5, x1, 11, { style: "warehouse", color: pick([STONE, WHITE, FACADES[0]]), eave: 32, slope: 8 })] }]);
complex([{ name: "Casa dos Bicos", landmark: true, lots: [lot(131, 5, 142, 10.5, { style: "bicos", color: hex("#d9d2bf"), eave: 34, slope: 9 })] }]);
for (const [y0, y1] of [[13.5, 28], [30.5, 45]])
  for (const [x0, x1] of [[105, 116], [118, 129], [131, 142], [144, 150]]) block(x0, y0, x1, y1, { state: pick(["done", "mixed", "mixed", "site"]) });

export function buildingLots(b) {
  return b.lis.map((li) => complexes[b.ci].lots[li]);
}
// A building changes state: its lots, and the ground under them.
export function setBuilding(b, state) {
  b.state = state;
  for (const l of buildingLots(b)) {
    l.state = state;
    if (state === "ruin") l.found = "ruin"; // (a house that falls is built up again from its ruin, not as the cage it was)
    paint(state === "plan" ? M.SITE : M.LOT, l.x0, l.y0, l.x1, l.y1);
  }
  archOpening(b);
}
export const findBuilding = (re) => buildings.find((b) => re.test(b.name));

// The ground at (x, y), and whether it is water.
export const groundAt = matAt;
export const waterAt = (x, y) => matAt(x, y) === M.WATER;
