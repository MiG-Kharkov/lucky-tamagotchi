// The decorations a child places in the worlds, drawn from rendered layers (tools/render/decor.py → img/decor).
// Each keeps the old drawing's viewBox (art.js), so size, place and the reactions' moves fit as before; the classes the
// reactions and CSS move are the old ones: .swing-seat, .egg-body, .balloon-bob, .flame, .twinkle. New for CSS:
//   .dec-shade   the shadow of a thing that can fly off (ball, rocket, balloon)
//   .chest-lid, .chest-open   the lid down (seen) and up (hidden until something shows it)
//   .pond-frog (.amb: still when the phone asks for less motion), .egg-crack (hidden), .lantern-glow
//   the pictures take no taps: the whole box does (.pl), as it always did
import { SPRITES } from './sprites.js';

let n = 0;
const has = (k) => !!SPRITES.decor?.[k];
const pic = (k, extra = '') => { if (!has(k)) return ''; const [x, y, w, h] = SPRITES.decor[k]; return `<image href="img/decor/${k}.webp" x="${x}" y="${y}" width="${w}" height="${h}" pointer-events="none" ${extra}/>`; };
const g = (cls, inner, extra = '') => `<g class="${cls}" ${extra}>${inner}</g>`;
const shade = (id) => g('dec-shade', pic(`${id}-shade`));
// a small four-pointed glint
const glint = (x, y, r, c = '#FFF6CF') => `<path class="twinkle" d="M${x} ${y - r} Q${x + r * 0.14} ${y - r * 0.14} ${x + r} ${y} Q${x + r * 0.14} ${y + r * 0.14} ${x} ${y + r} Q${x - r * 0.14} ${y + r * 0.14} ${x - r} ${y} Q${x - r * 0.14} ${y - r * 0.14} ${x} ${y - r}Z" fill="${c}"/>`;

// viewBox size, and what is in it when there is more than one picture
const ART = {
  bowl: [100, 64], hutch: [120, 124], rainbow: [200, 104], tent: [120, 100], snowman: [70, 110], igloo: [120, 80], castle: [120, 110],
  trampoline: [120, 70], mushroom: [100, 100], telescope: [70, 100],
  // warm light round the paper
  lantern: [60, 120, () => { const u = `dl${n++}`; return `<defs><radialGradient id="${u}"><stop offset=".3" stop-color="#FFB45E" stop-opacity=".5"/><stop offset=".62" stop-color="#FFB45E" stop-opacity=".16"/><stop offset="1" stop-color="#FFB45E" stop-opacity="0"/></radialGradient></defs><circle class="lantern-glow" cx="30" cy="62" r="50" fill="url(#${u})" pointer-events="none"/>${pic('lantern')}`; }],
  ball: [60, 64, () => shade('ball') + pic('ball')],
  rocket: [60, 120, () => shade('rocket') + g('flame', pic('rocket-flame')) + pic('rocket')],
  pond: [140, 60, () => pic('pond') + g('pond-frog amb', pic('pond-frog'))],
  chest: [90, 72, () => g('chest-open', pic('chest-open'), 'opacity="0"') + pic('chest') + g('chest-lid', pic('chest-lid')) + glint(29, 25, 4.5)],
  dinoEgg: [64, 80, () => pic('dinoEgg') + g('egg-body', pic('dinoEgg-egg') + '<path class="egg-crack" opacity="0" d="M14 34 l6 5 5 -7 6 8 5 -6 6 7 6 -5" fill="none" stroke="#6B4A2E" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>') + pic('dinoEgg-front')],
  swing: [100, 112, () => pic('swing') + g('swing-seat', pic('swing-seat'))],
  balloon: [80, 112, () => shade('balloon') + g('balloon-bob amb', pic('balloon'))],
};

// the decoration as an svg, or null when it isn't rendered
export function decor3d(id) {
  if (!ART[id] || !has(id)) return null;
  const [w, h, art] = ART[id];
  return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${art ? art() : pic(id)}</svg>`;
}
