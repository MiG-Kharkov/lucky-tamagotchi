import { hit, shape, sky, glow, starry, clouds } from './kit.js';

// The Irish hills: fields and stone walls, an old tower house, sheep, a rainbow that comes down in the pot of gold
export default function irish({ im, at, night, dusk }) {
  const S = night ? [[0, '#0B1540'], [0.55, '#22386F'], [1, '#5A72A8']] : dusk ? [[0, '#5B6FB8'], [0.45, '#D88FA6'], [0.8, '#FFB98A'], [1, '#FFE0B0']] : [[0, '#4C9FE2'], [0.55, '#9BD2F2'], [1, '#E9F6F6']];
  // the rainbow's end is in the pot, wherever that was rendered
  const g = at.gold, gx = g[0] + g[2] / 2, gy = g[1] + 14, R = 245, cx = gx - 231, cy = gy - Math.sqrt(R * R - 231 * 231);
  const band = [['#FF5B6E', 1], ['#FF9A3D', 0.985], ['#FFE14D', 0.968], ['#5FD487', 0.95], ['#4FB0FF', 0.93], ['#9A7BFF', 0.91]];
  const bow = `<defs><radialGradient id="irbow" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${R}"><stop offset=".885" stop-color="#9A7BFF" stop-opacity="0"/>${band.slice().reverse().map(([c, o]) => `<stop offset="${(o - 0.008).toFixed(3)}" stop-color="${c}" stop-opacity=".9"/>`).join('')}<stop offset="1" stop-color="#FF5B6E" stop-opacity="0"/></radialGradient>
    <linearGradient id="irfade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".6"/><stop offset=".6" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="irm"><rect x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${gy - cy + R}" fill="url(#irfade)"/></mask></defs>
    <g mask="url(#irm)" opacity="${night ? 0.3 : dusk ? 0.6 : 0.68}" pointer-events="none"><rect x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${gy - cy + R}" fill="url(#irbow)"/></g>`;
  const lamp = night
    ? `${starry(46)}<g data-tap="moon">${glow('irl', 296, 44, 120, '#DCE6FF', 0.55)}<circle cx="296" cy="44" r="27" fill="#FBF6E3"/><circle cx="287" cy="38" r="5" fill="#E7DFC6"/><circle cx="304" cy="52" r="7" fill="#EAE2CB"/><circle cx="302" cy="34" r="3" fill="#E7DFC6"/></g>`
    : dusk ? glow('irl', 250, 400, 220, '#FFD08A', 0.85) : glow('irl', 40, -40, 260, '#FFF3C2', 0.7);
  const sheep = (n, dx = 0) => `<g transform="translate(${dx} 0)"><g data-tap="sheep">${im(n)}${shape(at[n], 0.9)}</g></g>`;
  // the same clump of shamrocks at each lucky spot
  const c = at.clover, clover = (x, y, s) => `<g transform="translate(${x - (c[0] + c[2] / 2) * s} ${y - (c[1] + c[3] / 2) * s}) scale(${s})"><g data-tap="clover">${im('clover')}<circle cx="${c[0] + c[2] / 2}" cy="${c[1] + c[3] / 2}" r="${20 / s}" ${hit}/></g></g>`;
  // somebody has lit the old tower by night
  const windows = night ? `<g pointer-events="none">${glow('irw', 46.6, 338, 46, '#FFC765', 0.45)}${[[46.8, 328.5], [36.4, 358], [57.1, 358]].map(([x, y]) => `<path d="M${x - 3.1} ${y} v-13 a3.1 3.2 0 0 1 6.2 0 v13z" fill="#FFD27A"/>`).join('')}</g>` : '';
  return {
    top: S[0][1],
    back: `<g class="lay-sky">${sky('irsky', S)}${lamp}</g>
      <g class="lay-cloud">${clouds(im, at)}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}${bow}
        <g data-tap="castle">${im('castle')}<rect x="${at.castle[0]}" y="${at.castle[1]}" width="${at.castle[2]}" height="${at.castle[3]}" ${hit}/>${windows}</g>
        ${sheep('sheep0')}${sheep('sheep1', -24)}${sheep('lamb', -14)}
        <g data-tap="gold">${im('gold')}<rect x="${g[0]}" y="${g[1]}" width="${g[2]}" height="${g[3]}" ${hit}/></g>
        <g pointer-events="none">${glow('irg', gx, gy + 4, 54, '#FFE27A', night ? 0.75 : 0.5)}${[[-16, -8], [10, -16], [22, 2], [-4, -24]].map(([x, y], i) => `<path class="twinkle t${i % 3}" d="M${gx + x} ${gy + y - 6} l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6z" fill="#FFF6C8"/>`).join('')}</g>
        ${[[34, 606, 0.95], [62, 668, 1.25], [346, 672, 1.2], [318, 612, 0.9], [-70, 640, 1.1], [470, 650, 1.2]].map((q) => clover(...q)).join('')}</g>`,
    air: night ? 'fireflies' : 'pollen',
  };
}
