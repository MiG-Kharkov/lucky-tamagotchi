// The side view of the running games (the Big Run and the race with Tali): a world's rendered layers sliding by behind,
// and the path under the paws at full speed.
import { image } from './gamekit.js';
import { SPRITES } from './sprites.js';
import { landOf } from './dig.js';

const TOP = { meadow: '#7CC255', sand: '#EBCB8C', snow: '#EDF6FF', candy: '#F5A9CD', moon: '#A9A6B8' };
const DEEP = { meadow: '#4A2B1C', sand: '#A66F3C', snow: '#54779F', candy: '#8C4583', moon: '#4C4960' };
export const canRun = (key) => !!(SPRITES[key + '-day']?.far && SPRITES[key + '-day']?.ground);

// winter: a world that has a snowy picture (the garden) lies under snow; light: 'dusk' or 'night' on an evening holiday,
// where a world has such pictures (its path gets the evening's colour here)
const EVENING = { dusk: 'rgba(74, 34, 96, .34)', night: 'rgba(16, 20, 74, .5)' };
const lookOf = (key, { winter, light = 'day' } = {}) => [winter && (light === 'night' ? 'snownight' : 'snow'), light, 'day'].filter(Boolean).find((l) => SPRITES[`${key}-${l}`]?.far && SPRITES[`${key}-${l}`]?.ground) || 'day';
const evening = (src, colour) => {
  const im = image(src), c = document.createElement('canvas'), g = c.getContext('2d');
  const paint = () => { c.width = im.naturalWidth; c.height = im.naturalHeight; g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height); c.complete = true; c.naturalWidth = c.width; c.naturalHeight = c.height; };
  if (im.complete && im.naturalWidth) paint(); else im.addEventListener('load', paint, { once: true });
  return c;
};
// its pictures, for those who want them ready before the first step
export const lanePics = (key, now = {}) => { const look = lookOf(key, now), dir = `img/${key}-${look}/`; return ['far', 'ground', 'near'].filter((n) => SPRITES[`${key}-${look}`]?.[n]).map((n) => `${dir}${n}.webp`).concat(`img/run/ground-${look.startsWith('snow') ? 'snow' : landOf(key)}.webp`); };
export function lane(key, now = {}) {
  const look = lookOf(key, now), at = SPRITES[`${key}-${look}`], dir = `img/${key}-${look}/`, land = look.startsWith('snow') ? 'snow' : landOf(key), src = `img/run/ground-${land}.webp`, dark = EVENING[look === 'snownight' ? 'night' : look];
  return { key, look, land, at, far: image(dir + 'far.webp'), ground: image(dir + 'ground.webp'), near: at.near && image(dir + 'near.webp'), strip: dark ? evening(src, dark) : image(src), moon: land === 'moon' };
}
// one layer, repeated (every second copy mirrored, so the edges meet); off: how far the path has gone, px
export function band(g, S, id, W, H, off, slow, dy = 0) {
  const im = S[id], at = S.at[id];
  if (!im?.complete || !im.naturalWidth) return;
  const k = Math.max(W / 400, H / 700), w = at[2] * k, h = at[3] * k, y = H - (700 - at[1]) * k + dy, o = (off * slow) % (w * 2);
  for (let i = 0; i * w - o < W; i++) {
    const x = i * w - o;
    if (x < -w) continue;
    if (i % 2) { g.save(); g.translate(x + w, y); g.scale(-1, 1); g.drawImage(im, 0, 0, w + 1, h); g.restore(); } else g.drawImage(im, x, y, w + 1, h);
  }
}
// the path: gy is where the paws are, u the size of a unit
export function path(g, S, W, H, u, gy, off) {
  const st = S.strip, sw = 800 * u, sh = 220 * u, top = gy - 45 * u;
  if (st.complete && st.naturalWidth) for (let x = -(off % sw); x < W; x += sw) g.drawImage(st, x, top, sw + 1, sh);
  else {
    g.fillStyle = TOP[S.land]; g.fillRect(0, gy, W, H); g.fillStyle = '#00000018';
    for (let x = -(off % (60 * u)); x < W; x += 60 * u) g.fillRect(x, gy + 14 * u, 30 * u, 6 * u);
  }
  if (top + sh < H) { g.fillStyle = DEEP[S.land]; g.fillRect(0, top + sh - 1, W, H); }
}
// a frame of a runner's sheet (4 × 320 px, the paws at 292); false: the sheet isn't there
export function runner(g, sheet, frame, x, y, size) {
  if (!sheet.complete || !sheet.naturalWidth) return false;
  g.drawImage(sheet, (frame % 4) * 320, Math.floor(frame / 4) * 320, 320, 320, x - size / 2, y - size * 292 / 320, size, size);
  return true;
}
export const shadow = (g, x, y, w, al = 0.24) => { g.fillStyle = `rgba(30, 25, 50, ${al})`; g.beginPath(); g.ellipse(x, y, w, w * 0.16, 0, 0, 7); g.fill(); };
