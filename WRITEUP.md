# Terreiro: a city rebuilt by the choices of its people

Lisbon, May 1765, ten years after the earthquake. The square is cleared, the arch at the head of the Rua
Augusta is half built, and behind it the Baixa is a grid of finished houses, timber cages and ruins.

**The idea.** Nobody in the scene follows a script. Each person knows some things and not others, wants
some things more than others, and chooses what to do next by weighing what they could do against what
they believe. Everything else (queues, quarrels, flights from the river, fires fought or let burn, ships
built and launched, the works the city votes for, what the square becomes over fifty years) follows from
those choices and from what they do to each other.

**The recording:** [`docs/demo.mp4`](docs/demo.mp4) (1 min 47 s, 1080p). The tremor, the fire and the
launch are cued so that all three fit in two minutes; in a normal run they come by chance. What people
do in response is their own. To run it: `npm start` and open http://localhost:4180 (see the
[README](README.md)).

![The whole scene: the Ribeira das Naus shipyard on the left, the Terreiro do Paço in the middle, the Alfândega on the right, the Baixa behind](docs/img/scene.png)
*The Ribeira das Naus shipyard (left), the Terreiro do Paço (middle), the Alfândega (right) and the
Baixa behind them, half rebuilt.*

## A person's mind

**What they know.** Every belief has a value, the time it was formed and a source: seen with their own
eyes, or told by someone. People look around twice a second (the stalls, the ships in, the works yard,
the notice board, a fire, a preacher). When two meet they compare what they know and the fresher word
wins, so news travels at walking pace, and unevenly. A friend's word counts for more than a stranger's;
the word of someone they quarrelled with is not believed. Everything goes stale: an empty stall seen this
morning is worth another look by the afternoon.

**What they want.** Six traits drawn once (diligence, sociability, curiosity, patience, piety, pride), and
needs that rise and fall: hunger, strength, company, temper, fear, pride in their city.

**How they choose.** Whenever someone is free, they list what they could do and give each option a
worth: their needs and character, times how sure they are it will come off, less the walk. Eat (and
where), work (which ship, which house, which hull), rest, find a friend, go and look, petition, carry
water to a fire or keep away, help someone hurt, talk a friend round before a vote, or, at the end of
their rope, snatch someone's bread. The best wins, with a little whim.

**Second thoughts.** News that bears on a plan (a ship in, a stall empty, a fire, a tremor) makes people
think again on the way. If something is now clearly better they turn round and remember why. It takes a
clear gain, and never twice in half an hour, so nobody dithers. In a tremor by the river there is no
weighing: they drop what they hold and run inland.

**Seeing it.** Click anyone and the inspector shows:
- what they are doing, and what they **weighed** to choose it, with the reasons for each option
  ("hungry (64%) · Domingos said the bread stall has food");
- **why**, followed back to its source: "fish stall: has goods ← Domingos told them at 10:02 ← Maria
  told Domingos at 09:40 ← Maria saw it at 09:15", each name a link to that person;
- what they know and from whom, their friends and enemies and why, what they remember ("changed plans:
  get away from the river instead of carry water to the fire, afraid 74%"), how they would vote.

Not sure whom to click? **Follow someone interesting** (or `N`) takes the camera to someone worth
following at that moment, and says why: just sent to an empty stall on someone's word, just changed their
mind, acting on what they were told (the longer the chain, the better), or caught up in what is
happening. It does not offer the same person twice in a row of ten.

![Following one person: what she weighed, and why, followed back through two people to whoever saw it](docs/img/why.png)
*D. Maria Ribeiro, devout, goes to hear a Jesuit preaching doom on the square. She has it from D.
Bárbara Martins, who told her at 16:50; D. Bárbara had it from Sr. Luís Ribeiro at 15:31, and he saw
the preacher himself at 15:21. Each name is a link to that person.*

What passes between two people is also said aloud, in a balloon: the news itself ("Fire in the Baixa!"),
"I don't believe a word, Domingos", or, with nothing new to tell, whatever weighs on them most; and the
listener answers as they feel about the speaker. The balloons are drawn from the same beliefs the person
acts on.

![A great tremor: the inspector shows why this shipwright left the slipway](docs/img/aftershock.png)
*A great tremor. The shipwright Pedro de Sousa drops the ship he was planking: with the ground shaking
and the river close, "get away from the river, inland" now outweighs his work and his prayers. Around
him the square empties towards the Baixa: "Away from the river!"*

## What happens after

Each of these was let run and watched for where it goes next.

**Hunger.** An empty stall draws a queue, a line that shuffles up as those ahead give up. Tempers rise,
the impatient's fastest; quarrels break out and a soldier comes. Someone who quarrelled at the bread stall
tries the fish stall a friend mentioned; a porter takes a mouthful from the hold; someone with bread shares
it with a hungry friend, or refuses and is remembered for it. A very hungry man with little piety who
believes there is no food anywhere snatches a porter's sack; whoever saw it knows who did it, and a
soldier in earshot gives chase. The governor caps prices, orders grain, sends friars out with alms; a
grain ship comes in and the news goes round. After hungry months, some families take ship for Brazil; in
good ones, families come in from the provinces.

**Wrong news.** Word goes stale: a stall said to have bread may be empty by the time someone gets there.
Whoever went on a neighbour's word blames the neighbour, not the hour: they say so on the spot ("Domingos
told me there was food here!"), think the less of him, and the second time stop believing him at all.
As they pass the truth on, they say whose word it was ("Nothing at the fish stall, whatever Domingos
says"), and whoever had it from the same man thinks a little less of him too, so a careless teller's
word loses its weight across the square.

![Sent to an empty stall on a friar's word: "Frei Tomás told me there was food here!"](docs/img/misled.png)
*Manuel Teixeira, a hungry porter, came to the bread stall because Frei Tomás said it had bread; it has
none, and he says so aloud. **Follow someone interesting** found him; the reason heads his panel.*

**A tremor.** Everyone by the river runs inland, as in 1755, porters with their sacks, builders from
their posts, crying to each other to leave it and run, and they stay inland until the ground is still.
Those still badly shaken keep to the open crossings a while longer and will not go back to the quay,
whatever the work; they mutter prayers, tell each other their fright, and the steady talk them down. Work
in hand may come down and hurt a builder; a friend carries him to the friars. Rumours of a worse one
frighten others, as far as their teller is trusted. A great tremor sends the river over the steps and the
quay: those on it are soaked or hurt, and for days the porters are slow to go back to the ships. Those it
caught vote for an embankment.

**A fire** in a timber cage: some fetch buckets from the fountains and the river, some keep away, a soldier
calls for more. Enough water beats it back; too little and the cage burns to a ruin. Those who fought it
vote for a house of fire pumps.

**Works and ships.** Builders take posts along a house and hammer and saw at it under scaffolding while
it goes up stage by stage. Shipwrights raise ships frame by frame on the slipways; a finished ship is
launched before the crowd, and those who saw it are proud of their city for days, which makes work more
attractive and tempers cooler. The city's prestige brings more ships and opens the way to great
buildings; the shipyard itself grows, a slipway, a sail loft, a mast crane.

| | |
| --- | --- |
| ![The river over the quay after a great tremor](docs/img/wave.png) | ![Buckets at a burning timber cage](docs/img/fire.png) |
| *The wave: the river over the quay and the steps.* | *A fire: some carry water, some keep away; the edict in the ledger beside it.* |

![A ship on the stocks, from her frames to her launch](docs/img/hull.png)
*A ship on the stocks: her frames held by battens, the planking rising, finished with her wales and
gunports, and the launch.*

## The people choose the city

**The council.** Every few days the Casa dos Vinte e Quatro puts two or three works to the people,
according to what the city needs and what has happened in it: one statue of three for the square (King
José on horseback, São Vicente with his ship and ravens, or an Allegory of Commerce), the arch and the
columns, fountains, lamps, an embankment, fire pumps, the market under a hall of iron and glass or in
the arches of the north wing, great buildings over a block of ruins (theatre, granary, hospital,
convent, garden, a house for the poor, a school of commerce), the worn houses of a district done up as
the fashion of the years has it, and in time what the square itself becomes.

**How each person votes**, with their reasons in the inspector: by character (the devout for São
Vicente, the merchants for Commerce, the proud for the King), by what they have lived through (the hungry
for the granary, the hurt for the hospital, whoever the river caught for the embankment), by where they
live, and by what their friends have talked them into. Before the vote the convinced go round talking
friends over, and two short tempers who disagree end up arguing. On the day only those who come to the
square vote, each carrying the colour of their choice, so a hungry morning or a fire elsewhere changes the
result. The governor sanctions or vetoes it, and a veto sours those who voted for it.

![The vote: each voter carries a flag in the colour of their choice; the ledger shows how the city leans](docs/img/council.png)

![The market under the arcade of the north wing: four arches, four trades, the buyers queueing out into the square](docs/img/arcades.png)
*One of the choices: the market moved under the arcades, the baker, the fishwife, the grocer and the
draper each in an arch of the north wing.*

![The three statues the people can choose for the square](docs/img/statues.png)
*The statue the people choose: the King in green bronze, São Vicente in marble, Commerce in gilt bronze.*

**The governor.** The Count of Oeiras, later Marquis of Pombal, reads the city's ledger (stocks, ships,
hunger, unrest, works, petitions, fear, fires, thefts, the council's vote) and answers with an edict:
which district to build first, what the ships should bring, price caps, soldiers and alms, sometimes a
work of his own, and the sanction of the people's choice. The edict is cried at the notice board and
reaches people only as they hear it. With an API key, OpenAI or Claude writes it in his voice, checked
against what the scene allows before it is applied; without one, his rules decide.

## Fifty years, five cities

Five seeds run from 1765 to 1815 (headless, the simulation stepped a second at a time without drawing,
photographed at four moments):

![Five cities in 1765, 1775, 1790 and 1815](docs/img/years-cities.png)

![The Terreiro do Paço of each in 1815](docs/img/years-squares-1815.png)

| Seed | The square in 1815 | The statue | What the people chose first | Their streets in 1815 (houses done up) |
| --- | --- | --- | --- | --- |
| 2 | a garden | Commerce | a house for the poor, then a garden on the square | 123 tiled, 95 raised, 95 painted |
| 3 | a market square | the King | the statue, then the covered market | 113 tiled, 106 raised, 68 painted |
| 4 | the royal palace rebuilt | Commerce | a house for the poor, then the palace | 118 tiled, 86 raised, 84 painted |
| 7 | a market square | São Vicente | São Vicente, then the covered market | 121 tiled, 83 raised, 69 painted |
| 11 | a market square | Commerce | the arch, then a house for the poor | 103 tiled, 88 raised, 104 painted |

Each grew from about 170 people to between 240 and 250 as houses were finished and storeys raised.
In the first ten years they voted for most of the one-off works; after that the council kept putting
worn districts to the vote, and the fashion of the years shows: fresh paint until 1790, tiled fronts
after.

Proposals and votes follow from the seed and from what has happened in the run. In the browser the
simulation is stepped by the frame, so two runs of one seed start the same and drift apart within a
minute or so; only stepped at a fixed rate, as here, does a seed replay its city. (These five were run before the last fixes to how people walk
round each other and out of fenced-off corners; the same seeds now grow somewhat different cities.)

## How it looks

Pixel art at one scale. People are drawn in code, 24 frames each: a six-frame walk, a run for those
fleeing or chasing, and the motions of their trades (hammer, saw, heave, pray, cry fish, throw water,
talk with their hands); they blink, and turn only when the new way holds. Animation keeps its own clock,
so it stops when paused and stays readable at speed. Porters, builders, water carriers, fishwives,
ladies, gentlemen, soldiers, friars, sailors, fishermen, old men, beggars, nuns and maids.

The structures are modelled in the round and lit: each pixel's line of sight is followed down to the
surface, which is lit by which way it faces, with the light kept out of its hollows and the shadow it
throws on itself, and brought to a few tones of its colour. Ships on the stocks are drawn at every stage
by a background worker. Boats turn at their own rate, keep clear of the quays and of each other, and lie
alongside made fast to bollards. Flames, lamps and lit windows are hidden by whatever stands in front of
them. Fast forward at 64× holds 60 frames a second.

## Scope, and where it breaks down

I started from a much larger map, the real Baixa from OpenStreetMap with jumps through two centuries,
and went back to the starter's one place and one era to spend the time on minds and consequences.

- **Time is compressed.** A day lasts six minutes at 1× and is a month on the calendar; the hours should
  not be taken literally.
- **Few ways out.** After a tremor everyone makes for the same few streets inland, which crowd; those
  indoors stay there.
- **Word of mouth is rare as a reason.** People mostly act on what they saw themselves; a choice that
  rests on news passed through two or more people comes up only a few times a day; the picture above was
  taken by letting a run go until one came up, and *Follow someone interesting* finds one when there is.
- **Nobody lies.** News is wrong only because it is stale, and a rumour of a worse tremor only fades:
  nobody argues a frightened stranger's word away.
- **Theft is not followed through.** A thief who escapes is not looked for later.
- **Relationships are a number and their last reason,** not their whole history.
- **The arcade is painted, not built.** The market's buyers queue in front of the arches, not under them.
- **Ships have four views, two of them mirrors,** and fade from one to the next rather than turning.
- **Workers out of sight.** Half the lots of a Pombaline block open only on its far side.
- **The long run.** The one-off works are all built within about fifteen years; after that the cities
  differ in their square, their statue, their market and how their streets were done up, and in little
  else. The houses wear faster than they are done up: by 1815 about 280 of them show their years in
  every run. Population settles at the scene's limit of 250.
- **The rules-governor is formulaic;** a language model answers what actually happened far better, but
  its replies vary, so a seed replays a run (stepped at a fixed rate) only without it.

## Checking it

`npm test` (46 tests): the map (every place reachable, no lots overlapping); the works and the governor
(the same seed gives the same plans and proposals; a model's reply, from Claude or OpenAI, is checked and
applied, an invalid one falls back to the rules); and the people (characters differ; the hungry go where
they believe food is; a friend's word outweighs an enemy's; news changes a plan and is remembered; a
choice can be followed back to whoever saw it; a tremor sends everyone by the river inland at once;
buckets put out a fire; a thief is caught; someone fenced in by new works steps out to open ground; a
teller whose word sent someone to an empty stall is blamed for it, and the blame goes round; work broken
off lets go of its place at the site; a friend helps the hurt; opinions differ and can be swayed; only
those who come are counted; a veto leaves resentment; worn districts are put to the vote). Long runs were
checked headless over several seeds: no errors, no deadlock, hunger that comes and goes.
