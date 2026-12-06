// Small chibi townspeople of 1765 Lisbon, drawn pixel by pixel.
// Each person has a base strip (walking, standing, sitting; towards the viewer and away) and, while at work or running, an
// action strip. The limbs and what the hands hold are in poses.js; the dress, the head, the hats and the loads are here.
import { hex, rng } from "./iso.js";
import { pose, paintLimbs, WALK_N, ACT_N, IDLE_N, SIT_N, BASE_N, LAYOUT, HIT } from "./poses.js";
export { WALK_N, ACT_N, IDLE_N, SIT_N, BASE_N, LAYOUT, HIT };

export const FW = 20,
  FH = 28; // frame size; the feet stand on row FH - 2 (room above for a basket, beside for a plank)
const GEO = { FW, FH, ox: 4, oy: 7 }; // the figure's left margin, and the room above its head
// Where things are on the frame, in pixels from the feet (the row `foot`, the column FW / 2), up and left being negative:
// headTop: the height of the tallest head, hat and all; mid: half of it, for the camera that follows someone; body: the box
// that holds the figure, facing right [x0, y0, x1, y1]; shadowR: the width of the shadow under the feet; hand[action]: [dx, dy]
// of where the work lands at its HIT picture, facing right (the effects of npcfx.js play there).
export const FIG = {
  foot: FH - 2,
  headTop: 24,
  mid: 12,
  body: [-7, -25, 8, 2],
  shadowR: 10,
  hand: { hammer: [6, -3], saw: [4, -3], pray: [0, -5], bucket: [5, -10], talk: [4, -9] },
};
const OUT = hex("#2a1e1f");
const SKIN = ["#f1c9a3", "#dba67c", "#b5784f", "#80502f", "#5c3a24"].map(hex);
const HAIR = ["#2b2220", "#4a3326", "#6e4b2f", "#9c8f86"].map(hex);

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


// Draws one picture of someone. `geo` is the frame: { FW, FH, ox, oy }, the figure's left margin and the room above it.
function draw(kind, k, look, view, mode, i, geo) {
  const { FW, FH, ox, oy } = geo;
  const grid = new Map();
  const put = (x, y, c) => x >= 0 && y >= 0 && x < FW && y < FH && grid.set(y * FW + x, c);
  const rect = (x0, y0, x1, y1, c) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c);
  };
  // one layer of the pose (poses.js), drawn from its own origin
  const limbs = (layer, X, Y) => paintLimbs((x, y, c) => put(X + x, Y + y, c), (x0, y0, x1, y1, c) => rect(X + x0, Y + y0, X + x1, Y + y1, c), P, look, k, layer);
  const front = view === 0;
  const P = pose(mode, look.action, i, view, k);
  const b = P.bob, // the body rises as a leg passes
    hb = P.headBob; // the head alone: a nod, a bow
  const liftL = P.legs[0].lift,
    liftR = P.legs[1].lift;
  const blink = mode === "idle" && i === 1;
  const foot = FH - 2;
  const coat = look.coat,
    dark = coat.map((v) => v * 0.72),
    skin = look.skin,
    hair = look.hair;
  const long = k.body === "dress" || k.body === "habit" || k.body === "skirt";
  const legs = hex(k.legs);

  limbs("under", ox, foot);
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
  limbs("over", ox, top);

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
  limbs("face", ox, h0);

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
  limbs("top", ox, top);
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

// The look of one person, from the seed: the same for every picture of them. `load` overrides what they carry; `action`
// (what they do, or "run") sets what the hands hold.
function lookOf(kind, k, seed, load, action) {
  const r = rng(seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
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
  return look;
}

// The pictures [view, mode, i] drawn side by side into one canvas.
function strip(kind, k, look, pictures, geo) {
  const { FW, FH } = geo,
    n = pictures.length;
  const canvas = new OffscreenCanvas(FW * n, FH);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(FW * n, FH);
  pictures.forEach(([view, mode, i], f) => {
    for (const [at, c] of draw(kind, k, look, view, mode, i, geo)) {
      const x = at % FW,
        y = (at - x) / FW;
      img.data.set([c[0], c[1], c[2], 255], (y * FW * n + f * FW + x) * 4);
    }
  });
  ctx.putImageData(img, 0, 0);
  return canvas;
}
const both = (mode, n) => [0, 1].flatMap((view) => Array.from({ length: n }, (_, i) => [view, mode, i]));

// The base strip of someone: walking, standing (the second a blink) and sitting, towards the viewer and then away: BASE_N
// pictures a view (LAYOUT). `load` overrides what they carry. `trade` is the trade P-A dresses them for (none yet).
export function baseStrip(kind, seed, load, era = 1765, trade = null) {
  const k = kindIn(kind, era);
  const look = lookOf(kind, k, seed, load, null);
  const pics = [0, 1].flatMap((view) => [...Array.from({ length: WALK_N }, (_, i) => [view, "walk", i]), ...Array.from({ length: IDLE_N }, (_, i) => [view, "idle", i]), ...Array.from({ length: SIT_N }, (_, i) => [view, "sit", i])]);
  return strip(kind, k, look, pics, GEO);
}
// The strip of someone at work, ACT_N pictures a view; running ("run") WALK_N pictures a view, and keeps its `load`.
export function actionStrip(kind, seed, era, action, trade = null, load) {
  const k = kindIn(kind, era);
  const look = lookOf(kind, k, seed, load, action);
  return strip(kind, k, look, action === "run" ? both("walk", WALK_N) : both("act", ACT_N), GEO);
}
// For the sheet and the tests: what someone is doing, or else standing about.
export function personStrip(kind, seed, load, era = 1765, action = null, trade = null) {
  if (LEGACY_SIZE.on) return legacyStrip(kind, seed, load, era, action);
  return action ? actionStrip(kind, seed, era, action, trade, load) : baseStrip(kind, seed, load, era, trade);
}
// The trade someone is dressed for: a pure function of what they are (none until P-A).
export const tradeOf = (p) => null;

// The strips before the work on size: 16 x 24 frames, 12 pictures a view (6 walking, 4 acting, 2 standing), all in one strip. Kept so
// that a test can show the refactor changed no pixel (test/figures.test.js); removed with the new proportions.
export const LEGACY_SIZE = { on: false };
const LEGACY_GEO = { FW: 16, FH: 24, ox: 2, oy: 3 };
function legacyStrip(kind, seed, load, era, action) {
  const k = kindIn(kind, era);
  const look = lookOf(kind, k, seed, load, action);
  const pics = [0, 1].flatMap((view) => [...Array.from({ length: 6 }, (_, i) => [view, "walk", i]), ...Array.from({ length: 4 }, (_, i) => [view, "act", i]), ...Array.from({ length: 2 }, (_, i) => [view, "idle", i])]);
  return strip(kind, k, look, pics, LEGACY_GEO);
}

export function pickKind(r, era = 1765) {
  const ks = Object.keys(KINDS).map((name) => [name, kindIn(name, era).w]);
  const total = ks.reduce((s, [, w]) => s + w, 0);
  let t = r() * total;
  for (const [name, w] of ks) if ((t -= w) < 0) return name;
  return "labourer";
}
