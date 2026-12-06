// Loaded by the loopback preview server, after the game's own modules.
import { MAX_PEOPLE, selected } from "/src/agents.js";
import { HOLD, UNIT } from "/src/economy.js";
import { governorFor } from "/src/eras.js";
import { status } from "/src/governor.js";
import { updateLedger } from "/src/ledger.js";
import { BERTHS } from "/src/places.js";
import { LANG } from "/src/text.js";
import { year } from "/src/time.js";

const pt = LANG === "pt";
const text = (portuguese, english) => pt ? portuguese : english;
const modes = {
  demo: text("Normal", "Demo data"),
  worst: text("Extremo", "Worst case"),
  empty: text("Vazio", "Empty"),
  one: text("Um", "One"),
  max: text("Máximo", "Maximum"),
};
const longName = "D. Maria da Conceição de Sousa Coutinho e Meneses";
const otherNames = ["Seán O’Brien-Ó Súilleabháin", "Aleksandra Wiśniewska-Kowalczyk", "نور الهدى عبد الرحمن", "王秀英", "Jó"];
const shipNames = ["Nossa Senhora da Conceição e São José", "São Francisco de Paula"];
const councils = [
  { kind: "market", district: "terreiro", key: "market:terreiro" },
  { kind: "hospital", district: "baixa", key: "hospital:baixa" },
  { kind: "seawall", district: "ribeira", key: "seawall:ribeira" },
];
const longDecree = text(
  "O Conselho da Fazenda manda trazer pedra, cal e madeira à Ribeira das Naus. Os mestres darão primeiro passagem às varinas e aos carregadores, para que o peixe chegue ao mercado antes que aqueça. Enquanto durarem as obras do cais, os mercadores que vierem de São Salvador da Bahia de Todos os Santos entregarão os seus manifestos na Alfândega. A guarda protegerá os caminhos entre o Terreiro e a Baixa. Cada bairro enviará ao Conselho uma relação dos moradores que ficaram sem casa e dos ofícios a que podem voltar. O novo mercado terá bancas cobertas e lugar para as vendedoras que hoje trabalham ao sol.",
  "The Treasury Council orders stone, lime and timber to be brought to the Ribeira das Naus. The master builders will first make way for the fishwives and porters so that the catch can reach the market before it warms. While the quay is under repair, merchants from São Salvador da Bahia de Todos os Santos will deliver their manifests to the customs house. The guard will protect the roads between the Terreiro and the Baixa. Each quarter will send a roll of those who have lost their homes and the trades they can return to. The new market will have covered counters and room for the women who now trade in the sun.",
);

function decree(city, extreme) {
  return {
    ...city.decree, id: extreme ? 328 : 1, priority: "baixa", medium: "crier",
    year: Math.floor(year()), governor: governorFor(year()), source: "rules",
    text: extreme ? longDecree.slice(0, 600) : text("Venham pedra e cal para a reconstrução da Baixa.", "Bring stone and lime for rebuilding the Baixa."),
    reason: extreme ? text("O cais da Ribeira deve continuar aberto durante as obras. Os mestres devem entregar a madeira e a cal na Alfândega, onde ficará registada a quantidade entregue por cada mercador. A falta de pedra não deve atrasar as casas que já têm gaiola. Os carregadores serão pagos no fim do dia e antes do fecho do mercado.", "Keep the quay open during the works. Record each merchant’s delivery of timber and lime at the customs house. Give priority to houses whose frames are already up.").slice(0, 300) : "",
    orders: (extreme ? ["grain", "stone", "timber", "tiles"] : ["stone"]).map((res) => ({ res, qty: extreme ? 160 : 32 })),
    capped: extreme ? ["grain", "fish", "wine", "oil", "cloth"] : [], guard: extreme, alms: extreme,
  };
}

function ships(n, extreme) {
  return BERTHS.slice(0, n).map((berth, i) => ({
    id: i + 1, name: extreme ? shipNames[i] : "São José",
    from: extreme ? (i ? "Danzig" : "São Salvador da Bahia de Todos os Santos") : "Porto",
    berth: berth.id, state: i ? "sailing" : "docked",
    cargo: !extreme ? { grain: HOLD } : i ? { timber: HOLD - UNIT * 2, lime: UNIT, iron: UNIT } : {},
    landed: extreme && !i ? { grain: HOLD } : {},
  }));
}

function news(n, residents, time, extreme = true) {
  const snippets = extreme ? [
    text(`${longName} pediu ao Conselho uma nova banca para as vendedoras da Ribeira & Alfândega; a passagem para a Baixa fica aberta enquanto se prepara o mercado.`, `${longName} asked the council for a new stall for the Ribeira & Alfândega vendors; the road to the Baixa stays open while the market is prepared.`),
    text("A falua chegou com uma canastra de peixe.", "The fishing boat arrived with one basket of fish."),
    ...otherNames.map((name) => text(`${name} trouxe notícias da Alfândega.`, `${name} brought news from the customs quay.`)),
  ] : [
    text("Chegaram carregadores ao Cais da Pedra.", "Porters arrived at the Cais da Pedra."),
    text("A falua atracou junto ao mercado.", "The fishing boat tied up near the market."),
    text("Os mestres abriram a obra da Rua Augusta.", "The master builders opened the worksite on Rua Augusta."),
    text("O pregoeiro leu o edital no Terreiro.", "The town crier read the edict at the Terreiro."),
  ];
  return Array.from({ length: n }, (_, i) => ({
    t: time - i, kind: i % 2 ? "docked" : "petition", text: snippets[i % snippets.length],
    ...(residents.length && i % 2 === 0 ? { at: [76, 35], who: [residents[i % residents.length].id] } : {}),
  }));
}

function stressResident(residents, time) {
  const [p, ...others] = residents;
  for (const [i, name] of otherNames.entries()) others[i].name = name;
  const [friend, neighbour] = others;
  const chain = [
    ...others.slice(0, 4).map((q, i) => ({ who: q.name, id: q.id, t: time - i * 18 })),
    // A witness can die or leave Lisbon, while the story still remembers them.
    { saw: longName, id: Math.max(...residents.map((q) => q.id)) + 1, t: time - 72 },
  ];
  const know = {
    "ship:pedra": { v: { name: shipNames[0], goods: ["grain", "fish", "timber", "stone", "lime", "iron"] }, t: time, from: friend.name, fromId: friend.id, chain },
    "yard:timber": { v: false, t: time - 4, from: neighbour.name, fromId: neighbour.id },
    decree: { v: 327, t: time - 6 },
    "stall:fish": { v: false, t: time - 8 },
    "ship:quay": { v: null, t: time - 10 },
    falua: { v: true, t: time - 11 },
  };
  Object.assign(p, {
    name: longName,
    why: text(`a levar a palavra de ${neighbour.name} aos carregadores que esperam no Cais da Pedra`, `taking word from ${neighbour.name} to the porters waiting at the Cais da Pedra`),
    aims: [{ kind: "peace", name: neighbour.name, who: neighbour.id }],
    know,
    mind: { t: time, opts: [
      { label: text("ir ao cais", "go to the quay"), why: [text("a mercadoria do navio já está a sair pelo cais", "the ship’s goods are already coming ashore"), text("a obra ainda precisa de madeira", "the works still need timber")], keys: ["ship:pedra"] },
      { label: text("perguntar às vendedoras à porta do mercado", "ask the fishwives at the market door") },
      { label: text("voltar à obra de reconstrução da própria casa", "return to the rebuilding of their house") },
    ], was: text("ficar à espera à porta da Alfândega", "wait at the customs door") },
    hunger: 1, energy: 0, lonely: 1, anger: 1, fear: 1, proud: 1,
    rel: new Map(others.slice(0, 4).map((q, i) => [q.id, { name: q.name, n: i % 2 ? -1 : 2, why: i % 2 ? "argued" : "agree" }])),
    hist: news(6, residents, time),
    talkLog: news(5, residents, time - 1),
  });
  return p;
}

function chooseFixture(initial, mode, time) {
  const crowd = initial.people.map((p) => ({ ...p }));
  const city = { ...initial.city };
  const extreme = mode === "worst" || mode === "max";
  const n = mode === "empty" ? 0 : mode === "one" ? 1 : extreme ? BERTHS.length : 1;
  Object.assign(city, {
    decree: n ? decree(city, extreme) : null,
    decrees: extreme ? 328 : n ? 1 : 0,
    ships: ships(n, extreme),
    falua: { state: n ? "docked" : "away", fish: mode === "max" ? 24 : mode === "demo" ? 12 : 1 },
    capped: extreme ? ["grain", "fish", "wine", "oil", "cloth"] : [],
    stock: extreme ? { ...city.stock, grain: 0, stone: HOLD * 10, fish: 1 } : city.stock,
  });
  if (mode === "empty") crowd.length = 0;
  if (mode === "one") {
    crowd.length = 1;
    Object.assign(crowd[0], { name: "Jó", know: {}, hist: [], rel: new Map(), talkLog: [], aims: [], mind: null, why: "" });
  }
  if (mode === "max") {
    while (crowd.length < MAX_PEOPLE)
      crowd.push({ ...crowd[1], id: 1000 + crowd.length, role: "resident", inside: true });
  }
  if (extreme) {
    stressResident(crowd, time);
    // The renderer receives these fields as undefined from a partial save.
    if (mode === "worst") Object.assign(crowd[1], { name: undefined, born: undefined });
    city.petitions = { baixa: { dust: 127, renovate: 18, lines: [`${longName}: ${longDecree.slice(0, 140)}`] } };
  }
  city.log = news(mode === "max" ? 60 : extreme ? 12 : mode === "demo" ? 4 : n, crowd, time, mode !== "demo");
  city.council = {
    ...city.council,
    next: time + 15,
    session: n ? { id: 3, voteAt: time + (mode === "one" ? 15 : 90), great: extreme, options: councils } : null,
    history: Array.from({ length: mode === "max" ? 12 : extreme ? 3 : 0 }, (_, i) => ({
      winner: councils[i % councils.length], counts: [42, 18, 7], sanction: i % 2 ? "veto" : "approve",
    })),
  };
  if (mode === "one") crowd[0].ballot = { sid: 3, n: 0 };
  const person = crowd[0] || null;
  return { city, crowd, person };
}

function buildSwitch(apply) {
  const bar = document.createElement("div");
  bar.id = "break-ui";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", text("Dados de teste", "Test data"));
  const css = document.createElement("style");
  css.textContent = `
    #break-ui { position: fixed; z-index: 20; bottom: 8px; left: 50%; transform: translateX(-50%); display: flex; padding: 3px; border-radius: 8px; background: #e5e5e5; box-shadow: 0 1px 5px #0005; }
    #break-ui button { flex: 0 0 auto; margin: 0; padding: 5px 7px; border: 0; border-radius: 5px; background: none; color: #242424; font: 500 12px system-ui; }
    #break-ui button[aria-pressed="true"] { background: white; }
    #break-ui button:focus-visible { outline: 2px solid #222; outline-offset: -2px; }
  `;
  const buttons = Object.entries(modes).map(([key, label]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.data = key;
    b.textContent = label;
    b.addEventListener("click", () => selectMode(key));
    bar.append(b);
    return b;
  });
  function selectMode(key) {
    if (!Object.hasOwn(modes, key)) key = "demo";
    apply(key);
    const url = new URL(location.href);
    url.searchParams.set("data", key);
    history.replaceState(null, "", url);
    for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.data === key));
    bar.dataset.ready = "true";
  }
  document.head.append(css);
  document.body.append(bar);
  return selectMode;
}

while (!window.ready) await new Promise((resolve) => setTimeout(resolve, 50));
const initial = { city: { ...window.city }, people: window.people.slice() };
const params = new URLSearchParams(location.search);
const clock = window.clock;
clock.paused = true;
clock.t = 82;
window.view(76, 30, 1);
if (params.get("panel") !== "person" && document.querySelector("#ledger").hidden) document.querySelector("#toggle").click();
const tab = [...document.querySelectorAll("#tabs button")].find((b) => b.dataset.tab === params.get("tab"));
tab?.click();

// Keep the samples fixed while inspecting them. The real game is on a different origin.
window.addEventListener("click", (e) => {
  if (e.target.closest("#bar .speed, #timelapse, #newrun")) e.stopImmediatePropagation();
}, true);
window.addEventListener("keydown", (e) => {
  if (e.key === " " || e.key.toLowerCase() === "t") {
    e.stopImmediatePropagation();
    if (e.target === document.body) e.preventDefault();
  }
}, true);

const selectMode = buildSwitch((mode) => {
  const ledgerWasOpen = !document.querySelector("#ledger").hidden;
  const state = chooseFixture(initial, mode, clock.t);
  Object.assign(window.city, state.city);
  window.people.splice(0, window.people.length, ...state.crowd);
  Object.assign(status, { source: "rules", busy: false, error: "" });
  window.follow(state.person?.id ?? null);
  updateLedger(selected);
  if (ledgerWasOpen && document.querySelector("#ledger").hidden) document.querySelector("#toggle").click();
  const details = document.querySelector("#who details.more");
  if (details) details.open = mode !== "demo";
});
selectMode(params.get("data"));
