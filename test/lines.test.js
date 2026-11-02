import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import { rng } from "../src/iso.js";
import { nameFor, femOf } from "../src/text.js";
import { line, addFragments, VOICES } from "../src/lines.js";

const pt = { lang: "pt", r: () => 0.99 }; // (a high roll: no opening or close unless a test asks for one)
const who = (o = {}) => ({ fem: false, spoken: [], ...o });

test("nameFor gives the gender with the name, and a save without it can be told", () => {
  const r = rng(1);
  assert.equal(nameFor("varina", r).fem, true);
  assert.equal(nameFor("friar", r).fem, false);
  assert.equal(nameFor("nun", r).fem, true);
  assert.equal(femOf("lady", "D. Ana Silva"), true);
  assert.equal(femOf("capote", "João Pinto"), false);
  assert.equal(femOf("capote", "Teresa Lopes"), true);
  assert.equal(femOf("elder", "Ti Manuel Gomes"), false);
  assert.equal(femOf("gentleman", "Dom José Pinto"), false);
  assert.equal(femOf("friar", "Frei Tomás"), false);
});
test("agreement follows the speaker", () => {
  addFragments("pt", { "t.tired": [{ t: "Estou cansad{o|a}." }] });
  assert.equal(line(who({ fem: true }), "t.tired", {}, pt), "Estou cansada.");
  assert.equal(line(who({ fem: false }), "t.tired", {}, pt), "Estou cansado.");
});
test("vars fill the line", () => {
  addFragments("pt", { "t.vars": [{ t: "{who} chegou." }] });
  assert.equal(line(who(), "t.vars", { who: "O Bento" }, pt), "O Bento chegou.");
});
test("a fragment for another voice, trade, kind, mood or era is not used", () => {
  addFragments("pt", {
    "t.only": [
      { t: "devota", voice: "devout" },
      { t: "peixe", role: "fishwife" },
      { t: "frade", kind: "friar" },
      { t: "triste", mood: "low" },
      { t: "antes", to: 1700 },
      { t: "depois", from: 1800 },
    ],
  });
  assert.equal(line(who({ voice: "blunt", role: "resident", kind: "capote", mood: "high" }), "t.only", {}, { ...pt, year: 1765 }), null);
  assert.equal(line(who({ voice: "devout" }), "t.only", {}, { ...pt, year: 1765 }), "Devota");
  assert.equal(line(who({ role: "fishwife" }), "t.only", {}, { ...pt, year: 1765 }), "Peixe");
  assert.equal(line(who({ kind: "friar" }), "t.only", {}, { ...pt, year: 1765 }), "Frade");
  assert.equal(line(who({ mood: "low" }), "t.only", {}, { ...pt, year: 1765 }), "Triste");
  assert.equal(line(who(), "t.only", {}, { ...pt, year: 1650 }), "Antes");
  assert.equal(line(who(), "t.only", {}, { ...pt, year: 1850 }), "Depois");
});
test("the most specific fragment wins", () => {
  addFragments("pt", { "t.spec": [{ t: "geral" }, { t: "devota", voice: "devout" }] });
  assert.equal(line(who({ voice: "devout" }), "t.spec", {}, pt), "Devota");
  assert.equal(line(who({ voice: "blunt" }), "t.spec", {}, pt), "Geral");
});
test("nobody says what they said in their last 12 lines while another is left", () => {
  addFragments("pt", { "t.many": Array.from({ length: 13 }, (_, i) => ({ t: `frase ${i}` })) });
  const p = who();
  const said = Array.from({ length: 13 }, () => line(p, "t.many", {}, pt));
  assert.equal(new Set(said).size, 13);
  assert.equal(p.spoken.length, 12);
});
test("with everything used, the oldest comes back rather than silence", () => {
  addFragments("pt", { "t.two": [{ t: "um" }, { t: "dois" }] });
  const p = who();
  const first = line(p, "t.two", {}, pt);
  line(p, "t.two", {}, pt);
  assert.equal(line(p, "t.two", {}, pt), first);
});
test("what was just said nearby is avoided", () => {
  addFragments("pt", { "t.near": [{ t: "um" }, { t: "dois" }] });
  for (let i = 0; i < 10; i++) assert.equal(line(who(), "t.near", {}, { ...pt, near: (s) => s === "Um" }), "Dois");
  assert.equal(line(who(), "t.near", {}, { ...pt, near: () => true }) !== null, true);
});
test("an intent with no fragments gives null", () => {
  assert.equal(line(who(), "t.nothing", {}, pt), null);
  assert.equal(line(who(), "t.nothing", {}, { lang: "en" }), null);
});
test("opening and close join the core", () => {
  addFragments("pt", { "t.join": [{ t: "ai, ", part: "open" }, { t: "estou cansad{o|a}" }, { t: "pois.", part: "close" }] });
  assert.equal(line(who({ fem: true }), "t.join", {}, { lang: "pt", r: () => 0 }), "Ai, estou cansada pois.");
  assert.equal(line(who(), "t.join", {}, pt), "Estou cansado");
});
test("the voices", () => assert.deepEqual(VOICES, ["blunt", "devout", "talkative", "complaining"]));
test("a numeric mood runs from -1 to 1, the middle being neither low nor high", () => {
  addFragments("pt", { "t.num": [{ t: "triste", mood: "low" }, { t: "alegre", mood: "high" }, { t: "assim" }] });
  assert.equal(line(who({ mood: 0 }), "t.num", {}, pt), "Assim");
  assert.equal(line(who({ mood: -0.6 }), "t.num", {}, pt), "Triste");
  assert.equal(line(who({ mood: 0.6 }), "t.num", {}, pt), "Alegre");
  assert.equal(line(who({ mood: 0.4 }), "t.num", {}, pt), "Alegre");
});
test("what is checked against the neighbours is the whole sentence said", () => {
  addFragments("pt", { "t.whole": [{ t: "ai, ", part: "open" }, { t: "um" }, { t: "dois" }] });
  for (let i = 0; i < 10; i++) assert.equal(line(who(), "t.whole", {}, { lang: "pt", r: () => 0, near: (s) => s === "Ai, um" }), "Ai, dois");
});
