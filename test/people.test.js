// How people make up their minds: what they need, what they believe and whom they believe, what they
// do when the city changes around them.
import "./seed.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/economy.js";
import { initPeople, people, learn, exchange, moveOut, mind, MAX_PEOPLE } from "../src/agents.js";
import { buildings } from "../src/world.js";
import { shops, shut, nearestShop, isOpen } from "../src/shops.js";
import { clock } from "../src/time.js";

const city = E.createCity(E.makeSites(), { stock: { grain: 40, fish: 40 } });
initPeople(city, {}, 160);
clock.t = 360 * 0.2; // late morning on the first day, the market open
const residents = people.filter((p) => p.role === "resident");
const calm = (p) => Object.assign(p, { hunger: 0, energy: 1, lonely: 0, needs: 0, know: {}, rel: new Map(), hist: [], goal: null, task: null, act: null });

test("everyone has a character of their own", () => {
  const a = residents[0].traits,
    b = residents[1].traits;
  assert.deepEqual(Object.keys(a).sort(), ["curiosity", "diligence", "patience", "piety", "pride", "sociability"]);
  assert.notDeepEqual(a, b);
  assert.ok(people.filter((p) => p.role === "friar").every((p) => p.traits.piety >= 0.6));
});

test("a hungry person who saw bread at the stall goes to eat rather than stroll", () => {
  const p = calm(residents[2]);
  p.hunger = 0.95;
  learn(p, "stall:bread", true);
  const opts = mind.weigh(p).sort((a, b) => b.u - a.u);
  assert.equal(opts[0].key, "eat");
  assert.ok(opts[0].why.some((w) => /hungry|fome/.test(w)), "the reasons say why");
});

test("with the market under the arcades, bread is bought in an arch of the north wing, in a line", async () => {
  const { venue } = await import("../src/places.js");
  const { queueSlot } = await import("../src/agents.js");
  venue.kind = "arcades";
  const s = nearestShop("bread", 76, 20);
  assert.ok(s.arcade && s.y > 35, "an arch of the north wing");
  assert.ok(!shops.filter((q) => q.stall).some(isOpen), "the stalls on the square are gone");
  const line = [0, 1, 2].map((k) => queueSlot(s, k));
  assert.ok(line.every(([x]) => x === line[0][0]) && line[1][1] < line[0][1] && line[2][1] < line[1][1], "one behind the other, out into the square");
  venue.kind = "stalls";
});

test("a choice can be followed back: who told them, who told that one, who saw it", () => {
  const [a, b, c] = residents.slice(27, 30).map(calm);
  learn(a, "stall:fish", true); // a saw it
  learn(b, "stall:fish", true, a); // a told b
  learn(c, "stall:fish", true, b); // b told c
  assert.deepEqual(c.know["stall:fish"].chain.map((x) => x.who ?? "saw:" + x.saw), [b.name, a.name, "saw:" + a.name]);
  c.hunger = 0.95;
  const eat = mind.weigh(c).find((o) => o.key === "eat");
  assert.ok(eat.keys.includes("stall:fish"), "the choice to eat names the belief it rests on");
});

test("whoever passes on news says it aloud, and someone who is not believed hears so", () => {
  const [p, q] = residents.slice(23, 25).map(calm);
  Object.assign(p, { inside: false, say: null });
  Object.assign(q, { inside: false, say: null });
  learn(p, "stall:fish", true);
  exchange(p, q);
  assert.match(p.say.text, /fish|peixe/i);
  const [a, b] = residents.slice(25, 27).map(calm);
  Object.assign(b, { inside: false, say: null });
  b.rel.set(a.id, { n: -2, name: a.name, why: "quarrel" });
  learn(a, "stall:bread", false);
  learn(b, "stall:bread", true);
  b.know["stall:bread"].t = -100;
  exchange(a, b);
  assert.match(b.say.text, new RegExp(a.name));
});

test("a friend's word counts for more than a stranger's, and an enemy's for least", () => {
  const [p, friend, stranger, enemy] = residents.slice(3, 7).map(calm);
  p.rel.set(friend.id, { n: 2, name: friend.name, why: "talk" });
  p.rel.set(enemy.id, { n: -2, name: enemy.name, why: "quarrel" });
  learn(p, "stall:fish", true, friend);
  const f = mind.sure(p, "stall:fish");
  learn(p, "stall:fish", true, stranger);
  const s = mind.sure(p, "stall:fish");
  learn(p, "stall:fish", true, enemy);
  const e = mind.sure(p, "stall:fish");
  assert.ok(f > s && s > e, `${f} > ${s} > ${e}`);
});

test("someone will not take news from a person they quarrelled with", () => {
  const [p, q] = residents.slice(7, 9).map(calm);
  p.know["stall:bread"] = { v: true, t: clock.t - 50, from: null };
  q.know["stall:bread"] = { v: false, t: clock.t - 5, from: null };
  p.rel.set(q.id, { n: -2, name: q.name, why: "quarrel" });
  exchange(q, p);
  assert.equal(p.know["stall:bread"].v, true);
  assert.ok(p.hist.some((h) => h.text.includes(q.name)), "they remember not believing it");
});

test("news on the way changes the plan, and they remember why", () => {
  const p = calm(residents[9]);
  mind.deliberate(p);
  assert.notEqual(p.goal.key, "eat");
  p.goal = { key: "work", label: "carry timber to a site", u: 0.3 }; // a real plan, not a stroll
  p.hunger = 1;
  learn(p, "stall:bread", true); // they see the bread come in
  assert.ok(p.rethink, "news that bears on plans makes them think again");
  mind.rethink(p);
  assert.equal(p.goal.key, "eat");
  assert.ok(p.hist.slice(0, 3).some((h) => /changed plans|mudou de ideias/.test(h.text)), "the change of mind is remembered");
});

test("people whose house goes under works stay with a friend, and go home when it is done", () => {
  const p = people.find((q) => q.role === "resident" && mind.homeBid(q) != null);
  const friend = people.find((q) => q !== p && q.home && mind.homeBid(q) !== mind.homeBid(p) && q.name !== p.name);
  const home = p.home;
  p.rel.set(friend.id, { n: 3, name: friend.name, why: "talk" });
  const s = E.makeSite(mind.homeBid(p), "renovate");
  moveOut(s);
  assert.ok(p.displaced);
  assert.deepEqual(p.home, friend.home);
  assert.ok(buildings[s.bid].works, "the house is under works");
  mind.moveBack(s);
  assert.equal(p.displaced, null);
  assert.deepEqual(p.home, home);
  assert.ok(!buildings[s.bid].works);
  assert.ok((friend.rel.get(p.id)?.n || 0) > 0, "the friend remembers having them");
});

test("a shop under scaffolding is shut, and those who know it go to another", () => {
  const s = shops.find((q) => q.b && q.id === "bread" && shops.filter((o) => o.id === "bread" && o.b && o !== q).length);
  s.b.works = true;
  assert.ok(shut(s));
  const avoid = (q) => q === s;
  assert.notEqual(nearestShop("bread", s.door[0], s.door[1], avoid), s);
  s.b.works = false;
});

test("a petition left at the board reaches the governor's summary in the petitioner's words", () => {
  const p = calm(residents[10]);
  mind.petition(p, "terreiro", "dust", "the dust gives us no rest");
  const sum = E.summary(city, { people: people.length });
  assert.equal(sum.petitions.terreiro.dust, 1);
  assert.match(sum.petitions.terreiro.lines[0], new RegExp(p.name));
});

test("a friend with bread shares it with a hungry friend", () => {
  const [giver, hungry] = residents.slice(11, 13).map(calm);
  hungry.hunger = 0.9;
  mind.share(giver, hungry);
  assert.ok(hungry.hunger < 0.9 && giver.hunger > 0);
  assert.ok(hungry.rel.get(giver.id).n > 0);
});

test("the city takes no more people than the scene can hold", () => {
  assert.ok(people.length <= MAX_PEOPLE);
});

// ---- when something happens ----
import { feelQuake } from "../src/agents.js";
import { initEvents, fire, quench, stepEvents } from "../src/events.js";

test("after an aftershock the frightened make for open ground, and the devout pray", () => {
  const p = calm(residents[13]);
  p.traits.patience = 0.1;
  feelQuake();
  assert.ok(p.fear > 0.7);
  const best = mind.weigh(p).sort((a, b) => b.u - a.u)[0];
  assert.ok(["fear", "pray"].includes(best.key), best.key);
  for (const q of people) q.fear = 0;
});

test("a fire draws people with buckets, and enough water puts it out", () => {
  initEvents(city, {});
  const s = city.sites.find((q) => q.b && !q.done && q.state === "cage");
  const f = fire(s);
  const p = calm(residents[14]);
  p.traits.diligence = 1;
  Object.assign(p, { x: s.x + 6, y: s.y });
  learn(p, "fire:" + s.bid, true);
  const opt = mind.weigh(p).find((o) => o.key === "fire");
  assert.ok(opt && opt.u > 0.5, "they would go and help");
  for (let k = 0; k < 12; k++) quench(f, p);
  stepEvents(0.01);
  assert.ok(!city.fires.includes(f), "the fire is out");
  assert.equal(s.state, "cage", "and the cage is saved");
});

test("a desperate man with no food in sight thinks of snatching a porter's load; caught, he goes to the cells", () => {
  const [p] = residents.slice(15, 16).map(calm);
  const porter = people.find((q) => q.role === "porter");
  Object.assign(p, { hunger: 1, traits: { ...p.traits, piety: 0.05, patience: 0.05 } });
  for (const id of ["bread", "fish"]) learn(p, "stall:" + id, false);
  Object.assign(porter, { x: p.x + 0.8, y: p.y, inside: false, carry: { res: "grain", n: 4, next: () => {} } });
  mind.weigh(p); // (the people around are counted as the scene steps)
  const opts = mind.weigh(p);
  if (opts.some((o) => o.key === "steal")) assert.match(opts.find((o) => o.key === "steal").label, /grain|trigo/);
  const guard = people.find((q) => q.role === "guard");
  mind.arrest(guard, p);
  assert.ok(p.jailed > clock.t);
  assert.ok((p.rel.get(guard.id)?.n || 0) < 0);
  porter.carry = null;
});

test("a friend who hears someone is hurt goes to help him to the friars", () => {
  const [p, q] = residents.slice(16, 18).map(calm);
  q.injured = clock.t + 100;
  q.carer = null;
  Object.assign(q, { x: p.x + 2, y: p.y });
  p.rel.set(q.id, { n: 2, name: q.name, why: "talk" });
  learn(p, "hurt:" + q.id, q.name);
  const best = mind.weigh(p).sort((a, b) => b.u - a.u)[0];
  assert.equal(best.key, "help");
  assert.ok(!mind.weigh(q).some((o) => o.key === "work"), "the hurt do no work");
});

// ---- round 6: the river, the ships, the great buildings, the council ----
import { launchSeen, rehouse, onSession, ballots, vetoed } from "../src/agents.js";

test("in a tremor people near the river run inland, away from it", () => {
  const p = calm(residents[18]);
  Object.assign(p, { x: 70, y: 2, inside: false });
  feelQuake(true);
  const best = mind.weigh(p).sort((a, b) => b.u - a.u)[0];
  assert.equal(best.key, "fear");
  best.run(p);
  assert.ok(p.task.y > 50, `running to y ${p.task.y}`);
  for (const q of people) q.fear = 0;
});

test("in a great tremor a builder by the river drops his work at once and runs inland", () => {
  const p = calm(residents[22]);
  Object.assign(p, { x: 72, y: 20, inside: false, traits: { ...p.traits, diligence: 1 } });
  p.goal = { key: "work", label: "build", u: 0.9 };
  p.act = { t: 30, kind: "work", anim: "hammer" };
  city.quake = { t: clock.t, strong: true };
  feelQuake(true);
  assert.equal(p.act, null, "the work is put down");
  assert.equal(p.goal.key, "fear");
  assert.equal(p.whyKey, "flee");
  assert.ok(p.task.y > 50, `running to y ${p.task.y}`);
  assert.ok(p.hist.some((h) => /changed plans|mudou de ideias/.test(h.text)), "giving up the work is remembered");
  city.quake = null;
  for (const q of people) (q.fear = 0), (q.task = null), (q.act = null);
});

test("a launch makes those who saw it proud, and those who built her prouder", () => {
  const [a, b] = residents.slice(19, 21).map(calm);
  Object.assign(a, { x: 20, y: 10, inside: false });
  Object.assign(b, { x: 22, y: 10, inside: false, role: "shipwright" });
  launchSeen({ x: 23, y: 5, name: "São Vicente" });
  assert.ok(a.proud > 0.5 && b.proud > a.proud);
  assert.match(b.hist[0].text, /São Vicente/);
  b.role = "resident";
});

test("a block taken for a great building finds its families homes elsewhere", () => {
  const p = people.find((q) => q.role === "resident" && mind.homeBid(q) != null);
  const was = mind.homeBid(p);
  rehouse([was], "a theatre");
  assert.notEqual(mind.homeBid(p), was);
  assert.ok(p.hist.some((h) => /theatre/.test(h.text)));
});

test("at the council each person leans their own way, and a friend can talk them round", () => {
  const s = { id: 99, options: [{ kind: "theatre", district: "baixa", key: "t" }, { kind: "convent", district: "baixa", key: "c" }, { kind: "granary", district: "baixa", key: "g" }] };
  city.council = { session: s, history: [], next: 0, id: 99 };
  onSession(s);
  const devout = calm(residents[21]),
    curious = calm(residents[22]);
  // (both patient: two short tempers who disagree argue instead, which is another test)
  Object.assign(devout.traits, { piety: 1, curiosity: 0, sociability: 0, pride: 0.2, patience: 0.8 });
  Object.assign(curious.traits, { piety: 0, curiosity: 1, sociability: 1, patience: 0.8 });
  assert.equal(mind.opinion(devout, s)[0].o.kind, "convent");
  assert.equal(mind.opinion(curious, s)[0].o.kind, "theatre");
  assert.deepEqual(mind.opinion(devout, s), mind.opinion(devout, s), "the same person, the same mind");
  devout.rel.set(curious.id, { n: 3, name: curious.name, why: "talk" });
  for (let k = 0; k < 12; k++) mind.sway(curious, devout);
  assert.ok(devout.leaning.t > 0, "the friend's word leaves its mark");
  // those who came to the square vote; a veto sours them
  devout.ballot = { sid: 99, key: "c", n: 1 };
  curious.ballot = { sid: 99, key: "t", n: 0 };
  assert.deepEqual(ballots(s), { c: 1, t: 1 });
  const anger = curious.anger;
  vetoed({ id: 99, winner: s.options[0] });
  assert.ok(curious.anger > anger && curious.hist.some((h) => /vetoed/.test(h.text)));
  city.council = null;
  devout.ballot = curious.ballot = null;
});

test("an argument at the council is raised voices, not an emergency: nobody is hushed by it", () => {
  const s = { id: 98, options: [{ kind: "theatre", district: "baixa", key: "t" }, { kind: "convent", district: "baixa", key: "c" }, { kind: "granary", district: "baixa", key: "g" }] };
  city.council = { session: s, history: [], next: 0, id: 98 };
  onSession(s);
  const devout = calm(residents[21]),
    curious = calm(residents[22]);
  Object.assign(devout.traits, { piety: 1, curiosity: 0, sociability: 0, pride: 0.2, patience: 0.1 });
  Object.assign(curious.traits, { piety: 0, curiosity: 1, sociability: 1, patience: 0.1 });
  Object.assign(devout, { inside: false });
  Object.assign(curious, { inside: false });
  mind.sway(curious, devout);
  assert.ok(devout.say?.alarm, "they raise their voices");
  assert.ok(!devout.say.emergency, "and it is not a cry that everyone about drops what they say for");
  city.council = null;
});

test("someone shut in where they stood steps out to open ground that leads to the square", async () => {
  const { blockRect, rewalk, reachable, cellAt: at, walk: open } = await import("../src/grid.js");
  const { stepOut } = await import("../src/agents.js");
  const p = calm(residents[40]);
  Object.assign(p, { inside: false, x: 76.25, y: 22.25 });
  // a fence put up round them on the open square: their own cell and everything about it closed
  blockRect(74.5, 20.5, 78, 24);
  assert.ok(!reachable(at(p.x, p.y)), "nobody can walk out of where they stand");
  assert.ok(stepOut(p));
  const c = at(p.x, p.y);
  assert.ok(open[c] && reachable(c), "out on ground that leads somewhere");
  rewalk(74.5, 20.5, 78, 24);
});

test("whatever breaks off someone's work lets go of their place at the site", async () => {
  const { moreShipwrights } = await import("../src/agents.js");
  const p = people.find((q) => q.kind === "labourer" && q.role === "builder");
  const s = { workers: 1, done: false };
  Object.assign(p, { inside: false, carry: null, site: s, act: { t: 10, kind: "work", cancel: () => s.workers-- } });
  moreShipwrights(people.length); // taken on at the Arsenal in the middle of it
  assert.equal(p.role, "shipwright");
  assert.equal(s.workers, 0, "the site no longer counts him");
  assert.equal(p.site, null);
});

test("sent to an empty stall on someone's word, they blame the teller, say so, and set others right", async () => {
  const { interesting } = await import("../src/agents.js");
  const [teller, p, other] = residents.slice(44, 47).map(calm);
  for (const q of [teller, p, other]) q.inside = false;
  learn(teller, "stall:fish", true); // the teller saw fish this morning
  learn(p, "stall:fish", true, teller); // and told p, and other
  learn(other, "stall:fish", true, teller);
  const s = shops.find((q) => q.stall && q.id === "fish");
  learn(p, "stall:fish", false); // p goes, and finds it empty
  mind.misled(p, { name: teller.name, id: teller.id }, s);
  assert.ok(p.rel.get(teller.id).n < 0 && p.rel.get(teller.id).why === "misled", "thinks the less of the teller");
  assert.ok(p.hist[0].text.includes(teller.name), "and remembers whose word it was");
  assert.ok(p.say?.text.includes(teller.name), "and says so aloud");
  // twice, and the teller is no longer believed
  mind.misled(p, { name: teller.name, id: teller.id }, s);
  assert.ok(mind.trust(p, teller.id) < 0.5);
  // passing it on: the other, who had it from the same teller, is set right and thinks the less of him too
  p.know["stall:fish"].t = other.know["stall:fish"].t + 10;
  exchange(p, other);
  assert.equal(other.know["stall:fish"].v, false);
  assert.ok((other.rel.get(teller.id)?.n || 0) < 0);
  // and whoever wants someone worth following is pointed to the one sent on a fool's errand
  const r = interesting();
  assert.equal(r.p, p);
  assert.equal(r.why, "misled");
});

// What they have lived through, said where it weighs: whom they believe and why, what frightened them,
// what made them proud.
test("a friend's word comes with the friendship, an enemy's with the grudge", () => {
  const [p, friend, enemy] = residents.slice(31, 34).map(calm);
  p.hunger = 0.95;
  p.rel.set(friend.id, { n: 2, name: friend.name, why: "beam" });
  learn(p, "stall:bread", true, friend);
  const eat = mind.weigh(p).find((o) => o.key === "eat");
  assert.ok(eat.why.some((w) => w.includes(friend.name) && /carried a beam together|carregaram uma viga juntos/.test(w)), eat.why.join(" | "));
  calm(p).hunger = 0.95;
  p.rel.set(enemy.id, { n: -2, name: enemy.name, why: "misled" });
  learn(p, "stall:bread", true, enemy);
  const doubt = mind.weigh(p).find((o) => o.key === "eat");
  assert.ok(doubt.why.some((w) => w.includes(enemy.name) && /sent them to an empty stall|mandou-o a uma banca vazia/.test(w)), doubt.why.join(" | "));
});

test("the frightened say what frightened them", () => {
  const p = calm(residents[34]);
  p.traits.patience = 0.1;
  feelQuake();
  const fear = mind.weigh(p).find((o) => o.key === "fear");
  assert.ok(fear.why.some((w) => /since the tremor|desde o sismo/.test(w)), fear.why.join(" | "));
  for (const q of people) (q.fear = 0), (q.fearWhy = null);
});

test("pride in the city after a launch shows in the reasons for working", () => {
  const p = calm(residents[35]);
  Object.assign(p, { x: 20, y: 10, inside: false, role: "varina", fish: 0 });
  learn(p, "falua", true);
  launchSeen({ x: 23, y: 5, name: "Santa Clara" });
  const work = mind.weigh(p).find((o) => o.key === "work");
  assert.ok(work.why.some((w) => w.includes("Santa Clara")), work.why.join(" | "));
  Object.assign(p, { role: "resident", proud: 0, proudWhy: null });
});
