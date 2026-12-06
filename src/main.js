import { toScreen, TW, TH, hash, BAYER } from "./iso.js";
import { TONES, LATE_TONES, paneTone, houseMode, paneLit, windowHours, litNow, floorOf, extraShare } from "./light.js";
import { complexes, buildings, W, M, NX, NY, matAt, mat, shown, R, opened, version } from "./world.js";
import { buildShore, CHUNK, paving, SHADE_R } from "./ground.js";
import { drawBoatShadow } from "./boatshadow.js";
import { drawBoatReflection, goldenHour } from "./reflect.js";
import { BACKDROP, SKY, airCss, skyLight, drawAerial, darkenLand, drawFarLights, farClearness, eveningLight, landDim, veilFar } from "./backdrop.js";
import { loadSprites, initLife, stepLife, drawables, drawWater, drawAir, drawWorldMarks, siteKitsOf, washOf, drawMarks, drawLights, era, openPlot, scaffold, startWork, finishWork, startCampaign, requestCampaign, workPhase } from "./life.js";
import { venue } from "./places.js";
import { possibleWorks, makeWork } from "./works.js";
import { people, selected, select, personAt, proclaim, inspection, marketMoved, marketToArcades, moreShipwrights, migrate, room, moveOut, onSession, ballots, voted, vetoed, interesting } from "./agents.js";
import { makeSites, createCity, note } from "./economy.js";
import { initGovernor, stepGovernor, soon, retryGovernor } from "./governor.js";
import { initCouncil, stepCouncil } from "./council.js";
import { initLedger, updateLedger, picked } from "./ledger.js";
import { clock, advance, darkness, skyTint, sunAt, hour, year, DAY, anim } from "./time.js";
import { opening } from "./opening.js";
import { T } from "./text.js";
import { governorFor } from "./eras.js";
import { loadSave, clearSave, writeSave, restoreSites } from "./save.js";
import { composeOverview, overviewPlace } from "./overview.js";
import { feetHidden, heightLookup, ghost } from "./seen.js";
import { adoptSolid } from "./solids.js";
import { MERCADO_HALL, COLUMNS } from "./places.js";

const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
const status = document.querySelector("#status");
const params = new URLSearchParams(location.search);

// ---- fast forward: the same run, quicker ----
// Nothing is decided ahead: the run simply goes faster (16, 32 or 64 times), so you can see where this
// run's governor and people take the city. The camera goes where things happen.
const TL = { on: false, speed: 32, auto: true, caption: "", captionAt: -99, focus: null };

// ---- the camera ----
// The first zoom level shows the whole city, whatever the size of the window; then from ½× to 6×.
const ZOOMS = [0.25, 0.5, 1, 1.5, 2, 3, 4, 6];
const FAR_Z = 0; // (the scene is small enough to be drawn in full even from afar)
// the city on show, on screen: for the whole-city view and to keep the camera over it
const CITY = { x0: 0, x1: 1, y0: 0, y1: 1 };
function measureCity() {
  let s0 = Infinity,
    s1 = -Infinity,
    t0 = Infinity,
    t1 = -Infinity;
  for (let j = 0; j < NY; j += 4)
    for (let i = 0; i < NX; i += 4) {
      if (!shown[j * NX + i] || mat[j * NX + i] === M.VOID) continue;
      const x = W.x0 + i / R,
        y = W.y0 + j / R;
      (s0 = Math.min(s0, x + y)), (s1 = Math.max(s1, x + y)), (t0 = Math.min(t0, x - y)), (t1 = Math.max(t1, x - y));
    }
  Object.assign(CITY, { x0: 16 * s0, x1: 16 * s1, y0: 8 * t0 - 110, y1: 8 * t1 + 50 });
}
measureCity();
const ledgerOpen = () => !document.querySelector("#ledger")?.hidden && innerWidth > 900;
function fitCity() {
  const w = innerWidth - (ledgerOpen() ? 420 : 0) - 40,
    h = innerHeight - 150;
  ZOOMS[0] = Math.max(0.1, Math.min(0.45, w / (CITY.x1 - CITY.x0), h / (CITY.y1 - CITY.y0)));
}
fitCity();
const cityCentre = (z) => [(CITY.x0 + CITY.x1) / 2 + (ledgerOpen() ? 210 / z : 0), (CITY.y0 + CITY.y1) / 2 + 30 / z];

let [ax, ay] = (params.get("at") || "").split(",").map(Number);
const cam = { x: 0, y: 0, z: 2, zf: 1, tz: 1, anchor: null };
if (Number.isFinite(ax) && Number.isFinite(ay)) [cam.x, cam.y] = toScreen(ax, ay);
// or the whole Terreiro do Paço: its three wings, the arch, and the river in front
else [cam.x, cam.y] = toScreen(76, 20), (cam.y -= 20), (cam.x += innerWidth > 900 ? 190 : 0);
const zp = ZOOMS.indexOf(Number(params.get("z")));
if (zp > 0) cam.z = zp;
cam.zf = cam.tz = ZOOMS[cam.z];
const speed = Number(params.get("speed"));
if ([1, 2, 4, 8].includes(speed)) clock.speed = speed;
const BACKGROUND = getComputedStyle(document.body).backgroundColor; // the air
// The far city, one bitmap made in its own worker: there is nothing where it would be until it comes, only the air.
let farCity = null;
{
  const w = new Worker("src/backdrop-worker.js", { type: "module" });
  w.onerror = (e) => console.error("far city failed", e.message);
  w.onmessage = (e) => (e.data.evening ? (farCity.evening = e.data.evening) : (farCity = e.data));
}
// Under the ground. (The river beyond the map goes with the map's: drawWater.)
function drawBeyond(h) {
  const low = goldenHour(h);
  if (farCity) {
    const eve = farCity.evening ? eveningLight(h) : 0,
      sw = BACKDROP.w * BACKDROP.scale,
      sh = BACKDROP.h * BACKDROP.scale,
      sky = skyLight(h);
    if (sky) {
      ctx.globalAlpha = sky;
      ctx.drawImage(farCity.sky, SKY.x0, SKY.y0, SKY.w * SKY.scale, SKY.h * SKY.scale);
    }
    ctx.globalAlpha = farClearness(low);
    if (eve < 1) ctx.drawImage(farCity.bmp, BACKDROP.x0, BACKDROP.y0, sw, sh);
    ctx.globalAlpha = eve;
    if (eve) ctx.drawImage(farCity.evening, BACKDROP.x0, BACKDROP.y0, sw, sh);
    ctx.globalAlpha = 1;
  }
  veilFar(ctx, cam.zf, h);
  darkenLand(ctx, landDim(low, darkness(h)));
}

let sprites = [],
  overview = null, // the whole city, composed for the far view
  overviewGround = null, // its ground alone, drawn by a ground worker
  overviewT = -99,
  overviewDirty = false,
  landChanged = true;
const place = overviewPlace();

// ---- loading: a bar while the buildings are drawn, the nearest first ----
const bar = document.createElement("div");
bar.id = "loading";
status.hidden = true;
bar.innerHTML = `<div class="cover"><div class="box"><small>${T("ui.load.place")}</small><b>Lisboa · 1765</b><span class="rule">❦</span><em id="ldtext"></em><div class="track"><i id="ldbar"></i></div><p>${T("ui.load.line")}</p></div></div><div class="thin"><i id="ldthin"></i></div>`;
document.body.append(bar);
const loading = (text, f) => {
  if (!document.querySelector("#ldtext")) return; // the scene is open; only the thin line still fills
  document.querySelector("#ldtext").textContent = text;
  document.querySelector("#ldbar").style.width = `${Math.round(f * 100)}%`;
};

// Buildings render in a pool of workers, nearest the camera first; the scene opens as soon as what is
// in view is drawn, and the rest of the city fills in behind.
const pool = [];
// (a house not on show is sent as an empty plot: its block is drawn without it)
// what may have changed in a lot since the map was laid out: its state and looks, and, when a block is
// rebuilt as one great building, its style, roof and extent
const patchOf = (l) => ({ state: l.state, tiles: l.tiles, eave: l.eave, color: l.color, restored: l.restored, style: l.style, roof: l.roof, slope: l.slope, cap: l.cap, shops: l.shops, arcade: l.arcade, build: l.build, found: l.found, worn: l.worn, pavilion: l.pavilion, x0: l.x0, y0: l.y0, x1: l.x1, y1: l.y1 });
function startWorkers(onPart) {
  const n = Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) - 1));
  for (let k = 0; k < n; k++) {
    const w = new Worker("src/worker.js", { type: "module" });
    w.jobs = 0;
    w.onerror = (e) => console.error("building worker failed", e.message);
    w.onmessage = (e) => {
      w.jobs--;
      if (e.data.tag === "rebuild") onRebuilt(e.data);
      else onPart(e.data, w);
    };
    pool.push(w);
  }
}
const post = (w, ids, tag) => {
  w.jobs++;
  w.postMessage({ ids, tag, lots: Object.fromEntries(ids.map((i) => [i, complexes[i].lots.map(patchOf)])), parts: Object.fromEntries(ids.map((i) => [i, complexes[i].parts])) });
};
function addParts({ ids, parts, heights: hs, chimneys }, reveal) {
  ids.forEach((id, k) => (complexes[id].chimneys = chimneys[k]));
  for (const s of sprites) if (ids.includes(s.cid)) noLongerReceives(s);
  sprites = sprites.filter((s) => !ids.includes(s.cid));
  for (const p of parts) {
    // the houses inside this piece, clipped to it: for ordering it against pieces of other blocks
    const lots = [];
    for (const l of complexes[p.id].lots) {
      const a = [Math.max(l.x0, p.rect[0]), Math.max(l.y0, p.rect[1]), Math.min(l.x1, p.rect[2]), Math.min(l.y1, p.rect[3])];
      if (a[0] < a[2] && a[1] < a[3] && l.state !== "plan") lots.push(a);
    }
    const sprite = { canvas: p.bmp, sx: p.sx, sy: p.sy, w: p.bmp.width, h: p.bmp.height, rect: p.rect, cid: p.id, windows: p.windows, paneSizes: p.paneSizes, paneInfo: p.paneInfo, paneRuns: p.paneRuns, lamps: p.lamps, wash: p.wash, reveal, lots };
    sprites.push(sprite);
    receives(sprite, p.zs, p.kinds, p.unders);
  }
  spritesV++; // which windows other houses hide is worked out again
  for (const h of hs) {
    heightOf.set(h.id, h);
    if (complexes[h.id].shown) castShadow(h);
  }
  overviewDirty = true;
}
// A block's heights, for the shadows it casts: kept for every block, laid on the ground once it is shown.
const heightOf = new Map();
function castShadow(h) {
  heightsOut.push(h); // for the ground workers, who keep the map of heights (a complex owns its own box: its new heights replace the old)
  shadows.dirty = true;
}
let loaded = false;
function buildCity(onProgress) {
  return new Promise((done) => {
    const [cx, cy] = [cam.x, cam.y];
    const centre = (c) => toScreen((c.bbox[0] + c.bbox[2]) / 2, (c.bbox[1] + c.bbox[3]) / 2);
    const queue = [...complexes.keys()].sort((a, b) => {
      const [ax, ay] = centre(complexes[a]),
        [bx, by] = centre(complexes[b]);
      return Math.hypot(ax - cx, ay - cy) - Math.hypot(bx - cx, by - cy);
    });
    const total = queue.length;
    let finished = 0,
      opened = false;
    // from far away everything is in view: wait for it all; close up, for what is around the camera
    const near = new Set(queue.slice(0, cam.zf < FAR_Z ? total : Math.ceil(total * 0.15)));
    let nearLeft = near.size;
    const feed = (w) => {
      const ids = queue.splice(0, 4);
      if (ids.length) post(w, ids);
    };
    startWorkers((data, w) => {
      addParts(data);
      finished += data.ids.length;
      for (const id of data.ids) if (near.has(id)) nearLeft--;
      onProgress(finished / total, finished === total);
      if (finished === total) loaded = true;
      // the city opens once what is around the camera is drawn
      if (!opened && nearLeft <= 0) (opened = true), done();
      feed(w);
    });
    for (const w of pool) feed(w), feed(w);
  });
}

// A building finished, caged or done up is drawn again, off the main thread: the blocks in view first,
// each at most every second and a half, on whichever workers are free.
const dirty = new Set(),
  drawnAt = new Map(),
  fresh = new Set();
function rebuild(ci, isNew = false, always = false) {
  dirty.add(ci);
  if (isNew && (!TL.on || always)) fresh.add(ci); // a new building rises from the ground (in a time-lapse only a district coming into view: else too many)
}
function pumpRebuilds(v) {
  if (!loaded || !dirty.size) return;
  const idle = pool.filter((w) => !w.jobs);
  if (!idle.length) return;
  const mx = (v.x0 + v.x1) / 2,
    my = (v.y0 + v.y1) / 2;
  const score = (id) => {
    const c = complexes[id];
    const [sx, sy] = toScreen((c.bbox[0] + c.bbox[2]) / 2, (c.bbox[1] + c.bbox[3]) / 2);
    const seen = sx > v.x0 - 200 && sx < v.x1 + 200 && sy > v.y0 - 200 && sy < v.y1 + 200;
    return (seen ? 0 : 1e9) + Math.hypot(sx - mx, sy - my);
  };
  const ready = [...dirty].filter((id) => time - (drawnAt.get(id) ?? -9) > 1.5).sort((a, b) => score(a) - score(b));
  for (const w of idle) {
    const id = ready.shift();
    if (id === undefined) break;
    dirty.delete(id);
    drawnAt.set(id, time);
    post(w, [id], "rebuild");
  }
}
function onRebuilt(data) {
  const id = data.ids[0];
  addParts(data, fresh.has(id) ? time : undefined);
  fresh.delete(id);
}

// ---- what the governor may order, drawn ahead of time ----
// The columns and the covered market would otherwise be drawn on the spot, holding up the frame they
// first appear in; a worker draws them at the start.
{
  const spriter = new Worker("src/sprite-worker.js", { type: "module" });
  spriter.onerror = (e) => console.error("sprite worker failed", e.message);
  spriter.onmessage = ({ data }) => adoptSolid(data.key, data.s);
  spriter.postMessage([...COLUMNS.map(([x, y]) => ({ kind: "column", args: [x, y], key: `column:${x},${y},46,false` })), { kind: "hall", args: MERCADO_HALL, key: `hall:${MERCADO_HALL.join(",")}` }]);
}

// ---- the ground, drawn chunk by chunk as the camera comes near, and forgotten when far away ----
// Two workers draw it, each with its own copy of what the ground depends on: the materials, the part on
// show, the buildings' heights (for their shadows) and the paving. Whatever has changed is sent before
// the chunks that need it. A chunk whose ground has changed stays on screen until its new drawing comes.
const chunks = new Map();
// enough to keep the whole city's ground once drawn: nothing is dropped and drawn again as the camera
// moves about, so no squares of ground appear one by one
const MAX_CHUNKS = 700;
let shook = null,
  shakeUntil = 0;
const grounds = [];
const heightsOut = [];
const synced = { mat: -1, water: -1, shown: -1, paving: "" };
for (let k = 0; k < 3; k++) { // (two draw the ground, one works out the shadows, so they never hold it up)
  const w = new Worker("src/ground-worker.js", { type: "module" });
  w.jobs = 0;
  w.onerror = (e) => console.error("ground worker failed", e.message);
  w.onmessage = ({ data }) => {
    w.jobs--;
    if (data.lit) {
      if (data.shadows) {
        takeShade(shadows, data.shadows);
        shadows.shade = data.shade;
      }
      shadows.pending = false;
      for (const { id, bmp } of data.over) {
        const slot = overs.get(id);
        if (!slot) {
          bmp.close(); // (it has gone since)
          continue;
        }
        takeShade(slot, bmp);
        slot.h = shadows.h;
        slot.epoch = shadows.epoch;
      }
    }
    if (data.overview) {
      overviewGround?.close?.();
      overviewGround = data.overview;
      overviewDirty = true;
      overviewT = -99; // compose the far view with it at once
    }
    for (const { i, j, sx, sy, bmp } of data.chunks || []) {
      const e = chunks.get(i * 4096 + j);
      if (!e) {
        bmp?.close();
        continue;
      }
      e.c?.canvas.close?.();
      e.c = bmp ? { canvas: bmp, sx, sy } : null;
      e.drawn = true;
      e.pending = false;
      e.stale = e.restale; // changed again while it was being drawn
      e.restale = false;
    }
  };
  grounds.push(w);
}
// Bring the ground workers' copies up to date.
function syncGround() {
  const msg = {};
  if (version.mat !== synced.mat) (msg.mat = mat), (synced.mat = version.mat);
  if (version.water !== synced.water) (msg.water = true), (synced.water = version.water);
  if (version.shown !== synced.shown) (msg.shown = shown), (synced.shown = version.shown);
  const pv = JSON.stringify(paving);
  if (pv !== synced.paving) (msg.paving = { ...paving }), (synced.paving = pv);
  if (Object.keys(msg).length) for (const w of grounds) w.postMessage(msg);
  // (the heights are for the shadows alone: only the worker that works them out needs them)
  if (heightsOut.length) grounds[2].postMessage({ heights: heightsOut.splice(0) });
  if (msg.mat) landChanged = true;
  if (msg.water || msg.shown) landChanged = "now"; // the river or the part on show: redraw the overview's ground at once
  // the overview's ground: at once for a landfill or a district coming into view, else every few seconds
  if (loaded && landChanged && (landChanged === "now" || time - groundAskedAt > 3)) {
    landChanged = false;
    groundAskedAt = time;
    grounds[0].jobs++;
    grounds[0].postMessage({ overview: 1 });
  }
}
let groundAskedAt = -99;
let groundMissing = 0;

// ---- the shadows of the buildings, following the sun ----
// A ground worker works them out about once a second, while the sun moves or the city changes, and they are
// laid over the ground below everything that stands on it, each new picture fading in over the last so that
// their edges slide. (Faded in a canvas of their own and laid down once: two layers multiplied one on the
// other would lighten and darken with every fade.)
const shadows = { bmp: null, prev: null, shade: null, at: -99, pending: false, askedAt: -99, h: -1, groundH: -99, epoch: 0, dirty: true, mix: null };
const FADE = 0.9;
// What stands on the ground and takes the light on itself (the buildings, the market hall): each has its own
// picture of it, worked out in turn, those on the screen first. (Only the hall's fades in: to keep two pictures
// of every house would cost too much, and they change little from one to the next.)
const overs = new Map();
let overNext = 0,
  overEpoch = 0,
  standing = [],
  onScreen = new Set();
function takeShade(slot, bmp) {
  slot.prev?.close();
  slot.prev = slot.fade === false ? null : slot.bmp;
  if (slot.fade === false) slot.bmp?.close();
  slot.bmp = bmp;
  slot.at = time;
}
function receives(d, zs, kinds, unders) {
  d.overId = overNext++;
  overs.set(d.overId, { d, bmp: null, prev: null, at: -99, mix: null, h: -99, epoch: -1, fade: kinds ? false : true });
  const r = { id: d.overId, sx: d.sx, sy: d.sy, w: d.w, h: d.h, zs, kinds, unders, rect: kinds ? undefined : d.rect };
  grounds[2].postMessage({ receiver: r }, kinds ? [zs.buffer, kinds.buffer, unders.buffer] : []);
}
function noLongerReceives(d) {
  const slot = overs.get(d.overId);
  if (!slot) return;
  slot.bmp?.close();
  slot.prev?.close();
  overs.delete(d.overId);
  grounds[2].postMessage({ forget: d.overId });
}
// A slot's shadows as they are this moment: the new picture part of the way through its fade over the last.
function fadedShade(slot) {
  const pic = slot.bmp,
    k = (time - slot.at) / FADE;
  if (!slot.prev || k >= 1) return pic;
  const g = (slot.mix ||= new OffscreenCanvas(pic.width, pic.height).getContext("2d"));
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, pic.width, pic.height);
  g.globalCompositeOperation = "lighter"; // (added, their shares making one whole: exactly between the two)
  g.globalAlpha = 1 - k;
  g.drawImage(slot.prev, 0, 0);
  g.globalAlpha = k;
  g.drawImage(pic, 0, 0);
  return g.canvas;
}
// What stands on the ground, as heights for the shadows it throws: at each cell, the highest thing seen there.
function heightsOfStanding(d) {
  const [x0, y0, x1, y1] = d.rect,
    i0 = Math.floor((x0 - W.x0) * SHADE_R),
    j0 = Math.floor((y0 - W.y0) * SHADE_R),
    nx = Math.ceil((x1 - W.x0) * SHADE_R) - i0,
    ny = Math.ceil((y1 - W.y0) * SHADE_R) - j0,
    data = new Float32Array(nx * ny);
  for (let j = 0; j < d.h; j++)
    for (let i = 0; i < d.w; i++) {
      const z = d.zs[j * d.w + i];
      if (z < 0) continue;
      const A = (d.sx + i + 0.5) / TW,
        B = (d.sy + j + 0.5 + z) / TH,
        a = Math.floor(((A + B) / 2 - W.x0) * SHADE_R) - i0,
        b = Math.floor(((A - B) / 2 - W.y0) * SHADE_R) - j0;
      if (a >= 0 && b >= 0 && a < nx && b < ny && z > data[b * nx + a]) data[b * nx + a] = z;
    }
  return { i0, j0, nx, ny, data };
}
function shadeOverSprite(d) {
  const slot = overs.get(d.overId);
  const { strength } = sunAt(hour());
  if (!slot?.bmp || !strength) return;
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = strength;
  ctx.drawImage(fadedShade(slot), d.sx, d.sy);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}
function askShadows() {
  const sun = sunAt(hour());
  if (!sun.strength || shadows.pending) return;
  for (const d of standing)
    if (d.overId === undefined) {
      // (seen for the first time: the worker keeps what it needs to know of it)
      receives(d, d.zs);
      heightsOut.push(heightsOfStanding(d)); // and it throws its own shadow
      shadows.dirty = true;
    }
  const now = hour();
  if (shadows.dirty) overEpoch++;
  const ground = time - shadows.askedAt >= 1 && (shadows.dirty || Math.abs(now - shadows.groundH) >= 0.01);
  // who is out of date, those on the screen first, then those longest so
  const stale = [];
  for (const [id, s] of overs) if (s.epoch !== overEpoch || Math.abs(s.h - now) >= 0.02) stale.push([id, onScreen.has(s.d) ? 0 : 1, Math.abs(s.h - now)]);
  if (!ground && !stale.length) return;
  stale.sort((a, b) => a[1] - b[1] || b[2] - a[2]);
  syncGround(); // (the heights go first: a worker takes its messages in order)
  Object.assign(shadows, { pending: true, h: now, epoch: overEpoch, dirty: false });
  if (ground) Object.assign(shadows, { askedAt: time, groundH: now });
  grounds[2].jobs++;
  grounds[2].postMessage({ shadows: sun, ground, over: stale.map((e) => e[0]) });
}
function drawShadows() {
  const { strength } = sunAt(hour());
  if (!shadows.bmp || !strength) return;
  const pic = fadedShade(shadows);
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = strength;
  ctx.imageSmoothingEnabled = false;
  // one pixel to a cell of the shadows' grid: its columns run along x, its rows along y
  ctx.transform(TW / SHADE_R, TH / SHADE_R, TW / SHADE_R, -TH / SHADE_R, TW * (W.x0 + W.y0), TH * (W.x0 - W.y0));
  ctx.drawImage(pic, 0, 0);
  ctx.restore();
}
// How much of the sun a point on the screen's ground has lost already, 0 to 1.
function shadeAtScreen(sx, sy) {
  const s = shadows.shade;
  if (!s) return 0;
  const A = sx / TW,
    B = sy / TH;
  const i = Math.floor(((A + B) / 2 - W.x0) * SHADE_R),
    j = Math.floor(((A - B) / 2 - W.y0) * SHADE_R),
    w = NX * 2;
  return i < 0 || j < 0 || i >= w || j >= NY * 2 ? 0 : s[j * w + i] / 255;
}
// What stands in the open throws its own shadow along the ground: its own shape, the picture laid over from its
// foot the way the sun sends it. Not where it stands in the shade of a building already. (A boat's is her own
// affair: boatshadow.js.)
const silhouettes = new WeakMap();
function silhouette(c) {
  let s = silhouettes.get(c);
  if (!s) {
    s = new OffscreenCanvas(c.width, c.height);
    const g = s.getContext("2d");
    g.drawImage(c, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "rgb(158,160,184)";
    g.fillRect(0, 0, c.width, c.height);
    silhouettes.set(c, s);
  }
  return s;
}
// What the water mirrors, on it, under the shadows and everything that stands.
function castReflections(list, v) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const d of list) if (d.boat) drawBoatReflection(ctx, d, anim.t, v);
  ctx.restore();
}
function castShadows(list, v) {
  const sun = sunAt(hour());
  if (!sun.strength) return;
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.imageSmoothingEnabled = false;
  // the way a shadow runs on the screen, per pixel of height
  const ux = (TW * (-sun.dx - sun.dy)) / sun.rise,
    uy = (TH * (-sun.dx + sun.dy)) / sun.rise;
  const m = ctx.getTransform();
  // and the way across it, per pixel of width (a figure's pixel being about a sixteenth of a tile)
  const side = (flip) => {
    const sign = flip ? -1 : 1;
    return [(sign * TW * (sun.dy - sun.dx)) / 16, (sign * TH * (sun.dy + sun.dx)) / 16];
  };
  for (const d of list) {
    if (d.boat) {
      drawBoatShadow(ctx, d, sun, anim.t, v, m);
      continue;
    }
    const foot = d.shadow;
    if (!foot) continue;
    const open = 1 - shadeAtScreen(foot[0], foot[1]);
    if (open <= 0.05) continue;
    const H = Math.min(foot[1] - d.sy, d.clipH ?? d.h, d.h);
    if (H <= 0) continue;
    // (a low sun would stretch it right across the square: it stops at about its own height and a half)
    const k = Math.min(1, Math.max(26, d.h * 1.5) / (Math.hypot(ux, uy) * H)),
      vx = ux * k,
      vy = uy * k;
    ctx.globalAlpha = sun.strength * open;
    const [ax, ay] = side(d.flip);
    // its width lies across the way the shadow runs, on the ground: from the side of it, as the sun sees it
    const i0 = d.flip ? d.sx + d.w - foot[0] : foot[0] - d.sx;
    ctx.setTransform(m);
    ctx.transform(ax, ay, -vx, -vy, foot[0] - ax * i0 + vx * H, foot[1] - ay * i0 + vy * H);
    ctx.drawImage(silhouette(d.canvas), d.src ?? 0, 0, d.src === undefined ? d.canvas.width : d.w, H, 0, 0, d.w, H);
  }
  ctx.restore();
}
function ensureGround(v) {
  syncGround();
  const i0 = Math.floor(v.x0 / CHUNK),
    i1 = Math.floor(v.x1 / CHUNK),
    j0 = Math.floor(v.y0 / CHUNK),
    j1 = Math.floor(v.y1 / CHUNK);
  const want = [],
    redo = [];
  groundMissing = 0;
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const c = chunks.get(i * 4096 + j);
      if (c) c.used = time;
      if (!c?.drawn) groundMissing++;
      if (c?.pending) continue;
      if (!c) want.push([i, j]);
      else if (c.stale) redo.push([i, j]);
    }
  // the middle of the screen first, missing ground before changed ground; a few in hand per worker
  const mi = (i0 + i1) / 2,
    mj = (j0 + j1) / 2;
  const near = (a, b) => Math.hypot(a[0] - mi, a[1] - mj) - Math.hypot(b[0] - mi, b[1] - mj);
  const queue = [...want.sort(near), ...redo.sort(near)];
  // and when the camera has all it needs, the rest of the city's ground, a few at a time
  if (!queue.length) {
    const i0c = Math.floor((CITY.x0 - 64) / CHUNK),
      i1c = Math.floor((CITY.x1 + 64) / CHUNK),
      j0c = Math.floor((CITY.y0 - 64) / CHUNK),
      j1c = Math.floor((CITY.y1 + 64) / CHUNK);
    for (let j = j0c; j <= j1c && queue.length < 6; j++)
      for (let i = i0c; i <= i1c && queue.length < 6; i++) if (!chunks.has(i * 4096 + j)) queue.push([i, j]);
  }
  for (const w of grounds.slice(0, 2)) {
    while (w.jobs < 3 && queue.length) {
      const batch = queue.splice(0, 2);
      for (const [i, j] of batch) {
        const k = i * 4096 + j;
        const e = chunks.get(k) || { c: null, used: time };
        e.pending = true;
        chunks.set(k, e);
      }
      w.jobs++;
      w.postMessage({ chunks: batch });
    }
  }
  if (chunks.size > MAX_CHUNKS) {
    // never one in view: from afar on a large screen more are in view than are kept, and dropping them
    // only to draw them again made the ground flicker
    const old = [...chunks.entries()].filter(([, e]) => !e.pending && e.used !== time).sort((a, b) => a[1].used - b[1].used).slice(0, chunks.size - MAX_CHUNKS);
    for (const [k, e] of old) e.c?.canvas.close?.(), chunks.delete(k);
  }
}
// When the land changes (a landfill, the shipyard), its chunks are drawn again.
function staleGround([x0, y0, x1, y1]) {
  const pts = [toScreen(x0, y0), toScreen(x1, y0), toScreen(x0, y1), toScreen(x1, y1)];
  const sx0 = Math.min(...pts.map((p) => p[0])) - 16,
    sx1 = Math.max(...pts.map((p) => p[0])) + 140,
    sy0 = Math.min(...pts.map((p) => p[1])) - 120,
    sy1 = Math.max(...pts.map((p) => p[1])) + 60;
  for (let j = Math.floor(sy0 / CHUNK); j <= Math.floor(sy1 / CHUNK); j++)
    for (let i = Math.floor(sx0 / CHUNK); i <= Math.floor(sx1 / CHUNK); i++) {
      const c = chunks.get(i * 4096 + j);
      if (c?.pending) c.restale = true;
      else if (c) c.stale = true;
    }
  overviewDirty = true;
}

// Draw order for overlapping sprites: whatever is further south or east is in front.
const ahead = (a, b) => a[0] >= b[2] || a[3] <= b[1];
function inFront(a, b) {
  if (ahead(a.rect, b.rect)) return true;
  if (ahead(b.rect, a.rect)) return false;
  // two pieces of buildings whose boxes interleave: the houses in them never overlap, so let those
  // that stand close enough to hide one another decide; worked out once and kept
  if (a.lots && b.lots) {
    let v = a.order?.get(b);
    if (v === undefined) {
      v = 0;
      for (const p of a.lots)
        for (const q of b.lots) {
          // only houses within a few tiles of each other can cover one another on screen
          if (p[0] > q[2] + 6 || q[0] > p[2] + 6 || p[1] > q[3] + 6 || q[1] > p[3] + 6) continue;
          if (Math.abs(p[0] + p[1] - q[0] - q[1]) > 40) continue;
          v += ahead(p, q) ? 1 : ahead(q, p) ? -1 : 0;
        }
      (a.order ||= new WeakMap()).set(b, v);
      (b.order ||= new WeakMap()).set(a, -v);
    }
    if (v) return v > 0;
  }
  return a.rect[0] + a.rect[2] - a.rect[1] - a.rect[3] > b.rect[0] + b.rect[2] - b.rect[1] - b.rect[3];
}
function depthSort(items) {
  const n = items.length,
    behind = items.map(() => []);
  for (let i = 0; i < n; i++) {
    const a = items[i];
    for (let j = i + 1; j < n; j++) {
      const b = items[j];
      if (a.sx >= b.sx + b.w || b.sx >= a.sx + a.w || a.sy >= b.sy + b.h || b.sy >= a.sy + a.h) continue;
      if (inFront(a, b)) behind[i].push(j);
      else behind[j].push(i);
    }
  }
  const out = [],
    mark = new Uint8Array(n);
  const visit = (i) => {
    if (mark[i]) return;
    mark[i] = 1;
    for (const j of behind[i]) visit(j);
    out.push(items[i]);
  };
  for (let i = 0; i < n; i++) visit(i);
  return out;
}

function resize() {
  canvas.width = Math.round(innerWidth * devicePixelRatio);
  canvas.height = Math.round(innerHeight * devicePixelRatio);
  const was = ZOOMS[0];
  fitCity();
  if (cam.z === 0 && was !== ZOOMS[0]) (cam.tz = ZOOMS[0]), ([cam.x, cam.y] = cityCentre(cam.tz));
}
function view() {
  const s = cam.zf * devicePixelRatio;
  const ox = Math.round(canvas.width / 2 - cam.x * s),
    oy = Math.round(canvas.height / 2 - cam.y * s);
  return { s, ox, oy, x0: -ox / s, y0: -oy / s, x1: (canvas.width - ox) / s, y1: (canvas.height - oy) / s };
}

let last = performance.now(),
  realNow = 0, // (the length of this frame, for the opening's camera)
  intro = null, // the opening, while it plays
  time = 0,
  ledgerT = 0,
  city = null,
  hooks = null;
let frameNo = 0;
function frame(now) {
  frameNo++;
  requestAnimationFrame(frame); // asked first: a frame that throws must not stop the city
  const real = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += real;
  if (!clock.paused) {
    const sp = TL.on ? TL.speed : clock.speed;
    anim.t += real * Math.min(2, Math.max(1, sp / 2));
    anim.fast = sp >= 4;
    anim.speed = sp;
  }
  if (!clock.paused && city) {
    // fast speeds run several small steps, so nobody walks through a wall; fast forward takes longer
    // steps (people still go from cell to cell along their paths)
    let left = real * (TL.on ? TL.speed : clock.speed);
    const most = TL.on ? (TL.speed >= 64 ? 0.45 : TL.speed >= 32 ? 0.3 : 0.25) : 0.1;
    while (left > 1e-6) {
      const dt = Math.min(most, left);
      left -= dt;
      advance(dt);
      stepLife(dt, clock.t);
      stepGovernor(dt);
      stepCouncil();
    }
  }
  if (TL.on) followFocus(real);
  realNow = real;
  if (intro?.on) intro.step(real);
  if (selected && following) {
    let [tx, ty] = toScreen(selected.x, selected.y);
    // centred in the room the ledger leaves, when it is open beside the scene
    if (!document.querySelector("#ledger")?.hidden && innerWidth > 760) tx += 196 / cam.zf;
    cam.x += (tx - cam.x) * Math.min(1, real * 4);
    cam.y += (ty - 10 - cam.y) * Math.min(1, real * 4);
    clampCam();
  }
  // the zoom glides to its level, keeping the point it was asked about where it is on screen
  if (cam.zf !== cam.tz) {
    const z0 = cam.zf;
    let z1 = z0 * Math.pow(cam.tz / z0, Math.min(1, real * (TL.on && TL.auto ? 1.6 : 9)));
    if (Math.abs(z1 / cam.tz - 1) < 0.004) z1 = cam.tz;
    if (cam.anchor) (cam.x += cam.anchor[0] / z0 - cam.anchor[0] / z1), (cam.y += cam.anchor[1] / z0 - cam.anchor[1] / z1);
    cam.zf = z1;
    if (z1 === cam.tz) cam.anchor = null;
  }
  if ((ledgerT -= real) <= 0) (ledgerT = 0.25), updateLedger(selected), showTimelapse();
  const v = view();
  pumpRebuilds(v);
  const far = cam.zf < FAR_Z;
  // the picture of the whole city, composed again now and then while the city changes under it, and
  // only while it is the view
  if (far && loaded && overviewDirty && time - overviewT > 2) (overview = composeOverview(overviewGround, sprites.filter((s) => complexes[s.cid].shown))), (overviewT = time), (overviewDirty = false);
  if (far) syncGround();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const airLight = skyLight(hour());
  ctx.fillStyle = airLight ? airCss(airLight) : BACKGROUND;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  // an aftershock shakes the whole picture for a couple of seconds
  // (a tremor already over when the run was loaded does not shake it again)
  if (city && shook === null) shook = city.quake?.t ?? -1;
  if (city?.quake && city.quake.t !== shook) (shook = city.quake.t), (shakeUntil = time + 2.2);
  // the ground rolls back and forth, dying away, rather than jumping about at random
  const jolt = time < shakeUntil ? (shakeUntil - time) * 3 : 0;
  const jx = Math.round(Math.sin(time * 38) * jolt),
    jy = Math.round(Math.sin(time * 29 + 1) * jolt * 0.5);
  ctx.setTransform(v.s, 0, 0, v.s, v.ox + jx, v.oy + jy);
  drawBeyond(hour());
  if (far) drawFar(v);
  else drawNear(v);
  drawAerial(ctx, cam.zf);
  drawWorldMarks(ctx, v, anim.t);
  night();
  if (!far && darkness() > 0) glowing(), lampLight(darkness());
  if (!far) drawFarLights(ctx, v, farCity?.lights, darkness()), groundLight(v), windowLights(v), drawLights(ctx, v, darkness()), nightLights(v, darkness());
  if (!far) drawGhost(real);
  else ghost.a = 0;
  drawMarks(ctx, v, anim.t, cam.zf, cutByScene);
  showZoom();
}

// The person followed, when their feet are behind a house: a pale silhouette with a blue edge above the roofs
// (drawn after the sprites and the night, before the balloons), fading in and out over .15 s. The ring on the ground
// gives way to it (life.js), so it does not lie on a roof.
let seenHeights = null,
  seenV = -1;
const ghosts = new WeakMap();
function ghostPicture(d) {
  let byFrame = ghosts.get(d.canvas);
  if (!byFrame) ghosts.set(d.canvas, (byFrame = new Map()));
  let g = byFrame.get(d.src);
  if (!g) {
    // the blue edge: the figure's shape four times, a pixel off to each side; then the pale fill over it
    const c = new OffscreenCanvas(d.w + 2, d.h + 2),
      x = c.getContext("2d"),
      mark = (colour) => {
        const t = new OffscreenCanvas(d.w, d.h),
          y = t.getContext("2d");
        y.drawImage(d.canvas, d.src, 0, d.w, d.h, 0, 0, d.w, d.h);
        y.globalCompositeOperation = "source-in";
        y.fillStyle = colour;
        y.fillRect(0, 0, d.w, d.h);
        return t;
      };
    const edge = mark("#2a4f9a");
    for (const [ox, oy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) x.drawImage(edge, ox, oy);
    x.drawImage(mark("#f4f0e4"), 1, 1);
    byFrame.set(d.src, (g = c));
  }
  return g;
}
function drawGhost(real) {
  const d = selected && !selected.inside ? drawn.find((o) => o.person === selected) : null;
  let want = 0;
  if (d) {
    if (seenV !== spritesV) {
      seenV = spritesV;
      seenHeights = heightLookup(W.x0, W.y0, SHADE_R, [...heightOf.values()].filter((h) => complexes[h.id].shown), NX * SHADE_R, NY * SHADE_R);
    }
    want = feetHidden(selected.x, selected.y, seenHeights) ? 1 : 0;
  }
  ghost.a = want ? Math.min(1, ghost.a + real / 0.15) : Math.max(0, ghost.a - real / 0.15);
  if (!d || ghost.a <= 0) return;
  ctx.save();
  ctx.globalAlpha = 0.85 * ghost.a;
  ctx.imageSmoothingEnabled = false;
  const g = ghostPicture(d);
  if (d.flip) {
    ctx.translate(d.sx + d.w + 1, d.sy - 1);
    ctx.scale(-1, 1);
    ctx.drawImage(g, 0, 0);
  } else ctx.drawImage(g, d.sx - 1, d.sy - 1);
  ctx.restore();
}

// The whole city from afar: the overview picture, the people and boats as dots.
function drawFar(v) {
  if (overview || overviewGround) ctx.drawImage(overview || overviewGround, place.x0, place.y0, place.w, place.h);
  ctx.fillStyle = "#2a1e1f";
  for (const p of people) {
    if (p.inside) continue;
    const [sx, sy] = toScreen(p.x, p.y);
    ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 6, 4, 6);
  }
}

function drawNear(v) {
  ensureGround(v);
  // a rough ground first, if any chunk of the real one in view is still to be drawn (the camera can
  // outrun the workers)
  if (groundMissing && overviewGround) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(overviewGround, place.x0, place.y0, place.w, place.h);
    ctx.imageSmoothingEnabled = false;
  }
  // each square of ground placed on whole screen pixels, reaching to where the next begins: at a zoom
  // that is not a whole number they would otherwise leave hairline seams between them
  const m = ctx.getTransform();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const { c } of chunks.values()) {
    if (!c || c.sx >= v.x1 || c.sx + CHUNK <= v.x0 || c.sy >= v.y1 || c.sy + CHUNK <= v.y0) continue;
    const x0 = Math.floor(m.a * c.sx + m.e),
      y0 = Math.floor(m.d * c.sy + m.f),
      x1 = Math.ceil(m.a * (c.sx + CHUNK) + m.e),
      y1 = Math.ceil(m.d * (c.sy + CHUNK) + m.f);
    ctx.drawImage(c.canvas, 0, 0, CHUNK, CHUNK, x0, y0, x1 - x0, y1 - y0);
  }
  ctx.setTransform(m);
  drawWater(ctx, v, anim.t);
  askShadows();
  drawShadows();
  earthAtNight(darkness());
  // only what stands in the city on show: a block, a boat, a lamp or a cart beyond it is not drawn
  const onShow = (d) => (d.cid !== undefined ? complexes[d.cid].shown : !d.rect || matAt((d.rect[0] + d.rect[2]) / 2, (d.rect[1] + d.rect[3]) / 2) !== -1);
  const visible = [...sprites, ...drawables(anim.t)].filter((d) => d.sx < v.x1 && d.sx + d.w > v.x0 && d.sy < v.y1 && d.sy + d.h > v.y0 && onShow(d));
  standing = visible.filter((d) => d.zs);
  onScreen = new Set(visible);
  castReflections(visible, v);
  castShadows(visible, v);
  // soft contact shadows under people and props, on the ground before anything stands on it
  ctx.fillStyle = `rgba(58,38,30,${0.28 - 0.1 * sunAt(hour()).strength})`;
  for (const d of visible)
    if (d.shadow) {
      const [x, y, w] = d.shadow;
      ctx.fillRect(x - (w >> 1), y - 1, w, 2);
      ctx.fillRect(x - (w >> 1) + 2, y + 1, w - 4, 1);
    }
  drawn = depthSort(visible);
  drawn.forEach((d, k) => ((d.k = k), draw(d)));
  drawAir(ctx, v, anim.t);
}
let drawn = [],
  spritesV = 0;
// What gives its own light (flames) is not darkened by the night: drawn again over the tint, less
// whatever stands in front of it, cut out by that thing's own pixels.
let glowCanvas = null;
// A street lamp's light, warm on the ground and the walls round it, but not through the house that
// stands in front of it: cut away by whatever is drawn in front of the lamp, by its own pixels.
function lampLight(dark) {
  const R = 18,
    W = 2 * R,
    H = 2 * R + 20;
  for (const d of drawn) {
    if (!d.light) continue;
    const [cx, cy] = d.light,
      x0 = cx - R,
      y0 = cy - R;
    // The light with what stands in front cut away is kept for each lamp, and made again only when the
    // houses change or every third of a second (people and boats pass in front): cutting it afresh each
    // frame, with the big sprites blitted over it, was the dearest thing at night.
    if (!d.lit || d.litV !== spritesV || anim.t - d.litT > 0.35 || d.litT > anim.t) {
      const c = (d.lit ||= new OffscreenCanvas(W, H)),
        g = c.getContext("2d");
      g.globalCompositeOperation = "source-over";
      g.clearRect(0, 0, W, H);
      // warm, not white: a dithered pool on the ground under the flame, a little warmth on the wall beside it, and the flame
      g.drawImage(lightPatch(R, R >> 1, "255,146,54", 0.42, 4), 0, R + 7 - (R >> 1));
      g.drawImage(lightPatch(7, 7, "255,168,70", 0.3, 3), R - 7, R - 7);
      g.fillStyle = "rgba(255,226,150,.9)";
      g.fillRect(R - 1, R - 1, 2, 3);
      g.globalCompositeOperation = "destination-out";
      for (const o of drawn) if (o.k > d.k && o.sx < x0 + W && o.sx + o.w > x0 && o.sy < y0 + H && o.sy + o.h > y0) blit(o, g, x0, y0);
      d.litV = spritesV;
      d.litT = anim.t;
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = dark;
    ctx.drawImage(d.lit, x0, y0);
    ctx.restore();
  }
}
// Cut out of g, a canvas laid over the screen from device pixel (x0, y0), whatever of the scene is drawn
// there (m: the scene's transform): for what lies on the ground, the line to where someone is going, to
// pass behind the houses in front of it. (Whatever covers a point of the ground in this view stands in
// front of it.)
function cutByScene(g, m, x0, y0, w, h) {
  const wx0 = (x0 - m.e) / m.a,
    wy0 = (y0 - m.f) / m.d,
    wx1 = wx0 + w / m.a,
    wy1 = wy0 + h / m.d;
  g.save();
  g.setTransform(m.a, 0, 0, m.d, m.e - x0, m.f - y0);
  g.globalCompositeOperation = "destination-out";
  g.imageSmoothingEnabled = false;
  for (const o of drawn) if (o.sx < wx1 && o.sx + o.w > wx0 && o.sy < wy1 && o.sy + o.h > wy0) blit(o, g);
  g.restore();
}
function glowing() {
  for (const d of drawn) {
    if (!d.glow) continue;
    if (!glowCanvas || glowCanvas.width < d.w || glowCanvas.height < d.h) glowCanvas = new OffscreenCanvas(Math.max(d.w, glowCanvas?.width || 0), Math.max(d.h, glowCanvas?.height || 0));
    const g = glowCanvas.getContext("2d");
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, glowCanvas.width, glowCanvas.height);
    g.drawImage(d.canvas, 0, 0);
    g.globalCompositeOperation = "destination-out";
    for (const o of drawn) {
      if (o.k <= d.k || o.sx >= d.sx + d.w || o.sx + o.w <= d.sx || o.sy >= d.sy + d.h || o.sy + o.h <= d.sy) continue;
      blit(o, g, d.sx, d.sy);
    }
    ctx.drawImage(glowCanvas, 0, 0, d.w, d.h, d.sx, d.sy, d.w, d.h);
  }
}
// Whether another house stands in front of one of these points of a house's (looked up in the other's own pixels): worked
// out once for each, and again only when the houses change. A few are worked out again each frame (at speed many are
// rebuilt at once): the rest keep what they had meanwhile.
let hidBudget = 0;
function hiddenAt(s, e, pts) {
  if (e.hidV === spritesV) return e.hid;
  if (hidBudget-- <= 0 && e.hid !== undefined) return e.hid;
  e.hidV = spritesV;
  e.hid = false;
  for (const o of sprites) {
    if (o === s || o.sx > s.sx + s.w || s.sx > o.sx + o.w || o.sy > s.sy + s.h || s.sy > o.sy + o.h || !inFront(o, s)) continue;
    const m = alphaOf(o);
    for (const [px, py] of pts) {
      const x = px - o.sx,
        y = py - o.sy;
      if (x >= 0 && y >= 0 && x < o.w && y < o.h && m[y * o.w + x] > 40) return (e.hid = true);
    }
  }
  return false;
}
function alphaOf(s) {
  if (s.alpha) return s.alpha;
  const c = new OffscreenCanvas(s.w, s.h),
    g = c.getContext("2d");
  g.drawImage(s.canvas, 0, 0);
  const d = g.getImageData(0, 0, s.w, s.h).data,
    a = new Uint8Array(s.w * s.h);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
  return (s.alpha = a);
}

// Whether any of these (what stands in front of a house) covers the point.
const coveredBy = (near, px, py) => near.some((o) => px >= o.sx && px < o.sx + o.w && py >= o.sy && py < o.sy + o.h && (o.boat || o.person || o.lots || inBox(o, px, py)));
// Lit windows at night. Which houses are lived in, and how, is light.js's (by house, floor and pane); this is the drawing.
// What does not change with the hour is worked out once for each sprite (`litOf`): the few windows that are ever lit, their
// tone, hours and the points that say whether something hides them. Each frame then looks only at those, so the hour moving
// on costs nothing and no sprite is drawn again. A pane is drawn from its own glass pixels, baked with the house (buildings.js),
// with the wall round it, so that nothing is lit that is not glass or plaster.
const TONE_COLOURS = [...TONES, ...LATE_TONES];
const DARK_PANE = "#3c1c08";
let litIds = 0;
// Five points of a pane, in map pixels, that must all be clear of any house in front: its corners and its middle.
function panePoints(x, y, g) {
  if (!g.length) return [[x, y]];
  const a = g.length - 3,
    mid = ((g.length / 3) >> 1) * 3; // the middle row
  return [[x + g[1], y + g[0]], [x + g[1] + g[2] - 1, y + g[0]], [x + g[a + 1], y + g[a]], [x + g[a + 1] + g[a + 2] - 1, y + g[a]], [x + g[mid + 1] + (g[mid + 2] >> 1), y + g[mid]]];
}
function litOf(s) {
  const y = year(),
    era = y < 1910 ? 0 : y < 1960 ? 1 : 2;
  if (s.lit?.era === era) return s.lit;
  const ws = s.windows,
    pi = s.paneInfo,
    extra = extraShare(y),
    list = [];
  for (let k = 0; k < ws.length; k += 2) {
    const n = k / 2,
      hsd = pi ? pi[n * 5] / 65535 : 0.5,
      z = pi ? pi[n * 5 + 1] : 20,
      face = pi ? pi[n * 5 + 2] : 0,
      u = pi ? pi[n * 5 + 3] / 255 : 0.5,
      busy = pi ? pi[n * 5 + 4] : 0;
    const r1 = hash(ws[k], ws[k + 1], 11),
      r2 = hash(ws[k], ws[k + 1], 12),
      r3 = hash(ws[k], ws[k + 1], 13),
      r4 = hash(ws[k], ws[k + 1], 14);
    const floor = floorOf(z);
    if (!(paneLit(houseMode(hsd, !!busy), hsd, { floor, u, r: r1 }) || r4 < extra)) continue;
    const runs = s.paneRuns?.[n];
    if (!runs) continue;
    const tone = era === 0 ? paneTone(hsd, floor) : era === 1 ? 3 : 4;
    // the style of the pane: a curtain over a half of it, the hot part in the lower half or in the middle
    const style = (r2 * 10 % 1 < 0.28 ? 1 : 0) | (r3 * 10 % 1 < 0.5 ? 2 : 0) | (r4 * 10 % 1 < 0.5 ? 4 : 0);
    list.push({ id: litIds++, n, k, runs, hrs: windowHours(r2, r3), tone, style, z, face, ground: z < 22 ? 1 : 0, busy, pts: panePoints(ws[k], ws[k + 1], runs[0]) });
  }
  const lamps = [];
  for (const l of s.lamps || []) {
    // (about half of the shops are open at all: the rest are shut up at dusk)
    if (hash(l.x, l.foot, 17) >= 0.55) continue;
    const a = hash(l.x, l.foot, 15),
      b = hash(l.x, l.foot, 16),
      lit = new Path2D(),
      n = l.cols.length / 3;
    for (let c = 0; c < l.cols.length; c += 3) lit.rect(l.cols[c], l.cols[c + 1], 1, l.cols[c + 2]);
    // a shop or a café keeps its lamp later than a house does
    lamps.push({ id: litIds++, l, lit, n, hrs: { early: false, on: 18.3 + a * 1.2, off: 24.5 + b * 2 }, pts: [[l.cols[0], l.cols[1]], [l.cols[(n >> 1) * 3], l.cols[(n >> 1) * 3 + 1] + (l.cols[(n >> 1) * 3 + 2] >> 1)], [l.cols[(n - 1) * 3], l.cols[(n - 1) * 3 + 1] + l.cols[(n - 1) * 3 + 2] - 1]] });
  }
  return (s.lit = { era, list, lamps });
}
// A pool of warm light for the ground, as a dithered ellipse made once for each size: `levels` steps of strength, the core
// tight, and the steps between them by the dither (iso.js's order, for the screen takes every other pixel from a zoom of one half).
const lightPatches = {};
function lightPatch(rx, ry, rgb, peak, levels = 4) {
  const key = `${rx},${ry},${rgb},${peak},${levels}`;
  if (lightPatches[key]) return lightPatches[key];
  const c = new OffscreenCanvas(rx * 2, ry * 2),
    g = c.getContext("2d");
  for (let py = 0; py < ry * 2; py++)
    for (let px = 0; px < rx * 2; px++) {
      const d = Math.hypot((px + 0.5 - rx) / rx, (py + 0.5 - ry) / ry);
      if (d >= 1) continue;
      const t = Math.pow(1 - d, 1.4) * levels,
        base = Math.floor(t),
        lvl = Math.min(levels, base + (t - base > (BAYER[(py & 3) * 4 + (px & 3)] + 0.5) / 16 ? 1 : 0));
      if (lvl <= 0) continue;
      g.fillStyle = `rgba(${rgb},${(peak * lvl) / levels})`;
      g.fillRect(px, py, 1, 1);
    }
  return (lightPatches[key] = c);
}
const WARM = "240,138,52";
// The light the houses lay on the street, and the moon on the square: one picture the size of the screen, drawn on the bare
// ground only (it is made with whatever stands there cut out of it, houses, props and all, like the lamps' light) and laid
// over the night's tint, which would otherwise take the warmth out. Made again when the houses change, when the set of lit
// doors changes, and a moment after the camera stops; while it moves the old picture is shifted along with it.
let groundLayer = null;
const groundView = { e: 0, f: 0, a: 0, t: 0 };
// The sprites in view that have any window or shop ever lit, with what is lit of them: worked out once for each frame, for
// the ground light and the windows both.
let litView = { no: -1, list: [] };
function litSprites(v) {
  if (litView.no === frameNo) return litView.list;
  const list = [];
  for (const s of sprites) {
    if (!s.windows || !complexes[s.cid].shown || s.sx > v.x1 || s.sx + s.w < v.x0 || s.sy > v.y1 || s.sy + s.h < v.y0) continue;
    const L = litOf(s);
    if (L.list.length || L.lamps.length) list.push([s, L]);
  }
  litView = { no: frameNo, list };
  return list;
}
function groundLight(v) {
  const h = hour(),
    dark = darkness(h);
  if (dark < 0.05 && (h > 6.4 && h < 18.4)) return;
  const m = ctx.getTransform(),
    amb = 0.72 + 0.28 * dark;
  const lit = [];
  let sig = dark > 0.5 ? 1 : 0;
  for (const [s, L] of litSprites(v)) {
    for (const e of L.list) if (e.ground && litNow(e.hrs, h) >= 0.5) (sig = (Math.imul(sig, 31) + e.id) | 0), lit.push([s, e, 0]);
    for (const e of L.lamps) if (litNow(e.hrs, h) >= 0.5) (sig = (Math.imul(sig, 31) + e.id) | 0), lit.push([s, e, 1]);
  }
  // nothing to show: the moon is off and nothing is lit
  if (!lit.length && dark <= 0.5) return;
  const now = performance.now();
  if (m.e !== groundView.e || m.f !== groundView.f || m.a !== groundView.a) (groundView.e = m.e), (groundView.f = m.f), (groundView.a = m.a), (groundView.t = now);
  const moving = now - groundView.t < 130;
  let L = groundLayer;
  const sized = L && L.w === canvas.width && L.h === canvas.height;
  // While the camera moves or the zoom glides, the old picture is carried along (moved and scaled with the view, for it is of the
  // ground, which moves with it), and made again once, where the view settles. The houses or the lit doors changing makes it
  // again at most every third of a second. (spritesV and the lit set between them cover every change that matters.)
  if (!sized || (!moving && (L.a !== m.a || L.e !== m.e || L.f !== m.f || ((L.v !== spritesV || L.sig !== sig) && now - L.at > 300)))) L = groundLayer = buildGround(m, lit, sig, dark, now);
  const r = m.a / L.a;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = amb;
  ctx.imageSmoothingEnabled = false; // (carried through a glide by its nearest pixels, as the ground under it is)
  if (r === 1) ctx.drawImage(L.c, Math.round(m.e - L.e), Math.round(m.f - L.f));
  else ctx.drawImage(L.c, 0, 0, L.w, L.h, Math.round(m.e - L.e * r), Math.round(m.f - L.f * r), Math.round(L.w * r), Math.round(L.h * r));
  ctx.restore();
}
let groundCanvas = null;
// The moon on the square: an even, faint wash over the whole paved square, a little less to one side, its rim dithered; made
// once, as a picture of the square at the map's own pixels. (The houses' bases cut it where they stand.)
const SQUARE = [60, 4, 92, 35];
// (On the trodden earth of 1765 it is no light but a shadow: the bare sand keeps its pale albedo under the night's tint and
// would be the brightest thing on the screen, so the moon takes it down below the lit fronts, cooler. That one is
// multiplied into the ground itself, before anyone stands on it (earthAtNight), so the people on the square keep their
// colour. The calçada keeps the wash.)
const moonWash = {};
function moonPicture(earth) {
  if (moonWash[earth]) return moonWash[earth];
  const [x0, y0, x1, y1] = SQUARE,
    sx0 = Math.floor(TW * (x0 + y0)),
    sx1 = Math.ceil(TW * (x1 + y1)),
    sy0 = Math.floor(TH * (x0 - y1)),
    sy1 = Math.ceil(TH * (x1 - y0));
  const c = new OffscreenCanvas(sx1 - sx0, sy1 - sy0),
    g = c.getContext("2d"),
    img = g.createImageData(c.width, c.height);
  for (let j = 0; j < c.height; j++)
    for (let i = 0; i < c.width; i++) {
      const A = (sx0 + i + 0.5) / TW,
        B = (sy0 + j + 0.5) / TH,
        x = (A + B) / 2,
        y = (A - B) / 2;
      if (x < x0 || x >= x1 || y < y0 || y >= y1 || matAt(x, y) === M.WATER) continue;
      // the rim, a tile and a half deep, thins by the dither; the rest is one level, falling a third from the west side to the east
      const edge = Math.min(x - x0, x1 - x, y - y0, y1 - y),
        keep = edge >= 1.5 || edge / 1.5 > (BAYER[(j & 3) * 4 + (i & 3)] + 0.5) / 16;
      if (!keep) continue;
      const a = (earth ? 1 : 0.09) * (1 - 0.3 * ((x - x0) / (x1 - x0)));
      const n = (j * c.width + i) * 4;
      img.data[n] = earth ? 196 : 170;
      img.data[n + 1] = earth ? 200 : 185;
      img.data[n + 2] = earth ? 226 : 235;
      img.data[n + 3] = Math.round(a * 255);
    }
  g.putImageData(img, 0, 0);
  return (moonWash[earth] = { c, x: sx0, y: sy0 });
}
function earthAtNight(dark) {
  const k = Math.min(1, Math.max(0, (dark - 0.3) / 0.5));
  if (!k || paving.praca !== "earth") return;
  const mw = moonPicture(true);
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = k;
  ctx.drawImage(mw.c, mw.x, mw.y);
  ctx.restore();
}
function buildGround(m, lit, sig, dark, now) {
  const t0 = performance.now();
  const c = (groundCanvas ||= new OffscreenCanvas(canvas.width, canvas.height));
  if (c.width !== canvas.width || c.height !== canvas.height) (c.width = canvas.width), (c.height = canvas.height);
  const g = c.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = false;
  g.setTransform(m);
  if (dark > 0.5 && paving.praca !== "earth") {
    const mw = moonPicture(false);
    g.drawImage(mw.c, mw.x, mw.y);
  }
  for (const [s, e, shop] of lit) {
    if (e.free === undefined) {
      // where it falls, found once: not on water (what stands there never changes)
      const ws = s.windows,
        foot = shop ? [e.l.x, e.l.foot, e.l.face] : [ws[e.k] + 0.5, ws[e.k + 1] + 0.5 + e.z, e.face];
      e.cx = Math.round(foot[0] + (foot[2] ? 1 : -1) * TW * 0.6);
      e.cy = Math.round(foot[1] + TH * 0.6);
      const A = e.cx / TW,
        B = e.cy / TH,
        mt = matAt((A + B) / 2, (A - B) / 2);
      e.free = mt !== M.WATER && mt !== -1;
    }
    if (!e.free) continue;
    // (a shop's pool is as wide as its front is, so as not to turn a corner)
    const rx = shop ? Math.min(18, 8 + e.n) : 11,
      ry = rx >> 1;
    g.drawImage(lightPatch(rx, ry, WARM, shop ? 0.55 : 0.34, 4), e.cx - rx, e.cy - ry);
  }
  // whatever stands on the ground takes its light off it (people are left, for they walk)
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "destination-out";
  g.setTransform(m);
  const wx0 = -m.e / m.a,
    wy0 = -m.f / m.d,
    wx1 = wx0 + canvas.width / m.a,
    wy1 = wy0 + canvas.height / m.d;
  for (const o of drawn) if (!o.person && o.sx < wx1 && o.sx + o.w > wx0 && o.sy < wy1 && o.sy + o.h > wy0) blit(o, g);
  g.restore();
  window.groundMs = Math.round((performance.now() - t0) * 10) / 10; // (what the last making took, for the cost)
  return { c, a: m.a, d: m.d, e: m.e, f: m.f, v: spritesV, sig, w: canvas.width, h: canvas.height, at: now };
}
// The shapes of one pane, added to the paths of its tone from its own pixels: the spill on the wall round it, the pane, its
// hotter part, the glazing bars across it, and a curtain over a half. (Below a zoom of one the pane grows by a pixel of
// the wall a side, with a warm ring wider than before, for from there the screen takes every other pixel.)
function paneShapes() {
  const o = { dark: new Path2D(), curtain: new Path2D(), tones: [] };
  for (let t = 0; t < TONE_COLOURS.length; t++) o.tones.push({ ring: new Path2D(), below: new Path2D(), below2: new Path2D(), grow: new Path2D(), pane: new Path2D(), hot: new Path2D() });
  return o;
}
const addRuns = (path, r, x, y) => {
  for (let i = 0; i < r.length; i += 3) path.rect(x + r[i + 1], y + r[i], r[i + 2], 1);
};
function addPane(P, s, e, low) {
  const ws = s.windows,
    x = ws[e.k],
    y = ws[e.k + 1],
    [g, ring, b1, b2] = e.runs,
    ph = s.paneSizes[e.k + 1],
    pw = s.paneSizes[e.k];
  const T = P.tones[e.tone];
  addRuns(T.ring, ring, x, y);
  addRuns(T.below, b1, x, y);
  addRuns(T.below2, b2, x, y);
  if (low) (addRuns(T.grow, ring, x, y), addRuns(T.grow, b1, x, y));
  addRuns(T.pane, g, x, y);
  for (let i = 0; i < g.length; i += 3) {
    const dy = g[i],
      dx = g[i + 1],
      len = g[i + 2];
    if (e.style & 2 && ph >= 4 ? dy >= ph >> 1 : dy >= 1 && dy <= ph - 2 && len > 2) T.hot.rect(x + dx + (e.style & 2 && ph >= 4 ? 0 : 1), y + dy, e.style & 2 && ph >= 4 ? len : len - 2, 1); // a bright lower half, or a hotter middle
    if (ph >= 5 && dy === (ph >> 1) - 1) P.dark.rect(x + dx, y + dy, len, 1); // the bars
    if (pw >= 4 && len >= 4) P.dark.rect(x + dx + (len >> 1), y + dy, 1, 1);
    if (e.style & 1 && len >= 2) P.curtain.rect(x + dx + (e.style & 4 ? len - (len >> 1) : 0), y + dy, len >> 1, 1); // a curtain, on one side
  }
}
function fillShapes(P, a, low) {
  P.tones.forEach((T, t) => {
    ctx.fillStyle = TONE_COLOURS[t].wall;
    ctx.globalAlpha = a * (low ? 0.4 : 0.28);
    ctx.fill(T.ring);
    ctx.globalAlpha = a * (low ? 0.42 : 0.3);
    ctx.fill(T.below);
    ctx.globalAlpha = a * (low ? 0.3 : 0.2);
    ctx.fill(T.below2);
    ctx.fillStyle = TONE_COLOURS[t].pane;
    if (low) (ctx.globalAlpha = a * 0.7), ctx.fill(T.grow);
    ctx.globalAlpha = a;
    ctx.fill(T.pane);
    ctx.fillStyle = TONE_COLOURS[t].hot;
    ctx.fill(T.hot);
  });
  ctx.fillStyle = DARK_PANE;
  ctx.globalAlpha = a * 0.5;
  ctx.fill(P.dark);
  ctx.globalAlpha = a * 0.6;
  ctx.fill(P.curtain);
}
function windowLights(v) {
  const h = hour();
  // by day none is lit (the last go out at dawn); at the end of the afternoon the first come on
  if (h > 6.4 && h < 18.4) return;
  // against the light of the sky they would be stickers: dimmer at sunset, whole at night
  const amb = 0.72 + 0.28 * darkness(h),
    low = v.s < 1;
  hidBudget = 3;
  const P = paneShapes(),
    ramps = [null, null, null, null];
  let any = false;
  // what stands in front of a house and is not a house (people, boats, carts, stalls) hides its windows too
  const before = drawn.filter((o) => o.cid === undefined);
  for (const [s, L] of litSprites(v)) {
    // (only what stands in front of this house and overlaps it is looked at for each pane)
    const near = before.filter((o) => o.k > s.k && o.sx < s.sx + s.w && o.sx + o.w > s.sx && o.sy < s.sy + s.h && o.sy + o.h > s.sy);
    // (a house still rising out of the ground shows only the windows already risen)
    const risen = s.reveal !== undefined ? s.sy + Math.round(s.h * (1 - Math.min(1, (time - s.reveal) / 2))) : -Infinity;
    for (const e of L.list) {
      const lv = litNow(e.hrs, h);
      if (lv <= 0 || s.windows[e.k + 1] < risen || hiddenAt(s, e, e.pts)) continue;
      // (what stands in front of any of the pane's five points covers it)
      if (near.length && e.pts.some(([px, py]) => coveredBy(near, px, py))) continue;
      if (lv < 1) {
        // (windows on their way up or down are put in four steps, a set of shapes for each: not one for each window)
        const b = Math.min(3, Math.floor(lv * 4));
        addPane((ramps[b] ||= paneShapes()), s, e, low);
      } else addPane(P, s, e, low), (any = true);
    }
    for (const e of L.lamps) {
      const lv = litNow(e.hrs, h);
      if (lv <= 0 || hiddenAt(s, e, e.pts)) continue;
      // the lit room itself, warmer than the night's tint left it (more so from afar, where shops and cafes are what reads)
      ctx.globalAlpha = (low ? 0.4 : 0.26) * Math.min(1, lv) * amb;
      ctx.fillStyle = "#ff9d3c";
      ctx.globalCompositeOperation = "lighter";
      ctx.fill(e.lit);
      ctx.globalCompositeOperation = "source-over";
    }
  }
  if (any) fillShapes(P, amb, low);
  ramps.forEach((R, b) => R && fillShapes(R, amb * (b + 0.5) / 4, low));
  ctx.globalAlpha = 1;
}

// Warmth that is not the sun's, at night: a boat's stern light, a streak on the water under her, and a
// soft pool of lantern light round whoever is out. (Pools are for those on the screen, from a zoom of
// one up, and always for the one followed; the pool is one picture, drawn once for each.)
let glowPool = null;
// Whether someone's pool of light may be laid: not when a building stands in front of the person or of
// the pool's near edge (it would light the wall or roof of that house), and not within a tile of water.
function poolFits(d, walls) {
  const [fx, fy] = d.shadow,
    p = d.person;
  for (const [dx, dy] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) if (matAt(p.x + dx, p.y + dy) === M.WATER) return false;
  for (const o of walls) {
    if (o.k < d.k) continue;
    for (const [px, py] of [[fx, fy], [fx, fy - 10], [fx, fy + 6], [fx - 14, fy], [fx + 14, fy]])
      if (px >= o.sx && px < o.sx + o.w && py >= o.sy && py < o.sy + o.h && inBox(o, px, py)) return false;
  }
  return true;
}
function nightLights(v, dark) {
  if (dark < 0.3) return;
  const a = Math.min(1, (dark - 0.3) * 2);
  const walls = v.s >= 1 ? drawn.filter((o) => o.cid !== undefined) : [];
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const d of drawn) {
    if (d.boat && d.foot && d.boat.state !== "away") {
      const [fx, fy] = d.foot;
      ctx.globalAlpha = a * (0.85 + 0.15 * Math.sin(anim.t * 3 + fx));
      ctx.fillStyle = "#f0b860";
      ctx.fillRect(fx, fy + 1, 1, 8);
      ctx.globalAlpha *= 0.5;
      ctx.fillRect(fx - 1, fy + 3, 3, 4);
    } else if (d.person && d.shadow && (v.s >= 1 || d.person === selected) && poolFits(d, walls)) {
      if (!glowPool) {
        // warm and subtle: a dithered pool, its core faint
        glowPool = lightPatch(20, 11, "255,150,60", 0.24, 3);
      }
      // (a little different for each person, and fainter in a crowd at the closer zooms)
      ctx.globalAlpha = a * (0.55 + 0.35 * ((d.person.id ?? d.sx) % 5) / 4) * (v.s >= 2 ? 1 : 0.8);
      ctx.drawImage(glowPool, d.shadow[0] - 22, d.shadow[1] - 12);
    }
  }
  ctx.restore();
}

// Whether a prop's own picture covers a point (its pixels, not just its box).
function inBox(o, x, y) {
  if (!(o.canvas instanceof HTMLImageElement || o.canvas instanceof OffscreenCanvas || o.canvas instanceof ImageBitmap) || o.src !== undefined) return true;
  const m = alphaOf(o);
  const px = o.flip ? o.w - 1 - (x - o.sx) : x - o.sx;
  return m[(y - o.sy) * o.w + px] > 40;
}
// The light of the hour: the whole view tinted rose at sunrise, gold and orange in the evening, a deep blue
// at night.
function night() {
  // a city with electric light is never quite dark
  const [r, g, b] = skyTint(hour(), year() >= 1960 ? 0.82 : year() >= 1905 ? 0.9 : 1);
  if (r + g + b === 765) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

function draw(d) {
  // a building drawn anew rises from the ground over two seconds
  if (d.reveal !== undefined) {
    const f = Math.min(1, (time - d.reveal) / 2);
    if (f >= 1) d.reveal = undefined;
    else {
      const top = Math.round(d.h * (1 - f));
      if (d.h - top > 0) ctx.drawImage(d.canvas, 0, top, d.w, d.h - top, d.sx, d.sy + top, d.w, d.h - top);
      return;
    }
  }
  // something new fades in rather than popping up
  let a = 1;
  if (d.born !== undefined) {
    const f = (anim.t - d.born) / 0.5;
    if (f >= 1) d.born = undefined;
    else a = Math.max(0, f);
  }
  // a boat coming round: the old view gives way to the new
  // (what stands on both sides of the change, as a block's washing, keeps the alpha it had before the mix: it does not dip)
  const kept = a;
  if (d.prev && d.mix < 1) {
    ctx.globalAlpha = a * (1 - d.mix);
    blit(d.prev);
    a *= d.mix;
  }
  if (a < 1) ctx.globalAlpha = a;
  blit(d);
  ctx.globalAlpha = 1;
  if (d.overId !== undefined) shadeOverSprite(d);
  else if (d.shadow && d.h < 60) shadeSmall(d);
  d.after?.(ctx, anim.t);
  if (d.cid !== undefined && d.reveal === undefined) {
    for (const k of siteKitsOf(d)) draw(k); // (the builders' kit at a house's door, with the house)
    // the washing in its courtyards, as faded in as its block is (or it would show whole over a block coming in)
    const wa = d.prev?.cid === d.cid ? kept : a;
    for (const k of washOf(d, anim.t)) {
      if (wa < 1) ctx.globalAlpha = wa;
      blit(k);
      ctx.globalAlpha = 1;
      shadeWash(d, k, wa);
    }
  }
}
// Someone or something small standing in the shade of a building is in the shade too: its own picture, darkened
// (made once for each, kept), laid over it as far as the shade at its foot goes.
const darkCopies = new WeakMap();
function darkCopy(c) {
  let dark = darkCopies.get(c);
  if (!dark) {
    dark = new OffscreenCanvas(c.width, c.height);
    const g = dark.getContext("2d");
    g.drawImage(c, 0, 0);
    g.globalCompositeOperation = "multiply";
    g.fillStyle = "rgb(150,152,178)";
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = "destination-in"; // (only where it has pixels of its own)
    g.drawImage(c, 0, 0);
    darkCopies.set(c, dark);
  }
  return dark;
}
function shadeSmall(d) {
  const { strength } = sunAt(hour());
  if (!strength) return;
  const shade = shadeAtScreen(d.shadow[0], d.shadow[1]) * strength;
  if (shade < 0.08) return;
  ctx.globalAlpha = shade * 0.8; // (about four fifths of the ground's: people stay legible in it)
  blit({ ...d, canvas: darkCopy(d.canvas) });
  ctx.globalAlpha = 1;
}
// The washing over a courtyard, 32 px up, in its block's shade or out of it: the sun looked for from the middle of its line over the
// heights of its own block, whose houses round the courtyard are what may stand in the way. (The floor under it is in their shade
// far more often than it is.) Worked out again as the hour moves.
function shadeWash(d, k, a = 1) {
  const h = hour(),
    sun = sunAt(h);
  if (!sun.strength) return;
  if (!k.lit || Math.abs(k.lit.h - h) > 0.02) k.lit = { h, s: sunBlocked(heightOf.get(d.cid), k.at, sun) };
  if (k.lit.s < 0.08) return;
  ctx.globalAlpha = k.lit.s * sun.strength * 0.8 * a;
  blit({ ...k, canvas: darkCopy(k.canvas) });
  ctx.globalAlpha = 1;
}
function sunBlocked(g, [x, y, z], sun) {
  if (!g) return 0;
  let hits = 0;
  for (const a of [0, 0.06, -0.06]) {
    const dx = sun.dx * Math.cos(a) - sun.dy * Math.sin(a),
      dy = sun.dx * Math.sin(a) + sun.dy * Math.cos(a);
    for (let t = 0.125; t < 14; t += 0.125) {
      const i = Math.floor((x + dx * t - W.x0) * SHADE_R) - g.i0,
        j = Math.floor((y + dy * t - W.y0) * SHADE_R) - g.j0;
      if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) break; // (out of the block: nothing of it in the way)
      if (g.data[j * g.nx + i] > z + t * sun.rise) {
        hits++;
        break;
      }
    }
  }
  return hits / 3;
}
function blit(d, c = ctx, ox = 0, oy = 0) {
  const src = d.src ?? 0,
    sw = d.src === undefined ? d.canvas.width : d.w,
    h = Math.min(d.h, d.clipH ?? d.h); // (a hull going into the water: what is below it is not seen)
  if (h <= 0) return;
  if (!d.flip) return c.drawImage(d.canvas, src, 0, sw, h, d.sx - ox, d.sy - oy, d.w, h);
  c.save();
  c.translate(d.sx - ox + d.w, d.sy - oy);
  c.scale(-1, 1);
  c.drawImage(d.canvas, src, 0, sw, h, 0, 0, d.w, h);
  c.restore();
}

// The camera keeps over the city on show, with a little room round it.
function clampCam() {
  const m = 260;
  cam.x = Math.max(CITY.x0 - m, Math.min(CITY.x1 + m, cam.x));
  cam.y = Math.max(CITY.y0 - m, Math.min(CITY.y1 + m, cam.y));
}

// ---- the governor's plan ----
// What the edict decides besides the day's orders: a public work, a campaign over a part of the city.
// Each is checked again against the city as it is now.
function applyPlan(d) {
  if (d.works) {
    const w = possibleWorks(city).find((q) => q.kind === d.works.kind && q.district === d.works.district);
    if (w) startWork(w.kind, w.district, w.at);
  }
  if (d.campaign && !city.campaign && opened.has(d.campaign.district)) startCampaign(d.campaign);
}

// ---- following what happens, in fast forward ----
// Whatever the run brings (a governor's decision, a district coming into view, a work finished) points
// the camera at itself; in fast forward the camera goes there and the caption says what it is.
// The market under the arcades at once, as if the people had voted for it (for a demonstration).
function marketUnderArcades(quiet) {
  if (venue.kind !== "stalls") return;
  const w = makeWork("arcadeMarket", "terreiro", [82.5, 34.6]);
  for (const s of city.sites.filter((q) => q.job === "arcadeMarket" && !q.done)) s.done = true;
  finishWork(w, true);
  (city.worksDone ||= []).includes(w.id) || city.worksDone.push(w.id);
  if (!quiet) {
    const text = T("ev.toArcades");
    note(city, "workDone", text, { at: [82.5, 33] });
    focusOn(82.5, 30, 2, text);
  }
}
function focusOn(x, y, z, caption) {
  TL.focus = { x, y, z, at: time };
  if (caption) (TL.caption = caption), (TL.captionAt = time);
}
function followFocus(real) {
  if (!TL.auto) return;
  const f = TL.focus;
  // nothing new for a while: back out to the whole city on show
  const far = !f || time - f.at > 14;
  const tz = far ? (fitCity(), ZOOMS[0]) : f.z;
  const [tx, ty] = far ? cityCentre(tz) : toScreen(f.x, f.y);
  const k = Math.min(1, real * 1.2);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.tz = tz;
  cam.anchor = null;
}
// The month, what the run has done so far, the latest event, and the controls.
const tlBox = document.createElement("div");
tlBox.id = "tl";
tlBox.hidden = true;
tlBox.innerHTML = `<div class="yr"></div><div class="stats"></div><div class="cap"></div><div class="ctl"><button data-a="16">16×</button><button data-a="32">32×</button><button data-a="64">64×</button><button data-a="cam" class="on">${T("ui.tl.camera")}</button><button data-a="stop">${T("ui.tl.stop")}</button></div>`;
document.body.append(tlBox);
tlBox.addEventListener("click", (e) => {
  const a = e.target.closest("button")?.dataset.a;
  if (a === "cam") TL.auto = !TL.auto;
  if (a === "stop") stopFast();
  if (["16", "32", "64"].includes(a)) TL.speed = Number(a);
  showTimelapse();
});
function showTimelapse() {
  const btn = document.querySelector("#timelapse");
  if (btn) btn.textContent = TL.on ? T("ui.tl.stop") : T("ui.tl.start");
  if (!TL.on || !city) return;
  tlBox.querySelector(".yr").textContent = `${T("ui.month." + Math.floor((4 + clock.t / DAY) % 12))} ${Math.floor(year())}`;
  tlBox.querySelector(".stats").textContent = [T("ui.tl.days", { n: Math.floor(clock.t / DAY) + 1 }), T("ui.tl.built", { n: city.built }), T("ui.tl.works", { n: (city.worksDone || []).length })].join(" · ");
  const cap = tlBox.querySelector(".cap");
  cap.textContent = TL.caption;
  cap.style.opacity = time - TL.captionAt < 8 ? 1 : 0.35;
  tlBox.querySelector('[data-a="cam"]').classList.toggle("on", TL.auto);
  for (const k of ["16", "32", "64"]) tlBox.querySelector(`[data-a="${k}"]`).classList.toggle("on", TL.speed === Number(k));
}
function startFast() {
  TL.on = true;
  TL.auto = true;
  era.timelapse = true;
  clock.paused = false;
  tlBox.hidden = false;
  showTimelapse();
}
function stopFast() {
  // life goes on from here at the usual pace
  TL.on = false;
  era.timelapse = false;
  tlBox.hidden = true;
  showTimelapse();
}
// A new run: the city of May 1765 again, with a new seed.
function newRun() {
  hooks?.beforeJump?.();
  clearSave();
  const u = new URL(location.href);
  for (const k of ["seed", "at", "z", "speed"]) u.searchParams.delete(k);
  u.searchParams.set("reset", "");
  location.href = u.href;
}

// One pointer drags the map; other buttons and extra fingers are ignored. A click without a drag picks a person.
let drag = null,
  following = false;
canvas.addEventListener("pointerdown", (e) => {
  if (drag || e.button !== 0) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
  if (!drag.moved) (drag.moved = true), (following = false), (TL.auto = false); // taking the camera off the tour
  cam.x = drag.cx - (e.clientX - drag.x) / cam.zf;
  cam.y = drag.cy - (e.clientY - drag.y) / cam.zf;
  clampCam();
});
const endDrag = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved && cam.zf >= FAR_Z) {
    const v = view();
    const p = personAt((e.clientX * devicePixelRatio - v.ox) / v.s, (e.clientY * devicePixelRatio - v.oy) / v.s);
    select(p);
    following = !!p;
    updateLedger(selected);
  }
  drag = null;
};

canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
let wheel = 0;
function zoomTo(next, mx = 0, my = 0) {
  next = Math.max(0, Math.min(ZOOMS.length - 1, next));
  TL.auto = false;
  cam.z = next;
  cam.tz = ZOOMS[next];
  // the whole city: to its middle, fitted to the window as it is now; otherwise keep the point under the
  // cursor where it is
  if (next === 0) fitCity(), (cam.tz = ZOOMS[0]), ([cam.x, cam.y] = cityCentre(cam.tz)), (cam.anchor = null), (following = false);
  else cam.anchor = [mx, my];
}
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    wheel += e.deltaY;
    if (Math.abs(wheel) < 60) return;
    zoomTo(cam.z + (wheel < 0 ? 1 : -1), e.clientX - innerWidth / 2, e.clientY - innerHeight / 2);
    wheel = 0;
    if (drag) Object.assign(drag, { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }); // keep a running drag in step with the new zoom
  },
  { passive: false },
);
addEventListener("keydown", (e) => {
  if (e.target.closest?.("input,textarea,select")) return;
  const step = 120 / cam.zf;
  const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (d) (cam.x += d[0]), (cam.y += d[1]), clampCam(), (TL.auto = false);
  if (e.key === "+" || e.key === "=") zoomTo(cam.z + 1);
  if (e.key === "-") zoomTo(cam.z - 1);
  if (e.key === "Escape") select(null), (following = false);
  if (e.key === "f" && selected) following = true;
  if (e.key === "t" || e.key === "T") TL.on ? stopFast() : startFast();
  if (e.key === "n" || e.key === "N") followSomeone();
});
// The opening: from over the river to the square, someone worth following, the crier at the board with the
// first edict and someone again after him. Anything the watcher does (a click, the wheel, a key) ends it.
function startOpening() {
  const to = [cam.x, cam.y];
  const o = opening({
    from: [to[0] - 330, to[1] + 260],
    to,
    crier: () => {
      const c = people.find((p) => p.role === "crier" && p.stage === 1 && !p.inside);
      if (!c) return null;
      const [x, y] = toScreen(c.x, c.y);
      return { at: [x + (!document.querySelector("#ledger")?.hidden && innerWidth > 760 ? 196 / cam.zf : 0), y - 10] };
    },
    look: ([x, y], exact) => {
      // (the person followed is let go: the board is what is worth seeing now)
      if (!exact && selected) select(null), (following = false), updateLedger(null);
      if (!exact && cam.z < 4) (cam.z = 4), (cam.tz = ZOOMS[4]);
      const k = exact ? 1 : Math.min(1, realNow * 2);
      cam.x += (x - cam.x) * k;
      cam.y += (y - cam.y) * k;
      clampCam();
    },
    follow: () => followSomeone(),
  });
  for (const ev of ["pointerdown", "wheel", "keydown"]) addEventListener(ev, o.stop, { capture: true, once: true });
  return o;
}
// Someone worth following (who has just changed their mind, is acting on what they were told, is caught up
// in what is happening), for a watcher who does not know whom to click: the camera goes to them.
function followSomeone() {
  const r = city && interesting();
  if (!r) return;
  [cam.x, cam.y] = toScreen(r.p.x, r.p.y);
  if (cam.z < 4) (cam.z = 4), (cam.tz = ZOOMS[4]);
  TL.auto = false;
  clampCam();
  select(r.p);
  following = true;
  picked(r.p.id, r.why);
  updateLedger(selected);
}
addEventListener("resize", resize);

// The zoom: a step in, a step out, and the whole city (the keys + and - step through every level).
const zoomBar = document.createElement("div");
zoomBar.id = "zoom";
zoomBar.innerHTML = `<button data-step="1" title="${T("ui.zoomIn")}">+</button><button data-step="-1" title="${T("ui.zoomOut")}">−</button><button data-z="0" title="${T("ui.zoomAllTip")}">${T("ui.zoomAll")}</button>`;
zoomBar.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  zoomTo(b.dataset.step ? cam.z + Number(b.dataset.step) : Number(b.dataset.z));
});
document.body.append(zoomBar);
let shownZoom = -1;
function showZoom() {
  // the level the view is at (on the time-lapse's tour, whichever is nearest)
  let z = 0;
  ZOOMS.forEach((v, i) => Math.abs(Math.log(v / cam.tz)) < Math.abs(Math.log(ZOOMS[z] / cam.tz)) && (z = i));
  if (shownZoom === z) return;
  shownZoom = z;
  if (TL.auto) cam.z = z;
  for (const b of zoomBar.querySelectorAll("[data-z]")) b.classList.toggle("on", Number(b.dataset.z) === z);
}

resize();
clampCam();
requestAnimationFrame(() =>
  setTimeout(async () => {
    try {
      loading(T("ui.load.city"), 0.02);
      // the saved run, or a new one in May 1765
      const resume = params.has("reset") ? (clearSave(), null) : loadSave();
      const sites = makeSites();
      if (resume) {
        restoreSites(sites, resume.sites, resume.looks, resume.states, resume.aged);
        Object.assign(clock, resume.clock);
        if ([1, 2, 4, 8].includes(speed)) clock.speed = speed; // (?speed= over the speed it was saved at)
      }
      buildShore();
      loading(T("ui.load.buildings"), 0.05);
      await Promise.all([
        buildCity((f, all) => {
          loading(T("ui.load.buildings"), 0.05 + f * 0.8);
          document.querySelector("#ldthin").style.width = `${Math.round(f * 100)}%`;
          if (all) setTimeout(() => (bar.querySelector(".thin").style.opacity = 0), 600), (overviewDirty = true);
        }),
        loadSprites(),
      ]);
      loading(T("ui.load.people"), 0.9);
      city = createCity(sites);
      if (resume) {
        Object.assign(city, resume.city);
        if (resume.decree) city.decree = { ...resume.decree, governor: governorFor(resume.decree.year), posted: true };
      }
      window.city = city;
      window.people = people;
      window.clock = clock;
      hooks = {
        onLot: (site) => rebuild(site.ci, !site.b), // (a house being built goes up stage by stage instead)
        onBuild: (ci) => rebuild(ci),
        saved: resume?.people,
        count: 170,
        onGround: (rect) => staleGround(rect),
        focus: focusOn,
        onWork: (s) => finishWork(s),
        onRenovate: (s) => moveOut(s), // its people move out for the works
        onMarket: () => marketMoved(),
        onArcades: () => marketToArcades(),
        onYard: () => moreShipwrights(),
        onMonth: () => migrate(),
      };
      initLife(city, hooks);
      for (const b of buildings) if (b.opened && b.state !== "plan") openPlot(b, true); // plots opened before today
      for (const s of sites) if (s.state === "renovate") scaffold(s);
      let jumping = false;
      const keep = () => !jumping && !TL.on && writeSave({ clock, city, people, era });
      setInterval(keep, 20000);
      addEventListener("pagehide", keep);
      hooks.beforeJump = () => (jumping = true);
      // the works this run has built, and those under way, as they were left
      for (const k of city.worksDone || []) {
        const [kind, district, xy] = k.split(":");
        finishWork(makeWork(kind, district, xy.split(",").map(Number)), true);
      }
      for (const [kind, district, x, y, phase, got, work] of resume?.works || []) {
        const s = startWork(kind, district, [x, y], true);
        if (s) Object.assign(s, { phase, got, work }), workPhase(s);
      }
      // ?market=arcades: the market under the arcades from the start, without waiting for a vote
      if (new URLSearchParams(location.search).get("market") === "arcades") marketUnderArcades(true);
      initGovernor(city, people, (d) => {
        proclaim(d);
        applyPlan(d);
        // in Pombal's years the minister sometimes comes out to see for himself
        if (["oeiras", "pombal"].includes(d.governor?.id) && (d.id === 1 || Math.random() < 0.35)) setTimeout(() => inspection(d), 4000);
      });
      initCouncil(city, {
        people: () => people,
        focus: focusOn,
        onSession,
        ballots,
        onVoted: voted,
        onVeto: vetoed,
        askGovernor: soon,
        // (a district's houses done up is a campaign, waiting its turn after any under way)
        build: (w) => (w.kind.startsWith("renew") ? requestCampaign({ kind: "renovate", district: w.district, look: { renewPaint: "paint", renewTiles: "tiles", renewStorey: "storey" }[w.kind] }) : startWork(w.kind, w.district, w.at)),
        room: () => room(),
      });
      initLedger(city, people, {
        follow: (id) => {
          const p = id && people.find((q) => q.id === id);
          select(p || null);
          following = !!p;
        },
        beforeJump: () => hooks.beforeJump(),
        toArcades: () => marketUnderArcades(false),
        governorKey: () => retryGovernor(),
        timelapse: () => (TL.on ? stopFast() : startFast()),
        pick: () => followSomeone(),
        newRun,
        flyTo: (x, y, who) => {
          [cam.x, cam.y] = toScreen(x, y);
          if (cam.z < 4) (cam.z = 4), (cam.tz = ZOOMS[4]);
          TL.auto = false;
          clampCam();
          const p = who && people.find((q) => q.id === Number(who));
          if (p) select(p), (following = true);
          else following = false;
        },
      });
      // the hint, each part apart, its key (N, L, Space) as a key cap
      document.querySelector("#hint").innerHTML = T("ui.hint")
        .split(" · ")
        .map((part) => `<span>${part.replace(/^(N|L|Space|Espaço) /, "<kbd>$1</kbd> ")}</span>`)
        .join(" "); // (the spaces between, for the line to wrap on a narrow screen)
      setTimeout(() => document.querySelector("#hint").classList.add("gone"), 60000); // the hint, for the first minute only
      showTimelapse();
      // for poking at the scene from the console
      window.view = (x, y, z = 2) => (([cam.x, cam.y] = toScreen(x, y)), (cam.z = Math.max(0, ZOOMS.indexOf(z))), (cam.zf = cam.tz = ZOOMS[cam.z]), (following = false), (TL.auto = false), clampCam());
      window.follow = (id) => {
        select(people.find((q) => q.id === id) || null);
        following = true;
      };
      window.fast = (k = 32) => ((TL.speed = k), startFast());
      window.redraw = (ci) => rebuild(ci, false, true); // a block drawn again, as when its building moves on a stage
      window.light = () => ({ slots: overs.size, stale: [...overs.values()].filter((s) => Math.abs(s.h - hour()) >= 0.02).length, none: [...overs.values()].filter((s) => !s.bmp).length });
    } catch (e) {
      const why = document.querySelector("#ldtext"); // (said on the loading screen, which stays up)
      if (why) (why.textContent = `${T("ui.load.failed")} ${e.message}`), why.classList.add("failed"), (document.querySelector("#ldbar").style.width = "0");
      else (status.textContent = `Lisbon could not be built: ${e.message}`), (status.hidden = false);
      throw e;
    }
    status.hidden = true;
    // the opening plays as the loading screen fades (not when the link asks for a place, nor with ?intro=0)
    if (!params.has("at") && params.get("intro") !== "0") intro = startOpening();
    // the loading screen fades into the scene
    loading(T("ui.load.people"), 1);
    const cover = bar.querySelector(".cover");
    cover.classList.add("gone");
    setTimeout(() => cover.remove(), 900);
    window.ready = true;
    requestAnimationFrame((t) => ((last = t), frame(t)));
  }),
);
