// Small structures drawn by marching rays through a solid, like the buildings:
// ships on the stocks, scaffolds, a fountain, a crane, market stalls, cut stone and rubble.
import { TW, TH, hex, shade, frac, rng, hash, noise } from "./iso.js";

const OUT = hex("#2a1e1f");
const OAK = hex("#b98249");
const HULL_BAND = hex("#c9a24a"),
  HULL_TAR = hex("#4a3328");
const PLANK = hex("#9a6a3e");
const KEEL = hex("#6e4a33");
const POLE = hex("#8a6a48");
const STONE = hex("#e2d9c2");
const STONE_D = hex("#b9ad94");
const WATER = hex("#5b9ac0");
const JET = hex("#cfe6ee");
const ROPE = hex("#4a3a30");
const IRON = hex("#5b5a5e");
const GLASS = hex("#34505c"),
  GLASS_HI = hex("#7fb2b5");
const OLD = ["#b4a68c", "#c9bea4", "#9c917a"].map(hex);

// at(x, y, z) gives a colour or null. The outline goes around the outside, so thin members keep their colour.
// A colour may carry a fourth value, an id: where two ids meet, the edge is darkened so pieces read apart.
// Each surface is lit as the statues are: which way it faces, worked out from the solid round it; the
// light kept out of its hollows; the shadow the thing throws on itself; then brought to a few tones of
// its own colour. (`o.flat`: drawn as it comes, unlit. `o.edge`: the outline's colour, for things made of thin poles,
// which a black one would turn black.)
const SUN = (() => {
  const v = [-0.38, -0.72, 0.95],
    n = Math.hypot(...v);
  return v.map((c) => c / n);
})();
// the neighbours a surface's facing is felt from: the six sides and the twelve edges, in sixteenths of a
// tile across and pixels up
const AROUND = [];
for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1]) if (dx || dy || dz) if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) <= 2) AROUND.push([dx * 1.3, dy * 1.3, dz * 1.3]);
const TONES = [0.52, 0.66, 0.8, 0.92, 1.03, 1.14, 1.26];
export function renderSolid([x0, ya, x1, yb], zmax, at, o = {}) {
  // (a margin of two pixels all round, so that the outline of whatever reaches the edge of the box,
  // its foot on the ground above all, is not cut off)
  const sx0 = Math.floor(TW * (x0 + ya)) - 3,
    sy0 = Math.floor(TH * (x0 - yb) - zmax) - 3;
  const w = Math.ceil(TW * (x1 + yb)) + 3 - sx0,
    h = Math.ceil(TH * (x1 - ya)) + 4 - sy0;
  const rgb = new Array(w * h).fill(null),
    pos = new Array(w * h).fill(null);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const A = (sx0 + i + 0.5) / TW,
        sy = sy0 + j + 0.5;
      for (let z = zmax; z >= 0; z -= 0.5) {
        const B = (sy + z) / TH,
          x = (A + B) / 2,
          y = (A - B) / 2,
          c = at(x, y, z);
        if (c) {
          rgb[j * w + i] = c;
          pos[j * w + i] = [x, y, z];
          break;
        }
      }
    }
  if (!o.flat) {
    // solid or not at a point given in sixteenths of a tile from (x, y) and pixels from z
    const solid = (p, dx, dy, dz) => (at(p[0] + dx / 16, p[1] + dy / 16, p[2] + dz) ? 1 : 0);
    for (let n = 0; n < rgb.length; n++) {
      const p = pos[n];
      if (!p) continue;
      let nx = 0,
        ny = 0,
        nz = 0;
      for (const [dx, dy, dz] of AROUND) if (solid(p, dx, dy, dz)) (nx -= dx), (ny -= dy), (nz -= dz);
      const l = Math.hypot(nx, ny, nz);
      // (a thin member, solid all round its middle: lit as if it faced the sun and the sky together)
      if (l < 0.5) (nx = SUN[0] * 0.4), (ny = SUN[1] * 0.4), (nz = 1);
      const nl = Math.hypot(nx, ny, nz);
      (nx /= nl), (ny /= nl), (nz /= nl);
      // the light kept out of hollows: how much solid there is just off the surface
      let ao = 0;
      for (const k of [1.5, 3]) ao += solid(p, nx * k, ny * k, nz * k) + solid(p, (nx + 0.6) * k, ny * k, nz * k) * 0.5 + solid(p, nx * k, (ny + 0.6) * k, nz * k) * 0.5;
      ao = 1 - Math.min(0.45, ao * 0.12);
      // and the shadow the thing throws on itself
      let lit = 1;
      for (let t = 1.6; t < 34; t += 1.3)
        if (solid(p, nx * 0.8 + SUN[0] * t, ny * 0.8 + SUN[1] * t, nz * 0.8 + SUN[2] * t)) {
          lit = 0.45;
          break;
        }
      const light = (0.42 + 0.72 * Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) * lit) * ao;
      const k = TONES.reduce((a, b) => (Math.abs(b - light) < Math.abs(a - light) ? b : a));
      const c = rgb[n];
      rgb[n] = c[3] === undefined ? shade(c, k) : [...shade(c, k), c[3]];
    }
  }
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  for (let j = 1; j < h - 1; j++)
    for (let i = 1; i < w - 1; i++) {
      const n = j * w + i;
      let c = rgb[n] || (rgb[n - 1] || rgb[n + 1] || rgb[n - w] || rgb[n + w] ? o.edge || OUT : null);
      // where one piece meets another, or stands well in front of what is behind it: a darker line
      const behind = (m) => pos[m] && pos[n] && pos[m][2] - (pos[m][0] - pos[m][1]) * 8 - (pos[n][2] - (pos[n][0] - pos[n][1]) * 8) > 4;
      if (c && rgb[n] && ((c[3] !== undefined && [rgb[n - 1], rgb[n - w]].some((d) => d && d[3] !== c[3])) || behind(n - 1) || behind(n - w))) c = shade(c, 0.72);
      if (c) img.data.set([c[0], c[1], c[2], 255], n * 4);
    }
  ctx.putImageData(img, 0, 0);
  const out = { canvas, sx: sx0, sy: sy0, w, h, rect: [x0, ya, x1, yb] };
  // (`o.receives`: it takes the shadows of the buildings on itself: the height of what is seen at each pixel)
  if (o.receives) out.zs = Float32Array.from(pos, (p) => (p ? p[2] : -1));
  return out;
}

// A ship on the stocks of the Ribeira das Naus, her bow towards the river (t = 0) and her stern towards the
// yard (t = 1). Stage 0 is her frame going up from the bow: the keel, the stem and the sternpost, the frames
// in pairs and the battens that hold them true. Stage 1 is the planking, strake by strake up her sides, the
// deck beams across. Stage 2 is her deck laid; finished, she has her wales, a painted band pierced for her
// guns, the windows of her stern and her rudder. On the stocks she stands on keel blocks, propped by shores.
// `afloat`: launched, the blocks and shores knocked away.
const WALE = hex("#3a2a20"),
  WINDOW = hex("#2a2622"),
  PORT = hex("#241c18"),
  DECK = hex("#c9a46c");
// `kind`: what the yard builds in its era (ribeira.js): a wooden nau ("wood"); a paddle steamer, a wooden
// hull with her engine, paddle boxes and funnel ("paddle"); an iron steamer, her frames of iron and her
// plates riveted on in red lead, finished black with a funnel, a screw and a bridge ("iron"); or a steel
// warship, her hull put together in blocks from the bow, grey, with two funnels, a bridge and a turret
// ("steel").
const IRON_FRAME = hex("#4a4b50"),
  RED_LEAD = hex("#a24d38"),
  STEEL_RAW = hex("#8b9198"),
  BLACK = hex("#2c2c30"),
  BOOT = hex("#7a2e24"),
  FUNNEL = hex("#26262a"),
  FUNNEL_BAND = hex("#a8352e"),
  WHITE = hex("#e6e2d6"),
  GREY = hex("#9aa0a6"),
  GREY_HULL = hex("#7c838b"),
  STEEL_DECK = hex("#8a8070");
export function renderHull(cx, cy, len, beam, stage, progress = 1, afloat = false, kind = "wood") {
  const y0 = cy - len / 2,
    zk = 6, // the keel's top, on its blocks
    D = 24; // her depth amidships, keel to gunwale
  const metal = kind === "iron" || kind === "steel";
  // the gunwale's height along her: the sheer rising to the bow and to the raised stern (a steamer of iron
  // or steel is flush-decked, her sheer gentler)
  const sheer = (t) => zk + D + (metal ? 3 : 5) * ((t - 0.45) / 0.55) ** 2 + (t > 0.78 && !metal ? 5 : 0);
  // her half-breadth along her: fine at the bow, full aft, square at the transom
  const half = (t) => (t < 0.55 ? beam * Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.55) ** 2)) : beam * (1 - 0.32 * ((t - 0.55) / 0.45) ** 2));
  // and at a height: round in the bilge, widest a little below the gunwale, falling in above it
  const width = (t, z) => {
    const B = half(t),
      zmb = zk + 0.72 * D;
    if (z <= zmb) return B * Math.sqrt(Math.max(0, 1 - ((zmb - z) / (zmb - zk + 2)) ** 2));
    return B * (1 - 0.13 * ((z - zmb) / (sheer(t) - zmb)) ** 2);
  };
  const ribs = Math.round(len * 2.6);
  const blocks = kind === "steel" && stage === 0; // a steel hull goes up in blocks, a sixth of her at a time
  const raised = blocks ? Math.floor(progress * 6 + 1e-6) / 6 : stage > 0 ? 1.02 : 0.08 + 0.94 * progress; // how far the frames have gone up, from the bow
  const strakes = blocks ? Infinity : stage > 1 ? Infinity : stage === 1 ? zk + (0.1 + 0.9 * progress) * D : -1;
  const done = stage >= 2;
  const deckAt = (t) => sheer(t) - 1.6 - (t > 0.78 && !metal ? 5 : 0);
  // what a steamer carries above her deck, finished: funnels, paddle boxes, a bridge, masts, a turret
  const along = (t, at, r) => Math.abs((t - at) * len) < r;
  function fitted(t, s, a, z) {
    const dz = z - deckAt(t);
    const funnel = (at, H, col, band) => (Math.hypot((t - at) * len, s) < 0.3 && dz > -1 && dz < H ? (dz > H - 3 ? band : col) : 0);
    const mast = (at, H) => along(t, at, 0.05) && a < 0.05 && dz > 0 && dz < H;
    if (kind === "paddle") {
      const f = funnel(0.48, 30, 15, 16);
      if (f) return f;
      // the paddle boxes, either side amidships: a half wheel standing above the gunwale
      const B = half(0.48);
      if (a > B - 0.1 && a < B + 0.45 && Math.hypot((t - 0.48) * len, (z - deckAt(0.48) + 4) / 12) < 1.05 && z > deckAt(0.48) - 10) return 14;
      if (mast(0.2, 44) || mast(0.74, 40)) return 4;
      return 0;
    }
    if (kind === "iron") {
      const f = funnel(0.46, 26, 15, 16);
      if (f) return f;
      if (t > 0.3 && t < 0.4 && a < half(t) * 0.7 && dz > 0 && dz < 10) return dz > 6 && dz < 8 && (Math.floor(s * 8) & 1) ? 8 : 17; // the bridge, its windows
      if (mast(0.16, 40) || mast(0.76, 36)) return 4;
      return 0;
    }
    if (kind === "steel") {
      const f = funnel(0.44, 22, 21, 15) || funnel(0.57, 22, 21, 15);
      if (f) return f;
      if (t > 0.3 && t < 0.38 && a < half(t) * 0.75 && dz > 0 && dz < 14) return dz > 10 && dz < 12 && (Math.floor(s * 8) & 1) ? 8 : 18; // the bridge
      if (Math.hypot((t - 0.15) * len, s) < 0.45 && dz > 0 && dz < 6) return 18; // the forward turret
      if (along(t, 0.15, 0.5) && Math.abs(s) < 0.06 && Math.abs(dz - 4) < 0.8 && t < 0.15) return 18; // its gun
      if (mast(0.34, 46)) return 4;
      return 0;
    }
    return 0;
  }
  function material(x, y, z) {
    const t = (y - y0) / len,
      s = x - cx,
      a = Math.abs(s);
    if (t < -0.08 || t > 1.08) return 0;
    if (done && kind !== "wood" && t >= 0 && t <= 1 && z > deckAt(t) - 1) {
      const f = fitted(t, s, a, z);
      if (f) return f;
    }
    // the keel, the stem curving up and forward at the bow, the sternpost and her rudder
    if (a < 0.08 && t >= -0.01 && t <= 1.01 && z >= zk - 3 && z <= zk + 1.5) return 3;
    if (a < 0.08 && t < 0.03 && t > -0.07) {
      const rise = zk + (0.03 - t) * 520; // the stem's curve
      if (z >= zk && z <= Math.min(rise, sheer(0) + 7)) return metal ? 11 : 3;
    }
    if (a < 0.08 && t > 0.985 && t < 1.02 && z >= zk && z <= sheer(1) + 2) return metal ? 11 : 3;
    if (done && a < 0.06 && t > 1.01 && t < 1.07 && z >= zk - 2 && z <= sheer(1) - 6) return 3; // rudder
    if (!afloat) {
      if (z < zk - 3 && a < 0.22 && (((t * 7) % 1) + 1) % 1 < 0.35) return 4; // keel blocks
      // shores: props from the ground to her bilge, either side, every so often
      for (const side of [-1, 1])
        for (const ts of [0.2, 0.38, 0.56, 0.74, 0.88]) {
          if (Math.abs(t - ts) > 0.012) continue;
          const B = half(ts),
            f = z / (zk + 0.45 * D); // up the shore, from its foot
          if (f >= 0 && f <= 1 && Math.abs(s - side * (B + 0.75 - 0.55 * f)) < 0.07) return 4;
        }
    }
    if (t < 0 || t > 1 || z < zk || z > sheer(t) + 0.5) return 0;
    const W = width(t, z);
    if (a > W) return 0;
    const shell = a > W - 0.11;
    const rib = (((t * ribs) % 1) + 1) % 1;
    const frame = !blocks && (rib < 0.16 || (rib > 0.24 && rib < 0.4)) && t <= raised; // the frames go up in pairs
    const frameM = metal ? 11 : 1;
    // the deck: its planks (or plates), the hatches and the beams under it
    const deckZ = deckAt(t);
    if (z > deckZ - 1.2 && z <= deckZ + 0.4 && a < W) {
      if (done) return metal ? 20 : 5;
      if (stage === 1 && progress > 0.5 && frame) return frameM;
    }
    if (done && !metal && t > 0.78 && z > sheer(t) - 5.6 && z <= sheer(t) - 4.2 && a < W) return 5; // the quarterdeck
    if (shell) {
      if (blocks && t > raised) return 0;
      if (t > 0.995 && stage >= 1 && z <= strakes) return done && !metal && z > sheer(1) - 9 && z < sheer(1) - 4 && (Math.floor(s * 10) & 1) ? 8 : metal ? (done ? 13 : 12) : 2; // the transom, its windows
      if (z <= strakes) {
        if (done) {
          if (kind === "paddle") return 13; // a steamer's hull is painted black
          if (metal) return kind === "steel" ? 19 : 13;
          const hz = z - zk;
          if (Math.abs(hz - 0.55 * D) < 1.1 || Math.abs(hz - 0.8 * D) < 1.1) return 6; // wales
          if (hz > 0.6 * D && hz < 0.76 * D) return t > 0.12 && t < 0.92 && (t * 13) % 1 < 0.22 && hz > 0.63 * D && hz < 0.73 * D ? 9 : 7; // the band, its gunports
        }
        return metal ? 12 : 2;
      }
      if (frame) return frameM;
      // the ribbands: battens along her outside holding the frames true while she is in frame
      if (!metal && stage === 0 && t <= raised && (Math.abs(z - (zk + 0.45 * D)) < 0.7 || Math.abs(z - (zk + 0.8 * D)) < 0.7)) return 10;
      return 0;
    }
    if (frame && a > W - 0.2 && z > strakes) return frameM; // the frames' inner faces, above the planking
    return 0;
  }
  const C = [null, OAK, PLANK, KEEL, POLE, DECK, WALE, HULL_BAND, WINDOW, PORT, shade(OAK, 1.12), IRON_FRAME, kind === "steel" ? STEEL_RAW : RED_LEAD, BLACK, BLACK, FUNNEL, FUNNEL_BAND, WHITE, GREY, GREY_HULL, STEEL_DECK, GREY];
  const top = sheer(1) + (kind === "wood" ? 4 : 50);
  return renderSolid([cx - beam - 1, y0 - 0.5, cx + beam + 1, y0 + len + 0.5], top, (x, y, z) => {
    const m = material(x, y, z);
    if (!m) return null;
    let c = C[m];
    if (m === 2 && Math.floor(z) % 3 === 0) c = shade(c, 0.86); // the seams between strakes
    if (m === 12 && (Math.floor(z) % 4 === 0 || (frac(((y - y0) / len) * len * 1.5) < 0.08))) c = shade(c, 0.8); // the plates' seams, their rivets
    if (m === 2 && done && z < zk + 7) c = HULL_TAR; // tar below her waterline
    if ((m === 13 || m === 19) && z < zk + 7) c = BOOT; // a steamer's red below hers
    if (m === 5 && (Math.floor((x - cx) * 9) & 1)) c = shade(c, 0.9); // the deck's planks
    return [...c, m];
  });
}

// A builder's scaffold: four poles, plank decks every storey and a diagonal brace on the two near faces.
export function renderScaffold(cx, cy, H = 40) {
  const x0 = cx - 0.45,
    x1 = cx + 0.45,
    y0 = cy - 0.35,
    y1 = cy + 0.35;
  return renderSolid([x0 - 0.1, y0 - 0.1, x1 + 0.1, y1 + 0.1], H + 1, (x, y, z) => {
    if (x < x0 - 0.04 || x > x1 + 0.04 || y < y0 - 0.04 || y > y1 + 0.04 || z > H) return null;
    const ex = Math.min(Math.abs(x - x0), Math.abs(x - x1)),
      ey = Math.min(Math.abs(y - y0), Math.abs(y - y1));
    const far = Math.abs(x - x0) < 0.06 || Math.abs(y - y1) < 0.06;
    if (ex < 0.06 && ey < 0.06) return shade(POLE, far ? 0.7 : 1);
    const storey = z % 13;
    if (storey > 11.5) return frac(x * 4) < 0.12 ? shade(OAK, 0.82) : OAK; // deck planks
    const t = Math.abs(y - y0) < 0.04 ? (x - x0) / (x1 - x0) : Math.abs(x - x1) < 0.04 ? (y - y0) / (y1 - y0) : -1;
    return t >= 0 && Math.abs(storey - t * 11.5) < 1 ? PLANK : null;
  });
}

// ---- A house going up: its scaffold and the builders' kit at its door ----
// The fronts of a building's box [x0, y0, x1, y1], those the viewer sees first (south, east) before the others:
// for each, a point `out` tiles from the wall at `along` tiles along it, and how far along it runs.
const FRONTS = [
  ["S", (b, a, o) => [a, b[1] - o], (b) => [b[0], b[2]]],
  ["E", (b, a, o) => [b[2] + o, a], (b) => [b[1], b[3]]],
  ["W", (b, a, o) => [b[0] - o, a], (b) => [b[1], b[3]]],
  ["N", (b, a, o) => [a, b[3] + o], (b) => [b[0], b[2]]],
];
// Where a site's scaffold stands: against its south front, at the east end, and round the corner against the east
// front, a section 1.5 tiles long on each that is on the street, 0.42 out from the wall. `free(x, y)`: whether the
// ground there can take it. Each section is [face, x0, y0, x1, y1].
export const SCAFFOLD = { len: 1.5, out: 0.42 };
export function siteScaffold(bbox, free) {
  const [x0, y0, x1, y1] = bbox,
    { len, out } = SCAFFOLD,
    secs = [];
  const ok = (pts) => pts.every(([x, y]) => free(x, y));
  if (x1 - x0 >= len + 0.5) {
    const r = [x1 - len, y0 - out, x1, y0];
    if (ok([[r[0] + 0.1, r[1] + 0.1], [r[2] - 0.1, r[1] + 0.1], [(r[0] + r[2]) / 2, r[1] + 0.1]])) secs.push(["S", ...r]);
  }
  if (y1 - y0 >= len + 0.5) {
    const r = [x1, y0, x1 + out, y0 + len];
    if (ok([[r[2] - 0.1, r[1] + 0.1], [r[2] - 0.1, r[3] - 0.1], [r[2] - 0.1, (r[1] + r[3]) / 2]])) secs.push(["E", ...r]);
  }
  return secs;
}
// The doors a site's kit must keep clear of: the middle of each front of the site's own lots and of every building
// near it, as far out as a person stands at a door. (`buildings`: each with its box, `bbox`.)
export function siteDoors(b, lots, buildings) {
  const doors = [];
  const mids = (bb) => FRONTS.map(([, at, run]) => at(bb, (run(bb)[0] + run(bb)[1]) / 2, 0.6));
  for (const l of lots) doors.push(...mids([l.x0, l.y0, l.x1, l.y1]));
  for (const o of buildings) if (Math.abs(o.x - b.x) < 12 && Math.abs(o.y - b.y) < 12) doors.push(...mids(o.bbox));
  return doors;
}
// What the builders keep at the door, one of each, in this order: a ladder against the wall, the sheerlegs that
// hoist the timbers, a heap of lime, a stack of tiles, and squared timbers. Each [kind, tiles out from the wall, its
// radius in tiles].
const KIT = [
  ["ladder", 0.2, 0.16],
  ["sheerlegs", 0.42, 0.28],
  ["lime", 0.36, 0.2],
  ["tiles", 0.36, 0.2],
  ["timber", 0.46, 0.34],
];
// Where each thing of the kit stands: along one of the two fronts the viewer sees (south, then east, whichever takes
// more of it) where it is on the street, on ground `free` says can take it, clear of the doors (a person's width and a
// little) and of each other, the sheerlegs clear of the scaffold too (the rest may be kept in under it). What finds no
// room is left out. Each { kind, face, x, y, rad, foot }, `foot` the points of ground it covers. (One front, in front of
// the house: the kit is drawn with it.)
export function siteKit(bbox, free, doors, scaffold = []) {
  const inRect = ([x, y], r, [, a, b, c, d]) => x > a - r && x < c + r && y > b - r && y < d + r;
  let best = [];
  for (const [face, at, run] of FRONTS.slice(0, 2)) {
    const placed = [];
    const [a0, a1] = run(bbox);
    for (const [kind, out, rad] of KIT) {
      for (let a = a0 + rad + 0.1; a <= a1 - rad - 0.1; a += 0.125) {
        const c = at(bbox, a, out),
          foot = [c, at(bbox, a - rad, out), at(bbox, a + rad, out), at(bbox, a, out + rad), at(bbox, a, Math.max(0.05, out - rad))];
        if (!foot.every(([x, y]) => free(x, y))) continue;
        if (doors.some(([x, y]) => Math.hypot(c[0] - x, c[1] - y) < rad + 0.4)) continue;
        if (placed.some((p) => Math.hypot(c[0] - p.x, c[1] - p.y) < rad + p.rad + 0.04)) continue;
        if (kind === "sheerlegs" && scaffold.some((r) => inRect(c, rad, r))) continue; // (the rest may stand in under the scaffold)
        placed.push({ kind, face, x: c[0], y: c[1], rad, foot });
        break;
      }
    }
    if (placed.length > best.length) best = placed;
    if (best.length === KIT.length) break;
  }
  return best;
}

// The builders' own timber: poles and planks of new pine, paler than the yard's oak, and the soft brown edge they
// are drawn with.
const PINE = hex("#c2a273"),
  PINE_D = hex("#a88a62"),
  BOARDS = hex("#d4b888"),
  SOFT = hex("#5e4a36");
// A scaffold against a wall, over the box [x0, y0, x1, y1] (the wall on its north side for `face` "S", its west for
// "E"): a row of poles at the wall and a row out from it every three quarters of a tile, a ledger along the outer row
// at each deck, two decks of planks (one at half height, one 8 px below the top, where the eaves are worked), a rail
// over the top deck and a brace across the outer face.
export function renderWallScaffold(x0, y0, x1, y1, face, H) {
  const S = face === "S",
    len = S ? x1 - x0 : y1 - y0,
    along = (x, y) => (S ? x - x0 : y - y0),
    outOf = (x, y) => (S ? y1 - y : x - x0), // how far from the wall
    depth = S ? y1 - y0 : x1 - x0;
  const decks = [Math.round((H - 8) / 2), H - 8];
  const n = Math.max(2, Math.round(len / 0.75));
  return renderSolid([x0 - 0.06, y0 - 0.06, x1 + 0.06, y1 + 0.06], H + 1, (x, y, z) => {
    const a = along(x, y),
      o = outOf(x, y);
    if (a < -0.05 || a > len + 0.05 || o < 0 || o > depth + 0.05 || z > H) return null;
    const outer = Math.abs(o - (depth - 0.05)) < 0.04,
      inner = Math.abs(o - 0.07) < 0.04;
    const post = Math.abs(a - Math.round((a / len) * n) * (len / n)) < 0.04;
    if (post && (outer || inner)) return [...(inner ? PINE_D : PINE), 1]; // the poles
    for (const d of decks) {
      if (z > d - 1 && z <= d && o > 0.04 && o < depth - 0.02) return [...(frac(o * 6) < 0.16 ? PINE_D : BOARDS), 2]; // a deck
      if (outer && z > d - 2.2 && z <= d - 1) return [...PINE_D, 3]; // its ledger
    }
    if (outer && z > H - 1.2) return [...PINE, 3]; // the rail
    // the brace, corner to corner across the outer face
    if (outer && Math.abs(a / len - z / (H - 8)) * len < 0.04) return [...PINE_D, 4];
    return null;
  }, { edge: SOFT });
}

// A ladder leaning on the wall: its foot `out` tiles from it, its head `H` px up against it.
export function renderLadder(cx, cy, face, H = 22) {
  const S = face === "S";
  const foot = (s) => (S ? [cx + s, cy, 0] : [cx, cy + s, 0]),
    head = (s) => (S ? [cx + s, cy + 0.2, H] : [cx - 0.2, cy + s, H]);
  const rails = [[foot(-0.09), head(-0.09)], [foot(0.09), head(0.09)]];
  return renderSolid([cx - 0.3, cy - 0.3, cx + 0.3, cy + 0.3], H + 1, (x, y, z) => {
    const p = [x, y, z];
    for (const [a, b] of rails) if (segDist(p, a, b) < 0.028) return [...PINE, 1];
    // a rung every 3 px
    if (z % 3 < 0.9 && z > 1.5) {
      const t = z / H,
        c = S ? [cx, cy + 0.2 * t] : [cx - 0.2 * t, cy];
      if (Math.abs((S ? y : x) - c[S ? 1 : 0]) < 0.03 && Math.abs((S ? x : y) - c[S ? 0 : 1]) < 0.09) return [...PINE_D, 2];
    }
    return null;
  }, { flat: true, edge: SOFT });
}

// Sheerlegs: two poles spread along the wall, leaning in to meet 22 px up over its foot, a pulley there, the rope
// down to a beam it is hoisting and a stay back to a stake in the street.
export function renderSheerlegs(cx, cy, face, H = 22) {
  const S = face === "S";
  const P = (a, o, z) => (S ? [cx + a, cy + 0.42 - o, z] : [cx - 0.42 + o, cy + a, z]); // (along the wall, out from it)
  const top = P(0, 0.12, H),
    load = 11;
  const parts = [
    [P(-0.28, 0.42, 0), top, 0.04, PINE],
    [P(0.28, 0.42, 0), top, 0.04, PINE],
    [top, P(0, 0.85, 0), 0.02, ROPE], // the stay
    [top, P(0, 0.12, load + 2), 0.018, ROPE], // the fall
    [P(-0.22, 0.12, load), P(0.22, 0.12, load), 0.05, OAK], // a beam on its way up
  ];
  return renderSolid([cx - 0.5, cy - 0.5, cx + 0.5, cy + 0.5], H + 3, (x, y, z) => {
    const p = [x, y, z];
    if (Math.hypot(x - top[0], y - top[1], (z - H) / 16) < 0.07) return [...IRON, 9]; // the pulley
    for (let k = 0; k < parts.length; k++) {
      const [a, b, rad, c] = parts[k];
      if (segDist(p, a, b) < rad) return [...c, k];
    }
    return null;
  }, { edge: SOFT });
}

// A heap of slaked lime, white, 8 px across and 5 tall, with a shovel stuck in it.
const LIME = hex("#ece6d6");
export function renderLime(cx, cy) {
  return renderSolid([cx - 0.24, cy - 0.24, cx + 0.24, cy + 0.24], 9, (x, y, z) => {
    const r = Math.hypot(x - cx, y - cy);
    if (Math.abs(x - cx - 0.06) < 0.025 && Math.abs(y - cy) < 0.025 && z < 8.5) return [...POLE, 2]; // the shovel's handle
    if (r < 0.19 && z <= 5 * Math.sqrt(Math.max(0, 1 - (r / 0.19) ** 2))) return [...shade(LIME, 0.96 + 0.06 * hash(Math.floor(x * 30), Math.floor(y * 30), Math.floor(z))), 1];
    return null;
  });
}

// A stack of roof tiles, the curved ends of their courses towards the street, on a board.
const TILE_RED = hex("#b2573a");
export function renderTiles(cx, cy, face) {
  const S = face === "S";
  const [hx, hy] = S ? [0.2, 0.13] : [0.13, 0.2];
  return renderSolid([cx - hx - 0.04, cy - hy - 0.04, cx + hx + 0.04, cy + hy + 0.04], 7, (x, y, z) => {
    if (Math.abs(x - cx) > hx || Math.abs(y - cy) > hy) return null;
    if (z <= 1) return [...PLANK, 1]; // the board
    if (z > 6) return null;
    const across = S ? x - cx + hx : y - cy + hy;
    const k = frac(across * 12); // each tile a curve 1/12 of a tile across
    if (z > 5 + Math.sin(k * Math.PI) * 0.8) return null;
    return [...shade(TILE_RED, k < 0.18 ? 0.78 : (Math.floor(z) % 2 ? 0.94 : 1)), 2];
  });
}

// A chafariz: a square stone basin with a column and a spout, where the water carriers fill their barrels.
export function renderFountain(cx, cy) {
  const r = 0.6;
  return renderSolid([cx - r - 0.05, cy - r - 0.05, cx + r + 0.05, cy + r + 0.05], 22, (x, y, z) => {
    const ax = Math.abs(x - cx),
      ay = Math.abs(y - cy);
    if (ax > r || ay > r) return null;
    const rim = Math.max(ax, ay) > r - 0.12;
    if (rim && z <= 5) return z > 4 ? STONE : x - cx > ay - 0.02 || cy - y > ax - 0.02 ? STONE_D : STONE;
    if (z <= 3.5 && !rim) return WATER;
    if (ax < 0.11 && ay < 0.11) return z <= 16 ? (z > 15 ? STONE : x > cx ? STONE_D : STONE) : null; // column
    if (ax < 0.17 && ay < 0.17 && z > 16 && z <= 18) return STONE; // its cap
    if (ax < 0.04 && cy - y > 0.1 && cy - y < 0.24 && z > 3.5 && z < 12) return JET; // water falling from the spout
    return null;
  });
}

// A parterre of a formal garden, drawn at the origin and placed anywhere: a box hedge round it, a band of flowers
// inside that, the lawn in mown stripes, low hedges crossing it, clipped cones at the corners and a clipped
// ball on a stem in the middle. (`kind`: which flowers.) Kept for each size, for they are all alike.
const HEDGE = [hex("#3f5f2e"), hex("#54793a")];
const LAWN = [hex("#6f8f45"), hex("#7c9c4e")];
const BLOOMS = [
  ["#c4453f", "#e8b84a", "#f0e9d8"],
  ["#8a5fb0", "#e8e0c8", "#d97c9a"],
  ["#d8703f", "#e8c95a", "#c4453f"],
  ["#4f6fb0", "#f0e9d8", "#e8b84a"],
].map((a) => a.map(hex));
const parterres = new Map();
export function renderParterre(w, h, kind = 0) {
  const key = `${w},${h},${kind}`;
  if (parterres.has(key)) return parterres.get(key);
  const cx = w / 2,
    cy = h / 2,
    corners = [[0.32, 0.32], [w - 0.32, 0.32], [0.32, h - 0.32], [w - 0.32, h - 0.32]],
    blooms = BLOOMS[kind % BLOOMS.length];
  const art = renderSolid([0, 0, w, h], 22, (x, y, z) => {
    if (x < 0 || x > w || y < 0 || y > h) return null;
    const e = Math.min(x, w - x, y, h - y);
    // the ball on its stem, and the cones
    const rc = Math.hypot(x - cx, y - cy);
    if (rc < 0.05 && z <= 10) return [...BARK, 5];
    if (Math.hypot(rc, (z - 13) / 16) < 0.42) return [...HEDGE[hash(Math.floor(x * 12), Math.floor(y * 12), Math.floor(z / 2)) < 0.4 ? 1 : 0], 6];
    for (const [a, b] of corners) {
      const r = Math.hypot(x - a, y - b);
      if (r < 0.2 * (1 - z / 13) + 0.02 && z <= 13) return [...HEDGE[z > 9 ? 1 : 0], 7];
    }
    // the hedge round it
    if (e < 0.2 && z <= 5) return [...HEDGE[z > 4.2 ? 1 : hash(Math.floor((x + y) * 8), Math.floor(z / 2), 80) < 0.3 ? 1 : 0], 1];
    // the low hedges crossing the lawn, corner to corner
    if (e > 0.5 && Math.abs(Math.abs(x - cx) - Math.abs(y - cy)) < 0.07 && z <= 2.2) return [...HEDGE[z > 1.6 ? 1 : 0], 2];
    // the flowers
    if (e >= 0.26 && e < 0.5 && z <= 1.8) {
      const n = hash(Math.floor(x * 7), Math.floor(y * 7), 81);
      return n < 0.2 ? [...HEDGE[0], 3] : [...blooms[Math.floor(n * 3.75) % 3], 3];
    }
    // the lawn
    if (z <= 0.6) return [...LAWN[frac((x + y) * 1.5) < 0.5 ? 0 : 1], 4];
    return null;
  }, { receives: true });
  parterres.set(key, art);
  return art;
}
// A stone bench, at the origin, along x or along y.
const benches = {};
export function renderBench(along) {
  return (benches[along] ||= renderSolid([-0.5, -0.5, 0.5, 0.5], 9, (x, y, z) => {
    const a = along === "x" ? x : y,
      b = along === "x" ? y : x;
    if (Math.abs(a) > 0.42 || Math.abs(b) > 0.14) return null;
    if (z <= 2.6) return Math.abs(a) > 0.32 ? [...STONE_D, 1] : null; // its two ends
    if (z <= 3.6) return [...STONE, 2]; // the seat
    return null;
  }));
}
// The fountain of a garden: a round basin, a pedestal and a bowl the water falls from.
export function renderGardenFountain(cx, cy) {
  const r = 0.98;
  return renderSolid([cx - r - 0.05, cy - r - 0.05, cx + r + 0.05, cy + r + 0.05], 28, (x, y, z) => {
    const d = Math.hypot(x - cx, y - cy);
    if (d > r) return null;
    if (d > r - 0.16 && z <= 5) return z > 4 ? [...STONE, 1] : [...STONE_D, 1]; // the rim
    if (z <= 3.5) return [...WATER, 2];
    if (d < 0.13 && z <= 14) return [...(frac(z / 4) < 0.15 ? STONE_D : STONE), 3]; // the pedestal
    if (z > 14 && z <= 16 && d < 0.14 + (z - 14) * 0.17) return [...STONE, 4]; // the bowl
    if (z > 16 && z <= 22 && d < 0.05) return [...STONE_D, 5]; // and its finial
    return null;
  });
}

// Boxes [x0, y0, x1, y1, z0, z1, colour, east end colour?]: lit on top, darker on the east face.
// Each box is a piece of its own.
function boxes(list) {
  return (x, y, z) => {
    for (let k = 0; k < list.length; k++) {
      const [x0, y0, x1, y1, z0, z1, c, end] = list[k];
      if (x < x0 || x > x1 || y < y0 || y > y1 || z < z0 || z > z1) continue;
      // a little grain to the surface: the tooling of a stone, the grain of a beam, the end rings of a log
      const g = 0.95 + 0.1 * hash(Math.floor(x * 28), Math.floor(y * 28), Math.floor(z * 0.7) + k * 13);
      if (x1 - x < 0.035) {
        if (end) {
          const ring = Math.hypot((y - (y0 + y1) / 2) * 30, z - (z0 + z1) / 2) % 1.6 < 0.5;
          return [...shade(end, ring ? 0.86 : 1), k];
        }
        return [...shade(c, 0.78 * g), k];
      }
      if (z > z1 - 0.6) return [...shade(c, (y - y0 < 0.03 ? 1.16 : 1.08) * g), k]; // the top, its near edge catching the light
      return [...shade(c, (z - z0 < 0.8 ? 0.84 : 0.94) * g), k]; // darker where it meets the ground
    }
    return null;
  };
}

// A stack of squared oak timbers, three, two and one, with their light end grain towards the viewer. (`half`: how
// long they are, half of it, in tiles; a site's own stack is shorter than the yard's, and two high.)
const BEAM = hex("#a8743f"),
  GRAIN = hex("#e0bd86");
export function renderTimber(cx, cy, half = 0.65, rows = [[3, 0], [2, 4.5], [1, 9]]) {
  const list = [];
  rows.forEach(([n, z]) => {
    for (let i = 0; i < n; i++) {
      const y = cy - (n * 0.27) / 2 + i * 0.27;
      list.push([cx - half, y, cx + half, y + 0.24, z, z + 4.2, BEAM, GRAIN]);
    }
  });
  return renderSolid([cx - half - 0.05, cy - 0.45, cx + half + 0.05, cy + 0.45], 14, boxes(list));
}

// A pile of cut limestone blocks waiting for the masons.
export function renderStones(cx, cy, seed) {
  const r = rng(seed),
    list = [];
  for (let i = 0; i < 3; i++) list.push([cx - 0.55 + i * 0.37, cy - 0.15, cx - 0.2 + i * 0.37, cy + 0.15, 0, 5, STONE]);
  for (let i = 0; i < 1 + Math.floor(r() * 2); i++) list.push([cx - 0.36 + i * 0.37, cy - 0.13, cx - 0.01 + i * 0.37, cy + 0.13, 5, 10, STONE]);
  return renderSolid([cx - 0.6, cy - 0.2, cx + 0.6, cy + 0.2], 11, boxes(list));
}

// Rubble from the earthquake: broken stones of the old city and a charred beam.
export function renderRubble(cx, cy, seed) {
  const r = rng(seed),
    list = [[cx - 0.5, cy - 0.04, cx + 0.5, cy + 0.04, 2, 4, KEEL]];
  for (let i = 0; i < 7; i++) {
    const x = cx - 0.45 + r() * 0.8,
      y = cy - 0.3 + r() * 0.5,
      s = 0.1 + r() * 0.15;
    list.push([x, y, x + s, y + s * 0.8, 0, 2 + r() * 4, OLD[i % 3]]);
  }
  return renderSolid([cx - 0.55, cy - 0.35, cx + 0.55, cy + 0.35], 8, boxes(list));
}

// Distance from point p to the segment a-b, with heights in tiles (16 px each).
export function segDist(p, a, b) {
  const d = [b[0] - a[0], b[1] - a[1], (b[2] - a[2]) / 16],
    q = [p[0] - a[0], p[1] - a[1], (p[2] - a[2]) / 16];
  const t = Math.max(0, Math.min(1, (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
  return Math.hypot(q[0] - t * d[0], q[1] - t * d[1], q[2] - t * d[2]);
}

// A shear-leg crane: two leaning poles with a pulley, a back stay, a hook on its rope and a windlass at the foot.
export function renderCrane(cx, cy, H = 46) {
  const top = [cx, cy - 0.45, H],
    feet = [[cx - 0.55, cy + 0.25, 0], [cx + 0.55, cy + 0.25, 0]];
  const parts = [
    [feet[0], top, 0.06, POLE],
    [feet[1], top, 0.06, POLE],
    [top, [cx, cy + 1.2, 0], 0.025, ROPE], // back stay
    [top, [cx, cy - 0.45, 15], 0.02, ROPE], // the fall of the rope
    [[cx - 0.45, cy + 0.2, 6], [cx + 0.45, cy + 0.2, 6], 0.1, OAK], // windlass drum
    [[cx - 0.75, cy + 0.25, 1], [cx + 0.75, cy + 0.25, 1], 0.07, PLANK], // sill beams
    [[cx, cy - 0.3, 1], [cx, cy + 1.1, 1], 0.07, PLANK],
  ];
  return renderSolid([cx - 0.85, cy - 0.6, cx + 0.85, cy + 1.3], H + 3, (x, y, z) => {
    const p = [x, y, z];
    if (Math.hypot(x - top[0], y - top[1], (z - H) / 16) < 0.11) return [...IRON, 9]; // pulley
    if (Math.abs(x - cx) < 0.06 && Math.abs(y - top[1]) < 0.06 && z > 12 && z < 15) return [...IRON, 9]; // hook
    for (let k = 0; k < parts.length; k++) {
      const [a, b, rad, c] = parts[k];
      if (segDist(p, a, b) < rad) return [...shade(c, k === 4 && frac(x * 6) < 0.25 ? 0.75 : x > cx + 0.02 ? 0.82 : 1), k];
    }
    return null;
  });
}

// The hull of a rowing boat of the river, along x or along y: tarred below, a painted strake at the
// gunwale, planked, two thwarts across her for the rowers. (They and their oars are put in by life.js.)
export const ROWBOAT = { L: 0.95, B: 0.34, deck: 4 };
export function renderRowboat(along, paint) {
  const { L, B } = ROWBOAT;
  const ax = along === "x";
  const band = hex(paint);
  return renderSolid(ax ? [-L - 0.1, -B - 0.1, L + 0.1, B + 0.1] : [-B - 0.1, -L - 0.1, B + 0.1, L + 0.1], 7, (x, y, z) => {
    const u = ax ? x : y,
      v = ax ? y : x;
    const half = B * Math.sqrt(Math.max(0, 1 - (u / L) ** 2)) * (z < 1.5 ? 0.8 : 1); // narrower at the keel
    if (Math.abs(v) > half || z > 4.6) return null;
    const inside = Math.abs(v) < half - 0.07 && Math.abs(u) < L - 0.12;
    if (inside && z > 2.6) {
      if (Math.abs(u + 0.33) < 0.06 || Math.abs(u - 0.33) < 0.06) return z > 3.6 ? [...PLANK, 3] : null; // the thwarts
      return z > 3.4 ? null : [...shade(PLANK, 0.62), 2]; // her bottom boards, in the shade of her sides
    }
    if (z > 3.4) return [...band, 1]; // the painted strake
    const seam = Math.floor(z) % 2 === 0;
    return [...shade(z > 1.6 ? OAK : hex("#5a3e2c"), seam ? 0.86 : 1), 1];
  });
}

// The new embankment along the quay: a low stone parapet with a coping, x0 to x1 at the water's edge.
export function renderParapet(x0, x1) {
  const y0 = 0.02,
    y1 = 0.32;
  return renderSolid([x0, y0, x1, y1], 7, (x, y, z) => {
    if (x < x0 || x > x1 || y < y0 || y > y1 || z > 6) return null;
    if (z > 5) return [...STONE, 1]; // the coping
    const joint = frac(x * 2) < 0.06 || Math.floor(z) % 3 === 0;
    return [...shade(STONE, joint ? 0.82 : 0.94 + hash(Math.floor(x * 2), Math.floor(z / 3), 61) * 0.08), 0];
  });
}
// The house of the fire pumps: an open shed under a tiled roof, the pump cart inside, painted red, its
// leather buckets hung along the back.
export function renderPumpHouse(cx, cy) {
  const x0 = cx - 0.7,
    x1 = cx + 0.7,
    y0 = cy - 0.5,
    y1 = cy + 0.5;
  return renderSolid([x0 - 0.15, y0 - 0.15, x1 + 0.15, y1 + 0.15], 26, (x, y, z) => {
    const roofZ = 18 + 5 * (1 - Math.abs(y - cy) / 0.65);
    if (x > x0 - 0.12 && x < x1 + 0.12 && y > y0 - 0.12 && y < y1 + 0.12 && Math.abs(z - roofZ) < 0.8) return [...(frac(x * 4) < 0.12 ? TILE_D : shade(TILE_R, y < cy ? 0.86 : 1.04)), 1];
    for (const [px, py] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) if (Math.abs(x - px) < 0.06 && Math.abs(y - py) < 0.06 && z < roofZ) return [...POLE, 2];
    if (y > y1 - 0.08 && y < y1 && x > x0 && x < x1 && z < 16) return [...(z > 9 && z < 13 && frac(x * 3) < 0.4 ? hex("#6e4a33") : shade(PLANK, 0.8)), 3]; // back wall, buckets hung on it
    // the pump: a red tank on a bed between two wheels, its brass barrel and long handles
    if (Math.abs(x - cx) < 0.35 && Math.abs(y - cy) < 0.18 && z > 3 && z < 9) return [...(z > 8 ? hex("#c9a13c") : hex("#a8352e")), 4];
    for (const wx of [cx - 0.3, cx + 0.3]) if (Math.abs(x - wx) < 0.04 && Math.hypot(y - cy, (z - 3) / 16) < 0.2) return [...hex("#4a3a30"), 5];
    if (Math.abs(y - cy) < 0.03 && Math.abs(x - cx) < 0.6 && Math.abs(z - 10) < 0.6) return [...OAK, 6];
    return null;
  });
}

// The shipyard's sail and rigging loft: an open-sided timber shed under a tiled roof, new sails hung to
// air from its tie-beams, a bench of blocks and cordage beneath.
const TILE_R = hex("#b2573a"),
  TILE_D = hex("#8f4430"),
  CANVAS = hex("#ece6d6");
export function renderLoft(x0, y0, x1, y1) {
  const eave = 24,
    ridge = 33,
    my = (y0 + y1) / 2;
  return renderSolid([x0 - 0.2, y0 - 0.2, x1 + 0.2, y1 + 0.2], ridge + 2, (x, y, z) => {
    // the roof: two slopes, ridge along x, its tiles in courses
    const roofZ = eave + (ridge - eave) * (1 - Math.abs(y - my) / ((y1 - y0) / 2 + 0.2));
    if (x > x0 - 0.15 && x < x1 + 0.15 && y > y0 - 0.15 && y < y1 + 0.15 && Math.abs(z - roofZ) < 0.8) return [...(frac(x * 4) < 0.12 ? TILE_D : shade(TILE_R, y < my ? 0.86 : 1.04)), 1];
    // posts every tile and a half along the long sides, and at the corners
    for (const py of [y0, y1])
      for (let px = x0; px <= x1 + 0.01; px += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 1.5)))
        if (Math.abs(x - px) < 0.07 && Math.abs(y - py) < 0.07 && z < eave) return [...shade(POLE, x > px ? 0.8 : 1), 2];
    // tie-beams, and sails hanging from them
    if (z > eave - 2 && z < eave - 0.5 && x > x0 && x < x1 && Math.abs(frac((x - x0) / 1.5 + 0.5) - 0.5) < 0.05 && y > y0 && y < y1) return [...OAK, 3];
    for (let k = 0; k < 2; k++) {
      const sx = x0 + 1.2 + k * ((x1 - x0) / 2);
      if (Math.abs(x - sx) < 0.03 && y > my - 1 && y < my + 1 && z > 7 + k * 2 && z < eave - 2) return [...shade(CANVAS, frac(y * 3) < 0.2 ? 0.86 : 1), 4 + k];
    }
    // the bench of blocks and coiled rope
    if (y > y0 + 0.5 && y < y0 + 0.9 && x > x0 + 0.6 && x < x1 - 0.6 && z <= 5) return [...(z > 4.3 ? PLANK : shade(OAK, 0.8)), 6];
    if (Math.hypot(x - (x1 - 1), y - (y0 + 0.7)) < 0.22 && z > 5 && z < 7) return [...ROPE, 7];
    return null;
  });
}

// A market stall: four posts, a striped awning sloping towards the street, a counter and baskets of goods.
const GOODS = {
  fish: { awning: hex("#3d5a80"), items: ["#c9d6dc", "#aebfc7", "#c9d6dc"].map(hex) },
  fruit: { awning: hex("#c9a13c"), items: ["#e08a3a", "#8a4a7a", "#7a9a4a"].map(hex) },
  bread: { awning: hex("#b0443a"), items: ["#c08a45", "#e0b070", "#c08a45"].map(hex) },
  grocer: { awning: hex("#3f6b4a"), items: ["#5a2a3a", "#c9a13c", "#5a2a3a"].map(hex) },
  cloth: { awning: hex("#5b3f5a"), items: ["#b0443a", "#e6dfcc", "#3d5a80"].map(hex) },
};
// With `empty`, the baskets on the counter are bare.
// `stock`: 2 full baskets, 1 running low, 0 sold out.
export function renderStall(cx, cy, kind, stock = 2) {
  const g = GOODS[kind],
    x0 = cx - 0.55,
    x1 = cx + 0.55,
    y0 = cy - 0.35,
    y1 = cy + 0.35;
  return renderSolid([x0 - 0.1, y0 - 0.25, x1 + 0.1, y1 + 0.1], 21, (x, y, z) => {
    const awning = 15 + ((y - (y0 - 0.2)) / (y1 - y0 + 0.2)) * 4;
    if (x > x0 - 0.06 && x < x1 + 0.06 && y > y0 - 0.2 && y < y1 && Math.abs(z - awning) < 0.7)
      return [...(frac((x - x0) * 4.5) < 0.5 ? g.awning : STONE), 1];
    const ex = Math.min(Math.abs(x - x0), Math.abs(x - x1)),
      ey = Math.min(Math.abs(y - y0), Math.abs(y - y1));
    if (ex < 0.05 && ey < 0.05 && z < awning) return [...POLE, 2];
    for (let i = 0; i < 3; i++) {
      const bx = x0 + 0.2 + i * 0.35,
        by = cy - 0.08;
      if (Math.hypot(x - bx, y - by) < 0.14 && z >= 6 && z <= 9) {
        if (i >= [0, 2, 3][stock]) return z > 8.3 && Math.hypot(x - bx, y - by) < 0.1 ? null : [...shade(OAK, z > 8.3 ? 0.6 : 0.85), 10 + i];
        return z > 8.3 ? [...shade(g.items[i], frac((x + y) * 9) < 0.3 ? 0.8 : 1), 10 + i] : [...shade(OAK, 0.85), 10 + i];
      }
    }
    if (x > x0 && x < x1 && y > y0 && y < y1 && z <= 6) return [...(z > 5.4 ? OAK : x1 - x < 0.035 ? shade(PLANK, 0.8) : PLANK), 3]; // counter
    return null;
  });
}

// A stall in an arch of the north arcade: a trestle counter out in front of the opening with the trade's
// goods on it, and a short striped awning slanting down from the wall over it.
export function renderArcadeStall(cx, cy, kind, stock = 2) {
  const g = GOODS[kind],
    x0 = cx - 0.42,
    x1 = cx + 0.42,
    wallY = cy + 0.4, // the face of the arcade
    t0 = cy - 0.55,
    t1 = cy - 0.25; // the counter, between the stallholder and the queue
  return renderSolid([x0 - 0.08, t0 - 0.2, x1 + 0.08, wallY], 20, (x, y, z) => {
    // the awning: from z 17 at the wall down to 13 at its edge
    const aw = 13 + ((y - (t0 - 0.15)) / (wallY - (t0 - 0.15))) * 4;
    if (x > x0 - 0.06 && x < x1 + 0.06 && y > t0 - 0.15 && y < wallY && Math.abs(z - aw) < 0.6) {
      const edge = y < t0 - 0.05; // its scalloped front edge hangs a little lower
      return [...shade(frac((x - x0) * 5) < 0.5 ? g.awning : STONE, edge ? 0.86 : 1), 1];
    }
    if (y > t0 - 0.2 && y < t0 - 0.1 && x > x0 - 0.06 && x < x1 + 0.06 && z < aw && z > aw - 1.4 && frac((x - x0) * 5) < 0.5) return [...shade(g.awning, 0.8), 1]; // valance
    // two trestles and the board
    if (y > t0 && y < t1) {
      if (z <= 5 && z > 4.3 && x > x0 && x < x1) return [...OAK, 3];
      if (z <= 4.3 && (Math.abs(x - x0 - 0.08) < 0.05 || Math.abs(x - x1 + 0.08) < 0.05)) return [...shade(OAK, 0.8), 2];
      // the goods: three heaps, fewer as stock runs down
      for (let i = 0; i < [0, 2, 3][stock]; i++) {
        const bx = x0 + 0.16 + i * 0.26;
        if (Math.hypot(x - bx, (y - (t0 + t1) / 2) * 1.6) < 0.11 && z > 5 && z < 6.8 + (i === 1 ? 0.6 : 0)) return [...shade(g.items[i], frac((x + y) * 11) < 0.3 ? 0.82 : z > 6.2 ? 1.08 : 1), 10 + i];
      }
    }
    return null;
  });
}

// One of the two columns of the Cais das Colunas: a square plinth, a round shaft and a capital.
// A column: a plinth, a shaft and a capital. With `statue`, the monument of King Pedro IV in the Rossio
// (1870): steps, a tall pedestal, and the king in bronze on top.
const BRONZE = hex("#4f6b5a"),
  BRONZE_D = hex("#3a5144");
export function renderColumn(cx, cy, H = 46, statue = false) {
  const pre = ready.get(`column:${cx},${cy},${H},${statue}`);
  if (pre) return pre;
  const R0 = statue ? 0.6 : 0.4,
    base = statue ? 18 : 6;
  return renderSolid([cx - R0, cy - R0, cx + R0, cy + R0], H + (statue ? 16 : 2), (x, y, z) => {
    const ax = Math.abs(x - cx),
      ay = Math.abs(y - cy),
      r = Math.hypot(x - cx, y - cy);
    const lit = (c) => [...shade(c, x - cx > ay * 0.6 ? 0.8 : 1), 1];
    if (statue && z <= 3 && ax < 0.56 && ay < 0.56) return lit(frac(z / 1.5) < 0.3 ? STONE_D : STONE); // steps
    if (z <= base && ax < 0.36 && ay < 0.36) return lit(z > base - 1 || (statue && z > 4 && z < base - 3 && frac(z / 4) > 0.3) ? STONE : STONE_D); // plinth
    if (z > base && z <= H - 6 && r < 0.2) return [...shade(STONE, 0.78 + 0.22 * Math.max(0, (cx - x + (cy - y)) / 0.4 + 0.3)), 2]; // shaft
    if (z > H - 6 && z <= H && ax < 0.28 && ay < 0.28) return lit(z > H - 1 ? STONE : frac(z / 2) < 0.4 ? STONE_D : STONE); // capital
    if (!statue) return z > H && z <= H + 2 && r < 0.12 ? lit(STONE_D) : null;
    // the king, standing in his cloak, the charter in his hand
    if (z > H && z <= H + 10 && r < 0.12 - (z - H) * 0.004) return [...shade(BRONZE, x - cx > 0 ? 0.8 : 1), 3];
    if (z > H + 10 && z <= H + 13 && r < 0.07) return [...shade(BRONZE_D, x - cx > 0 ? 0.8 : 1), 3];
    if (z > H + 6 && z <= H + 7.5 && ax < 0.03 && y - cy > -0.2 && y - cy < 0) return [...BRONZE_D, 3]; // the arm held out
    return null;
  });
}

// The covered market of 1882: cream walls, tall iron-framed windows, a glazed roof with a lantern.
const CREAMW = hex("#e8dcc0"),
  IRONG = hex("#3f5a52"),
  GLASSR = hex("#9fc4c8");
// Sprites drawn ahead of time by a worker, by what they were asked for: a call that finds its sprite
// here costs nothing.
const ready = new Map();
export function adoptSolid(key, s) {
  ready.set(key, s);
}
export function renderMarketHall(x0, y0, x1, y1) {
  const pre = ready.get(`hall:${x0},${y0},${x1},${y1}`);
  if (pre) return pre;
  const H = 26,
    R = 16; // roof rise
  const cy = (y0 + y1) / 2,
    hw = (y1 - y0) / 2;
  return renderSolid([x0, y0, x1, y1], H + R + 8, (x, y, z) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return null;
    const roofZ = H + R * (1 - Math.abs(y - cy) / hw);
    const edge = Math.min(x - x0, x1 - x, y - y0, y1 - y);
    if (z <= H) {
      if (edge > 0.06) return null; // hollow inside: the walls are what the eye meets
      const u = y - y0 < 0.06 ? x : y;
      const bay = frac(u / 1.2);
      if (z < 3) return [...STONE_D, 1];
      if (z > 5 && z < H - 3 && bay > 0.18 && bay < 0.82) {
        if (frac(u * 2.5) < 0.12 || frac(z / 5) < 0.1) return [...IRONG, 2];
        return [...(z > H - 8 ? shade(GLASSR, 1.1) : GLASS), 2];
      }
      return [...(x1 - x < 0.06 ? shade(CREAMW, 0.8) : CREAMW), 1];
    }
    if (z <= roofZ) {
      const lantern = Math.abs(y - cy) < 0.5 && z > H + R - 4;
      const pane = frac(x * 2) < 0.1 || frac((z - H) / 4) < 0.15;
      return [...(lantern ? shade(CREAMW, 0.9) : pane ? IRONG : shade(GLASSR, y > cy ? 0.82 : 1.05)), 3];
    }
    if (Math.abs(y - cy) < 0.45 && z <= H + R + 6 && frac(x * 1.5) > 0.2) return [...IRONG, 4]; // the lantern on the ridge
    return null;
  }, { receives: true });
}

// A supermarket of the 1970s: a long low box, glass front, a coloured fascia and a flat roof.
export function renderSupermarket(x0, y0, x1, y1, fascia = hex("#c4553f")) {
  const H = 20;
  return renderSolid([x0, y0, x1, y1], H + 2, (x, y, z) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return null;
    const south = y - y0 < 0.06,
      east = x1 - x < 0.06;
    if (z > H - 1) return [...hex("#b9b4aa"), 1];
    if (!south && !east && z < H - 1) return null;
    if (z > H - 6) return [...(east ? shade(fascia, 0.8) : fascia), 2];
    if (south && z > 2 && z < H - 7) return [...(frac(x / 1.4) < 0.08 ? hex("#2c2a31") : z > H - 10 ? GLASS_HI : GLASS), 3];
    return [...(east ? shade(hex("#e9e4d6"), 0.8) : hex("#e9e4d6")), 4];
  });
}

// A café table under a parasol, for the terraces of the last decades.
export function renderCafeTable(cx, cy, col = hex("#b0443a")) {
  return renderSolid([cx - 0.5, cy - 0.5, cx + 0.5, cy + 0.5], 20, (x, y, z) => {
    const r = Math.hypot(x - cx, y - cy);
    if (z > 15 && z < 18 - r * 4 && r < 0.48) return [...shade(frac(Math.atan2(y - cy, x - cx) * 1.3) < 0.5 ? col : hex("#efe9da"), x > cx ? 0.85 : 1), 1];
    if (r < 0.04 && z <= 16) return [...hex("#2c2a31"), 2];
    if (r < 0.22 && z > 5 && z <= 6) return [...hex("#e9e4d6"), 3];
    if (r < 0.03 && z <= 5) return [...hex("#2c2a31"), 2];
    for (const [ox, oy] of [[0.32, 0], [-0.32, 0]]) if (Math.hypot(x - cx - ox, y - cy - oy) < 0.1 && z <= 4) return [...hex("#6e4a33"), 4];
    return null;
  });
}

// Trees, drawn once at the origin and placed anywhere. A stone pine: a short bare trunk, leaning a little,
// under a broad flat crown. An orange tree: a short trunk under a small round crown, with its oranges. A
// cypress: a narrow dark spire. A street tree: a short trunk under a round crown, green, or for the
// jacarandas violet when they flower in May and June.
const BARK = hex("#6e4a33");
const CROWNS = {
  pine: [hex("#3f5a2c"), hex("#2f4523"), hex("#566f35")],
  green: [hex("#4f6b33"), hex("#3f5a2c"), hex("#6f8a3e")],
  green2: [hex("#5b7a3a"), hex("#466330"), hex("#7c9a48")],
  violet: [hex("#8a6bb0"), hex("#6f5594"), hex("#a68ccb")],
  orange: [hex("#4f7a3a"), hex("#3f6a30"), hex("#6a9548")],
  cypress: [hex("#35523a"), hex("#274230"), hex("#4b6c46")],
};
const ORANGE = hex("#e08a2c");
// (the crown's radius in tiles, the trunk's height and radius, the crown's centre and half-height in pixels)
const SHAPES = {
  pine: { R: 0.8, trunk: 14, tr: 0.07, cz: 21, vr: 5 }, // (a trunk of 16 px at most: it is a crown on a stub, not a lollipop)
  orange: { R: 0.27, trunk: 6, tr: 0.05, cz: 12, vr: 6 }, // (a crown 12 px across)
  cypress: { R: 0.2, trunk: 3, tr: 0.05, cz: 18, vr: 15 },
  street: { R: 0.55, trunk: 10, tr: 0.06, cz: 19, vr: 9 },
};
export function renderTree(kind, variant = 0) {
  const { R, trunk, tr, cz, vr } = SHAPES[kind] || SHAPES.street;
  const lean = kind === "pine" ? (variant - 1) * 0.12 : 0;
  const leaves = CROWNS[kind] || CROWNS.green;
  return renderSolid([-R - 0.1, -R - 0.1, R + 0.1, R + 0.1], cz + vr + 2, (x, y, z) => {
    const tx = lean * (z / cz);
    if (z <= trunk + 2 && Math.hypot(x - tx, y) < tr) return [...shade(BARK, x - tx > 0 ? 0.8 : 1), 1];
    const k = (z - cz) / vr;
    if (Math.abs(k) > 1) return null;
    const a = Math.atan2(y, x - lean);
    // a cypress narrows to its tip; the others are round
    const body = kind === "cypress" ? Math.pow(Math.max(0, (1 - k) / 2), 0.7) : Math.sqrt(1 - k * k);
    const edge = R * body * (0.82 + 0.18 * noise(a * 2 + variant * 3, z * 0.3, 70));
    if (Math.hypot(x - lean, y) > edge) return null;
    const n = hash(Math.floor((x + 2) * 9), Math.floor((y + 2) * 9) + Math.floor(z / 2.5) * 31, 71 + variant);
    if (kind === "orange" && n > 0.93) return [...ORANGE, 2];
    const lit = k > 0.35 || x - lean < -0.15 ? 2 : n < 0.45 ? 0 : 1; // the top and the sunny side are lighter
    return [...leaves[lit === 2 ? (n < 0.6 ? 2 : 0) : lit], 2];
  });
}

// ---- the Arsenal through the eras (ribeira.js) ----
// A workshop of the Arsenal: walls of red brick under a slate roof with its ridge along y, tall windows in
// round arches, a great door on the river side, square chimneys of brick (`stacks`: where, as fractions of
// the rect, and how tall), and a louvred lantern along the ridge (`lantern`) to let the heat out.
const BRICK = hex("#a8553f"),
  MORTAR = hex("#c9b29a"),
  SLATE = hex("#5a5f66"),
  SOOT = hex("#3a302c"),
  GLASS_D = hex("#2f3a40"),
  DOOR = hex("#3a2a20");
export function renderWorkshop([x0, y0, x1, y1], { wall = 40, stacks = [[0.85, 0.8, 120]], brick = BRICK, lantern = false } = {}) {
  const xm = (x0 + x1) / 2,
    hw = (x1 - x0) / 2,
    ridge = wall + 22;
  const zmax = Math.max(ridge + 8, ...stacks.map((q) => q[2])) + 2;
  return renderSolid([x0 - 0.3, y0 - 0.3, x1 + 0.3, y1 + 0.3], zmax, (x, y, z) => {
    for (const [fx, fy, H] of stacks) {
      const sx = x0 + fx * (x1 - x0),
        sy = y0 + fy * (y1 - y0);
      if (Math.abs(x - sx) < 0.42 && Math.abs(y - sy) < 0.42 && z < H) return [...(z > H - 5 ? SOOT : frac(z / 3) < 0.2 ? MORTAR : brick), 3];
    }
    if (lantern && Math.abs(x - xm) < 0.55 && y > y0 + 1 && y < y1 - 1 && z > ridge - 1 && z < ridge + 7) return [...(z > ridge + 5 ? SLATE : frac(z / 2) < 0.5 ? SOOT : shade(SLATE, 1.1)), 4];
    const roofZ = wall + 22 * (1 - Math.abs(x - xm) / (hw + 0.25));
    if (z > wall && z <= roofZ && x > x0 - 0.25 && x < x1 + 0.25 && y > y0 - 0.12 && y < y1 + 0.12) {
      // the slates, and the gable ends in brick
      if ((y < y0 + 0.1 || y > y1 - 0.1) && z < roofZ - 1) return [...brick, 2];
      return [...(frac(x * 3) < 0.15 ? shade(SLATE, 0.8) : SLATE), 1];
    }
    if (x < x0 || x > x1 || y < y0 || y > y1 || z > wall) return null;
    // which face this is, and how far along it
    const onX = Math.min(x - x0, x1 - x) < Math.min(y - y0, y1 - y),
      u = onX ? y - y0 : x - x0;
    if (!onX && y < y0 + 0.2 && Math.abs(x - xm) < 1 && z < 24) return [...(Math.abs(x - xm) < 0.05 ? shade(DOOR, 0.7) : DOOR), 5]; // the great door
    const fu = frac(u / 1.6);
    const arch = z > 12 && z < 28 + 4 * Math.sqrt(Math.max(0, 1 - ((fu - 0.5) / 0.22) ** 2)) && fu > 0.28 && fu < 0.72;
    if (arch) return [...(frac(z / 5) < 0.12 || Math.abs(fu - 0.5) < 0.03 ? MORTAR : GLASS_D), 6];
    return [...(frac(z / 3) < 0.18 ? MORTAR : brick), 2];
  });
}
// A steam crane on rails: a black cab with its boiler's stack, and a lattice jib leaning out towards the
// river (south, -y), its hook hanging.
const CAB = hex("#2f3a34"),
  JIB = hex("#55606a");
export function renderSteamCrane(cx, cy) {
  const foot = [cx, cy - 0.5, 18],
    head = [cx, cy - 3.2, 66];
  return renderSolid([cx - 1, cy - 3.6, cx + 1, cy + 1.2], 72, (x, y, z) => {
    if (Math.abs(y - cy) < 1.1 && (Math.abs(x - cx - 0.55) < 0.06 || Math.abs(x - cx + 0.55) < 0.06) && z < 1.2) return [...IRON, 1]; // the rails
    if (Math.abs(x - cx) < 0.6 && Math.abs(y - cy) < 0.6 && z > 1 && z < 4) return [...shade(IRON, 0.8), 2]; // the carriage
    if (Math.hypot(x - cx, y - (cy + 0.35)) < 0.18 && z > 4 && z < 30) return [...(z > 27 ? SOOT : FUNNEL), 3]; // the boiler's stack
    if (Math.abs(x - cx) < 0.55 && Math.abs(y - cy) < 0.55 && z >= 4 && z < 20) return [...(z > 17 ? shade(CAB, 0.8) : z > 10 && z < 14 && frac((x - cx) * 3) < 0.5 ? GLASS_D : CAB), 4];
    const p = [x, y, z];
    if (segDist(p, foot, head) < 0.13) return [...(frac(z / 6) < 0.3 ? shade(JIB, 0.75) : JIB), 5];
    if (Math.abs(x - head[0]) < 0.03 && Math.abs(y - head[1]) < 0.03 && z > 30 && z < head[2]) return [...ROPE, 6];
    if (Math.abs(x - head[0]) < 0.1 && Math.abs(y - head[1]) < 0.1 && z > 27 && z <= 30) return [...IRON, 7];
    return null;
  });
}
// One side of the electric gantry over a slipway: three steel legs at x along the slip, the girder along
// their heads; the far side (`bridge`) carries the travelling bridge across the slip and its trolley.
const GIRDER = hex("#6b7f91");
export function renderGantrySide(x, y0, y1, H = 84, bridge = null) {
  const legs = [y0 + 0.4, (y0 + y1) / 2, y1 - 0.4];
  const [bx0, bx1] = bridge || [x, x];
  const ym = (y0 + y1) / 2 - 2;
  return renderSolid([Math.min(x, bx0) - 0.4, y0 - 0.2, Math.max(x, bx1) + 0.4, y1 + 0.2], H + 14, (px, py, z) => {
    const lattice = (v) => (frac(v * 2.5) < 0.22 ? shade(GIRDER, 0.75) : GIRDER);
    for (const ly of legs) if (Math.abs(px - x) < 0.18 && Math.abs(py - ly) < 0.18 && z < H) return [...lattice(z / 16 + py), 1];
    if (Math.abs(px - x) < 0.2 && py > y0 && py < y1 && z > H - 7 && z < H) return [...lattice(py + z / 16), 2]; // the girder
    if (bridge) {
      if (Math.abs(py - ym) < 0.25 && px > bx0 && px < bx1 && z > H && z < H + 5) return [...lattice(px), 3]; // the bridge across
      if (Math.abs(px - (bx0 + bx1) / 2) < 0.45 && Math.abs(py - ym) < 0.4 && z >= H + 5 && z < H + 11) return [...hex("#c9a13c"), 4]; // its trolley
      if (Math.abs(px - (bx0 + bx1) / 2) < 0.03 && Math.abs(py - ym) < 0.03 && z > H - 30 && z < H) return [...ROPE, 5]; // and its hook
    }
    return null;
  });
}

// ---- the river's ships through the years (ribeira.js) ----
// Each modelled along u (her bow towards +u) and v (across), above her waterline (z = 0), and drawn heading
// one of four ways: e (+x), w (-x), s (+y), n (-y). L her length and B her half-breadth in tiles, F her
// freeboard in pixels; her hull's colour and the band along its top.
export const VESSEL = {
  paddle: { L: 7, B: 0.7, F: 6, hull: BLACK, band: WHITE, deck: DECK, tall: 48 },
  steamer: { L: 9, B: 0.85, F: 8, hull: BLACK, band: hex("#b8b0a0"), deck: DECK, tall: 42 },
  warship: { L: 9.5, B: 0.85, F: 7, hull: GREY_HULL, band: GREY_HULL, deck: STEEL_DECK, tall: 52 },
  cacilheiro: { L: 4.6, B: 0.8, F: 5, hull: hex("#2f4f5a"), band: WHITE, deck: STEEL_DECK, tall: 26 },
  tug: { L: 3.2, B: 0.6, F: 5, hull: BLACK, band: hex("#a8352e"), deck: STEEL_DECK, tall: 24 },
  cargo: { L: 11, B: 1, F: 9, hull: hex("#7a2e24"), band: BLACK, deck: STEEL_DECK, tall: 40 },
  container: { L: 15, B: 1.25, F: 9, hull: hex("#2a4f7a"), band: WHITE, deck: STEEL_DECK, tall: 36 },
  ferry: { L: 5, B: 0.9, F: 5, hull: WHITE, band: hex("#d9772b"), deck: WHITE, tall: 22 },
  cruise: { L: 20, B: 1.6, F: 10, hull: WHITE, band: hex("#2a4f9a"), deck: WHITE, tall: 64 },
};
// her funnels: where along her, from how high, how tall; and what colour, its top's
const FUNNELS = {
  paddle: [[0.1, 6, 32, FUNNEL, FUNNEL_BAND]],
  steamer: [[0, 16, 22, FUNNEL, FUNNEL_BAND]],
  warship: [[0.6, 13, 20, GREY, FUNNEL], [-0.6, 13, 20, GREY, FUNNEL]],
  cacilheiro: [[-0.4, 14, 8, hex("#d9b23a"), FUNNEL]],
  tug: [[0, 11, 9, FUNNEL, FUNNEL_BAND]],
  cargo: [[-3.2, 21, 14, FUNNEL, hex("#d9b23a")]],
  container: [[-6.9, 23, 12, WHITE, FUNNEL]],
  cruise: [[-6, 42, 16, hex("#2a4f9a"), FUNNEL]],
};
// where a ship smokes from, heading `dir`: [dx, dy, z] from her middle on the water (her first funnel's top)
export function funnelTop(kind, dir) {
  const f = FUNNELS[kind]?.[0];
  if (!f) return null;
  const [at, z0, H] = f;
  return [dir === "e" ? at : dir === "w" ? -at : 0, dir === "s" ? at : dir === "n" ? -at : 0, z0 + H];
}
const BOX_COLS = ["#b0443a", "#2a4f9a", "#d9b23a", "#4f7a3a", "#e6e2d6", "#7a2e24"].map(hex);
export function renderVessel(kind, dir) {
  const V = VESSEL[kind],
    { L, B, F } = V;
  const half = (u) => (u > L / 2 - 1.5 * B ? B * Math.max(0, (L / 2 - u) / (1.5 * B)) ** 0.6 : u < -L / 2 + 0.5 ? B * (0.8 + 0.2 * ((u + L / 2) / 0.5)) : B);
  const box = (u, v, z, u0, u1, w, z0, z1) => u > u0 && u < u1 && Math.abs(v) < w && z >= z0 && z < z1;
  const win = (u, z, z0, z1) => z >= z0 && z < z1 && frac(u * 2.5) < 0.5;
  const pole = (u, v, z, at, H) => Math.abs(u - at) < 0.05 && Math.abs(v) < 0.05 && z >= F && z < F + H;
  function model(u, v, z) {
    const a = Math.abs(v);
    for (const [at, z0, H, col, top] of FUNNELS[kind] || []) if (Math.hypot(u - at, v) < 0.32 && z >= z0 && z < z0 + H) return [...(z > z0 + H - 3 ? top : col), 4];
    switch (kind) {
      case "paddle":
        if (Math.hypot(u, (z - F) / 10) < 1 && a > B - 0.1 && a < B + 0.4 && z >= F - 3) return [...BLACK, 3]; // the paddle boxes
        if (pole(u, v, z, 2.4, 40) || pole(u, v, z, -2.2, 36)) return [...POLE, 5];
        if (box(u, v, z, -1.6, -0.6, 0.45, F, F + 6)) return [...(win(u, z, F + 2, F + 4) ? WINDOW : WHITE), 6];
        break;
      case "steamer":
        if (box(u, v, z, -1.4, 1.6, B * 0.75, F, F + 9)) return [...(win(u, z, F + 4, F + 6) ? WINDOW : WHITE), 6];
        if (pole(u, v, z, 3.2, 34) || pole(u, v, z, -3, 30)) return [...POLE, 5];
        break;
      case "warship":
        if (box(u, v, z, 1, 2, B * 0.7, F, F + 12)) return [...(win(u, z, F + 9, F + 11) ? WINDOW : GREY), 6]; // the bridge
        for (const at of [3, -3]) if (Math.hypot(u - at, v) < 0.45 && z >= F && z < F + 5) return [...GREY, 7]; // the turrets
        if (a < 0.06 && z >= F + 2 && z < F + 3.5 && ((u > 3 && u < 4.4) || (u < -3 && u > -4.4))) return [...FUNNEL, 8]; // their guns
        if (pole(u, v, z, 1.5, 42)) return [...POLE, 5];
        if (box(u, v, z, -2, 1, B * 0.6, F, F + 5)) return [...GREY, 9];
        break;
      case "cacilheiro":
        if (box(u, v, z, 0.2, 1.2, B * 0.6, F + 9, F + 13)) return [...(win(u, z, F + 10, F + 12) ? WINDOW : WHITE), 9]; // the wheelhouse
        if (box(u, v, z, -1.8, 1.6, B * 0.85, F, F + 9)) return [...(win(u, z, F + 3, F + 6) ? WINDOW : WHITE), 6];
        break;
      case "tug":
        if (box(u, v, z, -0.2, 0.9, B * 0.7, F, F + 9)) return [...(win(u, z, F + 6, F + 8) ? WINDOW : hex("#a8352e")), 6];
        break;
      case "cargo":
        if (box(u, v, z, -4.6, -2.4, B * 0.85, F, F + 14)) return [...(win(u, z, F + 9, F + 11) || win(u, z, F + 4, F + 6) ? WINDOW : WHITE), 6];
        if (pole(u, v, z, 3, 28) || pole(u, v, z, 0, 26)) return [...POLE, 5];
        if (box(u, v, z, 0.6, 4.4, B * 0.7, F, F + 3)) return [...hex("#4b5a52"), 7]; // the hatches
        break;
      case "container":
        if (box(u, v, z, -6.4, -5, B * 0.9, F, F + 24)) return [...(win(u, z, F + 20, F + 22) ? WINDOW : WHITE), 6];
        if (u > -4.5 && u < 6.2 && a < B * 0.85 && z >= F && z < F + 16) {
          // the containers, stacked three high, each its own colour
          if (frac(u * 1.4) < 0.08) return [...BLACK, 7];
          return [...BOX_COLS[Math.floor(hash(Math.floor(u * 1.4), Math.floor((z - F) / 5.4), v > 0 ? 1 : 2) * BOX_COLS.length)], 8];
        }
        break;
      case "ferry":
        if (box(u, v, z, -0.4, 0.8, B * 0.6, F + 8, F + 12)) return [...GLASS, 9];
        if (box(u, v, z, -1.8, 1.8, B * 0.85, F, F + 8)) return [...(win(u, z, F + 2, F + 6) ? GLASS : WHITE), 6];
        break;
      case "cruise":
        // decks stepping back, a row of windows along each
        for (let k = 0; k < 4; k++) {
          const z0 = F + k * 8;
          if (u > -L / 2 + 1.2 + k * 0.8 && u < L / 2 - 2.5 - k * 1.2 && a < B - 0.1 - 0.15 * k && z >= z0 && z < z0 + 8) return [...(z - z0 > 3 && z - z0 < 6 && frac(u * 3) < 0.6 ? GLASS : WHITE), 6 + k];
        }
        break;
    }
    if (z > F || Math.abs(u) > L / 2 || a > half(u)) return null;
    if (z > F - 0.8 && a < half(u) - 0.1) return [...V.deck, 2];
    return [...(z > F - 2 ? V.band : V.hull), 1];
  }
  const along = dir === "e" || dir === "w",
    ex = (along ? L / 2 : V.B) + 0.6,
    ey = (along ? V.B : L / 2) + 0.6;
  const map = { e: (x, y) => [x, y], w: (x, y) => [-x, -y], s: (x, y) => [y, -x], n: (x, y) => [-y, x] }[dir];
  return renderSolid([-ex, -ey, ex, ey], V.tall, (x, y, z) => model(...map(x, y), z));
}
