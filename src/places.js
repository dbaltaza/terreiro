// Named places the townspeople go to (x along the river, y up from it into the Baixa).
import { matAt, M } from "./world.js";

const STAND = new Set([M.QUAY, M.SQUARE, M.STREET, M.YARD, M.GRASS, M.GRAVEL, M.STEPS, M.PIER, M.SITE]);
// The first dry ground north of (x, y): where porters stand to meet a boat.
export function landing(x, y) {
  for (let yy = y; yy < y + 40; yy += 0.25) if (STAND.has(matAt(x, yy))) return [x, yy + 0.4];
  return [x, y + 6];
}

// Where merchant ships tie up. Each sails in along its lane from the river mouth in the west.
export const BERTHS = [
  // (each lies alongside: her side against the foot of the steps, or the edge of the quay)
  { id: "pedra", x: 77.5, y: -5.4, lane: -15, from: -6, plankX: 77.5 }, // the Cais da Pedra, the steps of the square
  { id: "quay", x: 100, y: -1.7, lane: -21, from: -6 }, // the customs quay, before the Alfândega
];
export const stand = (b) => landing(b.plankX ?? b.x, b.y + 1);
// The fishing boat comes in from out on the river and lands its catch at the steps east of the pier.
export const FISH_LANDING = { x: 122.5, y: -3.8, lane: -22, from: 156 };

// The Terreiro do Paço.
export const PRACA_C = [76, 20];
export const STATUE = [76, 20];
export const BOARD = { x: 69, y: 34.4, listen: [69, 32.4] }; // the notice board for the edicts, by the north arcade
export const PACO = { x: 59.6, y: 26 }; // the door of the Paço, in the west wing
export const COLUMNS = [[72, 0.9], [80, 0.9]]; // either side of the steps of the Cais da Pedra
export const CAFES = [[62, 34.4], [64, 34.4], [66, 34.4], [90, 34.4]]; // where people sit in front of the north wing
export const RADIO = [91, 34.4];

// The market of the rebuilding: open stalls on the Terreiro itself, by the river, until the governor
// has a covered market built over them.
export const STALLS = [
  { id: "bread", x: 84.5, y: 9, goods: ["grain"], look: "bread" },
  { id: "fish", x: 88, y: 9, goods: ["fish"], look: "fish" },
  { id: "grocer", x: 84.5, y: 12.8, goods: ["wine", "oil"], look: "grocer" },
  { id: "cloth", x: 88, y: 12.8, goods: ["cloth"], look: "cloth" },
];
// Or, if the people choose it, the same four trades under the arcade of the north wing, one to an arch:
// the stallholder at a counter in the opening, the buyers queueing out into the square.
export const ARCADE_SHOPS = [
  { id: "bread", x: 79.5, y: 35.55, goods: ["grain"], look: "bread" },
  { id: "fish", x: 81.5, y: 35.55, goods: ["fish"], look: "fish" },
  { id: "grocer", x: 83.5, y: 35.55, goods: ["wine", "oil"], look: "grocer" },
  { id: "cloth", x: 85.5, y: 35.55, goods: ["cloth"], look: "cloth" },
];
// the arches of the north wing they take (their x), for the wing's own drawing
export const ARCADE_BAYS = ARCADE_SHOPS.map((s) => s.x);
export const KINDS = STALLS.map((s) => s.id);
export const stallFor = (r) => STALLS.find((s) => s.goods.includes(r));
// What the market is: open stalls, the covered market once it is built, or the arcades.
export const venue = { kind: "stalls" };
// A shop or stall: buyers stand at its door, the stallholder behind the counter.
export const front = (s) => (s.door ? s.door : [s.x - 0.2, s.y - 1.25]);
export const behind = (s) => s.counter || (s.door ? s.door : [s.x, s.y + 0.95]);
// the covered market, if the governor orders it: iron and glass over the stalls
export const MERCADO_HALL = [82.5, 6.8, 90.5, 15];
export const MERCADO = [86.5, 6.2];

// The works yard of the rebuilding, at the Ribeira das Naus beside the shipyard, with its door on the
// street that runs up beside the Paço.
export const YARD = { x: 43.5, y: 10.5, door: [47.6, 10.5] };
export const YARD_PILES = { timber: [41.5, 14], stone: [41.5, 7.5], lime: [44.5, 7], iron: [44.5, 14], tiles: [43, 10.5] };
// Where the cargo for the shops goes: the Alfândega, the customs warehouse on the quay.
export const CUSTOMS = [110.5, 3.9];
// Where builders fetch their goods.
export const depot = { x: YARD.x, y: YARD.y, door: YARD.door };

// The parish church of São Julião, where the friars say Mass and give out bread.
export const CHURCH = [82.25, 63]; // on the forecourt in front of the church's door
export const FOUNTAINS = [[76.5, 62.2], [103.5, 12.2]]; // at the crossing of the Rua Augusta, and by the east wing
const GUARD_POSTS = { stalls: [83.5, 16.5], hall: [83.5, 16.5], arcades: [82.5, 31] };
// where a soldier keeps watch over the market of the day (an object, so it follows the market when it moves)
export const GUARD_POST = [...GUARD_POSTS.stalls];
export function marketMovedTo(kind) {
  GUARD_POST.splice(0, 2, ...(GUARD_POSTS[kind] || GUARD_POSTS.stalls));
}
export const PATROL = [[76, 28], [66, 12], [86, 22], [76.5, 46], [64.75, 55], [87.75, 55], [103.5, 30], [48.5, 25], [76.5, 70], [120, 2]];
// Spots where people like to stand about: the square, the quays and the main streets.
export const STROLL = [
  [68, 20], [84, 22], [70, 10], [82, 28], [62, 6], [76.5, 46], [64.75, 62], [87.75, 62], [76.5, 78], [103.5, 46],
  [48.5, 30], [30, 8], [120, 2], [140, 2], [117, 29.2], [130, 46], [12, 46], [38, 62.2], [112, 62.2], [103.5, 78.2],
];

// Votive lanterns at street corners, lit at night before the oil lamps of the public work come. Each
// stands at the foot of a house corner where two streets cross (found on the map): drawing only.
export const LANTERNS = [
  [65.65, 63.15], [72.85, 63.15], [88.65, 63.15], [99.85, 63.15], [72.85, 79.15], [65.65, 47.15], [88.65, 47.15],
  [44.85, 47.15], [117.65, 43.35], [117.65, 26.35], [104.65, 27.35], [130.65, 43.35], [38.65, 59.35], [25.65, 43.35], [12.65, 31.35], [117.65, 75.35],
];
