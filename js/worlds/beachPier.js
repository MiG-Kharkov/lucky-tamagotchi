import { hit, shape, clouds } from './kit.js';
import { seaSky, surf, glints } from './beach.js';

// A wooden pier with lanterns, a lighthouse on its rocks, a striped beach hut, a sandcastle, a bottle with a letter
export default function beachPier({ im, at, night, dusk }) {
  const S = seaSky('psky', { night, dusk }, [196, 170], [226, 128]), foot = 'style="transform-origin:50% 100%"';
  const L = at.lantern || [306, 160, 36, 60], lx = L[0] + L[2] / 2, ly = L[1] + L[3] * (night || dusk ? 0.52 : 0.56), B = at.gull || [186, 380, 30, 24];
  // in the evening the lanterns along the pier and the hut's round window are lit here
  const lit = (x, y, r, i) => `<circle ${i % 2 ? '' : `class="twinkle t${(i / 2) % 3}" `}cx="${x}" cy="${y}" r="${r}" fill="url(#plamp)"/><circle cx="${x}" cy="${y}" r="${r * 0.16}" fill="#FFF3CF"/>`;
  const lamps = night || dusk ? `<defs><radialGradient id="plamp"><stop offset="0" stop-color="#FFF1C4" stop-opacity=".95"/><stop offset=".3" stop-color="#FFC25E" stop-opacity=".6"/><stop offset="1" stop-color="#FFAE40" stop-opacity="0"/></radialGradient></defs><g pointer-events="none">${LAMPS.map(([x, y, r], i) => lit(x, y, r, i)).join('')}</g>` : '';
  const cosy = night || dusk ? `<g pointer-events="none"><circle cx="384.6" cy="527.4" r="7" fill="#FFD37A"/><circle cx="384.6" cy="527.4" r="30" fill="url(#plamp)" opacity=".8"/></g>` : '';
  return {
    top: S.top,
    back: `<g class="lay-sky">${S.svg}</g>
      <g class="lay-cloud">${clouds(im, at)}${night ? '' : `<g class="lbp-gulls amb" pointer-events="none">${im('bird0')}${im('bird1')}</g>`}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}<g class="lbp-boat amb" pointer-events="none">${im('sail')}</g>${surf(im)}
        <g class="lbp-waves amb" pointer-events="none">${glints([[214, 420, 4], [236, 432, 5], [208, 446, 6], [246, 462, 6], [120, 424, 4], [280, 470, 5]], dusk ? '#FFE9B0' : '#fff')}</g>
        <defs><linearGradient id="pbeam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFF6C8" stop-opacity="0"/><stop offset="1" stop-color="#FFF3B8" stop-opacity=".9"/></linearGradient><radialGradient id="pglow"><stop offset="0" stop-color="#FFF9D8"/><stop offset=".4" stop-color="#FFF0B0" stop-opacity=".6"/><stop offset="1" stop-color="#FFF0B0" stop-opacity="0"/></radialGradient></defs>
        <path class="lbp-beam" d="M${lx} ${ly} L${lx - 240} ${ly - 44} L${lx - 240} ${ly + 44}Z" fill="url(#pbeam)"/>
        <g data-tap="pierLighthouse">${im('tower')}<path d="M${lx - 26} ${ly + 24} H${lx + 26} L${lx + 34} 478 H${lx - 34}Z" ${hit}/></g>
        <g data-tap="pierLighthouse">${im('lantern')}<rect x="${lx - 30}" y="${L[1] - 6}" width="60" height="${L[3] + 14}" ${hit}/>${night || dusk ? `<circle cx="${lx}" cy="${ly}" r="46" fill="url(#pglow)" opacity=".75" pointer-events="none"/>` : ''}<circle class="lbp-lamp amb" cx="${lx}" cy="${ly}" r="7" fill="#FFF3C0" opacity=".9"/></g>
        <circle class="lbp-glow" cx="${lx}" cy="${ly}" r="52" fill="url(#pglow)"/>${im('rocks')}
        <g data-tap="pierDeck">${im('deck')}${lamps}<path d="M-120 610 L-60 470 L160 380 L200 384 L200 440 L40 520 L-20 610Z" ${hit}/><g class="lbp-gull"><g class="lbp-gullbob amb">${im('gull')}<ellipse cx="${B[0] + B[2] / 2}" cy="${B[1] + B[3] / 2}" rx="24" ry="22" ${hit}/></g></g></g>
        <g data-tap="pierDeck" ${foot}>${im('post')}<g class="lbp-buoy">${im('buoy')}</g>${shape(at.post, 1.1)}</g>
        <g data-tap="pierHut" ${foot}>${im('hut')}<g class="lbp-flag amb">${im('hutflag')}</g><g class="lbp-door">${im('door')}${cosy}</g>${shape(at.hut, 0.95)}</g>
        <g data-tap="pierCastle" ${foot}>${im('pail')}<g class="lbp-castle"><g class="lbp-newtower">${im('newtower')}</g>${im('castle')}<g class="lbp-flag amb">${im('cflag')}</g>${marks(at.castle)}</g>${shape(at.castle, 1)}</g>
        <g data-tap="pierBottle">${im('weed')}<g class="lbp-bottle">${im('bottle')}</g><ellipse cx="348" cy="664" rx="46" ry="22" ${hit}/></g></g>`,
  };
}
// where the pier's lanterns are in the picture, and how far each one shines
const LAMPS = [[-145, 449, 30], [-22, 425, 22], [54, 424, 22], [76, 414.5, 18], [128.4, 409, 15], [130.2, 415.5, 15], [160.7, 407, 12], [170.2, 410, 12]];
// two unseen marks in the castle: its gate and its window, where the crab goes in and looks out
const marks = (c) => (c ? `<circle class="lbp-gate" cx="${c[0] + c[2] * 0.5}" cy="${c[1] + c[3] * 0.82}" r="3" fill="none"/><circle class="lbp-keep" cx="${c[0] + c[2] * 0.5}" cy="${c[1] + c[3] * 0.52}" r="3" fill="none"/>` : '');
