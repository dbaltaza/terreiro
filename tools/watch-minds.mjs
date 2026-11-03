// Watches the city think: runs Lisbon headless for a minute of real time at 4x, for each seed, and counts what
// the people say, where their goals lead them, how much gets built, who is fed, and what the frame costs.
//   node tools/watch-minds.mjs [--seeds 7,11,23] [--out dir]
// Prints one JSON object per seed and writes <out>/conversations.md and <out>/summary.json. The page is served without /api, so no key
// is spent. Nothing in the game is changed: time in stepPeople comes from Chrome's own sampling profiler.
import { createServer } from "node:http";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const arg = (name, fallback) => { const i = process.argv.indexOf("--" + name); return i > 0 ? process.argv[i + 1] : fallback; };
const seeds = arg("seeds", "7,11,23").split(",").map(Number);
const out = resolve(arg("out", "tools/watch-out"));
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 4197, DEBUG_PORT = 9337;
const WATCH_MS = 60000, EVERY_MS = 150;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const server = createServer(async (q, s) => {
  const p = decodeURIComponent(q.url.split("?")[0]);
  if (p.startsWith("/api/")) return void s.writeHead(404).end();
  try {
    const file = resolve(join(root, p === "/" ? "index.html" : p));
    if (!file.startsWith(root)) return void s.writeHead(404).end();
    s.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" }).end(await readFile(file));
  } catch { s.writeHead(404).end(); }
});

// Runs in the page. Samples every EVERY_MS and answers with the raw counts; the sums are made out here.
const WATCH = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let frames = 0, stop = false;
  const tick = () => { frames++; if (!stop) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  clock.paused = false; clock.speed = 4;
  const built0 = city.built, quake0 = city.quake?.n || 0;
  const spoken = new Map(), alarmed = new Map(), last = new Map(), steps = new Map(), spots = new Map(), lines = [];
  const seenFrom = {}, hungry = [];
  const t0 = performance.now();
  while (performance.now() - t0 < ${WATCH_MS}) {
    let n = 0, fed = 0;
    for (const p of people) {
      const s = p.say;
      if (s && s.text && seenFrom[p.id] !== s.from) {
        seenFrom[p.id] = s.from;
        (s.alarm ? alarmed : spoken).set(s.text, ((s.alarm ? alarmed : spoken).get(s.text) || 0) + 1);
        const hour = (clock.t / 360 * 24 + 6.5) % 24;
        const l = { id: p.id, name: p.name, text: s.text, from: s.from, hour, x: p.x, y: p.y, alarm: !!s.alarm };
        lines.push(l);
        const mine = last.get(p.id) || []; mine.push(l); if (mine.length > 6) mine.shift(); last.set(p.id, mine);
      }
      if (p.goal && !p.inside) { const a = steps.get(p.id) || []; if (a[a.length - 1] !== p.goal.key) a.push(p.goal.key); steps.set(p.id, a); }
      if (!p.inside) { const c = Math.round(p.x / 8) + ':' + Math.round(p.y / 8); const a = spots.get(p.id) || []; if (a[a.length - 1] !== c) a.push(c); spots.set(p.id, a); }
      n++; if (p.hunger < 0.7) fed++;
    }
    hungry.push(n ? fed / n : 0);
    await wait(${EVERY_MS});
  }
  clock.paused = true; stop = true;
  const secs = (performance.now() - t0) / 1000;
  const routes = {};
  for (const p of people) { const k = (steps.get(p.id) || []).join(">"); const r = (routes[p.role] ||= { people: 0, ways: new Set() }); r.people++; r.ways.add(k); }
  for (const r of Object.values(routes)) r.distinct = r.ways.size, delete r.ways;
  // where they went: the places they stood in (to about eight tiles), one entry for each change
  const placeRoutes = {};
  for (const p of people) { const k = (spots.get(p.id) || []).join(">"); const r = (placeRoutes[p.role] ||= { people: 0, ways: new Set() }); r.people++; r.ways.add(k); }
  for (const r of Object.values(placeRoutes)) r.distinct = r.ways.size, delete r.ways;
  return JSON.stringify({
    secs, frames, built0, built: city.built, quakes: (city.quake?.n || 0) - quake0, people: people.length,
    spoken: [...spoken], alarmed: [...alarmed], routes, placeRoutes, gameSec: Math.round(clock.t),
    belowSeven: hungry.length ? hungry.reduce((a, b) => a + b, 0) / hungry.length : 0,
    belowSevenEnd: hungry.at(-1) ?? 0, lines, last: [...last],
  });
})()`;

// stepPeople's share of the sampled time: the samples that fall in it or in anything it calls.
function timeIn(profile, name) {
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const inside = new Set();
  const mark = (id) => { inside.add(id); for (const c of nodes.get(id).children || []) mark(c); };
  for (const n of profile.nodes) if (n.callFrame.functionName === name) mark(n.id);
  let ms = 0;
  profile.samples.forEach((id, i) => { if (inside.has(id)) ms += (profile.timeDeltas[i + 1] ?? profile.timeDeltas[i]) / 1000; });
  return ms;
}

// Two lines from different people, close in time and in place, are taken for an exchange.
function exchanges(lines) {
  const sorted = [...lines].sort((a, b) => a.from - b.from), blocks = [], used = new Set();
  for (let i = 0; i < sorted.length; i++) {
    if (used.has(i)) continue;
    const run = [sorted[i]];
    for (let j = i + 1; j < sorted.length && sorted[j].from - run.at(-1).from < 4; j++) {
      const a = run.at(-1), b = sorted[j];
      if (b.id !== a.id && Math.hypot(a.x - b.x, a.y - b.y) < 4) (run.push(b), used.add(j));
    }
    if (new Set(run.map((l) => l.id)).size > 1) blocks.push(run);
  }
  return blocks;
}
const clockOf = (h) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`;

async function watchSeed(seed) {
  const profile = await mkdtemp(join(tmpdir(), "watch-minds-"));
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, "--window-size=1500,950", "--no-first-run", "about:blank"], { stdio: "ignore" });
  let ws;
  try {
    let tabs;
    for (let i = 0; i < 50 && !tabs; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json(); } catch { await sleep(200); } }
    if (!tabs) throw new Error("Chrome did not start");
    ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
    await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)));
    let id = 0; const waiting = new Map(), errors = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id));
      if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push("console: " + m.params.args.map((a) => a.value || a.description).join(" "));
    };
    const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async (expression) => (await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
    await cdp("Runtime.enable"); await cdp("Page.enable"); await cdp("Profiler.enable");
    await cdp("Page.navigate", { url: `http://127.0.0.1:${PORT}/?intro=0&seed=${seed}` });
    for (let i = 0; i < 600 && !(await ev("window.ready === true")); i++) await sleep(250);
    if (!(await ev("window.ready === true"))) throw new Error("the page never became ready");
    await cdp("Profiler.setSamplingInterval", { interval: 500 });
    await cdp("Profiler.start");
    const raw = JSON.parse(await ev(WATCH));
    const prof = (await cdp("Profiler.stop")).result.profile;
    const calm = raw.spoken.reduce((a, [, n]) => a + n, 0);
    const total = calm + raw.alarmed.reduce((a, [, n]) => a + n, 0);
    const top = [...raw.spoken].sort((a, b) => b[1] - a[1])[0] || ["", 0];
    const different = new Set([...raw.spoken, ...raw.alarmed].map(([t]) => t)).size;
    const stepMs = timeIn(prof, "stepPeople");
    const summary = {
      seed, people: raw.people, gameSeconds: raw.gameSec, realSeconds: +raw.secs.toFixed(1),
      linesSpoken: total, differentLines: different,
      commonestLine: top[0], commonestTimes: top[1], commonestShare: calm ? +(top[1] / calm).toFixed(3) : 0,
      routesByRole: raw.routes,
      placeRoutesByRole: raw.placeRoutes,
      built: raw.built - raw.built0, builtTotal: raw.built,
      shareBelowSeven: +raw.belowSeven.toFixed(3), shareBelowSevenAtEnd: +raw.belowSevenEnd.toFixed(3),
      framesPerSecond: +(raw.frames / raw.secs).toFixed(1),
      stepPeopleMsPerRealSecond: +(stepMs / raw.secs).toFixed(1),
      tremor: raw.quakes > 0, pageErrors: errors.length,
    };
    if (errors.length) summary.errors = errors.slice(0, 5);
    return { summary, lines: raw.lines, last: raw.last };
  } finally {
    try { ws?.close(); } catch {}
    chrome.kill();
    await sleep(300);
    await rm(profile, { recursive: true, force: true });
  }
}

await new Promise((r) => server.listen(PORT, "127.0.0.1", r));
let md = "# Conversations seen\n\nTwo lines from different people within four seconds and four tiles of each other count as an exchange. Before the conversations exist this is mostly single lines.\n";
let failed = false;
const summaries = [];
try {
  await mkdir(out, { recursive: true });
  for (const seed of seeds) {
    const r = await watchSeed(seed);
    console.log(JSON.stringify(r.summary, null, 2));
    summaries.push(r.summary);
    if (r.summary.pageErrors) failed = true;
    const blocks = exchanges(r.lines);
    md += `\n## Seed ${seed}: ${blocks.length} exchange${blocks.length === 1 ? "" : "s"}\n`;
    for (const b of blocks) md += `\n### ${clockOf(b[0].hour)}\n` + b.map((l) => `- ${l.name}${l.alarm ? " (alarm)" : ""}: ${l.text}`).join("\n") + "\n";
    md += `\n### Last lines of each person, seed ${seed}\n`;
    for (const [, ls] of r.last.slice().sort((a, b) => String(a[1][0].name).localeCompare(String(b[1][0].name))))
      md += `\n- ${ls[0].name}: ` + ls.map((l) => `${clockOf(l.hour)} ${l.text}`).join(" / ");
    md += "\n";
  }
  await writeFile(join(out, "conversations.md"), md);
  await writeFile(join(out, "summary.json"), JSON.stringify(summaries, null, 2) + "\n");
} finally {
  server.close();
}
process.exit(failed ? 1 : 0);
