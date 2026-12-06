// Dust kicked up from the heels of someone running, at the scale of a 16 x 24 townsperson (feet at the origin,
// running right): a puff at each footfall, two a stride, drifting back and up and thinning.
import { fit, clamp, ease } from "../../core/index.js";

export const meta = {
  name: "Run dust",
  desc: "Dust kicked from the heels of a small running figure: a puff at each footfall, drifting back and up, thinning out.",
  tags: ["terreiro", "run", "dust", "npc", "loop"],
  size: [28, 16],
  origin: [16, 12],
  duration: 0.43,
  loop: true,
  fps: 30,
  bg: "ground",
  options: { dust: ["#6e5e48", "#9a8868", "#efe6d0"], seed: 1 },
};

export function draw(p, t, o) {
  const Dd = fit(o.dust, 3), D = meta.duration;
  for (const [t0, side] of [[0, -1], [D / 2, 1]]) {
    for (const back of [0, D]) {
      const a = t - t0 + back;
      if (a < 0 || a > 0.4) continue;
      const k = clamp(a / 0.4), fade = 1 - ease.outQuad(k), x = -3 - k * 9, y = -0.5 - k * 3 + side * 0.5;
      p.disc(x, y, 1.3 + k * 2.4, Dd[0], 0.7 * fade);
      p.disc(x + 0.5, y - 1, 0.8 + k * 1.4, Dd[2], 0.65 * fade);
      p.disc(x - 2, y + 0.5, 0.8 + k * 1.5, Dd[1], 0.5 * fade);
      if (a < 0.08) p.dot(x + 2, 0, Dd[1], 0.9);
    }
  }
}
