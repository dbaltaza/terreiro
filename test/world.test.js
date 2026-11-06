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

// ---- the landmarks (visual pass, task 7) ----
import { buildingLots } from "../src/world.js";
import { initShops, shops } from "../src/shops.js";
import { findHomes } from "../src/agents.js";
import { WORKS } from "../src/works.js";

test("the Torreões stand 84 px to the eave, under a dome 56 px high", () => {
  for (const re of [/Torreão do Paço/, /Torreão Oriental/]) {
    const [l] = buildingLots(findBuilding(re));
    assert.equal(l.eave, 84);
    assert.equal(l.cap, 56);
  }
});

test("the church's towers are two tiles wide, its front between them is flush with theirs, and a forecourt before it can be walked", () => {
  const lots = buildingLots(findBuilding(/Igreja de São Julião/));
  const towers = lots.filter((l) => l.eave >= 70 && !l.front).sort((a, b) => a.x0 - b.x0);
  assert.equal(towers.length, 2);
  for (const t of towers) assert.equal(t.x1 - t.x0, 2);
  assert.equal(towers[1].x0 - towers[0].x1, 2.5, "the front between them is 2.5 wide");
  const front = lots.find((l) => l.front);
  assert.equal(front.y0, towers[0].y0, "flush with the towers");
  const mid = (towers[0].x1 + towers[1].x0) / 2;
  for (const dx of [-2, -1, 0, 1, 2]) assert.ok(walk[cellAt(mid + dx, towers[0].y0 - 0.5)], `forecourt at ${dx}`);
  assert.ok(path(SQUARE, cellAt(mid, towers[0].y0 - 0.5)), "from the square to the church's door");
});

test("three parish towers stand in the Baixa, each on one house, and nobody's home or shop is lost with them", () => {
  const towers = buildings.filter((b) => /^Torre /.test(b.name));
  assert.equal(towers.length, 3);
  for (const b of towers) {
    const [l] = buildingLots(b);
    assert.equal(b.landmark, true);
    assert.equal(b.zone, "baixa");
    assert.equal(b.state, "done");
    assert.equal(l.tower, true, "a bell tower stands on its front");
    assert.ok(l.side === "S" || l.side === "E", "flush with the front the camera sees, on a street");
    assert.equal(b.style, "pombal", "still a house with a door on the street, for its people and its shop");
  }
  // Before the towers the map had 292 homes and 59 shops in houses (measured at the base commit): the homes counted by the game's own
  // `findHomes` (the first is the Paço's door, which is not a house).
  initShops();
  const homes = findHomes().length - 1;
  assert.equal(homes, 292);
  assert.equal(shops.filter((s) => s.b).length, 59);
  assert.equal(buildings.length, 456, "no building was added or taken away: old saves name houses by number");
});

test("fronts on the Rua Augusta stand 64 px to the eave, and the corner lots of its blocks 8 px higher, each under its own roof", () => {
  const lots = complexes.flatMap((c) => c.lots).filter((l) => l.style === "pombal" && (l.x1 === 75 || l.x0 === 78) && l.y0 >= 47.5 && l.y1 <= 61 && l.x0 !== 78.5 && !l.tower);
  assert.ok(lots.length > 6);
  for (const l of lots) assert.ok(l.eave === 64 || l.eave === 72, `${l.x0},${l.y0}: ${l.eave}`);
  assert.ok(lots.some((l) => l.eave === 72), "a corner lot");
});

test("a great public work is never offered the block a parish tower stands in", () => {
  const towerBlocks = new Set(buildings.filter((b) => b.landmark && /^Torre /.test(b.name)).map((b) => b.ci));
  assert.equal(towerBlocks.size, 3);
  const city = { prestige: 1000, sites: [], worksDone: [], t: 0 };
  for (const kind of ["theatre", "granary", "hospital", "convent", "poorhouse", "school", "garden"]) {
    const offered = Object.values(WORKS[kind].places(city)).flat();
    for (const [x, y] of offered) {
      const ci = complexes.findIndex((c) => x > c.bbox[0] && x < c.bbox[2] && y > c.bbox[1] && y < c.bbox[3]);
      assert.ok(!towerBlocks.has(ci), `${kind} offered at ${x},${y}`);
    }
  }
});
