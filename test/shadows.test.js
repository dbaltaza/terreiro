// The shadows on the ground: a tall block on the open square, under different suns.
import test from "node:test";
import assert from "node:assert/strict";
import { NX, NY, R, W } from "../src/world.js";
import { setShadowCasters, shadeMap, shadeOver, SHADE_R } from "../src/ground.js";
import { toScreen } from "../src/iso.js";
import { sunAt } from "../src/time.js";

const w = NX * (SHADE_R / R);
const heights = new Float32Array(w * NY * (SHADE_R / R));
for (let j = (20 - W.y0) * SHADE_R; j < (21 - W.y0) * SHADE_R; j++) for (let i = (76 - W.x0) * SHADE_R; i < (77 - W.x0) * SHADE_R; i++) heights[j * w + i] = 100;
setShadowCasters(heights);
const at = (map, x, y) => map[Math.floor((y - W.y0) * SHADE_R) * w + Math.floor((x - W.x0) * SHADE_R)];

test("at noon a block's shadow falls to the north of it, and not to the south", () => {
  const m = shadeMap(sunAt(12));
  assert.equal(at(m, 76.5, 22), 255);
  assert.equal(at(m, 76.5, 18), 0);
});

test("it swings from the west in the morning to the east in the evening", () => {
  const morning = shadeMap(sunAt(9)),
    evening = shadeMap(sunAt(15));
  // (on the block's diagonals: at nine the sun is south-east of it, at three south-west)
  assert.equal(at(morning, 75, 22), 255, "north-west at nine");
  assert.equal(at(morning, 78, 22), 0);
  assert.equal(at(evening, 78, 22), 255, "north-east at three");
  assert.equal(at(evening, 75, 22), 0);
});

test("its edge is sharp at the foot of the block and opens into a penumbra further off", () => {
  const m = shadeMap(sunAt(12));
  const partial = (y) => {
    let n = 0;
    for (let x = 74; x < 79; x += 1 / SHADE_R) {
      const a = at(m, x, y);
      if (a > 0 && a < 255) n++;
    }
    return n;
  };
  assert.ok(partial(24) > partial(21.3), `near ${partial(21.3)}, far ${partial(24)}`);
});

test("nothing falls on the river, nor under the block itself", () => {
  const m = shadeMap(sunAt(12));
  assert.equal(at(m, 76.5, 20.5), 0);
  assert.equal(at(m, 30, -20), 0);
});

// Something standing on the ground (the market hall) takes the shadows on itself, each of its pixels at its own
// height: `zs` gives the height of the surface seen at each pixel of its picture, below zero where there is none.
test("a shadow falls on what stands in its way, up to the height the sun still clears", () => {
  const [sx, sy] = toScreen(76.5, 22); // two tiles north of the block's foot
  const near = (z) => {
    const zs = new Float32Array(9).fill(-1);
    zs[4] = z; // the middle pixel of three by three
    return shadeOver(sunAt(12), { sx: Math.floor(sx) - 1, sy: Math.floor(sy - z) - 1, w: 3, h: 3, zs })[4];
  };
  assert.equal(near(0), 255, "at its foot");
  assert.equal(near(30), 255, "part of the way up");
  assert.equal(near(90), 0, "above the shadow, in the sun");
  const empty = shadeOver(sunAt(12), { sx: 0, sy: 0, w: 1, h: 1, zs: new Float32Array([-1]) });
  assert.equal(empty[0], 0, "no surface, no shade");
});

// A building's own pixels know which way they face: `kinds` holds 1 a south wall, 2 an east wall, 3 to 6 the
// south, east, west and north slopes of a roof, 7 something flat.
const onePixel = (x, y, z, kind, h) => {
  const [sx, sy] = toScreen(x, y);
  return shadeOver(sunAt(h), { sx: Math.floor(sx), sy: Math.floor(sy - z), w: 1, h: 1, zs: new Float32Array([z]), kinds: new Uint8Array([kind]) })[0];
};

test("a wall facing away from the sun is in shade, and one facing it is not", () => {
  // well away from the block, in the open
  assert.equal(onePixel(40, 25, 20, 2, 16), 255, "an east wall in the afternoon");
  assert.ok(onePixel(40, 25, 20, 2, 8) < 60, `an east wall in the morning: ${onePixel(40, 25, 20, 2, 8)}`);
  assert.equal(onePixel(40, 25, 20, 1, 12), 0, "a south wall at noon");
});

test("a wall dims as the sun swings round to graze it", () => {
  assert.ok(onePixel(40, 25, 20, 1, 7) > onePixel(40, 25, 20, 1, 10));
  assert.ok(onePixel(40, 25, 20, 1, 10) > onePixel(40, 25, 20, 1, 12));
});

test("the shadow of one building falls on the wall of another", () => {
  // two tiles north of the block, on a south wall, at noon; and well above the shadow's reach
  assert.equal(onePixel(76.5, 23, 30, 1, 12), 255);
  assert.equal(onePixel(76.5, 23, 95, 1, 12), 0);
});

test("a roof's slope is not shaded by the cells of its own roof", () => {
  // a long ridge running east and west: the south slope, under the noon sun
  const h = new Float32Array(heights.length);
  for (let j = (30 - W.y0) * SHADE_R; j < (34 - W.y0) * SHADE_R; j++)
    for (let i = (70 - W.x0) * SHADE_R; i < (80 - W.x0) * SHADE_R; i++) {
      const y = W.y0 + (j + 0.5) / SHADE_R;
      h[j * w + i] = 50 + 9 * Math.min(y - 30, 34 - y);
    }
  setShadowCasters(h);
  assert.equal(onePixel(75, 31, 59, 3, 12), 0);
  setShadowCasters(heights);
});

test("a chimney-sized stack throws its own small shadow on the roof beside it", () => {
  const h = new Float32Array(heights.length);
  const put = (x, y, v) => (h[Math.floor((y - W.y0) * SHADE_R) * w + Math.floor((x - W.x0) * SHADE_R)] = v);
  for (let j = (30 - W.y0) * SHADE_R; j < (40 - W.y0) * SHADE_R; j++) for (let i = (70 - W.x0) * SHADE_R; i < (80 - W.x0) * SHADE_R; i++) h[j * w + i] = 50;
  // two cells by two, eight pixels above a flat roof
  for (const a of [0, 0.125]) for (const b of [0, 0.125]) put(75 + a, 35 + b, 58);
  setShadowCasters(h);
  assert.equal(onePixel(75.1, 35.2, 50, 7, 12), 255, "just north of it at noon");
  assert.equal(onePixel(75.1, 34.5, 50, 7, 12), 0, "south of it, in the sun");
  assert.equal(onePixel(77, 35.2, 50, 7, 12), 0, "well to one side");
  setShadowCasters(heights);
});

test("the cornice throws a strip of shadow down a sunlit wall: deep with the sun high, thin with it low", () => {
  const under = (z, u, h) => {
    const [sx, sy] = toScreen(40, 25);
    return shadeOver(sunAt(h), { sx: Math.floor(sx), sy: Math.floor(sy - z), w: 1, h: 1, zs: new Float32Array([z]), kinds: new Uint8Array([1]), unders: new Uint8Array([u]) })[0];
  };
  assert.equal(under(40, 4, 12), 255, "just below the cornice at noon");
  assert.equal(under(40, 12, 12), 0, "further down the wall");
  assert.ok(under(40, 1, 12) < 255, "the cornice itself stands in the sun");
  assert.equal(under(40, 6, 12), 255, "six pixels down at noon");
  assert.ok(under(40, 6, 8) < 255, "with the sun low the strip is thinner");
});

test("with the sun low the long edge of a shadow is stippled across a cell or so, not cut in steps; at noon it is as it was", () => {
  // (along a row of the grid the full shade is one run, unless its edge is dithered)
  const runs = (m, x0, x1, y0, y1) => {
    let most = 0;
    for (let y = y0; y < y1; y += 1 / SHADE_R) {
      let n = 0,
        was = false;
      for (let x = x0; x < x1; x += 1 / SHADE_R) {
        const is = at(m, x, y) === 255;
        if (is && !was) n++;
        was = is;
      }
      most = Math.max(most, n);
    }
    return most;
  };
  const low = runs(shadeMap(sunAt(18.8)), 77, 92, 17, 22);
  assert.ok(low > 1 && low <= 6, `${low}`); // (a stipple a cell or two across, not noise)
  assert.equal(runs(shadeMap(sunAt(12)), 74, 79, 21, 26), 1);
});
