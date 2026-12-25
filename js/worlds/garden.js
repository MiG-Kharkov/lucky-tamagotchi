import { hit, sky, glow, starry, clouds } from './kit.js';

// A meadow with an apple tree, a dry-stone wall and a cottage far off; snow and lights in the tree at Christmas
export default function garden({ im, at, snow, night, dusk }) {
  const S = night ? [[0, '#0C1440'], [0.55, '#24336F'], [1, '#5E6AA8']] : dusk ? [[0, '#5B6FB8'], [0.45, '#D88FA6'], [0.8, '#FFB98A'], [1, '#FFE0B0']] : snow ? [[0, '#7FB2E0'], [0.6, '#BFDDF3'], [1, '#EEF4FA']] : [[0, '#4FA6E8'], [0.55, '#9AD3F6'], [1, '#E6F5FB']];
  const sunAt = dusk ? [300, 372] : [286, 118];
  const lamp = night
    ? `${starry(46)}<g data-tap="moon">${glow('gm', 290, 40, 120, '#DCE6FF', 0.55)}<circle cx="290" cy="40" r="27" fill="#FBF6E3"/><circle cx="281" cy="34" r="5" fill="#E7DFC6"/><circle cx="298" cy="48" r="7" fill="#EAE2CB"/><circle cx="296" cy="30" r="3" fill="#E7DFC6"/></g>`
    : `<g data-tap="sun">${glow('gs', ...sunAt, dusk ? 210 : 165, dusk ? '#FFD08A' : '#FFF3C2', 0.95)}<circle cx="${sunAt[0]}" cy="${sunAt[1]}" r="${dusk ? 30 : 25}" fill="${dusk ? '#FFE9B8' : '#FFFBEA'}"/></g>`;
  return {
    top: S[0][1],
    back: `<g class="lay-sky">${sky('gsky', S)}${lamp}</g>
      <g class="lay-cloud">${clouds(im, at)}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}<g data-tap="tree">${im('tree')}<path d="M-30 520 L-34 380 L-190 330 L-150 170 L30 130 L150 190 L160 300 L60 350 L30 400 L24 520Z" ${hit}/></g>
      ${snow ? '' : [[24, 556], [60, 600], [330, 560], [378, 596], [350, 648], [44, 650], [470, 560], [540, 620], [-90, 600]].map(([x, y]) => `<g data-tap="flower"><circle cx="${x}" cy="${y}" r="17" ${hit}/></g>`).join('')}</g>`,
    air: snow ? 'snow' : night ? 'fireflies' : 'petals',
  };
}
