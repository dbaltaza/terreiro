// The clean-up pass: what looked like a fault in the pictures. Blue-and-yellow fronts are rare, tiles leave
// the plaster round a window plain, a blind gable is a wall in shadow, the ledger starts closed, the bells
// ring in the belfries.
import test from "node:test";
import assert from "node:assert/strict";
import { ageLook } from "../src/economy.js";
import { wall, gableEnd, prepareWalls } from "../src/buildings.js";
import { complexes } from "../src/world.js";
import { hex } from "../src/iso.js";

const house = () => complexes.flatMap((c) => c.lots).find((l) => l.style === "pombal" && l.state === "done" && l.eave >= 48 && l.x1 - l.x0 >= 3);
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];

test("blue-and-yellow tiles are on at most one house in twenty", () => {
  const l = house();
  let yellow = 0,
    tiled = 0;
  for (let id = 0; id < 1000; id++) {
    const look = ageLook(1900, id, l);
    if (look.tiles) tiled++;
    if (look.tiles === "yellow") yellow++;
  }
  assert.ok(tiled > 300, `many fronts are still tiled (${tiled})`);
  assert.ok(yellow / 1000 <= 0.05, `${yellow} of 1000 houses are blue-and-yellow`);
});

test("a tiled front leaves plain plaster within 2 px of every window's frame", () => {
  const l = house();
  // (the house on its own: in its block its south side stands against a site, and is a bare party wall)
  prepareWalls({ lots: [l], holes: [], bbox: [l.x0, l.y0, l.x1, l.y1], parts: [[l.x0, l.y0, l.x1, l.y1]] });
  const plain = { ...l, tiles: undefined },
    tiled = { ...l, tiles: "blue" };
  const glass = [hex("#34505c"), hex("#7fb2b5")];
  const isGlass = (c) => glass.some((g) => g.every((v, i) => v === c[i]));
  // the south face of the house, a pixel at a time (16 to a tile), from the street up to the eave
  const W = Math.round((l.x1 - l.x0) * 16),
    H = l.eave;
  const at = (lot, i, v) => wall(lot, 0, "S", l.x0 + (i + 0.5) / 16, l.y0, v);
  const A = [],
    B = [];
  for (let v = 0; v < H; v++) {
    A.push([]);
    B.push([]);
    for (let i = 0; i < W; i++) (A[v][i] = at(plain, i, v + 0.5)), (B[v][i] = at(tiled, i, v + 0.5));
  }
  let windows = 0,
    patterned = 0;
  for (let v = 0; v < H; v++)
    for (let i = 0; i < W; i++) {
      if (A[v][i].join() !== B[v][i].join()) patterned++;
      if (!isGlass(A[v][i])) continue;
      windows++;
      for (let dv = -3; dv <= 3; dv++)
        for (let di = -3; di <= 3; di++) {
          const a = A[v + dv]?.[i + di],
            b = B[v + dv]?.[i + di];
          if (a && b) assert.equal(b.join(), a.join(), `tile pattern at ${di},${dv} from a pane at ${i},${v}`);
        }
    }
  assert.ok(windows > 20, "there are windows to look at");
  assert.ok(patterned > 100, "and the tiles are drawn elsewhere on the front");
});

test("a blind gable end is the wall in shadow: darker and browner than the front", () => {
  const l = house();
  const g = gableEnd(l, l.x0 + 1, l.y0, l.eave + 5);
  assert.ok(lum(g) < lum(l.color) * 0.75, `too bright: ${g}`);
  assert.ok(g[2] < g[0], "warm, not the cold of a blue wall");
});

test("the ledger is closed when the game opens, on a wide screen too", async () => {
  let html = "";
  const stub = new Proxy(function () {}, { get: (_, p) => (p === "hidden" ? false : p === Symbol.toPrimitive ? () => "" : stub), apply: () => stub, set: () => true });
  globalThis.document = { body: { insertAdjacentHTML: (_, h) => (html += h) }, querySelector: () => stub, querySelectorAll: () => [] };
  globalThis.innerWidth = 1600;
  globalThis.addEventListener = () => {};
  const { initLedger } = await import("../src/ledger.js");
  initLedger({}, [], {});
  const tag = html.match(/<aside id="ledger"[^>]*>/)?.[0];
  assert.ok(tag, "the panel is made");
  assert.match(tag, /\bhidden\b/);
});
