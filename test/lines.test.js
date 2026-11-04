import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rng } from "../src/iso.js";
import { nameFor, femOf } from "../src/text.js";
import { line, addFragments, VOICES } from "../src/lines.js";
import en from "../src/linedata.en.js";
import ptData from "../src/linedata.pt.js";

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
  addFragments("pt", { "t.join": [{ t: "ai, ", part: "open" }, { t: "estou cansad{o|a} de tudo" }, { t: "pois.", part: "close" }] });
  assert.equal(line(who({ fem: true }), "t.join", {}, { lang: "pt", r: () => 0 }), "Ai, estou cansada de tudo pois.");
  assert.equal(line(who(), "t.join", {}, pt), "Estou cansado de tudo");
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
  addFragments("pt", { "t.whole": [{ t: "ai, ", part: "open" }, { t: "um dia destes, talvez" }, { t: "dois dias destes, talvez" }] });
  for (let i = 0; i < 10; i++) assert.equal(line(who(), "t.whole", {}, { lang: "pt", r: () => 0, near: (s) => s === "Ai, um dia destes, talvez" }), "Ai, dois dias destes, talvez");
});

// The fragments themselves: what the city says, in both languages.
const DATA = { en, pt: ptData };
// What each intent is given by whoever asks for a line. Everything else in a line is the speaker's own.
const INTENT_VARS = {
  greet: [], weather: [], hunger: [], fear: [], anger: [], tired: [], work: [], proud: [], dear: ["res"], edict: [], governor: [], workView: ["work"],
  agree: [], disagree: [], doubt: [], console: [], mock: [], deflect: [], cutShort: [], part: [], apology: [], forgive: [],
  scarBad: ["who"], scarGood: ["who"],
  "aim.peace": ["who"], "aim.score": ["who"], "aim.job": [], "aim.friend": [], "aim.work": ["work"], "aim.house": [], "aim.fear": [], "aim.leave": [],
  aimMet: [], aimFailed: [], mutter: [], invite: ["place"], inviteYes: [], inviteNo: [], habit: ["place"],
  "reply.newsNew": [], "reply.newsKnown": [], "reply.newsAgainst": [],
  "reply.hunger": [], "reply.fear": [], "reply.anger": [], "reply.tired": [], "reply.work": [], "reply.weather": [], "reply.dear": ["res"], "reply.edict": [], "reply.proud": [],
};
const COMMON = ["greet", "weather", "hunger", "fear", "anger", "tired", "work", "agree", "disagree", "doubt", "console", "deflect", "cutShort", "part", "mutter"];
const LANGS = ["en", "pt"];
const isCore = (f) => (f.part || "core") === "core";
const everyFragment = (data) => Object.entries(data).flatMap(([intent, list]) => list.map((f) => [intent, f]));
// (an hour or a month does not make a fragment anyone's own, so it may still count as plain)
const plain = (f) => f.voice == null && f.role == null && f.kind == null && f.mood == null && f.from == null && f.to == null;
// A whole word, in any language: \\b does not know that "ã" is a letter.
const word = (alternatives, flags = "iu") => new RegExp(`(?<!\\p{L})(?:${alternatives})(?!\\p{L})`, flags);
const SAMPLE_VARS = { who: "Teresa Lopes", res: "olive oil", stall: "bread stall", work: "a fountain", district: "the Baixa", ship: "São João", place: "the quay" };

test("English and Portuguese have the same intents", () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ptData).sort());
  assert.deepEqual(Object.keys(en).sort(), Object.keys(INTENT_VARS).sort());
});
test("each language has between 800 and 1300 fragments", () => {
  for (const l of LANGS) {
    const n = new Set(everyFragment(DATA[l]).filter(([, f]) => isCore(f)).map(([, f]) => f.t)).size;
    assert.ok(n >= 800 && n <= 1300, `${l}: ${n}`);
  }
});
test("in every age, each intent has enough to say, for anyone and for each voice", () => {
  const inYear = (f, y) => (f.from == null || y >= f.from) && (f.to == null || y <= f.to);
  for (const l of LANGS)
    for (const [intent, list] of Object.entries(DATA[l]))
      for (const y of [1770, 1880, 1930, 1990]) {
        const here = list.filter((f) => isCore(f) && inYear(f, y));
        const need = COMMON.includes(intent) ? 15 : 8;
        assert.ok(here.filter((f) => f.voice == null && f.role == null && f.kind == null && f.mood == null).length >= need, `${l} ${intent} ${y}`);
        for (const v of VOICES) assert.ok(here.filter((f) => f.voice === v).length >= (COMMON.includes(intent) ? 4 : 1), `${l} ${intent} ${y} ${v}`);
      }
});
test("every voice has its own words for every intent, and each trade has talk", () => {
  const trades = { role: ["porter", "builder", "guard", "shipwright"], kind: ["friar", "sailor", "galego", "fisherman", "elder", "beggar", "nun", "maid", "gentleman", "lady"] };
  for (const l of LANGS) {
    for (const [intent, list] of Object.entries(DATA[l])) for (const v of VOICES) assert.ok(list.some((f) => isCore(f) && f.voice === v), `${l} ${intent} ${v}`);
    for (const [k, names] of Object.entries(trades)) for (const n of names) assert.ok(everyFragment(DATA[l]).filter(([, f]) => isCore(f) && f[k] === n).length >= 8, `${l} ${n}`);
  }
});
test("governor, work and weather have words of their own after 1850, 1910 and 1960", () => {
  for (const l of LANGS)
    for (const intent of ["governor", "work", "weather"])
      for (const from of [1850, 1910, 1960]) assert.ok(DATA[l][intent].some((f) => isCore(f) && f.from >= from && f.from < from + 50), `${l} ${intent} ${from}`);
});
test("every fragment's variables are ones its intent is given", () => {
  for (const l of LANGS)
    for (const [intent, f] of everyFragment(DATA[l]))
      for (const [, k] of f.t.matchAll(/\{(\w+)\}/g)) assert.ok(INTENT_VARS[intent].includes(k), `${l} ${intent}: ${f.t}`);
});
test("gender marks are well formed, and only in Portuguese", () => {
  for (const [, f] of everyFragment(en)) assert.ok(!f.t.includes("|"), f.t);
  for (const [, f] of everyFragment(ptData)) {
    const left = f.t.replace(/\{[^{}|]*\|[^{}|]*\}/g, "").replace(/\{\w+\}/g, "");
    assert.ok(!/[{}|]/.test(left), f.t);
  }
});
test("a line reads as one sentence whichever opening and close it gets", () => {
  const proper = /^(I\b|I'|God|Lord|Our\b|Heaven|Christ|Saint|Holy|Hail|Pater|Galicia|Lisbon|Brazil|Tagus|Deus|Nossa\b|Nosso\b|Senhor|Santa|Santo|São|Virgem|Cristo|Jesus|Avé|Pai\b|Galiza|Lisboa|Brasil|Tejo|Alfama|Terreiro|Baixa)/;
  for (const l of LANGS)
    for (const [intent, f] of everyFragment(DATA[l])) {
      const tag = `${l} ${intent}: ${f.t}`;
      if (f.part === "open") assert.ok(/[,:—]$/.test(f.t), tag);
      else if (f.part === "close") assert.ok(/^\p{Lu}.*[.!?…]$/u.test(f.t), tag);
      else {
        assert.ok(/[.!?…]$/.test(f.t), tag);
        assert.ok(!/^\p{Lu}/u.test(f.t) || proper.test(f.t), tag);
        assert.ok(f.t.length <= 70, tag);
      }
    }
});
test("no preposition stands before a place or a work in Portuguese, since nothing folds it into the article", () => {
  for (const [intent, f] of everyFragment(ptData)) assert.ok(!word("(em|de|por|a|ao|do|da|no|na|pelo|pela|num|numa|dos|das|até) \\{(place|work|district)\\}").test(f.t), `${intent}: ${f.t}`);
});
test("{res} reads with every good the city has, one or many, and agrees with none of them", () => {
  const GOODS = {
    en: ["grain", "fish", "wine", "olive oil", "cloth", "timber", "stone", "lime", "iron", "roof tiles", "bread", "sugar", "salt cod", "coffee", "tinned fish", "cement", "steel", "glass", "groceries", "souvenirs"],
    pt: ["trigo", "peixe", "vinho", "azeite", "pano", "madeira", "pedra", "cal", "ferro", "telha", "pão", "açúcar", "bacalhau", "café", "conservas", "cimento", "aço", "vidro", "mercearia", "lembranças"],
  };
  const text = readFileSync(new URL("../src/text.js", import.meta.url), "utf8");
  const AGREES = { en: /\{res\}('s| is | are | costs? | has | was )/, pt: /\{res\} (está|estão|custa|custam|anda|andam|é |são )|(custava|custa|subir|subiu) \{res\}|(caro|cara|caros|caras|barato|barata) \{res\}|\{res\} (mais )?(caro|cara|caros|caras)/ };
  for (const l of LANGS) {
    for (const g of GOODS[l]) assert.ok(text.includes(`"${g}"`), g);
    for (const [i, f] of DATA[l].dear.filter(isCore).entries()) {
      addFragments(l, { [`t.res${i}`]: [{ t: f.t }] });
      assert.ok(!AGREES[l].test(f.t) || f.t === "qualquer dia {res} é só para bispos.", `${l}: ${f.t}`);
      for (const g of GOODS[l]) {
        const s = line({ fem: false, spoken: [] }, `t.res${i}`, { res: g }, { lang: l });
        assert.ok(s.toLowerCase().includes(g) && !s.includes("{"), s);
      }
    }
  }
});
test("what is said in answer to a subject has at least twelve lines, and the answer about prices can name the good", () => {
  for (const l of LANGS) {
    for (const intent of Object.keys(INTENT_VARS).filter((k) => k.startsWith("reply."))) assert.ok(DATA[l][intent].filter(isCore).length >= 12, `${l} ${intent}`);
    const named = DATA[l]["reply.dear"].filter((f) => f.t.includes("{res}"));
    assert.ok(named.length >= 2, l);
    assert.ok(named.every((f) => !/\{res\}('s| is | are | costs? | has | was )|\{res\} (está|estão|custa|custam|anda|andam|é |são )/.test(f.t)), l);
  }
});
test("a short answer takes no opening before it", () => {
  addFragments("pt", {
    "t.short": [{ t: "olha,", part: "open" }, { t: "hoje nada." }],
    "t.longer": [{ t: "olha,", part: "open" }, { t: "hoje não há nada para ninguém." }],
  });
  const all = { lang: "pt", r: () => 0 };
  assert.equal(line(who(), "t.short", {}, all), "Hoje nada.");
  assert.equal(line(who(), "t.longer", {}, all), "Olha, hoje não há nada para ninguém.");
});
test("nobody repeats a fragment within an intent", () => {
  for (const l of LANGS)
    for (const [intent, list] of Object.entries(DATA[l])) {
      const seen = new Set();
      for (const f of list) {
        const key = [f.t, f.part, f.voice, f.mood].join("/"); // the same close may serve two moods
        assert.ok(!seen.has(key), `${l} ${intent}: ${f.t}`);
        seen.add(key);
      }
    }
});
test("nothing of the old days is said in the new", () => {
  const OLD = {
    en: "Count|Marquis|King|Majesty|vintens?|fifty-five|crier|the Patriarchal|ruins|the earthquake|cage|adze|steamers?|barrel|donkey|ship's biscuit|Lisbon will be finer|friars gave|if the friars",
    pt: "Conde|Marquês|Rei|El-Rei|vint[eé]ns?|vintém|cinquenta e cinco|vossemecê|pregoeiro|réis|reis|Patriarcal|ruínas|terramotos?|gaiola|enxó|vapores|barril|naus|biscoito de bordo|Lisboa vai ficar|os frades deram|se os frades",
  };
  for (const l of LANGS) for (const [intent, f] of everyFragment(DATA[l])) if (word(OLD[l], "u").test(f.t)) assert.ok(f.to != null && f.to <= 1910, `${l} ${intent}: ${f.t}`);
});
test("nor is the new said in the old", () => {
  const NEW = {
    en: "trams?|television|wireless|satellites?|Brussels|lorry|fridge|forecast|escudo|containers?|concrete|union|buses|postcards|tourists?|pension",
    pt: "elétricos?|televisão|telefonia|satélites?|Bruxelas|camião|frigorífico|escudo|contentores|betão|sindicato|autocarros|postais|turistas|reforma|telemóvel",
  };
  for (const l of LANGS) for (const [intent, f] of everyFragment(DATA[l])) if (word(NEW[l]).test(f.t)) assert.ok(f.from != null && f.from >= 1850, `${l} ${intent}: ${f.t}`);
});
test("nobody of 1765 talks like someone of today", () => {
  const MODERN = {
    en: "killing me|done in|hard feelings|who cares|so what|don't get me started|nothing to see|if I'm honest|hiring|you'd never ask|moving on|chin up|take care|that'll be the day",
    pt: "tudo bem|a sério|até mais|sem ressentimentos|palhaço|é o que é|tens um minuto|os meus problemas|chatear|um beijinho",
  };
  for (const l of LANGS) for (const [intent, f] of everyFragment(DATA[l])) if (word(MODERN[l]).test(f.t)) assert.ok(f.from >= 1900, `${l} ${intent}: ${f.t}`);
});
test("anyone may say what is nobody's in particular: plain fragments are said by someone with a voice", () => {
  const r = rng(5);
  for (const l of LANGS) {
    const plainOnes = new Set(DATA[l].weather.filter((f) => isCore(f) && f.voice == null && f.role == null && f.kind == null && f.mood == null).map((f) => f.t));
    let said = 0;
    const seen = new Set();
    const p = { fem: false, voice: "blunt", role: "resident", kind: "capote", spoken: [] };
    for (let i = 0; i < 1000; i++) {
      line(p, "weather", SAMPLE_VARS, { lang: l, r, year: 1770 });
      const t = p.spoken[p.spoken.length - 1];
      if (plainOnes.has(t)) said++, seen.add(t);
    }
    assert.ok(said > 150, `${l}: ${said} of 1000`);
    assert.ok(seen.size >= 8, `${l}: only ${seen.size} different`);
  }
});
test("what names an hour or a month is said only then, and anywhere when the moment is not given", () => {
  addFragments("pt", { "t.time": [{ t: "bom dia", h: [5, 12] }, { t: "boa noite", h: [20, 6] }, { t: "que frio", season: [11, 0, 1] }] });
  const said = (env) => new Set(Array.from({ length: 40 }, (_, i) => line(who(), "t.time", {}, { lang: "pt", r: rng(i), ...env })));
  assert.deepEqual([...said({ h: 8, month: 6 })], ["Bom dia"]);
  assert.deepEqual([...said({ h: 23, month: 6 })], ["Boa noite"]);
  assert.deepEqual([...said({ h: 3, month: 6 })], ["Boa noite"]);
  assert.deepEqual([...said({ h: 15, month: 0 })], ["Que frio"]);
  assert.equal(line(who(), "t.time", {}, { lang: "pt", h: 15, month: 6 }), null);
  assert.equal(said({}).size, 3);
  assert.equal(said({ h: 8 }).size, 2); // the month not given, the cold is not ruled out
  assert.equal(said({ month: 6 }).size, 2); // nor the hour
});
test("in the fragments, whatever names an hour or a season carries its bound", () => {
  const NAMES = {
    en: word("mornings?|noon|afternoons?|evenings?|nights?|tonight|midnight|dawn|supper|summers?|winters?|Michaelmas|June"),
    pt: word("manhãs?|amanhã de manhã|meio-dia|à tarde|tardes|noites?|noitinha|meia-noite|amanhecer|nascer do sol|ceia|cearam|verões|verão|invernos?|São Miguel|junho"),
  };
  for (const l of LANGS) for (const [intent, f] of everyFragment(DATA[l])) if (NAMES[l].test(f.t)) assert.ok(f.h || f.season, `${l} ${intent}: ${f.t}`);
  for (const l of LANGS)
    for (const [intent, f] of everyFragment(DATA[l])) {
      if (f.h) assert.ok(f.h.length === 2 && f.h.every((x) => x >= 0 && x <= 24), `${l} ${intent}: ${f.t}`);
      if (f.season) assert.ok(f.season.length && f.season.every((m) => Number.isInteger(m) && m >= 0 && m <= 11), `${l} ${intent}: ${f.t}`);
    }
});
test("the morning is not spoken of at night, nor the cold in August", () => {
  const r = rng(9);
  for (const l of LANGS) {
    const bounded = everyFragment(DATA[l]).filter(([, f]) => isCore(f) && (f.h || f.season));
    const late = new Set(bounded.filter(([, f]) => f.h?.[1] === 12).map(([, f]) => f.t));
    const cold = new Set(bounded.filter(([, f]) => f.season?.includes(0) && !f.season.includes(7)).map(([, f]) => f.t));
    assert.ok(late.size >= 2 && cold.size >= 2, l);
    for (const voice of VOICES)
      for (const kind of ["soldier", "fisherman", "capote", "maid"]) {
        const p = { fem: false, voice, kind, role: kind === "soldier" ? "guard" : "resident", spoken: [] };
        for (let i = 0; i < 300; i++) {
          line(p, "weather", SAMPLE_VARS, { lang: l, r, year: 1980, h: 21, month: 7 });
          const t = p.spoken[p.spoken.length - 1];
          assert.ok(!late.has(t) && !cold.has(t), `${l}: ${t}`);
        }
      }
  }
});
test("no fragment says it is raining or foggy now, for it never is on screen", () => {
  const RAINING = { en: word("raining|it rains|pouring|downpour|soaked|drenched|wet through|wet rails|roof's dripping"), pt: word("a chover|está chovendo|chuvada|encharcad\\S*|molhad\\S*|aguaceiro|a pingar") };
  const FOG = { en: word("this fog|the fog's lifting|fog is lifting|foggy"), pt: word("este nevoeiro|está a levantar") };
  for (const l of LANGS) for (const [intent, f] of everyFragment(DATA[l])) assert.ok(!RAINING[l].test(f.t) && !FOG[l].test(f.t), `${l} ${intent}: ${f.t}`);
});
test("a line too long for the balloon loses its close, then its opening", () => {
  const core = "x".repeat(60);
  const parts = (open, close) => [{ t: open, part: "open" }, { t: core }, { t: close, part: "close" }];
  addFragments("pt", {
    "t.fits": parts("a".repeat(13) + ",", "B".repeat(13) + "."),
    "t.noclose": parts("a".repeat(13) + ",", "B".repeat(20) + "."),
    "t.noopen": parts("a".repeat(35) + ",", "B".repeat(20) + "."),
    "t.long": [{ t: "ai,", part: "open" }, { t: "y".repeat(95) }, { t: "Pois.", part: "close" }],
  });
  const all = { lang: "pt", r: () => 0 };
  assert.equal(line(who(), "t.fits", {}, all).length, 90);
  assert.equal(line(who(), "t.noclose", {}, all), "A".padEnd(13, "a") + ", " + core);
  assert.equal(line(who(), "t.noopen", {}, all), "X".padEnd(60, "x"));
  assert.equal(line(who(), "t.long", {}, all), "Y".padEnd(95, "y"));
});
test("nothing is left unfilled in 5000 random lines", () => {
  const r = rng(7);
  const intents = Object.keys(INTENT_VARS);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const roles = ["porter", "builder", "guard", "shipwright", "friar", "resident", "merchant", "seller", "varina"];
  const kinds = ["galego", "sailor", "fisherman", "labourer", "varina", "soldier", "friar", "nun", "gentleman", "lady", "capote", "maid", "elder", "beggar"];
  for (const l of LANGS)
    for (const fem of [false, true]) {
      const people = Array.from({ length: 60 }, () => ({ fem, voice: pick(VOICES), role: pick(roles), kind: pick(kinds), mood: pick([-0.7, 0, 0.7]), spoken: [] }));
      for (let i = 0; i < 2500; i++) {
        const intent = pick(intents);
        const year = 1765 + Math.floor(r() * 250);
        const s = line(pick(people), intent, SAMPLE_VARS, { lang: l, r, year, h: r() * 24, month: Math.floor(r() * 12) });
        assert.ok(s, `${l} ${intent} ${year}: nothing to say`);
        assert.ok(!/[{}|]|undefined|null| {2}/.test(s), `${l} ${intent}: ${s}`);
      }
    }
});
test("in 5000 random lines nothing passes 90 characters, unless the core itself does", () => {
  const r = rng(13);
  const LONG_VARS = { en: { who: "Dom Sebastião Carvalho", res: "roof tiles", work: "the triumphal arch on the Rua Augusta", place: "the shipyard" }, pt: { who: "Dom Sebastião Carvalho", res: "madeira", work: "o arco triunfal da Rua Augusta", place: "a Ribeira das Naus" } };
  const pick = (a) => a[Math.floor(r() * a.length)];
  const intents = Object.keys(INTENT_VARS);
  for (const l of LANGS) {
    const fill = (t) => t.replace(/\{[^{}|]*\|([^{}|]*)\}/g, "$1").replace(/\{(\w+)\}/g, (_, k) => LONG_VARS[l][k]);
    const cores = new Set(everyFragment(DATA[l]).filter(([, f]) => isCore(f)).map(([, f]) => fill(f.t).toLowerCase()));
    const fm = () => ({ fem: true, voice: pick(VOICES), role: pick(["porter", "builder", "guard", "resident"]), kind: pick(["lady", "maid", "varina", "capote"]), mood: pick([-0.7, 0, 0.7]), spoken: [] });
    for (let i = 0; i < 2500; i++) {
      const s = line(fm(), pick(intents), LONG_VARS[l], { lang: l, r: () => (r() < 0.7 ? 0 : r()), year: 1765 + Math.floor(r() * 250) });
      assert.ok(s.length <= 90 || cores.has(s.toLowerCase()), `${l}: ${s.length}: ${s}`);
    }
    for (const [intent, f] of everyFragment(DATA[l])) if (isCore(f)) assert.ok(f.t.length <= 70, `${l} ${intent}: ${f.t}`);
  }
});
test("an opening or a close does not say again what the sentence says", () => {
  addFragments("pt", {
    "t.echo": [{ t: "bem,", part: "open" }, { t: "bem dito." }, { t: "Bem dito.", part: "close" }],
    "t.god": [{ t: "Deus me perdoe,", part: "open" }, { t: "Deus me perdoe, mas dava-lhe um estalo." }, { t: "Deus nos valha.", part: "close" }],
    "t.both": [{ t: "Deus me perdoe,", part: "open" }, { t: "dava-lhe um estalo." }, { t: "Deus nos valha.", part: "close" }],
    "t.fine": [{ t: "olha,", part: "open" }, { t: "dava-lhe um estalo." }, { t: "E mais nada.", part: "close" }],
  });
  const all = { lang: "pt", r: () => 0 };
  assert.equal(line(who(), "t.echo", {}, all), "Bem dito.");
  assert.equal(line(who(), "t.god", {}, all), "Deus me perdoe, mas dava-lhe um estalo.");
  assert.equal(line(who(), "t.both", {}, all), "Deus me perdoe, dava-lhe um estalo.");
  assert.equal(line(who(), "t.fine", {}, all), "Olha, dava-lhe um estalo. E mais nada.");
});
test("nothing follows a question, or a voice trailing off", () => {
  addFragments("pt", { "t.ask": [{ t: "será?" }, { t: "Pois.", part: "close" }], "t.trail": [{ t: "e ele diz…" }, { t: "Pois.", part: "close" }] });
  assert.equal(line(who(), "t.ask", {}, { lang: "pt", r: () => 0 }), "Será?");
  assert.equal(line(who(), "t.trail", {}, { lang: "pt", r: () => 0 }), "E ele diz…");
});
test("the same word is not said twice in any real line, with every opening and close forced", () => {
  const firstWord = (s) => s.toLowerCase().match(/\p{L}+/u)?.[0];
  const r = rng(21);
  const pick = (a) => a[Math.floor(r() * a.length)];
  for (const l of LANGS) {
    const opens = new Set(everyFragment(DATA[l]).filter(([, f]) => f.part === "open").map(([, f]) => f.t));
    const closes = new Set(everyFragment(DATA[l]).filter(([, f]) => f.part === "close").map(([, f]) => f.t));
    const cores = new Set(everyFragment(DATA[l]).filter(([, f]) => isCore(f)).map(([, f]) => f.t.toLowerCase()));
    for (let i = 0; i < 4000; i++) {
      const s = line({ fem: false, voice: pick(VOICES), mood: pick([-0.7, 0, 0.7]), spoken: [] }, pick(Object.keys(INTENT_VARS)), SAMPLE_VARS, { lang: l, r: () => (r() < 0.8 ? 0 : r()), year: 1770 });
      if (cores.has(s.toLowerCase())) continue; // ("ora, ora, ora…" is said as it stands)
      for (const o of opens) if (s.toLowerCase().startsWith(o.toLowerCase() + " ")) assert.notEqual(firstWord(s.slice(o.length)), firstWord(o), s);
      for (const c of closes) if (s.endsWith(" " + c)) assert.ok(!s.slice(0, -c.length).toLowerCase().includes(c.toLowerCase()), s);
    }
  }
});
test("each way in and out goes only where it makes sense", () => {
  const FORGIVE = { en: "God forgive me,", pt: "Deus me perdoe," };
  const WILLING = { en: "God willing.", pt: "Se Deus quiser." };
  for (const l of LANGS)
    for (const [intent, f] of everyFragment(DATA[l])) {
      if (f.t === FORGIVE[l] && f.part === "open") assert.equal(intent, "anger");
      assert.ok(!(f.t === WILLING[l] && f.part === "close"), intent); // it only fits what is still to come, and a close cannot tell
    }
  // every voice has more than one close wherever closes are given, so none is a tic
  for (const l of LANGS)
    for (const intent of ["hunger", "anger", "tired", "dear", "weather", "work", "proud", "edict", "governor", "workView"])
      for (const v of VOICES) assert.ok(DATA[l][intent].filter((f) => f.part === "close" && f.voice === v && f.mood == null).length >= 2, `${l} ${intent} ${v}`);
  // (and a fright is no grievance: only a prayer closes it)
  for (const l of LANGS) for (const f of DATA[l].fear) if (f.part === "close") assert.equal(f.voice, "devout", f.t);
});
test("someone who approves does not end on a groan, nor someone against on thanks", () => {
  const GRIM = { en: ["God help us.", "Lord have mercy.", "Always the same.", "And nobody cares."], pt: ["Valha-me Deus.", "Deus nos acuda.", "É sempre o mesmo.", "E ninguém quer saber."] };
  const GLAD = { en: ["Thanks be to God.", "Praised be God.", "While it lasts."], pt: ["Graças a Deus.", "Louvado seja Deus.", "Enquanto dura."] };
  const r = rng(31);
  for (const l of LANGS)
    for (const voice of VOICES)
      for (const intent of ["governor", "workView", "edict"])
        for (let i = 0; i < 300; i++) {
          const up = line({ voice, mood: 0.8, fem: false, spoken: [] }, intent, SAMPLE_VARS, { lang: l, r: () => (r() < 0.5 ? 0 : r()), year: 1770 });
          const down = line({ voice, mood: -0.8, fem: false, spoken: [] }, intent, SAMPLE_VARS, { lang: l, r: () => (r() < 0.5 ? 0 : r()), year: 1770 });
          for (const g of GRIM[l]) assert.ok(!up.endsWith(" " + g), up);
          for (const g of GLAD[l]) assert.ok(!down.endsWith(" " + g), down);
        }
});
test("urgent cries are not in these files", () => {
  const CRIES = {
    en: { fire: "Fire in {district}!", thief: "Watch {who}, a thief!", robbed: "Thief! Stop him!", halt: "Halt, in the King's name!", buckets: "Water! Bring buckets!", run: "Away from the river!", run2: "Get off the quay, all of you!", run3: "Up the Rua Augusta, quick!", run4: "Leave it! Leave it and run!", wave: "Run, the water's coming!", repent: "Repent! God's wrath is not spent!", crier: "Hear ye! An edict of His Majesty!" },
    pt: { fire: "Fogo em {district}!", thief: "Cuidado com {who}, que rouba!", robbed: "Ladrão! Agarra que é ladrão!", halt: "Alto, em nome d'El-Rei!", buckets: "Água! Tragam baldes!", run: "Fujam do rio!", run2: "Saiam do cais, todos!", run3: "Pela Rua Augusta acima, depressa!", run4: "Larga isso! Larga e foge!", wave: "Corram, que vem aí a água!", repent: "Arrependei-vos! A ira de Deus não acabou!", crier: "Ouvi, ouvi! Edital de Sua Majestade!" },
  };
  const text = readFileSync(new URL("../src/text.js", import.meta.url), "utf8");
  for (const l of LANGS) {
    const said = new Set(everyFragment(DATA[l]).map(([, f]) => f.t.toLowerCase()));
    for (const [key, cry] of Object.entries(CRIES[l])) {
      assert.ok(!(key in DATA[l]), key);
      assert.ok(!said.has(cry.toLowerCase()), cry);
      assert.ok(text.includes(`${key}: ${JSON.stringify(cry)},`), cry);
    }
  }
});
