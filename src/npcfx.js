// Little effects on the people as they go about: chips and dust off a builder's blow, dust from the heels of
// someone running, water thrown from a bucket on a fire, a quiet light at the hands of someone at prayer.
// Each is a pixelfx effect (src/vendor/pixelfx, MIT), drawn once into a strip of pictures the first time it is
// wanted and then played like a person's own strip: one picture among the others, sorted on the person's feet.
import { createFrame, clearFrame, createFx, composite } from "./vendor/pixelfx/core/index.js";
import * as hammerChips from "./vendor/pixelfx/fx/terreiro/hammer-chips.js";
import * as runDust from "./vendor/pixelfx/fx/terreiro/run-dust.js";
import * as bucketThrow from "./vendor/pixelfx/fx/terreiro/bucket-throw.js";
import * as prayGlow from "./vendor/pixelfx/fx/terreiro/pray-glow.js";

const FPS = 30;
const baked = new Map();
// The strip of an effect: every picture of it side by side, transparent, its light baked in as colour.
function bake(mod, opts = {}) {
  const key = mod.meta.name + JSON.stringify(opts);
  let b = baked.get(key);
  if (b) return b;
  const [w, h] = mod.meta.size,
    [ox, oy] = mod.meta.origin;
  const n = Math.max(1, Math.round(mod.meta.duration * FPS));
  const c = new OffscreenCanvas(w * n, h),
    g = c.getContext("2d");
  const frame = createFrame(w, h),
    img = new ImageData(w, h);
  const fx = createFx(mod, { ...opts, x: ox, y: oy });
  for (let i = 0; i < n; i++) {
    clearFrame(frame);
    fx.draw(frame);
    composite(frame, img.data, null);
    g.putImageData(img, i * w, 0);
    fx.update(1 / FPS);
  }
  baked.set(key, (b = { canvas: c, w, h, ox, oy, n, loop: mod.meta.loop }));
  return b;
}

// One picture of an effect for someone standing at (sx, sy) on the screen (their feet), at time t into it;
// none once a one-shot is over. flip: the person faces left. ahead: drawn in front of them (else behind).
function pic(b, p, sx, sy, t, flip, ahead) {
  let i = Math.floor(t * FPS);
  if (b.loop) i = ((i % b.n) + b.n) % b.n;
  else if (i < 0 || i >= b.n) return null;
  const d = ahead ? 0.01 : -0.01; // (a hair nearer the viewer than the person, or a hair further)
  return {
    canvas: b.canvas,
    src: i * b.w,
    flip,
    sx: Math.round(sx) - (flip ? b.w - b.ox : b.ox),
    sy: Math.round(sy) - b.oy,
    w: b.w,
    h: b.h,
    rect: [p.x + d, p.y - d, p.x + d, p.y - d],
  };
}

const started = new WeakMap(); // when someone began the bucket throw they are at
// The effects on someone now, given where their feet are on the screen, the animation clock, whether they
// run, and how long one picture of their work lasts (so a blow lands with the hammer).
export function personFx(p, sx, sy, t, run, workMs) {
  const out = [];
  const anim = p.moving ? null : p.act?.anim;
  if (anim !== "bucket") started.delete(p);
  if (p.moving && run) out.push(pic(bake(runDust), p, sx, sy, t + p.id * 0.13, p.flip, false));
  else if (anim === "hammer" || anim === "saw") {
    // the work cycle is four pictures; the effect is one blow long, played at the cycle's own pace
    const cycle = (t * 1000) / workMs + p.id;
    const b = bake(hammerChips, anim === "saw" ? { palette: ["#7a5a3e", "#b9884f", "#d8b47a", "#f0dcb0"] } : {});
    out.push(pic(b, p, sx, sy, ((cycle % 4) / 4) * hammerChips.meta.duration, p.flip, true));
  } else if (anim === "bucket") {
    if (!started.has(p)) started.set(p, t);
    out.push(pic(bake(bucketThrow), p, sx, sy, t - started.get(p), p.flip, true));
  } else if (anim === "pray") out.push(pic(bake(prayGlow), p, sx, sy, t + p.id * 0.7, p.flip, true));
  return out.filter(Boolean);
}
