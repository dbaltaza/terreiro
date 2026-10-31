// The opening, played once the city is drawn and until the watcher takes the camera: from over the river
// to the square; then whoever is worth following; and when the crier comes out with the first edict, the
// crier at the board, and after him someone again. Everything it needs is handed to it: where the camera
// starts and ends its glide (on screen), the crier while he reads (`crier()`: { at } or null), and what to
// do to look somewhere (`look(at, exact)`: at once, or easing towards it) or to follow someone.
export const GLIDE = 5; // seconds from over the river to the square
export const WAIT_CRIER = 90; // seconds into the opening the crier is still waited for

const ease = (k) => k * k * (3 - 2 * k);

export function opening({ from, to, crier, look, follow }) {
  let t = 0,
    stage = "glide";
  const o = {
    on: true,
    stop: () => (o.on = false),
    step(real) {
      if (!o.on) return;
      t += real;
      if (stage === "glide") {
        const k = ease(Math.min(1, t / GLIDE));
        look([from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k], true);
        if (k >= 1) (stage = "follow"), follow();
        return;
      }
      const c = crier();
      if (stage === "follow") {
        if (c) stage = "crier";
        else if (t > WAIT_CRIER) o.on = false;
      }
      if (stage === "crier") {
        if (c) return look(c.at, false);
        follow();
        o.on = false;
      }
    },
  };
  return o;
}
