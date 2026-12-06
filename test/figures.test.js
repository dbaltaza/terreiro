// The people's pictures: the refactor into poses.js, people.js and figures.js changed no pixel (a), the anchors of FIG say where the
// figure is (b), life.js keeps no number of the figure's height (c), the people of the run are the same (d), and the strips are cheap.
import "./helpers/seed7.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "./helpers/pixels.js";
import { recordStrips, recordRun } from "./helpers/record.js";
import * as P from "../src/people.js";

const { KINDS, FW, FH, FIG, LAYOUT, BASE_N, ACT_N, HIT, LEGACY_SIZE, baseStrip, actionStrip } = P;
const fixture = (n) => JSON.parse(readFileSync(new URL("./fixtures/" + n, import.meta.url), "utf8"));
const LOOKS = [1, 77, 4242, 9, 31];
// every opaque pixel of the first `frames` pictures of a strip, as [frame, x, y]
function opaque(c, frames) {
  const out = [];
  for (let f = 0; f < frames; f++) for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (c.img.data[(y * c.width + f * FW + x) * 4 + 3] > 0) out.push([f, x, y]);
  return out;
}
const loadsOf = (kind) => [undefined, ...new Set([null, ...(KINDS[kind].load || [])])];

test("(a) at the old size, every strip of the base fixture has the same pixels as before the split", { skip: !LEGACY_SIZE }, () => {
  const base = fixture("strips-base.json");
  LEGACY_SIZE.on = true;
  try {
    const now = recordStrips();
    assert.equal(Object.keys(now).length, Object.keys(base).length);
    const bad = Object.keys(base).filter((k) => base[k] !== now[k]);
    assert.deepEqual(bad.slice(0, 5), [], `${bad.length} strips changed`);
  } finally {
    LEGACY_SIZE.on = false;
  }
});

test("(b) FIG.headTop is the top row of the tallest standing figure, and FIG.body holds every pixel of the base strips", () => {
  let top = Infinity;
  const [bx0, by0, bx1, by1] = FIG.body;
  for (const kind of Object.keys(KINDS))
    for (const look of LOOKS)
      for (const load of loadsOf(kind)) {
        const c = baseStrip(kind, look, load, 1765);
        for (const [f, x, y] of opaque(c, 2 * BASE_N)) {
          const dx = x - FW / 2,
            dy = y - FIG.foot;
          assert.ok(dx >= bx0 && dx + 1 <= bx1 && dy >= by0 && dy + 1 <= by1, `${kind} ${look} ${load} frame ${f}: pixel ${dx},${dy} is outside ${FIG.body}`);
          if (f === LAYOUT.idle[0]) top = Math.min(top, y);
        }
      }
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
