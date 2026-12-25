// What the games draw with: Lucky as he is now (his fur, his outfit) as one picture for a canvas, the rendered icons in
// the place of emoji, and her world behind the game.
import { pictureOf } from './icons.js';

const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui';

// an <image> inside an svg that is itself an image can't load files: the pieces are put into it as data
const files = new Map();
const asData = (href) => {
  if (!files.has(href)) {
    files.set(href, fetch(href).then((r) => r.blob()).then((b) => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); })).catch(() => { files.delete(href); return href; }));
  }
  return files.get(href);
};
// Lucky's svg as a canvas (2× his sheet of 200×210, with room round it for tall hats and ears in the air); empty until
// it is ready, `complete` says so. paint() draws it as if it were the sheet alone.
const ROOM = { x: 40, top: 80, w: 280, h: 300 };
export function bake(svg) {
  const w = ROOM.w * 2, h = ROOM.h * 2, c = document.createElement('canvas');
  c.width = w; c.height = h; c.complete = false;
  (async () => {
    const hrefs = [...new Set([...svg.matchAll(/href="(img\/[^"]+)"/g)].map((m) => m[1]))];
    const data = await Promise.all(hrefs.map(asData));
    let s = svg.replace('viewBox="0 0 200 210"', `viewBox="${-ROOM.x} ${-ROOM.top} ${ROOM.w} ${ROOM.h}"`);
    hrefs.forEach((x, i) => { s = s.replaceAll(`href="${x}"`, `href="${data[i]}"`); });
    if (!/<svg[^>]* width=/.test(s)) s = s.replace('<svg ', `<svg width="${w}" height="${h}" `);
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
    await (img.decode ? img.decode().catch(() => {}) : new Promise((ok) => { img.onload = ok; }));
    const x = c.getContext('2d');
    const draw = () => { x.clearRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h); c.complete = true; };
    draw();
    // Safari may paint an svg before the pictures inside it are decoded: once more a little later
    for (const ms of [120, 500]) setTimeout(draw, ms);
  })();
  return c;
}

export const paint = (g, im, x, y, w, h) => g.drawImage(im, x - (w * ROOM.x) / 200, y - (h * ROOM.top) / 210, (w * ROOM.w) / 200, (h * ROOM.h) / 210);

// one emoji as a small canvas: its rendered icon when there is one (drawn as soon as it has loaded), else the letter
const icons = new Map();
const iconOf = (e) => {
  const src = pictureOf(e);
  if (!src) return null;
  if (!icons.has(src)) { const i = new Image(); i.src = src; icons.set(src, i); }
  return icons.get(src);
};
export function sprite(e, size, dpr = 2) {
  const px = Math.ceil(size * 1.3 * dpr), c = document.createElement('canvas'), x = c.getContext('2d'), i = iconOf(e);
  c.width = c.height = px;
  const letter = () => { x.font = `${Math.round(size * dpr)}px ${EMOJI_FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, px / 2, px / 2 + size * dpr * 0.06); };
  if (!i) letter();
  else { const d = size * 1.14 * dpr, draw = () => x.drawImage(i, (px - d) / 2, (px - d) / 2, d, d); if (i.complete && i.naturalWidth) draw(); else { i.addEventListener('load', draw, { once: true }); i.addEventListener('error', letter, { once: true }); } }
  return c;
}
export const image = (src) => { const i = new Image(); i.src = src; return i; };

// A game waits while the app is hidden or the phone is sideways (the "turn your phone" cover is up): on(true) when it
// is covered, on(false) when it is back; .away says how it is now, .stop() ends the watching
export function watchAway(on = () => {}) {
  const side = matchMedia('(orientation: landscape) and (max-height: 540px)');
  let away = document.hidden || side.matches;
  const look = () => { const v = document.hidden || side.matches; if (v !== away) { away = v; on(v); } };
  document.addEventListener('visibilitychange', look);
  side.addEventListener?.('change', look);
  return { get away() { return away; }, stop() { document.removeEventListener('visibilitychange', look); side.removeEventListener?.('change', look); } };
}
// Back in a quick game: 3, 2, 1 over it, then go(). The result stops the count.
export function countIn(stage, sfx, go) {
  const el = document.createElement('div');
  let n = 3, id = 0;
  el.className = 'g-count';
  const step = () => {
    if (!n) { el.remove(); return go(); }
    el.innerHTML = `<b>${n--}</b>`;
    sfx.tick?.();
    id = setTimeout(step, 650);
  };
  stage.appendChild(el);
  step();
  return () => { clearTimeout(id); el.remove(); };
}
