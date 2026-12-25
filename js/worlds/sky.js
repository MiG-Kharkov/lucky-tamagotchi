import { hit, shape, sky, glow, starry, clouds } from './kit.js';

// A grassy island above a sea of clouds: a little island with a waterfall, a rainbow slide from it, a balloon on a rope,
// two cloud sheep, more islands far off (one has a cottage, its window is lit at night)
const BOW = ['#FF5E62', '#FF9F43', '#FFDD57', '#5FD38A', '#5CC8FF', '#4F7BFF', '#A57CFF'];
const SLIDE = [[98, 356], [100, 440], [80, 540], [20, 622]];
// the seven lanes of the slide, as tools/render/worlds/sky.py lays them
const bez = (t) => { const s = 1 - t, w = [s ** 3, 3 * s * s * t, 3 * s * t * t, t ** 3]; return [0, 1].map((k) => SLIDE.reduce((a, p, i) => a + p[k] * w[i], 0)); };
const lane = (i, t) => { const [x, y] = bez(t), [x1, y1] = bez(Math.max(0, t - 0.01)), [x2, y2] = bez(Math.min(1, t + 0.01)), dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy), g = (3 - i) * (3.7 + 3.6 * t); return `${(x + (dy / l) * g).toFixed(1)} ${(y - (dx / l) * g).toFixed(1)}`; };
const LANES = BOW.map((c, i) => 'M' + Array.from({ length: 17 }, (_, k) => lane(i, 0.03 + (k / 16) * 0.92)).join('L'));

export default function skyIslands({ im, at, night, dusk }) {
  const S = night ? [[0, '#0A1240'], [0.5, '#1E3074'], [0.88, '#5468B4'], [1, '#8494D2']] : dusk ? [[0, '#5566B8'], [0.45, '#C98CB8'], [0.8, '#FFB48E'], [1, '#FFE2B4']] : [[0, '#3C94E6'], [0.5, '#86C8F6'], [0.86, '#D8F0FE'], [1, '#F2FAFF']];
  // what shows between the clouds of the sea
  const sea = night ? ['#7E8ECC', '#2E3F86'] : dusk ? ['#FFD9B0', '#B984B4'] : ['#EEF8FF', '#A9D3F4'];
  const sunAt = dusk ? [150, 396] : [246, 66];
  const lamp = night
    ? `${starry(50, 5)}<g data-tap="moon">${glow('sm', 246, 48, 130, '#DCE6FF', 0.6)}<circle cx="246" cy="48" r="28" fill="#FBF6E3"/><circle cx="237" cy="42" r="5.5" fill="#E7DFC6"/><circle cx="254" cy="57" r="7" fill="#EAE2CB"/><circle cx="252" cy="37" r="3.2" fill="#E7DFC6"/></g>`
    : `<g data-tap="sun">${glow('ss', ...sunAt, dusk ? 220 : 170, dusk ? '#FFD59A' : '#FFF6CC', 0.95)}<circle cx="${sunAt[0]}" cy="${sunAt[1]}" r="${dusk ? 30 : 25}" fill="${dusk ? '#FFEBBE' : '#FFFCEE'}"/></g>`;
  // the lamps of the evening: the cottage's window, the burner's light in the balloon
  const lit = night || dusk, k = night ? 1 : 0.6;
  const cottage = lit ? `<g pointer-events="none">${glow('scot', 220.6, 335.4, 13, '#FFCB6B', 0.85 * k)}<rect x="219" y="334" width="3.2" height="3" rx=".5" fill="#FFE09A"/></g>` : '';
  const silk = lit ? `<g class="amb zs-lamp" pointer-events="none">${glow('sbal', 344, 314, 104, '#FFB05A', 0.72 * k)}${glow('sbur', 344, 366, 24, '#FFF0B8', 0.9 * k)}</g>` : '';
  const rope = night ? '#8E86A0' : '#B08A60', w = at.water;
  return {
    top: S[0][1],
    back: `<defs><linearGradient id="ssea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sea[0]}"/><stop offset="1" stop-color="${sea[1]}"/></linearGradient><linearGradient id="shaze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sea[1]}" stop-opacity="0"/><stop offset="1" stop-color="${sea[1]}" stop-opacity=".8"/></linearGradient>
      <radialGradient id="sfl"><stop offset="0" stop-color="#FFF6C8"/><stop offset=".4" stop-color="#FFC34D" stop-opacity=".9"/><stop offset="1" stop-color="#FF8A2B" stop-opacity="0"/></radialGradient></defs>
      <g class="lay-sky">${sky('ssky', S)}${lamp}</g>
      <g class="lay-far"><rect x="-420" y="428" width="1240" height="380" fill="url(#ssea)"/>${im('far')}<rect x="-420" y="446" width="1240" height="170" fill="url(#shaze)" pointer-events="none"/><g class="zs-far amb">${im('isle1')}${im('isle0')}${cottage}${im('isle2')}</g></g>
      <g class="lay-cloud">${clouds(im, at)}</g>
      <g class="lay-mid">${im('ground')}
      <g class="zs-thing">
        <g data-tap="skyFalls"><path d="M-8 296 L62 262 L122 262 L140 338 L112 392 L70 440 L44 420 L-2 420Z" ${hit}/>${im('falls')}<g class="zs-water">${im('water')}</g>
          <g class="zs-fall amb" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="${night ? 0.3 : 0.6}" fill="none"><path d="M${w[0] + 9} 352 V478" stroke-dasharray="10 18"/><path d="M${w[0] + 17} 350 V480" stroke-dasharray="14 14"/><path d="M${w[0] + 24} 352 V476" stroke-dasharray="8 20"/></g></g>
        <g data-tap="skyFalls"><path d="M-14 420 H46 L74 466 V508 H-20Z" ${hit}/>
          <g class="zs-mistbow">${BOW.map((c, i) => `<path d="M${-18 + i * 3.4} 482 A${48 - i * 3.4} ${48 - i * 3.4} 0 0 1 ${78 - i * 3.4} 482" stroke="${c}" stroke-width="3.8" fill="none" opacity=".85"/>`).join('')}</g>
          <g class="zs-mist">${im('mist')}</g></g>
      </g>
      <g data-tap="skyRainbow"><path class="zs-rbline" d="M${SLIDE[0]} C${SLIDE.slice(1).join(' ')}" stroke="transparent" stroke-width="54" fill="none" pointer-events="stroke"/><rect x="-24" y="600" width="86" height="56" ${hit}/>
        <g class="zs-bow7">${im('slide')}${LANES.map((d, i) => `<path class="zs-stripe" d="${d}" stroke="${BOW[i]}" stroke-width="0" stroke-linecap="round" fill="none" pointer-events="none"/>`).join('')}</g>${im('foot')}</g>
      <g class="zs-thing">
        <g data-tap="skyBalloon"><rect x="350" y="410" width="44" height="116" ${hit}/><g class="zs-rope"><path class="zs-tether amb" d="M346 404 Q352 462 372 498" stroke="${rope}" stroke-width="2" fill="none"/></g></g>
        <g class="zs-balwrap"><g class="zs-bal amb"><g data-tap="skyBalloon">${shape(at.balloon, 0.98)}<rect x="318" y="360" width="54" height="52" ${hit}/>${im('balloon')}${silk}
          <g class="zs-flame"><ellipse cx="344" cy="367" rx="9" ry="13" fill="url(#sfl)"/><path d="M344 378 q-5 -8 0 -19 q5 11 0 19z" fill="#FFF3C0"/></g>
          <g class="zs-bag">${im('bag')}</g></g></g></g>
      </g>
      <g data-tap="skySheep"><rect x="294" y="516" width="106" height="66" ${hit}/><rect x="326" y="596" width="84" height="66" ${hit}/>
        <g class="zs-s1"><g class="zs-float amb">${im('sheep1')}</g></g><g class="zs-s2"><g class="zs-float zs-late amb">${im('sheep2')}</g></g></g>
      ${[[92, 690], [300, 694], [-60, 600], [-120, 650], [462, 610], [520, 660], [140, 560]].map(([x, y]) => `<g data-tap="flower"><circle cx="${x}" cy="${y}" r="17" ${hit}/></g>`).join('')}</g>`,
    air: night ? 'fireflies' : 'pollen',
  };
}
