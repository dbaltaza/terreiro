# Terreiro

A pixel-art scene of the Terreiro do Paço in May 1765, ten years after the earthquake, where every person
makes up their own mind. Each knows some things (seen, or heard from someone, and trusted as far as that
someone is), wants some things more than others, and chooses what to do by weighing what they could do
against what they believe; news that bears on a plan makes them think again on the way. Click anyone to
see what they weighed and why, followed back to whoever saw the thing first.

What follows is theirs: queues and quarrels at an empty stall, flights inland when the ground shakes,
buckets carried to a fire, ships built and launched, thieves chased, and the works their own council
votes for (a granary after a hungry month, one statue of three for the square, an embankment after the
river came over the quay, the market moved under the arcades, worn streets done up), which the governor,
the Count of Oeiras (a language model, or his own rules), sanctions or vetoes. Each run has its own seed;
five run for fifty years became five different cities.

See [WRITEUP.md](WRITEUP.md) for how the people think, what happens between them, and where it breaks.
The recording is [`docs/demo.mp4`](docs/demo.mp4) (under two minutes).

![The scene](docs/img/scene.png)

![The council votes in the square](docs/img/council.png)

## Run it

Run `npm start` with Node.js 22 or later, then open http://localhost:4180. Nothing else is needed: the
governor follows his own rules.

To have a language model govern (the edicts in the governor's own voice, the works he orders, his sanction
or veto of the people's choices), open the ledger (`L`), and in the **Edict** tab press **Governor…**:
choose OpenAI or Claude, paste the API key and save. The key goes to the local server only, never back to
the page; tick *Remember it on this computer* to keep it in a `.env` file beside the server (git ignores
it). Or start the server with the key in the environment:

```sh
OPENAI_API_KEY=sk-... npm start            # OpenAI (OPENAI_MODEL, default gpt-4.1-mini)
npm install && ANTHROPIC_API_KEY=sk-ant-... npm start   # Claude (GOVERNOR_MODEL, default claude-opus-5-5)
```

The ledger shows whether an edict came from **OpenAI**, **Claude** or the **rules**. The model is asked at
most once every 20 seconds of real time, whatever the speed, and its reply is checked against what the
scene allows before it is applied; a refused or invalid reply falls back to the rules.

## Watching it

The scene opens on its own: the camera comes in from over the river to the square and follows someone
worth following; when the crier comes out with the first edict it goes to the board, and after him to
someone else. A click, the wheel or a key takes the camera back (`?intro=0` skips the opening).

| | |
| --- | --- |
| *Follow someone interesting*, `N` | the camera goes to someone worth following just now (just sent to an empty stall on someone's word, just changed their mind, acting on what they were told, caught up in what is happening), and their panel says why |
| Click a person | follow them: what they are doing, what they **weighed** to choose it and the reasons for each option, **why** (each belief behind it, followed back to whoever saw it), their character, needs, beliefs (seen or heard, from whom, how long ago), friends and enemies, and what they remember (`Esc` lets go) |
| *who else believes this?*, `B` | for the person followed, everyone else who has word of the same thing gets a mark over their head (filled: believes the same; hollow: heard otherwise; red where the belief is false), and a tile counts them and says what is really there (`B` or `Esc` again to stop) |
| The dots between people | word passing as it passes: a dot from the teller to the one told, red when what they are told is false |
| `L` | the Ribeira ledger: the **Edict** (the governor's reasons, and **Governor…** to give him an OpenAI or Claude key), the **Council** (what is before the people and how they lean), **Market** (with a button to move it under the arcades at once), **Port**, **City** (and what the people are petitioning for), **News** (click an item to fly there) |
| Drag, scroll, `+` `-`, *All* | move and zoom |
| `Space`, 1× to 8× | pause and speed |
| *Fast forward* | the same run at 16×, 32× or 64×, with the camera going wherever something happens |
| *New run* | the city of May 1765 again, with a new seed |
| *seed N* | copy a link that starts this run again (`?seed=N`): the same city, people and chances |
| ★ and mood | the city's prestige (ships launched, works finished; fires and thefts take from it) and how its people feel |
| `PT` / `EN` | Portuguese or English |

The run is saved in the browser every 20 seconds. `?reset` starts a new run, `?seed=42` starts a given
seed, `?speed=4` sets the speed, `?lang=pt` the language and `?market=arcades` puts the market under the
arcades from the start. `npm test` runs the tests.

## How it fits together

| File | What it does |
| --- | --- |
| [`src/agents.js`](src/agents.js) | The people: beliefs and gossip, trust, character and needs, the deliberation and second thoughts, their trades, what they do about works, fires, tremors, preachers and thieves |
| [`src/events.js`](src/events.js) | What happens to the city now and then: aftershocks (and the wave of a great one), fires in the timber cages, the preacher |
| [`src/council.js`](src/council.js) | The Casa dos Vinte e Quatro: proposals, the vote, the governor's sanction or veto |
| [`src/economy.js`](src/economy.js) | Goods, stock, prices, building sites and their phases, ship manifests, the summary the governor reads |
| [`src/governor.js`](src/governor.js), [`governor-api.mjs`](governor-api.mjs) | Edicts: the summary goes to OpenAI or Claude through the local server (which keeps the key), or to the rules |
| [`src/works.js`](src/works.js) | The works the council can choose and the governor can order: three statues, arch, columns, fountains, lamps, embankment, fire pumps, the square paved in calçada (or, if nobody does it, paved in 1875 as it was; a car park 1952–2010; lioz slabs after), covered market or market under the arcades; great buildings that take a block (theatre, granary, hospital, convent, garden, poorhouse, school of commerce); worn districts done up; what becomes of the square |
| [`src/ribeira.js`](src/ribeira.js) | The Ribeira das Naus through the years: the yard's eras (wood and sail, steam, iron, steel, the Arsenal gone to the Alfeite in 1939, the riverside given back to the city), each brought on by a work of the city's (an engine shop, a foundry, an electric gantry, a riverside walk) or in its year; the kind of ship each era builds and its names; the river's ships by period |
| [`src/life.js`](src/life.js) | Props, the market stalls, the works yard, the shipyard and its ships, the harbour, smoke, flames, lamps |
| [`src/world.js`](src/world.js), [`src/places.js`](src/places.js) | The map of 1765 and the places people go to |
| [`src/grid.js`](src/grid.js) | The walking grid and A* paths |
| [`src/ledger.js`](src/ledger.js), [`src/text.js`](src/text.js) | The ledger, the clock bar and the inspector; every sentence in English and Portuguese |
| [`src/buildings.js`](src/buildings.js), [`src/ground.js`](src/ground.js), [`src/solids.js`](src/solids.js), [`src/people.js`](src/people.js) | Drawing: buildings and ground ray-marched in workers; structures modelled and lit (ships on the stocks drawn ahead in [`src/solid-worker.js`](src/solid-worker.js)); people |
| [`tools/make-sprites.mjs`](tools/make-sprites.mjs) | The statues, the yard's goods, the notice board and the lamp, modelled in the round and lit, written out as images |
| [`src/main.js`](src/main.js) | The frame loop, the camera, fast forward, saving |
