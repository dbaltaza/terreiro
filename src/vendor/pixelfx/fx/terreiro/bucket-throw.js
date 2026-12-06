// A bucket of water thrown on a fire, at the scale of a 16 x 24 townsperson (feet at the origin, facing right):
// the water leaves the bucket in a sheet that breaks into drops along its arc, lands in a splash, and the fire
// answers with a puff of white steam.
import { Rng, fit, hex, clamp, fly, ease } from "../../core/index.js";

export const meta = {
  name: "Bucket throw",
  desc: "Water thrown from a bucket at small scale: a sheet that breaks into drops along its arc, a splash where it lands, a puff of white steam.",
  tags: ["terreiro", "water", "bucket", "fire", "steam", "npc"],
  size: [56, 40],
  origin: [12, 32],
  duration: 1.4,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#2f5f86", "#4f8ab8", "#8cc0e0", "#e6f4ff"], steam: ["#c8c8c8", "#e8e8e8", "#ffffff"], hand: [6, -12], reach: 24, seed: 4 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 4), St = fit(o.steam, 3), [hx, hy] = o.hand, L = o.reach, R = new Rng(o.seed);
  // the arc: each drop leaves a little later and a little slower, so the sheet stretches and breaks up
  const T = 0.32; // time to the ground for the main body
  for (let i = 0; i < 16; i++) {
    const delay = R.range(0, 0.12), sp = R.range(0.8, 1.1), a = t - delay;
    if (a < 0) continue;
    const vx = (L / T) * sp, vy = -18 - R.range(0, 10), g = (2 * (0 - hy - vy * T)) / (T * T);
    const [x, y] = fly(hx, hy, vx, vy, a, g);
    if (y > 0 || a > 0.5) continue;
    const c = i % 5 === 0 ? C[3] : a < 0.1 ? C[2] : C[1 + (i % 2)];
    p.px(x, y, c);
    if (a < 0.22) { p.px(x - 1, y + 1, C[1]); if (i % 2) p.px(x, y + 1, C[2]); }
  }
  // the splash where it lands: a crown of drops and a darkened wet patch
  const s = t - T;
  if (s > 0) {
    const k = clamp(s / 0.35);
    for (let i = 0; i < 7; i++) {
      const ang = Math.PI * (0.15 + 0.7 * (i / 6)), sp = 22 + (i % 3) * 8;
      const [x, y] = fly(hx + L, 0, -Math.cos(ang) * sp, -Math.sin(ang) * sp, s, 180);
      if (y <= 0 && s < 0.35) p.px(x, y, i % 2 ? C[2] : C[3]);
    }
    p.ellipse(hx + L, 0.5, 4 + k * 2, 1.2, C[0], 0.5 * (1 - clamp((s - 0.4) / 0.6)));
    // steam: soft white discs rising and swelling off the wet
    for (let i = 0; i < 4; i++) {
      const sa = s - i * 0.06;
      if (sa < 0) continue;
      const kk = clamp(sa / 0.9), f = 1 - ease.outQuad(kk);
      const x = hx + L + (i - 1.5) * 2 + kk * 3, y = -2 - kk * 14 - i;
      p.disc(x, y, 1.2 + kk * 3, St[0], 0.55 * f);
      p.disc(x - 0.5, y - 1, 0.8 + kk * 1.8, St[2], 0.6 * f);
    }
  }
}
