// The light in the houses at night, as plain values: the tones of a lit pane, which houses are lit and how, when
// each window comes on and goes out. Drawing it is main.js's; none of this knows of a canvas. Everything is fixed by
// numbers in [0, 1) that the caller takes from where the house stands, so a house is lived in the same way each
// night, and again after it is rebuilt.

// The pane lit by a candle, by oil, in a bright room (`lit` is the lower, hotter half of a pane, `hot` the centre).
export const TONES = [
  { name: "candle", pane: "#d98f45", hot: "#efae62", wall: "#c8782f" },
  { name: "oil", pane: "#f2b45e", hot: "#ffd081", wall: "#e69a3c" },
  { name: "room", pane: "#ffd98a", hot: "#fff0b8", wall: "#f5b552" },
];

// With the years the light turns white: the gas of the 1900s, then the electric of the 1960s and after.
export const LATE_TONES = [
  { name: "gas", pane: "#f6dc98", hot: "#fff0c0", wall: "#e8c070" },
  { name: "electric", pane: "#fbeec4", hot: "#ffffe8", wall: "#f0dca0" },
];
// More of every house is lit as the years go: the share of panes lit that no house's own habits light.
export const extraShare = (year) => (year < 1910 ? 0 : year < 1960 ? 0.16 : year < 2000 ? 0.31 : 0.41);

// How tall a floor is, in pixels, from the street.
export const FLOOR_PX = 13;
export const floorOf = (z) => Math.floor(z / FLOOR_PX);

// A house burns candle, oil or a bright room more or less throughout, and its upper floors are the poorer: the noble
// floor, the first, takes the house's tone, and the floors above it a step dimmer.
export function paneTone(house, floor) {
  const base = house < 0.38 ? 0 : house < 0.82 ? 1 : 2;
  return Math.max(0, floor >= 3 ? base - 1 : floor === 2 && house > 0.5 ? base - 1 : base);
}

// What a house is doing at night, from its own number: dark (most), one room lit, a whole floor, the stair lit up
// the middle bay, or busy (a tavern, a shop with a family over it: more of everything). A house with shops or an
// arcade is busy far more often.
export function houseMode(house, shopHouse) {
  if (shopHouse) return house < 0.4 ? "busy" : house < 0.62 ? "stair" : house < 0.74 ? "room" : "dark";
  return house < 0.57 ? "dark" : house < 0.74 ? "room" : house < 0.85 ? "floor" : house < 0.94 ? "stair" : "busy";
}

// The stair's bay, as a fraction of the front either side of its middle.
export const STAIR_BAY = 0.1;

// Whether one pane of a house is lit, in that house's mode. `floor`: 1 is the noble floor; `u`: how far along the
// front the pane is, 0 to 1; `r`: the pane's own number.
export function paneLit(mode, house, { floor, u, r }) {
  switch (mode) {
    case "room":
      return r < 0.26;
    case "floor": // one floor of the three, the same each night
      return floor === 1 + Math.floor(((house * 977) % 1) * 3) && r < 0.8;
    case "stair":
      return Math.abs(u - 0.5) < STAIR_BAY;
    case "busy":
      return r < 0.55;
    default:
      return false;
  }
}

// The hours a window is lit: it comes on in the evening between half past six and half past eight, and goes out between
// eleven and two (some stay lit to the morning, some of the dim candles go early); a few windows are not for the
// evening at all but for before dawn, a baker's or a fisher's, lit from about four until the light comes.
export function windowHours(a, b) {
  if (a < 0.05) return { early: true, on: 3.6 + b * 1.2, off: 5.9 + b * 0.3 };
  return { early: false, on: 18.5 + a * 2, off: 23 + b * 3 };
}

// How lit a window is at hour h, 0 to 1, rising and falling over about a fifth of an hour (some seconds of the
// game's day) so that it never pops.
export function litNow(w, h) {
  const RAMP = 0.2;
  const up = (t) => Math.min(1, Math.max(0, t / RAMP));
  if (w.early) return Math.min(up(h - w.on), up(w.off - h));
  // the evening's hours run through midnight: h past midnight is h + 24, up to the small hours
  const hh = h < 12 ? h + 24 : h;
  return Math.min(up(hh - w.on), up(w.off - hh));
}

// The warm light spilled on the wall round a lit pane, 0 to 1, at a pixel `dx` beyond its side (0: in its columns) and `dy`
// beyond its edge (0: in its rows, negative above it, positive below its sill): by whole pixels, strongest right under
// the sill, a pixel at the sides and above, nothing past two.
export function glowAt(dx, dy) {
  if (dy >= 1) return dx === 0 ? (dy === 1 ? 1 : dy === 2 ? 0.55 : 0) : dx === 1 && dy === 1 ? 0.4 : 0;
  if (dy === -1) return dx <= 1 ? 0.3 : 0;
  return dx === 1 ? 0.35 : 0;
}

// Pixels of a picture `w` across, by their indices, as runs along rows from the pixel (i0, j0): a flat list of (row, first
// column, length), the rows from the top, a row broken where a pixel is missing. How a pane's glass, and the plaster round it,
// are handed to the drawing: it paints those pixels and none other.
export function rowRuns(indices, w, i0, j0) {
  const rows = new Map();
  for (const m of indices) {
    const y = Math.floor(m / w) - j0;
    if (!rows.has(y)) rows.set(y, []);
    rows.get(y).push((m % w) - i0);
  }
  const out = [];
  for (const y of [...rows.keys()].sort((a, b) => a - b)) {
    const xs = rows.get(y).sort((a, b) => a - b);
    let s = xs[0],
      e = s;
    for (let q = 1; q <= xs.length; q++) {
      if (q < xs.length && xs[q] === e + 1) e = xs[q];
      else {
        out.push(y, s, e - s + 1);
        s = xs[q];
        e = s;
      }
    }
  }
  return out;
}
