// Little effects on the people as they go about: chips and dust off a builder's blow, dust from the heels of
// someone running, water thrown from a bucket on a fire, a quiet light at the hands of someone at prayer.
// Each is a pixelfx effect (src/vendor/pixelfx, MIT), drawn once into a strip of pictures the first time it is
// wanted and then played like a person's own strip: one picture among the others, sorted on the person's feet.
import { createFrame, clearFrame, createFx, composite } from "./vendor/pixelfx/core/index.js";
import * as hammerChips from "./vendor/pixelfx/fx/terreiro/hammer-chips.js";
import * as runDust from "./vendor/pixelfx/fx/terreiro/run-dust.js";
import * as bucketThrow from "./vendor/pixelfx/fx/terreiro/bucket-throw.js";
import * as prayGlow from "./vendor/pixelfx/fx/terreiro/pray-glow.js";
import { FIG, HIT, ACT_N } from "./people.js";

const FPS = 30;
const baked = new Map();
// The strip of an effect: every picture of it side by side, transparent, its light baked in as colour. `key` names it (one
// per effect and look); `opts` are the effect's own options (where the hands are, FIG.hand, comes in this way).
function bake(key, mod, opts = {}) {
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
  baked.set(key, (b = { canvas: c, w, h, ox, oy, n, loop: mod.meta.loop, duration: mod.meta.duration }));
  return b;
}
// The effects as they are wanted: the hands where the work lands (FIG.hand), the blow at the start of its effect (hit 0), so
// that it plays from the picture of the person's own work at which it lands (HIT).
const effect = {
  hammer: () => bake("hammer", hammerChips, { hand: FIG.hand.hammer, hit: 0 }),
  saw: () => bake("saw", hammerChips, { hand: FIG.hand.saw, hit: 0, palette: ["#7a5a3e", "#b9884f", "#d8b47a", "#f0dcb0"] }),
  run: () => bake("run", runDust),
  bucket: () => bake("bucket", bucketThrow, { hand: FIG.hand.bucket }),
  pray: () => bake("pray", prayGlow, { hand: FIG.hand.pray }),
};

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
// run, and how long one picture of their work lasts (so a blow lands with the hammer). Drawn in front of someone
// who faces us, behind someone who faces away (their hands are hidden by their body).
export function personFx(p, sx, sy, t, run, workMs) {
  const out = [];
  const anim = p.moving ? null : p.act?.anim;
  const ahead = p.view === 0;
  if (anim !== "bucket") started.delete(p);
  if (p.moving && run) out.push(pic(effect.run(), p, sx, sy, t + p.id * 0.13, p.flip, false));
  else if (anim === "hammer" || anim === "saw") {
    // the effect is one blow long, and starts when the picture at which the blow lands (HIT) comes up
    const b = effect[anim](),
      cycle = (t * 1000) / workMs + p.id;
    const since = (((cycle - HIT[anim]) % ACT_N) + ACT_N) % ACT_N;
    out.push(pic(b, p, sx, sy, (since / ACT_N) * b.duration, p.flip, ahead));
  } else if (anim === "bucket") {
    if (!started.has(p)) started.set(p, t);
    out.push(pic(effect.bucket(), p, sx, sy, t - started.get(p), p.flip, ahead));
  } else if (anim === "pray") out.push(pic(effect.pray(), p, sx, sy, t + p.id * 0.7, p.flip, ahead));
  return out.filter(Boolean);
}
