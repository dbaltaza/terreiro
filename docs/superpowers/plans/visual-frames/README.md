# The visual pass: before and after

`before/` was shot at the pass's start (882e94e, Task 1); `after/` at the end of Task 10 (all four groups merged, plus the close's own fixes). Both are from `node tools/frames.mjs --out DIR`: 1920x993, device scale 1, seed 7, the clock stopped at the framing's hour. `after/` has more framings than `before/` (the tool grew during the pass); the pairs below are the ones in both. `portfolio/` holds the pictures to show the city by.

## Pairs, in the order worth looking at

1. **`city-sunset`** (zoom 0.5, 19:06). The biggest change. Before: the map floated on a black void, the river a flat teal sheet. After: the city sits in a far city of hills and quarters (Castelo, Carmo, the east band) warmed by the same sun; the river darkens to a rose and mauve below the quay with one bright gold path under the sun, broken into glints of three lengths; the square's west wing throws its shadow across half the sand.
2. **`terreiro-late`** (zoom 1, 17:00). The shot that had to stay at least as good. The shadow still takes half the square, now cut by people's long shadows; parish towers stand on the street fronts; cages are pale timber frames, not brown boxes; streets have footways; the far city closes the top right.
3. **`river-golden`** (zoom 2, 18:30). Before: a teal sheet with salt-like dashes. After: the evening grade, the sun's path as the brightest thing, darker chop rows on the water, boats with their reflections.
4. **`city-night`** (zoom 0.5, 22:00). Before: the whole map washed blue. After: dark water, warm lit windows across the Baixa, lamp pools on the square and quay, far lights in clusters on the hills, the castle in silhouette.
5. **`city-noon`** (zoom 0.5, 12:30). The far city by day; the river a deeper teal with ripple marks instead of a dot field; cages read as airy timber at a squint; roof clay varies by block.
6. **`works`** (zoom 3, noon). Timber cages at their stages (stone ground floor, frame, rafters), ruins with grass in them, a parish tower, footways along the streets.
7. **`edge-east`** (zoom 1, noon). Before: the map's cut edge against a dark void. After: the far quarters carry on past the edge, the river runs out under them.
8. **`yards`** (zoom 3, noon). Courtyards with orange trees and washing, roof clay by block, street colours, iron balconies; no more lollipop pines on long trunks.
9. **`baixa`** (zoom 3, noon). Fronts in their street's colours, balconies by the house's template, footways, dark party-wall gables instead of pale ramps.
10. **`later-city`**, **`later-garden`**, **`later-market`**, **`later-palace`** (1862 forced). The later eras still draw: the paved square with its compass rose, the garden, the iron market, the palace.
11. **`river-night`**, **`baixa-night`** (zoom 2, 22:00). The water darker than the land; stern lights; lamp pools on the quay; lit panes keep `GLASS`/`GLASS_HI`.
12. **`church`**, **`tower`**, **`quay`**, **`river-noon`**, **`terreiro-sunset`**, **`edge-north`**, **`city-far`**, **`city-late`**, **`follow`**: the church's pediment, the Torreão's dome curve, boats sitting in the water, the far city from afar, the ghost of a followed person behind a house.

Frames with no `before/` worth a look: `dawn`, `city-gold`, `city-dusk`, `glide-night` (now taken in the middle of a real zoom glide), the `limit-*` set (the camera at its limits), `stages-*`, `played-*`.

## Portfolio (`portfolio/`)

Per the art direction (`task-10-art-direction.md`, section 2), 1765 shots after 40 s of play from 09:00, 1862 shots from the forced later city with its garden and market finished. Shot with `node tools/frames.mjs --out docs/superpowers/plans/visual-frames/portfolio --only portfolio`.

| # | file | view, hour | what it shows |
|---|---|---|---|
| 1 | `portfolio-1-hero.png` | (80.7, 27.2, 1), 17:00, 1765 | The hero, where the opening's glide ends: both Torreões framing the square, the west wing's shadow over half the sand, people with long shadows, the boat at the steps, cages and ruins at the edges. |
| 2 | `portfolio-2-city.png` | (76, 28, 0.5), 17:00, 1765 | The establishing shot: the city on its river with the sun's path, the shipyard, the half-built Baixa, the far city and the Castelo. |
| 3 | `portfolio-3-square-1862.png` | (76, 27, 2), 17:30, 1862 | A hundred years on: the calçada's compass rose and the statue's shadow across it, the garden beds and fountains, the arch, the iron-and-glass market. The pair with #1. |
| 4 | `portfolio-4-works.png` | (112, 58, 2), 16:48, 1765 | The rebuilding close: timber cages at their stages, stone ground floors, ruins with grass, a parish tower, people in the street. |
| 5 | `portfolio-5-night-1862.png` | (76, 30, 1), 21:30, 1862 | Night with the lamps of the 1840s along the quay and the square, warm windows across the Baixa, the dark river. |
| 6 | `portfolio-6-river-ship.png` | (100, -12, 1), 18:24, 1765 | A ship and her reflection on the sun's path, the quay and the east Torreão: the check for the evening river, now the brightest thing on it is the path. |


## Cost

**Taken on a busy machine (2026-12-06): read as a rough check, not as the pass's verdict.** A system process (Safari's history service) held one core at 99% throughout, load average 3.5 to 7.7, and two other agents began shooting frames during the later runs. The controller will re-take the cost when nothing else runs.

Base 882e94e (the pass's start, `git archive` into a scratch folder, served with `--root`) against the head, four runs of `node tools/frames.mjs --only cost` in the order base, head, head, base. Frames per second with the processor slowed to a sixth, each the median of three samples; load in ms; the glide in ms per frame.

| measure | base 1 | head 1 | head 2 | base 2 | base mean | head mean | change |
|---|---|---|---|---|---|---|---|
| loadMs | 9260 | 5743 | 8860 | 9279 | 9269.5 | 7301.5 | -21.2% |
| fpsZoomHalf | 15.6 | 15.9 | 13.7 | 13.1 | 14.3 | 14.8 | 3.1% |
| fpsZoomOne | 37.8 | 38.9 | 29 | 26.1 | 31.9 | 34.0 | 6.3% |
| fpsNightHalf | 19.1 | 18.9 | 17.6 | 15.5 | 17.3 | 18.3 | 5.5% |
| fpsNightOne | 36.3 | 35.6 | 29.7 | 32.5 | 34.4 | 32.6 | -5.1% |
| fpsSpeed64Half | 4.6 | 4.2 | 3.4 | 3.5 | 4.0 | 3.8 | -6.2% |
| fpsSpeed64One | 4.8 | 4.9 | 5.1 | 4.3 | 4.5 | 5.0 | 9.9% |
| fpsEveHalf | 22.5 | 22 | 20.2 | 18.3 | 20.4 | 21.1 | 3.4% |
| fpsEveOne | 38 | 37.6 | 33.8 | 32.3 | 35.1 | 35.7 | 1.6% |
| fpsLateHalf | 24.5 | 24.6 | 19.7 | 22.6 | 23.6 | 22.1 | -5.9% |
| fpsLateOne | 46.8 | 47.6 | 38.6 | 41.2 | 44.0 | 43.1 | -2.0% |
| fpsSmallHalf | 28.8 | 26.9 | 23.2 | 29.6 | 29.2 | 25.0 | -14.2% |
| fpsSmallOne | 59.2 | 59.1 | 40.5 | 57.3 | 58.3 | 49.8 | -14.5% |
| fpsSunsetHalf | 22.9 | 20.8 | 18.4 | 22.8 | 22.9 | 19.6 | -14.2% |
| fpsSunsetOne | 44.9 | 44.4 | 34.8 | 40.9 | 42.9 | 39.6 | -7.7% |
| glide.medianMs | 33 | 33 | 33 | 33 | 33.0 | 33.0 | 0.0% |
| glide.worstMs | 50 | 50 | 50 | 50 | 50.0 | 50.0 | 0.0% |

- **Global Constraints.** Zoom 0.5 (noon): head +3% against base, within the 10% line. Zoom 1: head 34.0 against base 31.9, both below 45 fps on this machine today (the Task 1 baseline, on a quieter machine, had 41.4; `after/cost.json` from this morning's first run has head at 46.0). Load: head no slower. Night zoom 0.5: +5%. Speed 64: within noise.
- **How noisy.** The same build differs by up to 30% between its two runs (base zoom 1: 37.8 and 26.1). Pairs taken next to each other agree far better: base 1 and head 1 are within 3% on every daytime measure.
- **The evening and the small hours** (sunset, 01:00) came out 8-14% lower in head, but only through head 2 and base 2's drift. A second check measured the main thread's time per frame (CDP `TaskDuration`, processor not slowed, base / head / head with one part switched off, in alternating rounds). A first round, before the other agents started, gave noon at zoom 0.5 the same (7.1 ms base, 7.5 head) but sunset 6.9 against 9.5 ms and night 6.5 against 8.2 ms: the evening and the night at zoom 0.5 may cost a quarter to a third more main-thread time than at the start. A second round, with the machine busier, gave sunset 9.7 ms base against 10.3 ms head, night 8.6 against 9.6; switching off the far city's veil and pictures (`drawBeyond`, Task 6 and group B), the sun's path (Task 5 and group A) or the far lights (group B) each took 0.5 to 1 ms off, the chop rows nothing measurable. No single part of the pass carries the evening cost, so nothing was cut on these numbers. If the quiet re-take confirms it, the first places to look are `veilFar` (a full-screen multiply fill each evening frame, `src/backdrop.js`), the far city drawn twice while its day and evening pictures cross-fade (`drawBeyond`, `src/main.js`), and the far lights as about 1,200 separate `fillRect`s at night (`drawFarLights`).
- **The glide.** `cost.json`'s glide used to call `view()`, which sets the zoom at once: it timed still frames at zoom 1, not a glide. It now presses the zoom key at zoom 0.5 and times the 1.8 s that follow, so it is a real glide from 0.5 to 1. Median 33 ms, worst 50 ms, the same for base and head: the glide costs no more than it did.
## Checks at the close

- `npm test`: 418 pass, 0 fail.
- `after/` shot with no page errors (69 files with `cost.json`); the evening frames touched by the chop's fade shot again, no page errors; the portfolio, no page errors.
- A save made by the pass's start: 882e94e's build, seed 7, run at fast(16) for 45 s and saved (`terreiro.save.v6`, 175 people, 99 sites), then opened in head: same clock, people and sites, no page errors. From it, 2 minutes at fast(64): no page errors (182 people, 90 sites at the end).
- A fresh city in head, 2 minutes at fast(64): about 21 days, no page errors.

## Open items

For the owner to decide:
- **The street quarters at zoom 0.5 are still short of the spec** ("two or three streets nameable by colour"): roof clay by block (now) reads as a varied city, not as named streets. The choice is clay by block as it is, or a hybrid where a street's quarter sets the odds of each block's clay, with an eave and ridge tint by quarter (group C's reviewer's suggestion). See `baixa-half`, `city-noon`.
- **The opening's hour.** The hero picture is the opening's end framing at 17:00, but the game opens at 06:30 (`time.js`, `+ 6.5`). Moving it shifts every schedule at the start: a simulation change.

Still short, left for later:
- **The sunset shadow's edge** is a stipple at the shadow grid's cell size; its stair-step rhythm still shows faintly at zoom 2 (`terreiro-sunset`). The real fix is a finer shadow grid or a 2x shadow picture (`drawShadows` in `main.js`).
- **20:00 water reads muddy**: a taupe-grey between the evening rose and the night blue (`city-dusk`).
- **Dawn is flat**: sky and water at 07:00 have no colour of their own (`dawn`, `limit-north-dawn`).
- **Sunset is still mostly one orange** over walls, roofs and sand (`city-sunset`, `terreiro-sunset`); only SKY and SHADE were moved.
- **The far city**: the near east band is pale pink and uniform at gold hour; the castle's crenels are small; at night most far lights fall outside the 0.5 framing and the far land is a flat charcoal; the 9 px steps at zoom 3 are veiled, not gone.
- **Gables**: dark wedges along the slope, not a true fire-wall parapet; a visible band on some roofs at zoom 1.
- **The evening cost** at zoom 0.5 (see Cost): to confirm on a quiet machine.
- **The chop** (the evening water's darker rows) is built once, about 0.1 s at CPU 1/6; if the river ever changes shape it must be rebuilt (key it on the map's version).
- From earlier tasks (progress ledger): lamp pools snap on and off near walls and at zoom 1, none at zoom 0.5; hull reflections very faint at night; the followed person's ghost reads as a pale bottle; no hysteresis in when it shows; a reshaped lot keeps its layout template; washing at dusk and night not shot; the fingerprint test is a hard-coded hash.

Checked at the close and found sound:
- **The cage on the square's south-east at night** (reported pale): it darkens like everything else (its average colour goes to 0.24 of noon's, the roofs beside it to 0.27). It reads pale because bare timber is the lightest material in the city and has no dark roof over it. Left as it is.
- **The chop drawn half from afar** read `getTransform().a < 0.75`, which on a screen of density 2 is 1 at zoom 0.5, so all the rows were drawn there. Fixed: the scale is divided by `devicePixelRatio` (`chopHalves` in `src/reflect.js`, with a test).
- **The chop's far end** made a straight line across the water at the camera's southern limit at zoom 0.5 (`limit-south-half`). Fixed: the rows thin out over the last 30 tiles before they end (with a test), and the evening frames were shot again.

