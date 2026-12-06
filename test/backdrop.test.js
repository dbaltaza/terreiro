// The world past the edge of the map: a far city in haze, three landmarks in their right places, the river going on.
import test from "node:test";
import assert from "node:assert/strict";
import { backdropLayout, farShore, beyondRiver, aerial, farClearness, eveningLight, landDim, crest, skyLight, skyBand, airColour, eveningTone, dayTone, farFade, farHaze, farWarmth, veilSteps, throughVeil, BACKDROP, FAR_WATER, HAZE } from "../src/backdrop.js";
import { pixel, WATER_TONES, riverRunsOut, WATER_STEPS } from "../src/ground.js";
import { W } from "../src/world.js";
import { toScreen, hex } from "../src/iso.js";
import { skyTint } from "../src/time.js";

const layout = backdropLayout();
const boxes = layout.tiers.flatMap((t) => t.boxes);
const named = (n) => layout.landmarks.find((l) => l.name === n);

test("the far city is in three tiers, each paler than the one before", () => {
  assert.equal(layout.tiers.length, 3);
  for (const t of layout.tiers) assert.ok(t.boxes.length > 40, `${t.boxes.length} boxes`);
  const sat = (c) => Math.max(...c) - Math.min(...c);
  const [a, b, c] = layout.tiers.map((t) => sat(hex(t.clay)));
  assert.ok(a > b && b > c);
});

test("nothing of it falls inside the map", () => {
  for (const b of boxes) assert.ok(b.x1 <= W.x0 || b.x0 >= W.x1 || b.y1 <= W.y0 || b.y0 >= W.y1, JSON.stringify(b));
  for (const l of layout.landmarks) assert.ok(l.x < W.x0 || l.x > W.x1 || l.y > W.y1, l.name);
});

test("all of it stands on land: nothing in the river", () => {
  for (const b of boxes) {
    assert.ok(b.y0 > farShore(b.x0) && b.y0 > farShore(b.x1), JSON.stringify(b));
    assert.ok(!beyondRiver((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2));
  }
});

test("past the east edge it lies in front of the map, and no roof reaches back over the edge", () => {
  for (const b of boxes) {
    if (b.x0 < W.x1 || b.y0 >= W.y1) continue;
    assert.ok(b.x0 >= W.x1 + (b.z + b.eave + b.cap) / 16, JSON.stringify(b));
  }
});

test("the three landmarks are there, and rise above the houses round them", () => {
  assert.deepEqual(layout.landmarks.map((l) => l.name).sort(), ["carmo", "castelo", "se"]);
  for (const l of layout.landmarks) {
    assert.ok(l.rise > l.z + 30, `${l.name} stands on its ground and above it`);
    const near = boxes.filter((b) => Math.hypot((b.x0 + b.x1) / 2 - l.x, (b.y0 + b.y1) / 2 - l.y) < 30);
    assert.ok(near.length > 0, `${l.name} has houses round it`);
    for (const b of near) assert.ok(b.z + b.eave + b.cap < l.rise, `${l.name}: ${JSON.stringify(b)}`);
  }
  assert.ok(named("castelo").rise > named("carmo").rise && named("carmo").rise > named("se").rise, "the castle highest, on the higher hill");
});

test("each is where it is in Lisbon, seen from the Terreiro (76, 20)", () => {
  const bearing = (l) => (Math.atan2(l.x - 76, l.y - 20) * 180) / Math.PI;
  // (between the compass and the Baixa's own grid, which runs twenty degrees west of north: see the note in backdrop.js)
  assert.ok(bearing(named("castelo")) > 20 && bearing(named("castelo")) < 45, `Castelo ${bearing(named("castelo"))}`);
  assert.ok(bearing(named("se")) > 50 && bearing(named("se")) < 75, `Sé ${bearing(named("se"))}`);
  assert.ok(bearing(named("carmo")) < -15 && bearing(named("carmo")) > -40, `Carmo ${bearing(named("carmo"))}`);
  assert.ok(named("se").x > named("castelo").x && named("se").y < named("castelo").y, "the Sé below the castle and to the east of it");
  // on the screen: the Carmo left of the castle, the Sé under it
  const [cs, ct] = toScreen(named("castelo").x, named("castelo").y);
  const [ms] = toScreen(named("carmo").x, named("carmo").y);
  const [, st] = toScreen(named("se").x, named("se").y);
  assert.ok(ms < cs && st > ct);
});

test("the layout is the same each time, for it is seeded", () => {
  assert.deepEqual(backdropLayout(), layout);
});

test("the bitmap is small and holds it all", () => {
  assert.ok(BACKDROP.w * BACKDROP.h * 4 <= 32 * 1024 * 1024, `${BACKDROP.w} x ${BACKDROP.h}`);
  const x1 = BACKDROP.x0 + BACKDROP.w * BACKDROP.scale,
    y1 = BACKDROP.y0 + BACKDROP.h * BACKDROP.scale;
  for (const b of boxes) {
    const [sx, sy] = toScreen(b.x0, b.y0, b.z);
    assert.ok(sx > BACKDROP.x0 - 200 && sx < x1 && sy > BACKDROP.y0 && sy < y1, JSON.stringify(b));
  }
});

test("the far shore meets the map's where the map's ends", () => {
  assert.equal(farShore(W.x0), -4, "the beach, at the west");
  assert.equal(farShore(W.x1), 0, "the quay, at the east");
  assert.ok(beyondRiver(W.x0 - 30, -40) && beyondRiver(W.x1 + 30, -40) && beyondRiver(76, W.y0 - 10));
  assert.ok(!beyondRiver(W.x0 - 30, 20) && !beyondRiver(W.x1 + 30, 40), "the land beyond the map is not river");
  assert.ok(!beyondRiver(76, 0) && !beyondRiver(76, -20), "the map's own river is the map's");
});

test("the river beyond the map is the river's deepest tone, exactly", () => {
  assert.deepEqual(hex(FAR_WATER), WATER_TONES.at(-1));
  assert.equal(FAR_WATER, "#2f5f73");
  assert.equal(HAZE, "#c7cfc9");
});

test("the river's bands run out towards the map's east and west ends, so nothing shows where it goes on", () => {
  const deepest = WATER_STEPS.at(-1).at + WATER_STEPS.at(-1).across / 2;
  assert.ok(riverRunsOut(W.x0) >= deepest && riverRunsOut(W.x1) >= deepest);
  assert.equal(riverRunsOut((W.x0 + W.x1) / 2), 0, "and off the square they are as they were");
  for (let x = W.x0; x < 60; x += 2) assert.ok(riverRunsOut(x) >= riverRunsOut(x + 2));
});

test("the map has no cut edge: below its south and east edges there is no ground", () => {
  for (const [x, y] of [[76, W.y0], [W.x1, 40], [W.x1, -20]]) {
    const [sx, sy] = toScreen(x, y);
    for (const below of [12, 20, 35]) assert.equal(pixel(sx + 0.5, sy + below + 0.5), null, `${x},${y} + ${below}`);
  }
});

test("the aerial haze: none below y 60, a fifth at most, gone by zoom 2", () => {
  assert.equal(aerial.at(12), 0);
  assert.equal(aerial.at(60), 0);
  assert.ok(Math.abs(aerial.at(92) - 0.18) < 1e-9);
  assert.ok(aerial.at(76) > 0 && aerial.at(76) < 0.18);
  assert.equal(aerial.byZoom(0.5), 1);
  assert.equal(aerial.byZoom(2), 0);
  assert.equal(aerial.byZoom(3), 0);
  assert.ok(aerial.byZoom(1.5) > 0 && aerial.byZoom(1.5) < 1);
});

test("by the hour: the far city goes further into the air when the sun is low, and the land darker at night", () => {
  assert.equal(farClearness(0), 1, "by day, as it was made");
  assert.ok(farClearness(1) < 1 && farClearness(1) > 0.5);
  assert.equal(landDim(0, 0), 0);
  assert.equal(landDim(0, 1), 1);
  assert.ok(landDim(1, 0) > 0 && landDim(1, 0) < 1);
});

test("lights at night, in clusters by the quarter, a few on the castle hill, and none close to the map", () => {
  assert.ok(layout.lights.length > 150 && layout.lights.length < 700, `${layout.lights.length}`);
  const onHill = layout.lights.filter(([sx, sy]) => {
    const x = (sx / 16 + sy / 8) / 2,
      y = (sx / 16 - sy / 8) / 2;
    return Math.hypot(x - 108, y - 98) < 22;
  });
  assert.ok(onHill.length >= 3, `on the castle hill: ${onHill.length}`);
  // clustered: the lights of the busiest tenth of the cells of 20 tiles are far more than a tenth of them all
  const cells = new Map();
  for (const [sx, sy] of layout.lights) {
    const k = `${Math.floor(sx / 640)},${Math.floor(sy / 320)}`;
    cells.set(k, (cells.get(k) || 0) + 1);
  }
  const counts = [...cells.values()].sort((a, b) => b - a),
    top = counts.slice(0, Math.max(1, Math.round(counts.length / 10))).reduce((a, b) => a + b, 0);
  assert.ok(top / layout.lights.length > 0.2, `the busiest tenth holds ${top} of ${layout.lights.length}`);
  for (const [sx, sy] of layout.lights) {
    const x = (sx / 16 + sy / 8) / 2,
      y = (sx / 16 - sy / 8) / 2;
    assert.ok(x < W.x0 || x > W.x1 || y > W.y1, `${x},${y}`);
  }
});

// The lights in a framing: the camera at (x, y) at a zoom, in a window of 1920 x 993.
const inFrame = (x, y, z) => {
  const [cx, cy] = toScreen(x, y);
  return layout.lights.filter(([sx, sy]) => Math.abs(sx - cx) < 960 / z && Math.abs(sy - cy) < 496 / z);
};
const eastBand = ([sx, sy]) => (sx / 16 + sy / 8) / 2 > W.x1;
test("at night the world does not stop at the map's edge: lights to the north and the west in the framings that matter", () => {
  const whole = inFrame(76, 28, 0.5).filter((l) => !eastBand(l));
  assert.ok(whole.length >= 40, `the whole city at 0.5, past the north and west edges: ${whole.length}`);
  assert.ok(inFrame(76, 92, 1).length >= 15, `the north edge at zoom 1: ${inFrame(76, 92, 1).length}`);
  assert.ok(inFrame(30, 40, 1).filter((l) => !eastBand(l)).length >= 10, `the west at zoom 1: ${inFrame(30, 40, 1).length}`);
  // and none where the map's own houses, which stand up to about 80 px over its back edges, could be in front of them
  for (const l of layout.lights) if (!eastBand(l)) assert.ok(behindMap(...l), `${l}`);
});
// Is a point of the screen clear above the map's back edges (the west one and the north one), by 80 px?
function behindMap(sx, sy) {
  const top = sx < 16 * W.y1 ? -sx / 2 : sx / 2 - 16 * W.y1;
  return sx < 16 * W.y0 || sx > 16 * (W.x1 + W.y1) || sy < top - 80;
}

const side = (b) => Math.min(b.x1 - b.x0, b.y1 - b.y0);
const median = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];

test("the houses shrink with distance: the nearest well under the map's own, the furthest about a third of them", () => {
  const sizes = layout.tiers.map((t) => median(t.boxes.map(side)));
  assert.ok(sizes[0] > sizes[1] && sizes[1] > sizes[2], `${sizes}`);
  assert.ok(sizes[0] <= 2.6, `the nearest, ${sizes[0]}`);
  assert.ok(sizes[2] / sizes[0] < 0.55, `the furthest against the nearest, ${sizes}`);
  const all = boxes.map(side);
  assert.ok(Math.min(...all) / median(layout.tiers[0].boxes.map(side)) < 0.4, "and the smallest about a third");
});

test("no two blocks alike: sizes, heights and roofs vary, with long houses, trees and gardens among them", () => {
  for (const t of layout.tiers) {
    const eaves = t.boxes.map((b) => b.eave);
    assert.ok(Math.max(...eaves) / Math.min(...eaves) > 1.8, "heights");
    assert.ok(new Set(t.boxes.map((b) => b.roof)).size >= 3, "roofs");
  }
  const lengths = boxes.map((b) => Math.round(Math.max(b.x1 - b.x0, b.y1 - b.y0) * 4));
  assert.ok(new Set(lengths).size > 8, "lengths");
  assert.ok(boxes.some((b) => Math.max(b.x1 - b.x0, b.y1 - b.y0) > 1.7 * side(b)), "long houses");
  assert.ok(layout.trees.length > 20 && layout.gardens.length > 3);
  for (const g of layout.gardens) assert.ok(toScreen(g.x0, g.y1, g.z)[1] >= crest(toScreen(g.x0, g.y1)[0]), "a garden is on the land, not in the air");
});

test("the Castelo and the Carmo stand above the skyline, against the air", () => {
  for (const n of ["castelo", "carmo"]) {
    const l = named(n),
      [sx, sy] = toScreen(l.x, l.y, l.rise),
      [, foot] = toScreen(l.x, l.y, l.z);
    assert.ok(sy < crest(sx) - 50, `${n}: top ${sy}, skyline ${crest(sx)}`);
    assert.ok(foot < crest(sx) + 60, `${n}: foot ${foot} is about at the skyline ${crest(sx)}`);
  }
});

test("the two on the skyline are in the framing of the whole square at zoom 1/2: the view from (76, 28)", () => {
  for (const n of ["castelo", "carmo"]) {
    const l = named(n),
      [sx, sy] = toScreen(l.x, l.y, l.rise),
      x = 960 + (sx - 1664) / 2,
      y = 496 + (sy - 384) / 2;
    assert.ok(x > 100 && x < 1840 && y > 0, `${n} at ${x}, ${y}`);
  }
});

test("the far city comes right up to the east edge: no strip wider than a street, past the river's end", () => {
  for (let y = 4; y < W.y1 - 6; y += 6) {
    const near = boxes.filter((b) => b.y0 < y + 6 && b.y1 > y).map((b) => b.x0).filter((x) => x >= W.x1);
    assert.ok(near.length && Math.min(...near) - W.x1 < 2.6, `at y ${y}: ${Math.min(...near)}`);
  }
});

test("the evening's picture comes up as the sun goes down and is gone by night", () => {
  assert.equal(eveningLight(12), 0);
  assert.equal(eveningLight(19.1), 1);
  assert.equal(eveningLight(22), 0);
  assert.equal(eveningLight(7), 0, "not at dawn: the sun is on the other side");
});

const sat = (c) => Math.max(...c) - Math.min(...c);
const parse = (s) => s.match(/\d+/g).slice(0, 3).map(Number);
const onScreenAt = (c) => [c[0], (c[1] * 196) / 255, (c[2] * 140) / 255]; // under the tint at sunset

test("at evening the far city is quiet: a clay roof in the sun has far less colour than the map's, and paler still with distance", () => {
  const clay = hex("#b8876f"),
    lit = (air) => onScreenAt(parse(eveningTone(clay, air, 0))),
    away = (air) => onScreenAt(parse(eveningTone(clay, air, 1)));
  assert.ok(sat(lit(0.32)) < 95, `${lit(0.32)}`);
  assert.ok(sat(lit(0.9)) < sat(lit(0.32)) + 1);
  assert.ok(lit(0.32)[0] > away(0.32)[0], "warm on the sun's side, darker turned from it");
  const [r, g, b] = away(0.32);
  assert.ok(r - b < lit(0.32)[0] - lit(0.32)[2], `the side turned away is cooler: ${[r, g, b]}`);
});

test("the evening's air falls from warm at the skyline to paler higher up, in a few flat tones", () => {
  assert.equal(skyBand(1000, 2000), 0, "high up, the plain air");
  assert.ok(skyBand(10, 2000) === 3, "against the skyline, the warmest");
  for (let d = 0; d < 800; d += 20) assert.ok(skyBand(d, 2000) >= skyBand(d + 20, 2000));
  assert.equal(skyBand(10, -5000), 0, "and none at the far ends");
});

test("the sky is only touched at evening and dawn: noon's air is as it was", () => {
  assert.equal(skyLight(12), 0);
  assert.equal(skyLight(22), 0);
  assert.equal(skyLight(19.1), 1);
  assert.ok(skyLight(7) > 0 && skyLight(7) < 1);
  assert.deepEqual(airColour(0), hex(HAZE));
});

test("at evening the furthest of it has gone into the air's own colour, so it has no edge against the sky", () => {
  const top = parse(eveningTone(hex("#b8876f"), 1, 0));
  assert.deepEqual(top, airColour(1).map(Math.round));
  assert.deepEqual(parse(eveningTone(hex("#b5ab98"), 1, 1)), top, "whatever it was, and whichever way it faces");
});

test("the far city's picture thins to nothing at its far end, whatever colour the air is then", () => {
  assert.equal(farFade(16 * (W.x1 + 30 + 40), 8 * (W.x1 + 30 - 40)), 1, "thirty tiles past the east edge");
  assert.equal(farFade(16 * (W.x1 + 110 + 40), 8 * (W.x1 + 110 - 40)), 0, "and past where it ends");
});

test("by day a far house has a shade side well darker than its lit one", () => {
  const wall = hex("#c4b9a2"),
    lit = parse(dayTone(wall, 0.25, 0)),
    away = parse(dayTone(wall, 0.25, 1)),
    y = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  assert.ok(y(away) < 0.8 * y(lit), `${lit} against ${away}`);
});

test("the footprints vary: a third either way, not stamped in rows", () => {
  const sides = layout.tiers[0].boxes.map((b) => b.x1 - b.x0).sort((a, b) => a - b),
    q = (f) => sides[Math.floor(f * (sides.length - 1))];
  assert.ok(q(0.9) / q(0.1) > 1.7, `${q(0.1)} to ${q(0.9)}`);
  assert.ok(new Set(sides.map((s) => Math.round(s * 10))).size > 25, "many widths");
});

test("at gold hour the near far city is warm, like the map beside it, not blue-grey", () => {
  for (const c of ["#b8876f", "#c4b9a2"]) {
    const lit = onScreenAt(parse(eveningTone(hex(c), 0.3, 0))),
      flat = onScreenAt(parse(eveningTone(hex(c), 0.3, 3)));
    assert.ok(lit[0] - lit[2] > 60, `${c} lit ${lit}`);
    assert.ok(flat[0] - flat[2] > 50, `${c} ground ${flat}`);
  }
  assert.equal(farWarmth(12), 0, "none by day");
  assert.equal(farWarmth(22), 0, "none at night");
  assert.ok(farWarmth(16.75) > 0, "it comes on with the evening's light, not after it");
});

// The far city's pictures as they show at an hour, through the veil and under the hour's tint: the day's and the evening's
// mixed as drawBeyond mixes them (the day's over the air at farClearness, the evening's over it).
function farOnScreen(c, air, face, zoom, h) {
  const eve = eveningLight(h),
    day = parse(dayTone(hex(c), air, face)),
    evening = parse(eveningTone(hex(c), air, face)),
    both = evening.map((v, i) => v * eve + day[i] * (1 - eve)),
    t = skyTint(h);
  return throughVeil(both, veilSteps(zoom, h)).map((v, i) => (v * t[i]) / 255);
}
test("through the veil at gold hour the far city is as warm as the map, from afar and close to", () => {
  const t = skyTint(17.7),
    map = hex("#c4b9a2").map((v, i) => (v * t[i]) / 255); // the map's plaster, lit, at 17:42
  for (const h of [17.2, 17.7, 18.5])
    for (const zoom of [0.5, 1, 2, 3])
      for (const face of [0, 1, 3]) {
        const warmth = (z) => {
            const [r, , b] = farOnScreen("#c4b9a2", 0.3, face, z, h);
            return r - b;
          },
          // (the side turned from the sun is meant to be cooler, towards violet, but never the air's blue)
          least = face === 1 ? 20 : 0.65 * (map[0] - map[2]);
        assert.ok(warmth(zoom) > least, `at ${h}, zoom ${zoom}, face ${face}: ${warmth(zoom)} against ${least}`);
        assert.ok(warmth(zoom) > 0.8 * warmth(0.5), `at ${h}, face ${face}: close to (zoom ${zoom}) ${warmth(zoom)}, from afar ${warmth(0.5)}`);
      }
});

test("close to, the far city goes into the air, so its coarse pixels read as mist", () => {
  assert.equal(farHaze(0.5), 0);
  assert.equal(farHaze(1), 0);
  assert.ok(farHaze(1.5) > 0.2, "coming in fast");
  assert.ok(farHaze(2) >= 0.45, "and all there by zoom 2");
  assert.equal(farHaze(3), farHaze(2));
});
