import { hit, sky, glow, starry, clouds, shape } from './kit.js';

// A white keep over autumn woods, a bamboo grove, a red maple, two paper lanterns by the path
export default function castle({ im, at, night, dusk }) {
  const S = night ? [[0, '#0B1138'], [0.5, '#212C68'], [0.85, '#51508F'], [1, '#7A6AA0']] : dusk ? [[0, '#54609E'], [0.45, '#C58AAE'], [0.75, '#FFA97F'], [1, '#FFDB9C']] : [[0, '#5FAAE6'], [0.5, '#AFD8F3'], [0.88, '#FFE9CF'], [1, '#FFE0B8']];
  const light = night
    ? `${starry(44)}<g data-tap="moon">${glow('cm', 300, 24, 130, '#DCE6FF', 0.55)}<circle cx="300" cy="24" r="27" fill="#FBF6E3"/><circle cx="291" cy="18" r="5" fill="#E7DFC6"/><circle cx="308" cy="32" r="7" fill="#EAE2CB"/><circle cx="306" cy="14" r="3" fill="#E7DFC6"/></g>`
    : `<g data-tap="sun">${glow('cs', ...(dusk ? [330, 300, 230, '#FFDB98', 1] : [316, 40, 160, '#FFF3C4', 0.95]))}<circle cx="${dusk ? 330 : 316}" cy="${dusk ? 300 : 40}" r="25" fill="${dusk ? '#FFF1C8' : '#FFFCEC'}"/></g>`;
  const lamp = (k) => `<g data-tap="lamp">${night || dusk ? glow('cl' + k, at[k][0] + at[k][2] / 2, at[k][1] + at[k][3] * 0.42, 70, '#FF8A5A', 0.5) : ''}${im(k)}${night || dusk ? glow('cg' + k, at[k][0] + at[k][2] / 2, at[k][1] + at[k][3] * 0.42, 34, '#FFC27A', 0.85) : ''}${shape(at[k], 1)}</g>`;
  return {
    top: S[0][1],
    back: `<style>.w-castle [data-tap="pagoda"].tapped{transform-origin:50% 100%;animation:castleBig .7s ease-in-out}@keyframes castleBig{40%{transform:scale(1.02)}}.w-castle [data-tap="lamp"]{transform-origin:50% 0}.w-castle [data-tap="lamp"].tapped:not(.swingfast):not(.lit){animation:castleLamp 1.2s ease-out}@keyframes castleLamp{20%{transform:rotate(9deg)}45%{transform:rotate(-7deg)}70%{transform:rotate(3deg)}}</style>
      <g class="w-castle"><g class="lay-sky">${sky('csky', S)}${light}</g>
      <g class="lay-cloud">${clouds(im, at)}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}
      <g data-tap="pagoda">${im('pagoda')}${night ? glow('cw', 203, 330, 150, '#FFB45E', 0.34) : ''}<path d="M52 466 L80 360 L120 250 L160 160 L240 160 L280 250 L330 360 L356 466Z" ${hit}/></g>
      ${im('maple')}
      <g data-tap="bamboo">${im('bamboo')}<path d="M334 556 L318 300 L340 60 L600 20 L600 560Z" ${hit}/></g>
      ${lamp('lamp0')}${lamp('lamp1')}</g></g>`,
    air: night ? 'fireflies' : 'pollen',
  };
}
