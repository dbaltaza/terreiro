// The townspeople as pictures: which strip each person is drawn from, which picture of it, where they stand on the screen,
// and what is drawn beside them. The strips themselves are made in people.js (the dress, the body) and poses.js (the limbs).
import { toScreen } from "./iso.js";
import { personFx } from "./npcfx.js";
import { baseStrip, actionStrip, tradeOf, FW, FH, FIG, LAYOUT, BASE_N, WALK_N, ACT_N } from "./people.js";
import * as E from "./economy.js";
import { clock, anim } from "./time.js";

// ---- the strips: a base strip per look and load, and an action strip per look and action ----
const strips = new Map();
const cached = (key, make) => {
  let s = strips.get(key);
  if (!s) strips.set(key, (s = make()));
  return s;
};
// Running, not walking: away from the river or a fire, after a thief, or away with what he snatched.
export const RUNNING = new Set(["flee", "fleeFire", "runAway", "chase"]);
export const running = (p) => RUNNING.has(p.whyKey);
// What someone is doing as a picture: "run", the action at work, or none (walking or standing).
const doing = (p) => (p.moving ? (running(p) ? "run" : null) : p.act?.anim || null);
export function stripOf(p) {
  const load = loadOf(p),
    trade = tradeOf(p),
    action = doing(p);
  if (!action) return cached(`${p.kind}:${p.look}:${load}:${p.era}:${trade}`, () => baseStrip(p.kind, p.look, load, p.era, trade));
  // (the runner keeps what they carry)
  return cached(`${p.kind}:${p.look}:${p.era}:${trade}:${action}${action === "run" ? ":" + load : ""}`, () => actionStrip(p.kind, p.look, p.era, action, trade, action === "run" ? load : undefined));
}
// The picture of the strip to draw: the walk (by the ground covered, or by the clock at speed, so the legs never blur), the
// work in hand at its own pace, or standing, with a blink now and then.
export function frameOf(p) {
  const run = running(p);
  if (p.moving) {
    const step = anim.fast ? Math.floor(anim.t * (run ? 14 : 9) + p.id) : Math.floor(p.walked / (run ? 0.13 : 0.11));
    return run ? p.view * WALK_N + (step % WALK_N) : p.view * BASE_N + LAYOUT.walk[0] + (step % WALK_N);
  }
  if (p.act?.anim) return p.view * ACT_N + (Math.floor((anim.t * 1000) / workMs(p) + p.id) % ACT_N);
  return p.view * BASE_N + LAYOUT.idle[0] + ((anim.t + p.id * 0.37) % 4.3 < 0.13 ? 1 : 0);
}
// How long one picture of someone's work lasts.
export const workMs = (p) => 140 + (p.id % 5) * 15;
export function loadOf(p) {
  if (p.carry) return E.RES[p.carry.res].load;
  switch (p.role) {
    case "guard":
      return "musket";
    case "crier":
      return "scroll";
    case "marques":
      return "cane";
    case "varina":
      return p.fish > 0 ? undefined : "empty";
    case "friar":
      return p.bread > 0 ? "bread" : null;
  }
  if (p.water) return "barrel";
  if (p.bag && p.bag.until > clock.t) return p.bag.load;
  return null;
}

// ---- drawing ----
export function personDrawables(people) {
  const out = [];
  for (const p of people) {
    if (p.inside) continue;
    const [sx, sy] = toScreen(p.x, p.y);
    const f = frameOf(p);
    out.push({
      canvas: stripOf(p),
      src: f * FW,
      flip: p.flip,
      sx: Math.round(sx) - FW / 2,
      sy: Math.round(sy) - FIG.foot,
      w: FW,
      h: FH,
      rect: [p.x, p.y, p.x, p.y],
      shadow: [Math.round(sx), Math.round(sy), FIG.shadowR],
      person: p,
    });
    if (!anim.fast) out.push(...personFx(p, sx, sy, anim.t, p.moving && running(p), workMs(p)));
  }
  return out;
}

// Draw someone at three times their size into a small canvas (for the inspector): FW * 3 by FH * 3.
export function portrait(p, cv) {
  const g = cv.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, cv.width, cv.height);
  const f = frameOf(p);
  g.save();
  if (p.flip) g.translate(cv.width, 0), g.scale(-1, 1);
  g.drawImage(stripOf(p), f * FW, 0, FW, FH, 0, 0, FW * 3, FH * 3);
  g.restore();
}
// The person under a screen point (in map pixels), front-most first. Their box is the figure's (FIG.body), a pixel to
// spare, mirrored when they face left.
export function personAt(people, mx, my) {
  let best = null,
    bd = Infinity;
  const [bx0, by0, bx1, by1] = FIG.body;
  for (const p of people) {
    if (p.inside) continue;
    const [sx, sy] = toScreen(p.x, p.y);
    const x0 = p.flip ? -bx1 : bx0,
      x1 = p.flip ? -bx0 : bx1;
    if (mx < sx + x0 - 1 || mx > sx + x1 + 1 || my < sy + by0 - 1 || my > sy + by1 + 1) continue;
    const d = Math.abs(mx - sx) + Math.abs(my - (sy + (by0 + by1) / 2)) * 0.5 - (p.x - p.y) * 0.01;
    if (d < bd) (bd = d), (best = p);
  }
  return best;
}
