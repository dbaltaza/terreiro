// The Ribeira ledger, the clock bar and the inspector of the person being followed. Plain DOM.
import * as E from "./economy.js";
import { T, LANG, setLang, res as resName, stallName, districtName, workName } from "./text.js";
import { venue } from "./places.js";
import { clock, hour, dayNo, year, month, DAY } from "./time.js";
import { governorFor } from "./eras.js";
import { AREAS } from "./world.js";
import { status } from "./governor.js";
import { ageOf, newsLine, portrait, opinion } from "./agents.js";
import { FW, FH } from "./people.js";
import { RUN } from "./run.js";
import { aimLine } from "./psyche.js";
import { whenSaid, rumour, showBelievers, believers, inFact } from "./thread.js";

const $ = (s) => document.querySelector(s);
const TABS = ["edict", "council", "market", "port", "city", "news"];
let tab = (() => {
  try {
    return localStorage.getItem("terreiro.tab") || "edict";
  } catch {
    return "edict";
  }
})();
// a 7 px icon from the atlas, drawn at twice the size
const ico = (i) => `<i class="ico" style="background-position:-${i * 14}px 0"></i>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const named = (value) => (typeof value === "string" && value.trim()) || T("ui.unknownResident");
const countText = (key, n, field = "n") => T(`ui.${key}${n === 1 ? "One" : ""}`, { [field]: n });
export const compactPanels = () => globalThis.innerWidth <= 860;
let city, people, hooks, lastSelection;

// The governor's key: kept by the local server (and in its .env file if asked), never in the page.
async function openGovernorKey() {
  let box = $("#govKey");
  if (!box) {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div id="govKey" hidden><form>
        <h2>${T("ui.gov.title")}</h2>
        <p class="muted">${T("ui.gov.about")}</p>
        <label>${T("ui.gov.provider")} <select name="provider"><option value="openai">OpenAI</option><option value="anthropic">Claude (Anthropic)</option></select></label>
        <label>${T("ui.gov.key")} <input name="key" type="password" autocomplete="off" placeholder="sk-…"></label>
        <label class="model">${T("ui.gov.model")} <input name="model" placeholder="gpt-4.1-mini"></label>
        <label class="check"><input name="remember" type="checkbox"> ${T("ui.gov.remember")}</label>
        <p class="state muted"></p>
        <p class="buttons"><button type="button" class="ghost cancel">${T("ui.gov.close")}</button> <button type="submit">${T("ui.gov.save")}</button></p>
      </form></div>`,
    );
    box = $("#govKey");
    const f = box.querySelector("form");
    const show = (s) => {
      f.provider.value = s.ready.anthropic || s.ready.openai ? s.provider : "openai";
      f.model.value = s.openaiModel || "";
      f.querySelector(".model").hidden = f.provider.value !== "openai";
      f.querySelector(".state").textContent = T("ui.gov.state", { claude: T(s.ready.anthropic ? "ui.gov.ready" : "ui.gov.none"), openai: T(s.ready.openai ? "ui.gov.ready" : "ui.gov.none") });
    };
    f.provider.addEventListener("change", () => (f.querySelector(".model").hidden = f.provider.value !== "openai"));
    box.querySelector(".cancel").addEventListener("click", () => (box.hidden = true));
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const res = await fetch("/api/governor/key", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider: f.provider.value, key: f.key.value, model: f.model.value, remember: f.remember.checked }) }).catch(() => null);
      f.key.value = "";
      if (!res?.ok) return (f.querySelector(".state").textContent = T("ui.gov.failed"));
      show(await res.json());
      hooks.governorKey?.(); // the governor is asked again at once
    });
    box.show = show;
  }
  box.hidden = false;
  const s = await fetch("/api/governor/status").then((r) => r.json()).catch(() => null);
  if (s) box.show(s);
  else box.querySelector(".state").textContent = T("ui.gov.failed");
}
export function initLedger(c, ppl, h) {
  city = c;
  people = ppl;
  hooks = h;
  document.body.insertAdjacentHTML(
    "beforeend",
    `<header id="bar">
      <div class="speed tile" role="group" aria-label="speed">
        <button data-s="0" title="Pause (Space)">❚❚</button><button data-s="1">1×</button><button data-s="2">2×</button><button data-s="4">4×</button><button data-s="8">8×</button>
      </div>
      <div class="cartouche tile"><b class="when" id="clock"></b><span class="sub"><span id="cal"></span> · <span id="prestige" title="${T("ui.prestigeTip")}"></span> · <span id="mood"></span></span></div>
      <div class="acts tile">
        <button id="pick" class="primary" title="N" aria-label="${T("ui.pick.button")}"><span class="full-label">${T("ui.pick.button")}</span><span class="short-label">${T("ui.followShort")}</span><kbd>N</kbd></button>
        <button id="toggle" title="L" aria-label="${T("ui.ledger")}" aria-controls="ledger" aria-expanded="false"><span class="full-label">${T("ui.ledger")}</span><span class="short-label">${T("ui.ledgerShort")}</span><kbd>L</kbd></button>
        <button id="more" title="${T("ui.moreMenu")}" aria-haspopup="true" aria-expanded="false">⋯</button>
        <div id="menu" class="tile" hidden>
          <button id="timelapse" title="T">${T("ui.tl.start")}</button>
          <button id="newrun" title="${T("ui.newRunTip")}">${T("ui.newRun")}</button>
          <button id="seed" title="${T("ui.seedTip")}">${T("ui.seed", { n: RUN.seed })}</button>
          <button id="lang" title="Language">${LANG === "pt" ? "English" : "Português"}</button>
        </div>
      </div>
    </header>
    <aside id="ledger" hidden>
      <header class="ledger-heading"><h1>${T("ui.ledger")}</h1><button type="button" class="close" aria-label="${T("ui.closePanel")}">×</button></header>
      <nav id="tabs">${TABS.map((t) => `<button data-tab="${t}">${T("ui.tab." + t)}</button>`).join("")}</nav>
      <div id="pane"></div>
    </aside>
    <aside id="who" hidden></aside>
    <div id="toasts" aria-live="polite"></div>
    <div id="believers" hidden></div>`,
  );
  $("#bar .speed").addEventListener("click", (e) => {
    const s = e.target.dataset.s;
    if (s === undefined) return;
    if (s === "0") clock.paused = !clock.paused;
    else (clock.speed = Number(s)), (clock.paused = false);
  });
  $("#toggle").addEventListener("click", toggleLedger);
  $("#ledger .close").addEventListener("click", () => {
    setLedgerOpen(false);
    $("#toggle").focus();
  });
  $("#pick").addEventListener("click", () => hooks.pick?.());
  const menu = (open) => {
    $("#menu").hidden = !open;
    $("#more").setAttribute("aria-expanded", String(open));
    $("#more").classList.toggle("on", open);
  };
  $("#more").addEventListener("click", () => menu($("#menu").hidden));
  $("#menu").addEventListener("click", (e) => e.target.closest("button") && e.target.id !== "seed" && menu(false));
  addEventListener("click", (e) => !e.target.closest("#bar .acts") && menu(false));
  addEventListener("keydown", (e) => e.key === "Escape" && menu(false));
  $("#timelapse").addEventListener("click", () => hooks.timelapse?.());
  // the run's seed: a link that replays this city (the people's choices are the seed's; Claude's are his own)
  $("#seed").addEventListener("click", () => {
    const u = new URL(location.href);
    u.search = `?seed=${RUN.seed}&reset`;
    navigator.clipboard?.writeText(u.href).catch(() => {});
    $("#seed").textContent = T("ui.copied");
    setTimeout(() => ($("#seed").textContent = T("ui.seed", { n: RUN.seed })), 1500);
  });
  $("#toasts").addEventListener("click", (e) => {
    const t = e.target.closest("[data-at]");
    if (t) hooks.flyTo?.(...t.dataset.at.split(",").map(Number), t.dataset.who);
  });
  $("#tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (!b) return;
    tab = b.dataset.tab;
    try {
      localStorage.setItem("terreiro.tab", tab);
    } catch {}
    lastPane = "";
    ledger();
  });
  $("#newrun").addEventListener("click", () => hooks.newRun?.());
  $("#lang").addEventListener("click", () => {
    setLang(LANG === "pt" ? "en" : "pt");
    const u = new URL(location.href);
    u.searchParams.delete("lang");
    location.href = u.href;
  });
  $("#pane").addEventListener("click", (e) => {
    if (e.target.closest("#toArcades")) return hooks.toArcades?.();
    if (e.target.closest("#govSet")) return openGovernorKey();
    const li = e.target.closest("li[data-at]");
    if (li) {
      if (compactPanels()) setLedgerOpen(false);
      hooks.flyTo(...li.dataset.at.split(",").map(Number), li.dataset.who);
    }
  });
  // ("toggle" does not bubble: caught on its way down)
  $("#who").addEventListener(
    "toggle",
    (e) => {
      if (!e.target.matches?.("details.more")) return;
      moreOpen = e.target.open;
      try {
        localStorage.setItem("terreiro.more", moreOpen ? "1" : "0");
      } catch {}
    },
    true,
  );
  $("#who").addEventListener("click", (e) => {
    const bl = e.target.closest("[data-believe]");
    if (bl) return showBelievers(shown, bl.dataset.believe), believersTile(), inspector(shown);
    const a = e.target.closest("[data-person]");
    if (a) {
      const person = people.find((p) => p.id === Number(a.dataset.person));
      if (person) {
        hooks.follow(person.id);
        inspector(person);
      }
    }
    if (e.target.closest(".close")) hooks.follow(null);
  });
  addEventListener("keydown", (e) => {
    if (e.target.closest?.("input,textarea")) return;
    if (e.key === "l" || e.key === "L") toggleLedger();
    if (e.key === " " && !e.target.closest?.("button,summary,select,[contenteditable]")) (clock.paused = !clock.paused), e.preventDefault();
    // who else believes what the person followed believes (the first belief their choice rests on)
    if (e.key === "b" || e.key === "B") rumour.key ? showBelievers(null) : showBelievers(shown, firstBelief(shown)), believersTile(), inspector(shown);
    if (e.key === "Escape") showBelievers(null), believersTile();
  });
  $("#believers").addEventListener("click", (e) => e.target.closest(".close") && (showBelievers(null), believersTile(), inspector(shown)));
}

const bar = (v, max, cls = "") => `<span class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, (v / max) * 100)).toFixed(0)}%"></i></span>`;
// The why of what they chose, as far as it was word from others: each belief it rests on that someone told
// them, followed back from whoever told them to whoever told that one, to whoever saw it; each name a link
// to that person. (What they saw themselves is said among the reasons already.)
function personLabel(name, id) {
  const label = `<bdi>${esc(named(name))}</bdi>`;
  return id != null && people.some((p) => p.id === Number(id))
    ? `<button type="button" class="person-link" data-person="${Number(id)}">${label}</button>`
    : label;
}

function whyChain(p) {
  const o = p.mind?.opts?.[0];
  if (!o?.keys?.length) return "";
  const at = whenSaid;
  const rows = o.keys
    .map((k) => {
      const b = p.know[k];
      if (!b?.chain) return "";
      // (further back, each says whom they told: "Maria told Domingos at 09:40")
      const told = (c, i) => (i ? T("ui.why.toldTo", { who: personLabel(c.who, c.id), to: esc(named(b.chain[i - 1].who)), t: at(c.t) }) : T("ui.why.told", { who: personLabel(c.who, c.id), t: at(c.t) }));
      const steps = b.chain.map((c, i) => (c.saw !== undefined ? T("ui.why.sawBy", { who: personLabel(c.saw, c.id), t: at(c.t) }) : told(c, i)));
      // the belief as the Knows list puts it: the stall and whether it has goods, the yard and its timber
      const [what, val] = belief(k, b);
      return `<li><b>${esc(val === null ? what : `${what}: ${val}`)}</b><small>${steps.join(" ← ")}</small></li>`;
    })
    .join("");
  return rows ? `<ul class="chain">${rows}</ul>` : "";
}
// Why they are doing what they are doing (the line above says what): its reasons in one line, where the
// word they had from others came from, the plan it took the place of if they changed their mind, what else
// they might have done, and a way to see who else believes the same.
function whyFirst(p) {
  const [o, ...rest] = p.mind?.opts || [];
  if (!o) return "";
  const alt = rest
    .slice(0, 2)
    .map((a) => esc(a.label))
    .join(" · ");
  const key = firstBelief(p);
  const aim = aimLine(p);
  return `<h3>${T("ui.why.title")}</h3>
    ${aim ? `<p class="aim">${esc(aim)}</p>` : ""}
    <p class="because">${esc(o.why.length ? o.why.join(" · ") : o.label)}</p>
    ${whyChain(p)}
    ${p.mind.was ? `<p class="was">${T("ui.was", { was: esc(p.mind.was) })}</p>` : ""}
    ${alt ? `<p class="instead">${T("ui.insteadOf", { what: alt })}</p>` : ""}
    ${key ? `<p class="others"><a data-believe="${esc(key)}"${rumour.key === key && rumour.of === p.id ? ' class="on"' : ""}>${T("ui.believers.link")}</a> <kbd>B</kbd></p>` : ""}`;
}
// The one or two traits that stand out, in words ("devout · impatient"); the middling ones go unsaid.
function standout(p) {
  if (!p.traits) return "";
  return Object.entries(p.traits)
    .filter(([, v]) => Math.abs(v - 0.5) >= 0.25)
    .sort((a, b) => Math.abs(b[1] - 0.5) - Math.abs(a[1] - 0.5))
    .slice(0, 2)
    .map(([k, v]) => T(`traitWord.${v > 0.5 ? "hi" : "lo"}.${k}`))
    .join(" · ");
}
// whether "More" is open: kept from one person to the next, and from one visit to the next
let moreOpen = (() => {
  try {
    return localStorage.getItem("terreiro.more") === "1";
  } catch {
    return false;
  }
})();
const hhmm = (h) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`;
const agoText = (t) => {
  const s = Math.max(0, Math.round(clock.t - t));
  return s < 3 ? T("ui.now") : T("ui.ago", { n: s < 90 ? `${s}s` : `${Math.round(s / 60)}m` });
};
// (a placeholder filled in where it stands, so that the panel is not redrawn every second only because
// "4s ago" has become "5s ago")
const ago = (t) => `<span class="ago" data-t="${t}"></span>`;

// The ledger starts closed, so that the first sight is the city; L or its button opens it, and what it
// holds is drawn at once, not at the next tick.
function toggleLedger() {
  setLedgerOpen($("#ledger").hidden);
}

function setLedgerOpen(open) {
  $("#ledger").hidden = !open;
  $("#toggle").setAttribute("aria-expanded", String(open));
  if (open) ledger();
}

export function updateLedger(selected) {
  if (compactPanels() && selected && selected !== lastSelection && !$("#ledger").hidden) setLedgerOpen(false);
  lastSelection = selected;
  const h = hour();
  $("#clock").textContent = `${T("ui.month." + month())} ${Math.floor(year())} · ${hhmm(h)}`;
  const gov = governorFor(year());
  $("#cal").textContent = `${T("ui.day")} ${dayNo() + 1} · ${gov.short[LANG]}`;
  for (const b of document.querySelectorAll("#bar .speed button")) b.classList.toggle("on", b.dataset.s === "0" ? clock.paused : !clock.paused && Number(b.dataset.s) === clock.speed);
  // the city's standing and its mood
  $("#prestige").textContent = `★ ${Math.round(city.prestige || 0)}`;
  const mood = (city.pride || 0) - city.unrest - (city.fear || 0) * 0.5;
  $("#mood").textContent = T(mood > 0.15 ? "ui.moodProud" : mood > -0.15 ? "ui.moodCalm" : mood > -0.45 ? "ui.moodUneasy" : "ui.moodAngry");
  $("#mood").className = mood > 0.15 ? "good" : mood > -0.15 ? "" : "bad";
  toasts();
  believersTile();
  if (!$("#ledger").hidden) ledger();
  inspector(selected);
}

// The great events of the run, on the screen for a few seconds; click one to go there.
const TOAST = new Set(["fire", "quake", "launch", "workDone", "preacher", "theft", "vote", "veto", "collapse", "moved"]);
let seenLog = null;
function toasts() {
  const top = city.log[0];
  if (seenLog === null) seenLog = top;
  const fresh = [];
  for (const e of city.log) {
    if (e === seenLog) break;
    if (TOAST.has(e.kind)) fresh.push(e);
  }
  seenLog = top;
  const box = $("#toasts");
  for (const e of fresh.slice(0, 3).reverse()) {
    const el = document.createElement("div");
    el.className = "toast " + e.kind;
    if (e.at) el.dataset.at = e.at.join(",");
    if (e.who) el.dataset.who = e.who[0];
    el.textContent = e.text;
    box.prepend(el);
    setTimeout(() => el.classList.add("gone"), 7000);
    setTimeout(() => el.remove(), 7800);
  }
  while (box.children.length > 4) box.lastChild.remove();
}

let lastPane = "";
function ledger() {
  for (const b of document.querySelectorAll("#tabs button")) b.classList.toggle("on", b.dataset.tab === tab);
  const html = { edict: edictPane, council: councilPane, market: marketPane, port: portPane, city: cityPane, news: newsPane }[tab]();
  if (html !== lastPane) ($("#pane").innerHTML = html), (lastPane = html);
}

// ---- the edict, dressed as its century would have printed it ----
// Who writes the edicts: the rules, Claude or an OpenAI model; and a button to give the governor a key.
const govLine = () => `<p class="govline"><span>${T("ui.gov.by")}: <b class="src ${status.source || ""}">${status.source ? T("ui." + status.source) : "…"}</b>${status.busy ? ` · ${T("ui.gov.asking")}` : ""}${status.error && status.source === "rules" ? ` <small>(${esc(status.error)})</small>` : ""}</span><button id="govSet" class="ghost">${T("ui.gov.set")}</button></p>`;
function edictPane() {
  const d = city.decree;
  if (!d) return `${govLine()}<p class="muted">${status.busy ? T("ui.gov.thinking") : T("ui.waiting")}</p>`;
  const m = d.medium || "crier";
  const who = d.governor?.title?.[LANG] || "";
  const text = esc(d.text);
  let card;
  if (m === "crier")
    card = `<article class="card parchment"><h3>${T("ui.edictTitle")}</h3><p>${text}</p><footer>— ${esc(who)}, ${d.year}</footer></article>`;
  else if (m === "paper")
    card = `<article class="card paper"><header><b>${T("ui.masthead")}</b><span>Lisboa, ${d.year} · ${T("ui.price1")}</span></header><h3>${esc(d.headline || "")}</h3><p>${text}</p></article>`;
  else if (m === "radio") card = `<article class="card radio">${ico(34)}<div><small>${T("ui.onAir")} · ${d.year}</small><p>${text}</p></div></article>`;
  else if (m === "tv") card = `<article class="card tv"><div class="screen"><p>${text}</p><div class="third">${esc(d.headline || T("edict.head.tv"))}</div></div><small>${T("ui.tvNews")} · ${d.year}</small></article>`;
  else {
    const likes = 40 + ((d.id * 37) % 300) + Math.round(city.unrest * 800);
    card = `<article class="card post"><header><span class="avatar"></span><b>${T("ui.medium.social")}</b><small>${T("ui.verified")} · ${d.year}</small></header><p>${text.replace(/(#\w+)/g, "<em>$1</em>")}</p><footer>♥ ${likes} · ↻ ${Math.round(likes / 6)} · ${T("ui.replies", { n: Math.round(likes / 9) })}</footer></article>`;
  }
  return `${govLine()}${card}
    <p class="meta">№ ${d.id} · <span class="src ${d.source}">${T("ui." + d.source)}</span>${status.busy ? " · …" : ""}</p>
    ${d.reason ? `<p class="reason"><b>${T("ui.reason")}</b> ${esc(d.reason)}</p>` : ""}
    <ul class="chips">${chips(d)}</ul>`;
}

// ---- the goods: one row each, the bar marking the day's need ----
function marketPane() {
  const fc = E.forecast(city, people.length);
  const d = city.decree;
  const row = (r) => {
    const f = fc[r];
    const days = f.days;
    const cls = days < 0.5 ? "bad" : days < 1.2 ? "warn" : "ok";
    const max = Math.max(f.need * 2, f.stock, 20);
    const ord = d?.orders?.find((o) => o.res === r);
    const demand = f.hasDemand
      ? `${f.need ? T("ui.needDay", { n: f.need }) : T("ui.lowDemand")} · ${days > 9 ? "9+" : days.toFixed(1)} ${T("ui.days")}`
      : T("ui.noDemand");
    return `<li class="${cls}">
      <div class="top">${ico(E.iconOf(r))}<b>${resName(r)}</b>${ord ? `<em class="ord">+${ord.qty} ${T("ui.ordered")}</em>` : ""}${city.capped.includes(r) ? `<em class="cap">${T("ui.capped")}</em>` : ""}<span class="n">${f.stock}</span></div>
      <div class="gauge"><i style="width:${Math.min(100, (f.stock / max) * 100).toFixed(0)}%"></i><s style="left:${Math.min(100, (f.need / max) * 100).toFixed(0)}%" title="${T("ui.need")}"></s></div>
      <small>${demand}${f.coming ? ` · +${f.coming} ${T("ui.coming")}` : ""} · ${f.price.toFixed(1)} ${T("ui.price")}</small></li>`;
  };
  // (to show it without waiting for the people to vote for it)
  const move = venue.kind === "stalls" && !city.sites.some((s) => (s.job === "market" || s.job === "arcadeMarket") && !s.done) ? `<p><button id="toArcades" class="ghost">${T("ui.toArcades")}</button></p>` : "";
  return `<p class="muted">${T("ui.venue." + venue.kind)}</p>${move}
    <h2>${T("ui.households")}</h2><ul class="goods">${[...E.FOOD, ...E.HOME].map(row).join("")}</ul>
    <h2>${T("ui.rebuilding")}</h2><ul class="goods">${E.BUILD.map(row).join("")}</ul>`;
}

function portPane() {
  const ships =
    city.ships
      .map(
        (s) => `<li><div class="top"><b>${esc(s.name)}</b><span class="badge ${s.state}">${T("ui." + s.state)}</span></div><small>${T("ui.from")} ${esc(s.from)} · ${T("berth." + s.berth)}</small>
        <div class="cargo">${Object.entries(s.cargo)
          .filter(([, n]) => n > 0)
          .map(([g, n]) => `<span>${ico(E.iconOf(g))}${n}</span>`)
          .join("") || "—"}</div></li>`,
      )
      .join("") || `<li class="muted">${T("ui.none")}</li>`;
  const f = city.falua;
  return `<h2>${T("ui.ships")}</h2><ul class="ships">${ships}</ul>
    <h2>${T("ui.fishboat")}</h2><p class="muted">${f && f.state === "docked" ? countText("faluaIn", f.fish) : T("ui.noShip")}</p>`;
}

function cityPane() {
  const sites = city.sites.filter((s) => !s.done);
  const reno = sites.filter((s) => s.state === "renovate").length;
  const u = Math.round(city.unrest * 100);
  return `<div class="mood"><span>${T("ui.unrest")}</span><div class="gauge big ${u > 45 ? "bad" : u > 25 ? "warn" : "ok"}"><i style="width:${u}%"></i></div><b>${u}%</b></div>
    <dl class="stats">
      <div><dt>${T("ui.people")}</dt><dd>${people.length}</dd></div>
      <div><dt>${T("ui.hungry")}</dt><dd>${city.hungry}</dd></div>
      <div><dt>${T("ui.queue")}</dt><dd>${city.queue}</dd></div>
      <div><dt>${T("ui.idle")}</dt><dd>${city.idle}</dd></div>
      <div><dt>${T("ui.sites")}</dt><dd>${sites.length - reno}</dd></div>
      <div><dt>${T("ui.renovations")}</dt><dd>${reno}</dd></div>
      <div><dt>${T("ui.built")}</dt><dd>${city.built}</dd></div>
      <div><dt>${T("ui.decrees")}</dt><dd>${city.decrees}</dd></div>
    </dl>
    <h2>${T("ui.standing")}</h2>
    <dl class="stats">
      <div><dt>${T("ui.prestige")}</dt><dd>★ ${Math.round(city.prestige || 0)}</dd></div>
      <div><dt>${T("ui.launched")}</dt><dd>${city.launches || 0}</dd></div>
      <div><dt>${T("ui.worksDone")}</dt><dd>${(city.worksDone || []).length}</dd></div>
      <div><dt>${T("ui.square")}</dt><dd>${T("ui.fate." + (city.squareFate || "open"))}</dd></div>
    </dl>
    ${projectList()}
    <h2>${T("ui.petitions")}</h2><ul class="districts">${AREAS.map((a) => {
      const p = city.petitions?.[a.id];
      return `<li>${esc(districtName(a.id))} <small>${p && (p.dust || p.renovate) ? T("ui.pCount", { dust: p.dust, reno: p.renovate }) : T("ui.pNone")}</small>${p?.lines?.[0] ? `<br><small>“${esc(p.lines[0])}”</small>` : ""}</li>`;
    }).join("")}</ul>`;
}

// ---- the Casa dos Vinte e Quatro ----
const VOTE_COLS = ["#c4553f", "#3d6aa8", "#d8b25a"];
function councilPane() {
  const c = city.council;
  if (!c) return "";
  const s = c.session;
  let html = `<p class="muted">${T("ui.councilAbout")}</p>`;
  if (s) {
    // how the city leans, person by person, and who has come to vote
    const lean = s.options.map(() => 0),
      cast = s.options.map(() => 0);
    for (const p of people) {
      if (["seller", "preacher", "crier", "marques"].includes(p.role)) continue;
      lean[s.options.indexOf(opinion(p, s)[0].o)]++;
      if (p.ballot?.sid === s.id) cast[p.ballot.n]++;
    }
    const total = lean.reduce((a, b) => a + b, 0) || 1;
    const left = Math.max(0, Math.round(((s.voteAt - clock.t) / DAY) * 24));
    html += `<h2>${T(s.great ? "ui.councilGreat" : "ui.councilNow")}</h2><p class="muted">${countText("voteIn", left, "h")}</p><ul class="poll">${s.options
      .map((o, i) => `<li><span class="dot" style="background:${VOTE_COLS[i]}"></span><b>${esc(workName(o))}</b> <small>${esc(districtName(o.district))}</small><div class="gauge"><i style="width:${Math.round((lean[i] / total) * 100)}%;background:${VOTE_COLS[i]}"></i></div><small>${countText("leaning", lean[i])}${cast[i] ? " · " + countText("cast", cast[i]) : ""}</small></li>`)
      .join("")}</ul>`;
  } else html += `<p class="muted">${countText("councilNext", Math.max(0, Math.round(((c.next - clock.t) / DAY) * 24)), "h")}</p>`;
  if (c.history.length)
    html += `<h2>${T("ui.councilPast")}</h2><ul class="projects">${c.history
      .map((h) => `<li>${esc(workName(h.winner))} <small>${h.counts.join("–")} · ${h.sanction ? T("ui." + h.sanction) : T("ui.awaiting")}</small></li>`)
      .join("")}</ul>`;
  return html;
}

function projectList() {
  const done = (city.worksDone || []).map((k) => k.split(":"));
  const going = city.sites.filter((s) => s.job && !s.done);
  if (!done.length && !going.length) return "";
  const li = (kind, district, extra) => `<li>${esc(workName({ kind, district }))} <small>${esc(districtName(district))}${extra ? " · " + extra : ""}</small></li>`;
  return `<ul class="projects">${going.map((s) => li(s.job, s.district, T("ui.building", { phase: T("phase." + (E.phaseOf(s)?.name || "roof")) }))).join("")}${done.map(([kind, district]) => li(kind, district, "✓")).join("")}</ul>`;
}

function newsPane() {
  if (!city.log.length) return `<p class="muted">${T("ui.newsEmpty")}</p>`;
  const limit = 30;
  const heading = city.log.length > limit ? `<p class="muted">${T("ui.newsRecent", { n: limit })}</p>` : "";
  return `${heading}<ol class="log">${city.log
    .slice(0, limit)
    .map((e) => `<li class="${e.kind}" ${e.at ? `data-at="${e.at.join(",")}"` : ""} ${e.who ? `data-who="${e.who[0]}"` : ""}><time>${hhmm(((e.t / DAY) * 24 + 6.5) % 24)}</time>${esc(e.text)}</li>`)
    .join("")}</ol>`;
}

function chips(d) {
  const out = [`<li>${T("gist.priority", { district: districtName(d.priority) })}</li>`];
  for (const o of d.orders || []) out.push(`<li>${ico(E.iconOf(o.res))}+${o.qty} ${resName(o.res)}</li>`);
  for (const r of d.capped || []) out.push(`<li class="cap">${T("gist.cap", { res: resName(r) })}</li>`);
  if (d.guard) out.push(`<li>${T("gist.guard")}</li>`);
  if (d.alms) out.push(`<li>${T("gist.alms")}</li>`);
  return out.join("");
}

function belief(k, v) {
  if (k.startsWith("stall:")) return [stallName(k.slice(6)), v.v ? T("ui.has") : T("ui.empty")];
  if (k.startsWith("yard:")) return [`${T("ui.yard")} · ${resName(k.slice(5))}`, v.v ? T("ui.has") : T("ui.empty")];
  if (k.startsWith("ship:")) return [T("berth." + k.slice(5)), v.v ? `${v.v.name}: ${v.v.goods.map(resName).join(", ")}` : T("ui.noShip")];
  if (k === "falua") return [T("ui.fishboat"), v.v ? T("ui.has") : T("ui.noShip")];
  if (k === "decree") return [T("ui.edict"), `№ ${v.v}${city.decree && v.v < city.decree.id ? ` (${T("ui.old")})` : ""}`];
  // the rest as the people would say it
  const line = newsLine(k, v.v);
  return line ? [line, null] : [k, String(v.v)];
}

// the belief `B` shows across the city: the first their choice rests on, else the freshest word they had
// from someone
function firstBelief(p) {
  if (!p) return null;
  return p.mind?.opts?.[0]?.keys?.find((k) => p.know[k]) || Object.entries(p.know).filter(([, b]) => b.fromId != null).sort((a, b) => b[1].t - a[1].t)[0]?.[0] || null;
}
// Who else believes it, in figures, while the believers are shown on the map: the belief as the person
// followed holds it, how many believe the same and how many heard otherwise, and what is really there.
let believersHTML = "";
function believersTile() {
  const el = $("#believers");
  if (!rumour.key) return void ((el.hidden = true), (believersHTML = ""));
  const p = people.find((q) => q.id === rumour.of);
  const { same, other } = believers(rumour.key, rumour.v);
  const [what, val] = belief(rumour.key, { v: rumour.v });
  const fact = p && inFact(rumour.key, rumour.v, p);
  const n = (key, k) => T(`ui.believers.${key}${k === 1 ? "One" : ""}`, { n: k });
  const html = `<b>${esc(val === null ? what : `${what}: ${val}`)}</b><span class="same">${n("same", same.length)}</span><span>${n("other", other.length)}</span>${fact ? `<span class="fact">${esc(fact)}</span>` : ""}<button class="close" title="Esc">×</button>`;
  if (html !== believersHTML) (el.innerHTML = believersHTML = html);
  el.hidden = false;
}

// what they would vote at the council, and why
function voteLine(p) {
  const s = city.council?.session;
  if (!s || ["seller", "preacher", "crier", "marques"].includes(p.role)) return "";
  const [best] = opinion(p, s);
  return `<h3>${T("ui.council")}</h3><p class="vote">${T(p.ballot?.sid === s.id ? "ui.votedFor" : "ui.wouldVote", { what: esc(workName(best.o)) })}<small>${best.why.map(esc).join(" · ")}</small></p>`;
}

let shown = null,
  lastHTML = "";
// whom the watcher was pointed to, and why (said at the head of their panel while it is theirs)
let pick = null;
export function picked(id, why) {
  pick = { id, why };
  if (compactPanels() && !$("#ledger").hidden) setLedgerOpen(false);
}
function inspector(p) {
  const el = $("#who");
  if (!p) {
    if (!el.hidden) el.hidden = true;
    shown = null;
    return;
  }
  el.hidden = false;
  const knows = Object.entries(p.know)
    .filter(([, v]) => v.t > -60 || v.from)
    .sort((a, b) => b[1].t - a[1].t)
    .slice(0, 6)
    .map(([k, v]) => {
      const [what, val] = belief(k, v);
      const src = v.from ? T("ui.toldBy", { who: esc(v.from) }) : T("ui.seen");
      return `<li>${val === null ? esc(what) : `<b>${what}</b>: ${esc(val)}`} <small>${src}, ${ago(v.t)}</small></li>`;
    })
    .join("");
  const rel = [...p.rel.entries()]
    .filter(([, o]) => Math.abs(o.n) >= 0.9)
    .sort((a, b) => Math.abs(b[1].n) - Math.abs(a[1].n))
    .slice(0, 4)
    .map(([id, o]) => `<li>${personLabel(o.name, id)} <span class="${o.n > 0 ? "good" : "bad"}">${o.n > 0 ? "♥" : "✕"}</span> <small>${T("rel." + o.why)}</small></li>`)
    .join("");
  const traits = p.traits
    ? Object.entries(p.traits)
        .map(([k, v]) => `<span>${T("trait." + k)} ${bar(v, 1, "dim")}</span>`)
        .join("")
    : "";
  // (what happened to them, and what they have been saying and hearing, in the order it came)
  const hist = [...p.hist.slice(1, 6), ...(p.talkLog || [])]
    .sort((a, b) => b.t - a.t)
    .slice(0, 8)
    .map((h) => `<li><small>${ago(h.t)}</small> ${esc(h.text)}</li>`)
    .join("");
  const marks = standout(p);
  const age = Number.isFinite(p.born) ? ageOf(p) : null;
  // the story first (what they are doing, why, and what it won over); the rest of them under "More"
  const html = `<button type="button" class="close" aria-label="${T("ui.closePanel")}">×</button>
    <canvas class="portrait" width="${FW * 3}" height="${FH * 3}"></canvas>
    <h2><bdi>${esc(named(p.name))}</bdi></h2>
    ${pick?.id === p.id ? `<p class="picked">${T("ui.pick." + pick.why)}</p>` : ""}
    <p class="role">${T("role." + ((["nun", "fisherman", "beggar", "maid", "elder"].includes(p.kind) && p.role !== "seller") || (p.kind === "lady" && p.role === "resident") ? p.kind : p.role))}${p.stall ? ` · ${stallName(p.stall)}` : ""}${age !== null && age >= 0 ? ` · ${T("ui.age")} ${age}` : ""}</p>
    <p class="doing">${esc(p.why || "…")}</p>
    ${whyFirst(p)}
    <details class="more" ${moreOpen ? "open" : ""}><summary>${T("ui.more")}</summary>
    ${voteLine(p)}
    <h3>${T("ui.feeling")}</h3>
    <div class="needs"><span>${T("ui.hunger")} ${bar(p.hunger, 1, p.hunger > 0.8 ? "bad" : p.hunger > 0.55 ? "warn" : "")}</span><span>${T("ui.energy")} ${bar(p.energy ?? 1, 1, p.energy < 0.3 ? "bad" : p.energy < 0.55 ? "warn" : "")}</span><span>${T("ui.company")} ${bar(1 - (p.lonely ?? 0), 1, p.lonely > 0.7 ? "warn" : "")}</span><span>${T("ui.temper")} ${bar(p.anger, 1, p.anger > 0.55 ? "bad" : "")}</span>${p.fear > 0.05 ? `<span>${T("ui.fear")} ${bar(p.fear, 1, p.fear > 0.5 ? "bad" : "warn")}</span>` : ""}${p.proud > 0.05 ? `<span>${T("ui.proud")} ${bar(p.proud, 1, "")}</span>` : ""}</div>
    ${traits ? `<h3>${T("ui.character")}</h3>${marks ? `<p class="marks">${esc(marks)}</p>` : ""}<div class="traits">${traits}</div>` : ""}
    ${knows ? `<h3>${T("ui.knows")}</h3><ul>${knows}</ul>` : ""}
    ${rel ? `<h3>${T("ui.memory")}</h3><ul>${rel}</ul>` : ""}
    ${hist ? `<h3>${T("ui.recent")}</h3><ul class="hist">${hist}</ul>` : ""}
    </details>`;
  if (html !== lastHTML || shown !== p) {
    const focus = shown === p && el.contains(document.activeElement) ? document.activeElement.dataset.person : null;
    el.innerHTML = html;
    lastHTML = html;
    if (shown !== p) el.scrollTop = 0; // someone new: their panel from the top, their name first
    if (focus != null) el.querySelector(`[data-person="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
    shown = p;
  }
  for (const a of el.querySelectorAll(".ago")) {
    const text = agoText(Number(a.dataset.t));
    if (a.textContent !== text) a.textContent = text;
  }
  // the person, three times life size, as they are this moment
  const cv = el.querySelector("canvas.portrait");
  if (cv) portrait(p, cv);
}
