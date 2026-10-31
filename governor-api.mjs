// POST /api/governor: the city's ledger goes in, an edict comes out, written by a language model in the
// voice of whoever governs Lisbon in that year: Claude (ANTHROPIC_API_KEY) or an OpenAI model
// (OPENAI_API_KEY), whichever has a key, or the one chosen in the page. Without a key the route answers
// 503 and the page falls back to its own rules.
// POST /api/governor/key sets a key from the page (kept in this server's memory, and, if asked, in the
// .env file beside it, which git ignores); GET /api/governor/status says which governor is ready. A key
// never goes back to the page.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const ENV = new URL("./.env", import.meta.url);
// keys saved earlier in .env (the environment wins)
if (existsSync(ENV))
  for (const line of readFileSync(ENV, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
let provider = process.env.GOVERNOR_PROVIDER || (process.env.OPENAI_API_KEY && !process.env.ANTHROPIC_API_KEY ? "openai" : "anthropic");
const OPENAI_MODEL = () => process.env.OPENAI_MODEL || "gpt-4.1-mini"; // quick enough to keep up with a run at 8×
const RES = ["grain", "fish", "wine", "oil", "cloth", "timber", "stone", "lime", "iron", "tiles"];
// the parts of the scene: the square, the shipyard and Arsenal, the customs quay, the Baixa
const DISTRICTS = ["terreiro", "ribeira", "alfandega", "baixa"];
const MODEL = process.env.GOVERNOR_MODEL || "claude-opus-5-5";

const PERSONAS = {
  oeiras: "Sebastião José de Carvalho e Melo, Count of Oeiras, Secretary of State of King José I. Ten years after the earthquake of 1755 you run the rebuilding of Lisbon with an iron hand: you fixed the price of bread and fish after the disaster, posted soldiers against looters, and put the royal treasury behind the new Baixa of Eugénio dos Santos. Practical, impatient, suspicious of merchants who hoard, proud of order.",
  pombal: "Sebastião José de Carvalho e Melo, now Marquis of Pombal, all-powerful minister of King José I, still rebuilding Lisbon. You favour the great merchant companies, despise idleness and disorder, and want a capital worthy of an enlightened kingdom: straight streets, sound houses, monuments to the King.",
};

const SYSTEM = `You govern Lisbon in a living simulation of its rebuilding after the earthquake of 1755. It opens in May 1765 on the Terreiro do Paço: the square with its arcaded wings and the arch begun at the head of the Rua Augusta, the royal shipyard of the Ribeira das Naus to the west ("ribeira"), the customs quay and the Casa dos Bicos to the east ("alfandega"), and the new grid of the Baixa to the north ("baixa"), half of it ruins and timber cages. No history is written ahead: what the city becomes in this run is what you and its people make of it.

How the world works, so your orders make sense:
- Merchant ships tie up at the Cais da Pedra and the customs quay. Porters carry their cargo to the market stalls on the square (grain as bread, fish, wine, olive oil, cloth) and building goods (timber, stone, lime, iron, roof tiles) to the works yard in the shipyard.
- A merchant fills his hold first with what your edict orders, then with whatever sells dearest. A hold takes about 96 units. Orders count until filled; a new edict replaces the old one.
- Townspeople buy food when hungry. When a stall is empty they queue, grow angry and quarrel; unrest rises. Soldiers posted at the market calm quarrels. Friars told to give alms take bread from the city's own stock to the hungry: what they give, the market does not sell.
- Builders fetch goods from the yard to building sites: ruins are cleared, walled in stone and lime, caged in timber with iron cramps, roofed with tiles. Builders who know the edict go first to the district you name.
- Capping a price keeps food affordable but merchants then bring less of it on their own.
- People learn your edict from the town crier at the notice board, and from each other. It takes time to spread.

Besides the day's edict you may decide two things, each only when it serves the city (else "none"):
- works: one public work from "worksPossible". It takes builders and goods, and changes daily life when finished: a statue or the arch draws crowds and pride; a fountain changes where the water carriers go; oil lamps keep a district out after dark but burn olive oil the households need; a covered market over the stalls ends the open market; "arcadeMarket" moves the four stalls into four arches of the north wing's arcade, out of the sun and off the square; "seawall" (a stone embankment along the quay: a great tremor's wave stops at it), "pave" (the Terreiro, still trodden earth, paved in white calçada: no more mud, and the square grander), the Ribeira das Naus a step at a time, each offered once its time has come: "engineShop" (a steam engine shop: the Arsenal builds paddle steamers), "foundry" (a foundry: iron ships), "gantry" (an electric gantry: steel ships), "riverfront" (once the Arsenal has gone to the Alfeite: the riverside given back to the city), "pumps" (a house of fire pumps: fires are put out twice as fast), "poorhouse" (a block: soup for the hungry poor, fewer thefts), "school" (a block: the Aula do Comércio, for the merchants and the curious). Great buildings take a whole block of ruins (its families are rehoused): a theatre (gathers people in the late afternoon), a public granary (stores grain against shortages), a royal hospital (the hurt mend faster), a convent (the friars' house and alms), a public garden. Once the city's "prestige" allows, you may decide what the square itself becomes: "fatePombal" (your plan finished), "fatePalace" (the royal palace rebuilt on it), "fateGarden" (a garden on it); a covered market makes it a market square. Ships launched from the Ribeira das Naus, works finished and houses done up raise the city's prestige and its people's pride.
- campaign: "clear" the ruins of a district faster, or "renovate" its houses with a "look" (tiles, paint, storey). The families of a house move out while it is done up, neighbours grumble at the dust, and others envy the new fronts and ask for theirs.
"petitions" tells you what the people are asking for in each district; "peoplePerHome" how crowded their homes are.
Things happen: aftershocks ("fear" is how frightened the people are; some spread rumours of a worse one), fires in the timber cages, a Jesuit preaching doom on the square ("preacher"), thefts by the desperate ("thefts"). Soldiers ("guard") calm quarrels, chase thieves and will take a preacher away (the devout will resent it); alms comfort the frightened poor. Say what you make of it.
The people have a council, the Casa dos Vinte e Quatro, which votes on works. When "councilVote" is set, they have chosen a work: "sanction" it ("approve": it is built) or "veto" it (those who voted for it will resent you); say which in your edict and why. Otherwise "sanction" is "none".

Each time you are given the city ledger as JSON. Decide. Be decisive and specific; weigh food against building and works; do not order more than two ships can carry. Reply only with the JSON the schema asks for:
- edict: the order in your voice and your century, in the requested language, as a proclamation read by a town crier at the notice board. 25 to 60 words. Name concrete goods and places, and what you build or campaign for. If something has happened in the city (see "events"), answer it.
- headline: a short title for it, under 12 words.
- reason: one or two plain sentences for a modern reader on why, citing the numbers that moved you.
- priority: the district builders should serve first: one of the districts in "districts".
- orders: up to three goods for the next ships, with quantities in units (multiples of 4).
- capped: food or household goods whose price is fixed (may be empty).
- guard: whether soldiers stand at the market.
- alms: whether the friars give bread to the hungry.
- works: { kind, district } from "worksPossible", or both "none".
- campaign: { kind: "clear" | "renovate" | "none", district (or "none"), look: tiles | paint | storey (or "none") }.`;

const MEDIA = { crier: "a town crier who reads it at the notice board" };

const SCHEMA = {
  type: "object",
  properties: {
    edict: { type: "string" },
    headline: { type: "string" },
    reason: { type: "string" },
    priority: { type: "string", enum: DISTRICTS },
    orders: {
      type: "array",
      items: {
        type: "object",
        properties: { res: { type: "string", enum: RES }, qty: { type: "integer" } },
        required: ["res", "qty"],
        additionalProperties: false,
      },
    },
    capped: { type: "array", items: { type: "string", enum: ["grain", "fish", "wine", "oil", "cloth"] } },
    guard: { type: "boolean" },
    alms: { type: "boolean" },
    works: {
      type: "object",
      properties: { kind: { type: "string", enum: ["statue", "statueSaint", "statueCommerce", "arch", "columns", "fountain", "lamps", "market", "arcadeMarket", "seawall", "pave", "engineShop", "foundry", "gantry", "riverfront", "pumps", "theatre", "granary", "hospital", "convent", "garden", "poorhouse", "school", "fatePombal", "fatePalace", "fateGarden", "none"] }, district: { type: "string", enum: [...DISTRICTS, "none"] } },
      required: ["kind", "district"],
      additionalProperties: false,
    },
    sanction: { type: "string", enum: ["approve", "veto", "none"] },
    campaign: {
      type: "object",
      properties: { kind: { type: "string", enum: ["clear", "renovate", "none"] }, district: { type: "string", enum: [...DISTRICTS, "none"] }, look: { type: "string", enum: ["tiles", "paint", "storey", "none"] } },
      required: ["kind", "district", "look"],
      additionalProperties: false,
    },
  },
  required: ["edict", "headline", "reason", "priority", "orders", "capped", "guard", "alms", "works", "campaign", "sanction"],
  additionalProperties: false,
};

let client = null,
  Anthropic = null,
  unavailable = null;
async function getClient() {
  if (client || unavailable) return client;
  try {
    ({ default: Anthropic } = await import("@anthropic-ai/sdk"));
  } catch {
    unavailable = "the @anthropic-ai/sdk package is not installed (npm install)";
    return null;
  }
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    unavailable = "no ANTHROPIC_API_KEY set; the governor follows the rules";
    return null;
  }
  client = new Anthropic();
  return client;
}

const sendJSON = (res, code, body) => {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
};
// Which governor is ready, and with what (never the key itself).
export function statusRoute(req, res) {
  sendJSON(res, 200, { provider, ready: { anthropic: !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN), openai: !!process.env.OPENAI_API_KEY }, openaiModel: OPENAI_MODEL() });
}
// A key set from the page: for this run of the server, and in .env if `remember`.
export async function keyRoute(req, res) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 4000) return sendJSON(res, 413, { error: "too large" });
  }
  let b;
  try {
    b = JSON.parse(raw);
  } catch {
    return sendJSON(res, 400, { error: "not JSON" });
  }
  const name = { openai: "OPENAI_API_KEY", anthropic: "ANTHROPIC_API_KEY" }[b?.provider];
  if (!name) return sendJSON(res, 400, { error: "unknown provider" });
  // (a key is one word of printable characters: nothing that could add a line of its own to .env)
  const key = typeof b.key === "string" ? b.key.trim() : "";
  if (key && !/^[\x21-\x7e]{8,400}$/.test(key)) return sendJSON(res, 400, { error: "not a key" });
  if (key) process.env[name] = key;
  if (b.provider === "openai" && typeof b.model === "string" && /^[\w.:-]{2,60}$/.test(b.model)) process.env.OPENAI_MODEL = b.model;
  provider = b.provider;
  client = null;
  unavailable = null;
  if (b.remember) {
    const lines = existsSync(ENV) ? readFileSync(ENV, "utf8").split("\n").filter((l) => l && !l.startsWith(name + "=") && !l.startsWith("GOVERNOR_PROVIDER=") && !(b.provider === "openai" && l.startsWith("OPENAI_MODEL="))) : [];
    lines.push(`${name}=${process.env[name]}`, `GOVERNOR_PROVIDER=${provider}`);
    if (b.provider === "openai") lines.push(`OPENAI_MODEL=${OPENAI_MODEL()}`);
    writeFileSync(ENV, lines.join("\n") + "\n", { mode: 0o600 });
  }
  statusRoute(req, res);
}
// The edict from an OpenAI model: the same instructions, the same schema, enforced (structured outputs).
async function openaiEdict(persona, lang, body) {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: OPENAI_MODEL(),
      messages: [
        { role: "system", content: `${SYSTEM}\n\nYou are ${persona}` },
        { role: "user", content: `Write the edict in ${lang}, for ${MEDIA[body.medium] || MEDIA.crier}.\n\nThe city ledger:\n${JSON.stringify(body.summary)}` },
      ],
      response_format: { type: "json_schema", json_schema: { name: "edict", strict: true, schema: SCHEMA } },
      // a reasoning model thinks little before an edict (else the city waits a minute for each one)
      ...(/^(gpt-5|o\d)/.test(OPENAI_MODEL()) ? { reasoning_effort: process.env.OPENAI_EFFORT || "low" } : {}),
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(j.error?.message || `OpenAI HTTP ${r.status}`);
    e.status = r.status;
    throw e;
  }
  const m = j.choices?.[0];
  if (m?.message?.refusal) throw Object.assign(new Error("the model declined"), { status: 502 });
  if (m?.finish_reason === "length") throw Object.assign(new Error("the edict was cut off"), { status: 502 });
  return JSON.parse(m?.message?.content || "null");
}

export async function governorRoute(req, res) {
  const send = (code, body) => sendJSON(res, code, body);
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 60000) return send(413, { error: "ledger too large" });
  }
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return send(400, { error: "not JSON" });
  }
  const persona = PERSONAS[body?.governor];
  if (!persona || !body.summary || typeof body.summary !== "object") return send(400, { error: "unknown governor or no summary" });
  const lang = body.lang === "pt" ? "European Portuguese of the period" : "English (with Portuguese names and titles kept)";

  if (provider === "openai") {
    if (!process.env.OPENAI_API_KEY) return send(503, { error: "no OpenAI key set; the governor follows the rules" });
    try {
      const out = await openaiEdict(persona, lang, body);
      if (!out) return send(502, { error: "no edict in the reply" });
      console.log(`governor ${body.governor} (OpenAI ${OPENAI_MODEL()}): ${out.priority}; works ${out.works?.kind}; sanction ${out.sanction}`);
      return send(200, { ...out, by: "openai" });
    } catch (e) {
      console.error("governor (OpenAI):", e.message);
      return send(e.status === 401 ? 503 : e.status === 429 ? 429 : 502, { error: e.status === 401 ? "the OpenAI key was refused" : e.message });
    }
  }
  const c = await getClient();
  if (!c) return send(503, { error: unavailable });
  try {
    const msg = await c.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: process.env.GOVERNOR_EFFORT || "low", format: { type: "json_schema", schema: SCHEMA } },
      system: [
        { type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } },
        { type: "text", text: `You are ${persona}` },
      ],
      messages: [{ role: "user", content: `Write the edict in ${lang}, for ${MEDIA[body.medium] || MEDIA.crier}.\n\nThe city ledger:\n${JSON.stringify(body.summary)}` }],
    });
    if (msg.stop_reason === "refusal") return send(502, { error: "the model declined" });
    if (msg.stop_reason === "max_tokens") return send(502, { error: "the edict was cut off" });
    const text = msg.content.find((b) => b.type === "text")?.text;
    if (!text) return send(502, { error: "no edict in the reply" });
    const out = JSON.parse(text);
    console.log(`governor ${body.governor}: ${out.priority}, ${out.orders?.map((o) => `${o.qty} ${o.res}`).join(", ")}; works ${out.works?.kind} ${out.works?.district}; campaign ${out.campaign?.kind} ${out.campaign?.district} (cache read ${msg.usage?.cache_read_input_tokens ?? 0})`);
    send(200, { ...out, by: "claude" });
  } catch (e) {
    if (Anthropic && e instanceof Anthropic.AuthenticationError) (unavailable = "the API key was refused"), (client = null);
    const code = Anthropic && e instanceof Anthropic.RateLimitError ? 429 : 502;
    console.error("governor:", e.message);
    send(code, { error: e.message });
  }
}
