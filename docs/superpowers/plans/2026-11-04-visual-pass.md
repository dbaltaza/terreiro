# Visual Pass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the game beautiful at a glance from 1765 to 1865: a world round the city, a real river, real light, landmarks, and works worth stopping for.

**Architecture:** Canvas drawing only, in the modules that already draw each thing. New pictures are made once in workers and blitted. Pure values (time of day, palettes, dither) live where they can be unit tested. The simulation is not changed, except for where a parish tower or a church lot replaces a lot on the map.

**Tech Stack:** Plain ES modules, canvas, workers, `node --test`, headless Chrome for screenshots. No dependencies.

**Spec:** `docs/superpowers/specs/2026-11-04-visual-pass-design.md`

## Global Constraints

- Work only in the worktree `.claude/worktrees/visual`, on branch `terreiro-visual`. Another agent is working in the main tree, on `src/talk.js`, `src/psyche.js`, `src/linedata.*.js`, `src/agents.js`, `tools/watch-minds.mjs`: touch those only where a task says so, and as little as possible.
- Must not be lost: the Pombaline fronts, the roofs and their clays, the calçada, the ruins, the ships; the late-afternoon shadow at `view(76,40,1)` about 17:00, which stays at least as good; one pixel grid, integer zooms, 1 px dark outlines; people's proportions; no new props on the Terreiro or the quay.
- Frame rate at zoom 0.5 with the CPU slowed to a sixth falls by no more than 10% over the whole pass against the start, and stays above 45 fps at zoom 1. Load time within 1 s of the start.
- Night lights: `src/buildings.js` window-glass colours `GLASS` and `GLASS_HI` must stay exact where a pane is lit at night.
- Values in the spec are starting points, tuned by eye: state any change in the report.
- Every line of text in English and Portuguese. Comments in the code's plain voice about the city. No dependencies. Commits end with the session's attribution lines. Nothing is pushed.
- Later eras (after 1865) are not polished, but must not break.

## Review Focus

- **Saved games:** a save from before this pass opens, including when a map change moved a lot; a person or building tied to a replaced lot does not throw.
- **The window:** a large or small window, device scale 2, and every zoom from 0.25 to 6: no seams, gaps or a visible edge of the far city or deep water, at the camera's limits too.
- **Night and the hours:** each change is looked at at dawn, noon, 17:00, sunset and night, not only in daylight.
- **Later works and later years:** the garden, market, palace, theatre, a paved square and modern blocks still draw correctly after each task; ships of later years still get reflections.
- **Reading the scene:** reflections, lanterns and silhouettes are drawn under what should cover them, and the UI and picking of people do not change.

---

## Task 1: Fixed framings and frame cost

**Files:**
- Create: `tools/frames.mjs`

**Interfaces:**
- Produces: `node tools/frames.mjs --out DIR [--only name,name] [--root DIR]`, writing PNGs at 1920x993, device scale 1, seed 7, with a paused clock, and `DIR/cost.json` with fps at zoom 0.5 and 1 with the CPU slowed to a sixth, and load time.

- [ ] **Step 1: Write the tool** from `/Users/dinismarques/.claude/jobs/758c8a59/tmp/visual/cap2.mjs` and `force.js`. Static server (404 to `/api/`), headless Chrome over the DevTools protocol, fresh temp profile, cleaned up on failure. Ports 4320 and 9420.
- [ ] **Step 2: Fix the framings**, as `name, x, y, zoom, hour`: `city-noon 76,28,0.5,12.5`; `city-late 76,28,0.5,16.5`; `city-sunset 76,28,0.5,19.1`; `city-night 76,28,0.5,22`; `city-far 76,28,0.25,12.5`; `terreiro-late 76,40,1,17`; `terreiro-sunset 76,30,2,19`; `river-golden 70,-14,2,18.5`; `river-noon 70,-14,3,12`; `river-night 70,-10,2,22`; `quay 104,-3,3,12`; `baixa 70,55,3,12`; `baixa-night 70,55,2,22`; `tower 58,10,3,12`; `church 82,62,2,12`; `works 112,58,3,12`; `yards 24,38,3,12`; `edge-north 76,92,1,12`; `edge-east 150,30,1,12`. A person selected and walled in: `follow`, choosing a person in the Baixa whose feet are hidden, zoom 4. Later looks, forced as `force.js` does: `later-city` (azulejos, worn fronts, paved square), `later-garden`, `later-market`, `later-palace`.
- [ ] **Step 3: Run it for the baseline.** Run: `node tools/frames.mjs --out docs/superpowers/plans/visual-frames/before`. Expected: all framings and `cost.json`, no page errors. Commit the before set: they are the comparison, about 20 files.
- [ ] **Step 4: Commit.**

## Task 2: Clean-up

**Files:**
- Modify: `src/buildings.js` (gable end, seam accents, dome roof, azulejos `tile`), `src/ground.js` (`C`, `patches`, cobble, `M.SITE`), `src/solids.js` (`renderTree`, `CROWNS`), `src/buildings.js` (pines in courtyards), `index.html` or `src/ledger.js` (panel closed by default)
- Test: `test/cleanup.test.js`

**Interfaces:**
- Produces: `renderTree("orange" | "cypress", variant)`.

- [ ] **Step 1: Write failing tests** for what can be tested: blue-and-yellow is drawn by at most about 5% of 1000 house ids; the tile pattern leaves plain plaster within 2 px of a window's frame; the ledger starts closed.
- [ ] **Step 2: Implement spec section 1.** Identify the yellow mark on the church roof (see `church` framing): say what it is in the report, and fix it if it is a fault.
- [ ] **Step 3: Compare** with `node tools/frames.mjs --out <temp> --only baixa,city-noon,tower,works,yards,later-city`. Expected: at zoom 0.5 no pale worms cross the roofs; a gable reads as a wall in shadow.
- [ ] **Step 4: Run** `npm test`. Commit.

## Task 3: Light

**Files:**
- Modify: `src/time.js` (`SKY`, `SHADE`, `NIGHT`, `sunAt`), `src/main.js` (`windowLights`, night), `src/life.js` (lanterns, stern lights)
- Test: `test/sky.test.js`

**Interfaces:**
- Produces: `LANTERNS` list in `src/places.js`, `[[x, y], ...]`, used only for drawing.

- [ ] **Step 1: Write failing tests:**

```js
test("shadows hold through the golden hour and go at dusk", () => {
  assert.equal(sunAt(18.8).strength, 1);
  assert.ok(sunAt(19.3).strength > 0 && sunAt(19.3).strength < 1);
  assert.equal(sunAt(19.7).strength, 0);
});
test("at sunset the shade is cooler than the light", () => {
  const [r, , b] = sunAt(18.6).tint;
  assert.ok(b > r);
  assert.ok(skyTint(19.2)[0] > skyTint(19.2)[2]);
});
test("the night is less blue-bright than before", () => { assert.ok(Math.max(...skyTint(1)) <= 112); });
```

Update the existing tests in `test/sky.test.js` only where these values change them.

- [ ] **Step 2: Implement spec section 2.** Lanterns go through the existing glow and `lampLight`, cut by what stands in front.
- [ ] **Step 3: Compare** `city-sunset`, `terreiro-sunset`, `terreiro-late`, `city-night`, `baixa-night`, `river-night`. Expected: sunset has two colour families; night has warm points; `terreiro-late` is as good as before.
- [ ] **Step 4: Run** `npm test`. Check `cost.json`. Commit.

## Task 4: Following someone

**Files:**
- Modify: `src/main.js` (after sprites, using `silhouette`; `shadeSmall`), `src/people.js` (back view)
- Test: `test/follow.test.js`

**Interfaces:**
- Produces: `feetHidden(px, py, heights) -> boolean`, pure, in a small module `src/seen.js`, from the heights grid: is a point on the ground behind a building as the camera sees it?

- [ ] **Step 1: Write failing tests** for `feetHidden`: a point just north-west of a tall block is hidden; a point south of it, or on open ground, is not; height 0 hides nothing.
- [ ] **Step 2: Implement spec section 3.** Only the selected person gets a ghost. Fade over .15 s. It draws above buildings and under the speech balloons.
- [ ] **Step 3: Compare** `follow` and `terreiro-late` (people in the Paço's shadow). Expected: the person is findable; shade people are legible; the walking animation still reads in the ghost.
- [ ] **Step 4: Run** `npm test`. Commit.

## Task 5: River

**Files:**
- Modify: `src/ground.js` (`water`, `C`), `src/life.js` (`drawWater`, `glints`, boat reflections), `src/boatshadow.js` (rig strength)
- Create: `src/reflect.js`
- Test: `test/water.test.js`

**Interfaces:**
- Produces: `waterTone(dist, x, y) -> [r, g, b]`, pure, in `src/ground.js`, with the ordered dither; `reflectionOf(sprite) -> canvas` in `src/reflect.js`, cached per picture, its rows halved.

- [ ] **Step 1: Write failing tests:** tones are the five of the spec; at a threshold the dither gives both neighbours in a 4 x 4 cell and is stable in x and y; the sun path's density is about 4 times at 18:00 and 1 at noon, in `glintWeight(h, x, y, sun)`, exported.
- [ ] **Step 2: Implement spec section 4.** Reflections are drawn on the water, under everything, clipped by the mask in `src/boatshadow.js` (`maskOfWater`). The Torreões' reflection is one bitmap each, updated when the building changes.
- [ ] **Step 3: Compare** `river-golden`, `river-noon`, `river-night`, `quay`, `city-noon`, `city-sunset`. Expected: boats sit in the water; gold path at the golden hour; brightest at sunset; darker than the land at night; no halo or saw-tooth.
- [ ] **Step 4: Run** `npm test`. Check `cost.json`. Commit.

## Task 6: A world past the edge

**Files:**
- Create: `src/backdrop.js`, `src/backdrop-worker.js`
- Modify: `index.html:140`, `src/main.js` (drawing order, camera limits, tint on the background), `src/ground.js` (`SLAB`, `pixel`)
- Test: `test/backdrop.test.js`

**Interfaces:**
- Produces: `backdropLayout() -> { tiers, landmarks }`, pure and seeded, in `src/backdrop.js`, and `renderBackdrop(layout) -> canvas`.

- [ ] **Step 1: Write failing tests:** no box of `backdropLayout` falls inside the map; all three landmarks are present and rise above the tiers; layout is the same on each call.
- [ ] **Step 2: Implement the river's exit (T1a of the audit) and page haze first, and compare.** The map's north and east cut edges go away where the backdrop meets them.
- [ ] **Step 3: Implement the far city, landmarks and aerial haze.** Made once, in a worker, not on the main thread. `castle()` in `src/buildings.js` is a source for the Castelo's masonry. Check positions on screen and against a map of Lisbon: from the Terreiro, the Castelo is north-east on its hill, the Sé east of it, the Carmo ruin to the north-west.
- [ ] **Step 4: Compare** `city-far`, `city-noon`, `city-sunset`, `city-night`, `edge-north`, `edge-east`, at the camera's limits and with a window of 2560 x 1300. Expected: no rhombus, a skyline along the top, a city that recedes; the backdrop takes the hour's tint.
- [ ] **Step 5: Run** `npm test`. Check `cost.json` and load time. Commit.

## Task 7: Landmarks

**Files:**
- Modify: `src/world.js` (Torreões, church lots, parish towers, Rua Augusta fronts, corners), `src/buildings.js` (`church`, tower fronts, dome, `palace`-like roofs for works), `src/life.js:1440` (palace's tower), `src/works.js:65-71` (public works' lots if needed)
- Test: `test/world.test.js`, `test/save.test.js`

- [ ] **Step 1: Write failing tests:** Torreão eave 84; church towers 2 tiles wide with the porch 2.5 wide and walkable; three parish towers stand and nobody's home or shop is lost with them; an old save with the replaced lot still opens.
- [ ] **Step 2: Implement spec section 6.** A parish tower replaces one lot of a block: its `name` and `landmark` set. Check `test/world.test.js` and anything keyed by building ids or block shapes (`src/shops.js`, `src/works.js`).
- [ ] **Step 3: Compare** `city-far` (squint: five distinct shapes), `tower`, `church`, `baixa`, `later-palace`, `later-market`, `later-city`.
- [ ] **Step 4: Run** `npm test`. Commit.

## Task 8: Timber cages

**Files:**
- Modify: `src/buildings.js` (`TIMBER`, `CAGE_IN`, `solid`, `skeleton`, `floorGoingUp`, `wall`), `src/solids.js` (`renderScaffold`), `src/life.js` (`scaffold`, `sitePile:559`, hammering dust)

- [ ] **Step 1: Write failing tests** for what can be tested: rendered cage alpha shows ground through in the stage `frame` (some empty pixels inside the outline); the site's kit is placed on walkable or lot ground and blocks no door.
- [ ] **Step 2: Implement spec section 7.** Keep the build phases in `l.build`; panels fill by `B.f`.
- [ ] **Step 3: Compare** `works`, `city-noon`, `city-late`, `tower` (the east tower in cage). Expected: from afar pale and airy, not brown blocks; close up you can name the stage. Check shadows are still cast by the true height.
- [ ] **Step 4: Run** `npm test`. Check `cost.json`. Commit.

## Task 9: Courtyards and streets

**Files:**
- Modify: `src/world.js` (`block`, colours by street), `src/buildings.js` (`addFeatures` for trees and lines, templates in `wall`), `src/life.js` (swaying rags, drawn in depth order)
- Test: `test/world.test.js`

- [ ] **Step 1: Write failing tests:** every house in a street draws from that street's three colours, the same eight plasters overall; about one yard in three has lines; the three templates are chosen from a lot's position, stably.
- [ ] **Step 2: Implement spec section 8.** Laundry sways by `after` on the block's sprite, or by a small list of lines, cut by what stands in front. Before writing floor scenes, count the yards of at least 8 x 8 tiles: if none, say so and leave them out.
- [ ] **Step 3: Compare** `yards`, `baixa`, `city-noon`, `later-city`. Expected: two or three streets nameable by colour at zoom 0.5; yards have something in them.
- [ ] **Step 4: Run** `npm test`. Commit.

## Task 10: The whole, and what to show the owner

**Files:**
- Create: `docs/superpowers/plans/visual-frames/after/*`, `docs/superpowers/plans/visual-frames/README.md`

- [ ] **Step 1: Run** `node tools/frames.mjs --out docs/superpowers/plans/visual-frames/after`. Expected: no page errors.
- [ ] **Step 2: Compare** all with `before`, at both the whole-city and close framings, and at every hour. Fix the worst thing that is left, if small.
- [ ] **Step 3: Check the cost** against Global Constraints; if over, say which task's drawing costs most, and cut it down.
- [ ] **Step 4: Write `README.md`** listing before and after pairs in the order worth looking at, with what changed, in a few lines each.
- [ ] **Step 5: Run** `npm test`, a 2-minute run at `fast(64)` with no page errors, and open a save made before this pass. Commit.
