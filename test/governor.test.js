// Pombal's plan when Claude is not there to make it: rules, with the run's chance in the choices.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as E from "../src/economy.js";
import { rulePlan } from "../src/governor.js";

const fresh = () => E.summary(E.createCity(E.makeSites()), { people: 170, year: 1765, day: 1 });

test("the people's petitions for their houses become a campaign in their district", () => {
  const city = E.createCity(E.makeSites());
  city.petitions = { terreiro: { dust: 0, renovate: 2, lines: ["Maria: the house down the street got tiled fronts; ours wants the same"], t: 0 } };
  const sum = E.summary(city, { people: 170 });
  assert.equal(sum.petitions.terreiro.lines.length, 1, "the petitions reach the summary, in the people's words");
  const d = {};
  rulePlan(sum, d);
  assert.equal(d.campaign?.kind, "renovate");
  assert.equal(d.campaign.district, "terreiro");
});

test("only a district beside one on show can be opened", () => {
  for (let k = 0; k < 40; k++) {
    const d = {};
    rulePlan(fresh(), d);
    if (d.open) assert.ok(["baixa", "ribeira", "chiado"].includes(d.open), d.open);
  }
});

// each run has its own seed: the same seed gives the same decisions, another seed others
function plans(seed) {
  const code = `globalThis.TERREIRO_SEED=${seed};
    const E = await import("./src/economy.js"); const G = await import("./src/governor.js");
    const sum = E.summary(E.createCity(E.makeSites()), { people: 170 });
    const out = []; for (let k = 0; k < 30; k++) { const d = {}; G.rulePlan(sum, d); out.push(d); }
    console.log(JSON.stringify(out));`;
  return execFileSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8" });
}
test("the same seed makes the same plans, another seed different ones", () => {
  assert.equal(plans(11), plans(11));
  assert.notEqual(plans(11), plans(12));
});

// the council puts the same works before the people with the same seed, and others with another
function sessions(seed) {
  const code = `globalThis.TERREIRO_SEED=${seed};
    const E = await import("./src/economy.js"); const C = await import("./src/council.js"); const T = await import("./src/time.js");
    const city = E.createCity(E.makeSites()); city.prestige = 25;
    C.initCouncil(city, { people: () => [] });
    T.clock.t = 360 * 0.3; C.stepCouncil();
    console.log(JSON.stringify(city.council.session.options.map((o) => o.kind)));`;
  return execFileSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8" });
}
test("the council's proposals follow the run's seed", () => {
  assert.equal(sessions(11), sessions(11));
  assert.ok([12, 13, 14, 15].some((k) => sessions(k) !== sessions(11)), "another seed, other proposals");
});

// With Claude: a reply in the schema's shape is checked and applied, a veto of the council's choice too.
test("Claude's edict is checked and applied, and its veto of the people's choice is carried out", async () => {
  const G = await import("../src/governor.js");
  const C = await import("../src/council.js");
  const city = E.createCity(E.makeSites());
  city.prestige = 40;
  const vetoes = [];
  C.initCouncil(city, { people: () => [], onVeto: (r) => vetoes.push(r) });
  const win = { kind: "theatre", district: "baixa", at: [5.5, 54.25], key: "theatre:baixa:5.5,54.25" };
  city.council.pending = { id: 1, options: [win], counts: [30], winner: win, sanction: null };
  city.council.history.unshift(city.council.pending);
  globalThis.location ??= { search: "" };
  const reply = { edict: "Ordeno pão antes de teatros.", headline: "Primeiro o pão", reason: "fome", priority: "baixa", orders: [{ res: "grain", qty: 40 }], capped: ["grain"], guard: true, alms: true, works: { kind: "none", district: "none" }, campaign: { kind: "none", district: "none", look: "none" }, sanction: "veto" };
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => reply });
  try {
    G.initGovernor(city, [], () => {});
    const d = await G.issue();
    assert.equal(d.source, "claude");
    assert.equal(d.priority, "baixa");
    assert.deepEqual(d.orders, [{ res: "grain", qty: 40 }]);
    assert.equal(city.council.history[0].sanction, "vetoed");
    assert.equal(vetoes.length, 1);
    // a reply naming a district that does not exist is refused, and the rules decide
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ...reply, priority: "Bairro Alto" }) });
    const d2 = await G.issue();
    assert.equal(d2.source, "rules");
  } finally {
    globalThis.fetch = real;
  }
});

test("when a district's houses are worn with the years, the council puts their renewal to the people", async () => {
  const C = await import("../src/council.js");
  const T = await import("../src/time.js");
  const { buildings } = await import("../src/world.js");
  const city = E.createCity(E.makeSites());
  for (const b of buildings) if (b.state === "done" && b.style === "pombal" && E.districtOf(b.x, b.y) === "baixa") b.worn = true;
  C.initCouncil(city, { people: () => [] });
  T.clock.t = 360 * 0.3;
  C.stepCouncil();
  const renew = city.council.session.options.filter((o) => o.kind.startsWith("renew"));
  assert.ok(renew.length && renew.every((o) => o.district === "baixa"), JSON.stringify(city.council.session.options));
  for (const b of buildings) b.worn = false;
  T.clock.t = 0;
});

test("with an OpenAI key set from the page, the edict is asked of OpenAI in the same shape, and the key never comes back", async () => {
  const api = await import("../governor-api.mjs");
  const req = (body) => ({ async *[Symbol.asyncIterator]() { yield JSON.stringify(body); } });
  const res = () => {
    const r = { code: 0, body: null, writeHead(c) { r.code = c; return r; }, end(b) { r.body = b && JSON.parse(b); } };
    return r;
  };
  const before = { k: process.env.OPENAI_API_KEY, m: process.env.OPENAI_MODEL };
  // a key with a line of its own in it is not a key (it would add that line to .env)
  const bad = res(),
    model = process.env.GOVERNOR_MODEL;
  await api.keyRoute(req({ provider: "openai", key: "sk-test\nGOVERNOR_MODEL=x", remember: false }), bad);
  assert.equal(bad.code, 400);
  assert.equal(process.env.GOVERNOR_MODEL, model);
  const set = res();
  await api.keyRoute(req({ provider: "openai", key: "sk-test-not-real", model: "gpt-4o", remember: false }), set);
  assert.equal(set.code, 200);
  assert.ok(set.body.ready.openai && !JSON.stringify(set.body).includes("sk-test"), "the key stays on the server");
  const reply = { edict: "Ordeno pão.", headline: "Pão", reason: "fome", priority: "baixa", orders: [{ res: "grain", qty: 40 }], capped: [], guard: false, alms: true, works: { kind: "none", district: "none" }, campaign: { kind: "none", district: "none", look: "none" }, sanction: "none" };
  let sent = null;
  const real = globalThis.fetch;
  globalThis.fetch = async (url, o) => ((sent = { url, body: JSON.parse(o.body), auth: o.headers.Authorization }), { ok: true, status: 200, json: async () => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(reply) } }] }) });
  try {
    const out = res();
    await api.governorRoute(req({ governor: "oeiras", lang: "pt", medium: "crier", summary: { day: 1 } }), out);
    assert.equal(out.code, 200);
    assert.equal(out.body.by, "openai");
    assert.equal(out.body.edict, "Ordeno pão.");
    assert.match(sent.url, /api\.openai\.com/);
    assert.equal(sent.body.response_format.json_schema.strict, true);
    assert.equal(sent.auth, "Bearer sk-test-not-real");
  } finally {
    globalThis.fetch = real;
    if (before.k === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = before.k;
    if (before.m === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = before.m;
    await api.keyRoute(req({ provider: "anthropic" }), res());
  }
});
