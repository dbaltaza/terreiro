// Draws the sprites added for the Ribeira market, the works yard, the edicts and the later eras,
// pixel by pixel, and writes them as PNG files. No dependencies: node tools/make-sprites.mjs
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const OUT_DIR = new URL("../assets/sprites/", import.meta.url);
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const OUTLINE = hex("#2a1e1f");
const sh = (c, f) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * f))));

// ---- PNG ----
const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (buf) => {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

// ---- a small pixel canvas ----
class Pix {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.c = new Array(w * h).fill(null);
  }
  put(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h && c) this.c[y * this.w + x] = c;
  }
  get(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.c[y * this.w + x] : null;
  }
  rect(x0, y0, x1, y1, c) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.put(x, y, c);
  }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (let i = 0; i <= n; i++) this.put(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
  }
  poly(pts, c) {
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
      for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i],
            [xj, yj] = pts[j];
          if (yi > y + 0.5 !== yj > y + 0.5 && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) this.put(x, y, typeof c === "function" ? c(x, y) : c);
      }
  }
  // An axis-aligned box in the map's 2:1 projection. (ox, oy) is the screen point of its south-west
  // ground corner; a and b are its sizes along x and y in screen half-steps; h its height in pixels.
  box(ox, oy, a, b, h, col, o = {}) {
    const X = [2 * a, a],
      Y = [2 * b, -b];
    const p = (u, v, z) => [ox + X[0] * u + Y[0] * v, oy + X[1] * u + Y[1] * v - z];
    const top = o.top || sh(col, 1.12),
      south = o.south || col,
      east = o.east || sh(col, 0.78);
    this.poly([p(0, 0, 0), p(1, 0, 0), p(1, 0, h), p(0, 0, h)], south); // south face
    this.poly([p(1, 0, 0), p(1, 1, 0), p(1, 1, h), p(1, 0, h)], east); // east face
    this.poly([p(0, 0, h), p(1, 0, h), p(1, 1, h), p(0, 1, h)], top);
    // dark edges, so boxes stacked on each other read apart
    const e = o.edge || OUTLINE;
    const ln = (a, b) => this.line(...a, ...b, e);
    ln(p(0, 0, 0), p(1, 0, 0));
    ln(p(1, 0, 0), p(1, 1, 0));
    ln(p(0, 0, 0), p(0, 0, h));
    ln(p(1, 1, 0), p(1, 1, h));
    ln(p(0, 0, h), p(1, 0, h));
    ln(p(1, 0, h), p(1, 1, h));
    ln(p(1, 1, h), p(0, 1, h));
    ln(p(0, 1, h), p(0, 0, h));
    this.line(...p(1, 0, 0), ...p(1, 0, h), o.corner || sh(east, 0.75));
    return p;
  }
  outline() {
    const add = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.get(x + dx, y + dy) && this.get(x + dx, y + dy) !== OUTLINE)) add.push([x, y]);
      }
    for (const [x, y] of add) this.put(x, y, OUTLINE);
    return this;
  }
  save(name) {
    const buf = Buffer.alloc(this.w * this.h * 4);
    this.c.forEach((c, i) => c && (buf.set(c, i * 4), (buf[i * 4 + 3] = 255)));
    writeFileSync(new URL(name + ".png", OUT_DIR), png(this.w, this.h, buf));
    // PREVIEW=dir also writes each sprite blown up 6 times on a grey ground, to look at
    if (process.env.PREVIEW) {
      const k = 6,
        big = Buffer.alloc(this.w * k * this.h * k * 4);
      for (let y = 0; y < this.h * k; y++)
        for (let x = 0; x < this.w * k; x++) {
          const c = this.c[Math.floor(y / k) * this.w + Math.floor(x / k)] || [128, 146, 156];
          big.set([...c, 255], (y * this.w * k + x) * 4);
        }
      writeFileSync(`${process.env.PREVIEW}/${name}.png`, png(this.w * k, this.h * k, big));
    }
    console.log(`${name}.png ${this.w}x${this.h}`);
  }
}

// ---- icons for the thought bubbles: 7 x 7 each, in one strip ----
{
  const I = [
    // 0 grain (a sheaf / loaf)
    ["...y...", "..yYy..", ".yYyYy.", "..yYy..", "...y...", "...b...", "..bbb.."],
    // 1 fish
    [".......", ".......", "s.ssss.", "SSSSSoS", "s.ssss.", ".......", "......."],
    // 2 wine (a bottle)
    ["...g...", "...g...", "..ggg..", "..gRg..", "..gRg..", "..ggg..", "......."],
    // 3 olive oil (an amphora)
    ["..yyy..", "...y...", "..yYy..", ".yYYYy.", ".yYYYy.", "..yYy..", "...y..."],
    // 4 cloth (a bolt)
    [".......", ".pppp..", "pPPPPp.", "pPPPPp.", "pPPPPp.", ".pppp..", "......."],
    // 5 timber
    [".......", "......W", "....WWw", "..WWww.", "WWww...", "ww.....", "......."],
    // 6 stone
    [".......", ".......", "..LLL..", ".LLLLL.", ".LlLlL.", ".lllll.", "......."],
    // 7 lime (a white sack)
    ["...b...", "..www..", ".wwwww.", ".wwwww.", ".wwwww.", "..www..", "......."],
    // 8 iron (a nail / bar)
    [".......", ".kkkkk.", "...k...", "...k...", "...k...", "...k...", "......."],
    // 9 roof tiles
    [".......", "rRrRrRr", "RrRrRrR", ".......", "rRrRrRr", "RrRrRrR", "......."],
    // 10 alert
    ["...R...", "...R...", "...R...", "...R...", ".......", "...R...", "......."],
    // 11 coin
    [".......", "..yyy..", ".yYYYy.", ".yYyYy.", ".yYYYy.", "..yyy..", "......."],
    // 12 scroll
    [".nnnn..", ".nNNNn.", "..NkN..", "..NNN..", "..NkN..", ".nNNNn.", "..nnnn."],
    // 13 heart
    [".......", ".RR.RR.", "RRRRRRR", "RRRRRRR", ".RRRRR.", "..RRR..", "...R..."],
    // 14 zzz
    ["...kkkk", ".....k.", "kkk.k..", "..kkkkk", ".k.....", "kkk....", "......."],
    // 15 talk
    [".......", ".......", ".k.k.k.", ".......", ".......", ".......", "......."],
    // 16 hammer
    [".kkk...", ".kkkk..", "..kbb..", "...bb..", "....b..", ".....b.", "......."],
    // 17 question
    ["..kkk..", ".k...k.", "....k..", "...k...", "...k...", ".......", "...k..."],
    // 18 empty (a basket with a cross)
    [".R...R.", "..R.R..", "...R...", "..R.R..", "bR...Rb", ".bbbbb.", "......."],
    // 19 water
    ["...B...", "..BBB..", ".BBBBB.", ".BbBBB.", ".BBBBB.", "..BBB..", "......."],
    // 20 bread
    [".......", "..yyy..", ".yYyYy.", "yYyYyYy", "yyyyyyy", ".......", "......."],
    // 21 hat (a doffed tricorn)
    [".......", "...k...", "..kkk..", ".kkkkk.", "kkkkkkk", ".......", "......."],
    // 22 anchor
    ["...k...", "..kkk..", "...k...", "...k...", "k..k..k", ".k.k.k.", "..kkk.."],
    // 23 cross
    ["...k...", "...k...", ".kkkkk.", "...k...", "...k...", "...k...", "......."],
    // 24 flower (a carnation)
    ["..R.R..", ".RRRRR.", "..RRR..", "...g...", "..gg...", "...g...", "...g..."],
    // 25 camera (a tourist's)
    [".......", "..kk...", "kkkkkkk", "kwkBkwk", "kkkkkkk", ".......", "......."],
    // 26 coffee (a cup)
    ["..b.b..", "...b...", "wwwww..", "wbbbwww", "wbbbw.w", ".www.w.", "kkkkk.."],
    // 27 sugar (a sugar loaf)
    ["...w...", "..www..", "..www..", ".wwwww.", ".wwwww.", "wwwwwww", "bbbbbbb"],
    // 28 cement (a grey sack)
    ["...k...", "..lll..", ".lLLLl.", ".lLLLl.", ".lLLLl.", "..lll..", "......."],
    // 29 glass (a pane)
    ["kkkkkkk", "kBBBSBk", "kBBSBBk", "kBSBBBk", "kSBBBBk", "kBBBBBk", "kkkkkkk"],
    // 30 tins (tinned fish)
    [".......", "RRRRRRR", "RsssssR", "RRRRRRR", ".......", "RRRRRRR", "RsssssR"],
    // 31 a shopping bag
    ["..k.k..", ".k...k.", "rrrrrrr", "rRRRRRr", "rRRRRRr", "rRRRRRr", "rrrrrrr"],
    // 32 a souvenir (a blue tile)
    ["BBBBBBB", "BwwBwwB", "BwBBBwB", "BBBwBBB", "BwBBBwB", "BwwBwwB", "BBBBBBB"],
    // 33 a newspaper
    ["wwwwwww", "wkkkkkw", "wwwwwww", "wkkwlll", "wkkwlll", "wwwwlll", "wwwwwww"],
    // 34 a radio
    ["......k", ".....k.", "bbbbbbb", "bYbkkkb", "bYbkkkb", "bbbbbbb", ".k...k."],
    // 35 a phone
    ["..kkk..", "..kBk..", "..kBk..", "..kBk..", "..kBk..", "..kwk..", "..kkk.."],
    // 36 a television
    [".k...k.", "..k.k..", "kkkkkkk", "kBBBBlk", "kBBBBlk", "kkkkkkk", ".k...k."],
    // 37 a bell
    ["...k...", "..yyy..", "..yYy..", ".yyYyy.", ".yyyyy.", "yyyyyyy", "...k..."],
    // 38 an aeroplane
    ["...k...", "...k...", "..kLk..", "kkkLkkk", "...L...", "...k...", "..kkk.."],
  ];
  const PAL = {
    y: hex("#c9a13c"), Y: hex("#e8c46a"), b: hex("#8a6236"), s: hex("#9fb4bd"), S: hex("#cfe0e6"), o: hex("#2a1e1f"),
    g: hex("#3f6b4a"), R: hex("#b0443a"), p: hex("#5b3f5a"), P: hex("#8a5a8a"), W: hex("#b98249"), w: hex("#e8e2d2"),
    L: hex("#cfc6ae"), l: hex("#9c917a"), k: hex("#2a1e1f"), r: hex("#7f3a26"), n: hex("#c9b48c"), N: hex("#efe9da"),
    B: hex("#5b9ac0"),
  };
  const s = new Pix(7 * I.length, 7);
  I.forEach((rows, k) => rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && s.put(k * 7 + x, y, PAL[ch]))));
  s.save("icons");
}

// ---- the later eras ----
const anchors = {};
// The statue the people choose for the square, on the same stepped stone plinth: the equestrian King
// José I in green bronze; São Vicente, the city's patron, in white marble with his ship and his two ravens;
// or an Allegory of Commerce in gilt bronze, with Mercury's staff and an anchor.
// Each is modelled in the round (spheres, capsules, ellipsoids, boxes, tori, blended) and ray-marched in
// the map's own projection, lit from the south-west and from above, with the light kept from the hollows
// and a shine on the metal, then brought down to a few tones of each material, the parts outlined
// where one stands in front of another.
// Units: x east and y north in sixteenths of a tile, z up in pixels: on screen sx = x + y, sy = (x - y)/2 - z.
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => V.mul(a, 1 / (V.len(a) || 1)),
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SD = {
  sphere: (c, r) => (p) => V.len(V.sub(p, c)) - r,
  ell: (c, r) => (p) => {
    const q = V.sub(p, c),
      k0 = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]),
      k1 = Math.hypot(q[0] / r[0] / r[0], q[1] / r[1] / r[1], q[2] / r[2] / r[2]);
    return (k0 * (k0 - 1)) / (k1 || 1e-6);
  },
  // a capsule from a to b, its radius going from ra to rb
  cap: (a, b, ra, rb = ra) => (p) => {
    const pa = V.sub(p, a),
      ba = V.sub(b, a),
      h = clamp(V.dot(pa, ba) / V.dot(ba, ba), 0, 1);
    return V.len(V.sub(pa, V.mul(ba, h))) - (ra + (rb - ra) * h);
  },
  // a path of capsules through the points
  path: (pts, ra, rb = ra) => {
    const segs = pts.slice(1).map((q, i) => SD.cap(pts[i], q, ra + ((rb - ra) * i) / (pts.length - 1), ra + ((rb - ra) * (i + 1)) / (pts.length - 1)));
    return (p) => Math.min(...segs.map((f) => f(p)));
  },
  box: (c, h, rr = 0) => (p) => {
    const q = [Math.abs(p[0] - c[0]) - h[0] + rr, Math.abs(p[1] - c[1]) - h[1] + rr, Math.abs(p[2] - c[2]) - h[2] + rr];
    return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(q[0], q[1], q[2]), 0) - rr;
  },
  // a ring standing upright, facing south (in the x-z plane), or lying flat
  ring: (c, R, r, flat = false) => (p) => {
    const q = V.sub(p, c),
      a = flat ? Math.hypot(q[0], q[1]) - R : Math.hypot(q[0], q[2]) - R;
    return Math.hypot(a, flat ? q[2] : q[1]) - r;
  },
  // drapery: a surface rippled round its axis (x0, y0) into folds
  folds: (f, x0, y0, n, amp) => (p) => f(p) - amp * Math.sin(Math.atan2(p[1] - y0, p[0] - x0) * n + p[2] * 0.12),
};
// smooth union, so that a neck grows out of a shoulder instead of being stuck on it
const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
};
// The plinth, the same for each: two steps, the die with its mouldings, a cornice and the relief panels.
function plinth(parts) {
  parts.push(
    ["stone", SD.box([0, 0, 2.5], [13, 11, 2.5], 0.6)],
    ["stone", SD.box([0, 0, 6.2], [11.4, 9.4, 1.3], 0.5)],
    ["stone", SD.box([0, 0, 8.6], [9.9, 7.9, 1.1], 0.6)], // the base moulding
    ["stone", SD.box([0, 0, 14.6], [9, 7, 6.6], 0.3)], // the die
    ["stone", SD.box([0, 0, 21.6], [9.8, 7.8, 0.9], 0.5)], // the cornice, in two
    ["stone", SD.box([0, 0, 23.3], [10.4, 8.4, 1.0], 0.5)],
    ["stone", SD.box([0, 0, 24.6], [9.6, 7.6, 0.4], 0.2)],
    ["plaque", SD.box([0, -7.15, 14.8], [4.2, 0.35, 3.8], 0.3)], // the reliefs on the south and east faces
    ["plaque", SD.box([9.15, 0, 14.8], [0.35, 3.4, 3.8], 0.3)],
  );
}
const RAMPS = {
  stone: ["#7e7462", "#a69a82", "#c9bea4", "#e2d9c2", "#efe8d6", "#f8f3e6"],
  bronze: ["#17231d", "#25362d", "#36493e", "#4f6a5c", "#6f8f7c", "#a9c6b2"],
  marble: ["#7d7a73", "#a4a097", "#c8c3b6", "#e2ddd0", "#f2eee4", "#fdfbf6"],
  gilt: ["#2e200f", "#4a3519", "#6e5126", "#9a7536", "#c9a13c", "#f0d683"],
  gold: ["#5a4214", "#8a6a2a", "#b48d34", "#d8b25a", "#ecd17f", "#fbedb8"],
  raven: ["#0e0d12", "#17151c", "#211e28", "#2e2a36", "#3e3a48", "#5a5664"],
  plume: ["#8f8a7e", "#b8b2a4", "#d6d0c2", "#e9e3d5", "#f5f1e6", "#ffffff"],
};
const METAL = new Set(["bronze", "gilt", "gold"]);
// The figures are modelled standing on z 31.6; on the plinth they stand on z 25, half as big again.
const TOP0 = 31.6,
  TOP = 25,
  K = 1.45;
const onPlinth = (f) => (p) => f([p[0] / K, p[1] / K, (p[2] - TOP) / K + TOP0]) * K;
function sculpt(name, plaque, figure, opt = {}) {
  const parts = [];
  const fig = [];
  figure(fig);
  // (a statue stands on the plinth, half as big again; other things stand on the ground as modelled)
  if (opt.free) parts.push(...fig);
  else {
    plinth(parts);
    for (const [m, f] of fig) parts.push([m, onPlinth(f)]);
  }
  const mats = parts.map(([m]) => (m === "plaque" ? plaque : m));
  // the scene's distance and the material at a point (parts of one material melt into each other a little)
  const scene = (p) => {
    let best = Infinity,
      mat = 0;
    for (let i = 0; i < parts.length; i++) {
      const d = parts[i][1](p);
      if (d < best) (best = mat === i || mats[mat] !== mats[i] ? Math.min(best, d) : smin(best, d, 0.6)), (mat = d <= best + 1e-9 ? i : mat);
    }
    return [best, mats[mat]];
  };
  const dist = (p) => scene(p)[0];
  const L = V.norm([-0.38, -0.72, 0.95]), // the sun
    E = V.norm([1, -1, 1]); // towards the eye
  const W = opt.W || 68,
    H = opt.H || 104,
    OX = opt.OX ?? 34,
    OY = opt.OY ?? 88; // where the ground point of the middle falls
  const SS = 2;
  const hit = new Array(W * H).fill(null);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const samples = [];
      for (let sj = 0; sj < SS; sj++)
        for (let si = 0; si < SS; si++) {
          const sx = i - OX + (si + 0.5) / SS,
            sy = j - OY + (sj + 0.5) / SS;
          // down the line of sight from above: x - y = 2(sy + z), x + y = sx
          let z = opt.top || 90,
            found = null;
          for (let it = 0; it < 400 && z > -3; it++) {
            const p = [(sx + 2 * (sy + z)) / 2, (sx - 2 * (sy + z)) / 2, z];
            const [d, m] = scene(p);
            if (d < 0.04) {
              found = { p, m, z };
              break;
            }
            z -= Math.max(0.03, (d / 1.732) * 0.85);
          }
          if (!found) continue;
          const { p, m } = found,
            e = 0.12;
          const n = V.norm([dist([p[0] + e, p[1], p[2]]) - dist([p[0] - e, p[1], p[2]]), dist([p[0], p[1] + e, p[2]]) - dist([p[0], p[1] - e, p[2]]), dist([p[0], p[1], p[2] + e]) - dist([p[0], p[1], p[2] - e])]);
          // the light kept out of hollows and corners
          let ao = 0;
          for (let k = 1; k <= 4; k++) ao += (k * 0.6 - dist(V.add(p, V.mul(n, k * 0.6)))) / 2 ** k;
          ao = clamp(1 - ao * 0.9, 0.35, 1);
          // and the shadow the figure throws on itself and on the plinth
          let shadow = 1,
            t = 0.4;
          for (let k = 0; k < 40 && t < 30; k++) {
            const d = dist(V.add(p, V.mul(L, t)));
            if (d < 0.02) {
              shadow = 0.45;
              break;
            }
            shadow = Math.min(shadow, 0.45 + 0.55 * clamp((6 * d) / t, 0, 1));
            t += Math.max(0.15, d);
          }
          let light = (0.32 + 0.78 * Math.max(0, V.dot(n, L)) * shadow) * ao;
          if (METAL.has(m)) {
            const r = V.sub(V.mul(n, 2 * V.dot(n, L)), L);
            light += 0.7 * Math.max(0, V.dot(r, E)) ** 14 * shadow; // the shine on the metal
          }
          samples.push({ m, light, depth: found.z - (p[0] - p[1]) / 2 });
        }
      if (samples.length < (SS * SS) / 2) continue;
      const counts = {};
      for (const q of samples) counts[q.m] = (counts[q.m] || 0) + 1;
      const m = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
      const own = samples.filter((q) => q.m === m);
      hit[j * W + i] = { m, light: own.reduce((a, q) => a + q.light, 0) / own.length, depth: Math.max(...samples.map((q) => q.depth)) };
    }
  const s = new Pix(W, H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const h = hit[j * W + i];
      if (!h) continue;
      const ramp = RAMPS[h.m];
      let k = clamp(Math.round(h.light * (ramp.length - 1) * 0.92), 0, ramp.length - 1);
      // where something stands in front of another part, or one material meets another: a dark line
      const up = hit[(j - 1) * W + i],
        left = hit[j * W + i - 1];
      const edge = [up, left].some((o) => o && (o.m !== h.m || o.depth - h.depth > 3));
      if (edge) k = Math.max(0, k - 2);
      s.put(i, j, hex(ramp[k]));
    }
  s.outline().save(name);
  anchors[name] = [OX, OY];
}
// King José I, unveiled in 1775: the horse walks towards the river, a forefoot raised; the king in armour
// and a plumed helmet, his cloak behind him, the baton held out.
sculpt("statue", "bronze", (P) => {
  const B = "bronze";
  P.push(
    [B, SD.ell([0, 1, 42], [4.1, 9, 4.8])], // the horse's barrel
    [B, SD.ell([0, -5.5, 42.5], [3.6, 3.4, 4.2])], // chest
    [B, SD.ell([0, 6.5, 42.5], [3.9, 3.6, 4])], // quarters
    [B, SD.cap([0, -6.5, 45], [0, -10.5, 52], 3.1, 2.1)], // neck
    [B, SD.cap([0, -11, 52.5], [0, -15, 48.2], 1.9, 1.2)], // head
    [B, SD.cap([0.9, -10.6, 54], [1.1, -10.2, 56], 0.4, 0.2)], // ears
    [B, SD.cap([-0.9, -10.6, 54], [-1.1, -10.2, 56], 0.4, 0.2)],
    [B, SD.path([[0, -7, 49], [0, -8.5, 52.6], [0, -10.2, 54.2]], 0.7, 0.5)], // the mane
    [B, SD.path([[2.3, -5.5, 39], [2.6, -8.8, 36.2], [2.5, -8, 33.5]], 1.2, 0.85)], // the raised forefoot
    [B, SD.path([[-2.3, -5.5, 39], [-2.3, -6.2, 35], [-2.3, -6.6, 31.2]], 1.2, 0.85)], // the planted one
    [B, SD.path([[2.3, 7, 40], [2.6, 8.4, 36], [2.4, 7.4, 31.2]], 1.4, 0.85)], // hind legs
    [B, SD.path([[-2.3, 7, 40], [-2.4, 7.6, 36], [-2.4, 6.6, 31.2]], 1.4, 0.85)],
    [B, SD.path([[0, 9.6, 43.5], [0, 12, 40], [0, 11.6, 35]], 1.2, 0.5)], // tail
    [B, SD.cap([0, 0.2, 46.5], [0, -0.4, 54.5], 2.7, 2.3)], // the king: his body
    [B, SD.path([[3, -0.5, 46.5], [3.6, -2.4, 42.5], [3.4, -3.2, 39.5]], 1.05, 0.8)], // his legs in the stirrups
    [B, SD.path([[-3, -0.5, 46.5], [-3.6, -2.4, 42.5], [-3.4, -3.2, 39.5]], 1.05, 0.8)],
    [B, SD.ell([0, 2.4, 52], [3.4, 1.3, 5.4])], // the cloak blown back
    [B, SD.sphere([0, -0.7, 57.6], 1.9)], // head
    [B, SD.ell([0, -0.4, 58.9], [2.1, 2.1, 1.4])], // helmet
    ["plume", SD.path([[0, 0, 60], [0, 1.6, 62.4], [0, 3.6, 62.2]], 0.95, 0.5)], // its plume
    [B, SD.path([[2.6, -0.4, 53.5], [3.4, -3, 51.6], [3.6, -4.2, 52]], 0.75)], // the arm and the baton
    [B, SD.cap([3.6, -4.2, 52], [3.9, -7.6, 55.4], 0.42)],
    [B, SD.path([[-2.6, -0.4, 53.5], [-2, -3.4, 50.2], [-0.6, -6, 49.4]], 0.7)], // the other at the reins
  );
});
// São Vicente, deacon and martyr, patron of Lisbon, whose relics came to the city in a ship watched over by
// two ravens: in his dalmatic, a palm raised, the ship on his other hand, the ravens with him.
sculpt("statue-saint", "marble", (P) => {
  const M = "marble";
  P.push(
    [M, SD.folds(SD.cap([0, 0, 31.6], [0, 0, 48], 5.2, 3.3), 0, 0, 9, 0.4)], // the dalmatic, in folds to his feet
    [M, SD.ell([0, 0, 32.2], [5.7, 5.2, 1.8])],
    [M, SD.ell([0, 0, 49.5], [4.6, 3.1, 2.4])], // shoulders
    [M, SD.box([0, -2.6, 43], [3.2, 0.5, 0.9], 0.4)], // the embroidered band across it
    [M, SD.cap([0, 0, 51], [0, -0.2, 52.4], 1.1)], // neck
    [M, SD.sphere([0, -0.3, 54.3], 2.05)], // head
    [M, SD.ell([0, 0.4, 55.2], [2.05, 1.9, 1.5])], // hair
    ["gold", SD.ring([0, 1.5, 55.6], 2.9, 0.32)], // the halo
    [M, SD.path([[-3.4, 0, 49.5], [-5, -0.6, 53.8], [-5.4, -1, 57.2]], 0.95, 0.8)], // the arm with the palm
    [M, SD.cap([-5.4, -1, 56.4], [-6.6, -1.6, 68], 0.32, 0.2)], // the palm
    ...[58, 60, 62, 64, 66].flatMap((z, i) => [[M, SD.cap([-5.6 - (z - 56) * 0.1, -1.1, z], [-7.6 - i * 0.1, -1.2, z - 1.3], 0.28, 0.12)], [M, SD.cap([-5.6 - (z - 56) * 0.1, -1.1, z], [-4.6, -1.4, z - 1.4], 0.28, 0.12)]]),
    [M, SD.path([[3.4, 0, 49.5], [5.4, -2.2, 48], [6.8, -3.6, 48]], 0.95, 0.8)], // the arm with the ship
    [M, SD.ell([7.6, -5.4, 48.2], [1.7, 3.6, 1.1])], // her hull
    [M, SD.cap([7.6, -5.2, 48.8], [7.6, -5.2, 54.6], 0.24)], // her mast
    [M, SD.box([7.6, -5, 52], [0.2, 1.9, 2.1], 0.1)], // her sail
    ["raven", SD.ell([7.8, -8.2, 49.7], [0.8, 1.4, 0.75])], // a raven at her prow
    ["raven", SD.sphere([7.8, -9.4, 50.5], 0.62)],
    ["raven", SD.ell([-7.2, -4.8, 31.9], [1, 1.7, 0.9])], // the other on the plinth at his feet
    ["raven", SD.sphere([-7.2, -6.3, 32.8], 0.72)],
    ["raven", SD.cap([-7.2, -3.4, 32.1], [-7.2, -2.2, 31.6], 0.5, 0.2)], // its tail
    ["gold", SD.cap([-7.2, -6.9, 32.8], [-7.2, -7.7, 32.6], 0.25, 0.08)], // beaks
    ["gold", SD.cap([7.8, -10, 50.5], [7.8, -10.7, 50.3], 0.22, 0.08)],
  );
});
// Commerce: a woman in a long robe and Mercury's winged cap, the caduceus in one hand, the other on an
// anchor; a bale of goods at her feet.
sculpt("statue-commerce", "gilt", (P) => {
  const G = "gilt";
  const helix = (ph) => {
    const pts = [];
    for (let z = 49; z <= 59; z += 0.7) pts.push([4.8 + Math.cos(z * 1.3 + ph) * 0.95, -2 + Math.sin(z * 1.3 + ph) * 0.95, z]);
    return SD.path(pts, 0.33);
  };
  P.push(
    [G, SD.folds(SD.cap([0, 0, 31.6], [0, 0, 44], 4.4, 2.6), 0, 0, 11, 0.45)], // the robe, falling in folds
    [G, SD.ell([0, 0, 32.2], [4.9, 4.6, 1.6])],
    [G, SD.cap([0, 0, 44], [0, 0, 50], 2.6, 3)], // her body
    [G, SD.ell([0, -0.6, 48.4], [2.8, 1.9, 1.9])],
    [G, SD.ell([0, 0, 50.6], [3.8, 2.6, 1.6])], // shoulders
    [G, SD.cap([0, 0, 51.6], [0, -0.1, 52.6], 1)], // neck
    [G, SD.sphere([0, -0.2, 54.2], 1.9)], // head
    [G, SD.ell([0, 0.1, 55.4], [2.15, 2.15, 1.35])], // the winged cap
    [G, SD.cap([1.9, 0.4, 55.8], [3.9, 1, 58.4], 0.5, 0.2)],
    [G, SD.cap([-1.9, 0.4, 55.8], [-3.9, 1, 58.4], 0.5, 0.2)],
    [G, SD.path([[3, 0, 50.2], [4.2, -1.4, 47.2], [4.6, -2, 46.6]], 0.85, 0.75)], // her arm, and the caduceus in her hand
    ["gold", SD.cap([4.8, -2, 33], [4.8, -2, 60], 0.42)],
    ["gold", SD.sphere([4.8, -2, 60.8], 0.85)],
    ["gold", SD.cap([4.8, -2, 60], [6.6, -2, 61.6], 0.3, 0.12)], // its wings
    ["gold", SD.cap([4.8, -2, 60], [3, -2, 61.6], 0.3, 0.12)],
    ["gold", helix(0)], // the two snakes
    ["gold", helix(Math.PI)],
    [G, SD.path([[-3, 0, 50.2], [-4.6, -0.8, 47], [-5.4, -1.4, 45.8]], 0.85, 0.75)], // her other arm, on the anchor
    [G, SD.cap([-6, -1.6, 33.4], [-6, -1.6, 46.4], 0.62)], // its shank
    [G, SD.ring([-6, -1.6, 47.4], 0.9, 0.3)], // its ring
    [G, SD.cap([-8.8, -1.6, 44.8], [-3.2, -1.6, 44.8], 0.42)], // its stock
    [G, SD.path([[-6, -1.6, 33.2], [-8, -1.6, 33.6], [-9.2, -1.6, 35.8]], 0.5)], // its arms and flukes
    [G, SD.path([[-6, -1.6, 33.2], [-4, -1.6, 33.6], [-2.8, -1.6, 35.8]], 0.5)],
    [G, SD.ell([-9.2, -1.6, 36.2], [0.8, 0.4, 0.7])],
    [G, SD.ell([-2.8, -1.6, 36.2], [0.8, 0.4, 0.7])],
    ["bronze", SD.box([4.6, 3, 33.4], [2.3, 1.9, 2.3], 0.6)], // a bale, roped
    ["gold", SD.box([4.6, 3, 33.4], [2.45, 0.25, 2.45], 0.2)],
  );
});
// ---- the goods of the works yard, the notice board and the oil lamp, modelled and lit the same way ----
// Each stands on the ground at the point where the game puts it: its middle, a little up from the
// picture's foot (so: OY = H - 12% of H, or, for the lamp, H - 1).
Object.assign(RAMPS, {
  jute: ["#5e5034", "#7f6c45", "#a08a5a", "#c2aa76", "#dcc796", "#efe0b8"],
  lime: ["#8f8c82", "#b4b0a4", "#d0ccbe", "#e6e2d6", "#f4f1e8", "#fefcf6"],
  wood: ["#3e2a1a", "#5a3e26", "#7a5636", "#9c7046", "#bb8a58", "#d9a872"],
  rope: ["#5a4a30", "#7a6640", "#9c8656", "#b9a36e", "#d4be88", "#e8d6a4"],
  iron: ["#1e1d22", "#2e2d33", "#44434a", "#5e5d64", "#7e7d84", "#a9a8ae"],
  rust: ["#3e2214", "#5a321c", "#7a4426", "#8a4b2c", "#a85e38", "#c47a4c"],
  tile: ["#4a1c10", "#6e2a18", "#8f3a22", "#b2573a", "#cc7448", "#e2946a"],
  paper: ["#9c9484", "#bfb6a2", "#d8cfb8", "#e8e0cc", "#f2ecdc", "#fbf8ee"],
  seal: ["#4a1210", "#6e1c18", "#8f2a22", "#b0443a", "#cc5e4e", "#e07a68"],
  glow: ["#8a5a1a", "#b07a24", "#d49a34", "#e8c46a", "#f6dc90", "#fff3c4"],
});
// (room below the ground point for the near corners and the outline; the game is told where it falls)
const goods = (name, figure, W, H, top = 40, below = 9) => sculpt(name, null, figure, { free: true, W, H: H + below, OX: W / 2, OY: H, top });
// three sacks of grain slumped against each other, tied at the neck, the merchant's mark on them
for (const [name, mat] of [["sacks", "jute"], ["lime", "lime"]])
  goods(name, (P) => {
    for (const [x, y, lean] of [[-4.5, 1.5, -0.3], [4.5, 0.5, 0.3], [0.5, 5.5, 0]]) {
      P.push([mat, SD.folds(SD.ell([x, y, 4.2], [3.6, 3.2, 4.3]), x, y, 5, 0.25)]);
      P.push([mat, SD.cap([x + lean, y, 7.8], [x + lean * 2, y, 10], 1.2, 0.7)]); // the neck
      P.push(["rope", SD.ring([x + lean * 1.2, y, 8.6], 1.1, 0.35, true)]); // tied
      if (mat === "jute") P.push(["seal", SD.box([x, y - 3.1, 4.5], [1.1, 0.3, 1.1], 0.2)]); // the mark
    }
    if (mat === "lime") P.push(["lime", SD.ell([2, -5, 0.4], [3, 2, 0.8])]); // spilt
  }, 30, 22, 16);
// three crates, boarded and battened, roped
goods("crates", (P) => {
  for (const [x, y, z] of [[-4.5, 1, 3.6], [4.5, 1.5, 3.6], [0, 1.2, 10.8]]) {
    P.push(["wood", SD.box([x, y, z], [3.6, 3.2, 3.6], 0.35)]);
    P.push(["wood", SD.box([x, y, z], [3.75, 3.35, 0.45], 0.2)]); // the batten round its middle
    P.push(["rope", SD.box([x, y, z], [0.3, 3.45, 3.75], 0.15)]); // a rope over it
  }
}, 34, 30, 24);
// bundles of wrought-iron bars, bound with straps, a little rust on them
goods("iron", (P) => {
  for (let k = 0; k < 5; k++) {
    const y = -2 + (k % 3) * 1.4,
      z = 0.8 + Math.floor(k / 3) * 1.3 + (k % 2) * 0.2;
    P.push([k === 3 ? "rust" : "iron", SD.cap([-9, y, z], [9, y + 0.8, z + 0.3], 0.62)]);
  }
  for (const x of [-5, 5]) P.push(["rope", SD.box([x, -0.6, 1.4], [0.35, 2.6, 1.5], 0.3)]);
}, 34, 20, 8);
// stacks of curved roof tiles, course on course
goods("tiles", (P) => {
  for (const [x, y] of [[-4.5, 1], [4.5, 1.5], [0, 6]])
    for (let k = 0; k < 4; k++) P.push(["tile", SD.box([x, y, 0.9 + k * 1.6], [3.2, 2.3, 0.62], 0.45)]);
  for (const [x, y] of [[-4.5, 1], [4.5, 1.5], [0, 6]]) for (let i = -1; i <= 1; i++) P.push(["tile", SD.cap([x + i * 1.9, y - 2.3, 7], [x + i * 1.9, y + 2.3, 7], 0.85)]); // the top course, curved
}, 30, 24, 14);
// the notice board for the edicts: two posts, a board, a small tiled hood, the papers with their seals
goods("edital", (P) => {
  for (const x of [-7, 7]) P.push(["wood", SD.box([x, 0, 14], [0.8, 0.8, 14], 0.25)]);
  P.push(["wood", SD.box([0, 0.3, 19], [8.4, 0.6, 7.5], 0.3)]); // the board
  P.push(["tile", SD.box([0, -0.2, 27.6], [9.6, 2.2, 0.6], 0.3)]); // the hood
  P.push(["tile", SD.box([0, 0.4, 29], [9, 1.2, 0.9], 0.6)]);
  P.push(["paper", SD.box([-3.6, -0.45, 19.5], [2.6, 0.12, 3.4], 0.1)]); // the edicts
  P.push(["paper", SD.box([2.6, -0.45, 21], [3, 0.12, 3], 0.1)]);
  P.push(["paper", SD.box([3.4, -0.45, 14.8], [2.2, 0.12, 1.8], 0.1)]);
  P.push(["seal", SD.sphere([-3, -0.6, 17], 0.7)]);
  P.push(["seal", SD.sphere([2.4, -0.6, 19], 0.6)]);
}, 30, 42, 32);
// the oil lamp of 1780: a post, its bracket, and the glazed lantern with the flame in it
goods("lamp-oil", (P) => {
  P.push(["wood", SD.cap([0, 0, 0], [0, 0, 19], 0.75, 0.6)]);
  P.push(["wood", SD.box([0, 0, 0.6], [1.4, 1.4, 0.6], 0.3)]);
  P.push(["iron", SD.cap([0, 0, 18.5], [0, -1.2, 20.5], 0.3)]);
  P.push(["iron", SD.box([0, -1.6, 24.2], [1.5, 1.5, 0.4], 0.2)]); // its cap
  P.push(["iron", SD.cap([0, -1.6, 24.6], [0, -1.6, 25.6], 0.4, 0.15)]);
  P.push(["glow", SD.box([0, -1.6, 22], [1.2, 1.2, 1.8], 0.25)]); // the glass, the flame behind it
  for (const [dx, dy] of [[-1.25, -1.25], [1.25, -1.25], [-1.25, 1.25], [1.25, 1.25]]) P.push(["iron", SD.cap([dx, -1.6 + dy, 20.2], [dx, -1.6 + dy, 23.8], 0.2)]);
}, 14, 32, 28, 3);
console.log("anchors", JSON.stringify(anchors));
writeFileSync(new URL("anchors.json", OUT_DIR), JSON.stringify(anchors)); // read by the game, to stand each on its ground point
