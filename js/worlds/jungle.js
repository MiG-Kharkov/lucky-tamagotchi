import { hit, sky, glow, starry } from './kit.js';

// where the monkey's face is drawn on its rendered head: the middle between the eyes and the size
const FACE = [42, 577, 0.94];

// The jungle: a waterfall under the great trees, a macaw on its branch, a liana, a monkey on a rock, a hibiscus bush
export default function jungle({ im, at, night, dusk }) {
  const S = night ? [[0, '#0B1B3A'], [0.6, '#1E4460'], [1, '#3F7C7A']] : dusk ? [[0, '#6E6FB0'], [0.5, '#E59A8E'], [1, '#FFE0A6']] : [[0, '#7CCBE8'], [0.45, '#C4EBDD'], [0.8, '#F1F7CC'], [1, '#FFF6CE']];
  const light = night
    ? `${starry(26)}<g data-tap="moon">${glow('zjm', 236, 66, 130, '#CFF1F2', 0.6)}<circle cx="236" cy="66" r="24" fill="#F6F7E6"/><circle cx="229" cy="60" r="4.6" fill="#DFE6D2"/><circle cx="243" cy="73" r="6.4" fill="#E4EAD6"/></g>`
    : `<g data-tap="sun">${glow('zjs', 232, dusk ? 250 : 120, dusk ? 230 : 210, dusk ? '#FFCF86' : '#FFF6CC', 1)}<circle cx="232" cy="${dusk ? 250 : 120}" r="26" fill="${dusk ? '#FFEBC0' : '#FFFDF0'}"/></g>`;
  // broad beams that come down between the trees
  const beam = night ? '#BFF1EE' : dusk ? '#FFC98C' : '#FFF7CF';
  const rays = `<defs><linearGradient id="zjray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${beam}" stop-opacity="${night ? 0.2 : 0.5}"/><stop offset="1" stop-color="${beam}" stop-opacity="0"/></linearGradient></defs>
    <g class="zj-rays amb" fill="url(#zjray)" pointer-events="none"><path d="M176 -60 L214 -60 L150 560 L58 560Z"/><path d="M226 -60 L250 -60 L262 590 L190 590Z"/><path d="M262 -60 L282 -60 L388 570 L322 570Z"/></g>`;
  const f = at.fall, fx = f[0] + f[2] / 2, foot = f[1] + f[3], w = f[2] / 2;   // where the water comes down
  const streak = (dx, sw, o) => `<path d="M${fx + dx * 0.6} ${f[1] + 16} L${fx + dx} ${foot - 12}" stroke-width="${sw}" opacity="${o}"/>`;
  const bow = ['#FF6B8B', '#FFA24C', '#FFE066', '#6FD68A', '#6FB8FF', '#A98BFF'].map((c, i) => `<path d="M${fx - 62 + i * 3.4} ${foot - 2} A${62 - i * 3.4} ${58 - i * 3.4} 0 0 1 ${fx + 62 - i * 3.4} ${foot - 2}" stroke="${c}"/>`).join('');
  const v = at.vine, p = at.pbody, b = at.bush;
  const spot = ([x, y, wd, h], g = 0) => `<rect x="${x - g}" y="${y - g}" width="${wd + 2 * g}" height="${h + 2 * g}" ${hit}/>`;
  const face = `<g transform="translate(${FACE[0]} ${FACE[1]}) scale(${FACE[2]})" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <g class="zj-mf1"><circle cx="-6.6" r="3.7" fill="#241A16"/><circle cx="6.6" r="3.7" fill="#241A16"/><circle cx="-5.3" cy="-1.4" r="1.25" fill="#fff"/><circle cx="7.9" cy="-1.4" r="1.25" fill="#fff"/><path d="M-1.8 6.4 h.1 M1.8 6.4 h.1" stroke="#6B4228" stroke-width="1.9"/><path d="M-7 10.6 q7 5.6 14 0" stroke="#6B4228" stroke-width="1.7"/></g>
      <g class="zj-mf2"><path d="M-10 -3.4 l6 3.4 -6 3.4 M10 -3.4 l-6 3.4 6 3.4" stroke="#241A16" stroke-width="2.3"/><path d="M-8.4 8 q8.4 11 16.8 0z" fill="#6B2E2E"/><path d="M-4.6 11 q4.6 11 9.2 0z" fill="#FF7FA8"/></g></g>`;
  return {
    top: S[0][1],
    back: `<g class="lay-sky">${sky('zjsky', S)}${light}</g>
      <g class="lay-far">${im('far')}${rays}</g>
      <g class="lay-mid">${im('ground')}
        <g data-tap="waterfall"><g class="zj-wf"><g class="zj-water">${im('fall')}</g>
          <g class="zj-streaks amb" stroke="#fff" stroke-linecap="round" fill="none">${streak(-w * 0.5, 4.6, 0.16)}${streak(-w * 0.18, 3.2, 0.2)}${streak(w * 0.16, 5.4, 0.15)}${streak(w * 0.5, 3.8, 0.18)}</g>
          <ellipse class="zj-pool" cx="${fx}" cy="${foot + 4}" rx="${w * 1.5}" ry="13" fill="#CFF4FF" opacity=".16"/>
          <ellipse class="zj-ripple amb" cx="${fx}" cy="${foot + 6}" rx="${w * 1.25}" ry="9" fill="none" stroke="#fff" stroke-width="1.4"/>
          <g class="zj-bow" fill="none" stroke-width="3.6">${bow}</g>
          <g class="zj-foam amb">${im('foam')}</g>${spot([fx - w * 1.6, f[1], w * 3.2, f[3] + 22])}</g></g>
        ${im('bigtree')}
        <g data-tap="liana"><g class="zj-vine amb">${im('vine')}</g>${spot([v[0] + v[2] / 2 - 27, v[1], 54, v[3] + 8])}</g>
        <g data-tap="parrot"><g class="zj-parrot">${im('pbody')}<g class="zj-phead amb">${im('phead')}</g></g>${spot([p[0] - 6, at.phead[1], p[2] + 8, p[1] + p[3] - at.phead[1]])}</g>
        <g data-tap="hibiscus">${im('bush')}<g class="zj-hib">${im('hib0')}</g><g class="zj-hib">${im('hib1')}</g><g class="zj-hib">${im('hib2')}</g>${spot([b[0] + 14, b[1] + 6, b[2] - 28, b[3] - 10])}</g>
        <g transform="translate(12 0)"><g data-tap="monkey">${im('mrock')}<g class="zj-mk"><g class="zj-mtail amb">${im('mtail')}</g>${im('mbody')}${face}<g class="zj-banana">${im('banana')}</g>${im('mhand')}</g>${spot([at.mbody[0] - 14, at.mbody[1] - 4, at.mbody[2] + 34, at.mrock[1] + at.mrock[3] - at.mbody[1]])}</g></g>
        ${[[152, 686], [262, 690], [214, 640], [470, 664], [-60, 690], [540, 640]].map(([x, y]) => `<g data-tap="flower"><circle cx="${x}" cy="${y}" r="17" ${hit}/></g>`).join('')}</g>`,
    // the big leaves over the picture's top are the nearest of all
    near: `<g class="lay-near">${im('canopy')}${im('near')}</g>`,
    air: night ? 'fireflies' : 'pollen',
  };
}
