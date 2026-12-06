// Everything that moves or stands on the ground: props, the markets, the harbour, gulls, smoke and glints.
// The people themselves live in agents.js.
import { ghost } from "./seen.js";
import { toScreen, rng, noise, hex, hash, shade } from "./iso.js";
import { W, M, matAt, complexes, buildings, buildingLots, setBuilding, WATER_Z, findBuilding, waterAt, paint, BELFRY, LANTERN } from "./world.js";
import { cellAt, cellXY, block, blockRect, keepReachable, path, nearestWalk, rewalk } from "./grid.js";
import { FIG, FW as FW_, LAYOUT, baseStrip } from "./people.js";
const personStripFor = (kind, seed) => baseStrip(kind, seed, null, 1765);
const HEAD = FIG.headTop; // from the feet to the top of the head, hat and all (the frame has room above it)
import { VESSEL, renderParterre, renderBench, renderGardenFountain, renderHull, renderScaffold, renderFountain, renderCrane, renderStall, renderArcadeStall, renderLoft, renderRowboat, ROWBOAT, renderParapet, renderPumpHouse, renderStones, renderRubble, renderTimber, renderWallScaffold, renderLadder, renderSheerlegs, renderLime, renderTiles, siteScaffold, siteKit, siteDoors, renderColumn, renderMarketHall, renderTree, renderWorkshop, renderSteamCrane, renderGantrySide, renderVessel, funnelTop, renderCafeTable } from "./solids.js";
import { initPeople, stepPeople, personDrawables, people, selected, ICON, feelQuake, hurtAt, fireOut, spawnPreacher, removePreacher, launchSeen, rehouse, refreshHomes, waveHits, stepOut, hops, closeArsenal, speechNow as speechClock } from "./agents.js";
import { initEvents, stepEvents } from "./events.js";
import { hour, clock, DAY, anim, year, sunAt, darkness } from "./time.js";
import { drawRiverLight, drawRiverDark, drawRiverBeyond, drawSunPath, drawEveningRipples, swellColour, glintWeight, glintsMost, goldenHour } from "./reflect.js";
import { beyondRiver, riverPaths } from "./backdrop.js";
import { hiddenWater } from "./boatshadow.js";
import { paving, pavingFor, footwaysFor, CALCADA_WAYS, PRACA_AREA, RIBEIRA_GROUND } from "./ground.js";
import { YARD_WORKS, YARD_ERAS, yardEra, hullKind, shipName, ENGINE_SHOP, FOUNDRY, GANTRY_X, fleetFor, riverEra, VESSELS, SMOKES, FITTED } from "./ribeira.js";
import { seeded } from "./run.js";
import { threadFor, rumour, believers, inFact } from "./thread.js";
import * as E from "./economy.js";
import { T, res as resName, districtName, hullStage } from "./text.js";
import { LANTERNS, CAFES, STALLS, ARCADE_SHOPS, marketMovedTo, BERTHS, FISH_LANDING, BOARD, YARD, YARD_PILES, venue, COLUMNS, STATUE, PRACA_C, stand, FOUNTAINS, MERCADO_HALL, STROLL } from "./places.js";
import { makeWork, districtRect, WORKS, possibleWorks, STATUES, renewable } from "./works.js";
import { scaffoldTop, HANG } from "./buildings.js";

export { path, cellAt, STATUE };

const r = rng(seeded(1755)); // this run's chance

// ---- sprites ----
export const NAMES = "anchor anchor2 barrels barrels2 caravel-e cauldron crates edital falua-n falua-s falua-w fragata-n fragata-s fragata-w icons iron lamp-oil lime nau-e nau-s oxcart rope sacks sawpit statue statue-saint statue-commerce tiles".split(" ");
// Where the ground point of each sprite drawn by tools/make-sprites.mjs lies, in its pixels (written by it).
const ANCHOR = {};
export const img = {};
export async function loadSprites() {
  await Promise.all(
    NAMES.map(
      (n) =>
        new Promise((ok, fail) => {
          const i = new Image();
          i.onload = () => ok((img[n] = i));
          i.onerror = () => fail(new Error(`missing sprite ${n}`));
          i.src = `assets/sprites/${n}.png`;
        }),
    ),
  );
  try {
    Object.assign(ANCHOR, await (await fetch("assets/sprites/anchors.json")).json());
  } catch {}
  for (const n of NAMES) if (/^(fragata|falua|nau|caravel)-/.test(n)) prepareShip(n);
  for (const n of NAMES) if (/^(fragata|falua)-/.test(n)) SAILS[n.split("-")[0]].forEach((c, k) => k && resail(n, k, c));
  for (const along of ["x", "y"]) ROWBOAT_PAINT.forEach((paint, k) => [0, 1].forEach((st) => (rowboats[`${along}${k}${st}`] = composeRowboat(along, paint, k, st))));
}
// The sails of the river craft are not all alike: the red of the Tagus fragatas, ochre, old canvas,
// a brown one; the faluas' white, tan, rust. Each is the same picture with its sail dyed again.
const SAILS = { fragata: [null, [201, 161, 60], [226, 216, 192], [138, 92, 56]], falua: [null, [216, 186, 140], [182, 104, 70]] };
const ROWBOAT_PAINT = ["#3d6a8a", "#4f6b45", "#a8352e"];
const rowboats = {};
export const rowboatsForTest = () => rowboats;
// A rowing boat as she is seen: her hull, two of the river's own people at the oars (from the waist up,
// seated), and the oars out over the water either side, forward or pulled back by `stroke`.
function composeRowboat(along, paint, k, stroke) {
  const hull = renderRowboat(along, paint);
  const pad = 14,
    top = 18;
  const c = new OffscreenCanvas(hull.w + pad * 2, hull.h + top + 6),
    g = c.getContext("2d");
  // a point of the boat (along, across, height) on this canvas
  const at = (u, v, z) => {
    const [x, y] = along === "x" ? [u, v] : [v, u];
    const [sx, sy] = toScreen(x, y, z);
    return [Math.round(sx - hull.sx + pad), Math.round(sy - hull.sy + top)];
  };
  const { B, deck } = ROWBOAT;
  const oars = (behind) => {
    for (const u of [-0.33, 0.33])
      for (const side of [-1, 1]) {
        const [x0, y0] = at(u, side * (B - 0.02), deck + 0.5),
          [x1, y1] = at(u + (stroke ? -0.32 : 0.3), side * (B + 0.75), 0);
        // the near side's oars over the hull, the far side's under it
        const near = along === "x" ? side < 0 : side > 0;
        if (near === behind) continue;
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let i = 0; i <= n; i++) {
          const x = Math.round(x0 + ((x1 - x0) * i) / n),
            y = Math.round(y0 + ((y1 - y0) * i) / n);
          g.fillStyle = "#2a1e1f";
          g.fillRect(x, y + 1, 1, 1);
          g.fillStyle = i > n * 0.7 ? "#d9b27a" : "#b98249";
          g.fillRect(x, y, 1, 1);
        }
      }
  };
  oars(true);
  g.drawImage(hull.canvas, pad, top);
  // the rowers on the thwarts, leaning into the stroke; then the near side of the boat again over their
  // legs, so that they sit in her and not on her
  [-0.33, 0.33].forEach((u, i) => {
    const strip = personStripFor(["sailor", "labourer", "galego"][(k + i) % 3], 300 + k * 7 + i);
    const [x, y] = at(u, 0, deck);
    const f = LAYOUT.idle[0]; // the view towards us, sitting still
    // seated: the feet 7 px below the thwart (hidden by the hull), drawn only down to y + 1 so they cannot
    // poke out under her; the head sits where it did at 16 x 24
    const rows = FIG.foot - 6;
    g.drawImage(strip, f * FW_, 0, FW_, rows, x - FW_ / 2, y + 7 - FIG.foot + (stroke ? 1 : 0), FW_, rows);
    const from = Math.max(0, y - top - 1);
    g.drawImage(hull.canvas, x - pad - FW_ / 2, from, FW_, hull.h - from, x - FW_ / 2, top + from, FW_, hull.h - from);
  });
  oars(false);
  return { canvas: c, w: c.width, h: c.height, sx: hull.sx - pad, sy: hull.sy - top };
}
function resail(n, k, [r, g, b]) {
  const src = img[n],
    w = src.width,
    h = src.height;
  const c = new OffscreenCanvas(w, h),
    x = c.getContext("2d");
  x.drawImage(src, 0, 0);
  const d = x.getImageData(0, 0, w, h);
  const red = n.startsWith("fragata");
  for (let y = 0; y < h * 0.78; y++)
    for (let i = 0; i < w; i++) {
      const o = (y * w + i) * 4,
        R = d.data[o],
        G = d.data[o + 1],
        B = d.data[o + 2];
      if (d.data[o + 3] < 40) continue;
      const sail = red ? R > G * 1.8 && R > B * 1.8 : Math.max(R, G, B) > 150 && Math.max(R, G, B) - Math.min(R, G, B) < 45;
      if (!sail) continue;
      const lum = red ? R / 190 : (R + G + B) / 3 / 232; // its light and shade, kept
      d.data.set([Math.min(255, r * lum), Math.min(255, g * lum), Math.min(255, b * lum)], o);
    }
  x.putImageData(d, 0, 0);
  img[`${n}~${k}`] = c;
  SHIP[`${n}~${k}`] = SHIP[n];
}
// Each ship's picture, made ready once. The flag painted loose in a corner of it comes off (a pennant
// flies from the masthead instead, and stirs in the wind), and where her waterline, her middle and her
// masthead lie is measured, so that coming round from one view to the next she stays where she is on the
// water instead of jumping.
export const SHIP = {};
function prepareShip(n) {
  const i = img[n],
    w = i.width,
    h = i.height;
  const c = new OffscreenCanvas(w, h),
    g = c.getContext("2d");
  g.drawImage(i, 0, 0);
  const d = g.getImageData(0, 0, w, h),
    a = (x, y) => d.data[(y * w + x) * 4 + 3] > 40;
  // the opaque pixels, in pieces that touch
  const label = new Int32Array(w * h).fill(-1),
    pieces = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!a(x, y) || label[y * w + x] >= 0) continue;
      const piece = { n: 0, y0: y, y1: y, cells: [] },
        stack = [[x, y]];
      label[y * w + x] = pieces.length;
      while (stack.length) {
        const [px, py] = stack.pop();
        piece.n++;
        piece.cells.push(py * w + px);
        piece.y1 = Math.max(piece.y1, py);
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const qx = px + dx,
              qy = py + dy;
            if (qx < 0 || qy < 0 || qx >= w || qy >= h || label[qy * w + qx] >= 0 || !a(qx, qy)) continue;
            label[qy * w + qx] = pieces.length;
            stack.push([qx, qy]);
          }
      }
      pieces.push(piece);
    }
  // a small piece high up, apart from the ship, is the flag
  const biggest = Math.max(...pieces.map((p) => p.n));
  for (const p of pieces) if (p.n < biggest * 0.15 && p.n < 140 && p.y1 < h * 0.4) for (const k of p.cells) d.data[k * 4 + 3] = 0;
  g.putImageData(d, 0, 0);
  img[n] = c;
  // the bottom of the hull, and its middle there; the highest point of the masts or the yard
  let bottom = 0,
    top = h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d.data[(y * w + x) * 4 + 3] > 40) (bottom = Math.max(bottom, y)), (top = Math.min(top, y));
  let sx = 0,
    sn = 0,
    tx = 0,
    tn = 0;
  for (let y = Math.max(0, bottom - 10); y <= bottom; y++) for (let x = 0; x < w; x++) if (d.data[(y * w + x) * 4 + 3] > 40) (sx += x), sn++;
  for (let x = 0; x < w; x++) if (d.data[(top * w + x) * 4 + 3] > 40) (tx += x), tn++;
  // the ends of her hull a little above the waterline: where the mooring lines are made fast
  const ey = bottom - 9;
  let xl = w,
    xr = -1;
  for (let x = 0; x < w; x++) if (d.data[(ey * w + x) * 4 + 3] > 40) (xl = Math.min(xl, x)), (xr = Math.max(xr, x));
  SHIP[n] = { ax: Math.round(sx / Math.max(1, sn)), ay: bottom - 5, top: [Math.round(tx / Math.max(1, tn)), top], ends: [[xl + 2, ey], [xr - 2, ey]] };
}

// ---- props ----
const props = [];
function propSprite(name, x, y, o = {}) {
  const i = img[name];
  const [sx, sy] = toScreen(x, y);
  const rad = o.rad ?? i.width / 44;
  return {
    canvas: i,
    flip: o.flip,
    // (stood on its own ground point, when the sprite has one; else by its middle and a little up its foot)
    sx: Math.round(sx - (ANCHOR[name] ? (o.flip ? i.width - ANCHOR[name][0] : ANCHOR[name][0]) : i.width / 2)),
    sy: Math.round(ANCHOR[name] ? sy - ANCHOR[name][1] : sy - i.height + (o.lift ?? Math.round(i.height * 0.12))),
    w: i.width,
    h: i.height,
    rect: [x - rad, y - rad, x + rad, y + rad],
    shadow: [Math.round(sx), Math.round(sy), Math.round(i.width * 0.55)],
  };
}
function prop(name, x, y, o = {}) {
  const s = propSprite(name, x, y, o);
  (o.list || props).push(s);
  const rad = o.rad ?? img[name].width / 44;
  if (o.solid !== false) block(x, y, o.block ?? Math.max(0.25, rad * 0.8));
  return s;
}
// Structures drawn in code (solids.js) stand among the image props.
function withShadow(s, x, y, shadow) {
  const [sx, sy] = toScreen(x, y);
  if (shadow) s.shadow = [Math.round(sx), Math.round(sy), shadow];
  return s;
}
function solidProp(s, x, y, rad, shadow, list = props) {
  list.push(withShadow(s, x, y, shadow));
  block(x, y, rad);
  return s;
}

// A scaffold drawn once for each height and each way it falls on the pixel grid, and then only moved:
// at speed many houses are put under scaffolding at once.
const scafImages = new Map();
function scaffoldAt(x, y, H) {
  const fx = (((16 * (x + y)) % 1) + 1) % 1,
    fy = (((8 * (x - y)) % 1) + 1) % 1;
  const k = `${H},${fx.toFixed(3)},${fy.toFixed(3)}`;
  let base = scafImages.get(k);
  if (!base) scafImages.set(k, (base = { d: renderScaffold(x, y, H), x, y }));
  const ox = x - base.x,
    oy = y - base.y;
  return { ...base.d, sx: base.d.sx + Math.round(16 * (ox + oy)), sy: base.d.sy + Math.round(8 * (ox - oy)), rect: [base.d.rect[0] + ox, base.d.rect[1] + oy, base.d.rect[2] + ox, base.d.rect[3] + oy] };
}

// Market stalls, drawn full and bare; the frame shows whichever the stock says.
const stalls = [];
const arcadeStalls = []; // the market under the north arcade, if the people choose it
// Piles in the works yard, each shown once the stock is above its mark.
const piles = [];
function yardPile(res, x, y, mark) {
  const seed = Math.floor(r() * 1e9);
  let s;
  if (res === "timber") s = withShadow(renderTimber(x, y), x, y, 24);
  else if (res === "stone") s = withShadow(renderStones(x, y, seed), x, y, 18);
  else s = propSprite({ lime: "lime", iron: "iron", tiles: "tiles", grain: "sacks", wine: "barrels2", oil: "barrels2", cloth: "crates" }[res], x, y, { rad: 0.6 });
  piles.push({ res, mark, s });
}

// The royal shipyard of the Ribeira das Naus: two ships at different stages on the slipways (walkers kept
// off their whole length), cranes, sawpits, the tar cauldron and timber seasoning in piles. Each piece knows
// what it is and the ground it keeps walkers off (`tag`, `blocks`), to be taken away when its era is over
// (applyRibeira).
const shipyardProps = [];
let middleTimber = null;
const tag = (s, name, ...blocks) => Object.assign(s, { tag: name, blocks });
// Take away the yard's pieces that `which` picks, and give their ground back to the walkers.
function unplace(which) {
  for (let i = shipyardProps.length - 1; i >= 0; i--) {
    const s = shipyardProps[i];
    if (!which(s)) continue;
    shipyardProps.splice(i, 1);
    for (const [x, y, r] of s.blocks || []) rewalk(x - r - 0.5, y - r - 0.5, x + r + 0.5, y + r + 0.5);
  }
}
// the kind of ship a keel laid now becomes: the yard's era's (none once the Arsenal has gone)
const keelKind = () => hullKind(yardEra(year(), city.yardDone || {}));
// The shipyard grows with its ships and with time. Each ship launched, or each few weeks of the
// rebuilding, it gets one step further: a keel laid on the third slipway and more shipwrights taken on;
// a sail and rigging loft; a great mast crane at the water's edge. The loft and the crane fit out a
// launched ship sooner.
const YARD_STEPS = [
  null,
  (quiet) => {
    if (middleTimber) unplace((s) => s === middleTimber), (middleTimber = null);
    const kind = keelKind();
    if (!kind) return;
    const h = { x: 23, y: 5, stage: 0, work: 0, kind, d: hullAt(23, 5, 0, 0, false, true, kind) };
    hulls.push(h);
    fenceOff(21.5, 0.5, 24.75, 9.75);
    if (!quiet) hooksRef?.onYard?.(1);
  },
  () => {
    tag(solidProp(yardPiece("loft"), 17, 3.5, 0, 26, shipyardProps), "loft", [17, 3.5, 2.6]);
    fenceOff(14.2, 1.2, 19.9, 5.9);
  },
  () => {
    shipyardProps.push(tag(withShadow(yardPiece("cabrea"), 40.5, -2.4, 26), "cabrea")); // the cábrea, on the beach
  },
];
export const yardLevel = () => city.yard || 0;
// The pieces of the yard in each of its eras, drawn ahead in a spare moment by the workers, so that the
// shipyard does not stop the scene when it grows or its era changes (drawn here at once only if one is
// wanted before its drawing has come back).
const GANTRY_LEGS = [GANTRY_X - 2.5, GANTRY_X + 2.5];
const YARD_DRAW = {
  loft: ["loft", [14.4, 1.4, 19.6, 5.6]],
  cabrea: ["crane", [40.5, -2.4, 96]],
  engine: ["workshop", [ENGINE_SHOP, { stacks: [[0.82, 0.85, 118]] }]],
  foundry: ["workshop", [FOUNDRY, { wall: 46, stacks: [[0.2, 0.85, 132], [0.8, 0.85, 132]], brick: hex("#8c4030"), lantern: true }]],
  steamCrane1: ["steamCrane", [16.5, 8.5]],
  steamCrane2: ["steamCrane", [29.5, 2.5]],
  gantryFar: ["gantrySide", [GANTRY_LEGS[0], -2, 12, 84, GANTRY_LEGS]],
  gantryNear: ["gantrySide", [GANTRY_LEGS[1], -2, 12, 84]],
};
const DRAWN = { loft: renderLoft, crane: renderCrane, workshop: renderWorkshop, steamCrane: renderSteamCrane, gantrySide: renderGantrySide };
const yardPieces = {};
const yardPiece = (k) => (yardPieces[k] ||= hullImages.get("yard:" + k) || DRAWN[YARD_DRAW[k][0]](...YARD_DRAW[k][1]));
function raiseYard(quiet) {
  if (!keelKind()) return; // (the Arsenal has gone)
  const day = clock.t / DAY;
  const want = Math.min(YARD_STEPS.length - 1, Math.max(city.launches || 0, Math.floor(day / 5)));
  while ((city.yard || 0) < want) {
    city.yard = (city.yard || 0) + 1;
    YARD_STEPS[city.yard](quiet);
    if (quiet) continue;
    const text = T("ev.yard" + city.yard);
    E.note(city, "phase", text, { at: [24, 6] });
    hooksRef?.focus?.(24, 6, 1.5, text);
    city.prestige = (city.prestige || 0) + 2;
  }
}
// The ships on the slipways: their frames go up, are planked, decked, and one day launched; then a new
// keel is laid. The shipwrights of the Arsenal do the work.
export const hulls = [];
// A ship on the stocks drawn once for each stage and tenth of the work, and kept: the same slipway
// builds the same ship again, and at speed the work runs through its tenths quickly.
const hullImages = new Map();
// (the drawings to come are made ahead by two workers: the yard's pieces, and every stage of each ship of
// the kind the yard builds, again for a new kind when its era comes; until one comes back the ship shows as
// she was)
let solidWorkers = null;
const warmedKinds = new Set();
function warmHulls(kind = keelKind() || "wood") {
  if (typeof Worker === "undefined" || warmedKinds.has(kind)) return;
  warmedKinds.add(kind);
  const jobs = solidWorkers ? [] : Object.entries(YARD_DRAW).map(([k, [fn, args]]) => ["yard:" + k, fn, args]);
  for (const [x, y] of [[11, 5], [23, 5], [35, 4.5]]) {
    jobs.push([hullKey(x, y, 2, 1, true, kind), "hull", [x, y, 8, 1.15, 2, 1, true, kind]]);
    for (let st = 0; st <= 2; st++) for (let q = 0; q <= 10; q++) jobs.push([hullKey(x, y, st, q / 10, false, kind), "hull", [x, y, 8, 1.15, st, q / 10, false, kind]]);
  }
  const todo = jobs.filter(([k]) => !hullImages.has(k));
  solidWorkers ||= [0, 1].map(() => {
    const worker = new Worker("src/solid-worker.js", { type: "module" });
    worker.onerror = (e) => console.error("solid worker failed", e.message);
    worker.onmessage = ({ data }) => {
      hullImages.set(data.key, data.s);
      // a ship waiting for this drawing has it at once
      for (const h of hulls) if (h.want === data.key) h.d = data.s;
    };
    return worker;
  });
  solidWorkers.forEach((w, i) => w.postMessage(todo.filter((_, j) => j % 2 === i)));
}
const hullKey = (x, y, stage, progress, afloat, kind = "wood") => `${x},${y},${stage},${Math.round(progress * 10)},${afloat},${kind}`;
// The drawing of a ship as she stands: kept if made already; else asked for, and (`now`) drawn here at once
// if she has nothing to show meanwhile.
function hullAt(x, y, stage, progress = 1, afloat = false, now = false, kind = "wood") {
  const k = hullKey(x, y, stage, progress, afloat, kind);
  if (!hullImages.has(k) && (now || !warmedKinds.has(kind))) hullImages.set(k, renderHull(x, y, 8, 1.15, stage, progress, afloat, kind));
  return hullImages.get(k) || null;
}
export const HULL_WORK = 90; // shipwright-seconds of work for each stage
function placeShipyard() {
  const kind = keelKind() || "wood";
  for (const [x, y, stage] of [[11, 5, 0], [35, 4.5, 1]]) {
    const h = { x, y, stage, work: 0, kind, d: hullAt(x, y, stage, stage === 0 ? 0 : 1, false, true, kind) };
    hulls.push(h);
    blockRect(x - 1.5, y - 4.5, x + 1.5, y + 4.5);
  }
  for (const [x, y] of [[16.5, 8.5], [29.5, 2.5]]) tag(solidProp(renderCrane(x, y), x, y, 1.1, 20, shipyardProps), "crane", [x, y, 1.1]);
  for (const [x, y] of [[18.5, 12.5], [27, 11.5], [5, 8.5]]) tag(solidProp(renderTimber(x, y), x, y, 0.7, 24, shipyardProps), "timber", [x, y, 0.7]);
  middleTimber = tag(solidProp(renderTimber(24, 1), 24, 1, 0.7, 24, shipyardProps), "timber", [24, 1, 0.7]); // (seasoning on the empty middle slip)
  for (const [name, x, y] of [["sawpit", 6, 12.5], ["sawpit", 38.5, 12.5], ["barrels", 30.5, 12.5], ["cauldron", 32, 12.8]]) tag(prop(name, x, y, { list: shipyardProps }), name, [x, y, 0.6]);
}

// ---- the Ribeira through the eras (ribeira.js) ----
// The yard as its era has it, a step at a time from the one it was in: the engine shop; then the foundry,
// with steam cranes and stacks of iron plate in place of the timber cranes, the sawpits and the tar; then
// the electric gantry over the middle slipway; the closure, which empties the slipways; and the riverside
// walk. Each step is said in the ledger when it happens (not when a run is opened already past it).
let yardShown = "wood";
function yardBuilding(k, rect, name) {
  const s = withShadow(yardPiece(k), (rect[0] + rect[2]) / 2, rect[3], 0);
  shipyardProps.push(tag(s, name, [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2, Math.max(rect[2] - rect[0], rect[3] - rect[1]) / 2]));
  fenceOff(rect[0], rect[1], rect[2] + 0.25, rect[3] + 0.25);
}
const RIBEIRA_STEPS = {
  steam: () => {
    yardBuilding("engine", ENGINE_SHOP, "engine");
    smokes.push([ENGINE_SHOP[0] + 0.82 * (ENGINE_SHOP[2] - ENGINE_SHOP[0]), ENGINE_SHOP[1] + 0.85 * (ENGINE_SHOP[3] - ENGINE_SHOP[1]), 118, "engine", true]);
  },
  iron: () => {
    unplace((s) => ["sawpit", "timber", "cauldron", "barrels", "crane"].includes(s.tag));
    middleTimber = null;
    dropSmokes("yard"); // (no more tar)
    yardBuilding("foundry", FOUNDRY, "foundry");
    for (const fx of [0.2, 0.8]) smokes.push([FOUNDRY[0] + fx * (FOUNDRY[2] - FOUNDRY[0]), FOUNDRY[1] + 0.85 * (FOUNDRY[3] - FOUNDRY[1]), 132, "foundry", true]);
    for (const [k, x, y] of [["steamCrane1", 16.5, 8.5], ["steamCrane2", 29.5, 2.5]]) tag(solidProp(yardPiece(k), x, y, 0.8, 22, shipyardProps), "steamCrane", [x, y, 0.8]);
    for (const [x, y] of [[18.5, 12.5], [27, 11.5]]) tag(prop("iron", x, y, { list: shipyardProps }), "plates", [x, y, 0.6]);
  },
  steel: () => {
    const legs = (x) => [-1.6, 5, 11.6].map((y) => [x, y, 0.3]);
    for (const [k, x] of [["gantryFar", GANTRY_LEGS[0]], ["gantryNear", GANTRY_LEGS[1]]]) {
      shipyardProps.push(tag(withShadow(yardPiece(k), x, 5, 0), "gantry", ...legs(x)));
      for (const [lx, ly, r] of legs(x)) block(lx, ly, r);
    }
  },
  closed: () => {
    for (const h of hulls) rewalk(h.x - 1.6, h.y - 4.6, h.x + 1.6, h.y + 4.6);
    hulls.length = 0;
    rewalk(21.5, 0.5, 24.75, 9.75);
    unplace((s) => !["loft", "engine", "foundry"].includes(s.tag));
    middleTimber = null;
    for (const k of ["yard", "engine", "foundry"]) dropSmokes(k);
    closeArsenal();
  },
  public: () => {
    unplace(() => true);
    rewalk(14.2, 1.2, 19.9, 5.9);
    paving.ribeira = "public";
    hooksRef?.onGround?.(RIBEIRA_GROUND);
  },
};
const dropSmokes = (k) => {
  for (let i = smokes.length - 1; i >= 0; i--) if (smokes[i][3] === k) smokes.splice(i, 1);
};
// how fast a boat of each kind goes along her lane
const speedOf = (type) => (type === "falua" ? 0.9 : ["container", "cruise", "cargo"].includes(type) ? 0.5 : 0.6);
// The picture of a ship of the later years heading `dir`: drawn ahead by the workers (warmVessels), else here.
function vesselImage(kind, dir) {
  const k = `vessel:${kind}:${dir}`;
  if (!hullImages.has(k)) hullImages.set(k, renderVessel(kind, dir));
  return hullImages.get(k);
}
function warmVessels(kinds) {
  const jobs = [];
  for (const kind of kinds) if (VESSELS.includes(kind)) for (const dir of ["e", "s", "w", "n"]) if (!hullImages.has(`vessel:${kind}:${dir}`)) jobs.push([`vessel:${kind}:${dir}`, "vessel", [kind, dir]]);
  if (jobs.length && solidWorkers) solidWorkers.forEach((w, i) => w.postMessage(jobs.filter((_, j) => j % 2 === i)));
}
// The river's fleet as the years have it (ribeira.js fleetFor): the ships at anchor change at once (once a
// month); those on the lanes, the ferry and the merchants as they come back into the scene. A new era of
// the river is said in the ledger.
let riverShown = null;
function applyRiver(said = true) {
  const era = riverEra(year()),
    fleet = fleetFor(year());
  if (era === riverShown) return;
  const first = riverShown === null;
  riverShown = era;
  warmVessels([...fleet.lanes, ...fleet.anchored, fleet.merchant, fleet.ferry, ...Object.values(FITTED)]);
  for (const b of boats) if (b.anchorIx !== undefined) (b.type = fleet.anchored[b.anchorIx]), (b.variant = undefined);
  if (first || !said) return;
  const text = T("ev.river." + era);
  E.note(city, "phase", text, { at: [60, -16] });
}
function applyRibeira(said = true) {
  const order = YARD_ERAS.map((e) => e.id),
    era = yardEra(year(), city.yardDone || {});
  while (order.indexOf(yardShown) < order.indexOf(era)) {
    yardShown = order[order.indexOf(yardShown) + 1];
    RIBEIRA_STEPS[yardShown]();
    if (hullKind(yardShown)) warmHulls(hullKind(yardShown));
    if (!said) continue;
    const text = T("ev.ribeira." + yardShown);
    E.note(city, "phase", text, { at: [24, 6] });
    hooksRef?.focus?.(24, 6, 1.5, text);
  }
  applyRiver(said);
}

function placeProps() {
  placeShipyard();
  // the quay in front of the square
  prop("anchor", 56, 1.4, { solid: false });
  prop("anchor2", 52.5, 2.2, { solid: false });
  prop("rope", 62, 1.6, { solid: false });
  for (const [x, y] of [[108, 2.6], [119.5, 2.8], [133, 2.6], [146, 2.8]]) prop("barrels2", x, y);
  prop("oxcart", 103.5, 21);
  prop("oxcart", 48.5, 31, { flip: true });
  prop("edital", BOARD.x, BOARD.y, { rad: 0.5 });
  for (const [x, y] of FOUNTAINS) solidProp(fountainAt(x, y), x, y, 0.75, 20);
  // the market stalls on the square, by the river
  for (const s of STALLS) {
    stalls.push({ s, levels: [0, 1, 2].map((k) => withShadow(renderStall(s.x, s.y, s.look, k), s.x, s.y, 22)) });
    block(s.x, s.y, 0.6);
  }
  // the works yard of the rebuilding, in the shipyard; its piles grow and shrink with the stock
  blockRect(YARD.x - 2.6, YARD.y - 4, YARD.x + 3, YARD.y + 4);
  for (const [g, [x, y]] of Object.entries(YARD_PILES)) {
    yardPile(g, x, y, 4);
    if (g === "timber" || g === "stone") yardPile(g, x + 1.6, y, 24);
  }
}

let archWorks = [];
const plotProps = new Map(); // rubble on each cleared plot, by building

// A plot is begun: walkers keep off it, and its first stage is drawn.
export function openPlot(b, quiet = false) {
  for (const s of plotProps.get(b.id) || []) eraProps.includes(s) && eraProps.splice(eraProps.indexOf(s), 1);
  plotProps.delete(b.id);
  for (const l of buildingLots(b)) {
    blockRect(l.x0, l.y0, l.x1 - 0.25, l.y1 - 0.25);
    for (const p of people) {
      if (p.inside || p.x < l.x0 - 0.3 || p.x > l.x1 + 0.3 || p.y < l.y0 - 0.3 || p.y > l.y1 + 0.3) continue;
      stepAside(p);
    }
  }
  if (!quiet) hooksRef?.onLot?.({ ci: b.ci });
}
let hooksRef = null;
let plotT = 30;
// When the work in hand runs low, the next cleared plot is opened, the nearest the square first.
function openPlots(dt) {
  if (era.timelapse || (plotT -= dt) > 0) return; // in a time-lapse the years build the city themselves
  plotT = 12;
  if (city.sites.filter((s) => !s.done).length >= 20) return; // enough in hand
  let best = null;
  for (const b of buildings) {
    if (b.state !== "plan" || b.opened) continue;
    if (!best || Math.hypot(b.x - PRACA_C[0], b.y - PRACA_C[1]) < Math.hypot(best.x - PRACA_C[0], best.y - PRACA_C[1])) best = b;
  }
  if (!best) return;
  best.opened = true;
  setBuilding(best, "ruin");
  const s = E.makeSite(best.id, "ruin");
  s.phase = 1; // a new plot is clear already: it starts with its walls
  city.sites.push(s);
  openPlot(best);
  E.note(city, "plot", T("ev.plot", { district: districtName(s.district) }), { at: [s.x, s.y] });
}

// Scaffolding against the street fronts of a building being worked on (siteScaffold), 8 px higher than what stands of
// it, and so at last its eaves and 8 px more; it goes up with the house and comes down when the house is finished.
// Drawn once for each length, side, height and way it falls on the pixel grid.
const onStreet = (x, y) => matAt(x, y) === M.STREET;
const wallScafs = new Map();
let wallWorker;
function placeWallScaffold(d, ox, oy) {
  return { ...d, sx: d.sx + Math.round(16 * (ox + oy)), sy: d.sy + Math.round(8 * (ox - oy)), rect: [d.rect[0] + ox, d.rect[1] + oy, d.rect[2] + ox, d.rect[3] + oy] };
}
function finishWallScaffold(base, drawing) {
  base.d = drawing;
  for (const { sprite, ox, oy } of base.pending)
    Object.assign(sprite, placeWallScaffold(drawing, ox, oy));
  base.pending = null;
  base.args = null;
}
function queueWallScaffold(key, base) {
  if (wallWorker === undefined && typeof Worker !== "undefined") {
    try {
      wallWorker = new Worker("src/solid-worker.js", { type: "module" });
      wallWorker.onmessage = ({ data }) => {
        const item = wallScafs.get(data.key);
        if (item?.pending) finishWallScaffold(item, data.s);
        else data.s.canvas.close();
      };
      wallWorker.onerror = () => {
        wallWorker.terminate();
        wallWorker = null;
        for (const item of wallScafs.values())
          if (item.pending) finishWallScaffold(item, renderWallScaffold(...item.args));
      };
    } catch {
      wallWorker = null;
    }
  }
  if (wallWorker) wallWorker.postMessage([[key, "wallScaffold", base.args]]);
  else finishWallScaffold(base, renderWallScaffold(...base.args));
}
function wallScaffoldAt([face, x0, y0, x1, y1], H) {
  const fx = (((16 * (x0 + y0)) % 1) + 1) % 1,
    fy = (((8 * (x0 - y0)) % 1) + 1) % 1;
  const k = `${face},${(x1 - x0).toFixed(3)},${(y1 - y0).toFixed(3)},${H},${fx.toFixed(3)},${fy.toFixed(3)}`;
  let base = wallScafs.get(k);
  if (!base) {
    base = { x: x0, y: y0, args: [x0, y0, x1, y1, face, H], pending: [] };
    wallScafs.set(k, base);
    queueWallScaffold(k, base);
  }
  const ox = x0 - base.x,
    oy = y0 - base.y;
  if (base.d) return placeWallScaffold(base.d, ox, oy);
  // Keep the prop's identity and position in the draw list while its image is made.
  const sprite = {};
  base.pending.push({ sprite, ox, oy });
  return sprite;
}
export function scaffold(s) {
  const b = s.b;
  s.scaffolds = [];
  const H = scaffoldTop(s.lot);
  for (const sec of siteScaffold(b.bbox, onStreet)) {
    const [, x0, y0, x1, y1] = sec;
    const sc = withShadow(wallScaffoldAt(sec, H), (x0 + x1) / 2, (y0 + y1) / 2, 14);
    s.scaffolds.push(sc);
    eraProps.push(sc);
  }
}
function unscaffold(s) {
  for (const sc of s.scaffolds || []) eraProps.includes(sc) && eraProps.splice(eraProps.indexOf(sc), 1);
  s.scaffolds = [];
}
// A piece of a site's kit, drawn once for each kind, side and way it falls on the pixel grid (the sites' boxes are on
// the half tile, so that is a handful in all), and then only moved.
const kitArts = new Map();
function kitArt({ kind, face, x, y }) {
  const fx = (((16 * (x + y)) % 1) + 1) % 1,
    fy = (((8 * (x - y)) % 1) + 1) % 1;
  const key = `${kind},${face},${fx.toFixed(3)},${fy.toFixed(3)}`;
  let base = kitArts.get(key);
  if (!base) {
    const d = kind === "ladder" ? renderLadder(x, y, face) : kind === "sheerlegs" ? renderSheerlegs(x, y, face) : kind === "lime" ? renderLime(x, y) : kind === "tiles" ? renderTiles(x, y, face) : renderTimber(x, y, 0.3, [[2, 0], [1, 4.5]]);
    kitArts.set(key, (base = { d, x, y }));
  }
  const ox = x - base.x,
    oy = y - base.y;
  return { ...base.d, sx: base.d.sx + Math.round(16 * (ox + oy)), sy: base.d.sy + Math.round(8 * (ox - oy)), rect: [base.d.rect[0] + ox, base.d.rect[1] + oy, base.d.rect[2] + ox, base.d.rect[3] + oy] };
}
// A site's kit (along one front), as one picture: the pieces from the back to the front, the box of their ground
// together, and the foot of its bulkiest piece for the shade it stands in.
function kitSprite(pieces) {
  const arts = pieces.map((k) => ({ k, a: kitArt(k) })).sort((p, q) => p.k.x - p.k.y - (q.k.x - q.k.y));
  const sx = Math.min(...arts.map(({ a }) => a.sx)),
    sy = Math.min(...arts.map(({ a }) => a.sy)),
    w = Math.max(...arts.map(({ a }) => a.sx + a.w)) - sx,
    h = Math.max(...arts.map(({ a }) => a.sy + a.h)) - sy;
  const canvas = new OffscreenCanvas(w, h),
    g = canvas.getContext("2d");
  for (const { a } of arts) g.drawImage(a.canvas, a.sx - sx, a.sy - sy);
  const rect = [Math.min(...arts.map(({ a }) => a.rect[0])), Math.min(...arts.map(({ a }) => a.rect[1])), Math.max(...arts.map(({ a }) => a.rect[2])), Math.max(...arts.map(({ a }) => a.rect[3]))];
  const big = pieces.find((k) => k.kind !== "ladder" && k.kind !== "sheerlegs") || pieces[0];
  const [fx, fy] = toScreen(big.x, big.y);
  return { canvas, sx, sy, w, h, rect, shadow: [Math.round(fx), Math.round(fy), 4] };
}
// The kit at the doors of the sites in a block, to be drawn straight after the piece of the block (`part`, its sprite)
// that holds each site's house: a hundred little things among the houses cost the frame too dear to sort one by one,
// and what stands at a house's foot is drawn with it. (Made again each frame by drawables.)
const kitsByCi = new Map();
export function siteKitsOf(part) {
  const list = kitsByCi.get(part.cid);
  if (!list) return [];
  const [x0, y0, x1, y1] = part.rect;
  return list.filter(([s]) => s.lot.x0 < x1 && s.lot.x1 > x0 && s.lot.y0 < y1 && s.lot.y1 > y0 && (s.lot.x0 + s.lot.x1) / 2 >= x0 && (s.lot.x0 + s.lot.x1) / 2 < x1 && (s.lot.y0 + s.lot.y1) / 2 >= y0 && (s.lot.y0 + s.lot.y1) / 2 < y1).map(([, k]) => k);
}
// The washing on the lines across a courtyard, drawn straight after the piece of the block that holds it, over it and under whatever
// stands in front (the block's own houses cut it already: `wash` on the sprite, buildings.js). Each line is hung once in four
// pictures, each rag in its own step of a slow sway: its lower half a pixel to one side, then back, then to the other; the
// pictures are taken in turn, each line in its own time.
const RAGS = ["#efe9da", "#e6dfcd", "#9ab8d0", "#c4553f", "#efe9da", "#d8b25a", "#6f8fb5", "#e9e4d6"].map(hex);
const ROPE = hex("#6f6254");
const SWAY = [0, 1, 0, -1];
const washFrames = new WeakMap();
export function washOf(part, t) {
  if (!part.wash?.length) return [];
  return part.wash.map((w) => {
    let frames = washFrames.get(w);
    if (!frames) washFrames.set(w, (frames = hang(w)));
    return frames[Math.floor(t * 1.6 + (w.seed % 97) / 24) & 3];
  });
}
function hang(w) {
  const rand = rng(w.seed),
    [ax, ay] = w.a,
    [bx, by] = w.b,
    lo = Math.round(Math.min(ax, bx)),
    hi = Math.round(Math.max(ax, bx));
  const ropeY = (i) => {
    const s = (i - ax) / (bx - ax || 1);
    return Math.round(ay + (by - ay) * s + w.sag * 4 * s * (1 - s));
  };
  // the pieces along the line: a gap of one to four pixels, then a shirt, a sheet or a cloth, three to seven wide, four to eight long
  const rags = [];
  for (let i = lo + 3 + Math.floor(rand() * 3); i < hi - 4; ) {
    const wd = 3 + Math.floor(rand() * 5),
      len = Math.min(HANG - 1, 4 + Math.floor(rand() * 5));
    if (i + wd > hi - 3) break;
    rags.push({ i, wd, len, col: RAGS[Math.floor(rand() * RAGS.length)], phase: Math.floor(rand() * 4) });
    i += wd + 1 + Math.floor(rand() * 4);
  }
  return SWAY.map((_, f) => {
    const canvas = new OffscreenCanvas(w.w, w.h),
      g = canvas.getContext("2d"),
      img = g.createImageData(w.w, w.h),
      px = img.data;
    const put = (i, j, c) => {
      if (i < 0 || j < 0 || i >= w.w || j >= w.h || !w.mask[j * w.w + i]) return;
      const n = (j * w.w + i) * 4;
      px[n] = c[0];
      px[n + 1] = c[1];
      px[n + 2] = c[2];
      px[n + 3] = 255;
    };
    for (let i = lo; i <= hi; i++) put(i, ropeY(i), ROPE);
    for (const r of rags) {
      const dx = SWAY[(f + r.phase) & 3];
      for (let c = 0; c < r.wd; c++) {
        const top = ropeY(r.i + c) + 1;
        for (let k = 0; k < r.len; k++) {
          const sway = k >= r.len >> 1 ? dx : 0;
          // lit on its left, the far edge and the hem in shade; a peg at the top of each end
          const tone = k === 0 && (c === 0 || c === r.wd - 1) ? ROPE : c === 0 ? shade(r.col, 1.04) : c === r.wd - 1 || k === r.len - 1 ? shade(r.col, 0.84) : r.col;
          put(r.i + c + sway, top + k, tone);
        }
      }
    }
    g.putImageData(img, 0, 0);
    return { canvas, sx: w.sx, sy: w.sy, w: w.w, h: w.h, at: w.at };
  });
}

// The site of a building in the works: while the ruin is cleared, a heap of its rubble at the door; from then on the
// builders' kit, one of each, along its fronts (siteKit): a ladder against the wall, the sheerlegs, lime, tiles and
// timber. Each drawn once for the site.
const sitePiles = new Map();
function sitePile(s) {
  const clearing = s.state === "ruin" && !s.phase;
  const key = s.bid * 2 + (clearing ? 0 : 1);
  if (!sitePiles.has(key)) {
    const out = [];
    if (clearing) {
      const [x, y] = [s.b.x, s.b.bbox[1] - 0.7];
      if (onStreet(x, y)) out.push(withShadow(renderRubble(x, y, Math.floor(hash(s.bid, 3, 3) * 1e9)), x, y, 18));
    } else {
      const kit = siteKit(s.b.bbox, onStreet, siteDoors(s.b, buildingLots(s.b), buildings), siteScaffold(s.b.bbox, onStreet));
      if (kit.length) out.push(kitSprite(kit));
    }
    sitePiles.delete(s.bid * 2 + (clearing ? 1 : 0)); // (the other's, if it was made)
    sitePiles.set(key, out);
  }
  return sitePiles.get(key);
}

// ---- boats ----
const boats = [];
const VIEWS = {
  // sprite and mirror for each screen direction: e = lower right, s = lower left, w = upper left, n = upper right
  fragata: { e: ["fragata-s", true], s: ["fragata-s", false], w: ["fragata-w", false], n: ["fragata-n", false] },
  falua: { e: ["falua-s", true], s: ["falua-s", false], w: ["falua-w", false], n: ["falua-n", false] },
  nau: { e: ["nau-e", false], s: ["nau-s", false], w: ["nau-e", true], n: ["nau-s", true] },
};
// Footprint radius of each boat in tiles, for depth sorting and for keeping the lanes apart.
export const BOAT_RAD = { nau: 3, hull: 2.5, caravel: 1.4, fragata: 1.8, falua: 1.2, bote: 0.7, paddle: 1.8, steamer: 2.2, warship: 2.2, cacilheiro: 1.4, tug: 1, cargo: 2.1, container: 2.9, ferry: 1.5, cruise: 2.9 }; // (the long ships kept narrow enough to pass each other on the lanes)
const SIDES = { bote: [3, 0.34], falua: [6, 0.5], fragata: [9, 0.7], caravel: [10, 0.7], nau: [14, 1], hull: [14, 1] }; // how high her side stands, in pixels, and her half-beam, in tiles (the later ships: VESSEL)
export const ANCHORED = [["nau", 30, -28, "nau-e"], ["nau", 120, -28, "nau-s"], ["caravel", 8, -30, "caravel-e"]];
// River traffic: type, lane y, west end, east end, start x, heading east or not.
// The lanes nearest the quay are left to the merchant ships that come in to unload.
// (laid out so that none passes close by a ship at anchor or another lane, and the merchants come in
// clear of them all; where they must cross, the boats give way to each other)
export const LANES = [["fragata", -34.5, -8, 160, 40, true], ["falua", -18, 121, 152, 135, false], ["fragata", -9, 119, 160, 140, true], ["falua", -9.5, 50, 72, 60, true]];
// boats that ply back and forth: a rowing boat between the ships at anchor and the steps of the Cais da Pedra
const FERRIES = [
  { type: "falua", route: [[35, -26], [73.4, -3.9]], speed: 0.5, pause: 25 },
  // rowing boats: out to the ships at anchor and back to the quay, and a pair of fishermen
  { type: "bote", route: [[62, -4], [25, -26]], speed: 0.4, pause: 30 },
  { type: "bote", route: [[104, -4], [120, -23]], speed: 0.4, pause: 40 },
  { type: "bote", route: [[132, -6], [142, -18]], speed: 0.3, pause: 50 },
  { type: "bote", route: [[46, -6], [49, -12]], speed: 0.3, pause: 60 }, // (clear of the foot of the slipways)
];

let city = null;
const merchants = [];
let falua = null;
function addBoats() {
  // (each knows its place in the river's fleet, and is of the kind its era has there: see applyRiver)
  const fleet = fleetFor(year());
  ANCHORED.forEach(([, x, y, still], i) => boats.push({ type: fleet.anchored[i], x, y, still, anchorIx: i }));
  LANES.forEach(([, y, x0, x1, x, east], i) => boats.push({ type: fleet.lanes[i], x, y, route: [[x0, y], [x1, y]], leg: east ? 1 : 0, speed: speedOf(fleet.lanes[i]), lane: i }));
  FERRIES.forEach((f, i) => boats.push({ ...f, type: i ? f.type : fleet.ferry, x: f.route[0][0], y: f.route[0][1], leg: 1, ferry: !i }));
  BERTHS.forEach((b, i) => {
    const m = { type: fleet.merchant, berth: b, x: b.from, y: b.lane, state: "away", wait: i === 0 ? 0 : 30, speed: 2.2, merchant: true, enabled: true };
    merchants.push(m);
    boats.push(m);
  });
  // The first morning: a ship chartered for the rebuilding is already in the river, with timber, stone
  // and iron and no food; the next does not come in till about midday, and the night's fish a little
  // before it. Bread is short until then: what the city does about it is up to its people and
  // its governor.
  merchants[0].wait = 0;
  merchants[0].startX = 20;
  merchants[0].only = "build";
  if (merchants[1]) merchants[1].wait = 90; // in by midday, with what the first edict ordered
  falua = { type: "falua", x: FISH_LANDING.from, y: FISH_LANDING.lane, state: "away", wait: 100, speed: 1.1, fishing: true };
  boats.push(falua);
  city.falua = { state: "away", fish: 0 };
}

// Move a harbour boat along its legs. Returns true when the last leg is done.
// A boat coming into the scene comes in heading where she is going, not the way she last lay.
function entering(b) {
  const [tx, ty] = b.legs[0];
  b.ang = Math.atan2(ty - b.y, tx - b.x);
  b.vx = b.hx = Math.cos(b.ang);
  b.vy = b.hy = Math.sin(b.ang);
  b.dir = null;
  b.held = 0;
}
function sail(b, dt) {
  if (!b.legs.length) return true;
  const last = b.legs.length === 1;
  if (!navigate(b, ...b.legs[0], b.speed, dt, last)) return false;
  if (last) [b.x, b.y] = b.legs[0]; // made fast exactly at her berth
  b.legs.shift();
  return !b.legs.length;
}
const radOf = (b) => BOAT_RAD[b.type] || 1.5;
// Keeping clear. A boat bears away from any other close ahead of her, and always round to starboard,
// so two meeting head on pass each other; if even so she would run into one, she waits; and if she has
// waited long, she backs off to starboard. (Near her own berth or landing she goes straight in.) Moves
// her by s along her way, or less; false if she did not move.
// How quickly each kind of boat can come round, in radians a second.
const TURN = { nau: 0.22, hull: 0.22, fragata: 0.32, caravel: 0.32, falua: 0.5, bote: 0.9, paddle: 0.35, steamer: 0.3, warship: 0.3, cacilheiro: 0.5, tug: 0.7, cargo: 0.25, container: 0.18, ferry: 0.55, cruise: 0.15 };
// Water she can be in: the river, and beyond the edges of the scene the river going on.
const sea = (x, y) => (x < W.x0 + 0.5 || x > W.x1 - 0.5 ? y < -4.5 : waterAt(x, y));
// A boat makes her way towards (tx, ty): she comes round towards it at the rate she can turn, slowing
// to turn; she bears away from land she sees ahead (the quays, the pier, the beach) and from other
// boats; and near her journey's end (`home`, a berth or a landing) she goes straight in, easing. True
// once she is there.
function navigate(b, tx, ty, speed, dt, home) {
  const dx = tx - b.x,
    dy = ty - b.y,
    d = Math.hypot(dx, dy);
  if (d < 0.3) return true;
  b.ang ??= Math.atan2(b.vy ?? 0, b.vx ?? 1);
  const close = home && d < radOf(b) + 3;
  let wx = dx / d,
    wy = dy / d,
    landNear = false;
  if (!close) {
    // land ahead, or on either bow: away from it (dead ahead: to starboard)
    const look = radOf(b) + 1.6;
    for (const [a, w] of [[0, 1.6], [0.55, 1.1], [-0.55, 1.1], [1.1, 0.6], [-1.1, 0.6]]) {
      if (sea(b.x + Math.cos(b.ang + a) * look, b.y + Math.sin(b.ang + a) * look)) continue;
      landNear = true;
      const away = b.ang + (a > 0 ? -1 : 1) * (Math.PI / 2);
      wx += Math.cos(away) * w;
      wy += Math.sin(away) * w;
    }
  }
  const want = Math.atan2(wy, wx);
  let diff = want - b.ang;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  const rate = (TURN[b.type] || 0.6) * (close ? 2 : 1);
  b.ang += Math.max(-rate * dt, Math.min(rate * dt, diff));
  b.vx = Math.cos(b.ang);
  b.vy = Math.sin(b.ang);
  // slower while coming round, and easing in at the end
  // (near land, or coming in, she can come round almost where she is)
  const s = speed * dt * Math.max(close || landNear ? 0.12 : 0.5, Math.cos(Math.min(Math.PI / 2, Math.abs(diff)))) * (home ? Math.min(1, 0.35 + d / 6) : 1);
  if (keepClear(b, Math.min(s, d), dt, close)) wake(b, Math.min(s, d));
  steer(b, dt);
  return false;
}
function keepClear(b, s, dt, home) {
  const vx = b.vx,
    vy = b.vy;
  let ax = 0,
    ay = 0;
  for (const o of boats) {
    if (o === b || !visibleBoat(o)) continue;
    const ox = o.x - b.x,
      oy = o.y - b.y,
      d = Math.hypot(ox, oy) || 1e-6;
    const need = radOf(b) + radOf(o) + 0.8;
    if (d > need + 3) continue;
    const ahead = ox * vx + oy * vy; // how far ahead of her it lies
    if (ahead < -0.5) continue; // astern of her: not hers to avoid
    const side = vx * oy - vy * ox; // and how far to port (+) or starboard (-) of her course
    if (Math.abs(side) > need + 0.5) continue; // well clear of her course
    // bear away from the side it is on (dead ahead: to starboard), the more the nearer
    const w = Math.min(1.8, (need + 3 - d) / 2.5);
    const to = side < -0.15 ? -1 : 1; // to starboard (vy, -vx), unless it lies to starboard: then to port
    ax += vy * w * to;
    ay -= vx * w * to;
  }
  let nx = vx + (home ? 0 : ax),
    ny = vy + (home ? 0 : ay);
  const n = Math.hypot(nx, ny) || 1;
  (nx /= n), (ny /= n);
  // (never onto land: her middle, nor, away from her berth, her bow)
  const free = (x, y) => (home || sea(x + nx * radOf(b) * 0.7, y + ny * radOf(b) * 0.7)) && sea(x, y) && boats.every((o) => o === b || !visibleBoat(o) || Math.hypot(o.x - x, o.y - y) >= radOf(b) + radOf(o) + 0.3 || Math.hypot(o.x - x, o.y - y) >= Math.hypot(o.x - b.x, o.y - b.y));
  if (free(b.x + nx * s, b.y + ny * s)) {
    b.x += nx * s;
    b.y += ny * s;
    b.held = 0;
    return true;
  }
  // held up: after a while she edges off to one side or the other, whichever is open
  if ((b.held = (b.held || 0) + dt) > 2)
    for (const k of [1, -1])
      if (free(b.x + vy * s * 0.7 * k, b.y - vx * s * 0.7 * k)) {
        b.x += vy * s * 0.7 * k;
        b.y -= vx * s * 0.7 * k;
        break;
      }
  return false;
}
// A boat comes round gradually: the heading it shows follows the way it goes, a little behind.
function steer(b, dt) {
  const k = Math.min(1, dt * 1.2);
  b.hx = (b.hx ?? b.vx) + (b.vx - (b.hx ?? b.vx)) * k;
  b.hy = (b.hy ?? b.vy) + (b.vy - (b.hy ?? b.vy)) * k;
}
// The wake: a mark on the water for every stretch she covers (not for every second, so that at speed it
// does not turn into a dotted line), spreading out into a V behind her and fading.
function wake(b, s) {
  b.wakeD = (b.wakeD || 0) + s;
  if (b.wakeD < 0.35) return;
  b.wakeD = 0;
  const stern = b.type === "fragata" ? 1.2 : b.type === "nau" ? 2.2 : 0.9;
  wakes.push({ x: b.x - b.vx * stern, y: b.y - b.vy * stern, px: -b.vy, py: b.vx, age: 0 });
}

const cargoText = (cargo) =>
  Object.entries(cargo)
    .filter(([, n]) => n > 0)
    .map(([g, n]) => `${n} ${resName(g)}`)
    .join(", ");

function stepMerchant(m, dt, t) {
  const b = m.berth;
  if (m.state === "away") {
    if (!m.enabled || (m.wait -= dt) > 0) return;
    m.type = fleetFor(year()).merchant; // (of the river's era as she comes in)
    m.ship = E.newShip(city, b.id, r, m.only);
    m.only = undefined;
    m.x = m.startX ?? b.from;
    m.startX = undefined;
    m.y = b.lane;
    m.legs = [[b.x, b.lane], [b.x, b.y]];
    m.state = "in";
    entering(m);
  } else if (m.state === "in") {
    if (!sail(m, dt, t)) return;
    m.state = "docked";
    m.ship.state = "docked";
    // lie alongside the quay, broadside to the river
    m.vx = b.from < b.x ? 1 : -1;
    m.vy = 0;
    E.note(city, "docked", T("ev.docked", { ship: m.ship.name, from: m.ship.from, berth: T("berth." + b.id), cargo: cargoText(m.ship.cargo) }), { at: [b.x, b.y] });
  } else if (m.state === "docked") {
    steer(m, dt); // coming round to lie alongside
    if (Object.values(m.ship.cargo).some((n) => n > 0)) return;
    m.state = "out";
    m.ship.state = "leaving";
    m.legs = [[b.x, b.lane], [b.from, b.lane]];
    E.note(city, "sailed", T("ev.sailed", { ship: m.ship.name }), { at: [b.x, b.y] });
  } else if (m.state === "out") {
    if (!sail(m, dt, t)) return;
    city.ships.splice(city.ships.indexOf(m.ship), 1);
    m.ship = null;
    m.state = "away";
    m.wait = 6 + r() * 16;
  }
}

// A stage of a ship is done. After the third she is named and her launch announced: the city gathers on
// the beach, and at the hour she slides down the slipway into the river. She lies at anchor a few days,
// a new keel is laid in her place, and the city is the prouder for her.
export function advanceHull(h) {
  if (h.stage < 2) {
    h.work = 0;
    h.stage++;
    h.q = 0;
    h.want = hullKey(h.x, h.y, h.stage, 0, false, h.kind);
    h.d = hullAt(h.x, h.y, h.stage, 0, false, false, h.kind) || h.d;
    E.note(city, "phase", T("ev.hull", { stage: hullStage(h.kind, h.stage) }), { at: [h.x, h.y] });
    return;
  }
  if (h.launchAt) return;
  h.work = HULL_WORK;
  h.name = shipName(h.kind, city.launches || 0);
  h.launchAt = clock.t + DAY * 0.12;
  city.fest = { at: [h.x + 5, h.y + 8], icon: "HAT", until: h.launchAt + DAY * 0.05, what: T("work.launch", { ship: h.name }) };
  const text = T("ev.launchSoon", { ship: h.name });
  E.note(city, "launch", text, { at: [h.x, h.y] });
  hooksRef?.focus?.(h.x, h.y, 1.5, text);
}
// Once a month: the houses wear with the years (each has its own span, twenty to thirty-five years from
// when it was finished), and the city's standing fades unless it is kept up.
let monthT = 0;
function stepMonth(dt) {
  if ((monthT -= dt) > 0) return;
  monthT = DAY;
  city.prestige = (city.prestige || 0) * 0.992;
  const worn = new Map();
  for (const b of buildings) {
    if (b.state !== "done" || b.worn || b.landmark || !["pombal", "praca", "old"].includes(b.style)) continue;
    b.builtT ??= -DAY * 12 * 10 * hash(b.id, 21, 21); // rebuilt in the ten years since the earthquake
    if (clock.t - b.builtT < DAY * 12 * (20 + 15 * hash(b.id, 22, 22))) continue;
    b.worn = true;
    for (const l of buildingLots(b)) l.worn = true;
    worn.set(b.ci, E.districtOf(b.x, b.y));
  }
  for (const ci of worn.keys()) hooksRef?.onLot?.({ ci });
  pave();
  applyRibeira();
  applyArcades();
  const ds = [...new Set(worn.values())];
  for (const d of ds) if (!(city.wornSaid ||= {})[d]) (city.wornSaid[d] = true), E.note(city, "phase", T("ev.worn", { district: districtName(d) }));
  hooksRef?.onMonth?.();
}
let yardT = 0;
function stepHulls(dt) {
  stepMonth(dt);
  if ((yardT -= dt) <= 0) (yardT = 5), raiseYard(false);
  for (const h of hulls) {
    workSparks(h, dt);
    // the drawing follows the work, a tenth at a time
    if (h.stage <= 2 && h.slide === undefined) {
      const q = Math.min(10, Math.floor((h.work / HULL_WORK) * 10));
      if (q !== h.q) (h.q = q), (h.want = hullKey(h.x, h.y, h.stage, q / 10, false, h.kind)), (h.d = hullAt(h.x, h.y, h.stage, q / 10, false, false, h.kind) || h.d);
    }
    if (h.launchAt && clock.t >= h.launchAt && h.slide === undefined) {
      // the water at the foot of the slip must be clear: a ship still lying there is sent on her way first
      const inWay = boats.filter((b) => visibleBoat(b) && Math.hypot(b.x - h.x, b.y - (h.y - 14)) < 7);
      if (inWay.length) {
        for (const b of inWay) if (b.launched) b.until = Math.min(b.until, clock.t + DAY * 0.4);
        continue;
      }
      h.slide = 0;
      h.want = null;
      h.d = hullAt(h.x, h.y, 2, 1, true, true, h.kind); // the shores knocked away: she is free to go
      const text = T("ev.launch", { ship: h.name });
      E.note(city, "workDone", text, { at: [h.x, h.y] });
      hooksRef?.focus?.(h.x, h.y - 4, 1.5, text);
    }
    if (h.slide !== undefined) {
      h.slide = Math.min(1, h.slide + dt / 14);
      // she meets the river as her bow reaches the water: spray thrown up in a fan either side of it
      const bow = h.y - 4 - 14 * h.slide * h.slide;
      if (!h.splashed && waterAt(h.x, bow + 0.6)) {
        h.splashed = true;
        for (let k = 0; k < 46; k++) {
          const side = k % 2 ? 1 : -1;
          splashes.push({ x: h.x + side * (0.5 + Math.random() * 1.4), y: bow + (Math.random() - 0.3) * 1.2, z: WATER_Z, vz: 8 + Math.random() * 16, vx: side * (0.5 + Math.random() * 2), age: 0 });
        }
      }
      if (h.slide >= 1) launched(h);
    }
    if (h.stage > 2 && clock.t > h.keelAt && keelKind()) {
      // a new keel, of the kind the yard builds now
      h.kind = keelKind();
      h.stage = 0;
      h.work = 0;
      h.q = 0;
      h.want = hullKey(h.x, h.y, 0, 0, false, h.kind);
      h.d = hullAt(h.x, h.y, 0, 0, false, true, h.kind);
      E.note(city, "plot", T("ev.keel"), { at: [h.x, h.y] });
    }
  }
  for (let k = boats.length - 1; k >= 0; k--) if (boats[k].launched && clock.t > boats[k].until) boats.splice(k, 1);
}
function launched(h) {
  // afloat where the slip left her: a bare hull, low in the water, to be towed out and fitted with her
  // masts at the anchorage
  const end = slidHull(h);
  const [px, py] = toScreen(h.x, h.y - 14, WATER_Z);
  boats.push({ type: "hull", hull: { canvas: h.d.canvas, w: h.d.w, h: h.d.h, ox: end.sx - px, oy: end.sy - py, clipH: end.clipH }, x: h.x, y: h.y - 14, vx: 0, vy: -1, until: clock.t + DAY * 2, launched: true, name: h.name, kind: h.kind });
  h.d = null;
  h.stage = 3;
  h.slide = undefined;
  h.launchAt = null;
  h.splashed = false;
  h.keelAt = clock.t + DAY * 0.5;
  city.launches = (city.launches || 0) + 1;
  city.prestige = (city.prestige || 0) + 6;
  hooksRef?.onLaunch?.(h);
}
// Water thrown up by a launch, or a wave: drops that fly and fall back.
const splashes = [];
// Where the shipwrights are at work on an iron hull, the riveters' sparks fly; on a steel one, the welders'
// arcs flash. (For the watcher only: no draw on the run's chance.)
const sparks = [];
function workSparks(h, dt) {
  if ((h.kind !== "iron" && h.kind !== "steel") || h.slide !== undefined || h.stage > 2) return;
  if (h.lastWork !== undefined && h.work > h.lastWork) h.busyUntil = clock.t + 1.5;
  h.lastWork = h.work;
  if (!(clock.t < h.busyUntil) || sparks.length > 160) return;
  const steel = h.kind === "steel";
  for (let n = Math.random() < dt * (steel ? 4 : 10) ? 1 : 0; n > 0; n--) {
    const side = Math.random() < 0.5 ? -1 : 1,
      x = h.x + side * (0.7 + Math.random() * 0.4),
      y = h.y - 3.5 + Math.random() * 7,
      z = 10 + Math.random() * 18;
    if (steel) sparks.push({ x, y, z, vx: 0, vy: 0, vz: 0, age: 0, life: 0.18 + Math.random() * 0.2, arc: true });
    else for (let k = 0; k < 7; k++) sparks.push({ x, y, z, vx: side * (0.4 + Math.random() * 1.2), vy: (Math.random() - 0.5) * 1.2, vz: 10 + Math.random() * 25, age: 0, life: 0.4 + Math.random() * 0.4 });
  }
}
// A hull on its way down the slipway: the same drawing, moved along the slip and sinking to the water.
function slidHull(h) {
  const k = h.slide * h.slide; // slow at first, then running
  const dy = -14 * k,
    dz = 10 * k;
  // what has gone below the water is not seen
  return { ...h.d, sx: Math.round(h.d.sx + 16 * dy), sy: Math.round(h.d.sy - 8 * dy + dz), clipH: h.d.h - Math.round(dz), rect: [h.d.rect[0], h.d.rect[1] + dy, h.d.rect[2], h.d.rect[3] + dy] };
}
// Builders at work on a ruin or a timber cage put up scaffolding; it comes down when the stage is done.
let scafT = 0;
function stepScaffolds(dt) {
  if ((scafT -= dt) > 0) return;
  scafT = 1;
  for (const s of city.sites) if (s.b && !s.done && !s.scaffolds?.length && s.workers > 0 && (s.state === "cage" || (s.state === "ruin" && s.phase > 0))) scaffold(s);
  stepBuilding();
}
// A house goes up as the work goes on, and is drawn as it stands: the rubble cleared away, the stone
// walls of the ground floor rising, the timber cage going up storey by storey, the rafters of the roof
// and then its tiles, course by course. A third of each stage at a time (at speed, a stage at a time).
function stepBuilding() {
  for (const s of city.sites) {
    if (!s.b || s.done || (s.state !== "ruin" && s.state !== "cage")) continue;
    const ph = E.phaseOf(s);
    if (!ph) continue;
    const q = anim.fast ? 1 : Math.min(2, Math.floor((s.work / ph.work) * 3));
    const key = `${s.state}:${ph.name}:${q}`;
    if (s.buildKey === key) continue;
    s.buildKey = key;
    // how far this stage stands: for the walls and the frame their height, for the roof its tiles
    const f = ph.name === "clear" || ph.name === "roof" ? q / 3 : (q + 1) / 3;
    for (const l of buildingLots(s.b)) l.build = { ph: ph.name, f };
    if (s.scaffolds?.length) unscaffold(s), scaffold(s); // (the scaffold goes up with the house)
    hooksRef?.onBuild?.(s.b.ci);
  }
}

// The fishing boat comes in with the night's catch for the varinas.
function stepFalua(f, dt, t) {
  const L = FISH_LANDING;
  if (f.state === "away") {
    if ((f.wait -= dt) > 0) return;
    f.x = L.from;
    f.y = L.lane;
    f.legs = [[L.x, L.y]];
    f.state = "in";
    entering(f);
  } else if (f.state === "in") {
    if (!sail(f, dt, t)) return;
    f.state = "docked";
    f.vx = -1;
    f.vy = 0;
    f.stay = 0;
    city.falua = { state: "docked", fish: 24 };
  } else if (f.state === "docked") {
    steer(f, dt);
    f.stay += dt;
    if (city.falua.fish > 0 && f.stay < 90) return;
    f.state = "out";
    city.falua.state = "away";
    f.legs = [[L.from, L.lane]];
  } else if (f.state === "out") {
    if (!sail(f, dt, t)) return;
    f.state = "away";
    f.wait = 50 + r() * 50;
  }
}

const wakes = [];
function stepBoat(b, dt, t) {
  if (b.merchant) return stepMerchant(b, dt, t);
  if (b.fishing) return stepFalua(b, dt, t);
  if (b.launched) return stepLaunched(b, dt);
  if (!b.route) return;
  if (b.wait > 0) return void (b.wait -= dt);
  // to the end of her run, then round (a wide turn) and back
  if (navigate(b, ...b.route[b.leg], b.speed, dt, !!b.pause)) {
    b.leg = 1 - b.leg;
    // at the end of her run: of the river's era from now on
    const want = b.lane !== undefined ? fleetFor(year()).lanes[b.lane] : b.ferry ? fleetFor(year()).ferry : b.type;
    if (want !== b.type) (b.type = want), (b.speed = b.ferry ? b.speed : speedOf(want)), (b.variant = undefined);
    b.wait = b.pause || 0;
  }
}
// A ship just launched is towed out to the anchorage, a bare hull; there her masts are stepped and she is
// rigged; on her last day she sails down the river, a ship.
function stepLaunched(b, dt) {
  const leaving = clock.t > b.until - DAY * 0.4;
  b.anchor ??= [b.x, -9.5]; // off her own slipway, out of the way of the river's traffic
  const [tx, ty] = leaving ? [-14, -9.5] : b.anchor;
  const dx = tx - b.x,
    dy = ty - b.y,
    d = Math.hypot(dx, dy);
  if (d < 0.3) {
    // at the anchorage: fitted out after a while
    if (b.type === "hull" && (b.atAnchor = (b.atAnchor || 0) + dt) > DAY * (yardLevel() >= 3 ? 0.08 : yardLevel() >= 2 ? 0.13 : 0.2)) (b.type = FITTED[b.kind] || "nau"), (b.hull = null), (b.still = b.type === "nau" ? "nau-e" : null), (b.dir = "w");
    return;
  }
  if (leaving && b.type === "hull") (b.type = FITTED[b.kind] || "nau"), (b.hull = null);
  if (leaving) b.still = null;
  navigate(b, tx, ty, leaving ? 0.9 : 0.35, dt, !leaving);
  if (leaving && b.x < -8) b.until = clock.t; // gone down the river, out of the scene
}

// Which picture of her shows: the one for the quarter she heads into, changed only once she is well into
// the new quarter, so she does not flick between two.
function quarter(b) {
  if (b.still) return b.still.slice(-1); // (at anchor, the way her picture lies: "nau-e", "nau-s")
  const hx = b.hx ?? b.vx ?? 1,
    hy = b.hy ?? b.vy ?? 0;
  const sx = hx + hy,
    sy = hx - hy;
  const want = sx >= 0 ? (sy >= 0 ? "e" : "n") : sy >= 0 ? "s" : "w";
  if (!b.dir || (want !== b.dir && Math.min(Math.abs(sx), Math.abs(sy)) > 0.25 * Math.hypot(sx, sy))) b.dir = want;
  return b.dir;
}
function viewOf(b) {
  if (b.still) return [b.still, false];
  const [name, flip] = (VIEWS[b.type] || VIEWS.fragata)[quarter(b)];
  return [b.variant ? `${name}~${b.variant}` : name, flip];
}
// Her picture placed on the water: by its waterline and its middle there.
function placed(name, flip, px, py, bob) {
  const i = img[name],
    S = SHIP[name] || { ax: i.width / 2, ay: i.height - 5 };
  return { canvas: i, flip, ship: S, sx: Math.round(px - (flip ? i.width - 1 - S.ax : S.ax)), sy: Math.round(py - S.ay + bob), w: i.width, h: i.height, water: [flip ? i.width - 1 - S.ax : S.ax, S.ay] };
}
function boatDrawable(b, t) {
  const [px, py] = toScreen(b.x, b.y, WATER_Z);
  // each boat rides the swell at its own slow pace; in a tremor the river heaves
  b.phase ??= Math.random() * 6;
  const heave = city.quake && clock.t - city.quake.t < 30 ? 3 : 1.5;
  const bob = Math.round(Math.sin(t * (0.7 + (b.phase % 1) * 0.4) + b.phase) * heave);
  const rad = BOAT_RAD[b.type] || 2.5;
  let d;
  b.variant ??= b.type === "fragata" ? Math.floor(Math.random() * 4) : b.type === "falua" || b.type === "bote" ? Math.floor(Math.random() * 3) : 0;
  if (b.type === "bote") {
    // a rowing boat: along whichever way she goes, the oars dipping as she moves
    const along = Math.abs(b.hx ?? b.vx ?? 1) >= Math.abs(b.hy ?? b.vy ?? 0) ? "x" : "y";
    const r = rowboats[`${along}${b.variant}${b.wait > 0 ? 0 : Math.floor(t * 2.4 + b.phase) % 2}`];
    d = { canvas: r.canvas, w: r.w, h: r.h, sx: Math.round(px + r.sx), sy: Math.round(py + r.sy + bob * 0.5), water: [-r.sx, -r.sy], axis: along === "x" ? 0.5 : -0.5 };
  } else if (b.type === "hull") d = { canvas: b.hull.canvas, w: b.hull.w, h: b.hull.h, sx: Math.round(px + b.hull.ox), sy: Math.round(py + b.hull.oy + bob), clipH: b.hull.clipH, water: [-b.hull.ox, -b.hull.oy] };
  else if (VESSELS.includes(b.type)) {
    // a ship of the later years, drawn by the code for the way she heads; a steamer smokes from her funnel
    const dir = quarter(b),
      s = vesselImage(b.type, dir);
    d = { canvas: s.canvas, w: s.w, h: s.h, sx: Math.round(px + s.sx), sy: Math.round(py + s.sy + bob), water: [-s.sx, -s.sy] };
    b.funnel = SMOKES.has(b.type) ? funnelTop(b.type, dir) : null;
  } else {
    const [name, flip] = viewOf(b);
    d = placed(name, flip, px, py, bob);
    // coming round: the old view gives way to the new over a moment
    const key = name + flip;
    if (b.viewKey && b.viewKey !== key) (b.prevView = b.viewKey === "hull" ? b.lastHull : [b.viewName, b.viewFlip]), (b.viewT = t);
    b.viewKey = key;
    b.viewName = name;
    b.viewFlip = flip;
    const k = (t - (b.viewT ?? -9)) / 0.35;
    if (k < 1 && b.prevView) {
      d.prev = Array.isArray(b.prevView) ? placed(b.prevView[0], b.prevView[1], px, py, bob) : { ...b.prevView, sx: Math.round(px + b.prevView.ox), sy: Math.round(py + b.prevView.oy + bob) };
      d.mix = k;
    }
  }
  if (b.type === "hull") (b.viewKey = "hull"), (b.lastHull = { ...b.hull });
  if (!VESSELS.includes(b.type)) b.funnel = null;
  // (for her shadow: where she meets the water, the way she lies, the height of her side and her breadth)
  d.axis ??= ["e", "w"].includes(quarter(b)) ? 0.5 : -0.5;
  Object.assign(d, { rect: [b.x - rad, b.y - rad, b.x + rad, b.y + rad], boat: b, foot: [Math.round(px), Math.round(py)], side: SIDES[b.type] || (VESSEL[b.type] ? [VESSEL[b.type].F, VESSEL[b.type].B] : [8, 0.7]) });
  b.drawn = d; // for the pennant and the crew, drawn over it
  return d;
}
const visibleBoat = (b) => !(b.state === "away");
export const boatsForTest = () => boats.filter(visibleBoat); // (for checking from the console that no two run into each other)

// ---- water glints, gulls and smoke ----
const glints = [];
const swells = [];
const gulls = [];
const smokes = [];
const puffs = [];
// The chimneys with a fire lit under them: one house in sixteen, chosen again whenever a block is rebuilt.
const lit = new WeakMap();
// the funnels of the steamers on the river, smoking: [x, y, z, tag, coal] (see vessels)
function funnels() {
  const out = [];
  for (const b of boats) if (b.funnel && visibleBoat(b)) out.push([b.x + b.funnel[0], b.y + b.funnel[1], WATER_Z + b.funnel[2], "boat", true]);
  return out;
}
function hearths() {
  const out = [];
  for (const c of complexes) {
    if (!c.chimneys || !c.shown) continue;
    let some = lit.get(c.chimneys);
    if (!some) lit.set(c.chimneys, (some = c.chimneys.filter(([x, y]) => hash(Math.floor(x * 4), Math.floor(y * 4), 31) < 0.06)));
    out.push(...some);
  }
  return out;
}
function addAmbient() {
  // (over the whole river, shown or not: those on a part not on show are not drawn)
  for (let k = 0; k < 6000 && glints.length < 700; k++) {
    const x = W.x0 + r() * (W.x1 - W.x0),
      y = W.y0 + r() * -W.y0;
    if (waterAt(x, y) && noise(x * 0.05, y * 0.35, 30) > 0.6) glints.push({ x, y, p: r() * 10, len: 2 + Math.floor(r() * 2) });
  }
  // and as many again three times over, for when the sun is low: not by the river's chance, which others go on to use.
  // `k`: how late a glint comes out as the river's store of them is drawn on (see glintWeight), the first lot first of all.
  // In that order, so a frame need only go as far as the hour lets it.
  glints.forEach((g, n) => (g.k = hash(n, 3, 61) * 0.25));
  for (let n = 0, more = glints.length * 3; more > 0 && n < 40000; n++) {
    const x = W.x0 + hash(n, 1, 62) * (W.x1 - W.x0),
      y = W.y0 + hash(n, 2, 62) * -W.y0;
    if (!waterAt(x, y) || noise(x * 0.05, y * 0.35, 30) < 0.42) continue;
    glints.push({ x, y, p: hash(n, 3, 62) * 10, len: 2 + Math.floor(hash(n, 4, 62) * 2), k: 0.25 + hash(n, 5, 62) * 0.75 });
    more--;
  }
  // and the river past the map, thinner: else the sun's path would stop at the map's south edge
  for (let n = 0, more = 6000; more > 0 && n < 40000; n++) {
    const x = -150 + hash(n, 1, 64) * 450,
      y = -130 + hash(n, 2, 64) * 170;
    if (!beyondRiver(x, y) || noise(x * 0.05, y * 0.35, 30) < 0.42) continue;
    glints.push({ x, y, p: hash(n, 3, 64) * 10, len: 2 + Math.floor(hash(n, 4, 64) * 2), k: hash(n, 5, 64) });
    more--;
  }
  for (const g of glints) (g.at = toScreen(g.x, g.y, WATER_Z)), (g.gold = 3 + Math.floor(hash(g.x * 64, g.y * 64, 63) * 5));
  glints.sort((a, b) => a.k - b.k);
  for (let k = 0; k < 4000 && swells.length < 360; k++) {
    const x = W.x0 + Math.random() * (W.x1 - W.x0),
      y = W.y0 + Math.random() * -W.y0;
    if (waterAt(x, y)) swells.push({ x, y, p: Math.random() * 6, len: 4 + Math.floor(Math.random() * 6) });
  }
  for (let k = 0; k < 14; k++) gulls.push({ cx: 10 + r() * 130, cy: -32 + r() * 30, rx: 4 + r() * 10, ry: 3 + r() * 6, z: 40 + r() * 50, p: r() * 6, w: 0.08 + r() * 0.1 });
  smokes.push([32, 12.8, 10, "yard"]); // tar cauldron in the shipyard
}

// Props of the works the governor orders, and the oil lamps when he has them lit.
const eraProps = [];
const lamps = [];
export const era = { applied: [] };
// Where oil lamps can stand: round the square, along the quay and the main streets.
const LAMP_SPOTS = [];
for (let x = 61; x <= 91; x += 5) LAMP_SPOTS.push([x, 4.2], [x, 35.2]);
for (let y = 9; y <= 31; y += 5.5) LAMP_SPOTS.push([59.7, y], [92.3, y]);
for (const x of [64.75, 76.5, 87.75, 103.5, 116.9, 48.5, 12, 25, 38]) for (let y = 49; y < 90; y += 7) LAMP_SPOTS.push([x + 0.9, y]);
for (const y of [46.2, 62.2, 78.2]) for (let x = 4; x < 150; x += 8) LAMP_SPOTS.push([x, y + 0.9]);
for (let x = 48; x < 150; x += 9) LAMP_SPOTS.push([x, 3]);

// A sprite drawn about its footprint centre (see ANCHOR), standing on the ground.
function anchored(name, x, y, L, Wd) {
  const i = img[name],
    [ax, ay] = ANCHOR[name] || [i.width / 2, i.height - 4];
  const [px, py] = toScreen(x, y);
  return { canvas: i, sx: Math.round(px - ax), sy: Math.round(py - ay), w: i.width, h: i.height, rect: [x - L / 2, y - Wd / 2, x + L / 2, y + Wd / 2], shadow: [Math.round(px), Math.round(py), Math.round(L * 10)] };
}

// ---- public works and campaigns ----
// A work the governor orders goes up behind scaffolding and a fence; the builders bring its goods and do
// its labour like a house's. Finished, it changes the city, and the city comes out to see it.
export function startWork(kind, district, at, quiet = false) {
  let s = makeWork(kind, district, at);
  // a block taken meanwhile for something else: the next free one, in the same part of town if there is one
  if (s.block && complexes[s.ci]?.taken && !quiet) {
    const alt = possibleWorks(city).filter((w) => w.kind === kind).sort((a, b) => (a.district === district ? 0 : 1) - (b.district === district ? 0 : 1))[0];
    if (!alt) return null;
    s = makeWork(kind, alt.district, alt.at);
  }
  if (city.sites.some((q) => q.id === s.id) || (city.worksDone || []).includes(s.id)) return null;
  if (s.block) claimBlock(s, quiet);
  city.sites.push(s);
  const { x0, y0, x1, y1 } = s.lot;
  s.scaffolds = [];
  if (kind === "arcadeMarket")
    for (const a of ARCADE_SHOPS) {
      const sc = withShadow(scaffoldAt(a.x, a.y - 0.2, 20), a.x, a.y - 0.2, 14);
      s.scaffolds.push(sc);
      eraProps.push(sc);
    }
  else if (!["arch", "lamps", "seawall", "pave", "gantry", "riverfront"].includes(kind)) {
    for (const [x, y] of [[x0 - 0.3, y0 - 0.3], [x1 + 0.3, y0 - 0.3]]) {
      const sc = withShadow(scaffoldAt(x, y, kind.startsWith("statue") ? 46 : kind === "market" ? 40 : 24), x, y, 14);
      s.scaffolds.push(sc);
      eraProps.push(sc);
    }
    fenceOff(x0, y0, x1, y1);
  }
  if (!quiet) {
    const text = T("ev.workBegun", { work: T("work." + kind), district: districtName(district) });
    E.note(city, "work", text, { at: [s.x, s.y] });
    hooksRef?.focus?.(s.x, s.y, 1.5, text);
  }
  return s;
}
// Close a patch to walkers, moving anyone standing in it to the nearest open ground.
function fenceOff(x0, y0, x1, y1) {
  blockRect(x0, y0, x1 - 0.25, y1 - 0.25);
  for (const p of people) {
    if (p.inside || p.x < x0 - 0.3 || p.x > x1 + 0.3 || p.y < y0 - 0.3 || p.y > y1 + 0.3) continue;
    stepAside(p);
  }
}
// Someone standing where walkers are now kept off steps out, to open ground that leads somewhere (not
// into a corner the new fence has just shut in), and thinks again about where they were going.
function stepAside(p) {
  if (!stepOut(p)) {
    const c = nearestWalk(p.x, p.y, 8);
    if (c >= 0) [p.x, p.y] = cellXY(c);
  }
  p.path = null;
  p.task = null;
}
export function finishWork(s, quiet = false) {
  unscaffold(s);
  const { x0, y0, x1, y1 } = s.lot;
  if (!["arch", "lamps", "arcadeMarket", "seawall", "pave", "gantry", "riverfront"].includes(s.job) && !s.block) rewalk(x0, y0, x1, y1); // the fence comes down
  if (YARD_WORKS.includes(s.job)) ((city.yardDone ||= {})[s.job] ??= year()), applyRibeira(); // the Ribeira's next step
  if (s.block) finishBlock(s, quiet);
  if (s.job?.startsWith("fate")) finishFate(s);
  switch (s.job) {
    case "statue":
    case "statueSaint":
    case "statueCommerce":
      eraProps.push(anchored(STATUES[s.job], ...STATUE, 1.6, 1.6));
      block(...STATUE, 0.9);
      break;
    case "arch": {
      for (const w of archWorks) props.includes(w) && props.splice(props.indexOf(w), 1);
      const b = findBuilding(/Arco do Triunfo/);
      if (b) setBuilding(b, "done"), hooksRef?.onLot?.({ ci: b.ci });
      break;
    }
    case "columns":
      for (const [x, y] of COLUMNS) eraProps.push(renderColumn(x, y)), block(x, y, 0.3);
      break;
    case "fountain":
      // a new fountain: the water carriers of the district go to it from now on
      eraProps.push(withShadow(fountainAt(s.x, s.y), s.x, s.y, 20));
      FOUNTAINS.push([s.x, s.y]);
      block(s.x, s.y, 0.75);
      break;
    case "lamps":
      lightDistrict(s.district);
      break;
    case "market": {
      // the covered market: iron and glass over the Figueira; the stalls of the Terreiro close
      venue.kind = "hall";
      const [mx0, my0, mx1, my1] = MERCADO_HALL;
      era.hall = withShadow(renderMarketHall(mx0, my0, mx1, my1), (mx0 + mx1) / 2, my0, 0);
      eraProps.push(era.hall);
      fenceOff(mx0, my0, mx1, my1); // walled in; whoever stood there steps out
      hooksRef?.onMarket?.();
      city.squareFate ||= "market"; // a market square it is
      break;
    }
    case "arcadeMarket":
      moveMarketToArcades();
      break;
    case "seawall":
      // the embankment along the quay, leaving the steps, the pier, the landing and the gangway open
      city.seawall = true;
      for (const [a, b] of [[44.5, 72.3], [79.7, 97.6], [102.4, 111.8], [114.8, 120.8], [124.2, 151.5]]) eraProps.push(withShadow(renderParapet(a, b), (a + b) / 2, 0.2, 0)), blockRect(a, 0, b, 0.3);
      break;
    case "pave":
      city.paved ||= year();
      pave(false);
      break;
    case "pumps":
      city.pumps = true;
      eraProps.push(withShadow(renderPumpHouse(s.x, s.y), s.x, s.y, 20));
      block(s.x, s.y, 0.8);
      break;
  }
  city.worksMade = (city.worksMade || 0) + (quiet ? 0 : 1);
  if (!quiet) city.prestige = (city.prestige || 0) + 4;
  if (quiet) return;
  // the inauguration: a crowd gathers for part of a day
  const text = T("ev.workDone", { work: T("work." + s.job), district: districtName(s.district) });
  E.note(city, "workDone", text, { at: [s.x, s.y] });
  if (s.job !== "lamps") city.fest = { at: [s.x, s.y + (s.job === "market" ? -6 : -3)], icon: "HAT", until: clock.t + DAY * 0.12, what: T("work." + s.job) };
  hooksRef?.focus?.(s.x, s.y, 1.5, text);
}
// The arcades of the Terreiro's wings, as the years have them (buildings.js arcadeLife): from the 1850s more
// shops with glazed fronts and painted boards, and café tables out on the square in front of the north
// wing; from the 1950s lit shop windows. The wings are drawn again when it changes.
let arcadeShown = 0;
const cafeTables = [];
function applyArcades() {
  const y = year(),
    era = y >= 1950 ? 2 : y >= 1850 ? 1 : 0;
  if (era === arcadeShown) return;
  arcadeShown = era;
  complexes.forEach((c, ci) => {
    if (!c.lots.some((l) => l.style === "praca")) return;
    for (const l of c.lots) if (l.style === "praca") l.arcade = era;
    hooksRef?.onLot?.({ ci });
  });
  if (era && !cafeTables.length)
    CAFES.forEach(([x, y], i) => {
      const s = withShadow(renderCafeTable(x + 0.8, y - 0.5, hex(["#b0443a", "#3f6b4a"][i % 2])), x + 0.8, y - 0.5, 12);
      eraProps.push(s);
      cafeTables.push(s);
    });
}
// The Terreiro's ground, as the years and the city's own work have it (see pavingFor); the square drawn
// again when it changes. Paved by the years rather than by the city, it is said in the ledger.
function pave(said = true) {
  // the footways of the Augusta and round the arcades in calçada from 1850 (footwaysFor)
  const f = footwaysFor(year());
  if (f !== paving.footways) {
    paving.footways = f;
    for (const r of CALCADA_WAYS) hooksRef?.onGround?.(r);
  }
  const v = pavingFor(year(), city.paved);
  if (v === paving.praca) return;
  if (said && v === "calcada" && !city.paved) E.note(city, "phase", T("ev.pavedByYears"));
  paving.praca = v;
  hooksRef?.onGround?.(PRACA_AREA);
}
// The market moves under the north arcade: the stalls come off the square, which is clear again, and the
// four trades open in four of its arches, the stallholders with them.
export function moveMarketToArcades() {
  if (venue.kind === "arcades") return;
  venue.kind = "arcades";
  marketMovedTo("arcades");
  for (const s of STALLS) rewalk(s.x - 0.75, s.y - 0.75, s.x + 0.75, s.y + 0.75);
  if (!arcadeStalls.length)
    for (const s of ARCADE_SHOPS) arcadeStalls.push({ s, levels: [0, 1, 2].map((k) => withShadow(renderArcadeStall(s.x, s.y, s.look, k), s.x, s.y - 0.4, 16)) });
  // the arches they take are fitted out: shelves of the trade's goods, a painted board
  const cis = new Set();
  complexes.forEach((c, ci) =>
    c.lots.forEach((l) => {
      if (l.style !== "praca" || Math.abs(l.y0 - 36) > 0.01) return;
      const mine = ARCADE_SHOPS.filter((s) => s.x > l.x0 && s.x < l.x1).map((s) => [s.x, s.look]);
      if (mine.length) (l.shops = mine), cis.add(ci);
    }),
  );
  for (const ci of cis) hooksRef?.onLot?.({ ci });
  if (firstDrawn) for (const st of arcadeStalls) for (const d of st.levels) d.born = anim.t; // set up before their eyes
  hooksRef?.onArcades?.();
}

// ---- a block given over to one great building ----
// The block's families are found homes elsewhere, the houses being built in it are given up, and its
// lots become one site: foundations, then the walls in their timber cage, then the roof, then finished.
function claimBlock(s, quiet) {
  const c = complexes[s.ci];
  if (c.taken) return;
  c.taken = true;
  const W = WORKS[s.job];
  const bids = [...new Set(c.lots.map((l) => l.b))];
  if (!quiet) hooksRef?.rehouse?.(bids, T("work." + s.job));
  for (let k = city.sites.length - 1; k >= 0; k--) {
    const q = city.sites[k];
    if (!q.job && q.b && bids.includes(q.bid)) unscaffold(q), city.sites.splice(k, 1);
  }
  const [x0, y0, x1, y1] = c.bbox;
  const main = buildings[c.lots[0].b];
  c.lots.forEach((l, k) => {
    if (k) return Object.assign(l, { x1: l.x0, y1: l.y0, state: "plan" });
    Object.assign(l, { x0, y0, x1, y1, state: "plan", pavilion: ["theatre", "palace", "praca", "warehouse"].includes(W.style), style: W.style || "pombal", eave: W.eave || l.eave, color: W.color ? hex(W.color) : l.color, roof: W.roof || l.roof, slope: W.slope ?? l.slope, cap: W.cap ?? l.cap, tiles: undefined });
  });
  for (const bid of bids) Object.assign(buildings[bid], { state: "plan", opened: true, gone: bid !== main.id });
  Object.assign(main, { name: T("work." + s.job), project: s.job, bbox: [x0, y0, x1, y1], x: (x0 + x1) / 2, y: (y0 + y1) / 2, style: W.style || "pombal" });
  c.parts = [c.bbox];
  c.holes = [];
  paint(M.SITE, x0, y0, x1, y1);
  hooksRef?.onLot?.({ ci: s.ci });
  hooksRef?.onGround?.(c.bbox);
}
// A stage of a great building done: it shows as its timber cage going up, and finished at the end.
export function workPhase(s) {
  if (!s.block || WORKS[s.job].garden || s.phase < 1) return;
  complexes[s.ci].lots[0].state = "cage";
  hooksRef?.onLot?.({ ci: s.ci });
}
// The front door of a building on a block: the middle of its first side on open ground.
function frontDoor([x0, y0, x1, y1]) {
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2;
  return [[cx, y0 - 0.6], [x1 + 0.6, cy], [x0 - 0.6, cy], [cx, y1 + 0.6]].find(([x, y]) => [M.STREET, M.SQUARE, M.QUAY].includes(matAt(x, y))) || [cx, y0 - 0.6];
}
function finishBlock(s, quiet) {
  if (!complexes[s.ci].taken) claimBlock(s, true);
  const c = complexes[s.ci],
    l = c.lots[0],
    W = WORKS[s.job];
  if (W.garden) {
    l.state = "plan";
    layGarden(c.bbox);
  } else {
    l.state = "done";
    buildings[l.b].state = "done";
    paint(M.LOT, ...c.bbox);
  }
  hooksRef?.onLot?.({ ci: s.ci });
  hooksRef?.onGround?.(c.bbox);
  // what it does for the city
  const door = frontDoor(c.bbox);
  (city.projects ||= {})[s.job] = door;
  if (!quiet) hooksRef?.refreshHomes?.();
}
// A garden in the formal manner: gravel walks in a cross and all round, four parterres behind their hedges (kept
// off, as they were), an avenue of trees round the outside with benches between them, and a fountain where the
// walks meet.
function layGarden([x0, y0, x1, y1], quietGround) {
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2,
    IN = 1.7, // the walk round the outside, with its trees
    WALK = 0.85; // half the width of the walks that cross
  paint(M.GRAVEL, x0, y0, x1, y1);
  const beds = [
    [x0 + IN, y0 + IN, cx - WALK, cy - WALK],
    [cx + WALK, y0 + IN, x1 - IN, cy - WALK],
    [x0 + IN, cy + WALK, cx - WALK, y1 - IN],
    [cx + WALK, cy + WALK, x1 - IN, y1 - IN],
  ];
  for (const [a, b, c, d] of beds) paint(M.GRASS, a, b, c, d);
  rewalk(x0, y0, x1, y1);
  beds.forEach(([a, b, c, d], k) => {
    if (c - a < 1.6 || d - b < 1.6) return; // (on a narrow plot, plain lawn: no room for hedges and flowers)
    const art = renderParterre(c - a, d - b, k + Math.round(x0));
    const [px, py] = toScreen(a, b);
    eraProps.push({ canvas: art.canvas, sx: Math.round(px + art.sx), sy: Math.round(py + art.sy), w: art.w, h: art.h, rect: [a, b, c, d], zs: art.zs });
    fenceOff(a, b, c, d);
  });
  // the avenue, a little in from the edge, and a bench in every other gap
  const line = (from, to, at, along) => {
    let k = 0;
    for (let u = from + 0.9; u < to - 0.6; u += 2.3, k++) {
      const [x, y] = along === "x" ? [u, at] : [at, u];
      const mid = along === "x" ? cx : cy;
      if (Math.abs(u - mid) < 1.3) continue; // the walks stay open
      eraProps.push(treeAt(x, y, Math.floor(hash(Math.round(x * 3), Math.round(y * 3), 77) * 3)));
      block(x, y, 0.3);
      const [bx, by] = along === "x" ? [u + 1.15, at] : [at, u + 1.15];
      if (k % 2 === 0 && u + 1.15 < to - 1 && Math.abs(u + 1.15 - mid) > 1.3) {
        const art = renderBench(along);
        const [px, py] = toScreen(bx, by);
        eraProps.push({ canvas: art.canvas, sx: Math.round(px + art.sx), sy: Math.round(py + art.sy), w: art.w, h: art.h, rect: [bx - 0.4, by - 0.4, bx + 0.4, by + 0.4], shadow: [Math.round(px), Math.round(py), 12] });
        block(bx, by, 0.3);
      }
    }
  };
  line(x0, x1, y0 + 0.85, "x");
  line(x0, x1, y1 - 0.85, "x");
  line(y0 + 1.7, y1 - 1.7, x0 + 0.85, "y");
  line(y0 + 1.7, y1 - 1.7, x1 - 0.85, "y");
  const f = renderGardenFountain(cx, cy);
  f.after = (ctx, t) => gardenWater(ctx, cx, cy, t);
  eraProps.push(withShadow(f, cx, cy, 26));
  FOUNTAINS.push([cx, cy]);
  block(cx, cy, 0.98);
  for (const [x, y] of [[cx - 2.6, cy], [cx + 2.6, cy], [cx, cy - 2.6], [cx, cy + 2.6]]) STROLL.push([x, y]);
  keepReachable();
  if (!quietGround) hooksRef?.onGround?.([x0, y0, x1, y1]);
}
let treeArt = null;
function treeAt(x, y, v) {
  treeArt ||= [renderTree("orange", 0), renderTree("green2", 1), renderTree("cypress", 2)]; // (an avenue of oranges and cypresses among the rounder trees)
  const art = treeArt[v % 3];
  const [px, py] = toScreen(x, y);
  return { canvas: art.canvas, sx: Math.round(px + art.sx), sy: Math.round(py + art.sy), w: art.w, h: art.h, rect: [x - 0.25, y - 0.25, x + 0.25, y + 0.25], shadow: [Math.round(px), Math.round(py), Math.round(art.w * 0.45)] };
}

// ---- what the Terreiro do Paço becomes ----
function finishFate(s) {
  const lots = (re, fn) => {
    for (const b of buildings.filter((q) => re.test(q.name))) {
      for (const l of buildingLots(b)) fn(l, b);
      hooksRef?.onLot?.({ ci: b.ci });
    }
  };
  if (s.job === "fatePombal") {
    // Pombal's square as he drew it: the east wing and its tower finished
    for (const b of buildings.filter((q) => q.style === "praca" && q.state === "cage")) setBuilding(b, "done"), hooksRef?.onLot?.({ ci: b.ci });
    city.squareFate = "pombal";
  } else if (s.job === "fatePalace") {
    // the King's palace rebuilt on the west side: taller, its front in the new manner, its tower higher
    lots(/Paço da Ribeira/, (l) => Object.assign(l, { style: "palace", eave: 64, color: hex("#dfae9c"), roof: "slate", cap: 24 }));
    lots(/Torreão do Paço/, (l) => Object.assign(l, { eave: 100, cap: 56 }));
    city.squareFate = "palace";
  } else if (s.job === "fateGarden") {
    // a garden on the square: four lawns round the middle, planted with trees, the walks between them open
    // (clear of the market stalls by the river, the notice board and the soldiers' post)
    for (const [x0, y0, x1, y1] of [[61, 19.5, 72, 30.5], [80, 19.5, 91, 30.5], [61, 6, 71, 15]]) layGarden([x0, y0, x1, y1], true);
    hooksRef?.onGround?.([59, 3.5, 93, 36]);
    city.squareFate = "garden";
  }
}

// Every few seconds the public granary, if the city has one, puts by grain when there is plenty and opens
// its doors when the market runs out.
let granaryT = 0;
function stepGranary(dt) {
  if (!city.projects?.granary || (granaryT -= dt) > 0) return;
  granaryT = 5;
  const g = (city.granary ||= { grain: 0 });
  if (city.stock.grain > 30 && g.grain < 60) (city.stock.grain -= 1), (g.grain += 1);
  else if (city.stock.grain < 2 && g.grain >= 8) {
    g.grain -= 8;
    city.stock.grain += 8;
    E.note(city, "restock", T("ev.granary"), { at: city.projects.granary });
  }
}

// Oil lamps along a district's streets, burning the city's olive oil.
function lightDistrict(id) {
  const [x0, y0, x1, y1] = districtRect(id);
  for (const [x, y] of LAMP_SPOTS) {
    if (x < x0 || x >= x1 || y < y0 || y >= y1 || hash(Math.floor(x), Math.floor(y), 5) < 0.45) continue;
    if (![M.STREET, M.SQUARE, M.QUAY].includes(matAt(x, y))) continue;
    const s = propSprite("lamp-oil", x, y, { rad: 0.2, lift: 1 });
    lamps.push({ x, y, s, z: s.h - 4 });
    s.light = toScreen(x, y, s.h - 4).map(Math.round); // where its flame is: its light is drawn from there
    eraProps.push(s);
  }
  (city.lit ||= []).includes(id) || city.lit.push(id);
}
// A campaign over a district: clearing its ruins faster, or doing up its houses a few at a time.
export function startCampaign(c, quiet = false) {
  // a campaign has its season: three days to clear ruins, five to do up houses
  city.campaign = { ...c, left: c.kind === "renovate" ? 6 : 0, until: clock.t + DAY * (c.kind === "clear" ? 3 : 5) };
  if (c.kind === "renovate" && city.petitions?.[c.district]) city.petitions[c.district].renovate = 0; // what they asked for
  if (quiet) return;
  const text = T(c.kind === "clear" ? "ev.clearBegun" : "ev.renovateBegun", { district: districtName(c.district), look: T("look." + (c.look || "paint")) });
  E.note(city, "work", text);
  const [x0, y0, x1, y1] = districtRect(c.district);
  hooksRef?.focus?.((x0 + x1) / 2, (Math.max(y0, -60) + y1) / 2, 1, text);
}
// A campaign the people voted for while another was under way waits its turn.
export function requestCampaign(c) {
  if (city.campaign) (city.campaignQueue ||= []).push(c);
  else startCampaign(c);
}
let campT = 0;
function stepCampaign(dt) {
  if (!city.campaign && city.campaignQueue?.length) startCampaign(city.campaignQueue.shift());
  const c = city.campaign;
  if (!c || (campT -= dt) > 0) return;
  campT = 8;
  const [x0, y0, x1, y1] = districtRect(c.district);
  const inD = (s) => s.x >= x0 && s.x < x1 && s.y >= y0 && s.y < y1;
  const over = clock.t > (c.until ?? Infinity);
  if (c.kind === "clear") {
    const ruins = city.sites.filter((s) => !s.done && s.state === "ruin" && s.phase === 0 && s.b?.shown && inD(s));
    for (const s of ruins) s.boost = over ? 1 : 2.5;
    if (!ruins.length) (city.campaign = null), E.note(city, "workDone", T("ev.cleared", { district: districtName(c.district) }));
    else if (over) (city.campaign = null), E.note(city, "workDone", T("ev.campaignOver", { district: districtName(c.district) }));
    return;
  }
  if (over) c.left = 0; // its season is over: the houses begun are finished, no more are started
  const active = city.sites.filter((s) => !s.done && s.state === "renovate" && inD(s));
  if (c.left <= 0) {
    if (!active.length) (city.campaign = null), E.note(city, "workDone", T("ev.renovated", { district: districtName(c.district), look: T("look." + c.look) }));
    return;
  }
  if (active.length >= 3) return;
  // the worn houses first: those the campaign is for
  const worn = buildings.filter((b) => b.worn && b.shown && inD(b) && renewable(b) && !city.sites.some((s) => s.bid === b.id && !s.done));
  for (let k = 0; k < 60; k++) {
    const b = worn.length && k < 40 ? worn[Math.floor(r() * worn.length)] : buildings[Math.floor(r() * buildings.length)];
    if (!b.shown || !renewable(b) || !inD(b) || city.sites.some((s) => s.bid === b.id && !s.done)) continue;
    const l = buildingLots(b)[0];
    const look = c.look === "tiles" ? !l.tiles && { tiles: E.TILE_KINDS[Math.floor(r() * E.TILE_KINDS.length)] } : c.look === "storey" ? !l.raised && l.eave < 70 && { eave: l.eave + 12, raised: true } : { color: hex(E.FRESH[Math.floor(r() * E.FRESH.length)]), repainted: true };
    // only a front on a street can take scaffolding and a crowd of builders
    if (!look || matAt(b.x, b.bbox[1] - 0.55) !== M.STREET) continue;
    const s = E.makeSite(b.id, "renovate");
    s.look = look;
    city.sites.push(s);
    scaffold(s);
    c.left--;
    hooksRef?.onRenovate?.(s); // the people of the house move out for the works
    E.note(city, "plot", T("ev.renovating", { district: districtName(s.district) }), { at: [s.x, s.y] });
    return;
  }
}

// Light from the street lamps, added over the dark of night.
export function drawLights(ctx, v, dark) {
  if (!dark) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  // a fire lights up the street round it
  for (const f of city.fires || []) {
    const [sx, sy] = toScreen(f.x, f.y, 20);
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, 70);
    g.addColorStop(0, `rgba(255,150,70,${(0.6 * dark * Math.min(1, f.heat + 0.3)).toFixed(2)})`);
    g.addColorStop(1, "rgba(255,150,70,0)");
    ctx.fillStyle = g;
    ctx.fillRect(sx - 70, sy - 70, 140, 140);
  }
  // (the lamps' own light is drawn with them, in main.js, so that what stands in front of a lamp hides it)
  ctx.restore();
}

export function initLife(c, hooks = {}) {
  city = c;
  hooksRef = hooks;
  hooks.hulls = hulls;
  hooks.onHull = advanceHull;
  hooks.hullWork = HULL_WORK;
  hooks.onLaunch = launchSeen;
  hooks.onWorkPhase = workPhase;
  hooks.rehouse = rehouse;
  hooks.refreshHomes = refreshHomes;
  // scaffolding comes down when a house is finished
  const onLot = hooks.onLot;
  hooks.onLot = (s) => (unscaffold(s), onLot?.(s));
  placeProps();
  warmHulls();
  // the shipyard as far as this run had brought it
  const built = city.yard || 0;
  city.yard = 0;
  for (let k = 1; k <= built; k++) (city.yard = k), YARD_STEPS[k](true);
  // the arch is begun under scaffolding
  const a = findBuilding(/Arco do Triunfo/);
  if (a && a.state !== "done") {
    for (const x of [a.bbox[0] - 0.4, a.bbox[2] + 0.4]) archWorks.push(solidProp(renderScaffold(x, a.bbox[1] - 0.5, 40), x, a.bbox[1] - 0.5, 0.45, 14));
    archWorks.push(solidProp(renderCrane(a.bbox[0] - 3, a.bbox[1] - 3), a.bbox[0] - 3, a.bbox[1] - 3, 1.1, 20));
  }
  keepReachable();
  addBoats();
  initPeople(city, hooks, hooks.count ?? 340, hooks.saved);
  pave(false); // the square's ground as this run has it
  addAmbient();
  applyRibeira(false); // and the Ribeira as its era has it (after the ambient smoke, which it may put out)
  applyArcades();
  initEvents(city, { focus: (...a) => hooks.focus?.(...a), onLot: (s) => hooks.onLot?.(s), unscaffold, onQuake: feelQuake, onCollapse: hurtAt, onFireOut: fireOut, spawnPreacher, removePreacher, alarm: ringAlarm, onWave: waveHits });
}

export function stepLife(dt, t) {
  city.t = clock.t;
  // the calçada laid so far, while the Terreiro is being paved (a tenth at a time)
  const ps = city.sites.find((s) => s.job === "pave" && !s.done);
  const laid = ps?.phase === 1 ? Math.floor((ps.work / ps.phases[1].work) * 10) / 10 : 0;
  if (laid !== paving.laid) (paving.laid = laid), hooksRef?.onGround?.(PRACA_AREA);
  stepPeople(dt);
  openPlots(dt);
  stepHulls(dt);
  stepGranary(dt);
  for (let k = splashes.length - 1; k >= 0; k--) {
    const d = splashes[k];
    d.z += d.vz * dt;
    d.vz -= 30 * dt;
    d.x += d.vx * dt;
    if (d.z < WATER_Z) splashes.splice(k, 1);
  }
  stepScaffolds(dt);
  stepEvents(dt);
  // a fire throws up dark smoke
  if (Math.floor(t * 6) !== Math.floor((t - dt) * 6))
    for (const f of city.fires || []) puffs.push({ x: f.x + (r() - 0.5) * 2, y: f.y + (r() - 0.5) * 2, z: 30 + r() * 20, age: 0, dx: 0.2 + r() * 0.2, dark: true });
  stepCampaign(dt);
  for (const b of boats) stepBoat(b, dt, t);
  for (let k = wakes.length - 1; k >= 0; k--) if ((wakes[k].age += dt) > 2.4) wakes.splice(k, 1);
  // (a factory chimney, or a steamer's funnel, burns coal: thicker smoke, darker, in bigger puffs)
  if (Math.floor(t * 2) !== Math.floor((t - dt) * 2))
    for (const [x, y, z, , coal] of [...smokes, ...funnels(), ...hearths()])
      if (coal) for (let k = 0; k < 2; k++) puffs.push({ x: x + (Math.random() - 0.5) * 0.3, y, z: z + k * 3, age: 0, dx: 0.15 + Math.random() * 0.15, coal: true });
      else if (Math.random() < 0.6) puffs.push({ x, y, z, age: 0, dx: 0.1 + Math.random() * 0.15 });
  for (let k = puffs.length - 1; k >= 0; k--) {
    const p = puffs[k];
    p.age += dt;
    p.z += dt * 5;
    p.x += dt * p.dx;
    p.y += dt * p.dx * 0.5;
    if (p.age > 5) puffs.splice(k, 1);
  }
  const dust = (city.dust = city.dust || []);
  for (let k = dust.length - 1; k >= 0; k--) if ((dust[k].t += dt) > 1.4) dust.splice(k, 1);
  // a puff a builder's hammer has just raised (somewhere over the middle of the house he works on) comes off the timber
  // he is at, by his hands, at the builder hammering at that house nearest it; one that
  // no builder there accounts for is let go (the earthquake's dust stays where it rose)
  for (let n = dust.length - 1; n >= 0; n--) {
    const d = dust[n];
    if (d.at || d.quake || d.t > 0.3) continue;
    d.at = 1;
    let best = null,
      bd = Infinity;
    for (const p of people) {
      if (!p.site || (p.act?.anim !== "hammer" && p.act?.anim !== "saw") || Math.hypot(p.site.x - d.x, p.site.y - d.y) > 1.2) continue;
      const e = Math.hypot(p.x - d.x, p.y - d.y);
      if (e < bd) (bd = e), (best = p);
    }
    if (!best) {
      dust.splice(n, 1);
      continue;
    }
    // (beside his hands, to one side and a little towards the wall: straight behind him his own body and the hammer
    // over his head would hide it. Not the run's chance: this is only drawn)
    const s = best.site,
      to = Math.hypot(s.x - best.x, s.y - best.y) || 1,
      ux = (s.x - best.x) / to,
      uy = (s.y - best.y) / to,
      side = (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.15),
      inward = 0.12 + Math.random() * 0.15;
    d.x = best.x + ux * inward - uy * side;
    d.y = best.y + uy * inward + ux * side;
    d.z = 5 + Math.random() * 3;
    // (and on his side of the wall: inside the house its own walls would hide it)
    const bb = s.b?.bbox || [s.lot.x0, s.lot.y0, s.lot.x1, s.lot.y1];
    if (d.x > bb[0] && d.x < bb[2] && d.y > bb[1] && d.y < bb[3]) {
      const out = [d.x - bb[0], bb[2] - d.x, d.y - bb[1], bb[3] - d.y],
        m = out.indexOf(Math.min(...out));
      if (m === 0) d.x = bb[0] - 0.1;
      else if (m === 1) d.x = bb[2] + 0.1;
      else if (m === 2) d.y = bb[1] - 0.1;
      else d.y = bb[3] + 0.1;
    }
  }
}

// Something put up in the scene (a scaffold, a pile of goods, a statue, a stall) fades in over half a
// second rather than popping up; what was there when the scene was first drawn is simply there.
const seen = new WeakSet();
let firstDrawn = false;
function fresh(d) {
  if (!seen.has(d)) {
    seen.add(d);
    if (firstDrawn) d.born = anim.t;
  }
  return d;
}
// A votive lantern: an iron post, and a small glass lit from within. Made once.
let lanternArt = null;
function lanternSprite(x, y) {
  if (!lanternArt) {
    const c = new OffscreenCanvas(5, 15),
      g = c.getContext("2d");
    g.fillStyle = "#2c2622";
    g.fillRect(2, 5, 1, 10); // the post
    g.fillRect(1, 4, 3, 1); // the cap
    g.fillRect(1, 8, 3, 1); // the foot of the glass
    g.fillRect(1, 5, 1, 3);
    g.fillRect(3, 5, 1, 3);
    g.fillStyle = "#ffd890";
    g.fillRect(2, 5, 1, 3); // the flame
    lanternArt = c;
  }
  const [px, py] = toScreen(x, y);
  const sx = Math.round(px) - 2,
    sy = Math.round(py) - 14;
  return { canvas: lanternArt, sx, sy, w: 5, h: 15, rect: [x - 0.15, y - 0.15, x + 0.15, y + 0.15], light: [Math.round(px), Math.round(py) - 7] };
}
// Before the public lamps: a lantern at each corner not already lit by one of the oil lamps.
const lanterns = LANTERNS.map(([x, y]) => lanternSprite(x, y));
const lanternsLit = () => (year() >= 1850 ? [] : lanterns.filter((l, k) => !lamps.some((m) => Math.hypot(m.x - LANTERNS[k][0], m.y - LANTERNS[k][1]) < 4)));
export function drawables(t) {
  const out = [...props, ...eraProps, ...shipyardProps, ...lanternsLit()].filter((d) => d.canvas).map(fresh);
  for (const h of hulls) if (h.d) out.push(h.slide !== undefined ? slidHull(h) : h.d);
  // a stall shows what it has: full baskets, a few, or none
  const level = (st) => st.levels[Math.min(2, Math.ceil(st.s.goods.reduce((n, g) => n + Math.max(0, city.stock[g] || 0), 0) / 6))];
  if (venue.kind === "stalls") for (const st of stalls) out.push(level(st));
  if (venue.kind === "arcades") for (const st of arcadeStalls) out.push(level(st));
  // the works yard's piles
  for (const p of piles) if (city.stock[p.res] >= p.mark) out.push(fresh(p.s));
  // what a building site is waiting for lies at its door until the work is done: drawn with its house (siteKitsOf)
  kitsByCi.clear();
  for (const s of city.sites)
    if (!s.done && s.state !== "renovate" && s.b) for (const pl of sitePile(s)) (kitsByCi.get(s.b.ci) || (kitsByCi.set(s.b.ci, []), kitsByCi.get(s.b.ci))).push([s, fresh(pl)]);
  firstDrawn = true;
  out.push(...personDrawables());
  for (const f of city.fires || []) out.push(fireDrawable(f, t));
  out.push(...dustDrawables());
  for (const b of boats) if (visibleBoat(b)) out.push(boatDrawable(b, t));
  return out;
}

// Flames on a burning cage: tongues of fire licking up from its timbers, more and taller as it takes
// hold. Drawn as a sprite of their own, in their place among the houses, so a house in front hides them.
const fireCanvases = new Map();
function fireDrawable(f, t) {
  const s = city.sites.find((q) => q.bid === f.bid);
  const l = s?.lot || { x0: f.x - 1, x1: f.x + 1, y0: f.y - 1, y1: f.y + 1, eave: 40 };
  const heat = Math.max(0, f.heat);
  const [lx] = toScreen(l.x0, l.y0),
    [rx] = toScreen(l.x1, l.y1);
  // (on screen the lot reaches highest at its north-west corner, lowest at its south-east)
  const [, top] = toScreen(l.x0, l.y1, l.eave * 0.8 + 8 + heat * 40);
  const [, bottom] = toScreen(l.x1, l.y0, 0);
  const x0 = Math.floor(lx) - 6,
    y0 = Math.floor(top) - 4,
    w = Math.max(1, Math.ceil(rx - lx) + 12),
    h = Math.max(1, Math.ceil(bottom - y0) + 2);
  let c = fireCanvases.get(f);
  if (!c || c.width !== w || c.height !== h) fireCanvases.set(f, (c = new OffscreenCanvas(w, h)));
  const g = c.getContext("2d");
  g.clearRect(0, 0, w, h);
  const tongues = Math.round(6 + heat * 18);
  for (let k = 0; k < tongues; k++) {
    const u = noise(k * 0.37, 1, 44),
      v = 0.45 + 0.55 * noise(k * 0.53, 2, 45); // from the back of the cage
    const [bx, by] = toScreen(l.x0 + u * (l.x1 - l.x0), l.y0 + v * (l.y1 - l.y0), l.eave * 0.8);
    const tall = (8 + heat * 36) * (0.5 + noise(k, t * 2.5, 46));
    for (let z = 0; z < tall; z += 2) {
      const sway = Math.round(Math.sin(t * 9 + k + z * 0.25) * (z / tall) * 3);
      const width = Math.max(1, Math.round(4 * (1 - z / tall)));
      g.fillStyle = z < tall * 0.35 ? "#f6e08a" : z < tall * 0.7 ? "#e8913a" : "#c4553f";
      g.fillRect(Math.round(bx) - x0 - (width >> 1) + sway, Math.round(by - z) - y0, width, 2);
    }
  }
  for (const k of fireCanvases.keys()) if (!city.fires.includes(k)) fireCanvases.delete(k);
  const rect = [l.x0, l.y0, l.x1, l.y1];
  return { canvas: c, sx: x0, sy: y0, w, h, rect, lots: [rect], glow: true };
}

// Dust from the building sites, rising and thinning: each little cloud drawn in its place among the
// houses (a house in front of a site hides its dust).
// A builder's puff, alone, is one of a few small pictures (its size and its alpha in hundredths), made once and shared by
// every puff of that age, rather than a canvas made for it each frame.
const dustStamps = new Map();
function dustPaint(g, x, y, t) {
  // a body of dust a shade darker than the stone and lime it rises against, and its top catching the light
  const a = (0.85 * (1 - t / 1.4)).toFixed(2),
    s = 2 + Math.floor(t * 2);
  g.fillStyle = `rgba(178,160,128,${a})`;
  g.fillRect(x, y, s, s);
  g.fillStyle = `rgba(238,230,210,${a})`;
  g.fillRect(x, y, s - 1, 1);
}
function dustStamp(t) {
  const key = 2 + Math.floor(t * 2) + "|" + (0.85 * (1 - t / 1.4)).toFixed(2);
  let c = dustStamps.get(key);
  if (!c) dustPaint((c = new OffscreenCanvas(7, 7)).getContext("2d"), 1, 1, t), dustStamps.set(key, c);
  return c;
}
export function dustDrawables(all = city.dust || []) {
  const groups = new Map();
  for (const d of all) {
    // (each builder's puff sorted on its own ground point, as a person is, so that a house in front of it hides it;
    // the earthquake's, many at once, a tile's together)
    const k = d.quake ? Math.floor(d.x) * 1024 + Math.floor(d.y) : d;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(d);
  }
  const out = [];
  for (const list of groups.values()) {
    const pts = list.map((d) => [...toScreen(d.x, d.y, (d.z ?? 6) + d.t * 14).map(Math.round), d.t]);
    const d0 = list[0];
    if (pts.length === 1) {
      const [sx, sy, t] = pts[0];
      out.push({ canvas: dustStamp(t), sx: sx - 1, sy: sy - 1, w: 7, h: 7, rect: [d0.x, d0.y, d0.x, d0.y] });
      continue;
    }
    const x0 = Math.min(...pts.map((p) => p[0])) - 1,
      y0 = Math.min(...pts.map((p) => p[1])) - 1,
      w = Math.max(...pts.map((p) => p[0])) - x0 + 6,
      h = Math.max(...pts.map((p) => p[1])) - y0 + 6;
    const c = new OffscreenCanvas(w, h),
      g = c.getContext("2d");
    for (const [sx, sy, t] of pts) dustPaint(g, sx - x0, sy - y0, t);
    out.push({ canvas: c, sx: x0, sy: y0, w, h, rect: [d0.x, d0.y, d0.x, d0.y] });
  }
  return out;
}

// Drawn on the water, under every sprite.
let riverBeyond = null;
const onOpenWater = (x, y) => (waterAt(x, y) ? !hiddenWater(x, y) : beyondRiver(x, y));
export function drawWater(ctx, v, t) {
  const h = hour(),
    sun = sunAt(h);
  drawRiverLight(ctx, h, sun, t);
  drawRiverDark(ctx, darkness(h), t);
  drawRiverBeyond(ctx, (riverBeyond ||= riverPaths()), h, sun, darkness(h));
  drawEveningRipples(ctx, h, v, onOpenWater);
  drawSunPath(ctx, h, sun, t, v, onOpenWater);
  // the swell: long low ridges drifting slowly downriver, a shade lighter than the water
  ctx.fillStyle = `rgba(${swellColour(h)})`;
  for (const g of swells) {
    const x = g.x + ((t * 0.12 + g.p) % 6) - 3;
    const [sx, sy] = toScreen(x, g.y, WATER_Z);
    if (sx < v.x0 - 12 || sx > v.x1 || sy < v.y0 || sy > v.y1 || !waterAt(x, g.y) || matAt(x, g.y) === -1) continue;
    const fade = 1 - Math.abs(((t * 0.12 + g.p) % 6) - 3) / 3; // each ridge rises and sinks again
    if (fade < 0.25) continue;
    ctx.fillRect(Math.round(sx), Math.round(sy), Math.round(g.len * fade), 1);
  }
  // glints: catching the sun where they are, and going out; gold and longer on the sun's path when it is low, few and
  // blue at night (see glintWeight)
  const gold = goldenHour(h) > 0,
    dark = darkness(h) > 0.5,
    most = glintsMost(h);
  for (const g of glints) {
    if (g.k * 4 >= most) break;
    const [sx, sy] = g.at;
    if (sx < v.x0 - 8 || sx > v.x1 || sy < v.y0 || sy > v.y1) continue;
    const ph = (t * 0.45 + g.p) % 3;
    if (ph > 1) continue;
    const w = g.k < 0.25 && !gold ? most : glintWeight(h, g.x, g.y, sun);
    if (g.k * 4 >= w) continue;
    const bright = ph > 0.3 && ph < 0.7;
    if (gold) {
      ctx.fillStyle = bright && w > 1.5 ? "#ffe7b0" : "#f7c27a";
      ctx.fillRect(Math.round(sx), Math.round(sy), w > 1.5 ? g.gold : g.len, 1);
    } else if (dark) {
      ctx.fillStyle = "#7f9ccc";
      ctx.fillRect(Math.round(sx), Math.round(sy), g.len, 1);
    } else {
      ctx.fillStyle = bright ? "#d6eef2" : "#8fbac2";
      ctx.fillRect(Math.round(sx) - (bright ? 1 : 0), Math.round(sy), g.len + (bright ? 2 : 0), 1);
    }
  }
  // wakes: spreading out either side behind the boat, and fading
  for (const w of wakes) {
    const spread = w.age * 0.55;
    ctx.globalAlpha = Math.max(0, 1 - w.age / 2.4);
    ctx.fillStyle = w.age < 0.8 ? "#e3f2f4" : "#b4d3d6";
    for (const s of [-1, 1]) {
      const [sx, sy] = toScreen(w.x + w.px * spread * s, w.y + w.py * spread * s, WATER_Z + 3); // at the waterline
      ctx.fillRect(Math.round(sx), Math.round(sy), 2, 1);
    }
  }
  ctx.globalAlpha = 1;
  // a wave over the quay after a great tremor: the river comes up over the beach, the steps of the Cais
  // da Pedra and the fish landing, the pier and the stones of the quay, and goes back
  if (city.wave) {
    const k = (clock.t - city.wave.t) / city.wave.len;
    if (k > 1) city.wave = null;
    else if (k > 0) {
      const up = Math.sin(Math.PI * k) * city.wave.reach,
        rising = k < 0.5;
      const P = (x, y) => toScreen(x, y, 0);
      const sheet = (pts, fill) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        for (const [x, y] of pts) ctx.lineTo(...P(x, y));
        ctx.fill();
      };
      // the flood over everything that stands at the water's edge, deeper and darker where it is deep
      sheet([[W.x0, -4.6], [W.x1, -4.6], [W.x1, up], [W.x0, up]], "rgba(74,130,146,0.82)");
      sheet([[112, -14.2], [114.6, -14.2], [114.6, -4.6], [112, -4.6]], "rgba(74,130,146,0.82)"); // over the pier
      sheet([[W.x0, Math.max(-4.6, up - 1.2)], [W.x1, Math.max(-4.6, up - 1.2)], [W.x1, up], [W.x0, up]], "rgba(140,186,194,0.55)"); // shallower at the front
      // the water running over the stones: ripples going in as it rises, out as it falls
      ctx.fillStyle = "rgba(214,238,244,0.7)";
      for (let y = -4.2; y < up - 0.3; y += 0.7)
        for (let x = W.x0 + ((y * 7.3) % 3); x < W.x1; x += 3) {
          const dx = Math.sin(t * 3 + x * 0.7 + y) * 0.25 + (rising ? 1 : -1) * ((t * 0.8) % 0.7);
          const [sx, sy] = P(x + dx, y);
          if (sx < v.x0 || sx > v.x1 || sy < v.y0 || sy > v.y1) continue;
          ctx.fillRect(Math.round(sx), Math.round(sy), 3, 1);
        }
      // the foam along its front: broken, churning, two rows deep
      for (let x = W.x0; x < W.x1; x += 0.35) {
        const wob = Math.sin(x * 1.3 + t * 6) * 0.15 + Math.sin(x * 0.37 - t * 2) * 0.2;
        const [sx, sy] = P(x, up + wob);
        if (sx < v.x0 - 4 || sx > v.x1 || sy < v.y0 || sy > v.y1) continue;
        ctx.fillStyle = "#f4fbfc";
        ctx.fillRect(Math.round(sx), Math.round(sy), 3, 1);
        if (Math.sin(x * 5.1 + t * 9) > 0.2) (ctx.fillStyle = "#cfe9f1"), ctx.fillRect(Math.round(sx) + 1, Math.round(sy) + 1, 2, 1);
      }
    }
  }
  // the stone bollards along the edges of the steps and the quay
  for (const [x, y] of BOLLARDS) {
    const [bx, by] = toScreen(x, y, 0).map(Math.round);
    if (bx < v.x0 - 4 || bx > v.x1 + 4 || by < v.y0 - 6 || by > v.y1 + 2) continue;
    ctx.fillStyle = "#2a1e1f";
    ctx.fillRect(bx - 2, by - 4, 5, 5);
    ctx.fillStyle = "#9c968c";
    ctx.fillRect(bx - 1, by - 4, 3, 4);
    ctx.fillStyle = "#c9c2b4";
    ctx.fillRect(bx - 1, by - 4, 1, 3);
    ctx.fillStyle = "#6e6a64";
    ctx.fillRect(bx - 1, by - 1, 3, 1);
  }
  drawMoorings(ctx, v); // (under the ships: what runs behind her hull is hidden by it)
  // gull shadows on the water or the ground
  ctx.fillStyle = "rgba(20,30,40,0.25)";
  for (const g of gulls) {
    const [x, y] = gullAt(g, t);
    const [sx, sy] = toScreen(x, y, matAt(x, y) === M.WATER ? WATER_Z : 0);
    ctx.fillRect(Math.round(sx) - 2, Math.round(sy), 4, 1);
  }
  // the person being followed gets a ring at the feet
  // (hidden behind a house it would lie on the roof: the ghost in main.js shows them there instead)
  if (selected && !selected.inside && ghost.a < 0.5) {
    const [sx, sy] = toScreen(selected.x, selected.y);
    ctx.fillStyle = "#f2d16b";
    const X = Math.round(sx),
      Y = Math.round(sy);
    ctx.fillRect(X - 6, Y - 1, 12, 1);
    ctx.fillRect(X - 6, Y + 2, 12, 1);
    ctx.fillRect(X - 8, Y, 2, 2);
    ctx.fillRect(X + 6, Y, 2, 2);
  }
}

function gullAt(g, t) {
  const a = t * g.w + g.p;
  return [g.cx + Math.cos(a) * g.rx, g.cy + Math.sin(a) * g.ry];
}

// Drawn above every sprite.
export function drawAir(ctx, v, t) {
  // the riveters' sparks, falling as they fade; the welders' arcs, a blue-white flash
  const now = performance.now() / 1000,
    dt = Math.min(0.1, now - (drawAir.last ?? now));
  drawAir.last = now;
  for (let k = sparks.length - 1; k >= 0; k--) {
    const p = sparks[k];
    p.age += dt;
    if (p.age > p.life) {
      sparks.splice(k, 1);
      continue;
    }
    (p.x += p.vx * dt), (p.y += p.vy * dt), (p.z += p.vz * dt), (p.vz -= 70 * dt);
    const [sx, sy] = toScreen(p.x, p.y, p.z),
      a = 1 - p.age / p.life;
    if (sx < v.x0 || sx > v.x1 || sy < v.y0 || sy > v.y1) continue;
    if (p.arc) {
      // (full bright while it lasts, flickering, then gone)
      const on = p.age < p.life * 0.75 && Math.random() < 0.85;
      if (!on) continue;
      ctx.fillStyle = "rgba(170,215,255,0.45)";
      ctx.fillRect(Math.round(sx) - 3, Math.round(sy) - 3, 7, 7);
      ctx.fillStyle = "rgba(200,232,255,0.8)";
      ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 1, 5, 3);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 2, 2);
    } else {
      const hot = p.age < p.life * 0.4;
      ctx.fillStyle = hot ? `rgba(255,236,160,${a.toFixed(2)})` : `rgba(255,150,60,${a.toFixed(2)})`;
      ctx.fillRect(Math.round(sx), Math.round(sy), hot ? 2 : 1, hot ? 2 : 1);
    }
  }
  for (const p of puffs) {
    const [sx, sy] = toScreen(p.x, p.y, p.z);
    if (sx < v.x0 || sx > v.x1 || sy < v.y0 || sy > v.y1) continue;
    const a = 1 - p.age / 5,
      s = p.coal ? 3 + Math.floor(p.age * 1.8) : 2 + Math.floor(p.age * 0.9);
    ctx.fillStyle = p.dark ? `rgba(70,62,58,${(0.8 * a).toFixed(2)})` : p.coal ? `rgba(92,88,86,${(0.75 * a).toFixed(2)})` : `rgba(226,222,212,${(0.7 * a).toFixed(2)})`;
    // a round puff, growing and thinning as it rises
    const X = Math.round(sx - s / 2),
      Y = Math.round(sy - s / 2);
    if (s < 4) ctx.fillRect(X, Y, s, s);
    else ctx.fillRect(X + 1, Y, s - 2, s), ctx.fillRect(X, Y + 1, s, s - 2);
  }
  // spray from a launch or a wave: white as it flies, falling back as it thins
  for (const d of splashes) {
    const [sx, sy] = toScreen(d.x, d.y, d.z);
    ctx.fillStyle = d.vz > 0 ? "#f2f8f9" : "#bfe0ec";
    const s = d.vz > 4 ? 2 : 1;
    ctx.fillRect(Math.round(sx), Math.round(sy), s, s);
  }
  // the wave over the quay: those standing in it are in it to the knees
  if (city.wave) {
    const k = (clock.t - city.wave.t) / city.wave.len;
    if (k > 0 && k < 1) {
      const up = Math.sin(Math.PI * k) * city.wave.reach;
      for (const p of people) {
        if (p.inside || p.y > up) continue;
        const [sx, sy] = toScreen(p.x, p.y);
        const X = Math.round(sx),
          Y = Math.round(sy);
        ctx.fillStyle = "rgba(92,146,158,0.9)";
        ctx.fillRect(X - 6, Y - 4, 13, 5);
        ctx.fillStyle = "#e3f2f4";
        ctx.fillRect(X - 6 + Math.round(Math.sin(t * 8 + p.id) * 1), Y - 5, 5, 1);
        ctx.fillRect(X + 2, Y - 5, 4, 1);
      }
    }
  }
  for (const g of gulls) {
    const [x, y] = gullAt(g, t);
    const [sx, sy] = toScreen(x, y, g.z + Math.sin(t + g.p) * 3);
    const X = Math.round(sx),
      Y = Math.round(sy);
    const up = Math.sin(t * 7 + g.p * 5) > 0;
    ctx.fillStyle = "#2a1e1f";
    ctx.fillRect(X - 3, Y - (up ? 2 : 0), 1, 1);
    ctx.fillRect(X + 3, Y - (up ? 2 : 0), 1, 1);
    ctx.fillStyle = "#f2efe6";
    ctx.fillRect(X - 2, Y - (up ? 1 : 0), 2, 1);
    ctx.fillRect(X + 1, Y - (up ? 1 : 0), 2, 1);
    ctx.fillRect(X, Y, 1, 1);
  }
}

// The royal standard on the Paço's tower.
const towers = () => buildings.filter((b) => /Torreão/.test(b.name) && b.state === "done");
function drawFlags(ctx, v, t) {
  const col = () => "#f2efe6";
  for (const [x, yy, z] of towers().map((b) => [b.x, b.y, buildingLots(b)[0].eave + buildingLots(b)[0].cap + LANTERN.wall + LANTERN.rise + 4])) { // (on the gilt ball on the lantern)
    const [sx, sy] = toScreen(x, yy, z).map(Math.round);
    if (sx < v.x0 - 20 || sx > v.x1 + 20 || sy < v.y0 - 30 || sy > v.y1) continue;
    ctx.fillStyle = "#2a1e1f";
    ctx.fillRect(sx, sy - 20, 1, 20);
    for (let i = 0; i < 14; i++) {
      // the flag, 14 px long and 7 high, streaming downwind
      const wave = Math.round(Math.sin(t * 4 - i * 0.5) * 1.4 * Math.min(1, (i + 1) / 5));
      ctx.fillStyle = col(i / 14);
      ctx.fillRect(sx + 1 + i, sy - 20 + wave, 1, 7);
      ctx.fillStyle = "rgba(42,30,31,0.6)";
      ctx.fillRect(sx + 1 + i, sy - 13 + wave, 1, 1);
    }
    // the arms, in the middle (or on the line between the colours)
    const mid = 6;
    ctx.fillStyle = "#d8b25a";
    ctx.fillRect(sx + 1 + mid, sy - 18 + Math.round(Math.sin(t * 4 - mid * 0.5) * 1.4), 3, 3);
  }
}
// A fountain and the water falling from its spouts: drawn straight after it, in its turn among everything
// else, so that a house standing in front of it hides its water too.
function fountainAt(x, y) {
  const s = renderFountain(x, y);
  s.after = (ctx, t) => fountainWater(ctx, x, y, t);
  return s;
}
// The water of a garden's fountain: falling all round from the rim of its bowl, and rippling across the basin.
function gardenWater(ctx, x, y, t) {
  for (let k = 0; k < 10; k++) {
    const ph = (t * 1.2 + k / 10) % 1,
      a = k * 0.63;
    const [sx, sy] = toScreen(x + Math.cos(a) * 0.44, y + Math.sin(a) * 0.44, 15 - ph * 11.5);
    ctx.fillStyle = ph < 0.5 ? "#e3f2f4" : "#9fcde0";
    ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
  }
  for (let k = 0; k < 3; k++) {
    const ph = (t * 0.7 + k / 3) % 1,
      rr = 0.48 + ph * 0.32;
    ctx.fillStyle = ph < 0.5 ? "rgba(227,242,244,0.9)" : "rgba(159,205,224,0.6)";
    for (const a of [0.2, 1.3, 2.4, 3.5, 4.6, 5.7]) {
      const [rx, ry] = toScreen(x + Math.cos(a + k) * rr, y + Math.sin(a + k) * rr, 3.5);
      ctx.fillRect(Math.round(rx), Math.round(ry), 2, 1);
    }
  }
}
function fountainWater(ctx, x, y, t) {
  const [sx, sy] = toScreen(x, y, 0).map(Math.round);
  for (let k = 0; k < 4; k++) {
    const ph = (t * 1.5 + k / 4) % 1;
    ctx.fillStyle = ph < 0.5 ? "#e3f2f4" : "#9fcde0";
    ctx.fillRect(sx - 2 + (k % 2) * 4, sy - 14 + Math.round(ph * 10), 1, 1);
  }
  // where it falls the basin's water ripples outwards
  for (let k = 0; k < 2; k++) {
    const ph = (t * 0.8 + k / 2) % 1,
      rr = 0.12 + ph * 0.38;
    ctx.fillStyle = ph < 0.5 ? "rgba(227,242,244,0.9)" : "rgba(159,205,224,0.7)";
    for (const a of [0.4, 1.9, 3.5, 5.0]) {
      const [rx, ry] = toScreen(x + Math.cos(a + k) * rr, y + Math.sin(a + k) * rr, 3.5);
      ctx.fillRect(Math.round(rx), Math.round(ry), 2, 1);
    }
  }
}
// The bells of São Julião ring the hours by day.
let bells = null;
const belfries = () => (bells ||= [findBuilding(/Igreja de São Julião/), ...buildings.filter((b) => /^Torre /.test(b.name))].filter(Boolean)); // (the church and the three parish towers)
// The church bells ring the hours by day.
let lastHour = -1,
  bellT = 0;
export const ringAlarm = () => (bellT = 9); // the bells ring out after a tremor
function drawBells(ctx, v, dt) {
  const h = Math.floor(hour());
  if (h !== lastHour) {
    if (lastHour >= 0 && h >= 7 && h <= 21) bellT = 4;
    lastHour = h;
  }
  if (bellT <= 0) return;
  bellT -= dt;
  for (const b of belfries()) {
    if (!b.shown) continue;
    // (a bell in the open belfry of each tower, on the face the street sees. It once hung over the middle
    // of the church, in the air above the nave, where it was a gold mark on the roof.)
    for (const l of buildingLots(b)) {
      if ((l.style !== "church" && !l.tower) || l.state !== "done" || (!l.tower && l.eave < 70) || l.front) continue;
      // (a parish tower's bell hangs in the arch of its belfry, on the front that is flush with the house)
      const cx = (l.x0 + l.x1) / 2;
      const spots = l.tower ? [l.side === "E" ? [l.x1, (l.y0 + l.y1) / 2, BELFRY.wall - 14] : [cx, l.y0, BELFRY.wall - 14]] : [[cx, l.y0, l.eave - 17]];
      for (const at of spots) {
        const [sx, sy] = toScreen(...at).map(Math.round);
        // the bell swinging in the belfry: tipped one way, the other, the clapper striking
        const swing = Math.round(Math.sin(bellT * 7) * 1.2);
        ctx.fillStyle = "#2a1e1f";
        ctx.fillRect(sx - 3, sy - 7, 6, 1); // the headstock
        ctx.fillStyle = "#c9a13c";
        ctx.fillRect(sx - 2 + swing, sy - 6, 4, 4);
        ctx.fillStyle = "#e8c46a";
        ctx.fillRect(sx - 2 + swing, sy - 5, 1, 3);
        ctx.fillStyle = "#8a6a2a";
        ctx.fillRect(sx - 3 + swing * 2, sy - 2, 6, 1);
        ctx.fillStyle = "#2a1e1f";
        ctx.fillRect(sx - swing, sy - 1, 1, 1); // the clapper
      }
    }
  }
}

// A pennant at each masthead, flying in the wind; on a ship alongside, her crew moving about the deck.
function drawRigging(ctx, v, t) {
  for (const b of boats) {
    const d = b.drawn;
    if (!d || !visibleBoat(b) || d.sx > v.x1 || d.sx + d.w < v.x0 || d.sy > v.y1 || d.sy + d.h < v.y0) continue;
    // the flag at the masthead (the white of Portugal, with the arms), streaming downwind
    if (d.ship && b.type !== "hull") {
      const [tx, ty] = d.ship.top;
      const mx = d.sx + (d.flip ? d.w - 1 - tx : tx),
        my = d.sy + ty;
      const len = b.type === "falua" ? 4 : b.type === "nau" ? 8 : 6;
      ctx.fillStyle = "#2a1e1f";
      ctx.fillRect(mx, my - 2, 1, 3);
      for (let i = 0; i < len; i++) {
        const wave = Math.round(Math.sin(t * 5 - i * 0.8 + (b.phase || 0)) * Math.min(1.4, i * 0.35));
        const tall = Math.max(1, (b.type === "nau" ? 4 : 3) - (i > len * 0.6 ? 1 : 0));
        ctx.fillStyle = "#2a1e1f";
        ctx.fillRect(mx + 1 + i, my - 3 + wave, 1, tall + 2);
        ctx.fillStyle = i === 2 && b.type !== "falua" ? "#b0343a" : "#f2efe6";
        ctx.fillRect(mx + 1 + i, my - 2 + wave, 1, tall);
      }
    }
    if (b.merchant && b.state === "docked") {
      ctx.fillStyle = "#2a1e1f";
      for (let k = 0; k < 3; k++) {
        const u = (Math.sin(t * 0.7 + k * 2.1 + (b.phase || 0)) + 1) / 2;
        ctx.fillRect(d.sx + Math.round(d.w * (0.3 + 0.4 * u)), d.sy + Math.round(d.h * 0.62) - 2, 1, 2);
      }
    }
  }
}

// What moves in the scene over the sprites (flags, pennants, the bells): part of the
// world, so the night darkens it like the rest.
let lastT = 0;
export function drawWorldMarks(ctx, v, t) {
  drawRigging(ctx, v, t);
  drawFlags(ctx, v, t);
  drawBells(ctx, v, Math.min(0.1, t - lastT));
  lastT = t;
}
// Where ships are made fast: stone bollards along the foot of the Cais da Pedra's steps, the edge of
// the customs quay and the fish landing.
const BOLLARDS = [[73.1, -2.75], [75.6, -2.75], [79.4, -2.75], [96.6, 0.3], [100, 0.3], [103.4, 0.3], [121.3, -2.75], [123.7, -2.75]];
// A ship alongside: her lines from bow and stern to the bollards either side of her, sagging a little;
// her gangplank from her gunwale down to the steps or the quay, its cleats for the porters' feet.
// (On the water, under her: from her far side, so that only what runs between her and the landing shows.)
function drawMoorings(ctx, v) {
  for (const m of merchants) {
    const d = m.drawn;
    if (m.state !== "docked" || !d?.ship?.ends) continue;
    if (d.sx > v.x1 + 40 || d.sx + d.w < v.x0 - 40 || d.sy > v.y1 + 40 || d.sy + d.h < v.y0 - 40) continue;
    const near = (side) => BOLLARDS.filter(([x, y]) => Math.abs(y - m.y) < 6 && Math.sign(x - m.x) === side).sort((a, b) => Math.abs(a[0] - m.x) - Math.abs(b[0] - m.x))[0];
    const px = (ex) => d.sx + (d.flip ? d.w - 1 - ex : ex);
    for (const [k, side] of [[0, -1], [1, 1]]) {
      const bol = near(side);
      if (!bol) continue;
      const [ex, ey] = d.ship.ends[d.flip ? 1 - k : k];
      const ax = px(ex),
        ay = d.sy + ey - 3;
      const [bx, by] = toScreen(bol[0], bol[1], 3);
      const cx = (ax + bx) / 2,
        cy = Math.max(ay, by) + 2;
      const n = Math.ceil(Math.hypot(bx - ax, by - ay));
      ctx.fillStyle = "#3b2e26";
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        ctx.fillRect(Math.round((1 - u) * (1 - u) * ax + 2 * u * (1 - u) * cx + u * u * bx), Math.round((1 - u) * (1 - u) * ay + 2 * u * (1 - u) * cy + u * u * by), 1, 1);
      }
    }
    // the gangplank: from her far gunwale, the quay side, down to the edge of the landing
    const [e0, e1] = d.ship.ends;
    const gx = Math.round((px(e0[0]) + px(e1[0])) / 2) + 6,
      gy = d.sy + e0[1] - 12;
    const [fx, fy] = toScreen(m.berth.plankX ?? m.x, stand(m.berth)[1] - 0.45, 0).map(Math.round);
    const n = Math.max(Math.abs(fx - gx), Math.abs(fy - gy));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(gx + ((fx - gx) * i) / n),
        y = Math.round(gy + ((fy - gy) * i) / n);
      ctx.fillStyle = "#2a1e1f";
      ctx.fillRect(x - 1, y + 2, 4, 1);
      ctx.fillStyle = "#b98249";
      ctx.fillRect(x - 1, y + 1, 4, 1);
      ctx.fillStyle = i % 3 === 0 ? "#8a5a32" : "#d9b27a";
      ctx.fillRect(x - 1, y, 4, 1);
    }
  }
}
// Thought bubbles over heads, and the marker over the person being followed. Drawn last, above the night.
export function drawMarks(ctx, v, t, zoom, cut) {
  const icons = img.icons;
  const speechNow = speechClock(); // (the balloons' clock stands still while the game is paused)
  for (const p of people) {
    if (p.inside) continue;
    const b = p.bubble;
    const sel = p === selected;
    // at the council's vote, each voter shows the colour of their choice
    if (p.ballot && !p.ballot.done && city.council?.session?.id === p.ballot.sid) {
      const [vx, vy] = toScreen(p.x, p.y);
      ctx.fillStyle = "#2a1e1f";
      ctx.fillRect(Math.round(vx) - 2, Math.round(vy) - HEAD - 5, 5, 4);
      ctx.fillStyle = ["#c4553f", "#3d6aa8", "#d8b25a"][p.ballot.n] || "#e6dfcc";
      ctx.fillRect(Math.round(vx) - 1, Math.round(vy) - HEAD - 4, 3, 2);
      ctx.fillRect(Math.round(vx) + 2, Math.round(vy) - HEAD - 5, 1, 6);
    }
    if (!b && !sel) continue;
    const [sx, sy] = toScreen(p.x, p.y);
    if (sx < v.x0 - 20 || sx > v.x1 + 20 || sy < v.y0 - 40 || sy > v.y1 + 20) continue;
    const X = Math.round(sx),
      Y = Math.round(sy) - HEAD - 2;
    if (b && (zoom >= 1 || sel) && !(p.say && p.say.until > speechNow && p.say.from <= speechNow)) {
      // a little white speech balloon with a 7 px picture in it
      ctx.fillStyle = "#2a1e1f";
      ctx.fillRect(X - 5, Y - 10, 11, 9);
      ctx.fillRect(X - 6, Y - 9, 13, 7);
      ctx.fillRect(X - 1, Y - 1, 3, 2);
      ctx.fillStyle = b.icon === ICON.ALERT ? "#f7d9cf" : "#f6f1e3";
      ctx.fillRect(X - 4, Y - 9, 9, 7);
      ctx.fillRect(X - 5, Y - 8, 11, 5);
      ctx.fillRect(X, Y - 2, 1, 2);
      ctx.drawImage(icons, b.icon * 7, 0, 7, 7, X - 3, Y - 9, 7, 7);
    } else if (sel) {
      const bob = Math.round(Math.sin(t * 4) * 1.5);
      ctx.fillStyle = "#2a1e1f";
      ctx.fillRect(X - 3, Y - 6 + bob, 7, 1);
      ctx.fillRect(X - 2, Y - 5 + bob, 5, 1);
      ctx.fillRect(X - 1, Y - 4 + bob, 3, 1);
      ctx.fillStyle = "#f2d16b";
      ctx.fillRect(X - 2, Y - 6 + bob, 5, 1);
      ctx.fillRect(X - 1, Y - 5 + bob, 3, 1);
    }
  }
  drawBelievers(ctx);
  drawThread(ctx, zoom, cut);
  drawSpeech(ctx, zoom, speechNow);
  drawHops(ctx, zoom, speechNow); // (over the balloons: those talking are saying something too)
}

// From the person in the world to the screen's own pixels (where the marks are drawn, at the screen's size):
// a height above their feet, in the world's pixels.
const onScreen = (m, q, up = 0) => {
  const [sx, sy] = toScreen(q.x, q.y);
  return [m.a * sx + m.e, m.d * (sy - up) + m.f];
};
// whether word of it is false, worked out once a frame for each thing believed (the truth is the world's)
const falseOf = (cache, key, v, p) => {
  const ck = key + JSON.stringify(v);
  if (!cache.has(ck)) cache.set(ck, !!inFact(key, v, p));
  return cache.get(ck);
};

// Word passing, as it passes: a small dot from the teller's head over to the one told, and a ripple at their
// feet where it lands; red when the word is false. Two seconds each, one for each pair of people talking,
// the newest twelve on screen; none from far off, where they would be specks.
const HOP = 2;
function drawHops(ctx, zoom, now) {
  if (zoom < 1) return;
  let i = hops.length;
  while (i > 0 && now - hops[i - 1].at < HOP) i--;
  if (i === hops.length) return;
  const byId = new Map(people.map((q) => [q.id, q]));
  const m = ctx.getTransform(),
    k = devicePixelRatio || 1,
    W = ctx.canvas.width,
    H = ctx.canvas.height,
    wrong = new Map();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.lineCap = "round";
  let n = 0;
  const pairs = new Set();
  for (let j = hops.length - 1; j >= i && n < 12; j--) {
    const h = hops[j],
      a = byId.get(h.from),
      b = byId.get(h.to),
      pair = Math.min(h.from, h.to) + ":" + Math.max(h.from, h.to);
    if (!a || !b || a.inside || b.inside || pairs.has(pair)) continue;
    pairs.add(pair);
    const p0 = onScreen(m, a, HEAD),
      p1 = onScreen(m, b, HEAD);
    if (Math.max(p0[0], p1[0]) < -20 || Math.min(p0[0], p1[0]) > W + 20 || Math.max(p0[1], p1[1]) < -20 || Math.min(p0[1], p1[1]) > H + 20) continue;
    n++;
    const colour = falseOf(wrong, h.key, h.v, b) ? RED : COBALT;
    const f = (now - h.at) / HOP;
    // over the top of their heads, a little higher the further apart they are
    const cx = (p0[0] + p1[0]) / 2,
      cy = (p0[1] + p1[1]) / 2 - Math.max(18 * k, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * 0.3);
    if (f < 0.65) {
      const u = f / 0.65,
        e = u * u * (3 - 2 * u);
      ctx.globalAlpha = 1;
      const x = (1 - e) ** 2 * p0[0] + 2 * (1 - e) * e * cx + e * e * p1[0],
        y = (1 - e) ** 2 * p0[1] + 2 * (1 - e) * e * cy + e * e * p1[1];
      ctx.fillStyle = TILE;
      ctx.beginPath();
      ctx.arc(x, y, 4 * k, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x, y, 2.75 * k, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const u = (f - 0.65) / 0.35,
        [fx, fy] = onScreen(m, b);
      ctx.globalAlpha = 1 - u;
      ctx.strokeStyle = colour;
      ctx.lineWidth = 1.5 * k;
      ctx.beginPath();
      ctx.ellipse(fx, fy, (4 + u * 9) * k, (4 + u * 9) * k * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Who else believes what the person followed believes (see thread.js `rumour`): a diamond over each head,
// filled for the same belief and hollow for word to the contrary, red where the belief is false.
function drawBelievers(ctx) {
  if (!rumour.key) return;
  const ref = people.find((q) => q.id === rumour.of);
  if (!ref) return;
  const same = new Set(believers(rumour.key, rumour.v).same);
  const m = ctx.getTransform(),
    k = devicePixelRatio || 1,
    W = ctx.canvas.width,
    H = ctx.canvas.height,
    wrong = new Map();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.lineJoin = "round";
  for (const q of people) {
    const b = q.know[rumour.key];
    if (!b || q.inside || q === ref) continue;
    const [x, y] = onScreen(m, q, HEAD + 3);
    const yy = y - 7 * k;
    if (x < -10 || x > W + 10 || yy < -10 || yy > H + 10) continue;
    const colour = falseOf(wrong, rumour.key, b.v, ref) ? RED : COBALT;
    const r = 5 * k;
    ctx.beginPath();
    ctx.moveTo(x, yy - r);
    ctx.lineTo(x + r * 0.75, yy);
    ctx.lineTo(x, yy + r);
    ctx.lineTo(x - r * 0.75, yy);
    ctx.closePath();
    ctx.fillStyle = same.has(q) ? colour : TILE;
    ctx.strokeStyle = same.has(q) ? TILE : colour;
    ctx.lineWidth = (same.has(q) ? 1.5 : 2) * k;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// The why of the person followed, on the map (see thread.js): a ring at their feet, a dotted line to
// where they are going, a tag at each place their choice rests on saying what they believe is there
// (and, framed in red, what is there when it is not so), and fine threads from whoever told them. Drawn
// at the screen's own size, like the balloons, and under them; from far away, the ring and the line only.
// The line lies on the ground, so the houses in front of it hide it (cut out by main.js's `cut`); what
// they hide shows faintly through them, so that the way behind a block can still be followed.
const COBALT = "#2a4f9a",
  TILE = "#f4f0e4",
  routeCanvas = typeof OffscreenCanvas === "undefined" ? null : new OffscreenCanvas(1, 1),
  INK = "#1d2f5a",
  DIM = "#5d6a86",
  RED = "#b23a2a";
let threadOf = null,
  threadT = 0;
function drawThread(ctx, zoom, cut) {
  const p = selected;
  if (!p || p.inside) return (threadOf = null);
  // someone new: their thread comes in over a quarter of a second
  if (threadOf !== p) (threadOf = p), (threadT = performance.now());
  const fade = Math.min(1, (performance.now() - threadT) / 250);
  const t = threadFor(p);
  const m = ctx.getTransform();
  const k = devicePixelRatio || 1;
  const at = ([x, y]) => {
    const [sx, sy] = toScreen(x, y);
    return [m.a * sx + m.e, m.d * sy + m.f];
  };
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = fade;
  ctx.strokeStyle = COBALT;
  ctx.fillStyle = COBALT;
  ctx.lineCap = "round";
  const ring = ([x, y], r, w) => {
    ctx.setLineDash([]);
    ctx.lineWidth = w * k;
    ctx.beginPath();
    ctx.ellipse(x, y, r * m.a, (r / 2) * m.a, 0, 0, Math.PI * 2);
    ctx.stroke();
  };
  // a line bowed a little to one side, as a thread lies
  const bow = ([x0, y0], [x1, y1], b) => {
    const cx = (x0 + x1) / 2 - (y1 - y0) * b,
      cy = (y0 + y1) / 2 + (x1 - x0) * b;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
    return Math.atan2(y1 - cy, x1 - cx);
  };
  const me = at(t.from);
  // who told them, and who told that one
  ctx.lineWidth = 1.5 * k;
  ctx.setLineDash([1 * k, 4 * k]);
  t.tellers.forEach((u, i) => {
    ctx.globalAlpha = fade * (0.8 - i * 0.15);
    bow(at(u.at), at(u.to), 0.18);
    ring(at(u.at), 6, 1.5);
    ctx.setLineDash([1 * k, 4 * k]);
  });
  ctx.globalAlpha = fade;
  // where they are going, along the streets they will walk
  if (t.route && routeCanvas) {
    const pts = t.route.map(at),
      end = pts[pts.length - 1],
      last = pts[pts.length - 2];
    // on a canvas of its own, just big enough
    const pad = 14 * k,
      x0 = Math.floor(Math.min(...pts.map((q) => q[0])) - pad),
      y0 = Math.floor(Math.min(...pts.map((q) => q[1])) - pad),
      w = Math.ceil(Math.max(...pts.map((q) => q[0])) + pad) - x0,
      h = Math.ceil(Math.max(...pts.map((q) => q[1])) + pad) - y0;
    if (routeCanvas.width < w || routeCanvas.height < h) (routeCanvas.width = Math.max(w, routeCanvas.width)), (routeCanvas.height = Math.max(h, routeCanvas.height));
    const g = routeCanvas.getContext("2d");
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, routeCanvas.width, routeCanvas.height);
    g.strokeStyle = g.fillStyle = COBALT;
    g.lineCap = g.lineJoin = "round";
    g.lineWidth = 3 * k;
    g.setLineDash([2 * k, 7 * k]);
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x - x0, y - y0) : g.moveTo(x - x0, y - y0)));
    g.stroke();
    const a = Math.atan2(end[1] - last[1], end[0] - last[0]);
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(end[0] - x0, end[1] - y0);
    g.lineTo(end[0] - x0 - Math.cos(a - 0.45) * 11 * k, end[1] - y0 - Math.sin(a - 0.45) * 11 * k);
    g.lineTo(end[0] - x0 - Math.cos(a + 0.45) * 11 * k, end[1] - y0 - Math.sin(a + 0.45) * 11 * k);
    g.fill();
    // faintly through the houses, then plainly where nothing stands in front of it
    ctx.globalAlpha = fade * 0.4;
    ctx.drawImage(routeCanvas, 0, 0, w, h, x0, y0, w, h);
    ctx.globalAlpha = fade;
    cut?.(g, m, x0, y0, w, h);
    ctx.drawImage(routeCanvas, 0, 0, w, h, x0, y0, w, h);
  }
  ring(me, 8, 2.5);
  if (zoom >= 1) {
    // a tag framed as a tile: a double cobalt rule (red for the truth); moved down, out of the way of
    // any tag already placed
    const placed = [];
    // (kept clear of the panels over the map: the ledger on the right, the person's own on the left)
    const ledger = document.querySelector("#ledger"),
      who = document.querySelector("#who");
    const right = ledger && !ledger.hidden ? ledger.getBoundingClientRect().left * k - 8 * k : ctx.canvas.width - 4;
    const left = who && !who.hidden ? who.getBoundingClientRect().right * k + 8 * k : 4;
    const tag = (x, y, lines, frame) => {
      const pad = 6 * k,
        lh = 15 * k;
      ctx.setLineDash([]);
      const w = Math.ceil(Math.max(...lines.map(([font, s]) => ((ctx.font = font), ctx.measureText(s).width)))) + pad * 2,
        h = lines.length * lh + pad;
      const x0 = Math.round(Math.min(right - w, Math.max(left, x)));
      let y0 = Math.round(y);
      while (placed.some(([a, b, c, d]) => x0 < a + c && x0 + w > a && y0 < b + d && y0 + h > b)) y0 += 4 * k;
      placed.push([x0, y0, w, h]);
      ctx.fillStyle = TILE;
      ctx.fillRect(x0, y0, w, h);
      ctx.strokeStyle = frame;
      ctx.lineWidth = 1.5 * k;
      ctx.strokeRect(x0 + 0.75 * k, y0 + 0.75 * k, w - 1.5 * k, h - 1.5 * k);
      ctx.lineWidth = 0.75 * k;
      ctx.strokeRect(x0 + 3 * k, y0 + 3 * k, w - 6 * k, h - 6 * k);
      ctx.textBaseline = "top";
      lines.forEach(([font, s, colour], i) => ((ctx.font = font), (ctx.fillStyle = colour), ctx.fillText(s, x0 + pad, y0 + pad - 1 * k + i * lh)));
      return h;
    };
    const sans = (wgt, px) => `${wgt} ${Math.round(px * k)}px "Alegreya Sans", sans-serif`;
    for (const b of t.beliefs) {
      const [x, y] = at(b.at);
      const h = tag(x + 14 * k, y + 4 * k, [[sans(700, 13), b.label, INK], [sans(400, 12), b.believes, DIM]], COBALT);
      if (b.truth) tag(x + 14 * k, y - h - 22 * k, [[sans(700, 13), b.truth, RED]], RED);
    }
    for (const u of t.tellers) {
      const [x, y] = at(u.at);
      tag(x - 20 * k, y + 8 * k, [[sans(500, 12.5), u.label, INK]], COBALT);
    }
  }
  ctx.restore();
}

// What people say aloud, in a balloon over their head: drawn at the screen's own size so it can be read
// at any zoom, a few at a time (the one followed first, then alarms, then the newest), none over another.
// A line already said in a balloon on screen is not written out again: the others saying it show a small
// balloon with "…" in it.
let speechFont = null;
function drawSpeech(ctx, zoom, now) {
  const talking = people.filter((p) => !p.inside && p.say && p.say.from <= now && p.say.until > now && (zoom >= 1 || p === selected));
  if (!talking.length) return;
  talking.sort((a, b) => (b === selected) - (a === selected) || b.say.alarm - a.say.alarm || b.say.from - a.say.from);
  const m = ctx.getTransform();
  const k = devicePixelRatio || 1;
  speechFont ||= getComputedStyle(document.body).fontFamily;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `${Math.round(12.5 * k)}px ${speechFont}`;
  ctx.textBaseline = "top";
  const placed = [],
    said = new Set();
  const lineH = Math.round(15 * k),
    pad = Math.round(6 * k),
    maxW = 190 * k;
  for (const p of talking) {
    if (placed.length >= 7) break;
    const [sx, sy] = toScreen(p.x, p.y);
    const X = m.a * sx + m.e,
      Y = m.d * (sy - HEAD - 1) + m.f;
    if (X < -100 || X > ctx.canvas.width + 100 || Y < 0 || Y > ctx.canvas.height + 40) continue;
    if (p !== selected && said.has(p.say.text)) {
      echo(ctx, X, Y, k, p.say.alarm, Math.max(0, Math.min(1, (now - p.say.from) / 0.15, (p.say.until - now) / 0.5)));
      continue;
    }
    // wrapped to a few words a line
    const lines = [];
    for (const w of p.say.text.split(" ")) {
      const last = lines[lines.length - 1];
      if (last && ctx.measureText(last + " " + w).width <= maxW) lines[lines.length - 1] = last + " " + w;
      else lines.push(w);
    }
    const w = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width))) + pad * 2,
      h = lines.length * lineH + pad + Math.round(3 * k);
    const x0 = Math.round(Math.min(ctx.canvas.width - w - 4, Math.max(4, X - w / 2))),
      y0 = Math.round(Y - h - 7 * k);
    if (p !== selected && placed.some((q) => x0 < q[0] + q[2] && x0 + w > q[0] && y0 < q[1] + q[3] && y0 + h > q[1])) continue;
    placed.push([x0, y0, w, h]);
    said.add(p.say.text);
    ctx.globalAlpha = Math.max(0, Math.min(1, (now - p.say.from) / 0.15, (p.say.until - now) / 0.5));
    const t = Math.round(k);
    ctx.fillStyle = "#2a1e1f";
    ctx.fillRect(x0 - t, y0 - t, w + 2 * t, h + 2 * t);
    ctx.beginPath();
    ctx.moveTo(X - 5 * k, y0 + h);
    ctx.lineTo(X + 5 * k, y0 + h);
    ctx.lineTo(X, y0 + h + 7 * k);
    ctx.fill();
    ctx.fillStyle = p.say.alarm ? "#f7d9cf" : "#f6f1e3";
    ctx.fillRect(x0, y0, w, h);
    ctx.beginPath();
    ctx.moveTo(X - 4 * k, y0 + h - t);
    ctx.lineTo(X + 4 * k, y0 + h - t);
    ctx.lineTo(X, y0 + h + 5 * k);
    ctx.fill();
    ctx.fillStyle = "#2a1e1f";
    lines.forEach((l, i) => ctx.fillText(l, x0 + pad, y0 + pad - Math.round(1 * k) + i * lineH));
  }
  ctx.restore();
}
// someone saying what another balloon on screen already says: a small balloon with "…" in it
function echo(ctx, X, Y, k, alarm, alpha) {
  const w = Math.round(16 * k),
    h = Math.round(9 * k),
    t = Math.round(k),
    x0 = Math.round(X - w / 2),
    y0 = Math.round(Y - h - 5 * k);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#2a1e1f";
  ctx.fillRect(x0 - t, y0 - t, w + 2 * t, h + 2 * t);
  ctx.fillRect(Math.round(X - t), y0 + h, 2 * t, Math.round(3 * k));
  ctx.fillStyle = alarm ? "#f7d9cf" : "#f6f1e3";
  ctx.fillRect(x0, y0, w, h);
  ctx.fillStyle = "#2a1e1f";
  for (let i = -1; i <= 1; i++) ctx.fillRect(Math.round(X + i * 4 * k - t), Math.round(y0 + h / 2 - t), 2 * t, 2 * t);
}

