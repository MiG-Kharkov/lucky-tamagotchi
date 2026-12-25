import { hit, shape, sky, glow, starry, clouds } from './kit.js';

// The sea under its sky: the colours, the sun or the moon. Shared with the pier (beachPier.js).
export function seaSky(id, { night, dusk }, [mx, my] = [322, 150], [sx, sy] = [262, 116]) {
  const S = night ? [[0, '#060E30'], [0.5, '#16296A'], [0.88, '#3F5EA6'], [1, '#3F5EA6']] : dusk ? [[0, '#3E4F9C'], [0.4, '#B0709F'], [0.68, '#F5876F'], [0.88, '#FFCF8A'], [1, '#FFCF8A']] : [[0, '#3F9FE8'], [0.58, '#9FD9F6'], [0.88, '#EAF5F2'], [1, '#EAF5F2']];
  const lamp = night
    ? `${starry(54)}<g data-tap="moon">${glow(id + 'm', mx, my, 135, '#DCE6FF', 0.6)}<circle cx="${mx}" cy="${my}" r="27" fill="#FBF6E3"/><circle cx="${mx - 9}" cy="${my - 6}" r="5" fill="#E7DFC6"/><circle cx="${mx + 8}" cy="${my + 8}" r="7" fill="#EAE2CB"/><circle cx="${mx + 6}" cy="${my - 10}" r="3" fill="#E7DFC6"/></g>`
    : dusk ? `<g data-tap="sun">${glow(id + 's', sx, 366, 250, '#FFDFA0', 0.95)}<circle cx="${sx}" cy="366" r="32" fill="#FFF3CF"/></g>`
      : `<g data-tap="sun">${glow(id + 's', sx, sy, 175, '#FFF8DA', 0.95)}<circle cx="${sx}" cy="${sy}" r="25" fill="#FFFDF0"/></g>`;
  return { top: S[0][1], svg: sky(id, S) + lamp };
}
// the water: a small wave rolls in, a thin sheet slides up the sand and back (two rendered strips), sparks on the light's path
export const SURF = `<style>.bwash{animation:bwash 7s ease-in-out infinite}@keyframes bwash{0%,100%{transform:translateY(-7px);opacity:.7}50%{transform:translateY(6px);opacity:1}}
.broll{animation:broll 7s linear infinite;opacity:0}@keyframes broll{0%{transform:translateY(-13px);opacity:0}30%{opacity:.95}70%{opacity:.8}100%{transform:translateY(12px);opacity:0}}</style>`;
export const surf = (im) => `${SURF}<g pointer-events="none"><g class="amb broll">${im('roll')}</g><g class="amb bwash">${im('wash')}</g></g>`;
export const glints = (pts, c = '#fff') => pts.map(([x, y, r], i) => `<path class="twinkle t${i % 3}" d="M${x} ${y - r} Q${x + 0.6} ${y - 0.6} ${x + r * 1.5} ${y} Q${x + 0.6} ${y + 0.6} ${x} ${y + r} Q${x - 0.6} ${y + 0.6} ${x - r * 1.5} ${y} Q${x - 0.6} ${y - 0.6} ${x} ${y - r}Z" fill="${c}"/>`).join('');

// A bay with green limestone islands, a leaning palm, a crab, a shell and a starfish, a longtail boat at rest
export default function beach({ im, at, night, dusk }) {
  const S = seaSky('bsky', { night, dusk }), stand = 'style="transform-origin:50% 100%"', X = night ? 322 : 262;
  return {
    top: S.top,
    back: `<g class="lay-sky">${S.svg}</g>
      <g class="lay-cloud">${clouds(im, at)}${night ? '' : `<g class="gull" pointer-events="none">${im('gull')}</g>`}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}${surf(im)}
        <g data-tap="sea"><rect x="-200" y="406" width="800" height="92" ${hit}/>${glints([[X - 8, 420, 4], [X + 12, 432, 5], [X - 16, 446, 6], [X + 6, 462, 6], [150, 438, 4], [60, 452, 4]], dusk ? '#FFE9B0' : '#fff')}</g>
        <g data-tap="shell">${im('shell0')}${shape(at.shell0, 1.15)}</g>
        <g data-tap="crab" class="crab">${im('crab')}${shape(at.crab, 1)}</g>
        <g data-tap="palm" ${stand}>${im('palm')}<path d="M-40 596 L-26 420 L20 320 L-70 330 L-80 210 L60 170 L190 220 L180 320 L110 300 L70 330 L30 440 L20 596Z" ${hit}/></g>
        <g data-tap="shell">${im('shell1')}${shape(at.shell1, 1.1)}</g></g>`,
  };
}
