// The holiday things in the worlds, laid from rendered pictures (tools/render/holidays.py → img/holiday).
// hol(id, …) gives the svg inside a thing: the same coordinates, size and ground point as its old drawing in art.js,
// with the classes the reactions and the CSS move (.ev-lid, .ev-star, .ev-orn, .ev-flame, .ev-bob, .ev-spray, …).
// It is null when the thing isn't rendered; then art.js draws it as before. The pictures take no taps: a transparent
// shape under them does.
import { SPRITES } from './sprites.js';

const S = SPRITES.holiday || {};
const pic = (k, extra = '') => { const p = S[k]; return p ? `<image href="img/holiday/${k}.webp" x="${p[0]}" y="${p[1]}" width="${p[2]}" height="${p[3]}" pointer-events="none"${extra}/>` : ''; };
const box = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent"/>`;
const g = (cls, inner) => `<g class="${cls}">${inner}</g>`;
const rot = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * 360, i)).join('');

// the colours the scenes ask for → the looks that are rendered
const LOOK = { '#E2313B': 'red', '#2E9E4E': 'green', '#9BE15D': 'green', '#4D9BFF': 'blue', '#36C5F0': 'blue', '#B5E8FF': 'blue', '#FF5FA2': 'pink', '#FFB3D6': 'pink', '#FF8FC0': 'rose',
  '#8B6CFF': 'violet', '#B78CFF': 'violet', '#FFD23F': 'yellow', '#FF8A1F': 'orange' };

// where the flames, lamps and drops are on the pictures (marks.json of the render)
const LAMPS = [[-26.7, 24.7], [-6.9, 29.3], [15.9, 25.5], [29.3, 19.3], [-20.2, 13], [-2.7, 15.1], [15.4, 11.8], [-14.1, 0.9], [0.3, 1], [13.7, -1.7], [-8.9, -11.7], [1.9, -12.9], [10.7, -15.1], [-4.5, -24.6], [6.7, -28.1]];
const FLAMES = [[-10, -29], [0, -29], [10, -29]];
const glow = (id, c) => `<defs><radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset=".4" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>`;
const lamp = ([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="url(#h3lamp)"/><circle cx="${x}" cy="${y}" r="1" fill="#FFF7DC"/>`;
const flame = ([x, y]) => g('ev-flame', `<circle cx="${x}" cy="${y - 5}" r="11" fill="url(#h3flame)"/><path d="M${x} ${y - 11.5} q4.6 6 2.9 9.4 q-1.1 2.3 -2.9 2.3 q-1.8 0 -2.9 -2.3 q-1.7 -3.4 2.9 -9.4z" fill="#FF9A2E"/><path d="M${x} ${y - 7.6} q2.4 3.4 1.5 5.4 q-.6 1.4 -1.5 1.4 q-.9 0 -1.5 -1.4 q-.9 -2 1.5 -5.4z" fill="#FFF4BE"/>`);
const string = (x, y) => `<path d="M0 0 C-4 -9 3 -18 ${x} ${y}" stroke="#F6EEE2" stroke-width=".9" fill="none" opacity=".9"/>`;
// one spark of a firework: a thin tail and a bright head
const spark = (a, r, c) => `<g transform="rotate(${a})"><path d="M0 -7 Q1.3 ${-r * 0.7} 0 ${-r} Q-1.3 ${-r * 0.7} 0 -7Z" fill="${c}"/><circle cy="${-r}" r="1.7" fill="#fff"/></g>`;

const ART = {
  tree: ({ star }) => box(-34, -48, 68, 88) + pic('tree') + glow('h3lamp', '#FFCF73') + g('ev-orn', LAMPS.map(lamp).join('')) + g('ev-star' + (star ? '' : ' off'), pic('tree-star')),
  present: ({ look }) => box(-19, -28, 38, 44) + pic('present_' + look) + g('ev-lid', pic(`present_${look}-lid`)),
  snowman: () => box(-30, -44, 60, 80) + pic('snowman'),
  clock: () => box(-24, -26, 48, 62) + pic('clock'),
  balloon: ({ look }) => box(-12, -60, 27, 58) + string(1, -27) + g('ev-bob', pic('balloon_' + look)),
  burst: ({ c }) => rot(14, (a) => spark(a, 27, c)) + rot(9, (a) => spark(a + 13, 16, '#FFF1C4')) + '<circle r="3.4" fill="#fff"/>',
  year: ({ year, x, y }) => { const d = [...String(year)]; return d.every((n) => S['digit_' + n]) ? g('ev-year', d.map((n, i) => `<g transform="translate(${x + (i - (d.length - 1) / 2) * 30} ${y + (i % 2 ? 2 : -2)}) rotate(${i % 2 ? 4 : -4})">${pic('digit_' + n)}</g>`).join('')) : null; },
  cake: () => box(-34, -28, 68, 62) + pic('cake') + glow('h3flame', '#FFC45A') + FLAMES.map(flame).join(''),
  heart: ({ look }) => box(-16, -64, 36, 62) + string(2, -25) + g('ev-bob', pic('heart_' + look)),
  drift: ({ look, x, y, s }) => `<g transform="translate(${x} ${y}) scale(${s * 0.66}) translate(-2 45)">${pic('heart_' + look)}</g>`,
  mailbox: () => box(-20, -34, 46, 74) + pic('mailbox'),
  clover: ({ r }) => dot(r * 2.2) + `<g transform="scale(${r / 5})">${pic('clover')}</g>`,
  egg: ({ look }) => box(-13, -16, 26, 31) + pic('egg_' + look),
  chick: () => dot(14, -2) + pic('chick-shade') + g('ev-bob', pic('chick')),
  basket: () => box(-27, -26, 54, 44) + pic('basket') + g('ev-inbasket', pic('basket-eggs')) + pic('basket-front'),
  elephant: () => box(-42, -26, 82, 62) + pic('elephant') + `<g class="ev-spray" fill="#7FD3F5">${[[-1, -2, 2.4], [4, -9, 1.9], [-5, -11, 2.1], [8, -4, 1.6], [-9, -5, 1.7]].map(([dx, dy, r]) => `<circle cx="${-35 + dx}" cy="${-24 + dy}" r="${r}"/>`).join('')}</g>`,
  bowl: () => box(-25, -8, 50, 28) + pic('bowl') + `<g transform="translate(0 -.6) scale(.86 .31)">${g('ev-petals', pic('petals'))}</g>`,
  gun: ({ look, flip }) => box(-22, -22, 46, 42) + `<g transform="scale(${-flip} 1)">${pic('gun_' + look)}</g>`,
  bucket: ({ look }) => box(-16, -24, 32, 40) + pic('bucket_' + look),
  sunflower: ({ h }) => box(-17, -h - 19, 34, h + 23) + `<g transform="translate(0 2) scale(1 ${h / 50}) translate(0 -2)">${pic('sunflower')}</g><g transform="translate(0 ${-h})">${g('ev-sfhead', pic('sunhead'))}</g>`,
  wheat: () => box(-22, -58, 44, 62) + pic('wheat-shade') + g('ev-stalks', pic('wheat')) + pic('wheat-ribbon'),
  flag: () => box(-6, -62, 44, 66) + pic('flag') + g('ev-wave', pic('flag-wave')),
  pumpkin: () => box(-28, -28, 56, 52) + pic('pumpkin'),
  bat: () => dot(20) + g('ev-wing', pic('bat')) + pic('bat-body'),
  ghost: () => box(-18, -18, 36, 34) + pic('ghost'),
  cauldron: () => box(-30, -16, 60, 44) + pic('cauldron') + `<g class="ev-brew" fill="#C9F7A0">${[[-9, -8, 3.2], [5, -10, 2.6], [13, -6, 2.1]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`,
};
// the taps of the things that are one plain picture
const dot = (r, cy = 0) => `<circle cy="${cy}" r="${r}" fill="transparent"/>`;
const HIT = { cane: box(-6, -16, 26, 44), sleigh: box(-4, -22, 110, 44), rose: box(-12, -30, 24, 44), tulip: box(-10, -34, 20, 36), plumeria: box(-14, -16, 28, 22), cupcake: dot(15), varenyky: dot(17), sweet: dot(13), corn: dot(11), kalyna: dot(17, -4) };
// what each needs to be there; the others are one picture of their own name (and look)
const NEEDS = { drift: 'heart', burst: null, year: null };

export function hol(id, o = {}) {
  const look = o.look ?? LOOK[o.c], key = id in NEEDS ? NEEDS[id] : id;
  if (key && !S[key] && !S[`${key}_${look}`]) return null;
  return ART[id] ? ART[id]({ ...o, look }) : (HIT[id] || '') + pic(o.c ? `${id}_${look}` : id);
}

// a hat for each of the two sheep of the irish hills: f(x, y, size, which) where their heads are
const SHEEP = SPRITES['irish-day'] ? [[57, 458, 0.55], [421, 492, 0.85]] : [[52, 458, 0.55], [271, 519, 0.5]];
export const onSheep = (f) => SHEEP.map(([x, y, s], i) => f(x, y, s, i)).join('');
