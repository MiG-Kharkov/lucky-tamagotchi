import { hit, shape, sky, glow, starry, clouds } from './kit.js';

// Dino valley: a sleepy volcano over the jungle, a long-necked dinosaur, an egg in a nest, a rock with fossils and giant
// footprints. The classes (zd-…) are what js/zones/dino.js moves.
export default function dino({ im, at, night, dusk }) {
  const S = night ? [[0, '#0A1238'], [0.55, '#22336E'], [1, '#6A6FA8']] : dusk ? [[0, '#4F5FA8'], [0.42, '#C97FA0'], [0.78, '#FF9E72'], [1, '#FFD79A']] : [[0, '#3FA4DA'], [0.5, '#A4DAEE'], [0.8, '#E6EFE6'], [1, '#FFEBC8']];
  const [sx, sy] = dusk ? [330, 330] : [322, 96], v = at.volcano, cx = v[0] + v[2] / 2, cy = v[1] + 12;
  const lamp = night
    ? `${starry(44)}<g data-tap="moon">${glow('dm', 306, 56, 120, '#DCE6FF', 0.5)}<circle cx="306" cy="56" r="25" fill="#FBF6E3"/><circle cx="298" cy="50" r="5" fill="#E7DFC6"/><circle cx="314" cy="63" r="6" fill="#EAE2CB"/></g>`
    : `<g data-tap="sun">${glow('ds', sx, sy, dusk ? 220 : 170, dusk ? '#FFC47A' : '#FFF6CE', 0.95)}<circle cx="${sx}" cy="${sy}" r="${dusk ? 32 : 25}" fill="${dusk ? '#FFE3A8' : '#FFFBEA'}"/></g>`;
  // the day's lava over the darker pictures of evening and night: it glows by itself
  const lv = at.lava, lava = lv && (dusk || night) ? `<image href="img/dino-day/lava.webp" x="${lv[0]}" y="${lv[1]}" width="${lv[2]}" height="${lv[3]}" pointer-events="none"/>` : '';
  const s = at.smoke, three = (f) => [0, 1, 2].map(f).join('');
  return {
    top: S[0][1],
    back: `<g class="lay-sky">${sky('dsky', S)}${lamp}</g><g class="lay-cloud">${clouds(im, at)}</g>
      <g class="lay-far">${im('far')}
        <g data-tap="volcano">${dusk || night ? glow('dlava', cx, cy, 90, '#FF7A3A', 0.6) : ''}<g class="zd-glow">${glow('dhot', cx, cy, 120, '#FFA050', 0.95)}</g>
          <g class="zd-smoke">${three(() => `<g class="amb" opacity=".85"><g transform="translate(${cx - s[0] - s[2] / 2} ${cy - 6 - s[1] - s[3] / 2})">${im('smoke')}</g></g>`)}</g>
          <g class="zd-rings">${three(() => `<g class="zd-ring"><ellipse cx="${cx}" cy="${cy - 6}" rx="17" ry="6" fill="none" stroke="#fff" stroke-width="7" opacity=".35"/><ellipse cx="${cx}" cy="${cy - 6}" rx="17" ry="6" fill="none" stroke="#FFFDF8" stroke-width="3.6" opacity=".9"/></g>`)}</g>
          <g class="zd-cone">${im('volcano')}${lava}<g class="zd-shut">${im('voshut')}</g><g class="zd-open">${im('voopen')}</g><ellipse class="zd-crater" cx="${cx}" cy="${cy}" rx="24" ry="7" fill="transparent"/></g>
          <path d="M${cx - 30} ${v[1]} H${cx + 30} L${v[0] + v[2] * 0.92} ${v[1] + v[3]} H${v[0] + v[2] * 0.08}Z" ${hit}/></g>
        ${im('wood')}</g>
      <g class="lay-mid">${im('ground')}
        <g data-tap="fossil">${im('fossil')}<g class="zd-ammo">${im('ammo')}</g><g class="zd-bone">${im('bone')}</g>${shape(at.fossil, 0.9)}</g>
        <g data-tap="brachio"><g class="zd-neck"><g class="zd-sway amb">${im('neck')}<g class="zd-bhead">${im('bhead')}<g class="zd-blink amb">${im('beye')}</g>${shape(at.bhead, 1)}</g>${shape(at.neck, 1)}</g></g>${im('brachio')}<path d="M318 500 H440 L520 590 H320Z" ${hit}/></g>
        <g data-tap="dinoEgg">${im('nest')}<g class="zd-wob amb"><g class="zd-egg"><g class="zd-baby">${im('baby')}</g>${im('eggbot')}<g class="zd-eggTop">${im('eggtop')}</g></g></g>${im('nestfront')}<ellipse cx="54" cy="546" rx="50" ry="60" ${hit}/></g>
        <g data-tap="tracks"><rect x="68" y="644" width="274" height="56" ${hit}/>${[[150, 683], [206, 671], [264, 682]].map(([x, y]) => `<ellipse class="zd-print" cx="${x}" cy="${y}" rx="20" ry="10" fill="transparent"/>`).join('')}</g></g>`,
    air: night ? 'fireflies' : 'pollen',
  };
}
