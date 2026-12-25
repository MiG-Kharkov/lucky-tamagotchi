import { hit, sky, glow, starry, clouds, shape } from './kit.js';

// A veranda under a cherry tree, a bronze gong, a paper lamp; a lake and Mount Fuji behind (at sunset the sun sits on its top)
export default function dojo({ im, at, night, dusk }) {
  const S = night ? [[0, '#0B1138'], [0.5, '#232C68'], [0.85, '#5A5394'], [1, '#7A6AA6']] : dusk ? [[0, '#5A5FB0'], [0.45, '#C987B8'], [0.75, '#FFA98F'], [1, '#FFD7A0']] : [[0, '#7EC3F2'], [0.5, '#BFE0F7'], [0.85, '#FFDCE8'], [1, '#FFE9E2']];
  const light = night
    ? `${starry(40)}<g data-tap="moon">${glow('dm', 156, 40, 130, '#DCE6FF', 0.55)}<circle cx="156" cy="40" r="27" fill="#FBF6E3"/><circle cx="147" cy="34" r="5" fill="#E7DFC6"/><circle cx="164" cy="48" r="7" fill="#EAE2CB"/><circle cx="162" cy="30" r="3" fill="#E7DFC6"/></g>`
    : dusk ? `<g data-tap="sun">${glow('ds', 174, 205, 260, '#FFE0A0', 1)}<circle cx="174" cy="205" r="25" fill="#FFF6D8"/></g>`
      : `<g data-tap="sun">${glow('ds', 150, 42, 150, '#FFF6D0', 0.95)}<circle cx="150" cy="42" r="23" fill="#FFFDF0"/></g>`;
  return {
    top: S[0][1],
    back: `<style>.w-dojo [data-tap="fuji"].tapped,.w-dojo [data-tap="tree"].tapped{transform-origin:50% 100%;animation:dojoBig .7s ease-in-out}@keyframes dojoBig{40%{transform:scale(1.025)}}.w-dojo [data-tap="gong"].tapped .disc{animation:dojoRing 1.4s ease-out}.w-dojo .disc{transform-box:fill-box;transform-origin:50% -30%}@keyframes dojoRing{12%{transform:rotate(7deg)}30%{transform:rotate(-6deg)}50%{transform:rotate(4deg)}72%{transform:rotate(-2deg)}}</style>
      <g class="w-dojo"><g class="lay-sky">${sky('dsky', S)}${light}</g>
      <g class="lay-cloud"><g transform="translate(-14 26)">${clouds(im, at)}</g></g>
      <g class="lay-far"><g data-tap="fuji">${im('fuji')}<path d="M172 200 L330 350 L420 432 L-80 432 L20 345Z" ${hit}/></g>${im('far')}</g>
      <g class="lay-mid">${im('ground')}
      <g data-tap="tree">${im('tree')}<path d="M372 540 L372 410 L330 330 L230 220 L70 150 L60 90 L200 60 L200 0 L330 -90 L600 -70 L600 330 L470 330 L410 420 L412 540Z" ${hit}/></g>
      <g data-tap="gong">${im('gong')}<g class="disc">${im('disc')}</g><path d="M0 560 V385 L-20 350 H140 L122 385 V560Z" ${hit}/></g>
      <g data-tap="lamp">${night || dusk ? glow('dl', 352, 520, 90, '#FFC27A', 0.55) : ''}${im('lamp')}${night || dusk ? glow('dl2', at.lamp ? at.lamp[0] + at.lamp[2] / 2 : 352, at.lamp ? at.lamp[1] + at.lamp[3] * 0.45 : 500, 48, '#FFA94E', 0.6) : ''}${shape(at.lamp, 1)}</g></g></g>`,
    air: 'petals',
  };
}
