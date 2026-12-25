// The things of Lucky's care, round him in his own picture's units (tools/render/care.py → img/care): the tub and its
// foam, the sponge, the mud, the nest with what she puts in it. Pure pictures; what happens is in main.js.
import { SPRITES } from './sprites.js';

const S = SPRITES.care || {};
export const has = (k) => !!S[k];
export const pic = (k) => { if (!S[k]) return ''; const [x, y, w, h] = S[k]; return `<image href="img/care/${k}.webp" x="${x}" y="${y}" width="${w}" height="${h}"/>`; };
// a small thing as an <img> of its own (what follows the finger, what flies): its width in px
export const img = (k, cls, w) => (S[k] ? `<img class="${cls}" src="img/care/${k}.webp" alt="" draggable="false" style="width:${w}px">` : '');

export const TUB = has('tub-back') && has('tub-front');
export const NEST = has('nest-back') && has('nest-front');
export const tub = () => [`<g class="cr-in">${pic('tub-back')}</g>`, `<g class="cr-foam"></g><g class="cr-in">${pic('tub-front')}</g>`];
// a splash of mud on his fur
export const mud = (x, y, i) => { const k = 'mud' + (i % 3), w = 38, h = has(k) ? (w * S[k][3]) / S[k][2] : 0; return has(k) ? `<image href="img/care/${k}.webp" x="${(x - w / 2).toFixed(1)}" y="${(y - h / 2).toFixed(1)}" width="${w}" height="${h.toFixed(1)}"/>` : `<ellipse cx="${x}" cy="${y}" rx="12" ry="7" fill="#8A5A34" opacity=".85"/>`; };
// a heap of foam where the sponge went: it stays on the fur till he is rinsed
export const foam = (x, y, i) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(0.5 + ((i * 7) % 5) * 0.09).toFixed(2)})"><g class="cr-puff">${pic(`foam${i % 4}`)}</g></g>`;
export const foamHat = () => `<g class="cr-puff cr-hat">${pic('foamhat')}</g>`;
export const towel = () => `<g class="cr-towel">${pic('towel')}</g>`;
// the nest: picks = what she has put in so far (bedding, pillow, toy). The pillow and the toy stand in the nest at his
// two sides, before him: what she has chosen is there to be seen
export const nest = ([bed, pillow, toy] = []) => {
  const last = toy ? 'toy' : pillow ? 'pillow' : bed ? 'bed' : 'nest'; // only the newest one drops in, the rest lie still
  const g = (k, cls, html) => `<g class="${cls}${k === last ? '' : ' still'}">${html}</g>`;
  return [
    g('nest', 'cr-in', pic('nest-back')) + (bed ? g('bed', 'cr-drop', pic(bed + '-back')) : ''),
    (pillow ? `<g transform="translate(20 -20)">${g('pillow', 'cr-drop', pic('pillow-' + pillow))}</g>` : '') + (toy ? `<g transform="translate(-22 -20)">${g('toy', 'cr-drop', pic('toy-' + toy))}</g>` : '')
      + g('nest', 'cr-in', pic('nest-front')) + (bed ? g('bed', 'cr-drop', pic(bed + '-front')) : '')];
};
