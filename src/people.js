// Small chibi townspeople of 1765 Lisbon, drawn pixel by pixel.
// Each person gets a strip of 24 frames, 12 towards the viewer and 12 away: 6 walking (or running), 4 at
// what they are doing (hammering, sawing, heaving a load, praying, crying fish, throwing a bucket,
// talking with their hands) and 2 standing (the second a blink).
import { hex, rng } from "./iso.js";

export const FW = 16,
  FH = 24; // frame size; the feet stand on row FH - 2 (room above for a basket, beside for a plank)
const OUT = hex("#2a1e1f");
const SKIN = ["#f1c9a3", "#dba67c", "#b5784f", "#80502f", "#5c3a24"].map(hex);
const HAIR = ["#2b2220", "#4a3326", "#6e4b2f", "#9c8f86"].map(hex);

// the frames of each view: walking, then the action, then standing
export const WALK = 6,
  ACT = 6,
  IDLE = 10,
  PER_VIEW = 12,
  FRAMES = PER_VIEW * 2;
export const KINDS = {
  gentleman: { w: 1.2, hat: ["tricorn", "tricorn", "wig"], coat: ["#5a4636", "#4f6b45", "#7a3b3b", "#6b6359", "#8a6a3a", "#5b3f5a"], legs: "#e8e2d2", body: "coat" },
  labourer: { w: 3, hat: ["barrete", "cap", "none"], coat: ["#e6dfcc", "#b9c4c4", "#d6b98c", "#c9a98a", "#a8b48f"], legs: "#7a5a3e", body: "shirt", load: [null, "plank", "stone"] },
  galego: { w: 1.6, hat: ["cap", "none"], coat: ["#8a6a48", "#6f5a44", "#7a6a52"], legs: "#5b4a3a", body: "shirt", load: ["barrel"] },
  varina: { w: 1, hat: ["basket"], coat: ["#b0443a", "#3d5a80", "#c9a13c", "#4f6b45"], legs: "#2f2a33", body: "skirt", bare: true },
  lady: { w: 1.4, hat: ["kerchief"], coat: ["#7a3b5a", "#3d6a5e", "#8a5a2e", "#4a4f7a"], legs: "#c9b48c", body: "dress" },
  capote: { w: 1.4, hat: ["hood"], coat: ["#3a3540"], legs: "#3a3540", body: "dress" },
  friar: { w: 0.5, hat: ["tonsure"], coat: ["#6a4a32", "#2b2830"], legs: "#6a4a32", body: "habit" },
  soldier: { w: 0.4, hat: ["tricorn"], coat: ["#2f4a7a"], legs: "#e8e2d2", body: "coat", load: ["musket"], belts: true },
  sailor: { w: 1.4, hat: ["barrete", "none", "cap"], coat: ["#e8e2d2"], legs: "#4a5f86", body: "stripes", bare: true },
  // more of the city's people: fishermen with their nets, old men with a stick, the poor, nuns, maids
  fisherman: { w: 0.9, hat: ["barrete", "barrete", "none"], coat: ["#3d5a80", "#6f5a44", "#8a7a5a", "#b9c4c4"], legs: "#4a3a30", body: "shirt", bare: true, load: ["net"], beard: 0.5 },
  elder: { w: 0.6, hat: ["tricorn", "none", "cap"], coat: ["#5a4636", "#4a4f5a", "#6b6359"], legs: "#c9c4b8", body: "coat", load: ["cane"], old: true, beard: 0.4 },
  beggar: { w: 0.3, hat: ["none", "cap"], coat: ["#7a6a52", "#6f5a44"], legs: "#5b4a3a", body: "shirt", bare: true, rags: true, beard: 0.6 },
  nun: { w: 0.3, hat: ["veil"], coat: ["#2b2830", "#4a3f36"], legs: "#2b2830", body: "habit" },
  maid: { w: 0.9, hat: ["kerchief"], coat: ["#8a5a2e", "#3d6a5e", "#7a3b3b", "#5b6a8a"], legs: "#c9b48c", body: "skirt", load: ["jug"] },
  // characters that only appear when the story calls for them
  crier: { w: 0, hat: ["tricorn"], coat: ["#3f6b4a"], legs: "#e8e2d2", body: "coat", load: ["scroll"] },
  marques: { w: 0, hat: ["wig"], coat: ["#7a2a2e"], legs: "#e8e2d2", body: "coat", load: ["cane"] },
  tourist: { w: 0, hat: ["sunhat", "cap", "none"], coat: ["#e08a3a", "#5b9ac0", "#e6dfcc", "#c4553f", "#7a9a4a"], legs: "#3d5a80", body: "shirt", load: ["camera"] },
};

// Fashion by era: the same trades, other clothes. Each era overrides some fields of KINDS.
export const FASHION = {
  1765: {},
  1850: {
    gentleman: { hat: ["tophat", "tophat", "bowler"], coat: ["#2b2830", "#3a3540", "#4a3f36", "#2f3a4a"], legs: "#4a4540" },
    labourer: { hat: ["flatcap", "barrete", "none"] },
    lady: { hat: ["sunhat", "kerchief"], coat: ["#5a3f5a", "#3d5a5e", "#7a4a3a", "#2f3a4a"] },
    soldier: { hat: ["shako"], coat: ["#2f3a5a"], legs: "#c9c4b8" },
    crier: { hat: ["flatcap"], coat: ["#4a3f36"], legs: "#4a4540" },
    friar: { w: 0 },
  },
  1910: {
    gentleman: { hat: ["bowler", "bowler", "tophat", "flatcap"], coat: ["#2b2830", "#4a4540", "#5a5248", "#2f3a4a"], legs: "#3a3540" },
    labourer: { hat: ["flatcap", "flatcap", "none"], coat: ["#6f6a60", "#8a7a5a", "#5b6a6a", "#e6dfcc"], legs: "#4a4540" },
    galego: { w: 0.4, hat: ["flatcap"] },
    lady: { w: 1.6, hat: ["sunhat", "sunhat", "none"], coat: ["#2f3a4a", "#6a4a5a", "#3d5a5e", "#e6dfcc"] },
    capote: { w: 0.4 },
    soldier: { hat: ["kepi"], coat: ["#3d5a80"], legs: "#2f3a4a", load: [null] }, // a policeman now
    crier: { hat: ["flatcap"], coat: ["#6f6a60"], legs: "#4a4540" }, // the newspaper boy
    friar: { w: 0 },
  },
  1960: {
    gentleman: { hat: ["none", "none", "bowler"], coat: ["#3a3a40", "#4a4f5a", "#5a5248", "#2f3a4a", "#6b6359"], legs: "#3a3a40" },
    labourer: { hat: ["flatcap", "none"], coat: ["#5b6a8a", "#6f6a60", "#e6dfcc"], legs: "#3d4a6a" },
    galego: { w: 0 },
    lady: { w: 2, hat: ["none", "none", "kerchief"], coat: ["#c4553f", "#3d6a5e", "#d8b25a", "#5b9ac0", "#e6dfcc"], legs: "#c9b48c" },
    capote: { w: 0 },
    soldier: { hat: ["kepi"], coat: ["#2f3a4a"], legs: "#2f3a4a", load: [null] },
    crier: { hat: ["flatcap"], coat: ["#6f6a60"], legs: "#4a4540" },
    friar: { w: 0 },
  },
  2010: {
    gentleman: { w: 1.5, hat: ["none"], coat: ["#3a3a40", "#5b9ac0", "#e6dfcc", "#4a4f5a"], legs: "#3a3a40" },
    labourer: { w: 2, hat: ["cap", "none"], coat: ["#e08a3a", "#e6dfcc", "#d8b25a"], legs: "#3d5a80" },
    galego: { w: 0 },
    lady: { w: 2, hat: ["none"], coat: ["#c4553f", "#3d6a5e", "#5b9ac0", "#2b2830", "#e6dfcc"], legs: "#3d5a80" },
    capote: { w: 0 },
    varina: { w: 0.5 },
    soldier: { w: 0.3, hat: ["cap"], coat: ["#2f3a4a"], legs: "#2f3a4a", load: [null] },
    tourist: { w: 3 },
    crier: { hat: ["none"], coat: ["#e6dfcc"], legs: "#3d5a80" },
    friar: { w: 0 },
  },
};
export const fashionOf = (year) => (year >= 1985 ? 2010 : year >= 1940 ? 1960 : year >= 1890 ? 1910 : year >= 1820 ? 1850 : 1765);
const kindIn = (kind, era) => ({ ...KINDS[kind], ...(FASHION[era]?.[kind] || {}) });

// The walk, frame by frame: a foot down, lifting, passing; the other. Running: higher, longer, the arms
// pumping.
const WALK_LIFT = { L: [0, 1, 1, 0, 0, 0], R: [0, 0, 0, 0, 1, 1] },
  RUN_LIFT = { L: [0, 2, 1, 0, 0, 0], R: [0, 0, 0, 0, 2, 1] },
  WALK_BOB = [0, -1, 0, 0, -1, 0],
  RUN_BOB = [0, -1, -1, 0, -1, -1],
  SWING = [0, 1, 1, 0, -1, -1];

function draw(kind, k, look, view, mode, i) {
  const grid = new Map();
  const put = (x, y, c) => x >= 0 && y >= 0 && x < FW && y < FH && grid.set(y * FW + x, c);
  const rect = (x0, y0, x1, y1, c) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c);
  };
  const front = view === 0;
  const run = look.action === "run";
  const act = mode === "act" && !run ? look.action : null,
    a = i & 3;
  const walking = mode === "walk";
  const liftL = walking ? (run ? RUN_LIFT : WALK_LIFT).L[i] : 0,
    liftR = walking ? (run ? RUN_LIFT : WALK_LIFT).R[i] : 0;
  let b = walking ? (run ? RUN_BOB : WALK_BOB)[i] : 0; // the body rises as a leg passes
  let hb = 0; // the head alone: a nod, a bow
  if (act === "pray") (b = 3), (hb = a === 1 || a === 2 ? 1 : 0); // on their knees, the head bowing
  else if (act === "lift") b = [2, 1, 0, 0][a]; // stooping, then straightening
  else if ((act === "hammer" || act === "saw") && a === 2) b = 1; // the body follows the blow
  else if (act === "talk") hb = a === 2 ? 1 : 0; // a nod to make the point
  if (k.old) b += 1; // the old stoop a little
  const blink = mode === "idle" && i === 1;
  const foot = FH - 2;
  const coat = look.coat,
    dark = coat.map((v) => v * 0.72),
    skin = look.skin,
    hair = look.hair,
    legs = hex(k.legs);
  const ox = 2, // left margin for the outline and what is held out
    oy = 3; // room above for what is carried on the head

  // legs and feet
  const long = k.body === "dress" || k.body === "habit" || k.body === "skirt";
  for (const [x, up] of [[ox + 4, liftL], [ox + 7, liftR]]) {
    if (!long && act !== "pray") rect(x, foot - 3, x + 1, foot - 1 - up, legs);
    put(x, foot - up, k.bare ? skin : hex("#2b2220"));
    put(x + 1, foot - up, k.bare ? skin : hex("#2b2220"));
    if (run && up === 2 && !long) put(front ? x + 1 : x, foot - 1, legs); // the knee drawn up
  }
  // body
  const top = 9 + oy + b;
  if (k.body === "coat") {
    rect(ox + 3, top, ox + 8, foot - 4, coat);
    rect(ox + 3, foot - 4, ox + 8, foot - 3, coat); // tails
    rect(ox + 4, foot - 4, ox + 7, foot - 3, hex("#5b4a3a")); // breeches
    if (front) {
      rect(ox + 5, top, ox + 6, top + 1, hex("#efe9da"));
      put(ox + 5, top + 3, hex("#d8b25a"));
      put(ox + 6, top + 3, hex("#d8b25a"));
    }
    if (k.belts) for (let i = 0; i < 4; i++) put(ox + 3 + i + (front ? 1 : 0), top + i, hex("#efe9da"));
  } else if (k.body === "shirt" || k.body === "stripes") {
    rect(ox + 3, top, ox + 8, foot - 4, coat);
    if (k.body === "stripes") for (let y = top + 1; y < foot - 4; y += 2) rect(ox + 3, y, ox + 8, y, look.stripe);
    rect(ox + 3, foot - 4, ox + 8, foot - 3, legs);
    rect(ox + 3, top + 4, ox + 8, top + 4, hex("#5b4a3a")); // sash
  } else {
    // dresses, skirts and habits reach the ground
    rect(ox + 3, top, ox + 8, top + 2, coat);
    for (let y = top + 3; y <= foot - 1; y++) {
      const wide = y > top + 6 ? 1 : 0;
      // the hem swings to the side of the leg that steps
      const sway = y >= foot - 2 ? (liftL ? -1 : liftR ? 1 : 0) : 0;
      rect(ox + 3 - wide + Math.min(0, sway), y, ox + 8 + wide + Math.max(0, sway), y - ((liftL || liftR) && y === foot - 1 ? 1 : 0), k.body === "skirt" && y > top + 3 ? dark : coat);
    }
    if (k.body === "skirt" && front) rect(ox + 5, top + 4, ox + 6, foot - 2, hex("#efe9da")); // apron
    if (k.body === "habit") rect(ox + 3, top + 3, ox + 8, top + 3, hex("#e6dcc0")); // cord
    if (k.body === "dress" && kind === "lady") rect(ox + 3, top, ox + 8, top, hex("#efe9da"));
  }
  // arms and hands, and what they hold at work
  const arm = (x, y0, y1) => rect(x, y0, x, y1, coat);
  const WOOD = hex("#7a5a3e"),
    IRON = hex("#5e5a56"),
    BLADE = hex("#c4c8cc"),
    SACK = hex("#d6c49a"),
    PAIL = hex("#8a6236"),
    SPLASH = hex("#bfe3ee");
  if (!act && run) {
    // running: the arms bent and pumping, the hands high
    const s = walking ? SWING[i] : 0;
    arm(ox + 2, top + 1, top + 3 - s);
    put(ox + 1, top + 3 - s, skin);
    arm(ox + 9, top + 1, top + 3 + s);
    put(ox + 10, top + 3 + s, skin);
  } else if (!act) {
    const swing = walking ? SWING[i] : 0;
    arm(ox + 2, top + 1, top + 4 + swing);
    put(ox + 2, top + 5 + swing, skin);
    arm(ox + 9, top + 1, top + 4 - swing);
    put(ox + 9, top + 5 - swing, skin);
  } else if (act === "talk") {
    // talking with the hands: one held out open, raised to make the point, the other joining in
    arm(ox + 2, top + 1, top + 4 - (a === 3 ? 2 : 0));
    put(a === 3 ? ox + 1 : ox + 2, top + 5 - (a === 3 ? 3 : 0), skin);
    const up = [0, 2, 3, 1][a];
    arm(ox + 9, top + 1, top + 4 - up);
    put(ox + 10, top + 4 - up, skin);
    if (up >= 2) put(ox + 11, top + 3 - up, skin);
  } else if (act === "hammer") {
    // the left hand steadies the work, the right swings the mallet up, and down on it
    arm(ox + 2, top + 1, top + 3);
    put(ox + 2, top + 4, skin);
    if (a === 0) {
      arm(ox + 9, top - 2, top + 1);
      put(ox + 9, top - 3, skin);
      rect(ox + 10, top - 6, ox + 10, top - 3, WOOD);
      rect(ox + 9, top - 7, ox + 11, top - 6, IRON);
    } else if (a === 2) {
      arm(ox + 9, top + 1, top + 4);
      put(ox + 10, top + 5, skin);
      rect(ox + 11, top + 3, ox + 11, top + 5, WOOD);
      rect(ox + 11, top + 6, ox + 12, top + 7, IRON);
    } else {
      arm(ox + 9, top, top + 2);
      put(ox + 10, top + 1, skin);
      rect(ox + 11, top - 2, ox + 11, top + 1, WOOD);
      rect(ox + 10, top - 3, ox + 12, top - 2, IRON);
    }
  } else if (act === "saw") {
    // both hands on the saw, pushing and pulling through the timber
    const d = [0, 1, 2, 1][a];
    arm(ox + 2, top + 2, top + 4);
    arm(ox + 9, top + 2, top + 4);
    put(ox + 8 + d, top + 5, skin);
    put(ox + 9 + d, top + 5, skin);
    rect(ox + 6 + d, top + 6, ox + 12, top + 6, BLADE);
    put(ox + 12, top + 7, WOOD);
  } else if (act === "lift") {
    // stooping to a sack at the feet, then heaving it onto the shoulder
    const up = a >= 2;
    arm(ox + 2, up ? top - 1 : top + 1, up ? top + 2 : top + 5);
    arm(ox + 9, up ? top - 1 : top + 1, up ? top + 2 : top + 5);
    if (!up) rect(ox + 4, top + 6, ox + 7, top + 8, SACK); // (heaved onto the shoulder: drawn over the head, below)
  } else if (act === "pray") {
    // hands joined in front, raised as the head bows
    const r = a === 1 || a === 2 ? 1 : 0;
    arm(ox + 2, top + 1, top + 3 - r);
    arm(ox + 9, top + 1, top + 3 - r);
    rect(ox + 5, top + 2 - r, ox + 6, top + 3 - r, skin);
  } else if (act === "cry") {
    // one hand cupped at the mouth (drawn over the head), the other waving the passers-by over
    arm(ox + 2, top + 1, top + 2);
    arm(ox + 9, top + 1 - (a & 1) * 2, top + 3 - (a & 1) * 2);
    put(ox + 10, top + 2 - (a & 1) * 3, skin);
  } else if (act === "bucket") {
    // the pail at the hip, swung up, flung (and the water flying), let down
    const y = [top + 4, top - 2, top + 1, top + 5][a];
    arm(ox + 2, Math.min(y, top + 1), Math.max(y, top + 1));
    arm(ox + 9, Math.min(y, top + 1), Math.max(y, top + 1));
    rect(ox + 9, y - 1, ox + 11, y + 1, PAIL);
    if (a === 2) for (let i = 0; i < 4; i++) put(ox + 11 + (i >> 1), y - 2 + i, SPLASH);
  }

  // head: a big round chibi head
  const h0 = 2 + oy + b + hb;
  rect(ox + 3, h0 + 1, ox + 8, h0 + 6, skin);
  rect(ox + 4, h0, ox + 7, h0, skin);
  if (front) rect(ox + 4, h0 + 7, ox + 7, h0 + 7, skin);
  else {
    // from behind: a narrow neck between shoulders, a collar either side of it
    rect(ox + 5, h0 + 7, ox + 6, h0 + 7, skin);
    const c = look.coat.map((v) => Math.min(255, v * 1.18 + 14));
    put(ox + 4, h0 + 7, c);
    put(ox + 7, h0 + 7, c);
  }
  if (front) {
    rect(ox + 3, h0, ox + 8, h0 + 1, hair);
    put(ox + 3, h0 + 2, hair);
    put(ox + 8, h0 + 2, hair);
    // eyes look a little to the right; the strip is mirrored for people walking left
    for (const ex of [ox + 5, ox + 8]) rect(ex, blink ? h0 + 5 : h0 + 4, ex, h0 + 5, hex("#2b2220"));
    put(ox + 3, h0 + 5, skin.map((v) => Math.min(255, v * 1.06 + 12)));
  } else {
    rect(ox + 3, h0, ox + 8, h0 + 6, hair);
    // light on the crown, so the back of the head has a shape
    rect(ox + 4, h0 + 1, ox + 6, h0 + 1, hair.map((v) => Math.min(255, v * 1.35 + 22)));
  }
  // a beard or a moustache on some of the men; grey hair on the old
  if (look.beard && front) {
    if (look.beard === "full") rect(ox + 3, h0 + 6, ox + 8, h0 + 7, hair), put(ox + 3, h0 + 5, hair), put(ox + 8, h0 + 5, hair);
    else rect(ox + 4, h0 + 6, ox + 7, h0 + 6, hair);
  }
  // a woman's hair gathered in a bun, or in a plait down her back, below her kerchief
  if (look.bun && !front) rect(ox + 4, h0 + 6, ox + 7, h0 + (look.bun === "plait" ? 9 : 7), hair);
  if (act === "cry" && front) {
    put(ox + 2, h0 + 6, skin); // the hand at the mouth
    if (a & 1) put(ox + 6, h0 + 6, hex("#7a2a2e")); // and the mouth open on the cry
  }

  // hats and loads
  const hat = look.hat;
  if (hat === "wig") {
    const c = hex("#e4e0d6");
    rect(ox + 3, h0 - 1, ox + 8, h0 + 1, c);
    rect(ox + 2, h0 + 2, ox + 2, h0 + 4, c);
    rect(ox + 9, h0 + 2, ox + 9, h0 + 4, c);
    if (!front) rect(ox + 3, h0, ox + 8, h0 + 5, c), rect(ox + 5, h0 + 6, ox + 6, h0 + 8, hex("#26232a"));
  } else if (hat === "tricorn") {
    const c = hex("#26232a");
    rect(ox + 4, h0 - 2, ox + 7, h0 - 2, c);
    rect(ox + 3, h0 - 1, ox + 8, h0, c);
    rect(ox + 2, h0 + 1, ox + 9, h0 + 1, c);
    put(ox + 2, h0 + 1, hex("#d8b25a"));
    put(ox + 9, h0 + 1, hex("#d8b25a"));
    if (!front) rect(ox + 5, h0 + 7, ox + 6, h0 + 8, hex("#26232a")); // queue ribbon
  } else if (hat === "barrete") {
    const c = hex("#a8352e");
    rect(ox + 3, h0 - 1, ox + 8, h0 + 1, c);
    rect(ox + 8, h0 - 2, ox + 10, h0, c);
    put(ox + 10, h0 + 1, c);
  } else if (hat === "cap") {
    rect(ox + 3, h0 - 1, ox + 8, h0 + 1, look.cap);
  } else if (hat === "basket") {
    // a round woven basket of sardines carried on a ring of cloth
    const c = hex("#b8894f"),
      d = hex("#8a6236");
    rect(ox + 2, h0 - 4, ox + 9, h0 - 1, c);
    for (let x = ox + 2; x <= ox + 9; x++) put(x, h0 - 3 + (x & 1), d);
    if (look.load !== "empty") {
      rect(ox + 3, h0 - 6, ox + 8, h0 - 5, hex("#9fb4bd"));
      for (let i = 0; i < 3; i++) put(ox + 3 + i * 2, h0 - 6, hex("#e8f0f2"));
    }
    rect(ox + 3, h0, ox + 8, h0 + 1, look.scarf);
  } else if (hat === "kerchief") {
    rect(ox + 3, h0 - 1, ox + 8, h0 + 1, look.scarf);
    if (!front) rect(ox + 3, h0, ox + 8, h0 + 3, look.scarf);
    put(ox + 3, h0 + 2, look.scarf);
    put(ox + 8, h0 + 2, look.scarf);
  } else if (hat === "hood") {
    // capote e lenço: a dark cloak over the shoulders and a coloured kerchief on the head
    const c = hex("#322e38"); // a shade apart from the outline, so the cloak keeps its shape
    rect(ox + 2, h0 - 1, ox + 9, h0 + 1, look.scarf);
    rect(ox + 2, h0 + 2, ox + 2, h0 + 7, c);
    rect(ox + 9, h0 + 2, ox + 9, h0 + 7, c);
    if (!front) rect(ox + 3, h0 - 1, ox + 8, h0 + 5, look.scarf), rect(ox + 2, h0 + 6, ox + 9, h0 + 8, c);
  } else if (hat === "tophat") {
    const c = hex("#26232a");
    rect(ox + 4, h0 - 2, ox + 7, h0, c);
    rect(ox + 2, h0 + 1, ox + 9, h0 + 1, c);
    rect(ox + 4, h0, ox + 7, h0, hex("#5a4636"));
  } else if (hat === "bowler") {
    const c = hex("#2b2830");
    rect(ox + 4, h0 - 1, ox + 7, h0, c);
    rect(ox + 3, h0 + 1, ox + 8, h0 + 1, c);
  } else if (hat === "flatcap") {
    rect(ox + 3, h0, ox + 8, h0 + 1, look.cap);
    put(ox + (front ? 9 : 2), h0 + 1, look.cap);
  } else if (hat === "shako") {
    rect(ox + 4, h0 - 2, ox + 7, h0 + 1, hex("#26232a"));
    put(ox + 5, h0 - 3, hex("#b0443a"));
    put(ox + 6, h0 - 1, hex("#d8b25a"));
  } else if (hat === "kepi") {
    rect(ox + 3, h0 - 1, ox + 8, h0 + 1, hex("#2f3a4a"));
    put(ox + (front ? 9 : 2), h0 + 1, hex("#1a1a1e"));
  } else if (hat === "sunhat") {
    rect(ox + 1, h0 + 1, ox + 10, h0 + 1, look.scarf);
    rect(ox + 3, h0 - 1, ox + 8, h0, look.scarf);
    put(ox + 4, h0, hex("#2a1e1f"));
  } else if (hat === "veil") {
    // a nun's black veil over a white wimple
    const c = hex("#1e1c22");
    rect(ox + 2, h0 - 1, ox + 9, h0 + 1, c);
    rect(ox + 2, h0 + 2, ox + 2, h0 + 8, c);
    rect(ox + 9, h0 + 2, ox + 9, h0 + 8, c);
    if (front) rect(ox + 3, h0 + 1, ox + 8, h0 + 1, hex("#efe9da")), rect(ox + 4, h0 + 7, ox + 7, h0 + 8, hex("#efe9da"));
    else rect(ox + 3, h0, ox + 8, h0 + 7, c);
  } else if (hat === "tonsure") {
    rect(ox + 4, h0, ox + 7, h0, skin);
    rect(ox + 2, h0 + 6, ox + 9, h0 + 8, coat); // hood folded on the shoulders
  }
  if (act === "lift" && a >= 2) {
    rect(ox + 6, top - 3, ox + 11, top + 1, SACK);
    rect(ox + 7, top - 4, ox + 10, top - 4, SACK);
    rect(ox + 7, top - 1, ox + 10, top - 1, shadeHex(SACK));
  }
  if (look.load === "plank") {
    rect(ox, top + 1, ox + 12, top + 1, hex("#b98249")); // on the shoulder, under the chin
    put(ox + 9, top + 2, skin);
  }
  if (look.load === "stone") {
    // a dressed stone held against the chest: seen from behind, its ends either side
    if (front) rect(ox + 4, top + 2, ox + 7, top + 4, hex("#e2d9c2")), rect(ox + 4, top + 4, ox + 7, top + 4, hex("#c9bfa6"));
    else rect(ox + 1, top + 2, ox + 2, top + 4, hex("#e2d9c2")), rect(ox + 9, top + 2, ox + 10, top + 4, hex("#e2d9c2"));
  }
  if (look.load === "barrel") {
    const c = hex("#9a6a3e");
    rect(ox + 8, top - 3, ox + 12, top, c);
    rect(ox + 9, top - 3, ox + 9, top, hex("#4a3a30"));
    rect(ox + 11, top - 3, ox + 11, top, hex("#4a3a30"));
  }
  if (look.load === "sack") {
    // a sack of grain or lime over the shoulder
    const c = hex(look.sack || "#d6c49a");
    rect(ox + 6, top - 3, ox + 11, top + 1, c);
    rect(ox + 7, top - 4, ox + 10, top - 4, c);
    put(ox + 11, top - 3, hex("#8a6236"));
    rect(ox + 7, top - 1, ox + 10, top - 1, shadeHex(c));
  }
  if (look.load === "crate") {
    // a small case held in both arms
    const c = hex("#a0703e"),
      d = hex("#6e4a33");
    if (front) {
      rect(ox + 3, top + 2, ox + 8, top + 5, c);
      rect(ox + 3, top + 3, ox + 8, top + 3, d);
      put(ox + 5, top + 5, d);
    } else {
      put(ox + 2, top + 3, c), put(ox + 9, top + 3, c);
    }
  }
  if (look.load === "fishbasket") {
    rect(ox + 9, top + 4, ox + 12, top + 6, hex("#b8894f"));
    rect(ox + 9, top + 3, ox + 12, top + 3, hex("#9fb4bd"));
  }
  if (look.load === "bread") {
    rect(ox + 9, top + 3, ox + 11, top + 4, hex("#c08a45"));
    put(ox + 10, top + 3, hex("#e0b070"));
  }
  if (look.load === "scroll") {
    if (front) rect(ox + 4, top + 1, ox + 7, top + 4, hex("#efe9da")), rect(ox + 4, top + 1, ox + 7, top + 1, hex("#c9b48c"));
    else rect(ox + 9, top + 2, ox + 10, top + 4, hex("#efe9da"));
  }
  if (look.load === "net") {
    // a fishing net bundled over the shoulder, its cork floats showing
    const c = hex("#8a7a5a");
    rect(ox + 7, top - 3, ox + 12, top + 2, c);
    for (let y = top - 3; y <= top + 2; y++) for (let x = ox + 7 + (y & 1); x <= ox + 12; x += 2) put(x, y, hex("#5b4a3a"));
    put(ox + 8, top + 2, hex("#c9a13c")), put(ox + 11, top - 2, hex("#c9a13c"));
  }
  if (look.load === "jug") {
    // an earthenware water jug carried on the head
    const c = hex("#b0552f"),
      lit = hex("#d98a5c"),
      dk = hex("#8a3f22");
    rect(ox + 5, h0 - 1, ox + 6, h0 - 1, dk); // its foot, on the pad
    rect(ox + 3, h0 - 3, ox + 8, h0 - 2, c); // the round belly
    rect(ox + 4, h0 - 4, ox + 7, h0 - 4, c);
    rect(ox + 5, h0 - 5, ox + 6, h0 - 5, dk); // the neck and lip
    put(ox + 4, h0 - 3, lit), put(ox + 5, h0 - 4, lit); // the light on it
    put(ox + 8, h0 - 4, dk), put(ox + 9, h0 - 3, dk); // the handle
  }
  if (look.rags) {
    // patches on the shirt and a tear at the hem
    put(ox + 4, top + 2, hex("#a8946a")), put(ox + 5, top + 2, hex("#a8946a"));
    put(ox + 7, top + 5, hex("#5a4636"));
    put(ox + 8, foot - 4, hex("#c9b48c"));
  }
  if (look.load === "cane") {
    rect(ox + 11, top + 2, ox + 11, foot, hex("#4a3a30"));
    put(ox + 11, top + 1, hex("#d8b25a"));
  }
  if (look.load === "camera") {
    if (front) rect(ox + 4, top + 2, ox + 7, top + 3, hex("#26232a")), put(ox + 5, top + 2, hex("#7fb2b5"));
    else rect(ox + 9, top + 3, ox + 10, top + 4, hex("#26232a")); // on its strap at the hip
  }
  if (look.load === "musket") {
    rect(ox + 10, h0 - 2, ox + 10, top + 5, hex("#4a3a30"));
    put(ox + 10, h0 - 3, hex("#9c9a96"));
  }

  // 1 px dark outline around the figure
  const out = new Map(grid);
  for (const n of grid.keys()) {
    const x = n % FW,
      y = (n - x) / FW;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx,
        yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < FW && yy < FH && !grid.has(yy * FW + xx)) out.set(yy * FW + xx, OUT);
    }
  }
  return out;
}

const shadeHex = (c) => c.map((v) => v * 0.8);

// A strip of frames for one person: walking towards the viewer, then walking away.
// `load` overrides what the person carries; the rest of the look comes from the seed.
export function personStrip(kind, seed, load, era = 1765, action = null) {
  const r = rng(seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const k = kindIn(kind, era);
  const look = {
    coat: hex(pick(k.coat)),
    skin: pick(SKIN),
    hair: kind === "friar" ? pick(SKIN) : pick(HAIR),
    scarf: hex(pick(["#c9a13c", "#b0443a", "#e6dfcc", "#4f6b45", "#7a3b5a"])),
    cap: hex(pick(["#5b4a3a", "#2f3a4a", "#6b5a3a"])),
    stripe: hex(pick(["#3d5a80", "#a8352e"])),
    hat: pick(k.hat),
    load: k.load ? pick(k.load) : null,
  };
  // the men, some bearded; the women, their hair up in a bun or a plait; the old, grey
  const men = ["gentleman", "labourer", "galego", "sailor", "soldier", "fisherman", "elder", "beggar", "crier"];
  if (men.includes(kind) && r() < (k.beard ?? 0.25)) look.beard = r() < 0.5 ? "full" : "moustache";
  if (["lady", "varina", "maid", "capote"].includes(kind) && r() < 0.7) look.bun = r() < 0.5 ? "bun" : "plait";
  if (k.old) look.hair = hex(r() < 0.6 ? "#c9c4b8" : "#9c9a96");
  if (load !== undefined) look.load = load;
  look.action = action;
  if (action && action !== "run") look.load = null; // the hands are busy
  if (load === "lime") (look.load = "sack"), (look.sack = "#ece6d6"); // lime is whiter than grain
  if (load === "bundle") (look.load = "sack"), (look.sack = "#a4553f"); // a bundle of belongings tied in a red cloth
  const canvas = new OffscreenCanvas(FW * FRAMES, FH);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(FW * FRAMES, FH);
  for (let i = 0; i < FRAMES; i++) {
    const view = i >= PER_VIEW ? 1 : 0,
      f = i % PER_VIEW;
    const [mode, j] = f < ACT ? ["walk", f] : f < IDLE ? ["act", f - ACT] : ["idle", f - IDLE];
    for (const [n, c] of draw(kind, k, look, view, mode, j)) {
      const x = n % FW,
        y = (n - x) / FW;
      img.data.set([c[0], c[1], c[2], 255], (y * FW * FRAMES + i * FW + x) * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function pickKind(r, era = 1765) {
  const ks = Object.keys(KINDS).map((name) => [name, kindIn(name, era).w]);
  const total = ks.reduce((s, [, w]) => s + w, 0);
  let t = r() * total;
  for (const [name, w] of ks) if ((t -= w) < 0) return name;
  return "labourer";
}
