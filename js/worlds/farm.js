import { hit, sky, glow, starry, clouds } from './kit.js';

// The carrot farm: a red barn and a silo, wheat with a scarecrow in it, the carrot bed, a haystack, a hen
export default function farm({ im, at, night, dusk }) {
  const S = night ? [[0, '#0D1542'], [0.55, '#26366F'], [1, '#6A6FA6']] : dusk ? [[0, '#5B6FB8'], [0.45, '#D88FA6'], [0.8, '#FFB98A'], [1, '#FFE0B0']] : [[0, '#4BA3E6'], [0.5, '#9FD6F4'], [0.85, '#E9F5EC'], [1, '#FFF4D6']];
  const sunAt = dusk ? [262, 376] : [250, 118];
  const lamp = night
    ? `${starry(46)}<g data-tap="moon">${glow('zfm', 250, 44, 120, '#DCE6FF', 0.55)}<circle cx="250" cy="44" r="27" fill="#FBF6E3"/><circle cx="241" cy="38" r="5" fill="#E7DFC6"/><circle cx="258" cy="52" r="7" fill="#EAE2CB"/><circle cx="256" cy="34" r="3" fill="#E7DFC6"/></g>`
    : `<g data-tap="sun">${glow('zfs', ...sunAt, dusk ? 210 : 165, dusk ? '#FFD08A' : '#FFF3C2', 0.95)}<circle cx="${sunAt[0]}" cy="${sunAt[1]}" r="${dusk ? 30 : 25}" fill="${dusk ? '#FFE9B8' : '#FFFBEA'}"/></g>`;
  // a thing with its own box for the finger (or a smaller one)
  const thing = (tap, inner, [x, y, w, h]) => `<g data-tap="${tap}">${inner}<rect x="${x}" y="${y}" width="${w}" height="${h}" ${hit}/></g>`;
  // the carrots' tops: three rendered ones, planted along the ridges, the nearest last; the second is the giant
  const top = (k, x, y, s) => { const p = at[`top${k}`], cx = p[0] + p[2] / 2, foot = p[1] + p[3]; return `<g transform="translate(${x - cx * s} ${y - foot * s}) scale(${s})"><g class="zf-top">${im(`top${k}`)}</g></g>`; };
  const rows = [[0, -74, 577, 0.72], [2, 66, 579, 0.98], [1, -26, 578, 0.74], [0, 22, 577, 0.76], [1, 104, 577, 0.72], [1, -130, 578, 0.72], [0, -52, 604, 0.86], [1, 0, 604, 0.86], [0, 48, 605, 0.88], [1, 92, 604, 0.84], [0, -112, 604, 0.86], [1, -34, 636, 1.02], [0, 18, 637, 1.04], [1, 66, 636, 1], [0, -92, 637, 1.02], [1, -152, 636, 1]];
  const b = at.barn;
  // in the evening the barn's windows are lit and the lamp over its door is on
  const lit = night || dusk ? `<g pointer-events="none" opacity="${night ? 1 : 0.75}">${glow('zfw', 127, 440, 46, '#FFC765', 0.5)}<path d="M104.8 429.7 h12 v20.8 l-12 .6z M139.2 430 h9.8 v18.8 l-9.8 .4z" fill="#FFD583"/><path d="M104.8 440 h12 M139.2 439.4 h9.8" stroke="#D9A25A" stroke-width=".8"/>${glow('zfl', 10.5, 414, 60, '#FFD28A', 0.75)}<circle cx="10.5" cy="412.4" r="2.6" fill="#FFF3CF"/></g>` : '';
  return {
    top: S[0][1],
    back: `<g class="lay-sky">${sky('zfsky', S)}${lamp}</g>
      <g class="lay-cloud">${clouds(im, at)}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}
        ${thing('barn', `${im('barn')}<g class="zf-door">${im('door')}</g>${lit}`, [b[0] + 24, b[1] + 10, b[2] - 34, b[3] - 14])}
        ${thing('scarecrow', `${im('scarecrow')}<g class="zf-crow amb">${im('crow')}</g>`, [at.scarecrow[0], at.scarecrow[1], at.scarecrow[2] + 10, at.scarecrow[3]])}
        ${thing('hay', im('hay'), at.hay)}
        ${thing('carrots', im('bed') + rows.map((r) => top(...r)).join(''), [-190, 540, 296, 102])}
        ${thing('hen', im('hen'), at.hen)}
        ${[[150, 684], [258, 690], [300, 640], [470, 660], [-60, 690], [540, 620]].map(([x, y]) => `<g data-tap="flower"><circle cx="${x}" cy="${y}" r="17" ${hit}/></g>`).join('')}</g>`,
    air: night ? 'fireflies' : 'pollen',
  };
}
