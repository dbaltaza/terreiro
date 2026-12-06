// Records the base fixtures in test/fixtures/ (strips-base.json, houses-base.json, run-base.json) from the code as it is.
// They were recorded once on 6e59168 (seed 7) and must not be recorded again to make a test pass: a change to them is a
// change to the picture. node tools/record-fixtures.mjs [strips|houses|run ...]
import "../test/helpers/seed7.js";
import { writeFileSync } from "node:fs";
const { recordStrips, recordHouses, recordRun } = await import("../test/helpers/record.js");
const want = process.argv.slice(2);
const dir = new URL("../test/fixtures/", import.meta.url);
const save = (name, data) => (writeFileSync(new URL(name, dir), JSON.stringify(data, null, 1) + "\n"), console.log("wrote", name));
if (!want.length || want.includes("strips")) save("strips-base.json", recordStrips());
if (!want.length || want.includes("houses")) save("houses-base.json", recordHouses());
if (!want.length || want.includes("run")) save("run-base.json", await recordRun());
