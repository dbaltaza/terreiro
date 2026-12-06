// The river: its tones and how they run into each other, how its light goes by the hour, and how a boat lies in it.
import test from "node:test";
import assert from "node:assert/strict";
import { waterTone, WATER_STEPS, belowWall, runsOutSoft, rippleAt } from "../src/ground.js";
import { glintWeight, waterGlow, mirrored, rowShift, PIVOT, eveningWater, waterGrade, pathRows, swellColour, eveningRipples, pathGlow, chopHalves } from "../src/reflect.js";
import { RIG_LEFT, hiddenWater } from "../src/boatshadow.js";
import { sunAt, skyTint } from "../src/time.js";
import { W } from "../src/world.js";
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

test("the dither goes half a tile across each threshold in open water, a seam between flat tones, and the deeper tone only gains", () => {
  for (const { at, across } of WATER_STEPS.slice(1)) {
    assert.equal(across, 0.5);
    const deeper = (d) => {
      let n = 0;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (key(waterTone(d, x, y)) !== key(waterTone(at - 0.8, 0, 0))) n++;
      return n;
    };
    assert.equal(deeper(at - 0.25), 0, "none at one side");
    assert.equal(deeper(at + 0.25), 16, "all at the other");
    for (let n = 0; n < 10; n++) assert.ok(deeper(at - 0.25 + (n + 1) * 0.05) >= deeper(at - 0.25 + n * 0.05), `at ${n}`);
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
    assert.equal(seen(at - 0.1), 2, "a little before it");
    assert.equal(seen(at + 0.1), 2, "and a little after");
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

// ---- the river at evening ----
const hue = ([r, g, b]) => ({ r, g, b, sage: g > r && g >= b });
const underTint = (tone, c, a, t) => tone.map((v, i) => ((v * (1 - a) + c[i] * a) * t[i]) / 255);

test("at sunset the water lands on gold towards the sun and violet away from it, never on sage", () => {
  for (const h of [18, 18.5, 19.1]) {
    const t = skyTint(h),
      { near, far, alpha } = eveningWater(t);
    for (const tone of TONES) {
      const gold = hue(underTint(tone, near, alpha, t)),
        dusk = hue(underTint(tone, far, alpha, t));
      assert.ok(!gold.sage && !dusk.sage, `${h}: ${JSON.stringify([gold, dusk])}`);
    }
    const deep = TONES.at(-1),
      gold = hue(underTint(deep, near, alpha, t)),
      dusk = hue(underTint(deep, far, alpha, t));
    assert.ok(gold.r > gold.g && gold.g > gold.b, `gold at ${h}: ${JSON.stringify(gold)}`);
    assert.ok(dusk.b > dusk.g && dusk.r >= dusk.g, `violet at ${h}: ${JSON.stringify(dusk)}`);
    assert.ok(gold.r + gold.g + gold.b > 1.5 * (dusk.r + dusk.g + dusk.b), "and brighter on the sun's side");
  }
});

test("the plain tint of the deep tone is what lands on green: more blue goes than green", () => {
  const t = skyTint(19.1),
    [r, g, b] = TONES.at(-1).map((v, i) => (v * t[i]) / 255);
  assert.ok(g > r && g > b, `${[r, g, b]}`);
});

test("the water's evening goes with the sun: none by day or by night", () => {
  assert.equal(waterGrade(12), 0);
  assert.equal(waterGrade(22), 0);
  assert.equal(waterGrade(19), 1);
  assert.ok(waterGrade(17.5) > 0 && waterGrade(17.5) < 1);
});

const path = (sun, water = () => true) => pathRows(sun, water);
const west = { dx: -0.98, dy: -0.2, rise: 1, strength: 1 };

test("the sun's path is rows of glints on the pixel grid, thick in the middle and thinning to nothing", () => {
  const rows = path(west),
    n = Math.hypot(west.dx, west.dy),
    across = [0, 0, 0];
  assert.ok(rows.length > 600 * 4, `${rows.length / 4}`);
  for (let k = 0; k < rows.length; k += 4) {
    const [sx, sy, len] = rows.slice(k, k + 4),
      A = sx / 16,
      B = (sy - 8) / 8,
      x = (A + B) / 2,
      y = (A - B) / 2,
      off = Math.abs((x - PIVOT[0]) * west.dy - (y - PIVOT[1]) * west.dx) / n;
    assert.ok(Number.isInteger(sx) && Number.isInteger(sy));
    assert.equal(Math.abs(sy % 6), 0, "rows");
    assert.ok([1, 3, 6].includes(len));
    assert.ok(off < 9.4, `${off}`); // (a glint is shaken up to half a step off its place)
    across[off < 3 ? 0 : off < 6 ? 1 : 2]++;
  }
  assert.ok(across[0] > across[1] && across[1] > across[2], `${across}`);
});

test("the sun's path lies only on water", () => {
  assert.equal(path(west, () => false).length, 0);
});

test("towards the map's ends a tone dissolves over many more tiles than off the square", () => {
  const { at } = WATER_STEPS[1],
    soft = runsOutSoft(W.x0 + 2);
  assert.equal(runsOutSoft(76), 1);
  assert.ok(soft > 4);
  const both = (d, s) => {
    const seen = new Set();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) seen.add(key(waterTone(d, x, y, s)));
    return seen.size;
  };
  assert.equal(both(at + 0.75, 1), 1, "three quarters of a tile past the threshold, plain");
  assert.equal(both(at + 0.75, soft), 2, "and there, still dithering");
});

test("the water turns quickly, for on the way from blue to gold it is grey: in hand by the time the tint has begun", () => {
  assert.ok(waterGrade(17) < 0.2, "at five it has barely begun");
  assert.equal(waterGrade(17.7), 1);
});

// ---- the river at evening is darker than the stone, and its light is in the sun's path ----
const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
const QUAY = hex("#cdc4ad");
// (This guards the grade's values, under the tint alone: the path's glow, the paler ripple row and the scene's own
// darkening are not in it. The picture is judged from shots.)
test("at every hour of the evening the open water stays at least 15% darker than the quay's paving", () => {
  for (let h = 16.5; h <= 21; h += 0.1) {
    const t = skyTint(h),
      quay = lum(QUAY.map((v, i) => (v * t[i]) / 255)),
      g = waterGrade(h),
      w = eveningWater(t);
    for (const c of [w.near, w.middle, w.far])
      for (const tone of TONES.slice(1)) {
        const water = lum(underTint(tone, c, w.alpha * g, t));
        assert.ok(water <= 0.85 * quay, `${h.toFixed(1)}: ${water.toFixed(0)} against ${quay.toFixed(0)}`);
      }
  }
});
test("the evening's grade lets the teal show through, and the glow is the path's", () => {
  assert.ok(eveningWater(skyTint(18.5)).alpha <= 0.55);
});
test("the path's glints sparkle: shaken off the lattice, and of three lengths, the long ones down its middle", () => {
  const rows = path(west),
    n = Math.hypot(west.dx, west.dy),
    phase = new Set(),
    lens = { mid: [], edge: [] };
  for (let k = 0; k < rows.length; k += 4) {
    const [sx, sy, len] = rows.slice(k, k + 4),
      x = (sx / 16 + (sy - 8) / 8) / 2,
      y = (sx / 16 - (sy - 8) / 8) / 2,
      off = Math.abs((x - PIVOT[0]) * west.dy - (y - PIVOT[1]) * west.dx) / n;
    phase.add(((sx % 10) + 10) % 10);
    assert.ok([1, 3, 6].includes(len), `${len}`);
    (off < 3 ? lens.mid : off > 6 ? lens.edge : []).push(len);
  }
  assert.ok(phase.size >= 8, `${[...phase]}`);
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  assert.ok(mean(lens.mid) > mean(lens.edge) + 1, `${mean(lens.mid)} ${mean(lens.edge)}`);
});
test("the swell takes the evening's colour by degrees, never at a jump", () => {
  for (let h = 16; h < 21; h += 0.02) {
    const a = swellColour(h),
      b = swellColour(h + 0.02);
    for (let i = 0; i < 4; i++) assert.ok(Math.abs(a[i] - b[i]) <= (i < 3 ? 6 : 0.02), `${h.toFixed(2)}: ${a} → ${b}`);
  }
  assert.notDeepEqual(swellColour(12), swellColour(19));
});

// ---- marks on the water: ripples drawn, not dither ----
test("ripples are short level dashes, a lighter row with a darker one right under it", () => {
  let dashes = 0;
  for (let y = 0; y < 400; y++) {
    let run = 0;
    for (let x = 0; x < 600; x++) {
      const m = rippleAt(x, y, 2);
      if (m === 1 && x === run) run = -1e9; // (a dash cut by the picture's edge)
      if (m === 1) {
        run++;
        assert.equal(rippleAt(x, y + 1, 2), -1, `under ${x},${y}`);
      } else if (run < 0) run = 0;
      else if (run) {
        assert.ok(run >= 3 && run <= 5, `${run} at ${x},${y}`);
        dashes++;
        run = 0;
      }
    }
  }
  assert.ok(dashes > 200, `${dashes}`);
});
test("ripples are thicker near the quay than offshore, and none on the rim", () => {
  const count = (d) => {
    let n = 0;
    for (let y = 0; y < 300; y++) for (let x = 0; x < 300; x++) if (rippleAt(x, y, d) === 1) n++;
    return n;
  };
  assert.ok(count(2) > 2 * count(20), `${count(2)} ${count(20)}`);
  assert.ok(count(20) > 0);
  assert.equal(count(0.3), 0);
  assert.equal(rippleAt(17.5, 40.5, 2), rippleAt(17, 40, 2), "a pixel sampled at its middle is the same pixel");
});

test("away from the sun the evening water is a dusky rose and a mauve, not a neutral slate", () => {
  for (const h of [17.8, 18.5, 19.2, 19.8, 20.1]) {
    const t = skyTint(h),
      w = eveningWater(t),
      mid = underTint(TONES[1], w.middle, w.alpha, t),
      far = underTint(TONES[1], w.far, w.alpha, t);
    assert.ok(mid[0] > mid[2] + 4 && mid[0] > mid[1] + 8, `middle at ${h}: ${mid.map(Math.round)}`);
    assert.ok(far[2] > far[1] && far[0] > far[1] + 4, `away at ${h}: ${far.map(Math.round)}`);
  }
});
test("the evening water has its own marks: darker ripple rows over a few hundredths of it, only on the water", () => {
  const all = eveningRipples(() => true),
    none = eveningRipples(() => false);
  assert.equal(none.length, 0);
  let px = 0;
  for (let k = 0; k < all.length; k += 3) {
    assert.ok(Number.isInteger(all[k]) && Number.isInteger(all[k + 1]));
    assert.ok(all[k + 2] >= 2 && all[k + 2] <= 7);
    px += all[k + 2];
  }
  const area = all.area;
  assert.ok(px / area > 0.03 && px / area < 0.1, `${px / area}`);
});
test("the evening chop thins out toward where it ends far out on the river, so its end is not a line", () => {
  const band = (y0) => eveningRipples((x, y) => y >= y0 && y < y0 + 3 && x > W.x0 && x < W.x1).length;
  const near = band(W.y0 - 15),
    far = band(W.y0 - 59);
  assert.ok(near > 50, `${near}`);
  assert.ok(far < near * 0.1, `near ${near}, far ${far}`);
});
test("from afar half the chop rows are drawn, judged by the zoom and not by the screen's pixel density", () => {
  assert.equal(chopHalves(0.5, 1), 1);
  assert.equal(chopHalves(1, 2), 1); // zoom 0.5 on a screen of density 2: still from afar
  assert.equal(chopHalves(1, 1), 2);
  assert.equal(chopHalves(2, 2), 2);
  assert.equal(chopHalves(0.5), 1); // (no density given: one)
});
test("the path's glow deepens to gold as the sun goes down: stronger, and less white", () => {
  const a = pathGlow(18),
    b = pathGlow(19.3);
  assert.ok(b.alpha > a.alpha, `${a.alpha} ${b.alpha}`);
  assert.ok(b.rgb[1] / b.rgb[0] < a.rgb[1] / a.rgb[0] && b.rgb[2] < a.rgb[2]);
  assert.equal(pathGlow(12).alpha, 0);
});
