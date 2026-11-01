# Terreiro: a city rebuilt by what its people believe

Lisbon, May 1765, ten years after the earthquake. About 170 people live around the Terreiro do Paço, and
nobody follows a script. Each person knows some things and not others, and some of what they know is
wrong. They decide what to do by weighing what they could do against what they believe. The queues,
quarrels, flights from the river, ships launched and works voted for all follow from those choices. So,
over 250 years, does what the city becomes.

To run it: `npm start` and open http://localhost:4180 (see the [README](README.md)). The scene starts on
its own: the camera comes in from the river and follows someone whose choice is worth seeing.

## One rumour, followed

Every belief records who it came from. This one starts at 06:31, when Joana Correia sees fish on the
fishmonger's slab. At 07:44 she tells Old Matias Pinto. At 08:47 he tells Francisca Teixeira, who is
hungry. By then the fish has sold out, but nobody passing it on has been back to look.

![Francisca on her way to the fishmonger's: the route she will walk, the stall with what she believes is there and, in red, what is really there, and threads back to the two people the word came through](docs/img/rumour-on-her-way.png)
*Francisca goes because Old Matias said so. Her panel gives the reason in one line and follows it back
through two people to the one who saw it. The map shows the same thing: her route along the streets, the
stall labelled "they believe: has goods" with "✕ in fact: empty" above it, and a thread back to each
teller where they are standing now.*

*Who else believes this?* (or `B`) marks everyone else who has word of the stall. 149 people think it
has fish and 25 have heard otherwise. Nobody in the square knows the truth unless they go and look.

![The believers view: a diamond over each head, filled for those who believe the same, hollow for those who heard otherwise; a tile counts them and says what is really there](docs/img/rumour-believers.png)

She gets there and finds nothing. She blames the person who told her, not the time that has passed, and
says so aloud: "Old Matias Pinto told me there was food here!" She also thinks less of him. When she
passes the correction on, she says whose word it was, so anyone else who heard it from Old Matias trusts
him a little less too. A careless teller loses credit across the square, one conversation at a time.

![At the empty stall: "Old Matias Pinto told me there was food here!"](docs/img/rumour-empty-stall.png)

That is the whole game in small: a belief, its source, a choice made on it, and what follows. Everything
else (hunger, fear after a tremor, a fire, a vote) runs on the same pieces.

## The decisions, and what each one cost

**People act on beliefs, not on the world.** Each belief has a value, the time it was formed and a source:
seen with their own eyes, or heard from someone. People look around twice a second. When two meet, they
compare what they know and the fresher word wins. A friend's word counts for more than a stranger's, and
the word of someone they have quarrelled with does not count at all. *Why:* the brief asks that we can see
why someone goes somewhere, and "because she believed it" is a reason that can be wrong, which makes it
worth seeing. *Cost:* news only travels face to face, so it is slow and uneven. A choice that rests on word
passed through two or more people comes up only a few times a game-day. *Follow someone interesting*
(`N`) goes to one when there is one.

**Choosing by weighing, not by script.** Whenever someone is free, they list what they could do: eat (and
where), work (which ship, which house), rest, find a friend, go and look, petition, fight a fire or keep
away, help someone hurt, talk a friend round before a vote, and, at the end of their rope, snatch
someone's bread. They give each option a worth: their needs and character, multiplied by how sure they are
it will work out, minus the walk. The best wins, with a little whim. News that bears on a plan makes them
think again on the way, but only for a clear gain and never twice in half an hour, so nobody dithers. In a
tremor by the river there is no weighing: they drop what they hold and run inland. *Why:* each part of the
score can be shown to the player as a reason ("hungry (93%) · Old Matias said the fishmonger's has
food"). *Cost:* tuning. Every new option shifts every other one, and the tests pin down the behaviour that
must survive (see the end).

**The why goes on the map, not only in a panel.** The first version put the reasons in a sidebar, and it
grew bloated. Now the panel says what the person is doing and why in a few lines: the reasons on one line,
the chain of tellers only for word from others, and what they chose it over. The map shows the rest:
their route, what they believe about the place they are going and what is really there, and who told them.
*Cost:* the drawing has to stay readable at every zoom level and never cover the speech balloons, so the
labels are drawn at screen size and kept clear of each other and of the panels.

**One place, many years.** I started from a much larger map, the real Baixa from OpenStreetMap, and went
back to the starter's one square so the time went into minds and consequences. Time is what the scene
covers instead: a day lasts six minutes at 1× and counts as a month, and fast-forward runs the same city
to the present.

**The people choose the city; history fills the gaps.** Every few days the Casa dos Vinte e Quatro (the
city council) puts two or three public works to a vote. Each person votes by character (the devout for São Vicente, the merchants for the
Allegory of Commerce), by what they have been through (the hungry for a granary, whoever the river caught
for an embankment), and by what their friends talk them into. Only those who come to the square on the day
are counted. The governor (the Count of Oeiras, later Marquis of Pombal) can sanction or veto the result,
and he issues his own edicts. With an API key, OpenAI or Claude writes them in his voice, checked against
what the scene allows; without one, his rules decide. Some works are what history did anyway: paving the
square, or bringing steam to the shipyard. A city that votes for them gets them early; if nobody does,
they arrive in their historical year.

## The city over 250 years

The square starts as trodden earth with cart ruts. The city can pave it in white calçada (Portuguese
stone paving) with a compass rose; otherwise history does it in 1875. It becomes a car park in 1952 and
lioz slabs (pale Lisbon limestone) in 2010.

![The Terreiro do Paço in 1765, 1880 and 1960](docs/img/squares.png)

The Ribeira das Naus shipyard goes through the technology of its ships:
- **Wood:** wooden naus on the slipways.
- **Steam:** a brick engine shop and paddle steamers.
- **Iron:** a foundry and iron hulls riveted in red lead, with the riveters' sparks.
- **Steel:** steel warships under an electric gantry, with welding flashes.
- **Closed:** in 1939 the Arsenal moves across the river to the Alfeite. The slipways empty and the
  shipwrights go to work on the city's houses.
- **Public space:** in the end the place is given back to the city as a lawn and stone steps down into the
  Tejo.

The river follows the same years. Sailing fragatas and faluas give way to paddle steamers, then the
cacilheiro ferries to the south bank, cargo ships, catamaran ferries, a container ship, and a cruise ship
at anchor.

![The Ribeira das Naus in 1765, 1855, 1910 and 2015](docs/img/ribeira-eras.png)

Within those years, each run differs in what its people chose: which of three statues stands in the
square, whether the market moved under a roof of iron and glass or into the arcades, what became of the
square, and how the worn districts were done up. Five seeds run headless from 1765 to 1815 ended with a
garden, a royal palace and three market squares, under three different statues.

## What happens after

Each of these was left to run and watched for where it went next.

**Hunger.** An empty stall draws a queue that shuffles forward as people ahead give up. Tempers rise and
quarrels break out, and a soldier comes. A man with bread shares it with a hungry friend, or refuses and is
remembered for it. Someone very hungry with little piety, who believes there is no food anywhere, snatches
a porter's sack; witnesses know who did it, and a soldier gives chase. The governor caps prices and orders
grain. After hungry months some families leave for Brazil.

**A tremor.** Everyone by the river runs inland, as in 1755, crying to each other to leave everything.
Those badly shaken stay away from the quay for a while, whatever the work. A rumour of a worse tremor
frightens people in proportion to how much they trust the teller. A great tremor sends the river over the
steps, and those it caught vote for an embankment.

**A fire** in a timber cage. Some people fetch buckets and some keep away. Enough water puts it out; too
little and the cage burns to a ruin. Those who fought it vote for a house of fire pumps.

**Ships.** Shipwrights build a hull stage by stage on the slipway. A finished ship is launched before a
crowd, and the people who watched are proud of their city for days, which makes them readier to work and
slower to anger.

![A ship on the stocks, from her frames to her launch](docs/img/hull.png)

## How it looks

The art is pixel art at one scale. People are drawn by code, with a walk, a run and the motions of their
trades. Buildings, ships and workshops are modelled as solids and lit as solids: each pixel's line of
sight is traced down to the surface, which is shaded by the way it faces, its hollows and the shadow it
throws on itself. A ship on the stocks is drawn at every stage of every era by background workers, so the
scene never waits for a drawing. The light follows the hour, from rose at sunrise through gold and orange
to blue night, with lit windows, lamps and fires. The interface is a white azulejo tile with cobalt ink,
so it belongs to the city rather than sitting over it. Fast-forward at 64× holds about 60 frames a
second.

## Where it breaks down

- **Word of mouth is rare as a reason.** Most people act on what they saw themselves. The rumour above was
  set up for this write-up so that all three steps could be shown together; in a normal run, *Follow
  someone interesting* finds such chains when they happen.
- **Nobody lies.** News is wrong only because it is out of date. A rumour of a worse tremor fades away;
  nobody argues against it.
- **The long run is thin.** The one-off works are all built within about fifteen years. After that the
  cities differ mainly in their square, their statue, their market and their streets. Population settles at
  the scene's limit of 250.
- **The eras are approximate.** Dates and ship types follow history in outline (see [NOTICE](NOTICE.md)).
  Ships at anchor change type all at once when the river's era changes; ships under way change as they
  come back into the scene.
- **Relationships are a number and their last reason,** not a whole history.
- **The rules-governor is formulaic.** A language model responds to what actually happened far better,
  but its replies vary, so a seed replays the same run only without one.

## Checking it

`npm test` runs 83 tests. They cover:
- **The map:** every place can be reached and no lots overlap.
- **The governor:** the same seed gives the same plans; a model's reply is checked, and an invalid one
  falls back to the rules.
- **The people:**
  - the hungry go where they believe food is;
  - a friend's word outweighs an enemy's;
  - a choice can be followed back to whoever saw it;
  - whoever spread a false word is blamed, and the blame spreads;
  - a tremor sends everyone by the river inland;
  - buckets put out a fire;
  - only those who come are counted in a vote;
  - a shipwright's trade passes to whoever replaces them.
- **The map threads:** the route, the beliefs, what is really there and the tellers.
- **Who else believes:** the counts.
- **The years:** the colour of the light through the day, the square's paving, and the shipyard's eras
  with the works that bring them sooner.
- **Saves:** a preacher in the square when a game is saved still leaves when he should.

Long runs were checked headless over several seeds: no errors, no deadlock, and hunger that comes and goes.
