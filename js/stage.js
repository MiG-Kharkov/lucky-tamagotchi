// The picture of a world for the stage. A rendered world (tools/render/worlds) is a stack of layers and things from
// img/<world>-<light>/; it is twice as wide as the screen, so the camera can look round. The others are the older
// drawings, stretched past their sheet so that they reach the edges of a tall screen.
//   stage(key, { light, winter }) → { back, near, top, lit, wide }: the svg behind everybody, the one over everybody,
//   the colour of the sky's top, whether the picture has its own evening light, how far the camera may turn
import { scene } from './art.js';
import { SPRITES } from './sprites.js';
import { WORLDS3D } from './worlds3d.js';

const OPEN = '<svg viewBox="0 0 400 700" xmlns="http://www.w3.org/2000/svg">';

// the light a world has a picture for, nearest to the one outside
function dress(key, { light, winter }) {
  const has = (l) => !!SPRITES[`${key}-${l}`];
  const want = winter ? [light === 'day' ? 'snow' : 'snownight', 'snow', light] : [light];
  return [...want, 'dusk', 'day'].find(has);
}

export function stage(key, now) {
  const W = WORLDS3D[key], look = W && dress(key, now);
  if (!look) return stretched(key);
  const at = SPRITES[`${key}-${look}`];
  // a layer or a thing, where the render had it; a thing's transparent corners don't take taps, its shape (hit) does
  const im = (n, extra = '') => { const p = at[n]; return p ? `<image href="img/${key}-${look}/${n}.webp" x="${p[0]}" y="${p[1]}" width="${p[2]}" height="${p[3]}" pointer-events="none" ${extra}/>` : ''; };
  const w = W({ im, look, at, snow: look.startsWith('snow'), night: look.endsWith('night'), dusk: look === 'dusk' });
  return { back: OPEN + w.back + '</svg>', near: OPEN + (w.near ?? `<g class="lay-near">${im('near')}</g>`) + '</svg>', top: w.top, lit: true, light: w.light ?? (look.endsWith('night') ? 'night' : look === 'dusk' ? 'dusk' : 'day'), wide: w.wide ?? 1, air: w.air };
}

// the same place as one still picture that fills its box (the sleep screen, a new world's window)
export function picture(key, now) {
  const s = stage(key, now);
  if (!s.lit) return scene(key);
  const inside = (svg) => svg.replace(/^<svg[^>]*>|<\/svg>$/g, '');
  return `<svg viewBox="0 0 400 700" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">${inside(s.back)}${inside(s.near)}</svg>`;
}
// only a world's sky with its clouds (the running game draws the rest itself)
export function skyOf(key, now = { light: 'day', winter: false }) {
  const s = stage(key, now), d = new DOMParser().parseFromString(s.back, 'image/svg+xml').documentElement;
  d.querySelectorAll('.lay-far, .lay-mid, .lay-near').forEach((e) => e.remove());
  d.setAttribute('preserveAspectRatio', 'xMidYMax slice');
  // names of its own: the scene under the game has the same gradients in another light, and the first one on the page wins
  return new XMLSerializer().serializeToString(d).replace(/\bid="([^"]+)"/g, `id="$1-${now.light}"`).replace(/url\((?:&quot;|")?#([^)"&]+)(?:&quot;|")?\)/g, `url(#$1-${now.light})`);
}
// a small picture of a place for the collection (img/thumbs, made by tools/render/thumbs.mjs)
// in winter the garden's picture has its snow too: the tile must look like the place she comes to
export const thumb = (id, now) => { const key = now?.winter && SPRITES.thumbs?.[id + '-snow'] ? id + '-snow' : id; return (SPRITES.thumbs?.[key] ? `<img src="img/thumbs/${key}.webp" alt="" loading="lazy" draggable="false">` : scene(id)); };

function stretched(key) {
  let s = scene(key).replace(/ preserveAspectRatio="[^"]*"/, '');
  const top = /<stop offset="0" stop-color="(#[0-9A-Fa-f]{6})"/.exec(s)?.[1];
  s = s.replace(/<rect ([^>]*)\/>/g, (m, a) => {
    const g = (n) => Number(new RegExp(`(?:^|\\s)${n}="(-?[\\d.]+)"`).exec(a)?.[1] || 0), y = g('y'), h = g('height');
    if (g('width') < 400) return m;
    if (y <= 0 && h >= 700) return `<rect x="-6" y="-200" ${a.replace(/(^|\s)(x|y|width|height)="[^"]*"/g, '')} width="412" height="1000"/>`;
    return y + h >= 698 ? `<rect ${a.replace(/(^|\s)height="[^"]*"/, '')} height="${h + 100}"/>` : m;
  }).replace(/V700(\s*H)/g, 'V800$1').replace(/V700Z/g, 'V800Z');
  return { back: s, near: '', top, lit: false, wide: 0 };
}
