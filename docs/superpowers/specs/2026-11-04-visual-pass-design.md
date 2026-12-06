# A world round the city: the visual pass, 1765 to 1865

## Intent

Asked for: the same care on the look of the game as on its minds, on the first 100 years. The owner also asked for works with scaffolds and materials, courtyards with life, a city silhouette, variety in fronts and light reflections on the water.

Accepted from a full visual audit: up close the game holds up; pulled back it is a drawn board on a slate table beside a swimming pool. What most holds it back is what surrounds the buildings, not the buildings: no land past the edge, a river that does not behave like water, and sunset and night that are colour filters, not light.

Success: someone seeing it for the first time, on a large screen, finds it beautiful at a glance, and someone following a person can always find them.

## Must not be lost

- The Pombaline fronts, the roofs with their clays, the calçada with compass rose and statue, the ruins, the ships.
- The late-afternoon shadow with its cool tint: `view(76,40,1)` at about 17:00 is the game's best picture today, and every task keeps it at least as good.
- One pixel grid, integer zooms, 1 px dark outlines on what stands up. People's proportions. The empty square: no new props on the Terreiro or the quay.

## Decisions

Values are starting points tuned by eye on screen; a change of value needs only to be stated. None had been tried on screen when this was written.

### 1. Clean-up
- Gable wedges: `shade(mix(color, #7a5a48, .45), .72)` with a 1 px `CANT` coping, reading as party walls in shadow. Roof seam highlight lowered to about a third.
- Domes: no ribs. Keep the four hip lines and the slate rows.
- Cobbles: `gap` `#857a69`, tones closer, about 40% less contrast.
- Sand and earth: patch contrast halved, blobs replaced by sparse 1-2 px dithered speckle. Ruts stay.
- Cleared plots: a third of the specks, in two-tone grass.
- Azulejos: softer inks (blue `#6e8fb8` on `#e4dfd0`, the same softening for the others) and 2 px of plain plaster round each window. Blue-and-yellow at most one house in twenty.
- Trees: orange (round 12 px crown, `#4f7a3a`, orange pixels) and cypress beside the pine; pine trunks at most 16 px.
- The ledger panel is closed by default.
- Identify the yellow mark on the church roof, and fix it if it is a fault.

### 2. Light
- Evening shadows stay: strength `min(1, (19.6 - h) / 0.7)`, full until about 18:54.
- `SHADE`: 17.5 `[168,156,190]`, 18.6 `[128,112,172]`, 19.4 `[104,92,160]`. `SKY`: 18 `[255,232,190]`, 19.2 `[255,196,140]`, 20.3 `[150,115,165]`. Lit walls go gold and shade violet.
- (First version, replaced by Task 6N below:) `NIGHT` `[58,68,112]`. Lit windows before 1850 from 5% to 14%, the whole pane in `#ffcf7a` with a 1 px halo.
- Warmth before street lamps: about 14 votive lanterns at corners and tavern doors using the existing lamp glow, boats' stern lights with a 1 x 8 px `#f0b860` streak on the water, and a 28 px `rgba(255,180,100,.28)` pool round anyone out at night, kept subtle.
- Light in the houses (Task 6N, after Task 6, asked for by the owner). `NIGHT` is now `[50,56,90]`, darker and less blue, so that plasters keep some of their hue and lit panes have contrast. Values are by eye.
  - Panes: three warm tones by house and floor (candle `#d98f45`, oil `#f2b45e`, room `#ffd98a`; the noble floor takes the house's tone, upper floors a step dimmer); a hotter centre or a bright lower half, glazing bars across, a curtain over half on about a quarter, a head and shoulders in some. A 1 px spill on the wall round each pane and two rows below the sill, by whole pixels. After 1910 the tones go to gas, then electric white.
  - Which houses: seeded by the house's own corner, so stable and the same after a rebuild. About 57% dark, 17% one room, 11% one whole floor, 9% the stair up the middle bay, 6% busy; houses with shops or an arcade are busy 40% of the time. About 12% of panes lit at the busiest hour (the approved 14% for the evening taken with the dark houses; the panes the picture hides make up the rest). The share of later eras is as before.
  - Hours: each window comes on between 18:30 and 20:30, goes out between 23:00 and 02:00; 5% are not for the evening but lit from about 04:00 until dawn. Each rises and falls over a fifth of an hour. At sunset they are 72% strength, whole at night.
  - On the ground: lit shops and cafes (a lit spot in the front, found when the front is drawn), about half of them open, lay a dithered warm patch 18 x 8 px on the street, and the first floor's panes a small faint one; none where water, or another house's pixels, lie there. Higher panes lay none.
  - Lanterns and street lamps: a 2 x 3 px flame, a warm dithered pool, some warmth on the nearest wall, no white; the pool round anyone out is the same dither, fainter. A little moon on the square, a broad dithered pool before anything stands on it.
  - How it works: the sprites carry for each pane its house, height, facing and place along the front (`paneInfo`), and for each lit shop its pixels (`lamps`); the hour is looked at each frame only over the few windows that are ever lit, so a change of hour draws no sprite again and is no hitch.

### 3. Following someone
- When the selected person's feet are behind a building, their silhouette is drawn above the buildings in `#f4f0e4` at alpha .85 with a 1 px `#2a4f9a` edge, fading in .15 s.
- People take about 80% of the shade on the ground beneath them, so they stay legible.
- Back view: a narrower neck row, a hair highlight row, a collar.

### 4. River
- Five tones of Tagus green-grey: `#6f9fa3`, `#4a8292`, `#417585`, `#386878`, `#2f5f73`, with a 4 x 4 ordered dither over 1.5 tiles at each threshold and smooth distance. The pale rim narrows from 1 tile to 0.35.
- Under every quay wall a 1 px `#2b4a55` contact line and a broken 8 px `#2a4f5c` band at alpha .35.
- Light reflections: boats flipped about the waterline, every other row dropped, alpha .30, rows shifted by 1 px by `sin(row*.7 + t*2)`, clipped to water. Rig shadows at half strength, so they stop reading as oil stains. No building is mirrored: the two Torreões were tried, and their reflection read as a stain.
- A sun path: glints reweighted by hour, 4 times as dense in an 18-tile band along the sun at 6:30-8:30 and 16:30-19:30, in `#ffe7b0` and `#f7c27a`, 3-7 px long. Sparse `#d6eef2` at noon. 0.3 times in `#7f9ccc` at night.
- The river is the brightest thing at sunset and darker than the land at night. At evening a colour is laid on the water alone, under the hour's tint, which would otherwise leave it sage: pale gold-pewter towards the sun, dusk blue-violet away from it. The sun's path is rows of glints on a weak narrow glow.

### 5. A world past the edge
- The river leaves the frame: no bevel on water edges, deep water `#2f5f73` beyond the map at lower left. Page background is haze `#c7cfc9`, passing through the hour's tint.
- A far city, one bitmap made once in a worker, drawn before the ground and never pickable: three tiers of plain hip-roofed boxes without windows, 40 to 90 tiles past the north, east and west edges, with clay mixed towards haze (`#b8876f`, `#b7a08e`, `#b9b5a8`), fading out.
- A skyline on rising ground: Castelo de São Jorge north-east (about x 130, y 105, rising 140 px), the roofless Carmo at the north corner (about x 30, y 110, 110 px), the Sé's two towers east (about x 165, y 50, 90 px). Positions are checked on screen and against a map of Lisbon.
- Aerial haze: a world-anchored gradient from 0 at y = 60 to `rgba(199,207,201,.18)` at y = 92, faded out by zoom 2.

### 6. Landmarks
- Torreões: eave 84, cap 46, about 1.75 times the wing. Upper storeys with 3 px quoins, a pediment on the central bay, a 12 px balustrade, the royal arms up here, slate `#3f4a5c`. Lantern twice as tall, ball finial, flag 14 px.
- Church: towers 2 tiles wide so the portal is seen; half the nave's windows; a buttress at every other bay.
- Three parish towers in the Baixa, eave 88, cap 40, near (65, 62), (112, 58), (92, 70), each replacing one lot.
- Fronts on the Rua Augusta axis eave 64; corner lots +8 px with their own hip roof.
- Public works are not plain boxes: a central projecting bay and a broken roof, as the palace has.

### 7. Timber cages
- `TIMBER` `#c39a62`, and no opaque `CAGE_IN` box. Stages that read: skeleton with the ground showing through, gaiola panels filling one by one in lime `#e6dfcd`, rafters, then tiles from the eaves up. Joists at 8 px pitch instead of the plank lid.
- A kit at the door, one of each: lime heap, tiles, timber, 22 px sheerlegs with a rope, a ladder against the wall. Dust when hammering.
- Scaffold against the wall: poles and two plank levels, 1.5 tiles deep, height eave + 8. No more free-standing towers.

### 8. Courtyards and streets
- Life at height, since about two-thirds of courtyard floors cannot be seen: in one yard in three, 1-2 clotheslines at z = 32 px across 4-8 tiles, with swaying rags, and a vine or orange crown on the far wall. Floor scenes only in yards of at least 8 x 8 tiles.
- Each street draws from three neighbouring colours, so quarters show at zoom 0.5, with the same eight plasters. (Fix round 1: a whole block takes the plasters of the street its east front looks on, the street's own on about four houses in five; framing `baixa-half`.)
- Three templates: noble corner (a stone balcony across the first floor), narrow tall house (iron on every floor), plain back-street house.
- Pavements (passeios), added at the owner's request (2026-11-05):
  - **Pavements along the Baixa's streets**, as the Pombaline plan made them, among the first in Europe. A raised footway along each house front, about 0.6 to 0.8 tile wide, of pale limestone slabs (lioz) with a 1 px darker kerb line and a 1 px lit edge where the light falls. The carriageway between them is the existing cobbles, a little darker and rougher, so that each street reads as pavement, road, pavement at zoom 1 and as pale lines along the blocks at zoom 0.5.
  - **After about 1850**, the footways of the main streets and squares (Rua Augusta, the Rossio side, the Terreiro's arcades) turn to calçada portuguesa, the black-and-white stone mosaic Lisbon began laying in the 1840s: small 1 to 2 px setts in a simple wave or band pattern, never noisy. Before 1850, none.
  - Drawing only. Pavements change no walkable cell, no route and no count. Doors and kits still sit on them. Shadows fall on them, and night ground light (Task 6N) still works on them.
  - Not on the Terreiro's open square, nor the quay. The square stays empty.
  - Frames: `street-close` (zoom 3 on a Baixa street at noon), `street-1860` (the same in 1860), read with `baixa`, `city-noon`, `terreiro-late` and `baixa-night`.

## Left for later

The passage of the years (slowing the rebuilding so each period looks its own) touches the simulation's balance: decided by the owner after the NPC minds' final measure. Also out: changing people's scale, full reflections of the city, weather, real hills, more props on the square or quay, per-house unique fronts, anything after 1865 beyond not breaking it.

## Testing

Each task is judged on real screenshots at fixed framings, compared with the baseline, read by the implementer and by a reviewer. Pure values (`sunAt`, tints, palettes, dither thresholds) also get unit tests. `npm test` stays green.

Frame cost is measured for each task with the CPU slowed to a sixth: at zoom 0.5, frame rate must not fall by more than 10% over the whole pass against the start, unless the owner agrees; at zoom 1 it stays above 45 fps. Load time stays within 1 s of the start.

Stated plainly: whether it is beautiful is decided by the owner, looking at it.
