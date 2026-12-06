// The world past the edge of the map: the river going on, and a far city in haze climbing to a skyline, with the Castelo,
// the Carmo and the Sé on their hills. One bitmap, made once in a worker and drawn before the ground, never picked.
//
// Where the three stand. The map's y runs up the Rua Augusta, which in Lisbon runs twenty degrees west of north, so a
// bearing from the Terreiro has two readings: by the compass the castle is 20 degrees east of north, the Sé 52 and the
// Carmo 37 west; by the map's grid 40, 72 and 17. Each is put within that span, and much nearer than it truly is, or it
// would be out of every frame. The camera looks north-west: north-west is up the screen, north-
// east to the right, south-east down. So the Carmo is up near the top corner, the castle to the right, and the Sé below
// it. Past the east edge the far city lies nearer the eye than the map does.
import { TW, TH, hash, noise, rng, hex, mix, shade, BAYER } from "./iso.js";
import { W, WATER_Z } from "./world.js";
import { skyTint } from "./time.js";

export const HAZE = "#c7cfc9"; // the air: the canvas is cleared to it, and everything far goes towards it
export const FAR_WATER = "#2f5f73"; // the river's deepest tone (WATER_TONES)
export const FAR_RIM = "#6f9fa3"; // and its palest, along the far shore
const AIR = hex(HAZE);
const between = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));
const css = (c) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;

// ---- the river, going on ----
const WEST_END = -4, // the beach, where it leaves the map
  EAST_END = 0; // the quay
// The far shore: y at a given x. Straight on to the west, and to the east it turns north, as the Tagus opens out past Alfama.
export function farShore(x) {
  if (x <= W.x0) return WEST_END + 0.05 * (x - W.x0) + (noise(x * 0.05, 3, 71) - 0.5) * 7 * between(0, 24, W.x0 - x);
  if (x >= W.x1) return EAST_END + 0.14 * (x - W.x1) + (noise(x * 0.05, 9, 71) - 0.5) * 7 * between(0, 24, x - W.x1);
  return WEST_END + ((EAST_END - WEST_END) * (x - W.x0)) / (W.x1 - W.x0);
}
const inMap = (x, y) => x >= W.x0 && x < W.x1 && y >= W.y0 && y < W.y1;
// Is this point the river beyond the map? (The map's own is the map's.)
export const beyondRiver = (x, y) => !inMap(x, y) && y < farShore(x);

// The river's shape as two paths on the plane of the water, in tiles. All the way out, so at the camera's limits, whatever
// the size of the window, there is no end to it. It goes round the map: drawn after the map's own water and its light, it
// overlaps that by a cell, for the picture of the map's light has a soft edge, which would show as a line along the map's
// end. (Where it overlaps, the two waters are the same.)
const FAR = 3000,
  OVERLAP = 0.25;
export function riverPaths() {
  const line = (off) => {
    const p = new Path2D(),
      west = W.x0 + OVERLAP,
      east = W.x1 - OVERLAP;
    p.moveTo(-FAR, -FAR);
    p.lineTo(-FAR, farShore(-FAR) + off);
    for (let x = -600; x <= W.x0; x += 4) p.lineTo(x, farShore(x) + off);
    p.lineTo(west, WEST_END + off);
    p.lineTo(west, W.y0 + OVERLAP);
    p.lineTo(east, W.y0 + OVERLAP);
    p.lineTo(east, EAST_END + off);
    for (let x = W.x1; x <= 800; x += 4) p.lineTo(x, farShore(x) + off);
    p.lineTo(FAR, farShore(FAR) + off);
    p.lineTo(FAR, -FAR);
    p.closePath();
    return p;
  };
  return { rim: line(0), deep: line(-0.35) };
}

// ---- the lie of the land ----
const CASTELO = { name: "castelo", x: 108, y: 98, rise: 196 },
  CARMO = { name: "carmo", x: 44, y: 98, rise: 118 },
  SE = { name: "se", x: 165, y: 50, rise: 108 };
// How far past the map's land a point lies, in tiles.
const past = (x, y) => Math.hypot(Math.max(W.x0 - x, x - W.x1, 0), Math.max(y - W.y1, 0));
// The hills, as heights in pixels: the two the city's history is on, and those between and behind them.
const HILLS = [
  { x: CASTELO.x, y: CASTELO.y, h: 84, r: 13 },
  { x: CARMO.x, y: CARMO.y, h: 46, r: 10 },
  { x: SE.x, y: SE.y, h: 14, r: 12 },
  { x: 76, y: 116, h: 22, r: 14 }, // the Rossio's far side
  { x: 8, y: 130, h: 40, r: 22 }, // São Pedro de Alcântara
  { x: 150, y: 124, h: 52, r: 22 }, // Graça
  { x: 215, y: 70, h: 26, r: 22 }, // Santa Apolónia's hill
  { x: -52, y: 45, h: 36, r: 20 }, // Santa Catarina
];
const RISE_BACK = 150, // how high the land gets to the north and the west, behind the map: fast at first, up to the skyline
  RISE_BACK_OVER = 28,
  RISE_EAST = 34; // and to the east, in front of it: rising fast there it would stand in front of the map
// The land's height at a point of it, in pixels: rising away from the map, level at the shore.
export function landHeight(x, y) {
  const back = Math.hypot(Math.max(y - W.y1, 0), Math.max(W.x0 - x, 0)),
    east = Math.max(x - W.x1, 0);
  let z = RISE_BACK * (1 - Math.exp(-back / RISE_BACK_OVER)) + RISE_EAST * (1 - Math.exp(-east / 40));
  const ramp = between(0, 12, past(x, y));
  for (const c of HILLS) z += c.h * Math.exp(-((x - c.x) ** 2 + (y - c.y) ** 2) / (2 * c.r * c.r)) * ramp;
  return z * between(0, 12, y - farShore(x));
}
// How much rock and scrub shows through, on the castle's hill and the Carmo's.
const hillside = (x, y) => Math.max(Math.exp(-((x - CASTELO.x) ** 2 + (y - CASTELO.y) ** 2) / (2 * 10 * 10)), 0.75 * Math.exp(-((x - CARMO.x) ** 2 + (y - CARMO.y) ** 2) / (2 * 8 * 8)));

// The skyline, as a height on the screen at a given screen x. It comes down past the Carmo and past the castle so that each
// stands above it, against the air, and rises again behind the castle to Graça, which is higher than it. So it is no
// copy of the map's north edge. Far to the west the land is a strip between the river and it.
const CREST = [
  [-1200, -860],
  [300, -900],
  [1400, -910],
  [1900, -700],
  [2272, -478],
  [2700, -420],
  [3010, -190],
  [3296, -46],
  [3700, -100],
  [4300, -250],
  [5300, -190],
  [6600, 40],
];
function crestLine(sx) {
  if (sx < CREST[0][0]) return sx / 2 - 260;
  let i = 1;
  while (i < CREST.length - 1 && CREST[i][0] < sx) i++;
  const [a, b] = [CREST[i - 1], CREST[i]],
    k = between(a[0], b[0], sx);
  return a[1] + (b[1] - a[1]) * k * k * (3 - 2 * k);
}
export function crest(sx) {
  if (sx < CREST[0][0]) return crestLine(sx);
  // (the wander dies away at the two landmarks, for the skyline to be where they want it)
  const calm = Math.min(between(0, 240, Math.abs(sx - TW * (CARMO.x + CARMO.y))), between(0, 240, Math.abs(sx - TW * (CASTELO.x + CASTELO.y))));
  return crestLine(sx) + ((noise(sx * 0.004, 2, 72) - 0.5) * 110 + (noise(sx * 0.017, 5, 72) - 0.5) * 34) * calm;
}

// How far off a point of the land seems, from 0 at the map to 1 at the furthest: by its distance, and always as it nears
// the skyline, which is the furthest thing there is. Houses shrink with it, and go into the air.
const SMALL_AT = 74, // so many tiles from the map, or
  CREST_NEAR = 300; // so many pixels below the skyline: there it begins
const screenAt = (x, y) => [TW * (x + y), TH * (x - y) - landHeight(x, y)];
function farness(x, y) {
  const [sx, sy] = screenAt(x, y);
  return Math.max(between(0, SMALL_AT, past(x, y)), 1 - between(0, CREST_NEAR, sy - crest(sx)));
}
const FADE_AT = 66,
  GONE_AT = 104;
const CREST_FADE = 420, // over how many pixels below the skyline it goes into the air
  CREST_MOST = 0.74,
  NEAR_AIR = 0.32, // what the nearest of it has: a far thing is never as clear as the city
  EAST_AIR = 0.25; // past the east edge it lies nearer the eye than the map: less air, and its shade sides dark, so it reads as near and real
function airOver(x, y, sy) {
  const byDist = between(FADE_AT, GONE_AT, past(x, y));
  const byCrest = CREST_MOST * (1 - between(0, CREST_FADE, sy - crest(TW * (x + y))));
  const least = x > W.x1 && y < W.y1 ? EAST_AIR : NEAR_AIR;
  // (the two hills stand out of it: else a landmark near the skyline floats, with nothing under it)
  return Math.max(least, Math.max(byDist, byCrest) * (1 - 0.85 * hillside(x, y)));
}

// ---- the plain houses ----
const TIERS = [
  { clay: "#b8876f", wall: "#b5ab98", to: 0.34 },
  { clay: "#b7a08e", wall: "#b9b4a6", to: 0.67 },
  { clay: "#b9b5a8", wall: "#bfc0b5", to: 2 },
];
// A house's side, in tiles, by how far off it seems: well under the map's own, and a third of that at the furthest.
const HOUSE_NEAR = 2.5,
  HOUSE_FAR = 0.85;
const houseSide = (far) => HOUSE_NEAR + (HOUSE_FAR - HOUSE_NEAR) * far;
// Some variety of roofs and walls, more of one or another by the quarter.
const ROOFS = ["#a8715c", "#c49a80", "#a3907f", "#b98064"].map(hex),
  WALLS = ["#c4b9a2", "#b9ab9b", "#c7ba9f"].map(hex);
const REACH = { x0: -125, x1: 290, y0: -30, y1: 240 };
export const BACKDROP = { x0: -2100, y0: -1200, scale: 3, w: Math.ceil((6500 + 2100) / 3), h: Math.ceil((2400 + 1200) / 3) };

const LANDMARKS = [CASTELO, CARMO, SE];
// (The two on hills keep their hilltops clear of houses. The Sé stands among them, with only its own ground: a wider clearing
// reads as a stain round it.)
const CLEAR = { castelo: 13, carmo: 9.5 };
const clearOf = (x, y) => Math.hypot(x - CASTELO.x, y - CASTELO.y) > CLEAR.castelo && Math.hypot(x - CARMO.x, y - CARMO.y) > CLEAR.carmo && (Math.abs(x - SE.x - 0.5) > 7 || Math.abs(y - SE.y) > 5.2);
const FRONT = 2.9; // how deep the row of low houses along the map's edges is: the rest keeps behind it

const LIT_MOST = 0.3,
  LIT_LEAST = 0.3; // (of that, in the darkest quarters)
// Puts a house down, if it may stand there. `front`: of the row along the map's edge.
function addHouse(out, r, x0, y0, x1, y1, eave, cap, front) {
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2,
    dist = past(cx, cy);
  if (x1 > W.x0 - 0.2 && x0 < W.x1 + 0.2 && y1 > W.y0 - 0.2 && y0 < W.y1 + 0.2) return; // the map's own
  if (!front && x1 > W.x0 - FRONT && x0 < W.x1 + FRONT + 0.6 && y0 < W.y1 + FRONT) return; // the row along its edge
  if (dist > GONE_AT || y0 < farShore(x0) + 1.5 || y0 < farShore(x1) + 1.5 || !clearOf(cx, cy)) return;
  const z = landHeight(cx, cy);
  // the line of its back on the screen is what goes against the skyline
  if (TH * (x0 - y1) - z < crest(TW * (x0 + y1))) return;
  // in front of the map: no roof reaches back over its edge
  if (y0 < W.y1 && x1 > W.x1 && x0 < W.x1 + (z + eave + cap) / 16) return;
  // no house stands over a landmark
  if (LANDMARKS.some((l) => Math.hypot(cx - l.x, cy - l.y) < 30 && z + eave + cap >= l.rise)) return;
  const far = farness(cx, cy),
    tier = far < TIERS[0].to ? 0 : far < TIERS[1].to ? 1 : 2,
    q = noise(cx * 0.05, cy * 0.05, 93);
  out.tiers[tier].boxes.push({ x0, y0, x1, y1, z, eave, cap, far, air: airOver(cx, cy, TH * (cx - cy) - z), tone: r(), roof: Math.min(3, Math.floor((q * 2.6 + r() * 1.4) % 4)), wall: Math.floor(r() * 3) });
  // windows lit at night, many in some quarters and few in others. Past the east edge the far city lies in front of the map,
  // below it on the screen: there they may come close. Behind it, to the north and the west, only where the map's own
  // houses cannot stand in front of them.
  const t = (x1 - x0) * 0.4,
    lx = Math.round(TW * (x1 + y0 + t)),
    ly = Math.round(TH * (x1 - y0 - t) - z - eave * 0.55),
    near = x0 > W.x1 && y1 < W.y1 ? dist > 3 : dist > 4 && behindMap(lx, ly);
  if (near && dist < 70 && r() < LIT_MOST * Math.max(LIT_LEAST, between(0.38, 0.72, noise(cx * 0.045, cy * 0.045, 95)))) out.lights.push([lx, ly]);
}
// Is a point of the screen clear above the map's two back edges, the west one and the north one, by more than the map's
// tallest houses stand over them?
const OVER_EDGE = 80;
function behindMap(sx, sy) {
  const top = sx < TW * W.y1 ? -sx / 2 : sx / 2 - TW * W.y1;
  return sx < TW * W.y0 || sx > TW * (W.x1 + W.y1) || sy < top - OVER_EDGE;
}
function addTree(out, r, x, y, far) {
  const z = landHeight(x, y);
  if (TH * (x - y) - z < crest(TW * (x + y)) || !clearOf(x, y)) return;
  out.trees.push({ x, y, z, size: houseSide(far) * (0.28 + r() * 0.16), air: airOver(x, y, TH * (x - y) - z), tone: r() });
}
// A length cut into `n` pieces, each a third longer or shorter than the rest either way, with (if `alleys`) a narrow gap
// every three to five: [from, to, a gap after it].
function split(r, len, n, side, alleys) {
  const ws = [],
    gap = [];
  let every = 3 + Math.floor(r() * 3),
    run = 0,
    gaps = 0;
  for (let k = 0; k < n; k++) {
    ws.push(0.65 + r() * 0.7);
    const g = alleys && k < n - 2 && ++run >= every;
    gap.push(g);
    if (g) (gaps++, (run = 0), (every = 3 + Math.floor(r() * 3)));
  }
  const alley = Math.min(0.6, 0.18 * side + 0.12),
    room = len - gaps * alley,
    sum = ws.reduce((a, b) => a + b, 0),
    out = [];
  let u = 0;
  for (let k = 0; k < n; k++) {
    const l = (room * ws[k]) / sum;
    out.push([u, u + l, gap[k]]);
    u += l + (gap[k] ? alley : 0);
  }
  return out;
}
// A block of houses, wall to wall round a yard, or a garden, or an open square, or with a parish church at its corner.
function fillBlock(out, r, x0, y0, x1, y1, far) {
  const side = houseSide(far),
    dx = x1 - x0,
    dy = y1 - y0,
    kind = r();
  if (kind < 0.025) {
    const cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2,
      z = landHeight(cx, cy),
      sy = TH * (cx - cy) - z;
    if (TH * (x0 - y1) - z < crest(TW * (x0 + y1)) || !clearOf(cx, cy)) return;
    out.gardens.push({ x0, y0, x1, y1, z, air: Math.max(0.42, airOver(cx, cy, sy)) });
    for (let n = Math.ceil((dx * dy) / (side * side * 1.6)); n > 0; n--) addTree(out, r, x0 + r() * dx, y0 + r() * dy, far);
    return;
  }
  if (kind < 0.05) return; // an open square
  const nx = Math.max(1, Math.round(dx / side)),
    ny = Math.max(1, Math.round(dy / side)),
    yard = nx >= 3 && ny >= 3 && r() < 0.65,
    // the houses a third wider or narrower either way, and, round no yard, an alley every three to five of them
    xs = split(r, dx, nx, side, !yard),
    ys = split(r, dy, ny, side, !yard),
    high = 0.7 + 0.8 * noise((x0 + x1) * 0.025, (y0 + y1) * 0.025, 92),
    size = side / HOUSE_NEAR,
    eaveOf = () => (15 + r() * 11) * size * high,
    capOf = () => (8 + r() * 5) * size;
  const isInner = (a, b) => a > 0 && a < nx - 1 && b > 0 && b < ny - 1;
  for (let b = 0; b < ny; b++)
    for (let a = 0; a < nx; a++) {
      const inner = isInner(a, b);
      if (yard && inner) {
        if (r() < 0.16) addTree(out, r, x0 + (xs[a][0] + xs[a][1]) / 2, y0 + (ys[b][0] + ys[b][1]) / 2, far);
        continue;
      }
      if (r() < 0.05) continue; // a gap in the row
      // one time in four, a long range of two or three under one roof
      let to = a;
      if (!inner && r() < 0.25) {
        const want = a + (r() < 0.4 ? 2 : 1);
        while (to < want && to < nx - 1 && !xs[to][2] && !(yard && isInner(to + 1, b))) to++;
      }
      addHouse(out, r, x0 + xs[a][0], y0 + ys[b][0], x0 + xs[to][1], y0 + ys[b][1], eaveOf(), capOf());
      a = to;
    }
  // the parish church: its tower over the roofs
  if (kind > 0.975) addHouse(out, r, x0 + 0.1, y0 + 0.1, x0 + 0.1 + side * 0.8, y0 + 0.1 + side * 0.8, 42 * size * high, 12 * size);
}
// Cut the land into quarters and they into blocks, each cut with a street along it, the wider the larger: never the same
// twice, and the blocks small where the houses are.
function cutUp(out, r, x0, y0, x1, y1) {
  const cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2,
    dx = x1 - x0,
    dy = y1 - y0;
  if (x0 > W.x0 && x1 < W.x1 && y0 > W.y0 && y1 < W.y1) return; // all the map's
  if (y1 < farShore(cx) - 20) return; // all river
  const far = farness(cx, cy),
    side = houseSide(far),
    long = Math.max(dx, dy);
  if (long <= side * (3.5 + r() * 2.5) || Math.min(dx, dy) < side * 1.2) {
    if (past(cx, cy) < GONE_AT + 4) fillBlock(out, r, x0, y0, x1, y1, far);
    return;
  }
  const at = 0.36 + r() * 0.28,
    gap = (0.26 * side + 0.16) * (long > 40 ? 2.2 : long > 16 ? 1.3 : 1);
  if (dx >= dy) {
    const m = x0 + dx * at;
    cutUp(out, r, x0, y0, m - gap / 2, y1);
    cutUp(out, r, m + gap / 2, y0, x1, y1);
  } else {
    const m = y0 + dy * at;
    cutUp(out, r, x0, y0, x1, m - gap / 2);
    cutUp(out, r, x0, m + gap / 2, x1, y1);
  }
}
// The low row along the map's north, east and west edges, so the far houses come right up to it. (`place` lays one of a
// given stretch of the edge.)
function frontage(out, r) {
  const along = (from, to, place) => {
    for (let u = from; u < to; ) {
      const len = 1.8 + r() * 3,
        eave = 9 + r() * 6,
        cap = 5 + r() * 2.5;
      if (r() > 0.1) place(u, Math.min(to, u + len), eave, cap);
      u += len + 0.15 + (r() < 0.12 ? 0.8 : 0);
    }
  };
  const DEEP = 2.2;
  along(1.6, W.y1 + FRONT, (a, b, eave, cap) => {
    const z = landHeight(W.x1 + 2, (a + b) / 2),
      x0 = W.x1 + (z + eave + cap) / 16 + 0.25;
    addHouse(out, r, x0, a, x0 + DEEP, b, eave, cap, true);
  });
  along(W.x0 - FRONT, W.x1 + FRONT, (a, b, eave, cap) => addHouse(out, r, a, W.y1 + 0.3, b, W.y1 + 0.3 + DEEP, eave + 4, cap, true));
  along(-1, W.y1 + FRONT, (a, b, eave, cap) => addHouse(out, r, W.x0 - 0.3 - DEEP, a, W.x0 - 0.3, b, eave + 4, cap, true));
}

// What makes the far city: its tiers of plain houses, back to front, its gardens and trees, the three landmarks, and where
// a few lights are. The same every time.
export function backdropLayout() {
  const out = { tiers: TIERS.map((t) => ({ clay: t.clay, wall: t.wall, boxes: [] })), lights: [], trees: [], gardens: [] },
    r = rng(1765);
  cutUp(out, r, REACH.x0, REACH.y0, REACH.x1, REACH.y1);
  frontage(out, r);
  // and a few on the castle hill, among the pines on the slopes that face the river
  // (none where, on the screen, the map's own back roofs might stand in front of it)
  for (let n = 0, kept = 0; n < 40 && kept < 8; n++) {
    const a = -2.4 + hash(n, 1, 96) * 3.4,
      d = 9 + hash(n, 2, 96) * 4,
      x = CASTELO.x + Math.cos(a) * d * 1.2,
      y = CASTELO.y + Math.sin(a) * d,
      sx = Math.round(TW * (x + y)),
      sy = Math.round(TH * (x - y) - landHeight(x, y) - 4);
    if (!behindMap(sx, sy)) continue;
    out.lights.push([sx, sy]);
    kept++;
  }
  for (const t of out.tiers) t.boxes.sort((a, b) => a.x0 - a.y1 - (b.x0 - b.y1));
  return { ...out, landmarks: LANDMARKS.map((l) => ({ ...l, z: landHeight(l.x, l.y) })) };
}

// ---- how it is drawn ----
// In two lights. By day. And at evening, its own bitmap laid over the first as the sun goes down: quiet, for the city is the
// subject. Clay and plaster lose most of their colour; what faces the sun takes a little warmth, what is turned from it goes
// a cool grey-violet, and it all goes into the air with distance, the air itself cooler the further off. The colours are
// those wanted on the screen at sunset, and made ready for the hour's tint, which takes the blue.
const EVE_TINT = [255, 196, 140],
  EVE_SUN = [214, 160, 112],
  EVE_SHADE = [104, 92, 106],
  EVE_AIR_NEAR = [186, 146, 112],
  EVE_AIR_FAR = [156, 138, 134],
  EVE_AIR_TOP = [180, 166, 140]; // the plain air itself, at the end of it all
const beforeTint = (c) => c.map((v, i) => Math.min(255, (v * 255) / EVE_TINT[i]));
const greyed = (c, k) => {
  const y = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  return mix(c, [y, y, y], k);
};
let evening = false;
const LIT = 0, // faces the sun
  SHADED = 1, // turned from it
  BACK = 2, // the far slopes
  FLAT = 3; // a top, or the ground
const FACE = [1, 0.7, 0.6, 0.9];
export function eveningTone(c, air, face) {
  const quiet = shade(greyed(c, 0.3), 0.9),
    lit = face === LIT ? mix(quiet, EVE_SUN, 0.55) : face === FLAT ? mix(quiet, EVE_SUN, 0.4) : mix(shade(quiet, FACE[face]), EVE_SHADE, 0.6);
  return css(beforeTint(mix(mix(lit, mix(EVE_AIR_NEAR, EVE_AIR_FAR, air), Math.min(1, air * 1.2)), EVE_AIR_TOP, between(0.7, 1, air))));
}
export const dayTone = (c, air, face) => css(mix(shade(c, FACE[face]), AIR, air));
function tone(c, air, face) {
  return evening ? eveningTone(c, air, face) : dayTone(c, air, face);
}
// A dot of the bitmap's own pixels, `w` by `h` of them, at a point of the map's screen: it lands on the bitmap's grid, so it
// stays one crisp pixel and is not smeared over two.
const SNAP = 3; // = BACKDROP.scale
const snapX = (sx) => BACKDROP.x0 + Math.round((sx - BACKDROP.x0) / SNAP) * SNAP,
  snapY = (sy) => BACKDROP.y0 + Math.round((sy - BACKDROP.y0) / SNAP) * SNAP;
function dot(g, sx, sy, colour, w = 1, h = 1) {
  g.fillStyle = colour;
  g.fillRect(snapX(sx), snapY(sy), w * SNAP, h * SNAP);
}
const P = (x, y, z = 0) => [TW * (x + y), TH * (x - y) - z];
function poly(g, pts, colour) {
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let n = 1; n < pts.length; n++) g.lineTo(pts[n][0], pts[n][1]);
  g.closePath();
  g.fill();
}
// A plain box with faces in the given colours, from its foot at `z`, and a hip roof if it has one.
function block(g, { x0, y0, x1, y1, z, h }, south, east, top) {
  poly(g, [P(x0, y0, z), P(x1, y0, z), P(x1, y0, z + h), P(x0, y0, z + h)], south);
  poly(g, [P(x1, y0, z), P(x1, y1, z), P(x1, y1, z + h), P(x1, y0, z + h)], east);
  if (top) poly(g, [P(x0, y0, z + h), P(x1, y0, z + h), P(x1, y1, z + h), P(x0, y1, z + h)], top);
}
function hipRoof(g, x0, y0, x1, y1, z, cap, c) {
  const dx = x1 - x0,
    dy = y1 - y0,
    r = Math.min(dx, dy) / 2,
    alongX = dx >= dy,
    a = alongX ? [x0 + r, (y0 + y1) / 2] : [(x0 + x1) / 2, y0 + r],
    b = alongX ? [x1 - r, (y0 + y1) / 2] : [(x0 + x1) / 2, y1 - r],
    top = z + cap;
  // the far slopes show a little, over the ridge, and go first
  poly(g, [P(x0, y1, z), P(x1, y1, z), P(b[0], b[1], top), P(a[0], a[1], top)], c.back);
  poly(g, [P(x0, y0, z), P(x0, y1, z), alongX ? P(a[0], a[1], top) : P(b[0], b[1], top), P(a[0], a[1], top)], c.back);
  poly(g, [P(x0, y0, z), P(x1, y0, z), alongX ? P(b[0], b[1], top) : P(a[0], a[1], top), P(a[0], a[1], top)], c.south);
  poly(g, [P(x1, y0, z), P(x1, y1, z), P(b[0], b[1], top), alongX ? P(b[0], b[1], top) : P(a[0], a[1], top)], c.east);
}
function house(g, b, tier) {
  const clay = shade(mix(hex(tier.clay), ROOFS[b.roof], 0.55), 0.95 + b.tone * 0.1),
    wall = shade(mix(hex(tier.wall), WALLS[b.wall], 0.5), 0.97 + b.tone * 0.05);
  const down = 2 + 4 * (1 - b.far); // (the land falls away a little in front of it)
  block(g, { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, z: b.z - down, h: b.eave + down }, tone(wall, b.air, LIT), tone(wall, b.air, SHADED));
  const top = b.z + b.eave,
    lip = 3; // one pixel of the bitmap
  // windows, on the nearest only: rows of dark dots, a floor apart
  if (b.far < TIERS[0].to) {
    const sw = tone(shade(wall, 0.58), b.air, LIT),
      ew = tone(shade(wall, 0.58), b.air, SHADED);
    for (let z = b.z + 5; z < top - 6; z += 9) {
      for (let u = b.x0 + 0.3; u < b.x1 - 0.2; u += 0.45) dot(g, ...P(u, b.y0, z + 3), sw);
      for (let u = b.y0 + 0.35; u < b.y1 - 0.2; u += 0.45) dot(g, ...P(b.x1, u, z + 3), ew);
    }
  }
  // the shadow of the eave along the top of the walls, and a dark line down the corner turned from the sun
  poly(g, [P(b.x0, b.y0, top - lip), P(b.x1, b.y0, top - lip), P(b.x1, b.y0, top), P(b.x0, b.y0, top)], tone(shade(wall, 0.7), b.air, LIT));
  poly(g, [P(b.x1, b.y0, top - lip), P(b.x1, b.y1, top - lip), P(b.x1, b.y1, top), P(b.x1, b.y0, top)], tone(shade(wall, 0.75), b.air, SHADED));
  const d = 0.17;
  poly(g, [P(b.x1, b.y0, b.z - down), P(b.x1, b.y0 + d, b.z - down), P(b.x1, b.y0 + d, top), P(b.x1, b.y0, top)], tone(shade(wall, 0.82), b.air, SHADED));
  hipRoof(g, b.x0, b.y0, b.x1, b.y1, top, b.cap, { south: tone(clay, b.air, LIT), east: tone(clay, b.air, SHADED), back: tone(clay, b.air, BACK) });
}
const TREE = hex("#4d6236");
// A clump of leaves in the bitmap's own pixels: three tones, lit from the upper left, the dark one under it, meeting through
// the ordered dither, with a ragged rim.
function clump(g, cx, cy, rx, ry, c, air, seed) {
  const tones = [tone(shade(c, 1.12), air, LIT), tone(c, air, LIT), tone(c, air, SHADED)];
  for (let y = snapY(cy - ry); y <= cy + ry; y += SNAP)
    for (let x = snapX(cx - rx); x <= cx + rx; x += SNAP) {
      const u = (x + 1.5 - cx) / rx,
        v = (y + 1.5 - cy) / ry,
        i = (x - BACKDROP.x0) / SNAP,
        j = (y - BACKDROP.y0) / SNAP;
      if (u * u + v * v > 1 - 0.35 * hash(i, j, seed)) continue;
      const light = 1 - (-0.55 * u - 0.85 * v + 1) * 1.1 + (BAYER[(j & 3) * 4 + (i & 3)] + 0.5) / 16 - 0.5;
      g.fillStyle = tones[light < -0.15 ? 0 : light < 0.35 ? 1 : 2];
      g.fillRect(x, y, SNAP, SNAP);
    }
}
function tree(g, t) {
  const p = P(t.x, t.y, t.z),
    w = Math.max(4.5, t.size * 16);
  clump(g, p[0], p[1] - w * 0.7, w, w * 0.75, shade(TREE, 0.85 + t.tone * 0.3), t.air, 84);
}
// The ground under the far city: streets gone pale with distance, rock and scrub on the two hills. In coarse quads,
// lit a little by which way they face. Next to the map it keeps the colour of the map's own cobbles.
const STREET = hex("#8d8473"), // in the shade of the houses, mostly
  ROCK = hex("#8f846e"),
  SCRUB = hex("#5f6b42"),
  GARDEN = hex("#6f7a4c"),
  PINE = hex("#3f5a2c");
function ground(g) {
  const step = 3;
  g.save();
  g.beginPath();
  g.moveTo(BACKDROP.x0, crest(BACKDROP.x0));
  for (let sx = BACKDROP.x0; sx <= BACKDROP.x0 + BACKDROP.w * BACKDROP.scale + 40; sx += 40) g.lineTo(sx, crest(sx) + 8);
  g.lineTo(BACKDROP.x0 + BACKDROP.w * BACKDROP.scale + 40, BACKDROP.y0 + BACKDROP.h * BACKDROP.scale + 40);
  g.lineTo(BACKDROP.x0, BACKDROP.y0 + BACKDROP.h * BACKDROP.scale + 40);
  g.closePath();
  g.clip();
  // from the back to the front: as the screen goes down
  const cells = [];
  for (let y = REACH.y0 - step; y < REACH.y1 + 60; y += step)
    for (let x = REACH.x0 - 60; x < REACH.x1 + 60; x += step) if (y + step > farShore(x) - 12 && past(x + step / 2, y + step / 2) < GONE_AT + 8) cells.push([x, y]);
  cells.sort((a, b) => a[0] - a[1] - (b[0] - b[1]));
  for (const [x, y] of cells) {
    const cx = x + step / 2,
      cy = y + step / 2,
      z = landHeight(cx, cy),
      lift = (landHeight(cx + step, cy) - landHeight(cx, cy + step)) / step, // >0: it rises towards the eye
      rock = hillside(cx, cy),
      base = mix(mix(STREET, SCRUB, Math.min(1, rock * 1.2) * (noise(cx * 0.3, cy * 0.3, 82) > 0.48 ? 0.8 : 0.2)), ROCK, rock * 0.3),
      lit = shade(base, 1 - Math.max(-0.1, Math.min(0.12, lift * 0.04)));
    const zs = [landHeight(x, y), landHeight(x + step, y), landHeight(x + step, y + step), landHeight(x, y + step)],
      air = airOver(cx, cy, TH * (cx - cy) - z) * (0.35 + 0.65 * between(0, 14, past(cx, cy)));
    poly(g, [P(x, y, zs[0]), P(x + step, y, zs[1]), P(x + step, y + step, zs[2]), P(x, y + step, zs[3])], tone(lit, air, FLAT));
  }
  g.restore();
}
function garden(g, b) {
  poly(g, [P(b.x0, b.y0, b.z), P(b.x1, b.y0, b.z), P(b.x1, b.y1, b.z), P(b.x0, b.y1, b.z)], tone(GARDEN, b.air, FLAT));
}
// The wall along the far shore: pale stone a little above the water, in the air's colour the further it runs.
function shoreWall(g) {
  for (let x = REACH.x0 - 40; x < REACH.x1 + 40; x += 4) {
    if (x > W.x0 - 4 && x < W.x1) continue;
    const dist = Math.abs(x < W.x0 ? W.x0 - x : x - W.x1),
      y0 = farShore(x),
      y1 = farShore(x + 4);
    poly(g, [P(x, y0, 0), P(x + 4, y1, 0), P(x + 4, y1, WATER_Z), P(x, y0, WATER_Z)], tone(hex("#b3a88f"), between(20, GONE_AT, dist), SHADED));
  }
}

// Its masonry after castle() in buildings.js: rubble above dark rock. Darker than the map's, for it goes against the air:
// a landmark is a silhouette, with a side in shade.
const MASONRY = hex("#94886f"),
  STONE = hex("#92896f"),
  DARK = hex("#4d4638");
function merlons(g, x0, y0, x1, y1, z, colour) {
  // along the top of a wall running from one point to another
  const len = Math.hypot(x1 - x0, y1 - y0),
    n = Math.max(2, Math.floor(len / 0.9));
  for (let k = 0; k < n; k += 2) {
    const a = k / n,
      b = (k + 1) / n;
    poly(g, [P(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, z), P(x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, z), P(x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, z + 5), P(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, z + 5)], colour);
  }
}
const COURSE = 18; // the height of a course of the rubble walls, in pixels: a darker line between them
function fort(g, x0, y0, x1, y1, z, h, air) {
  const south = tone(MASONRY, air, LIT),
    east = tone(shade(MASONRY, 0.6), air, SHADED),
    top = tone(MASONRY, air, FLAT),
    dark = tone(DARK, air, SHADED);
  block(g, { x0, y0, x1, y1, z, h }, south, east, top);
  const sc = tone(shade(MASONRY, 0.86), air, LIT),
    ec = tone(shade(MASONRY, 0.5), air, SHADED);
  for (let c = z + COURSE; c < z + h - 4; c += COURSE) {
    poly(g, [P(x0, y0, c), P(x1, y0, c), P(x1, y0, c + 2), P(x0, y0, c + 2)], sc);
    poly(g, [P(x1, y0, c), P(x1, y1, c), P(x1, y1, c + 2), P(x1, y0, c + 2)], ec);
  }
  merlons(g, x0, y1, x1, y1, z + h, east); // the far sides first
  merlons(g, x0, y0, x0, y1, z + h, south);
  // the wall-walk behind the near merlons, in shadow: it shows dark between them
  poly(g, [P(x0, y0, z + h), P(x1, y0, z + h), P(x1, y0, z + h + 5), P(x0, y0, z + h + 5)], dark);
  poly(g, [P(x1, y0, z + h), P(x1, y1, z + h), P(x1, y1, z + h + 5), P(x1, y0, z + h + 5)], dark);
  merlons(g, x0, y0, x1, y0, z + h, south);
  merlons(g, x1, y0, x1, y1, z + h, east);
}
// The rock a landmark stands on: no plinth, a broken foot running down into the hill.
function rockUnder(g, x0, y0, x1, y1, z, drop, rock, air, top) {
  const south = [P(x0, y0, z), P(x1, y0, z)],
    east = [P(x1, y0, z), P(x1, y1, z)],
    steps = 14;
  for (let k = steps; k >= 0; k--) {
    const u = x0 + ((x1 - x0) * k) / steps,
      d = drop * (0.25 + 0.75 * noise(u * 0.9, y0, 88));
    south.push(P(u, y0, z - d));
  }
  for (let k = steps; k >= 0; k--) {
    const u = y0 + ((y1 - y0) * k) / steps,
      d = drop * (0.25 + 0.75 * noise(x1, u * 0.9, 88));
    east.push(P(x1, u, z - d));
  }
  poly(g, [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)], top);
  poly(g, south, tone(rock, air, LIT));
  poly(g, east, tone(shade(rock, 0.8), air, SHADED));
}
// Slits, one over another, on a tower's two faces that show.
function slits(g, x0, y0, x1, y1, z, h, colour) {
  for (let k = 1; k <= 3; k++) {
    const a = z + (h * k) / 4;
    poly(g, [P((x0 + x1) / 2 - 0.2, y0, a), P((x0 + x1) / 2 + 0.2, y0, a), P((x0 + x1) / 2 + 0.2, y0, a + 7), P((x0 + x1) / 2 - 0.2, y0, a + 7)], colour);
    poly(g, [P(x1, (y0 + y1) / 2 - 0.2, a), P(x1, (y0 + y1) / 2 + 0.2, a), P(x1, (y0 + y1) / 2 + 0.2, a + 7), P(x1, (y0 + y1) / 2 - 0.2, a + 7)], colour);
  }
}
function castelo(g, l) {
  const { x, y, z } = l,
    air = 0.1,
    top = l.rise - z; // the keep's top
  // pines on the slopes, in clumps, from the back to the front, darker than anything round them
  const pines = [];
  for (let n = 0; n < 170; n++) {
    const a = hash(n, 1, 87) * 6.283,
      r = 7 + hash(n, 2, 87) * 5.5,
      tx = x + Math.cos(a) * r * 1.2,
      ty = y + Math.sin(a) * r;
    if (noise(tx * 0.3, ty * 0.3, 89) > 0.4 && TH * (tx - ty) - landHeight(tx, ty) > crest(TW * (tx + ty)) + 12) pines.push([tx, ty, hash(n, 3, 87)]);
  }
  pines.sort((a, b) => a[0] - a[1] - (b[0] - b[1]));
  for (const [tx, ty, v] of pines) {
    const p = P(tx, ty, landHeight(tx, ty));
    clump(g, p[0], p[1] - 9, 8 + v * 3, 5 + v * 2, shade(PINE, 0.8 + v * 0.25), air + 0.08, 86);
  }
  // the rock it stands on, showing below the walls
  rockUnder(g, x - 8, y - 5.5, x + 8, y + 5.5, z, 40, ROCK, air, tone(mix(ROCK, SCRUB, 0.5), air, FLAT));
  const wall = top * 0.46,
    tower = top * 0.72,
    X = 6.4,
    Y = 4.2;
  // far walls and towers, then the keep, then the near ones
  fort(g, x - X, y + Y - 0.8, x + X, y + Y, z, wall, air);
  fort(g, x - X, y - Y, x - X + 0.8, y + Y, z, wall, air);
  fort(g, x - X - 0.8, y + Y - 1.6, x - X + 1.4, y + Y + 0.6, z, tower, air);
  fort(g, x - 0.8, y + Y - 1.6, x + 1.4, y + Y + 0.6, z, tower, air);
  fort(g, x + X - 1.4, y + Y - 1.6, x + X + 0.8, y + Y + 0.6, z, tower, air);
  fort(g, x - 3.2, y - 1.2, x - 0.2, y + 1.8, z, top, air - 0.04); // the keep, the tallest
  slits(g, x - 3.2, y - 1.2, x - 0.2, y + 1.8, z, top, tone(DARK, air, FLAT));
  fort(g, x + 1.4, y - 2, x + 3.4, y, z, tower * 0.9, air - 0.02);
  fort(g, x + X - 0.8, y - Y, x + X, y + Y, z, wall, air);
  fort(g, x - X, y - Y, x + X, y - Y + 0.8, z, wall, air);
  lancet(g, (u, v) => P(u, y - Y, v), x + 2.4, x + 3.6, z, z + wall * 0.42, tone(DARK, air, SHADED)); // the gate
  fort(g, x - X - 0.8, y - Y - 0.6, x - X + 1.4, y - Y + 1.6, z, tower, air);
  fort(g, x - 0.8, y - Y - 0.6, x + 1.4, y - Y + 1.6, z, tower, air);
  fort(g, x + X - 1.4, y - Y - 0.6, x + X + 0.8, y - Y + 1.6, z, tower, air);
}
// A tall pointed window (or the hole where one was), in a wall running along x or along y.
function lancet(g, at, u0, u1, z0, z1, colour) {
  const m = (u0 + u1) / 2;
  const spring = z0 + (z1 - z0) * 0.68;
  const p = (u, z) => at(u, z);
  poly(g, [p(u0, z0), p(u1, z0), p(u1, spring), p(m, z1), p(u0, spring)], colour);
}
// The Carmo: the church of the Carmelites, roofless since the morning of 1755, as it still is. A long nave with its walls
// standing, sky through the windows, the pointed arches going across it with nothing on them, and the chancel at the east
// end, towards the Baixa, whole.
function carmo(g, l) {
  const { x, y, z } = l,
    air = 0.1,
    south = tone(STONE, air, LIT),
    east = tone(shade(STONE, 0.62), air, SHADED),
    inner = tone(shade(STONE, 0.84), air, SHADED),
    rim = tone(shade(STONE, 1.12), air, LIT), // the lit side of a window's opening
    void_ = tone(DARK, air, SHADED),
    sky = HAZE,
    h = l.rise - z,
    x0 = x - 8,
    x1 = x + 5,
    y0 = y - 2.6,
    y1 = y + 2.6,
    bays = 4;
  rockUnder(g, x0 - 1, y0 - 1, x1 + 4, y1 + 1, z, 30, mix(ROCK, SCRUB, 0.3), air, tone(mix(mix(ROCK, SCRUB, 0.3), STONE, 0.3), air, FLAT));
  // the inside of the north wall, and of the west front with its great rose
  poly(g, [P(x0, y1, z), P(x1, y1, z), P(x1, y1, z + h), P(x0, y1, z + h)], inner);
  for (let k = 0; k < bays; k++) {
    const a = x0 + ((k + 0.28) * (x1 - x0)) / bays,
      b = x0 + ((k + 0.72) * (x1 - x0)) / bays;
    lancet(g, (u, v) => P(u, y1, v), a, b, z + h * 0.34, z + h * 0.92, sky);
  }
  poly(g, [P(x0, y0, z), P(x0, y1, z), P(x0, y1, z + h * 1.08), P(x0, y, z + h * 1.24), P(x0, y0, z + h * 1.08)], inner);
  lancet(g, (u, v) => P(x0, u, v), y - 1, y + 1, z + h * 0.52, z + h * 1.08, sky);
  // the floor of the nave, grown over
  poly(g, [P(x0, y0, z + 1), P(x1, y0, z + 1), P(x1, y1, z + 1), P(x0, y1, z + 1)], tone(mix(SCRUB, ROCK, 0.5), air, FLAT));
  // the arches, one to a bay, from the back to the front
  g.lineWidth = 5;
  g.lineCap = "butt";
  g.strokeStyle = south;
  for (let k = 1; k < bays; k++) {
    const a = x0 + (k * (x1 - x0)) / bays,
      spring = z + h * 0.58;
    g.beginPath();
    let [px, py] = P(a, y1, z);
    g.moveTo(px, py);
    [px, py] = P(a, y1 - 0.4, spring);
    g.lineTo(px, py);
    [px, py] = P(a, y1 - 1.5, spring + h * 0.36);
    g.lineTo(px, py);
    [px, py] = P(a, y, z + h * 1.08);
    g.lineTo(px, py);
    [px, py] = P(a, y0 + 1.5, spring + h * 0.36);
    g.lineTo(px, py);
    [px, py] = P(a, y0 + 0.4, spring);
    g.lineTo(px, py);
    [px, py] = P(a, y0, z);
    g.lineTo(px, py);
    g.stroke();
  }
  // the south wall, lower than the arches and broken along its top, its windows open
  const low = h * 0.62,
    edge = [P(x0, y0, z)];
  for (let k = 0; k <= 16; k++) {
    const a = x0 + (k * (x1 - x0)) / 16;
    edge.unshift(P(a, y0, z + low + (hash(k, 3, 83) - 0.5) * 12));
  }
  edge.reverse();
  edge.unshift(P(x1, y0, z));
  poly(g, edge, south);
  for (let k = 0; k < bays; k++) {
    const a = x0 + ((k + 0.25) * (x1 - x0)) / bays,
      b = x0 + ((k + 0.75) * (x1 - x0)) / bays;
    lancet(g, (u, v) => P(u, y0, v), a - 0.18, b, z + low * 0.22 - 1, z + low * 0.86 + 2, rim);
    lancet(g, (u, v) => P(u, y0, v), a, b, z + low * 0.22, z + low * 0.86, void_);
  }
  // the chancel: lower, whole, its walls still with lancets
  chancel(g, x1, y0 + 0.5, x1 + 3.2, y1 - 0.5, z, h * 0.9, south, east, inner, void_);
}
function chancel(g, x0, y0, x1, y1, z, h, south, east, top, dark) {
  block(g, { x0, y0, x1, y1, z, h }, south, east, top);
  lancet(g, (u, v) => P(x1, u, v), y0 + 0.6, y0 + 1.6, z + h * 0.3, z + h * 0.88, dark);
  lancet(g, (u, v) => P(x1, u, v), y1 - 1.6, y1 - 0.6, z + h * 0.3, z + h * 0.88, dark);
  lancet(g, (u, v) => P(u, y0, v), x0 + 0.8, x1 - 0.8, z + h * 0.3, z + h * 0.88, dark);
}
// The Sé: a fortress of a cathedral, two square towers with battlements at its west end, the nave running east from them.
function se(g, l) {
  const { x, y, z } = l,
    air = 0.12,
    h = l.rise - z,
    x0 = x - 5,
    x1 = x + 6,
    y0 = y - 2.2,
    y1 = y + 2.2,
    clay = hex("#a97660");
  const dark = tone(DARK, air, FLAT);
  fort(g, x0, y + 1, x0 + 2.8, y + 3.8, z, h, air);
  slits(g, x0, y + 1, x0 + 2.8, y + 3.8, z, h, dark);
  block(g, { x0: x0 + 1.4, y0, x1, y1, z, h: h * 0.42 }, tone(STONE, air, LIT), tone(shade(STONE, 0.8), air, SHADED));
  hipRoof(g, x0 + 1.4, y0, x1, y1, z + h * 0.42, 14, { south: tone(clay, air, LIT), east: tone(clay, air, SHADED), back: tone(clay, air, BACK) });
  fort(g, x0, y - 3.8, x0 + 2.8, y - 1, z, h, air);
  slits(g, x0, y - 3.8, x0 + 2.8, y - 1, z, h, dark);
}
const DRAW = { castelo, carmo, se };

// One canvas, of BACKDROP's size: transparent over the air and over the river. `atEvening`: in the evening's light.
export function renderBackdrop(layout, atEvening = false) {
  evening = atEvening;
  const c = new OffscreenCanvas(BACKDROP.w, BACKDROP.h),
    g = c.getContext("2d");
  g.setTransform(1 / BACKDROP.scale, 0, 0, 1 / BACKDROP.scale, -BACKDROP.x0 / BACKDROP.scale, -BACKDROP.y0 / BACKDROP.scale);
  ground(g);
  shoreWall(g);
  for (const b of layout.gardens) garden(g, b);
  // everything from the back to the front, the three landmarks with the rest
  const all = [];
  layout.tiers.forEach((t) => {
    for (const b of t.boxes) all.push({ depth: b.x0 - b.y1, draw: () => house(g, b, t) });
  });
  for (const t of layout.trees) all.push({ depth: t.x - t.y, draw: () => tree(g, t) });
  for (const l of layout.landmarks) all.push({ depth: l.x - l.y, draw: () => DRAW[l.name](g, l) });
  all.sort((a, b) => a.depth - b.depth);
  for (const o of all) o.draw();
  // and its far end thinned to nothing, for the air behind it is not always the colour it fades to (a small picture, drawn up)
  const m = new OffscreenCanvas(BACKDROP.w >> 3, BACKDROP.h >> 3),
    o = m.getContext("2d"),
    img = o.createImageData(m.width, m.height);
  for (let j = 0; j < m.height; j++)
    for (let i = 0; i < m.width; i++) img.data[(j * m.width + i) * 4 + 3] = 255 * farFade(BACKDROP.x0 + (i + 0.5) * 8 * BACKDROP.scale, BACKDROP.y0 + (j + 0.5) * 8 * BACKDROP.scale);
  o.putImageData(img, 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "destination-in";
  g.imageSmoothingEnabled = true;
  g.drawImage(m, 0, 0, BACKDROP.w, BACKDROP.h);
  return c;
}
// How much of the picture is left at a point of the screen: all of it, until the last tiles before the far city ends. (The
// land there is high: where a point of the screen lies on it takes finding.)
export function farFade(sx, sy) {
  let z = 0,
    x = 0,
    y = 0;
  for (let k = 0; k < 2; k++) {
    const A = sx / TW,
      B = (sy + z) / TH;
    x = (A + B) / 2;
    y = (A - B) / 2;
    z = landHeight(x, y);
  }
  return 1 - between(GONE_AT - 24, GONE_AT - 4, past(x, y));
}

// ---- the air at evening and at dawn ----
// By day the air is flat, and a sky of its own would only take from the city. At evening and at dawn it has the light in it:
// warm against the skyline, falling away to a paler, greyer tone above, which is the canvas's own colour then. In three flat
// tones through the same ordered dither as the river. One small bitmap, under the far city, a pixel to SKY.scale of the map's.
export const SKY = { x0: -2100, y0: -1500, scale: 4, w: Math.ceil(8600 / 4), h: Math.ceil(2100 / 4) };
const SKY_FALL = 560,
  SKY_BELOW = 200; // (the far city fades out past the east edge: the light goes under it, and ends before the river)
const SKY_TONES = [[192, 164, 128], [206, 166, 120], [222, 170, 110]].map(beforeTint),
  SKY_TOP = beforeTint(EVE_AIR_TOP);
// How warm the air is `d` pixels above the skyline at this place on the screen: 0 to 3, the tones and a fraction of a step
// to dither by, rounded down here. (`at`: 0 to 15, its place in the dither.)
export function skyBand(d, sx, at = 8) {
  const w = (1 - between(50, SKY_FALL, Math.abs(d) * (d < 0 ? SKY_FALL / SKY_BELOW : 1))) * Math.min(between(-2100, -1100, sx), 1 - between(5200, 6500, sx));
  return Math.floor(w * 3 + (at + 0.5) / 16);
}
export function renderSky() {
  const c = new OffscreenCanvas(SKY.w, SKY.h),
    g = c.getContext("2d"),
    img = g.createImageData(SKY.w, SKY.h),
    px = img.data;
  for (let i = 0; i < SKY.w; i++) {
    const sx = SKY.x0 + i * SKY.scale,
      top = crestLine(sx);
    for (let j = 0; j < SKY.h; j++) {
      const band = skyBand(top - (SKY.y0 + j * SKY.scale), sx, BAYER[(j & 3) * 4 + (i & 3)]);
      if (!band) continue;
      const n = (j * SKY.w + i) * 4,
        t = SKY_TONES[band - 1];
      px[n] = t[0];
      px[n + 1] = t[1];
      px[n + 2] = t[2];
      px[n + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}
// How much of that light there is at an hour, and the colour of the plain air then.
const dawnSky = (h) => 0.7 * Math.min(between(5.4, 6.4, h), 1 - between(7.8, 8.8, h));
export const skyLight = (h) => Math.max(eveningLight(h), dawnSky(h));
export const airColour = (k) => mix(AIR, SKY_TOP, k);
export const airCss = (k) => css(airColour(k));

// ---- the air over the near city ----
// A veil over the back of the map, thicker to the north, gone as the camera comes close.
const AERIAL = { from: 60, to: 92, most: 0.18 };
export const aerial = {
  at: (y) => AERIAL.most * between(AERIAL.from, AERIAL.to, y),
  byZoom: (z) => 1 - between(1, 2, z),
};
let veil = null,
  veilPlane = null;
export function drawAerial(ctx, zoom) {
  const k = aerial.byZoom(zoom);
  if (!k) return;
  if (!veil) {
    // (going straight across the lines of equal y on the screen: those run 2 across for 1 down)
    const [ax, ay] = P(0, AERIAL.from),
      n = (AERIAL.to - AERIAL.from) * (32 / 5);
    veil = ctx.createLinearGradient(ax, ay, ax + n, ay - 2 * n);
    veil.addColorStop(0, `rgba(${AIR},0)`);
    veil.addColorStop(1, `rgba(${AIR},${AERIAL.most})`);
    veilPlane = new Path2D();
    const edge = [P(-FAR, AERIAL.from), P(FAR, AERIAL.from), P(FAR, FAR), P(-FAR, FAR)];
    veilPlane.moveTo(...edge[0]);
    for (const p of edge.slice(1)) veilPlane.lineTo(...p);
    veilPlane.closePath();
  }
  ctx.save();
  ctx.globalAlpha = k;
  ctx.fillStyle = veil;
  ctx.fill(veilPlane);
  ctx.restore();
}
// ---- by the hour ----
const NIGHT_LAND = "rgb(150,150,158)", // down further than the tint takes them: else the air is the brightest thing on the screen at night
  LOW_SUN_AIR = 0.32, // how much further into the air the far city goes when the sun is low
  LOW_SUN_DIM = 0.12, // and how much of that darkening it takes then: else it outshines the city, whose walls are turned from the sun
  LIGHT = "#e9b866",
  LIGHT_WHITE = "#f6dca0";
// How much of the far city shows through the air at this hour, and how much darker the land and air are.
export const farClearness = (low) => 1 - LOW_SUN_AIR * low;
// How much of the evening's picture of it shows.
export const eveningLight = (h) => Math.min(between(16.6, 18.2, h), 1 - between(19.3, 20.3, h));
export const landDim = (low, dark) => Math.max(dark, LOW_SUN_DIM * low);
// Over the far city and the air, under the hour's tint. (The river is not darkened by this: it has its own.)
export function darkenLand(ctx, dim) {
  if (!dim) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = dim;
  ctx.fillStyle = NIGHT_LAND;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}
// Close to, the bitmap's pixels (three of the map's) would show as coarse steps beside the map's own: from zoom 1 the far city
// goes into the air, half of it by zoom 2, so they read as mist rather than as a picture drawn small.
export const farHaze = (zoom) => 0.5 * between(1, 2, zoom);
// At gold hour. The evening's picture of the far city is made for the tint at sunset (EVE_TINT), and the day's for none:
// in between, the hour's own tint is weaker, so both would show too cold (the evening's blue was raised for a tint that is
// not there yet) beside a map already warm. So, as the evening's light comes on, the far city takes what the hour's tint still lacks of
// sunset's: the two are lit by the same sun.
export const farWarmth = (h) => between(16.6, 17.5, h) * (1 - between(19.2, 19.6, h));
const warmColour = (h) => {
  const t = skyTint(h);
  return EVE_TINT.map((v, i) => Math.min(255, (255 * v) / Math.max(1, t[i])));
};
// What is laid over the far city and the air, in order: each a colour, how much of it, and whether it is laid over or
// multiplied in.
export function veilSteps(zoom, h) {
  const haze = farHaze(zoom),
    warm = farWarmth(h),
    steps = [];
  // (the air first, then the warmth over both: else, close to, the air's blue would bring back the cold the warmth takes away)
  if (haze) steps.push({ multiply: false, alpha: haze, colour: airColour(skyLight(h)) });
  if (warm) steps.push({ multiply: true, alpha: warm, colour: warmColour(h) });
  return steps;
}
// A colour of the far city as it shows through them.
export const throughVeil = (c, steps) => steps.reduce((c, s) => (s.multiply ? c.map((v, i) => v * (1 - s.alpha + (s.alpha * s.colour[i]) / 255)) : mix(c, s.colour, s.alpha)), c);
// Over the far city and the air, after them and before the land's darkening.
export function veilFar(ctx, zoom, h) {
  const steps = veilSteps(zoom, h);
  if (!steps.length) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const s of steps) {
    ctx.globalCompositeOperation = s.multiply ? "multiply" : "source-over";
    ctx.globalAlpha = s.alpha;
    ctx.fillStyle = css(s.colour);
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  ctx.restore();
}
// The windows lit at night, over the tint: each a short warm bar with a dim rim, and over the lit quarters a faint glow
// in the air, made once from where the lights are.
const GLOW = { scale: 8, reach: 56, most: 0.3 };
let glow = null,
  glowOf = null;
function glowPicture(lights) {
  const w = Math.ceil((BACKDROP.w * BACKDROP.scale) / GLOW.scale),
    h = Math.ceil((BACKDROP.h * BACKDROP.scale) / GLOW.scale),
    field = new Float32Array(w * h),
    r = GLOW.reach / GLOW.scale;
  for (let n = 0; n < lights.length; n += 2) {
    const cx = (lights[n] - BACKDROP.x0) / GLOW.scale,
      cy = (lights[n + 1] - 14 - BACKDROP.y0) / GLOW.scale; // (a little above the window: it is the air that glows)
    for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(h - 1, cy + r); j++)
      for (let i = Math.max(0, Math.floor(cx - r * 1.3)); i <= Math.min(w - 1, cx + r * 1.3); i++) {
        const d = ((i - cx) / 1.3) ** 2 + (j - cy) ** 2;
        if (d < r * r) field[j * w + i] += 0.1 * (1 - d / (r * r));
      }
  }
  const c = new OffscreenCanvas(w, h),
    g = c.getContext("2d"),
    img = g.createImageData(w, h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = Math.min(1, field[j * w + i]);
      if (!k) continue;
      const o = (j * w + i) * 4;
      img.data[o] = 255;
      img.data[o + 1] = 176;
      img.data[o + 2] = 96;
      img.data[o + 3] = Math.round(255 * GLOW.most * k);
    }
  g.putImageData(img, 0, 0);
  return c;
}
export function drawFarLights(ctx, v, lights, dark) {
  if (dark < 0.3 || !lights) return;
  if (glowOf !== lights) (glow = glowPicture(lights)), (glowOf = lights);
  const k = (dark - 0.3) / 0.7;
  ctx.save();
  // (a glow is soft: drawn up smoothly, the one thing here that is)
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = k;
  ctx.drawImage(glow, BACKDROP.x0, BACKDROP.y0, glow.width * GLOW.scale, glow.height * GLOW.scale);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const w = Math.max(2, Math.round(v.s * 3)),
    h = Math.max(1, Math.round(v.s * 1.5)),
    rim = Math.max(1, Math.round(v.s));
  for (let n = 0; n < lights.length; n += 2) {
    const sx = lights[n],
      sy = lights[n + 1];
    if (sx < v.x0 || sx > v.x1 || sy < v.y0 || sy > v.y1) continue;
    const x = Math.round(sx * v.s + v.ox),
      y = Math.round(sy * v.s + v.oy);
    ctx.globalAlpha = k * 0.3;
    ctx.fillStyle = LIGHT;
    ctx.fillRect(x - rim, y - rim, w + 2 * rim, h + 2 * rim);
    ctx.globalAlpha = k;
    ctx.fillStyle = (n >> 1) % 3 ? LIGHT : LIGHT_WHITE;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}
