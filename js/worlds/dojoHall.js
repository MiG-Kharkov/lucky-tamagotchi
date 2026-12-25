import { hit, sky, glow } from './kit.js';

// Inside the dojo: morning light through paper windows, a round window with Mount Fuji, a paper door, a scroll, a taiko
// drum, a bonsai, a wooden training partner.  The scenes (js/zones/loc-dojoHall.js) move the parts by their old names.
export default function dojoHall({ im, at }) {
  const t = 'stroke="#2E2A33" stroke-linecap="round" fill="none"', lan = (k) => { const p = at[k]; return p ? [p[0] + p[2] / 2, p[1] + p[3] * 0.45] : [100, 280]; };
  return {
    top: '#4A3024',
    back: `<style>.w-hall .ldh-dum{transform-origin:351px 664px}.w-hall [data-tap="hallBonsai"].tapped{transform-origin:50% 100%;animation:hallBig .5s ease-in-out}@keyframes hallBig{40%{transform:scale(1.04)}}</style>
      <defs><clipPath id="hdc"><rect x="16" y="370" width="84" height="122"/></clipPath><linearGradient id="hbeam" gradientUnits="userSpaceOnUse" x1="-105" y1="405" x2="15" y2="285"><stop offset="0" stop-color="#FFE9BE" stop-opacity="0"/><stop offset=".3" stop-color="#FFE9BE" stop-opacity=".3"/><stop offset=".48" stop-color="#FFE9BE" stop-opacity=".1"/><stop offset=".68" stop-color="#FFE9BE" stop-opacity=".26"/><stop offset="1" stop-color="#FFE9BE" stop-opacity="0"/></linearGradient><linearGradient id="hfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="hbm" maskUnits="userSpaceOnUse" x="-200" y="240" width="800" height="460"><rect x="-200" y="240" width="800" height="460" fill="url(#hfade)"/></mask></defs>
      <g class="w-hall"><g class="lay-sky">${sky('hsky', [[0, '#8CC8F2'], [1, '#FFDCE4']])}</g>
      <g class="lay-far">${im('view')}</g>
      <g class="lay-mid">${[[176, 270], [214, 264], [236, 272], [196, 262], [226, 268]].map(([x, y], i) => `<ellipse class="ldh-pt amb" style="animation-delay:-${i * 1.25}s" cx="${x}" cy="${y}" rx="3.4" ry="2.3" fill="#FFA6C8"/>`).join('')}
      ${im('ground')}
      <g data-tap="hallDoor"><rect class="ldh-gap" x="60" y="400" width="38" height="66" fill="none"/>${im('leaf0')}<g class="ldh-slide">${im('leaf1')}</g>
        <g clip-path="url(#hdc)" pointer-events="none">
          <g class="ldh-bun" fill="#5A3A34"><g opacity=".5"><circle cx="80" cy="414" r="13"/><ellipse cx="80" cy="444" rx="14" ry="12"/><circle cx="66" cy="452" r="4"/><g class="ldh-bunear"><ellipse cx="66" cy="424" rx="5.5" ry="15" transform="rotate(24 66 424)"/><ellipse cx="94" cy="424" rx="5.5" ry="15" transform="rotate(-24 94 424)"/></g><path d="M77 400 q3 -7 6 0" fill="none" stroke="#5A3A34" stroke-width="2.4" stroke-linecap="round"/><circle cx="85" cy="413" r="2" fill="#FFF6EC"/><circle cx="75" cy="413" r="2" fill="#FFF6EC"/></g></g>
          <g class="ldh-ninja" fill="#5A3A34" stroke="#5A3A34" stroke-linecap="round" stroke-linejoin="round"><g opacity=".5" transform="translate(-14 474) scale(.95)"><circle cx="0" cy="-80" r="10" stroke="none"/><path d="M-8 -84 Q-20 -90 -26 -80 Q-18 -84 -8 -80Z M-8 -80 Q-18 -76 -22 -66 Q-14 -74 -7 -77Z" stroke="none"/><path d="M-9 -70 Q0 -74 9 -70 L11 -36 Q0 -32 -11 -36Z" stroke="none"/><path d="M-8 -66 L-20 -52 L-12 -46 M8 -66 L20 -76 L26 -70 M-5 -36 L-12 -16 L-4 -2 M5 -36 L14 -18 L24 -10" stroke-width="6" fill="none"/></g></g>
        </g><rect x="4" y="356" width="106" height="146" ${hit}/></g>
      ${[0, 1].map((i) => `<g class="ldh-glow amb">${glow('hg' + i, ...lan('lan' + i), 58, '#FF9A7A', 0.5)}</g><g class="ldh-lamp amb${i ? ' l2' : ''}">${im('lan' + i)}</g>`).join('')}
      <g data-tap="hallScroll"><g class="ldh-scroll">${im('rod')}<g class="ldh-paper">${im('paperr')}
          <g ${t} transform="translate(337 392) scale(.72) translate(-337 -304)"><path d="M330 312 Q337 310 344 311" stroke-width="3"/><path d="M337 304 Q338 312 337 320" stroke-width="3.4"/><path d="M326 320 Q337 317 349 319" stroke-width="3.6"/><path d="M331 324 l2 4 M344 324 l-2 4" stroke-width="2.6"/><path d="M328 331 Q337 329 347 330" stroke-width="3.2"/><path d="M325 338 Q337 335 350 337" stroke-width="3.8"/><path d="M337 330 Q338 342 336 352" stroke-width="3.6"/></g>
          <rect x="344" y="444" width="5.5" height="5.5" rx="1" fill="#D8313A"/><g class="ldh-ink" ${t}><path d="M327 431 Q337 436 342 449" stroke-width="4.5"/><path d="M327 431 l-2 -6 M327 431 l-6 -2" stroke-width="2.2"/></g></g></g>
        ${im('table')}<rect x="300" y="352" width="76" height="150" ${hit}/></g>
      <path d="M-200 240 H60 L520 700 H190 L-200 310Z" fill="url(#hbeam)" mask="url(#hbm)" pointer-events="none"/>
      <g data-tap="hallDrum">${im('dstand')}${im('sticks')}<g class="ldh-drum">${im('drum')}</g><rect x="-8" y="506" width="118" height="100" ${hit}/></g>
      <g data-tap="hallDummy">${im('dfoot')}<g class="ldh-dum">${im('dummy')}<rect class="ldh-arms" x="302" y="556" width="44" height="58" fill="transparent"/></g><path d="M296 690 V550 L330 500 H392 V690Z" ${hit}/></g>
      <g data-tap="hallBonsai">${im('pot')}<g class="ldh-foliage">${im('foliage')}<g class="ldh-blooms">${im('blooms')}</g></g><rect x="-4" y="598" width="104" height="92" ${hit}/></g></g></g>`,
    air: 'pollen',
  };
}
