import { hit, shape, sky } from './kit.js';

// the jellyfish's face, drawn on her rendered bell: j is where the bell lies, [x, y, w, h]
export const jellyFace = (j) => {
  const x = j[0] + j[2] * 0.625, y = j[1] + j[3] * 0.67, u = j[2] / 92.8, d = 13.6 * u;
  const eye = (cx) => `<ellipse cx="${cx}" cy="${y}" rx="${4.3 * u}" ry="${5.4 * u}" fill="#4A1F56"/><circle cx="${cx + 1.4 * u}" cy="${y - 1.9 * u}" r="${1.6 * u}" fill="#fff"/>`;
  return `<g pointer-events="none">${eye(x - d)}${eye(x + d)}<path d="M${x - 5 * u} ${y + 5.5 * u} q${5 * u} ${5 * u} ${10 * u} 0" stroke="#4A1F56" stroke-width="${2 * u}" fill="none" stroke-linecap="round"/><ellipse cx="${x - d - 7.5 * u}" cy="${y + 6 * u}" rx="${4.4 * u}" ry="${2.7 * u}" fill="#FF5FB0" opacity=".55"/><ellipse cx="${x + d + 7.5 * u}" cy="${y + 6 * u}" rx="${4.4 * u}" ry="${2.7 * u}" fill="#FF5FB0" opacity=".55"/></g>`;
};

// The bottom of a warm sea: corals and a sunken ship in the blue, a jellyfish, a clownfish, a giant clam, a turtle
// taxi and a pirate chest. It looks the same at any hour.
export default function reef({ im, at }) {
  const S = [[0, '#D3FBF2'], [0.2, '#8FE9E6'], [0.5, '#3DB9DA'], [0.88, '#2496C6'], [1, '#1F86B8']], p = (k, d) => at[k] || d;
  const J = p('jbell', [310, 370, 84, 80]), C = p('chest', [300, 580, 100, 90]), cx = J[0] + J[2] / 2, cy = J[1] + J[3] / 2;
  const kelp = (k, d) => `<g class="zr-weed amb" style="animation-delay:-${d}s" pointer-events="none">${im(`kelp${k}`)}</g>`;
  return {
    top: S[0][1],
    back: `<defs><radialGradient id="fhalo"><stop offset="0" stop-color="#FFD2F7" stop-opacity=".85"/><stop offset="1" stop-color="#FFD2F7" stop-opacity="0"/></radialGradient><radialGradient id="fgold"><stop offset="0" stop-color="#FFF3A8"/><stop offset="1" stop-color="#FFF3A8" stop-opacity="0"/></radialGradient></defs>
      <g class="lay-sky">${sky('fsky', S)}<rect x="-420" y="480" width="1240" height="320" fill="#1F86B8"/>${im('surface')}</g>
      <g class="lay-far">${im('far')}<g class="zr-school amb" pointer-events="none">${im('school')}</g></g>
      <g class="lay-mid">${im('ground')}${kelp(0, 0.6)}${kelp(1, 2.1)}${kelp(2, 1.4)}${kelp(3, 3.2)}
        <g class="zr-rays amb" pointer-events="none">${im('rays')}</g>
        <g data-tap="jelly"><g class="zr-jbob amb"><circle class="zr-halo amb" cx="${cx}" cy="${cy}" r="62" fill="url(#fhalo)"/><circle class="zr-flash" cx="${cx}" cy="${cy}" r="56" fill="url(#fhalo)" opacity="0"/>
          <g class="zr-tent amb">${im('jtent')}</g><g class="zr-bell">${im('jbell')}<path class="zr-tint" opacity="0" pointer-events="none" d="M${J[0] + 3} ${J[1] + J[3] - 4} Q${J[0]} ${J[1] + 2} ${cx} ${J[1] + 2} Q${J[0] + J[2]} ${J[1] + 2} ${J[0] + J[2] - 3} ${J[1] + J[3] - 4} Q${cx} ${J[1] + J[3] + 2} ${J[0] + 3} ${J[1] + J[3] - 4}Z"/>${at.jbell ? jellyFace(J) : ''}</g></g><rect x="${J[0] - 4}" y="${J[1] - 6}" width="${J[2] + 8}" height="${J[3] + 60}" rx="30" ${hit}/></g>
        <g data-tap="coral"><path d="M-40 596 V470 L10 430 L70 440 L108 500 V596Z" ${hit}/><g class="zr-fish">${im('fish')}</g><g class="zr-cor">${im('cor')}</g></g>
        <g data-tap="turtle"><g class="zr-troll"><g class="zr-tswim amb"><g class="zr-shyp"><g class="zr-ff amb">${im('tfar')}</g></g><g class="zr-shyp"><g class="zr-bf amb">${im('tback')}</g></g><g class="zr-thead">${im('thead')}</g><g class="zr-shell">${im('tshell')}</g><g class="zr-shyp"><g class="zr-ff amb">${im('tnear')}</g></g></g></g>${shape(at.tshell, 1.2)}</g>
        <g data-tap="clam">${im('clamlow')}<g class="zr-pearl">${im('pearl')}</g><g class="zr-ctop"><g class="zr-cbreath amb">${im('clamtop')}</g></g>${shape(at.clamtop, 1.15)}</g>
        <g data-tap="treasure">${im('chest')}<ellipse class="zr-gleam" cx="${C[0] + C[2] / 2}" cy="${C[1] + 16}" rx="56" ry="30" fill="url(#fgold)"/><g class="zr-lid">${im('lid')}</g>${shape(at.chest, 1)}</g></g>`,
    air: 'bubbles',
  };
}
