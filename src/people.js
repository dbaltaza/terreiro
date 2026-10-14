// Small chibi townspeople of 1765 Lisbon, drawn pixel by pixel.
// Each person gets a strip of 8 frames: 4 walking towards the viewer, 4 walking away.
import { hex, rng } from "./iso.js";

export const FW = 14,
  FH = 21; // frame size; the feet stand on row FH - 2
const OUT = hex("#2a1e1f");
const SKIN = ["#f1c9a3", "#dba67c", "#b5784f", "#80502f", "#5c3a24"].map(hex);
const HAIR = ["#2b2220", "#4a3326", "#6e4b2f", "#9c8f86"].map(hex);

export const FRAMES = 8;
export const KINDS = {
  gentleman: { w: 2, hat: ["tricorn", "tricorn", "wig"], coat: ["#5a4636", "#4f6b45", "#7a3b3b", "#6b6359", "#8a6a3a", "#5b3f5a"], legs: "#e8e2d2", body: "coat" },
  labourer: { w: 3, hat: ["barrete", "cap", "none"], coat: ["#e6dfcc", "#b9c4c4", "#d6b98c", "#c9a98a", "#a8b48f"], legs: "#7a5a3e", body: "shirt", load: [null, "plank", "stone"] },
  galego: { w: 1, hat: ["cap", "none"], coat: ["#8a6a48", "#6f5a44", "#7a6a52"], legs: "#5b4a3a", body: "shirt", load: ["barrel"] },
  varina: { w: 2, hat: ["basket"], coat: ["#b0443a", "#3d5a80", "#c9a13c", "#4f6b45"], legs: "#2f2a33", body: "skirt", bare: true },
  lady: { w: 1, hat: ["kerchief"], coat: ["#7a3b5a", "#3d6a5e", "#8a5a2e", "#4a4f7a"], legs: "#c9b48c", body: "dress" },
  capote: { w: 1, hat: ["hood"], coat: ["#3a3540"], legs: "#3a3540", body: "dress" },
  friar: { w: 1, hat: ["tonsure"], coat: ["#6a4a32", "#2b2830"], legs: "#6a4a32", body: "habit" },
  soldier: { w: 0.4, hat: ["tricorn"], coat: ["#2f4a7a"], legs: "#e8e2d2", body: "coat", load: ["musket"], belts: true },
  sailor: { w: 1, hat: ["barrete", "none", "cap"], coat: ["#e8e2d2"], legs: "#4a5f86", body: "stripes", bare: true },
};

function draw(kind, look, view, f) {
  const k = KINDS[kind];
  const grid = new Map();
  const put = (x, y, c) => x >= 0 && y >= 0 && x < FW && y < FH && grid.set(y * FW + x, c);
  const rect = (x0, y0, x1, y1, c) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c);
  };
  const front = view === 0;
  const lift = f === 0 ? "L" : f === 2 ? "R" : "";
  const b = lift ? -1 : 0; // bob up while a leg passes
  const foot = FH - 2;
  const coat = look.coat,
    dark = coat.map((v) => v * 0.72),
    skin = look.skin,
    hair = look.hair,
    legs = hex(k.legs);
  const ox = 1; // left margin for the outline

  // legs and feet
  const long = k.body === "dress" || k.body === "habit" || k.body === "skirt";
  for (const [side, x] of [["L", ox + 4], ["R", ox + 7]]) {
    const up = lift === side ? 1 : 0;
    if (!long) rect(x, foot - 3, x + 1, foot - 1 - up, legs);
    put(x, foot - up, k.bare ? skin : hex("#2b2220"));
    put(x + 1, foot - up, k.bare ? skin : hex("#2b2220"));
  }
  // body
  const top = 9 + b;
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
      rect(ox + 3 - wide, y, ox + 8 + wide, y - (lift && y === foot - 1 ? 1 : 0), k.body === "skirt" && y > top + 3 ? dark : coat);
    }
    if (k.body === "skirt" && front) rect(ox + 5, top + 4, ox + 6, foot - 2, hex("#efe9da")); // apron
    if (k.body === "habit") rect(ox + 3, top + 3, ox + 8, top + 3, hex("#e6dcc0")); // cord
    if (k.body === "dress" && kind === "lady") rect(ox + 3, top, ox + 8, top, hex("#efe9da"));
  }
  // arms and hands
  const swing = f === 0 ? 1 : f === 2 ? -1 : 0;
  rect(ox + 2, top + 1, ox + 2, top + 4 + swing, coat);
  put(ox + 2, top + 5 + swing, skin);
  rect(ox + 9, top + 1, ox + 9, top + 4 - swing, coat);
  put(ox + 9, top + 5 - swing, skin);

  // head: a big round chibi head
  const h0 = 2 + b;
  rect(ox + 3, h0 + 1, ox + 8, h0 + 6, skin);
  rect(ox + 4, h0, ox + 7, h0, skin);
  rect(ox + 4, h0 + 7, ox + 7, h0 + 7, skin);
  if (front) {
    rect(ox + 3, h0, ox + 8, h0 + 1, hair);
    put(ox + 3, h0 + 2, hair);
    put(ox + 8, h0 + 2, hair);
    // eyes look a little to the right; the strip is mirrored for people walking left
    for (const ex of [ox + 5, ox + 8]) rect(ex, h0 + 4, ex, h0 + 5, hex("#2b2220"));
    put(ox + 3, h0 + 5, skin.map((v) => Math.min(255, v * 1.06 + 12)));
  } else rect(ox + 3, h0, ox + 8, h0 + 6, hair);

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
    rect(ox + 3, h0 - 6, ox + 8, h0 - 5, hex("#9fb4bd"));
    for (let i = 0; i < 3; i++) put(ox + 3 + i * 2, h0 - 6, hex("#e8f0f2"));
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
  } else if (hat === "tonsure") {
    rect(ox + 4, h0, ox + 7, h0, skin);
    rect(ox + 2, h0 + 6, ox + 9, h0 + 8, coat); // hood folded on the shoulders
  }
  if (look.load === "plank") {
    rect(ox, top + 1, ox + 12, top + 1, hex("#b98249")); // on the shoulder, under the chin
    put(ox + 9, top + 2, skin);
  }
  if (look.load === "stone" && front) rect(ox + 4, top + 2, ox + 7, top + 4, hex("#e2d9c2"));
  if (look.load === "barrel") {
    const c = hex("#9a6a3e");
    rect(ox + 8, top - 3, ox + 12, top, c);
    rect(ox + 9, top - 3, ox + 9, top, hex("#4a3a30"));
    rect(ox + 11, top - 3, ox + 11, top, hex("#4a3a30"));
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

// A strip of frames for one person: walking towards the viewer, then walking away.
export function personStrip(kind, seed) {
  const r = rng(seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const k = KINDS[kind];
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
  const canvas = new OffscreenCanvas(FW * FRAMES, FH);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(FW * FRAMES, FH);
  for (let i = 0; i < FRAMES; i++) {
    const view = i >= 4 ? 1 : 0,
      f = i % 4;
    for (const [n, c] of draw(kind, look, view, f)) {
      const x = n % FW,
        y = (n - x) / FW;
      img.data.set([c[0], c[1], c[2], 255], (y * FW * FRAMES + i * FW + x) * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function pickKind(r) {
  const total = Object.values(KINDS).reduce((s, k) => s + k.w, 0);
  let t = r() * total;
  for (const [name, k] of Object.entries(KINDS)) if ((t -= k.w) < 0) return name;
  return "labourer";
}
