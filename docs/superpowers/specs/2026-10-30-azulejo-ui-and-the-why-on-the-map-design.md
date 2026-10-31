# Azulejo UI, and the why drawn on the map

Date: 2026-10-30. Status: approved in conversation, awaiting review of this spec.

## Why

The challenge feedback: the player's panel was bloated, and the work did not stand out among the other
submissions. The panel is already cut down (the story first, the rest under "More"); this spec covers the
rest:

1. The interface looked like any dark dashboard laid over a game. It should look like it belongs to
   Lisbon in 1765.
2. The brief asks that "as we watch, we should be able to see why someone goes somewhere". Today the why
   is only in the panel. It should be drawn in the scene.

## 1. Identity: white azulejo

Every panel is a glazed white tile with cobalt ink and a tile's double cobalt frame.

| Token | Value | Use |
| --- | --- | --- |
| `--tile` | `#f4f0e4` | panel ground |
| `--cobalt` | `#2a4f9a` | frames, headings, links, the active button, the map's lines |
| `--ink` | `#1d2f5a` | text |
| `--dim` | `#5d6a86` | secondary text, the losing options |
| `--ochre` | `#b0672a` | a change of mind only |
| `--red` | `#b23a2a` | the truth when it differs from a belief, alarms, bad bars |
| `--green` | `#4f7a3a` | good mood and good bars |

- The frame: `border: 2px solid cobalt` plus an inset `box-shadow` of tile then cobalt (a double rule),
  and a soft drop shadow; corners nearly square (2px).
- The person's panel carries a tile frieze along its top (an inline SVG background, repeated on x).
- Type, from Google Fonts: **Cinzel** (600) for titles, names, the date and the map's name tags;
  **Alegreya Sans** (400/500/700) for text and buttons; **Alegreya** italic for the lines said in a voice
  (why the camera chose someone, what they are doing). IM Fell stays only on the edict cards, which keep
  the styles of their periods (crier's parchment, newspaper, radio, television, social post).
- The CSS variables in `index.html` are renamed in place (`--panel` becomes the tile, `--ink` the cobalt
  ink, and so on), so the rules that already use them change with them; rules that assumed a dark
  panel (light text, translucent white lines, `backdrop-filter`) are rewritten.

## 2. The top bar: a cartouche

- Left, a tile group: pause, 1×, 2×, 4×, 8×, square buttons (the active one filled cobalt).
- Centre, the cartouche: "May 1765 · 13:36" in Cinzel; under it, in small capitals, "day 1 · Count of
  Oeiras · ★ 11 · calm" (prestige and mood moved in from their own group). A small fleuron each side.
- Right, a tile group: **Follow someone interesting** (`N`, filled cobalt, the main action, moved up from
  the zoom bar), **Ribeira ledger** (`L`), and **⋯**.
- The ⋯ menu: Fast forward (`T`), New run, Seed N (click copies the link, as now), and the other
  language. It closes on a choice, on `Esc` or on a click outside.
- The bar goes from 13 controls to 7. Every id the code already uses (`#clock`, `#cal`, `#prestige`,
  `#mood`, `#timelapse`, `#seed`, `#newrun`, `#lang`, `#toggle`) is kept, moved into the cartouche or the
  menu, so `updateLedger` and the handlers keep working.
- The zoom bar keeps only +, − and All, as a small vertical tile group in the lower right corner. The
  preset levels (½× to 6×) go; the keys `+` and `-` still step through every level.
- The hint line shows for the first minute of a visit, then fades out.
- The toasts sit below the cartouche, centred as now in the room left by the open panels; each is a tile
  with a cobalt (or red, or green) band on its left.

## 3. The person's panel and the ledger

- The person's panel keeps the structure it has now (name, why the camera chose them, role and
  standout traits, what they are doing, Why with the chain, a change of mind, Rather than, the vote,
  "More about them") and takes the tile style, as in the approved mockup.
- The ledger takes the same tile; its tabs become tile buttons; its content is unchanged.
- The governor's key dialog takes the same tile.
- The speech balloons over people are unchanged: they belong to the pixel art of the scene.

## 4. The why on the map

Drawn only for the person being followed, and only while they are outside.

What is drawn:

1. **A ring** at their feet, a cobalt ellipse.
2. **Where they are going**: a dotted cobalt line from them to their destination (`p.task.x, p.task.y`),
   with an arrowhead. None if they have no task (standing, queueing, working in place).
3. **What they believe about it**: for each belief the chosen option rests on (`p.mind.opts[0].keys`)
   that has a place in the world, a tile tag at that place: "bread stall · believes it has food",
   "the Cais da Pedra · believes the São José is in".
4. **The truth**, when the belief differs from the world: a red-framed tag over the belief's tag:
   "✕ in fact: empty", "✕ in fact: no ship in". Nothing when the belief is right. (The time the stall
   ran out is not shown: the simulation does not keep it.)
5. **Who told them**: for each step of the belief's chain (`know[key].chain`, at most three), a thin
   dotted thread from that person, where they are now, to the one they told; and a name tag: "Frei
   Tomás · told them at 19:01", "Maria · saw it at 18:40". A step whose person is indoors or no longer in
   the city is skipped, and its thread with it.

Beliefs with a place, and how their truth is read (the same tests the people use when they look):

| Key | Place | Truth |
| --- | --- | --- |
| `stall:<id>` | the stall's door (`STALLS`) | `stallHas(s)` |
| `ship:<berth>` | the berth (`BERTHS`) | `shipSeen(berth)`: a ship in, and which |
| `yard:<res>` | the works yard (`depot`) | `city.stock[res] >= E.UNIT` |
| `falua` | the fish landing (`FISH_LANDING`) | the falua docked with fish |
| `fire:<bid>` | the fire | whether it still burns (no truth tag: a fire known of is a fire) |

Other beliefs (the edict, a rumour, a preacher) have no place on the map and are left to the panel.

Drawing: at the screen's own size, like the speech balloons (`drawSpeech` in `src/life.js`), so that
the tags can be read at any zoom; drawn before the balloons, so that what people say stays on top. At
the farthest zoom levels only the ring and the line are drawn. Lines fade in over a quarter of a second
when someone new is followed.

Structure:

- **`src/thread.js`** (new): `threadFor(p)`, a pure function of the person and the world, returning
  `{ from: [x, y], to: [x, y] | null, beliefs: [{ key, at: [x, y], label, truth: label | null }],
  tellers: [{ at: [x, y], to: [x, y], label }] }` in world coordinates. It needs from `agents.js` the
  place and truth of a belief; `agents.js` exports a small `beliefAt(key)` returning
  `{ at, truth(v) }` built on `stallHas`, `shipSeen`, the depot and the landing, so that what the map
  calls the truth is exactly what a person would see.
- **`src/life.js`**: `drawThread(ctx, zoom, now)`, called from `drawMarks` before `drawSpeech`; it draws
  what `threadFor(selected)` returns.
- **`src/text.js`**: the tags' words in English and Portuguese.

## 5. Tests and checks

New tests (`test/thread.test.js`):

- someone told by B that the fish stall has food, when it has none: the thread's belief at the stall
  carries the truth "empty", and a teller thread starts at B's position now;
- a belief that is right carries no truth;
- a teller who has gone indoors gives no thread;
- someone with no task gives no line, but still their beliefs.

Then: `npm test`; screenshots in the browser in English and Portuguese (the bar, the menu open, the
person's panel, the ledger, the thread with a teller and a wrong belief); fast forward at 64× still at
60 frames a second.

## Out of scope

The write-up and the recording, which come after this and use it; the speech balloons; the edict cards;
the timelapse panel's layout (it takes the tile style only).
