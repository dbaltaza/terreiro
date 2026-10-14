import { toScreen } from "./iso.js";
import { complexes } from "./world.js";
import { renderGround, setShadowCasters, screenBounds, CHUNK } from "./ground.js";
import { loadSprites, initLife, stepLife, drawables, drawWater, drawAir } from "./life.js";

const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
const status = document.querySelector("#status");

const ZOOMS = [0.5, 1, 1.5, 2, 3, 4];
const params = new URLSearchParams(location.search);
let [ax, ay] = (params.get("at") || "").split(",").map(Number);
if (!Number.isFinite(ax) || !Number.isFinite(ay)) [ax, ay] = [76, 14];
const cam = { x: toScreen(ax, ay)[0], y: toScreen(ax, ay)[1], z: ZOOMS.indexOf(Number(params.get("z") || 2)) };
if (cam.z < 0) cam.z = 3;
const BACKGROUND = getComputedStyle(document.body).backgroundColor;

let ground = [],
  sprites = [];

// Buildings render in parallel workers; the biggest complexes are shared out first.
async function buildBuildings() {
  const n = Math.max(1, Math.min(8, navigator.hardwareConcurrency || 4));
  const load = new Array(n).fill(0),
    groups = Array.from({ length: n }, () => []);
  const area = (c) => (c.bbox[2] - c.bbox[0]) * (c.bbox[3] - c.bbox[1]);
  [...complexes.keys()]
    .sort((a, b) => area(complexes[b]) - area(complexes[a]))
    .forEach((i) => {
      const k = load.indexOf(Math.min(...load));
      groups[k].push(i);
      load[k] += area(complexes[i]);
    });
  const results = await Promise.all(
    groups.map(
      (ids) =>
        new Promise((ok, fail) => {
          const w = new Worker("src/worker.js", { type: "module" });
          w.onmessage = (e) => (ok(e.data), w.terminate());
          w.onerror = (e) => (fail(new Error(e.message || "a building worker failed")), w.terminate());
          w.postMessage(ids);
        }),
    ),
  );
  const heights = new Float32Array(results[0].heights.length);
  for (const r of results) {
    for (let k = 0; k < heights.length; k++) if (r.heights[k] > heights[k]) heights[k] = r.heights[k];
    r.ids.forEach((id, k) => (complexes[id].chimneys = r.chimneys[k]));
    for (const p of r.parts) sprites.push({ canvas: p.bmp, sx: p.sx, sy: p.sy, w: p.bmp.width, h: p.bmp.height, rect: p.rect });
  }
  return heights;
}

async function build() {
  const scenery = document.body.dataset.scenery;
  if (scenery) {
    const response = await fetch(scenery);
    if (!response.ok) throw new Error("Scenery is unavailable");
    const data = await response.json();
    const decode = async ({ image, ...part }) => {
      const canvas = new Image();
      canvas.src = image;
      await canvas.decode();
      return { ...part, canvas: await createImageBitmap(canvas) };
    };
    [ground, sprites] = await Promise.all([Promise.all(data.ground.map(decode)), Promise.all(data.sprites.map(decode))]);
    data.chimneys.forEach((chimneys, i) => (complexes[i].chimneys = chimneys));
    return;
  }
  const t0 = performance.now();
  const heights = await buildBuildings();
  const t1 = performance.now();
  setShadowCasters(heights);
  ground = renderGround();
  const t2 = performance.now();
  console.log(`buildings ${Math.round(t1 - t0)} ms, ground ${Math.round(t2 - t1)} ms`);
}

// Draw order for overlapping sprites: whatever is further south or east is in front.
function inFront(a, b) {
  if (a.rect[0] >= b.rect[2] || a.rect[3] <= b.rect[1]) return true;
  if (b.rect[0] >= a.rect[2] || b.rect[3] <= a.rect[1]) return false;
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
}

function view() {
  const s = ZOOMS[cam.z] * devicePixelRatio;
  const ox = Math.round(canvas.width / 2 - cam.x * s),
    oy = Math.round(canvas.height / 2 - cam.y * s);
  return { s, ox, oy, x0: -ox / s, y0: -oy / s, x1: (canvas.width - ox) / s, y1: (canvas.height - oy) / s };
}

let last = performance.now(),
  time = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  stepLife(dt, time);
  const v = view();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(v.s, 0, 0, v.s, v.ox, v.oy);
  for (const c of ground)
    if (c.sx < v.x1 && c.sx + CHUNK > v.x0 && c.sy < v.y1 && c.sy + CHUNK > v.y0) ctx.drawImage(c.canvas, c.sx, c.sy);
  drawWater(ctx, v, time);
  const visible = [...sprites, ...drawables(time)].filter((d) => d.sx < v.x1 && d.sx + d.w > v.x0 && d.sy < v.y1 && d.sy + d.h > v.y0);
  // soft contact shadows under people and props, on the ground before anything stands on it
  ctx.fillStyle = "rgba(58,38,30,0.28)";
  for (const d of visible)
    if (d.shadow) {
      const [x, y, w] = d.shadow;
      ctx.fillRect(x - (w >> 1), y - 1, w, 2);
      ctx.fillRect(x - (w >> 1) + 2, y + 1, w - 4, 1);
    }
  for (const d of depthSort(visible)) draw(d);
  drawAir(ctx, v, time);
  requestAnimationFrame(frame);
}

function draw(d) {
  const src = d.src ?? 0,
    sw = d.src === undefined ? d.canvas.width : d.w;
  if (!d.flip) return ctx.drawImage(d.canvas, src, 0, sw, d.h, d.sx, d.sy, d.w, d.h);
  ctx.save();
  ctx.translate(d.sx + d.w, d.sy);
  ctx.scale(-1, 1);
  ctx.drawImage(d.canvas, src, 0, sw, d.h, 0, 0, d.w, d.h);
  ctx.restore();
}

function clampCam() {
  const b = screenBounds();
  cam.x = Math.max(b.x0, Math.min(b.x1, cam.x));
  cam.y = Math.max(b.y0, Math.min(b.y1, cam.y));
}

export function setCameraView(x, y, zoom) {
  const index = ZOOMS.indexOf(zoom);
  if (index < 0) throw new RangeError("Unsupported camera zoom");
  [cam.x, cam.y] = toScreen(x, y);
  cam.z = index;
  clampCam();
}

// One pointer drags the map; other buttons and extra fingers are ignored.
let drag = null;
canvas.addEventListener("pointerdown", (e) => {
  if (drag || e.button !== 0) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const z = ZOOMS[cam.z];
  cam.x = drag.cx - (e.clientX - drag.x) / z;
  cam.y = drag.cy - (e.clientY - drag.y) / z;
  clampCam();
});
const endDrag = (e) => drag && e.pointerId === drag.id && (drag = null);
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
let wheel = 0;
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    wheel += e.deltaY;
    if (Math.abs(wheel) < 60) return;
    const next = Math.max(0, Math.min(ZOOMS.length - 1, cam.z + (wheel < 0 ? 1 : -1)));
    wheel = 0;
    if (next === cam.z) return;
    // keep the point under the cursor fixed
    const z0 = ZOOMS[cam.z],
      z1 = ZOOMS[next];
    const mx = e.clientX - innerWidth / 2,
      my = e.clientY - innerHeight / 2;
    cam.x += mx / z0 - mx / z1;
    cam.y += my / z0 - my / z1;
    cam.z = next;
    clampCam();
    if (drag) Object.assign(drag, { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }); // keep a running drag in step with the new zoom
  },
  { passive: false },
);
addEventListener("keydown", (e) => {
  const step = 120 / ZOOMS[cam.z];
  const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (d) (cam.x += d[0]), (cam.y += d[1]), clampCam();
  if (e.key === "+" || e.key === "=") cam.z = Math.min(ZOOMS.length - 1, cam.z + 1);
  if (e.key === "-") cam.z = Math.max(0, cam.z - 1);
});
addEventListener("resize", resize);

resize();
clampCam();
requestAnimationFrame(() =>
  setTimeout(async () => {
    try {
      await Promise.all([build(), loadSprites()]);
      initLife();
    } catch (e) {
      status.textContent = `Lisbon could not be built: ${e.message}`;
      throw e;
    }
    status.hidden = true;
    window.ready = true;
    requestAnimationFrame((t) => ((last = t), frame(t)));
  }),
);
