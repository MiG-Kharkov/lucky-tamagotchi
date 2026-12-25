import { hit, sky, glow, starry, clouds } from './kit.js';

// The night behind sleeping Lucky: a moonlit meadow, a pond with the moon in it, a cottage with one window lit
export default function night({ im, at }) {
  const [x, y, w, h] = at.moon, mx = x + w / 2, my = y + h / 2;
  const fly = [[52, 470], [142, 492], [348, 470], [382, 610], [26, 628], [300, 690], [96, 706]];
  const low = 178; // the sleep screen cuts the sky's top off and writes over it: moon and clouds hang below the words
  return {
    top: '#070B26',
    back: `<g class="lay-sky">${sky('nsky', [[0, '#070B26'], [0.62, '#16205A'], [1, '#42549E']])}${starry(52)}
      <g transform="translate(0 ${low})"><g data-tap="moon">${glow('nm', mx, my, 190, '#C3D0FF', 0.75)}${im('moon')}<circle cx="${mx}" cy="${my}" r="${w / 2 + 6}" ${hit}/></g></g></g>
      <g class="lay-cloud"><g transform="translate(0 ${low - 26})">${clouds(im, at)}</g></g>
      <g class="lay-far">${im('far')}<defs><linearGradient id="nmist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FA6E8" stop-opacity="0"/><stop offset=".6" stop-color="#8FA6E8" stop-opacity=".3"/><stop offset="1" stop-color="#8FA6E8" stop-opacity="0"/></linearGradient></defs><rect x="-420" y="404" width="1240" height="56" fill="url(#nmist)" pointer-events="none"/></g>
      <g class="lay-mid">${im('ground')}${im('oak')}
        ${fly.map(([a, b], i) => `<g data-tap="firefly" class="twinkle t${i % 3}">${glow('nf' + i, a, b, 15, '#FFF0A0', 0.8)}<circle cx="${a}" cy="${b}" r="1.8" fill="#FFFBD8"/></g>`).join('')}</g>`,
    light: 'night', air: 'fireflies',
  };
}
