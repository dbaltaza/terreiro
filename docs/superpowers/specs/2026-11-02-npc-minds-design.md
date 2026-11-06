# NPC minds: people who think for themselves, and say so in their own words

## Intent

Asked for: many more spoken lines, and NPCs who think for themselves, with no fixed routine, so that it feels
almost natural.

Assumed, and accepted by the user: each person may surprise, but why they did something can still be seen. The
game keeps running well and needs no API key. "Run" means the routine each person seems to follow, not the
run's seed.

Decided: everything is local, with no language model.

## Where it stands

People already weigh options by what they believe, need and are like (`weigh()` in `src/agents.js`), and
nobody follows a script. Measured in the running game (60 s at speed 4, one seed, with a tremor during it, which
inflates the lines of fear):

- 362 lines spoken, 41 of them different; the commonest said 50 times.
- 51 residents followed 32 different sequences of goals, but 14 of 26 builders followed the same one.

Missing: goals that last for days, memory beyond the last 8 things, opinions that change, and conversations:
almost everything said is a single line, with little reply.

## Principle

`weigh()` stays the only place where anyone decides. The new mind decides nothing on its own: it changes what
options are worth, adds options, and gives reasons. So the person's panel can still explain any act.

## Structure

Three new modules, so that `src/agents.js` (about 3000 lines) does not grow much:

| Module | Does | Interface |
|---|---|---|
| `src/psyche.js` | goals, memory that matters, mood, habits | `feel(p, event)`, `bend(p, options)`, `stepPsyche(p, dt)` |
| `src/talk.js` | conversations of several turns | `converse(p, q)` gives the turns and their effect on each |
| `src/lines.js` | the line generator, in English and Portuguese | `line(p, intent, context)` gives the text |

Each person gains:

- `p.aims`: at most 2 goals in hand.
- `p.scars`: at most 30 memories that matter: who, what, when, weight, good or bad.
- `p.mood`: from -1 to 1.
- `p.views`: what they think of the governor, the works and each trade.
- `p.habits`: favourite places and hours of their own.
- `p.voice`: their way of speaking: blunt, devout, talkative, complaining.
- `p.fem`: grammatical gender, for Portuguese agreement. Gender is not stored today: `nameFor` uses it only to
  pick a name, and for a capote wearer it is drawn at random, so `nameFor` must now return it. For a save without
  it, it is deduced from the person's kind and first name.

Flow:

1. What already happens (misled at a stall, given food, a tremor, a vote won) calls `feel()`, which records the
   memory and moves mood and goals.
2. At the end of `weigh()`, `bend()` adjusts the options. Each adjustment adds its reason to the panel.
3. In `talk()`, `converse()` replaces `smallTalk()`. `exchange()`, which carries rumours, stays as it is; news
   becomes one of the subjects of a conversation.

None of this runs every frame: it runs when a person decides or talks, and mood updates every few seconds.

Saves: the new fields are saved. An old save still opens: whoever lacks them is given them on loading. `SAVE_KEY`
does not change.

## Goals (`p.aims`)

Born of what happens to the person and of their character, not drawn at the start. At most 2 each, lasting days
unless met or given up.

| Goal | Born when | Changes the day | Ends when |
|---|---|---|---|
| Make peace with X | fell out with a friend, and is patient | seeks X; speaks first instead of avoiding | they talk well, or they give up |
| Settle a score with X | misled or robbed, and is proud | speaks ill of X; does not believe X | X is jailed, apologises, or time passes |
| Find work | has no trade, or was laid off | goes to the works and asks | is hired |
| Make a friend | alone for days, and sociable | seeks those near them and stays to talk | has a friend |
| See a work built | backs a work in the council | campaigns in conversation; goes to watch | it is finished, or loses the vote |
| A house done up | envies a neighbour's front | petitions, complains | the house is renovated |
| Keep away from fear | tremor or rumour, and is fearful | avoids the quay, goes to church | the fear passes |
| Leave Lisbon | long hunger and bad mood; rare | complains, and in the end leaves | leaves, or life improves |

Meeting or failing a goal goes into memory and moves mood, and the person may say so aloud. The goal shows in the
panel in a single line with its why (the sidebar's bloat was criticised: it must not come back).

Personal money is out of scope: people have none, and adding it would change the economy.

## Memory (`p.scars`)

- Only what mattered is kept: being misled, given food, a tremor, a launch, a quarrel. A good morning is not.
- Light things fade in days, grave ones in months of game time. Over 30, the weakest goes.
- It weighs on decisions: someone misled by a person avoids them and that stall.
- It comes up in speech, with the person's real names and facts.

## Conversations (`converse`)

A short exchange of 2 to 5 turns, the balloon passing from one to the other, with a pause to be read.

1. The speaker chooses what weighs most: news, a goal, a memory, their mood, work, the weather, the other person.
2. The other answers by what they think of the speaker, what they know and their own mood: agrees, disagrees,
   doubts, consoles, mocks, changes the subject, or cuts it short.
3. It ends when someone loses interest, is in a hurry or gets angry. It always ends.
4. It leaves a mark: the relationship changes, and mood, views or goals may. A quarrel can start a score to
   settle; a good talk can mend a friendship.

Also:

- Persuasion: friends slowly sway each other's views of works and of the governor, which can change votes.
- Invitations: "shall we go and see the ship?" can take two people there together.
- Alone: now and then someone mutters or thinks aloud, rarely.
- The mechanisms of `exchange()` stay the same: only how a rumour is said changes.

Balloons: the present limit on visible balloons stays, with priority to the person followed and to what is going
on. Other conversations still have their effects and show as "…" over the heads, and they stay in the history of
whoever is followed.

## Lines (`lines`)

A line is built from parts (`opening + core + close`), with variants by intent, voice, trade, mood and era.

- About 800 to 1200 fragments in each of English and Portuguese, giving thousands of combinations.
- Each person remembers their last 12 lines, and the city avoids what has just been said nearby.
- Some lines belong to their period, so that the twentieth century does not sound like 1765.
- Urgent cries ("Fire!") stay short and plain.
- Fragments are neutral or have masculine and feminine forms.

Risk: not every combination can be guaranteed to read well, above all in Portuguese. A test looks for what can be
checked; the rest is read in the conversation report below.

## Habits (`p.habits`)

Drawn at birth and adjusted by life.

- Hours of their own: up to about an hour either way. The curfew at night does not change.
- 2 to 4 favourite places and a usual way, used more than the general list of 20. A bad episode can drive someone
  from a place, a good one can make it a habit.
- Pauses at work: a builder may stop to drink, rest or talk to a mate, as often as diligence and mood say.
- Preference among works: being near home or friends counts a little when choosing a site, and never above the
  edict's priorities.
- Distractions: now and then someone turns aside for a friend seen from afar, a new stall or a boat coming in, and
  goes back to what they were doing. Rare, and recorded with its reason.

## Limits

Urgency still rules: strong hunger, fire or a tremor come before any goal. Goals turn people aside, but not so far
that the works stop. Deaths and successions stay as they are; a person's goals and memories die with them.

Out of scope: a language model, personal money, families, new animations, changes to the write-up and the video,
paths, the economy, votes as a mechanism, and the governor. Fixed roles such as the crier and the minister keep
their script; stallholders may gain lines.

## Testing

Automatic:

- Goals are born, end and weigh on decisions.
- Memory fades and never passes 30.
- Conversations always end and leave the right effect.
- Lines: English and Portuguese have the same keys, none is left with an unfilled `{variable}`, and agreement is
  right.
- Old saves still open.

In the running game, over more time and several seeds. These targets are estimates and may have to be adjusted.
The baseline above caught a tremor, so it is measured again with several seeds before starting.

"Today" is the code from before these minds (commit f2b27b3). "Measured" is the code at commit ac89993 plus the measuring
tool of the fix round, which changes nothing in the game: every row was measured again on that code, on seeds 7, 11, 23, 41
and 97, the same way as Today, whose figures were not measured again. Run-to-run variance is large, so works and people fed are
the mean of two passes of 8 game days at 32×. The minute and the three days are single passes, except where said. One of the
ten passes (seed 11, second) did not advance (0 of 2880 game seconds in 194 s, the tool marked it partial) and was run again
once: 14 houses, fed .719; that run stands in the mean in its place.

| Measure | Today | Target | Measured |
|---|---|---|---|
| Different lines in 60 s at 4× | 27 to 39 | at least 250 | **Not met.** English 139 to 210 (seed 97 gave 139, 218 and 189 in three runs); Portuguese 178 to 214. In three days at 8×, 462 to 544 against 67 to 78 (the same seeds, in English) |
| Commonest line | 19 to 24% | under 3%, emergency cries aside | **Not met in two of twelve runs, otherwise met.** English 2.3 to 2.8% on four seeds, but 3.6% on seed 97 once (208 lines, one launch news said 7 times; two more runs of that seed gave 2.9% and 2.0%); Portuguese 2.3 to 2.9%, and seed 7 exactly 3.0% |
| Different routes among builders, goal sequences in 60 s | 7 to 16, mean 11.8 | at least 15 | **Not met.** English 7 to 14, mean 11.2; Portuguese 7 to 16, mean 11.2. Today's mean was 11.8: no change |
| The same, sets of places they stopped in (about 16 tiles) | 20 to 26 in 60 s; every builder different in 3 days | at least 15 | Above 15 on every seed (18 to 25), but so was Today, so this count shows nothing: the cells are too coarse |
| Works finished, 8 days at 32× | 13 to 19 houses, mean 15.0 | not more than 10% worse | **Met.** 12 to 19 houses, mean 14.7 (-2%) |
| People under 0.7 hunger, 8 days | mean 0.722 | not more than 10% worse | **Met.** mean 0.721 (-0.2%) |
| Frame rate, time spent deciding | 59.5 to 60 frames a second; stepPeople 28 to 35 ms per second of real time, on a quiet machine | no visible drop | **Met for frames:** 59.3 to 60 (one pass reported 0, the stalled one). **Not compared for stepPeople:** 42 to 72 ms with another job on the machine, and no back-to-back pair against Today was run on this commit. The only pair ever run (on an earlier commit, same load) was 39 ms before and 44 after, about +13%, one seed |

After the fixes of the final review (commit 0cf50fb), the works and the people fed were measured once more, one pass of 8 game
days at 32× on seeds 7, 11, 23, 41 and 97, in the same way. The clock advanced in all five (2880 to 2884 of 2880 game seconds in
90 s, no page errors, 59.4 to 59.7 frames a second). Houses 12, 15, 13, 16 and 15, mean 14.2 (14.7 before). People under 0.7 hunger
.660, .747, .684, .720 and .705, mean .703 (.721 before, -2.5%). That is one pass where the table's figures are the mean of two, and every
run had a tremor, so it says only that nothing has moved outside the run-to-run variance; nothing was re-tuned. The commonest line in
these 8-day runs was 4.2 to 5.2% (news of a thief, or of an edict, told 60 to 73 times in about 1800 lines): another window from the
60-second row above, so not comparable with it, and not measured on the earlier code.

Why the targets were not met:

- **Different lines.** A minute holds only 208 to 492 lines, and about a third of them are the morning's news about food and
  ships. Reaching 250 would need more than half of all lines to be different. The target was an estimate and is too high for
  that window. Raising how often people say what anybody might say (from 0.35 to 0.45) moved nothing, so it was put back.
- **Commonest line, two runs.** The shortfall comes with few lines said (208 in the one English run, 337 to 492 elsewhere):
  one piece of news told seven times is then 3.6%. Not tuned, since the other ten runs, and the repeats of that seed, are under 3%.
- **Builder routes by goal sequence.** A builder's day is set by which site needs hands, and habits do not change that.
  Mean 11.2 against 11.8 before.
- **Habits and where people stop: they do show, in strolls.** The first measure (sets of stops, own day against own day) is
  too coarse: its cells are 16 tiles, and it counts builders who rarely stroll. The direct count is of where each stroll is sent,
  against that person's own places (2 to 4 of the 20 stroll spots), over three days at 8× on the five seeds, with and without
  habits (the same code, with everyone's places emptied as they appear):

  | Strolls sent to one of the person's own places | with habits | without |
  |---|---|---|
  | Residents (608 / 642 strolls) | 76% | 29% |
  | Builders (85 / 62) | 79% | 44% |
  | Merchants (237 / 254) | 72% | 33% |
  | Porters (60 / 56) | 58% | 21% |
  | Share of a person's strolls that go to their most-visited place (people with 4 or more strolls) | residents 0.45, builders 0.54 | residents 0.20, builders 0.34 |

  The "without" column is what chance gives (the people's spots are close together). `stroll()` takes a habit place two times in
  three by construction, so part of the gap between 76% and 29% is built in and not found: the count shows that the habit reaches
  the stroll, not by how much it changes a day. Habits send about half of a resident's
  strolls, and more of a builder's, where they would not go otherwise. What they do not change is the larger shape: the stops by sixteen-tile cell, and
  builders' goal sequences, which work and hunger set. For the stops to show in that measure, its cells would have to be two to
  four tiles and cover only strolls and rests, not work.

None of this measures whether it feels almost natural. So a report of real conversations from one run is written
for the user to read, and in the end it is the user's impression at play that decides.

## Order of work

Each stage is playable and has its own commit.

1. Lines and conversations: what shows most.
2. Memory and mood: what gives conversations something to talk about.
3. Goals: which begin to change decisions.
4. Habits: which vary the routines.
