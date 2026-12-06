// The colour of a wall: the fronts of the houses (windows, doors, shops, shutters, awnings, washing), the party walls, the church,
// the ruins, the arch, the castle and the bell tower's shaft, as wall() gives it for a point on a face. Split from buildings.js,
// which draws the sprites and calls this; the colours shared with roofs.js are at the top, exported.
import { hash, noise, shade, mix, hex, frac } from "./iso.js";
import { M, matAt, BELFRY } from "./world.js";

// The state that wall() and its helpers read, and what they leave behind, set by the sprite loop in buildings.js:
//   g: the height-field grid of the complex being drawn (`curG` in the one file it was);
//   lit: set by whatever draws a lit room into a front (an arch with a shop or a café at the back of it, a shop with its lamp):
//        the pixel is then a spot of light, that the night lays on the street in front. Read and cleared by the loop that draws.
export const frontState = { g: null, lit: false };

export const G = 8; // height-field cells per tile
export const OUT = hex("#2a1e1f");
export const CANT = hex("#e2d9c2"); // cut limestone: frames, pilasters, cornices
export const CANT_D = hex("#b9ad94");
const GABLE = hex("#7a5a48"); // what a blind gable is dulled towards
export const SOOTY = hex("#9d9182"); // plaster by a chimney, dulled by the smoke
export const GLASS = hex("#34505c");
export const GLASS_HI = hex("#7fb2b5");
const IRON = hex("#2c2a31");
const DOOR = hex("#6e4a33");
export const DARK = hex("#2f2523");
const WORN = hex("#a39782"); // weathered plaster
export const TIMBER = hex("#c39a62"); // new-sawn pine: the frame of a house going up, pale from afar
export const LIME = hex("#e6dfcd"); // the lime and rubble that fill the frame's panels
export const RUBBLE = hex("#b4a68c");
const BICOS = hex("#f2ecdc"); // lit faces of the diamond stones
export const BELL = hex("#c9a13c");
const ASHLAR = [hex("#c9bea4"), hex("#d6ccb3")];
const DOORS = ["#6e4a33", "#3f6b4a", "#8a3b30", "#3d5a80", "#6e4a33"].map(hex);
const SIGNS = ["#c9a13c", "#3f6b4a", "#8a3b30", "#e2d9c2"].map(hex);
const POTS = ["#c4553f", "#5f8a3e", "#d8b25a"].map(hex);
const SHUTTERS = ["#3f6b4a", "#6e4a33"].map(hex); // (green on one floor, brown on the next)
const AWNINGS = ["#a8452f", "#3f6b4a", "#3d5a80", "#c9a13c"].map(hex);
const LAUNDRY = ["#efe9da", "#9ab8d0", "#c4553f", "#efe9da"].map(hex);
// The light each surface is drawn in, with the sun full on it: what the sun does at each hour is laid over the
// sprites as they are drawn (shadeOver in ground.js), for the sun moves and they do not.
export const LIGHT = { S: 1.06, E: 0.98, rS: 1.08, rE: 1, rW: 0.96, rN: 0.82, flat: 1 };

// A vine up the far wall of a courtyard (`vines`: the wall's line y, from u0 to u1 along it, `top` px high): leaves climbing from
// a root near the corner, highest over the root and ragged at the top and the sides, the plaster showing through here and there,
// lit leaves on the outside and a bougainvillea's magenta among them. Null where the wall is bare.
const VINE = ["#3f5a2c", "#4f6b33", "#5f7f38", "#7a9a48"].map(hex);
const BLOOM = hex("#b0407a");
function vineAt(vines, x, y, v, eave) {
  for (const vn of vines) {
    if (Math.abs(y - vn.y) > 0.05 || x < vn.u0 || x > vn.u1) continue;
    const px = Math.floor(x * 16),
      root = vn.u0 + 0.35,
      reach = Math.abs(x - root) / Math.max(0.3, x < root ? root - vn.u0 : vn.u1 - root),
      top = Math.min(eave - 5, vn.top) * (1 - 0.55 * reach * reach) - hash(px, 3, 86) * 4;
    if (v > top) continue;
    if (Math.abs(x - root) < 0.07 && v < 7) return hex("#6e4a33"); // its old stem, out of the ground
    if (v < 5) continue; // (bare below the leaves)
    const n = hash(px, Math.floor(v), 87);
    if (n < 0.1 || (v > top - 2 && n < 0.45)) continue; // gaps, and a ragged edge
    if (n > 0.965) return BLOOM;
    return VINE[v > top - 3 || n > 0.85 ? 3 : n < 0.35 ? 0 : n < 0.65 ? 1 : 2];
  }
  return null;
}

// Is (x, y) on a lot of the block being drawn that is not a finished house (a ruin, a cage, a cleared plot)? Then the
// wall of the finished house beside it is a party wall, bare, not a front.
function besideWorks(x, y) {
  const g = frontState.g;
  if (!g) return false;
  const i = Math.floor((x - g.bx0) * G),
    j = Math.floor((y - g.by0) * G);
  if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return false;
  const k = g.id[j * g.nx + i];
  return k >= 0 && g.c.lots[k].state !== "done";
}
// A party wall, bare until the house beside it is built against it: rubble in rough courses 3 px tall, in the dulled
// tone of a blind gable, and at each floor a row of the dark pockets that will take the next house's joists.
function partyWall(l, u, v) {
  const base = gableEnd(l),
    ground = l.style === "praca" ? 18 : 16,
    fh = l.style === "praca" ? 14 : 12,
    lv = v - ground - Math.floor((v - ground) / fh) * fh;
  if (v > ground - 1 && lv < 2 && frac(u * 2) < 0.12) return DARK; // a joist pocket, every half tile
  const row = Math.floor(v / 3),
    stone = Math.floor(u * 5 + hash(row, 7, 97) * 3);
  if (v % 3 < 0.8 || frac(u * 5 + hash(row, 7, 97) * 3) < 0.12) return shade(base, 0.82); // the joints
  return shade(base, 0.95 + 0.1 * hash(stone, row, 98));
}

// Colour of a wall pixel. u runs along the wall in tiles, v is the height in pixels.

// The Arco da Rua Augusta, the gate from the square into the Baixa. Begun in 1765, finished in 1875:
// an opening between two piers, a pair of columns either side of it on the square's face, a cornice
// with four statues (Viriato, Nuno Álvares, Pombal, Vasco da Gama), an attic with the royal arms, and
// on top Glory crowning Genius and Valour. While it is building, only the piers and the vault stand,
// the east one lower, with a timber centering under the opening.
export const AR = { open: 0.85, spring: 36, rise: 15, cornice: 60, attic: 76, top: 98, face: 0.32 };
const ARCH = hex("#d6ccb3");
const ARCH_D = hex("#b9ad94");
const STATUE = hex("#9c958a");
const STATUE_D = hex("#7d776d");
const ARMS = hex("#c9a13c");
export const vault = (s) => AR.spring + AR.rise * Math.sqrt(Math.max(0, 1 - (s / AR.open) ** 2)); // underside of the vault
export function archAt(l, x, y) {
  const [x0, y0, x1] = l.ab || [l.x0, l.y0, l.x1];
  return { s: x - (x0 + x1) / 2, t: y - y0, half: (x1 - x0) / 2 };
}
function archColor(l, x, y, v, face) {
  const { s, t, half } = archAt(l, x, y);
  const a = Math.abs(s);
  const done = l.state === "done";
  if (done && v > AR.attic) return frac(v / 3) < 0.25 ? STATUE_D : STATUE;
  if (done && v > AR.cornice && !(a < half - 0.75 && t > AR.face + 0.1)) return v > AR.cornice + 12 ? STATUE_D : STATUE; // the four statues
  if (done && v > AR.cornice) {
    // the attic: plain ashlar, and the arms in the middle of the square's face
    if (face === "S" && Math.hypot(s * 16, v - (AR.cornice + AR.attic) / 2) < 5) return Math.hypot(s * 16, v - (AR.cornice + AR.attic) / 2) < 3.6 ? ARMS : CANT_D;
    if (v > AR.attic - 2) return CANT;
    return ARCH;
  }
  if (!done && a < AR.open && v < vault(s) - 0.05) return TIMBER;
  if (a < AR.open + 0.03 && t > AR.face + 0.02 && v < vault(s) - 0.5) return shade(frac(v / 5) < 0.2 ? ARCH_D : ARCH, 0.62); // inside the passage, in shade
  if (a < AR.open && v <= vault(s) + 4) return Math.floor(Math.atan2((v - AR.spring) / AR.rise, s / AR.open) / 0.26) % 2 ? ARCH_D : CANT; // wedge stones
  if (done && v > AR.cornice - 7) {
    // the entablature: architrave, frieze with its inscription, and the cornice lit on top
    if (v > AR.cornice - 1.5) return CANT;
    if (v > AR.cornice - 2.5) return OUT;
    if (face === "S" && v > AR.cornice - 5.5 && v < AR.cornice - 3.5 && a < half - 0.9 && frac(s * 6) < 0.6) return ARCH_D; // VIRTVTIBVS MAIORVM…
    return v < AR.cornice - 5.5 ? CANT_D : ARCH;
  }
  if (done && t < AR.face - 0.01) return v < 8 ? ARCH_D : frac(x * 10) < 0.3 ? CANT_D : CANT; // a column: fluted shaft on its pedestal
  if (v < 3) return ARCH_D; // base
  if (face === "S") {
    if (v > AR.spring - 2 && v <= AR.spring) return CANT; // impost band, lit on top
    if (v > AR.spring - 3 && v <= AR.spring - 2) return OUT; // and its shadow
  }
  // ashlar: courses 5 px tall, blocks half a tile long, joints shifted on every other course
  const u = face === "S" ? x : y;
  return frac(v / 5) < 0.2 || frac(u * 2 + (Math.floor(v / 5) % 2) * 0.5) < 0.07 ? ARCH_D : ARCH;
}

// The Castle of São Jorge and the old town walls. The castle stands on its rock: the lower `base` px
// of every wall and tower are the hill itself, rough and dark, and its precinct is a raised hilltop.
// Above, rubble masonry with arrow slits in the towers; on top, battlements: the merlons the 1940
// restoration rebuilt, or before it a broken, uneven top.
const ROCK = [hex("#8f846e"), hex("#7c725f"), hex("#9d927a")];
export const MASONRY = [hex("#c4b99f"), hex("#b7ab90"), hex("#cfc5ad")];
export const LEAF = [hex("#3f5a2c"), hex("#4f6b33"), hex("#2f4523")];
function castleColor(l, x, y, v, face) {
  const u = face === "S" ? x : y;
  if (v < l.base) {
    // the rock of the hill, in broad uneven blocks, with a tuft of grass at the top
    if (v > l.base - 1.5) return hash(Math.floor(u * 6), 3, 52) < 0.6 ? LEAF[1] : ROCK[2];
    const n = noise(u * 2.2, v * 0.18, 53);
    return ROCK[n < 0.35 ? 1 : n > 0.68 ? 2 : 0];
  }
  if (l.fort === "hill") return ROCK[0];
  const fu = frac(u),
    w = v - l.base;
  // arrow slits in the towers, one above another
  if ((l.fort === "tower" || l.fort === "keep") && fu > 0.46 && fu < 0.54 && w > 8 && frac(w / 16) > 0.35 && frac(w / 16) < 0.75 && v < l.eave - 6) return DARK;
  if (v > l.eave && l.restored) return v > l.eave + 4 ? CANT : MASONRY[2]; // merlons
  // rubble masonry: irregular courses of stone, darker joints
  const row = Math.floor(w / 3.2),
    blk = Math.floor(u * (3 + (row % 3)) + hash(row, 7, 54) * 2);
  if (frac(w / 3.2) < 0.22) return shade(MASONRY[1], 0.86);
  const h = hash(blk, row, 55);
  return h < 0.06 ? shade(MASONRY[1], 0.8) : MASONRY[h < 0.5 ? 0 : h < 0.85 ? 1 : 2];
}
function sameGroup(x, y, gr) {
  const g = frontState.g;
  const i = Math.floor((x - g.bx0) * G),
    j = Math.floor((y - g.by0) * G);
  if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return false;
  const k = g.id[j * g.nx + i];
  return k >= 0 && g.c.lots[k].group === gr;
}
// How far the wall runs on from here to its nearer end, along the face; a short step in a slanting
// outline (under a tile of wall) gets no pilasters, or the front would be striped with them.
function cornerDist(l, face, x, y) {
  const gr = l.group,
    step = 0.035;
  const run = [0, 0];
  // walk along the face both ways while the wall goes on: inside behind it, outside in front of it
  [-1, 1].forEach((dir, k) => {
    let t = 0;
    while (t < 1) {
      const [px, py] = face === "S" ? [x + dir * (t + step), y] : [x, y + dir * (t + step)];
      const inside = face === "S" ? sameGroup(px, py + 0.05, gr) : sameGroup(px - 0.05, py, gr);
      const outside = face === "S" ? !sameGroup(px, py - 0.05, gr) : !sameGroup(px + 0.05, py, gr);
      if (!inside || !outside) break;
      t += step;
    }
    run[k] = t;
  });
  if (run[0] + run[1] < 0.9) return 1;
  return Math.min(run[0], run[1]);
}

// The modern blocks of the 1950s to the 80s: light concrete with long bands of windows, and shops
// behind glass at street level. Offices and the newest buildings are glass from top to bottom.
function modern(l, u, v, fu, bay) {
  if (v < 2) return CANT_D;
  if (l.glass) {
    if (frac(u * 1.5) < 0.06 || v % 9 < 0.8) return shade(l.color, 0.7);
    return v > l.eave - 6 ? GLASS_HI : GLASS;
  }
  const concrete = mix(l.color, hex("#d9d4ca"), 0.6);
  if (v < 14) return fu > 0.08 && fu < 0.92 && v > 2.5 && v < 12 ? (v > 10.5 ? GLASS_HI : frac(u * 4) < 0.08 ? IRON : GLASS) : shade(concrete, 0.85);
  const lv = (v - 14) % 11;
  if (lv > 3 && lv < 9) return frac(u * 2) < 0.08 ? shade(concrete, 0.8) : lv > 7.8 ? GLASS_HI : GLASS; // a band of windows
  if (lv < 1) return shade(concrete, 0.78); // the floor slab's edge
  return concrete;
}

// The arms of the Kingdom: a white shield with the five blue quinas, a red bordure with gold castles, the
// crown over it; carved in a panel of stone with a moulded frame. (px across from its middle, y up from its
// foot, in pixels.)
const QUINA = hex("#2f5d8a"),
  BORDURE = hex("#a8352e"),
  GOLD = hex("#d8b25a");
function royalArms(px, y) {
  const a = Math.abs(px);
  if (a > 7.2 || y < 0.6 || y > 13.4) return CANT_D; // the frame
  // the crown: a band and five points
  if (y >= 10.4 && y < 12.6 && a < 4.2) return y >= 11.6 && Math.round(a) % 2 === 1 ? CANT : GOLD;
  const shield = y >= 1 && y <= 10 && a < 4.8 && a < (y - 0.4) * 1.7;
  if (!shield) return CANT;
  const inner = y >= 2.3 && y <= 9 && a < 3.4 && a < (y - 1.8) * 1.7;
  if (!inner) return (Math.round(y) === 8 || Math.round(y) === 4) && a > 2.4 ? GOLD : BORDURE; // the bordure, and its castles
  for (const [qx, qy] of [[0, 6], [-2, 6], [2, 6], [0, 8], [0, 4]]) if (Math.abs(px - qx) < 0.7 && Math.abs(y - qy) < 0.7) return QUINA;
  return PAPER;
}

// The life of the arcades of the Terreiro: about one arch in four has something going on at the back of it,
// lit from inside (a café, as the Martinho da Arcada would open there in 1782; a bookseller; a clerk at his
// desk; a tailor's cloths); a few others have a lantern hung in the head of the arch; the rest stand open
// and dark. Which arch has what is fixed by where it is. With the years (`era`, set by life.js from the
// calendar) more of them are shops: from the 1850s glazed shopfronts under painted boards, and from the
// 1950s lit shop windows.
const LIFE = ["cafe", "books", "clerk", "tailor"];
const SKIN = hex("#c9926a"),
  COAT = hex("#2f3a52"),
  LAMP = hex("#f2c46a"),
  COUNTER = hex("#7a4a2a"),
  PAPER = hex("#efe9da");
const BOTTLES = ["#3f6b4a", "#8a5a32", "#c9a13c", "#5a2a2a"].map(hex),
  SPINES = ["#8a3b30", "#3d5a80", "#3f6b4a", "#c9a13c", "#6e4a33", "#e2d9c2"].map(hex),
  CLOTHS = ["#a8324a", "#2f5d8a", "#d8c08a", "#4f7a3a"].map(hex);
function arcadeLife(bay, k, fu, v, era = 0) {
  const pick = hash(bay, k, 50),
    X = Math.floor(fu * 16); // the column, in pixels across the bay
  const busy = [0.26, 0.45, 0.6][era];
  if (era && pick < busy) {
    // a shop of the later years: its board in the head of the arch, its front glazed in a frame
    if (v >= 11.5) return v < 13.5 && Math.abs(fu - 0.5) < 0.24 ? (v < 11.9 || v > 13.1 ? OUT : SIGNS[Math.floor(hash(bay, k, 53) * SIGNS.length)]) : CANT_D;
    if (v < 1) return CANT_D;
    if (v < 2.2 || X === 3 || X === 12 || (era === 1 && X === 8 && v < 11)) return era === 2 ? IRON : DOOR; // the frame, and its mullion
    const inside = scene(bay, k, fu, v, X);
    frontState.lit = true;
    if (era === 2) return frac((X + v) / 9) < 0.12 ? GLASS_HI : mix(inside, hex("#f2e6c4"), 0.35); // lit, behind plate glass
    return Math.round(v) % 4 === 0 ? shade(inside, 0.8) : inside; // (the glazing bars)
  }
  return olderLife(pick, bay, k, fu, v, X);
}
function olderLife(pick, bay, k, fu, v, X) {
  const lantern = () => (Math.abs(fu - 0.5) < 0.05 && v > 12 && v < 13 ? OUT : Math.abs(fu - 0.5) < 0.09 && v >= 10.5 && v <= 12 ? (Math.abs(fu - 0.5) < 0.04 ? LAMP : OUT) : null);
  if (pick >= 0.26) {
    if (pick < 0.4) return lantern() || (v < 3 ? shade(DARK, 1.4) : DARK);
    return v < 3 ? shade(DARK, 1.4) : DARK;
  }
  if (v < 1) return CANT_D;
  frontState.lit = v > 2;
  return scene(bay, k, fu, v, X);
}
// what is going on at the back of an arch: a café, a bookseller's, a clerk, a tailor's
function scene(bay, k, fu, v, X) {
  const lantern = () => (Math.abs(fu - 0.5) < 0.05 && v > 12 && v < 13 ? OUT : Math.abs(fu - 0.5) < 0.09 && v >= 10.5 && v <= 12 ? (Math.abs(fu - 0.5) < 0.04 ? LAMP : OUT) : null);
  const back = Math.abs(fu - 0.5) < 0.2 && v > 4 ? SHOP_LIT : SHOP_BACK;
  switch (LIFE[Math.floor(hash(bay, k, 51) * LIFE.length)]) {
    case "cafe": {
      if (lantern()) return lantern();
      if (v < 4.5) return v > 3.7 ? shade(COUNTER, 1.25) : COUNTER; // the counter
      if (v > 7.5 && v < 9.5 && X > 3 && X < 13) return X % 2 ? BOTTLES[(X >> 1) % BOTTLES.length] : back; // the bottles on their shelf
      if (Math.round(v) === 7) return SHELF;
      if (Math.abs(fu - 0.38) < 0.05 && v >= 4.5 && v < 7) return SKIN; // a cup raised at the counter
      return back;
    }
    case "books": {
      if (Math.round(v) === 3 || Math.round(v) === 6 || Math.round(v) === 9) return SHELF;
      if (v > 1 && v < 10 && X > 3 && X < 13) return SPINES[Math.floor(hash(X, Math.floor(v / 3), bay + 52) * SPINES.length)];
      return back;
    }
    case "clerk": {
      if (v < 4) return COUNTER; // his desk
      if (v < 4.7 && fu > 0.3 && fu < 0.55) return PAPER; // and his papers
      if (Math.abs(fu - 0.62) < 0.07 && v >= 7 && v < 8.8) return SKIN; // the clerk himself
      if (Math.abs(fu - 0.62) < 0.11 && v >= 4 && v < 7) return COAT;
      if (v > 9.5 && v < 11 && X > 3 && X < 13) return X % 3 ? shade(PAPER, 0.85) : SHELF; // the ledgers behind him
      return back;
    }
    default: {
      // the tailor's: cloths hung from a rod
      if (Math.round(v) === 11) return IRON;
      if (v > 4 && v < 11 && X > 3 && X < 13 && X % 3) return CLOTHS[Math.floor(X / 3) % CLOTHS.length];
      return back;
    }
  }
}

// A market stall in an arch of the arcade: a lamplit back wall, shelves of the trade's goods, a painted
// board hung in the head of the arch.
const SHOP_GOODS = {
  bread: ["#d9a35b", "#b9773a", "#e8c07a"],
  fish: ["#b9c6cc", "#8fa3ad", "#dfe6e8"],
  grocer: ["#8a4b2c", "#c9b26b", "#5d6b3a"],
  cloth: ["#a8324a", "#2f5d8a", "#d8c08a"],
};
const SHOP_BOARD = { bread: "#b0552f", fish: "#3d6aa8", grocer: "#6b7a32", cloth: "#7a3a6a" };
for (const k of Object.keys(SHOP_GOODS)) (SHOP_GOODS[k] = SHOP_GOODS[k].map(hex)), (SHOP_BOARD[k] = hex(SHOP_BOARD[k]));
const SHOP_BACK = hex("#4a3022"),
  SHOP_LIT = hex("#6e4a2c"),
  SHELF = hex("#8a5a32");
function arcadeShop(look, fu, v, r) {
  if (v > 9.5 && r < 4.2 && fu > 0.32 && fu < 0.68) return v > 10 && v < 12.5 ? SHOP_BOARD[look] : CANT_D; // the board
  if (v < 1) return CANT_D;
  frontState.lit = v > 2;
  if (Math.round(v) === 4 || Math.round(v) === 8) return SHELF;
  if ((v > 4.5 && v < 7.5) || (v > 8.5 && v < 10)) {
    const k = Math.floor(fu * 9);
    if (k > 1 && k < 8 && (k + Math.floor(v)) % 3 !== 0) return SHOP_GOODS[look][(k + Math.floor(v / 4)) % 3];
  }
  return Math.abs(fu - 0.5) < 0.18 && v > 6 ? SHOP_LIT : SHOP_BACK;
}

export function wall(l, k, face, x, y, v) {
  if (l.style === "arch") return archColor(l, x, y, v, face);
  if (l.style === "castle") return castleColor(l, x, y, v, face);
  const u = face === "S" ? x : y;
  let fu = u - Math.floor(u),
    bay = Math.floor(u),
    blen = 1; // (how long a bay is, in tiles)
  // The windows are spaced evenly along each house: on the map's own grid a house ending at half a tile
  // would have half a window at its corner. (The Terreiro's wings keep the grid, one rhythm round the square.)
  if (l.style !== "praca" && l.state === "done") {
    const a = face === "S" ? l.x0 : l.y0,
      len = (face === "S" ? l.x1 : l.y1) - a,
      n = Math.max(1, Math.round(len)),
      t = ((u - a) * n) / len;
    bay = Math.min(n - 1, Math.max(0, Math.floor(t)));
    fu = t - bay;
    blen = len / n;
  }
  const edge = face === "S" ? Math.min(x - l.x0, l.x1 - x) : Math.min(y - l.y0, l.y1 - y);
  const outside = face === "S" ? matAt(x, y - 0.3) : matAt(x + 0.3, y);
  const street = outside !== M.LOT;
  let col = l.color;

  if (l.state === "ruin") return ruinWall(l, u, v);
  if (l.state === "done" && !street && besideWorks(face === "S" ? x : x + 0.3, face === "S" ? y - 0.3 : y)) return partyWall(l, u, v);

  // a parish tower's front, flush with the house's: from the cobbles up
  if (l.tower && face === l.side) {
    const mc = (face === "S" ? l.x0 + l.x1 : l.y0 + l.y1) / 2,
      p = (u - mc) * 16;
    if (Math.abs(u - mc) < BELFRY.hw) return belfry(l, face, p, Math.abs(p), v, true);
  }

  if (!street && face === "S" && l.state === "done" && frontState.g?.vines?.length) {
    const leaf = vineAt(frontState.g.vines, x, y, Math.min(v, l.eave), l.eave);
    if (leaf) return leaf;
  }
  if (v > l.eave - 2.5 && l.style !== "modern") return v > l.eave - 1 ? CANT : CANT_D; // cornice
  if (v > l.eave - 3.5 && l.style !== "modern" && l.style !== "shed" && l.style !== "church") return shade(l.color, 0.82); // and the shadow it throws
  if (l.style !== "shed" && l.style !== "modern" && edge < 0.14 && cornerDist(l, face, x, y) < 0.14) return CANT; // corner pilasters

  if (l.style === "shed") {
    if (fu > 0.16 && fu < 0.84 && v < 15) return v < 2 ? DARK : shade(DARK, 1.25);
    return (u * 4) % 1 < 0.25 ? shade(col, 0.82) : col;
  }
  if (l.style === "bicos") {
    // diamond-pointed stones, each a small pyramid lit on its upper left
    if (v < 13 && fu > 0.3 && fu < 0.7 && bay % 4 === 1) return v > 12 ? CANT : DOOR;
    if (v > 18 && v < 27 && fu > 0.36 && fu < 0.64 && bay % 2 === 0) return GLASS;
    if (v < 2) return CANT_D;
    const row = Math.floor(v / 6);
    const su = frac(u * 2 + (row % 2) * 0.5) * 8 - 4,
      sv = (v % 6) - 3;
    if (Math.abs(su) / 4 + Math.abs(sv) / 3 > 1) return shade(col, 0.74); // the joints between them, in shadow
    return su - sv * 1.33 < 0 ? BICOS : shade(col, 0.9); // each stone lit on the side towards the sun
  }

  // a public work's frontispiece, four tiles wide: stone pilasters from the ground to the cornice (the pediment crowns it, over the
  // cornice: see the balustrade in addFeatures) and its field, on the wall, a little lighter
  if (l.pavilion && v >= 2 && v < l.eave - 3.5) {
    const dm = Math.abs(u - (face === "S" ? l.x0 + l.x1 : l.y0 + l.y1) / 2) * 16;
    if (dm > 29 && dm < 33) return dm > 31.6 || dm < 29.8 ? shade(col, 0.78) : CANT; // (with an edge in shade, so that it shows on pale plaster)
    if (dm <= 29) col = mix(col, CANT, 0.3);
  }
  if (l.style === "church") return church(l, u, v, fu, bay, street, col, face);
  if (l.style === "palace") {
    // a royal front: a stone ground floor with its portals, pink walls above with stone quoins every
    // other bay, an iron balcony, and windows crowned by pediments, pointed and flat by turns
    if (v < 16) {
      if (v < 1.5) return CANT_D;
      if (street && fu > 0.3 && fu < 0.7 && v < 11) return v > 9.5 ? CANT : DARK;
      return Math.floor(v / 3) % 2 ? shade(CANT, 0.94) : CANT;
    }
    if (v < 17) return CANT_D;
    if ((fu < 0.08 || fu > 0.92) && bay % 2 === 0) return Math.floor(v / 3) % 2 ? CANT : shade(CANT, 0.9); // quoins
    if (v > l.eave - 6) return v > l.eave - 4 ? CANT : col;
    const top = l.eave - 13;
    if (fu > 0.3 && fu < 0.7 && v > 20.5 && v < top) {
      if (fu < 0.35 || fu > 0.65) return CANT;
      return v > top - 3 ? GLASS_HI : GLASS;
    }
    if (v >= top && v < top + 3) {
      const half = bay % 2 ? 0.24 - (v - top) * 0.08 : 0.24;
      if (Math.abs(fu - 0.5) < half && (bay % 2 || v < top + 1.4)) return CANT;
    }
    if (fu > 0.27 && fu < 0.73 && v > 18.5 && v < 20) return IRON; // balcony
    return col;
  }
  if (l.style === "theatre") {
    // a front in the new neoclassical manner: a rusticated ground floor with arched doors, a giant order
    // of pilasters, tall windows over a balustrade, and a plain frieze under the cornice
    if (v < 16) {
      if (v < 1.5) return CANT_D;
      const r = Math.hypot((fu - 0.5) * 16, v - 9);
      if (street && fu > 0.27 && fu < 0.73 && (v < 9 || r < 4.4)) return r > 3.4 && v > 9 ? CANT : v < 2.5 ? shade(DARK, 1.4) : DARK;
      return (Math.floor(v / 2.6) + (Math.floor(u * 4) & 1)) % 2 ? shade(col, 0.92) : col; // rusticated courses
    }
    if (v < 17.5) return CANT;
    if (fu < 0.13 || fu > 0.87) return frac(v / 7) < 0.08 ? CANT_D : CANT; // giant pilasters
    if (v > l.eave - 8) return v > l.eave - 6.5 && v < l.eave - 5 ? CANT_D : col; // frieze
    if (fu > 0.29 && fu < 0.71 && v > 19 && v < 20.8) return frac(fu * 12) < 0.4 ? CANT : col; // balustrade
    if (fu > 0.31 && fu < 0.69 && v > 21 && v < l.eave - 11) {
      if (fu < 0.36 || fu > 0.64 || v > l.eave - 12.5) return CANT;
      return v > l.eave - 16 ? GLASS_HI : GLASS;
    }
    return col;
  }
  if (l.style === "market") {
    // the market hall: tall round-headed windows in iron frames, one to a bay
    if (v < 2) return CANT_D;
    const r = Math.hypot((fu - 0.5) * 16, v - (l.eave - 10));
    if (fu > 0.18 && fu < 0.82 && v > 4 && (v < l.eave - 10 || r < 5.2)) return frac(u * 6) < 0.15 || v % 6 < 0.8 ? IRON : v > l.eave - 14 ? GLASS_HI : GLASS;
    return col;
  }
  if (l.style === "modern") return v > l.eave - 2 ? shade(mix(col, hex("#d9d4ca"), 0.6), 1.08) : modern(l, u, v, fu, bay);
  // azulejos: from the 1850s many fronts are tiled, in a two-colour pattern with a small motif
  // a house worn by the years: its paint faded and stained, streaked below the windows
  if (l.worn) col = shade(mix(col, WORN, 0.42), hash(Math.floor(u * 6), Math.floor(v / 3), 71) < 0.18 ? 0.86 : frac(u * 1.7) < 0.08 && v > 20 ? 0.9 : 1);
  const plaster = col; // (the tiles stop short of a window: 2 px of plain plaster round its frame, below)
  if (l.tiles) col = tile(l.tiles, u, v, col);
  const ground = l.style === "praca" ? 18 : 16;
  // over the door of the Paço, on the square (PACO, places.js), the royal arms carved in a stone panel
  if (l.style === "praca" && face === "E" && Math.abs(x - 59) < 0.3 && Math.abs(u - 26) < 0.55 && v >= ground + 1 && v < ground + 15) return royalArms((u - 26) * 16, v - ground - 1);
  if (v < ground) {
    if (l.style === "praca" && street) {
      // arcade: round arches on stone piers
      if (fu < 0.18 || fu > 0.82) return v < 1.5 ? CANT_D : CANT;
      const r = Math.hypot((fu - 0.5) * 16, v - 11.5);
      const shop = face === "S" && l.shops?.find(([sx]) => Math.abs(sx - (bay + 0.5)) < 0.1);
      if (v < 11.5 || r < 5.1) return shop ? arcadeShop(shop[1], fu, v, r) : arcadeLife(bay, k, fu, v, l.arcade || 0);
      return r < 6.2 ? CANT : col;
    }
    if (v < 1.5) return CANT_D;
    if (!street) return col;
    if (l.style === "warehouse") {
      if (v > ground - 1.5) return CANT; // a string course over the arches
      if ((bay & 1) === 0 && fu > 0.08 && fu < 0.92) {
        const r = Math.hypot((fu - 0.5) * 16, v - 8);
        if (v < 8 ? Math.abs(fu - 0.5) * 16 < 5.4 : r < 5.4) {
          if (hash(bay, k) < 0.5) return DARK; // open, the dark of the store
          return Math.round((fu * 16) / 2) % 2 ? DOOR : shade(DOOR, 0.82); // its plank doors
        }
        if (v < 8 ? Math.abs(fu - 0.5) * 16 < 6.6 : r < 6.6) return CANT; // the stones of the arch
      }
      return Math.floor(v / 4) % 2 ? col : shade(col, 0.95); // rendered in courses
    }
    // The ground floor of a house: rendered darker than the floors above, its openings square, in stone
    // frames, as the Pombaline pattern books had them: a shop, a street door, or a barred window.
    if (v < 2.5) return CANT_D;
    if (v > ground - 1.5) return CANT;
    const px = Math.abs(fu - 0.5) * 16;
    const shopHere = hash(bay, k, 9) < 0.38;
    // about half the shops have an awning out over the front, striped, its edge scalloped
    if (shopHere && hash(bay, k, 17) < 0.5 && px < 5.6 && v >= 9.6 + (Math.round(fu * 16) % 2) * 0.8 && v < 14.4) {
      const c = AWNINGS[Math.floor(hash(bay, k, 18) * AWNINGS.length)];
      return Math.floor(fu * 16 * 0.5) % 2 ? shade(c, v > 12 ? 1.04 : 0.92) : shade(PAPER, v > 12 ? 0.98 : 0.88);
    }
    if (px < 4.6 && v < 12.6) {
      if (px > 3.5 || v >= 11.6) return CANT;
      const kind = hash(bay, k, 9);
      if (kind < 0.38) {
        // a shop, open: its goods on a shelf, the dark behind
        if (v < 3.4) return CANT_D;
        if (v < 7.5 && hash(Math.floor(fu * 16), Math.floor(v / 2), bay + k) < 0.6) return shade(SIGNS[Math.floor(hash(bay, k, 12) * SIGNS.length)], 0.86);
        if (Math.round(v) === 8) return SHELF;
        frontState.lit = px < 2.2 && v > 4;
        return px < 2.2 && v > 4 ? SHOP_LIT : SHOP_BACK; // lit from inside
      }
      if (kind < 0.76) {
        // a street door, panelled, a fanlight over it
        const door = DOORS[Math.floor(hash(k, bay, 13) * DOORS.length)];
        if (v > 9) return v < 9.8 ? CANT : Math.round(px) === 1 ? CANT_D : DARK;
        if (px < 0.5) return shade(door, 0.68);
        return frac(v / 3) < 0.25 || px > 2.8 ? shade(door, 1.12) : door;
      }
      // a low window, barred
      if (v < 5.4) return mix(col, CANT_D, 0.3);
      return v < 6.2 ? CANT : Math.round(px) % 2 ? IRON : DARK;
    }
    if (v >= 13 && v < 14.6 && px < 4.4 && hash(bay, k, 9) < 0.38) return px > 3.6 ? OUT : SIGNS[Math.floor(hash(bay, k, 12) * SIGNS.length)]; // the shop's board
    return mix(col, CANT_D, 0.28);
  }

  // upper floors
  const fh = l.style === "praca" ? 14 : 12;
  const s = Math.floor((v - ground) / fh),
    lv = v - ground - s * fh;
  const top = fh - 3;
  if (l.style === "warehouse" && bay & 1) return col;
  // Which of the three fronts a house of a block has (templateOf, world.js), on its street sides: on a corner, a stone balcony across
  // the whole of its first floor; a narrow house, an iron balcony to every window on every floor; a plain one, none at all and no
  // string courses. (Its back, on the courtyard, is as any other's.)
  const tpl = l.style === "pombal" && street ? l.tpl : null;
  if (s > 0 && lv < 0.8 && l.style !== "warehouse" && tpl !== "plain") return mix(plaster, CANT, 0.42); // a string course between the floors
  if (l.style === "praca" && l.roof === "slate") {
    // the river towers: quoins 3 px wide at the corners, a band at each floor, an iron balcony to each window. A frontispiece three bays
    // wide in the middle of each front: stone pilasters from the arcade to the cornice, the windows of the noble floor in hoods, and in
    // the middle bay the royal arms in a stone panel (the pediment crowns it, over the cornice: see the balustrade in addFeatures)
    if (edge < 3 / 16) return Math.floor(v / 4) % 2 ? (edge < 2 / 16 ? CANT : col) : CANT;
    const mid = (face === "S" ? l.x0 + l.x1 : l.y0 + l.y1) / 2,
      dm = (u - mid) * 16;
    if (Math.abs(dm) > 21 && Math.abs(dm) < 24.5 && v >= ground) return Math.abs(dm) > 23.2 ? CANT_D : CANT; // the pilasters of the frontispiece
    if (Math.abs(dm) < 7.4 && v >= l.eave - 31 && v < l.eave - 16.6) return royalArms(dm, v - (l.eave - 31));
    if (Math.abs(dm) < 24 && s === 0 && lv >= 11.2 && lv < 12.6 && Math.abs(fu - 0.5) < 0.27) return CANT; // a hood over each window of the noble floor
    if (lv < 0.9) return CANT_D;
    if (s === 0 && lv < 2 && Math.abs(fu - 0.5) * 16 < 4.6) return lv < 1.2 ? CANT : Math.round(fu * 16) % 2 ? IRON : col;
  }
  if (l.style !== "praca") {
    // The Pombaline front: its first floor the noble one, tall windows opening on to iron balconies; the
    // windows lower and narrower on each floor above.
    const floors = Math.max(1, Math.round((l.eave - ground) / fh)),
      noble = s === 0 && floors > 1,
      attic = floors > 1 && s >= floors - 1;
    const px = Math.abs(fu - 0.5) * 16,
      narrow = tpl === "narrow",
      wide = noble ? 3.6 : attic ? 2.9 : 3.3,
      // (a narrow house's windows narrower, and so taller to the eye; but no narrower than 3 px each side of the middle, as a narrow
      // house's bays are narrower too: a window of a short bay, narrowed, was a sliver of glass over its balcony)
      half = narrow ? Math.min(wide, Math.max(wide - 0.6, 3 / blen)) : wide,
      balcony = (noble || narrow) && street && l.style === "pombal" && tpl !== "plain" && !(noble && tpl === "corner"),
      lo = balcony ? 5.6 : noble || narrow ? (street ? 1.2 : 2.2) : attic ? 2.8 : 2.2,
      hi = balcony ? 11.2 : noble || narrow ? 10.4 : attic ? 8.4 : 9.4; // (a window on to a balcony the taller, standing on its rail)
    if (noble && tpl === "corner" && lv < 4) {
      // the noble house's balcony: a stone slab the length of the front, balusters on it, a stone rail over them
      if (lv < 1) return CANT_D;
      if (lv >= 3) return CANT;
      return Math.floor(u * 16) % 2 ? CANT : px < half && lv >= lo ? shade(GLASS, 0.8) : shade(plaster, 0.6);
    }
    if (balcony) {
      const bw = half + 2.4 / Math.min(1, blen); // (wider than its window by two pixels and more each side, however narrow its bay: read as a balcony, not as a cross on the window)
      if (px < bw && lv >= 0.8 && lv < 5.6) {
        if (lv < 1.6) return shade(plaster, 0.62); // the shadow the slab throws on the wall under it
        if (lv < 2.6) return CANT; // the slab, its edge lit
        if (lv >= 4.6) return px > bw - 1.2 && hash(bay, k, 15) < 0.3 ? POTS[Math.floor(hash(bay, k, 16) * 3)] : IRON; // its rail, a pot on the end of it
        return Math.round(px) % 3 === 0 ? IRON : shade(plaster, 0.84); // its bars, the wall behind them in their shade (no post at its ends: on a front aslant it joined the rail into a hook)
      }
    }
    if (px < half && lv >= lo && lv < hi) {
      const w = hash(bay, k, s + 40);
      if (px >= half - 1 || lv >= hi - 1) return CANT; // the stone frame
      if (lv < lo + 1 && !balcony) return CANT_D; // the sill (a balcony's window opens on to it, down to the rail)
      if (street && w < 0.14) return px < 0.5 ? shade(SHUTTERS[s % 2], 0.7) : frac(lv / 1.5) < 0.35 ? shade(SHUTTERS[s % 2], 0.82) : SHUTTERS[s % 2]; // shutters closed
      if (px < 0.5) return CANT; // the glazing bar
      return lv > hi - 3 && fu < 0.5 ? GLASS_HI : GLASS;
    }
    if (px < half && lv >= hi && lv < hi + 1) return shade(plaster, 0.84); // the shadow of the lintel
    if (s > 0 && l.style === "pombal" && lv >= 0.2 && lv < 1.4 && fu > 0.22 && fu < 0.78 && hash(bay, k, s + 20) < (street ? 0.05 : 0.2)) {
      const piece = Math.floor(fu * 16);
      return piece % 3 === 2 ? col : LAUNDRY[(((piece + bay) % 4) + 4) % 4]; // washing hung under a window
    }
    return px < half + 2 && lv >= lo - 2 && lv < hi + 2 ? plaster : col;
  }
  // the windows of the Terreiro's wings: some with their shutters closed, a pot or two of flowers on the
  // sill, and here and there someone looking out at the square
  if (l.style === "praca" && street && fu > 0.34 && fu < 0.66 && lv >= 1.2 && lv < top - 1) {
    const w = hash(bay, k, s + 40);
    const shut = SHUTTERS[l.roof === "slate" ? 0 : s % 2]; // (one colour of shutter for the whole of a river tower)
    if (lv >= 2.5 && w < 0.22) return Math.abs(fu - 0.5) < 0.03 ? shade(shut, 0.7) : frac(lv / 1.5) < 0.35 ? shade(shut, 0.82) : shut;
    if (w > 0.7 && w < 0.8 && lv < 3.2) return lv < 2.4 ? POTS[Math.floor(fu * 5) % 3] : frac(fu * 6) < 0.5 ? hex("#4f7a3a") : hex("#5f8a3e"); // pots, and their leaves
    if (s === 0 && w > 0.93 && lv >= 2.5) {
      if (Math.abs(fu - 0.5) < 0.06 && lv >= 5 && lv < 7) return SKIN;
      if (Math.abs(fu - 0.5) < 0.11 && lv >= 2.5 && lv < 5) return CLOTHS[Math.floor(hash(bay, k, 44) * CLOTHS.length)];
    }
  }
  if (fu > 0.28 && fu < 0.72 && lv > 1.5 && lv < top) {
    if (fu < 0.34 || fu > 0.66 || lv < 2.5 || lv > top - 1) return CANT;
    if (fu > 0.47 && fu < 0.53) return CANT;
    return lv > top - 2.2 && fu < 0.47 ? GLASS_HI : GLASS;
  }
  if (l.style === "praca" && fu > 0.25 && fu < 0.75 && lv >= top && lv < top + 1.2) return CANT; // pediment
  return col;
}

const TILES = {
  blue: [hex("#6e8fb8"), hex("#e4dfd0")], // softer inks, near the plaster, so a tiled front is a tint and not a shout
  green: [hex("#6f9a82"), hex("#e2dccb")],
  yellow: [hex("#d2b878"), hex("#6f89aa")],
  pink: [hex("#d09a98"), hex("#ebe5d8")],
};
function tile(kind, u, v, col) {
  const [a, b] = TILES[kind] || TILES.blue;
  const i = Math.floor(u * 8),
    j = Math.floor(v / 2);
  const cu = frac(u * 8),
    cv = frac(v / 2);
  if (Math.abs(cu - 0.5) + Math.abs(cv - 0.5) < 0.3) return (i + j) & 1 ? b : a; // the motif at the tile's heart
  return (i + j) & 1 ? a : b;
}

// Church: limewashed walls, stone pilasters and plinth, tall round-headed windows in stone frames; on the
// front between the towers a portal with its pediment and a round window over it; a clock and open belfries
// in the towers.
const LIMEWASH = hex("#d2c6a8");
function church(l, u, v, fu, bay, street, col, face) {
  const tower = l.eave >= 70 && !l.front;
  const wash = mix(col, LIMEWASH, 0.7);
  if (v < 3.5) return v < 1 ? CANT_D : shade(CANT, 0.94); // the plinth
  // the front: the middle of the south face of the nave, seen between the towers
  if (l.front && face === "S") {
    // The front of the church between its towers, 40 px wide and 84 to the cornice. The houses across the street hide its foot from the
    // camera, so what is seen is its upper part: a great arched window over the door, a pediment over that, a round window in the
    // pediment's field, and between pilasters the whole way up.
    const px = (u - (l.x0 + l.x1) / 2) * 16,
      ax = Math.abs(px);
    if (ax > 17 && ax < 19.6) return v < 2 ? CANT_D : ax > 18.7 ? CANT_D : CANT; // the pilasters
    if (v < 2) return CANT_D;
    // the door, round-headed, in a stone surround
    if (v < 24 && ax < 8) {
      const r = Math.hypot(px, v - 16);
      if (v < 16 ? ax < 5 : r < 5) return Math.round(ax) === 0 ? shade(DOOR, 0.7) : frac(v / 3) < 0.25 ? shade(DOOR, 1.12) : DOOR;
      if (v < 16 ? ax < 7 : r < 7) return CANT;
    }
    if (v >= 25.5 && v < 27.5 && ax < 9) return CANT; // an entablature over it
    // the great arched window
    if (v > 30 && v < 52 && ax < 7) {
      const r = Math.hypot(px, v - 46);
      if (v < 46 ? ax < 4.4 : r < 4.4) return Math.round(ax) === 0 ? CANT : v > 44 && px < 0 ? GLASS_HI : GLASS;
      if (v < 46 ? ax < 6 : r < 6) return CANT;
    }
    // the pediment, with a round window in its field
    const pv = v - 57;
    if (pv >= 0 && pv < 12 && ax < 16 * (1 - pv / 12)) {
      if (pv < 1.4 || ax > 16 * (1 - pv / 12) - 1.7) return pv < 1.4 ? CANT_D : CANT;
      const rw = Math.hypot(px, pv - 5);
      if (rw < 3.3) return rw > 2.2 ? CANT : GLASS;
      return shade(wash, 0.88);
    }
    return frac(v / 4) < 0.1 ? shade(wash, 0.93) : wash;
  }
  if (!tower && face === "S" && street) {
    const dx = Math.abs(u - (l.x0 + l.x1) / 2) * 16;
    if (dx < 5.4 && v < 16) {
      const r = Math.hypot(dx, v - 11);
      if (v < 11 ? dx < 3.2 : r < 3.2) return Math.round(dx) === 0 ? shade(DOOR, 0.7) : frac(v / 3) < 0.25 ? shade(DOOR, 1.12) : DOOR; // the doors
      if (v < 11 ? dx < 4.4 : r < 4.4) return CANT; // the stone arch
    }
    if (dx < 7 - (v - 16) * 1.2 && v >= 16 && v < 22) return v < 17 ? CANT_D : dx > 5.6 - (v - 17) * 1.2 ? CANT : wash; // its pediment
    const rw = Math.hypot(dx, v - 31);
    if (rw < 2.8) return rw > 1.9 ? CANT : GLASS; // the round window over it
    if (dx < 11 && dx > 9.6) return CANT; // two pilasters framing the front
  }
  // a buttress at every other bay of the nave, in three stages (wide at the foot, then stepping in), each stage capped by a 2 px sloped
  // shoulder: its face in stone, a dark line on its shaded edge, and on the wall beside it a 2 px shadow it casts
  if (!tower && v < l.eave - 8) {
    const dist = (fu < 0.5 ? fu : 1 - fu) * 16,
      onLine = fu < 0.5 ? bay % 2 === 0 : bay % 2 === 1,
      right = fu < 0.5; // (the side away from the light)
    const stage = v < 20 ? 0 : v < l.eave - 24 ? 1 : 2,
      w = [3.4, 2.6, 1.6][stage],
      cap = stage > 0 && v < [0, 20, l.eave - 24][stage] + 2; // the sloped shoulder: 2 px of dark stone where the stage begins
    if (onLine && dist < w) return cap ? CANT_D : right && dist > w - 0.9 ? shade(CANT_D, 0.75) : CANT;
    if (onLine && right && dist < w + 2) return shade(wash, 0.82); // the shadow it casts on the wall
  }
  if (fu < 0.1 || fu > 0.9) return frac(v / 8) < 0.12 ? CANT_D : CANT; // pilasters
  if (Math.abs(v - 16) < 1 || (tower && Math.abs(v - 40) < 1)) return v > 16.2 && v < 39 ? CANT_D : CANT; // string courses
  if (tower && v > l.eave - 18) {
    const r = Math.hypot((fu - 0.5) * 16, v - (l.eave - 9));
    if (v < l.eave - 9 ? fu > 0.3 && fu < 0.7 && v > l.eave - 17 : r < 3.3) return v < l.eave - 13 && fu > 0.42 && fu < 0.58 ? BELL : DARK; // bell
    if (r < 4.3 && v > l.eave - 9) return CANT;
    if (fu > 0.24 && fu < 0.76 && v > l.eave - 18 && v < l.eave - 9) return CANT; // the belfry's jambs
    return wash;
  }
  if (tower && Math.abs(v - (l.eave - 20)) < 1) return CANT;
  // a clock on each tower's front
  if (tower && face === "S" && Math.abs(v - (l.eave - 29)) < 6) {
    const dx = (u - (l.x0 + l.x1) / 2) * 16,
      vc = l.eave - 29,
      r = Math.hypot(dx, v - vc);
    if (r < 3.4) return (Math.abs(dx) < 0.5 && v >= vc && v < vc + 2.8) || (Math.abs(v - vc) < 0.5 && dx >= 0 && dx < 2) ? IRON : PAPER;
    if (r < 4.4) return CANT_D;
  }
  if (v < 16) {
    if (!street || bay % 3 !== 1) return wash;
    const r = Math.hypot((fu - 0.5) * 16, v - 9);
    return v < 9 ? (fu > 0.22 && fu < 0.78 ? (fu < 0.28 || fu > 0.72 ? CANT : DOOR) : wash) : r < 4.5 ? DOOR : r < 5.6 ? CANT : wash;
  }
  // tall round-headed windows, in every other bay of the nave (the buttresses stand between them); a second row of them up a tower's shaft
  if (!tower && bay % 2 === 0) return wash;
  const base = tower && v > 44 ? 48 : 20;
  if (tower && v > l.eave - 34) return wash;
  const r = Math.hypot((fu - 0.5) * 16, v - (base + 10));
  if ((v > base && v < base + 10 && fu > 0.38 && fu < 0.62) || (v >= base + 10 && r < 2)) return v > base + 9 && fu < 0.5 ? GLASS_HI : GLASS;
  if ((v > base - 1 && v < base + 10 && fu > 0.31 && fu < 0.69) || (v >= base + 10 && r < 3.1)) return CANT;
  return wash;
}

// A wall left standing: rubble in rough courses, patches of its old plaster still on it, soot over the
// openings where the fire came out.
const SOOT = hex("#5a4c44");
function ruinWall(l, u, v) {
  const fa = frac(u),
    lv = (v - 16 + 120) % 12;
  if (fa > 0.28 && fa < 0.72 && v > 16 && lv >= 9.5 && lv < 12 && hash(Math.floor(u), Math.floor((v - 16) / 12), 75) < 0.55) return SOOT;
  if (noise(u * 1.4, v * 0.09, 76) > 0.56) return shade(mix(l.color || WORN, WORN, 0.5), hash(Math.floor(u * 6), Math.floor(v / 3), 77) < 0.15 ? 0.9 : 1);
  const row = Math.floor(v / 3);
  if (frac(v / 3) < 0.28) return shade(RUBBLE, 0.78);
  const h = hash(Math.floor(u * 5 + (row % 2) * 0.5), row, 78);
  return h < 0.2 ? CANT_D : h > 0.85 ? shade(RUBBLE, 0.9) : RUBBLE;
}

export function stoneWall(u, v, fu, street) {
  if (street && fu > 0.3 && fu < 0.7 && v < 12) return DARK;
  const row = Math.floor(v / 3),
    brick = Math.floor(u * 4 + (row % 2) * 0.5);
  return v % 3 < 0.9 || (u * 4 + (row % 2) * 0.5) % 1 < 0.15 ? CANT_D : hash(brick, row) < 0.3 ? ASHLAR[0] : ASHLAR[1];
}
// A blind gable end: a party wall that no one has painted, the plaster of the house dulled towards earth and
// in shadow, so that it reads as a wall between two roofs and not as a slab of the house's colour.
export function gableEnd(l, x, y, z) {
  return shade(mix(l.worn ? mix(l.color, WORN, 0.42) : l.color, GABLE, 0.45), 0.72);
}

// The walls of a parish bell tower, seen `p` px left or right of its middle (it is 19 px wide), `z` px up: ashlar in courses, quoins in
// the corners, a belfry under the cornice with one arch and its bell, a string course, a clock, two slit windows; and on the front, at
// its foot, a portal in a stone surround (the house's own front being flush with the tower's).
const TOWER_STONE = hex("#d8ceb4");
export function belfry(l, face, p, a, z, front) {
  const v = z - BELFRY.wall,
    hwp = BELFRY.hw * 16;
  if (v > -1.4) return CANT;
  if (v > -2.8) return shade(TOWER_STONE, 0.8); // the shadow of the cornice
  if (a > hwp - 2.2) return Math.floor(z / 4) % 2 ? CANT : shade(CANT, 0.9); // quoins in the corners, long and short stones
  if (front && z < 21) {
    // the portal: plinth, double doors under a round head, a stone surround, a band over it
    if (z < 2) return CANT_D;
    const r = Math.hypot(p, z - 12);
    if (z >= 18 && z < 20) return CANT;
    if (z < 12 ? a < 3.6 : r < 3.6) return Math.round(a) === 0 ? shade(DOOR, 0.7) : frac(z / 3) < 0.25 ? shade(DOOR, 1.12) : DOOR;
    if (z < 12 ? a < 5.4 : r < 5.4) return CANT;
    return shade(TOWER_STONE, 0.97);
  }
  // the belfry: a round-headed arch, a bell in it
  const c = a;
  if (v > -18 && v < -5 && (v < -11 ? c < 3.4 : Math.hypot(c, v + 11) < 3.4)) return v < -12.5 && v > -16.5 && c < 1.3 ? BELL : v < -16.5 ? CANT_D : DARK;
  if (v > -19.2 && v < -3.6 && (v < -11 ? c < 4.7 : Math.hypot(c, v + 11) < 4.7)) return CANT;
  if (v > -22 && v < -19.5) return CANT; // a string course under the belfry
  // a clock
  const rc = Math.hypot(p, v + 31);
  if (rc < 3.4) return (Math.abs(p) < 0.5 && v + 31 >= 0 && v + 31 < 2.8) || (Math.abs(v + 31) < 0.5 && p >= 0 && p < 2) ? IRON : PAPER;
  if (rc < 4.5) return CANT_D;
  // two tall slit windows, round-headed, in a stone frame, down the shaft
  for (const base of [44, 66]) {
    if (z > base - 1 && z < base + 15) {
      const top = z > base + 11 ? Math.hypot(p, z - (base + 11)) : a;
      if (z > base && top < 1.9) return p < 0 && z > base + 8 ? GLASS_HI : GLASS;
      if (top < 3.1) return CANT;
    }
  }
  return frac(z / 4) < 0.1 ? shade(TOWER_STONE, 0.9) : TOWER_STONE;
}
