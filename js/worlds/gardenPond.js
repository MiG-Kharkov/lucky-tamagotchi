import { hit, sky, glow, starry, clouds } from './kit.js';

// The garden's pond: a bridge over the narrows, a weeping willow with a boat under it, lilies in the bay, ducks
export default function gardenPond({ im, at, snow, night, dusk }) {
  const S = night ? [[0, '#0C1440'], [0.55, '#24336F'], [1, '#5E6AA8']] : dusk ? [[0, '#5B6FB8'], [0.45, '#D88FA6'], [0.8, '#FFB98A'], [1, '#FFE0B0']] : snow ? [[0, '#7FB2E0'], [0.6, '#BFDDF3'], [1, '#EEF4FA']] : [[0, '#4FA6E8'], [0.55, '#9AD3F6'], [1, '#E6F5FB']];
  const sunAt = dusk ? [272, 374] : [286, 118];
  const lamp = night
    ? `${starry(46)}<g data-tap="moon">${glow('gpm', 250, 40, 120, '#DCE6FF', 0.55)}<circle cx="250" cy="40" r="27" fill="#FBF6E3"/><circle cx="241" cy="34" r="5" fill="#E7DFC6"/><circle cx="258" cy="48" r="7" fill="#EAE2CB"/><circle cx="256" cy="30" r="3" fill="#E7DFC6"/></g>`
    : `<g data-tap="sun">${glow('gps', ...sunAt, dusk ? 210 : 165, dusk ? '#FFD08A' : '#FFF3C2', 0.95)}<circle cx="${sunAt[0]}" cy="${sunAt[1]}" r="${dusk ? 30 : 25}" fill="${dusk ? '#FFE9B8' : '#FFFBEA'}"/></g>`;
  // a duck on the water: its own mirror image under it, a ring round it; the water's edge cuts it when it dives
  const swim = (n, i) => {
    const [x, y, w, h] = at[n], sea = y + h - 1, id = `gpw${i}`;
    return `<g><ellipse cx="${x + w / 2}" cy="${sea}" rx="${w * 0.62}" ry="${w * 0.07}" fill="none" stroke="#fff" stroke-width=".8" opacity=".28"/>
      <g transform="translate(0 ${2 * sea}) scale(1 -1)" opacity=".3">${im(n)}</g>
      <clipPath id="${id}"><rect x="${x - 60}" y="${y - 60}" width="${w + 120}" height="${h + 59}"/></clipPath><g clip-path="url(#${id})"><g class="gp-duck">${im(n)}</g></g></g>`;
  };
  const glint = night ? '#C9D6FF' : dusk ? '#FFD9A0' : '#fff';
  // by night the cottage's windows are lit, and in the snow the willow is full of little lights
  const windows = night ? `<g pointer-events="none">${glow('gpwin', 71.7, 438, 34, '#FFC765', 0.6)}<path d="M52.1 433.6 h7 v7 h-7z M84.4 433.6 h7 v7 h-7z" fill="#FFDF94"/></g>` : '';
  const fairyLights = snow && night ? `<g pointer-events="none">${glow('gpfl', 440, 320, 170, '#FFC765', 0.38)}</g>` : '';
  return {
    top: S[0][1],
    back: `<g class="lay-sky">${sky('gpsky', S)}${lamp}</g>
      <g class="lay-cloud">${clouds(im, at)}</g>
      <g class="lay-far">${im('far')}${windows}</g>
      <g class="lay-mid">${im('ground')}
        <g class="gp-ripples amb" stroke="${glint}" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".55"><path d="M-40 552 h16 M-4 546 h10 M44 640 h14 M-120 646 h18 M284 500 h12 M330 494 h18 M480 502 h16 M540 494 h12 M20 536 h12"/></g>
        ${[[-30, 498], [300, 506], [362, 490], [510, 508], [-96, 580], [58, 548]].map(([x, y], i) => `<path class="twinkle t${i % 3}" d="M${x} ${y - 4} l1 3 3 1 -3 1 -1 3 -1 -3 -3 -1 3 -1z" fill="${glint}"/>`).join('')}
        <g data-tap="pondBridge">${im('bridge')}<path d="M-92 512 Q30 400 154 512 L154 480 Q30 390 -92 480Z M-92 480 h246 v34 h-246z" ${hit}/></g>
        <g data-tap="pondDucks"><g class="gp-ducks amb">${['duck', 'chick0', 'chick1', 'chick2'].map(swim).join('')}</g><rect x="308" y="482" width="112" height="50" ${hit}/></g>
        <g data-tap="pondWillow">${im('willow')}<g class="gp-branches">${im('strands')}</g>${fairyLights}<path d="M300 470 Q290 330 360 240 Q440 180 520 240 Q590 330 580 470 L470 480 L470 556 L410 556 L410 470Z" ${hit}/></g>
        <g data-tap="pondLily">${im('lily')}<g class="gp-lily">${im('flower')}</g><path d="M-170 560 H84 L98 590 L92 640 L60 656 H-170Z" ${hit}/></g>
        ${im('reeds')}
        <g data-tap="pondBoat">${im('boat')}<rect x="300" y="578" width="166" height="70" ${hit}/></g>
        ${snow ? '' : [[150, 684], [258, 690], [330, 672], [470, 640], [-60, 700], [540, 590]].map(([x, y]) => `<g data-tap="flower"><circle cx="${x}" cy="${y}" r="17" ${hit}/></g>`).join('')}</g>`,
    air: snow ? 'snow' : night ? 'fireflies' : 'petals',
  };
}
