import { hit, sky, glow, starry, clouds, shape } from './kit.js';

// The stone garden inside the castle walls: raked gravel, a koi pond, a stone lantern, a weeping cherry, a bamboo
// deer-scarer; the keep looks over the wall.  The scenes (js/zones/loc-castleGarden.js) move the parts by their old names.
export default function castleGarden({ im, at, night, dusk }) {
  const S = night ? [[0, '#0B1138'], [0.5, '#232B66'], [0.85, '#554E90'], [1, '#7C6CA4']] : dusk ? [[0, '#5C5FA8'], [0.45, '#CB86AE'], [0.76, '#FFA98C'], [1, '#FFDBA6']] : [[0, '#79BDEE'], [0.5, '#BDDFF6'], [0.86, '#FBE4EC'], [1, '#FFEFE4']];
  const light = night
    ? `${starry(40)}<g data-tap="moon">${glow('gm', 206, 44, 125, '#DCE6FF', 0.55)}<circle cx="206" cy="44" r="26" fill="#FBF6E3"/><circle cx="197" cy="38" r="5" fill="#E7DFC6"/><circle cx="214" cy="52" r="7" fill="#EAE2CB"/><circle cx="212" cy="34" r="3" fill="#E7DFC6"/></g>`
    : `<g data-tap="sun">${glow('gs', ...(dusk ? [96, 318, 230, '#FFDFA0', 1] : [196, 46, 150, '#FFF6D0', 0.95]))}<circle cx="${dusk ? 96 : 196}" cy="${dusk ? 318 : 46}" r="25" fill="${dusk ? '#FFF1CC' : '#FFFDF0'}"/></g>`;
  const mid = (p) => [p[0] + p[2] / 2, p[1] + p[3] / 2], [lx, ly] = at.llight ? mid(at.llight) : [66, 444], tube = at.tube ? mid(at.tube) : [330, 560];
  const line = (d, w, a = '') => `<path d="${d}" ${a} stroke="#A3937C" stroke-width="${w}"/>`, ink = night ? 0.75 : 0.9;
  // the koi, a size smaller than they were painted, clear of the pond's rim
  const swim = (i) => { const p = at[`koi${i}`], [x, y] = [[31, 561], [84, 581], [-34, 584]][i], [cx, cy] = p ? mid(p) : [0, 0]; return `<g opacity=".94" transform="translate(${x} ${y}) scale(.66) translate(${-cx} ${-cy})">${im(`koi${i}`)}</g>`; };
  return {
    top: S[0][1],
    back: `<style>.w-cgarden [data-tap="zenSakura"].tapped,.w-cgarden [data-tap="zenLantern"].tapped,.w-cgarden [data-tap="zenFountain"].tapped{transform-origin:50% 100%;animation:cgBig .6s ease-in-out}@keyframes cgBig{40%{transform:scale(1.025)}}.w-cgarden [data-tap="zenKoi"].tapped{transform-origin:50% 50%;animation:cgBig .5s ease-in-out}</style>
      <g class="w-cgarden"><g class="lay-sky">${sky('gsky', S)}${light}</g>
      <g class="lay-cloud">${clouds(im, at)}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}
      <g data-tap="zenKoi">${[0, 1, 2].map((i) => `<g class="lcg-swim lcg-s${i}"><g class="lcg-drift amb lcg-d${i}">${swim(i)}</g></g>`).join('')}
        <g stroke="#fff" stroke-width="1.4" fill="none" opacity=".5"><ellipse class="lcg-rip amb" cx="98" cy="563" rx="13" ry="3.6"/><ellipse class="lcg-rip amb lcg-rip2" cx="64" cy="592" rx="10" ry="2.8"/></g>
        ${im('steps')}<g class="lcg-jumper">${im('koij')}</g><circle class="lcg-splash" cx="82" cy="574" r="1" fill="transparent"/><ellipse cx="38" cy="586" rx="74" ry="52" ${hit}/></g>
      <g data-tap="zenLantern" class="lcg-lamp">${im('lantern')}${night || dusk ? im('llight') : ''}<g class="lcg-light">${im('llight')}</g><circle class="lcg-window" cx="${lx}" cy="${ly}" r="7" fill="transparent"/>
        ${night || dusk ? glow('gl0', lx, ly, 70, '#FFB066', 0.55) : ''}<g class="lcg-halo">${glow('gl', lx, ly, 62, '#FFC27A', 0.95)}</g>
        <g transform="translate(${lx} ${ly}) scale(1.3)"><g class="lcg-moth"><g class="lcg-wing"><path d="M0 0 q-9 -8 -11 1 q5 5 11 -1z M0 0 q9 -8 11 1 q-5 5 -11 -1z" fill="#F4E9DA"/><path d="M0 0 q-6 2 -7 7 M0 0 q6 2 7 7" stroke="#E2D3BE" stroke-width="2.4" stroke-linecap="round"/></g><ellipse rx="1.8" ry="4.5" fill="#9C8571"/></g></g>
        ${shape(at.lantern, 1)}</g>
      <g data-tap="zenSakura">${im('trunk')}<g class="lcg-crown">${im('crown')}</g><path d="M356 512 L362 420 L330 330 L250 250 L220 200 L300 130 L420 100 L600 130 V330 L470 380 L402 420 L406 512Z" ${hit}/></g>
      <g data-tap="zenFountain">${im('fountain')}<g fill="none" stroke-linecap="round"><path d="M365.4 514 Q367 530 366.8 589" stroke="#BFE3F0" stroke-width="3.2" opacity="${night ? .4 : .6}"/><path class="lcg-drip amb" d="M366 516 Q367 530 366.8 588" stroke="#fff" stroke-width="1.5" opacity="${night ? .5 : .85}" stroke-dasharray="9 7"/><ellipse cx="366.8" cy="590" rx="7" ry="1.9" stroke="#fff" stroke-width="1" opacity=".5"/></g>
        <ellipse class="lcg-basin" cx="368" cy="591" rx="20" ry="6" fill="transparent"/><path class="lcg-pour" d="M${tube[0] + 32} ${tube[1] + 16} Q${tube[0] + 40} ${tube[1] + 26} ${tube[0] + 37} ${tube[1] + 40}" stroke="#E4F6FF" stroke-width="4" fill="none" stroke-linecap="round"/>
        <g class="lcg-bob amb"><g class="lcg-tube">${im('tube')}</g></g><path d="M300 630 V530 L350 490 H412 V630Z" ${hit}/></g>
      <g data-tap="zenGravel"><path d="M-120 654 H520 V704 H-120Z" ${hit}/>
        ${[[44, 668], [352, 664]].map(([x, y]) => `<g class="lcg-ring" opacity="0" fill="none" stroke="#9C8C74" stroke-width="2"><ellipse cx="${x}" cy="${y}" rx="34" ry="10"/><ellipse cx="${x}" cy="${y}" rx="21" ry="6"/></g>`).join('')}
        <g fill="none" opacity="${ink}" stroke-linecap="round">${[650, 661, 672].map((y, i) => line(`M${306 - i * 5} ${y} q15 -5 30 0 t30 0 t30 0`, 2.4, `class="lcg-wave lcg-w${i}"`)).join('')}</g>
        <g transform="translate(178 84) scale(.85)"><g class="lcg-carrot" fill="none" opacity="${ink}" stroke-linecap="round" stroke-linejoin="round"><path d="M172 676 Q180 664 202 666 L238 676 L202 686 Q180 688 172 676Z" stroke="#D9803A" stroke-width="3"/><path d="M190 670 l3 5 M206 668 l3 5 M220 673 l3 4" stroke="#D9803A" stroke-width="2.4"/><path d="M172 676 l-12 -10 M172 676 l-14 -1 M172 676 l-11 8" stroke="#5E9A46" stroke-width="3"/></g></g></g></g></g>`,
    air: night ? 'fireflies' : 'petals',
  };
}
