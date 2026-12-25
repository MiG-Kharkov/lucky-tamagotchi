// Lucky's clothes and the things he holds, laid from rendered pictures (tools/render/wear_*.py → img/wear). A thing that
// isn't rendered keeps its drawing (wardrobe.js, art.js). The picture's name says all there is to know:
//   <id>-<layer>          a piece of clothing in one layer of the drawing: back, body, under, over, neck, head
//   <id>_<n>-<layer>      the same in the colour of the belt number n (0…7, i18n.js BELTS)
//   prop-<id>             a thing he holds or wears for a moment; prop-<id>_<hex> or _<n> in the colour asked for
//   …__<class>            a part of it that moves by itself: the picture sits in a <g class="<class> amb">, above the still one
//                         (.amb: still when the phone asks for less motion)
import { SPRITES } from './sprites.js';
import { BELTS } from './i18n.js';

const S = SPRITES.wear || {}, LAYERS = ['back', 'body', 'under', 'over', 'neck', 'head'];
const image = (k) => { const [x, y, w, h] = S[k]; return `<image href="img/wear/${k}.webp" x="${x}" y="${y}" width="${w}" height="${h}"/>`; };
const parts = {}; // name → its moving parts
for (const k of Object.keys(S)) { const [name, cls] = k.split('__'); if (cls) (parts[name] ||= []).push([k, cls]); }
const pic = (name) => (S[name] ? image(name) : '') + (parts[name] || []).map(([k, cls]) => `<g class="${cls} amb">${image(k)}</g>`).join('');

export function wear3d(id, belt) {
  const n = BELTS.findIndex((b) => b.color === belt), out = {};
  for (const l of LAYERS) { const svg = pic(`${id}_${n}-${l}`) || pic(`${id}-${l}`); if (svg) out[l] = svg; }
  return Object.keys(out).length ? out : null;
}
export const prop3d = (id, arg) => (/^(string|number)$/.test(typeof arg) && pic(`prop-${id}_${String(arg).replace('#', '').toLowerCase()}`)) || pic(`prop-${id}`) || null;
