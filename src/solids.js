// Small structures drawn by marching rays through a solid, like the buildings:
// ships on the stocks, scaffolds, a fountain, a crane, market stalls, cut stone and rubble.
import { TW, TH, hex, shade, frac, rng } from "./iso.js";

const OUT = hex("#2a1e1f");
const OAK = hex("#b98249");
const PLANK = hex("#9a6a3e");
const KEEL = hex("#6e4a33");
const POLE = hex("#8a6a48");
const STONE = hex("#e2d9c2");
const STONE_D = hex("#b9ad94");
const WATER = hex("#5b9ac0");
const JET = hex("#cfe6ee");
const ROPE = hex("#4a3a30");
const IRON = hex("#5b5a5e");
const OLD = ["#b4a68c", "#c9bea4", "#9c917a"].map(hex);

// at(x, y, z) gives a colour or null. The outline goes around the outside, so thin members keep their colour.
// A colour may carry a fourth value, an id: where two ids meet, the edge is darkened so pieces read apart.
function renderSolid([x0, ya, x1, yb], zmax, at) {
  const sx0 = Math.floor(TW * (x0 + ya)) - 1,
    sy0 = Math.floor(TH * (x0 - yb) - zmax) - 1;
  const w = Math.ceil(TW * (x1 + yb)) + 1 - sx0,
    h = Math.ceil(TH * (x1 - ya)) + 2 - sy0;
  const rgb = new Array(w * h).fill(null);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const A = (sx0 + i + 0.5) / TW,
        sy = sy0 + j + 0.5;
      for (let z = zmax; z >= 0; z -= 0.5) {
        const B = (sy + z) / TH,
          c = at((A + B) / 2, (A - B) / 2, z);
        if (c) {
          rgb[j * w + i] = c;
          break;
        }
      }
    }
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  for (let j = 1; j < h - 1; j++)
    for (let i = 1; i < w - 1; i++) {
      const n = j * w + i;
      let c = rgb[n] || (rgb[n - 1] || rgb[n + 1] || rgb[n - w] || rgb[n + w] ? OUT : null);
      if (c && rgb[n] && c[3] !== undefined && [rgb[n - 1], rgb[n - w]].some((d) => d && d[3] !== c[3])) c = shade(c, 0.72);
      if (c) img.data.set([c[0], c[1], c[2], 255], n * 4);
    }
  ctx.putImageData(img, 0, 0);
  return { canvas, sx: sx0, sy: sy0, w, h, rect: [x0, ya, x1, yb] };
}

// A ship on the stocks of the Ribeira das Naus: keel, parallel U-shaped ribs, stem and stern posts and shores.
// Stage 0 is the bare frame; stage 1 has its lower strakes, a planked stern and deck beams.
export function renderHull(cx, cy, len, beam, stage) {
  const y0 = cy - len / 2,
    zk = 6, // keel height on its blocks
    D = 24, // depth from keel to gunwale, px
    zg = zk + D,
    ribs = Math.round(len * 2.2);
  const halfBeam = (t) => beam * Math.sqrt(Math.max(0, 1 - ((t - 0.56) / 0.56) ** 2));
  function material(x, y, z) {
    const t = (y - y0) / len,
      s = x - cx;
    if (t < -0.02 || t > 1.02) return 0;
    if (Math.abs(s) < 0.09 && z >= zk - 3 && z <= zk + 1) return 3; // keel
    if (Math.abs(s) < 0.09 && ((t < 0.03 && z < zg + 8 - t * 60) || (t > 0.97 && z < zg + 5))) return 3; // stem and stern posts
    if (z < zk - 3 && Math.abs(s) < 0.2 && frac(t * 6) < 0.3) return 4; // keel blocks
    const B = halfBeam(Math.min(1, Math.max(0, t)));
    for (const side of [-1, 1])
      if (B > 0.3 && Math.abs(s - side * 0.72 * B) < 0.07 && z < zg - 0.7 * D && frac(t * 4 + 0.5) < 0.06) return 4; // shores
    if (z > zg || z < zk || B < 0.05) return 0;
    const w = B * Math.sqrt(Math.max(0, 1 - ((zg - z) / D) ** 2));
    const a = Math.abs(s);
    if (a > w) return 0;
    const rib = frac(t * ribs) < 0.3;
    if (stage === 1 && z > zg - 2 && rib) return 2; // deck beams
    if (a < w - 0.13) return 0;
    return stage === 1 && (z < zk + 0.38 * D || t > 0.66) ? 2 : rib ? 1 : 0;
  }
  return renderSolid([cx - beam - 0.3, y0 - 0.3, cx + beam + 0.3, y0 + len + 0.3], zg + 10, (x, y, z) => {
    const m = material(x, y, z);
    if (!m) return null;
    // the near (east) side faces away from the sun; the inside of the far side is darker still
    const far = x < cx;
    let c = shade([null, OAK, PLANK, KEEL, POLE][m], far ? 0.62 : m === 2 && z > zg - 2 ? 1 : 0.86);
    if (m === 2 && !far && z <= zg - 2 && z % 3 < 0.8) c = shade(c, 0.78); // seams between strakes
    return c;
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

// Boxes [x0, y0, x1, y1, z0, z1, colour, east end colour?]: lit on top, darker on the east face.
// Each box is a piece of its own.
function boxes(list) {
  return (x, y, z) => {
    for (let k = 0; k < list.length; k++) {
      const [x0, y0, x1, y1, z0, z1, c, end] = list[k];
      if (x < x0 || x > x1 || y < y0 || y > y1 || z < z0 || z > z1) continue;
      if (x1 - x < 0.035) return [...(end || shade(c, 0.78)), k];
      return [...shade(c, z > z1 - 0.6 ? 1.08 : 0.94), k];
    }
    return null;
  };
}

// A stack of squared oak timbers, three, two and one, with their light end grain towards the viewer.
const BEAM = hex("#a8743f"),
  GRAIN = hex("#e0bd86");
export function renderTimber(cx, cy) {
  const list = [];
  [[3, 0], [2, 4.5], [1, 9]].forEach(([n, z]) => {
    for (let i = 0; i < n; i++) {
      const y = cy - (n * 0.27) / 2 + i * 0.27;
      list.push([cx - 0.65, y, cx + 0.65, y + 0.24, z, z + 4.2, BEAM, GRAIN]);
    }
  });
  return renderSolid([cx - 0.7, cy - 0.45, cx + 0.7, cy + 0.45], 14, boxes(list));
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
function segDist(p, a, b) {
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

// A market stall: four posts, a striped awning sloping towards the street, a counter and baskets of goods.
const GOODS = {
  fish: { awning: hex("#3d5a80"), items: ["#c9d6dc", "#aebfc7", "#c9d6dc"].map(hex) },
  fruit: { awning: hex("#c9a13c"), items: ["#e08a3a", "#8a4a7a", "#7a9a4a"].map(hex) },
};
export function renderStall(cx, cy, kind) {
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
      if (Math.hypot(x - bx, y - by) < 0.14 && z >= 6 && z <= 9) return z > 8.3 ? [...shade(g.items[i], frac((x + y) * 9) < 0.3 ? 0.8 : 1), 10 + i] : [...shade(OAK, 0.85), 10 + i];
    }
    if (x > x0 && x < x1 && y > y0 && y < y1 && z <= 6) return [...(z > 5.4 ? OAK : x1 - x < 0.035 ? shade(PLANK, 0.8) : PLANK), 3]; // counter
    return null;
  });
}
