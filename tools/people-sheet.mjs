// The exact view of the sprites, with no scene in the way: every kind of person is a row, every frame of both views a column
// (walking, the action, standing; towards the viewer on the left half, away on the right), at --scale, over two grounds:
// sand #c9b48c under the left half and cobble #857a69 under the right.
//   node tools/people-sheet.mjs --out DIR [--era 1765,1850] [--scale 4] [--look 1] [--action hammer] [--kinds a,b]
// Writes DIR/sheet-<era>.png. Rows are in the order of KINDS in src/people.js (more of them when trades come). Runs in node
// with the OffscreenCanvas shim of test/helpers/pixels.js. --look is the seed of the person's look (the same for all rows).
import "../test/helpers/seed7.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { png } from "./png.mjs";
await import("../test/helpers/pixels.js"); // (the canvas shim)
const { KINDS, FW, FH, FRAMES, personStrip } = await import("../src/people.js");

const arg = (name, fallback) => { const i = process.argv.indexOf("--" + name); return i > 0 ? process.argv[i + 1] : fallback; };
const out = arg("out", null);
if (!out) (console.error("usage: node tools/people-sheet.mjs --out DIR [--era 1765,1850] [--scale 4] [--look 1] [--action name] [--kinds a,b]"), process.exit(2));
const eras = arg("era", "1765,1850").split(",").map(Number);
const scale = Number(arg("scale", 4));
const look = Number(arg("look", 1));
const action = arg("action", null);
const kinds = arg("kinds", null)?.split(",") ?? Object.keys(KINDS);
const unknown = kinds.filter((k) => !KINDS[k]);
if (unknown.length) (console.error("unknown kind: " + unknown.join(", ")), process.exit(2));
const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const SAND = rgb("#c9b48c"), COBBLE = rgb("#857a69");

mkdirSync(resolve(out), { recursive: true });
for (const era of eras) {
  const cols = FRAMES, w = cols * FW * scale, h = kinds.length * FH * scale;
  const buf = Buffer.alloc(w * h * 4);
  kinds.forEach((kind, row) => {
    const { data, width } = personStrip(kind, look, undefined, era, action).img;
    for (let y = 0; y < FH * scale; y++)
      for (let x = 0; x < w; x++) {
        const sx = Math.floor(x / scale), sy = Math.floor(y / scale), i = (sy * width + sx) * 4;
        const ground = x < w / 2 ? SAND : COBBLE, a = data[i + 3] / 255, o = ((row * FH * scale + y) * w + x) * 4;
        for (let c = 0; c < 3; c++) buf[o + c] = Math.round(data[i + c] * a + ground[c] * (1 - a));
        buf[o + 3] = 255;
      }
  });
  const file = resolve(out, `sheet-${era}.png`);
  writeFileSync(file, png(w, h, buf));
  console.log(`${file} ${w}x${h}: ${kinds.length} kinds, era ${era}`);
}
