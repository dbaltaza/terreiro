// The timber cages: a house going up is a frame you can see through, not a box; it casts the shadow of what
// stands of it; the builders' kit at its door stands on ground that can be walked or built on, and keeps
// clear of every door.
import test from "node:test";
import assert from "node:assert/strict";
import { hex } from "../src/iso.js";

// The sprites are drawn on an OffscreenCanvas: here, the least of one that keeps its pixels.
globalThis.OffscreenCanvas ??= class {
  constructor(w, h) {
    this.width = w;
    this.height = h;
    this.img = null;
  }
  getContext() {
    const c = this;
    return {
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (img) => (c.img = img),
      fillRect() {},
      fillStyle: "",
    };
  }
};

const { renderComplex, heightGrid, stageOf, limeOf, scaffoldTop } = await import("../src/buildings.js");
const { W, R, M, matAt, buildings, buildingLots, complexes } = await import("../src/world.js");
const { walk, cellAt } = await import("../src/grid.js");
const { siteKit, siteDoors, siteScaffold } = await import("../src/solids.js");

// One house of three storeys and a tiled hip roof, alone, in whatever state of building is asked.
function house(state, build) {
  const l = { x0: 0, y0: 0, x1: 3, y1: 3.5, eave: 52, slope: 9, cap: 17, roof: "tile", style: "pombal", state, group: 0, b: 0, color: hex("#e8dcbf"), build };
  return { lots: [l], holes: [], bbox: [0, 0, 3, 3.5], parts: [[0, 0, 3, 3.5]], shown: true };
}
// Pixels left empty between the first and last drawn pixel of each row: the ground seen through it.
function seenThrough(c) {
  const p = renderComplex(c)[0],
    { width: w, height: h, data } = p.canvas.img;
  let drawn = 0,
    through = 0;
  for (let j = 0; j < h; j++) {
    let a = -1,
      b = -1;
    for (let i = 0; i < w; i++) if (data[(j * w + i) * 4 + 3]) (a < 0 && (a = i), (b = i));
    if (a < 0) continue;
    for (let i = a; i <= b; i++) data[(j * w + i) * 4 + 3] ? drawn++ : through++;
  }
  return through / (drawn + through);
}

test("a cage being framed shows the ground through it", () => {
  for (const f of [1 / 3, 2 / 3, 1]) {
    const share = seenThrough(house("cage", { ph: "frame", f }));
    assert.ok(share > 0.05, `frame at ${f.toFixed(2)}: ${(share * 100).toFixed(1)}% seen through`);
  }
});

test("so does its stone ground floor going up, between its rooms and its first joists", () => {
  for (const f of [1 / 3, 2 / 3, 1]) assert.ok(seenThrough(house("ruin", { ph: "walls", f })) > 0.02, `the walls at ${f.toFixed(2)}`);
});

test("the stages follow the work: the frame rises, the lime fills it from the bottom, then the rafters and tiles", () => {
  const at = (state, build, found) => stageOf({ ...house(state, build).lots[0], found });
  assert.deepEqual([1 / 3, 2 / 3, 1].map((f) => at("cage", { ph: "frame", f }).up), [1, 2, 3], "storey by storey");
  const half = at("cage", { ph: "frame", f: 2 / 3 });
  assert.ok(limeOf(half, 1) > 0 && limeOf(half, 2) === 0, "the lime a storey behind the frame");
  assert.ok(!half.rafters && at("cage", { ph: "roof", f: 0 }).rafters, "the rafters once it is framed");
  assert.equal(at("ruin", { ph: "walls", f: 1 / 3 }).up, 0, "no timber on stone walls going up");
  // a cage found standing in 1765 keeps its frame up while its frame stage goes on: the lime fills it
  const found = [1 / 3, 1].map((f) => at("cage", { ph: "frame", f }, "cage"));
  assert.ok(found.every((st) => st.up === st.n), "found standing: framed to the eaves");
  assert.ok(limeOf(found[1], 2) > limeOf(found[0], 2), "and filling");
});

test("a cage found standing only goes forward: its frame stage never takes off rafters or lime it was found with", () => {
  let n = 0;
  for (let x = 0; x < 40; x += 1.5) {
    const l = { ...house("cage").lots[0], x0: x, x1: x + 3, found: "cage" };
    const was = stageOf(l);
    for (const f of [1 / 3, 2 / 3, 1]) {
      const now = stageOf({ ...l, build: { ph: "frame", f } });
      assert.ok(now.lime >= was.lime && now.rafters >= was.rafters && now.up === was.up, `at x ${x}, frame ${f.toFixed(2)}`);
      n++;
    }
  }
  assert.ok(n > 60);
});

test("the scaffold stands at least as high as the frame of a cage found standing, on either thread", () => {
  // (the lots as the world lays them out: what the main thread has, where the scaffold is put up)
  const cages = complexes.flatMap((c) => c.lots).filter((l) => l.state === "cage" && l.style === "pombal");
  assert.ok(cages.length > 10 && cages.every((l) => l.found === "cage"), "laid out knowing they were found as cages");
  for (const l of cages)
    for (const f of [1 / 3, 1]) {
      const at = { ...l, build: { ph: "frame", f } },
        st = stageOf(at);
      assert.ok(scaffoldTop(at) >= 16 + st.up * st.sh + 8, `lot at ${l.x0},${l.y0}: scaffold ${scaffoldTop(at)}, frame ${16 + st.up * st.sh}`);
    }
});

test("a cage with a courtyard cut out of it is framed along the courtyard too, not walled in timber", () => {
  // the east wing of the square: its south lot, in its cage, round the end of the courtyard (96.5 to 98.5, from 16)
  const c = complexes.find((q) => q.lots.some((l) => l.x0 === 93 && l.y0 === 12.5 && l.state === "cage"));
  const l = c.lots.find((q) => q.x0 === 93 && q.y0 === 12.5);
  renderComplex(c);
  const g = heightGrid(c, W, R * 2),
    at = (x, y) => g.data[(Math.floor((y - W.y0) * R * 2) - g.j0) * g.nx + Math.floor((x - W.x0) * R * 2) - g.i0];
  // the cells along the courtyard's west wall, inside the lot: a post one in four, not a wall of timber
  const along = [];
  for (let y = 16.0625; y < l.y1; y += 0.125) along.push(at(96.4375, y));
  const tall = along.filter((h) => h >= l.eave).length;
  assert.ok(tall > 0 && tall <= along.length / 2, `${tall} of ${along.length} cells stand to the eaves`);
});

test("a finished house is solid", () => {
  assert.equal(seenThrough(house("done")), 0);
});

// The heights a block casts its shadow from, on the shadow grid (8 cells to a tile).
function casts(c) {
  renderComplex(c);
  const g = heightGrid(c, W, R * 2);
  const v = [...g.data];
  return { most: Math.max(...v), standing: v.filter((h) => h > 0).length / v.length, v };
}

test("a cage casts the shadow of what stands of it, and a broken one", () => {
  const low = casts(house("cage", { ph: "frame", f: 1 / 3 })),
    high = casts(house("cage", { ph: "frame", f: 1 }));
  assert.ok(low.most >= 28 && low.most < 40, `one storey up: as tall as ${low.most}`);
  assert.ok(high.most >= 52, `all its storeys up: as tall as ${high.most}`);
  assert.ok(high.standing < 0.6, `its frame is open: ${(high.standing * 100).toFixed(0)}% of its cells stand`);
  const done = casts(house("done"));
  assert.equal(done.standing, 1, "a finished house stands on all its ground");
});

test("the kit at a site's door stands on ground that can be walked or built on, and clear of every door", () => {
  let sites = 0,
    placed = 0;
  for (const b of buildings) {
    if ((b.state !== "ruin" && b.state !== "cage") || b.landmark || b.style !== "pombal") continue;
    const free = (x, y) => matAt(x, y) === M.STREET; // (as life.js puts it down)
    const doors = siteDoors(b, buildingLots(b), buildings);
    const kit = siteKit(b.bbox, free, doors, siteScaffold(b.bbox, free));
    // (the kit goes on the fronts the viewer sees: a site with neither on the street has none)
    const [x0, y0, x1, y1] = b.bbox;
    let seen = false;
    for (const a of [0.3, 0.4, 0.5, 0.6, 0.7]) {
      const [sx, ey] = [x0 + (x1 - x0) * a, y0 + (y1 - y0) * a];
      seen ||= (free(sx, y0 - 0.05) && free(sx, y0 - 0.7)) || (free(x1 + 0.05, ey) && free(x1 + 0.7, ey));
    }
    sites += seen;
    placed += seen && kit.length > 0;
    for (const k of kit) {
      for (const [x, y] of k.foot) {
        const m = matAt(x, y);
        assert.ok(walk[cellAt(x, y)] || m === M.LOT, `${k.kind} of building ${b.id} at ${x.toFixed(2)},${y.toFixed(2)} on ground ${m}`);
      }
      for (const [dx, dy] of doors) {
        const d = Math.hypot(k.x - dx, k.y - dy) - k.rad;
        assert.ok(d >= 0.35, `${k.kind} of building ${b.id} ${d.toFixed(2)} from a door at ${dx},${dy}`);
      }
    }
  }
  assert.ok(sites > 20, `${sites} sites with a front on the street the viewer sees`);
  assert.ok(placed / sites > 0.8, `a kit at ${placed} of ${sites} of them`);
});
