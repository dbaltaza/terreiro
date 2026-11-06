// Watches the city think: runs Lisbon headless, for each seed, by default for a minute of real time at 4x, and counts
// what the people say, where they go, how much gets built, who is fed, and what the frame costs.
//   node tools/watch-minds.mjs [--seeds 7,11,23] [--out dir] [--root dir] [--port 4197] [--secs 60] [--days n] [--speed 4] [--lang en|pt] [--raw file] [--habits off]
// --days watches that many days of the clock in place of --secs. --speed above 8 is fast forward. --root serves another
// copy of the game, as one taken from an older commit. Several may run in turn, not at once on the same --port.
// --habits off empties everyone's own places as they appear, for a run to set beside one with them: both count the strolls
// that end at one of the places the person would have had (stroll in the summary).
// Nothing here waits for ever: a call Chrome does not answer, a page that does not load (--load seconds) or a seed that
// overruns ends that seed with a message saying which, and the run goes on to the next. The exit code is then 1.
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
const HABITS_OFF = arg("habits", "on") === "off";
const LONGEST_MS = 590000; // the most one seed is watched in the page, whatever --days says; a shell's limit is on the whole run, so keep the seeds few enough
const CALL_MS = 30000, LOAD_MS = +arg("load", "180") * 1000; // how long Chrome has to answer a call, and the page to load
// The page stops itself at CAP_MS, with whatever it has, marked partial. Chrome is given a minute more than that to answer, so
// the page always speaks first and a slow machine loses time, not the data.
const CAP_MS = Math.min(LONGEST_MS, DAYS > 0 ? (DAYS * 360 * 1000 * 2) / SPEED : WATCH_MS); // (twice the time the days take at full speed)
const WATCHED_MS = CAP_MS + 60000;
const SEED_MS = LOAD_MS + WATCHED_MS + 120000;
const DAY = 360;
const DWELL_FOR = 8, DWELL_NEAR = 2, DWELL_CELL = 16; // eight seconds of the clock within two tiles count as a stop, to about sixteen tiles
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// The promise, or an error saying what was not answered in time.
function within(ms, what, promise) {
  let timer;
  const late = new Promise((_, no) => (timer = setTimeout(() => no(new Error(`${what}: no answer in ${Math.round(ms / 1000)} s`)), ms)));
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const server = createServer(async (q, s) => {
  const p = decodeURIComponent(q.url.split("?")[0]);
  if (p.startsWith("/api/")) return void s.writeHead(404).end();
  try {
    const file = resolve(join(root, p === "/" ? "index.html" : p));
    if (!file.startsWith(root + sep) || p.split("/").some((part) => part.startsWith(".") || part === "node_modules")) return void s.writeHead(404).end();
    const body = await readFile(file); // (first: a file that is not there still gets its 404)
    s.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" }).end(body);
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
  const spoken = new Map(), alarmed = new Map(), last = new Map(), steps = new Map(), stops = new Map(), stopsOn = new Map(), lines = [];
  const seenFrom = {}, hungry = [], moods = [], anchor = new Map(), daily = [];
  let hungry70 = 0, blamed = 0;
  const t0 = performance.now();
  let partial = false;
  const going = () => performance.now() - t0 < ${CAP_MS} && (${DAYS} > 0 ? clock.t - clock0 < ${DAYS * DAY} : performance.now() - t0 < ${WATCH_MS});
  const strolls = new Map(), own = new Map();
  while (going()) {
    let n = 0, fed = 0, mood = 0;
    for (const p of people) {
      mood += p.mood || 0;
      // (hungry enough to go and eat, and put off by a stall that wronged them: bend() halves that option)
      if (p.hunger > 0.7 && p.hunger <= 0.85) { hungry70++; if (p.scars?.some((s) => s.stall && !s.good)) blamed++; }
      const s = p.say;
      if (s && s.text && seenFrom[p.id] !== s.from) {
        seenFrom[p.id] = s.from;
        (s.alarm ? alarmed : spoken).set(s.text, ((s.alarm ? alarmed : spoken).get(s.text) || 0) + 1);
        const hour = (clock.t / 360 * 24 + 6.5) % 24;
        const l = { id: p.id, name: p.name, kind: p.kind, role: p.role, voice: p.voice, to: p.act?.with?.id ?? null, text: s.text, from: s.from, hour, x: p.x, y: p.y, alarm: !!s.alarm };
        lines.push(l);
        const mine = last.get(p.id) || []; mine.push(l); if (mine.length > 6) mine.shift(); last.set(p.id, mine);
      }
      // where each stroll was sent, against the places that person keeps (a stroll is aimed within two tiles and a half of its spot)
      if (!own.has(p.id)) { own.set(p.id, (p.habits?.places || []).map((q) => q.slice())); if (${HABITS_OFF} && p.habits) p.habits.places = []; }
      if (p.task && p.whyKey === "stroll" && strolls.get(p.id)?.task !== p.task) {
        const s = strolls.get(p.id) || { n: 0, at: new Map() }, k = own.get(p.id).findIndex((q) => Math.hypot(q[0] - p.task.x, q[1] - p.task.y) <= 2.6);
        s.task = p.task; s.n++; if (k >= 0) s.at.set(k, (s.at.get(k) || 0) + 1);
        strolls.set(p.id, s);
      }
      if (p.goal && !p.inside) { const a = steps.get(p.id) || []; if (a[a.length - 1] !== p.goal.key) a.push(p.goal.key); steps.set(p.id, a); }
      // a place they stayed in for a while, and not one they only passed through
      const here = anchor.get(p.id);
      if (p.inside || !here || Math.hypot(p.x - here.x, p.y - here.y) > ${DWELL_NEAR}) anchor.set(p.id, { x: p.x, y: p.y, t: clock.t, told: false });
      else if (!here.told && clock.t - here.t >= ${DWELL_FOR}) {
        here.told = true;
        const cell = Math.round(here.x / ${DWELL_CELL}) + ":" + Math.round(here.y / ${DWELL_CELL}), day = Math.floor((clock.t - clock0) / ${DAY});
        const a = stops.get(p.id) || new Set(); a.add(cell); stops.set(p.id, a);
        const days = stopsOn.get(p.id) || []; (days[day] ||= new Set()).add(cell); stopsOn.set(p.id, days);
      }
      n++; if (p.hunger < 0.7) fed++;
    }
    hungry.push(n ? fed / n : 0);
    moods.push(n ? mood / n : 0);
    if (clock.t - clock0 >= (daily.length + 1) * ${DAY}) daily.push({ built: city.built - built0, builders: people.filter((p) => p.role === "builder").length, fed: +(n ? fed / n : 0).toFixed(3), mood: +(n ? mood / n : 0).toFixed(3) });
    await wait(${EVERY_MS});
  }
  partial = ${DAYS} > 0 && clock.t - clock0 < ${DAYS * DAY};
  clock.paused = true; stop = true;
  const strollsByRole = {};
  for (const p of people) {
    const s = strolls.get(p.id), r = (strollsByRole[p.role] ||= { people: 0, strolls: 0, atOwn: 0, topShare: [] });
    r.people++;
    if (!s) continue;
    r.strolls += s.n; r.atOwn += [...s.at.values()].reduce((a, b) => a + b, 0);
    if (s.n >= 4) r.topShare.push(Math.max(0, ...s.at.values()) / s.n);
  }
  for (const r of Object.values(strollsByRole)) (r.ownShare = +(r.strolls ? r.atOwn / r.strolls : 0).toFixed(3), r.topShare = +(r.topShare.length ? r.topShare.reduce((a, b) => a + b, 0) / r.topShare.length : 0).toFixed(3));
  const secs = (performance.now() - t0) / 1000;
  const routes = {};
  for (const p of people) { const k = (steps.get(p.id) || []).join(">"); const r = (routes[p.role] ||= { people: 0, ways: new Set() }); r.people++; r.ways.add(k); }
  for (const r of Object.values(routes)) r.distinct = r.ways.size, delete r.ways;
  // where they stopped: for each role, how many different sets of places, and how far any two of its people share theirs
  // (what they have in common over all they went to between them: 1 is the very same places, 0 none alike)
  // and, over days, how far one person's day is like their own day before, and how far like someone else's that day: a person
  // who has places of their own is more like themselves than like the others
  const alike = (a, b) => { const both = [...a].filter((c) => b.has(c)).length, either = a.size + b.size - both; return either ? both / either : 1; };
  const stopsByRole = {}, byRole = {};
  for (const p of people) (byRole[p.role] ||= []).push(p);
  for (const [role, ps] of Object.entries(byRole)) {
    const sets = ps.map((p) => stops.get(p.id) || new Set());
    let pairs = 0, shared = 0, own = 0, ownN = 0, others = 0, othersN = 0;
    for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) (pairs++, (shared += alike(sets[i], sets[j])));
    const dayOf = ps.map((p) => stopsOn.get(p.id) || []);
    for (let i = 0; i < ps.length; i++) for (let d = 1; d < dayOf[i].length; d++) {
      if (dayOf[i][d] && dayOf[i][d - 1]) (ownN++, (own += alike(dayOf[i][d], dayOf[i][d - 1])));
      for (let j = i + 1; j < ps.length; j++) if (dayOf[i][d] && dayOf[j][d]) (othersN++, (others += alike(dayOf[i][d], dayOf[j][d])));
    }
    stopsByRole[role] = { people: ps.length, differentSets: new Set(sets.map((s) => [...s].sort().join(" "))).size, meanPlaces: +(sets.reduce((a, s) => a + s.size, 0) / sets.length).toFixed(1), meanOverlap: +(pairs ? shared / pairs : 1).toFixed(3), ownDays: +(ownN ? own / ownN : 0).toFixed(3), othersDays: +(othersN ? others / othersN : 0).toFixed(3) };
  }
  return JSON.stringify({
    secs, frames, partial, strollsByRole, built0, built: city.built, quakes: (city.quake?.n || 0) - quake0, people: people.length,
    spoken: [...spoken], alarmed: [...alarmed], routes, stopsByRole, gameSec: Math.round(clock.t - clock0),
    belowSeven: hungry.length ? hungry.reduce((a, b) => a + b, 0) / hungry.length : 0,
    belowSevenEnd: hungry.at(-1) ?? 0, moodMean: moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : 0, lines, last: [...last], blamedShare: hungry70 ? blamed / hungry70 : 0, daily, buildersEnd: people.filter((p) => p.role === "builder").length,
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
  let ws;
  // (a Chrome left over from another run would answer as if it were ours, on a page that is not)
  if (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`, { signal: AbortSignal.timeout(2000) }).then(() => true, () => false)) throw new Error(`something is already listening on port ${DEBUG_PORT}: an old Chrome? Use another --port`);
  // (the flags keep the page drawing when the window is hidden or the screen is off: a page that is not drawn does not move the clock)
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, "--window-size=1500,950", "--no-first-run", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows", "about:blank"], { stdio: "ignore" });
  const orphan = () => chrome.kill("SIGKILL"); // (and if this run dies, it does not stay behind for the next)
  process.on("exit", orphan);
  const run = async () => {
    let tabs;
    for (let i = 0; i < 50 && !tabs; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`, { signal: AbortSignal.timeout(2000) })).json(); } catch { await sleep(200); } }
    if (!tabs) throw new Error("Chrome did not start");
    ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
    await within(CALL_MS, "connecting to Chrome", new Promise((r, j) => ((ws.onopen = r), (ws.onerror = () => j(new Error("could not connect to Chrome"))))));
    let id = 0; const waiting = new Map(), errors = [];
    // (if the connection goes, nothing that was asked will ever be answered)
    ws.onclose = () => { for (const w of waiting.values()) w.no(new Error("Chrome closed the connection")); waiting.clear(); };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && waiting.has(m.id)) (waiting.get(m.id).yes(m), waiting.delete(m.id));
      if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push("console: " + m.params.args.map((a) => a.value || a.description).join(" "));
    };
    const cdp = (method, params = {}, ms = CALL_MS) => within(ms, method, new Promise((yes, no) => { const i = ++id; waiting.set(i, { yes, no }); ws.send(JSON.stringify({ id: i, method, params })); }));
    const ev = async (expression, ms) => (await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, ms)).result?.result?.value;
    await cdp("Runtime.enable"); await cdp("Page.enable"); await cdp("Profiler.enable");
    await cdp("Page.navigate", { url: `http://127.0.0.1:${PORT}/?intro=0&seed=${seed}${lang ? "&lang=" + lang : ""}` });
    // (a page hard at work may keep a call waiting: that is not yet a page that will not load)
    const ready = () => ev("window.ready === true").catch(() => false);
    const until = Date.now() + LOAD_MS;
    while (!(await ready())) {
      if (Date.now() > until) throw new Error(`the page was not ready after ${LOAD_MS / 1000} s`);
      await sleep(250);
    }
    await cdp("Profiler.setSamplingInterval", { interval: 500 });
    await cdp("Profiler.start");
    const raw = JSON.parse(await ev(WATCH, WATCHED_MS));
    const prof = (await cdp("Profiler.stop", {}, 120000)).result.profile;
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
      stroll: raw.strollsByRole,
      built: raw.built - raw.built0, builtTotal: raw.built,
      buildersAtEnd: raw.buildersEnd, daily: raw.daily, hungryAndBlaming: +raw.blamedShare.toFixed(3),
      shareBelowSeven: +raw.belowSeven.toFixed(3), shareBelowSevenAtEnd: +raw.belowSevenEnd.toFixed(3), moodMean: +raw.moodMean.toFixed(3),
      framesPerSecond: +(raw.frames / raw.secs).toFixed(1),
      stepPeopleMsPerRealSecond: +(stepMs / raw.secs).toFixed(1),
      tremor: raw.quakes > 0, pageErrors: errors.length,
    };
    if (raw.partial) summary.partial = `stopped by the page after ${raw.secs.toFixed(0)} s, with ${raw.gameSec} of ${DAYS * DAY} game seconds`;
    if (errors.length) summary.errors = errors.slice(0, 5);
    return { summary, lines: raw.lines, last: raw.last };
  };
  try {
    return await within(SEED_MS, `seed ${seed}`, run());
  } finally {
    try { ws?.close(); } catch {}
    process.off("exit", orphan);
    chrome.kill("SIGKILL");
    await sleep(300);
    await rm(profile, { recursive: true, force: true });
  }
}

await new Promise((r) => server.listen(PORT, "127.0.0.1", r));
// A run left on its own is not to find the machine has gone to sleep under it: this is what stalled one for nine hours.
if (process.platform === "darwin") spawn("caffeinate", ["-i", "-w", String(process.pid)], { stdio: "ignore" }).on("error", () => {});
let md = "# Conversations seen\n\nEvery conversation of the run, unread: the report for reading is docs/superpowers/plans/after/conversations.md, chosen from this.\n";
let failed = false;
const summaries = [], allLines = {};
try {
  await mkdir(out, { recursive: true });
  for (const seed of seeds) {
    let r;
    try {
      r = await watchSeed(seed);
    } catch (e) {
      console.error(`seed ${seed} FAILED: ${e.message}`);
      summaries.push({ seed, failed: e.message });
      failed = true;
      continue;
    }
    console.log(JSON.stringify(r.summary, null, 2));
    summaries.push(r.summary);
    allLines[seed] = r.lines;
    if (r.summary.pageErrors || r.summary.partial) failed = true;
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
