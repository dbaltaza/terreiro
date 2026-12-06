// The colour of a roof: tiles and slate, the clay of each block, the gable ends, the cap of a bell tower, a chimney and a dormer.
// Split from buildings.js, which draws the sprites and calls this.
import { TH, hash, noise, shade, mix, hex, frac } from "./iso.js";
import { BELL, CANT, CANT_D, DARK, gableEnd, GLASS, LEAF, MASONRY, RUBBLE, SOOTY } from "./fronts.js";

export const TILE = { base: hex("#b2573a"), line: hex("#7f3a26"), hi: hex("#cc7448") };
export const SLATE = { base: hex("#5a5f6a"), line: hex("#3a3d46"), hi: hex("#7c818a") };

export const isDome = (l) => l.style === "praca" && l.roof === "slate"; // the river towers

export const FLAT = { base: hex("#a7a196"), line: hex("#8f897f") };
export function roof(l, x, y, z, plane) {
  const p = l.roof === "slate" ? SLATE : TILE;
  const along = plane === "rE" || plane === "rW" ? y : x;
  if (l.state === "ruin") return RUBBLE;
  if (l.style === "arch") return CANT;
  if (l.style === "castle") {
    if (l.fort !== "hill") return z > l.eave + 0.5 ? CANT : MASONRY[1]; // the wall-walk and the merlons' tops
    // the hilltop: worn grass and the paths of beaten earth between the trees
    const n = noise(x * 0.8, y * 0.8, 56);
    return n < 0.3 ? hex("#a48a68") : n < 0.4 ? LEAF[0] : hex("#5e6b30");
  }
  if (l.roof === "flat") {
    // gravel and concrete, with the joints of the slabs
    if (frac(x * 1.5) < 0.05 || frac(y * 1.5) < 0.05) return FLAT.line;
    return shade(FLAT.base, 0.97 + hash(Math.floor(x * 1.5), Math.floor(y * 1.5), 57) * 0.06);
  }
  const p2 = l.roof === "slate" ? slateOf(l) : toneOf(l),
    h = z - l.eave,
    near = plane === "rS" || plane === "rE";
  // The courses are counted in screen rows up the slope, so that each is the same whole number of pixels
  // tall: counted in height they beat against the pixel grid, into broad dark bands.
  if (isDome(l)) {
    // a dome: slates in rings (no ribs: they came out as pale worms down it), in three hard tones up it: the sheer shoulder darker,
    // the middle, the crown catching the sky
    const f = h / (l.cap || 1),
      band = f < 0.4 ? shade(p2.base, 0.82) : f < 0.8 ? p2.base : mix(p2.base, p2.hi, 0.35);
    return Math.floor(h) % 4 === 0 ? mix(band, p2.line, 0.7) : band;
  }
  const rows = near && l.rs ? (h * (TH + l.rs)) / l.rs : 0,
    row = Math.floor(rows / 4),
    course = near && l.rs && Math.floor(rows) % 4 === 0;
  const chan = frac(along * 4 + (row & 1) * 0.5) < 0.22;
  let col = course ? p2.line : chan ? shade(p2.base, 0.93) : p2.base;
  // weathering in broad soft patches, and here and there a tile newer or older than its neighbours
  const n = noise(x * 0.9, y * 0.9, 74 + (l.b & 7));
  if (n > 0.62) col = mix(col, p2.old, (n - 0.62) * 0.9);
  const w = hash(Math.floor(along * 4), row, 5);
  if (!course && w < 0.03) col = mix(col, p2.hi, 0.55);
  else if (!course && w > 0.97) col = mix(col, p2.line, 0.5);
  return col;
}

// Each house's own tiles: the same clay, fired and weathered differently, so a run of roofs reads as many
// houses from afar, and not as one sheet of orange. The wings of the Terreiro, one work, share one tone.
export const CLAY = ["#ad5a3f", "#a24e37", "#b56c4e", "#934a35", "#b0613f", "#a2634c", "#bb7c5a", "#8e5c49"].map(hex);
const AGED = hex("#7d5a44");
function tone(base, line, hi, old) {
  return { base, line: mix(base, line, 0.36), hi, old };
}
// And each block its own clay, the houses of it fired near it, so that from afar the blocks part: a third of them an older, browner,
// darker clay, about one in eight a pale new one, the rest between. (`l.blk`: the block's [clay, family], set in prepare.) A house
// built since the city was found has its tiles a little fresher than its neighbours'.
const OLD_CLAY = hex("#6e4a38"),
  NEW_CLAY = hex("#d08a5e");
const CHURCH_CLAY = hex("#81533d");
export function roofClay(l) {
  if (l.style === "praca") return hex("#ad5838");
  if (l.style === "church") return CHURCH_CLAY; // (pinned: an older, browner clay of its own, not its block's, so that no change of the layout can turn it)
  if (l.landmark || !l.blk) return l.landmark ? TILE.base : CLAY[Math.floor(hash(l.b, 5, 73) * CLAY.length)];
  const [clay, fam] = l.blk;
  let base = mix(CLAY[Math.floor(hash(l.b, 5, 73) * CLAY.length)], clay, 0.75);
  if (fam < 0.33) base = shade(mix(base, OLD_CLAY, 0.45), 0.88);
  else if (fam > 0.87) base = shade(mix(base, NEW_CLAY, 0.5), 1.08);
  if (l.found && l.found !== "done" && l.state === "done") base = mix(base, NEW_CLAY, 0.12);
  return base;
}
export function toneOf(l) {
  if (l.rt) return l.rt;
  const base = roofClay(l);
  const b = l.worn ? mix(base, AGED, 0.28) : base;
  return (l.rt = tone(b, shade(b, 0.66), mix(b, hex("#d98a5c"), 0.6), AGED));
}
// (the river towers' slate is a deeper blue-grey than the church's, so that they read apart from the tile roofs round them)
export const TOWER_SLATE = { base: hex("#3f4a5c"), line: hex("#2b3341"), hi: hex("#62708a"), old: hex("#4f5a6c") };
export function slateOf(l) {
  if (isDome(l)) return (l.rt ||= tone(TOWER_SLATE.base, TOWER_SLATE.line, TOWER_SLATE.hi, TOWER_SLATE.old));
  return (l.rt ||= tone(SLATE.base, SLATE.line, SLATE.hi, hex("#6f7168")));
}

// A blind gable end as drawn over a lower roof, and its coping: the same on both faces, in the shade (lit on its south face, it
// read as a pale plank lying on the roof), and the coping darker still, never a lit edge along the slope.
export const GABLE_SHADE = 0.84;
export function gableColor(l, coping) {
  return coping ? shade(CANT_D, 0.66) : shade(gableEnd(l), GABLE_SHADE);
}
const LEAD = hex("#5c6572"); // the cupola of a bell tower: dark lead, so that it reads as a crown from afar

// The colours of a parish tower's cap: on its sides (`a`: px from the middle of the face, `v`: px over the cornice) and on its top (`r`:
// of the way out from the middle).
const PYR = [hex("#8f8574"), hex("#766d5f")]; // a pyramid of weathered stone in courses, darker than the shaft under it, to read apart from it
export function capColor(cap, a, v) {
  if (cap === "pyramid") return v > 30 ? BELL : v < 3 ? CANT : frac(v / 3) < 0.3 ? PYR[1] : PYR[0];
  if (cap === "lantern") {
    if (v < 3) return CANT_D; // the ledge
    if (v > 23) return v > 30 ? BELL : shade(LEAD, frac(v / 3) < 0.25 ? 0.84 : 1); // the little dome, its ball
    if (v > 20.5) return CANT; // the cornice of the lantern
    // an arch to each face, open through to the sky behind (dark), between square piers
    if (v > 5 && v < 19 && (v < 14 ? a < 3 : Math.hypot(a, v - 14) < 3)) return DARK;
    return a > 5.6 || v < 5 ? CANT : shade(CANT, 0.94);
  }
  return v > 18 ? (a < 2 && v > 20 && v < 26 ? DARK : CANT) : shade(LEAD, frac(v / 3) < 0.25 ? 0.84 : 1);
}
export function capTop(cap, v, r) {
  if (cap === "pyramid") return v > 30.5 ? BELL : v < 3 ? CANT : frac(v / 3) < 0.3 ? PYR[1] : PYR[0];
  if (cap === "lantern") return v > 30.5 ? BELL : r > 0.72 ? CANT_D : shade(LEAD, frac(v / 3) < 0.25 ? 0.84 : 1);
  return v > 18.5 ? CANT_D : shade(LEAD, frac(v / 3) < 0.25 ? 0.84 : 1);
}

// A chimney: plastered, a stone cap, the flue dark on top. `pH`: the height of the roof it stands on, which the caller knows.
export function chimneyColor(l, face, z, pH) {
  if (face === "top") return DARK;
  return z > pH - 1.6 ? CANT_D : shade(mix(l.color, SOOTY, 0.55), 0.94);
}

// A dormer: a small gabled window standing on the slope, its frame and its pane. `dm`: the dormer at the point, from the grid (null on its top).
export function dormerColor(l, face, x, y, z, dm) {
  if (face === "top") return TILE.base;
  const v = z - dm.sill;
  const front = face === dm.ax;
  if (!front) return shade((l.roof === "slate" ? SLATE : toneOf(l)).base, 0.86); // its cheek, hung with tiles
  const p = Math.abs((dm.ax === "S" ? x : y) - dm.c) * 16;
  if (z > dm.wall) return shade(mix(l.color, CANT, 0.3), 0.96); // its little gable
  if (p < 3.4 && v > 0.6) return p > 2.4 || v < 1.5 || z > dm.wall - 0.8 || p < 0.45 ? CANT : GLASS; // its frame, its bar, its pane
  return shade(mix(l.color, CANT, 0.3), 0.96);
}
