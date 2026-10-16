// Where the city buys: open stalls on the Terreiro, until the governor has a covered market built over
// them; and all along, shops on the ground floors of the Baixa, each street to its trade as the
// Pombaline plan laid them out (gold in the Rua do Ouro, cloth in the Rua dos Fanqueiros, grocers in the
// Rua da Prata).
import { hash } from "./iso.js";
import { buildings, matAt, M } from "./world.js";
import { STALLS, ARCADE_SHOPS, venue, MERCADO, CUSTOMS } from "./places.js";

export const GOODS = { bread: ["grain"], fish: ["fish"], grocer: ["wine", "oil"], cloth: ["cloth"] };
export const shops = [];

// The streets of the scene: running up from the square (x), and across the Baixa (y).
const UP = [[12, "Rua do Arsenal"], [25, "Rua dos Sapateiros"], [38, "Rua dos Correeiros"], [48.5, "Rua do Arsenal"], [64.75, "Rua do Ouro"], [76.5, "Rua Augusta"], [87.75, "Rua da Prata"], [103.5, "Rua dos Fanqueiros"], [116.9, "Rua dos Douradores"], [130, "Rua da Madalena"], [143, "Rua dos Bacalhoeiros"]];
const ACROSS = [[46.2, "Rua Nova d'El-Rei"], [62.2, "Rua de São Julião"], [78.2, "Rua da Conceição"], [91, "Rua de São Nicolau"]];
// The name of the street a door opens on: the nearest of them.
function streetAt(x, y) {
  const up = UP.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a));
  const across = ACROSS.reduce((a, b) => (Math.abs(b[0] - y) < Math.abs(a[0] - y) ? b : a));
  return Math.abs(up[0] - x) <= Math.abs(across[0] - y) ? up[1] : across[1];
}
// The trade of a Baixa street.
const GUILD = { "Rua do Ouro": "cloth", "Rua da Prata": "grocer", "Rua dos Fanqueiros": "cloth", "Rua dos Correeiros": "cloth", "Rua dos Sapateiros": "cloth", "Rua dos Douradores": "grocer", "Rua dos Bacalhoeiros": "fish" };

// A shop's door: the middle of its building's front on a street.
function door(b) {
  const [x0, y0, x1, y1] = b.bbox;
  for (const [x, y] of [[b.x, y0 - 0.6], [x1 + 0.6, b.y], [x0 - 0.6, b.y], [b.x, y1 + 0.6]]) if (matAt(x, y) === M.STREET) return [x, y];
  return null;
}

export function initShops() {
  shops.length = 0;
  for (const s of STALLS) shops.push({ id: s.id, key: "stall-" + s.id, goods: s.goods, x: s.x, y: s.y, door: [s.x - 0.2, s.y - 1.25], stall: true });
  // the covered market's three counters, each with its own door on the square and its own queue
  ["bread", "fish", "grocer"].forEach((k, i) => shops.push({ id: k, key: "market-" + k, goods: GOODS[k], x: MERCADO[0] - 2 + i * 2, y: MERCADO[1] + 0.6, door: [MERCADO[0] - 2 + i * 2, MERCADO[1]], line: [0, -1], market: true }));
  // under the arcade: the counter in the arch, the queue out into the square
  for (const s of ARCADE_SHOPS) shops.push({ id: s.id, key: "arcade-" + s.id, goods: s.goods, x: s.x, y: s.y, door: [s.x, s.y - 1.3], counter: [s.x, s.y], line: [0, -1], arcade: true });
  // about one Baixa house in five keeps a shop on its ground floor (once the house is finished)
  for (const b of buildings) {
    if (b.style !== "pombal" || b.zone !== "baixa" || hash(b.id, 7, 7) > 0.2) continue;
    const d = door(b);
    if (!d) continue;
    const street = streetAt(...d);
    const kind = GUILD[street] || ["bread", "bread", "grocer", "cloth", "fish"][Math.floor(hash(b.id, 8, 8) * 5)];
    shops.push({ id: kind, key: kind + "-" + b.id, goods: GOODS[kind], x: b.x, y: b.y, door: d, b, street });
  }
}

// Is the shop open for business?
export function isOpen(s) {
  // the open stalls trade until a covered market is built, and the market from then on
  if (s.stall && venue.kind !== "stalls") return false;
  if (s.market && venue.kind !== "hall") return false;
  if (s.arcade && venue.kind !== "arcades") return false;
  if (s.b && s.b.state !== "done") return false;
  return true;
}
// Shut for the works: scaffolding over the door. Nobody can tell from afar; they find out at the door.
export const shut = (s) => !!s.b?.works;
// The nearest shop of a trade that is open, leaving out those `avoid` says not to try (known to be shut).
export function nearestShop(kind, x, y, avoid) {
  let best = null,
    bd = Infinity;
  for (const s of shops) {
    if (s.id !== kind || !isOpen(s) || avoid?.(s)) continue;
    const d = Math.hypot(s.door[0] - x, s.door[1] - y);
    if (d < bd) (bd = d), (best = s);
  }
  return best;
}
// Where a porter takes food off a ship: the market of the day.
export function marketDoor(g) {
  if (venue.kind === "stalls") {
    const s = STALLS.find((q) => q.goods.includes(g));
    return [s.x, s.y + 0.95];
  }
  if (venue.kind === "arcades") {
    const s = ARCADE_SHOPS.find((q) => q.goods.includes(g));
    if (s) return [s.x + 0.9, s.y - 0.3]; // set down beside the counter
  }
  return venue.kind === "hall" ? MERCADO : CUSTOMS;
}
// The open shop of the market of the day for a trade (the stall, the counter in the hall or under the
// arcade), for its stallholder.
export function marketShop(id) {
  return shops.find((s) => s.id === id && (s.stall || s.market || s.arcade) && isOpen(s)) || null;
}
