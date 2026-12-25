// What every world's assembly uses (see tools/render/README.md)
export const hit = 'fill="transparent" pointer-events="all"';
// an oval to tap where a rendered thing is
export const shape = (p, k = 0.86) => (p ? `<ellipse cx="${p[0] + p[2] / 2}" cy="${p[1] + p[3] / 2}" rx="${(p[2] / 2) * k}" ry="${(p[3] / 2) * k}" ${hit}/>` : '');
// the sky: stops [[0, '#top'], …, [1, '#horizon']] over the whole wide picture
export const sky = (id, stops) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient></defs><rect x="-420" y="-230" width="1240" height="720" fill="url(#${id})"/>`;
// a soft light in the sky or round a lamp
export const glow = (id, x, y, r, c, o = 0.9) => `<defs><radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".35" stop-color="${c}" stop-opacity="${o * 0.4}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`;
// n stars; each answers a tap
export const starry = (n, seed = 7) => Array.from({ length: n }, (_, i) => { const x = -180 + ((i * 97 * seed) % 760), y = -190 + ((i * 61 * seed) % 520), r = 0.6 + (i % 4) * 0.35; return `<g data-tap="star"><circle cx="${x}" cy="${y}" r="11" ${hit}/><circle class="twinkle t${i % 3}" cx="${x}" cy="${y}" r="${r}" fill="#fff"/></g>`; }).join('');
// the clouds rendered as cloud0, cloud1…: they drift and answer
export const clouds = (im, at) => Object.keys(at).filter((k) => /^cloud\d+$/.test(k)).map((k, i) => `<g data-tap="cloud" class="cloud ${i % 2 ? 'slow' : ''}">${im(k)}${shape(at[k])}</g>`).join('');
