# The Ribeira das Naus through the eras

Date: 2026-10-31. Status: approved in conversation (approach, eras, building, river, architecture); the
user asked for it to be built straight away.

## Why

The shipyard and the river were the same from 1765 to 2010: wooden naus on the slipways, sawpits and tar,
and sailing ships on the river, while the people's clothes, the street lights and now the square's
paving moved with the years. The aim is a large, visible difference between how the Ribeira das Naus
starts and how it ends: the technology of the ships, and how they are built.

## 1. The yard's eras, and what moves them on

As with the square's paving: each step is a public work the council can vote for or the governor order,
which brings it earlier; if nobody makes it, it comes in its historical year. A work is offered only
after the one before it is done and never before its earliest year.

| Era | Work (`works.js`, district `ribeira`) | Earliest | Or in | The yard |
| --- | --- | --- | --- | --- |
| `wood` | — | — | 1765 | as now: naus, sawpits, tar, the cábrea |
| `steam` | `engineShop`: a steam engine shop | 1820 | 1850 | a brick engine shop with a smoking chimney; paddle steamers on the slipways |
| `iron` | `foundry`: a foundry and boiler shop | 1850 | 1875 | a foundry with chimneys, a steam crane; iron hulls riveted, sparks; screw |
| `steel` | `gantry`: an electric gantry over the slipways | 1885 | 1905 | a steel gantry over the middle slipway; steel hulls, welding flashes |
| `closed` | — | — | 1939 | the Arsenal goes to the Alfeite: slipways empty, cranes gone, shipwrights become builders |
| `public` | `riverfront`: the Ribeira given back to the city | 1945 | 2014 | lawn, the stone steps down into the river, the old slipways marked in stone; people stroll there |

Dates are approximate, like the rest of the map, and are noted in `NOTICE.md`.

## 2. How a ship is built in each era

Three stages, as now, then the launch. A hull keeps the kind it was begun in.

| Era | Stage 1 | Stage 2 | Stage 3 | While they work |
| --- | --- | --- | --- | --- |
| wood | frames | planking | decks and fitting | tar smoke (as now) |
| steam (paddle) | frames | planking | engine, paddle boxes and funnel | the shop's chimney |
| iron | iron frames, thin and dark | riveted plating, strake by strake | funnel, screw and bridge | orange sparks where the riveters work |
| steel | hull blocks, bow to stern | the grey hull closed | bridge, funnels and signal mast | blue-white welding flashes |

The names of the ships launched change with the era. A launched ship is fitted out at the anchorage and
sails as her era's kind: nau, paddle steamer, screw steamer, warship.

## 3. The river through the years (by history alone)

| Years | Lanes | At the berths | At anchor |
| --- | --- | --- | --- |
| 1765–1850 `sail` | fragatas, faluas, rowing boats | naus/fragatas | naus, caravel |
| 1850–1880 `paddle` | paddle steamers among the sail | sail and the first steamers | a steamer |
| 1880–1930 `steam` | screw steamers; the first cacilheiro crossing | cargo steamers | steamers |
| 1930–1990 `motor` | motor cacilheiros, a tug; the Tejo's fragatas and faluas thin out | motor cargo ships | a cargo ship |
| 1990– `modern` | catamaran ferries, a container ship | cargo ships | a cruise ship off the Ribeira |

Each river era has a short note in the ledger. Boats change kind as they come back into the scene
(merchants when away, lane boats at the ends of their runs); ships at anchor change once a month.
Steamships smoke from their funnels.

## 4. Structure

- `src/ribeira.js` (new, pure): the eras table; `yardEra(year, done)`, `nextYardWork(year, done)`,
  `hullKind(era)`, `riverEra(year)`, `fleetFor(year)`, `shipName(kind, n)`.
- `src/works.js`: the four works, offered by `nextYardWork`; council weights, the people's reasons, the
  governor's list (`governor-api.mjs`).
- `src/solids.js`: `renderHull(..., kind)` for wood, paddle, iron and steel; `renderVessel(kind, dir)`
  for the river's ships in four headings, modelled above the waterline; `renderEngineShop`,
  `renderFoundry`, `renderSteamCrane`, `renderGantry`.
- `src/solid-worker.js`: draws them ahead, off the main thread.
- `src/life.js`: `applyRibeira(said)` at load and monthly (like `pave`): the yard's props, the kind of
  new keels, the closure (hulls and props cleared, shipwrights to builders), the river's wanted kinds;
  funnel smoke; sparks and welding flashes at hulls being worked.
- `src/ground.js`: the yard as a public riverside: lawn, stone steps, the slipways' outlines.
- `src/save.js`: `city.yardDone` (the year each work was finished).
- `src/text.js`: words in English and Portuguese.

## 5. Tests and checks

Unit tests: `yardEra` by year with and without works; the order and earliest years of the works;
`fleetFor` by era; `shipName`. Browser: the yard and the river in 1765, 1855, 1880, 1910, 1950 and 2015;
sparks and welding; frames per second at 64× across an era change.

## Out of scope

The Arsenal's buildings themselves (they stay as they are); historical events beyond the yard.
