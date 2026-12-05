// A builder's blow, at the scale of a 16 x 24 townsperson (feet at the origin, facing right): a white tick where
// the hammer meets the timber, a few chips thrown up that fall and hop on the ground, and a little puff of dust.
// One blow per loop, in time with the four-picture work cycle.
import { Rng, fit, hex, clamp, fly, ease } from "../../core/index.js";

export const meta = {
  name: "Hammer chips",
  desc: "A builder's blow at small scale: a white tick on the timber, chips thrown up that fall and hop, a small puff of dust drifting off.",
  tags: ["terreiro", "work", "hammer", "dust", "chips", "npc", "loop"],
  size: [36, 32],
  origin: [12, 28],
  duration: 0.6,
  loop: true,
  fps: 30,
  bg: "ground",
  options: { palette: ["#5a4030", "#8a6a48", "#c39a62", "#e6d2a8"], dust: ["#6e5e48", "#9a8868", "#efe6d0"], hand: [7, -10], hit: 0.18, seed: 2 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 4), Dd = fit(o.dust, 3), [hx, hy] = o.hand, a = t - o.hit;
  if (a < 0) return;
  // the tick: a white pixel and a cross of light for two frames
  if (a < 0.07) {
    p.px(hx, hy, hex("#ffffff"));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.dot(hx + dx, hy + dy, C[3], 0.8);
    p.glow(hx, hy, 4, C[3], 0.35);
  }
  // chips: up and out, falling to the floor and hopping once
  const R = new Rng(o.seed * 31 + 7);
  for (let i = 0; i < 7; i++) {
    const vx = R.range(-12, 34), vy = -R.range(25, 50), c = C[R.int(0, 2)], life = R.range(0.32, 0.45), big = i < 2;
    if (a > life) continue;
    let [x, y] = fly(hx, hy, vx, vy, a, 160);
    if (y > 0) y = -Math.abs(Math.sin((y / 3) * 1.2)) * 2; // landed: a small hop
    p.px(x, Math.min(0, y), c);
    if (big) p.px(x + 1, Math.min(0, y), C[0]);
  }
  // the puff: two or three soft discs, swelling, drifting up and back, thinning
  const k = clamp(a / 0.42), fade = 1 - ease.outQuad(k);
  for (let i = 0; i < 4; i++) {
    const x = hx + 1 + (i - 1.5) * 2.2 - k * 4, y = hy + 3 - k * 5 - (i % 2), r = 1.6 + k * 2.6 - (i % 2) * 0.5;
    p.disc(x, y, r, Dd[0], 0.7 * fade);
    p.disc(x - 0.5, y - 0.8, r * 0.6, Dd[2], 0.65 * fade);
  }
}
