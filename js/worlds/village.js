import { hit, sky, glow, starry, clouds } from './kit.js';

// Grandma's village: a white hut under straw with a stork on it, a sweep well, a rooster on the wattle fence, a cherry
// tree, sunflowers, wheat to the horizon.  The scenes (js/zones/village.js) move the parts by their old names; the stork
// and the well face the other way there, so their parts are mirrored twice (flip outside, flip back inside).
export default function village({ im, at, night, dusk }) {
  const S = night ? [[0, '#0B1240'], [0.5, '#22316E'], [0.85, '#4B5596'], [1, '#7076AC']] : dusk ? [[0, '#5A6CB4'], [0.45, '#D28FA8'], [0.78, '#FFB184'], [1, '#FFDFA0']] : [[0, '#4FA6E8'], [0.5, '#A6D9F5'], [0.86, '#F3F2E2'], [1, '#FFEFC4']];
  const light = night
    ? `${starry(46)}<g data-tap="moon">${glow('vm', 190, 50, 125, '#DCE6FF', 0.55)}<circle cx="190" cy="50" r="27" fill="#FBF6E3"/><circle cx="181" cy="44" r="5" fill="#E7DFC6"/><circle cx="198" cy="58" r="7" fill="#EAE2CB"/><circle cx="196" cy="40" r="3" fill="#E7DFC6"/></g>`
    : `<g data-tap="sun">${glow('vs', ...(dusk ? [150, 372, 230, '#FFD890', 1] : [186, 48, 165, '#FFF3C2', 0.95]))}<circle cx="${dusk ? 150 : 186}" cy="${dusk ? 372 : 48}" r="${dusk ? 30 : 25}" fill="${dusk ? '#FFEFC2' : '#FFFCEC'}"/></g>`;
  // a part whose own middle of turning is the old drawing's: moved there, drawn back in its place
  const flip = (x, y, inner) => `<g transform="translate(${x} ${-y}) scale(-1 1)">${inner((s) => `<g transform="translate(${x} ${y}) scale(-1 1)">${s}</g>`)}</g>`;
  const puffs = (cls, r, step) => [0, 1, 2].map((i) => `<circle class="${cls}" cx="356" cy="300" r="${r + i * 2}" fill="url(#vsm)" opacity="0" style="animation-delay:${(i * step).toFixed(1)}s"/>`).join('');
  // at sunset there is already a light behind the glass (the night has its own picture of it)
  const lit = (p) => (dusk && p ? `<rect x="${p[0] + 1.5}" y="${p[1] + 2}" width="${p[2] - 3}" height="${p[3] - 4}" fill="#FFC163" opacity=".62"/>` : '');
  return {
    top: S[0][1],
    back: `<style>.w-village [data-tap="stork"].tapped,.w-village [data-tap="rooster"].tapped{animation:zvTap .5s cubic-bezier(.3,1.6,.5,1)}.w-village [data-tap="hata"].tapped,.w-village [data-tap="cherryTree"].tapped,.w-village [data-tap="sweepWell"].tapped{transform-origin:50% 100%;animation:villageBig .6s ease-in-out}@keyframes villageBig{40%{transform:scale(1.025)}}.w-village .zvfresh .zv-fresh{animation-name:villageFresh}@keyframes villageFresh{50%{opacity:.6}}.w-village .zvdip .zv-rope{animation-name:villageRope}@keyframes villageRope{35%,58%{transform:translate(-7.5px,14.5px)}}</style>
      <defs><radialGradient id="vsm"><stop offset="0" stop-color="#fff" stop-opacity="${night ? 0.4 : 0.9}"/><stop offset=".55" stop-color="#fff" stop-opacity="${night ? 0.22 : 0.55}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
      <g class="w-village"><g class="lay-sky">${sky('vsky', S)}${light}</g>
      <g class="lay-cloud">${clouds(im, at)}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}
      <g class="zv-smokes">${puffs('zv-puff amb', 10, -1.5)}${puffs('zv-big', 14, 0.3)}</g>
      <g data-tap="hata" class="zv-hut">${im('hut')}<path class="zv-fresh" d="M271 494 V438 L300 437 H440 L472 438 V490Z" fill="#fff" opacity="0"/>
        ${dusk ? glow('vw', 326, 455, 62, '#FFC27A', 0.5) : ''}<g class="zv-cl">${im('winl')}${lit(at.winl)}</g><g class="zv-cr">${im('winr')}${lit(at.winr)}</g>${night ? glow('vw', 326, 455, 46, '#FFB04E', 0.62) : ''}<g class="zv-plate">${im('plate')}</g>
        <g class="zv-hand"><g transform="translate(31 5)"><path d="M309 444 Q304 452 300 456" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M308 448 l-3 4" stroke="#D62839" stroke-width="2"/><circle cx="298" cy="457" r="3.6" fill="#F0BE98"/></g></g>
        <path d="M256 426 L296 328 H400 L500 420 L474 498 H270Z" ${hit}/></g>
      <g data-tap="stork">${flip(343, 71, (b) => `<g class="zv-bird"><g class="zv-stand"><g class="zv-leg2">${b(im('sleg'))}</g>${b(im('stork'))}<g class="zv-shead amb">${b(im('shead'))}<g class="zv-jaw">${b(im('sjaw'))}</g></g></g><g class="zv-flyer">${b(im('flyer'))}<g class="zv-wing">${b(im('swing'))}</g></g></g>`)}
        <g class="zv-chicks">${im('chicks')}</g>${im('nest')}<rect x="262" y="232" width="78" height="102" ${hit}/></g>
      <g data-tap="sweepWell">${flip(406, 0, (b) => `<g class="zv-pole">${b(im('pole'))}</g><g class="zv-rope">${b(im('rope'))}<g class="zv-pail">${b(im('pail'))}</g></g>`)}${im('well')}<path d="M4 494 V334 H100 V494Z" ${hit}/></g>
      <g data-tap="cherryTree">${im('ctrunk')}<g class="zv-crown">${im('ccrown')}<g class="zv-top">${im('ctop')}</g></g><path d="M426 596 L432 530 L350 500 L352 440 L400 400 H500 L560 470 L470 540 L466 596Z" ${hit}/></g>
      <g data-tap="rooster"><g class="zv-roo"><g transform="translate(27 24)"><g transform="translate(-27 -24)">${im('roo')}</g><g class="zv-rhead"><g transform="translate(-27 -24)">${im('rhead')}</g></g></g></g><rect x="20" y="456" width="74" height="92" ${hit}/></g>
      <g data-tap="sunflowers">${[3, 2, 0, 1].map((i) => `<g class="zv-sf amb" style="animation-delay:${-i * 1.3}s">${im(`sstem${i}`)}<g class="zv-sfh">${im(`shead${i}`)}</g></g>`).join('')}<path d="M-130 700 V580 L30 570 L96 610 V700Z" ${hit}/></g>
      ${[[150, 684], [262, 690], [318, 634], [470, 660], [520, 620]].map(([x, y]) => `<g data-tap="flower"><circle cx="${x}" cy="${y}" r="17" ${hit}/></g>`).join('')}</g></g>`,
    air: night ? 'fireflies' : 'pollen',
  };
}
