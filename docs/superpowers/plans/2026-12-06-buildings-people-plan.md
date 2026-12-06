# Houses and people up close (T11, T12): implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking. Visual work gets the same rigour as the minds: spec, plan, a subagent per task, review per task.

**Goal:** Pombaline fronts and roofs with stone, depth, weather and smoke that read at every zoom without noise, and townspeople of 1765 to 1865 dressed by trade and class, with faces, a real walk, work, talk, sitting and idling, with the pixelfx effects merged in.

**Architecture:** Drawing only. The buildings' colour functions are split out of `buildings.js` into `fronts.js` and `roofs.js`, so that three groups can work on houses at once. The people's drawing is split three ways: `poses.js` (the skeleton and limbs, frame by frame), `people.js` (dress, faces, hats and loads painted on a pose), and `figures.js` (what `agents.js` today does to pick a strip and a frame and to place a person on screen). Everything that depends on a person's size reads it from anchors exported by `people.js`.

**Tech stack:** Plain ES modules, canvas, workers, `node --test`, headless Chrome for screenshots (`tools/frames.mjs`). No dependencies.

**Spec:** `2026-12-06-buildings-people-design.md` (to be placed in `docs/superpowers/specs/`).

**Base:** branch `terreiro-npc-minds` at `b202b37`. **Before anything:** `src/life.js` there still has conflict markers round its imports (see the spec, "Blocking"). They must be resolved and the page seen to load (`node tools/frames.mjs --only baixa`) before Stage 0.

## Global Constraints

- The Global Constraints of `docs/superpowers/plans/2026-11-04-visual-pass.md` hold:
  - Frame rate at zoom 0.5 with the CPU slowed to a sixth falls by no more than 10% against the start of the visual pass, and stays above 45 fps at zoom 1. Load within 1 s of that start.
  - `GLASS` and `GLASS_HI` stay exact where a pane is lit at night.
  - One pixel grid, integer zooms, 1 px dark outlines. The 17:00 shadow at `view(76,40,1)` stays at least as good. No props on the Terreiro or the quay.
  - Text in English and Portuguese. No dependencies. Commits end with the session's attribution lines. Nothing is pushed.
- The spec's rules 1 to 7 hold. In particular: **drawing only** (the headless people run is identical), and **zoom 0.5 phase stability** (no more than 15% above the base).
- Other work in flight: someone is moving draw order from `src/main.js` into a new `src/depth.js` and caching window panes. The minds agent owns `src/talk.js`, `src/psyche.js`, `src/linedata.*.js`, `tools/watch-minds.mjs`, and the minds in `src/agents.js`. Touch `main.js` only for the one-line follow offset (Group P0), after `depth.js` lands. Touch `agents.js` only in Group P0 (to move its drawing out). Do not touch the pane code until the pane cache lands (Group B-C2).
- Do not run the 100-year test. Never open `.env`. No bare `git stash`. No push.
- Values in the spec are starting points, tuned by eye. State any change in the report.

## Review focus

- **Far view:** `city-noon`, `city-half` (a crop of it), `baixa-half` and `city-far` look the same at a glance as before. Roofs and fronts have the same tones, and nothing shimmers when the camera pans at 0.5. Pan by 1 px and compare two shots.
- **Night:** the lit panes are the same in number and place (`baixa-night`, `room-night`, `street-night`), and the shops still lay their light (`baixa-evening`).
- **People everywhere they are drawn:** in the street, in the boat (the rowers), in the ledger's portrait, as the ghost behind a house (`follow`, `follow-night`), with their cast shadows at 17:00, with balloons and icons over their heads, and with the pixelfx effects on them.
- **Saves:** a save from before opens. No new field is saved (the trade is drawn from `p.look` and the role, never stored).
- **Later years:** `street-1860`, `later-city` and `tiles` draw. 1850 fashion is drawn with the new detail.

---

## Order and parallel groups

```
Stage 0a  G0  framings, sheet tool, test helpers and fixtures        (serial, first, small)
Stage 0b  B0  split buildings.js      ||  P0  npc-fx merge, people split, anchors, size
Stage 1   B-A fronts  ||  B-B roofs  ||  B-C smoke  ||  P-A dress and faces  ||  P-B motion
Stage 2   B-C2 golden glass (after the pane cache)  ||  P-C children (if the owner says yes)  ||  P-D new fx (optional)
Stage 3   I   integration, cost, full framings, review, the owner's look
```

Which files each group owns. A group writes only in its own files. "Reads" means it may import from those files but must not edit them.

| Group | Owns (creates or modifies) | Reads |
|---|---|---|
| G0 | `tools/frames.mjs`, `tools/people-sheet.mjs` (new), `tools/bench-houses.mjs` (new), `test/helpers/pixels.js` (new), `test/fixtures/*.json` (new) | everything |
| B0 | `src/buildings.js`, `src/fronts.js` (new), `src/roofs.js` (new), `test/split.test.js` (new) | |
| P0 | `src/agents.js` (drawing section only), `src/figures.js` (new), `src/people.js`, `src/poses.js` (new), `src/npcfx.js` and `src/vendor/pixelfx/**` (from the merge), `src/life.js` (`HEAD` and the rowers only), `src/ledger.js` (the portrait canvas), `index.html` (`#who .portrait` CSS), `src/main.js` (the follow offset only), `NOTICE.md`, `test/figures.test.js` (new) | |
| B-A | `src/fronts.js`, `test/fronts.test.js` (new) | `buildings.js` |
| B-B | `src/roofs.js`, `src/buildings.js` (`addFeatures`: dormer placement and chimney shape; `renderPart`'s accents pass), `test/roofs.test.js` (new) | `fronts.js` |
| B-C | `src/smoke.js` (new), `src/life.js` (the `hearths`, `puffs` and smoke-drawing code is moved out to `smoke.js`, leaving calls), `test/smoke.test.js` (new) | |
| B-C2 | the file where the pane cache lives after that work (where `paneRuns` are drawn at night), and `test/lights.test.js` | |
| P-A | `src/people.js` (paint: dress, faces, hats, loads, trades, palette), `test/sprites.test.js` (new) | `poses.js` |
| P-B | `src/poses.js`, `src/figures.js`, `src/npcfx.js`, `test/poses.test.js` (new) | `people.js` |
| P-C | `src/children.js` (new), one hook line in `src/figures.js` (after P-B is merged), `test/children.test.js` | |
| P-D | `src/vendor/pixelfx/fx/terreiro/*.js` (new effects), `src/npcfx.js` (after P-B), `NOTICE.md` | |

Stage 1's five groups touch disjoint files, so they can run in five worktrees. B-B and B-A share no file: B-A is `fronts.js` only, and the chimney and dormer colours that B-B changes move to `roofs.js` in B0. P-A and P-B share no file: the pose (limbs, tools in the hands) is `poses.js`, and the dress is `people.js`. The interface between them is fixed in P0 (below), and any change to it is made in P-B and stated to P-A.

---

## Group G0: framings, tools, helpers and fixtures (Stage 0a)

**Files:** modify `tools/frames.mjs`. Create `tools/people-sheet.mjs`, `tools/bench-houses.mjs`, `test/helpers/pixels.js`, `test/fixtures/strips-base.json`, `test/fixtures/houses-base.json`, `test/fixtures/run-base.json`.

**Interfaces produced:**
- `frames.mjs` gains the framings below. `--only` takes them like the others.
- `node tools/people-sheet.mjs --out DIR [--era 1765,1850] [--scale 4]` writes `DIR/sheet-<era>.png`. It draws every kind (and, once P-A lands, every trade) as a row, with every frame of both views as columns, at the scale given, over two grounds: sand `#c9b48c` on the left half and cobble `#857a69` on the right. It runs in node with the `OffscreenCanvas` shim of `test/cages.test.js`, and reuses `tools/make-sprites.mjs`'s PNG writer (move that writer into `tools/png.mjs` and import it in both). This is the exact view of the sprites, with no scene in the way.
- `node tools/bench-houses.mjs` renders every complex of the seed-7 map with the shim and prints the total and the 5 slowest in ms (the load cost of T11).
- `test/helpers/pixels.js` exports:
  - `lum(rgb)`: CIE L*.
  - `phaseInstability(img)`: nearest 2x downsample at (0,0) and at (1,1), the mean absolute L* difference over 8 x 8 blocks.
  - `patchMeans(img, 16)`: the mean colour of each 16 x 16 patch.
  - `renderTestHouse(opts)`: one Pombaline house of 3 storeys and a tile hip roof, as in `cages.test.js` `house()`, with options for colour, template, worn, year and tiles. It returns the `img` of `renderComplex(...)[0]`.
  - `stripHash(canvas)`.

**New framings** (`name, x, y, zoom, hour`, in the lists they belong to):
- `FRAMES`:
  - `fronts-close 70,55,4,12` (a Baixa front at zoom 4)
  - `fronts-late 70,55,3,17`
  - `shops-close 76.5,78.2,4,12` (`street-close` at 4)
  - `roofs-close 74,52,4,12` (the coordinates are adjusted by eye when added, so that two or more roofs with dormers and chimneys fill the frame)
  - `fronts-dawn 70,55,3,7`
- `LATER`: `fronts-worn-1860 70,55,3,12` with `{ ...LOOKS, year: 1860, worn: 0.55 }`.
- `PLAYED`: `chimneys-morning 76,50,2,7.5` and `chimneys-noon 76,50,2,12.5`. `PLAYED` today plays at hour 12 for every framing, so take each framing's own hour.
- A new list `PEOPLE`. Each framing lines up one person of each kind (later, each trade) on open sand of the square: start `(62, 24)`, step `(0.75, 0.75)`. The tool asserts that each spot is walkable and that no solid prop is within 1 tile, and fails otherwise. The clock is stopped, and the poses are set by hand, as `look/tools/people.mjs` does:
  - `people-line` (front, idle, zoom 4, 12:00)
  - `people-line-back`
  - `people-walk` (moving, `walked` staggered by 0.12 a person, so the row shows the cycle)
  - `people-acts-{hammer,saw,lift,talk,pray,cry,bucket,sit}`
  - `people-line-1850` (`p.era = 1850`)
  - `people-line-late` (17:00, the cast shadows)
  - `people-line-night` (22:00, the glow pools)
  - `people-zoom2` (the same line at zoom 2)
  - `people-zoom1`
- `PLAYED`, for people in place:
  - `crowd-quay 100,-2,3,12`
  - `crowd-baixa 70,55,4,12`
  - `crowd-yards 24,38,4,12` (the shipwrights)
  - `played-close` already exists (builders at zoom 4)

**Steps:**
- [ ] **Step 1:** Add the framings, the sheet tool, the bench and the helpers. Run `node tools/frames.mjs --out <tmp>/base --only <every new name>,baixa,street-close,city-noon,terreiro-late,baixa-night,baixa-evening,follow,follow-night,later-city,tiles` and `node tools/people-sheet.mjs --out <tmp>/base`. Expected: every picture, 0 page errors. Read them all.
- [ ] **Step 2: Fixtures from the base** (before any group changes anything):
  - `strips-base.json`: `stripHash` of `personStrip(kind, look, load, era, action)` for every kind, 3 looks, every load the kind can carry, eras 1765 and 1850, and actions `null`, `run`, `hammer`, `saw`, `lift`, `pray`, `cry`, `bucket`, `talk`.
  - `houses-base.json`: a hash of the `img` and the `phaseInstability` and `patchMeans` of `renderTestHouse` in 6 looks (cream and pink; plain, narrow and corner; new and worn), and of the first 40 complexes of the map.
  - `run-base.json`: `initPeople` on seed 7, 600 calls of `stepPeople` at 1/30 s, then a hash of `[id, x.toFixed(3), y.toFixed(3), role, kind]` for everyone. Set it up as `test/people.test.js` sets up its city.
- [ ] **Step 3:** `npm test`. Commit: the tools, the helpers, the fixtures. The base pictures are not committed; keep them in the worktree's `docs/superpowers/plans/visual-frames/t11-t12-before/` only if the controller wants them.

---

## Group B0: split `buildings.js` (Stage 0b, parallel with P0)

**Files:** modify `src/buildings.js`. Create `src/fronts.js`, `src/roofs.js` and `test/split.test.js`.

**What moves:**
- To `fronts.js`: `wall` and everything only it uses (`tile`, `TILES`, `church`, `ruinWall`, `stoneWall`, `partyWall`, `besideWorks`, `arcadeLife`, `olderLife`, `scene`, `arcadeShop`, `royalArms`, `modern`, `cornerDist`, `archColor`, `castleColor`, the window, door and shop constants, `SHUTTERS`, `AWNINGS`, `LAUNDRY`, `POTS`, `SIGNS`, `DOORS`).
- To `roofs.js`: `roof`, `roofClay`, `toneOf`, `slateOf`, `tone`, `CLAY`, `AGED`, `OLD_CLAY`, `NEW_CLAY`, `CHURCH_CLAY`, `TOWER_SLATE`, `FLAT`, `gableEnd`, `gableColor`, `GABLE_SHADE`, `capColor`, `capTop`, and `feature()`'s **chimney** (`t === 1`) and **dormer** branches, as `chimneyColor(l, face, z, pH)` and `dormerColor(l, face, x, y, z, dm)`.
- Shared constants (`OUT`, `CANT`, `CANT_D`, `GLASS`, `GLASS_HI`, `IRON`, `DOOR`, `DARK`, `WORN`, `SOOTY`, `TIMBER`, `LIME`, `RUBBLE`, `LIGHT`) go to the top of `fronts.js` and are exported. `buildings.js` and `roofs.js` import them.
- The module state that `wall()` and `feature()` read (`curG`, `litSpot`, `treePart`, `pH`) is passed in or reached through a small exported setter. Do not use a cycle of imports that the worker cannot load. `worker.js` must still load (`solid-worker.js` and `sprite-worker.js` too).
- `buildings.js` re-exports `wall`, `roofClay`, `gableEnd`, `gableColor`, `GABLE_SHADE` and `capProfile`, so `solids.js`, `life.js` and the tests are unchanged.

**Steps:**
- [ ] **Step 1: Write `test/split.test.js`**, which asserts that the hashes of `houses-base.json` (all 46 renders) are unchanged. Run it on the base: it passes.
- [ ] **Step 2:** Move the code. No change of behaviour, not one pixel.
- [ ] **Step 3:** `npm test` passes, including `split.test.js`. Run `node tools/frames.mjs --only baixa,church-front,tower,later-city,stages` and diff against the base pictures: they are byte-identical (compare the PNG hashes, or the pixel data if the encoder differs). Run `tools/bench-houses.mjs`: within 2% of the base.
- [ ] **Step 4:** Commit: "buildings.js split into fronts.js and roofs.js, no pixel changed".

---

## Group P0: npc-fx merged, people's drawing split, anchors, size (Stage 0b, parallel with B0)

Do this only after the owner has answered spec question 1 (size). The steps below assume 20 x 28 frames and 21 px figures. If the owner keeps the height, `FH` stays 24 and only `FW` becomes 20.

**Files:** see the ownership table.

**Interfaces produced** (fixed here; P-A and P-B build on them):
- `people.js` exports:
  - `FW`, `FH`, `FIG = { foot, headTop, mid, body: [x0, y0, x1, y1], shadowR, hand: { hammer, saw, pray, bucket, talk } }`. `headTop` is the height in px from the feet to the top of the head, hat and all. `mid` is half of it, for the follow camera. `body` is the hit box relative to the feet. `hand[action]` is `[dx, dy]` from the feet, facing right, at the action's `HIT` frame.
  - `personStrip(kind, seed, load, era, action, trade)` and the new `baseStrip(...)` and `actionStrip(...)` (see Step 5).
  - `tradeOf(p)`, a pure function of `kind`, `role`, `look`, the site's phase and `era` (`null` until P-A).
- `poses.js` exports:
  - `WALK_N`, `ACT_N`, `IDLE_N`, `SIT_N`, `HIT` (per action), and the frame layout `LAYOUT = { walk: [a, n], idle: [a, n], sit: [a, n] }` for the base strip and `{ act: [0, ACT_N] }` for the action strip.
  - `pose(mode, action, i, view, k)` returns `{ bob, headBob, legs: [{ x, lift, stride, bend }, ...], arms: [{ x, y0, y1, hand: [x, y] }, ...], tool, kneel, sit, lean }`.
  - `paintLimbs(put, rect, pose, look, k, layer)`, which draws legs (layer `"under"`) or arms, hands and tools (layer `"over"`).
- `people.js`'s paint draws in this order: `paintLimbs(under)`, then the torso and dress, then `paintLimbs(over)`, then the head, face and hair, then the hat, then the loads, then the outline.
- `figures.js` exports what `agents.js` did: `personDrawables`, `portrait`, `personAt`, and (internal) `stripOf`, `frameOf`, `loadOf`. `agents.js` re-exports them, so `main.js`, `ledger.js` and `life.js` are unchanged.

**Steps:**
- [ ] **Step 1: Merge `terreiro-npc-fx`** (5a04fdf) onto this worktree's base. Resolve only `agents.js` `personDrawables` (one line). `npm test`, and look at `played-close` and `people-acts-hammer`: the chips land on the blows.
- [ ] **Step 2: Write `test/figures.test.js`** (failing until the refactor is done):
  - (a) The `strips-base.json` hashes hold for `personStrip` at the old size. Run it with a flag `LEGACY_SIZE` that the refactor keeps for exactly this check, to be removed in Step 6.
  - (b) `FIG.headTop` equals the topmost opaque row of the idle front frame, measured from the feet, over every kind (max over hats). `FIG.body` contains every opaque pixel of every frame of every kind but the tools.
  - (c) `life.js` uses no literal person height: grep `src/life.js` for `FH - 3`, `19, x - FW_`, `y - 17`, and fail if any is found.
  - (d) The headless run matches `run-base.json`.
- [ ] **Step 3: Split.** Move `stripOf`, `frameOf`, `loadOf`, `personDrawables`, `portrait` and `personAt` from `agents.js` to `figures.js`, with the npc-fx line. Split `people.js` `draw()` into `poses.js` (the walk tables `WALK_LIFT`, `RUN_LIFT`, `*_BOB`, `SWING`; the legs and feet; the arms, hands and tools of each action) and `people.js` (body, head, face, hats, loads, outline). Test (a) passes: the same pixels.
- [ ] **Step 4: Anchors in use.**
  - `life.js`: `HEAD = FIG.headTop`; the rowers draw `FH` rows at `y - FIG.foot + …` and redraw the hull over a `FW`-wide column.
  - `figures.js`: the shadow radius is `FIG.shadowR`, and `personAt` uses `FIG.body`.
  - `ledger.js`: `width = FW*3`, `height = FH*3`, with the CSS checked in `index.html`.
  - `main.js`: `ty - FIG.mid`, made after `depth.js` lands, as one line.
  - `npcfx.js`: passes `hand: FIG.hand[anim]` to the effects, and uses `HIT[anim]` and `ACT_N` in place of the constant 4.
  - Tests (b) to (d) pass.
- [ ] **Step 5: Size and strips.** Set `FW = 20`, `FH = 28`, the feet on row 26, the figure as before (moved 2 px right and 4 down in its frame). Split the strips into a base strip (walk, idle, sit) and an action strip. The cache keys are `kind:look:load:era:trade` and `kind:look:era:trade:action`. Add the memory check to `test/figures.test.js`: for the people of the headless run, every strip they would want (base, plus action for those acting) adds up to at most 24 MB. Building one strip takes at most 2 ms (mean of 50).
- [ ] **Step 6: Proportions.** Add the torso row and the leg row (spec P1) in `poses.js` (the skeleton constants) and in `people.js` (the torso length). Remove `LEGACY_SIZE`, and re-record `strips-base.json` as `strips-p0.json` for later groups (each group then asserts only what it means to change). Update `FIG`.
- [ ] **Step 7: Judge.**
  - `people-sheet` (both eras).
  - Framings: `people-line`, `people-line-back`, `people-walk`, `people-acts-*`, `people-line-late`, `people-line-night`, `follow`, `follow-night`, `played-close`, `quay` (the rowers), `crowd-*`.
  - The ledger's portrait (screenshot of `#who` with someone selected).
  - Expected: the same people, 2 rows taller, nothing clipped, the rowers sitting in their boat, balloons and icons just over the heads, the ghost and the cast shadow whole, the chips on the blow.
  - `npm test`. `frames.mjs --only cost`: within the Global Constraints. Commit.

---

## Group B-A: fronts (Stage 1)

**Files:** `src/fronts.js`, `test/fronts.test.js`. Spec items B1 to B6, B9's static part (ground bounce, the second balcony shadow row), and B11 (`ruinWall` braces).

**Steps:**
- [ ] **Step 1: Write the failing tests** with `test/helpers/pixels.js` and direct `wall()` sampling (as `test/world.test.js` does):
  1. **Frames show on pale plaster:** for colours `#e8dcbf` and `#f0ece0`, the pixels just right of and just below each window frame are at least 8 L* below the plaster.
  2. **Reveal:** on each window, the top row inside the frame is neither `GLASS` nor `GLASS_HI` nor `GLASS_SKY`. Each window has a horizontal bar at mid-height.
  3. **Night panes kept:** the count of `GLASS`/`GLASS_HI`/`GLASS_SKY` pixels of `renderTestHouse` is at least 70% of the base count. `GLASS` and `GLASS_HI` keep their values.
  4. **Quoins:** at a corner of a `corner` template, the stone width alternates 3 and 2 px every 4 rows. On a plain house, a `CANT_D` joint every 8 rows.
  5. **Cornice:** under the eave, the rows are `CANT`, darker, `CANT_D`, lighter, then 2 rows of shadow, in that order of lightness.
  6. **Shutters:** in 1765 a closed window is dark wood with the bar cross. In 1830, on a house with louvres, closed windows have even-pitch louvres and open ones a 1 px green strip either side.
  7. **Damp:** on a worn house, rows 3 to 6 above the ground are 3 to 10% darker than row 30. On a new one, at most 4%.
  8. **Arches:** on a street seeded for arches, a shop opening's top dark row is at least 2 px narrower than the row 2 below, and the keystone is above the opening's middle.
  9. **No timber on a finished front:** no `TIMBER` or `shade(TIMBER, …)` on any `done` house's wall pixel.
  10. **Far view:** each `patchMeans` of the 6 test houses is within 3% of `houses-base.json`, and `phaseInstability` is at most 1.15 times the base.
- [ ] **Step 2:** Implement B1 to B6, B9 (static) and B11 in `fronts.js`. Export `GLASS_SKY`. **B-B adds it to the pane test in `renderPart`, which B-B owns**: hand it over in the report, or make it the first commit of the integration.
- [ ] **Step 3: Judge:**
  - Framings: `fronts-close`, `fronts-late`, `fronts-dawn`, `shops-close`, `fronts-worn-1860`, `baixa`, `street-close`, `street-1860`, `tiles`, `torre-parish`, `church-front`, `baixa-night`, `baixa-evening`, `city-noon`, and a 16 x 16 crop at 4x of `fronts-close`.
  - Expected: at zoom 4 the stone frames, sills, ears and crosses read on every plaster colour, and the windows sit in the wall instead of on it. At 3, the corners and cornices read as stone. At 0.5, the same as before. At night, the panes are lit as before.
  - `npm test`. Run `bench-houses.mjs`: B-A alone adds at most 8%. Commit.

## Group B-B: roofs, dormers, chimneys, light accents (Stage 1)

**Files:** `src/roofs.js`, `src/buildings.js` (`addFeatures`: the dormer placement and the chimney's cells; `renderPart`: the accents and the pane test), `test/roofs.test.js`. Spec items B7, B8, B9's balcony-row accent if it is done in `renderPart` (else B-A), and the pane test for `GLASS_SKY`.

**Steps:**
- [ ] **Step 1: Write the failing tests:**
  1. **Channels:** along the slope of an `rS` plane, the colour repeats with a 4 px period. Across a course lap, the caps shift by 2 px.
  2. **Course line:** on pans only, every 4 rows up the slope.
  3. **Eave mouths:** in the roof row just above the cornice, dark and base alternate every 2 px.
  4. **Hip beads:** along a hip, every 4 px one pixel is lighter than both slopes beside it.
  5. **Odd tiles are never 2 x 2 squares.**
  6. **Far view:** `patchMeans` of the roof within 3%, and `phaseInstability` at most 1.15 times the base (roof patch only).
  7. **Dormers:** each dormer's centre is within 0.1 tile of a bay centre of its front, `wall()`'s bays.
  8. **Chimney cap:** the cells of the top 2 px of each chimney extend 1 cell beyond the shaft on every side, with an opening under them. `c.chimneys` heights are raised by the cap.
  9. **Glass at night:** `renderPart` marks `GLASS_SKY` as pane (import it from `fronts.js`; until B-A lands, a test stub value).
- [ ] **Step 2:** Implement B7 in `roof()`, B8 in `chimneyColor`/`dormerColor` and in `addFeatures`, and the pane test.
- [ ] **Step 3: Judge:**
  - Framings: `roofs-close`, `baixa`, `fronts-close`, `terreiro-late`, `city-noon`, `city-half` (crop), `city-far`, `stages` (the tiles going on a cage must still read as stages), `church`, `tower`, `later-market`.
  - Pan check: `view(76,28,0.5)` and `view(76.03,28,0.5)` (1 screen px), shot both ways and compared: no stripes appear.
  - Expected: at 3 and 4, tiles in channels and courses with a scalloped eave. At 1, a fine grain. At 0.5, each roof its own clay as before. Capped chimneys, and dormers over the window axes.
  - `npm test`. `bench-houses.mjs`: B-B alone adds at most 7%. Commit.

## Group B-C: chimney smoke (Stage 1)

**Files:** `src/smoke.js` (new), `src/life.js` (the hearths, puffs and their drawing moved out, with calls left in their place), `test/smoke.test.js`. Spec item B10.

**Steps:**
- [ ] **Step 1: Write the failing tests:**
  1. `litShare(hour)` is at least 0.09 at 7:30 and 19:00, at most 0.06 at 12:00, and at most 0.035 at 2:00.
  2. A chimney's state is the same throughout an hour band.
  3. Puffs alive never exceed 240 after 120 s of steps with every chimney lit.
  4. At any time every puff drifts with the same sign of `dx`, and the wind turns by at most 30 degrees an hour.
  5. Puff sprites are 1 x 1, 2 x 2 (no corners when 3 x 3), never a filled square of 3 or more.
- [ ] **Step 2:** Move, then implement.
- [ ] **Step 3: Judge:**
  - Framings: `chimneys-morning`, `chimneys-noon`, `city-noon`, `city-sunset`, `baixa-night`, `played-noon`, and the foundry and the steamers in `later-city` (their coal smoke is unchanged).
  - Expected: a thin, pixel-crisp smoke from a few chimneys at breakfast, leaning one way, fewer at noon.
  - Cost: `frames.mjs --only cost`: at most 0.3 ms a frame. Commit.

## Group P-A: dress, faces and trades (Stage 1)

**Files:** `src/people.js`, `test/sprites.test.js`. Spec items P2 and P3.

**Steps:**
- [ ] **Step 1: Write the failing tests** (on strips built with the `OffscreenCanvas` shim):
  1. **Faces:** in every front frame but the blink, exactly 2 eye columns of `#2b2220` in the head's rows, and 1 mouth pixel 2 rows under the eyes. In the back view, no eye pixels.
  2. **Distinct at a distance:** for every pair of trades, their idle front frames, downsampled 2x, differ in at least 10 pixels. At full size, they differ in at least 25.
  3. **Signature colours:** each trade's frame has its listed dominant colour on at least 12 pixels (spec P3 table).
  4. **Inside the frame:** no opaque pixel in column 0, column `FW-1` or row 0. Every opaque pixel bordering transparency is `OUT`.
  5. **Palette:** every colour is from the declared palette (the constants of `people.js` and `poses.js`, `SKIN` and `HAIR`, and their `shade`/`mix` derivatives as listed in a `PALETTE` export).
  6. **Drawing only:** `pickKind` over 1000 draws on seed 7 gives the same list as at the base. The headless run matches `run-base.json`.
  7. **`tradeOf`:**
     - A labourer who is a shipwright is a calafate.
     - A builder at a site in its walls phase is a mason; on the frame or roof, a carpenter.
     - About 25% (±8%) of gentlemen's looks are fidalgos, and about 30% (±8%) of friars' looks are padres.
     - The result depends only on its inputs.
  8. **1850:** a gentleman wears a top hat or bowler, and no wig.
- [ ] **Step 2:** Implement P2 and P3. The trade joins the strip keys (`figures.js` passes `tradeOf(p)`). That is P-B's file, so **P-A asks P-B to add the one argument**, or the integration does it. Until then, test with explicit `trade` arguments.
- [ ] **Step 3: Judge:**
  - `people-sheet` (1765, 1850), `people-line`, `people-line-back`, `people-zoom2`, `people-zoom1`, `people-line-1850`, `crowd-quay`, `crowd-baixa`, `crowd-yards`, `played-close`, `city-noon` (people as dots must still read as people, and not more noisy).
  - Expected: at zoom 4 a face with a mouth, hair by sex and age, and dress by trade: a fidalgo's gold edging, a varina's petticoat, a mason white with dust, a calafate's red barrete. At 1, trades told apart by hat, colour and prop. Commit.

## Group P-B: motion (Stage 1)

**Files:** `src/poses.js`, `src/figures.js`, `src/npcfx.js`, `test/poses.test.js`. Spec items P4, P5 and P6.

**Steps:**
- [ ] **Step 1: Write the failing tests:**
  1. **Walk:** 8 frames, each different from the one before (at least 6 pixels), and frame 7 to frame 0 as different as the others (±50%, so the loop does not jump). The lowest opaque row is `FIG.foot` or `FIG.foot - 1` in every frame (the feet planted, no floating). Each leg is lifted in exactly 3 of the 8 frames.
  2. **Run:** a stride of at least 3 px between the feet in the widest frame.
  3. **Actions:** each has `ACT_N = 8` frames. At `HIT[hammer]` the mallet's head is within 1 px of `FIG.hand.hammer` + the work, and in the frame before it the mallet is higher.
  4. **Saw:** the blade's end moves by 0, 1, 2, 3, 3, 2, 1, 0.
  5. **Sit:** on a bench the lowest opaque row is at least 3 px above the feet's row. On the ground, at least 6.
  6. **Idle:** 6 frames. The blink frame differs from the stand frame only in the eyes.
  7. **`frameOf` is a pure function of `p` and the clock.**
     - A mover gets a walk frame, which advances with `walked` and not with time.
     - Someone resting or in the shade sits. Someone in a talk who is not speaking listens.
     - An idle person changes variant at most every 3 s.
  8. **Sorting:** a sitting person's drawable `rect` sorts after the bench's.
  9. **npcfx timing:** the hammer effect's `hit` time equals the time of `HIT[hammer]` in the cycle, ±1 frame at 30 fps.
  10. **Drawing only:** the headless run matches `run-base.json`.
- [ ] **Step 2:** Implement P4 and P5 in `poses.js`, the mode choice (sit, listen, idle variants, the trade's version of an action) in `figures.js`, and the timing in `npcfx.js`. Who is speaking: read from what the balloons use (`speechNow`, the talk state on `p`). If nothing clean is exported, use the clock fallback of the spec and say so in the report. Do not edit `talk.js` or `agents.js`.
- [ ] **Step 3: Judge:**
  - `people-sheet`, `people-walk`, `people-acts-*`, `crowd-*`, `played-close`, `crowd-yards`.
  - A short recording: 3 s at zoom 4 of a walker, a hammerer and two people talking, shot as 12 frames at 1/12 s with the clock running, laid side by side.
  - Expected: a walk with a stride and a bob, blows that land with chips, sawing that pushes and pulls, people resting seated on benches and steps, talkers taking turns, idlers who shift their weight. Commit.

---

## Stage 2

### Group B-C2: glass at the golden hour (after the pane cache lands)
**Files:** the pane cache's file, and `test/lights.test.js`. Spec B9 (the per-frame part).
- [ ] **Tests:**
  - The glinting share of S-face panes at 18:30 is 15 to 25%. It is 0 at 12:00 and at 22:00.
  - The set is the same on two evenings.
  - A change of hour does not change `spritesV`, so no sprite is drawn again.
- [ ] **Implement, then judge** on `city-gold`, `city-sunset`, `terreiro-late`, `fronts-late`. Cost: at most 0.4 ms a frame at zoom 0.5, CPU slowed to a sixth.

### Group P-C: companion children (only if the owner says yes)
**Files:** `src/children.js`, a hook in `figures.js`, `test/children.test.js`. Spec P7.
- [ ] **Tests:**
  - 1 in 6 (±4%) of eligible women have a child by day, and none at night, inside, or in an emergency.
  - The child's position is always a point the mother stood on within the last 2 s.
  - `personAt` on the child returns the mother.
  - The headless run is unchanged.
- [ ] **Judge** on `crowd-baixa`, `crowd-terreiro`, `people-line` (with mothers), `follow`.

### Group P-D: new pixelfx effects (optional)
**Files:** `src/vendor/pixelfx/fx/terreiro/{stone-chips,tar-steam,sack-dust}.js`, `src/npcfx.js`, `NOTICE.md`.
- [ ] Make each effect with the pixelfx skill's draft, render, look and refine loop, at the people's new scale and hands.
- [ ] Judge on `people-acts-hammer` (mason), `crowd-yards` and `played-close`. None at fast speeds (as the existing ones).

---

## Stage 3: Group I, integration

- [ ] **Merge order:** B0 and P0, then B-A, B-B, B-C, P-A, P-B (any order; they touch different files). After that come the hand-overs:
  - `GLASS_SKY` into `renderPart`'s pane test, if B-B used a stub.
  - The trade argument in `figures.js`, if P-A could not add it.
  - The `main.js` follow line, once `depth.js` has landed.
- [ ] **`npm test`.** Plus a 2-minute run at `fast(64)` with no page errors. A save made before this work opens. The headless run matches `run-base.json`.
- [ ] **All framings, before and after:** every framing of `frames.mjs` (old and new), and `people-sheet` for 1765 and 1850. Write a `README.md` in the after folder with the pairs worth looking at first, a few lines each:
  1. `fronts-close`
  2. `roofs-close`
  3. `people-line`
  4. `people-acts-hammer`
  5. `crowd-quay`
  6. `chimneys-morning`
  7. `fronts-worn-1860`
  8. `city-noon`
  9. `terreiro-late`
  10. `baixa-night`
  11. `follow`
- [ ] **Cost:** `frames.mjs --only cost` against the visual pass's start and against the base of this work (the Global Constraints). `bench-houses.mjs`: at most 15% over the base, and load within 1 s.
- [ ] **Review**, by a reviewer who has not seen the code: the Review Focus above, every framing at every hour listed in the spec's rule 6.
- [ ] **The owner looks.** Their verdict decides. Then a session log, and the project note in the vault.

## Expected results, in short

- **Zoom 3 and 4:** a Baixa front reads as stone and limewash. Each window sits in a carved frame with a sill and a shadow, its sash cross catching the sky. The corners are dressed. A cornice throws a deep shade. There are tiled roofs in channels with a scalloped eave, capped chimneys smoking at breakfast, dormers over the window axes, damp at the foot of old houses, and soot over a tavern.
- **People at 2 to 4:** faces with mouths, and dress that tells a fidalgo from a merchant, a varina from a maid, a calafate from a mason, a padre from a friar. They walk with a stride, hammer with a wind-up and a blow (and the chips fly on it), saw back and forth, sit on benches and steps, take turns talking, and shift their weight while they wait.
- **At 0.5 and 1:** the city looks exactly as it does now, only steadier, and people are still easy to pick out by hat, colour and prop.
