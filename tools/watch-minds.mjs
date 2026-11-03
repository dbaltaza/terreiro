// Watches the city think: runs Lisbon headless, for each seed, by default for a minute of real time at 4x, and counts
// what the people say, where they go, how much gets built, who is fed, and what the frame costs.
//   node tools/watch-minds.mjs [--seeds 7,11,23] [--out dir] [--root dir] [--port 4197] [--secs 60] [--days n] [--speed 4] [--lang en|pt] [--raw file]
// --days watches that many days of the clock in place of --secs. --speed above 8 is fast forward. --root serves another
// copy of the game, as one taken from an older commit. Several may run in turn, not at once on the same --port.
// Prints one JSON object per seed and writes <out>/raw-conversations.md and <out>/summary.json; --raw keeps every line said, as
// JSON, for reading. The page is served without /api, so no key is spent. Nothing in the game is changed: time in
// stepPeople comes from Chrome's own sampling profiler.
import { createServer } from "node:http";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const arg = (name, fallback) => { const i = process.argv.indexOf("--" + name); return i > 0 ? process.argv[i + 1] : fallback; };
const seeds = arg("seeds", "7,11,23").split(",").map(Number);
const out = resolve(arg("out", "tools/watch-out"));
const root = resolve(arg("root", resolve(dirname(fileURLToPath(import.meta.url)), "..")));
const raws = arg("raw", null);
const lang = arg("lang", null);
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = +arg("port", "4197"), DEBUG_PORT = PORT + 5140;
const WATCH_MS = +arg("secs", "60") * 1000, DAYS = +arg("days", "0"), SPEED = +arg("speed", "4"), EVERY_MS = 150;
const LONGEST_MS = 590000; // whatever else, it stops before a shell gives up on it
const DAY = 360;
const DWELL_FOR = 8, DWELL_NEAR = 2, DWELL_CELL = 16; // eight seconds of the clock within two tiles count as a stop, to about sixteen tiles
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const server = createServer(async (q, s) => {
  const p = decodeURIComponent(q.url.split("?")[0]);
  if (p.startsWith("/api/")) return void s.writeHead(404).end();
  try {
    const file = resolve(join(root, p === "/" ? "index.html" : p));
    if (!file.startsWith(root + sep) || file.includes(sep + ".git" + sep)) return void s.writeHead(404).end();
    s.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" }).end(await readFile(file));
  } catch { s.writeHead(404).end(); }
});

// Runs in the page. Samples every EVERY_MS and answers with the raw counts; the sums are made out here.
const WATCH = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let frames = 0, stop = false;
  const tick = () => { frames++; if (!stop) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  clock.paused = false;
  if (${SPEED} > 8) fast(${SPEED}); else clock.speed = ${SPEED};
  const built0 = city.built, quake0 = city.quake?.n || 0, clock0 = clock.t;
  const spoken = new Map(), alarmed = new Map(), last = new Map(), steps = new Map(), stops = new Map(), lines = [];
  const seenFrom = {}, hungry = [], moods = [], anchor = new Map(), daily = [];
  const t0 = performance.now();
  const going = () => performance.now() - t0 < ${LONGEST_MS} && (${DAYS} > 0 ? clock.t - clock0 < ${DAYS * DAY} : performance.now() - t0 < ${WATCH_MS});
  while (going()) {
    let n = 0, fed = 0, mood = 0;
    for (const p of people) {
      mood += p.mood || 0;
      const s = p.say;
      if (s && s.text && seenFrom[p.id] !== s.from) {
        seenFrom[p.id] = s.from;
        (s.alarm ? alarmed : spoken).set(s.text, ((s.alarm ? alarmed : spoken).get(s.text) || 0) + 1);
        const hour = (clock.t / 360 * 24 + 6.5) % 24;
        const l = { id: p.id, name: p.name, kind: p.kind, role: p.role, voice: p.voice, to: p.act?.with?.id ?? null, text: s.text, from: s.from, hour, x: p.x, y: p.y, alarm: !!s.alarm };
        lines.push(l);
        const mine = last.get(p.id) || []; mine.push(l); if (mine.length > 6) mine.shift(); last.set(p.id, mine);
      }
      if (p.goal && !p.inside) { const a = steps.get(p.id) || []; if (a[a.length - 1] !== p.goal.key) a.push(p.goal.key); steps.set(p.id, a); }
      // a place they stayed in for a while, and not one they only passed through
      const here = anchor.get(p.id);
      if (p.inside || !here || Math.hypot(p.x - here.x, p.y - here.y) > ${DWELL_NEAR}) anchor.set(p.id, { x: p.x, y: p.y, t: clock.t, told: false });
      else if (!here.told && clock.t - here.t >= ${DWELL_FOR}) {
        here.told = true;
        const a = stops.get(p.id) || new Set(); a.add(Math.round(here.x / ${DWELL_CELL}) + ":" + Math.round(here.y / ${DWELL_CELL})); stops.set(p.id, a);
      }
      n++; if (p.hunger < 0.7) fed++;
    }
    hungry.push(n ? fed / n : 0);
    moods.push(n ? mood / n : 0);
    if (clock.t - clock0 >= (daily.length + 1) * ${DAY}) daily.push({ built: city.built - built0, builders: people.filter((p) => p.role === "builder").length, fed: +(n ? fed / n : 0).toFixed(3), mood: +(n ? mood / n : 0).toFixed(3) });
    await wait(${EVERY_MS});
  }
  clock.paused = true; stop = true;
  const secs = (performance.now() - t0) / 1000;
  const routes = {};
  for (const p of people) { const k = (steps.get(p.id) || []).join(">"); const r = (routes[p.role] ||= { people: 0, ways: new Set() }); r.people++; r.ways.add(k); }
  for (const r of Object.values(routes)) r.distinct = r.ways.size, delete r.ways;
  // where they stopped: for each role, how many different sets of places, and how far any two of its people share theirs
  // (what they have in common over all they went to between them: 1 is the very same places, 0 none alike)
  const stopsByRole = {};
  for (const p of people) (stopsByRole[p.role] ||= []).push(stops.get(p.id) || new Set());
  for (const [role, sets] of Object.entries(stopsByRole)) {
    let pairs = 0, shared = 0;
    for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) {
      const both = [...sets[i]].filter((c) => sets[j].has(c)).length, either = sets[i].size + sets[j].size - both;
      pairs++; shared += either ? both / either : 1;
    }
    stopsByRole[role] = { people: sets.length, differentSets: new Set(sets.map((s) => [...s].sort().join(" "))).size, meanPlaces: +(sets.reduce((a, s) => a + s.size, 0) / sets.length).toFixed(1), meanOverlap: +(pairs ? shared / pairs : 1).toFixed(3) };
  }
  return JSON.stringify({
    secs, frames, built0, built: city.built, quakes: (city.quake?.n || 0) - quake0, people: people.length,
    spoken: [...spoken], alarmed: [...alarmed], routes, stopsByRole, gameSec: Math.round(clock.t - clock0),
    belowSeven: hungry.length ? hungry.reduce((a, b) => a + b, 0) / hungry.length : 0,
    belowSevenEnd: hungry.at(-1) ?? 0, moodMean: moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : 0, lines, last: [...last], daily, buildersEnd: people.filter((p) => p.role === "builder").length,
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

// One conversation: the turns of two people talking to each other, as long as each comes soon after the last.
function exchanges(lines) {
  const open = new Map(), blocks = [];
  for (const l of [...lines].sort((a, b) => a.from - b.from)) {
    if (l.to == null) continue;
    const pair = [l.id, l.to].sort((a, b) => a - b).join(":"), run = open.get(pair);
    if (run && l.from - run.at(-1).from < 8) run.push(l);
    else { const fresh = [l]; open.set(pair, fresh); blocks.push(fresh); }
  }
  return blocks.filter((b) => new Set(b.map((l) => l.id)).size > 1);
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
    await cdp("Page.navigate", { url: `http://127.0.0.1:${PORT}/?intro=0&seed=${seed}${lang ? "&lang=" + lang : ""}` });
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
      stopsByRole: raw.stopsByRole,
      built: raw.built - raw.built0, builtTotal: raw.built,
      buildersAtEnd: raw.buildersEnd, daily: raw.daily,
      shareBelowSeven: +raw.belowSeven.toFixed(3), shareBelowSevenAtEnd: +raw.belowSevenEnd.toFixed(3), moodMean: +raw.moodMean.toFixed(3),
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
let md = "# Conversations seen\n\nEvery conversation of the run, unread: the report for reading is docs/superpowers/plans/after/conversations.md, chosen from this.\n";
let failed = false;
const summaries = [], allLines = {};
try {
  await mkdir(out, { recursive: true });
  for (const seed of seeds) {
    const r = await watchSeed(seed);
    console.log(JSON.stringify(r.summary, null, 2));
    summaries.push(r.summary);
    allLines[seed] = r.lines;
    if (r.summary.pageErrors) failed = true;
    const blocks = exchanges(r.lines);
    md += `\n## Seed ${seed}: ${blocks.length} exchange${blocks.length === 1 ? "" : "s"}\n`;
    for (const b of blocks) md += `\n### ${clockOf(b[0].hour)}\n` + b.map((l) => `- ${l.name}${l.alarm ? " (alarm)" : ""}: ${l.text}`).join("\n") + "\n";
    md += `\n### Last lines of each person, seed ${seed}\n`;
    for (const [, ls] of r.last.slice().sort((a, b) => String(a[1][0].name).localeCompare(String(b[1][0].name))))
      md += `\n- ${ls[0].name}: ` + ls.map((l) => `${clockOf(l.hour)} ${l.text}`).join(" / ");
    md += "\n";
  }
  await writeFile(join(out, "raw-conversations.md"), md);
  await writeFile(join(out, "summary.json"), JSON.stringify(summaries, null, 2) + "\n");
  if (raws) await writeFile(raws, JSON.stringify(allLines));
} finally {
  server.close();
}
process.exit(failed ? 1 : 0);
