# Houses and people up close: T11 (buildings) and T12 (people), 1765 to 1865

## Intent

The owner, 2026-12-06: "quero que visualmente se destaque muito... quero isto perfeito para tudo". Two visual tasks follow the visual pass (spec `docs/superpowers/specs/2026-11-04-visual-pass-design.md`, plan `docs/superpowers/plans/2026-11-04-visual-pass.md`).

- **T11, buildings: more detail at the same scale.** Stone dressings (cantaria) round windows and doors, corner quoins, shutters, roof tiles with visible courses, damp and soot stains, chimney smoke, richer light and shade on the fronts (cornices that cast a shadow, window reveals, glass that catches the sky), and Pombaline correctness (the gaiola, dormers, ground-floor shop arches). It must read at every zoom from 0.5 to 4, never look noisy, and cost little.
- **T12, people.** (a) More detailed sprites: period dress by trade and class, faces and hair that read at zoom 2 to 4, a few pixels taller if needed. (b) Animation: more walk frames, talking gestures, work (hammering, sawing, carrying), sitting, praying, idle. (c) The pixelfx effects branch `terreiro-npc-fx` (commit `5a04fdf`, reviewed separately) is merged on top, so this work is planned around it.

How it is judged: on real screenshots at fixed framings, read by the implementer, a reviewer and the owner. Whether it is beautiful is the owner's call, made by looking at it.

The base is branch `terreiro-npc-minds` at `b202b37`, which merges the visual branch with the NPC minds. Someone else is moving the draw order out of `src/main.js` into a new `src/depth.js` and caching window panes. Code is named here by file and function, not by line.

> **Blocking, found while looking:** `b202b37:src/life.js` still has merge conflict markers (`<<<<<<< HEAD`, `=======`, `>>>>>>> terreiro-visual`) round its imports from `./solids.js` and `./agents.js`. As committed, the page cannot load. The fix is the union of the two sides: the visual side's `solids.js` list (`renderWallScaffold, renderLadder, renderSheerlegs, renderLime, renderTiles, siteScaffold, siteKit, siteDoors`), plus the minds side's `speechNow as speechClock` from `agents.js`. This has to be fixed before any task here starts. It is not part of T11 or T12.

## Pictures looked at

Shot from the snapshot of `terreiro-visual` at `447c934` (identical to `b202b37` in `buildings.js`, `solids.js` and `people.js`). Seed 7, 1920x993, clock stopped.

- `look/frames/`: `baixa`, `street-close`, `church-front`, `torre-parish`, `terreiro-late`, `quay`, `works`, `yards`, `city-noon` (from `tools/frames.mjs`).
- `look/frames/people-{idle-front,idle-back,walk,talk,hammer,pray}.png`: fourteen people, one of each kind (gentleman, labourer, galego, varina, lady, capote, friar, soldier, sailor, fisherman, elder, beggar, nun, maid), set in a row on the square at zoom 4 (script `look/tools/people.mjs`, a cut-down copy of `frames.mjs`).
- `look/frames/crowd-{terreiro,quay,baixa,works}.png`: people where they are after 8 s of play, at zoom 3 and 4.
- Crops, at 2x unless noted: `look/crops/facade-close.png` (Baixa fronts, zoom 3), `roof-close.png` (roof and balconied front, zoom 3), `front-z4.png` (a finished house beside works, zoom 4), `street-close-c.png` (the church roof, zoom 3), `city-half.png` (zoom 0.5), `line-front-a.png` and `line-front-b.png` (the lineup at 3x), `l-hammer.png`, `l-walk.png`, `l-back.png`.

(`look/` is `/private/tmp/claude-501/s/511510064413/scratchpad/look/`.)

## How things are drawn today (what constrains the design)

- **Houses** are ray-marched once per complex, in a worker (`worker.js`, then `buildings.js` `renderComplex`, then `renderPart`). The colour of each wall pixel comes from the pure function `wall(l, k, face, x, y, v)`, where `v` is the height in px and the face is `S` or `E`. Roofs come from `roof(l, x, y, z, plane)`, and chimneys, dormers, belfries and the rest from `feature(l, t, face, x, y, z)`. The light of each face is baked in through `LIGHT`, and the hour is laid over the finished sprite (`shadeOver` in `ground.js`). Detail added to these functions therefore costs **load time in the workers, not frame time**, because the sprites stay the same size.
- **Zoom 0.5 drops every other pixel.** The scene is drawn with `imageSmoothingEnabled = false`, so at zoom 0.5 a sprite is sampled nearest-neighbour. Which half survives depends on where the camera stands. A high-contrast 1 px mark can blink between all-shown and all-gone as the view moves, or beat into stripes. This is where "noise" comes from, and the design has to respect it (see the rules below).
- **Night lights** find window glass by its colour: `renderPart` marks `pane[]` where `wall()` returns exactly `GLASS` or `GLASS_HI` above 15 px (Global Constraints: those colours stay exact). The pane-caching work in progress lives on top of `paneInfo` and `paneRuns`.
- **People** are drawn pixel by pixel in `people.js` `draw()`, into strips of 24 frames of 16 x 24 px (12 a view: 6 walk, 4 action, 2 idle). They are built on the main thread the first time a look is needed (`agents.js` `stripOf`) and cached by `kind:look:load:era:action`. Only 24 looks are seeded for each kind (`look: (seed % 24) * 7919 + 13`). The figure fills about 12 x 19 px, with the feet on row 22. Its head is 6 x 8 px, with eyes of 1 x 2 px and no mouth or nose.

## Rules that hold for everything below

1. **One grid.** Integer zooms, 1 px dark outlines (`OUT #2a1e1f`) on what stands up, no anti-aliasing, no sub-pixel drawing.
2. **Not noisy at zoom 0.5.** A new mark either is at least 2 px in the direction it repeats, or differs from what is round it by at most about 12% in lightness (ΔL* ≤ 8). Repeating marks have even pitches (2, 4 or 8 px). A test measures **phase stability**: the sprite downsampled nearest-neighbour at offsets (0,0) and (1,1), and the mean absolute difference in lightness over 8 x 8 blocks. After T11 this must not exceed the value before T11 by more than 15%, for a test house and for a test roof.
3. **The far view keeps its tones.** The mean colour of any 16 x 16 patch of front or roof stays within 3% of its value before T11. Detail redistributes light inside a patch but does not change the patch. `city-noon`, `city-half` and `baixa-half` must look the same at a glance.
4. **The palette.** New colours are derived from the existing ones (`CANT #e2d9c2`, `CANT_D #b9ad94`, `GLASS #34505c`, `GLASS_HI #7fb2b5`, `IRON #2c2a31`, `DOOR #6e4a33`, `DARK #2f2523`, `WORN #a39782`, `SOOTY #9d9182`, `SOOT #5a4c44`, `TIMBER #c39a62`, `LIME #e6dfcd`, `RUBBLE #b4a68c`, the `CLAY` list, `SHUTTERS`, the people's `SKIN` and `HAIR`), through `shade()` and `mix()`. Each new constant is named and commented in the file where it is used. The few genuinely new hues are listed below.
5. **Drawing only.** Nothing here changes a walkable cell, a route, a role, the rng sequence of the simulation, `pickKind`'s weights or what it draws, a save's format, or a count. A headless run of the people for 600 steps on seed 7 must produce the same positions and roles before and after.
6. **Night and the hours.** Each change is looked at at dawn (7:00), noon, 17:00, sunset (19:1) and night (22:00), and in 1765 and 1860.
7. **Must not be lost** (the visual pass): the Pombaline fronts, the roofs and their clays, the calçada, the ruins, the ships, the 17:00 shadow at `view(76,40,1)`, people's legibility when followed, the empty square.

## Historical notes (to anchor the choices; where unsure, said so)

**The Pombaline building (prédio pombalino), 1758 to about 1800, standardised by Eugénio dos Santos and Carlos Mardel.**
- The ground floor is of cantaria (lioz limestone dressings) round square-headed shop openings and doors. Segmental arches (*arco abatido*) appear on some ground floors and arcades. *Unsure:* which streets of the Baixa had arched rather than lintelled shop fronts. The design below treats the arch as a minority look, seeded by street, and the owner judges it on screen.
- The first floor is the *andar nobre*: tall windows on to wrought-iron balconies (*sacadas*). The floors above have sill windows (*janelas de peito*) in plain stone frames with a projecting sill. The windows are sashes (*guilhotina*) with small panes: a cross of bars reads right.
- Corners are stone pilasters (*cunhais*), usually plain strips with their coursing joints. Long-and-short quoins belong to palaces and public works (the Praça's towers already have them).
- The stone cornice (*cornija*) under the eaves. Above it, the attic in the roof: *águas-furtadas*, dormers (*trapeiras*) in line with the bays below.
- Hipped roofs of barrel tiles (*telha de canudo*, Moorish style): channels running down the slope, each course lapping the next. Ridges and hips are bedded in lime mortar, which shows as pale beads. Marseille tiles come only after about 1880, so they are out of scope.
- The *gaiola* (the braced timber cage) is **inside**: it forms the interior walls and the inner face of the outer walls, and the outer walls are rubble masonry, plastered and limewashed. **Correctness therefore means no timber crosses on a finished front.** The gaiola shows where the game already shows it: in houses going up (visual pass Task 7). It may also show in a ruin's broken inner walls. A worn front that has lost a patch of render shows rubble stone, not timber.
- The plaster is limewash in ochres, pinks, greys and the "Pombaline yellow". Azulejo fronts spread from the 1840s and 1850s (already handled by `tile()`).
- Pombaline windows had **interior** shutters (*portadas interiores*), seen through the glass as dark panels when closed. Exterior louvred shutters (*persianas*, often green) spread in the 19th century. *Unsure* of the exact date, so the design uses 1820 as the year from which a minority of houses have them.
- Lisbon cooked largely on charcoal (*fogareiros*), so smoke is thin and pale, and the chimneys are few, tall and capped. Smoke is thickest at the morning and evening meals.

**Dress in Lisbon, 1765 to 1865 (for T12).**
- *Fidalgo* (nobleman): a powdered wig or a queue with a black ribbon, a tricorn under the arm or on the head, a coloured, embroidered coat (*casaca*) over a long waistcoat (*véstia*), breeches, white stockings, buckled shoes, a small sword. *Merchant* (*homem de negócio*): the same cut in dark sober cloth (brown, black, bottle green), a plain tricorn, no sword.
- *Lady* (*senhora*): out of doors in a *mantilha* or a dark *capote e lenço* (the hooded cloak). Indoors, or at church in her best, a gown over a petticoat with a laced bodice.
- *Varina* (fishwife, from Ovar): barefoot, skirts hitched and layered, a dark skirt over a coloured one, an apron, a kerchief, gold earrings and chains, and the flat basket (*canastra*) on a pad (*rodilha*) on the head.
- *Calafate* (caulker at the Ribeira das Naus): a red or brown *barrete*, shirt sleeves rolled, wide canvas trousers stained with tar, a caulking mallet (*maço*) and iron. *Carpinteiro* (carpenter, of houses and of ships): a leather apron, a saw, an adze, a square. *Pedreiro* or *canteiro* (mason): pale clothes white with stone dust, a cap, mallet and chisel.
- *Galego* (Galician water-carrier and porter, *aguadeiro*, *moço de fretes*): a brown jacket, a cap, the water barrel on the shoulder (already in the game) or a rope coil for loads.
- *Padre* (secular priest): black cassock (*batina*), a broad round hat (*saturno*), white bands. *Frade* (friar): Franciscan brown or Dominican white with a black cloak, a knotted cord, sandals, a tonsure. *Freira* (nun): rare on the street (most orders were enclosed). The game has them already; they stay, sparing.
- *Soldier*, line infantry after the Count of Lippe's reforms (1762): a dark blue coat with coloured facings (cuffs and collar; red is the common choice), a buff or white waistcoat and breeches, white crossbelts, black gaiters to the knee, the tricorn. In the 1850s: the shako (already in `FASHION[1850]`).
- *Mendigo* (beggar): patched brown and grey, barefoot, a bowl, sometimes a crutch.
- *Children*: dressed as small adults. Boys in breeches and a shirt with a cap, girls in a skirt, apron and kerchief, often barefoot.
- The *capote e lenço* (a dark cloak, a coloured kerchief) is Lisbon's commonest woman's dress out of doors before about 1850 (already the `capote` kind).

---

## T11: buildings, item by item

Values are starting points, tuned by eye. A change of value needs only to be stated.

### B1. Window dressings (cantaria) and reveals
- **Now** (`crops/facade-close.png`, `crops/front-z4.png`): each window is a dark `GLASS` block with a 1 px `CANT` frame. On the pale plasters (cream, white) the frame melts into the wall, so the window reads as a hole with no stone round it. The sill (`CANT_D`) is the only depth cue, and the lintel shadow (`shade(plaster, .84)`) is 1 row.
- **Should be**, all in `wall()`'s Pombaline branch (`l.style !== "praca"`):
  - The frame stays 1 px `CANT`. Outside it, on the right and below, sits a 1 px relief shadow `shade(plaster, 0.80)`. On the left and above sits a 1 px lit edge `mix(plaster, CANT, 0.5)`, only where the plaster is darker than `CANT` (pinks, ochres, greys). This makes the stone read as standing proud on every colour.
  - **Sill:** 1 px wider than the frame each side, `CANT_D`, with 1 row of `shade(plaster, 0.72)` under it (its drip shadow).
  - **Lintel on the noble floor:** 1 row taller and 1 px wider each side ("ears"), `CANT`, and the shadow row under it as today. On corner templates (`tpl === "corner"`) the noble lintel also gets a 1 px `CANT_D` cornice line above it.
  - **Reveal:** the glass is set back. The top row inside the frame becomes `shade(CANT_D, 0.62)` (the shadow of the head), and so does the left column on S faces (the right column on E faces, mirrored by `LIGHT`). These pixels are not glass and are not lit at night, which is correct: the reveal is wall.
  - **Glass:** a horizontal meeting rail of the sash (1 px `CANT` at mid-height) joins the existing vertical bar, making the cross of a *guilhotina*. The upper sash keeps `GLASS_HI` in its top-left corner, as today. One new tone, `GLASS_SKY = mix(GLASS_HI, #d6e4e8, .35)`, is a single diagonal 1 px glint on about one window in five, upper sash only. `GLASS_SKY` is added to the pane test in `renderPart` (`wc === GLASS || wc === GLASS_HI || wc === GLASS_SKY`) so it lights at night. The pane-caching work must know of it.
- **Zooms:** at 0.5 only the window as a darker spot with a paler rim, much as today. At 1 to 2 the frame reads as stone on every plaster. At 3 to 4 the sill, the ears, the reveal and the cross.
- **Check:** `fronts-close` and `fronts-late` (new), `baixa`, `street-close`, `baixa-night` (lit panes the same size less the reveal).

### B2. Doors and ground floor; shop arches
- **Now:** shops, street doors and barred windows are square openings in 1 px `CANT`. The fanlight is a dark band, and the awnings are striped.
- **Should be:**
  - **Door frame:** 1 px `CANT` with ears, like the noble lintel. A 1 px threshold step `mix(CANT, CANT_D, .5)` across the bottom. The panel joints of the door are kept, and the fanlight gets 2 iron radials (`IRON`, 1 px) over the existing dark.
  - **Shop arches** (owner's request): on about 30% of the ground floors of a street (seeded by street, so a street is consistent), a shop opening's head is a **segmental arch**. It is 2 px of rise over the 9 px opening, the voussoirs `CANT` with a 1 px keystone `mix(CANT, #ffffff, .25)` standing 1 px above the arch. The dark inside follows the curve. The shop's goods, shelf and lit spot (`litSpot`) are unchanged, and the lit spot keeps its pixels for the night ground light.
  - **Plinth:** the existing `CANT_D` band is kept, with a 1 px `shade(CANT_D, .8)` joint every 8 px along it.
- **Check:** `street-close`, `shops-close` (new, zoom 4), `baixa-evening` (the lit shops still lay their patches).

### B3. Corners: cunhais and quoins
- **Now:** corner pilasters are a plain `CANT` strip about 2 px wide (`cornerDist`), which does not show on pale plaster (`front-z4.png`, right corner).
- **Should be:**
  - **Plain houses:** a 2 px `CANT` strip, its outer pixel `CANT_D` on the shaded face, with a 1 px `CANT_D` coursing joint every 8 rows.
  - **Corner and narrow templates, and public works (`l.pavilion`):** long-and-short quoins, 3 px and 2 px wide on alternate 4-row courses, with a 1 px `shade(plaster, .82)` shadow where each long quoin ends. This is the one mark that is high-contrast and only 1 px; it repeats every 8 rows, so it stays phase-stable.
- **Check:** `fronts-close`, `baixa`, `torre-parish`.

### B4. Cornice and the shade it throws
- **Now:** cornice `CANT` over `CANT_D`, then a flat band `shade(col, .82)` 1 row deep.
- **Should be,** from the eave down: 1 row `CANT` (the drip, catching light); 1 row `shade(CANT_D, .7)` (the undercut); 1 row `CANT_D` (the fascia); 1 row `mix(CANT_D, CANT, .5)` (the bed moulding); then the shadow on the wall, 2 rows `shade(plaster, .74)` and 1 row `shade(plaster, .86)`. That makes 7 rows where today there are 3.5, and the cornice now reads as a profile at zoom 2 and up and as a clean pale line at 0.5. On plain houses (`tpl === "plain"`) the undercut and bed moulding are dropped (4 rows).
- **Check:** `fronts-close`, `fronts-late` (the 17:00 tint over a deeper cornice shadow must not go muddy), `terreiro-late` must stay as good.

### B5. Shutters
- **Now:** 14% of street windows show a flat green or brown block, `SHUTTERS[s % 2]`, with a darker every-1.5-row line. That pitch is odd, which is a source of aliasing at zoom 0.5.
- **Should be:**
  - **Before 1820, interior shutters:** a closed window keeps its frame, reveal and bar cross, and its glass becomes `shade(DOOR, 0.62)` with a 1 px `shade(DOOR, 0.8)` panel line at mid-height. It reads as dark wood behind glass.
  - **From 1820, exterior louvres** on about 1 house in 5, seeded by house. Closed: the opening is filled with `SHUTTERS[0]` (green `#3f6b4a`), with louvre lines `shade(green, .78)` every 2 rows (even pitch) and a 1 px centre gap `shade(green, .6)`. Open: a 1 px strip of the same green against the wall on each side of the frame, the height of the window (on a balcony window, only over the rail).
  - The share of closed windows stays at 14%. Washing, pots and people at the windows are unchanged.
- **Check:** `fronts-close` in 1765, `fronts-worn-1860` (new: the 1860 city of `LATER`, zoom 3), `tiles`.

### B6. Weathering: damp, run-off and soot
- **Now:** worn houses (`l.worn`) get faded plaster with soft blotches and a few streaks. New houses are spotless. `SOOTY` dulls the chimney stacks.
- **Should be** (all low-contrast, ΔL* ≤ 8, so quiet at zoom 0.5):
  - **Rising damp:** above the plinth, rows `v` 2.5 to 6, a band `mix(plaster, #6e6a58, .14)` whose top edge rises and falls by 1 to 2 px every 2 px along the front (`hash` on `floor(u*8)`). On worn houses `.22` and up to row 9. Weaker on S faces (×0.7).
  - **Run-off below sills:** on worn houses, under 1 window in 3, two 1 px streaks `shade(plaster, .9)`, 3 to 6 rows long, at the two ends of the sill.
  - **Cornice drip:** on worn houses only, below the cornice shadow, faint streaks `shade(plaster, .93)`, 2 px wide (2 px so they survive zoom 0.5), 4 to 10 rows long, every 12 to 20 px.
  - **Soot:** over 1 in 6 shop openings (taverns, bakeries: the shop kind seeded as today), a smudge 5 px wide and 4 rows tall above the head, `mix(plaster, SOOT, .25)` fading to `.1`. At the top of each chimney stack, the upper 2 rows `mix(SOOTY, SOOT, .5)`.
  - **Fallen render:** on 1 worn front in 8, one patch 6 to 10 px wide and 4 to 7 rows tall in a wall field (never on a frame) shows rubble masonry. That is stones of `RUBBLE` and `mix(RUBBLE, ROCK[1], .5)` in 2 x 2 px lumps with `shade(RUBBLE, .75)` joints, with a 1 px `shade(plaster, .8)` lip at its top edge. No timber.
- **Check:** `fronts-worn-1860`, `later-city`, `fronts-close` (1765: only damp, faint).

### B7. Roof tiles with visible courses
- **Now** (`crops/roof-close.png`, `street-close-c.png`, `front-z4.png`): channels every 4 px along the slope at 93% of the base, and course lines every 4 screen rows in `line` mixed at .36. At zoom 3 and 4 both are almost invisible. The one-in-thirty odd tiles (`hash < .03`, `> .97`) read as square blotches.
- **Should be,** in `roof()` for the tiled (`TILE`/`toneOf`) roofs:
  - **Channels (canudo):** a 4 px pitch along the slope, made of a **cap** 2 px wide (its sun side 1 px `mix(base, hi, .30)`, its other side `base`) and a **pan** 2 px wide (`shade(base, .90)`, with its shadow side 1 px `shade(base, .84)` next to the next cap). Every course lap (every 4 rows up the slope, as today) shifts the caps by 2 px (staggered).
  - **Course line:** where a course laps the next, 1 row `mix(base, line, .45)` on pans only (caps stay lit across it). This is what makes the courses read without a hard grid.
  - **Eave mouths:** along the eave edge on the roof side, a row of tile mouths, 1 px `shade(base, .55)` under each cap and `base` under each pan, so the eave reads as a line of little round ends.
  - **Hips and ridges:** bedded in mortar. The current `SEAM` lift is kept, and every 4 px along the hip one pixel is `mix(base, CANT, .35)` (a lime bead). Low contrast, even pitch.
  - **Odd tiles:** keep them, but as a 2 x 1 px cap-shaped mark `mix(col, hi, .35)` or `mix(col, line, .35)`, never a square, and only on caps.
  - **Lichen** on worn roofs: 2% of caps get 1 px `mix(base, #9a9a62, .4)`.
  - The weathering noise (`noise(x*.9, y*.9)` towards `old`) is kept as is: it already reads well from afar.
  - Slate (towers, church) is unchanged apart from the same course-line treatment at `.45`.
- **Zooms:** at 0.5 the tone of each roof is unchanged (rule 3). At 1 the slope gets a fine, even grain. At 2 to 4 the channels, courses and eave mouths read as tiles.
- **Check:** `roofs-close` (new, zoom 4), `baixa`, `city-noon`, `city-half`, `terreiro-late` (the slope light at 17:00).

### B8. Dormers (águas-furtadas) and chimneys
- **Now:** dormers are small gabled boxes with a pale frame and two dark panes (`front-z4.png`). Their cheeks are dull tile and their front plaster is `mix(color, CANT, .3)`. Chimneys are plain 2 x 3-cell stacks 6 px tall with a `CANT_D` cap row and a dark top.
- **Should be:**
  - **Dormer front:** the window gets the B1 treatment (frame, 1 px relief shadow, reveal, cross), with its glass in `GLASS`/`GLASS_HI` so it lights at night (today `feature()`'s dormer branch returns `GLASS` only above 15 px; this is kept). Its little gable gets a 1 px `CANT` coping and a 1 px shadow under it. The cheeks are tiled with B7's course lines.
  - **Alignment:** each dormer is centred on a window bay of the front below (bay centres as in `wall()`: `round(len)` bays per lot). This is a geometry change in `addFeatures` (the dormer placement), in the height field only. Dormers stay one per bay at most, every other bay as today's spacing allows.
  - **Chimney (*chaminé* with a cap):** the shaft as today. On top sits a **cap slab** 1 cell wider all round, 1 px `CANT_D` (lit top `CANT`), on 2 px posts, with the dark flue showing between the slab and the shaft on each face (1 to 2 px of `DARK`). Soot on the top rows as in B6. This is a height-field change in `addFeatures` (the `set(...)` loop of the chimney), and the smoke's start height `top` in `c.chimneys` moves up by the cap's height.
- **Check:** `roofs-close`, `baixa`, `fronts-close`.

### B9. Richer light on the fronts
Static light baked in `renderPart` (the accents pass) and in `wall()`; the hour is laid on top as today.
- **Under-eave shadow:** today `f = 0.72` on 1 row. Leave it (B4 now does the work).
- **Balcony slabs** already throw a shadow row. Add 1 more row at `shade(plaster, .82)` under the noble-floor balcony only.
- **Ground bounce:** the lowest 10 px of S-face plaster are mixed `.05` towards `#e8c9a0` (warm light off the cobbles), which offsets the existing "falls off towards the street" darkening. Very subtle.
- **Lit corner:** `f = 1.12` on the S face's last column next to an E face, kept.
- **Glass at golden hour** (drawn per frame, not baked): from 17:30 to sunset, about 20% of the S-face panes (seeded by house and floor, the same ones each evening) show their top 2 rows in `#ffe7b0` at an alpha of `sun.strength × .55`. This uses the pane runs that the night lights already keep (`paneRuns`/`paneInfo`), so a change of hour redraws no sprite. It depends on the pane-caching work and lands after it, in the same file as the night panes.
- **Check:** `city-gold`, `city-sunset`, `terreiro-late`, `fronts-late`.

### B10. Chimney smoke
- **Now:** 6% of chimneys smoke (`hearths()` in `life.js`), at every hour of every day, in pale square puffs `rgba(226,222,212,.7)` that grow and drift east.
- **Should be:**
  - **Share by hour:** 3% at night, 10% from 6:30 to 9:00 and from 18:00 to 20:30, 5% the rest of the day. It is chosen by a hash of the chimney and the hour band, so a chimney does not flicker on and off.
  - **Puffs:** thinner for charcoal, starting at 1 px, growing to 2 and then 3 px. Their shape is a 2 x 2 or a 3 x 3 with no corners, never a square of 4 or more. Colour `#e6e2d8` with alpha `.55 × (1 - age/5)`. Every other puff is drawn with a 50% checker (a 2-px dither pattern made once) instead of alpha, so they look like pixel smoke rather than blurred discs. They rise at 5 px/s and drift along one **wind** vector for the whole city (slowly turning over the day, the same sign for every puff), and lean as they rise.
  - **At night,** smoke over the lit windows' houses is lit faintly from below: the first 2 s of a puff are mixed `.2` towards `#f2b45e`.
  - **Cap:** at most 240 puffs alive; offscreen ones are culled (as today).
- **Check:** `chimneys-morning` (new: played for 6 s at 7:30, zoom 2), `city-noon` (fewer, quieter), `baixa-night`.

### B11. Pombaline correctness, said once
- No timber crosses on finished fronts (see the notes). The gaiola shows in the cages (Task 7, as now), and in a ruin's broken interior walls, where `ruinWall` may show 1 or 2 diagonal braces of `shade(TIMBER, .6)` (charred) in 1 ruin in 4.
- The noble floor keeps its balconies. The floors above have sill windows, smaller going up (as today). The dormers are aligned (B8).
- Azulejos only from the 1840s (as today). Exterior louvres only from 1820 (B5).

### Out of scope for T11
A mansard profile or an eave kick in the roof's height field (it changes every shadow and the cast-shadow workers; proposed for later, owner's call), new building types, interiors, per-house unique fronts, Marseille tiles, anything after 1865 beyond not breaking it, and props on the square or the quay.

### Cost for T11
- **Frame:** no change from B1 to B8 (same sprites). B9's golden glass at most 0.4 ms per frame at zoom 0.5 with the CPU slowed to a sixth. B10's puffs at most 0.3 ms. Global Constraints hold: zoom 0.5 fps no more than 10% below the start of the visual pass, zoom 1 above 45 fps (`frames.mjs --only cost`).
- **Load:** `renderComplex` time for the whole city at most 15% above the base. Load within 1 s of the visual pass's start. Measured with a node benchmark over all complexes (plan, Group B0).
- **Memory:** unchanged.

---

## T12: people, item by item

### P1. Size and proportions (owner's choice requested)
- **Now:** frame 16 x 24, figure about 12 x 19, head 6 x 8 (42% of the height: chibi). A storey is 12 px and a ground floor 16, so people are already about a storey and a half tall.
- **Recommended:** frame **20 x 28**, figure **12 to 14 x 21**. The head stays 6 x 8 (it already has room for eyes, brows and mouth). The torso gains 1 row (a waistcoat under a coat, the line of a bodice) and the legs 1 row (breeches and stockings, a hitched skirt over bare feet). The 4 extra columns give room to tools and gestures (a saw, a plank, a pointing arm), which today are clipped at x 15. The feet stand on row 26 (`FH - 2`). The head proportion drops to about 38%: still chibi, a little more of a person.
- **Alternative,** if the owner keeps the old size: frame 20 x 24 (only wider, for the gestures), figure 19 tall, all the dress detail squeezed into today's rows.
- People are not made taller than 21 px: doors are 10 px, and a figure of two storeys would break the city's scale more than it helps faces.

### P2. Faces and hair (front view; the back view keeps the visual pass's neck, collar and hair highlight)
On a 6-wide head with rows `h0` to `h0+7`:
- **Eyes:** 1 x 2 `#2b2220` as today at `ox+5` and `ox+8` (looking to the right). On light skins a 1 px **brow** in the hair colour (mixed `.5` towards the skin) sits 1 row above each eye, on men and the old. The blink frame is kept.
- **Mouth:** 1 px `shade(skin, .72)` mixed `.25` towards `#a8584a`, at `ox+7, h0+6` (under the gaze). On a woman, a 1 px `mix(skin, #c4553f, .35)` cheek at `ox+4, h0+5`, replacing today's light cheek pixel.
- **Nose:** none. At 6 px it reads as a smudge, so the mouth does the work.
- **Ear:** 1 px `shade(skin, .85)` at `ox+3, h0+4` when the head is bare or the hat leaves it.
- **Hair by kind:**
  - Men 1765: hair drawn back to a queue. In the back view a 1 px `#26232a` ribbon (as with the tricorn today, now for every man of 1765 with hair). Gentlemen get a 1 px pale side curl (*buckle*) `mix(hair, #e4e0d6, .5)` at ear level.
  - Women: a 1 px centre parting in skin under a kerchief or bare head. The bun or plait as today.
  - The old: grey (as today), the hairline 1 row higher.
  - Beards as today.
- **Skins** keep the 5 `SKIN` tones. **Hair** gains `#7a5a3a` (chestnut), making 5 tones.

### P3. Dress by trade and class
"Trade" is **a look chosen at draw time** from the person's role and what they are doing, seeded by `p.look`. It is not a new kind, so `pickKind`'s weights and its draws of the rng stay exactly as they are (rule 5). Each trade has a **far signature** (hat shape, one dominant colour and a prop) that reads at zoom 0.5 to 1, and its detail at 2 to 4.

| Trade (from) | Far signature | Detail at 2 to 4 | Colours |
|---|---|---|---|
| Fidalgo (gentleman, about 25%, by `p.look`) | white wig or queue, bright coat | coat with 1 px gold `#d8b25a` edging at the front and cuffs, long waistcoat in a lighter tone, white stockings, a sword's hilt 1 px `#9c9a96` at the hip, buckles | coats `#7a3b3b`, `#5b3f5a`, `#4f6b45`, `#3d5a80`; waistcoat `mix(coat, #efe9da, .45)` |
| Merchant (gentleman, the rest) | dark tricorn, dark coat | plain coat with buttons (`#d8b25a`, 1 px each, 2 rows apart), waistcoat in buff `#c9b48c`, dark stockings `#4a4540` on half | coats `#5a4636`, `#4a3f36`, `#2f3a4a`, `#3a3540` |
| Lady (lady) | mantilla or kerchief, a full skirt | bodice 1 row darker with a 1 px `#efe9da` neckerchief, the skirt flaring 2 px at the hem, an apron on some, a fan or a prayer book carried | as today, plus a white mantilla `#efe9da` on 1 in 4 (1765) |
| Capote e lenço (capote) | dark cloak to the shins, coloured kerchief | cloak `#322e38` with its hood edge 1 px lighter, the kerchief in `look.scarf` | as today |
| Varina (varina) | flat basket on the head, hitched skirts, bare feet | dark over-skirt `#2f2a33` hitched to show 2 rows of a red or yellow petticoat, apron `#efe9da`, a gold earring `#d8b25a` 1 px, the *rodilha* pad 1 px under the basket, sardines catching light | petticoats `#b0443a`, `#c9a13c`, `#3d5a80` |
| Calafate (labourer as shipwright, or at the Ribeira) | red barrete, white shirt, dark trousers | sleeves rolled (skin forearms), wide trousers `#4a4540` with 2 to 3 tar spots `#26232a`, the caulking mallet (P5) | barrete `#a8352e` |
| Carpenter (builder on the frame, roof or rafters phases) | cap, leather apron | apron `#8a6236` from chest to knee with a 1 px strap, a saw or adze | shirt `#e6dfcc`, `#d6b98c` |
| Mason (builder on the walls phase, or carrying stone) | pale, dusty | shirt and breeches mixed `.35` towards `LIME` (dust), cap `#e6dfcc`, mallet and chisel | |
| Labourer, porter (as today) | barrete or cap, sash | sash 1 row `#5b4a3a` as today, sleeves rolled | as today |
| Galego (galego) | brown jacket, barrel | as today, plus a rope coil `#b8a070` over the shoulder when the barrel is not carried | |
| Padre (friar, about 30%, by `p.look`) | black cassock, broad round hat | cassock `#26232a` to the feet, a *saturno* hat (7 px brim, 2 rows), white bands 1 x 2 px at the throat | |
| Friar (friar, the rest) | brown or white habit, tonsure | knotted cord `#e6dcc0` hanging 3 rows at the side, a hood on the shoulders (as today), sandals (skin toes) | Dominican: habit `#e6dfcc` with cloak `#26232a` |
| Nun (nun) | black veil, white wimple | as today | |
| Soldier (soldier) | tricorn, blue coat, crossbelts | red facings `#a8352e` (collar row and 1 px cuffs), buff waistcoat `#c9b48c`, black gaiters `#26232a` to the knee, the musket as today; 1850s shako | coat `#2f4a7a` |
| Sailor, fisherman, elder, maid | as today | the face, hair and proportion changes only, and the maid's apron, which reaches 1 row lower | |
| Beggar (beggar) | rags, bare feet | patches as today, plus a bowl `#8a6236` held out in the idle frames, a crutch on 1 in 3 | |
| Child (see P7) | small, cap or kerchief | 14 px tall, breeches and shirt or skirt and apron, barefoot | |

Fashion by era: `FASHION[1850]` stays as it is, with the new detail drawn to match (frock coat and top hat, no wig). After 1865 nothing is polished, but nothing breaks.

### P4. Walking and running
- **Now:** 6 frames: a foot lifted 1 px, a 1-row bob, arms swinging by 1. The legs are 1 px wide and close together, so at zoom 3 and 4 the walk reads as a shuffle (`crops/l-walk.png`).
- **Should be: 8 frames.**
  - **Contact, down, passing, up,** for each leg in turn.
  - **Legs:** the stepping leg moves 1 px forward (outward in the front view) on contact and back on the next contact.
  - **Feet:** the lifted foot rises 1 px on passing and 2 px on up.
  - **Body:** the bob is 0, +1 (down), 0, -1 (up) per step.
  - **Arms:** they swing opposite to the legs over 3 positions (-1, 0, +1 rows), and the hand moves out 1 px at the front of the swing.
  - **Long skirts:** the hem sways to the stepping side (as today) and lifts 1 row at the back on passing.
  - **Carrying a load:** the arms are no longer swung. One arm is raised to steady what is on the shoulder or head (plank, sack, barrel, basket, jug); the other swings.
  - **Running** (`run`): the same 8 frames with a 2-row bob, a 3-px stride, the arms bent and pumping (as today), and the body leaning 1 px forward.
  - The step rate follows the ground covered, as today (`frameOf`: `walked / 0.11`, now divided over 8 frames: `walked / 0.085`), so the feet do not slide.

### P5. Work, talk, prayer and the rest (actions: 8 frames where 4 were)
Each action is a loop of 8. The frame on which a blow lands is exported (`HIT`), so the pixelfx effects stay in time with it.
- **Hammer** (carpenter or builder): rest; lift 1, lift 2 (the mallet over the head, the body back 1 px); strike (the arm and mallet down, the body forward); hit (`HIT`, the mallet on the work, a 1 px rebound); recover; rest; rest. The free hand holds the work.
- **Mason:** the same rhythm, lower and shorter. A chisel in the left hand at waist height, the mallet striking it. Chosen by the drawing when the anim is `hammer` and the site's phase is the walls.
- **Calafate:** the same rhythm. Kneeling or crouching (bob +3), the iron held to the hull at knee height and the maul swung sideways. Chosen when the role is shipwright.
- **Saw:** push and pull over 8 frames (the blade 0, 1, 2, 3, 3, 2, 1, 0 px), the shoulders following by 1 px. The blade `BLADE` 1 row with 1 px teeth every 2 px at zoom 4.
- **Lift and carry** (`lift`): stoop (bob 3), grip, heave (bob 2 then 0), load on the shoulder, settle. The 8th frame is the carry pose that the walk then uses.
- **Talk:** 8 gestures in 2 phrases. Phrase A: an open hand out, raised to make the point, a nod. Phrase B: both hands up (a shrug), a hand to the chest, a finger pointing. Which phrase is played is chosen by `p.id`, and its speed by the existing `140 + (p.id % 5) * 15` ms. **Listening:** someone in a talk who is not speaking just now holds an idle listening pose (arms folded or hands behind the back) with a nod every 1.5 to 3 s. Who is speaking is read from the balloons (`talk.js` and the balloon clock `speechNow`). If that cannot be read cleanly, the two alternate by the clock, 2 s each, out of phase.
- **Pray:** kneeling as today, hands joined. Over 8 frames the head bows 1 px and rises, and on 1 frame in 8 the hands lift 1 px (crossing oneself as the loop turns over). The beggar's and the devout women's version is standing, hands joined.
- **Cry** (the varina's cry) and **bucket:** expanded to 8 by adding in-betweens, with no new poses. The bucket's flung water stays with the pixelfx `bucket-throw` effect.
- **Sit** (new, drawing only): for those resting (`p.act.kind` of `rest`, or the `sit` of seeking shade in `agents.js`, which today stand). If a bench or a café chair is within 0.4 tile (from `places.js` `CAFES`, the benches of the gardens), they sit on it (the body down 3 rows, the thighs forward and foreshortened, the shins hanging). Otherwise they sit on the ground or a step (down 6 rows, the knees up). 2 frames: sit, and sit with a blink or a turn of the head. Sorting: a person on a bench is sorted a hair in front of the bench (as `npcfx` does, `rect` ± .01).
- **Idle** (6 frames where there were 2): stand; blink; weight on the left (the hip 1 px over); weight on the right; look aside (the eyes move 1 px, held); and one by trade (the beggar holds out the bowl, the soldier stands at ease with the musket grounded, the gentleman puts his hands behind his back, the varina sets a hand on her hip). The frame is chosen by the clock and `p.id`: a variant every 3 to 6 s, held 1 to 2 s.

### P6. The pixelfx effects (branch `terreiro-npc-fx`, `5a04fdf`)
- It is merged first, onto the base the people work starts from. It adds `src/npcfx.js`, `src/vendor/pixelfx/**`, a line in `agents.js` `personDrawables`, and `NOTICE.md`.
- Its effects are drawn "at the scale of a 16 x 24 townsperson, feet at the origin". Positions relative to the feet stay valid. The **hand positions** (`hand: [7, -10]` for the hammer, `[2, -11]` for prayer) change with the taller figure and with the new hammer poses, so `npcfx.js` takes them from `people.js`'s exported anchors (`FIG.hand.hammer`, `FIG.hand.pray`, and so on) and passes them as the effects' `hand` option. `npcfx` plays one blow per cycle: with 8-frame cycles it uses `HIT` and the cycle length `ACT_N` instead of its constant 4.
- New effects (optional, only once the rest is in): stone chips (pale `LIME` and `CANT`) for the mason, a curl of tar steam for the calafate's pot, a puff of dust when a sack is set down. They are made with the pixelfx skill and vendored like the others, and judged on the same framings.

### P7. Children (owner's choice requested)
The simulation has no children, and adding them as people changes the simulation (rule 5). Proposed, drawing only: a **companion child** walks beside 1 in 6 women residents (lady, maid, capote, varina) by day. The child is 14 px tall (a frame of 16 x 20), has no mind and no cell, and is not counted. Their position is a point on the mother's own recent trail (0.35 tile back), so they only ever stand where she has walked. They are hidden when she goes inside, at night and in an emergency. Clicking the child selects the mother. If the owner prefers, this is left out.

### P8. What the size change touches (all of these go through the anchors, none keeps a number)
- `agents.js` `personDrawables`: `sx - FW/2` and `sy - (FH - 2)` (fine once the constants change), and the shadow radius `9`, which becomes `FIG.shadowR` (10).
- `agents.js` `personAt`: the hit box is today the whole frame plus 2 px. It becomes the figure's box from `FIG.body` (so the 4 new columns of air do not steal clicks from a neighbour), and the ordering stays front-most first.
- `agents.js` `portrait`: draws `FW*3 x FH*3`. `ledger.js` makes `<canvas class="portrait" width="48" height="72">`, which becomes `FW*3` by `FH*3` (60 x 84), and the CSS `#who .portrait` in `index.html` is checked.
- `life.js` `HEAD = FH - 3`: becomes `FIG.headTop` (the height from the feet to the top of the head, hat and all). It is used by the icons over heads, by the threads between people (`onScreen(m, a, HEAD)`), and by the balloons (`HEAD + 3`).
- `life.js` rowers in the boat (the loop drawing `personStripFor(...)` with `19` rows at `y - 17`, and the hull redrawn over them on a 16 px column at `x - 8`): these become `FIG.foot`, `FW` and the seated frame (the rowers sit: they get P5's `sit` frame).
- `main.js` follow camera: `ty - 10` becomes `ty - FIG.mid`. `main.js` is being changed by the `depth.js` work, so this is one line, made after that lands.
- `main.js` people's cast shadows (`silhouette`, `d.h * 1.5`) and the ghost when followed behind a house (`ghostPicture`, `d.w`, `d.h`): these follow the drawable's size and need no change. Check them on `follow` and `follow-night`.
- Sorting (`depthSort`, moving to `depth.js`): people sort by their feet (`rect`), which does not change. A seated person sorts on the bench (P5). The figure is now taller, so its head shows more over a low wall behind it; that is correct.
- `npcfx.js`: hands from the anchors, and `HIT`/`ACT_N` (P6).
- The strip cache: frames per view go from 12 to 24 (walk 8, act 8, idle 6, sit 2), and the frame grows by 1.46 times (20 x 28 against 16 x 24). To hold memory, strips are split: a **base strip** (walk, idle and sit, both views) per `kind:look:load:era:trade`, and an **action strip** (the 8 action frames, both views) per `kind:look:era:trade:action`, which drops the walk frames that each action strip carries today. Budget: all strips for seed 7's people after 2 minutes of play at most 24 MB, and building one strip at most 2 ms on this machine (strips are built on the main thread when first wanted).

### Out of scope for T12
New roles or behaviours in the minds (who sits where, children as people), changing who is what kind, crowds larger than `MAX_PEOPLE`, faces in profile (the people are seen from two diagonals only, front and back, mirrored), anything after 1865 beyond not breaking it, and sound.

### Cost for T12
- Frame cost at zoom 1 and 0.5 within 3% of before (the same number of drawImage calls per person, plus at most 1 for a companion child).
- Strip memory at most 24 MB and strip build at most 2 ms (P8).
- No new page errors in a 2-minute run at `fast(64)`.

## Testing (summary; the plan has the detail)
Unit tests first (`node --test`) for what can be measured:
- For T11: phase stability, patch tones, frame contrast, reveal and glass, quoins, damp, arches, roof channels and courses, eave mouths, dormer alignment, chimney caps, smoke share by hour and its cap.
- For T12: strips identical across the refactor; the anchors; each trade distinct; faces present; the feet planted; 8-frame loops; the hit frame; sitting heights; memory; and the headless run of the people identical.

Then the framings, old and new, at the hours above, before and after side by side. Then the owner looks.

## Decisions asked of the owner
1. People's size: 20 x 28 frames with 21 px figures (recommended), or only wider.
2. Companion children, drawing only (P7), or none.
3. Exterior louvred shutters from 1820, and about 30% of streets with arched shop heads: right for the Baixa?
4. Later, not now: an eave kick or mansard profile in the roofs' shape.

## Ruling after research (controller, 2026-12-06)
- Shutters: no source found for exterior louvred shutters on Baixa fronts; the documented norm is interior shutters (portadas interiores). So: interior shutters only, read through the glass as dark panels, open or closed by the hour; no exterior louvres in any era.
- Shop fronts: ordinary Baixa ground floors open in shop doors that take about half the wall, with stone surrounds, each shop at least one door (World Housing report 92); larger shop windows cut in later, in the 19th century. So: tall rectangular doors in stone frames on every street; from ~1840, about a third of shops on the main streets get a wider window; round arches stay where they are (the arcades of the Terreiro). Not 30% arched fronts.
- People: 20x28 frames, 21 px figures (owner). Children walking beside some women, drawn only (owner).
