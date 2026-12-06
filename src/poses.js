// The poses of the townspeople: where the legs, arms, hands and tools are in each picture of a walk, a run, a piece of
// work, standing and sitting. Nothing here knows the dress, the head or the size of the frame: people.js draws those and
// asks this file for the limbs, in the order under (legs), over (arms, hands, tools), face (what is held to the face) and
// top (what is drawn over the head). Every coordinate is in pixels from an origin the caller sets for the layer, facing
// right: under from the feet's row and the figure's left margin, over from the torso's top row, face from the head's top row.
import { hex } from "./iso.js";

// the frames of a picture strip, per view (front, then back)
export const WALK_N = 6, // walking or running: a foot down, lifting, passing; the other
  ACT_N = 4, // at what they do
  IDLE_N = 2, // standing, the second a blink
  SIT_N = 1; // sitting (for now the same as standing; the rowers and the benches)
export const BASE_N = WALK_N + IDLE_N + SIT_N;
// where each run of frames starts, and how many: the base strip (walk, idle, sit) and the action strip (act; run for running)
export const LAYOUT = { walk: [0, WALK_N], idle: [WALK_N, IDLE_N], sit: [WALK_N + IDLE_N, SIT_N], act: [0, ACT_N], run: [0, WALK_N] };
// the picture of an action at which its work lands: the blow, the saw's full push, the pail's fling, the bow, the point made
export const HIT = { hammer: 2, saw: 2, lift: 2, pray: 1, bucket: 2, talk: 2, cry: 1 };

// The skeleton: the legs are LEG rows, from the belt to the feet (it was 3), and the torso gains TORSO row (people.js lengthens
// it); together they make the figure two rows taller (21 px with a hat).
export const LEG = 4,
  TORSO = 1;

// The walk, frame by frame: a foot down, lifting, passing; the other. Running: higher, longer, the arms pumping.
const WALK_LIFT = { L: [0, 1, 1, 0, 0, 0], R: [0, 0, 0, 0, 1, 1] },
  RUN_LIFT = { L: [0, 2, 1, 0, 0, 0], R: [0, 0, 0, 0, 2, 1] },
  WALK_BOB = [0, -1, 0, 0, -1, 0],
  RUN_BOB = [0, -1, -1, 0, -1, -1],
  SWING = [0, 1, 1, 0, -1, -1];

const WOOD = hex("#7a5a3e"),
  IRON = hex("#5e5a56"),
  BLADE = hex("#c4c8cc"),
  SACK = hex("#d6c49a"),
  PAIL = hex("#8a6236"),
  SPLASH = hex("#bfe3ee"),
  MOUTH = hex("#7a2a2e"),
  SHOE = hex("#2b2220");
export const TOOLS = { WOOD, IRON, BLADE, SACK, PAIL, SPLASH };

// One picture's pose. mode: "walk", "act", "idle" or "sit"; action: what they do ("run" runs, in any mode); i: the picture
// of its run; view: 0 towards the viewer, 1 away; k: the kind (the old stoop). Returns
//   bob, headBob: how far the body and the head alone sink (+) or rise (-)
//   kneel: on the knees (no legs drawn)
//   legs: [{ x, lift, stride, bend }]: the foot's column, how high it is lifted, (stride is for later), the column of a knee drawn up (or null)
//   arms: [{ x, y0, y1, hand: [x, y] | null }]: a column of sleeve and the hand at its end
//   tool: what is in the hands, in order: { rect: [x0, y0, x1, y1], c } or { put: [x, y], c }; c is a colour, or "skin"
//   face: the same, over the face (front view only); top: the same, over the head
export function pose(mode, action, i, view, k = {}) {
  const front = view === 0;
  const run = action === "run";
  const act = mode === "act" && !run ? action : null,
    a = i & 3;
  const walking = mode === "walk";
  const lift = (walking ? (run ? RUN_LIFT : WALK_LIFT) : null) || { L: [0], R: [0] };
  const liftL = walking ? lift.L[i] : 0,
    liftR = walking ? lift.R[i] : 0;
  let bob = walking ? (run ? RUN_BOB : WALK_BOB)[i] : 0; // the body rises as a leg passes
  let headBob = 0; // the head alone: a nod, a bow
  if (act === "pray") (bob = 3), (headBob = a === 1 || a === 2 ? 1 : 0); // on their knees, the head bowing
  else if (act === "lift") bob = [2, 1, 0, 0][a]; // stooping, then straightening
  else if ((act === "hammer" || act === "saw") && a === 2) bob = 1; // the body follows the blow
  else if (act === "talk") headBob = a === 2 ? 1 : 0; // a nod to make the point
  if (k.old) bob += 1; // the old stoop a little
  const knee = (x, up) => (run && up === 2 ? (front ? x + 1 : x) : null);
  const legs = [
    { x: 4, lift: liftL, stride: 0, bend: knee(4, liftL) },
    { x: 7, lift: liftR, stride: 0, bend: knee(7, liftR) },
  ];
  const arms = [],
    tool = [],
    face = [],
    top = [];
  if (!act && run) {
    // running: the arms bent and pumping, the hands high
    const s = walking ? SWING[i] : 0;
    arms.push({ x: 2, y0: 1, y1: 3 - s, hand: [1, 3 - s] }, { x: 9, y0: 1, y1: 3 + s, hand: [10, 3 + s] });
  } else if (!act) {
    const swing = walking ? SWING[i] : 0;
    arms.push({ x: 2, y0: 1, y1: 4 + swing, hand: [2, 5 + swing] }, { x: 9, y0: 1, y1: 4 - swing, hand: [9, 5 - swing] });
  } else if (act === "talk") {
    // talking with the hands: one held out open, raised to make the point, the other joining in
    const up = [0, 2, 3, 1][a];
    arms.push({ x: 2, y0: 1, y1: 4 - (a === 3 ? 2 : 0), hand: [a === 3 ? 1 : 2, 5 - (a === 3 ? 3 : 0)] }, { x: 9, y0: 1, y1: 4 - up, hand: [10, 4 - up] });
    if (up >= 2) tool.push({ put: [11, 3 - up], c: "skin" });
  } else if (act === "hammer") {
    // the left hand steadies the work, the right swings the mallet up, and down on it
    arms.push({ x: 2, y0: 1, y1: 3, hand: [2, 4] });
    if (a === 0) {
      arms.push({ x: 9, y0: -2, y1: 1, hand: [9, -3] });
      tool.push({ rect: [10, -6, 10, -3], c: WOOD }, { rect: [9, -7, 11, -6], c: IRON });
    } else if (a === 2) {
      arms.push({ x: 9, y0: 1, y1: 4, hand: [10, 5] });
      tool.push({ rect: [11, 3, 11, 5], c: WOOD }, { rect: [11, 6, 12, 7], c: IRON });
    } else {
      arms.push({ x: 9, y0: 0, y1: 2, hand: [10, 1] });
      tool.push({ rect: [11, -2, 11, 1], c: WOOD }, { rect: [10, -3, 12, -2], c: IRON });
    }
  } else if (act === "saw") {
    // both hands on the saw, pushing and pulling through the timber
    const d = [0, 1, 2, 1][a];
    arms.push({ x: 2, y0: 2, y1: 4, hand: [8 + d, 5] }, { x: 9, y0: 2, y1: 4, hand: [9 + d, 5] });
    tool.push({ rect: [6 + d, 6, 12, 6], c: BLADE }, { put: [12, 7], c: WOOD });
  } else if (act === "lift") {
    // stooping to a sack at the feet, then heaving it onto the shoulder
    const up = a >= 2;
    arms.push({ x: 2, y0: up ? -1 : 1, y1: up ? 2 : 5, hand: null }, { x: 9, y0: up ? -1 : 1, y1: up ? 2 : 5, hand: null });
    if (!up) tool.push({ rect: [4, 6, 7, 8], c: SACK });
    else top.push({ rect: [6, -3, 11, 1], c: SACK }, { rect: [7, -4, 10, -4], c: SACK }, { rect: [7, -1, 10, -1], c: SACK.map((v) => v * 0.8) }); // (heaved onto the shoulder: over the head)
  } else if (act === "pray") {
    // hands joined in front, raised as the head bows
    const r = a === 1 || a === 2 ? 1 : 0;
    arms.push({ x: 2, y0: 1, y1: 3 - r, hand: null }, { x: 9, y0: 1, y1: 3 - r, hand: null });
    tool.push({ rect: [5, 2 - r, 6, 3 - r], c: "skin" });
  } else if (act === "cry") {
    // one hand cupped at the mouth (over the face), the other waving the passers-by over
    arms.push({ x: 2, y0: 1, y1: 2, hand: null }, { x: 9, y0: 1 - (a & 1) * 2, y1: 3 - (a & 1) * 2, hand: [10, 2 - (a & 1) * 3] });
    if (front) {
      face.push({ put: [2, 6], c: "skin" });
      if (a & 1) face.push({ put: [6, 6], c: MOUTH }); // and the mouth open on the cry
    }
  } else if (act === "bucket") {
    // the pail at the hip, swung up, flung (and the water flying), let down
    const y = [4, -2, 1, 5][a];
    arms.push({ x: 2, y0: Math.min(y, 1), y1: Math.max(y, 1), hand: null }, { x: 9, y0: Math.min(y, 1), y1: Math.max(y, 1), hand: null });
    tool.push({ rect: [9, y - 1, 11, y + 1], c: PAIL });
    if (a === 2) for (let n = 0; n < 4; n++) tool.push({ put: [11 + (n >> 1), y - 2 + n], c: SPLASH });
  }
  return { bob, headBob, kneel: act === "pray", legs, arms, tool, face, top };
}

const colourOf = (c, look) => (c === "skin" ? look.skin : c);
// Draw one layer of a pose. put(x, y, colour) and rect(x0, y0, x1, y1, colour) are the caller's, with the layer's origin.
export function paintLimbs(put, rect, p, look, k, layer) {
  if (layer === "under") {
    const long = k.body === "dress" || k.body === "habit" || k.body === "skirt";
    const legs = hex(k.legs),
      shoe = k.bare ? look.skin : SHOE;
    for (const { x, lift, bend } of p.legs) {
      if (!long && !p.kneel) rect(x, -LEG, x + 1, -1 - lift, legs);
      put(x, -lift, shoe);
      put(x + 1, -lift, shoe);
      if (bend !== null && !long) put(bend, -1, legs);
    }
  } else if (layer === "over") {
    for (const a of p.arms) {
      rect(a.x, a.y0, a.x, a.y1, look.coat);
      if (a.hand) put(a.hand[0], a.hand[1], look.skin);
    }
    for (const t of p.tool) t.rect ? rect(...t.rect, colourOf(t.c, look)) : put(...t.put, colourOf(t.c, look));
  } else {
    for (const t of p[layer]) t.rect ? rect(...t.rect, colourOf(t.c, look)) : put(...t.put, colourOf(t.c, look));
  }
}
