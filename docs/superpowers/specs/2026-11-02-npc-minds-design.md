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

"Today" is the code from before these minds (commit f2b27b3), and "Measured" is the code after them (commit 31d4f4f, tuned), each
measured the same way on seeds 7, 11, 23, 41 and 97. Run-to-run variance is large, so works and people fed are the mean of two
passes of 8 game days at 32×. The minute and the three days are single passes.

| Measure | Today | Target | Measured |
|---|---|---|---|
| Different lines in 60 s at 4× | 27 to 39 | at least 250 | **Not met.** 168 to 207 (Portuguese 189 to 220). In three days at 8×, 471 to 562 against 67 to 78 (seeds 7, 23, 97) |
| Commonest line | 19 to 24% | under 3%, emergency cries aside | **Met.** 2.2 to 2.7% (Portuguese 2.2 to 2.7%) |
| Different routes among builders, goal sequences in 60 s | 7 to 16, mean 11.8 | at least 15 | **Not met.** 7 to 19, mean 12.6; one seed in five reaches 15 |
| The same, sets of places they stopped in (about 16 tiles) | 20 to 26 in 60 s; every builder different in 3 days | at least 15 | Above 15 in four seeds of five (17 to 26), but so was Today, so it shows nothing |
| Works finished, 8 days at 32× | 13 to 19 houses, mean 15.0 | not more than 10% worse | **Met.** 12 to 19 houses, mean 14.9 (-1%) |
| People under 0.7 hunger, 8 days | mean 0.722 | not more than 10% worse | **Met.** mean 0.716 (-0.9%) |
| Frame rate, time spent deciding | 59.5 to 60 frames a second; stepPeople 28 to 35 ms per second of real time, on a quiet machine | no visible drop | **Met.** 59.3 to 59.9 frames. stepPeople 43 to 66 ms with another job running on the machine; one seed run back to back under the same load gave 39 ms before and 44 ms after, 59.5 and 59.7 frames |

Why the two targets were not met:

- **Different lines.** A minute holds only 285 to 482 lines, and about a third of them are the morning's news about food and
  ships. Reaching 250 would need more than half of all lines to be different. The target was an estimate and is too high for
  that window. Raising how often people say what anybody might say (from 0.35 to 0.45) moved nothing, so it was put back.
- **Routes.** A builder's day is set by which site needs hands, and habits do not change that. Over three days builders
  overlap as much as before (0.15 against 0.15), and a person's day is no more like their own day before than it was (builders
  0.125 against 0.119, residents 0.168 against 0.186; other people's days 0.09 to 0.15). Habits are in the game, but this
  measure does not show them in where people stop. They show in the hours people keep, the pauses at work and the panel.

None of this measures whether it feels almost natural. So a report of real conversations from one run is written
for the user to read, and in the end it is the user's impression at play that decides.

## Order of work

Each stage is playable and has its own commit.

1. Lines and conversations: what shows most.
2. Memory and mood: what gives conversations something to talk about.
3. Goals: which begin to change decisions.
4. Habits: which vary the routines.
