import { hit, sky, glow, starry } from './kit.js';

// A little violet planet of dust and craters under a nebula: a ringed giant and three more worlds hang in the sky,
// crystals glow among the craters
const dots = (n, w, o) => `<path d="${Array.from({ length: n }, (_, i) => `M${-200 + ((i * 193.7 * w) % 800)} ${-200 + ((i * 87.3 * w) % 630)}h0`).join('')}" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
export default function space({ im, at }) {
  const planet = (k, r) => { const p = at[k], x = p[0] + p[2] / 2, y = p[1] + p[3] / 2; return `<g data-tap="planet">${im(k)}<circle cx="${x}" cy="${y}" r="${r}" ${hit}/></g>`; };
  // where the hollows are in the render: x, y, half the width
  const craters = [[330, 606, 65], [354, 516, 41], [52, 640, 56], [128, 480, 31], [250, 462, 24], [-112, 548, 84], [505, 640, 100], [445, 474, 42]];
  return {
    top: '#0A0826',
    back: `<g class="lay-sky">${sky('ssky', [[0, '#0A0826'], [0.55, '#1C1250'], [1, '#5A2C8C']])}${dots(130, 0.9, 0.5)}${dots(40, 1.5, 0.6)}${im('nebula')}${starry(40)}</g>
      <g class="lay-cloud"><g class="comet"><defs><linearGradient id="scom" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#BFE6FF" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><path d="M20 160 L98 190.5 A2.6 2.6 0 0 0 100 186Z" fill="url(#scom)"/>${glow('sch', 99, 188, 9, '#DFF4FF')}</g>
        ${planet('planet2', 44)}${planet('planet3', 32)}${planet('planet1', 34)}${planet('planet0', 66)}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}${craters.map(([x, y, r]) => `<g data-tap="crater"><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${Math.max(12, r * 0.3)}" ${hit}/></g>`).join('')}
        ${['crystal0', 'crystal1'].map((k, i) => { const p = at[k], x = p[0] + p[2] / 2, y = p[1] + p[3] * 0.62; return `${glow('scr' + i, x, y, p[2] * 1.1, i ? '#FF6FD0' : '#4FD8FF', 0.3)}<g data-tap="crater">${im(k)}<ellipse cx="${x}" cy="${y}" rx="${p[2] * 0.42}" ry="${p[3] * 0.4}" ${hit}/></g>`; }).join('')}</g>`,
    air: 'dust',
  };
}
