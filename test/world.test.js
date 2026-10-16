// The scene a run starts from: the Terreiro do Paço in 1765, drawn by hand, the same in every run.
import test from "node:test";
import assert from "node:assert/strict";
import { complexes, buildings, matAt, M, AREAS, findBuilding } from "../src/world.js";
import { keepReachable, walk, cellAt, nearestFree, path } from "../src/grid.js";
import { ARCADE_SHOPS, STALLS, BERTHS, stand, YARD, BOARD, PACO, CHURCH, FOUNTAINS, FISH_LANDING, landing, CUSTOMS, GUARD_POST, STROLL, PATROL, front, behind, STATUE } from "../src/places.js";
import { makeSites } from "../src/economy.js";

keepReachable();
const SQUARE = cellAt(76, 26);
const reach = ([x, y], r = 3) => {
  const c = nearestFree(x, y, r, true);
  return c >= 0 && !!path(SQUARE, c);
};

test("no two lots overlap, inside one complex or across complexes", () => {
  const lots = complexes.flatMap((c) => c.lots);
  const over = (a, b) => a.x0 < b.x1 - 1e-6 && b.x0 < a.x1 - 1e-6 && a.y0 < b.y1 - 1e-6 && b.y0 < a.y1 - 1e-6;
  for (let i = 0; i < lots.length; i++) for (let j = i + 1; j < lots.length; j++) assert.ok(!over(lots[i], lots[j]), `lots ${i} and ${j} overlap`);
});

test("the square opens onto a quay above the river, with the steps of the Cais da Pedra", () => {
  assert.equal(matAt(76, 20), M.SQUARE);
  assert.equal(matAt(76, 1.5), M.QUAY);
  assert.equal(matAt(76, -1.5), M.STEPS);
  assert.equal(matAt(76, -10), M.WATER);
  assert.equal(matAt(-1, 20), -1, "nothing beyond the edge");
});

test("the city of 1765 is half rebuilt: houses, timber cages, ruins and cleared plots", () => {
  const n = (st) => buildings.filter((b) => b.state === st).length;
  for (const st of ["done", "cage", "ruin", "plan"]) assert.ok(n(st) > 5, `${st}: ${n(st)}`);
  for (const re of [/Arco do Triunfo/, /Paço da Ribeira/, /Igreja de São Julião/, /Casa dos Bicos/]) assert.ok(findBuilding(re), String(re));
  assert.deepEqual(AREAS.map((a) => a.id).sort(), ["alfandega", "baixa", "ribeira", "terreiro"]);
});

test("people walk under the arch, along the Rua Augusta", () => {
  assert.ok(walk[cellAt(76.5, 35.5)], "the arch's opening");
  assert.ok(path(SQUARE, cellAt(76.5, 55)), "up the Rua Augusta");
});

test("every named place can be reached from the square", () => {
  const places = {
    ...Object.fromEntries(STALLS.flatMap((s) => [["front " + s.id, front(s)], ["behind " + s.id, behind(s)]])),
    ...Object.fromEntries(BERTHS.map((b) => ["berth " + b.id, stand(b)])),
    yard: YARD.door,
    board: BOARD.listen,
    paco: [PACO.x, PACO.y],
    church: CHURCH,
    customs: CUSTOMS,
    guard: GUARD_POST,
    falua: landing(FISH_LANDING.x, FISH_LANDING.y + 1),
    statue: [STATUE[0], STATUE[1] - 3],
    ...Object.fromEntries(FOUNTAINS.map((f, k) => ["fountain " + k, [f[0] + 1.2, f[1] - 1.2]])),
    ...Object.fromEntries(STROLL.map((p, k) => ["stroll " + k, p])),
    ...Object.fromEntries(PATROL.map((p, k) => ["patrol " + k, p])),
  };
  for (const [name, at] of Object.entries(places)) assert.ok(reach(at), `${name} at ${at}`);
});

test("under the arcade each counter can be stood at, and its queue runs out into the open square", () => {
  for (const s of ARCADE_SHOPS) {
    assert.ok(walk[cellAt(s.x, s.y)], `the ${s.id} counter is in the arch's mouth`);
    assert.ok(reach([s.x, s.y], 0.6), `the ${s.id} counter is reached`);
    for (let k = 0; k < 7; k++) assert.ok(walk[cellAt(s.x, s.y - 1.3 - 0.8 * k)], `place ${k} in the ${s.id} queue`);
  }
});

test("nearly every building site has a door on a street that leads to the square", () => {
  const sites = makeSites();
  const ok = sites.filter((s) => {
    const l = s.lot;
    return [[(l.x0 + l.x1) / 2, l.y0 - 0.6], [(l.x0 + l.x1) / 2, l.y1 + 0.6], [l.x0 - 0.6, (l.y0 + l.y1) / 2], [l.x1 + 0.6, (l.y0 + l.y1) / 2]].some(([x, y]) => walk[cellAt(x, y)]);
  });
  assert.ok(sites.length > 30, `${sites.length} sites`);
  assert.ok(ok.length / sites.length > 0.85, `${ok.length} of ${sites.length}`);
});
