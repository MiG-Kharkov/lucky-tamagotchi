import { hit, shape, sky, glow, starry, clouds } from './kit.js';

const spark = (x, y, r, cls) => `<path class="lwr-spark amb ${cls}" d="M${x} ${y - r} Q${x + 1} ${y - 1} ${x + r} ${y} Q${x + 1} ${y + 1} ${x} ${y + r} Q${x - 1} ${y + 1} ${x - r} ${y} Q${x - 1} ${y - 1} ${x} ${y - r}Z" fill="#fff"/>`;

// An ice rink under strings of lights, a sledging hill, a hot chocolate stall, a snow fort, a bunny carved of ice
export default function winterRink({ im, at, night, dusk }) {
  const S = night ? [[0, '#070F33'], [0.5, '#1A2D72'], [1, '#4560AE']] : dusk ? [[0, '#3F4F9E'], [0.42, '#A978B6'], [0.72, '#F08FA0'], [1, '#FFC79A']] : [[0, '#4E97DE'], [0.55, '#A9D3F3'], [1, '#F1EBE4']];
  const lamp = night
    ? `${starry(50)}<g data-tap="moon">${glow('rm', 214, 172, 130, '#DCE6FF', 0.6)}<circle cx="214" cy="172" r="26" fill="#FBF6E3"/><circle cx="205" cy="166" r="5" fill="#E7DFC6"/><circle cx="222" cy="180" r="7" fill="#EAE2CB"/><circle cx="220" cy="162" r="3" fill="#E7DFC6"/></g>`
    : `<g data-tap="sun">${glow('rs', ...(dusk ? [200, 318, 220, '#FFD9A0'] : [196, 150, 170, '#FFF6D6']), 0.95)}<circle cx="${dusk ? 200 : 196}" cy="${dusk ? 318 : 150}" r="${dusk ? 27 : 24}" fill="${dusk ? '#FFF0CC' : '#FFFDF2'}"/></g>`;
  const st = at.statue || [310, 540, 90, 130], ear = (k) => `<g class="lwr-ear">${im(k)}</g>`;
  // where the bulbs hang (the render prints it): each one twinkles in the dark
  const lights = night || dusk ? `<defs>${LAMPS.map((c, i) => `<radialGradient id="rf${i}"><stop offset="0" stop-color="#fff"/><stop offset=".28" stop-color="${c}" stop-opacity=".85"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>${BULBS.map(([x, y], i) => `<circle ${i % 2 ? '' : `class="twinkle t${(i / 2) % 3}" `}cx="${x}" cy="${y}" r="11" fill="url(#rf${i % 5})"/>`).join('')}` : '';
  // the stall is lit from inside
  const cosy = night || dusk ? `<g pointer-events="none">${glow('rw', 388, 474, 86, '#FFB45A', 0.85)}${glow('rw2', 388, 474, 40, '#FFD9A0', 0.6)}</g>` : '';
  const mug = at.mug || [345, 480, 20, 20], [mx, my] = [mug[0] + mug[2] * 0.42, mug[1]];
  return {
    top: S[0][1],
    back: `<g class="lay-sky">${sky('rsky', S)}${lamp}</g>
      <g class="lay-cloud">${clouds(im, at)}</g>
      <g class="lay-far">${im('far')}</g>
      <g class="lay-mid">${im('ground')}
        <g data-tap="rinkIce"><path d="M-130 640 Q-110 516 200 510 Q510 516 530 640 Q520 740 200 752 Q-120 740 -130 640Z" ${hit}/><g class="lwr-glint amb">${[[74, 560, 7], [318, 556, 6], [112, 690, 7], [286, 696, 6], [430, 600, 7], [-40, 610, 7]].map(([x, y, r]) => `<path d="M${x} ${y - r} Q${x + 1} ${y - 1} ${x + r} ${y} Q${x + 1} ${y + 1} ${x} ${y + r} Q${x - 1} ${y + 1} ${x - r} ${y} Q${x - 1} ${y - 1} ${x} ${y - r}Z" fill="#fff"/>`).join('')}</g></g>
        <g data-tap="rinkHill"><path d="M-140 505 Q-80 330 42 326 Q106 330 140 440 L176 506 Q80 530 -140 505Z" ${hit}/><g class="lwr-sled">${im('sled')}</g><circle class="lwr-foot" cx="178" cy="500" r="1" fill="none"/></g>
        <g pointer-events="none">${im('lights')}${lights}</g>
        <g data-tap="rinkCocoa">${im('stall')}${cosy}<path d="M296 566 V508 L316 440 L388 386 L476 440 L460 566Z" ${hit}/>
          <g class="lwr-robin amb">${im('robin')}</g><g class="lwr-mug">${im('mug')}</g>
          <g class="lwr-steam amb" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"><path d="M${mx - 4} ${my - 3} q-5 -6 0 -11 q5 -5 0 -10"/><path d="M${mx + 4} ${my - 5} q5 -6 0 -11 q-5 -5 0 -10"/></g></g>
        <g data-tap="rinkFort"><g class="lwr-flag">${im('flag')}</g>${im('fort')}${shape(at.fort, 0.98)}</g>
        <g data-tap="rinkStatue">${im('statue')}<g class="lwr-ice">${ear('earl')}${ear('earr')}</g>${shape(at.statue, 1)}
          <defs><clipPath id="rclip"><ellipse cx="${st[0] + st[2] * 0.47}" cy="${st[1] + st[3] * 0.25}" rx="${st[2] * 0.235}" ry="${st[3] * 0.2}"/><ellipse cx="${st[0] + st[2] * 0.47}" cy="${st[1] + st[3] * 0.56}" rx="${st[2] * 0.27}" ry="${st[3] * 0.17}"/></clipPath></defs>
          <g clip-path="url(#rclip)" pointer-events="none"><g class="lwr-sweep"><path d="M${st[0] - 16} ${st[1]} h16 l-32 ${st[3]} h-16z" fill="#fff" opacity=".85"/></g></g>
          ${spark(st[0] + 14, st[1] + 24, 6, '')}${spark(st[0] + st[2] - 10, st[1] + 40, 5, 's1')}${spark(st[0] + 24, st[1] + 84, 4.5, 's2')}</g></g>`,
    air: 'snow',
  };
}
const LAMPS = ['#FFB84A', '#FF6A8E', '#7CC4FF', '#86E67E', '#FF9348'];
const BULBS = [[-214, 307], [-184, 306], [-155, 303], [-127, 299], [-99, 294], [-73, 300], [-49, 316], [-27, 329], [-7, 338], [11, 345], [28, 349], [43, 352], [57, 352], [70, 352], [82, 349], [93, 346], [108, 347], [128, 353], [148, 357], [169, 360], [189, 361], [209, 361], [229, 360], [249, 357], [270, 353], [290, 347], [305, 346], [317, 349], [329, 352], [342, 353], [356, 352], [371, 349], [388, 345], [406, 338], [426, 328], [448, 316], [473, 299], [499, 293], [527, 298], [555, 303], [584, 305], [614, 306]];
