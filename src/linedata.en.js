// What the city says, in English: pieces of speech by intent, for lines.js to choose from.
// A core starts in lower case, because an opening may come before it, and ends its sentence, because a close may follow.
// Anything tied to a time carries its years: nobody in 1990 remembers fifty-five.
const f = (tags, ...ts) => ts.map((t) => ({ t, ...tags }));
const blunt = { voice: "blunt" };
const devout = { voice: "devout" };
const talky = { voice: "talkative" };
const moan = { voice: "complaining" };
const low = { mood: "low" };
const high = { mood: "high" };
const OLD = { to: 1850 }; // the world of the first rebuilders and their children
const WITNESS = { to: 1815 }; // someone who saw it with their own eyes could still be walking about
const COUNT = { to: 1769 }; // made Marquis that year
const MARQUIS = { from: 1769, to: 1782 }; // (he died in 1782)
const LATE = { from: 1850, to: 1910 };
const MID = { from: 1910, to: 1960 };
const NOW = { from: 1960 };

const MORNING = [5, 12]; // hours, from and to
const DAYLIGHT = [6, 20];
const AWAKE = [6, 22];
const COLD = [10, 11, 0, 1, 2]; // months, 0 being January
const WARM = [5, 6, 7, 8];

const d = {};

d.greet = [
  ...f({}, "there you are.", "look who it is.", "how goes it?", "still on your feet, I see.", "how are they all at home?", "is that you? I hardly knew you.", "there's a face I know.", "it's been an age since I saw you.", "I was only now thinking of you.", "are you well?", "how's the world using you?", "good to see a friendly face.", "you again!", "what news?", "what brings you this way?"),
  ...f(OLD, "your servant, neighbour."),
  ...f(devout, "God be with you.", "the Lord keep you.", "God's blessing on you, neighbour.", "praised be Our Lord.", "God has spared us another day."),
  ...f(talky, "the very person! Have you a moment?", "stop, stop, I've so much to tell you.", "I've been looking for you all over.", "at last, someone to talk to!"),
  ...f(moan, "still alive, the pair of us.", "you look as tired as I feel.", "here we are again, worse luck.", "don't ask me how I am.", "oh, it's you. I thought it was the bailiff."),
  ...f(blunt, "ah. It's you.", "all well?", "still here?", "so. Here you are, then.", "you look thin."),
  ...f({ role: "porter" }, "mind your back, friend. Oh, it's you."),
  ...f({ role: "builder" }, "mind the plank! Ah, hello there."),
  ...f({ role: "guard" }, "move along… ah, it's you."),
  ...f({ role: "shipwright", to: 1880 }, "mind the adze, neighbour."),
  ...f({ kind: "friar" }, "peace be with you."),
  ...f({ kind: "nun" }, "God keep you, my child."),
  ...f({ kind: "sailor" }, "back on land, and glad of it."),
  ...f({ kind: "galego", to: 1900 }, "good water today, if you want it."),
  ...f({ kind: "fisherman" }, "you smell that? That's a good catch."),
  ...f({ kind: "elder" }, "I knew your father, you know."),
  ...f({ kind: "beggar" }, "God bless you, God bless you."),
  ...f({ kind: "maid" }, "I can't stop, the mistress is waiting."),
  ...f({ kind: "gentleman", to: 1900 }, "your most obedient, as they say."),
  ...f({ kind: "lady" }, "what a pleasure. And your people?"),
  ...f({ kind: "varina" }, "fresh fish, my love? Oh, it's you!"),
  ...f(low, "oh. It's you.", "I'd not stop, if I were you. I'm poor company."),
  ...f(high, "what a good thing to meet you today!"),
];

d.weather = [
  ...f({ h: [14, 23] }, "there'll be fog on the river by morning, mark me."),
  ...f({ h: DAYLIGHT }, "a fine day for the boats."),
  ...f({ h: DAYLIGHT }, "a good sky, for once."),
  ...f({ h: DAYLIGHT }, "the river's the colour of slate."),
  ...f({ h: DAYLIGHT }, "the gulls have all come inland. I don't like it."),
  ...f({}, "wind from the north: there'll be ships in.", "you can't trust the sky over this river.", "my knee says it'll turn by Sunday.", "it can't make up its mind today.", "it's the damp that gets in your bones.", "I've seen worse, and I've seen better.", "when Lisbon's fine there's nowhere finer.", "there's salt on the air right up the Rua Augusta.", "the washing won't dry in this.", "it smells like rain, or else like fish."),
  ...f({ ...devout, h: DAYLIGHT }, "a clear sky, thanks be to God."),
  ...f({ ...devout, h: DAYLIGHT }, "Saint Peter's in a good humour today."),
  ...f(devout, "God sends the weather, and we take it.", "pray it holds for the feast day.", "the Lord has a mind to wash us by Sunday, it seems."),
  ...f(talky, "the barber's knee and mine never agree on the weather.", "I said to the baker: this wind will bring something.", "they say at Sintra they've had it worse. They always do.", "my mother could smell rain two days off, God rest her."),
  ...f(moan, "too hot or too cold, never anything between.", "it'll rain on my washing, you'll see.", "this wind goes straight through you.", "the dust! You can't breathe in this town.", "and they call this a good climate."),
  ...f({ ...blunt, h: DAYLIGHT }, "clear now. It won't last."),
  ...f({ ...blunt, season: COLD }, "cold on the water."),
  ...f(blunt, "wind's getting up.", "it'll rain.", "no ships in this."),
  ...f({ kind: "sailor", h: DAYLIGHT }, "I don't like that sky to the west."),
  ...f({ kind: "sailor" }, "the Tagus is kind today."),
  ...f({ kind: "fisherman" }, "the swell's up beyond the bar.", "no boat goes out in that, not if she's mine."),
  ...f({ role: "builder" }, "lime won't set in this damp.", "wind like this, you tie down the scaffold."),
  ...f({ kind: "maid", h: [6, 18] }, "two days to dry one sheet, and she wants it by tonight."),
  ...f({ ...LATE, h: [12, 22] }, "all last week the steamers hooted in the fog."),
  ...f(LATE, "the smoke of the steamers lies all along the river."),
  ...f({ ...LATE, ...blunt }, "soot, mostly. That's the river now."),
  ...f({ ...LATE, ...devout }, "God sends the fog, and the steamers add their smoke."),
  ...f({ ...LATE, ...talky }, "they've a machine at the Observatory that tells the weather."),
  ...f({ ...LATE, ...moan }, "the soot comes down on my clean washing now."),
  ...f(MID, "in a fog the trams run with their lamps lit."),
  ...f({ ...MID, ...blunt }, "there's rain coming, and the tram will be late."),
  ...f({ ...MID, ...devout, h: DAYLIGHT }, "a fine day, God be thanked, trams or no trams."),
  ...f({ ...MID, ...moan }, "last week I stood in the rain, and the tram went by full."),
  ...f({ from: 1925, to: 1960, ...talky, h: DAYLIGHT }, "the wireless promised sun. You tell it that."),
  ...f({ ...NOW, season: WARM }, "the summers are longer than they were."),
  ...f(NOW, "the forecast said otherwise."),
  ...f({ from: 1966, h: AWAKE }, "some mornings you can't see the bridge for the fog."),
  ...f({ ...NOW, ...blunt }, "the television said rain. It's wrong again."),
  ...f({ ...NOW, ...devout }, "nobody looks up at the sky any more, God forgive us."),
  ...f({ from: 2005, ...talky }, "my grandson has the weather on a little screen. Still gets wet."),
  ...f({ ...NOW, ...moan, season: COLD }, "no winter any more, and no summer you can stand."),
];

d.hunger = [
  ...f({ h: AWAKE }, "my children had bread and water for supper."),
  ...f({ to: 1900 }, "I could eat the mule and the cart."),
  ...f({ to: 1900 }, "if a ship doesn't come in soon, God help us."),
  ...f({}, "bread is so dear these days.", "there's been nothing in my belly since yesterday.", "the smell from that oven is a cruelty.", "soup again, and thinner than the last.", "I've forgotten what a sardine tastes like.", "half a loaf, and that was for the whole house.", "you can't work on an empty belly.", "I'd sell my shoes for a bowl of beans.", "the queue was longer than the bread.", "my stomach's making more noise than the works.", "when did you last eat your fill?", "nothing in the pot, and nothing in the purse."),
  ...f({ ...devout, to: 1834 }, "the friars gave me soup, God reward them."),
  ...f(devout, "give us this day our daily bread, I say, and I mean it.", "we fast enough, without Lent coming into it.", "Our Lord fed five thousand. I'd settle for us five.", "I offer it up. My stomach doesn't."),
  ...f({ ...talky, h: MORNING }, "I dreamed of a whole ham last night, I'll tell you all of it."),
  ...f(talky, "my neighbour's boy ate a raw onion and thanked God for it.", "my cousin says there's bread at Belém. There never is.", "you should have seen the table at my godson's wedding!"),
  ...f(moan, "they keep the good flour for those who've no need of it.", "the loaves get smaller and the price gets bigger.", "not a crust, and nobody cares.", "I queue half the day to go home with nothing.", "and they ask why we're thin."),
  ...f(blunt, "I'm hungry.", "no bread.", "got anything to eat?", "empty belly, short temper.", "nothing today."),
  ...f({ role: "porter", to: 1950 }, "I carry grain all day and go home hungry."),
  ...f({ kind: "beggar" }, "a crust, for the love of God?", "could you spare a bite?"),
  ...f({ kind: "friar", to: 1834 }, "the convent pot is empty before the line is."),
  ...f({ kind: "nun" }, "the poor are many, and the loaves are few."),
  ...f({ kind: "maid" }, "they eat upstairs, and I get to smell it."),
  ...f({ kind: "sailor", to: 1900 }, "ship's biscuit, weevils and all. I miss it now."),
];

d.hunger.push(...f(NOW, "the pension's gone by the twentieth, and then it's soup.", "I look at the price and put it back on the shelf."), ...f({ from: 1970 }, "there's a lemon in the fridge, and that's all."));

d.hunger.push(...f(MID, "the ration won't last the week.", "salt cod again, and little enough of it."));

d.fear = [
  ...f({ h: [5, 16] }, "the dogs were howling again before dawn."),
  ...f({ to: 1900 }, "every cart that rumbles past, I think it's the ground."),
  ...f({}, "my hands are still shaking.", "I can't sleep for fear it'll come again.", "did you feel it? The whole square moved.", "I'll not set foot on the quay today.", "I keep looking at the walls.", "I sleep with my shoes on now.", "I don't like the look of the river.", "the cups rattled on the shelf. I saw them.", "one more like that and the whole lot comes down.", "I always know the way out of a room now.", "keep clear of the cornices, that's all I say.", "I still wake up thinking the bed moved.", "you never quite trust the floor again."),
  ...f(WITNESS, "if it comes like fifty-five, the river will take us all.", "I was here in fifty-five. The river rose higher than the houses.", "my brother died in the Patriarchal when the roof came down.", "they say the shaking went on as long as a Credo."),
  ...f({ ...WITNESS, ...blunt }, "I saw fifty-five. I don't want to see it twice."),
  ...f({ from: 1790, to: 1890 }, "my grandmother never again slept under a stone vault."),
  ...f({ ...devout, h: [13, 23] }, "I've said my rosary twice since noon, and I'll say it again."),
  ...f(devout, "God's wrath isn't spent, I fear.", "Saint Francis Borgia, keep the ground still.", "I went to confession, in case.", "Lord, not again, not while my children are small."),
  ...f(talky, "the baker's wife says the well has gone cloudy. It's a sign.", "my aunt felt it through the bed, she told the whole street.", "they say there's a crack by the Carmo as wide as your arm.", "a man at the market had it from a sailor: there's worse coming."),
  ...f({ ...moan, h: AWAKE }, "I haven't had one whole night's sleep in years."),
  ...f({ ...moan, to: 1850 }, "of course they build it all back on the same sand."),
  ...f(moan, "nobody tells us anything until the walls are coming down.", "if it isn't hunger it's the ground.", "and who'd come and dig me out, I ask you?"),
  ...f(blunt, "I don't like it.", "it'll come again.", "I'm staying out of doors.", "stay away from that wall.", "I'm frightened. There."),
  ...f({ role: "builder", to: 1900 }, "I built that cage myself, and I still don't sleep under it."),
  ...f({ kind: "fisherman", to: 1815 }, "the sea drew back that day. If it draws back, you run."),
  ...f({ kind: "nun" }, "we pray for the city every hour."),
  ...f({ kind: "elder", to: 1830 }, "I've seen three kings and two earthquakes."),
  ...f({ kind: "elder", to: 1830 }, "the young ones laugh. They weren't there."),
  ...f({ role: "guard" }, "I'm not afraid of any man. The ground's another thing."),
];

d.fear.push(...f({ from: 1930 }, "every lorry that goes by, I think it's the ground."), ...f({ from: 1969 }, "I felt it in sixty-nine. I don't forget a thing like that."));

d.anger = [
  ...f({}, "I've had enough of these queues.", "they keep us waiting like dogs at that stall.", "someone ought to tell them how we live.", "I'll say it to their faces.", "one of these days I'll throw it all in the river.", "I've kept my mouth shut long enough.", "who do they think pays for it all?", "that's the last time they make a fool of me.", "they push in front as if we weren't here.", "don't talk to me. I'm in no mood.", "my blood's boiling, I tell you.", "you try keeping your temper in this city.", "I was here first, and everyone saw it.", "it's the lying I can't stand.", "I've a good mind to knock somebody down."),
  ...f(COUNT, "someone ought to tell the Count how we live."),
  ...f(MARQUIS, "someone ought to tell the Marquis how we live."),
  ...f(devout, "God forgive me, I could strike the man.", "I'll confess it on Saturday, but he's a scoundrel.", "the Lord sees who pushes in, I hope He's taking note.", "it's a sin, this anger. I know. I'm still angry."),
  ...f({ ...devout, to: 1834 }, "patience, says the friar. He doesn't queue."),
  ...f(talky, "and do you know what she said to me? In front of everyone!", "my cousin says I should let it go. My cousin's a fool.", "I'll tell you what happened, from the start, and you judge.", "and that isn't even the worst of it, wait till you hear."),
  ...f(moan, "it's always the same people who get served first.", "nobody ever listens to the likes of us.", "they raise the price and call it a kindness.", "I work like a mule, and for what?", "it's never their turn to wait, is it?"),
  ...f(blunt, "I'll break his nose.", "enough is enough.", "someone's going to pay.", "get out of my way.", "they're thieves, the lot of them."),
  ...f({ role: "porter" }, "they dock me for a split sack they split themselves."),
  ...f({ role: "builder" }, "three weeks' pay they owe me, and I built their wall."),
  ...f({ kind: "galego", to: 1900 }, "the fountain's dry, and they look at me as if I drank it."),
  ...f({ kind: "galego", to: 1900 }, "I've carried for this city all my life. Still the foreigner."),
  ...f({ kind: "maid" }, "she counts the spoons when I come in. Every time."),
  ...f({ kind: "beggar" }, "they step round me as if I were a puddle."),
  ...f({ kind: "varina" }, "that one felt six fish and bought none."),
];

d.tired = [
  ...f({ h: [9, 22], to: 1950 }, "I've carried stone since dawn."),
  ...f({ h: [16, 23] }, "I'll be asleep before the soup's hot."),
  ...f({}, "my back's broken in two.", "I could sleep standing, like a horse.", "my feet are not my own.", "I've not sat down since I got up.", "another day like this and they can bury me.", "my knees are older than I am.", "I'm too tired to be angry.", "the stairs get longer every year.", "one more hour. Just one more.", "I'd give a day's pay for a chair.", "my arms have gone to wood.", "I'm spent, and it's not over yet.", "if I sit down, I won't get up."),
  ...f(devout, "the Lord rested on the seventh day. I'm still waiting.", "I offer up my feet to the holy souls.", "God gives the burden, and the back, they say.", "I fell asleep at Mass, God forgive me.", "Saint Joseph knew what a day's work was."),
  ...f(talky, "I was telling the woman downstairs: I can't feel my legs.", "you'd not believe the day I've had, let me tell you.", "first the stairs, then the water, then the landlord's cousin…", "my own mother says I look ten years older. Her words!", "my mother worked till she was eighty, and told me so daily."),
  ...f({ ...moan, to: 1834 }, "they'd have us work on Sundays if the friars let them."),
  ...f({ ...moan, to: 1950 }, "they don't pay for this. They only pay for the carrying."),
  ...f(moan, "nobody ever asks if you're tired.", "I ache in places I didn't know I had.", "and tomorrow it's the same again."),
  ...f({ ...blunt, h: [15, 23] }, "enough for one day."),
  ...f({ ...blunt, h: [17, 6] }, "bed."),
  ...f(blunt, "I'm tired.", "my back's gone.", "I need to sit."),
  ...f({ role: "porter" }, "heavy sacks today, the lot of them."),
  ...f({ role: "builder", to: 1950 }, "lime in my eyes, stone on my shoulder."),
  ...f({ role: "shipwright", to: 1880 }, "an adze all day, and my hands won't open."),
  ...f({ role: "guard" }, "twelve hours on my feet, and nothing happened."),
  ...f({ kind: "maid", to: 1930 }, "two flights of stairs with this jug!"),
  ...f({ kind: "elder" }, "at my age the shade is all the work I want."),
  ...f({ kind: "varina", to: 1960 }, "a basket of fish on your head from the quay to Alfama. You try it."),
  ...f({ kind: "galego", to: 1900 }, "forty trips to the fountain, and the barrel doesn't get lighter."),
  ...f({ kind: "fisherman", h: [9, 22] }, "out all night, and sell it all day."),
  ...f({ kind: "friar", h: [5, 14] }, "matins at midnight. The body complains."),
  ...f({ kind: "nun" }, "the sick don't sleep, so nor do we."),
  ...f(low, "I'm tired in a way sleep won't mend."),
  ...f(high, "tired, but I've earned it…"),
];

d.tired.push(...f({ from: 1950 }, "two buses there and two back, and then the stairs."), ...f({ from: 1960 }, "I sit at a desk all day and I'm as tired as my father."));

d.tired.push(...f({ ...NOW, ...moan }, "forty years of it, and they send me off to wait for a form."));

d.work = [
  ...f({}, "there's always more to do than hands to do it.", "a day's work is a day's bread.", "it's going slowly, but it's going.", "you do it properly or you do it twice.", "they want it finished by Sunday. They always do.", "it's honest work, and that's all I'll say for it.", "I've done harder and been paid less.", "there's a knack to it, you know.", "I learned it from my father, God rest him.", "nobody thanks you, but it gets done.", "who has the tools? Somebody's walked off with them.", "give me a good pair of hands over a clever head.", "I'll be at this till they carry me out.", "if the weather holds, we'll be done.", "at least there's work. Think of it that way."),
  ...f(COUNT, "the Count wants it straight, so straight it will be."),
  ...f(MARQUIS, "the Marquis wants it straight, so straight it will be."),
  ...f(devout, "God willing, we finish by the feast.", "I say a prayer before I start. It can't hurt.", "with the Lord's help it'll stand a hundred years.", "I never start anything on a Friday."),
  ...f({ ...devout, to: 1834 }, "work is prayer, the friar says. He ought to try it."),
  ...f(talky, "you should see how they do it in Porto, my brother-in-law says.", "the foreman's wife told me, and she'd know: more work coming.", "there's a man down there who sings all day. You get used to it.", "I'll tell you how I learned this, it's a good story.", "the new lad? I could tell you things about the new lad."),
  ...f(moan, "the work gets more and the pay stays the same.", "they stand and watch, and then they tell you it's crooked.", "they never give you the time to do it well.", "good wages? I've heard of them."),
  ...f(blunt, "the work's the work.", "it pays.", "I don't talk about it. I do it.", "it'll hold."),
  ...f({ role: "porter", to: 1880 }, "two more ships and I'll buy a donkey."),
  ...f({ role: "porter", to: 1950 }, "a sack rides on your shoulder, or it rides you down."),
  ...f({ role: "builder" }, "another floor up by Sunday."),
  ...f({ role: "builder", to: 1900 }, "mind the cage, it's still green timber.", "this cage will stand when the walls don't."),
  ...f({ role: "shipwright" }, "a hull doesn't care how you feel. She wants it true."),
  ...f({ role: "shipwright", to: 1880 }, "good oak, this. She'll last.", "mind the adze, it bites.", "you hear the caulking mallets? That's a ship in the making."),
  ...f({ kind: "friar" }, "pray for the city, friend.", "I've three to bury and one to baptise."),
  ...f({ kind: "nun" }, "the sick ward is full again."),
  ...f({ kind: "nun", to: 1850 }, "the poor are many since the earthquake."),
  ...f({ role: "guard", h: MORNING }, "quiet morning, God be thanked."),
  ...f({ role: "guard" }, "move on, there's nothing here for you."),
  ...f({ kind: "sailor" }, "I've seen more ports than you've seen streets."),
  ...f({ kind: "sailor", to: 1880 }, "we sail for Brazil within the month.", "it's six weeks to Bahia, if the wind's kind."),
  ...f({ kind: "galego", to: 1900 }, "the water's sweeter at the fountain today.", "two vintens a barrel, not a real more.", "I came from Galicia with a barrel and my two legs."),
  ...f({ kind: "fisherman", h: AWAKE }, "mend nets all morning, sell fish all afternoon."),
  ...f({ kind: "fisherman" }, "the sardine's running well off Cascais."),
  ...f({ kind: "varina", to: 1960 }, "I've walked this basket up every hill in Lisbon."),
  ...f({ kind: "varina" }, "fresh sardines! Still jumping, my love."),
  ...f({ kind: "elder", to: 1830 }, "in my day the Paço stood right there."),
  ...f({ kind: "elder" }, "you're holding that all wrong. Give it here."),
  ...f({ kind: "beggar" }, "a coin, for the love of God?", "this corner's mine, ask anyone."),
  ...f({ kind: "maid", h: [5, 12], to: 1930 }, "the mistress wants water before noon."),
  ...f({ kind: "maid" }, "there's always one more thing, and it's always me."),
  ...f({ kind: "gentleman", to: 1950 }, "my ships are at sea, and my money with them."),
  ...f({ kind: "gentleman", to: 1850 }, "trade is trade, whoever's on the throne.", "they say the new houses will stand any tremor."),
  ...f({ kind: "lady", to: 1850 }, "have you seen the new arcades?"),
  ...f({ kind: "lady", to: 1900 }, "the streets are all dust since they started."),
  ...f({ ...LATE }, "there's a new shop by the Arsenal, all iron and steam."),
  ...f({ ...LATE, ...blunt }, "steam's taken half the work.", "the machine doesn't tire. I do."),
  ...f({ ...LATE, ...devout }, "God made the hand before the engine."),
  ...f({ ...LATE, ...talky }, "my boy's gone to the Arsenal, to the boilers. You should hear him!"),
  ...f({ ...LATE, ...moan }, "twelve hours at the boiler, and they call it progress."),
  ...f({ ...LATE, role: "porter" }, "they've rails on the quay now, and I'm dearer than a wagon."),
  ...f({ ...LATE, role: "builder" }, "iron beams now. You could hang the world on them."),
  ...f(MID, "they've a union now, and it's about time."),
  ...f({ ...MID, ...blunt }, "short shift this week. Short pay."),
  ...f({ ...MID, ...devout }, "I still bless myself before I go on shift."),
  ...f({ ...MID, ...talky }, "my foreman's brother went to France. You should see his letters!"),
  ...f({ ...MID, ...moan }, "they've brought in a clock to check you in and out."),
  ...f({ ...MID, role: "porter" }, "cranes on the quay now, and half of us let go."),
  ...f({ ...MID, role: "builder" }, "concrete. It goes up fast and tells you nothing."),
  ...f({ ...NOW, ...blunt, season: [0, 1, 2, 3, 4, 5] }, "contract's up in June. Then we'll see."),
  ...f({ ...NOW, ...devout }, "I light a candle for the job, and my boy laughs."),
  ...f({ ...NOW, ...talky }, "my daughter's in Paris, she runs an office there. Imagine!"),
  ...f({ ...NOW, ...moan }, "a whole life's work, and my pension won't buy my bread."),
  ...f({ from: 1975, role: "porter" }, "containers now, all of it. Nobody carries anything."),
  ...f({ from: 1990, role: "builder" }, "all of it for tourists. They want it old, and yesterday."),
  ...f(low, "I don't know why I bother.", "I used to take pride in this."),
  ...f(high, "it's going well, I'll say it, it's going well."),
];

d.proud = [
  ...f({ to: 1940 }, "did you see that ship go into the river?"),
  ...f({ to: 1940 }, "no city builds ships like ours."),
  ...f({ to: 1830 }, "Lisbon will be finer than before, you'll see."),
  ...f({ to: 1900 }, "we did that. People like you and me."),
  ...f({}, "look at that square. Just look at it.", "foreigners stop and stare at those streets.", "my grandchildren will walk under that.", "there's nothing like it, not in Paris, not in London."),
  ...f({ ...devout, to: 1850 }, "God knocked it down, and He let us put it up."),
  ...f(devout, "God has been good to this city, whatever they say."),
  ...f(talky, "a man came up from the Algarve and couldn't shut his mouth.", "I tell everyone who'll stand still: go and see the square.", "a Frenchman asked me the way and took his hat off to it."),
  ...f(moan, "fine streets, I grant you. Pity about the price of bread.", "it's handsome, and nobody will thank us for it."),
  ...f(blunt, "it stands. That's enough for me.", "good work, that."),
  ...f({ ...blunt, to: 1900 }, "we built it."),
  ...f({ role: "builder" }, "I laid that course myself. Go and try to shift it."),
  ...f({ role: "shipwright", to: 1940 }, "she went down the slip like a duck to water."),
  ...f({ role: "porter", to: 1950 }, "half of what's in that building came up on my back."),
  ...f({ kind: "sailor" }, "you won't see a prettier city from the water."),
  ...f({ kind: "elder", to: 1830 }, "I saw this all in ruins. Look at it now."),
  ...f({ kind: "gentleman", to: 1900 }, "there's not a straighter street in Europe."),
  ...f({ kind: "lady", to: 1900 }, "one can walk from the Rossio to the river now without shame."),
];

d.proud.push(...f({ from: 1900 }, "it's on the postcards, you know."), ...f({ from: 1950 }, "they come from all over the world to see this square.", "they photograph it all day, and they're right to."), ...f({ from: 1955 }, "two hundred years, and it still stands."), ...f({ from: 1850 }, "those old ones built it to last, you have to say."), ...f({ from: 1950, ...moan }, "fine for the tourists. Try living here."));

d.dear = [
  ...f({}, "{res} at that price! It's robbery.", "have you heard what they want for {res}?", "every time I ask, they want more for {res}.", "nobody I know can afford {res} any more.", "I asked the price of {res} and walked off.", "ask my purse about {res}, and it'll laugh.", "they've put up the price of {res} again.", "at this rate {res} will be for bishops only."),
  ...f(devout, "the price of {res}, God forgive whoever set it.", "I pray for the man who sells {res}, that he repents."),
  ...f(talky, "my neighbour paid a fortune for {res}, ask her.", "I said to the man: for {res}? Do I look like the Patriarch?"),
  ...f(moan, "up again, {res}, and my wage where it was.", "who asked them to raise the price of {res}? Not me."),
  ...f(blunt, "{res}: too dear.", "I'll do without {res}."),
  ...f({ kind: "gentleman" }, "the price of {res} will go higher. Buy now."),
  ...f({ kind: "lady" }, "I've told the maid: no {res} this month."),
  ...f({ kind: "maid" }, "she sends me for {res}, and blames me for the price."),
  ...f({ kind: "beggar" }, "{res}? I've only heard tell."),
  ...f({ role: "porter" }, "I carry {res} all day, and I couldn't buy a handful."),
];

d.edict = [
  ...f({}, "there's a new order up on the board.", "have you read what they've put up now?", "they've changed the rules again.", "another paper, another fee, you'll see.", "they say the new order touches us all.", "it's all in fine words, and I can't make head nor tail of it.", "by the time I understand one order, there's another.", "what does it mean for the likes of us, that's what I ask."),
  ...f({ to: 1850 }, "heard the crier? I missed half of it for the bells.", "the crier reads it out, and nobody's any the wiser."),
  ...f({ from: 1850, to: 1925 }, "it's all in the newspaper. Read it to me, will you?"),
  ...f({ from: 1925, to: 1957 }, "it was on the wireless, between the music."),
  ...f({ from: 1957 }, "it was on the television, with a man looking very grave."),
  ...f({ from: 2005 }, "my granddaughter showed me on her telephone. Already old news."),
  ...f(devout, "let us hope they asked God first.", "render unto Caesar, it says. It doesn't say how much."),
  ...f(talky, "wait, you haven't heard? Let me tell you what they've ordered.", "my brother-in-law knows a clerk, and he says there's more coming."),
  ...f(moan, "whatever it says, it'll cost us.", "they never put up an order to give you something."),
  ...f(blunt, "another order. And then?", "orders. Let's see who obeys."),
  ...f({ role: "guard" }, "I'm told to enforce it. Nobody's told me what it says."),
];

// The speaker's view of the governor shows in the mood asked for: high approves, low objects, the rest could go either way.
d.governor = [
  ...f({}, "those at the Paço know what they want, you have to grant it.", "they say nobody at the Paço sleeps.", "I'd not have his job, whoever he answers to.", "they rule from behind a desk. It's a long way from here.", "one hand gives, the other takes, and that's government.", "you never see him. You only see what he's ordered.", "everyone has an opinion on the Paço. Nobody asks mine.", "it's easy to govern a city from a window."),
  ...f({ ...COUNT, h: AWAKE }, "the Count works all night, they say. God help us when he wakes."),
  ...f(COUNT, "the Count of Oeiras will have us all in straight streets."),
  ...f(MARQUIS, "the Marquis will have us all in straight streets."),
  ...f({ ...high, to: 1850 }, "without him we'd still be living in tents among the ruins.", "bury the dead and feed the living, he said, and he did."),
  ...f({ ...low, to: 1850 }, "hard hand, that one. The nobles aren't the only ones to feel it.", "the Távoras went on the scaffold. Who's next?"),
  ...f(high, "whatever else, things get done now.", "I'll say it: they've done well by us this time.", "it's a firm hand, and we needed one."),
  ...f(low, "they don't know what a loaf costs.", "they'd tax the air if they could get a man to measure it.", "they've never queued for anything in their lives."),
  ...f(devout, "may God guide those who govern us. Somebody should.", "I pray for those at the Paço. They need it more than most."),
  ...f(talky, "I know a man whose brother copies letters at the Paço…"),
  ...f(moan, "whoever's up there, it's us who pay for it."),
  ...f(blunt, "they give orders. We carry them.", "I judge by the price of bread."),
  ...f({ kind: "gentleman" }, "strong government. I only wish it were cheaper."),
  ...f({ kind: "friar", to: 1850 }, "he has no love for the cloth, that one."),
  ...f({ kind: "elder" }, "I've seen them come and I've seen them go."),
  ...f(LATE, "the ministers fall, and the taxes stay."),
  ...f({ ...LATE, ...blunt }, "new ministers. Same bread."),
  ...f({ ...LATE, ...devout }, "they've taken the convents, God forgive them."),
  ...f({ ...LATE, ...talky }, "I read the whole debate in the paper, and I can tell you…"),
  ...f({ ...LATE, ...moan }, "elections! And who counts the votes, I'd like to know."),
  ...f(MID, "you'd do well to lower your voice about the government."),
  ...f({ ...MID, ...blunt }, "I keep my mouth shut. I've a family."),
  ...f({ ...MID, ...devout }, "I pray for this country. In a low voice."),
  ...f({ ...MID, ...talky }, "not here. Come round to mine and I'll tell you what I heard."),
  ...f({ from: 1911, to: 1960, ...moan }, "they count every escudo, and it's always ours."),
  ...f({ from: 1986 }, "it's Brussels decides it all now, they say."),
  ...f({ ...NOW, ...blunt }, "I vote. It changes nothing. I still vote."),
  ...f({ ...NOW, ...devout }, "may God enlighten them, for the polls won't."),
  ...f({ ...NOW, ...talky }, "my nephew knows a deputy's driver, and the things he hears!"),
  ...f({ ...NOW, ...moan }, "they raise my taxes and give themselves a pay rise."),
];

// The same for a work: high is for it, low against, the rest could go either way.
d.workView = [
  ...f({}, "they're talking of {work} again.", "what do you make of {work}?", "{work}, they say. We'll see.", "everyone's got an opinion on {work}.", "who'll be paying for {work}, that's what I'd ask.", "I heard the masons talking of {work}.", "I'll believe in {work} when I see the stones.", "they'd need a hundred hands for {work}."),
  ...f(high, "{work}: that's what this city needs!", "give us {work} and I'll carry the stone myself.", "I'd be proud to see {work} before I die."),
  ...f(low, "{work}? Waste of good money.", "bread first, and then {work}.", "{work}? Who asked for that?"),
  ...f(devout, "if God wills {work}, we'll have it.", "I'd sooner a new altar than {work}, but who asks me?"),
  ...f(talky, "they were all on about {work} at the market.", "I've an idea about {work}, nobody's thought of it."),
  ...f(moan, "{work}, and my roof still leaks.", "and who'll do the carrying for {work}? People like me."),
  ...f(blunt, "{work}. Could be worse.", "{work}? Maybe."),
  ...f({ role: "builder" }, "{work} would be work till I'm grey."),
  ...f({ kind: "gentleman" }, "{work} would be good for trade, I grant you."),
  ...f({ kind: "elder" }, "{work}! I won't live to see it."),
];

// Answers: they must fit whatever was just said, so they name nothing.
d.agree = [
  ...f({}, "true enough.", "so they say.", "you're not wrong.", "that's just how it is.", "I said the same only yesterday.", "you've said it.", "right you are.", "no doubt about it.", "that's the truth of it.", "I'd say the same.", "you took the words out of my mouth.", "there's no arguing with that.", "and don't I know it.", "I've thought so for a long while.", "well said."),
  ...f(devout, "heaven help us all.", "as God is my witness, that's so.", "God willing, you're right.", "that's the truth, by Our Lady.", "amen to that."),
  ...f(talky, "that's what I told the barber, those very words!", "exactly! And I'll tell you something else.", "yes, yes, and my godmother says the same.", "oh, how right you are, I've always said so."),
  ...f(moan, "of course you're right, and much good it does us.", "it's true, and nobody will do a thing.", "you're right. It'll get worse, too.", "if only you weren't right.", "it's always been that way, worse luck."),
  ...f(blunt, "yes.", "that's so.", "aye.", "right.", "true."),
  ...f({ kind: "friar" }, "you speak well, my friend."),
  ...f({ kind: "elder" }, "you've more sense than most your age."),
  ...f({ role: "guard" }, "can't say you're wrong."),
  ...f({ kind: "lady" }, "quite so. One does feel that."),
  ...f({ kind: "gentleman" }, "precisely my own view."),
];

d.disagree = [
  ...f({}, "I don't see it that way.", "that's not how I heard it.", "you've got that wrong.", "no, no, no.", "who's been telling you that?", "you'll never make me believe it.", "that's nonsense, and you know it.", "not in my experience.", "you're mistaken there.", "I can't go along with that.", "it's quite the other way about.", "come now. Think about it.", "you've been listening to the wrong people.", "not as I remember it.", "there you and I must part company."),
  ...f(devout, "God forgive you, that's not so.", "that's not what a Christian ought to say.", "by the holy Cross, you've got it backwards.", "I'll pray for you, because you're wrong."),
  ...f({ ...devout, to: 1834 }, "the friar would have something to say about that."),
  ...f(talky, "no, wait, wait, let me tell you how it really was.", "that's what the sacristan said, and he was wrong too.", "oh no. Oh no, no. Sit down, I'll explain.", "I could give you ten reasons, starting with my aunt."),
  ...f(moan, "that's what they want you to think.", "you're as bad as the rest of them.", "easy to say when it's not you.", "wrong, and it'll be people like me who pay for it.", "nobody ever thinks of the other side of it, do they?"),
  ...f(blunt, "no.", "wrong.", "rubbish.", "you're wrong.", "I don't think so."),
  ...f({ kind: "elder" }, "I was there, and you weren't."),
  ...f({ kind: "gentleman" }, "with respect, that's absurd."),
  ...f({ kind: "lady" }, "oh, I hardly think so."),
  ...f({ kind: "friar" }, "softly, friend. It isn't so."),
  ...f({ role: "guard" }, "I wouldn't go repeating that, if I were you."),
];

d.doubt = [
  ...f({}, "is that so?", "if you say so.", "who told you that?", "I'll believe it when I see it.", "perhaps. Perhaps not.", "that doesn't sound right to me.", "you heard that where?", "they say a lot of things.", "I wonder.", "I've heard that one before.", "it may be. It may be.", "we'll see about that.", "and you believe it?", "I'd want to hear that from someone else.", "maybe so, but I'd keep my purse shut."),
  ...f(devout, "God knows. I don't.", "only the Lord can say.", "may it be so, but I doubt it.", "I'll pray it's true, and keep my doubts.", "Saint Thomas wanted to see it too."),
  ...f(talky, "funny, because the barber told me just the opposite.", "really? Because at the fountain they were saying otherwise.", "wait, is this the same one who said the Carmo would fall?", "well, tell me all of it, and then I'll tell you what I think."),
  ...f(moan, "I've believed things before, and look where it got me.", "nobody tells the likes of us the truth.", "it's too good to be true, so it isn't.", "and pigs may fly.", "yes, and I'm the Queen of Spain."),
  ...f(blunt, "hm.", "really.", "doubt it.", "says who?", "maybe."),
  ...f({ kind: "elder" }, "I've heard that told four times, four ways."),
  ...f({ kind: "sailor" }, "that's a sailor's tale, and I should know."),
  ...f({ kind: "friar" }, "ask me again in a week, friend."),
  ...f({ kind: "gentleman" }, "I should want to see that in writing."),
];

d.console = [
  ...f({}, "it'll come right, you'll see.", "keep calm, these things mend.", "it'll look better tomorrow.", "you're not the only one, you know.", "come, it's not as bad as all that.", "sit down a moment. There.", "we've come through worse, you and I.", "don't take on so.", "it won't always be like this.", "there, there. It'll pass.", "you've your own people, remember.", "you'll get through this as you got through the rest.", "have a sip of this. It helps.", "you did what you could.", "tomorrow's another day."),
  ...f({ ...devout, h: [6, 20] }, "I'll say a rosary for you tonight."),
  ...f(devout, "God tightens the rope but doesn't strangle.", "the Lord won't send more than you can bear.", "Our Lady has seen worse, and she'll see you through.", "put it in God's hands."),
  ...f(talky, "the same thing happened to my godmother, and now look at her!", "you should hear what the cobbler went through, and he's fine.", "come and eat with us, and tell me all of it.", "out with it, then. A thing told is half mended.", "you remember when I had that trouble? It passed. It all does."),
  ...f(moan, "we're all in the same boat, and she leaks.", "at least you've your health. I haven't got that.", "cry if you like. It's free, it's the only thing that is.", "if it's any comfort, I'm worse off."),
  ...f(blunt, "nobody died of it.", "head up.", "it'll pass.", "come on. Up.", "here. Take my arm."),
  ...f({ kind: "friar" }, "come to the church, there's always a place."),
  ...f({ kind: "nun" }, "we'll remember you in our prayers, my child."),
  ...f({ role: "guard" }, "nothing's going to happen while I'm here."),
  ...f({ role: "builder", to: 1900 }, "the new houses are built for it, you know."),
  ...f({ kind: "varina" }, "come, my love, dry your eyes. Have a sardine."),
];

d.mock = [
  ...f({}, "listen to you! You should have been a preacher.", "oh, very wise. Did you think of that yourself?", "and I suppose you could do better.", "tell that to the sardines.", "you and the Pope, is it?", "next you'll tell me the river runs uphill.", "what a head you've got. Pity about what's in it.", "I'll have them carve that on your tombstone."),
  ...f(devout, "God loves a fool, so you've nothing to fear.", "by all means, and I'll be made a bishop."),
  ...f(talky, "wait till I tell them this one at the fountain!", "you've been talking to my cousin, I can tell."),
  ...f(moan, "oh, you know everything, you do.", "of course. And I'm a fool for listening."),
  ...f(blunt, "you're a clown.", "ha.", "very good."),
  ...f({ kind: "varina" }, "ah, my love, your mouth's bigger than my basket."),
  ...f({ kind: "elder" }, "when you've lived as long, come back and say that."),
  ...f({ kind: "gentleman" }, "how very droll."),
  ...f({ kind: "sailor" }, "you'd drown in a bucket, you would."),
];

d.deflect = [
  ...f({ h: DAYLIGHT }, "what do you think of those clouds?"),
  ...f({}, "let's not talk about that.", "have you eaten?", "how's your mother?", "and how are things at home?", "never mind that. Did you hear the bells?", "that's one way to see it. How's the leg?", "that's a new hat, isn't it?", "look at that fellow over there.", "what time do you make it?", "not that again.", "I've no head for that. How's your sister?", "enough of that. Is that bread I smell?", "another day for that. What's new with you?", "I wouldn't know. Did you see the river today?"),
  ...f(devout, "best leave that with God. Are you going to the feast?", "I don't meddle in such things. Will you be at Mass?", "let's talk of better things. How's your family?", "that's for the confessor. Did you see the procession?", "God knows, I don't. Have you been to São Roque lately?"),
  ...f(talky, "that reminds me, did I tell you about my aunt's goat?", "yes, yes, but have you heard about the baker's daughter?", "oh, speaking of that, you'll never guess who's getting married.", "funny you say that. My cousin's back from Brazil, you know."),
  ...f(moan, "don't start me on that. My feet are bad enough.", "what's it to me? I've my own troubles.", "I can't think about that now, with my back.", "that's nothing. Let me tell you about my landlord.", "and what of it? Nobody asks about me."),
  ...f(blunt, "not my business.", "leave it.", "another time.", "what's that to me?", "talk of something else."),
  ...f({ role: "guard" }, "I didn't hear that. Mind how you go."),
  ...f({ kind: "maid" }, "I couldn't say, I only work there."),
  ...f({ kind: "friar" }, "a question for wiser heads than mine."),
  ...f({ kind: "gentleman" }, "not in the street, if you please."),
  ...f({ kind: "lady" }, "one doesn't discuss such things. How's your mother?"),
];

d.cutShort = [
  ...f({}, "not now.", "I've no time for this.", "I've nothing to say to you.", "leave me be.", "go and bother someone else.", "I've heard enough.", "that's enough.", "some other day.", "not today, I said.", "we've finished.", "I'm busy.", "save your breath.", "keep walking.", "you know why I'm not talking to you.", "don't start."),
  ...f(devout, "God forgive you. I'm not ready to.", "go with God, and go now.", "I'll pray for you, from a distance.", "I've nothing to say that a Christian should say.", "the Lord gives me patience, but not for this."),
  ...f(talky, "I'll talk to anyone but you today.", "everyone knows what you did, so don't.", "another word and I tell them all at the fountain.", "for once in my life I've nothing to say."),
  ...f(moan, "as if I hadn't enough to put up with.", "you again. That's all I needed.", "can't a body have some peace?", "that's all I get, is it? Leave me alone.", "not you too. Not today."),
  ...f(blunt, "no.", "go away.", "enough.", "get on.", "out of my way."),
  ...f({ role: "guard" }, "move along."),
  ...f({ kind: "gentleman" }, "I don't believe we've anything to discuss."),
  ...f({ kind: "lady" }, "I don't know you today."),
  ...f({ kind: "maid" }, "I'm wanted upstairs."),
  ...f({ kind: "varina" }, "buy something or get out of my light."),
];

d.part = [
  ...f({}, "well, I'll be getting on.", "I must be off.", "look after yourself.", "my regards to your people.", "we'll talk again.", "I've kept you long enough.", "mind how you go.", "till the next time.", "I'd stay, but the work won't wait.", "go on, then. So must I.", "until tomorrow, if we live.", "I'll leave you to it.", "they'll be wondering where I am.", "I'd better go before I'm missed.", "that's me. Keep well."),
  ...f(devout, "God keep you.", "go with God.", "God willing, until tomorrow.", "Our Lady be with you.", "remember me in your prayers."),
  ...f(talky, "I'd better go, I could talk all day, you know me.", "oh, I must fly! Remind me to tell you about my aunt.", "one more thing, and then I'm gone. No, I'll tell you later.", "come by the house, we've hardly started."),
  ...f(moan, "back to it, then. There's no rest for us.", "I've no time, I never have.", "I'll go, nobody's going to do it for me.", "well, if I don't see you, I'll be dead.", "off I go, up those stairs again."),
  ...f(blunt, "right.", "off I go.", "until later.", "I'm going.", "mind yourself."),
  ...f({ kind: "friar" }, "peace be with you, go in peace."),
  ...f({ kind: "maid" }, "she'll have my hide if I'm late."),
  ...f({ role: "porter" }, "that ship won't unload itself."),
  ...f({ kind: "beggar" }, "God reward you, friend."),
  ...f({ kind: "gentleman" }, "your humble servant."),
  ...f({ kind: "lady" }, "do call on us, when the dust has settled."),
  ...f({ kind: "elder" }, "go on, go on. I'll just sit here."),
  ...f({ kind: "sailor" }, "tide won't wait, friend."),
];

d.apology = [
  ...f({}, "I spoke out of turn. I'm sorry.", "I was wrong, and I've come to say so.", "forgive me. I wasn't myself.", "I've thought about it, and the fault was mine.", "I should never have said it.", "I owe you an apology, and here it is.", "let's not have this between us. I'm sorry.", "I've not slept for thinking of it."),
  ...f(devout, "I confessed it, and now I'm telling you. Forgive me.", "for the love of God, forgive me."),
  ...f(talky, "I've been meaning to say, I've told everyone, I was wrong.", "the woman downstairs said go and say it, so: I'm sorry."),
  ...f(moan, "all right, I was wrong. As if I hadn't troubles enough.", "I'm sorry. I'm always the one who has to say it."),
  ...f(blunt, "I was wrong.", "sorry."),
  ...f({ kind: "gentleman" }, "I must beg your pardon. I forgot myself."),
  ...f({ kind: "lady" }, "I was unkind. I do regret it."),
  ...f({ kind: "friar" }, "I spoke in anger, and I repent of it."),
  ...f({ role: "guard" }, "I went too far. Let it rest."),
];

d.forgive = [
  ...f({}, "it's forgotten.", "let it go, then. We've both said enough.", "no harm done, in the end.", "we'll say no more about it.", "what's past is past.", "I'd have done the same in your place.", "give me your hand.", "life's too short to carry that about."),
  ...f(devout, "as we forgive those who trespass against us.", "God forgives, so who am I?"),
  ...f(talky, "oh, come here! I've told everybody I'd forgotten it already.", "it's nothing, it's nothing. Come and eat, and we'll talk."),
  ...f(moan, "all right. I've too many troubles to keep that one too.", "I forgive you. It's more than anyone does for me."),
  ...f(blunt, "forget it.", "all right."),
  ...f({ kind: "elder" }, "at my age you can't afford to keep enemies."),
  ...f({ kind: "friar" }, "you are forgiven, here and above."),
];

// Whoever is named here may be standing in front of the speaker, or may be long gone, and may be a man or a woman.
d.scarBad = [
  ...f({}, "I've not forgotten what {who} did.", "I know what {who} did, and so does God.", "what {who} did to me, I carry yet.", "I've a long memory, and {who} is in it.", "it isn't finished, between {who} and me.", "I still see it, that day with {who}.", "I'd have thought better of {who}, once.", "you may forgive {who}. I can't."),
  ...f(devout, "I pray to forgive {who}. It hasn't worked yet.", "God will judge {who}. I only remember."),
  ...f(talky, "I've told everyone what {who} did, and I'll tell you too.", "ask anyone in the street about {who} and me."),
  ...f(moan, "it would be {who}, wouldn't it? It's always someone.", "after all I've had to bear, and then {who}."),
  ...f(blunt, "{who}. I don't forget.", "{who} owes me."),
  ...f({ role: "guard" }, "{who}: I remember the face, and what went with it."),
  ...f({ kind: "beggar" }, "even {who} might have thrown a kind word."),
];

d.scarGood = [
  ...f({}, "I'll not forget what {who} did for me.", "there aren't many like {who}.", "I owe {who} more than I can say.", "when nobody else would, {who} did.", "I'd do anything for {who}, and that's the truth.", "a good soul, {who}.", "I think of it often, what {who} did.", "God was kind the day I met {who}."),
  ...f({ ...devout, h: AWAKE }, "I name {who} in my prayers every night."),
  ...f(devout, "God will reward {who}. I can't."),
  ...f(talky, "I tell everyone what {who} did, they must be sick of it.", "did I ever tell you about {who} and that day?"),
  ...f(moan, "nobody does a thing for you these days, except {who}.", "if it hadn't been for {who}, I don't know."),
  ...f(blunt, "{who} is all right.", "{who} stood by me."),
  ...f({ kind: "beggar" }, "{who} gave me bread when the rest looked away."),
  ...f({ kind: "elder" }, "{who} has more heart than most, I've seen enough to say."),
];

d["aim.peace"] = [
  ...f({}, "I must make it up with {who}.", "it's gone on too long, this business with {who}.", "I'd like to see {who} and clear the air.", "I miss talking to {who}, I'll own it.", "I said things to {who} I wish I hadn't.", "one of us has to go first, {who} or me.", "if you see {who}, say I asked.", "I'll go and find {who}, one of these days."),
  ...f(devout, "I can't go to the altar with this between {who} and me.", "God wants me reconciled with {who}, and so do I."),
  ...f(talky, "my godmother keeps on at me to make peace with {who}.", "I've been working out what I'd say to {who}."),
  ...f(moan, "it'll be me who has to go to {who}, of course."),
  ...f(blunt, "I'll talk to {who}. It's time.", "{who} and I need to settle this."),
];

d["aim.score"] = [
  ...f({}, "{who} will answer to me.", "I'll get even with {who}, you'll see.", "I've not finished with {who}.", "as you sow, so shall you reap, and {who} will learn it.", "one day {who} will need me, and then we'll see.", "I'm waiting for {who}, and I can wait a long time.", "{who} thinks I've forgotten. Let them think it.", "I'll have what I'm owed from {who}."),
  ...f(devout, "God forgive me what I mean to do about {who}.", "vengeance is the Lord's, but He may need a hand with {who}."),
  ...f(talky, "I'll tell the whole town about {who}, you wait.", "I'll have it out with {who} in the middle of the square."),
  ...f(moan, "{who} gets away with it, while people like me pay."),
  ...f(blunt, "{who} will pay.", "I'm going to find {who}."),
  ...f({ role: "guard" }, "{who} had better stay out of my way, uniform or no."),
];

d["aim.job"] = [
  ...f({}, "I need work. Anything at all.", "do you know of anyone who wants hands?", "I've good hands, and they're doing nothing.", "they say the works want men, or so I've heard.", "I'd carry anything, for a day's pay.", "I went to the yard, and they didn't even look up.", "I'm not proud. Tell me who needs a pair of hands.", "if you hear of anything, think of me."),
  ...f(devout, "Saint Joseph, send me a day's work.", "I've lit a candle for work, and I'm asking you too."),
  ...f(talky, "my cousin knows a foreman, and I've asked him twice.", "I've asked in every shop from here to the Rossio."),
  ...f(moan, "they always want somebody younger.", "no work, and the rent's the same."),
  ...f(blunt, "I need a day's work.", "any work going?"),
  ...f({ kind: "maid" }, "the house has no use for me now. Who wants a good maid?"),
];

d["aim.friend"] = [
  ...f({ h: [10, 22] }, "you're the first person I've talked to today."),
  ...f({ h: [10, 23] }, "is there a place where people gather, in the evenings?"),
  ...f({ h: [15, 23] }, "evenings are long when you're on your own."),
  ...f({}, "it's a long while since anyone asked how I am.", "I don't know a soul on this street, not really.", "it's hard, having nobody to sit with.", "I'd like someone to share a jug with, that's all.", "you wouldn't care to walk that way with me?"),
  ...f(devout, "I talk to Our Lady. She's the only one who listens.", "after Mass they all go off together, and I go home."),
  ...f(talky, "I talk to the walls, you know. The walls don't answer.", "I do go on, I know. But who else have I got to tell?"),
  ...f(moan, "nobody ever calls on me, not once.", "they've all got someone. It's not as if I'd bite."),
  ...f(blunt, "I could do with some company.", "I don't know many people here."),
];

d["aim.work"] = [
  ...f({}, "what this city needs is {work}, and I'll say so to anyone.", "I'd give a week's wage to see {work}.", "if we all spoke up, we'd have {work}.", "I keep telling them: {work}.", "I'm for {work}, myself.", "I'll vote for {work}, and so should you.", "give me a chance and I'd have them build {work}.", "you think about {work}. It's the only sensible thing."),
  ...f(devout, "I've made a promise to Saint Anthony for {work}."),
  ...f(devout, "pray with me for {work}."),
  ...f(talky, "I've got half the street talking of {work} already.", "let me tell you why it has to be {work}."),
  ...f(moan, "I've been asking for {work} for years, and who listens?"),
  ...f(blunt, "we need {work}.", "{work}. Nothing else will do."),
];

d["aim.house"] = [
  ...f({}, "I want a roof of my own, that's all I ask.", "I've my eye on a room near the arcades.", "three to a bed, and I want better.", "the rent's going up. I need to find something.", "one day I'll have a door with my own key.", "do you know of a room going?", "a room with a window. Is it so much to ask?", "I'm saving for a place, a little every week."),
  ...f(devout, "Saint Anthony finds lost things. He can find me a room."),
  ...f(devout, "God willing, a house of my own before I die."),
  ...f(talky, "the sacristan says there's a floor going, up by the Carmo.", "I'll tell you the house I want, and how I'd have the kitchen."),
  ...f(moan, "they build a whole city, and not a room for the likes of me.", "my room leaks, and they ask more for it each year."),
  ...f(blunt, "I need a room.", "I'm looking for a house."),
  ...f({ role: "builder" }, "I've built a hundred houses, and I don't live in one of them."),
];

d["aim.fear"] = [
  ...f({ h: [12, 24] }, "I'll not sleep another night on this low ground."),
  ...f({}, "I want to live up the hill, away from the river.", "I've to get away from these walls, I can't stand it.", "somewhere with no third floor. That's all I want.", "I'm thinking of my sister's house, out by Benfica.", "the higher ground, that's where you'll find me.", "I've looked at the river enough. I'm getting away.", "let me just get my people away from here."),
  ...f(devout, "I've made a vow, if I get out of the Baixa alive.", "I'm going where there's a church on rock."),
  ...f(talky, "my aunt lives up at Graça, and it never moved there. She says."),
  ...f({ ...talky, season: [2, 3, 4, 5, 6, 7, 8] }, "I told them all: I'll be out of here by Michaelmas."),
  ...f(moan, "they'll say I'm a coward. They can sleep here then."),
  ...f(blunt, "I'm moving uphill.", "I won't stay here."),
];

d["aim.leave"] = [
  ...f({ to: 1950 }, "I'll take the first ship that will have me."),
  ...f({ to: 1950 }, "I'm saving for the passage."),
  ...f({}, "there's nothing for me here any more.", "I've had enough of Lisbon, and Lisbon of me.", "they say a man can start again across the water.", "one of these days you'll look for me and I'll be gone.", "I've a cousin overseas. He says come.", "this city has had the best of me."),
  ...f({ to: 1950 }, "I'm for Brazil. It can't be worse."),
  ...f({ from: 1955 }, "I'm for France, like everyone else."),
  ...f(devout, "I've asked God if I should go, and I think He's said yes.", "I'll light one candle at São Roque and go."),
  ...f(talky, "I've told nobody but you, and the barber, and the baker.", "my cousin writes that the streets are paved with… well, paved."),
  ...f(moan, "I've given this city my back, and what did it give me?", "let them find someone else to starve."),
  ...f(blunt, "I'm leaving.", "I've had enough. I'm going."),
];

d["aim.leave"].push(...f({ from: 1955 }, "there's a place for me in a factory in Paris, they say."));

d.aimMet = [
  ...f({ h: AWAKE }, "I'll sleep tonight, I'll tell you."),
  ...f({}, "well! It's done at last.", "I never thought I'd see the day.", "I said I would, and I have.", "there. That's one thing off my mind.", "it took long enough, but there it is.", "I could sing, if I knew how.", "for once, it went the way I wanted."),
  ...f(devout, "thanks be to God, and to Saint Anthony.", "I'll keep my vow now. God heard me."),
  ...f(talky, "you'll never guess! Sit down, let me tell you the whole thing.", "I must go and tell them at the barber's."),
  ...f(moan, "at last. And after all that, it's nothing much.", "it's done, for what it's worth."),
  ...f(blunt, "done.", "that's that, then."),
];

d.aimFailed = [
  ...f({}, "it came to nothing, as I should have known.", "well, that's that. I tried.", "there's no use thinking about it now.", "I should have known better.", "all that for nothing.", "it wasn't to be.", "some things you just let go of.", "I don't want to talk about it."),
  ...f(devout, "God had other plans. I suppose He knows.", "not my will, but Thine, I keep telling myself."),
  ...f(talky, "I'll tell you where it went wrong, it's quite a tale.", "my godmother said so from the start, and she's said so since."),
  ...f(moan, "it's always the way. Nothing ever comes to people like me.", "why do I even try?"),
  ...f(blunt, "it failed.", "no good."),
];

// Said to nobody: someone alone, thinking aloud, and not in an emergency.
d.mutter = [
  ...f({ h: [14, 20] }, "they'll be wanting supper."),
  ...f({}, "now what did I come out for?", "where did I leave that?", "one more day, one more day…", "I should have said something.", "what would my mother have said…", "I ought to get those shoes mended.", "if only it would stop, just for an hour…", "that wall's not straight, you know.", "I'd swear that man looked at me.", "how many was it? Three? Four?", "I wonder if it's too late.", "well, well, well…", "not that anybody asked me…", "who'd have thought it…"),
  ...f(devout, "Lord have mercy on us.", "Holy Mary, Mother of God…", "pray for us sinners, now and at the hour…", "Saint Anthony, what have I done with it?", "Hail Mary, full of grace…"),
  ...f(talky, "and I should have told her, I should have said to her…", "I must remember to tell them at the fountain.", "wait till they hear about this at the barber's.", "there was something I wanted to tell someone…"),
  ...f(moan, "as if I hadn't enough to do.", "my poor feet…", "not one word of thanks, not one.", "it never ends, it never ends…", "and it'll be me who's blamed."),
  ...f({ ...blunt, season: COLD }, "cold."),
  ...f(blunt, "right.", "hm.", "get on with it.", "enough of that."),
  ...f(low, "not again, not again…", "is it still shaking, or is it me?", "keep away from the walls…", "my God, the river…", "what's the use?", "I'm so tired of it all."),
  ...f(high, "there's a fine thing, now.", "la, la, la…", "not such a bad day, all told."),
  ...f({ role: "porter" }, "one more sack, one more sack…"),
  ...f({ role: "builder" }, "two parts lime, one part sand… or was it…"),
  ...f({ role: "shipwright" }, "that plank's a thumb short. I said it was."),
  ...f({ role: "guard" }, "four hours to go. Four hours."),
  ...f({ kind: "friar" }, "Pater noster, qui es in caelis…"),
  ...f({ kind: "nun" }, "the linen, the sick, then vespers…"),
  ...f({ kind: "sailor" }, "I should've stayed at sea."),
  ...f({ kind: "galego", to: 1900 }, "Galicia, Galicia… green as you like…"),
  ...f({ kind: "fisherman" }, "the wind's wrong for tomorrow."),
  ...f({ kind: "elder" }, "I knew a man lived there. What was his name…"),
  ...f({ kind: "beggar" }, "a few coppers short of a loaf, and a whole day gone…"),
  ...f({ kind: "maid" }, "water, the fire, her shoes, the water again…"),
  ...f({ kind: "gentleman" }, "at six per cent, that makes… no."),
  ...f({ kind: "lady" }, "really, the state of this hem."),
  ...f({ kind: "varina" }, "six sold, and it's still a full basket."),
];

d.invite = [
  ...f({}, "come and see what's doing round {place}.", "walk with me as far as {place}, will you?", "there's something to see round {place}. Come on.", "I'm off to {place}. Coming?", "everybody's going down to {place}.", "come along to {place}, it'll do you good.", "you've not been to {place}? Come with me, then.", "let's go and look at {place}, you and I."),
  ...f(devout, "come to {place}, and we'll stop to pray on the way.", "if God gives us time, let's walk to {place}."),
  ...f(talky, "come on, come to {place}, and I'll tell you all of it as we go.", "I said I'd bring someone to {place}, and you're someone."),
  ...f(moan, "come to {place}, there's nothing better to do in this town.", "I suppose you won't want to walk to {place} with me."),
  ...f(blunt, "{place}. You coming?", "come to {place}."),
  ...f({ kind: "gentleman" }, "do accompany me to {place}. It's worth a look."),
  ...f({ kind: "lady" }, "you must come and see {place} with me."),
];

d.inviteYes = [
  ...f({}, "why not? Lead the way.", "gladly. I could do with the walk.", "all right, just this once.", "wait till I get my hat.", "go on, then. You've talked me into it.", "I was going that way myself.", "the work can wait an hour.", "I was hoping you'd say so."),
  ...f(devout, "with God's leave, I will.", "gladly, and we'll say a prayer on the way."),
  ...f(talky, "oh yes! And you can tell me about your sister as we go.", "yes, yes, I've so much to tell you anyway."),
  ...f(moan, "if my feet will take me there.", "all right. It can't be worse than staying here."),
  ...f(blunt, "right.", "let's go."),
];

d.inviteNo = [
  ...f({}, "I can't. Not today.", "another time, I've too much to do.", "I'd like to, but they're waiting for me.", "not with my feet.", "you go. Tell me about it after.", "I've seen it, thank you.", "I daren't. I'm late as it is.", "ask me on Sunday."),
  ...f(devout, "I've promised to be at the church.", "not today. I've prayers to say."),
  ...f(talky, "oh, I'd love to, but I've promised my aunt, and the sacristan…", "I can't, and I'll tell you why, it's a long story."),
  ...f(moan, "and who'd do my work for me, then?", "go and see that? I've troubles enough."),
  ...f(blunt, "no.", "I can't."),
  ...f({ role: "guard" }, "I'm on duty."),
];

d.habit = [
  ...f({}, "I come by {place} most days at this hour.", "I always walk round by {place}, I don't know why.", "you'll always find me round {place}, about now.", "I can't pass a day without seeing {place}.", "{place} at this hour, that's the one good thing in my day.", "my feet take me to {place} without my asking.", "I've been coming to {place} for years.", "I go round {place} as you'd look in on an old friend."),
  ...f(devout, "I stop by {place} and say a Hail Mary, every day.", "after prayers it's always {place} for me."),
  ...f(talky, "I meet everyone round {place}, it's where you hear things.", "you ask anyone round {place}, they all know me."),
  ...f(moan, "it's {place} again, there's nothing else in this town.", "all I've got is my walk to {place}, and my feet are going."),
  ...f(blunt, "I go by {place}. Every day.", "{place}. Always."),
  ...f({ kind: "elder" }, "I sit and watch {place} every day, and they get it all wrong."),
];

// Ways in and out of a sentence. Each belongs to a voice, and goes only where it makes sense of what it joins:
// a close of thanks never follows a grievance, and a close that carries a mood waits for a speaker in that mood.
const give = (intents, part, byVoice, mood) => {
  for (const intent of intents) for (const [voice, ts] of Object.entries(byVoice)) for (const t of ts) d[intent].push({ t, part, voice, ...(mood ? { mood } : {}) });
};
const FEELING = ["hunger", "fear", "tired"];
const OPINION = ["anger", "work", "weather", "edict", "governor", "workView", "proud", "dear"];
const HEARSAY = ["fear", "anger", "edict", "governor", "workView"];
const GRIEVANCE = ["hunger", "anger", "tired", "dear"]; // (a fright is no grievance: "always the same" does not follow a brother dead)
const VIEWS = ["edict", "governor", "workView"];
give(FEELING, "open", { devout: ["by Our Lady,", "Lord help me,"], talkative: ["you know,", "I'll say this,"], complaining: ["ah,", "what's more,", "on top of it all,"], blunt: ["look,", "in truth,", "well,"] });
give(OPINION, "open", { devout: ["by Our Lady,", "as God sees me,"], talkative: ["you know,", "I'll say this,", "as I always say,"], complaining: ["ah,", "if you ask me,", "for my part,"], blunt: ["look,", "in truth,", "well,", "mind you,"] });
give(HEARSAY, "open", { talkative: ["between ourselves,", "hear this,"] });
give(["anger"], "open", { devout: ["God forgive me,"], complaining: ["on top of it all,"] });
give(["agree", "disagree"], "open", { devout: ["by Our Lady,"], complaining: ["ah,"], blunt: ["well,"] });
give(["doubt"], "open", { devout: ["Lord knows,"], complaining: ["ah,"], blunt: ["well,"] });
give(GRIEVANCE, "close", { devout: ["God help us.", "Lord have mercy.", "Our Lady keep us."], talkative: ["You know how it is.", "I've told them all."], complaining: ["And nobody cares.", "Always the same.", "Who listens?"], blunt: ["That's all.", "Say what you like."] });
give(["fear"], "close", { devout: ["God help us.", "Lord have mercy.", "Our Lady keep us."] });
give(["weather"], "close", { devout: ["As God wills.", "It's in God's hands."], talkative: ["Ask the boatmen.", "As they say."], complaining: ["Not that it matters.", "Who asks me?"], blunt: ["There it is.", "That's all."] });
give(["work"], "close", { devout: ["As God wills.", "God sees it all."], talkative: ["You know how it is.", "Ask anyone."], complaining: ["Not that anyone thanks you.", "Not that it matters."], blunt: ["That's all.", "There it is."] });
give(["proud"], "close", { devout: ["Thanks be to God.", "Praised be God."], talkative: ["Ask anyone.", "Go and see."], complaining: ["While it lasts.", "Not that anyone thanks you."], blunt: ["There it is.", "I'll say that."] });
give(VIEWS, "close", { devout: ["God knows.", "God sees it all."], talkative: ["Not a word, mind.", "That's what they say."], complaining: ["Not that it matters.", "Who asks me?"], blunt: ["That's all.", "There it is."] });
give(["work", ...VIEWS], "close", { devout: ["Thanks be to God.", "Praised be God."], talkative: ["Ask anyone.", "I've said so all along."], complaining: ["While it lasts.", "For now."], blunt: ["I'll say that.", "There it is."] }, "high");
give(["work", ...VIEWS], "close", { devout: ["God help us.", "Lord have mercy."], talkative: ["You know how it is.", "Not a word, mind."], complaining: ["Always the same.", "And nobody cares."], blunt: ["Say what you like.", "That's all."] }, "low");
give(["greet"], "close", { devout: ["God keep you."] });
give(["part"], "close", { devout: ["Peace be with you."] });
d.mock.push({ t: "ha,", part: "open" });

// Answers about the thing said: what a person says back to news, by what they knew of it, and to a subject, naming it.
// Some are lines already said elsewhere: an answer may well be what anyone would say of it.
d["reply.newsNew"] = [
  ...f({}, "you don't say.", "I didn't know that.", "well, now I know.", "that's news to me.", "I hadn't heard.", "is that so?", "I wonder.", "we'll see about that."),
  ...f(devout, "God knows. I don't.", "only the Lord can say."),
  ...f(talky, "well, tell me all of it, and then I'll tell you what I think.", "wait till I tell them this one at the fountain!"),
  ...f(moan, "nobody tells the likes of us the truth.", "I've believed things before, and look where it got me."),
  ...f(blunt, "really.", "hm."),
];
d["reply.newsKnown"] = [
  ...f({}, "so I heard.", "I know, I was told.", "so everyone's saying.", "that's old news.", "that's the third time I've been told.", "so they say.", "I've heard that one before.", "you've said it."),
  ...f(devout, "heaven help us all.", "amen to that."),
  ...f(talky, "that's just what I told the barber!", "yes, yes, and my godmother says the same."),
  ...f(moan, "and don't I know it.", "it's always been that way, worse luck."),
  ...f(blunt, "aye.", "right.", "true."),
];
d["reply.newsAgainst"] = [
  ...f({}, "that's not what I was told.", "I heard the very opposite.", "somebody's told you wrong.", "I had it otherwise, and from a good source.", "that was so, perhaps, but not now.", "that's not how I heard it.", "you're mistaken there.", "you've been listening to the wrong people."),
  ...f(devout, "may it be so, but I doubt it.", "I'll pray it's true, and keep my doubts.", "only the Lord can say."),
  ...f(talky, "funny, because the barber told me just the opposite.", "that's what the sacristan said, and he was wrong too."),
  ...f(moan, "nobody tells the likes of us the truth.", "that's what they want you to think."),
  ...f(blunt, "wrong.", "says who?", "who told you that?"),
];
d["reply.hunger"] = [
  ...f({}, "nobody's eating well this week.", "it's thin at everyone's table.", "an empty belly hears no reason.", "there's soup at the church door, if you're not proud.", "you've gone thin, I can see it.", "I've half a loaf at home, if it comes to that.", "we're all counting crusts.", "nothing in the pot, and nothing in the purse."),
  ...f(devout, "God will send bread, and you'll eat it yet.", "we fast enough, without Lent coming into it."),
  ...f(talky, "come and eat with us, and tell me all of it.", "my cousin says there's bread at Belém. There never is."),
  ...f(moan, "hungry? Join the queue.", "the loaves get smaller and the price gets bigger.", "and they ask why we're thin."),
  ...f(blunt, "eat something, then.", "empty belly, short temper.", "nothing today."),
];
d["reply.fear"] = [
  ...f({}, "these walls have stood a long while.", "it was a small one, no more.", "the ground's quiet now. Feel it.", "nobody was hurt, they say.", "keep to the open square and you've nothing to fear.", "it frightens me as well, I won't lie.", "stay out here with me till it's quiet.", "it's passed. Get your breath."),
  ...f(devout, "Our Lady kept us last time, and she will now.", "put it in God's hands.", "the Lord won't send more than you can bear."),
  ...f(talky, "I felt it too! My cup walked off the table.", "my aunt felt it through the bed, she told the whole street."),
  ...f(moan, "if it falls, it falls. We'll not hear it.", "if it isn't hunger it's the ground."),
  ...f(blunt, "it's stopped. Breathe.", "head up.", "here. Take my arm."),
];
d["reply.anger"] = [
  ...f({}, "you've a right to be angry.", "I'd have told them the same.", "easy, or you'll be the one they take away.", "shouting won't mend it, but I'd shout too.", "they've done the same to all of us.", "don't let them see you boil.", "cool your head before you go back there.", "don't take on so."),
  ...f(devout, "God sees who wrongs you. Leave them to Him.", "put it in God's hands."),
  ...f(talky, "wait till you hear what they did to my cousin.", "my cousin says I should let it go. My cousin's a fool."),
  ...f(moan, "and they'll do it again, you'll see.", "it's never their turn to wait, is it?", "nobody ever listens to the likes of us."),
  ...f(blunt, "leave it.", "they're thieves, the lot of them.", "enough is enough."),
];
d["reply.tired"] = [
  ...f({}, "you look it.", "sit a while, the work won't run away.", "go home, then, while you've legs.", "nobody's slept well this week.", "we're none of us as young as we were.", "rest a bit, you've earned that much.", "you've done enough for one day.", "sit down a moment. There."),
  ...f(devout, "the Lord rested too, and nobody called Him idle.", "God gives the burden, and the back, they say."),
  ...f(talky, "my brother-in-law was just the same, till he sat down.", "I was telling the woman downstairs: I can't feel my legs."),
  ...f(moan, "tired? Wait till you're my age.", "I ache in places I didn't know I had.", "and tomorrow it's the same again."),
  ...f(blunt, "it'll pass.", "head up.", "come on. Up."),
];
d["reply.work"] = [
  ...f({}, "and how far along is it?", "is it going well, at least?", "it's honest work, whatever they pay.", "they've you working hard, I see.", "I've seen how you lot go at it.", "and who's paying for all that?", "there's plenty of it, at least.", "there's always more to do than hands to do it."),
  ...f(devout, "God bless the work of your hands.", "with the Lord's help it'll stand a hundred years."),
  ...f(talky, "my cousin did that for years, he'd tell you a thing or two.", "there's a man down there who sings all day. You get used to it."),
  ...f(moan, "and they'll thank you with nothing, as ever.", "the work gets more and the pay stays the same.", "good wages? I've heard of them."),
  ...f(blunt, "a day's work is a day's bread.", "it pays.", "the work's the work."),
];
d["reply.weather"] = [
  ...f({}, "it'll turn, it always does.", "I've seen worse, this time of year.", "better this than last year's.", "good for the washing, at least.", "the boatmen won't complain.", "my knee told me as much.", "nobody can do a thing about it.", "it suits me well enough."),
  ...f(devout, "it's as God sends it.", "God sends the weather, and we take it."),
  ...f(talky, "that's just what the boatmen were saying!", "the barber's knee and mine never agree on the weather."),
  ...f(moan, "and they call this a good climate.", "this wind goes straight through you.", "too hot or too cold, never anything between."),
  ...f(blunt, "aye.", "it'll rain.", "wind's getting up."),
];
d["reply.dear"] = [
  ...f({}, "I know what they're asking for {res}.", "{res}! Don't speak of it.", "and they say the warehouses are full.", "who can pay that?", "I came home without any myself.", "I've stopped asking the price.", "it's the same at every stall.", "nobody I know can afford {res} any more."),
  ...f(devout, "God forgive those who set that price.", "I pray for the man who sells {res}, that he repents."),
  ...f(talky, "my neighbour said the very same, only worse.", "I said to the man: for {res}? Do I look like the Patriarch?"),
  ...f(moan, "and it'll be dearer by Sunday.", "up again, {res}, and my wage where it was."),
  ...f(blunt, "{res}: too dear.", "I'll do without {res}."),
];
d["reply.edict"] = [
  ...f({}, "what does it say, then?", "and what's it to us?", "I saw them putting it up.", "nobody I know has read it.", "it'll be forgotten in a month.", "they'll want money for it, you'll see.", "another one? They never stop.", "they've changed the rules again."),
  ...f(devout, "let's hope it's for the good of the poor.", "let us hope they asked God first."),
  ...f(talky, "my brother-in-law could tell you what it really means.", "my brother-in-law knows a clerk, and he says there's more coming."),
  ...f(moan, "whatever it says, it'll cost us.", "they never put up an order to give you something."),
  ...f(blunt, "I don't read them.", "orders. Let's see who obeys."),
];
d["reply.proud"] = [
  ...f({}, "it's a fine thing, I grant you.", "you've reason to be proud.", "my father would have liked to see it.", "it's come a long way, I'll give you that.", "and to think how it looked before.", "there's nothing like it, not in Paris, not in London.", "foreigners stop and stare at those streets."),
  ...f({ to: 1900 }, "we did that, the likes of us."),
  ...f({ from: 1900 }, "my grandchildren will walk under that."),
  ...f(devout, "God has been good to this city, whatever they say."),
  ...f(talky, "wait till my cousin from Porto sees it.", "I tell everyone who'll stand still: go and see the square."),
  ...f(moan, "handsome, and who lives in it?", "fine streets, I grant you. Pity about the price of bread."),
  ...f(blunt, "it'll do.", "good work, that.", "it stands. That's enough for me."),
];

export default d;
