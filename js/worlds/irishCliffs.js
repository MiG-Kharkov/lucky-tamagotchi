import { hit, sky, glow, starry, clouds } from './kit.js';

// small Lucky who turns up in the middle of the stone circle
const MINI = `<ellipse rx="7" ry="1.6" fill="#000" opacity=".15"/><ellipse cy="-5" rx="5.5" ry="5" fill="#F29A4A"/><ellipse cy="-4" rx="3" ry="3" fill="#FFE3C4"/><circle cy="-12" r="5" fill="#F4A65A"/><path d="M-4 -15 q-5 2 -5 8 q2 1 3 -1z M4 -15 q5 2 5 8 q-2 1 -3 -1z" fill="#E0823A"/><circle cx="-1.8" cy="-12.5" r=".8" fill="#3A2216"/><circle cx="1.8" cy="-12.5" r=".8" fill="#3A2216"/>`;
// where the render has them: the chimney, the window sill, the harp's strings (tools/render/worlds/irishCliffs.py prints these)
const CHIMNEY = [337, 321], SILL = [360, 413];
const STRINGS = [[320.7, 523, 324.8, 535.3], [327.3, 517.5, 324.2, 545.8], [337.5, 518.2, 323.6, 556.3], [347.7, 519.8, 323.1, 566.7], [357.9, 525.5, 322.5, 577.2], [367.8, 530.3, 321.9, 587.7], [376.7, 530.9, 321.4, 598.2], [385.4, 530.6, 320.8, 608.7], [393.1, 525.5, 320.2, 619.1], [400.1, 520.7, 319.6, 629.6]];

// The cliffs over the Atlantic: headlands going away into the haze, puffins on the edge, a cottage, a stone circle, a harp
export default function irishCliffs({ im, at, night, dusk }) {
  const S = night ? [[0, '#0A1440'], [0.55, '#1F3570'], [1, '#5570AC']] : dusk ? [[0, '#566BB6'], [0.42, '#CF8BA6'], [0.8, '#FFB48A'], [1, '#FFDDB0']] : [[0, '#3F97DE'], [0.55, '#8FCDF2'], [1, '#E0F2F8']];
  const lamp = night ? `${starry(46)}<g data-tap="moon">${glow('licm', 296, 44, 120, '#DCE6FF', 0.55)}<circle cx="296" cy="44" r="27" fill="#FBF6E3"/><circle cx="287" cy="38" r="5" fill="#E7DFC6"/><circle cx="304" cy="52" r="7" fill="#EAE2CB"/><circle cx="302" cy="34" r="3" fill="#E7DFC6"/></g>` : dusk ? glow('licm', 262, 384, 230, '#FFD08A', 0.9) : '';
  const [cx, cy] = CHIMNEY, [sx, sy] = SILL, d = at.door, st = [...at.stonesF], bx = at.stonesB;
  const cX = (Math.min(st[0], bx[0]) + Math.max(st[0] + st[2], bx[0] + bx[2])) / 2, cY = st[1] + st[3];
  // a puffin with its feet at x y
  const puffin = (n, x, y, s, cls, wait, more = '') => { const p = at[n], k = `translate(${x - (p[0] + p[2] / 2) * s} ${y - (p[1] + p[3]) * s}) scale(${s})`; return `<g transform="${k}"><g class="lic-pf ${cls}"><g class="lic-bob amb" style="animation-delay:${wait}s">${im(n)}${more}</g></g></g>`; };
  const pl = at.puffinL, fish = `<g class="lic-fish" transform="translate(${pl[0] - 0.5} ${pl[1] + pl[3] * 0.27})"><path d="M0 0 q-6 -4 -12 0 q6 4 12 0z" fill="#C7DCEB"/><path d="M-11 0 l-4 -3 v6z" fill="#A9C4D8"/><circle cx="-2" cy="-.5" r=".7" fill="#2A2730"/></g>`;
  const sun = dusk ? '#FFE2A8' : '#FFFBEA', drops = night ? '#9DB4E8' : '#D8ECFA', p = at.puddle, r = at.rain, h = at.harp, o = at.ogham, c = at.cottage;
  // in the evening the cottage's windows are lit
  const lit = night || dusk ? `<g pointer-events="none" opacity="${night ? 1 : 0.75}">${glow('licw1', 355, 405, 40, '#FFC765', 0.5)}${glow('licw2', 442, 404, 40, '#FFC765', 0.5)}<path d="M345.2 395.5h9.1v8.8h-9.1z M355.9 395.5h8.7v8.8h-8.7z M345.2 405.5h9.1v8h-9.1z M355.9 405.5h8.7v8h-8.7z M432.7 395.5h9.1v8.5h-9.1z M443.8 395.5h8.6v8.5h-8.6z M432.7 405.3h9.1v5h-9.1z M443.8 405.3h8.6v5h-8.6z" fill="#FFDA8C"/></g>` : '';
  return {
    top: S[0][1],
    back: `<g class="lay-sky">${sky('licsky', S)}${lamp}</g>
      <g class="lay-cloud">${clouds(im, at)}
        <g data-tap="cliffRain" class="lic-skyg"><g class="lic-sun">${glow('licsun', r[0] + r[2] * 0.86, r[1] + 8, 92, night ? '#DCE6FF' : '#FFF3C2', night ? 0.1 : 0.95)}<circle cx="${r[0] + r[2] * 0.86}" cy="${r[1] + 8}" r="22" fill="${night ? '#FBF6E3' : sun}" opacity="${night ? 0 : 1}"/></g>
          <g class="lic-cl"><g stroke="${drops}" stroke-width="1.7" stroke-linecap="round"><g class="lic-drizzle amb" opacity=".8">${[0.2, 0.36, 0.52, 0.68, 0.82].map((k, i) => `<path d="M${r[0] + r[2] * k} ${r[1] + r[3] - 6 + (i % 2) * 5} l-3 10"/>`).join('')}</g>
            <g class="lic-pour" stroke-width="2.2">${[0.16, 0.27, 0.38, 0.49, 0.6, 0.71, 0.82].map((k, i) => `<path d="M${r[0] + r[2] * k} ${r[1] + r[3] - 8 + (i % 2) * 6} l-4 15"/>`).join('')}</g></g>${im('rain')}</g><rect x="${r[0]}" y="${r[1] - 14}" width="${r[2] + 14}" height="${r[3] + 24}" ${hit}/></g></g>
      <g class="lay-far">${im('far')}<defs><linearGradient id="lichz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${S.at(-1)[1]}" stop-opacity="0"/><stop offset=".5" stop-color="${S.at(-1)[1]}"/><stop offset="1" stop-color="${S.at(-1)[1]}" stop-opacity="0"/></linearGradient></defs><rect x="-420" y="372" width="1240" height="72" fill="url(#lichz)" opacity=".5" pointer-events="none"/>        <g class="lic-gulls amb" stroke="${night ? '#AFC0EE' : '#fff'}" stroke-width="2" fill="none" stroke-linecap="round"><path class="lic-gull amb" d="M236 356 q6 -6 12 0 q6 -6 12 0"/><path class="lic-gull amb" d="M270 374 q4 -4 8 0 q4 -4 8 0" style="animation-delay:-.6s"/><path class="lic-gull amb" d="M-90 350 q6 -6 12 0 q6 -6 12 0" style="animation-delay:-.3s"/></g>
        ${im('head')}<g class="lic-foam amb">${im('surf')}</g>
        <g class="lic-waves amb" stroke="#fff" stroke-width="1.4" fill="none" opacity=".5" stroke-linecap="round"><path d="M206 452 h12 M226 470 h16 M196 498 h18 M150 548 h14 M20 556 h16 M-60 560 h20 M250 440 h9 M-140 566 h18"/></g>
        <g data-tap="cliffStones" class="lic-circle"><defs><radialGradient id="licglo"><stop offset="0" stop-color="#FFF4B8" stop-opacity=".95"/><stop offset="1" stop-color="#FFF4B8" stop-opacity="0"/></radialGradient></defs><ellipse class="lic-glow" cx="${cX}" cy="${cY - 14}" rx="84" ry="32" fill="url(#licglo)"/>
          ${im('stonesB')}<g transform="translate(${cX} ${cY - 3}) scale(1.05)"><g class="lic-mini">${MINI}</g></g>${im('stonesF')}<rect x="${cX - 66}" y="${cY - 40}" width="132" height="50" ${hit}/></g></g>
      <g class="lay-mid">${im('ground')}<circle class="lic-m-sea" cx="66" cy="558" r="1" fill="none"/>
        <g transform="translate(-18 1)"><g data-tap="cliffCottage" class="lic-home"><defs><radialGradient id="licsm"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
          <g class="lic-smokes">${[0, 1, 2].map((i) => `<circle class="lic-puff amb" cx="${cx}" cy="${cy - 4}" r="${8 + i}" fill="url(#licsm)" opacity="0" style="animation-delay:${-i * 1.7}s"/>`).join('')}${[0, 1, 2, 3].map((i) => `<circle class="lic-big" cx="${cx}" cy="${cy - 6}" r="${10 + i * 3}" fill="url(#licsm)" style="animation-delay:${i * 0.35}s"/>`).join('')}</g>
          ${im('cottage')}${lit}<rect class="lic-hearth" x="${d[0] + 1}" y="${d[1] + 1}" width="${d[2] - 2}" height="${d[3]}" fill="#FFB347"/><g class="lic-door">${im('door')}</g>
          <path class="lic-steam amb" d="M${sx - 5} ${sy - 7} q-2 -3 0 -6 M${sx - 2} ${sy - 7} q2 -3 0 -6" stroke="#fff" stroke-width="1.1" fill="none" opacity=".8"/><path d="M${sx - 7} ${sy - 6} h7 v3 q0 2.6 -3.5 2.6 q-3.5 0 -3.5 -2.6z" fill="#fff"/>
          <g class="lic-scone"><ellipse cx="${sx + 6}" cy="${sy - 2.4}" rx="4.6" ry="2.5" fill="#D99A4C"/><ellipse cx="${sx + 6}" cy="${sy - 4}" rx="3.8" ry="1.7" fill="#F0C27A"/><ellipse cx="${sx + 6}" cy="${sy - 5}" rx="2.5" ry="1.1" fill="#FFF8EA"/><circle cx="${sx + 6}" cy="${sy - 5.6}" r="1.1" fill="#D62839"/></g>
          <rect x="${c[0]}" y="${c[1]}" width="${c[2]}" height="${c[3]}" ${hit}/></g></g>
        <g data-tap="cliffPuffins"><g class="lic-flock"><clipPath id="licedge"><rect x="-60" y="440" width="240" height="120"/></clipPath><g clip-path="url(#licedge)">${puffin('puffinL', 90, 565, 0.84, 'lic-pf3', -0.8, fish)}</g>${puffin('puffinR', 32, 585, 1, 'lic-pf1', 0)}${puffin('puffinL', 62, 579, 1.04, 'lic-pf2', -1.7)}</g><rect x="14" y="522" width="90" height="64" ${hit}/></g>
        <g data-tap="cliffStones" class="lic-ogham">${im('ogham')}<rect x="${o[0]}" y="${o[1]}" width="${o[2]}" height="${o[3]}" ${hit}/></g>
        <g data-tap="cliffRain" class="lic-puddle">${im('puddle')}<g fill="none" stroke="#fff" stroke-width="1.2">${[[0.35, 0.55, 0], [0.66, 0.4, -1.2], [0.52, 0.7, -2.1]].map(([k, q, w]) => `<ellipse class="lic-ring amb" cx="${p[0] + p[2] * k}" cy="${p[1] + p[3] * q}" rx="8" ry="2.4" style="animation-delay:${w}s"/>`).join('')}</g><rect x="${p[0]}" y="${p[1] - 6}" width="${p[2]}" height="${p[3] + 12}" ${hit}/></g>
        <g data-tap="cliffHarp">${im('harp')}<g stroke="${night ? '#E8D9A0' : '#FFF2C0'}" stroke-width="1.1" stroke-linecap="round">${STRINGS.map(([x1, y1, x2, y2], i) => `<path class="lic-str" d="M${x1} ${y1} L${x2} ${y2}" style="animation-delay:${(i * 0.05).toFixed(2)}s"/>`).join('')}</g><rect x="${h[0]}" y="${h[1]}" width="${h[2]}" height="${h[3]}" ${hit}/></g>
        ${[[200, 690], [470, 640], [-80, 680], [540, 600]].map(([x, y]) => `<g data-tap="flower"><circle cx="${x}" cy="${y}" r="17" ${hit}/></g>`).join('')}</g>`,
    air: night ? 'fireflies' : 'pollen',
  };
}
