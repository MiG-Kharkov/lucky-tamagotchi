import { hit, shape, glow } from './kit.js';

// The sweet factory's hall: a chocolate fall and river with a boat, a cupcake house, an ice-cream machine, gummy bears,
// a belt of sweets in front. It is indoors: one look for any hour
const SPRINKLE = ['#FF5FA2', '#FFD23F', '#6FD3FF', '#7BD88F', '#B78CFF', '#FF9F43'];
const box = (p, k = 0.96) => `<rect x="${p[0] + (p[2] * (1 - k)) / 2}" y="${p[1]}" width="${p[2] * k}" height="${p[3]}" rx="10" ${hit}/>`;

export default function candyFactory({ im, at }) {
  const c = at.cake, m = at.machine;
  const rain = Array.from({ length: 18 }, (_, i) => { const x = c[0] + 6 + ((i * 37) % (c[2] - 12)), y = at.top[1] + 6 + ((i * 23) % 84); return `<rect x="${x - 4}" y="${y - 1.4}" width="8.4" height="2.8" rx="1.4" fill="${SPRINKLE[i % 6]}" transform="rotate(${(i * 47) % 180} ${x} ${y})"/>`; }).join('');
  const smoke = (x, y, k) => `<g class="lcf-smoke ${k} amb" pointer-events="none">${glow('cfs' + x, x, y, 17, '#FFFFFF', 0.75)}${glow('cft' + x, x + 9, y - 13, 14, '#FFFFFF', 0.6)}</g>`;
  return {
    top: '#F3BECB',
    back: `<rect x="-420" y="-230" width="1240" height="1040" fill="#F3BECB"/>
      <g class="lay-far">${im('far')}<g class="lcf-wheel amb">${im('wheel')}</g></g>
      <g class="lay-mid">${im('ground')}
      ${im('beam')}
      <g data-tap="factoryCupcake">${box(c)}${shape(at.top, 1)}
        ${im('cake')}<g class="lcf-ginger">${im('ginger')}<g class="lcf-arm">${im('arm')}</g></g><g class="lcf-door">${im('cdoor')}</g>
        <g class="lcf-top">${im('top')}</g><g class="lcf-cherry">${im('cherry')}</g><g class="lcf-rain">${rain}</g></g>
      <g data-tap="factoryIceCream">${box(m)}
        <g class="lcf-body">${im('machine')}<circle class="lcf-light amb" cx="${m[0] + m[2] * 0.42}" cy="${at.nozzle[1] + 3}" r="3.6" fill="#7BD88F"/>
          <rect class="lcf-pour" x="${at.cone[0] + at.cone[2] / 2 - 2.2}" y="${at.nozzle[1] + at.nozzle[3] - 2}" width="4.4" height="${Math.max(6, at.cone[1] - at.nozzle[1] - at.nozzle[3] + 6)}" rx="2.2" fill="#FF9EC7"/>
          <g class="lcf-swirl"><g class="lcf-pinkice">${im('swirl')}</g><g class="lcf-orangeice">${im('swirl2')}</g></g><g class="lcf-cone">${im('cone')}</g><g class="lcf-nozzle">${im('nozzle')}</g></g>
        <g class="lcf-lever">${im('lever')}</g></g>
      ${smoke(m[0] + 12, m[1] + 62, '')}
      <g data-tap="factoryRiver"><path d="M30 360 H88 L92 500 Q86 560 96 620 L112 660 H-14 L4 600 L26 540Z" ${hit}/>
        <path class="lcf-pool" d="M34 500 H80 L96 660 H0Z" fill="transparent" pointer-events="none"/>
        <g class="lcf-ripples amb" stroke="#D9A070" stroke-opacity=".55" stroke-width="2.2" fill="none" stroke-linecap="round"><path d="M46 530 q9 -4 18 0"/><path d="M16 630 q12 -5 24 0"/><path d="M62 640 q11 -4 22 0"/><path d="M36 562 q8 -3 16 0"/></g>
        <g class="lcf-stream">${im('stream')}<g class="lcf-flow amb" stroke="#E0AC7C" stroke-width="1.8" stroke-dasharray="12 10" fill="none" stroke-linecap="round" opacity=".5"><path d="M53 382 C53 420 51 460 48 494"/><path d="M61 380 C61 420 62 460 66 494"/></g></g>
        <g class="lcf-splash">${im('splash')}</g>
        <g class="lcf-boatwrap"><g class="lcf-boat amb">${im('boat')}</g></g></g>
      <g data-tap="factoryGummies"><rect x="306" y="536" width="116" height="122" ${hit}/>${['b1', 'b2', 'b3'].map((b) => `<g class="lcf-bear ${b}"><g class="lcf-idle amb">${im(b)}</g></g>`).join('')}</g>
      <g data-tap="factoryBelt"><rect x="-200" y="643" width="800" height="60" ${hit}/>${im('belt')}<rect class="lcf-belttop" x="-4" y="663" width="408" height="11" fill="transparent" pointer-events="none"/>
        <path class="lcf-beltlines amb" d="M-224 668 H624" stroke="#6F55B8" stroke-opacity=".28" stroke-width="13" stroke-dasharray="2.5 21.5" pointer-events="none"/></g>
      <g class="lcf-sweetsfast" pointer-events="none"><g class="lcf-sweets amb">${[-400, 0, 400, 800, 1200].map((dx) => `<g transform="translate(${dx} 0)">${Array.from({ length: 8 }, (_, i) => im('sw' + i)).join('')}</g>`).join('')}</g></g></g>`,
    air: 'dust',
  };
}
