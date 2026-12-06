// Houses and trees as they are drawn (visual pass, task 10, group C): the courtyards' pines, the party walls' gables,
// the roofs' clay by block and age, the parish towers' caps.
import test from "node:test";
import assert from "node:assert/strict";
import { complexes } from "../src/world.js";
import { prepareWalls, yardOf, PINE } from "../src/buildings.js";

const G = 8; // (the height field's cells per tile, as buildings.js has it)

// How high up a courtyard pine's trunk the block in front of it hides, worked out here on its own: along the line down the screen from
// the trunk (x + t, y - t), what stands there t tiles nearer the viewer hides the trunk up to its height less 16 px a tile. A house going
// up, a ruin or a cleared plot hides nothing (a cage is seen through, a ruin's walls are broken, a plot is open).
function hiddenUpTo(c, x, y) {
  const g = c.g;
  let hz = 0;
  for (let t = 0; t < 8; t += 1 / (2 * G)) {
    const i = Math.floor((x + t - g.bx0) * G),
      j = Math.floor((y - t - g.by0) * G);
    if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) break;
    const k = g.id[j * g.nx + i];
    if (k < 0) continue;
    const l = c.lots[k];
    if (l.state !== "done") continue;
    hz = Math.max(hz, l.eave + Math.min(l.slope * Math.max(g.d[j * g.nx + i], 0), l.cap) - 16 * t);
  }
  return hz;
}
const yardPines = (c) => {
  const yd = yardOf(c);
  if (!yd || c.parts.length !== 1) return [];
  prepareWalls(c);
  return c.g.trees.filter(([x, y, , kind]) => !kind && x > yd[0] && x < yd[2] && y > yd[1] && y < yd[3]);
};

// (A pine 60 px up, its trunk to be hidden by the houses in front, stood on a bare pole 40 to 60 px tall over every cage, ruin and
// cleared plot in front of it, and over any courtyard big enough to see into: a lollipop. A pine is now a short one on the yard's
// floor where its foot is seen, and where it is not, its crown just clears what hides its trunk.)
function checkPines(label) {
  let n = 0,
    short = 0;
  for (const c of complexes)
    for (const [x, y, top] of yardPines(c)) {
      n++;
      const hz = hiddenUpTo(c, x, y),
        bare = top - PINE.crown - PINE.cover - hz; // the trunk seen between what hides it and the crown's front rim
      assert.ok(top - hz >= PINE.crown, `${label}: the pine at ${x.toFixed(1)},${y.toFixed(1)} planted where its crown cannot be seen (top ${top}, hidden to ${hz.toFixed(0)})`);
      if (top <= PINE.short + 4) {
        short++;
        assert.ok(bare <= PINE.short, `${label}: a short pine at ${x.toFixed(1)},${y.toFixed(1)}: ${bare.toFixed(0)} px of trunk`);
      } else assert.ok(bare <= 4, `${label}: a tall pine at ${x.toFixed(1)},${y.toFixed(1)} shows ${bare.toFixed(0)} px of bare trunk`);
    }
  return { n, short };
}

test("a courtyard pine is never a crown on a bare pole: a short pine where its foot is seen, else its crown just over what hides its trunk", () => {
  const now = checkPines("1765");
  assert.ok(now.n >= 6, `${now.n} courtyard pines`);
  assert.ok(now.short >= 1 && now.short < now.n, `${now.short} of ${now.n} short ones in 1765`);
  // and with every house of the city finished, as in 1862
  const was = complexes.flatMap((c) => c.lots.map((l) => [l, l.state]));
  try {
    for (const [l] of was) if (l.state === "cage" || l.state === "ruin") l.state = "done";
    checkPines("all built");
  } finally {
    for (const [l, s] of was) l.state = s;
    for (const c of complexes) prepareWalls(c);
  }
});

// (A gable end over a lower roof took the full light of its face: on a south face, with its coping of pale stone along the slope,
// it read as a pale ski-ramp lying across the terracotta.)
import { gableColor } from "../src/buildings.js";
import { shade } from "../src/iso.js";
const lum = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
test("a gable end over a lower roof is in the shade on either face, darker than the house's own shaded front, its coping darker still", () => {
  let n = 0;
  for (const c of complexes)
    for (const l of c.lots) {
      if (l.state !== "done" || !l.color) continue;
      n++;
      const g = gableColor(l, false),
        cap = gableColor(l, true);
      assert.ok(lum(g) < lum(shade(l.color, 0.98)) * 0.8, `${l.x0},${l.y0}: the gable ${g} against the front ${l.color}`);
      assert.ok(lum(cap) < 135, `the coping ${cap}`);
    }
  assert.ok(n > 100);
});

// (By 1862 every block was the same terracotta at the same value: from zoom 0.5 a carpet. Each block now has its clay, and its
// houses are fired near it.)
import { roofClay } from "../src/buildings.js";
test("the church's nave keeps its own clay, whatever block it stands in", () => {
  const naves = complexes.flatMap((c) => (prepareWalls(c), c.lots)).filter((l) => l.style === "church" && l.roof !== "slate");
  assert.ok(naves.length >= 2);
  for (const l of naves) assert.deepEqual(roofClay(l).map(Math.round), [129, 83, 61]);
});
test("the roofs' clay goes by block: older and browner blocks, a few pale new ones, the houses of a block nearer each other than the blocks are", () => {
  const means = [];
  let inside = 0,
    m = 0;
  for (const c of complexes) {
    const ls = c.lots.filter((l) => l.style === "pombal" && !l.landmark);
    if (ls.length < 4) continue;
    prepareWalls(c);
    const v = ls.map((l) => lum(roofClay(l)));
    const mean = v.reduce((a, b) => a + b) / v.length;
    means.push(mean);
    inside += v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length;
    m++;
  }
  const all = means.reduce((a, b) => a + b) / means.length,
    between = means.reduce((a, b) => a + (b - all) ** 2, 0) / means.length;
  assert.ok(m > 30, `${m} blocks`);
  assert.ok(between > (inside / m) * 1.2, `between blocks ${between.toFixed(1)}, inside one ${(inside / m).toFixed(1)}`);
  const lo = means.filter((x) => x < all * 0.94).length,
    hi = means.filter((x) => x > all * 1.06).length;
  assert.ok(lo >= m * 0.2 && hi >= 2, `${lo} dark blocks, ${hi} pale ones, of ${m}`);
});

// (The three parish towers were one stamp: a lead cupola each. Now a lead cupola, a stone pyramid and an open lantern.)
import { capProfile } from "../src/buildings.js";
test("the three parish towers wear three different caps, each no taller than the tower's rise", async () => {
  const { BELFRY } = await import("../src/world.js");
  const towers = complexes.flatMap((c) => c.lots).filter((l) => l.tower);
  assert.equal(towers.length, 3);
  assert.deepEqual(towers.map((l) => l.capKind).sort(), ["cupola", "lantern", "pyramid"]);
  // their profiles, from the middle out: each its own, none over the rise
  const prof = (k) => Array.from({ length: 11 }, (_, i) => Math.round(capProfile(k, i / 10.5)));
  for (const k of ["cupola", "lantern", "pyramid"]) assert.ok(Math.max(...prof(k)) <= BELFRY.rise, `${k}: ${prof(k)}`);
  assert.notDeepEqual(prof("cupola"), prof("pyramid"));
  assert.notDeepEqual(prof("cupola"), prof("lantern"));
  assert.notDeepEqual(prof("pyramid"), prof("lantern"));
});
