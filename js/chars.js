// Lucky and Tali, drawn from rendered layers (tools/render): real fur and light, one picture for each part that moves.
// The sheet is the old drawing's (viewBox 0 0 200 210) and so are the group names, so his clothes, the props and the
// moves that CSS makes on .head, .ear-l, .paw-l… fall where they always did.
//   .r-…  wrappers for the living movement (js/life.js turns them; CSS never does, so the two don't fight)
//   the pictures don't take taps (a picture's empty corners would): invisible shapes in the old places do
import { SPRITES } from './sprites.js';

const INK = '#2B1710';
let n = 0;
// Safari paints only as far as it thinks a picture reaches: this clear sheet tells it about ears and hats up in the air
const REACH = '<rect x="-70" y="-130" width="340" height="350" fill="#fff" fill-opacity="0" pointer-events="none"/>';
const uid = () => 'c' + (n++).toString(36);
const pic = (who, part, extra = '') => { const [x, y, w, h] = SPRITES[who][part]; return `<image href="img/${who}/${part}.webp" x="${x}" y="${y}" width="${w}" height="${h}" pointer-events="none" ${extra}/>`; };

// ---------- Lucky's face ----------
const EY = 90, EL = 79.5, ER = 120.5;
// one open eye: the dark ball, a brown iris lit from below, a pupil that widens, a window's light that stays put
// (droop: how much the lid hangs at the outer corner; a level or an inward one looks cross, not sleepy)
function eye(cx, u, { r = 11.6, look = 0, lid = 0, droop = 0 } = {}) {
  const hang = droop ? `transform="rotate(${cx < 100 ? -droop : droop} ${cx} ${EY - r + lid * 2 * r})"` : '';
  return `<g class="eye"><ellipse cx="${cx}" cy="${EY}" rx="${r + 1.7}" ry="${r + 1.1}" fill="${INK}"/>
    <g clip-path="url(#${u}${cx < 100 ? 'l' : 'r'})"><g class="gaze" ${look ? `transform="translate(${look} 0)"` : ''}>
      <circle cx="${cx}" cy="${EY + 0.4}" r="${r - 0.2}" fill="url(#${u}iris)"/>
      <circle class="pupil" cx="${cx}" cy="${EY + 0.2}" r="${r * 0.62}" fill="#0D0504"/></g>
      <ellipse cx="${cx}" cy="${EY + r * 0.86}" rx="${r * 0.72}" ry="${r * 0.42}" fill="#FFC48A" opacity=".34"/>
      <ellipse cx="${cx}" cy="${EY - r}" rx="${r * 1.2}" ry="${r * 0.55}" fill="#000" opacity=".32"/></g>
    <ellipse cx="${cx - 3.9}" cy="${EY - 4.7}" rx="3.9" ry="4.3" fill="#fff"/><circle cx="${cx + 4.4}" cy="${EY + 4.6}" r="1.75" fill="#fff" opacity=".85"/>
    ${lid ? `<g clip-path="url(#${u}${cx < 100 ? 'l' : 'r'}o)"><path ${hang} d="M${cx - r - 4} ${EY - r - 8} h${2 * r + 8} v${lid * 2 * r + 8} q${-r - 4} ${lid > 0.4 ? 3.5 : 5.5} ${-2 * r - 8} 0z" fill="url(#${u}lid)"/></g><path ${hang} d="M${cx - r - 1.2} ${EY - r + lid * 2 * r} q${r + 1.2} ${lid > 0.4 ? 3.5 : 5.5} ${2 * r + 2.4} 0" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : ''}</g>`;
}
// a closed eye: a soft tapered line, up (laughing) or down (asleep)
const shut = (cx, up) => (up
  ? `<path d="M${cx - 12} ${EY + 4.5} Q${cx} ${EY - 13} ${cx + 12} ${EY + 4.5} Q${cx} ${EY - 6.4} ${cx - 12} ${EY + 4.5}Z" fill="${INK}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`
  : `<path d="M${cx - 12} ${EY - 1.5} Q${cx} ${EY + 12.5} ${cx + 12} ${EY - 1.5} Q${cx} ${EY + 7} ${cx - 12} ${EY - 1.5}Z" fill="${INK}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`);
const brow = (cx, lift = 0, tilt = 0) => `<path transform="rotate(${tilt} ${cx} ${72 - lift})" d="M${cx - 9} ${74 - lift} q9 -6.5 18 0 q-9 -3 -18 0z" fill="#A9571F" stroke="#A9571F" stroke-width="1.4" stroke-linejoin="round"/>`;

function luckyEyes(face, u) {
  const e = (cx, o) => eye(cx, u, o);
  // the inner .fx part of stars, hearts and spirals is what CSS animates (twinkle, beat, spin)
  const star = (cx) => `<g transform="translate(${cx} 90) scale(.98)"><path class="fx" d="M0 -14 l4.2 8.6 9.6 1.2 -7 6.6 1.8 9.4 -8.6 -4.6 -8.6 4.6 1.8 -9.4 -7 -6.6 9.6 -1.2z" fill="url(#${u}gold)" stroke="#9A5B00" stroke-width="1.6" stroke-linejoin="round"/></g>`;
  const heart = (cx) => `<g transform="translate(${cx} 91) scale(1.14)"><g class="fx"><path d="M0 9 C-15 -2 -13 -17 0 -8 C13 -17 15 -2 0 9Z" fill="url(#${u}love)" stroke="#A81648" stroke-width="1.4"/><ellipse cx="-5" cy="-6" rx="3" ry="2" fill="#fff" opacity=".85"/></g></g>`;
  const spiral = (cx) => `<g transform="translate(${cx} 90) scale(1.1)"><path class="fx" d="M0 0 q4 -1 3 3 q-1 6 -7 4 q-7 -3 -4 -10 q4 -8 12 -4 q8 5 3 14" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`;
  switch (face) {
    case 'happy': case 'laugh': case 'grin': return shut(EL, true) + shut(ER, true);
    case 'smug': return `<g class="eyes">${e(EL, { look: 3, lid: 0.42 })}${e(ER, { look: 3, lid: 0.42 })}</g>`;
    case 'wink': case 'cheeky': return shut(EL, true) + `<g class="eyes">${e(ER)}</g>`;
    case 'shy': return `<g class="eyes">${e(EL, { look: -2.5, lid: 0.34, droop: 11 })}${e(ER, { look: -2.5, lid: 0.34, droop: 11 })}</g>` + brow(EL, 2, -10) + brow(ER, 2, 10);
    case 'surprised': return `<g class="eyes">${e(EL, { r: 13.4 })}${e(ER, { r: 13.4 })}</g>` + brow(EL, 5, -5) + brow(ER, 5, 5);
    case 'stars': return star(EL) + star(ER);
    case 'hearts': return heart(EL) + heart(ER);
    case 'dizzy': return spiral(EL) + spiral(ER);
    case 'sleep': return shut(EL, false) + shut(ER, false);
    case 'tired': return `<g>${e(EL, { lid: 0.52, droop: 13 })}${e(ER, { lid: 0.52, droop: 13 })}</g>` + brow(EL, 0, -13) + brow(ER, 0, 13);
    case 'sad': return `<g class="eyes">${e(EL, { r: 12.2 })}${e(ER, { r: 12.2 })}</g>` + brow(EL, 1, -17) + brow(ER, 1, 17);
    default: return `<g class="eyes">${e(EL)}${e(ER)}</g>`;
  }
}

function luckyMouth(face, u) {
  const L = '#8A4A38', line = (d, w = 1.9) => `<path d="${d}" stroke="${L}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  const philtrum = line('M100 108.6 v3.6');
  const base = philtrum + line('M100 112.2 q-4.6 4.6 -9.6 1.2 M100 112.2 q4.6 4.6 9.6 1.2');
  const blush = `<ellipse cx="66" cy="107" rx="13" ry="8" fill="url(#${u}blush)"/><ellipse cx="134" cy="107" rx="13" ry="8" fill="url(#${u}blush)"/>`;
  const teeth = '<path d="M96.4 113 h7.2 v4.6 q-1.8 1.4 -3.5 .1 q-1.8 1.3 -3.7 -.1z" fill="#FFFDF7"/><path d="M100 113 v4.6" stroke="#E6D9C8" stroke-width=".7"/>';
  switch (face) {
    case 'laugh': case 'eat': case 'stars': case 'wink':
      return `<path d="M90 112.4 q10 3 20 0 q-1.4 13 -10 13 q-8.600 0 -10 -13z" fill="#7C2436"/><path d="M94 121.500 q6 -4.500 12 0 q-2.200 3.900 -6 3.900 q-3.800 0 -6 -3.900z" fill="#F0808C"/>${teeth}${philtrum}`;
    case 'surprised': return philtrum + '<ellipse cx="100" cy="118" rx="4.800" ry="6.200" fill="#7C2436"/><ellipse cx="100" cy="121.200" rx="3" ry="2.200" fill="#F0808C"/>';
    case 'grin':
      return `<path d="M84 110 q16 6.500 32 0 q-3 15.500 -16 15.500 q-13 0 -16 -15.500z" fill="#7C2436" stroke="${L}" stroke-width="1.500" stroke-linejoin="round"/><path d="M86.500 111.500 q13.500 5 27 0 l-1 4 q-12.500 4 -25 0z" fill="#FFFDF7"/><path d="M93 121.500 q7 -4 14 0 q-3 3 -7 3 q-4 0 -7 -3z" fill="#F0808C"/>${philtrum}`;
    case 'cheeky': return base + '<path d="M94.500 114 q5.500 2 11 0 q.5 10 -5.500 10 q-6 0 -5.500 -10z" fill="#F0808C" stroke="#C4566A" stroke-width=".9"/><path d="M100 116 v5" stroke="#C4566A" stroke-width=".9" opacity=".7"/>';
    case 'smug': return philtrum + line('M100 112.200 q-5 3 -9.500 1.800 M100 112.200 q7 2.600 12.500 -4');
    case 'dizzy': return philtrum + line('M89 117 q3 -4 6 0 t6 0 t6 0 t5 0');
    case 'shy': return base + blush;
    case 'hearts': return base + blush;
    case 'sad': return philtrum + line('M92.500 118.500 q7.500 -6.500 15 0');
    case 'sleep': return line('M100 108.600 v2.800') + '<ellipse cx="100" cy="114.600" rx="2.800" ry="2.300" fill="#7C2436" opacity=".85"/>';
    default: return base;
  }
}

export const LUCKY_FACES = ['ok', 'happy', 'laugh', 'eat', 'sleep', 'tired', 'sad', 'wink', 'cheeky', 'shy', 'surprised', 'stars', 'hearts', 'dizzy', 'grin', 'smug'];

// Only the eyes and the mouth change with the expression; the rest of the drawing stays, and so do its animations
// (Safari restarts those on a redraw).
export function setLuckyFace(root, face) {
  const eyes = root.querySelector('.face-eyes'), mouth = root.querySelector('.face-mouth'), u = root.querySelector('.lucky-svg')?.dataset.u;
  if (!eyes || !mouth || !u) return false;
  eyes.setAttribute('class', 'face-eyes f-' + face);
  eyes.innerHTML = luckyEyes(face, u);
  mouth.innerHTML = luckyMouth(face, u);
  return true;
}

const hit = 'fill="transparent" pointer-events="all"';
// W: what he wears, already drawn as layers (art.js puts it together from the wardrobe)
export function luckySvg({ face = 'ok', W, extra = '' }) {
  const u = uid();
  const clip = (id, cx) => `<clipPath id="${u}${id}"><ellipse cx="${cx}" cy="${EY}" rx="${face === 'surprised' ? 13.6 : 12}" ry="${face === 'surprised' ? 13.2 : 11.8}"/></clipPath><clipPath id="${u}${id}o"><ellipse cx="${cx}" cy="${EY}" rx="14" ry="13.400"/></clipPath>`;
  return `<svg viewBox="0 0 200 210" xmlns="http://www.w3.org/2000/svg" class="lucky-svg" data-u="${u}">${REACH}
<defs>
  <radialGradient id="${u}iris" cx="50%" cy="72%" r="66%"><stop offset="0" stop-color="#C47A3C"/><stop offset=".5" stop-color="#7C431F"/><stop offset="1" stop-color="#31170D"/></radialGradient>
  <linearGradient id="${u}lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E09A55"/><stop offset="1" stop-color="#EFB981"/></linearGradient>
  <linearGradient id="${u}gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF2A0"/><stop offset="1" stop-color="#FFB400"/></linearGradient>
  <linearGradient id="${u}love" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF7C9E"/><stop offset="1" stop-color="#E11D5B"/></linearGradient>
  <radialGradient id="${u}blush"><stop offset="0" stop-color="#FF6E7E" stop-opacity=".55"/><stop offset="1" stop-color="#FF6E7E" stop-opacity="0"/></radialGradient>
  <radialGradient id="${u}nose" cx="42%" cy="25%" r="80%"><stop offset="0" stop-color="#FFB9BC"/><stop offset=".6" stop-color="#E98792"/><stop offset="1" stop-color="#C4606E"/></radialGradient>
  <radialGradient id="${u}sh"><stop offset="0" stop-color="#1B1030" stop-opacity=".42"/><stop offset=".6" stop-color="#1B1030" stop-opacity=".2"/><stop offset="1" stop-color="#1B1030" stop-opacity="0"/></radialGradient>
  <radialGradient id="${u}under"><stop offset="0" stop-color="#5A2A14" stop-opacity=".5"/><stop offset=".7" stop-color="#5A2A14" stop-opacity=".16"/><stop offset="1" stop-color="#5A2A14" stop-opacity="0"/></radialGradient>
  ${clip('l', EL)}${clip('r', ER)}
</defs>
<ellipse class="shadow" cx="100" cy="200" rx="78" ry="11" fill="url(#${u}sh)"/>
<g class="r-tail"><g class="tail">${pic('lucky', 'tail')}<circle cx="160" cy="176" r="14" ${hit}/></g></g>
${W.back}
<g class="body"><g class="r-body">
  ${pic('lucky', 'body')}
  <ellipse cx="100" cy="152" rx="57" ry="48" ${hit}/><ellipse class="tummy" cx="100" cy="161" rx="33" ry="31" ${hit}/>
  <ellipse cx="100" cy="129" rx="50" ry="17" fill="url(#${u}under)" pointer-events="none"/><ellipse cx="100" cy="186" rx="34" ry="14" fill="url(#${u}under)" pointer-events="none" opacity=".6"/>
  <g class="feet">${pic('lucky', 'feet')}<ellipse cx="64" cy="194" rx="25" ry="11" ${hit}/><ellipse cx="136" cy="194" rx="25" ry="11" ${hit}/></g>
  ${W.body}
</g></g>
<g class="head"><g class="r-head">
  ${pic('lucky', 'head')}<ellipse cx="100" cy="90" rx="55" ry="47" ${hit}/>
  <g class="w-under">${W.under}</g>${W.neck && `<g pointer-events="none">${W.neck}</g>`}
  <g class="ear ear-l"><g class="r-ear-l">${pic('lucky', 'ear-l')}<ellipse cx="45" cy="106" rx="19" ry="45" transform="rotate(8 45 106)" ${hit}/></g></g>
  <g class="ear ear-r"><g class="r-ear-r">${pic('lucky', 'ear-r')}<ellipse cx="155" cy="106" rx="19" ry="45" transform="rotate(-8 155 106)" ${hit}/></g></g>
  <g class="r-face">
    <g class="face-eyes f-${face}">${luckyEyes(face, u)}</g>
    <g class="nose"><circle cx="100" cy="104" r="13" ${hit}/><path d="M93 101.200 q7 -4.400 14 0 q-.6 3.200 -4.200 5.400 q-2.800 2.200 -5.600 0 q-3.600 -2.200 -4.200 -5.400z" fill="url(#${u}nose)"/><ellipse cx="97.200" cy="101.400" rx="2.600" ry="1.100" fill="#fff" opacity=".6"/></g>
    <g class="face-mouth">${luckyMouth(face, u)}</g>
    <path d="M83 108.500 q-15 -7 -33 -4 M83 111 q-17 -2 -35 4.500 M84 113.500 q-15 3 -28 11.500 M117 108.500 q15 -7 33 -4 M117 111 q17 -2 35 4.500 M116 113.500 q15 3 28 11.500" stroke="#fff" stroke-width=".55" stroke-linecap="round" fill="none" opacity=".8"/>
  </g>
  <g pointer-events="none"><g class="w-face">${W.over}</g><g class="w-head">${W.head}</g></g>
</g></g>
<g class="paws"><g class="paw paw-l">${pic('lucky', 'paw-l')}<ellipse cx="84" cy="177" rx="12" ry="12" ${hit}/></g><g class="paw paw-r">${pic('lucky', 'paw-r')}<ellipse cx="116" cy="177" rx="12" ry="12" ${hit}/></g></g>
${extra}
</svg>`;
}

// ---------- Tali ----------
export const DOG_FACES = ['ok', 'happy', 'sleep', 'surprised', 'sad'];
export function dogSvg({ face = 'ok', extra = '', wear = '' } = {}) { // wear: on his head, turning with it
  const u = uid(), LX = 81, RX = 119, Y = 95;
  const open = (cx, r = 11) => `<g class="eye"><circle cx="${cx}" cy="${Y}" r="${r + 1.4}" fill="#140B0A"/><g clip-path="url(#${u}${cx < 100 ? 'l' : 'r'})"><g class="gaze"><circle cx="${cx}" cy="${Y + 0.4}" r="${r - 0.2}" fill="url(#${u}iris)"/><circle class="pupil" cx="${cx}" cy="${Y}" r="${r * 0.62}" fill="#080303"/></g>
    <ellipse cx="${cx}" cy="${Y + r * 0.86}" rx="${r * 0.7}" ry="${r * 0.4}" fill="#FFB37A" opacity=".3"/></g><ellipse cx="${cx - 3.6}" cy="${Y - 4.4}" rx="3.6" ry="4" fill="#fff"/><circle cx="${cx + 4}" cy="${Y + 4.2}" r="1.6" fill="#fff" opacity=".85"/></g>`;
  // on the black patch a dark line would be lost: a warm rim round it
  const arc = (cx, up) => { const d = up ? `M${cx - 11} ${Y + 4} Q${cx} ${Y - 12} ${cx + 11} ${Y + 4}` : `M${cx - 11} ${Y - 1} Q${cx} ${Y + 11} ${cx + 11} ${Y - 1}`; return `${cx > 100 ? `<path d="${d}" stroke="#C9A58C" stroke-width="5.600" fill="none" stroke-linecap="round"/>` : ''}<path d="${d}" stroke="#140B0A" stroke-width="3.200" fill="none" stroke-linecap="round"/>`; };
  const eyes = face === 'happy' ? arc(LX, true) + arc(RX, true) : face === 'sleep' ? arc(LX, false) + arc(RX, false) : `<g class="eyes">${open(LX, face === 'surprised' ? 12.5 : 11)}${open(RX, face === 'surprised' ? 12.5 : 11)}</g>`;
  const smile = '<path d="M100 113.500 v3.500 M100 117 q-4.500 4 -9 .6 M100 117 q4.500 4 9 .6" stroke="#3A2426" stroke-width="1.800" fill="none" stroke-linecap="round"/>';
  const mouth = face === 'happy' ? `<path d="M93.500 118 q6.500 2.400 13 0 q-.8 11.500 -6.500 11.500 q-5.700 0 -6.500 -11.500z" fill="#F0808C" stroke="#C4566A" stroke-width=".8"/><path d="M100 119.500 v6" stroke="#C4566A" stroke-width=".9" opacity=".7"/>${smile}`
    : face === 'sad' ? '<path d="M100 113.500 v3.500 M93.500 121 q6.500 -5.500 13 0" stroke="#3A2426" stroke-width="1.800" fill="none" stroke-linecap="round"/>'
      : face === 'surprised' ? '<path d="M100 113.500 v2.500" stroke="#3A2426" stroke-width="1.800" stroke-linecap="round"/><ellipse cx="100" cy="120.500" rx="3.800" ry="4.800" fill="#7C2436"/>' : smile;
  const clip = (id, cx) => `<clipPath id="${u}${id}"><circle cx="${cx}" cy="${Y}" r="${face === 'surprised' ? 12.7 : 11.3}"/></clipPath>`;
  return `<svg viewBox="0 0 200 210" xmlns="http://www.w3.org/2000/svg" class="dog-svg">${REACH}
<defs><radialGradient id="${u}iris" cx="50%" cy="74%" r="66%"><stop offset="0" stop-color="#A2622F"/><stop offset=".5" stop-color="#5E3017"/><stop offset="1" stop-color="#220E08"/></radialGradient>
  <radialGradient id="${u}sh"><stop offset="0" stop-color="#1B1030" stop-opacity=".42"/><stop offset=".6" stop-color="#1B1030" stop-opacity=".2"/><stop offset="1" stop-color="#1B1030" stop-opacity="0"/></radialGradient>
  <linearGradient id="${u}col" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF7EB5"/><stop offset="1" stop-color="#D92B78"/></linearGradient>${clip('l', LX)}${clip('r', RX)}</defs>
<ellipse class="shadow" cx="100" cy="200" rx="54" ry="9" fill="url(#${u}sh)"/>
<g class="r-tail"><g class="tail">${pic('tali', 'tail')}</g></g>
<g class="r-body">${pic('tali', 'body')}${pic('tali', 'legs')}<ellipse cx="100" cy="165" rx="38" ry="36" ${hit}/>
<path d="M72 131 q28 15 56 0 l1.500 7.500 q-29 15 -59 0z" fill="url(#${u}col)"/><circle cx="100" cy="146" r="5.400" fill="#FFD04A" stroke="#C98500" stroke-width="1"/><circle cx="98.500" cy="144.300" r="1.500" fill="#fff" opacity=".85"/></g>
<g class="dog-head"><g class="r-head">
  <g class="ear ear-l"><g class="r-ear-l">${pic('tali', 'ear-l')}</g></g><g class="ear ear-r"><g class="r-ear-r">${pic('tali', 'ear-r')}</g></g>
  ${pic('tali', 'head')}<ellipse cx="100" cy="88" rx="45" ry="40" ${hit}/>
  <g class="r-face">${eyes}<path d="M93 104.500 q7 -4.200 14 0 q-.5 4 -4 5.700 q-3 2 -6 0 q-3.500 -1.700 -4 -5.700z" fill="#1C1214"/><ellipse cx="97.500" cy="104.900" rx="2.600" ry="1.100" fill="#fff" opacity=".55"/>${mouth}</g>${wear}
</g></g>${extra}</svg>`;
}
