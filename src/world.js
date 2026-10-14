// The map: ground materials, building complexes and their lots. Lisbon, about 1765.
import { rng, hex } from "./iso.js";

export const R = 4; // ground cells per tile (1 m)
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

function paint(m, x0, y0, x1, y1) {
  for (let j = Math.max(0, (y0 - W.y0) * R); j < Math.min(NY, (y1 - W.y0) * R); j++)
    for (let i = Math.max(0, (x0 - W.x0) * R); i < Math.min(NX, (x1 - W.x0) * R); i++)
      mat[j * NX + i] = m;
}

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

const r = rng(1765);
const pick = (a) => a[Math.floor(r() * a.length)];

// Pombaline plaster colours, muted to sit with the Thronglets palette.
const FACADES = ["#d6ae66", "#e0d0ab", "#d39a83", "#e4ddcb", "#b8bc97", "#a8b7b6", "#dbc08a", "#c98f6e"].map(hex);
const OCHRE = hex("#dcae5c");
const WHITE = hex("#e2dccb");
const STONE = hex("#cfc6ae");

export const complexes = [];
export const empties = []; // lots cleared of ruins, waiting to be built

function complex(lots, opts = {}) {
  const bbox = lots.reduce(
    (b, l) => [Math.min(b[0], l.x0), Math.min(b[1], l.y0), Math.max(b[2], l.x1), Math.max(b[3], l.y1)],
    [Infinity, Infinity, -Infinity, -Infinity],
  );
  const c = { lots, holes: opts.holes || [], bbox, parts: opts.parts || [bbox] };
  complexes.push(c);
  for (const l of lots) paint(M.LOT, l.x0, l.y0, l.x1, l.y1);
  return c;
}

function lot(x0, y0, x1, y1, o) {
  return { x0, y0, x1, y1, eave: 52, slope: 9, cap: 17, roof: "tile", style: "pombal", state: "done", group: 0, ...o };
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

const STATE = {
  done: () => "done",
  mixed: () => (r() < 0.62 ? "done" : r() < 0.6 ? "cage" : "empty"),
  site: () => (r() < 0.25 ? "cage" : r() < 0.35 ? "ruin" : "empty"),
};

// A Pombaline block: lots around an inner courtyard.
function block(x0, y0, x1, y1, o = {}) {
  const d = 3.5,
    state = STATE[o.state || "done"],
    out = [],
    e0 = empties.length;
  const add = (a, b, c, e) => {
    const s = state();
    if (s === "empty") return empties.push([a, b, c, e, r() < 0.5 ? M.SITE : M.GRASS]);
    out.push(
      lot(a, b, c, e, {
        state: s,
        eave: o.eave || pick([52, 52, 52, 52, 40, 64]),
        color: o.color || pick(FACADES),
        style: o.style || "pombal",
      }),
    );
  };
  if (x1 - x0 >= 2 * d + 1.5 && y1 - y0 >= 2 * d + 1.5) {
    for (const [a, b] of cuts(x0, x1)) add(a, y1 - d, b, y1);
    for (const [a, b] of cuts(x0, x1)) add(a, y0, b, y0 + d);
    for (const [a, b] of cuts(y0 + d, y1 - d)) add(x0, a, x0 + d, b);
    for (const [a, b] of cuts(y0 + d, y1 - d)) add(x1 - d, a, x1, b);
  } else if (x1 - x0 > y1 - y0) for (const [a, b] of cuts(x0, x1)) add(a, y0, b, y1);
  else for (const [a, b] of cuts(y0, y1)) add(x0, a, x1, b);
  paint(M.LOT, x0, y0, x1, y1);
  for (const [a, b, c, e, m] of empties) if (a >= x0 && c <= x1 && b >= y0 && e <= y1) paint(m, a, b, c, e);
  // People can walk into a cleared lot, so such a block is sorted lot by lot, not as one box.
  if (out.length) complex(out, { parts: empties.length > e0 ? out.map((l) => [l.x0, l.y0, l.x1, l.y1]) : [[x0, y0, x1, y1]] });
}

// ---- Ground ----
paint(M.WATER, W.x0, W.y0, W.x1, 0);
// Ribeira das Naus: the royal shipyard and its beach.
paint(M.YARD, 0, 0, 47, 20);
paint(M.BEACH, 0, -4, 44, 0);
for (const x of [9, 21, 33]) paint(M.SLIP, x, -4, x + 4, 14);
paint(M.QUAY, 44, 0, 152, 3.5);
paint(M.SQUARE, 59, 3.5, 93, 36);
paint(M.STEPS, 72.5, -3, 79.5, 0); // Cais da Pedra
paint(M.STEPS, 121, -3, 124, 0);
paint(M.PIER, 112, -14, 114.5, 0);

// ---- Terreiro do Paço: the arcaded wings around the square ----
{
  const wing = { style: "praca", color: OCHRE, eave: 48 };
  const lots = [];
  for (const [a, b] of cuts(12.5, 45, [6, 7, 8])) lots.push(lot(50, a, 59, b, wing));
  lots.push(lot(59, 36, 63.5, 45, wing), lot(66, 36, 75, 45, wing), lot(78, 36, 86.5, 45, wing), lot(89, 36, 93, 45, wing));
  for (const [a, b] of cuts(12.5, 45, [6, 7, 8])) lots.push(lot(93, a, 102, b, { ...wing, state: b <= 25 ? "cage" : "done" }));
  complex(lots, {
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
  const tower = { ...wing, eave: 64, slope: 13, cap: 46, roof: "slate" };
  complex([lot(50, 4, 59, 12.5, tower)]);
  complex([lot(93, 4, 102, 12.5, { ...tower, state: "cage" })]);
}

// The Arco da Rua Augusta, begun but far from finished: a wide facade standing on the square in front of
// the head of Rua Augusta. People walk under it, so it is sorted in four pieces: each pier,
// the timber centering at its south face, and the vault.
complex([lot(74, 35, 79, 36, { style: "arch", state: "building", color: STONE, eave: 70, cap: 0 })], {
  parts: [
    [74, 35, 75.5, 36],
    [75.5, 35, 77.5, 35.2],
    [75.5, 35.2, 77.5, 36],
    [77.5, 35, 79, 36],
  ],
});
paint(M.STREET, 75.5, 35, 77.5, 36);
for (const x of [75.75, 77.25]) paint(M.LOT, x, 35, x + 0.25, 35.5); // footings of the two centering posts

// ---- Baixa: the new grid north of the square ----
const cols = [[0, 11], [13, 24], [26, 37], [39, 47], [50, 63.5], [66, 75], [78, 86.5], [89, 102], [105, 116], [118, 129], [131, 142], [144, 150]];
const rows = [[47.5, 61], [63.5, 77], [79.5, 90]];
for (const [y0, y1] of rows)
  for (const [x0, x1] of cols) {
    if (x0 === 78 && y0 === 63.5) continue; // church
    const near = y0 === 47.5 && x0 >= 50 && x1 <= 102;
    block(x0, y0, x1, y1, { state: near ? "done" : pick(["done", "mixed", "mixed", "site"]) }); // most of the Baixa was still being built
  }

// A rebuilt parish church with two bell towers.
complex([
  lot(79, 66, 85.5, 76, { style: "church", color: WHITE, eave: 56, slope: 10, cap: 22, group: 0 }),
  lot(79, 63.5, 81.5, 66, { style: "church", color: WHITE, eave: 80, slope: 16, cap: 30, group: 1, roof: "slate" }),
  lot(83, 63.5, 85.5, 66, { style: "church", color: WHITE, eave: 80, slope: 16, cap: 30, group: 2, roof: "slate" }),
]);
paint(M.LOT, 78, 63.5, 86.5, 77);

// ---- West: the Arsenal behind the shipyard ----
for (const [y0, y1] of [[22.5, 33], [35.5, 45]])
  for (const [x0, x1] of [[0, 11], [13, 24], [26, 37], [39, 47]])
    block(x0, y0, x1, y1, { color: pick([WHITE, WHITE, STONE, FACADES[1]]), eave: pick([40, 52]) });
// Open sheds where the timber is cut.
for (const [x0, x1] of [[1, 8], [14.5, 20], [26.5, 32], [38.5, 46]])
  complex([lot(x0, 15, x1, 19.5, { style: "shed", color: hex("#9a7a58"), eave: 20, slope: 8, cap: 14 })]);

// ---- East: customs warehouses, Casa dos Bicos and the Alfândega blocks ----
for (const [x0, x1] of [[105, 116], [118, 129], [144, 150]])
  complex([lot(x0, 4.5, x1, 11, { style: "warehouse", color: pick([STONE, WHITE, FACADES[0]]), eave: 32, slope: 8 })]);
complex([lot(131, 5, 142, 10.5, { style: "bicos", color: hex("#d9d2bf"), eave: 34, slope: 9 })]);
for (const [y0, y1] of [[13.5, 28], [30.5, 45]])
  for (const [x0, x1] of [[105, 116], [118, 129], [131, 142], [144, 150]])
    block(x0, y0, x1, y1, { state: pick(["done", "mixed", "mixed", "site"]) });
