import { hit, shape, sky, starry } from './kit.js';

// Northern lights over snow and a frozen lake: three curtains of light, each rendered in the four colours they take in
// turn; a reindeer, a hole in the ice, a polar bear and a hare. The classes (za-…) are what js/zones/aurora.js moves.
const star4 = (x, y, r, cls) => `<path class="${cls}" d="M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z" fill="#fff" pointer-events="none"/>`;
const dots = (n, w, o) => `<path d="${Array.from({ length: n }, (_, i) => `M${-200 + ((i * 193.7 * w) % 800)} ${-200 + ((i * 87.3 * w) % 600)}h0`).join('')}" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
// a point the reactions ask for: where a nose or a mouth is in the picture
const spot = (cls, p, fx, fy, r = 3) => `<circle class="${cls}" cx="${p[0] + p[2] * fx}" cy="${p[1] + p[3] * fy}" r="${r}" fill="transparent"/>`;
export default function aurora({ im, at }) {
  const rib = (r) => `<g class="za-rib za-r${r + 1} amb">${[0, 1, 2, 3].map((p) => `<g class="za-p za-p${p}">${im(`rib${r}${p}`)}</g>`).join('')}</g>`;
  const dh = at.deerhead, bh = at.bearhead, nose = [dh[0] + dh[2] * 0.9, dh[1] + dh[3] * 0.81];
  const [hx, hy] = [44, 653];
  return {
    top: '#050824',
    back: `<g class="lay-sky">${sky('asky', [[0, '#050824'], [0.55, '#10164C'], [1, '#2A4488']])}${dots(150, 0.9, 0.5)}${dots(40, 1.4, 0.65)}
      <g data-tap="aurora"><rect x="-200" y="-190" width="800" height="570" ${hit}/><g class="za-ribs">${rib(1)}${rib(2)}${rib(0)}</g></g>${starry(30)}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}
        <defs><radialGradient id="arefl"><stop offset="0" class="za-s1" stop-color="#3FE6A6" stop-opacity=".5"/><stop offset="1" class="za-s1" stop-color="#3FE6A6" stop-opacity="0"/></radialGradient></defs>
        <g pointer-events="none"><ellipse class="za-refl amb" cx="226" cy="462" rx="330" ry="34" fill="url(#arefl)"/><ellipse class="za-refl amb" cx="200" cy="520" rx="460" ry="120" fill="url(#arefl)" opacity=".42"/></g>
        <g class="za-fox"><g class="za-foxb">${im('fox')}</g></g>${im('firs')}
        ${[[134, 606, 3], [268, 536, 2.5], [208, 690, 3], [112, 520, 2.2], [306, 640, 2.6], [176, 560, 2], [500, 640, 3], [-110, 650, 3]].map(([x, y, r], i) => star4(x, y, r, `twinkle t${i % 3}`)).join('')}
        <g data-tap="reindeer">${im('deer')}<g class="za-bells">${[0, 1, 2].map((i) => `<g class="za-bell">${im('bell' + i)}</g>`).join('')}</g>
          <g class="za-dhead"><g class="za-dnod amb">${im('deerhead')}<circle class="za-halo" cx="${nose[0]}" cy="${nose[1]}" r="13" fill="#FF6B5A"/>${spot('za-dmouth', dh, 0.86, 0.92)}</g></g>${shape(at.deer, 0.9)}${shape(dh, 0.8)}</g>
        <g data-tap="polarBear"><g class="za-bbody">${im('bear')}${spot('za-bpaw', at.bear, 0.32, 0.8)}</g>
          <g class="za-bhead"><g class="za-btilt amb">${im('bearhead')}<g class="za-beyes">${im('beareyes')}</g><g class="za-bshut">${im('bearshut')}</g>${spot('za-bnose', bh, 0.42, 0.35)}</g></g>${shape(at.bear, 0.95)}${shape(bh, 0.9)}</g>
        <g data-tap="iceHole">${im('icehole')}<defs><clipPath id="ahole"><ellipse cx="${hx}" cy="${hy}" rx="34" ry="12"/></clipPath></defs><ellipse class="za-hole" cx="${hx}" cy="${hy}" rx="34" ry="12" fill="transparent"/>
          <g clip-path="url(#ahole)"><g class="za-swim amb"><path d="M${hx - 10} ${hy + 1} q9 -5 17 0 q-8 5 -17 0z M${hx + 6} ${hy + 1} l7 -4 v8z" fill="#7FB4F0" opacity=".5"/></g></g>${shape(at.icehole, 1)}</g>
        <g data-tap="snowHare"><g class="za-hare">${im('hare')}</g>${shape(at.hare, 0.95)}</g></g>`,
    light: 'night', air: 'dust',
  };
}
