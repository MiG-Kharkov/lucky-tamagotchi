# 🛠️ Developer notes

Lucky is a PWA in plain HTML, CSS and JavaScript: no build step, no dependencies.
Game design and mechanics are described in [DESIGN.md](DESIGN.md); the public overview is in the [README](../README.md).

## Run locally

```bash
python3 -m http.server 8123
```

Open <http://localhost:8123>. Useful query parameters:

| Parameter | What it does |
|---|---|
| `?debug` | Exposes `window.game` in the console (`S()` state, `loop()`, `save()`, `visitorNow()`, `askById(id)` / `ask(id)`, `mission(id)`, `game(id)`, `sound()`, `laugh(action)`, `idiom(id)`, `twister()`, `visitorEnd(kind)`, `fidget()`, `chat(i)` / `prank(i)` (a chat or prank with Tali, acted out), `event('halloween:3')` (show a holiday at a stage, `null` for the calendar), `tricks()` / `trick(name)` (Lucky's rare tricks), `touch(gesture, part, dir)` (one way of answering a touch), `play()` (the list of games), `arcade()` (the insides of the game that is on), `frog()`, `dog()`, `modal(title)`, `toast(html)`, `talk(steps, keep)`, `now()` (mode, chat, scene, windows)) |
| `?mute` | No sound effects and no voice (for automated tests; settings are not changed) |

On `localhost` / plain `http` the service worker is **not** registered and any old cache is removed,
so the browser never mixes old and new files during development.

### Quick look on an iPhone (same Wi-Fi)

1. Run the server on the Mac as above.
2. On the iPhone open `http://<Mac IP>:8123` in Safari (`ipconfig getifaddr en0` prints the IP).

Offline mode needs https, so this is only for quick checks.

## Project structure

| Path | What's inside |
|---|---|
| `index.html` | The page, Content-Security-Policy, layout skeleton |
| `css/style.css`, `css/stage.css`, `css/games.css` | Styles and animations: the base; the world, the bars and the sheets over it; the games |
| `js/boot.js` | Runs before the modules: if a first start was cut off (no network), it starts the page again by itself |
| `js/main.js` | Game logic and UI: speech rules, care actions, taps on Lucky, questions, visitors, decorate mode, dojo, collection, parents' area, main loop |
| `js/life.js` | The living movement: springs for Lucky's head, ears, eyes and breath and for Tali; the camera; the air (petals, snow, fireflies) |
| `js/mind.js`, `js/mindlines.js` | What Lucky wants and remembers, the book about him; all these lines |
| `js/pace.js` | Who may begin and when: every automatic thing asks it first (`pace.may(rank)`) |
| `js/nest.js` | Lucky's bed: what is in it, falling asleep, which thing brings which dream |
| `js/stories.js` | The day's little stories |
| `js/tali.js` | Tali's own life while he visits |
| `js/tgames.js`, `js/tg-race.js`, `js/tg-dance.js`, `js/together.js` | The eight games with Tali and their stage (the race and the dance-off have their own files); his lines, how he arrives and leaves |
| `js/stage.js`, `js/worlds3d.js`, `js/worlds/` | A world's rendered picture: which light it has now, its layers and the things that answer a tap |
| `js/sprites.js` | Where every rendered piece lies. Written by `tools/render/sprites.mjs` (which `pack.mjs` and `grade.mjs` run), don't edit |
| `js/care3d.js`, `js/decor3d.js`, `js/holiday3d.js`, `js/wear3d.js` | The pictures of the bath and the nest, her decorations, the holidays' things, his clothes; without one the old drawing is used |
| `js/icons.js` | Rendered icons in the place of emoji, wherever the page shows one |
| `js/run.js`, `js/lane.js`, `js/hop.js`, `js/dig.js`, `js/digboard.js` | The Big Run, Up to the Moon, Carrot Tunnels (`lane.js`: the side view the run and the race share; `digboard.js`: the boards and the physics) |
| `js/chop.js`, `js/bubbles.js`, `js/tower.js` | Ninja Chop, Bubble Rescue, Cake Tower |
| `js/slide.js`, `js/slideboard.js`, `js/thieves.js`, `js/cookies.js`, `js/cookierules.js`, `js/who.js` | The tricky ones: Ice Slide (and its boards with the solver), Carrot Thieves, Cookie Code (and its rules), Bunny Detective |
| `js/tricky.js` | What the tricky ones share: Lucky in the corner with his 💡, the finger that shows how, the hint after a long pause, the demo |
| `js/season.js` | How the arcade games look now: a skin for each holiday and each time of the year, the specks in the air, the holiday's surprise |
| `js/gamekit.js` | Pictures that are ready before they are shown (`ready`, `bake`), Lucky as one picture for a canvas, icons for canvases, the pause |
| `js/antics.js` | Gestures (tap / double / long / stroke / swipe) and the scene antics: what every thing does and how Lucky joins in, props, the scene tools (`kit`) |
| `js/tricks.js` | Lucky's tricks: the ways he answers each touch on each part of him, and the rare big tricks |
| `js/touch.js` | Hand to paw: high fives in a row, their own handshake (made up, remembered, performed), its pad over Lucky |
| `js/comics.js`, `js/comicstrips.js` | Lucky's comics: the shelf, the reader, the maker; and the twelve comics (pictures, bubbles, endings) |
| `js/ninja.js` | The ninja mission screen: counting, holds, sneak and freeze dance, hunts, look and make |
| `js/missions.js` | Mission list, skills and the pick grids (with English words) |
| `js/jokes.js` | Tali's jokes: question/answer and knock-knock, with Lucky's reaction and comment |
| `js/english.js` | Sayings Lucky acts out (where each one fits, what it means, the Russian equivalent) and tongue twisters |
| `js/events.js` | Holidays: dates (Easter is worked out), how many days before each one decorations start, stages, holiday stickers |
| `js/arcade.js` | The canvas games' core: a loop that pauses when hidden, touch, emoji and picture sprites, sparkles, the time bar, points and rows |
| `js/state.js` | Saved state, stat decay, daily limits, levels, mood tiers, parent password storage, Turbo snapshot |
| `js/i18n.js` | All texts as `[ru, en]` pairs: UI strings, Lucky's lines, jokes, missions |
| `js/dialogs.js` | Lucky's questions with answer choices, stories, riddle frog |
| `js/wardrobe.js` | 48 outfit items: slots, levels, and the drawn layers behind the rendered ones |
| `js/content.js` | Worlds, decorations, sticker albums, badges |
| `js/art.js` | SVG art: Lucky (with his 16 expressions), Tali, 8 worlds + night, decorations, belts, icon, Lucky's props |
| `js/game.js` | The three shelves of games and their shared shell (card, difficulty, waiting for the pictures, stars, records); Memory and Copy Lucky |
| `js/sound.js` | Web Audio effects, voice clip playback, built-in voice fallback, iOS audio unlock |
| `js/voicekey.js` | Clip ids (shared with the generator) and voice settings |
| `js/config.js` | Child's and dog's names |
| `js/version.js` | Game version (semver) and build |
| `sw.js` | Service worker (offline cache) |
| `audio/` | Pre-recorded voice clips + `manifest.json` |
| `img/` | Rendered pictures, one folder for each world and light, with `places.json` |
| `tools/` | Voices (`gen-voices.mjs`), pictures (`render/`), checks (`e2e/`), the list of files for offline play (`files.mjs`) |
| `.github/workflows/pages.yml` | Deploy to GitHub Pages |

## Publishing

Every push to `main` deploys to GitHub Pages via GitHub Actions. The workflow copies only the game files
and stamps the service-worker cache name with the commit hash, so phones pick up each release automatically.
Nothing needs to be bumped by hand.

Players install the game from Safari with **Share → Add to Home Screen**. Progress is stored on the device
(`localStorage`) and belongs to that Home Screen app and that web address.

## Versioning and releases

Lucky uses [semantic versioning](https://semver.org): `MAJOR.MINOR.PATCH`.
- **PATCH** (1.1.**1**): bug fixes only.
- **MINOR** (1.**2**.0): new features, content or behaviour that stays compatible with existing saves.
- **MAJOR** (**2**.0.0): changes that break existing saves or change the game substantially.

The version lives in one place, [`js/version.js`](../js/version.js), and is shown at the bottom of the
parents' area together with the build (commit hash, stamped by the deploy workflow).

To release:
1. Bump `VERSION` in `js/version.js`.
2. Add a section to [`CHANGELOG.md`](../CHANGELOG.md).
3. Commit, then tag: `git tag -a v1.2.0 -m "Lucky 1.2.0"`.
4. Push the commit and the tag: `git push --follow-tags`.

## Decorations

Positions in `S.layout` are in % of the 400×700 background picture (`artBox` in `main.js`), not of the visible scene.
The picture is drawn bottom-aligned and scaled to cover, and the decoration layers get the same box, so items stay on
the same spot of the picture when the scene's height changes. In Decorate the whole scene is shown scaled down above
the tray (`editScale`). Saves from before 1.6.1 (`layoutV` 1) are converted once at start.

## Lucky's drawing and tricks

- `art.lucky()` draws him; the eyes (`.face-eyes`) and the mouth (`.face-mouth`) are separate groups, so a new
  expression is `art.setLuckyFace()` (`renderLucky` in `main.js` does it): nothing else is redrawn and the running
  animations go on. A full redraw (an outfit change) restarts the animations of the parts, so set the face or outfit
  first and add an animation class after it.
- The parts animations move: `.head`, `.ear-l`/`.ear-r`, `.face-eyes`, `.nose`, `.body`, `.tummy`, `.feet`, `.paws`
  (`.paw-l`/`.paw-r`, drawn last so they can go in front of his face) and `.tail`. CSS offsets for the paws are in the
  drawing's units (viewBox 0 0 200 210).
- `#lucky` is centred with a negative margin, not `transform: translateX(-50%)`: a transform turns with him, and
  every spin swung him a body width to the side. Animations use the individual `translate`, `rotate` and `scale`
  properties.
- Props go on two layers: `.l-props` over him and `.l-back` behind him (a prop with `back: true`, like the hero cape).
- `tricks.js`: each gesture and part has a list of ways `[weight, key, show, ok?]`; the same way never comes twice in a
  row. `show()` returns the line it wants (main.js says it with its usual cadence). What a touch means for the game
  stays in `main.js`. A rare trick is an antics scene (`kit.begin` … `kit.end`): it starts only when `quiet()` (nothing
  else on the screen), anything that covers the scene ends it, and its line comes when Lucky is at rest.
  `act.onLuckyTap` lets a trick take a tap (the statue laughs, the grin comes back, the real Lucky among the clones).
- Classes that lift Lucky into the bubble's place are listed in `AIR` in `main.js`: while one is on, the bubble steps
  aside. Add a new high jump there.
- Watch out for class names that already style other things: `.fly` is the flying food, for example.

## One thing at a time

- `leaveMain(mode)` is the way out of the scene (Wash, Decorate, a game, a mission): it ends a question, Lucky's
  scene, a chat and a waiting line.
- `showModal` doesn't open a window during a game or a mission, `closeGame` opens what waited; `toast` waits while a
  window is open. A window or a sheet ends Lucky's scene (`antics.end`).
- A chat (`talk`) waits up to 30 s while a sheet or a window is open (`nextStep`); a step that throws ends the chat.
- Everything automatic in the main loop checks `antics.busy()`, and Lucky joins a world scene only when `talking()` is
  false (no joke, saying or tongue twister going on).
- Anything that starts by itself asks `pace.may(rank, { id })` last, after all its own conditions: a yes counts as begun.
  Ranks: 0 a move without words, 1 a word, 2 something she may answer, 3 an event that wants her. `pace.why()` in the
  console tells what it is waiting for.
- Windows that aren't an answer to her tap don't open: add them to `waiting()` in `main.js`, they become the present by Lucky.
- While a game, a mission or sleep fills the screen, `body.covered` hides `#app`, so the scene isn't drawn.

## Holidays

`js/events.js` lists the holidays. Each one starts `lead` days before its date and stays `after` days after it. From the
first day it is stage 3 (everything), `days <= 7` adds the last week's extras, and stage 4 is the day itself (1 and 2
are the quieter looks of earlier versions, still reachable in Turbo previews). `main.js` checks the calendar every minute
(`updateEvent`: the scene is redrawn only when the look changes) and sets `body.ev-<id>` plus `ev-s1`…`ev-s4`.

- The child's birthday is a holiday too: its date is `CONFIG.child.birthday` (`[month, day]`, no year: the game never
  knows or says her age).
- **When two are on at once** (`eventOn`): a holiday's day beats the days after one, and those beat the days before;
  then `prio` (Songkran and Independence Day have 1, so a late Easter keeps its days), then the nearer one. New Year
  stays one day after 1 January so the birthday can start on the 3rd.
- Optional fields: `today` (how the calendar says "it's … today" when the name doesn't fit: "your birthday"), `span`
  (a holiday of several days: Songkran's three days all count as "today").
- **St Nicholas** (6 December) is not a holiday of its own but a moment inside Christmas: `nicholasDay()` gives the eve
  and the day their greeting, and `nicholasPresent()` hands over a present once a year (on the day after the greeting,
  later until Christmas Eve).
- **Her birthday:** after the greeting, `birthdayCard()` shows a card from Lucky and Tali with what they have done
  together (once a year; `S.bdCard` is the year). The mood check-in and the presents kept from New Year wait for it.

- **The interface:** each holiday sets custom properties on `body.ev-<id>.ev-s3` (`--ev-1`, `--ev-ink`, `--ev-card`,
  `--ev-line`, `--ev-pat` for the bars, `--ev-bar`, `--ev-btn`, `--ev-head`, `--ev-reveal`, `--ev-a1…a5` and `--ev-s1…s4`
  for the decorations on the action buttons and stat cards); the `.ev-s3 …` rules in `style.css` use them everywhere.
  A new screen gets the holiday look by using those properties. `luckyPic()` draws Lucky with his holiday hat away from
  the scene.
- **The pictures** are drawn in `art.js` (`eventScene`, `eventTop`) as a layer over the world in the same 400×700
  picture, so they line up. Taps go through to the world underneath except on holiday things (`data-tap="ev…"`),
  which `antics.js` answers. Keep them outside the middle of the picture (about x 70–330, y 395–665), where Lucky
  covers them. Things to find (Easter eggs, the leprechaun's coins) come from the scene as a second part and are drawn
  by `huntScene` into `#hunt`, a layer above the decorations, so a decoration at its usual spot never hides one;
  what was found today is kept in `S.today.found`.
- **The calendar** (`openCalendar` in `main.js`) keeps the opened windows in `S.calendar['<id>-<year>']` by their own
  day. A window opens on its day or any day after (the hearts keep the day's cap); `keptPresent()` hands over the
  holiday's present on a visit in the week after the day if its window wasn't opened (`justPassed` in `events.js`).
- **The last week:** the decorations are out for three weeks, but the day's holiday greeting, Tali's holiday lines and
  trick-or-treat check `EV.days <= 7`, and New Year's countdown `EV.days === 0`. Coming back to the app or waking up
  calls `updateEvent()` and `holidayHi()`, so a morning in memory still gets the holiday greeting.
- **The arcade games in a holiday:** a look, not another game. `skinOf(event, date)` in `season.js` gives `{ item, gem, chop,
  bub, layers, air, visit, light }`; each game takes the one thing of its own from it. A new holiday needs a line in
  `SKINS`, its pictures (`tools/render/games_props.py`), a layer for the cake (`games_layers.py`) and, if it should have one,
  a surprise in `visitor()`.

- Nothing in the rules changes. Holiday lines live in `LUCKY.holiday` and `DOG.holiday` (greetings in the last week, on
  the eve and on the day, chatter), the holiday things' words in `LUCKY.antics`. `LUCKY.holiday[id].hello` are lines in
  Ukrainian that follow the greeting on the day itself; a `DOG.holiday` entry can be `{ before, day }`
  (Tali's birthday wishes wait for the day).
- Holiday stickers (Decorate gets a holiday category from stage 2) show only while their holiday is on and come back
  next year; parents can switch the decorations off. In Turbo the 🎃 tool previews each holiday in turn.

## Games

A game is an object: `{ id, emoji, open | room, action, free, energy, target, heart, needs, demo, card, css, run }` in one of the
three lists of `game.js`; its name and hint are `g_<id>` and `g_<id>_hint` in `STR`. `run(ctx)` gives `{ stop() → points,
cleanup() }`, and `ctx.finish(points)` ends it: stars from the target, the best in `S.games.best['<id>:<level>']`, hearts
from `points / heart`. A game counts from its start (`onStart`), and its rewards are kept the moment it ends (`onScore`),
before the end card is closed.

- **`needs`** names every picture of the first screen (files, or emoji with a rendered icon). They are fetched and decoded
  while she looks at the card, and Start waits for them (four seconds at most). `node lag.mjs` checks on a slowed-down
  browser that nothing comes later; a new picture in a game goes into its `needs`.
- **`demo`** is the little film on the card, **`card`** the picture on the Play list, **`css`** its own styles.
- Rules that can be wrong (is there one answer? can it be solved?) live in a file without the page (`slideboard.js`,
  `cookierules.js`, `digboard.js`), so node can check thousands of boards.

## Voices

Lines are pre-recorded with Google Cloud Text-to-Speech, Chirp 3 HD voices: Lucky is **Fenrir**,
Tali is **Orus**, the frog is **Charon**. 5,273 MP3 files, ~64 MB. If a line has no clip
(a new line, or a changed name), the game automatically uses the device's built-in voice.

- **After editing texts** in `js/i18n.js`, `js/dialogs.js`, `js/comicstrips.js`, `js/mindlines.js`, `js/jokes.js`, `js/english.js`, `js/missions.js` or a game's `…_LINES`, run `node tools/gen-voices.mjs`.
  It records only new and changed lines and removes clips that are no longer used.
  The Google key is read from `.env.local` (`GOOGLE_TTS_KEY=...`). This file is git-ignored.
  Never commit or share it.
- **Google returned 429** (per-minute quota): wait a minute and run the script again.
- A word in the other language ("Привет!" on the English side) is read by that language's voice (`voiceLang` in
  `tools/tts.mjs`). A line in Ukrainian (it has і, ї, є or ґ) is read by the Ukrainian voice of the same character, on
  either side; what it has in brackets (what it means) is only shown, not spoken (`speechText` in `js/voicekey.js`).
  A line whose two sides sound the same shows no second line in the bubble.
- **Change a voice or pitch:** `js/voicekey.js` → `VOICES`. `rate` is the playback speed-up; higher means a higher voice.
  If you change `voice`, delete `audio/` and record everything again.
- **Compare voices:** `node tools/voice-trial.mjs`, then open `/voice-trial/`.

## Parents' area

- The parents' area opens with the default password from [`js/config.js`](../js/config.js) (`CONFIG.parent.password`)
  until a parent sets their own inside. Only the hash of that one is stored, on the device (`lucky-parent-v2`),
  and Start over keeps it. The recovery password (`CONFIG.parent.recovery`, also in the README) always works.
- Older versions let whoever opened ⚙️ first create the password, which could be the child. That data (`lucky-parent-v1`)
  is removed on start, so the default password works again after the update.
- **Turbo** mode removes all limits for testing and showing, with tools for levels, visitors, questions, naps,
  a new day, sayings, holidays and Lucky's rare tricks. The real progress is saved before Turbo and restored when it is
  switched off.

## Screen Time (iPhone)

- **Only this game in the browser:** Settings → Screen Time → Content & Privacy Restrictions →
  App Store, Media, Web & Games → Web Content → **Only Approved Websites** → add the game's address.
- **Time limit:** Screen Time → App Limits → Add Limit → **Websites** → the game's address.
- Don't switch Safari off completely: Home Screen web apps run on Safari and would stop opening too.

## Pictures

Worlds, characters and things are made by Python scripts for Blender (4.5 LTS), in `tools/render`: one script for each
world (`worlds/<id>.py`) on the shared kit (`kit.py`: materials, light, grass, trees, the camera), `bunny.py` and
`tali.py` for the friends, `icons.py`, `decor.py`, `holidays.py`, `care.py` (the tub, the nest), `wear_*.py` (clothes and
things in his paws), `who.py` and `games*.py`. More in [tools/render/README.md](../tools/render/README.md).

```bash
export BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
tools/render/run.sh worlds/garden.py /tmp/garden-day day 2 64     # render the layers (one Blender at a time)
node tools/render/pack.mjs garden-day /tmp/garden-day             # take them into img/ and js/sprites.js
node tools/render/grade.mjs garden                                # its evening and night, made from the day
```

- The camera and the units are the old picture's (400×700, the world 800 wide), so spots, decorations and saves fit.
- `softedge.mjs` melts the hard edge of a cloud that the side of the picture has cut; `thumbs.mjs` takes the small pictures
  of the places (with everything that isn't the world hidden).
- A world is a few layers (`far`, `ground`, `near`) and its things, each cut to its own box; `js/worlds/<id>.js` puts them
  together and keeps the names the scenes use.
- What Lucky wears is found by its name in `img/wear` (`js/wear3d.js`): `<id>-<layer>.webp`, `prop-<id>.webp`.
- Without a picture for the hour the nearest one is used; a world with no picture at all falls back to its drawing.

## Offline

The worker (`sw.js`) keeps a whole version at a time. `tools/files.mjs` (run by the deploy) lists every file with a
hash; the next version takes over from the old one only when each file is there and right, and files that haven't
changed are not downloaded again.

## Testing

The checks are in `tools/e2e` (Playwright with the installed Chrome; `BROWSER=webkit` for Safari's engine):

```bash
cd tools/e2e && npm i
node smoke.mjs        # start, care, talk, place, play, every sheet, small and big phones
node touch.mjs        # high fives, the handshake, the same place touched again and again, the hairdryer
node bath.mjs         # the bath: its three tools in every order, ◀ and other care in the middle of it, two fingers, a child who only looks
node comics.mjs       # the comics: every ending, her own words, her own comic, every picture there and every word in its bubble
node mind.mjs         # his wishes, calling him, the ball, the book
node stories.mjs      # all ten stories, each solved with its gesture
node pace.mjs         # the first minutes after opening: how much happens, nothing opens by itself
node tali.mjs         # his visit from the first step to the last
node together.mjs     # the eight games with Tali, each played to the end
node games.mjs        # the shell of the games, a bot plays the oldest: the card, the end, leaving, being tired, stars, a save with games that are gone
node chop.mjs         # … and one file for each of the others: bubbles, tower, slide, thieves, cookies, who, race, dance
node shelf.mjs        # the Play list on a slow phone: every picture there at once, only the cards on the screen move
node run.mjs          # the Big Run and Up to the Moon: two thumbs, the slide, what is shown once, the sign of a record, the Moon
node lag.mjs          # a slow phone: every picture of a game is there when it begins
node digboards.mjs    # every board of Carrot Tunnels can be solved
node saves.mjs        # games saved by earlier versions lose nothing
node offline.mjs      # no network, a cut-off download, an update
node upgrade.mjs      # the step from 1.21.1 to this version with a real save (`upgrade.mjs v2.3.0`: from that one)
node things.mjs       # moving things: the camera, the edge of the screen, holiday things, Lucky's way to them, two fingers
node limits.mjs       # nothing is closed to her: long play, waking him at night, Tali's list; and the parents' strict breaks
node time.mjs          # the clock: midnight, dates put ahead and back, a closed game, two copies, a full storage
node care.mjs          # his care by a child's hand: food held long, the sponge, leaving in the middle, double taps, a child who only looks
node exits.mjs         # the ways out of the games: Skip, ✕, two thumbs, tired, how to earn a badge
node events.mjs        # entering worlds, light, network; greetings, windows, questions, the frog, the surprise
node monkey.mjs 1 2   # a random hand (each number is a run that can be repeated): taps and drags everything, looks for what breaks
node edges.mjs        # the seams: light and season changing while she plays, a check-up, naps, washing, two copies open
```

Each takes the names of its blocks as arguments; `PICS=1` saves pictures, `DEVICE=se` or `i15app` changes the phone,
`PAR=2` runs fewer pages at a time (on a busy computer pages load slowly and the checks that wait fail).
When changing speech or audio code, check on a real iPhone: first-tap audio unlock, silent switch,
switching to another app and back (the sound must come back on the next tap), returning after a call, and offline mode.
In Turbo mode the waits inside missions are 2 seconds, which is handy for checking them by hand.
Lucky sleeps from 22:00 to 07:00 in the browser's time zone, so run such scripts in daytime or set `timezoneId` (or
Playwright's fake clock) to a daytime hour; at night most checks only see the sleep screen. For a holiday's own day,
`context.clock.install({ time })` and then `clock.resume()` start the browser on that date with time running.
With `?debug`, `window.game` has hooks for tests (`game(id)` starts any game, `now()` tells what is on
the screen).
