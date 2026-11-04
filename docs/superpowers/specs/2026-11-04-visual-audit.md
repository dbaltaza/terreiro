# Visual audit: Terreiro do Paço, 1765 to 1865

Shots are in `shots/`, at 1920x993, device scale 1, seed 7. Prefixes: a = whole city, b/c = close-ups and light, d = aged by `fast(64)`, e = forced 1862, f = follow, crowd, boats.

## 1. Verdict

At zoom 1 to 3, in daylight, this is real, hand-made pixel art: the fronts and roofs hold up however close you get.
Pull back and it becomes a beautifully drawn board on a slate table, beside a swimming pool.
It has one strong shape (the yellow U of the Terreiro), but no skyline, no depth, and no world beyond the rectangle.
Sunset and night are colour filters, not light, so the two most seductive hours are the flattest.
**Biggest thing holding it back: nothing surrounds the city. There is no land past the edge, the river does not behave like water, and the light has no atmosphere, so it reads as "detailed" rather than "beautiful".**

## 2. What works and must not be lost

- **The Pombaline front** (`b03`, `c09`, `b01`): arcades, cornices, noble-floor balconies, shops with awnings, laundry, someone at a window. This is the game's quality bar.
- **Roofs** (`b02`): each house has its own clay, plus dormers and chimneys. Terracotta, ochre and teal glass make a sound colour story; the slate is the one cool accent.
- **The ray-cast shadow with a cool tint** (`c02`, late afternoon, zoom 1): the best picture of 1765 in the game. Dawn is nearly as good (`f08`). Any light change must keep these.
- **Calçada, compass rose and statue** (`e03`): the strongest graphic in the whole hundred years. It gives the city the focal point it lacks in 1765. Add nothing to it.
- **Ruins** (`b14`, `e13`): broken plaster over stone courses. They read instantly and are rather lovely.
- **Ships and the hull on the slip** (`f05`, `b11`), plus stalls and rowboats: the most hand-made objects. They set the standard for everything on the water.
- **Technical discipline:** one pixel grid, integer zooms, 1 px dark outlines on anything that stands up.
- **People's front view** (`b15`): charming and readable. Keep the chibi proportions.

**Consistency:** buildings, props, boats and people do look like one game, with the same resolution, outline and upper-left light. Three things do not belong, because they look vector rather than pixelled: the water bands, the soft sand blotches and the thin ribs on the slate domes.

## 3. Ranked problems

Ranked by damage to a first impression. "Shows" is how much of the time and screen it affects. "Fix" is the size of the job.

**P1. The world ends in a slab on a slate void.** `a06`, `a02`, `c10`, `c11`.
From afar the strongest outline on screen is a rhombus. The north edge slices straight along the blocks, the east edge shows a brown cut face, and the water ends in a clean bevel. This is also the whole silhouette problem (c): the skyline is a ruler line.
Shows: always at zoom 1 or less. Fix: large. `index.html:140` (`#1d2b33`), `main.js:72` and `main.js:687`, `ground.js:6` (`SLAB`), `ground.js:452` (`pixel`).

**P2. The river is a swimming pool.** `a02`, `b12`, `f05`, `c05`, `a05`.
It fills about a third of the frame with four flat bands of saturated blue (`#5b9ac0` to `#356b94`) at fixed distances from shore, with saw-tooth edges and a pale halo round every pier. There are no reflections at all (f), and the only response to the sun is a shadow. Glints are scattered evenly and ignore the sun. At golden hour the multiply turns it dead grey-teal (`c05`), just when it should be the brightest thing on screen. At night it is the most saturated thing on screen (`a05`). Its best moment is by accident: the tint in `d15` turns it teal, and it suddenly belongs with the city.
Shows: always. Fix: medium. `ground.js:22`, `ground.js:425`, `life.js:1125`, `life.js:1781`.

**P3. The light is a filter, not a light.** `a04`, `c03`, `c04`, `a05`, `c06`, `c07`.
`night()` in `main.js:905` multiplies the whole frame by one colour, so sunset is one orange picture. Worse, shadows fade out just as the sun gets low: strength is `(19.4-h)/1.8`, so 0.61 at 18:18 and 0.17 at 19:06 (`time.js`). At night only 5% of windows are lit (before 1850), each a speck, and pale fronts turn bright indigo while roofs go black. Nothing warm exists before the lamps are built, and `d13` shows how much a few pools of lamp light do.
Shows: the tint runs at every hour outside 08:30 to 16:48, about 65% of the day. Fix: small to medium. `time.js` (`SKY`, `SHADE`, `sunAt`, `NIGHT`), `main.js:862`.

**P4. Landmarks do not lead, and the finished city is a carpet.** `a02`, `e01`, `b13`, `b07`, `f04`.
House eaves are drawn from `[52,52,52,52,40,64]` (`world.js:163`), so two-thirds of the city is one height. The Torreão's eave is 64, only 16 px above its own 48 px wing (`world.js:220`), on a 9 x 8.5 tile footprint, so it reads as a squat slate blob with the same ochre front and windows as the wing. The dome's thin pale ribs look like CAD (`buildings.js:1257`). The church towers have height, but the portal drawn in the code (`buildings.js:1154`) sits in a 1.5-tile slot between them and is never seen, leaving a long box with nine identical slits (`f04`).
Compare `a02` with `e01`: once the ruins and cages go, so does nearly all the variety. For 90 of the 100 years the skyline is flat.
Shows: always. Fix: medium.

**P5. Works in progress read as brown crates, not as work (a).** `a02`, `a06`, `b13`, `b14`, `d02`, `b03`.
About 100 sites (57 cages, 45 ruins, the arch) spot the city with brown. Cages are opaque (`CAGE_IN #6a4e38`), with a flat plank lid whose black dashes look like a ploughed field (`floorGoingUp`, `buildings.js:1297`). The biggest dark mass in the opening view is the crate on the Terreiro's corner, which pulls the eye away from the square (`c01`). Scaffolds are free-standing towers in the street rather than staging against a wall (`b03`, `d02`, `solids.js:274`). In the shots I took, materials and workers rarely appear beside the structure. A timber cage is a fascinating thing and could be a selling point, but today it says "box".
Shows: first impression, 1765 to about 1772. Fix: medium.

**P6. The person you follow disappears, and most courtyards cannot be seen.** `f09`, `b02`, `b01`, `c09`.
I measured the Baixa from the camera's angle, counting walls only, so this is optimistic because roofs hide more:

| | feet visible | head visible |
|---|---|---|
| Street ground, 1765 | 27% | 54% |
| Street ground, built up | 20% | 47% |
| Yard ground, 1765 | 38% | 65% |
| Yard ground, built up | 32% | 57% |

A person in a street is wholly hidden about half the time, and nothing shows them through the wall. `f09` is the proof: zoom 4, someone selected and followed, and all you see is a blue ring lying on a roof and one gold pixel of her basket over the ridge. Only the route line shows faintly (`life.js:2324`). The narrow yards of the Terreiro blocks show no floor at all (`b01`), which matters for (b): **life on a courtyard floor would largely go unseen.**
Shows: constantly when following. Fix: small for the follow, medium for yards.

**P7. Blind-gable wedges and zipper seams.** `b02`, `c09`, `e05`, and as pale worms crawling over the roofs in `a02`.
Where a taller house meets a lower one, its gable is drawn in nearly full wall colour (`buildings.js:1291`, `:1449`), so a bright yellow or blue slab lies across the terracotta. Light stair-step seams add to it. It looks like a bug, and it is the first ugly thing a critical eye finds.
Shows: everywhere, all zooms. Fix: small. **Best return on effort in this list.**

**P8. A century does not read (e): everything happens in seven years.** `d11` to `d15`, `e01`, `a02`.
In the aged run, unfinished sites went 77, 39, 18, 12, 7 at 1766.2, 1767.9, 1769.6, 1771.1, 1772.0. By 1772 the city had the calçada, garden, iron-and-glass market, hospital, theatre, school, statue and arch (`d15`). Then almost nothing changes: `ageLook` gives azulejos on only 13.5% of fronts by 1862 (56 houses in my forced city), raised storeys only from 1880, and by the code's spans wear reaches nearly every house by about 1805, all in one greying (`e05`; my aged run stopped in 1772 with none worn yet). The honest signs of time are one paddle steamer and an engine shop (`e01`). This run used the rule-based governor, as there is no API here, so a live one may differ.
Shows: anyone who uses time-lapse. Fix: medium, and it touches simulation balance.

**P9. Ground: camouflage and knitwear.** `b03`, `b15`, `f03`, `c09`, `b11`, `b14`.
The Terreiro's sand is the largest single surface, covered in smooth three-tone blobs (`patches`, `ground.js:201`) that read as army camouflage. Street cobbles have high-contrast joints (`gap #6f665a`) that turn into a woven mat at zoom 1 or less and fight with people. The Ribeira is plain brown plus flat stripes. Cleared plots have pale "+" confetti.
Shows: always. Fix: small.

**P10. Azulejos shout.** `e13`, `e05`, `e11`.
The pattern alternates full-contrast colours every 2 px (`tile`, `buildings.js:1140`), so it swallows the windows close up and turns to static from afar. Blue-and-yellow is the loudest thing in the city. Fix: small.

**P11. Fronts: confetti, not streets (d).** `a02`, `b01`, `f07`.
Eight colours are chosen per building at random, so no street or quarter has a character. Windows are the same everywhere. Public buildings are the opposite failure: huge bland boxes with slate lids (`d15`, right side), out of scale and with no detail to earn it. Fix: small for colour, medium for templates.

**P12. People: back views and shade.** `b15`, `f03`, `c02`, `c07`.
From behind, a person is a two-colour capsule with no neck or shoulders (`people.js:260`), rather like a bottle. In shadow they sink into dark ground (left half of `c02`). Scale is deliberately wrong (about 20 px against a 12 px storey), which is right for legibility: leave it. Fix: small.

**P13. Lollipop trees.** `b14`, `b01`, `f07`.
One stone pine, on a long bare trunk, serves every yard. Fix: small.

**P14. Boat shadows as oil stains.** `a03`, `d15` (lower centre).
The full rigging shadow sprawls over the water, darker and larger than any reflection would be. `boatshadow.js` should be calmed, not extended. Fix: small.

**P15. The ledger panel opens on the first screen.** `c01`.
A cream rectangle covers about a fifth of the screen, is the brightest thing in it, and says "The governor has not yet spoken." This repeats the earlier feedback about the sidebar. Fix: small.

**P16. An unidentified yellow mark on the church roof.** `b07` at (1060, 165), `e03` at (1855, 50).
It stays in place from shot to shot. I did not identify it; worth a look.

## 4. Proposal

In order of effect on a first impression. Colours and values are starting points to tune by eye. Existing tech only: canvas, workers, no dependencies.

### Task 1. Land beyond the edge (P1). Large, with T1a shippable alone.
- **T1a, river and haze:** hide the bevel on water edges and fill the whole lower-left beyond the map with deep water, `#2f5f73`, so the river leaves the frame. Set the page background to haze: `#c7cfc9` by day, passed through the same tint so it follows the hour.
- **T1b, far city:** one bitmap made once by a worker, about 4096 x 2048, drawn before the ground, never pickable. Three tiers of plain hip-roofed boxes (96 x 48 px footprint, two tones, no windows), running 40 to 90 tiles past the north, east and west edges, with clay mixed towards haze: `#b8876f`, `#b7a08e`, `#b9b5a8`, then fading out.
- **Three landmarks on rising ground, for a skyline:** Castelo de São Jorge beyond the north-east edge (about x 130, y 105, rising 140 px; `castle()` at `buildings.js:695` is unused and could be its source), the roofless Carmo beyond the north corner (about x 30, y 110, rising 110 px, a real ruin of 1755), and the Sé's two towers towards the east (about x 165, y 50, 90 px).
- **Aerial haze:** a world-anchored gradient, 0 at y = 60 to `rgba(199,207,201,.18)` at y = 92, faded out by zoom 2 so close-ups stay crisp.
- **Proof:** `a06` and `a02` reframed identically: no visible rhombus, a skyline along the top, and a city that recedes.

### Task 2. A river (P2, P14, f). Medium.
- **Colour:** five tones of Tagus green-grey: rim `#6f9fa3`, then `#4a8292`, `#417585`, `#386878`, `#2f5f73`.
- **Bands:** a 4 x 4 ordered dither across 1.5 tiles at each threshold in place of hard contours, using smooth distance to lose the saw-tooth. Rim narrows from 1 tile to 0.35.
- **Quay weight:** a 1 px dark contact line `#2b4a55` under every wall, and below it a broken 8 px band of `#2a4f5c` at alpha .35.
- **Reflections of boats:** the sprite flipped about its waterline, every other row dropped (a 50% squash), alpha .30, rows shifted by 1 px in pairs by `sin(row*.7+t*2)`, clipped to water. Rig shadow alpha halved, hull shadow kept.
- **Reflections of buildings:** only where geometry allows. With the quay in the way, only about z > 48 px of a building at y = 4 reaches the water. So reflect the two Torreões. Warehouse ridges barely reach, so skip them.
- **Sun path:** reweight `glints` by hour. From 6:30 to 8:30 and 16:30 to 19:30, density x4 in an 18-tile band through mid-river along `(sun.dx, sun.dy)`, colours `#ffe7b0` and `#f7c27a`, length 3 to 7 px. At noon keep today's sparse `#d6eef2`. At night x0.3 in `#7f9ccc`.
- **Water's own hours:** before the tint, over water only, add `rgba(255,176,110,.22)` around 18:30 with `lighter`, and at night hold water darker than the land.
- **Proof:** `c05` and `a04` reframed: the river is the brightest thing at sunset, with a gold path. `a05`: darker than the city. `f05`: boats sit in the water.

### Task 3. Light that behaves like light (P3). Small to medium, and the cheapest big win here.
- **Shadows stay to the end:** evening strength becomes `min(1,(19.6-h)/0.7)`, full until about 18:54.
- **Warm against cool:** in `SHADE`, 17.5 `[168,156,190]`, 18.6 `[128,112,172]`, 19.4 `[104,92,160]`. In `SKY`, 18 `[255,232,190]`, 19.2 `[255,196,140]`, 20.3 `[150,115,165]`. Lit walls go gold and shade goes violet, instead of everything going orange.
- **Night:** `NIGHT` from `[70,86,140]` to `[58,68,112]`, so white fronts stop glowing. Lit window share before 1850 from 5% to 14%, filling the whole pane in `#ffcf7a` with a 1 px halo.
- **Warmth before the lamps:** reuse the lamp glow (`main.js:782`) for 14 votive lanterns at street corners, tavern doors, and boats' stern lights with a 1 x 8 px `#f0b860` streak on the water. Anyone out at night gets a 28 px `rgba(255,180,100,.28)` pool.
- **Proof:** `a04`, `c03`, `a05`, `c06` reframed. Sunset has two colour families, and night has warm points you could navigate by.

### Task 4. Clean-up pack (P7, P9, P10, P13, P15). Small; do it first for morale.
- **Gable wedges:** `shade(mix(color,#7a5a48,.45),.72)` plus a 1 px `CANT` coping, so they read as party walls in shadow. Seam ridge highlight mix lowered to about a third.
- **Dome:** drop the `frac(along*1.2)` ribs. Keep the four hip lines in `hi`, slate rows in `line` only.
- **Cobbles:** `gap` from `#6f665a` to `#857a69`, tones closer together, about 40% less contrast.
- **Sand and earth:** patch contrast halved, 3-tone blobs replaced by sparse 1 to 2 px dithered speckle. Keep the ruts, which are good.
- **Plots:** a third of the "+" specks, in two-tone grass.
- **Azulejos:** blue ink `#3d6aa8` to `#6e8fb8` on `#e4dfd0`, and the same softening for the other kinds, with a plain plaster margin of 2 px round every window. Retire blue-and-yellow as a whole-front pattern, or keep it for one house in twenty.
- **Trees:** add orange (round 12 px crown, `#4f7a3a`, orange pixels) and cypress, with pine trunks no taller than 16 px.
- **Ledger:** closed by default.
- **Proof:** `b02`, `c09`, `e05`, `e13` and `c01` reframed. At zoom 0.5 no worms crawl over the roofs in `a02`.

### Task 5. Landmarks and a skyline inside the city (P4). Medium.
- **Torreões:** eave 64 to 84, cap 60 to 46, about 1.75 times the wing. Upper storeys with 3 px quoins, a pediment on the central bay, a 12 px balustrade, the royal arms moved up here. Slate to `#3f4a5c`. Lantern twice as tall, ball finial, flag 14 px.
- **Church:** narrow the towers from 2.5 to 2 tiles, so the slot becomes 2.5 tiles and the existing portal is seen. Halve the nave's windows, with a buttress at every other bay.
- **Three small parish towers in the Baixa:** eave 88, cap 40, at about (65, 62), (112, 58) and (92, 70), each replacing one lot, to punctuate the carpet.
- **Street hierarchy:** fronts on the Rua Augusta axis at eave 64, and corner lots +8 px with their own hip roof.
- **Public works:** no plain box. Each big block gets a central projecting bay, and its roof is broken up as the palace's is (`e08`).
- **Proof:** squint test at zoom 0.25: five distinct shapes in `a06` and in the 1862 city `e01`.

### Task 6. Timber cages worth stopping for (P5, a). Medium.
- **Colour and opacity:** `TIMBER` from `#9a6a3e` to fresh `#c39a62`. No opaque `CAGE_IN` box.
- **Stages that read:** (1) skeleton, with the ground showing through. (2) gaiola panels filled one by one in lime `#e6dfcd`, so a late cage is white and timber. (3) rafters, then tiles from the eaves up, which already exists. Replace the plank lid with joists at 8 px pitch and no black dashes.
- **A kit at the door, one of each:** lime heap (8 x 5 px, white), stacked tiles, timber, a 22 px sheerlegs with a rope, a ladder against the wall (`sitePile`, `life.js:559`). Dust puffs when hammering.
- **Scaffold against the wall:** poles and two plank levels, 1.5 tiles deep, height eave + 8, along the front. Retire the free towers in `renderScaffold`.
- **Proof:** `b13`, `b14` and `a02` reframed: from afar the sites are pale and airy rather than brown blocks, and close up you can name the stage.

### Task 7. Following someone (P6, P12). Small.
- **Ghost:** when the selected person's feet are behind a building, by the same 16 px per tile test used for my numbers, draw their silhouette (`silhouette`, `main.js:442`) above the buildings in `#f4f0e4` at alpha .85 with a 1 px `#2a4f9a` edge, with a .15 s fade.
- **Back view:** a 1 px narrower neck row, a hair highlight row, a collar.
- **Shade:** people take 80% of the shade on the ground beneath them.
- **Proof:** `f09` retaken: the person behind the block is findable. `c02` left half: people legible.

### Task 8. Courtyards seen from above; fronts by street (P6, P11, b, d). Small to medium.
- **Life at height, where the camera can see it:** in one yard in three, 1 to 2 clotheslines at z = 32 px spanning 4 to 8 tiles, with 2 to 3 px rags that sway; a vine or orange tree crown on the far wall. Reserve floor scenes (well, hens, a bench) for the largest yards, at least 8 x 8 tiles; `f09` shows one, empty. Their number still needs counting.
- **Colour by street:** give each street three neighbouring colours, for example ochres `#d9b878 #e0c686 #e8dcbf` on one, stone and white on the next, pinks and greens in back streets. Quarters then appear at zoom 0.5, using the same eight colours.
- **Three templates only:** noble corner (a stone balcony across the first floor), narrow tall house (iron on every floor), plain back-street house.
- **Proof:** `a02` reframed: two or three streets nameable by colour. `b01`: yards have something in them.

### Task 9. A century you can see (P8, e). Medium; touches balance, so agree it with the owner first.
- **Earliest years for big works:** garden 1800, calçada 1820, iron-and-glass market 1840.
- **Slow the rebuilding about fourfold**, so the last ruins stand until about 1790 to 1800. Some ruin is the city's memory, and it is the variety you lose in `e01`.
- **Wear:** stagger it, with `mix` from .42 to .25, each house drifting in its own direction.
- **Azulejos:** start in 1840, reaching about 35% by 1865. A few raised storeys from 1860, about 5%.
- **A signature per period, legible as a thumbnail:** 1765 to 1785 pale cages and ruins; 1785 to 1820 statue, arch rising, oil lamps; 1820 to 1845 first paving and patina; 1845 to 1865 tiled streets, steamers and smoke, market hall, white calçada.
- **Proof:** a contact sheet of the same `a02` framing at 1765, 1790, 1830, 1862, in which each is identifiable at thumbnail size.

### What I would leave out
- **Changing the people's scale or proportions.** It is wrong on purpose and it is the charm.
- **Full planar reflections of the city.** Geometry means only tower roofs reach the water.
- **Floor scenes in small courtyards.** Two-thirds of the floor space is unseen.
- **More props on the Terreiro or the quay.** Its emptiness gives the people their contrast and the compass rose its force.
- **Weather and clouds, per-house unique fronts, more ship detail.** All nice to have, none move the first impression. Weather may be worth revisiting after Task 3.
- **Real hills in the map grid.** The backdrop gives the effect at a fraction of the cost.

### Suggested order
Task 4, then 3, then 2, then 1 (T1a, then T1b), then 5, then 6, then 7, then 8, then 9. Tasks 4 and 3 are small and would change how every later screenshot is judged. If the owner wants only three: **3, 2, 1.**

## 5. Reference shots

For before and after comparison, same framing and seed:
- `a02-city-noon.png`: `view(76,28,0.5)`, 12:30. The whole: slab, pool, carpet, crates.
- `a04-city-sunset.png`: same view, 19:06. The filter, the grey river, the lost shadows.
- `b14-ruin-z3.png`: `view(125,50,3)`, about noon with the clock running, so people will differ. Works, plots, gables and pines together.

Keep `c02-terreiro-z1-late.png` beside them: it is the picture the changes must not damage.

## Limits of this audit

- `e01` to `e13` are forced by editing a save, not lived through. `e09` was caught mid-change after forcing garden and market together, so do not judge the garden from it. `e11` to `e13` still have the 1765 ruins and cages because of how I forced them, so judge only their fronts.
- The real aged run reached only 1772, in about 8 minutes at `fast(64)`; everything later is forced. `d` shots are from the rule-based governor (no `/api` in the snapshot). A live governor may pace works differently, though the `ageLook` figures hold regardless.
- Coordinates for the backdrop landmarks and parish towers are approximate, and need checking against a map of Lisbon and on screen.
- None of the proposed values has been tried on screen, as I changed no game code: they are my best judgement, to be tuned by eye. I did not measure frame cost; reflections and the far-city bitmap should be checked against the timing work under way.
