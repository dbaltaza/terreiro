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
import { BELFRY } from "../src/world.js";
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
  // Every other block is marked taken for the moment, so that a tower block is the only one that could be offered; and one of them
  // is a block the offer would otherwise take (half or more of it not yet built).
  const mine = [...towerBlocks].filter((ci) => {
    const c = complexes[ci];
    return c.lots.length >= 3 && c.lots.every((l) => l.style === "pombal") && c.lots.filter((l) => buildings[l.b].state === "done").length <= c.lots.length * 0.5;
  });
  assert.ok(mine.length >= 1, "a parish tower stands in a block that is open to be taken");
  const was = complexes.map((c) => c.taken);
  complexes.forEach((c, ci) => (c.taken = !towerBlocks.has(ci) ? true : c.taken));
  try {
    const city = { prestige: 1000, sites: [], worksDone: [], t: 0 };
    for (const kind of ["theatre", "granary", "hospital", "poorhouse", "school"]) {
      const offered = Object.values(WORKS[kind].places(city)).flat();
      assert.equal(offered.length, 0, `${kind} offered at ${JSON.stringify(offered)}`);
    }
  } finally {
    complexes.forEach((c, ci) => (c.taken = was[ci]));
  }
});

test("a parish tower's dark crown stands at least 5 px high at zoom 0.25 (the cupola is 20 px or more at full size)", () => {
  assert.ok(BELFRY.rise * 0.25 >= 5, `${BELFRY.rise} px of cupola`);
  assert.ok(BELFRY.wall - 64 >= 3 * BELFRY.hw * 16, "and the shaft over a 64 px front is a tower, three times its width");
});

// ---- courtyards and streets (visual pass, task 9) ----
import { FACADES, STREETS, streetOf, quarterOf, templateOf, mat } from "../src/world.js";

// What the people's side of the game counts on, as one number each: which cells can be walked, the buildings by number,
// the homes and the shops. Task 9 draws only; these are as they were at its base (8881ff3).
function fingerprint() {
  const sum = (s) => [...s].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 0);
  let walkH = 0;
  for (let n = 0; n < walk.length; n++) walkH = (Math.imul(walkH, 31) + walk[n] * ((n % 977) + 1)) | 0;
  let matH = 0;
  for (let n = 0; n < mat.length; n++) matH = (Math.imul(matH, 31) + mat[n]) | 0;
  initShops();
  return {
    walk: walkH,
    mat: matH,
    buildings: sum(buildings.map((b) => [b.id, b.ci, b.name, b.state, b.style, b.bbox.join(","), b.levels, b.lis.join(",")].join("|")).join(";")),
    homes: sum(JSON.stringify(findHomes())),
    shops: sum(JSON.stringify(shops.map((s) => [s.key, s.b, s.x, s.y, s.door]))),
  };
}
test("the streets' colours and the houses' fronts change no walkable cell, no building, no home and no shop", () => {
  assert.deepEqual(fingerprint(), { walk: 1587041196, mat: 1108626256, buildings: 1637741781, homes: -1897929292, shops: 1271822963 });
});

import { yardOf, yardLines, LINE_Z } from "../src/buildings.js";
const key = (c) => c.join(",");
// the houses of the blocks of the grid that take their plaster from their street (the Arsenal's take its own), with their block
const streetHouses = () =>
  complexes
    .flatMap((c) => c.lots)
    .filter((l) => l.style === "pombal" && !l.tower && (l.y0 >= 47.5 || l.x0 >= 105) && l.y0 >= 13.5);
const ofHouse = (l) => quarterOf(complexes.find((c) => c.lots.includes(l)).bbox);

test("every house of a street has one of that street's three plasters, the Rua Augusta's fronts their own one, and the eight are all used", () => {
  const eight = new Set(FACADES.map(key));
  const used = new Set();
  for (const l of streetHouses()) {
    if (l.x1 === 75 || l.x0 === 78) {
      if (l.y0 >= 47.5) {
        assert.equal(key(l.color), key([0xe6, 0xd6, 0xa8]), `the Augusta's front at ${l.x0},${l.y0}`);
        continue;
      }
    }
    const pal = ofHouse(l).pal.map((i) => key(FACADES[i]));
    assert.equal(pal.length, 3);
    assert.ok(pal.includes(key(l.color)), `${l.x0},${l.y0}: ${key(l.color)} not of its street at x ${ofHouse(l).x}`);
    used.add(key(l.color));
  }
  assert.deepEqual([...used].sort(), [...eight].sort(), "the same eight plasters overall");
  // and two streets side by side never have the same three
  for (let k = 1; k < STREETS.length; k++) assert.notDeepEqual(STREETS[k].pal, STREETS[k - 1].pal, `streets ${k - 1} and ${k}`);
});

// (From afar a block is seen by its south and east fronts. Split down its middle between the streets either side of it, each
// half in another street's plasters, it read as a patchwork and no street as a colour: a whole block goes with the street its
// east front looks on, the one that is seen.)
test("a block is of one quarter: all its houses take the plasters of the street on its east side, or of the last street for the last blocks", () => {
  let blocks = 0;
  for (const c of complexes) {
    const ls = streetHouses().filter((l) => c.lots.includes(l) && !(l.x1 === 75 || l.x0 === 78));
    if (ls.length < 4) continue;
    blocks++;
    const s = quarterOf(c.bbox);
    const east = STREETS.find((t) => Math.abs(t.x0 - c.bbox[2]) < 0.6);
    assert.equal(s, east || STREETS[STREETS.length - 1], `the block at ${c.bbox}`);
    for (const l of ls) assert.ok(s.pal.map((i) => key(FACADES[i])).includes(key(l.color)), `${l.x0},${l.y0} in the block at ${c.bbox}`);
  }
  assert.ok(blocks >= 25, `${blocks} blocks`);
});

test("a street's houses are mostly its own plaster, so that the street shows from afar", () => {
  const by = new Map();
  for (const l of streetHouses()) {
    if (l.x1 === 75 || l.x0 === 78) continue;
    const s = ofHouse(l);
    const n = by.get(s) || [0, 0];
    n[0]++;
    if (key(l.color) === key(FACADES[s.pal[0]])) n[1]++;
    by.set(s, n);
  }
  const all = [...by.values()].reduce((a, [n, m]) => [a[0] + n, a[1] + m], [0, 0]);
  assert.ok(all[1] / all[0] > 0.74 && all[1] / all[0] < 0.92, `${all[1]} of ${all[0]}`);
});

test("the three fronts are chosen from where a house stands in its block, the same however it is built", () => {
  const blocks = complexes.filter((c) => c.lots.length >= 4 && c.lots.every((l) => l.style === "pombal"));
  const seen = { corner: 0, narrow: 0, plain: 0, none: 0 };
  for (const c of blocks)
    for (const l of c.lots) {
      const t = templateOf(l, c.bbox);
      seen[t || "none"]++;
      assert.equal(l.tpl, t, `${l.x0},${l.y0}: laid out as ${l.tpl}`);
      assert.equal(templateOf({ ...l, state: "ruin", eave: 40, color: [0, 0, 0] }, c.bbox), t, "not by its state, height or colour");
      const corner = (l.x0 === c.bbox[0] || l.x1 === c.bbox[2]) && (l.y0 === c.bbox[1] || l.y1 === c.bbox[3]);
      assert.equal(t === "corner", corner, `${l.x0},${l.y0}`);
    }
  for (const [k, n] of Object.entries(seen)) assert.ok(n >= 15, `${k}: ${n}`);
  assert.ok(seen.none > seen.plain, "most houses keep the Pombaline front as it was");
});

test("about one courtyard in three has washing strung across it, 32 px up, across 4 to 8 tiles; none is big enough for a floor scene", () => {
  const yards = complexes.filter((c) => yardOf(c));
  const lined = yards.filter((c) => yardLines(c));
  assert.ok(yards.length >= 25, `${yards.length} courtyards`);
  // (This is the eventual share, of the yards that can have lines: they are drawn only once the houses at both ends of a line are
  // done and the block is drawn in one part (buildings.js, addFeatures), so in 1765, with half the city in ruins and cages, fewer show.)
  const share = lined.length / yards.length;
  assert.ok(share > 0.25 && share < 0.42, `${lined.length} of ${yards.length}`);
  for (const c of lined) {
    const { yard: [x0, y0, x1, y1], lines, green } = yardLines(c);
    assert.ok(lines.length >= 1 && lines.length <= 2);
    assert.ok(green === "vine" || green === "orange");
    for (const { a, b, z } of lines) {
      assert.equal(z, LINE_Z);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      assert.ok(len >= 4 && len <= 8, `${len} tiles`);
      for (const [x, y] of [a, b]) assert.ok(x >= x0 && x <= x1 && y >= y0 && y <= y1, "inside its yard, wall to wall");
    }
    assert.equal(JSON.stringify(yardLines(c)), JSON.stringify(yardLines({ ...c, lots: c.lots.map((l) => ({ ...l, state: "done" })) })), "the same, however far its houses are built");
  }
  assert.equal(yards.filter((c) => { const [x0, y0, x1, y1] = yardOf(c); return x1 - x0 >= 8 && y1 - y0 >= 8; }).length, 0);
  assert.equal(LINE_Z, 32);
});

// ---- the fronts drawn, the washing hung, the footways (visual pass, task 9) ----
import { hex, toScreen } from "../src/iso.js";
import { wall, prepareWalls, renderComplex, HANG } from "../src/buildings.js";
import { footwayAt, footwaysFor, paving, pixel, KERB } from "../src/ground.js";
const IRON = key(hex("#2c2a31")),
  CANT = key(hex("#e2d9c2")),
  CANT_D = key(hex("#b9ad94"));
// The finished houses on the south row of a block, whose fronts on the street are their south faces, by template.
const southFronts = () => {
  const out = { corner: [], narrow: [], plain: [], none: [] };
  for (const c of complexes) {
    if (c.lots.length < 4 || !c.lots.every((l) => l.style === "pombal")) continue;
    c.lots.forEach((l, k) => {
      if (l.state === "done" && l.y0 === c.bbox[1] && !l.tower && matAt((l.x0 + l.x1) / 2, l.y0 - 0.3) === M.STREET) out[l.tpl || "none"].push({ c, l, k });
    });
  }
  return out;
};
// And those on the east row, whose fronts on the street are their east faces (the iron's first fault was on these).
const eastFronts = () => {
  const out = { corner: [], narrow: [], plain: [], none: [] };
  for (const c of complexes) {
    if (c.lots.length < 4 || !c.lots.every((l) => l.style === "pombal")) continue;
    c.lots.forEach((l, k) => {
      if (l.state === "done" && l.x1 === c.bbox[2] && !l.tower && matAt(l.x1 + 0.3, (l.y0 + l.y1) / 2) === M.STREET) out[l.tpl || "none"].push({ c, l, k, face: "E" });
    });
  }
  return out;
};
// A row of a front's pixels, `v` px up: the colours along it, from just inside one corner pilaster to the other.
function rowOf({ c, l, k, face }, v) {
  prepareWalls(c);
  const out = [];
  if (face === "E") for (let y = l.y0 + 0.2; y < l.y1 - 0.2; y += 1 / 16) out.push(key(wall(l, k, "E", l.x1, y, v)));
  else for (let x = l.x0 + 0.2; x < l.x1 - 0.2; x += 1 / 16) out.push(key(wall(l, k, "S", x, l.y0, v)));
  return out;
}
const share = (row, col) => row.filter((c) => c === col).length / row.length;

test("a corner house has a stone balcony across its first floor: a slab, balusters, a rail, from one end to the other", () => {
  const { corner, none } = southFronts();
  assert.ok(corner.length >= 5, `${corner.length} corner houses`);
  for (const h of corner) {
    assert.ok(share(rowOf(h, 16.5), CANT_D) > 0.95, `the slab, at ${h.l.x0},${h.l.y0}`);
    assert.ok(share(rowOf(h, 19.5), CANT) > 0.95, "the rail");
    const balusters = rowOf(h, 17.5);
    assert.ok(share(balusters, CANT) > 0.35 && share(balusters, CANT) < 0.65, "balusters, every other pixel");
  }
  // (a house in the middle of a row has iron balconies, one to a window, and plaster between them)
  for (const h of none) assert.ok(share(rowOf(h, 16.5), CANT_D) < 0.85, `${h.l.x0},${h.l.y0}`);
});

test("a narrow house has an iron balcony on every floor, a plain one none at all, the rest on the first floor only", () => {
  const { narrow, plain, none } = southFronts();
  assert.ok(narrow.length >= 5 && plain.length >= 3 && none.length >= 5, `${narrow.length} narrow, ${plain.length} plain, ${none.length} others`);
  const iron = (h, v) => share(rowOf(h, v), IRON) > 0.05;
  for (const h of narrow) {
    assert.ok(iron(h, 21.1), `the first floor, at ${h.l.x0},${h.l.y0}`);
    assert.ok(iron(h, 33.1), "the second");
  }
  for (const h of plain) assert.ok(!iron(h, 21.1) && !iron(h, 33.1), `none, at ${h.l.x0},${h.l.y0}`);
  for (const h of none) {
    assert.ok(iron(h, 21.1), `the first floor, at ${h.l.x0},${h.l.y0}`);
    assert.ok(!iron(h, 33.1), "and not the second");
  }
});

// (Seen on a front that runs aslant across the screen, a 1 px rail no wider than its window, the window coming down behind it, was
// read as a cross on each window: a balcony is a lit slab with its shadow under it, the bars against the wall, the rail over them,
// two pixels and more wider than the window each side, the window over the rail.)
test("an iron balcony reads as one: its slab lit, its shadow under it, its bars against the wall, its rail wider than its window", () => {
  const S = southFronts(),
    E = eastFronts();
  assert.ok(E.narrow.length >= 3, `${E.narrow.length} narrow houses with an east front on a street`);
  const narrow = [...S.narrow, ...E.narrow],
    none = [...S.none, ...E.none];
  const GLASS = key(hex("#34505c"));
  // the runs of pixels along a row that are not plain wall, as [length, whether it is cut by the end of the row]
  const runs = (row, is) => {
    const out = [];
    let n = 0;
    row.forEach((c, i) => {
      if (is(c)) n++;
      const end = is(c) ? i : i - 1;
      if (n && (!is(c) || i === row.length - 1)) out.push([n, end - n + 1 === 0 || end === row.length - 1]), (n = 0);
    });
    return out;
  };
  for (const [h, floors] of [...narrow.map((h) => [h, [0, 1]]), ...none.map((h) => [h, [0]])])
    for (const s of floors) {
      const at = `${h.l.x0},${h.l.y0}, floor ${s + 1}`,
        v = 16 + 12 * s;
      const plaster = key(h.l.color);
      const windows = runs(rowOf(h, v + 7.5), (c) => c !== plaster), // (each window in its frame, glazed or shuttered)
        rail = runs(rowOf(h, v + 5.1), (c) => c !== plaster),
        bars = rowOf(h, v + 3.6),
        slab = rowOf(h, v + 2.1),
        under = rowOf(h, v + 1.2);
      assert.ok(windows.length >= 1 && rail.length === windows.length, `${at}: a rail to each window (${rail} for ${windows})`);
      const wide = Math.max(...windows.map(([n]) => n));
      for (const [n, cut] of rail) assert.ok(cut || n >= wide + 4, `${at}: the rail ${n} px, its window ${wide}`);
      assert.equal(share(bars, GLASS), 0, `${at}: the window does not come down behind the bars`);
      assert.ok(share(bars, IRON) > 0.08 && share(bars, IRON) < share(rowOf(h, v + 5.1), IRON) * 0.6, `${at}: bars, with the wall between them`);
      assert.ok(share(slab, CANT) > 0.25, `${at}: the slab, lit`);
      assert.ok(under.filter((c, i) => slab[i] === CANT && c !== plaster && c !== CANT && c !== IRON).length > 0.8 * slab.filter((c) => c === CANT).length, `${at}: its shadow on the wall under it`);
    }
});

// The sprites are drawn on an OffscreenCanvas: here, the least of one that keeps its pixels (as in cages.test.js).
globalThis.OffscreenCanvas ??= class {
  constructor(w, h) {
    this.width = w;
    this.height = h;
    this.img = null;
  }
  getContext() {
    const c = this;
    return {
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (img) => (c.img = img),
      fillRect() {},
      fillStyle: "",
    };
  }
};

test("the washing across a courtyard is cut by the houses in front of it, and sways", async () => {
  // a courtyard of the Arsenal whose houses all stand finished, with two lines strung across it
  const c = complexes.find((c) => c.bbox.join(",") === "26,22.5,37,33");
  assert.equal(yardLines(c).lines.length, 2);
  const [part] = renderComplex(c);
  assert.equal(part.wash.length, 2, "each line, to be hung over the block");
  const px = part.canvas.img.data,
    pw = part.canvas.width;
  for (const w of part.wash) {
    // along the rope, wall to wall: each of its pixels seen, or hidden by something the block's picture has there
    let seen = 0,
      cut = 0;
    for (let i = Math.ceil(Math.min(w.a[0], w.b[0])); i < Math.max(w.a[0], w.b[0]); i++) {
      const s = (i - w.a[0]) / (w.b[0] - w.a[0]),
        j = Math.round(w.a[1] + (w.b[1] - w.a[1]) * s + w.sag * 4 * s * (1 - s)),
        sx = w.sx + i - part.sx,
        sy = w.sy + j - part.sy;
      if (w.mask[j * w.w + i]) seen++;
      else {
        cut++;
        assert.ok(px[(sy * pw + sx) * 4 + 3] > 0, `hidden at ${i},${j} with nothing in front`);
      }
    }
    assert.ok(seen > 10, `${seen} pixels of the rope seen`);
    assert.ok(cut > 10, `${cut} cut by the houses in front`);
    assert.ok(w.h <= Math.abs(w.b[1] - w.a[1]) + w.sag + HANG + 5);
  }
  // hung in four pictures, each only where the mask lets it be seen, and not all the same
  const { washOf } = await import("../src/life.js");
  const frames = [0, 0.7, 1.3, 1.9].map((t) => washOf(part, t)[0]);
  const w = part.wash[0];
  const pics = frames.map((f) => f.canvas.img.data);
  for (const p of pics)
    for (let n = 0; n < w.w * w.h; n++) if (p[n * 4 + 3]) assert.equal(w.mask[n], 1, "nothing drawn where the line is hidden");
  assert.ok(pics.some((p) => p.some((v, n) => v !== pics[0][n])), "the rags sway");
  assert.ok(pics[0].filter((v, n) => n % 4 === 3 && v).length > 30, "and are there to be seen");
});

test("a footway along every house front on a street, 0.6 to 0.8 tile wide by the street's width, round the corners; the road between", () => {
  let fronts = 0;
  for (const c of complexes)
    for (const l of c.lots) {
      if (l.style !== "pombal") continue;
      const x = (l.x0 + l.x1) / 2;
      if (matAt(x, l.y0 - 0.05) !== M.STREET || l.y0 < 12) continue;
      fronts++;
      const fw = footwayAt(x, l.y0 - 0.05);
      assert.ok(fw && fw.w >= 0.6 && fw.w <= 0.8, `in front of ${l.x0},${l.y0}`);
      assert.equal(footwayAt(x, l.y0 - fw.w - 0.05), null, "and past its kerb the road");
    }
  assert.ok(fronts > 100, `${fronts} fronts`);
  assert.equal(footwayAt(75.1, 55).w, 0.8, "the Rua Augusta, three tiles wide");
  assert.equal(footwayAt(116.1, 55).w, 0.6, "a back street, two");
  // the corner of a block (37, 61), rounded: just off it diagonally a footway, further off the crossing's road
  assert.ok(footwayAt(37.2, 61.2), "round the corner");
  assert.equal(footwayAt(37.6, 61.6), null);
});

test("no footway on a square, the quay or the river front, nor in the arch; only on a street", () => {
  for (let y = -3.875; y < 92; y += 0.25)
    for (let x = 0.125; x < 152; x += 0.25) {
      const fw = footwayAt(x, y);
      if (!fw) continue;
      assert.equal(matAt(x, y), M.STREET, `${x},${y}`);
      assert.ok(y >= 11 && !(x >= 74 && x < 79 && y >= 34.5 && y < 36.5), `${x},${y}`);
    }
});

const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const ground = (x, y) => pixel(...toScreen(x, y).map((v) => v + 0.5));
test("a footway is pale stone, its kerb a dark line, and lit along its edge where the kerb faces the south", () => {
  // the footway along a block's south front (the kerb faces south): the slab, the lit edge, the kerb, the road
  const [x, y0] = [69.3, 63.5]; // (the block 66-75 from 63.5, on the street to its south)
  const w = footwayAt(x, y0 - 0.05).w;
  const slab = lum(ground(x, y0 - w / 2)),
    lit = lum(ground(x, y0 - w + 1.5 * KERB)),
    kerb = lum(ground(x, y0 - w + 0.5 * KERB));
  let road = 0;
  for (let k = 0; k < 20; k++) road += lum(ground(x + k * 0.13, y0 - w - 0.3 - (k % 4) * 0.1)) / 20;
  assert.ok(slab > road + 40, `slab ${slab.toFixed(0)} against the road ${road.toFixed(0)}`);
  assert.ok(lit > slab, `the lit edge ${lit.toFixed(0)}`);
  assert.ok(kerb < road, `the kerb ${kerb.toFixed(0)}`);
});

test("from 1850 the footways of the Rua Augusta and round the arcades are calçada, white with a black wave; the others stay lioz", () => {
  assert.equal(footwaysFor(1849.9), "lioz");
  assert.equal(footwaysFor(1850), "calcada");
  const dark = (x0, y0) => {
    let n = 0;
    for (let y = y0; y < y0 + 6; y += 1 / 32) if (lum(ground(x0 + footwayAt(x0, y).w / 2 - 0.01 + 0.2 * Math.sin(y), y)) < 100) n++;
    return n;
  };
  const was = paving.footways;
  try {
    paving.footways = "lioz";
    assert.equal(dark(75.05, 50), 0, "the Augusta in lioz before");
    paving.footways = "calcada";
    assert.ok(dark(75.05, 50) > 4, "and its wave after");
    assert.equal(dark(116.05, 50), 0, "a back street, lioz still");
  } finally {
    paving.footways = was;
  }
});
