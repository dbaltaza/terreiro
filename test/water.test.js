// The river: its tones and how they run into each other, how its light goes by the hour, and how a boat lies in it.
import test from "node:test";
import assert from "node:assert/strict";
import { waterTone, WATER_STEPS, belowWall } from "../src/ground.js";
import { glintWeight, waterGlow, mirrored, rowShift, PIVOT } from "../src/reflect.js";
import { RIG_LEFT, hiddenWater } from "../src/boatshadow.js";
import { sunAt } from "../src/time.js";
import { hex } from "../src/iso.js";

const TONES = ["#6f9fa3", "#4a8292", "#417585", "#386878", "#2f5f73"].map(hex);
const key = (c) => c.join();
const cell = (d, x0 = 0, y0 = 0) => {
  const seen = new Map();
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      const k = key(waterTone(d, x0 + x, y0 + y));
      seen.set(k, (seen.get(k) || 0) + 1);
    }
  return seen;
};

test("the river has five tones, palest at the rim and deepest in mid-river, and none other", () => {
  assert.equal(WATER_STEPS.length, 4, "four thresholds between five tones");
  const inside = [0, ...WATER_STEPS.slice(0, -1).map((t, k) => (t.at + WATER_STEPS[k + 1].at) / 2), WATER_STEPS.at(-1).at + 9];
  inside.forEach((d, k) => assert.deepEqual([...cell(d).keys()], [key(TONES[k])], `at ${d} tiles from land`));
  for (let d = 0; d < 40; d += 0.13) for (const k of cell(d).keys()) assert.ok(TONES.some((t) => key(t) === k), `${k} at ${d}`);
});

test("the rim is narrow: past half a tile from land there is no pale water left", () => {
  assert.ok(WATER_STEPS[0].at <= 0.35);
  for (const k of cell(0.75).keys()) assert.notEqual(k, key(TONES[0]));
});

test("at each threshold the ordered dither shows both neighbours in a 4 x 4 cell, half and half", () => {
  WATER_STEPS.forEach(({ at }, k) => {
    const seen = cell(at);
    assert.equal(seen.size, 2, `at ${at}`);
    assert.equal(seen.get(key(TONES[k])), 8, "the shallower");
    assert.equal(seen.get(key(TONES[k + 1])), 8, "the deeper");
  });
});

test("the dither goes 1.5 tiles across each threshold in open water, and the deeper tone only gains", () => {
  for (const { at, across } of WATER_STEPS.slice(1)) {
    assert.equal(across, 1.5);
    const deeper = (d) => {
      let n = 0;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (key(waterTone(d, x, y)) !== key(waterTone(at - 0.8, 0, 0))) n++;
      return n;
    };
    assert.equal(deeper(at - 0.75), 0, "none at one side");
    assert.equal(deeper(at + 0.75), 16, "all at the other");
    for (let n = 0; n < 30; n++) assert.ok(deeper(at - 0.75 + (n + 1) * 0.05) >= deeper(at - 0.75 + n * 0.05), `at ${n}`);
  }
});

test("seen at half size the dither holds: each of the four lattices of every other pixel shows both tones across a threshold", () => {
  const { at } = WATER_STEPS[1];
  for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const seen = (d) => {
      const tones = new Map();
      for (let y = 0; y < 8; y += 2) for (let x = 0; x < 8; x += 2) tones.set(key(waterTone(d, x + ox, y + oy)), 1);
      return tones.size;
    };
    assert.equal(seen(at), 2, `at the threshold, lattice ${ox},${oy}`);
    assert.equal(seen(at - 0.3), 2, "a little before it");
    assert.equal(seen(at + 0.3), 2, "and a little after");
  }
});

test("the dither stands still on the pixel grid: the same every 4 pixels both ways, on either side of zero", () => {
  const d = WATER_STEPS[1].at;
  for (const [x, y] of [[0, 0], [1, 2], [-5, 3], [-17, -9], [1021, -404]]) {
    const c = key(waterTone(d, x, y));
    assert.equal(key(waterTone(d, x + 4, y)), c);
    assert.equal(key(waterTone(d, x, y + 4)), c);
    assert.equal(key(waterTone(d, x - 8, y - 12)), c);
    assert.equal(key(waterTone(d, x + 0.5, y + 0.5)), c, "and half a pixel in is the same pixel");
  }
});

test("the sun's path: about four times the glints in its band at the golden hours, as many as ever at noon, a third at night", () => {
  const [cx, cy] = PIVOT;
  for (const h of [7, 7.5, 17, 18, 19]) {
    const w = glintWeight(h, cx, cy, sunAt(h));
    assert.ok(w > 3.6 && w <= 4, `${w} at ${h}`);
  }
  assert.equal(glintWeight(12, cx, cy, sunAt(12)), 1);
  assert.equal(glintWeight(12, cx + 40, cy - 12, sunAt(12)), 1, "and all over the river");
  const night = glintWeight(22, cx, cy, sunAt(22));
  assert.ok(Math.abs(night - 0.3) < 1e-9, `${night}`);
});

test("the path runs along the way the sun stands, 18 tiles broad", () => {
  const h = 18,
    sun = sunAt(h),
    [cx, cy] = PIVOT,
    n = Math.hypot(sun.dx, sun.dy),
    along = [sun.dx / n, sun.dy / n],
    across = [-along[1], along[0]];
  const at = (a, b) => glintWeight(h, cx + along[0] * a + across[0] * b, cy + along[1] * a + across[1] * b, sun);
  assert.ok(at(40, 0) > 3.6, "far along it");
  assert.ok(at(-40, 0) > 3.6, "either way");
  assert.ok(at(0, 8) > 1.5 && at(0, 8) < at(0, 0), "thinning towards its edge");
  assert.ok(Math.abs(at(0, 12) - 1) < 1e-9, "and outside it, as ever");
  assert.ok(Math.abs(at(0, -12) - 1) < 1e-9);
});

test("the river's own light at evening: none by day, most about half past six, gone by night", () => {
  assert.equal(waterGlow(12), 0);
  assert.equal(waterGlow(22), 0);
  assert.equal(waterGlow(3), 0);
  assert.ok(waterGlow(18.5) >= waterGlow(18) && waterGlow(18.5) >= waterGlow(19));
  assert.ok(waterGlow(17.5) < waterGlow(18.5) && waterGlow(19.8) < waterGlow(18.5));
  assert.ok(waterGlow(17.5) > 0);
});

test("a boat in the water: flipped about her waterline, every other row dropped", () => {
  const line = 40;
  assert.equal(mirrored(line, 40), 40, "the waterline stays");
  assert.equal(mirrored(line, 39), -1, "one row up is dropped");
  assert.equal(mirrored(line, 38), 41);
  assert.equal(mirrored(line, 20), 50, "so she is half as tall upside down");
  assert.equal(mirrored(line, 41), -1, "what lies below the waterline has no reflection");
});

test("the ripples shake a reflection's rows in pairs, a pixel at most, and in time", () => {
  for (let row = 0; row < 40; row += 2) {
    const s = rowShift(row, 1.3);
    assert.ok(Number.isInteger(s) && Math.abs(s) <= 1, `${s}`);
    assert.equal(rowShift(row + 1, 1.3), s, "two rows go together");
  }
  const at = (t) => Array.from({ length: 20 }, (_, r) => rowShift(r * 2, t)).join();
  assert.notEqual(at(0), at(0.5), "and they move");
});

test("the rig's shadow lies at half the strength it had, near her and far", () => {
  assert.ok(Math.abs(RIG_LEFT[0] - 0.7 / 2) < 1e-9);
  assert.ok(Math.abs(RIG_LEFT[1] - 0.2 / 2) < 1e-9);
});

test("the dark under a wall: right below a quay's wall, not where a beach or the lowest step comes down to the water", () => {
  assert.equal(belowWall(100, -0.1), 2, "two pixels under the quay at the east of the square");
  assert.equal(belowWall(100, -0.45), 8, "the last of the band");
  assert.equal(belowWall(100, -0.6), 0, "and no further");
  assert.equal(belowWall(20, -4.6), 0, "the beach of the Ribeira");
  assert.equal(belowWall(75, -3.1), 0, "the lowest step of the Cais da Pedra");
});

test("the water a pier stands in front of on the screen is not water to draw on", () => {
  assert.ok(hiddenWater(111.7, -6), "just behind the pier, half a tile off");
  assert.ok(!hiddenWater(111.3, -6), "further behind it, in plain sight");
  assert.ok(!hiddenWater(113, -14.3), "off its end, in front of it");
  assert.ok(!hiddenWater(76, -18), "in mid-river");
});
