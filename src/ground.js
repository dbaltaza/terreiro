// Ground, quay walls and water surface, rendered into screen chunks.
import { TW, TH, hash, noise, shade, mix, hex, frac, BAYER } from "./iso.js";
import { W, M, R, NX, NY, mat, matAt, groundH, WATER_Z, shoreY, waterAt } from "./world.js";

export const CHUNK = 256;
const BELOW = 40; // how far below the map a ray may go: a step runs down under the water

const C = {
  gravel: [hex("#dcd2b6"), hex("#d3c8aa"), hex("#e3dac0")],
  sand: [hex("#cfb98f"), hex("#c6af84"), hex("#d7c39b")],
  cobble: [hex("#9a8f7d"), hex("#928776"), hex("#a39884")], // (stones close in tone, and joints not far from them: at zoom 1 and less it is a street, not a woven mat)
  gap: hex("#857a69"),
  quay: hex("#cdc4ad"),
  quayLine: hex("#a59c86"),
  earth: [hex("#8f7457"), hex("#836a4f"), hex("#9b8061")],
  plank: hex("#9a6a3e"),
  plankD: hex("#6e4a33"),
  beach: hex("#b39d73"),
  wet: hex("#8d7c5c"),
  grass: [hex("#646b31"), hex("#505f2b"), hex("#727a39")],
  site: [hex("#a48a68"), hex("#968060"), hex("#b29875")],
  contact: hex("#2b4a55"), // the line where a quay wall meets the water
  underWall: hex("#2a4f5c"), // and the dark it throws down it, here and there
  wallStone: hex("#b3a88f"),
  algae: hex("#55684a"),
};


// Building heights on the ground grid; a point is in shade if a building stands between it and the sun.
let casters = null;
export function setShadowCasters(heights) {
  casters = heights;
}
// The shadows of the moment, for a sun as time.js gives it: how much of the sun each point of the ground
// loses, on a grid twice as fine as the heights' (0 to 255). The sun is not a point: three rays go to its
// middle and its two edges, so a shadow's edge is sharp at the foot of what throws it and opens into a
// penumbra further off. Only level ground takes a shadow: not the river, the beach's slope or the steps.
export const SHADE_R = R * 2; // (the heights too: a chimney is two or three cells across, and throws its own shadow)
const LIMB = 0.06; // half the sun's width as it comes through the air, in radians (wider than the true one: it must show)
const FW = NX * 2,
  FH = NY * 2;
const next = (t) => t + (t < 1.5 ? 0.125 : t < 5 ? 0.25 : 0.5); // (finer near: it is near that what is small can be in the way)
const raysOf = (sun) => [0, LIMB, -LIMB].map((a) => [sun.dx * Math.cos(a) - sun.dy * Math.sin(a), sun.dx * Math.sin(a) + sun.dy * Math.cos(a)]);
function tallestCaster() {
  let most = 0;
  for (let n = 0; n < casters.length; n++) if (casters[n] > most) most = casters[n];
  return most;
}
export function shadeMap(sun) {
  const out = new Uint8Array(FW * FH);
  const level = new Uint8Array(NX * NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) level[j * NX + i] = groundH(W.x0 + (i + 0.5) / R, W.y0 + (j + 0.5) / R) === 0 ? 1 : 0;
  const reach = Math.min(tallestCaster() / sun.rise, 14); // no shadow runs further than that
  const rays = raysOf(sun);
  // With the sun low a long edge runs at a shallow slant over the grid, and its cells show as steps (16-20 px teeth at zoom
  // 2). So each cell looks for the sun from a point moved across the sun's way by an ordered dither, up to a cell either
  // side: the edge is stippled over two cells instead. Not with the sun high, where the shadows are short and sharp.
  const n = Math.hypot(sun.dx, sun.dy) || 1,
    stip = (2 / SHADE_R) * Math.min(1, Math.max(0, (9 - sun.rise) / 4)),
    sx = (-sun.dy / n) * stip,
    sy = (sun.dx / n) * stip;
  for (let j = 0; j < FH; j++)
    for (let i = 0; i < FW; i++) {
      if (!level[(j >> 1) * NX + (i >> 1)] || casters[j * FW + i] > 0) continue;
      const d = stip ? (BAYER[(j & 3) * 4 + (i & 3)] + 0.5) / 16 - 0.5 : 0,
        x = W.x0 + (i + 0.5) / SHADE_R + sx * d,
        y = W.y0 + (j + 0.5) / SHADE_R + sy * d;
      let hits = 0;
      for (let k = 0; k < 3; k++) {
        const [dx, dy] = rays[k];
        for (let t = 0.125; t < reach; t = next(t)) {
          const a = Math.floor((x + dx * t - W.x0) * SHADE_R),
            b = Math.floor((y + dy * t - W.y0) * SHADE_R);
          if (a < 0 || b < 0 || a >= FW || b >= FH) break;
          if (casters[b * FW + a] > t * sun.rise) {
            hits++;
            break;
          }
        }
      }
      out[j * FW + i] = hits * 85;
    }
  return out;
}
// The light on something standing on the ground, given its picture's place and the height of the surface seen
// at each of its pixels (below zero where there is none). The rays start from that height, so a shadow climbs
// it only as high as the sun lets it. `rect`: its own ground, which does not shade it. `kinds`: which way each
// pixel faces (1 a south wall, 2 an east wall, 3 to 6 the south, east, west and north slopes of a roof, 7 flat):
// a wall turned from the sun is in its own shade and dims as the sun comes round to graze it; a roof's slope
// the same, more gently, for it still has the sky. `unders`: how far below its eaves a wall's pixel is: the
// cornice stands out from the wall and throws a strip of shadow down it, deeper the higher the sun.
const CORNICE = { lip: 2.5, out: 0.2 };
export function shadeOver(sun, { sx, sy, w, h, zs, rect, kinds, unders }) {
  const out = new Uint8Array(w * h);
  const most = tallestCaster();
  const rays = raysOf(sun);
  const facing = [0, -sun.dy, sun.dx, -sun.dy, sun.dx, -sun.dx, sun.dy, 1];
  const bias = kinds ? 2 : 0; // (the cells of a roof are coarser than its slope: it must not shade itself in steps)
  const strip = CORNICE.lip + CORNICE.out * sun.rise;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const n = j * w + i,
        z = zs[n];
      if (z < 0) continue;
      const kind = kinds ? kinds[n] : 7;
      let dim = 0;
      if (kinds) {
        const f = facing[kind];
        if (kind <= 2) {
          if (f <= 0) {
            out[n] = 255; // turned from the sun
            continue;
          }
          dim = (1 - f) * 190;
          if (unders && unders[n] >= CORNICE.lip && unders[n] < strip) {
            out[n] = 255; // in the shadow of its cornice
            continue;
          }
        } else if (kind < 7) dim = (1 - (0.62 + 0.38 * f)) * 200;
      }
      const A = (sx + i + 0.5) / TW,
        B = (sy + j + 0.5 + z) / TH;
      // (a wall's rays start just outside it: its own cells are not in the way)
      const x = (A + B) / 2 + (kind === 2 ? 0.08 : 0),
        y = (A - B) / 2 - (kind === 1 ? 0.08 : 0),
        reach = Math.min((most - z) / sun.rise, 14);
      let hits = 0;
      for (const [dx, dy] of rays)
        for (let t = 0.125; t < reach; t = next(t)) {
          const a = Math.floor((x + dx * t - W.x0) * SHADE_R),
            b = Math.floor((y + dy * t - W.y0) * SHADE_R);
          if (a < 0 || b < 0 || a >= FW || b >= FH) break;
          if (rect) {
            // (it does not shade itself: what it throws is for everything else)
            const px = x + dx * t,
              py = y + dy * t;
            if (px >= rect[0] && px < rect[2] && py >= rect[1] && py < rect[3]) continue;
          }
          if (casters[b * FW + a] > z + t * sun.rise + bias) {
            hits++;
            break;
          }
        }
      out[n] = Math.max(hits * 85, dim);
    }
  return out;
}
function shadePicture(shade, w, h, [r, g, b]) {
  const canvas = new OffscreenCanvas(w, h),
    ctx = canvas.getContext("2d"),
    img = ctx.createImageData(w, h),
    px = img.data;
  for (let n = 0; n < shade.length; n++) {
    if (!shade[n]) continue;
    px[n * 4] = r;
    px[n * 4 + 1] = g;
    px[n * 4 + 2] = b;
    px[n * 4 + 3] = shade[n];
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
export const renderShadeOver = (sun, r) => shadePicture(shadeOver(sun, r), r.w, r.h, sun.tint);
// The same as a picture, to be multiplied over the ground as it is drawn, and the map itself.
export function renderShadows(sun) {
  const shade = shadeMap(sun);
  return { canvas: shadePicture(shade, NX * 2, NY * 2, sun.tint), shade };
}

// Distance to land in tiles, for the colour of the water (chamfer distance, 4 cells per tile).
const SD = 4;
let shoreD, shoreFar;
export function buildShore() {
  const nx = (W.x1 - W.x0) * SD,
    ny = (W.y1 - W.y0) * SD;
  const near = (shoreD = new Float32Array(nx * ny));
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) shoreD[j * nx + i] = waterAt(W.x0 + (i + 0.5) / SD, W.y0 + (j + 0.5) / SD) ? 1e9 : 0; // shown or not: the river's bands run on under the cut
  const pass = (j0, j1, dj, i0, i1, di) => {
    for (let j = j0; j !== j1; j += dj)
      for (let i = i0; i !== i1; i += di) {
        const n = j * nx + i;
        let v = shoreD[n];
        for (const [a, b, w] of [[-di, 0, 1], [0, -dj, 1], [-di, -dj, 1.414], [di, -dj, 1.414]]) {
          const ii = i + a,
            jj = j + b;
          if (ii >= 0 && jj >= 0 && ii < nx && jj < ny) v = Math.min(v, shoreD[jj * nx + ii] + w);
        }
        shoreD[n] = v;
      }
  };
  const chamfer = (field) => {
    shoreD = field;
    pass(0, ny, 1, 0, nx, 1);
    pass(ny - 1, -1, -1, nx - 1, -1, -1);
    return field;
  };
  // Out in the river a tone goes by the distance to the shore itself, not to what stands out from it on legs or runs down
  // into deep water: else the tones go round a pier in a tongue, like the lines of a map.
  const open = shoreD.slice();
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const m = matAt(W.x0 + (i + 0.5) / SD, W.y0 + (j + 0.5) / SD);
      if (m === M.PIER || m === M.STEPS) open[j * nx + i] = 1e9;
    }
  shoreFar = blurred(chamfer(open), nx, ny, 8);
  chamfer(near);
}
// A field with its creases taken out: where the distance to two parts of the shore meets it folds sharply, and that fold
// would show as a corner in the tones. (A box blur, twice, each way: `r` cells either side.)
function blurred(from, nx, ny, r) {
  let a = from,
    out;
  for (let k = 0; k < 2; k++) {
    out = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) {
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += a[j * nx + Math.max(0, Math.min(nx - 1, i))];
      for (let i = 0; i < nx; i++) {
        out[j * nx + i] = sum / (2 * r + 1);
        sum += a[j * nx + Math.min(nx - 1, i + r + 1)] - a[j * nx + Math.max(0, i - r)];
      }
    }
    a = out;
    out = new Float32Array(nx * ny);
    for (let i = 0; i < nx; i++) {
      let sum = 0;
      for (let j = -r; j <= r; j++) sum += a[Math.max(0, Math.min(ny - 1, j)) * nx + i];
      for (let j = 0; j < ny; j++) {
        out[j * nx + i] = sum / (2 * r + 1);
        sum += a[Math.min(ny - 1, j + r + 1) * nx + i] - a[Math.max(0, j - r) * nx + i];
      }
    }
    a = out;
  }
  return out;
}
// A field read smoothly between its cells, so a tone's edge has no teeth, in tiles (99 off the map).
function shoreDist(field, x, y) {
  const nx = (W.x1 - W.x0) * SD,
    ny = (W.y1 - W.y0) * SD;
  const fx = (x - W.x0) * SD - 0.5,
    fy = (y - W.y0) * SD - 0.5,
    i = Math.floor(fx),
    j = Math.floor(fy);
  if (i < 0 || j < 0 || i + 1 >= nx || j + 1 >= ny) return 99;
  const u = fx - i,
    v = fy - j;
  return ((field[j * nx + i] * (1 - u) + field[j * nx + i + 1] * u) * (1 - v) + (field[(j + 1) * nx + i] * (1 - u) + field[(j + 1) * nx + i + 1] * u) * v) / SD;
}

const tri = (a, n) => a[Math.min(a.length - 1, Math.floor(n * a.length))];

// One rule for every ground: a flat base, and here and there a speck of a darker or paler tone, one or two
// pixels big (a cell of a sixteenth of a tile is about that on the screen), each only half as far from the
// base as the ground's own dark and light. Broad smooth patches read as camouflage from a distance.
function patches(x, y, k, base, dark, light) {
  const n = hash(Math.floor(x * 16), Math.floor(y * 16), k);
  if (n < 0.07) return mix(base, dark, 0.6);
  return light && n > 0.95 ? mix(base, light, 0.55) : base;
}

// How the two great squares are paved, which changes with the years (life.js sets the Praça's from
// pavingFor, and the chunks over the square are drawn again):
//   Praça do Comércio: the trodden earth of the Terreiro, white calçada from 1875, a car park
//   (1952–2010), then pale lioz slabs.  Rossio: earth, then from 1849 the black and white waves of
//   the "Mar Largo", the first calçada portuguesa.
// (`laid`: while the city is paving the Praça, how far the calçada has spread from where the masons
// began, PAVE_AT, from 0 to 1)
export const paving = { praca: "earth", rossio: "earth", squares: "earth", laid: 0, ribeira: "yard", footways: "lioz" };
export const PAVE_AT = [68, 14];
// the ground of the Ribeira das Naus: the yard, its slipways and its beach (a lawn and stone steps once it
// is given back to the city: paving.ribeira, set by life.js)
export const RIBEIRA_GROUND = [0, -4.5, 47, 14.5];
export const PRACA_AREA = [59, 3.5, 93, 36];
// The Praça's ground in a given year: trodden earth until it is paved, by the city's own work in the year
// `paved` or, if none was made, in 1875 as it was; the car park of 1952 to 2010; then the lioz slabs.
export function pavingFor(year, paved = null) {
  if (year >= 2010) return "stone";
  if (year >= 1952) return "parking";
  return year >= 1875 || (paved != null && year >= paved) ? "calcada" : "earth";
}
export const ROSSIO_AREA = [0, 0, 0, 0]; // (no Rossio in this scene)
const within = (a, x, y) => x >= a[0] && x < a[2] && y >= a[1] && y < a[3];
const STATUE_AT = [76, 20];
const P = {
  asphalt: [hex("#8d8a84"), hex("#85827c")],
  stripe: hex("#e9e5da"),
  lioz: [hex("#d9d3c4"), hex("#d2cbbb"), hex("#ded8ca")],
  liozLine: hex("#b4ab98"),
  wear: hex("#a39a8a"),
};
// The calçada's stones, about half a metre, in staggered rows: each its own shade of its stone, lit on one
// edge and shaded on the other so that it stands out, between dark joints.
const CALCADA = {
  white: { stone: [hex("#ebe5d6"), hex("#e2dbc9"), hex("#eee9dd"), hex("#d9d1be")], joint: hex("#b3a78e") },
  black: { stone: [hex("#55504a"), hex("#4a4641"), hex("#5d5852"), hex("#433f3a")], joint: hex("#36322e") },
  grey: { stone: [hex("#9a948a"), hex("#8f897f"), hex("#a39d93"), hex("#878177")], joint: hex("#6f6a62") },
};
function stones(x, y, pal) {
  const row = Math.floor(y * 2),
    u = x * 2 + (row & 1) * 0.5 + hash(row, 7, 37) * 0.3,
    col = Math.floor(u),
    fx = u - col,
    fy = y * 2 - row;
  if (fx < 0.1 || fy < 0.13) return pal.joint;
  const c = pal.stone[Math.floor(hash(col, row, 38) * pal.stone.length)];
  if (fx < 0.22) return shade(c, 1.05);
  if (fx > 0.88 || fy > 0.87) return shade(c, 0.91);
  return c;
}
// small square setts (the car park's), each a shade of its stone, with darker joints
function setts(x, y, pal) {
  const row = Math.floor(y * 3),
    cx = x * 3 + (row & 1) * 0.5;
  if (frac(cx) < 0.1 || frac(y * 3) < 0.1) return shade(pal[0], 0.88);
  const v = hash(Math.floor(cx), row, 31);
  return pal[v < 0.6 ? 0 : v < 0.85 ? 1 : 2] || pal[0];
}
function praca(x, y) {
  const [sx, sy] = STATUE_AT;
  const d = Math.hypot(x - sx, y - sy);
  const laid = paving.praca === "earth" && paving.laid > 0 && Math.hypot(x - PAVE_AT[0], y - PAVE_AT[1]) < paving.laid * 34;
  switch (laid ? "calcada" : paving.praca) {
    case "calcada": {
      // white stones, and drawn in black ones: a double frame inside the edges, a double ring round the
      // statue with a compass rose in it, and the two axes, from the arch to the quay and from wing to
      // wing, as a fine line with a lozenge every four metres; greyer where the most feet go
      const ink = calcadaInk(x, y, sx, sy, d);
      const c = stones(x, y, ink ? CALCADA[ink] : CALCADA.white);
      return !ink && trodden(x, y, sx) ? mix(c, P.wear, 0.22) : c;
    }
    case "parking": {
      // grey setts worn dark, the white lines of the bays in rows
      const c = setts(x, y, P.asphalt);
      const bay = frac((x - 61) / 2.2),
        row = Math.round((y - 6) / 2.6),
        dy = Math.abs(y - 6 - row * 2.6);
      if (x > 61 && x < 91 && y > 6 && y < 33.5 && dy < 1.05 && bay < 0.05 && d > 4.5) return P.stripe;
      return c;
    }
    case "stone": {
      // big pale slabs in a grid, darker bands every five slabs, and a ring round the statue
      const ux = x - sx,
        uy = y - sy;
      if (Math.abs(d - 5) < 0.18 || frac(ux / 10 + 0.5) < 0.02 || frac(uy / 10 + 0.5) < 0.02) return P.liozLine;
      if (frac(ux / 2) < 0.03 || frac(uy / 2) < 0.03) return shade(P.lioz[0], 0.94);
      return P.lioz[Math.floor(hash(Math.floor(ux / 2), Math.floor(uy / 2), 33) * 3)];
    }
  }
  // the Terreiro: trodden earth in broad soft patches, a pebble here and there, and the paths worn into it
  // by carts and feet, from the Rua Augusta down to the quay and across from the Alfândega to the Paço,
  // with the ruts of the cart wheels along them
  let c = mix(patches(x, y, 24, C.sand[0], C.sand[1], C.sand[2]), hex("#d4ae78"), 0.22); // (a little of the warm earth in it: in shade it goes grey else)
  if (hash(Math.floor(x * 12), Math.floor(y * 12), 25) > 0.997) return shade(c, 0.82);
  const wob = (noise(x * 0.25, y * 0.25, 23) - 0.5) * 1.6;
  const ns = x - sx + wob,
    ew = y - 26 + wob;
  if (Math.abs(ns) < 1.3 || Math.abs(ew) < 1) {
    c = shade(c, 0.94);
    if (Math.abs(Math.abs(ns) - 0.55) < 0.09 || Math.abs(Math.abs(ew) - 0.5) < 0.09) c = shade(c, 0.9);
  }
  return c;
}
// where the most feet go on the square: the same two ways as the paths worn into its earth
function trodden(x, y, sx) {
  const wob = (noise(x * 0.25, y * 0.25, 23) - 0.5) * 1.6;
  return Math.abs(x - sx + wob) < 1.1 || Math.abs(y - 26 + wob) < 0.8;
}
// Whether a point of the paved square is in its design, and in which stone: "black" or "grey" (false: white).
function calcadaInk(x, y, sx, sy, d) {
  const frame = Math.min(x - PRACA_AREA[0], PRACA_AREA[2] - x, y - PRACA_AREA[1], PRACA_AREA[3] - y);
  if ((frame > 1.4 && frame < 1.75) || (frame > 2.15 && frame < 2.5)) return "black";
  if ((d > 5.5 && d < 5.85) || (d > 6.25 && d < 6.6)) return "black";
  if (d < 5.5) {
    // the compass rose: eight points, the four great ones longer; each point half black and half grey
    const a = Math.atan2(y - sy, x - sx),
      seg = Math.PI / 4,
      k = Math.round(a / seg),
      off = a - k * seg,
      tip = k % 2 === 0 ? 5.1 : 3.6,
      edge = tip + (1.9 - tip) * Math.min(1, Math.abs(off) / (seg / 2));
    if (d < 0.55) return "black";
    return d < edge && (off > 0 ? "black" : "grey");
  }
  // the axes beyond the rings, with a lozenge every four metres
  if (frame > 2.5 && d > 6.6) {
    const ax = Math.abs(x - sx),
      ay = Math.abs(y - sy);
    if (ax < 0.16 || ay < 0.16) return "black";
    const lz = (along, across) => Math.abs(frac(along / 4 + 0.5) - 0.5) * 4 + across < 0.42;
    if (lz(y - sy, ax) || lz(x - sx, ay)) return "black";
  }
  return false;
}
// The Rossio's waves: bands of black and white setts that swell across the square.
function rossio(x, y) {
  if (paving.rossio !== "waves") return null;
  const wave = y + Math.sin(x * 1.05) * 0.55;
  return stones(x, y, frac(wave / 1.5) < 0.5 ? CALCADA.black : CALCADA.white);
}

// The Ribeira das Naus given back to the city: a lawn where the yard was, a broad walk of lioz along the
// river, the old slipways kept in pale stone with their outline in dark, and the beach become stone steps
// going down into the Tejo.
const LAWN = [hex("#6f8a3a"), hex("#648034"), hex("#7a9442")];
function riverside(m, x, y) {
  const stone = (k) => P.lioz[Math.floor(hash(Math.floor(x * 2), Math.floor(y * 2), k) * 3)];
  if (m === M.BEACH) {
    // the steps: a riser every half tile down to the water
    const f = frac((shoreY(x) - y) * 2);
    return f < 0.16 ? P.liozLine : f < 0.3 ? shade(P.lioz[0], 0.9) : stone(41);
  }
  if (m === M.SLIP) {
    // (the three slipways, four tiles wide every twelve from x = 9: their edges drawn in dark stone)
    const local = (((x - 9) % 12) + 12) % 12;
    return local < 0.14 || local > 3.86 ? shade(P.liozLine, 0.75) : frac(y * 2) < 0.06 ? P.liozLine : stone(42);
  }
  if (y < 1.6) return frac(x * 1.5) < 0.05 ? P.liozLine : stone(43); // the walk along the river
  return patches(x, y, 44, LAWN[0], LAWN[1], LAWN[2]);
}
// ---- Footways ----
// The Pombaline plan gave the streets of the Baixa raised footways along the house fronts, among the first in Europe: here, a
// strip of pale lioz slabs along every front on a street, 0.6 to 0.8 tile wide as the street is narrow or broad, ending in a
// 1 px dark kerb line, with a 1 px lit edge on it where its kerb faces the light (and the eye), south or east. They turn round
// the corners of the blocks, rounded. From about 1850 those of the Rua Augusta and of the streets round the Terreiro's arcaded
// wings are laid in calçada, white setts with a black wave along them. Drawn only: the street is walked as it was. Not on a
// square (the Terreiro's ground is its own), nor along the river front, nor in the arch's opening.
export const KERB = 1 / 16; // a pixel: a band a sixteenth of a tile across is a pixel tall on the screen, along x as along y
export const footwayWidth = (street) => (!street || (street > 2.25 && street < 2.75) ? 0.7 : street <= 2.25 ? 0.6 : 0.8);
export const CALCADA_WAYS = [
  [75, 36, 78, 92], // the Rua Augusta, from the arch
  [47, 12.5, 50, 47.5], // beside the Paço's wing
  [47, 45, 105, 47.5], // behind the north wing
  [102, 12.5, 105, 47.5], // beside the east wing
];
export const footwaysFor = (year) => (year >= 1850 ? "calcada" : "lioz");
export const waysHere = (x, y) => y >= 11 && !(x >= 74 && x < 79 && y >= 34.5 && y < 36.5);
const isFront = (m) => m === M.LOT || m === M.SITE;
// Worked out from the ground's materials once, and again whenever they change (groundChanged): for each cell of the street, how
// many cells to the nearest front west, east, south and north of it (0: none within 15), and the nearest outer corner of a block,
// with the footway widths of the two streets that meet at it.
let wayGrid = null;
export const groundChanged = () => (wayGrid = null);
function ways() {
  if (wayGrid) return wayGrid;
  const N = NX * NY,
    dW = new Uint8Array(N),
    dE = new Uint8Array(N),
    dS = new Uint8Array(N),
    dN = new Uint8Array(N),
    corner = new Int32Array(N),
    front = (i, j) => i >= 0 && j >= 0 && i < NX && j < NY && isFront(mat[j * NX + i]);
  for (let j = 0; j < NY; j++) {
    for (let i = 0, last = -99; i < NX; i++) front(i, j) ? (last = i) : i - last <= 15 && (dW[j * NX + i] = i - last);
    for (let i = NX - 1, next = 1e9; i >= 0; i--) front(i, j) ? (next = i) : next - i <= 15 && (dE[j * NX + i] = next - i);
  }
  for (let i = 0; i < NX; i++) {
    for (let j = 0, last = -99; j < NY; j++) front(i, j) ? (last = j) : j - last <= 15 && (dS[j * NX + i] = j - last);
    for (let j = NY - 1, next = 1e9; j >= 0; j--) front(i, j) ? (next = j) : next - j <= 15 && (dN[j * NX + i] = next - j);
  }
  const across = (d0, d1, n) => (d0[n] && d1[n] ? (d0[n] + d1[n] - 1) / R : 0); // how wide the street is there, in tiles
  const vx = [],
    vy = [],
    wx = [],
    wy = [],
    q = [],
    best = new Float32Array(N).fill(1e9);
  for (let J = 1; J < NY; J++)
    for (let I = 1; I < NX; I++) {
      // a vertex of the grid with a front in exactly one of the four cells round it: the outer corner of a block
      const f = [front(I - 1, J - 1), front(I, J - 1), front(I - 1, J), front(I, J)];
      if (f.filter(Boolean).length !== 1) continue;
      const k = f.indexOf(true),
        fx = k & 1 ? 1 : -1,
        fy = k & 2 ? 1 : -1; // (the block's side of it)
      const ci = (s) => (s < 0 ? I - 1 : I),
        cj = (t) => (t < 0 ? J - 1 : J);
      const v = vx.length;
      vx.push(W.x0 + I / R);
      vy.push(W.y0 + J / R);
      wx.push(footwayWidth(across(dW, dE, cj(fy) * NX + ci(-fx)))); // the footway along the block's side that runs along y, and its street
      wy.push(footwayWidth(across(dS, dN, cj(-fy) * NX + ci(fx))));
      q.push([-fx, -fy]);
      for (let j = J - 4; j < J + 4; j++)
        for (let i = I - 4; i < I + 4; i++) {
          if (i < 0 || j < 0 || i >= NX || j >= NY) continue;
          const d = (i + 0.5 - I) ** 2 + (j + 0.5 - J) ** 2;
          if (d < best[j * NX + i]) (best[j * NX + i] = d), (corner[j * NX + i] = v + 1);
        }
    }
  return (wayGrid = { dW, dE, dS, dN, corner, vx, vy, wx, wy, q, across });
}
// The footway at (x, y), or null: how far from the front (`d`, tiles) and how wide it is there (`w`), which way its kerb faces
// (nx, ny: from the front out into the street), and how far along it (`along`, tiles; NaN round a corner).
export function footwayAt(x, y) {
  if (matAt(x, y) !== M.STREET || !waysHere(x, y)) return null;
  const g = ways(),
    i = Math.floor((x - W.x0) * R),
    j = Math.floor((y - W.y0) * R),
    n = j * NX + i;
  let best = null;
  const take = (d, w, nx, ny, along) => {
    if (d >= 0 && d < w && (!best || d < best.d)) best = { d, w, nx, ny, along };
  };
  const sx = footwayWidth(g.across(g.dW, g.dE, n)),
    sy = footwayWidth(g.across(g.dS, g.dN, n));
  if (g.dW[n]) take(x - (W.x0 + (i - g.dW[n] + 1) / R), sx, 1, 0, y);
  if (g.dE[n]) take(W.x0 + (i + g.dE[n]) / R - x, sx, -1, 0, y);
  const south = W.y0 + (j - g.dS[n] + 1) / R; // (a front on the river side of y 11 has none: the Casa dos Bicos' back)
  if (g.dS[n] && south >= 11) take(y - south, sy, 0, 1, x);
  if (g.dN[n]) take(W.y0 + (j + g.dN[n]) / R - y, sy, 0, -1, x);
  const v = g.corner[n] - 1;
  if (v >= 0) {
    const rx = x - g.vx[v],
      ry = y - g.vy[v],
      r = Math.hypot(rx, ry);
    // round the corner, in the quarter away from the block: its width going from one street's footway to the other's
    if (r > 0 && rx * g.q[v][0] > 0 && ry * g.q[v][1] > 0) take(r, (g.wx[v] * rx * rx + g.wy[v] * ry * ry) / (r * r), rx / r, ry / r, NaN);
  }
  return best;
}
const FOOT = {
  lioz: [hex("#dcd6c7"), hex("#d5cebe"), hex("#e1dbcd")],
  joint: hex("#c4bcaa"),
  lit: hex("#f1ece0"),
  kerb: hex("#6f675a"),
  white: [hex("#e9e3d4"), hex("#e1dac8"), hex("#efeadf")],
  black: hex("#4d4842"),
};
const inCalcada = (x, y) => paving.footways === "calcada" && CALCADA_WAYS.some((a) => within(a, x, y));
function footway(fw, x, y) {
  const { d, w, nx, ny, along } = fw;
  if (d >= w - KERB) return FOOT.kerb;
  if (d >= w - 2 * KERB && nx - ny > 0.5) return FOOT.lit; // (its kerb towards the south or the east: lit, and seen)
  if (inCalcada(x, y)) {
    // small setts, white, and a black wave along the middle of the footway
    if (!Number.isNaN(along)) {
      const c = w / 2 + (w / 2 - 0.17) * Math.sin((along * 2 * Math.PI) / 1.6);
      if (Math.abs(d - c) < KERB) return FOOT.black;
    }
    const h = hash(Math.floor(x * 12), Math.floor(y * 12), 47);
    return FOOT.white[h < 0.7 ? 0 : h < 0.92 ? 1 : 2];
  }
  // lioz slabs laid across it, half a tile long, a fine joint between them
  if (Number.isNaN(along)) return FOOT.lioz[0];
  if (frac(along * 2) < KERB * 2) return FOOT.joint;
  const front = Math.round(nx ? (x - d * nx) * 4 : (y - d * ny) * 4); // (which front it runs along: the slabs of the two sides differ)
  return FOOT.lioz[Math.floor(hash(Math.floor(along * 2), front, 46) * 3)];
}

function top(m, x, y) {
  if (paving.ribeira === "public" && (m === M.YARD || m === M.SLIP || m === M.BEACH) && within(RIBEIRA_GROUND, x, y)) return riverside(m, x, y);
  switch (m) {
    case M.SQUARE: // trodden sand: flat, with a few broad worn patches
      if (within(PRACA_AREA, x, y)) return praca(x, y);
      if (within(ROSSIO_AREA, x, y)) return rossio(x, y) || C.sand[0];
      // the other squares: trodden earth, then from 1849 the white calçada
      if (paving.squares === "calcada") return stones(x, y, CALCADA.white);
      return patches(x, y, 1, C.sand[0], C.sand[1], C.sand[2]);
    case M.STREET: {
      const fw = footwayAt(x, y);
      if (fw) return footway(fw, x, y);
      // irregular cobbles: offset rows of stones about 1 m wide (between the footways a little darker and rougher, worn by the wheels)
      const row = Math.floor(y * 3),
        cx = x * 3 + (row % 2) * 0.5 + hash(row, 4) * 0.4;
      const fx = cx - Math.floor(cx),
        fy = y * 3 - row;
      const road = waysHere(x, y) ? (hash(Math.floor(cx), row, 39) < 0.2 ? 0.86 : 0.93) : 1;
      if (fx < 0.14 || fy < 0.2) return road < 1 ? shade(C.gap, 0.9) : C.gap;
      return shade(tri(C.cobble, hash(Math.floor(cx), row, 3)), road);
    }
    case M.QUAY: {
      const row = Math.floor(y * 1.5),
        cx = x * 0.75 + (row % 2) * 0.5;
      if (frac(cx) < 0.06 || frac(y * 1.5) < 0.1) return C.quayLine;
      return shade(C.quay, 0.96 + hash(Math.floor(cx), row, 5) * 0.08);
    }
    case M.STEPS:
      return frac((y * 4) / 3) < 0.12 ? C.quayLine : C.quay;
    case M.YARD:
      return patches(x, y, 6, C.earth[0], C.earth[1], C.earth[2]);
    case M.LOT: {
      // a yard or a courtyard: earth, and grass coming up in tufts, thicker where the noise says it is damper
      const n = hash(Math.floor(x * 16), Math.floor(y * 16), 6);
      const damp = 0.1 + 1.1 * Math.max(0, noise(x * 0.3, y * 0.3, 7) - 0.22);
      return n < damp ? mix(C.earth[1], C.grass[n < damp * 0.5 ? 1 : n < damp * 0.8 ? 0 : 2], 0.85) : C.earth[1];
    }
    case M.SLIP:
    case M.PIER: {
      const along = m === M.SLIP ? y : x;
      if (frac(along * 2) < 0.18) return C.plankD;
      if (m === M.SLIP && frac(x / 4) > 0.15 && frac(x / 4) < 0.85) return shade(C.earth[1], y < shoreY(x) ? 0.8 : 0.9);
      return shade(C.plank, 0.92 + hash(Math.floor(along * 2), Math.floor(x * 2), 8) * 0.12);
    }
    case M.BEACH:
      return shoreY(x) - y < 1.4 ? C.beach : shoreY(x) - y < 2.8 ? mix(C.beach, C.wet, 0.5) : C.wet; // flat bands, wetter towards the water
    case M.GRASS:
      return patches(x, y, 9, C.grass[0], C.grass[1], C.grass[2]);
    case M.GRAVEL: {
      // the raked gravel of a garden's walks: pale, fine, a darker stone here and there
      const c = patches(x, y, 27, C.gravel[0], C.gravel[1], C.gravel[2]);
      const h = hash(Math.floor(x * 16), Math.floor(y * 16), 28);
      return h > 0.93 ? shade(c, 0.9) : h < 0.04 ? shade(c, 1.05) : c;
    }
    case M.SITE: {
      // a plot cleared: bare earth, stones and bits of old wall left lying, weeds coming up
      const c = patches(x, y, 11, C.site[0], C.site[1], C.site[2]);
      const h = hash(Math.floor(x * 16), Math.floor(y * 16), 29);
      // (a third of the specks it had, and the weeds in two greens)
      if (h > 0.988) return shade(hex("#c9bea4"), 0.92 + (h - 0.988) * 3);
      if (h < 0.009) return mix(c, C.grass[h < 0.0045 ? 0 : 2], 0.7);
      // and grass coming up in soft drifts, where it is damper
      const g = 0.03 + 0.7 * Math.max(0, noise(x * 0.22, y * 0.22, 12) - 0.45);
      return hash(Math.floor(x * 16), Math.floor(y * 16), 30) < g ? mix(c, C.grass[hash(Math.floor(x * 8), Math.floor(y * 8), 31) < 0.5 ? 0 : 2], 0.8) : c;
    }
  }
  return C.sand[0];
}

// The Tagus: five tones of green-grey, a narrow pale rim at the shore and darker with distance, each running into the
// next through a 4 x 4 ordered dither on the pixel grid. `at`: how far from land a tone gives way to the next, `across`:
// over how many tiles. (The rim's is short: as wide as the others it is a halo round every pier. And the others are thin
// seams between flat tones: wide, most of the river was dither, a halftone print rather than water.)
export const WATER_TONES = ["#6f9fa3", "#4a8292", "#417585", "#386878", "#2f5f73"].map(hex);
export const WATER_STEPS = [
  { at: 0.35, across: 0.3 },
  { at: 4.5, across: 0.5 },
  { at: 14, across: 0.5 },
  { at: 24, across: 0.5 },
];
// `soft`: how many times further than that a tone takes to run into the next (not the rim's).
function toneIndex(dist, x, y, soft = 1) {
  const b = (BAYER[(Math.floor(y) & 3) * 4 + (Math.floor(x) & 3)] + 0.5) / 16;
  let k = 0;
  for (const s of WATER_STEPS) {
    if ((dist - s.at) / (k ? s.across * soft : s.across) + 0.5 <= b) break;
    k++;
  }
  return k;
}
export const waterTone = (dist, x, y, soft = 1) => WATER_TONES[toneIndex(dist, x, y, soft)];
// Ripples drawn on the still water: short level dashes, a lighter row with a darker one right under it, scattered by a hash
// on the pixel grid, thicker within 4 tiles of land and thinning offshore, none on the rim. (The swells and glints, drawn
// each frame, are what moves.) 1 on the lighter row, -1 on the darker, 0 elsewhere. `d`: how far from land, in tiles.
const RIPPLE_W = 14,
  RIPPLE_H = 6;
export function rippleAt(sx, sy, d) {
  if (d < 0.6) return 0;
  sx = Math.floor(sx);
  sy = Math.floor(sy); // (a pixel is sampled at its middle)
  const row = Math.floor(sy / RIPPLE_H),
    x = sx + Math.floor(hash(row, 0, 74) * RIPPLE_W),
    col = Math.floor(x / RIPPLE_W),
    u = x - col * RIPPLE_W,
    v = sy - row * RIPPLE_H;
  if (v !== 2 && v !== 3) return 0;
  const p = d < 4 ? 0.3 : Math.max(0.08, 0.3 - (d - 4) * 0.02);
  if (hash(col, row, 71) >= p) return 0;
  const from = Math.floor(hash(col, row, 72) * (RIPPLE_W - 5)),
    len = 3 + Math.floor(hash(col, row, 73) * 3);
  if (u < from || u >= from + len) return 0;
  return v === 2 ? 1 : -1;
}
// How many pixels a point of the water lies below a quay wall, straight down the screen: 0 if it is further than that.
// (A beach or the lowest step comes down to the water with no wall to speak of.)
const WALL_REACH = 8;
export function belowWall(x, y) {
  for (let n = 1; n <= WALL_REACH; n++) {
    const px = x - n / (2 * TH),
      py = y + n / (2 * TH),
      m = matAt(px, py);
    if (m === M.WATER) continue;
    return m !== -1 && groundH(px, py) >= WATER_Z + 3 ? n : 0;
  }
  return 0;
}
// Towards the map's east and west ends the bands run out, over 70 tiles: at the end there is only the deepest tone, which
// is the river beyond the map (backdrop.js). How much further from land that makes a point of the water seem, in tiles.
const RUNS_OUT = 70;
const runOut = (x) => Math.max(0, 1 - Math.min(x - W.x0, W.x1 - x) / RUNS_OUT);
export function riverRunsOut(x) {
  return runOut(x) ** 3 * 34;
}
// And they dissolve as they go, each tone into the next over many tiles: a band has no end to be seen.
export const runsOutSoft = (x) => 1 + 7 * runOut(x) ** 2; // (late: off the square and the quays the seams stay thin)
function water(x, y, sx, sy) {
  // the true distance for the rim, right against what stands in the water; past it the river's own, which wanders a little,
  // as a current does
  const near = shoreDist(shoreD, x, y),
    k = Math.min(1, Math.max(0, (near - 0.5) * 2)),
    out = riverRunsOut(x),
    far = shoreDist(shoreFar, x, y) + (noise(x * 0.045, y * 0.13, 52) - 0.5) * 4 * Math.min(1, near / 4) + out * (0.45 + 1.1 * noise(x * 0.07, y * 0.2, 54));
  const d = near + (far - near) * k * k * (3 - 2 * k),
    tone = toneIndex(d, sx, sy, runsOutSoft(x)),
    mark = rippleAt(sx, sy, d);
  // (a lighter row about two tones up, a darker about one and a half down: a mark has to be seen at zoom 0.5)
  const c = !mark ? WATER_TONES[tone] : mark > 0 ? mix(WATER_TONES[tone], WATER_TONES[0], 0.42) : shade(WATER_TONES[tone], 0.82);
  if (near > 1) return c;
  // under a quay wall: a dark line where it meets the water, and under it a broken band
  const n = belowWall(x, y);
  if (!n) return c;
  if (n === 1) return C.contact;
  const along = noise((x + y) * 0.8, 3, 53);
  return along > 0.4 && n <= 3 + along * 6 ? mix(c, C.underWall, 0.35) : c;
}

// Colour of a vertical face of the ground: quay walls and steps.
function face(x, y, z) {
  // quay wall: cut stone courses with weed at the waterline
  const u = x + y;
  if (z < WATER_Z + 2) return C.algae;
  const row = Math.floor(z / 2.5);
  if (frac(z / 2.5) < 0.28 || frac(u * 2 + (row & 1) * 0.5) < 0.08) return shade(C.wallStone, 0.78);
  return shade(C.wallStone, 0.94 + hash(Math.floor(u * 2 + (row & 1) * 0.5), row, 14) * 0.1);
}

const inWorld = (x, y) => x >= W.x0 && x < W.x1 && y >= W.y0 && y < W.y1;

// (The map has no cut edge: a ray that comes in through one of its sides finds nothing, and what is past the edge shows.)
export function pixel(sx, sy) {
  const A = sx / TW;
  const Bmin = Math.max(2 * W.x0 - A, A - 2 * W.y1),
    Bmax = Math.min(2 * W.x1 - A, A - 2 * W.y0);
  if (Bmin > Bmax) return null;
  const zt = Math.min(0, TH * Bmax - sy),
    zb = Math.max(-BELOW, TH * Bmin - sy);
  if (zt < zb) return null;
  let prevIn = false; // a ray that enters below the top came in through the map's side
  for (let z = Math.ceil(zt * 2) / 2; z >= zb - 0.5; z -= 0.5) {
    const B = (sy + z) / TH,
      x = (A + B) / 2,
      y = (A - B) / 2;
    if (!inWorld(x, y) || matAt(x, y) === -1) {
      prevIn = false; // off the map
      continue;
    }
    const h = groundH(x, y);
    if (z > h) {
      prevIn = true;
      continue;
    }
    // Hit. A surface if we came down onto it, a vertical face if we crossed into it sideways.
    if (z > h - 0.75 && (prevIn || z === 0)) {
      const m = matAt(x, y);
      if (m === M.WATER) return water(x, y, sx, sy);
      return top(m, x, y);
    }
    if (!prevIn) return null;
    const lit = matAt(x + 0.05, y) === M.WATER || matAt(x + 0.05, y) === -1 ? 0.78 : 0.95;
    return shade(face(x, y, z), lit);
  }
  return null;
}

export function screenBounds() {
  return {
    x0: TW * (W.x0 + W.y0),
    x1: TW * (W.x1 + W.y1),
    y0: TH * (W.x0 - W.y1) - 140,
    y1: TH * (W.x1 - W.y0) + BELOW + 2,
  };
}

export function renderGround() {
  buildShore();
  const b = screenBounds();
  const chunks = [];
  for (let cy = Math.floor(b.y0 / CHUNK); cy * CHUNK < b.y1; cy++)
    for (let cx = Math.floor(b.x0 / CHUNK); cx * CHUNK < b.x1; cx++) {
      const c = renderChunk(cx, cy);
      if (c) chunks.push(c);
    }
  return chunks;
}

// The chunks over a rectangle of the map, drawn again after the land there has changed.
export function renderGroundIn(x0, y0, x1, y1) {
  buildShore();
  const pts = [toS(x0, y0), toS(x1, y0), toS(x0, y1), toS(x1, y1)];
  const sx0 = Math.min(...pts.map((p) => p[0])) - 8,
    sx1 = Math.max(...pts.map((p) => p[0])) + 8,
    sy0 = Math.min(...pts.map((p) => p[1])) - 16,
    sy1 = Math.max(...pts.map((p) => p[1])) + BELOW + 16;
  const out = [];
  for (let cy = Math.floor(sy0 / CHUNK); cy * CHUNK < sy1; cy++) for (let cx = Math.floor(sx0 / CHUNK); cx * CHUNK < sx1; cx++) out.push(renderChunk(cx, cy) || { canvas: null, sx: cx * CHUNK, sy: cy * CHUNK });
  return out;
}
const toS = (x, y) => [TW * (x + y), TH * (x - y)];

export function renderChunk(cx, cy) {
  {
    {
      const canvas = new OffscreenCanvas(CHUNK, CHUNK);
      const ctx = canvas.getContext("2d");
      const img = ctx.createImageData(CHUNK, CHUNK);
      let any = false;
      for (let j = 0; j < CHUNK; j++)
        for (let i = 0; i < CHUNK; i++) {
          const c = pixel(cx * CHUNK + i + 0.5, cy * CHUNK + j + 0.5);
          if (!c) continue;
          const n = (j * CHUNK + i) * 4;
          img.data[n] = c[0];
          img.data[n + 1] = c[1];
          img.data[n + 2] = c[2];
          img.data[n + 3] = 255;
          any = true;
        }
      if (!any) return null;
      ctx.putImageData(img, 0, 0);
      return { canvas, sx: cx * CHUNK, sy: cy * CHUNK };
    }
  }
}
