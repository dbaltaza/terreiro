// The opening: from over the river to the square, then someone worth following, the crier at the board
// when the first edict is cried, and someone again; until the watcher takes the camera.
import test from "node:test";
import assert from "node:assert/strict";
import { opening, GLIDE, WAIT_CRIER } from "../src/opening.js";

function stage({ crier = null } = {}) {
  const log = { looks: [], follows: 0 };
  const o = opening({
    from: [0, 100],
    to: [100, 0],
    crier: () => crier?.(),
    look: (at, exact) => log.looks.push({ at, exact }),
    follow: () => log.follows++,
  });
  return { o, log };
}
const run = (o, s, dt = 0.1) => {
  for (let t = 0; t < s - 1e-9; t += dt) o.step(dt);
};

test("the camera glides from over the river to the square, then follows someone", () => {
  const { o, log } = stage();
  o.step(0);
  assert.deepEqual(log.looks[0], { at: [0, 100], exact: true });
  run(o, GLIDE / 2);
  const mid = log.looks.at(-1).at;
  assert.ok(mid[0] > 0 && mid[0] < 100, "halfway there");
  assert.equal(log.follows, 0);
  run(o, GLIDE / 2 + 0.2);
  assert.deepEqual(log.looks.at(-1).at, [100, 0]);
  assert.equal(log.follows, 1);
  assert.ok(o.on, "still on: waiting for the crier");
});

test("the crier reading the edict: the camera goes to the board, and after him to someone again", () => {
  let reading = false;
  const { o, log } = stage({ crier: () => reading && { at: [40, 40] } });
  run(o, GLIDE + 3);
  assert.equal(log.follows, 1);
  reading = true;
  run(o, 1);
  assert.deepEqual(log.looks.at(-1), { at: [40, 40], exact: false });
  reading = false;
  o.step(0.1);
  assert.equal(log.follows, 2);
  assert.equal(o.on, false, "the opening is over");
});

test("no crier in time: the opening ends with whoever it is following", () => {
  const { o, log } = stage();
  run(o, WAIT_CRIER + 1, 0.5);
  assert.equal(o.on, false);
  assert.equal(log.follows, 1);
});

test("stopped (the watcher took the camera): nothing more is done", () => {
  const { o, log } = stage({ crier: () => ({ at: [1, 1] }) });
  run(o, 1);
  o.stop();
  const n = log.looks.length;
  run(o, GLIDE + 5);
  assert.equal(log.looks.length, n);
  assert.equal(log.follows, 0);
});
