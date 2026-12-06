// The colour the scene is tinted by through the day: daylight, the rose of dawn, the gold and orange of
// the evening, and the blue of the night.
import test from "node:test";
import assert from "node:assert/strict";
import { skyTint, sunAt } from "../src/time.js";

const white = [255, 255, 255];

test("plain daylight at noon and in the afternoon", () => {
  assert.deepEqual(skyTint(12), white);
  assert.deepEqual(skyTint(15.5), white);
});

test("the night is blue, bluer than it is red", () => {
  const [r, g, b] = skyTint(1);
  assert.ok(b > r && b > g && r < 120);
  assert.deepEqual(skyTint(23.9), skyTint(1));
});

test("dawn is rose: warmer than it is blue, and not yet daylight", () => {
  const [r, g, b] = skyTint(6.5);
  assert.equal(r, 255);
  assert.ok(g < 235 && b < g + 5, `${[r, g, b]}`);
});

test("the evening turns gold, then orange, then dusk", () => {
  const gold = skyTint(18),
    orange = skyTint(19.2),
    dusk = skyTint(20.3);
  assert.ok(gold[0] > gold[1] && gold[1] > gold[2], "gold: red over green over blue");
  assert.ok(orange[1] < gold[1] && orange[2] < gold[2], "orange: deeper than gold");
  assert.ok(dusk[2] > dusk[0], "dusk: bluer than it is red");
});

test("the colours change smoothly, never by a jump", () => {
  for (let h = 0; h < 24; h += 0.05) {
    const a = skyTint(h),
      b = skyTint((h + 0.05) % 24);
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(a[i] - b[i]) <= 12, `at ${h.toFixed(2)}: ${a} → ${b}`);
  }
});

test("a city with electric light is never quite dark: less of the tint", () => {
  const full = skyTint(1),
    lit = skyTint(1, 0.82);
  for (let i = 0; i < 3; i++) assert.ok(lit[i] > full[i] && lit[i] <= 255);
  assert.deepEqual(skyTint(12, 0.82), white);
});

// The sun through the day: where it stands (dx, dy point towards it), how long the shadows it throws are
// (rise: pixels of height for each tile of shadow, so a low sun has a small rise), and how strongly.
test("the sun rises in the east, stands south at noon and sets in the west", () => {
  const morning = sunAt(7),
    noon = sunAt(12),
    evening = sunAt(17);
  assert.ok(morning.dx > 0.8, `morning dx ${morning.dx}`);
  assert.ok(Math.abs(noon.dx) < 1e-9 && noon.dy < -0.99, `noon ${noon.dx},${noon.dy}`);
  assert.ok(evening.dx < -0.8, `evening dx ${evening.dx}`);
  assert.ok(morning.dy < 0 && evening.dy < 0, "always on the south side of the sky");
});

test("at three in the afternoon the sun is where the city's shadows were first drawn", () => {
  const s = sunAt(15);
  assert.ok(Math.abs(s.dx + 0.7071) < 0.001 && Math.abs(s.dy + 0.7071) < 0.001);
  assert.ok(Math.abs(s.rise - 16) < 0.1, `rise ${s.rise}`);
  assert.equal(s.strength, 1);
});

test("shadows are shortest at noon and long at either end of the day", () => {
  assert.ok(sunAt(12).rise > sunAt(9).rise && sunAt(9).rise > sunAt(7).rise);
  assert.ok(Math.abs(sunAt(8).rise - sunAt(16).rise) < 1e-9, "morning and evening alike");
  assert.ok(sunAt(6.2).rise >= 4, "even at sunrise a shadow has an end");
});

test("the shadows come and go with the light, and there are none at night", () => {
  assert.equal(sunAt(12).strength, 1);
  assert.equal(sunAt(1).strength, 0);
  assert.equal(sunAt(23).strength, 0);
  const dawn = sunAt(6.2).strength,
    dusk = sunAt(19.3).strength;
  assert.ok(dawn > 0 && dawn < 1, `dawn ${dawn}`);
  assert.ok(dusk > 0 && dusk < 1, `dusk ${dusk}`);
  assert.ok(sunAt(6.3).strength > sunAt(6.1).strength, "growing in the morning");
  assert.ok(sunAt(19.2).strength > sunAt(19.5).strength, "fading in the evening");
});

test("the shade takes its colour from the hour: cool by day, warm at dawn, violet at dusk", () => {
  const [r, g, b] = sunAt(12).tint;
  assert.ok(b > r && b > g, `noon ${sunAt(12).tint}`);
  const dawn = sunAt(7).tint;
  assert.ok(dawn[0] > dawn[2], `dawn ${dawn}`);
  const dusk = sunAt(19).tint;
  assert.ok(dusk[2] > dusk[1] && dusk[0] > dusk[1], `dusk ${dusk}`);
  for (const h of [6, 9, 12, 15, 18, 19.3]) for (const v of sunAt(h).tint) assert.ok(v > 85 && v < 255, `${h}: ${v}`);
});

test("shadows hold through the golden hour and go at dusk", () => {
  assert.equal(sunAt(18.8).strength, 1);
  assert.ok(sunAt(19.3).strength > 0 && sunAt(19.3).strength < 1);
  assert.equal(sunAt(19.7).strength, 0);
});
test("at sunset the shade is cooler than the light", () => {
  const [r, , b] = sunAt(18.6).tint;
  assert.ok(b > r);
  assert.ok(skyTint(19.2)[0] > skyTint(19.2)[2]);
});
test("the night is less blue-bright than before", () => {
  assert.ok(Math.max(...skyTint(1)) <= 112);
});
test("the morning's shadows are near full by half past six, as the game opens, and the evening's are as they were", () => {
  assert.ok(sunAt(6.5).strength >= 0.95, `${sunAt(6.5).strength}`);
  assert.equal(sunAt(5.6).strength, 0);
  assert.equal(sunAt(5.95).strength, 0, "no shadow from a sun still under the horizon");
  assert.equal(sunAt(17).strength, 1);
  assert.ok(Math.abs(sunAt(19.3).strength - 0.3 / 0.7) < 1e-9);
});
test("at sunset the sky leaves some blue to the light, and the shade goes violet, not brown", () => {
  const t = skyTint(19.2);
  assert.ok(t[2] >= 155 && t[1] >= 200, `${t}`);
  for (const h of [18.6, 19, 19.4]) {
    const [r, g, b] = sunAt(h).tint;
    assert.ok(b - r >= 50 && r > g, `${h}: ${[r, g, b]}`);
  }
});
