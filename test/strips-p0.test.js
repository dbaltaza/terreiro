// The strips as group P0 left them (test/fixtures/strips-p0.json, recorded by tools/record-fixtures.mjs strips-p0): 20 x 28 frames, base
// and action strips, the new proportions. A group that means to change a picture re-records this and says so; one that does not,
// must find it unchanged.
import "./helpers/seed7.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { recordStrips } from "./helpers/record.js";

test("every strip is as P0 left it", () => {
  const base = JSON.parse(readFileSync(new URL("./fixtures/strips-p0.json", import.meta.url), "utf8"));
  const now = recordStrips();
  assert.equal(Object.keys(now).length, Object.keys(base).length);
  const bad = Object.keys(base).filter((k) => base[k] !== now[k]);
  assert.deepEqual(bad.slice(0, 5), [], `${bad.length} strips changed`);
});
