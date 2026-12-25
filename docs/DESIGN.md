# 🎨 Game design

A Tamagotchi for a girl in the top classes of primary school, at a school in Ireland. Her family is from Ukraine
and lived in Thailand before Ireland. The pet is **Lucky**, a ginger lop-eared bunny: he is
drawn after her own bunny, Lucky. Sometimes **Tali**, the family's real chihuahua (tiny, white with black spots), and
the **riddle frog** come to visit. Lucky and Tali are boys.

She is not little any more, so the game is pitched a little older: harder games with records to beat, a cheekier
Lucky, the English she hears in the schoolyard, and the holidays of her own family.

## Principles

| Principle | How |
|---|---|
| Nothing irreversible | Lucky never gets ill or dies; stats never drop below 15% |
| No guilt | After a break he says "I missed you!"; no streaks to lose |
| Watching is free, binging isn't | Just looking at Lucky costs nothing; only active play counts |
| Breaks | The phone's own limits (Screen Time) decide how long she plays; the game closes nothing. After 25 minutes of active play Lucky suggests a break in a word ("let's look out of the window"), and she may go on. At night (22:00–07:00) he sleeps; she can wake him gently, he is sleepy, stays while she is there and lies down again when she has gone. Tired or hungry, he won't start a game and shows his nest or his food instead. What keeps the pace is the hearts: they are capped per day, so playing longer gives more to do, not faster growth. **Strict breaks** (a switch in the parents' area, off by default) bring the old rules back: a rest after a set time, a daily limit, rounds of games, no waking at night. A save whose parent had made the limits tighter keeps them on |
| Life off the screen | Ninja missions and caring for a real bunny happen in the real world |
| A clear finish line | "Today's plan": four small jobs (care for Lucky in two different ways, grant his wish, the ninja mission, a comic), then a celebration and "go and play outside" |
| No manipulation | No ads, purchases, push notifications, online features or data collection |

## Language

The UI and Lucky's speech are **always English**. A small Russian translation is shown under every line
and is spoken only when that small 🔊 line is tapped; a tap on the English line says the English again. Nothing is
ever said in Russian by itself, and no game asks her to read or tap the Russian. British/Irish English (colour, favourite, "Grand!"),
with occasional Irish (Gaeilge) bonus words.

She has been at English-speaking schools for years, so there are no lessons and no tests: the English is in
Lucky's comics (below), the way people talk in Ireland ("I'm scarlet.", "What's the story?", "Go on, so."), where a
phrase is chosen for what it does to the story, not for being right.
The riddle frog has harder riddles too.

Ukrainian comes with the family's holidays: on her birthday and on Ukrainian Independence Day Lucky also says the
greeting in Ukrainian, in a Ukrainian voice (what it means is shown in brackets). At Songkran he tells her a few Thai
words in his usual voice.

## The picture and the room in it

- **The world fills the screen**, twice as wide as it; dragging it turns the camera and it comes back to Lucky by
  itself. Everything on top of it is small: the level, four rings for what he needs, one menu, the bar at the bottom.
- **One thing at a time, each in its own place**: words stand over the head of the one who speaks, never on a face;
  Tali has his own place beside Lucky and goes about in the depth of the picture, not in front of him.
- **Everything is of one world**: Lucky, Tali, the worlds, decorations, holiday things, food and icons are rendered with
  the same light. Lucky moves by springs, not by a timeline, so he never repeats himself exactly.

## Lucky's mind

He is not a list of lines, he wants things (`js/mind.js`). Every few quiet seconds he picks a wish from what he needs, the hour
and the season, what is around him and what he hasn't done for a while. **His body says it first** (his bowl, an itch,
the glass, a snowflake), then his words; the thing he shows can be answered with one tap.

- **She can call him and play when she likes**: a tap on the ground, the ball. These aren't counted. The ball goes where she
  aims (a swinging arrow shows it, a tap throws it to one side and then the other, a tap on the ground throws it there),
  it may bounce or roll over him, and he brings it back to a different place each time; with Tali they pass it.
- **What he asks is shown**: today's wish is a thought over his head; a sign of a rabbit's body she doesn't know yet is a
  "?" she can tap to guess.
- **Memory only grows**: what she feeds him, when she comes, what they did yesterday. His tastes come from the day his
  game began, so every Lucky is different, and she finds them out by trying.
- **What I know about Lucky** is the reward for watching him: 8 pages about him, 11 signals of a rabbit's body (true of a
  real one too), 10 stories, and their photos.
- **Stories of the day** (`js/stories.js`): up to four a day, at least 12 minutes apart, each solved with a gesture of its own (rub, pull slowly,
  look round, keep still, stroke). Nothing can go wrong; if she doesn't join in, it ends quietly and comes another day.
- No new bars, no extra hearts beyond the day's limits, nothing gets worse when she is away.

### When things happen

Everybody has something to say: Lucky, Tali, the frog, the presents, the day's stories. If each of them follows only its own clock, they all
come at once, most of all when she opens the game. So one director (`js/pace.js`) decides who may begin:

- **First she looks round.** After the hello nothing is said for the first minute unless he really needs something (hungry,
  mucky, tired); an event that wants her (Tali, a story, a question, the frog) comes after a minute at the earliest.
- **One event, then a pause**: about two minutes from the end of one to the next. A story she has only seen, without
  touching it, isn't spent: it comes again.
- **Her turn comes first**: after she touches something nobody talks into it. An event that has waited long needs only
  a short breath in her play, so Tali comes even to a child who never stops tapping.
- **Windows wait for a quiet moment.** A level reached just now opens its window when nothing else is on and she has let go
  of him (`plain()` in main.js). Whatever has come while she was busy or away (a level, a full collection, a holiday's
  present) waits in one present by Lucky with a number on it, and she opens it when she likes.
- **Small notices** (a badge, a page in the book) come one at a time, and several together become one.

### Every care has a point she can see

| | What she does | What it is for |
|---|---|---|
| **Bath** | soap him until the foam grows, rinse it off with the shower, then dry him with the hairdryer: his ears flap in the wind | the mud, the foam and the drops show where she still has to go; dry, he puffs up into a ball of fluff, shakes, and the brush is offered. A half-washed bunny isn't rewarded. Once he says what is true: real rabbits get no baths and no hairdryers |
| **Brush** | stroke downwards, the way the fur grows | five dots fill up; the wrong way he says so |
| **Nest** | it is **his bed**: what she puts in stays, he sleeps in it at night, naps in it and it stands in his world | what is in it brings his dreams (💭 marks a thing with a dream she hasn't seen), and he has a favourite bedding to find out. She strokes him slowly and he falls asleep; quick strokes tickle |
| **Check-up** | listens, looks, weighs: a ring shows where | a real fact at each step |
| **Show** | she chooses the tricks and their order | he performs, she claps by tapping |
| **Food** | gives it from her hand | what he loves goes into the book |

## Mood

Four tiers derived from the stats (food, joy, clean, energy):

| Tier | When | Behaviour |
|---|---|---|
| 😢 low | any stat < 30% | quiet lines, sometimes sulks ("Wash me first!"), won't play games when very hungry |
| 🙂 ok | average < 62% | calm lines |
| 😊 happy | average ≥ 62% | cheerful lines |
| 🤩 max | food, joy, clean ≥ 78%, energy ≥ 45% | thrilled lines, binkies on his own |

Decay rates were tuned with a week-long simulation: with caring play Lucky is sad ~10% of the time
(mostly before feeding), happy ~70%, thrilled ~18%. Line choice is not rigid: 70% about unmet needs,
then mood-based lines and general topics, and 3% rare lines. Reactions to actions depend on the mood
(feeding a hungry bunny, washing a mucky one, game results, Tali's arrival).

## Talking

- **One thing at a time on the screen.** A window (a level-up, a present, a sticker) never opens over a game or a
  mission, it waits until that is over; a hint never sits on top of a window; a chat with lines (Tali's joke, a saying,
  a tongue twister) waits while a sheet or a window covers the scene; nothing automatic (chatter, a question, the frog,
  Tali arriving, the surprise, the mood check-in) starts in the middle of Lucky's scene; while Tali tells a joke Lucky
  doesn't run off to a scene. Leaving the scene (Wash, Decorate, a game, a mission, sleep) ends whatever was going on.
  In a big jump the bubble steps aside while Lucky is up there.
- **Lines:** ~720 of Lucky's lines (chatter, care, the scenes, holidays, the sensei, tricks) plus scenes with Tali;
  his last 60 lines are not repeated, and a reaction with a single line is not said again within two minutes (he
  still moves every time). A tap's word waits a moment for a second tap, so a double tap answers on its own.
- **One visitor at a time:** the frog waits until Tali has gone home, the mood check-in comes after the first half
  minute, and Tali comes only when the child has touched the screen in the last 30 seconds.
- **Lucky's questions** (at most every 4 minutes, up to 8 a day). Lucky's lines are voiced; the child's
  answer choices are text only, so they can be shuffled without new recordings:
  favourite things, "would you rather", guess what I'm thinking, "do you know…?", guess my mood,
  "tap my ears / nose / tummy", choose-your-path adventures.
- **Tali's visits:** he drops by while the child plays, not at set times, so there is nothing to miss:
  in the day's first session always (after 1.5–3.5 minutes of play), in later sessions 60% of the time,
  up to 6 visits a day, at least 20 minutes apart. He stays about 6 minutes, never at night or while Lucky sleeps,
  and brings one present a day. He arrives in a scene of his own (with a ball for Lucky, sneaking up for a "Boo!", in
  sunglasses, with a letter, in a somersault, or as before: running, jumping, digging, on a skateboard); while he is
  there they have little moments now and then (nose to nose, a butterfly, a stick as a present, Tali dozing off, a
  snack); he leaves waving, yawning, called home, or after a ball.
- **🐾 Play together**: a list of all eight games with their best stars, the ones she hasn't played first; as many in a visit as
  she likes (he stays two minutes longer after each). She can also call him herself: *Games with Tali* in the Play window. Each with the child in it, on a clean stage (the decorations step away for it). How each
  is played is in the table below. Lucky's moves, Tali's lines; 2–5 hearts a game, 15 a day; he doesn't go home in the
  middle of a game; ✕ ends it.
- **Tali's jokes** (102, 14 of them knock-knock): one when he arrives some of the time (always when Lucky is sad), more with the 😂 button next to him
  (5 a visit), and a cheering-up one when Lucky is sad. A joke is a small scene: the question (Lucky tilts his head),
  the punchline with a *ba-dum-tss*, Lucky laughs, does something that fits (glasses for a clever joke, soaked
  for a wet one, hiding for a ghost) and comments. In knock-knock jokes Lucky plays along ("Who's there?").
  Taps on Lucky don't talk over a joke. The Russian line explains the pun. New jokes come first, and heard ones
  go to the **joke book** in the collection (tap to hear it again).
- **Sayings acted out** (22 idioms): Lucky uses one where it fits, acts it out literally, then explains what it means,
  and the Russian line gives the Russian saying for the same thing. Examples: *raining cats and dogs* when a cloud
  is tapped (cats and dogs fall on his umbrella), *hold your horses* after lots of quick taps, *a piece of cake*
  after a great game, *I'm all ears* before Tali's joke (his ears grow), *slept like a log* in the morning,
  *a fish out of water* in a new world, *cool as a cucumber* after ninja breathing, *couch potatoes* after a long
  day of play. At most 3 a day, each one not again for 3 days, new ones first.
- **Tongue twisters** (22): Tali's 👅 button (3 a visit). Tali asks, Lucky says one twister once (new ones first),
  and Tali cheers or tries and fails. Saying them three times at three speeds was too much; the whole list stays in
  the collection.
- The collection's **English** tab keeps jokes, tongue twisters (play at any of the three speeds) and sayings
  (tap one and Lucky acts it out again).
- **Super things** (9, they glow): the ball (keepy-uppy: Lucky counts out loud, best score kept), the house
  (hide and seek, peekaboo in the window, tidying up, a knock-knock joke, a nap), the tent (a ghost story, marshmallows
  on a campfire), the snowman (a snowball fight; he throws back and wobbles after three hits), the rocket (a souvenir
  from space, fireworks, a trip to the moon), the pond (the frog jumps on Lucky's head; fishing with a random catch),
  the balloon (pops and grows back; carries Lucky up, he comes down on his umbrella), the UFO (a tractor beam) and the
  fairy (Lucky shrinks; a different wish each time). Ordinary things keep their simpler reactions.
- **Visitors** fly by every 2–3 minutes of play, different in each world and each with its own flight and ending:
  butterflies (on his nose or ear, circling his head, a missed catch, a whole family), a ladybird (Lucky counts its
  seven spots out loud), a bee, a bird that sings on his head or drops a feather, a fish that splashes him, a snowflake
  on his tongue, shooting stars, a UFO, a kite, a balloon, sweets, an owl in the evening, and rarely a unicorn or a
  baby dragon. The same visitor never comes twice in a row.
- **Bunny habits:** in quiet moments (no taps for a while) Lucky grooms, stretches, flops over, sniffs, nibbles grass,
  looks around, does zoomies, digs a little hole, scratches his ears or does a binky, with a word about real rabbits
  now and then.
- **Chats with Tali are acted out:** a "WOOF!" in the middle of ninja training makes Lucky jump with his ears up, the
  scene goes dark when they talk about the dark, a bone pops up over Tali, they race, Lucky digs, sneaks and tries to
  wag his tail. Rare gags: a boop that ends in a sneeze, a hug so tight he gets squashed, ears that start spinning from
  a good pat, a thump that gives Tali a fright, a tickle that makes him flop over.
- **Stickers come alive:** the ladybird is counted, the bee chases Lucky, fish splash him, the unicorn leaves a rainbow,
  the rocket counts down, the telescope dreams of the moon, the sledge gives him a ride.
- Petting, the daily present (different wrapping; it pops up, floats down on a parachute, is dropped by a bird or dug
  up) and Tali's arrival (runs, jumps, digs, spins or skates in) vary too.
- **Riddle frog** 🐸: about 2 days in 3, after 3 minutes of play; a riddle with choices and a sticker for the right answer.
- **Living scene:** sun, clouds (rain), trees (petals), flowers (butterflies), gong, palm, crab, sheep, pot of gold…
  Butterflies fly by; a daily surprise present.
- **Gestures on Lucky** depend on where and how. Each one has several ways to answer, picked by weight and never the
  same twice in a row (`js/tricks.js`); what a touch gives for the game (joy, hearts, badge counters) doesn't depend on
  the way:

  | | Tap | Double tap | Long press |
  |---|---|---|---|
  | Head / body | pat, hop, clap, wave by his cheek, shimmy, twirl, bounce, hands on hips; a wink, a blush, heart or star eyes; rarely helicopter ears | binky, backflip, ninja jump, star jump, spin | hug (now and then too tight), bunny loaf, a cosy doze, melting |
  | Tummy | jiggle, giggle, a drum roll, a cheeky shimmy | drum, a bongo solo | tummy rub, a flop |
  | Feet | paw wiggle, tiptoes, tap-dancing | thump (a real bunny warning; Tali gets a fright), tap dance | thump |
  | Paws | a high five, at once (below) | | paw shake |
  | Tail | wag, look back, chase it | chase, wag | "Gently! A bunny's tail is very delicate." |
  | Nose | sneeze, a sneeze that never comes, three sneezes | boop, a clown's honk, a sneeze | bunny kiss, a blown kiss |
  | Ears | wiggle (3 taps = helicopter) | | ear massage |

  A stroke with a finger makes him purr (bunnies really purr by grinding their teeth), melt, stretch or roll over, and
  lots of strokes give him static fluff. A swipe up makes him jump, down squashes him flat as a pancake, sideways he
  slides, dodges or kicks. Six quick taps tickle him.
- **He remembers the touch before** (`CHAINS` in `js/tricks.js`): the same place again within six seconds isn't a random
  answer but the next step of a small scene. Nose: a sneeze, "Hey!", paws over the nose, a dodge ("Missed!"), and then he
  comes to the glass and boops *her*. Tail: a wag, a look back, he chases it, he sits on it. Feet, tummy and head have theirs.
  After the last step it starts anew.
- **High five** (`js/touch.js`): the first tap on or near his paws is a slap already. The paw stays up for the next one, a ring
  shows it, then the other paw, then both, a little quicker each time. At eight he gives in; now and then he pulls the paw
  away once ("Too slow!"). It starts under the finger (`pointerdown`), so nothing has to be a double tap or a hold.
- **Our handshake** (`js/touch.js`, 🤝 in the Tricks row): she makes it up. Every touch is a move he does at once with a
  sound of its own (a paw, both, the nose, the tummy, an ear, a swipe up, down or to a side), three to six of them; he
  adds the ending, always the same one, which she picks from his tricks. From then on it's done from memory: the next
  place glows only after a while, a wrong touch costs nothing, three wrong ones and he wonders if it's really her. One time
  in four he forgets a move himself and she shows him. Three handshakes are kept. Once a day he may hold out a paw
  without a word; it can be left.
- **Rare tricks:** now and then a gesture becomes a big trick instead: Super Bunny's flight (a cape, off one side and
  back from the other, a superhero landing), the Cheshire bunny (only the grin stays; tap it), ninja clones (find the
  real one), a bunny out of a hat, a giant who stomps and then goes tiny, a balloon bunny, Robo-Bunny, a handstand, a
  statue that mustn't laugh, a disco, a cartwheel that goes wrong, peekaboo, meditation, a quick change into one of his
  own outfits (only ones she has), a spin till he's dizzy. Each fits certain gestures (a double tap, a long press, a
  stroke, a swipe). At most one in about 50 seconds, none in the first 20 seconds, the last six don't come back soon,
  and only when the screen is free: no line playing, no question, sheet, window, hint, chat or scene. A trick is a
  scene: a sheet or a window ends it, and nothing automatic starts while it plays. Its line comes when Lucky is at rest,
  so the bubble never covers him.
- **Lucky's face** is a separate layer: 16 expressions (ok, happy, laugh, eat, sleep, tired, sad, wink, cheeky, shy,
  surprised, star eyes, heart eyes, dizzy, grin, sly). A new expression swaps only the eyes and the mouth, so his other
  animations keep running. His front paws are drawn in front of him, so old moves use them too: he claps, waves,
  washes his face, puts his paws on his hips, hugs, grabs his cheeks when startled, blows a kiss, dances.
- **Scene antics:** every tappable thing answers a tap, a double tap and a long press, and Lucky often joins in:
  sunglasses from the sun, a rain cloud that soaks him (he shakes dry), an umbrella, a rainbow, sniffing flowers,
  a flower behind his ear, hide and seek behind a tree, running from the crab, a coconut on the head, a snowball
  for the snowman, a space helmet, an Irish jig for the gold… Decorations join in too (the ball, the house, the rocket).
  Props are drawn on a separate layer over Lucky, so they don't reset his animations. Each line has its own cooldown,
  so he comments without chattering.

## Actions and games

| Action | Mechanics |
|---|---|
| 🐰 Lucky | His care, in the bottom bar (◀ goes back): **Feed** (5 foods, facts in turn, at most 3 treats a day), **Wash** (soap, foam, the shower, the hairdryer; after a muddy world mud spots to scrub off, sometimes a rubber duck, and he shakes himself and splashes the screen), **Brush** (stroke him the way his fur grows: tufts fly into a fluff ball; every fifth ball becomes a fluffy friend who sits by him; his fur shines for the rest of the day), **Nest** (his bed, and the one care that gives energy: bedding, a pillow and a toy, which stay in it until she changes them, then slow strokes till he falls asleep and dreams; the dream depends on what is in the bed, floats above him and goes into the collection's **Dreams** tab, 24 to collect, new ones first; three naps a day, and not when he isn't tired), **Tricks** (clicker training: Lucky tries all sorts of things and she taps the big 🔔 Click right when he does the trick they are learning; five good clicks over a few days, two trainings a day, and he knows it: spin, star jump, high five, bow, stand up, roll. For the high five he holds the paw up until she slaps it, and a tap on it is as good as the bell. Learned tricks he shows by himself now and then, and all of them in **Lucky's show** 🎪; 🤝 is their own handshake), Once a week a doctor's bag 💼 turns up for a **check-up** (never an illness): the scales, his teeth (a tap on his nose), his ears, his heart (a tap on his chest), each with a real fact, and a health card at the end. Each day one **wish** (✨ on its button): a food described in an English riddle, a brushing, a bath or a nest; granted, a bonus. No new bars, nothing lost for a wish missed |
| 🎈 Play | Carrot Rain (a caught pizza takes a point away: bunnies can't eat it), Ninja Memory, Copy Lucky, and a card for Lucky's comics. The games have three difficulties, stars and records, like the holiday games: Carrot Rain lasts 40, 45 or 60 seconds and falls faster, Memory has 6, 8 or 10 pairs, Copy Lucky's tunes grow to 10, 16 or 24 notes and he has three hearts: a mistake shows the right pad and he plays the same tune again. A game of quick hands opens on Easy until she has played it, the others on Normal; with three stars the next difficulty is suggested, and each difficulty's button shows its stars. While a holiday is on, its three games take the first three's place (below). She plays as many as she likes; a game costs Lucky a little energy, and when he is tired he shows his nest. (With strict breaks on they come in rounds: 3 in a row, then new ones 2 hours after the round's first game; the Play sheet says when.) Each game gives up to 8 hearts (40 a day). You can't lose. Below them, **🧠 Brain training** (`js/brain.js`), never counted in the rounds: **Remember!** (shapes on a field to remember, then find the ones asked for: "all the pink stars", "the bouncing shapes"; two to four of them, never all; each found is its share of the points), **Number chain** (each answer starts the next sum: two-digit plus and minus and the times tables, from Normal on dividing, on Hard doubles and halves up to 200; the first try is worth 150, after a mistake 60, with help 30, and what it's worth now stands on the sum), **Squares** (tap two opposite corners of a rectangle whose four corners are the same colour: it pops, new tiles fall; a hinted one pays half), **Who's who?** (find the one bunny that fits the clues: on Easy a tap on a clue lays the others down, on Normal once a round and one clue says "not grey", on Hard never and there is "a hat or glasses"). Three difficulties, no points taken away. Lucky plays along in a corner: with a 💡 beside him a tap on him gives a hint. When she has been still for a while (15–20 s) he only offers one: thinking is no mistake and costs nothing; after twice as long it comes by itself. Up to 20 hearts a day from them Every game's card shows how it's played as a little moving picture (one for each kind of game, with its own pictures), and 🔊 reads the rules. The brain games show a full round played by Lucky the first time (👀 How to play), and help when she is stuck. |
| 🥷 Dojo | A daily real-world ninja mission (pick one of two), caring for a real bunny, ninja breathing |
| 🎀 Collection | Outfits, places, home decorations, sticker albums, badges |
| ✏️ Decorate | Drag items and stickers anywhere, resize, flip, delete. Each world has its own layout; lower items stand in front of Lucky. The tray has categories (⭐ super, 🏡 home, 🌍 this world, 🗺️ other worlds, 📒 sticker albums) and a grid; a decoration already on the scene is marked ✓ and selected when tapped again |
| 💬 Lucky's comics | Twelve short comics where her choice of words makes the ending, and comics of her own (below) |
| 🌙 Put to bed | Voluntary end of the session, with a bonus |

Every third day or so Lucky asks how the child feels (every day was too much); if sad or cross, he offers ninja
breathing. His questions lean to "would you rather", quizzes and little stories; "tap my nose" is gone.

**Lucky's comics** (`js/comics.js`, texts and pictures in `js/comicstrips.js`). They took the place of the phrase quiz
and Chat with Lucky: a test with one right answer was a lesson, and it made her read the Russian. A comic is four or
five pictures from the game's own worlds, one at a time over the whole width; a tap goes on. In the last one but one
Lucky's bubble is empty: three phrases fit, each with another attitude and another ending, and none is right or wrong.
The strip at the end can be read again, the shelf shows how many of the endings she has found, and after the first
reading there is a fourth answer: her own words. A new comic opens each day after she has read the last one, or at
once when she has found all three endings. **Make your own**: a place, who is in it (a tap changes the face, a finger
moves them), a thing, the words, up to four pictures; it stays on the shelf. Reading one or making one counts for
today's plan. The words she writes stay on the phone and are read by the phone's own voice.

**The three big games** (scene cards at the top of the Play sheet; targets for three stars on Easy, Normal and Hard):

| Game | How it plays |
|---|---|
| **The Big Run** (`js/run.js`; 3200 / 4700 / 7300) | Lucky runs through the worlds she has opened. A tap jumps, a second one in the air spreads his ears and he glides while the finger is down, a swipe down slides. Hay and logs can be run on, mushrooms throw him to the stars, a bone calls Tali, who picks up what is left behind, a burrow leads into the next world. A bump costs a little, only the clock ends the run |
| **Up to the Moon** (`js/hop.js`; 3400 / 3700 / 4800) | He bounces up by himself, she steers with a finger: clouds, leaves, biscuits that break, stars, a mushroom and balloons that throw him high; the day turns into a sunset and the stars, and the Moon is at the top. When he falls, Tali catches him on a cloud |
| **Carrot Tunnels** (`js/dig.js`, `js/digboard.js`; 375 / 365 / 350) | She digs in the ground with a finger and the carrots roll down the tunnels to Lucky. 60 boards, ten for each step, checked by a solver, each also mirrored; four a game, and she goes on from where she stopped |

**Games with Tali** (`js/tgames.js`): eight, new ones first, played in the world itself. Each has something to
watch for and a moment to choose; tapping without looking gives one star. A game ends with a card: how the rounds went, the stars,
*Again!*, and a tip only when there were fewer than three stars. **Steps** 🥉🥈🥇: after three stars the next play is a step harder
(quicker, closer, a trick more), after two weak ones in a row a step easier; her stars never go down. The bars step
aside, what to do stands at the top all the time, a hand shows the gesture until she makes it.

| Game | How it plays |
|---|---|
| Fetch | A ring lies on the grass, each time in another place: flick the ball into it. The way of the flick says where, its speed how far. Tali brings back the ball, a sock, a stick, and a carrot for Lucky. Lucky and Tali change sides |
| Hide and seek | She closes her eyes while he hides, then turns the camera round the whole world. He can't sit still: his ears pop up. Other bushes have other guests, and a wrong one costs a second, so looking first is quicker |
| Football | Five kicks; the ball flies the way she flicks it. The goalie walks along the line and dives after it, remembers the side she used last, and from the third kick on he feints |
| Tug of war | The best of three, and it's about rhythm: "Wait…" while Tali pulls, "PULL!" when he takes a breath (his breaths get shorter). Too early, and Lucky is out of breath. Whoever loses lands in the puddle. From the second step the button no longer says when: she watches Tali, and he bluffs (a wink instead of puffs of breath) |
| Dance-off | Tali dances in coloured light, she repeats it on the pads; a mistake: once more the same. After three stars the next dance is one move longer |
| Treasure hunt | Tali sniffs at three heaps, his tail wags at the right one; from the second round on it wags at another one too, only shorter. Watching pays |
| Race | From the side, over logs and rocks: a tap is a jump, a held finger a long one, for two logs close together. A clean jump and carrots give speed, a jump over nothing costs some; Tali keeps close |
| Photo time | Lucky has a wish ("Catch us both laughing!", with a small picture); she waits for that moment among the funny faces. Three pictures, and she keeps the best one in the book |

**Holiday games** (`js/arcade.js`, `js/holigames.js`): three for each holiday. A minute and a quarter to three minutes long, they speed up
smoothly and in waves every 30 seconds, and count points: a combo of good catches or hits raises a multiplier (×2 from
6, ×3 from 14, ×4 from 25) that a mistake resets; mistakes cost points but never end the game. The difficulty (easy,
normal, hard: time, speed, how much comes and how many hazards) is chosen on the start card and remembered per game.
The end card shows 0–3 stars against the game's target for that difficulty, the points and the best, and how many more
are needed for the next star; **Again!** starts another one while the round has games left. The targets are measured with
bots on the real code, one for each kind of player: somebody new to a game gets one or two stars on Easy, somebody used to
it mostly two on every difficulty, a skilled player three on Normal and about every third round on Hard (in the shooters and
Up to the Moon luck counts for more, so there the three are closer together). **Stars once earned stay** (`S.games.stars`):
a target that changes takes none away, and when a game's own length or points change a new record begins and the old one is
shown beside it. Hearts are counted against the targets of before 2.3 (`heart`), so a game gives as many as ever.
A hand shows what to do when she hasn't touched the screen for three seconds, a power says in a word what it does, and a small ×1 says
that the row is broken. What only floats behind never looks like a thing to catch.
Covered (another app, the phone sideways), a game waits, and goes on after 3, 2, 1. A new best is
celebrated. Hearts come from the points against the target, as before.

| Kind | How it plays | Games |
|---|---|---|
| Shooter | Lucky follows the finger and fires while it is down; with the finger lifted for a second he gathers one big shot, the only thing that breaks hazards. A round lasts 75, 90 or 100 seconds; targets come down alone or three in a row, a friend crosses (don't hit it), hazards drop, half of them right at him (dodge them, or use the big shot), treats and power-ups fall (rapid fire, three shots, a shield, a magnet), a boss with a health bar every few waves | Ghost Zapper, Snow Storm, Balloon Pop, Cupid's Arrows, Leprechaun's Gold, Water Fight |
| Catcher | Something sails along the top dropping things; catch the good ones in the basket, not the bad; rushes of many; power-ups (magnet, double points, slow motion, a big basket) | Santa's Presents, Birthday Presents (not the socks!), Love Letters, Egg Catch, The Elephant's Bucket, Sunflower Field |
| Whack | Things peek out of pumpkins, cakes, shamrocks or grass for a moment; tap the right ones, a golden one is worth more, leave the decoy | Pumpkin Peekaboo, Blow Out the Candles, Leprechaun Hide-and-Seek, Egg Hunt |
| Fireworks | Rockets rise from the town; a tap near the top of the flight is a perfect burst, and a burst sets off the rockets next to it | Fireworks |
| Runner | The world runs by; tap to hop, again in the air to hop higher (after that he needs a breath, and bees fly up there); a hop at the last moment gives a bonus; collect coins or eggs (in arcs), power-ups (balloons to fly, a magnet, a rainbow star) | Rainbow Run, Bunny Hop, Splash Dash, Wheat Field Run |
| Memory | Pairs (6, 8 or 10 by difficulty); pairs in a row score more, fewer moves and less time add a bonus | Spooky, Party, Heart and Ukrainian Memory |
| Copy me | The pads play a tune a note more each round | Jingle Bells; Birthday Song on eight pads ("Happy Birthday to You": two lines on Easy, three on Normal, the whole song on Hard) |

## Ninja missions

The doing happens in the real room; the phone is only the sensei. Each day offers two missions for different skills,
one of them counts. It happens in the dojo, with a big Lucky in front of her as the teacher. He reads the mission out loud and guides it:

| Kind | Game element |
|---|---|
| Count (hops, star jumps, squats, punches) | Lucky counts out loud on the beat and does the move too |
| Hold (heron, tree pose, statue) | A ring timer while Lucky counts the seconds |
| Ninja sneak | Move on *Sneak!*, freeze on *Freeze!* at random moments (the phone can lie on the table) |
| Freeze dance | Music plays and stops at random; everyone freezes |
| Hunt (3 pink things, something red/blue/yellow, things that start with B) | Tap a circle for each find and pick it from a grid of English words. Items that don't fit (a spoon for B) get a gentle "try another" |
| Look (a cloud like an animal, count the birds, listen with eyes closed) | The "I'm back" button wakes up after some real time; the animal cloud then floats in Lucky's sky for the day |
| Make (a ninja mask, a paper star or plane, a drawing) | After real time, tell Lucky the colour; he wears the mask you drew for the rest of the day |

Rewards: a stamp on the ninja scroll, +1 in one of six skills (speed, balance, stealth, sharp eyes, creativity, calm)
and a step towards the next belt (3 stamps per belt).

## Progress

- Hearts from care (daily caps per category) raise the level: 25 + 10 a level up to level 30, then 150 each. Every
  level up to 58, and 60, brings something new (an outfit, a world or a decoration; otherwise a sticker). Level 60
  is the finale: the Grand Master's robe and a window of its own, once. When the whole
  collection is complete (every outfit, world, decoration and sticker), a window says so, once for each size of the
  collection (new worlds and albums make it bigger, and the next 100% gets its window too), and the collection shows
  🏆 100%; the presents after it are bonus hearts.
- Belts: white → … → black → **Pink Master Belt** (3 missions per belt, ~3 weeks). Lucky's headband matches the current belt.
- **Wardrobe:** 48 items in 4 slots (head, face, neck, costume), combinable. From levels, presents with rarity
  (common / rare / gold) and complete albums.
- **16 worlds** by level, each with its own tappable details and Decorate items. The worlds after level 30 (farm 32,
  coral reef 35, jungle 38, dino valley 41, sky islands 44, northern lights 47, fairy forest 50, village 53) live in
  their own modules, `js/zones/<id>.js`: picture, holiday spots,
  Lucky's lines, what each thing does on a tap (two ways), a double tap and a long press, guests and animations
  (the contract is in `js/zones/index.js`). They start without decorations, so their own things can be seen.
- **Places:** a world can have more than one place. The ‹ › arrows at the scene's sides lead to the next (they glow
  the first time, and Lucky points them out); the picture slides and Lucky walks on. A second place is a module like a
  zone with `world` instead of `level` (`js/zones/loc-<id>.js`): its picture, things, lines, guests and holiday spots.
  Each place keeps its own decorations (a new one starts bare); the world's own picture keeps its old layout. A world
  is entered at its first place; the place she is in is kept over a reload. Eggs and coins are found per place. A new level's decoration goes to the world's first place. The
  first eight worlds have a second place: the garden's pond, the dojo hall, the sweet factory, the pier, the ice
  rink, the moon, the cliffs, the stone garden.
- **18 decorations** (the trampoline, the treasure chest, the dinosaur egg, the swing, the hot-air balloon, the
  mushroom house and the telescope are super ones), **120 stickers in 12 albums** (a full album gives a special item;
  the farm album a cowboy hat, the jungle-and-dinos album a dino costume, the sky-and-magic album a wizard's hat; music headphones, sport a baseball cap, brainy a graduation cap),
  **64 badges**, the English tab (jokes, tongue twisters, sayings).
- Pacing, measured with a 60-day model of the real tables: all stickers in about 3 weeks; the last world in 4 weeks
  with two sessions a day and 6 weeks with one; the level items in 5–9 weeks. An hour a day earns only about twice
  what 12 minutes do. Two stickers in three come from the album closest to done, so the albums fill one after another
  (about every three days) instead of all at once. Rewards arrive by days, not minutes.

## Holidays

The family's year: Halloween, Christmas, New Year, **her birthday** (7 January, from `config.js`), Valentine's Day,
St Patrick's Day, Easter, **Songkran** (the Thai New Year, 13–15 April) and **Ukrainian Independence Day** (24
August), with **St Nicholas Day** (6 December, as in Ukraine) inside the Christmas weeks. The big ones start
about a month ahead, as the shops and schools do: Christmas from 20 November, Halloween all of October; three weeks
before St Patrick's Day and Easter, a week before Valentine's Day and Independence Day, five days before New Year and
four days before her birthday and Songkran. The whole game is dressed up for it from the first day; the last week and
the day itself add their own things. The window calendar covers the same days, except Christmas's, an Advent calendar
from 1 December, and Halloween's, the last three weeks. Parents can switch it off; Turbo previews each holiday.

- **On every screen:** the worlds (pumpkins, a cauldron, ghosts and bats; a tree, presents and a snowman; fireworks and
  a clock; a birthday cake with candles, presents, balloons and cupcakes; heart balloons, roses and a mailbox; shamrocks,
  a rainbow and the leprechaun's coins; eggs, chicks and tulips; an elephant, water pistols, buckets and a silver bowl
  for the blessing; sunflowers, wheat, the flag, kalyna and varenyky), the top of the scene (a cobweb with a spider,
  fairy lights, tinsel, a HAPPY BIRTHDAY banner, bunting, a garland of jasmine and marigolds, an embroidered towel), and
  the interface: the
  holiday's colours and a pattern on the level bar and the stat bars, little decorations on the level card, stat cards
  and action buttons (snow on every card at Christmas), the scene's frame, the main buttons, sheets, windows, the
  level-up present, hints, questions and games. Lucky wears his holiday hat everywhere, the Play button shows the
  holiday, Tali has an accessory, and the daily surprise and presents come in holiday wrapping.
- **Everything holiday answers taps** (a tap, a double tap, a long press), and Lucky joins in: a pumpkin lights up, gets a
  new face or is full of sweets; the potion turns Lucky another colour; the tree takes its star from him; a present
  opens with a toy; the clock counts down to midnight with fireworks; the mailbox sends him a love letter; the pot of
  gold makes him dance a jig; a tap blows out the birthday candles (and "Happy Birthday" plays); the elephant soaks him
  and he shakes himself dry; sunflowers turn to the sun. Easter eggs and the leprechaun's coins are hidden in every
  world to be found.
- **The holiday calendar:** a button on the scene shows the days to go. A window opens each day (a treat and two
  hearts), the holiday's own window holds a present. Windows she missed wait for her (the hearts keep their daily
  cap); a present left in the holiday's window is kept for a week after the day, and Lucky hands it over on the next
  visit.
- **Moments:** Tali comes trick-or-treating at Halloween, a ghost going past dims the scene, Cupid flies by, New Year's
  Day starts with a countdown and fireworks. On her birthday Lucky greets her (in Ukrainian too) and gives her
  a card from him and Tali with what they have done together: days, jokes, missions, stickers, her belt (never her
  age). On St Nicholas Day there is a present under the pillow (kept for her until Christmas Eve if she comes later).
  Holiday greetings and chatter, holiday visitors and stickers.
- **Holiday games** take the usual games' place (see Actions and games).

Nothing in the rules or the care changes. The calendar and the holiday games add about 5–10% hearts in the season.
The greeting of the day, Tali's holiday lines and trick-or-treat (on his first visit of the day) belong to the last
week and the day itself, so they don't repeat for three weeks.

## Parents' area

⚙️ → password (a default one until the parent sets their own inside; the recovery password from the README always works). Inside:
bedtime, wake-up time, **strict breaks** (off by default; on, they show session length, rest time, games in a row, the break before new games and the daily limit), sound, voice, translation, "we have a real bunny",
holiday decorations, today's stats and mood, change the parent password, Wake Lucky (also cancels the rest of the night), invite Tali, sound test,
**Standard / Turbo**, and Start over (double confirmation).
