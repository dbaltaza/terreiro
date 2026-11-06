// How friendship holds over the years, with no browser: a city of a couple of hundred people stepped on by itself,
// and each year (or decade) the mean n of a relation, the share of live pairs with n >= 1, the sizes of rel and know,
// and the length of the save. There are no ships, no council and no events here, only people meeting people, so
// the figures are for comparing one fade with another and not for reading as the game's own.
//   node tools/probe-friendship.mjs [--years 40] [--people 220] [--fade 0.93] [--forgotten 0.15] [--every 10] [--seed 1]
import "../test/seed.js";
import * as E from "../src/economy.js";
import { initPeople, people, stepPeople, mind } from "../src/agents.js";
import { clock, DAY, anim, year } from "../src/time.js";
import { writeSave } from "../src/save.js";

const arg = (k, d) => (process.argv.includes("--" + k) ? Number(process.argv[process.argv.indexOf("--" + k) + 1]) : d);
const YEARS = arg("years", 40),
  COUNT = arg("people", 220),
  EVERY = arg("every", 10);
if (process.argv.includes("--fade")) mind.RATE.fade = arg("fade", mind.RATE.fade);
if (process.argv.includes("--forgotten")) mind.RATE.forgotten = arg("forgotten", mind.RATE.forgotten);
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const city = E.createCity(E.makeSites(), { stock: { grain: 4000, fish: 4000, bread: 4000 } });
city.prestige = 100; // (so that the monthly migration brings newcomers in as people die, and the city keeps its size)
initPeople(city, {}, COUNT);
anim.speed = 64; // (as at the fastest: a talk is a line, its effects the whole)
clock.speed = 64;

const report = (label) => {
  const live = new Set(people.map((p) => p.id));
  let pairs = 0,
    sum = 0,
    friends = 0,
    dead = 0,
    know = 0;
  for (const p of people) {
    know += Object.keys(p.know).length;
    for (const [id, o] of p.rel) {
      if (!live.has(id)) { dead++; continue; }
      pairs++;
      sum += o.n;
      if (o.n >= 1) friends++;
    }
  }
  store.clear();
  writeSave({ clock, city, people, era: { applied: [] } });
  const save = [...store.values()][0]?.length ?? 0;
  const n = people.length;
  console.log([label, n, (sum / Math.max(1, pairs)).toFixed(3), ((100 * friends) / Math.max(1, pairs)).toFixed(1) + "%", ((100 * friends) / Math.max(1, n * (n - 1))).toFixed(2) + "%", (pairs / n).toFixed(0), (dead / n).toFixed(0), (know / n).toFixed(0), save].join("\t"));
};
console.log(["year", "people", "mean n", "n>=1 of pairs", "n>=1 of all", "rel/person", "dead/person", "know/person", "save chars"].join("\t"));
let nextMonth = clock.t + DAY,
  nextReport = clock.t + EVERY * 12 * DAY;
const end = clock.t + YEARS * 12 * DAY;
while (clock.t < end) {
  const dt = 0.45;
  clock.t += dt;
  stepPeople(dt);
  if (clock.t >= nextMonth) (nextMonth += DAY), mind.migrate();
  if (clock.t >= nextReport) (nextReport += EVERY * 12 * DAY), report(year().toFixed(0));
}
report("end " + year().toFixed(0));
