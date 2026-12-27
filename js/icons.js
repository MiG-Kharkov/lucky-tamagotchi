// The rendered icons (img/icons) instead of flat emoji. Code goes on writing emoji: wherever a part of the page is given
// to enrich(), a known emoji in it becomes its picture, and one without a picture stays as it is.
import { SPRITES } from './sprites.js';

const OF = {
  carrot: '🥕', fun: '🎈', clean: '🫧', energy: '⚡', heart: '❤ 💗 💖 💕 💝 💞 🩷', star: '⭐ 🌟', gift: '🎁', coin: '🪙', gem: '💎',
  snowflake: '❄', clover4: '🍀', ribbon: '🎀', tali: '🐶', rose: '🌹', chocolate: '🍫', egg: '🥚', sock: '🧦', ball: '🎾', cookie: '🍪',
  music: '🎵 🎶', letter: '💌', strawberry: '🍓', hand: '👆', lock: '🔒', together: '🐾', bone: '🦴', decorate: '🎨', click: '🔔',
  trophy: '🏆', apple: '🍎', calendar: '📅', phrase: '💬', twist: '👅', joke: '😂', banana: '🍌', pizza: '🍕', book: '📖', train: '🎯',
  stethoscope: '🩺', gear: '⚙', camera: '📸 📷', potato: '🥔', torch: '🔦', feed: '🥣', brush: '🪮', nest: '🪺', show: '🎪',
  scale: '⚖', cucumber: '🥒', hay: '🌾', parsley: '🌿', lettuce: '🥬', map: '🗺', home: '🏡 🏠', world: '🌍', album: '📒', speaker: '🔊',
  brain: '🧠', note: '📋', dice: '🎲', key: '🔑 🗝', duck: '🦆', basket: '🧺', medal: '🏅', tick: '✅', dojo: '🥷', sparkle: '✨',
  puff: '💨', drop: '💧', zzz: '💤', butterfly: '🦋', sleep: '🌙', box: '📦', broccoli: '🥦', blueberry: '🫐', avocado: '🥑', onion: '🧅', frog: '🐸',
};
const ID = new Map();
for (const [id, list] of Object.entries(OF)) if (SPRITES.icons?.[id]) for (const e of list.split(' ')) ID.set(e, id);
const RX = ID.size ? new RegExp(`(?:${[...ID.keys()].join('|')})\\uFE0F?`, 'gu') : null;

// (decoding: with the rest of the page, never a moment after it)
const img = (id, cls = '') => `<img class="em ${cls}" src="img/icons/${id}.webp" alt="" draggable="false" decoding="sync">`;
// a rendered icon by its name, or the emoji it replaces while there is none
export const icon = (id, emoji) => (SPRITES.icons?.[id] ? img(id) : emoji);

// the picture of an emoji (its file), or null: for the games' canvases
export const pictureOf = (e) => { const id = ID.get(e.replace('\uFE0F', '')); return id ? `img/icons/${id}.webp` : null; };

// stickers and what stands in the scene keep their emoji: there a few pictures among many emoji would look odd
const KEEP = '.stk, .badges, .cal, .tray-items, svg, .face-eyes, textarea, input';
export function enrich(root) {
  if (!RX || !root) return;
  const el = root.nodeType === 3 ? root.parentNode : root, found = [];
  if (!el || el.closest?.(KEEP)) return;
  if (root.nodeType === 3) found.push(root);
  else { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) found.push(w.currentNode); }
  for (const t of found) {
    const hits = [...t.data.matchAll(RX)];
    if (!hits.length || t.parentNode?.closest(KEEP)) continue;
    const f = document.createDocumentFragment();
    let at = 0;
    for (const m of hits) {
      if (m.index > at) f.append(t.data.slice(at, m.index));
      const i = new Image();
      i.className = 'em'; i.alt = m[0]; i.draggable = false; i.decoding = 'sync'; i.src = `img/icons/${ID.get(m[0].replace('\uFE0F', ''))}.webp`;
      f.append(i);
      at = m.index + m[0].length;
    }
    if (at < t.data.length) f.append(t.data.slice(at));
    t.replaceWith(f);
  }
}
// keeps a part of the page enriched whatever is written into it later
export function watch(...roots) {
  if (!RX) return;
  const o = new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(enrich)));
  for (const r of roots) { enrich(r); o.observe(r, { childList: true, subtree: true }); }
}
