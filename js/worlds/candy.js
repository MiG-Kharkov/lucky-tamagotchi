import { hit, sky, glow, starry, clouds } from './kit.js';

// Strawberry-icing hills with cream on top, a biscuit path to the ice-cream mountain, swirl lollipops; at night the gumdrops glow
export default function candy({ im, at, night, dusk }) {
  const S = night ? [[0, '#150F45'], [0.5, '#3C2C82'], [0.8, '#7E58B4'], [1, '#B688CC']] : dusk ? [[0, '#5D57B4'], [0.5, '#D584B4'], [0.82, '#FFB594'], [1, '#FFE0B0']] : [[0, '#7FA8F0'], [0.5, '#C9BDF6'], [0.84, '#FFD9E6'], [1, '#FFF0E2']];
  const sunAt = dusk ? [120, 372] : [236, 62];
  const lamp = night
    ? `${starry(44, 5)}<g data-tap="moon">${glow('cm', 246, 44, 120, '#FFE3F4', 0.5)}<circle cx="246" cy="44" r="25" fill="#FFF3DC"/><circle cx="238" cy="38" r="5" fill="#F2DDC4"/><circle cx="254" cy="52" r="6.5" fill="#F2DDC4"/><circle cx="252" cy="34" r="3" fill="#F2DDC4"/></g>`
    : `<g data-tap="sun">${glow('cs', ...sunAt, dusk ? 200 : 150, dusk ? '#FFD9A0' : '#FFF6DC', 0.95)}<circle cx="${sunAt[0]}" cy="${sunAt[1]}" r="${dusk ? 28 : 23}" fill="${dusk ? '#FFEFC4' : '#FFFDF0'}"/></g>`;
  // sugar sparkles in the air
  const sparkles = [[60, 60], [352, 96], [196, 176], [24, 236], [372, 262], [150, 20]].map(([x, y], i) => `<path class="twinkle t${i % 3}" d="M${x} ${y - 7} l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#fff" opacity=".9"/>`).join('');
  // a lollipop: its round head and the stick take the finger; it bounces from the ground
  const lolly = (n) => { const p = at[n], r = p[2] / 2, x = p[0] + r; return `<g data-tap="lolly" style="transform-origin:50% 100%">${im(n)}<circle cx="${x}" cy="${p[1] + r}" r="${r + 3}" ${hit}/><rect x="${x - 12}" y="${p[1] + r}" width="24" height="${p[3] - r}" ${hit}/></g>`; };
  return {
    top: S[0][1],
    back: `<g class="lay-sky">${sky('csky', S)}${lamp}${night ? '' : sparkles}</g>
      <g class="lay-cloud">${clouds(im, at)}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}${['lolly2', 'lolly3', 'lolly1', 'lolly0'].map(lolly).join('')}</g>`,
    air: night ? 'fireflies' : 'pollen',
  };
}
