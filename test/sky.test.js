// The colour the scene is tinted by through the day: daylight, the rose of dawn, the gold and orange of
// the evening, and the blue of the night.
import test from "node:test";
import assert from "node:assert/strict";
import { skyTint } from "../src/time.js";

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
