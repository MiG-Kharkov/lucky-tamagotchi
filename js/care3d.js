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
// what she rinses him with
export const shower = () => `<svg viewBox="0 0 80 92" width="70" class="shower" aria-hidden="true"><defs><linearGradient id="shA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFB3D6"/><stop offset="1" stop-color="#F0568F"/></linearGradient><linearGradient id="shB" x1="0" x2="1"><stop offset="0" stop-color="#F4F7FF"/><stop offset="1" stop-color="#B9C7E6"/></linearGradient></defs>
  <path d="M58 6c14 0 18 12 14 26" fill="none" stroke="url(#shB)" stroke-width="9" stroke-linecap="round"/><path d="M58 6C44 6 40 16 40 30" fill="none" stroke="url(#shB)" stroke-width="9" stroke-linecap="round"/>
  <path d="M10 56c0-18 13-30 30-30s30 12 30 30z" fill="url(#shA)"/><path d="M20 48c2-9 8-14 16-15" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/><rect x="6" y="54" width="68" height="11" rx="5.5" fill="#fff"/>
  <g fill="#6EC6FF"><circle cx="18" cy="74" r="3.2"/><circle cx="33" cy="80" r="3.2"/><circle cx="48" cy="74" r="3.2"/><circle cx="62" cy="80" r="3.2"/></g></svg>`;
// what she dries him with: it blows to the left (it is mirrored on his other side)
export const dryer = () => `<svg viewBox="0 0 92 84" width="78" class="dryer" aria-hidden="true"><defs><linearGradient id="drA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9B6FF"/><stop offset="1" stop-color="#8B6CFF"/></linearGradient><linearGradient id="drB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6E4FE0"/><stop offset="1" stop-color="#A48CFF"/></linearGradient></defs>
  <path d="M52 40l8 34q1 6-6 7h-6q-6 0-6-6l-3-33z" fill="url(#drB)"/><path d="M52 80q14 4 22 0" stroke="#5B4A6E" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M16 12h40q26 2 26 18T56 48H16z" fill="url(#drA)"/><rect x="5" y="9" width="14" height="42" rx="5" fill="#4C3B63"/><path d="M26 19h28q10 1 14 5" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".6"/>
  <circle cx="60" cy="31" r="7" fill="#fff" opacity=".9"/><path d="M60 27v8M56 31h8" stroke="#8B6CFF" stroke-width="2.200" stroke-linecap="round"/><rect x="45" y="54" width="9" height="13" rx="4" fill="#FF8FBE"/></svg>`;
// a wet lock of fur: gone where the warm air has been
export const wet = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0 -13C6 -4 10 1 10 7A10 10 0 0 1 -10 7C-10 1 -6 -4 0 -13Z" fill="#8FD0FF" fill-opacity=".82" stroke="#fff" stroke-width="2"/><ellipse cx="-3.500" cy="6" rx="2.200" ry="3.600" fill="#fff" opacity=".85"/></g>`;
export const towel = () => `<g class="cr-towel">${pic('towel')}</g>`;
// the nest: picks = what she has put in so far (bedding, pillow, toy). The pillow and the toy stand in the nest at his
// two sides, before him: what she has chosen is there to be seen
export const nest = ([bed, pillow, toy] = [], still = false, put = -1) => {
  // only the newest one drops in, the rest lie still
  const last = still ? '' : put >= 0 ? ['bed', 'pillow', 'toy'][put] : toy ? 'toy' : pillow ? 'pillow' : bed ? 'bed' : 'nest';
  const g = (k, cls, html) => `<g class="${cls}${k === last ? '' : ' still'}">${html}</g>`;
  return [
    g('nest', 'cr-in', pic('nest-back')) + (bed ? g('bed', 'cr-drop', pic(bed + '-back')) : ''),
    (pillow ? `<g transform="translate(20 -20)">${g('pillow', 'cr-drop', pic('pillow-' + pillow))}</g>` : '') + (toy ? `<g transform="translate(-22 -20)">${g('toy', 'cr-drop', pic('toy-' + toy))}</g>` : '')
      + g('nest', 'cr-in', pic('nest-front')) + (bed ? g('bed', 'cr-drop', pic(bed + '-front')) : '')];
};
