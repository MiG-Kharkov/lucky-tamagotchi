# Rendering the game's pictures

The characters, worlds and icons are modelled by scripts in Blender (Cycles) and shipped as transparent WebP layers, so
the phone only shows pictures: real fur, grass and light, and nothing to compute or download later.

| File | What |
|---|---|
| `kit.py` | the 200×210 sheet of the characters, studio light, melted shapes (`blob`), painted skin, fur |
| `world.py` | the 800×980 picture of a world, its light (day, dusk, night, snow, snownight), grass, trees, clouds, scatter |
| `bunny.py`, `tali.py` | the two characters, a layer for each part that moves |
| `worlds/<id>.py` | one world each (`hideout.py`: Lucky's hideout, the room of the tricky games, one picture) |
| `icons.py`, `decor.py`, `holidays.py`, `care.py` | the icons, her decorations, the holidays' things, the tub and the nest |
| `wear_head.py`, `wear_body.py` | what Lucky wears and holds; the name of a picture says where it goes (`js/wear3d.js`) |
| `games.py`, `games_run.py`, `who.py` | pieces of the games: the runner's Lucky and ground, pads, the bunnies of Who's Who? |
| `games_props.py`, `games_layers.py`, `games_items.py` | bubbles, cookies and the ice pond; the layers, stand and hook of the cake tower; seasonal things as icons |
| `games_new.py`, `games_ninja.py`, `games_skate.py` | the animals of the games (friends, the flying hedgehog, the carrot thieves); Lucky the ninja and Lucky on the ice, made from the runner's Lucky (`games_run.py`); taken in with `take.mjs` |
| `run.sh` | renders, one Blender at a time: `BLENDER=… ./run.sh worlds/garden.py /tmp/g day 0.75 24` |
| `preview.mjs` | the layers put together: `LUCKY=1 node preview.mjs /tmp/g /tmp/g.png` |
| `pack.mjs` | takes the layers into the game: `node pack.mjs garden-day /tmp/g` → `img/garden-day/`, `js/sprites.js` |
| `take.mjs` | takes single pieces of the games in: `node take.mjs /tmp/out [names]` → `img/games/`, `js/sprites.js` |
| `grade.mjs` | dusk and night made from the day's pictures, for a world whose own aren't rendered |
| `thumbs.mjs` | the small pictures of the worlds in the Collection (only the world: words, buttons and guests are hidden) |
| `softedge.mjs` | melts the straight side of a cloud that the edge of the picture has cut |
| `holes.mjs` | fills the black left on the ground under the things that stand on it (the running games draw the ground alone); it belongs to the worlds she can run through: `img/<world>-day/ground.webp`. For an evening picture say how dark a hole is and where to look: `--dark=34 --min=60 "--in=x0,y0,x1,y1;…"`, or real shadows are filled too |
| `appicon.mjs` | the app's icon and the bunny of the waking-up screen, from Lucky as the game draws him |

## A world

- **The picture** is x −200…600, y −200…780 in the units of the old 400×700 drawings; Lucky sits at x 200, y 418–664
  (his feet about y 655). A phone shows about x 0…400 when the camera looks at him; dragging the picture shows the rest.
  The dock covers y > 700. Saved decorations and holiday things lie on the old sheet's coordinates: keep the ground where
  the drawing had it (the horizon may move by a few units).
- **Sizes:** `W.G(x, y)` is the point of the ground seen at the drawing's (x, y). At Lucky's feet 1 m is 100 units, so he
  is a two-metre bunny: things next to him are big and simple, not true to scale.
- **Layers:** `far`, `ground`, `near` (only at the very bottom edge, soft, thin where Lucky and the dock are) and one group
  for every thing that answers a tap, named after it. Things keep the old drawing's place (within ~40 units) unless they
  were cramped: then spread them over the wider picture, but leave each at least partly inside x 0…400.
- **The sky** is a gradient in `js/worlds/<id>.js`, with a glow for the sun or the moon; clouds are rendered (`cloud`).
- **Leave room:** the middle (x 90–310, y 200–420) is where words appear, x 80–320 is Lucky. Calm ground under him.
- **Light:** outdoor worlds need `day`; `grade.mjs` makes the evening from it. Render `night` where windows and lanterns must
  glow; places without a sky
  (a hall, the sea bed, space) one look, called `day`. Preview at px 0.75, samples 24. Final: px 2, samples 56.
  All the layers of one look together: under ~900 KB.
- **`js/worlds/<id>.js`** puts it together: `<g class="lay-far">`, `lay-mid`, `lay-cloud`, `lay-sky` slide against each other.
  Every `data-tap` name, inner class and id that the reactions or the world's CSS use (js/antics.js, js/zones/*.js, css)
  must still be there: a rendered piece takes the drawing's place inside the same group, with an invisible shape for the
  finger (`shape(at.name)`); what moves on its own (a beam, a flame, a bird) stays a separate piece or a small drawing.
