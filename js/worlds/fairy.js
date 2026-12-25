import { hit, sky, glow, starry } from './kit.js';
import { CAPS, FLIES, HEART, firefly, pale } from '../zones/fairy.js';

// A glade between two old trees: a fairy's door and an owl in the hollow one, mushrooms that glow in five colours,
// bluebells, a ring of toadstools; the wood behind goes off into the mist
const EYES = [[34.6, 404], [53.4, 404]];
const STEMS = [[320, 494, 1], [344, 476, 1], [366, 500, 1], [314, 522, -1]]; // the tops of the arching stems
const SWARM = [[150, 334], [204, 304], [248, 352], [176, 392], [230, 404], [118, 470], [134, 566], [272, 574], [110, 420], [144, 258], [268, 300], [200, 470], [-70, 420], [-120, 520], [470, 430], [530, 520], [440, 610]];

export default function fairy({ im, at, night, dusk }) {
  const S = night ? [[0, '#0A0D36'], [0.5, '#1F2A72'], [0.85, '#4A5CB4'], [1, '#6C7FD0']] : dusk ? [[0, '#43307E'], [0.45, '#A45CA8'], [0.8, '#FF9DA8'], [1, '#FFC9A8']] : [[0, '#3E3C92'], [0.5, '#7E6EC6'], [0.8, '#C9A0DA'], [1, '#F6C6D8']];
  const mist = night ? '#6E86DC' : dusk ? '#FFC0C4' : '#D8CBF6', lit = night ? 1 : 0.7;
  const moon = `${starry(night ? 40 : 22, 5)}<g data-tap="moon"><g class="zf2-moonglow amb">${glow('fm', 232, 96, night ? 150 : 170, night ? '#CFE0FF' : '#FFF6DE', 0.9)}</g><circle cx="232" cy="96" r="29" fill="#FFF8E6"/><circle cx="223" cy="89" r="5.5" fill="#EFE2CC"/><circle cx="241" cy="105" r="7" fill="#EFE2CC"/><circle cx="239" cy="84" r="3.4" fill="#EFE2CC"/></g>`;
  // a mushroom has a picture for every colour; the reactions name the colour (.zf2-tint, .zf2-stop) and show its picture
  const shroom = (n) => {
    const p = at[`m${n}c${n}`], x = p[0] + p[2] / 2, y = p[1] + p[3] * 0.36, r = p[2] / 2;
    return `<g class="zf2-m zf2-m${n}"><defs><radialGradient id="fh${n}">${[[0, 0.75], [0.45, 0.4], [1, 0]].map(([o, a]) => `<stop class="zf2-stop" offset="${o}" stop-color="${pale(CAPS[n])}" stop-opacity="${a * lit}"/>`).join('')}</radialGradient></defs>
      <circle class="zf2-halo amb" cx="${x}" cy="${y}" r="${r * 2}" fill="url(#fh${n})" pointer-events="none"/>
      <path class="zf2-tint" d="M${x - r} ${y + r * 0.2} A${r} ${r * 0.82} 0 0 1 ${x + r} ${y + r * 0.2}Z" fill="${CAPS[n]}" opacity="0"/>
      ${CAPS.map((c, i) => `<g class="zf2-cap" data-c="${c}"${i === n ? '' : ' style="opacity:0"'}>${im(`m${n}c${i}`)}</g>`).join('')}</g>`;
  };
  const bell = (i, x, y, r, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s}) translate(${-320 - 40 * i} -500)"><g class="zf2-bell">${im('bell' + i)}</g></g>`;
  const win = (x, y, r, o = 0.75) => `<g class="zf2-win amb" pointer-events="none">${glow(`fw${x}`, x, y, r, '#FFD27A', o)}</g>`;
  return {
    top: S[0][1],
    back: `<defs><radialGradient id="ff"><stop offset="0" stop-color="#FFFBB0" stop-opacity=".95"/><stop offset=".35" stop-color="#F2FF7A" stop-opacity=".45"/><stop offset="1" stop-color="#E8FF6A" stop-opacity="0"/></radialGradient>
      <linearGradient id="fmist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mist}" stop-opacity="0"/><stop offset=".55" stop-color="${mist}" stop-opacity=".62"/><stop offset="1" stop-color="${mist}" stop-opacity="0"/></linearGradient></defs>
      <g class="lay-sky">${sky('fsky', S)}${moon}</g>
      <g class="lay-far">${im('far')}<rect x="-420" y="330" width="1240" height="190" fill="url(#fmist)" pointer-events="none"/></g>
      <g class="lay-mid">${im('ground')}
      <g class="zf2-beam amb" pointer-events="none">${im('beam')}</g>
      ${im('tree')}
      <g data-tap="fairyOwl"><rect x="6" y="376" width="76" height="86" ${hit}/>
        <g class="zf2-owl">${im('owl')}<g class="zf2-face">${im('owlface')}${EYES.map(([x, y], i) => `<ellipse class="zf2-lid ${i ? 'zf2-lidr ' : ''}amb" cx="${x}" cy="${y}" rx="6.6" ry="6.6" fill="${night ? '#8E8AA8' : '#E2C49C'}"/>`).join('')}</g></g>${im('owlrim')}</g>
      <g data-tap="fairyDoor"><rect x="4" y="488" width="112" height="130" ${hit}/>${win(52, 506, 24)}${im('door')}${win(100, 600, 26, 0.8)}</g>
      <g data-tap="fairyBells"><rect x="288" y="466" width="110" height="98" ${hit}/>
        <g class="zf2-stem amb">${im('stems')}${STEMS.map(([x, y, s], k) => bell(k % 2, x + s * 5, y - 1, 8 * s, 1) + bell((k + 1) % 2, x + s * 16, y - 2, 0, 0.92) + bell(k % 2, x + s * 27, y + 7, -20 * s, 0.84)).join('')}</g></g>
      <g data-tap="fairyShroom"><rect x="276" y="602" width="138" height="90" ${hit}/>${[1, 0, 2].map(shroom).join('')}</g>
      <g data-tap="fairyFlies"><rect x="290" y="360" width="110" height="104" ${hit}/>
        ${FLIES.map(([x, y], i) => `<g class="zf2-ff" style="--hx:${(HEART[i][0] - x).toFixed(1)}px;--hy:${(HEART[i][1] - y).toFixed(1)}px">${firefly('f', x, y, i)}</g>`).join('')}</g>
      <g class="zf2-swarm" pointer-events="none">${SWARM.map(([x, y], i) => firefly('f', x, y, i + 5, 6.5)).join('')}</g></g>`,
    air: 'fireflies',
  };
}
