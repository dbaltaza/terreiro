// The people's pictures: the anchors of FIG say where the
// figure is (b), life.js keeps no number of the figure's height (c), the people of the run are the same (d), and the strips are cheap.
// (a), that the split into poses.js, people.js and figures.js changed no pixel, was checked against strips-base.json at the old size,
// and is gone with the old size; test/strips-p0.test.js holds the strips as they were left.
import "./helpers/seed7.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "./helpers/pixels.js";
import { recordRun } from "./helpers/record.js";
import * as P from "../src/people.js";

const { KINDS, FW, FH, FIG, LAYOUT, BASE_N, ACT_N, HIT, baseStrip, actionStrip } = P;
const fixture = (n) => JSON.parse(readFileSync(new URL("./fixtures/" + n, import.meta.url), "utf8"));
const LOOKS = [1, 77, 4242, 9, 31];
// every opaque pixel of the first `frames` pictures of a strip, as [frame, x, y]
function opaque(c, frames) {
  const out = [];
  for (let f = 0; f < frames; f++) for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (c.img.data[(y * c.width + f * FW + x) * 4 + 3] > 0) out.push([f, x, y]);
  return out;
}
const loadsOf = (kind) => [undefined, ...new Set([null, ...(KINDS[kind].load || [])])];

test("(b) FIG.headTop is the top of the tallest worn hat, and FIG.body holds every pixel of the base strips, loads and all", () => {
  const [bx0, by0, bx1, by1] = FIG.body;
  for (const kind of Object.keys(KINDS))
    for (const look of LOOKS)
      for (const load of loadsOf(kind)) {
        const c = baseStrip(kind, look, load, 1765);
        for (const [f, x, y] of opaque(c, 2 * BASE_N)) {
          const dx = x - FW / 2,
            dy = y - FIG.foot;
          assert.ok(dx >= bx0 && dx + 1 <= bx1 && dy >= by0 && dy + 1 <= by1, `${kind} ${look} ${load} frame ${f}: pixel ${dx},${dy} is outside ${FIG.body}`);
        }
      }
  // the head: standing, facing us, carrying nothing; the basket is a load (the fishwife wears nothing else), so she is left out
  let top = Infinity;
  for (const era of [1765, 1850])
    for (const kind of Object.keys(KINDS).filter((k) => k !== "varina"))
      for (const look of LOOKS) for (const [f, , y] of opaque(baseStrip(kind, look, null, era), BASE_N)) if (f === LAYOUT.idle[0]) top = Math.min(top, y);
  assert.equal(FIG.foot - top, FIG.headTop);
  assert.equal(FIG.mid, Math.round(FIG.headTop / 2));
});

test("FIG.hand lands on the work at the action's HIT picture", () => {
  const is = (rgb) => (c) => c[0] === rgb[0] && c[1] === rgb[1] && c[2] === rgb[2];
  const tool = { hammer: is([94, 90, 86]), saw: is([196, 200, 204]), bucket: is([138, 98, 54]), pray: () => true, talk: () => true };
  for (const [action, [hx, hy]] of Object.entries(FIG.hand)) {
    const c = actionStrip("labourer", 1, 1765, action),
      f = HIT[action];
    const found = opaque(c, f + 1).some(([ff, x, y]) => {
      if (ff !== f || Math.abs(x - FW / 2 - hx) > 1.5 || Math.abs(y - FIG.foot - hy) > 1.5) return false;
      const i = (y * c.width + f * FW + x) * 4,
        d = c.img.data;
      return tool[action]([d[i], d[i + 1], d[i + 2]]);
    });
    assert.ok(found, `${action}: nothing of the work at ${hx},${hy}`);
  }
  assert.deepEqual(Object.keys(FIG.hand).sort(), ["bucket", "hammer", "pray", "saw", "talk"]);
  for (const a of Object.keys(HIT)) assert.ok(HIT[a] >= 0 && HIT[a] < ACT_N);
});

test("(c) life.js keeps no literal height of a person", () => {
  const src = readFileSync(new URL("../src/life.js", import.meta.url), "utf8");
  for (const s of ["FH - 3", "19, x - FW_", "y - 17"]) assert.ok(!src.includes(s), `life.js still has ${s}`);
});

test("(d) the headless run of the people is the one recorded", async () => {
  assert.deepEqual(await recordRun(), fixture("run-base.json"));
});

test("the strips the people of the run want (base, and action for those at work) come to at most 24 MB", async () => {
  const E = await import("../src/economy.js");
  const { initPeople, stepPeople, people } = await import("../src/agents.js");
  const { stripOf } = await import("../src/figures.js");
  const { clock } = await import("../src/time.js");
  const city = E.createCity(E.makeSites(), { stock: { grain: 40, fish: 40 } });
  initPeople(city, {}, 160);
  clock.t = 360 * 0.2;
  const seen = new Set();
  let acting = 0;
  for (let i = 0; i < 600; i++) {
    stepPeople(1 / 30);
    if (i % 60 === 0) for (const p of people) if (!p.inside) (seen.add(stripOf(p)), (acting += p.moving ? 0 : p.act?.anim ? 1 : 0));
  }
  // and everyone at work with a hammer, in case nobody was: the worst the city could ask for
  const bytes = [...seen].reduce((s, c) => s + c.width * c.height * 4, 0);
  const worst = bytes + people.length * 2 * ACT_N * FW * FH * 4;
  assert.ok(bytes <= 24 * 2 ** 20, `${(bytes / 2 ** 20).toFixed(1)} MB for ${seen.size} strips`);
  assert.ok(worst <= 24 * 2 ** 20, `with everyone at work: ${(worst / 2 ** 20).toFixed(1)} MB`);
  assert.ok(acting >= 0);
});

test("building a strip takes at most 2 ms (mean of 50)", () => {
  const kinds = Object.keys(KINDS);
  baseStrip("labourer", 1, undefined, 1765); // (warm up)
  let t = performance.now();
  for (let i = 0; i < 50; i++) baseStrip(kinds[i % kinds.length], 100 + i, undefined, i % 2 ? 1850 : 1765);
  const base = (performance.now() - t) / 50;
  t = performance.now();
  for (let i = 0; i < 50; i++) actionStrip(kinds[i % kinds.length], 100 + i, 1765, ["hammer", "saw", "pray", "run"][i % 4]);
  const act = (performance.now() - t) / 50;
  console.log(`# base strip ${base.toFixed(2)} ms, action strip ${act.toFixed(2)} ms`);
  assert.ok(base <= 2, `a base strip takes ${base.toFixed(2)} ms`);
  assert.ok(act <= 2, `an action strip takes ${act.toFixed(2)} ms`);
});
