// Photographs the city at fixed framings, so a change to how it looks can be judged against the same pictures.
//   node tools/frames.mjs --out DIR [--only name,name] [--root DIR] [--size WxH] [--scale N]
// (the people-* framings line up one of each kind on the square from --line x,y (64,21), and fail if a spot is not open sand)
// Each picture is 1920x993 at device scale 1 (or --size and --scale), seed 7, the clock stopped at the hour of the framing, and taken once the
// light has settled. Writes DIR/<name>.png, and DIR/cost.json: the frames per second at zoom 0.5 and 1 with the
// processor slowed to a sixth, and how long the city took to load. --root serves another copy of the game (as one taken
// from an older commit). --only takes names, and "cost" for the cost alone. The page is served without /api, so no key
// is spent. Ports 4320 (the game) and 9420 (Chrome), or --port and --debug-port. Set FRAMES_TMP to say where the throwaway Chrome profile goes.
import { createServer } from "node:http";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const arg = (name, fallback) => { const i = process.argv.indexOf("--" + name); return i > 0 ? process.argv[i + 1] : fallback; };
const out = arg("out", null);
if (!out) (console.error("usage: node tools/frames.mjs --out DIR [--only name,name] [--root DIR]"), process.exit(2));
const outDir = resolve(out);
const root = resolve(arg("root", resolve(dirname(fileURLToPath(import.meta.url)), "..")));
const only = arg("only", null)?.split(",").flatMap((n) => (n === "portfolio" ? ["portfolio-1-hero", "portfolio-2-city", "portfolio-3-square-1862", "portfolio-4-works", "portfolio-5-night-1862", "portfolio-6-river-ship"] : [n]));
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = Number(arg("port", 4320)), DEBUG_PORT = Number(arg("debug-port", 9420));
const [W, H] = arg("size", "1920x993").split("x").map(Number);
const SCALE = Number(arg("scale", 1));
const YEAR = arg("year", null); // the clock put on to this year after the city is up (only how the light is drawn: the city is of its own year)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// name, x, y, zoom, hour: the places looked at, and when
const FRAMES = [
  ["city-noon", 76, 28, 0.5, 12.5],
  ["city-late", 76, 28, 0.5, 16.5],
  ["city-sunset", 76, 28, 0.5, 19.1],
  ["dawn", 76, 28, 0.5, 7],
  ["city-night", 76, 28, 0.5, 22],
  ["city-far", 76, 28, 0.25, 12.5],
  ["terreiro-late", 76, 40, 1, 17],
  ["terreiro-sunset", 76, 30, 2, 19],
  ["river-golden", 70, -14, 2, 18.5],
  ["river-noon", 70, -14, 3, 12],
  ["river-night", 70, -10, 2, 22],
  ["quay", 104, -3, 3, 12],
  ["baixa", 70, 55, 3, 12],
  ["baixa-night", 70, 55, 2, 22],
  ["tower", 58, 10, 3, 12],
  ["church", 82, 62, 2, 12],
  ["church-front", 82, 63, 4, 12],
  ["church-night", 82, 62, 2, 22],
  ["torreao", 55, 6, 1, 12],
  ["torre-parish", 91, 68, 4, 12],
  ["works", 112, 58, 3, 12],
  ["cage-tower", 98, 8, 2, 12], // the Torreão Oriental in its cage, as the city is found
  ["yards", 24, 38, 3, 12],
  ["edge-north", 76, 92, 1, 12],
  ["edge-east", 150, 30, 1, 12],
  ["edge-close", 150, 40, 2, 12],
  ["edge-closer", 150, 40, 3, 12],
  // the camera at its limits, from afar: whatever is past the map, with no gap in it
  ["limit-north", 0, 400, 0.25, 12.5],
  ["limit-east", 400, 92, 0.25, 12.5],
  ["limit-south", 400, -400, 0.25, 12.5],
  ["limit-west", -400, -36, 0.25, 12.5],
  ["limit-south-half", 76, -400, 0.5, 19.1],
  ["limit-north-sunset", 0, 400, 0.25, 19.1],
  ["limit-north-dawn", 0, 400, 0.25, 7],
  // how the evening comes on and goes
  ["city-gold", 76, 28, 0.5, 17.7],
  ["city-dusk", 76, 28, 0.5, 20.1],
  // the light in the houses: the evening coming on, the small hours, a street of cafés close
  ["baixa-evening", 70, 55, 2, 20],
  ["baixa-late", 70, 55, 2, 1],
  ["baixa-dawn", 70, 55, 2, 5],
  ["street-night", 76.5, 60, 3, 22],
  ["room-night", 70, 55, 4, 22],
  ["arcade-night", 64, 33, 3, 22],
  // a street of the Baixa close, its footways along the fronts (the Rua Augusta, where the calçada comes after 1850: street-1860)
  ["street-close", 76.5, 78.2, 3, 12], // (on its crossing by the church, where the footways show: further south, the houses across hide the street)
  // the Baixa from afar, its quarters as bands of colour along their streets
  ["baixa-half", 76, 70, 0.5, 12.5],
  // the houses and the roofs close (T11): a front at zoom 4, the same late and at dawn, the shops, the roofs with their dormers and chimneys
  ["fronts-close", 70, 55, 4, 12],
  ["fronts-late", 70, 55, 3, 17],
  ["fronts-dawn", 70, 55, 3, 7],
  ["shops-close", 76.5, 78.2, 4, 12], // (street-close at 4)
  ["roofs-close", 74, 52, 4, 12], // (to be moved by eye, so that two or more roofs with dormers and chimneys fill the frame)
];

// A person in the Baixa, walled in: set down in a street with a tall house just in front of them (nearer the viewer),
// selected and followed at zoom 4. Placed by hand, since where anyone walks to depends on how long the page took to load.
const FOLLOW = `(async()=>{
  const W=await import('/src/world.js'),G=await import('/src/grid.js'),A=await import('/src/agents.js');
  const tall=(x,y)=>W.buildings.some(b=>!b.gone&&b.state==='done'&&W.buildingLots(b).some(l=>l.eave>=52&&x>=l.x0&&x<l.x1&&y>=l.y0&&y<l.y1));
  let best=null,bd=1e9;
  for(let n=0;n<G.walk.length;n++){
    if(!G.walk[n])continue;
    const [x,y]=G.cellXY(n);
    if(W.areaAt(x,y)?.id!=='baixa'||W.matAt(x,y)!==W.M.STREET)continue;
    // the house is across the corner and beside, so it stands between the eye and the feet
    if(!tall(x+1.5,y+1.5)||!tall(x+0.5,y+1.5)||!tall(x+1.5,y+0.5))continue;
    const d=Math.hypot(x-70,y-57);
    if(d<bd)bd=d,best=[x,y,n];
  }
  if(!best)return 'none';
  const p=people.filter(q=>!q.inside).sort((a,b)=>a.id-b.id)[0];
  G.taken.delete(p.cell);
  p.x=best[0];p.y=best[1];p.cell=G.cellAt(p.x,p.y);G.taken.add(p.cell);p.moving=false;p.path=null;
  view(p.x,p.y,4);
  follow(p.id);
  return JSON.stringify({id:p.id,x:p.x,y:p.y});
})()`;

// The save is rewritten as a city of a later year, as the audit did: works done, fronts tiled and worn, the square
// paved; the page is then loaded again from it. This shows how those fronts and works are drawn, not how a city
// gets there: nothing of how it was lived (its people are the first ones, only made older, and the 1765 ruins that
// no lot of the save names are left as they were).
const force = ({ year, tiles, raised, worn, works, paved }) => `(async()=>{
  fast(16); // (the page is not to write its save as it is left, over this one)
  const S=await import('/src/save.js'),L=await import('/src/life.js'),W=await import('/src/world.js'),E=await import('/src/economy.js'),I=await import('/src/iso.js');
  S.writeSave({clock,city,people,era:L.era});
  const d=JSON.parse(localStorage.getItem('terreiro.save.v6'));
  const now=360*(12*(${year}-1765)-4)+90; d.clock.t=now;
  d.sites=[];d.works=[];
  d.states=W.buildings.filter(b=>b.state!=='done'&&!b.gone).map(b=>[b.id,'done',b.opened?1:0]);
  d.looks=[];d.aged=[];
  for(const b of W.buildings){
    const l=W.buildingLots(b)[0]; if(!l) continue;
    if(['pombal','eclectic'].includes(l.style)){
      const look={};
      if(I.hash(b.id,0,42)<${tiles}) look.tiles=E.TILE_KINDS[Math.floor(I.hash(b.id,0,44)*E.TILE_KINDS.length)];
      if(I.hash(b.id,0,41)<${raised}) (look.eave=l.eave+12),(look.raised=true);
      if(Object.keys(look).length) d.looks.push([b.id,look]);
    }
    if(['pombal','praca','old'].includes(l.style)&&!b.landmark){
      const w=I.hash(b.id,7,7)<${worn};
      d.aged.push([b.id,w?now-360*12*30:now-360*12*6,w?1:0]);
    }
  }
  d.city.worksDone=${JSON.stringify(works)};
  d.city.paved=${paved};d.city.squareFate='pombal';d.city.seawall=undefined;
  for(const p of d.people){p.born=(p.born||0)+97;p.dies=(p.dies||0)+97;p.era=1860}
  localStorage.setItem('terreiro.save.v6',JSON.stringify(d));
  return 1;
})()`;
const WORKS = ["statue:terreiro:76,20", "arch:terreiro:76.5,35.5", "seawall:terreiro:86,1.8", "pave:terreiro:68,14", "lamps:terreiro:76,30", "lamps:baixa:76.5,62.2"];
const LOOKS = { year: 1862, tiles: 0.054, raised: 0, worn: 0.55, works: WORKS, paved: 1840 };
// The work is finished live in the page, as the audit did: a forced save cannot bring a garden or a market hall. What is new
// is drawn growing in for half a second of the animation clock, which stands still while the city is paused: one frame
// is let by, to see it, and that clock is moved on past it. The bubbles over people's heads are cleared (the forcing leaves them all alarmed).
const done = (job, lot) => `(async()=>{const L=await import('/src/life.js');L.finishWork({job:'${job}',lot:${JSON.stringify(lot)}},true);return 1})()`;
// A great building on the Baixa block that holds (x, y), finished as a whole.
const block = (job, x, y) => `(async()=>{const L=await import('/src/life.js');const W=await import('/src/world.js');const ci=W.complexes.findIndex(c=>${x}>c.bbox[0]&&${x}<c.bbox[2]&&${y}>c.bbox[1]&&${y}<c.bbox[3]);const [x0,y0,x1,y1]=W.complexes[ci].bbox;L.finishWork({job:'${job}',block:true,ci,lot:{x0,y0,x1,y1}},true);return 1})()`;
// name, x, y, zoom, hour, what to do once the city of 1862 is up
const LATER = [
  ["later-city", 76, 30, 1, 12, null],
  // (half the fronts tiled, to see the azulejos close: a street of the Baixa at zoom 3)
  ["tiles", 76, 50, 3, 12, null, { ...LOOKS, tiles: 0.5 }],
  ["later-garden", 76, 22, 1, 12, done("fateGarden", { x0: 61, y0: 6, x1: 71, y1: 15 })],
  ["later-market", 86.5, 11, 2, 12, done("market", { x0: 82.5, y0: 6.8, x1: 90.5, y1: 15 })],
  ["later-palace", 58, 25, 2, 12, done("fatePalace", { x0: 55, y0: 20, x1: 55, y1: 20 })],
  ["later-pombal", 96, 12, 1, 12, done("fatePombal", { x0: 93, y0: 4, x1: 102, y1: 12.5 })],
  ["later-theatre", 95, 84, 2, 12, block("theatre", 95, 84)],
  ["later-hospital", 128, 84, 2, 12, block("hospital", 125, 84)],
  ["later-lamps-night", 76, 58, 2, 22, null],
  ["street-1860", 76.5, 78.2, 3, 12, null, { ...LOOKS, year: 1860 }], // (street-close in 1860: the Augusta's footways in calçada)
  ["fronts-worn-1860", 70, 55, 3, 12, null, { ...LOOKS, year: 1860, worn: 0.55 }],
];

// The houses going up near (x, y), put through the stages of building in turn, nearest the viewer last: the stone walls
// rising, the cage framed a third, two thirds and all the way, the rafters bare, the tiles a third and two thirds up.
// Each is given its site, the scaffold and kit of one, and its block is drawn again; the clock stays stopped.
const STAGE_LIST = [["ruin", "walls", 1 / 3], ["ruin", "walls", 1], ["cage", "frame", 1 / 3], ["cage", "frame", 2 / 3], ["cage", "frame", 1], ["cage", "roof", 0], ["cage", "roof", 1 / 3], ["cage", "roof", 2 / 3]];
const stages = (x, y) => `(async()=>{
  const W=await import('/src/world.js'),L=await import('/src/life.js'),E=await import('/src/economy.js');
  const list=${JSON.stringify(STAGE_LIST)};
  const near=W.buildings.filter(b=>!b.landmark&&b.style==='pombal'&&(b.state==='cage'||b.state==='ruin')&&Math.abs(b.x-${x})<10&&Math.abs(b.y-${y})<8).sort((a,b)=>(b.x-b.y)-(a.x-a.y));
  const cis=new Set();
  near.forEach((b,i)=>{
    const [state,ph,f]=list[i%list.length];
    W.setBuilding(b,state);
    for(const l of W.buildingLots(b)) l.build={ph,f};
    let s=city.sites.find(q=>q.bid===b.id&&!q.done);
    if(!s){s=E.makeSite(b.id,state);city.sites.push(s);}
    s.state=state;s.phase=E.PHASES[state].findIndex(p=>p.name===ph);
    const q=ph==='roof'?f*3:f*3-1;s.work=E.PHASES[state][s.phase].work*(q+0.5)/3;s.buildKey=state+':'+ph+':'+Math.round(q);
    L.scaffold(s);
    cis.add(b.ci);
  });
  for(const ci of cis) redraw(ci);
  await new Promise(r=>setTimeout(r,4000));
  const T=await import('/src/time.js');T.anim.t+=5; // (what was put up fades in on the animation clock, stopped with the city)
  return near.length;
})()`;
// name, x, y, zoom, hour: the sites near the middle of the view in their stages
const STAGED = [
  ["stages", 112, 58, 3, 12],
  ["stages-one", 112, 58, 1, 12],
  ["stages-half", 112, 58, 0.5, 16.5],
  ["stages-late", 112, 58, 2, 17],
  ["stages-night", 112, 58, 2, 22],
];

// The city as it is played: let run for five seconds at speed 1, so that every site has the stage its work has reached
// (the other framings stop the clock before the first frame, when the cages stand as the city was laid out).
// name, x, y, zoom, hour, and optionally the hour to play from (12 when left out: so the older framings stay as they were).
// The chimneys play from their own hour, so that the smoke is the smoke of that morning and not of the noon before it.
const PLAYED = [
  ["played-noon", 76, 28, 0.5, 12.5],
  ["played-works", 112, 58, 3, 12],
  ["played-tower", 98, 8, 2, 12],
  ["played-close", 115, 53.5, 4, 12],
  ["played-terreiro-late", 76, 40, 1, 17],
  ["chimneys-morning", 76, 50, 2, 7.5, 7.5],
  ["chimneys-noon", 76, 50, 2, 12.5, 12.5],
  // people in place, where they are after five seconds of play
  ["crowd-quay", 100, -2, 3, 12],
  ["crowd-baixa", 70, 55, 4, 12],
  ["crowd-yards", 24, 38, 4, 12], // (the shipwrights)
];

// People lined up, one of each kind (later each trade) on open sand of the square, from (64, 21) in steps of (0.75, 0.75): the
// clock stopped, the poses set by hand. Each spot must be walkable with nothing solid within a tile, or the tool stops.
// name, zoom, hour, { moving, view (0 front, 1 back), anim, era }. `walked` is staggered by 0.12 a person for the walk, to show the cycle.
const [LX, LY] = arg("line", "64,21").split(",").map(Number);
const LINE = { x: LX, y: LY, step: 0.75 };
const PEOPLE = [
  ["people-line", 4, 12, {}],
  ["people-line-back", 4, 12, { view: 1 }],
  ["people-walk", 4, 12, { moving: true }],
  ...["hammer", "saw", "lift", "talk", "pray", "cry", "bucket", "sit"].map((a) => [`people-acts-${a}`, 4, 12, { anim: a }]),
  ["people-line-1850", 4, 12, { era: 1850 }],
  ["people-line-late", 4, 17, {}],
  ["people-line-night", 4, 22, {}],
  ["people-zoom2", 2, 12, {}],
  ["people-zoom1", 1, 12, {}],
];
const setLine = ({ moving = false, view = 0, anim = null, era = 1765 }) => `(async()=>{
  const G=await import('/src/grid.js'),P=await import('/src/people.js');
  const ks=Object.keys(P.KINDS),L=${JSON.stringify(LINE)};
  const spot=(i)=>[L.x+L.step*i,L.y+L.step*i];
  // the ground: every cell within a tile of each spot is walkable (the props that stand there close theirs)
  const open=(x,y)=>{for(let dy=-1;dy<=1;dy+=0.5)for(let dx=-1;dx<=1;dx+=0.5){const c=G.cellAt(x+dx,y+dy);if(c<0||!G.walk[c])return false}return true};
  const line=(x0,y0)=>ks.every((_,i)=>open(x0+L.step*i,y0+L.step*i));
  if(!line(L.x,L.y)){
    let best=null,bd=1e9;
    for(let y=0;y<44;y+=0.5)for(let x=50;x<100;x+=0.5){const d=Math.hypot(x-L.x,y-L.y);if(d<bd&&line(x,y))bd=d,best=[x,y]}
    throw new Error('people line: a spot from ('+L.x+', '+L.y+') is not open sand; the nearest start that is: '+(best?best.join(', '):'none')+' (--line x,y)');
  }
  const ps=people.filter(q=>!q.inside).sort((a,b)=>a.id-b.id).slice(0,ks.length);
  if(ps.length<ks.length)throw new Error('people line: only '+ps.length+' people for '+ks.length+' kinds');
  ps.forEach((p,i)=>{
    const [x,y]=spot(i);
    G.taken.delete(p.cell);
    Object.assign(p,{kind:ks[i],era:${era},x,y,moving:${moving},walked:0.12*i,path:null,bubble:null,carry:null,view:${view},flip:false,act:${anim ? `{t:99,anim:${JSON.stringify(anim)}}` : "null"}});
    p.cell=G.cellAt(x,y);G.taken.add(p.cell);
  });
  // everyone else is put out of the picture, a long way off (the clock is stopped, so they stay)
  people.filter(q=>!ps.includes(q)).forEach(q=>{q.x=150;q.y=-30;q.bubble=null});
  const a=spot(0),b=spot(ks.length-1);
  return JSON.stringify([(a[0]+b[0])/2,(a[1]+b[1])/2]);
})()`;

// The pictures to show the city by (task-10-art-direction.md, the portfolio): taken only when asked for by name, as
//   node tools/frames.mjs --out docs/superpowers/plans/visual-frames/portfolio --only portfolio
// The city of 1765 is let run for forty seconds from nine in the morning first, so the streets fill and the sites are
// at their stages; the city of 1862 is forced as the later looks are, with its garden and market hall finished.
const PORTFOLIO = [
  ["portfolio-1-hero", 80.7, 27.2, 1, 17], // where the opening's glide ends, at five in the afternoon
  ["portfolio-2-city", 76, 28, 0.5, 17],
  ["portfolio-4-works", 112, 58, 2, 16.8],
  ["portfolio-6-river-ship", 100, -12, 1, 18.4],
];
const PORTFOLIO_LATER = [
  ["portfolio-3-square-1862", 76, 27, 2, 17.5],
  ["portfolio-5-night-1862", 76, 30, 1, 21.5],
];
const LATER_WORKS = [done("fateGarden", { x0: 61, y0: 6, x1: 71, y1: 15 }), done("market", { x0: 82.5, y0: 6.8, x1: 90.5, y1: 15 })];
const PORTFOLIO_NAMES = [...PORTFOLIO, ...PORTFOLIO_LATER].map((f) => f[0]);

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".css": "text/css; charset=utf-8" };
const server = createServer(async (q, s) => {
  const p = decodeURIComponent(q.url.split("?")[0]);
  if (p.startsWith("/api/")) return void s.writeHead(404).end();
  const file = resolve(root, "." + (p === "/" ? "/index.html" : p));
  if (file !== root && !file.startsWith(root + sep)) return void s.writeHead(403).end();
  try { s.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" }).end(await readFile(file)); }
  catch { s.writeHead(404).end(); }
});

let chrome = null, profile = null, ws = null;
const cleanup = async () => {
  try { ws?.close(); } catch {}
  // (Chrome is waited for, or it writes into the profile as it is being removed)
  if (chrome && chrome.pid && chrome.exitCode === null) {
    const gone = new Promise((r) => chrome.once("exit", r));
    chrome.kill();
    await Promise.race([gone, sleep(5000)]);
    if (chrome.exitCode === null) chrome.kill("SIGKILL");
  }
  try { server.close(); } catch {}
  if (profile) await rm(profile, { recursive: true, force: true }).catch(() => {});
};
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => cleanup().finally(() => process.exit(130)));

let id = 0, hooked = false;
const waiting = new Map();
const errors = [];
const cdp = (method, params = {}) => new Promise((res, rej) => {
  const i = ++id;
  waiting.set(i, (m) => (m.error ? rej(new Error(method + ": " + m.error.message)) : res(m.result)));
  ws.send(JSON.stringify({ id: i, method, params }));
});
const ev = async (expression) => {
  const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error("page: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};
// (a city is begun afresh each time, unless it is to be read from the save: the page writes its save as it is left)
const open = async (fresh = true) => {
  const t0 = Date.now();
  if (!hooked) {
    // The clock is stopped the moment the page says it is ready, before its first frame: nobody has walked a step, so
    // where people stand does not depend on how long the load took or when this script looked.
    await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `Object.defineProperty(window,"ready",{configurable:true,get(){return undefined},set(v){if(v===true&&window.clock)window.clock.paused=true;Object.defineProperty(window,"ready",{value:v,writable:true,configurable:true})}})` });
    hooked = true;
  }
  await cdp("Page.navigate", { url: `http://127.0.0.1:${PORT}/?intro=0&seed=7${fresh ? "&reset=1" : ""}` });
  await sleep(1000);
  for (let i = 0; ; i++) {
    if (errors.length) throw new Error("the page threw: " + errors[0]);
    if (i > 480) throw new Error("the city did not load in two minutes");
    if (await ev("window.ready===true").catch(() => false)) break;
    await sleep(250);
  }
  // only the canvas is photographed
  await ev(`document.head.insertAdjacentHTML('beforeend','<style>body>*:not(canvas){visibility:hidden!important}</style>')`);
  return Date.now() - t0;
};
const setHour = (h) => ev(`clock.t=Math.floor(clock.t/360)*360+(((${h}-6.5+24)%24)/24)*360;1`);
// Waits for the shadow of every slot to be worked out for the hour, and then a little longer for the picture to be drawn.
// (With no sun, at night, nothing is asked of the workers and the slots stay as they were: that is given up on after
// three seconds without change.)
const settle = async () => {
  let was = -1, same = 0;
  for (let i = 0; i < 240; i++) {
    const l = await ev("window.light()");
    if (l.stale === 0 && l.none === 0) break;
    same = l.stale === was ? same + 1 : 0;
    was = l.stale;
    if (same >= 12) break;
    if (i === 239) console.warn("  light not settled:", JSON.stringify(l));
    await sleep(250);
  }
  await sleep(600);
};
const shoot = async (name) => {
  const r = await cdp("Page.captureScreenshot", { format: "png" });
  await writeFile(join(outDir, name + ".png"), Buffer.from(r.data, "base64"));
  console.log("shot", name);
};
const frame = async (name, x, y, z, h, calm = false) => {
  if (errors.length) throw new Error("the page threw: " + errors[0]);
  await ev(`clock.paused=true;view(${x},${y},${z});${calm ? "people.forEach(p=>{p.bubble=null});" : ""}1`);
  await setHour(h);
  await settle();
  await shoot(name);
};
const fps = (secs) => ev(`new Promise(r=>{let n=0,t0=performance.now();const f=(t)=>{n++;if(t-t0>=${secs * 1000})r(Math.round(n/((t-t0)/1000)*10)/10);else requestAnimationFrame(f)};requestAnimationFrame(f)})`);
const want = (n) => (!only ? !n.startsWith("portfolio-") : only.includes(n));
const names = [...PORTFOLIO_NAMES, ...FRAMES.map((f) => f[0]), "follow", "follow-night", "glide-night", "cost", ...LATER.map((f) => f[0]), ...STAGED.map((f) => f[0]), ...PLAYED.map((f) => f[0]), ...PEOPLE.map((f) => f[0])];
const unknown = (only || []).filter((n) => !names.includes(n));
if (unknown.length) (console.error(`unknown name: ${unknown.join(", ")}\nthe names are: ${names.join(", ")}`), process.exit(2));

try {
  await mkdir(outDir, { recursive: true });
  await new Promise((r, j) => (server.once("error", j), server.listen(PORT, "127.0.0.1", r)));
  // (something already on Chrome's port would be photographed in place of ours)
  if (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`).then(() => true, () => false)) throw new Error(`port ${DEBUG_PORT} already answers: another Chrome is running there`);
  profile = await mkdtemp(join(process.env.FRAMES_TMP || tmpdir(), "frames-chrome-"));
  let chromeError = null;
  chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, `--window-size=${W},${H}`, "--no-first-run", "--disable-gpu-vsync", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "about:blank"], { stdio: "ignore" });
  chrome.on("error", (e) => (chromeError = e)); // (as when there is no Chrome at that path)
  let tabs;
  for (let i = 0; i < 100 && !tabs && !chromeError; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json(); } catch { await sleep(200); } }
  if (chromeError) throw new Error("Chrome did not start: " + chromeError.message);
  if (!tabs) throw new Error("Chrome did not start");
  ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)));
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id));
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  };
  await cdp("Runtime.enable");
  await cdp("Page.enable");
  await cdp("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: SCALE, mobile: false });

  // the cost: the clock running at speed 1, the processor slowed to a sixth, five seconds each
  if (!only || only.includes("cost")) {
    const loadMs = await open();
    await ev("clock.speed=1;clock.paused=false;1");
    await setHour(12.5);
    await cdp("Emulation.setCPUThrottlingRate", { rate: 6 });
    const cost = { cpuSlowedTo: "1/6", seconds: 5, loadMs };
    cost.samplesPerZoom = 3;
    for (const [key, x, y, z] of [["fpsZoomHalf", 76, 28, 0.5], ["fpsZoomOne", 76, 40, 1]]) {
      await ev(`view(${x},${y},${z});1`);
      await sleep(1500);
      const got = [];
      for (let k = 0; k < 3; k++) got.push(await fps(5));
      cost[key] = [...got].sort((a, b) => a - b)[1]; // the median: a noisy machine spoils one sample, not the baseline
      cost[key + "Samples"] = got;
    }
    // and at night (twenty-two hours: lit windows, lanterns, pools), the same way
    await setHour(22);
    for (const [key, x, y, z] of [["fpsNightHalf", 76, 28, 0.5], ["fpsNightOne", 76, 40, 1]]) {
      await ev(`view(${x},${y},${z});1`);
      await sleep(1500);
      const got = [];
      for (let k = 0; k < 3; k++) got.push(await fps(5));
      cost[key] = [...got].sort((a, b) => a - b)[1];
      cost[key + "Samples"] = got;
    }
    // the ground light's own making at zoom half at night (ms, from the page), a zoom glide's frame times at night (ms: the
    // median and the worst, the zoom key pressed at half), and the frames per second with the clock at 64, sweeping through the evening and the small hours
    {
      await setHour(22);
      await ev("view(76,28,0.5);1");
      await sleep(1500);
      cost.groundRebuildMs = await ev("window.groundMs ?? null");
      // (a real glide: the zoom key, as a player presses it, so the frames are of the easing from half to one, not still ones)
      cost.glide = await ev(`new Promise((r)=>{const ts=[];let t0=performance.now();dispatchEvent(new KeyboardEvent('keydown',{key:'+'}));const f=(t)=>{ts.push(t);if(t-t0>1800){const d=ts.slice(1).map((x,i)=>x-ts[i]).sort((a,b)=>a-b);r({medianMs:Math.round(d[d.length>>1]),worstMs:Math.round(d[d.length-1]),frames:d.length})}else requestAnimationFrame(f)};requestAnimationFrame(f)})`);
      for (const [key, z] of [["fpsSpeed64Half", 0.5], ["fpsSpeed64One", 1]]) {
        const got = [];
        for (let k = 0; k < 3; k++) {
          await setHour(18.3);
          await ev(`view(76,${z === 1 ? 40 : 28},${z});clock.speed=64;1`);
          await sleep(300);
          got.push(await fps(2));
        }
        await ev("clock.speed=1;1");
        cost[key] = [...got].sort((a, b) => a - b)[1];
        cost[key + "Samples"] = got;
      }
    }
    // and as windows come on and go out (19:30, 23:30, 01:00), where each lit one is on its way up or down
    for (const [tag, hh] of [["Eve", 19.5], ["Late", 23.5], ["Small", 1]]) {
      await setHour(hh);
      for (const [key, x, y, z] of [["fps" + tag + "Half", 76, 28, 0.5], ["fps" + tag + "One", 76, 40, 1]]) {
        await ev(`view(${x},${y},${z});1`);
        await sleep(1500);
        const got = [];
        for (let k = 0; k < 3; k++) got.push(await fps(5));
        cost[key] = [...got].sort((a, b) => a - b)[1];
        cost[key + "Samples"] = got;
      }
    }
    // and at sunset, when the far city, the sky and the sun's path are all at work
    await setHour(19.1);
    for (const [key, x, y, z] of [["fpsSunsetHalf", 76, 28, 0.5], ["fpsSunsetOne", 76, 40, 1]]) {
      await ev(`view(${x},${y},${z});1`);
      await sleep(1500);
      const got = [];
      for (let k = 0; k < 3; k++) got.push(await fps(5));
      cost[key] = [...got].sort((a, b) => a - b)[1];
      cost[key + "Samples"] = got;
    }
    await cdp("Emulation.setCPUThrottlingRate", { rate: 1 });
    await writeFile(join(outDir, "cost.json"), JSON.stringify(cost, null, 2) + "\n");
    console.log("cost", JSON.stringify(cost));
  }

  if (FRAMES.some(([n]) => want(n)) || want("follow") || want("follow-night") || want("glide-night")) {
    await open();
    await ev("clock.paused=true;1");
    if (YEAR) await ev(`import('/src/time.js').then((T)=>{clock.t=((${YEAR}-T.YEAR0)*12-T.MONTH0)*360+Math.floor(clock.t%360);return 1})`);
    for (const [name, x, y, z, h] of FRAMES) if (want(name)) await frame(name, x, y, z, h);
    if (want("glide-night")) {
      // in the middle of a zoom glide at night: from half to one, shot before it has settled
      await frame("glide-start", 76, 28, 0.5, 22).catch(() => {});
      await ev("dispatchEvent(new KeyboardEvent('keydown',{key:'+'}));1"); // (the zoom key: view() would land at once)
      await sleep(220);
      await shoot("glide-night");
    }
    for (const [fname, fh] of [["follow", 12], ["follow-night", 22]]) if (want(fname)) {
      await ev("clock.paused=true;1");
      await setHour(fh);
      console.log("follow", await ev(FOLLOW));
      await settle();
      await sleep(1500); // the camera eases to them
      await shoot(fname);
    }
  }

  // (each hour that is played from has a city of its own)
  for (const from of [...new Set(PLAYED.filter(([n]) => want(n)).map((f) => f[5] ?? 12))]) {
    await open();
    await setHour(from);
    await ev("clock.speed=1;clock.paused=false;1");
    await sleep(5000);
    await ev("clock.paused=true;1");
    await sleep(3000); // (the blocks drawn again for their stages)
    for (const [name, x, y, z, h, play] of PLAYED) if (want(name) && (play ?? 12) === from) await frame(name, x, y, z, h);
  }
  if (PEOPLE.some(([n]) => want(n))) {
    await open();
    await ev("clock.paused=true;1");
    for (const [name, z, h, o] of PEOPLE) {
      if (!want(name)) continue;
      const [mx, my] = JSON.parse(await ev(setLine(o)));
      await frame(name, mx, my, z, h);
    }
  }
  if (STAGED.some(([n]) => want(n))) {
    await open();
    console.log("staged", await ev(stages(112, 58)));
    for (const [name, x, y, z, h] of STAGED) if (want(name)) await frame(name, x, y, z, h);
  }

  // each later look from a fresh city of 1862, so that none shows what another set going
  for (const [name, x, y, z, h, act, looks] of LATER) {
    if (!want(name)) continue;
    await open();
    await ev(force(looks || LOOKS));
    await open(false);
    await ev("clock.paused=true;1");
    if (act) {
      await ev(act);
      await sleep(800);
      await ev(`import('/src/time.js').then((T)=>{T.anim.t+=5;return 1})`);
    }
    await sleep(1500);
    await frame(name, x, y, z, h, true);
  }
  if (PORTFOLIO.some(([n]) => want(n))) {
    await open();
    await setHour(9);
    await ev("clock.speed=1;clock.paused=false;1");
    await sleep(40000);
    await ev("clock.paused=true;1");
    await sleep(3000);
    for (const [name, x, y, z, h] of PORTFOLIO) if (want(name)) await frame(name, x, y, z, h, true);
  }
  for (const [name, x, y, z, h] of PORTFOLIO_LATER) {
    if (!want(name)) continue;
    await open();
    await ev(force(LOOKS));
    await open(false);
    await ev("clock.paused=true;1");
    for (const act of LATER_WORKS) await ev(act);
    await sleep(800);
    await ev(`import('/src/time.js').then((T)=>{T.anim.t+=5;return 1})`);
    await sleep(1500);
    await frame(name, x, y, z, h, true);
  }
  // (nothing is left in the save of a profile that is thrown away)
  console.log("page errors:", errors.length, errors.slice(0, 5));
  if (errors.length) process.exitCode = 1;
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await cleanup();
}
