// Someone at prayer, at the scale of a 16 x 24 townsperson (feet at the origin): a soft warm light at the
// clasped hands and a few gold motes rising slowly off them and fading. Quiet: it should be found, not seen.
import { fit, cycle, clamp, TAU } from "../../core/index.js";

export const meta = {
  name: "Pray glow",
  desc: "A quiet devotion at small scale: a soft warm light at clasped hands and a few gold motes rising off them and fading.",
  tags: ["terreiro", "pray", "holy", "motes", "npc", "loop"],
  size: [24, 36],
  origin: [12, 32],
  duration: 3,
  loop: true,
  fps: 30,
  bg: "ground",
  options: { palette: ["#a8742a", "#e0b04a", "#ffe39a", "#fff6d8"], hand: [2, -11], seed: 3 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 4), [hx, hy] = o.hand, br = 0.75 + 0.25 * Math.sin((t / meta.duration) * TAU * 2);
  p.glow(hx, hy, 7, C[2], 0.4 * br);
  p.dot(hx, hy, C[3], 0.6 * br);
  cycle(t, meta.duration, 8, o.seed, 1.6, (age, life, r) => {
    const r1 = r.next(), r2 = r.next();
    const k = clamp(age / 1.6), x = hx + (r1 - 0.5) * 6 + Math.sin(age * 3 + r2 * TAU) * 1.2, y = hy - 1 - age * 7;
    const c = k < 0.3 ? C[3] : k < 0.7 ? C[2] : C[1];
    if (k < 0.85 || (Math.floor(age * 20) % 2)) p.dot(x, y, c, 1 - k * 0.6);
    p.light(x, y, C[2], 0.45 * (1 - k));
  });
}
