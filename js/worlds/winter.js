import { hit, sky, glow, starry, clouds } from './kit.js';

// Snowy firs and a frozen pond, a snowman with a lantern, a log cabin with smoke under a mountain
export default function winter({ im, at, night, dusk }) {
  const S = night ? [[0, '#070F33'], [0.5, '#1A2D72'], [1, '#4560AE']] : dusk ? [[0, '#3F4F9E'], [0.42, '#A978B6'], [0.72, '#F08FA0'], [1, '#FFC79A']] : [[0, '#4E97DE'], [0.55, '#A9D3F3'], [1, '#F1EBE4']];
  const lamp = night
    ? `${starry(54)}<g data-tap="moon">${glow('wm', 322, 158, 130, '#DCE6FF', 0.6)}<circle cx="322" cy="158" r="27" fill="#FBF6E3"/><circle cx="313" cy="152" r="5" fill="#E7DFC6"/><circle cx="330" cy="166" r="7" fill="#EAE2CB"/><circle cx="328" cy="148" r="3" fill="#E7DFC6"/></g>`
    : dusk ? `<g data-tap="sun">${glow('ws', 150, 330, 230, '#FFD9A0', 0.95)}<circle cx="150" cy="330" r="27" fill="#FFF0CC"/></g>`
      : `<g data-tap="sun">${glow('ws', 78, 128, 175, '#FFF6D6', 0.95)}<circle cx="78" cy="128" r="24" fill="#FFFDF2"/></g>`;
  // smoke from the cabin's chimney: one rendered puff, three times on its way up
  const smoke = at.puff ? `<style>.wpuff{transform-box:fill-box;transform-origin:center;animation:wpuff 12s linear infinite}@keyframes wpuff{from{transform:translate(-2px,22px) scale(.25);opacity:0}15%{opacity:.85}to{transform:translate(30px,-62px) scale(1.7);opacity:0}}</style>${[0, -4, -8].map((d) => im('puff', `class="amb wpuff" style="animation-delay:${d}s"`)).join('')}` : '';
  // at dusk (the day's picture, regraded) the cabin's windows and the lantern are lit here
  const cabin = dusk ? `<g pointer-events="none">${[126.2, 173.8].map((x, i) => `${glow(`ww${i}`, x, 435, 34, '#FFB45A', 0.75)}<rect x="${x - 6.3}" y="428.8" width="12.6" height="12.4" fill="#FFC766" opacity=".62"/>`).join('')}</g>` : '';
  const stand = 'style="transform-origin:50% 100%"';   // a tap makes it bounce on its foot, not on its middle
  const fir = (k, x, top, foot, w) => `<g data-tap="pine" ${stand}>${im(`pine${k}`)}<path d="M${x} ${top} L${x + w} ${foot} H${x - w}Z" ${hit}/>${k === 0 && (night || dusk) ? fairy : ''}</g>`;
  // the fairy lights on the big fir twinkle
  const fairy = `<defs><radialGradient id="wfl"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#FFE0A0" stop-opacity=".8"/><stop offset="1" stop-color="#FFC060" stop-opacity="0"/></radialGradient></defs>${[[77, 480], [-21, 448], [78, 438], [-5, 406], [75, 397], [10, 365], [69, 357], [22, 325], [60, 318], [32, 286], [47, 279]].map(([x, y], i) => `<circle class="twinkle t${i % 3}" cx="${x}" cy="${y}" r="9" fill="url(#wfl)" pointer-events="none"/>`).join('')}`;
  return {
    top: S[0][1],
    back: `<g class="lay-sky">${sky('wsky', S)}${lamp}</g>
      <g class="lay-cloud">${clouds(im, at)}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${smoke}${im('ground')}${cabin}
        <g data-tap="ice"><ellipse cx="436" cy="592" rx="150" ry="36" ${hit}/>${[[352, 584, 9], [398, 604, 7], [452, 580, 8], [506, 598, 9]].map(([x, y, r], i) => `<path class="twinkle t${i % 3}" d="M${x} ${y - r} Q${x + 1} ${y - 1} ${x + r} ${y} Q${x + 1} ${y + 1} ${x} ${y + r} Q${x - 1} ${y + 1} ${x - r} ${y} Q${x - 1} ${y - 1} ${x} ${y - r}Z" fill="#fff" opacity=".9"/>`).join('')}</g>
        ${fir(2, 300, 366, 492, 38)}${fir(1, 357, 296, 520, 66)}${fir(0, 38, 250, 536, 76)}
        <g data-tap="snowman" ${stand}>${im('snowman')}<path d="M20 612 Q-8 560 18 505 L10 440 L64 408 L70 500 L96 490 L98 520 L74 545 Q92 580 66 612Z" ${hit}/>${night || dusk ? `${glow('wl', 88, 501, 46, '#FFC46B', dusk ? 0.95 : 0.7)}`.replace('<circle', '<circle class="twinkle" pointer-events="none"') : ''}</g></g>`,
    air: 'snow',
  };
}
