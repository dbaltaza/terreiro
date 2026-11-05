// The light in the houses: which windows are lit, in what tone, and when.
import test from "node:test";
import assert from "node:assert/strict";
import { TONES, houseMode, paneLit, paneTone, floorOf, glowAt, windowHours, litNow, STAIR_BAY, rowRuns } from "../src/light.js";

const hs = (n) => (n * 0.6180339887) % 1;

test("a lit pane is one of three warm tones, a dim candle to a bright room", () => {
  assert.deepEqual(TONES.map((t) => t.name), ["candle", "oil", "room"]);
  assert.deepEqual(TONES.map((t) => t.pane), ["#d98f45", "#f2b45e", "#ffd98a"]);
  for (const t of TONES) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(t.pane.slice(i, i + 2), 16));
    assert.ok(r > g && g > b, `${t.name} is warm`);
  }
});

test("tone goes by house and by floor, and every house has some of each below its top", () => {
  const seen = new Set();
  for (let n = 0; n < 200; n++) for (let f = 0; f < 4; f++) seen.add(paneTone(hs(n), f));
  assert.deepEqual([...seen].sort(), [0, 1, 2]);
  // the same house and floor, the same tone, always
  assert.equal(paneTone(0.42, 1), paneTone(0.42, 1));
  // the upper floors are never brighter than the noble floor of the same house
  for (let n = 0; n < 200; n++) assert.ok(paneTone(hs(n), 3) <= paneTone(hs(n), 1));
});

test("floors are counted from the street, thirteen pixels to a floor", () => {
  assert.equal(floorOf(16), 1);
  assert.equal(floorOf(27), 2);
  assert.equal(floorOf(40), 3);
});

test("most houses are dark, and the modes are fixed by the house alone", () => {
  const n = 4000, modes = { dark: 0, room: 0, floor: 0, stair: 0, busy: 0 };
  for (let k = 0; k < n; k++) modes[houseMode(hs(k), false)]++;
  assert.ok(modes.dark / n > 0.5 && modes.dark / n < 0.7, `dark ${modes.dark / n}`);
  for (const m of ["room", "floor", "stair"]) assert.ok(modes[m] / n > 0.05, m);
  assert.equal(houseMode(0.3, false), houseMode(0.3, false));
  // a tavern or a shop house is busy far more often
  let busy = 0;
  for (let k = 0; k < n; k++) if (houseMode(hs(k), true) === "busy") busy++;
  assert.ok(busy / n > 0.35, `busy ${busy / n}`);
});

test("a house of the stair mode lights the middle bay of every floor, and nothing else", () => {
  const lit = (u, f) => paneLit("stair", 0.5, { floor: f, u, r: 0.5 });
  assert.ok(lit(0.5, 1) && lit(0.5, 2) && lit(0.5, 3));
  assert.ok(!lit(0.5 + STAIR_BAY + 0.1, 2));
  assert.ok(!lit(0.1, 2));
});

test("a house with a lit floor lights that floor only", () => {
  for (const f of [1, 2, 3]) {
    const want = Array.from({ length: 12 }, (_, k) => k / 12).map((u) => paneLit("floor", 0.9, { floor: f, u, r: 0.2 }));
    if (want.some(Boolean)) {
      for (const g of [1, 2, 3]) if (g !== f) assert.ok(!want.some(Boolean) || !Array.from({ length: 12 }, (_, k) => paneLit("floor", 0.9, { floor: g, u: k / 12, r: 0.2 })).some(Boolean));
    }
  }
  // exactly one floor of the three is the lit one
  const floors = [1, 2, 3].filter((f) => paneLit("floor", 0.9, { floor: f, u: 0.3, r: 0.1 }));
  assert.equal(floors.length, 1);
});

test("about one pane in seven is lit at the busiest hour, as the owner approved", () => {
  let lit = 0, n = 0;
  for (let h = 0; h < 600; h++) {
    const house = hs(h), mode = houseMode(house, h % 9 === 0);
    for (let f = 1; f <= 3; f++) for (let b = 0; b < 4; b++) {
      n++;
      if (paneLit(mode, house, { floor: f, u: (b + 0.5) / 4, r: hs(h * 31 + f * 7 + b) })) lit++;
    }
  }
  assert.ok(lit / n > 0.11 && lit / n < 0.18, `${lit / n}`);
});

test("windows come on one by one from half past six to half past eight in the evening", () => {
  const ons = Array.from({ length: 500 }, (_, k) => windowHours(hs(k), hs(k * 3 + 1))).filter((w) => !w.early).map((w) => w.on);
  assert.ok(Math.min(...ons) >= 18.5 && Math.max(...ons) <= 20.5);
  assert.ok(new Set(ons.map((o) => Math.floor(o * 4))).size >= 7, "spread over the two hours");
});

test("most go out between eleven and two, and the pattern holds for a window", () => {
  const offs = Array.from({ length: 500 }, (_, k) => windowHours(hs(k), hs(k * 3 + 1))).filter((w) => !w.early).map((w) => w.off);
  assert.ok(Math.min(...offs) >= 23 && Math.max(...offs) <= 26);
  assert.deepEqual(windowHours(0.3, 0.7), windowHours(0.3, 0.7));
});

test("a few are lit before dawn, and those are not the ones lit in the evening", () => {
  const early = Array.from({ length: 2000 }, (_, k) => windowHours(hs(k), hs(k * 3 + 1))).filter((w) => w.early);
  assert.ok(early.length > 40 && early.length < 140, `${early.length}`);
  for (const w of early) assert.equal(litNow(w, 19.5), 0);
  assert.equal(litNow(early[0], early[0].on + 0.5), 1);
  assert.equal(litNow(early[0], 6.8), 0);
});

test("lit by day: never; and the evening window comes up and goes down without a jump", () => {
  const w = windowHours(0.2, 0.2);
  for (const h of [8, 12, 16, 18.2]) assert.equal(litNow(w, h), 0);
  let was = litNow(w, 18);
  for (let h = 18; h < 30; h += 0.02) {
    const v = litNow(w, h % 24);
    assert.ok(Math.abs(v - was) < 0.4, `a jump at ${h}`);
    was = v;
  }
  assert.equal(litNow(w, w.on + 0.5), 1);
  assert.equal(litNow(w, (w.off + 0.5) % 24), 0);
});

test("the glow on the wall falls off by whole pixels: strongest under the sill, nothing past two", () => {
  assert.ok(glowAt(0, 1) > glowAt(0, -1), "below the sill is the strongest");
  assert.ok(glowAt(0, 1) > glowAt(0, 2));
  assert.equal(glowAt(0, 3), 0);
  assert.equal(glowAt(3, 0), 0);
  assert.ok(glowAt(1, 0) > 0);
});

test("a pane cut by a roof's edge is drawn as only the pixels it has: runs paint nothing else", () => {
  // a picture 10 across; a 3 x 3 pane whose lower right corner a roof has taken, and a missing pixel in its second row
  const w = 10, at = (x, y) => y * w + x;
  const glass = [at(2, 1), at(3, 1), at(4, 1), at(2, 2), at(4, 2), at(2, 3), at(3, 3)];
  const runs = rowRuns(glass, w, 2, 1);
  assert.deepEqual(runs, [0, 0, 3, 1, 0, 1, 1, 2, 1, 2, 0, 2]);
  // painting the runs gives back exactly the glass, no pixel more
  const painted = [];
  for (let i = 0; i < runs.length; i += 3) for (let k = 0; k < runs[i + 2]; k++) painted.push(at(2 + runs[i + 1] + k, 1 + runs[i]));
  assert.deepEqual(painted.sort((a, b) => a - b), [...glass].sort((a, b) => a - b));
});
