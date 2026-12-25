import { hit, shape, sky, glow, starry } from './kit.js';

// The moon: grey dust and craters, the Earth in a black sky, a lander with its flag, a telescope, a rover and an
// alien's greenhouse. The classes (lsm-…) are what js/zones/loc-spaceMoon.js moves.
const dots = (n, w, o) => `<path d="${Array.from({ length: n }, (_, i) => `M${-200 + ((i * 193.7 * w) % 800)} ${-200 + ((i * 87.3 * w) % 630)}h0`).join('')}" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
const mid = (p) => [p[0] + p[2] / 2, p[1] + p[3] / 2];
export default function spaceMoon({ im, at }) {
  const [ex, ey] = mid(at.earth0), er = at.earth0[2] / 2, [tx, ty] = [at.tripod[0] + at.tripod[2] / 2, at.tripod[1] + 4], [ax, ay, aw, ah] = at.ascent, g = at.ghbase, r = at.rover;
  const flame = (w, h, c) => `<path class="lsm-flame" d="M${ax + aw / 2 - w} ${ay + ah - 4} Q${ax + aw / 2} ${ay + ah + h * 2} ${ax + aw / 2 + w} ${ay + ah - 4}Z" fill="${c}"/>`;
  return {
    top: '#02030E',
    back: `<g class="lay-sky">${sky('msky', [[0, '#02030E'], [0.6, '#070A24'], [1, '#161C48']])}${dots(170, 0.9, 0.55)}${dots(50, 1.5, 0.7)}${im('milky')}${starry(44)}</g>
      <g class="lay-cloud"><g data-tap="moonEarth"><g class="lsm-halo amb">${glow('mearth', ex, ey, er * 2.3, '#6FC4FF', 0.6)}</g>
        <circle class="lsm-shine" cx="${ex}" cy="${ey}" r="${er * 1.2}" fill="none" stroke="#CFF0FF" stroke-width="4"/>
        <g class="lsm-globe">${Array.from({ length: 12 }, (_, i) => im(`earth${i}`, `class="lsm-fr${i === 11 ? ' lsm-last' : ''}" style="--i:${i}"`)).join('')}</g>
        <ellipse class="lsm-ie" cx="${ex - er * 0.05}" cy="${ey - er * 0.51}" rx="${er * 0.06}" ry="${er * 0.075}" fill="#5CE070" opacity="0"/><circle cx="${ex}" cy="${ey}" r="${er}" ${hit}/></g></g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}
        <g data-tap="moonFlag"><g class="lsm-flagcloth">${im('flag')}</g>${im('lander')}
          <g class="lsm-ascent">${flame(12, 26, '#FFB347')}${flame(7, 16, '#FFF3A8')}${im('ascent')}</g><g class="lsm-myflag"><g>${im('myflag')}</g></g>
          <rect x="${at.flag[0]}" y="${ay}" width="${at.lander[0] + at.lander[2] - at.flag[0]}" height="${at.lander[1] + at.lander[3] - ay}" ${hit}/></g>
        <g data-tap="moonGreenhouse">${im('ghbase')}<g class="lsm-cglow amb">${glow('mgh', g[0] + g[2] / 2, g[1] + g[3] * 0.4, g[2] * 0.5, '#C8FF9E', 0.5)}</g>
          <g class="lsm-alienup"><g class="lsm-alien amb"><g class="lsm-arm">${im('arm')}</g>${im('alien')}${[0, 1, 2].map((i) => `<g class="lsm-eye">${im('eye' + i)}</g>`).join('')}</g></g>
          <g class="lsm-carrot lsm-c1">${im('carrot0')}</g><g class="lsm-carrot lsm-c2">${im('carrot1')}</g>${im('ghglass')}
          ${[[0.06, '#7CF08A'], [0.94, '#FF6F9A']].map(([k, c]) => `<circle class="lsm-blink amb" cx="${g[0] + g[2] * k}" cy="${g[1] + g[3] * 0.62}" r="2" fill="${c}"/>`).join('')}${shape([at.ghglass[0], at.ghglass[1], g[2], g[1] + g[3] - at.ghglass[1]], 1)}</g>
        <g data-tap="moonEarth" class="lsm-scope">${im('tripod')}<g transform="translate(${tx} ${ty})"><g class="lsm-tube"><g transform="translate(${-tx} ${-ty})">${im('tube')}</g></g></g>
          <rect x="${at.tripod[0] - 6}" y="${at.tube[1]}" width="${at.tripod[2] + 24}" height="${at.tripod[1] + at.tripod[3] - at.tube[1]}" ${hit}/></g>
        <g data-tap="moonRover"><g class="lsm-rover">${im('rover')}<g class="lsm-dish amb">${im('roverdish')}</g><g class="lsm-head">${im('roverhead')}<g class="lsm-eyes">${im('rovereyes')}</g></g>
          ${[0, 1, 2].map((i) => `<g class="lsm-wheel">${im('wheel' + i)}</g>`).join('')}<circle class="lsm-blink amb" cx="${r[0] + r[2] * 0.9}" cy="${r[1] + r[3] * 0.42}" r="2" fill="#FF5E62"/></g>${shape([r[0], at.roverhead[1], r[2], r[1] + r[3] - at.roverhead[1]], 1)}</g>
        <g data-tap="moonCrater"><defs><radialGradient id="mdust"><stop offset="0" stop-color="#E9E4DC"/><stop offset="1" stop-color="#E9E4DC" stop-opacity="0"/></radialGradient></defs><ellipse cx="200" cy="682" rx="140" ry="27" ${hit}/><ellipse class="lsm-cdust" cx="200" cy="682" rx="110" ry="24" fill="url(#mdust)"/></g></g>`,
    air: 'dust',
  };
}
