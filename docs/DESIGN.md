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
| **Bath** | a sponge, a shower and a hairdryer lie in the bar, in any order she likes: soap grows foam and scrubs the mud off, water rinses it away, warm air dries him and makes his ears fly | what is on him stays on him whatever she takes, and shows where she still has to go; the tool that would help now beckons, and comes by itself when the one in her hand has nothing more to do; dry, he puffs up into a ball of fluff, shakes, and the brush is offered. A half-washed bunny isn't rewarded. Once he says what is true: real rabbits get no baths and no hairdryers |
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
| 🎈 Play | Three shelves of picture cards. **Arcade** (six games of quick hands, dressed for the season; a game costs Lucky a little energy, and tired or hungry he shows his nest or his bowl first), **Tricky ones** (six quiet ones, never closed whatever he needs) and **Together** (Tali's eight games, Lucky's comics). Every game has three difficulties, stars and records; a game of quick hands opens on Easy until she has played it, and so does Carrot Tunnels; the others on Normal; with three stars the next difficulty is suggested, and each difficulty's button shows its stars. Each game's card shows how it's played as a little moving picture, and 🔊 reads the rules. She plays as many as she likes. (With strict breaks on the arcade games come in rounds: 3 in a row, then new ones 2 hours after the round's first game.) Each game gives up to 8 hearts (40 a day; the tricky ones up to 20 more). You can't lose |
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

**The arcade games** (targets for three stars on Easy, Normal and Hard):

| Game | How it plays |
|---|---|
| **The Big Run** (`js/run.js`; 3200 / 5400 / 7800) | Lucky runs through the worlds she has opened. A tap jumps, a second one in the air spreads his ears and he glides while the finger is down, a swipe down slides, from the top of a jump too. What a thing looks like says what to do, and each has one answer: it lies on the way – jump; it hangs low over it (a tree, a straw parasol, a snowy fir, candy floss, a worn moon rock: a big head on a thin leg, too high to be jumped) – slide, and there is food and a star under it; from Normal on somebody flies above his ears – don't jump. On Hard a jump may have to end in a slide, and a slide in a jump. Hay and logs can be run on, mushrooms throw him to the stars, a bone calls Tali, who runs beside him and picks up what is left behind, a burrow leads into the next world. A bump costs a little, only the clock ends the run |
| **Up to the Moon** (`js/hop.js`; 3400 / 3900 / 4800) | He bounces up by himself, she steers with a finger: clouds, leaves, biscuits that break, stars, a mushroom and balloons that throw him high along a bow of stars; the day turns into a sunset and the stars, and the Moon is at the top. Thrown up, he goes through rain unharmed. What is left of the time is worth three points a second up there. When he falls, Tali catches him on a cloud |
| **Carrot Tunnels** (`js/dig.js`, `js/digboard.js`; 375 / 365 / 385) | She digs in the ground with a finger and the carrots roll down the tunnels to Lucky. 58 boards (10 on Easy, 24 on Normal, 24 on Hard), checked by a solver, each also mirrored; four a game, and she goes on from where she stopped. Where gems lie on both sides one way brings 85 or 90 of the 100, two ways from the same pocket all of them. When no way down is left for a carrot, ↺ beats, and after 20 s a hand taps it, till she has used it once |
| **Ninja Chop** (`js/chop.js`; 2800 / 4600 / 9300) | A minute of vegetables flying up. She draws a stroke, Lucky the ninja leaps along it and cuts them in mid-air: one is worth 10, five in one stroke 150, a row of them ×2 and ×3. A hedgehog sleeps among them in a cooking pot: cut near him and he wakes up ("Not a veggie!"), the row is broken and the blade falls asleep for a second. A golden carrot slows the time down, the last five seconds are a rain, and at the end it is all salad |
| **Bubble Rescue** (`js/bubbles.js`; 2050 / 2950 / 3600) | Friends sit in clear bubbles among coloured ones. Drag to aim, let go to shoot (off the walls too), a quick tap shoots there, a tap on the next bubble swaps them. Three of a colour pop, what hangs loose falls, a freed friend floats down on a cloud. Two boards, no clock; a board is won when everybody is free, not when it is empty, and out of bubbles the rest hop out by themselves. A bubble that is left is worth 60, more than what it would pop, so freeing them quickly pays best. On Hard the aiming line ends before the landing |
| **Cake Tower** (`js/tower.js`; 420 / 490 / 490) | A layer swings on the hook, a tap drops it, what sticks out is cut off. Three right on top of each other in a row make the next one wider. Every fifth layer (on Hard every fourth) is special and worth double: small, quick, in the wind, huge, and on Hard on a hook that falls asleep at the ends of its swing. The sky goes from noon to the stars; Tali below catches the crumbs in eleven ways, and once a game he throws a lost layer back. Then the camera goes down the whole tower, past the flag of her record |

A row of things in the Big Run and on the Moon counts ×2 from 10, ×3 from 25, ×4 from 45 and ×5 from 70 (`multOf`). Twenty
points past her best a new record is said at once, a cup stands in place of the star, and the record is hers even if she
leaves the round.

**The season** (`js/season.js`). There used to be three games of its own for every holiday, 27 in all. Most were the same
four games in another costume, a child had them for a few days a year and never got good at any, and they pushed her
usual games off the list. Now the arcade games stay the same games all year and dress up: one common thing of each game
gets another look (the carrots of the run are gingerbread at Christmas, a pumpkin floats in the orange bubbles, a layer
of the cake has shamrocks on it), tiny specks are in the air, at Halloween the run goes through the dusk and at New Year
through the night, and once in a game the holiday's surprise crosses behind it: ghosts, Santa's sleigh, fireworks,
balloons, a rainbow, chicks, an elephant with water. Between the holidays it is winter, spring, summer or autumn. A look
never changes a size, a place, a rule or a point, and hazards, stars and friends look the same all year, so what she has
learned is always true.

**The tricky ones**. Always there, always the same, no clock, nothing taken away; she plays them in Lucky's hideout under
the roots. They are not called training anywhere: they are games that are hard to put down.

| Game | How it plays |
|---|---|
| **Ice Slide** (`js/slide.js`, `js/slideboard.js`; 300 / 320 / 340) | A push, and Lucky slides till something stops him: rock, bush, snow; a crate breaks, a hole is only a cold bath. He catches the carrot in passing. Three boards a game, and she goes on from where she stopped: six that teach (on Easy and Normal), then 90 chosen by a solver for each difficulty (3–5, 5–8 or 8–12 moves, dead ends, never by luck), each also mirrored. A step back is free, a board in one go is worth 20 more. The lamp shows the next swipe: with it two stars at most, one when it showed more than half of the way, and it says so before it is tapped |
| **Carrot Thieves** (`js/thieves.js`; 560 / 700 / 850) | Some of the chicks in ninja masks show a carrot and hide it under a wing, then all of them run about and stop. Who has the carrots? Ten steps, from 2 thieves among 7 to 5 among 11 at double the pace: a good round is a step up, two misses a step down. On Easy they stay slow and seven, and only the first good round brings a third thief. Following them with a finger is allowed, Lucky only winks at it |
| **Cookie Code** (`js/cookies.js`, `js/cookierules.js`; 1100 of 1200 on each, more on later steps) | A tray of nine follows a rule, one cookie is missing. She builds it from shape, icing and pearls, and "Bake!" checks it. On Easy one thing has to be found and on later trays two, on Normal two and on later steps now and then three, on Hard always three. A tray that could be read in another way too is thrown out beforehand. After each tray the rule lights up. Six trays fill a jar, and the cookies go to six friends (Lucky only sniffs: bunnies don't eat sweets) |
| **Bunny Detective** (`js/who.js`; 1100 of 1200 on each, more on later steps) | One bunny on the board fits all the clues. A tap on a clue lays the others down: on Easy as often as she likes in the very first round (until her first three stars), then once a round; on Normal once in the first rounds and not at all in the later ones; on Hard never. Clues say "grey", "not grey", "a hat or glasses", and from Normal on "next to / under / above a white bunny". A round is good only if one bunny fits however the words are read |
| **Ninja Memory** (940 / 1360 / 1750) | 6, 8 or 10 pairs. Pairs in a row are worth more, and only a slip breaks the row: a card seen before, turned for nothing. On Hard up to three ninja tricks: two closed cards change places before her eyes |
| **Copy Lucky** (360 / 650 / 650) | His tunes begin with 2, 3 or 4 notes and grow to 10, 16 or 24 (on Easy always at the same tempo); on Hard there are six pads. He has three hearts: a mistake shows the right pad and he plays the same tune again. The pads wear the season, the notes are the same all year. Near Christmas and on her birthday he plays the holiday's song once each time the app is opened, after the first game |

What they share (`js/tricky.js`): Lucky plays along in a corner; with a 💡 beside him a tap on him gives a hint. When she has
been still for a while (20 s, on Hard 30 s) the lamp glows, three times a board at most (once, when she has used it before),
then it rests: thinking is no mistake and
costs nothing. A hint that costs never comes by itself. It makes the answer worth less, and what it is worth now always
stands on the board.

**What grows.** `S.games.at` keeps a number for each game and level: ponds, finished cases and jars, tricks, the longest
tune. Cases and jars count every finished game; on Normal and Hard their five steps (`cookies:hard:step`) go up only with
three stars and never down. **Easy stays easy**: no steps there, and inside a game it grows once at most (one more thief,
two things to find on the last trays); who has three stars is shown the way to Normal. A higher step is worth more, and `ctx.more` raises the measure of stars and hearts by as much, so three stars mean
the same on every step.

**What is shown, and how long.** A hint is a picture, never a fixture. A hand shows a gesture till she has done it once in
her life; a new thing (a flyer, a stone, a swap, a clue of place) is shown the first time she meets it, at most one a game,
only when no finger is down and nothing moves; in the Big Run the world all but stands for a second and a half meanwhile, and
any touch goes on at once (each in three games at most; who flies high comes right after the tree, and his show counts only if
it was seen). What she knows is kept for good (`ctx.knows` / `ctx.learn`, `S.howSeen`: `run:duck`, `bwho:place`,
`tg_race:rest`). Later a hand comes by itself only on Easy, after a long pause, three times, shows the gesture or the
direction and not the answer, and goes; on Normal and Hard she is left to it. Carrot Tunnels has a 💡 for a board that doesn't
give in (begun again twice, or a minute old): the hand digs when she asks. The animated picture on the start card stays: there she can always look it up.

**Games with Tali** (`js/tgames.js`): eight, new ones first, played in the world itself. Each has something to
watch for and a moment to choose; tapping without looking gives one star. A game ends with a card: how the rounds went, the stars,
*Again!*, a tip when there were fewer than three stars, or a picture of what the next step brings. **Steps** 🥉🥈🥇: after three
stars the next play is a step harder (quicker, closer, a trick more), after two weak ones in a row a step easier; her stars and
her highest medal never go down, and what she has earned is hers as soon as the result stands (✕ in the closing scene leads to
the same card). On 🥇 six of them have a finer number to beat (fetch, football, tug, photo, race, dance), never
one that ends every good game with a mistake; it brings no hearts. The bars step aside. What to do stands at the top, and a hand
shows the gesture, till she has done it once in her life; then the card is a small sign that opens at a tap, and by itself when
something new comes.

| Game | How it plays |
|---|---|
| Fetch | A ring lies on the grass, each time in another place, near or far: flick the ball into it, five times. The ball flies along the line her finger drew, its speed says how far (flatter above 1.1 px/ms, so a quick hand can hit too). On 🥇 the ring glides to and fro. Tali brings back the ball, a sock, a stick, and a carrot for Lucky. Lucky and Tali change sides |
| Hide and seek | She closes her eyes while he hides, then turns the camera round the whole world. He can't sit still: his ears pop up. Other bushes have other guests, and a wrong one costs a second. A round is a whole one when she tried no wrong bush and didn't miss his ears on her own screen; the dot turns yellow at the moment she did. If she only looks, a hand taps the bushes in sight once in her life, all of them, so it doesn't say which |
| Football | Five kicks; the ball flies the way she flicks it. The goalie walks along the line and dives after it. He learns how she shoots (the same side, or left and right in turn) and waits there, in three of ten kicks on the other side, and from the third kick on he feints. On 🥇 five of five bring more kicks, till one doesn't go in |
| Tug of war | The best of three, and it's about rhythm: wait while Tali pulls, pull when he takes a breath (his breaths get shorter). Too early, and Lucky is out of breath. The button says when only till she has won a bout; then she watches Tali. From 🥈 he bluffs (a wink instead of puffs of breath), and a pull into it jerks Lucky towards the puddle. The flag on the scarf shows who is winning |
| Dance-off | Three short tunes, and she plays them: the steps slide down three lanes to a line, a tap on the pad in time sounds the next note, and Lucky and Tali dance it. The drum goes on whatever happens. A row of hits lights the floor, then the mirror ball. Quicker with each step (90, 100, 115 beats a minute); somebody who is always late by the same bit (headphones) is waited for. The first bar is played by a hand till she knows how; on 🥉 it helps once more, two steps, after six misses in a row |
| Treasure hunt | Tali sniffs at three heaps and wags; the most wags are at the right one, each with a yip, so they can be counted (never more than six). On 🥇 he stops in between, so the longest isn't always the most |
| Race | It is about pace: a held finger is a sprint and costs breath, letting go gives it back, and quite out of breath he can only puff. In mud and a headwind a sprint costs three times as much and hardly pays (the breath bar is orange there), a tailwind is for sprinting, and a bit should be left for the ribbon. Tali runs his own plan (on the first step he starts too fast). On 🥇 the way is mixed anew for each race |
| Photo time | Lucky has a wish ("Catch us both laughing!", with a small picture); she waits for that moment among the funny faces. A tap up to 0.15 s after the change still gets the faces she meant. Three pictures, and she keeps the best one in the book |

**Points, stars, hearts.** The end card shows 0–3 stars against the game's target for that difficulty, the points and the
best, and how many more are needed for the next star; **Again!** starts another one while the round has games left. The
targets are measured with bots on the real code, one for each kind of player: somebody new to a game gets one or two stars
on Easy, somebody used to it two or three there and about two on Normal, a skilled player three on Normal, and three on Hard
are hard for everybody. **Stars once earned stay** (`S.games.stars`): a target that changes takes none away, and when a
game's own length or points change a new record begins and the old one is forgotten. Hearts have a measure of their own
(`heart`), so a new target doesn't change how many a game gives.
What only floats behind never looks like a thing to catch. Covered (another app, the phone sideways), a game waits, and one
with a clock goes on after 3, 2, 1.
A game begins only when every picture of its first screen is ready, so nothing pops up on the board later.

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
- **The arcade games dress up** (see The season in Actions and games).

Nothing in the rules or the care changes. The calendar adds a few hearts in the season.
The greeting of the day, Tali's holiday lines and trick-or-treat (on his first visit of the day) belong to the last
week and the day itself, so they don't repeat for three weeks.

## Parents' area

⚙️ → password (a default one until the parent sets their own inside; the recovery password from the README always works). Inside:
bedtime, wake-up time, **strict breaks** (off by default; on, they show session length, rest time, games in a row, the break before new games and the daily limit), sound, voice, translation, "we have a real bunny",
holiday decorations, today's stats and mood, change the parent password, Wake Lucky (also cancels the rest of the night), invite Tali, sound test,
**Standard / Turbo**, and Start over (double confirmation).
