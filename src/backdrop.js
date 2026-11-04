// The world past the edge of the map: the river going on, and a far city in haze climbing to a skyline, with the Castelo,
// the Carmo and the Sé on their hills. One bitmap, made once in a worker and drawn before the ground, never picked.
//
// Where the three stand. The map's y runs up the Rua Augusta, which in Lisbon runs twenty degrees west of north, so a
// bearing from the Terreiro has two readings: by the compass the castle is 20 degrees east of north, the Sé 52 and the
// Carmo 37 west; by the map's grid 40, 72 and 17. Each is put between the two, and much nearer than it truly is (about
// half the distance), or it would be out of every frame. The camera looks north-west: north-west is up the screen, north-
// east to the right, south-east down. So the Carmo is up near the top corner, the castle to the right, and the Sé below
// it. Past the east edge the far city lies nearer the eye than the map does.
import { TW, TH, hash, noise, hex, mix, shade } from "./iso.js";
import { W, WATER_Z } from "./world.js";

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
const CASTELO = { name: "castelo", x: 112, y: 100, rise: 178 },
  CARMO = { name: "carmo", x: 32, y: 110, rise: 132 },
  SE = { name: "se", x: 165, y: 50, rise: 118 };
// How far past the map's land a point lies, in tiles.
const past = (x, y) => Math.hypot(Math.max(W.x0 - x, x - W.x1, 0), Math.max(y - W.y1, 0));
// The hills, as heights in pixels: the two the city's history is on, and those between and behind them.
const HILLS = [
  { x: CASTELO.x, y: CASTELO.y, h: 92, r: 15 },
  { x: CARMO.x, y: CARMO.y, h: 52, r: 12 },
  { x: SE.x, y: SE.y, h: 14, r: 12 },
  { x: 82, y: 130, h: 32, r: 20 }, // the Rossio's far side
  { x: 10, y: 135, h: 40, r: 22 }, // São Pedro de Alcântara
  { x: 150, y: 135, h: 44, r: 24 }, // Graça
  { x: 215, y: 70, h: 26, r: 22 }, // Santa Apolónia's hill
  { x: -52, y: 45, h: 36, r: 20 }, // Santa Catarina
];
const RISE_BACK = 88, // how high the land gets to the north and the west, behind the map
  RISE_EAST = 34; // and to the east, in front of it: rising fast there it would stand in front of the map
// The land's height at a point of it, in pixels: rising away from the map, level at the shore.
export function landHeight(x, y) {
  const back = Math.hypot(Math.max(y - W.y1, 0), Math.max(W.x0 - x, 0)),
    east = Math.max(x - W.x1, 0);
  let z = RISE_BACK * (1 - Math.exp(-back / 45)) + RISE_EAST * (1 - Math.exp(-east / 40));
  const ramp = between(0, 12, past(x, y));
  for (const c of HILLS) z += c.h * Math.exp(-((x - c.x) ** 2 + (y - c.y) ** 2) / (2 * c.r * c.r)) * ramp;
  return z * between(0, 12, y - farShore(x));
}
// How much rock and scrub shows through, on the castle's hill and the Carmo's.
const hillside = (x, y) => Math.max(Math.exp(-((x - CASTELO.x) ** 2 + (y - CASTELO.y) ** 2) / (2 * 11 * 11)), 0.75 * Math.exp(-((x - CARMO.x) ** 2 + (y - CARMO.y) ** 2) / (2 * 9 * 9)));

// The skyline, as a height on the screen at a given screen x: flatter than the map's north edge, so that edge's line does
// not go on in it. Far to the west the land is a strip between the river and it.
const CREST = [
  [-1200, -860],
  [300, -900],
  [1300, -930],
  [2300, -770],
  [3200, -560],
  [4300, -340],
  [5300, -150],
  [6600, 100],
];
export function crest(sx) {
  if (sx < CREST[0][0]) return sx / 2 - 260;
  let i = 1;
  while (i < CREST.length - 1 && CREST[i][0] < sx) i++;
  const [a, b] = [CREST[i - 1], CREST[i]],
    k = between(a[0], b[0], sx);
  return a[1] + (b[1] - a[1]) * k * k * (3 - 2 * k) + (noise(sx * 0.004, 2, 72) - 0.5) * 110 + (noise(sx * 0.017, 5, 72) - 0.5) * 34;
}

// How far a thing has gone into the air: by its distance from the map, and always as it nears the skyline, which is the
// furthest thing there is.
const FADE_AT = 66,
  GONE_AT = 104;
const CREST_FADE = 620, // over how many pixels below the skyline
  CREST_MOST = 0.78,
  NEAR_AIR = 0.24, // what the nearest of it has: a far thing is never as clear as the city
  EAST_AIR = 0.32; // and more past the east edge, where it lies in front of the map and might be taken for part of it
function airOver(x, y, sy) {
  const byDist = between(FADE_AT, GONE_AT, past(x, y));
  const byCrest = CREST_MOST * (1 - between(0, CREST_FADE, sy - crest(TW * (x + y))));
  const least = x > W.x1 && y < W.y1 ? EAST_AIR : NEAR_AIR;
  // (the two hills stand out of it: else a landmark near the skyline floats, with nothing under it)
  return Math.max(least, Math.max(byDist, byCrest) * (1 - 0.85 * hillside(x, y)));
}

// ---- the plain houses ----
const TIERS = [
  { clay: "#b8876f", wall: "#b5ab98", to: 34 },
  { clay: "#b7a08e", wall: "#b9b4a6", to: 64 },
  { clay: "#b9b5a8", wall: "#bfc0b5", to: GONE_AT },
];
// Houses wall to wall in blocks, a narrow street between: about 96 x 48 on the screen each.
const HOUSE = 3.3,
  STREET_W = 1.3,
  ACROSS = 4, // houses to a block, along x
  DEEP = 3; // and along y
const REACH = { x0: -125, x1: 290, y0: -30, y1: 240 };
export const BACKDROP = { x0: -2100, y0: -1200, scale: 3, w: Math.ceil((6500 + 2100) / 3), h: Math.ceil((2400 + 1200) / 3) };

const LANDMARKS = [CASTELO, CARMO, SE];
// (Each keeps its hilltop clear of houses.)
const CLEAR = { castelo: 16, carmo: 11, se: 8 };
const clearOf = (x, y) => LANDMARKS.every((l) => Math.hypot(x - l.x, y - l.y) > CLEAR[l.name]);

function placeHouses(tiers, lights) {
  const px = ACROSS * HOUSE + STREET_W,
    py = DEEP * HOUSE + STREET_W,
    nx = Math.ceil((REACH.x1 - REACH.x0) / px),
    ny = Math.ceil((REACH.y1 - REACH.y0) / py);
  for (let J = 0; J < ny; J++)
    for (let I = 0; I < nx; I++) {
      const ox = REACH.x0 + I * px + (hash(I, J, 75) - 0.5) * 0.8,
        oy = REACH.y0 + J * py + (hash(I, J, 76) - 0.5) * 0.8;
      for (let b = 0; b < DEEP; b++)
        for (let a = 0; a < ACROSS; a++) {
          const i = I * ACROSS + a,
            j = J * DEEP + b;
          if (hash(i, j, 86) < 0.07) continue; // a yard
          const x0 = ox + a * HOUSE,
            y0 = oy + b * HOUSE,
            x1 = x0 + HOUSE,
            y1 = y0 + HOUSE,
            cx = x0 + HOUSE / 2,
            cy = y0 + HOUSE / 2,
            dist = past(cx, cy);
          if (x1 > W.x0 - 0.3 && x0 < W.x1 + 0.3 && y1 > W.y0 - 0.3 && y0 < W.y1 + 0.3) continue; // the map's own
          if (dist > GONE_AT || y0 < farShore(x0) + 1.5 || y0 < farShore(x1) + 1.5 || !clearOf(cx, cy)) continue;
          const z = landHeight(cx, cy),
            eave = 16 + hash(i, j, 77) * 14,
            cap = 9 + hash(i, j, 78) * 5;
          // the line of its back on the screen is what goes against the skyline
          if (TH * (x0 - y1) - z < crest(TW * (x0 + y1))) continue;
          // in front of the map: no roof reaches back over its edge (the ground's first tiles are then a broad street)
          if (y0 < W.y1 && x1 > W.x1 && x0 < W.x1 + (z + eave + cap) / 16) continue;
          // no house stands over a landmark
          if (LANDMARKS.some((l) => Math.hypot(cx - l.x, cy - l.y) < 30 && z + eave + cap >= l.rise)) continue;
          const k = dist + (hash(i, j, 79) - 0.5) * 8,
            tier = k < TIERS[0].to ? 0 : k < TIERS[1].to ? 1 : 2;
          tiers[tier].boxes.push({ x0, y0, x1, y1, z, eave, cap, air: airOver(cx, cy, TH * (cx - cy) - z), tone: hash(i, j, 80) });
          // a few windows lit at night: never close to the map, whose roofs might stand in front of them
          if (dist > 14 && dist < 70 && hash(i, j, 81) < 0.09) lights.push([Math.round(TW * (x1 + y0 + HOUSE * 0.4)), Math.round(TH * (x1 - y0 - HOUSE * 0.4) - z - eave * 0.55)]);
        }
    }
  for (const t of tiers) t.boxes.sort((a, b) => a.x0 - a.y1 - (b.x0 - b.y1));
}

// What makes the far city: its tiers of plain houses, back to front, the three landmarks, and where a few lights are.
// The same every time.
export function backdropLayout() {
  const tiers = TIERS.map((t) => ({ clay: t.clay, wall: t.wall, boxes: [] })),
    lights = [];
  placeHouses(tiers, lights);
  return {
    tiers,
    lights,
    landmarks: LANDMARKS.map((l) => ({ ...l, z: landHeight(l.x, l.y) })),
  };
}

// ---- how it is drawn ----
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
  const air = (c) => css(mix(c, AIR, b.air));
  const clay = shade(hex(tier.clay), 0.93 + b.tone * 0.14),
    wall = shade(hex(tier.wall), 0.97 + b.tone * 0.05);
  const foot = b.z - 6; // (the land falls away a little in front of it)
  block(g, { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, z: foot, h: b.eave + 6 }, air(wall), air(shade(wall, 0.82)));
  hipRoof(g, b.x0, b.y0, b.x1, b.y1, b.z + b.eave, b.cap, { south: air(clay), east: air(shade(clay, 0.86)), back: air(shade(clay, 0.76)) });
}

// The ground under the far city: streets gone pale with distance, rock and scrub on the two hills. In coarse quads,
// lit a little by which way they face.
const STREET = hex("#8d8473"), // in the shade of the houses, mostly
  ROCK = hex("#8f846e"),
  SCRUB = hex("#5f6b42"),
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
    const zs = [landHeight(x, y), landHeight(x + step, y), landHeight(x + step, y + step), landHeight(x, y + step)];
    poly(g, [P(x, y, zs[0]), P(x + step, y, zs[1]), P(x + step, y + step, zs[2]), P(x, y + step, zs[3])], css(mix(lit, AIR, airOver(cx, cy, TH * (cx - cy) - z))));
  }
  g.restore();
}
// The wall along the far shore: pale stone a little above the water, in the air's colour the further it runs.
function shoreWall(g) {
  for (let x = REACH.x0 - 40; x < REACH.x1 + 40; x += 4) {
    if (x > W.x0 - 4 && x < W.x1) continue;
    const dist = Math.abs(x < W.x0 ? W.x0 - x : x - W.x1),
      c = mix(hex("#b3a88f"), AIR, between(20, GONE_AT, dist)),
      y0 = farShore(x),
      y1 = farShore(x + 4);
    poly(g, [P(x, y0, 0), P(x + 4, y1, 0), P(x + 4, y1, WATER_Z), P(x, y0, WATER_Z)], css(shade(c, 0.86)));
  }
}

// Its masonry after castle() in buildings.js: pale rubble above dark rock.
const MASONRY = hex("#b2a78d"),
  STONE = hex("#ada591");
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
function fort(g, x0, y0, x1, y1, z, h, air) {
  const c = mix(MASONRY, AIR, air),
    south = css(c),
    east = css(shade(c, 0.7)),
    top = css(shade(c, 0.86));
  block(g, { x0, y0, x1, y1, z, h }, south, east, top);
  merlons(g, x0, y1, x1, y1, z + h, east); // the far sides first
  merlons(g, x0, y0, x0, y1, z + h, south);
  merlons(g, x0, y0, x1, y0, z + h, south);
  merlons(g, x1, y0, x1, y1, z + h, east);
}
// The rock a landmark stands on: no plinth, a broken foot running down into the hill.
function rockUnder(g, x0, y0, x1, y1, z, drop, rock, top) {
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
  poly(g, south, css(rock));
  poly(g, east, css(shade(rock, 0.74)));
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
    air = 0.16,
    top = l.rise - z, // the keep's top
    rock = mix(ROCK, AIR, air);
  // pines on the slopes, in clumps, from the back to the front, darker than anything round them
  const pines = [];
  for (let n = 0; n < 150; n++) {
    const a = hash(n, 1, 87) * 6.283,
      r = 8 + hash(n, 2, 87) * 5.5,
      tx = x + Math.cos(a) * r * 1.2,
      ty = y + Math.sin(a) * r;
    if (noise(tx * 0.3, ty * 0.3, 89) > 0.42) pines.push([tx, ty, hash(n, 3, 87)]);
  }
  pines.sort((a, b) => a[0] - a[1] - (b[0] - b[1]));
  for (const [tx, ty, v] of pines) {
    const p = P(tx, ty, landHeight(tx, ty));
    const leaf = mix(shade(PINE, 0.8 + v * 0.25), AIR, air + 0.06);
    g.fillStyle = css(leaf);
    g.beginPath();
    g.ellipse(p[0], p[1] - 8, 8 + v * 3, 6 + v * 2, 0, 0, 6.283);
    g.fill();
    g.fillStyle = css(shade(leaf, 1.22)); // lit from above
    g.beginPath();
    g.ellipse(p[0] - 1, p[1] - 10.5, 5 + v * 2, 3.2, 0, 0, 6.283);
    g.fill();
  }
  // the rock it stands on, showing below the walls
  rockUnder(g, x - 9, y - 6.5, x + 9, y + 6.5, z, 40, rock, css(mix(mix(ROCK, SCRUB, 0.5), AIR, air)));
  const wall = top * 0.46,
    tower = top * 0.72,
    X = 7.6,
    Y = 5;
  // far walls and towers, then the keep, then the near ones
  fort(g, x - X, y + Y - 0.8, x + X, y + Y, z, wall, air);
  fort(g, x - X, y - Y, x - X + 0.8, y + Y, z, wall, air);
  fort(g, x - X - 0.8, y + Y - 1.6, x - X + 1.4, y + Y + 0.6, z, tower, air);
  fort(g, x - 0.8, y + Y - 1.6, x + 1.4, y + Y + 0.6, z, tower, air);
  fort(g, x + X - 1.4, y + Y - 1.6, x + X + 0.8, y + Y + 0.6, z, tower, air);
  fort(g, x - 3.6, y - 1.2, x - 0.2, y + 2.2, z, top, air - 0.04); // the keep, the tallest
  slits(g, x - 3.6, y - 1.2, x - 0.2, y + 2.2, z, top, css(mix(hex("#4d4638"), AIR, air)));
  fort(g, x + 1.4, y - 2.2, x + 3.6, y, z, tower * 0.9, air - 0.02);
  fort(g, x + X - 0.8, y - Y, x + X, y + Y, z, wall, air);
  fort(g, x - X, y - Y, x + X, y - Y + 0.8, z, wall, air);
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
    air = 0.16,
    c = mix(STONE, AIR, air),
    south = css(c),
    east = css(shade(c, 0.8)),
    inner = css(shade(c, 0.74)),
    sky = HAZE,
    h = l.rise - z,
    x0 = x - 8,
    x1 = x + 5,
    y0 = y - 2.6,
    y1 = y + 2.6,
    bays = 4;
  const rock = mix(mix(ROCK, SCRUB, 0.3), AIR, air);
  rockUnder(g, x0 - 1, y0 - 1, x1 + 4, y1 + 1, z, 30, rock, css(mix(rock, STONE, 0.3)));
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
  poly(g, [P(x0, y0, z + 1), P(x1, y0, z + 1), P(x1, y1, z + 1), P(x0, y1, z + 1)], css(mix(mix(SCRUB, ROCK, 0.5), AIR, air)));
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
    lancet(g, (u, v) => P(u, y0, v), a, b, z + low * 0.22, z + low * 0.86, inner);
  }
  // the chancel: lower, whole, its walls still with lancets
  chancel(g, x1, y0 + 0.5, x1 + 3.2, y1 - 0.5, z, h * 0.9, south, east, inner);
}
function chancel(g, x0, y0, x1, y1, z, h, south, east, dark) {
  block(g, { x0, y0, x1, y1, z, h }, south, east, dark);
  lancet(g, (u, v) => P(x1, u, v), y0 + 0.6, y0 + 1.6, z + h * 0.3, z + h * 0.88, dark);
  lancet(g, (u, v) => P(x1, u, v), y1 - 1.6, y1 - 0.6, z + h * 0.3, z + h * 0.88, dark);
  lancet(g, (u, v) => P(u, y0, v), x0 + 0.8, x1 - 0.8, z + h * 0.3, z + h * 0.88, dark);
}
// The Sé: a fortress of a cathedral, two square towers with battlements at its west end, the nave running east from them.
function se(g, l) {
  const { x, y, z } = l,
    air = 0.2,
    h = l.rise - z,
    x0 = x - 5,
    x1 = x + 6,
    y0 = y - 2.2,
    y1 = y + 2.2,
    c = mix(STONE, AIR, air),
    clay = mix(hex("#a97660"), AIR, air);
  const dark = css(mix(hex("#4d4638"), AIR, air));
  fort(g, x0, y + 1, x0 + 2.8, y + 3.8, z, h, air);
  slits(g, x0, y + 1, x0 + 2.8, y + 3.8, z, h, dark);
  block(g, { x0: x0 + 1.4, y0, x1, y1, z, h: h * 0.42 }, css(c), css(shade(c, 0.74)));
  hipRoof(g, x0 + 1.4, y0, x1, y1, z + h * 0.42, 14, { south: css(clay), east: css(shade(clay, 0.86)), back: css(shade(clay, 0.76)) });
  fort(g, x0, y - 3.8, x0 + 2.8, y - 1, z, h, air);
  slits(g, x0, y - 3.8, x0 + 2.8, y - 1, z, h, dark);
}
const DRAW = { castelo, carmo, se };

// One canvas, of BACKDROP's size: transparent over the air and over the river.
export function renderBackdrop(layout) {
  const c = new OffscreenCanvas(BACKDROP.w, BACKDROP.h),
    g = c.getContext("2d");
  g.setTransform(1 / BACKDROP.scale, 0, 0, 1 / BACKDROP.scale, -BACKDROP.x0 / BACKDROP.scale, -BACKDROP.y0 / BACKDROP.scale);
  ground(g);
  shoreWall(g);
  // everything from the back to the front, the three landmarks with the rest
  const all = [];
  layout.tiers.forEach((t) => {
    for (const b of t.boxes) all.push({ depth: b.x0 - b.y1, draw: () => house(g, b, t) });
  });
  for (const l of layout.landmarks) all.push({ depth: l.x - l.y, draw: () => DRAW[l.name](g, l) });
  all.sort((a, b) => a.depth - b.depth);
  for (const o of all) o.draw();
  return c;
}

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
  LOW_SUN_DIM = 0.5, // and how much of that darkening it takes then: else it outshines the city, whose walls are turned from the sun
  LIGHT = "#e9b866";
// How much of the far city shows through the air at this hour, and how much darker the land and air are.
export const farClearness = (low) => 1 - LOW_SUN_AIR * low;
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
// A few windows, over the tint: a speck of warm light. (`lights`: on the screen of the map, flat pairs.)
export function drawFarLights(ctx, v, lights, dark) {
  if (dark < 0.3 || !lights) return;
  const size = Math.max(2, Math.round(v.s * 2));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = (dark - 0.3) / 0.7;
  ctx.fillStyle = LIGHT;
  for (let n = 0; n < lights.length; n += 2) {
    const sx = lights[n],
      sy = lights[n + 1];
    if (sx < v.x0 || sx > v.x1 || sy < v.y0 || sy > v.y1) continue;
    ctx.fillRect(Math.round(sx * v.s + v.ox), Math.round(sy * v.s + v.oy), size, size);
  }
  ctx.restore();
}
