// What the games draw with: Lucky as he is now (his fur, his outfit) as one picture for a canvas, the rendered icons in
// the place of emoji, and her world behind the game.
import { pictureOf } from './icons.js';

// Pictures that are ready before they are shown: fetched and decoded once, then kept in memory, so a board never opens
// with empty places that fill in later. ready(list) ends when all of them can be drawn (one that can't be had doesn't
// hold the others); a name is a file, or an emoji that has a rendered icon.
const kept = new Map(); // file → { img, done }
const keep = (src) => {
  if (!kept.has(src)) {
    const img = new Image();
    img.decoding = 'sync';
    img.src = src;
    const it = { img, ok: false, done: null };
    it.done = (img.decode ? img.decode() : new Promise((ok, no) => { img.onload = ok; img.onerror = no; })).then(() => { it.ok = true; }, () => { if (!img.naturalWidth) kept.delete(src); });
    kept.set(src, it);
  }
  return kept.get(src);
};
export const fileOf = (x) => (/\.(webp|png|svg)$/.test(x) ? x : pictureOf(x));
export const ready = (list) => Promise.all([...new Set(list.map(fileOf).filter(Boolean))].map((f) => keep(f).done));
export const isReady = (list) => list.map(fileOf).filter(Boolean).every((f) => kept.get(f)?.ok);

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
const baking = new Set();
// all of Lucky's pictures that are being made now: the shell lifts the curtain when they are done
export const baked = () => Promise.all(baking);
const ROOM = { x: 40, top: 80, w: 280, h: 300 };
const made = new Map(); // the last few, by the drawing: the same Lucky isn't drawn twice
export function bake(svg) {
  if (made.has(svg)) return made.get(svg);
  const w = ROOM.w * 2, h = ROOM.h * 2, c = document.createElement('canvas');
  c.width = w; c.height = h; c.complete = false;
  baking.add(c.done = (async () => {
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
  })());
  c.done.finally(() => baking.delete(c.done));
  made.set(svg, c);
  if (made.size > 9) made.delete(made.keys().next().value);
  return c;
}

export const paint = (g, im, x, y, w, h) => g.drawImage(im, x - (w * ROOM.x) / 200, y - (h * ROOM.top) / 210, (w * ROOM.w) / 200, (h * ROOM.h) / 210);

const SLIM = /it-(ginger|cupcake|icecream|candy)/; // narrow by nature: a little bigger, or they look small beside the others
// one emoji, or a picture by its file, as a small canvas: its rendered icon when there is one (drawn as soon as it has
// loaded), else the letter. A picture is fitted into the square, not stretched; outline: a thin white edge, so that it
// reads on any background
export function sprite(e, size, dpr = 2, outline = false) {
  const px = Math.ceil(size * 1.3 * dpr), c = document.createElement('canvas'), x = c.getContext('2d'), src = fileOf(e), i = src && keep(src).img;
  c.width = c.height = px;
  const edged = (put) => {
    if (!outline) return put(x);
    const t = document.createElement('canvas'), q = t.getContext('2d'), r = Math.max(1.5, size * 0.035) * dpr;
    t.width = t.height = px; put(q); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, px, px);
    x.globalAlpha = 0.9; for (let n = 0; n < 12; n++) x.drawImage(t, Math.cos(n * Math.PI / 6) * r, Math.sin(n * Math.PI / 6) * r);
    x.globalAlpha = 1; put(x);
  };
  const letter = () => edged((g) => { g.font = `${Math.round(size * dpr)}px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, px / 2, px / 2 + size * dpr * 0.06); });
  if (!i) letter();
  else {
    const draw = () => edged((g) => { const d = size * (SLIM.test(src) ? 1.3 : 1.14) * dpr, k = d / Math.max(i.naturalWidth, i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k; g.drawImage(i, (px - w) / 2, (px - h) / 2, w, h); });
    if (i.complete && i.naturalWidth) draw(); else { i.addEventListener('load', draw, { once: true }); i.addEventListener('error', () => { if (src !== e) letter(); }, { once: true }); }
  }
  return c;
}
// the same thing in a page: an <img>, or the letter
export const tag = (e, cls = '') => { const f = fileOf(e); return f ? `<img class="em ${cls}" src="${f}" alt="" draggable="false">` : `<span class="em-l ${cls}">${e}</span>`; };
export const image = (src) => keep(src).img;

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
