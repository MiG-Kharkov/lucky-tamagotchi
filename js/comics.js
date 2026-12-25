// Lucky's comics: the shelf, the reader and "make your own" (the stories are in comicstrips.js).
//
// One panel at a time over the whole width; a tap on the right goes on, on the left back. In the last but one Lucky's
// bubble is empty: she picks one of three phrases (or, from the second reading on, writes her own), he says it, and it
// ends as it has to. No right answer and no points; every ending found stays found.
//   const comics = createComics(api);  comics.open()  comics.fresh()  comics.card()
import * as art from './art.js';
import { picture, thumb } from './stage.js';
import { pictureOf } from './icons.js';
import { wearLayers } from './wardrobe.js';
import { prop3d } from './wear3d.js';
import { sfx } from './sound.js';
import { CONFIG } from './config.js';
import { COMICS, COMIC_BY_ID, COMIC_LINES, comicLines, voiceOf, L, D, T } from './comicstrips.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---------- one panel ----------
// a sticker on his forehead, the crumbs round his mouth, a price tag, the broccoli he has for hair now
const EXTRA = {
  tag: () => `<g transform="translate(100 66) rotate(-7)"><text text-anchor="middle" font-size="25" font-weight="900" font-style="italic" fill="#2B4BD8" stroke="#fff" stroke-width="3.500" paint-order="stroke" font-family="'Marker Felt','Comic Sans MS',cursive">${CONFIG.dog.en}</text><path d="M-28 6 q28 9 58 -2" stroke="#2B4BD8" stroke-width="2.600" fill="none" stroke-linecap="round"/></g>`,
  crumbs: () => `<g fill="#F4C98A" stroke="#A9713A" stroke-width=".8">${[[82, 116, 3.4], [88, 124, 2.6], [115, 118, 3], [121, 111, 2.2], [109, 127, 2.6], [77, 108, 2], [96, 130, 2]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><path d="M113 121 q6 -5 9 0 q-2 6 -9 0z" fill="#fff" stroke="#F0B9CF" stroke-width=".8"/>`,
  broc: () => `<g transform="translate(100 38)"><ellipse cx="0" cy="8" rx="46" ry="16" fill="#2F7A35"/>${[[-32, 0, 17], [30, 0, 18], [-13, -13, 21], [14, -13, 21], [0, 2, 19], [-22, -8, 14], [24, -14, 13]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? '#4CA64F' : '#3F9445'}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.5}" fill="#74C66B" opacity=".75"/>`).join('')}</g>`,
  price: () => '<g transform="translate(146 96)"><path d="M-8 -4 q10 6 12 20" stroke="#8A6A3A" stroke-width="1.800" fill="none"/><g transform="translate(6 30) rotate(12)"><rect x="-17" y="-12" width="34" height="25" rx="4" fill="#FFF3C4" stroke="#C98500" stroke-width="2"/><text text-anchor="middle" y="7" font-size="17" font-weight="900" fill="#C22348" font-family="system-ui,sans-serif">€2</text></g></g>',
};
const hatOf = (id) => `<g transform="translate(5 6) scale(.95)">${wearLayers({ head: id }).head || ''}</g>`;

function actor(a, small) {
  const st = `left:${a.x}%;bottom:${a.y}cqw;width:${a.s}cqw;margin-left:${-a.s / 2}cqw;${a.r || a.fl ? `rotate:${a.r || 0}deg;scale:${a.fl ? '-1 1' : '1 1'};` : ''}`;
  const an = !small && a.an ? ` an-${a.an}` : '';
  if (a.k === 't') {
    if (a.sneeze) return `<div class="cm-a cm-frame" style="${st}"><div>${thumb('fairy')}<span style="rotate:-12deg">${art.lucky({ face: 'dizzy' })}</span></div></div>`;
    const src = a.pic ? `img/${a.pic}.webp` : pictureOf(a.e);
    return `<div class="cm-a cm-t${an}" style="${st}">${src ? `<img src="${src}" alt="" draggable="false"${a.half ? ' style="clip-path:polygon(0 52%,14% 44%,28% 54%,42% 43%,57% 55%,72% 44%,86% 53%,100% 45%,100% 100%,0 100%)"' : ''}>` : `<span style="font-size:${a.s * 0.82}cqw">${a.e}</span>`}${a.txt ? `<b class="cm-txt" style="font-size:${a.s * 0.3}cqw">${esc(a.txt)}</b>` : ''}</div>`;
  }
  if (a.k === 'd') {
    const wear = (a.shades ? prop3d('taliShades') || `<g transform="translate(0 5)">${art.PROPS.shades.art()}</g>` : '') + (a.hat ? hatOf(a.hat) : '') + (a.price ? EXTRA.price() : '');
    return `<div class="cm-a cm-d${an}${a.wet ? ' wet' : ''}" style="${st}">${art.dog({ face: a.f, wear })}</div>`;
  }
  const extra = (a.props || []).map((p) => prop3d(p) || art.PROPS[p]?.art() || '').join('');
  const face = ['crumbs', 'broc', 'tag'].filter((k) => a[k]).map((k) => EXTRA[k]()).join('');
  return `<div class="cm-a cm-l lucky${an}${a.up ? (a.up === 'b' ? ' up-r up-l' : ` up-${a.up}`) : ''}${a.red ? ' red' : ''}${a.wet ? ' wet' : ''}" style="${st}">${art.lucky({ face: a.f, wear: a.wear || {}, extra: extra + face })}</div>`;
}

// small: a cover or a panel of the strip (a light picture, no words of the storyteller, nothing moves)
export function panel(p, { small = false, say = p.say, words = '', sub = true, lang = 'en' } = {}) {
  const l = p.t || 'day', two = (t) => (lang === 'en' ? [t[1], t[0]] : [t[0], t[1]]);
  const bg = small ? thumb(p.w) : picture(p.w, { light: l, winter: false });
  const line = (t) => { const [a, b] = two(t); return `<span class="cm-en">${esc(a)}</span>${sub && b && !small ? `<button class="cm-ru" type="button">🔊 ${esc(b)}</button>` : ''}`; };
  const x = say ? Math.max(12, Math.min(88, say[1])) : 50; // the bubble leans to whoever speaks, its tail points at them
  const bubble = !say ? '' : `<div class="cm-say${say[2] ? '' : ' blank'} ${x < 40 ? 'b-le' : x > 60 ? 'b-ri' : 'b-mi'}" style="--tx:${x}">${say[2] ? line(say[2]) : words || '<i>?</i>'}</div>`;
  return `<div class="cm-panel${small ? ' small' : ''} lt-${l}${p.flash && !small ? ' flash' : ''}">
    <div class="cm-bg">${bg}</div>${p.rain && !small ? `<i class="cm-rain${p.rain > 1 ? ' hard' : ''}"></i>` : ''}
    ${p.a.map((a) => actor(a, small)).join('')}
    <div class="cm-words">${p.cap && !small ? `<div class="cm-cap">${line(p.cap)}</div>` : ''}${bubble}</div></div>`;
}

// api: S(), T0(), L(pair), tr, speak(text, lang, who), overlay, enter(), leave(), sheet(title, html, mount), closeSheet(),
// say(list), award(first), stat(k, n), save(), wear(), confirm(text, yes), toast(html, ms), hearts
export function createComics(api) {
  const my = () => (api.S().comics ||= { n: 1, day: '', seen: {}, words: {}, own: [] });
  const seen = (id) => my().seen[id] || [];
  const ORDER = COMICS.map((c) => c.id);
  // a new one each day once the last has been read, and at once when all its endings are found
  function grow() {
    const m = my(), last = ORDER[m.n - 1], today = api.T0().date;
    if (!last || m.n >= ORDER.length) return;
    if (seen(last).length >= 3 || (seen(last).length && m.day !== today)) { m.n++; m.day = today; }
  }
  const fresh = () => { const m = my(); grow(); return ORDER.slice(0, m.n).find((id) => !seen(id).length) || null; };
  const found = () => Object.values(my().seen).reduce((n, a) => n + a.length, 0);

  // ---------- the shelf ----------
  const dots = (id) => `<span class="cm-dots">${[0, 1, 2].map((i) => `<i class="${seen(id).includes(i) ? 'on' : ''}"></i>`).join('')}</span>`;
  const cover = (c) => { const p = c.p[Math.min(1, c.p.length - 2)]; return panel(p, { small: true, say: null }); };
  function open() {
    const m = my(), now = fresh();
    const list = ORDER.slice(0, m.n).reverse().map((id) => COMIC_BY_ID[id]), next = COMICS[m.n];
    const html = `<button class="cm-make" data-make="1"><span class="cm-make-e">✏️</span><span><b>${api.tr('comicMake')}</b><small>${api.tr('comicMakeSub')}</small></span></button>
      <div class="cm-shelf">${list.map((c) => `<button class="cm-cover ${c.id === now ? 'new' : ''}" data-id="${c.id}">${cover(c)}<b>${c.e} ${esc(api.L(c.name))}</b>${dots(c.id)}</button>`).join('')}
      ${next ? `<div class="cm-cover next"><div class="cm-panel small"><span>🤫</span></div><b>${api.tr('comicNext')}</b><small>${api.tr('comicNextHow')}</small></div>` : ''}</div>
      ${m.own.length ? `<h3 class="bk-h">${api.tr('comicOwn')}</h3><div class="cm-shelf">${[...m.own].reverse().map((o) => `<button class="cm-cover own" data-own="${o.id}">${panel(o.p[0], { small: true, say: null })}<b>${esc(o.title)}</b></button>`).join('')}</div>` : ''}`;
    api.sheet('💬 ' + api.tr('wordTitle'), html, (root) => {
      root.querySelectorAll('.cm-cover[data-id]').forEach((b) => { b.onclick = () => { sfx.tap(); api.closeSheet(); read(b.dataset.id); }; });
      root.querySelectorAll('.cm-cover[data-own]').forEach((b) => { b.onclick = () => { sfx.tap(); api.closeSheet(); readOwn(b.dataset.own); }; });
      root.querySelector('.cm-make').onclick = () => { sfx.tap(); api.closeSheet(); make(); };
    });
    if (!m.hello) { m.hello = true; api.save(); api.speak(COMIC_LINES.hello[1], 'en', 'lucky'); }
  }

  // ---------- the reader ----------
  let cur = null, alive = 0;
  function frame(title, body) {
    api.enter();
    const o = api.overlay;
    o.className = 'overlay show cm-ov';
    o.innerHTML = `<div class="cm-top"><button class="cm-x" aria-label="close">✕</button><b>${title}</b><span class="cm-pos"></span></div><div class="cm-body">${body}</div>`;
    o.querySelector('.cm-x').onclick = () => { sfx.tap(); quit(); };
    return o;
  }
  function quit(toShelf = true) { alive++; cur = null; api.speak('', 'en'); api.leave(); if (toShelf) open(); }
  const opts = () => ({ sub: api.S().settings.translate, lang: api.S().lang });
  const words = (t) => ({ say: api.L(t), other: t[api.S().lang === 'en' ? 0 : 1] });
  const otherLang = () => (api.S().lang === 'en' ? 'ru' : 'en');
  // he (or whoever it is) says the line; the small translation speaks only when she taps it
  function voice(p, host) {
    const s = p.say;
    if (s?.[2]) api.speak(words(s[2]).say, api.S().lang, voiceOf(s[0]));
    host.querySelectorAll('.cm-say .cm-ru').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); api.speak(words(s[2]).other, otherLang(), voiceOf(s[0])); }; });
    host.querySelectorAll('.cm-cap .cm-ru').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); api.speak(words(p.cap).other, otherLang(), 'lucky'); }; });
    host.querySelector('.cm-say:not(.blank)')?.addEventListener('click', (e) => { e.stopPropagation(); api.speak(words(s[2]).say, api.S().lang, voiceOf(s[0])); });
  }

  function read(id, from = 0) {
    const c = COMIC_BY_ID[id], o = frame(`${c.e} ${esc(api.L(c.name))}`, '<div class="cm-stage"></div><div class="cm-under"></div>');
    cur = { c, i: from, picked: -1, own: '' };
    const me = ++alive;
    const stage = o.querySelector('.cm-stage'), under = o.querySelector('.cm-under'), pos = o.querySelector('.cm-pos');
    const total = c.p.length + 1;
    const place = () => { pos.innerHTML = Array.from({ length: total }, (_, k) => `<i class="${k === cur.i ? 'on' : k < cur.i ? 'ok' : ''}"></i>`).join(''); };
    // left back, right on
    const turn = (d) => { if (me !== alive || !cur) return; const i = cur.i + d; if (i < 0) return; if (cur.i === c.p.length - 1 && d > 0 && cur.picked < 0) return nudge(); cur.i = i; if (d < 0 && i === c.p.length - 1) { cur.picked = -1; cur.own = ''; } sfx.pop(); show(); };
    const nudge = () => { under.classList.remove('nudge'); void under.offsetWidth; under.classList.add('nudge'); };
    const arrows = (back, on) => `<div class="cm-arrows"><button class="cm-go back" ${back ? '' : 'disabled'} aria-label="back">◀</button><button class="cm-go on" ${on ? '' : 'disabled'} aria-label="next">${api.tr('comicOn')} ▶</button></div>`;
    const bind = () => { under.querySelector('.cm-go.back')?.addEventListener('click', () => turn(-1)); under.querySelector('.cm-go.on')?.addEventListener('click', () => turn(1)); };
    stage.onclick = (e) => { if (cur?.i >= total - 1) return; const r = stage.getBoundingClientRect(); turn(e.clientX - r.left < r.width * 0.32 ? -1 : 1); };
    function show() {
      place();
      const i = cur.i, p = c.p[i];
      if (i < c.p.length - 1) {
        stage.innerHTML = panel(p, opts()); voice(p, stage);
        under.className = 'cm-under'; under.innerHTML = arrows(i > 0, true); return bind();
      }
      if (i === c.p.length - 1) return choice(p);
      ending();
    }
    // the empty bubble: she decides
    function choice(p) {
      stage.innerHTML = panel(p, opts());
      const again = seen(c.id).length > 0;
      under.className = 'cm-under pick';
      under.innerHTML = `<p class="cm-ask">${api.tr('comicPick')}</p>${p.pick.map((x, k) => `<button class="cm-opt" data-k="${k}"><b>${esc(api.L(x.t))}</b>${api.S().settings.translate ? `<small>${esc(words(x.t).other)}</small>` : ''}${seen(c.id).includes(k) ? '<i class="cm-tick">✓</i>' : ''}</button>`).join('')}
        ${again ? `<button class="cm-opt own" data-own="1"><b>✏️ ${api.tr('comicMyWords')}</b></button>` : ''}`;
      under.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { sfx.tap(); picked(p, +b.dataset.k); }; });
      const own = under.querySelector('[data-own]');
      if (own) own.onclick = () => { sfx.tap(); ask(p); };
    }
    function put(html) {
      const b = stage.querySelector('.cm-say'); if (!b) return;
      b.classList.remove('blank'); b.innerHTML = html; b.classList.add('pop');
      stage.querySelector('.cm-l')?.classList.add('an-hop');
    }
    function picked(p, k) {
      cur.picked = k; cur.own = '';
      const t = p.pick[k].t;
      put(`<span class="cm-en">${esc(api.L(t))}</span>${api.S().settings.translate ? `<span class="cm-ru">${esc(words(t).other)}</span>` : ''}`);
      api.speak(api.L(t), api.S().lang, 'lucky');
      under.innerHTML = arrows(true, true); under.className = 'cm-under'; bind();
      const at = cur.i; setTimeout(() => { if (me === alive && cur && cur.i === at && cur.picked === k) turn(1); }, Math.max(1700, api.L(t).length * 75));
    }
    // her own words: he says them, and somebody has something to say about it
    function ask(p) {
      under.className = 'cm-under write';
      under.innerHTML = `<div class="cm-write"><input maxlength="60" placeholder="${api.tr('comicType')}" value="${esc(my().words[c.id] || '')}" autocomplete="off"><button class="btn pink">${api.tr('comicSay')}</button></div><button class="cm-link">◀ ${api.tr('back')}</button>`;
      const inp = under.querySelector('input'), go = () => {
        const text = inp.value.trim(); if (!text) return inp.focus();
        inp.blur(); cur.picked = 3; cur.own = text; my().words[c.id] = text; api.save();
        put(`<span class="cm-en">${esc(text)}</span>`); api.speak(text, /[а-яёіїєґ]/i.test(text) ? 'ru' : 'en', 'lucky');
        under.innerHTML = arrows(true, true); under.className = 'cm-under'; bind();
      };
      under.querySelector('.btn').onclick = go; inp.onkeydown = (e) => { if (e.key === 'Enter') go(); };
      under.querySelector('.cm-link').onclick = () => choice(p);
      inp.focus();
    }
    function ending() {
      const base = c.p[c.p.length - 1], k = cur.picked, was = seen(c.id).length, isNew = k < 3 && !seen(c.id).includes(k);
      let p = base.pick[k]?.end;
      if (!p) { const [w, t] = COMIC_LINES.react[(cur.react ??= Math.floor(Math.random() * COMIC_LINES.react.length))]; p = { w: base.w, t: base.t, a: [L('smug', 30, 54), w === 'd' ? D('surprised', 76, 46) : T('🐸', 76, 4, 34)], say: [w, 76, t] }; }
      stage.innerHTML = panel(p, opts()); voice(p, stage);
      const T0 = api.T0();
      T0.phraseSeen = true; T0.comics = (T0.comics || 0) + 1;
      if (isNew) { (my().seen[c.id] ||= []).push(k); api.stat('quizRight', 1); api.award(); sfx.happy(); } else sfx.sparkle();
      api.stat('talkRight', 1); grow(); api.save(); api.changed();
      const left = 3 - seen(c.id).length, strip = [...c.p.slice(0, -1), { ...base, say: ['l', base.say[1], [cur.own || base.pick[k]?.t[0] || '', cur.own || base.pick[k]?.t[1] || '']] }, p];
      under.className = 'cm-under end';
      under.innerHTML = `<div class="cm-found">${dots(c.id)}<span>${left ? api.tr('comicFound', { n: 3 - left }) : api.tr('comicAll')}</span></div>
        <div class="row"><button class="btn purple cm-again">${left ? `🔀 ${api.tr('comicOther')}` : `↺ ${api.tr('comicAgain')}`}</button><button class="btn cm-strip">▦ ${api.tr('comicStrip')}</button></div>
        <button class="btn pink cm-done">${api.tr('done')}</button>`;
      if (isNew && was === 2) { sfx.levelup(); under.classList.add('all'); }
      under.querySelector('.cm-again').onclick = () => { sfx.tap(); cur.picked = -1; cur.own = ''; cur.react = undefined; cur.i = left ? c.p.length - 1 : 0; show(); };
      under.querySelector('.cm-done').onclick = () => { sfx.tap(); quit(); };
      under.querySelector('.cm-strip').onclick = () => { sfx.tap(); whole(strip, `${c.e} ${esc(api.L(c.name))}`, () => { read(c.id); cur.picked = k; }); };
    }
    show();
  }
  // the whole strip on one page, with its words
  function whole(list, title, back) {
    const o = frame(title, `<div class="cm-page n${list.length}">${list.map((p) => panel(p, { small: true })).join('')}</div><div class="cm-under end"><button class="btn pink cm-done">${api.tr('done')}</button></div>`);
    alive++;
    o.querySelector('.cm-done').onclick = () => { sfx.tap(); quit(); };
  }

  // ---------- her own ----------
  const PLACES = ['garden', 'candy', 'beach', 'castle', 'winter', 'space', 'jungle', 'village', 'irish', 'dino', 'fairy', 'farm', 'dojo', 'sky'];
  const THINGS = ['🥕', '🎂', '👻', '💥', '❤️', '💤', '🐸', '👑', '⚽', '🎁', '🌧️', '⭐', '🍕', '🦋', '🐝', '📱', '🦖', '💩', '🔥', '🌈', '🎩', '🚀', '🦄', '❓'];
  const FACES = art.LUCKY_FACES.filter((f) => f !== 'eat'), DOGS = ['happy', 'surprised', 'sad', 'sleep', 'ok'];
  const blank = (w = 'garden') => ({ w, t: 'day', a: [L('happy', 32, 52), D('happy', 76, 40)], say: null });
  function make(edit = null) {
    const m = my(), it = edit ? JSON.parse(JSON.stringify(edit)) : { id: 'c' + Date.now().toString(36), title: '', p: [blank()] };
    let i = 0, tray = '';
    const o = frame(`✏️ ${api.tr('comicMake')}`, '<div class="cm-tabs"></div><div class="cm-stage edit"></div><div class="cm-under make"></div>');
    alive++;
    const stage = o.querySelector('.cm-stage'), under = o.querySelector('.cm-under'), tabs = o.querySelector('.cm-tabs');
    o.querySelector('.cm-x').onclick = () => { sfx.tap(); if (changed && !confirmLeave) { confirmLeave = true; api.toast(api.tr('comicLeave'), 3500); setTimeout(() => { confirmLeave = false; }, 4000); return; } quit(); };
    let changed = false, confirmLeave = false;
    const now = () => it.p[i], has = (k) => now().a.findIndex((a) => a.k === k);
    const speaker = () => now().say?.[0] || 'l';
    const tail = (p) => { if (!p.say) return; const a = p.a.find((x) => x.k === (p.say[0] === 'd' ? 'd' : 'l')) || p.a.find((x) => x.k === 't'); p.say[1] = a ? Math.round(a.x) : 50; };
    function draw() {
      const p = now(); tail(p);
      tabs.innerHTML = it.p.map((_, k) => `<button class="${k === i ? 'on' : ''}" data-t="${k}">${k + 1}</button>`).join('') + (it.p.length < 4 ? '<button class="add" data-t="add">＋</button>' : '');
      tabs.querySelectorAll('button').forEach((b) => { b.onclick = () => { sfx.tap(); if (b.dataset.t === 'add') { it.p.push({ ...JSON.parse(JSON.stringify(now())), say: null }); i = it.p.length - 1; changed = true; } else i = +b.dataset.t; tray = ''; draw(); }; });
      stage.innerHTML = panel({ ...p, say: p.say || [has('l') >= 0 ? 'l' : 'd', p.a[0]?.x ?? 50] }, { sub: false, words: `<i>${api.tr('comicTap')}</i>` });
      const B = (id, e, t) => `<button class="cm-tool ${tray === id ? 'on' : ''}" data-b="${id}"><span>${e}</span><small>${t}</small></button>`;
      under.innerHTML = `<div class="cm-tools">${B('place', '🌍', api.tr('comicPlace'))}${B('who', '🐰', api.tr('comicWho'))}${B('thing', '🎁', api.tr('comicThing'))}${B('words', '💬', api.tr('comicWords'))}</div><div class="cm-tray"></div>
        <button class="btn pink cm-save" ${it.p.some((x) => x.say?.[2]) ? '' : 'disabled'}>💾 ${api.tr('comicSave')}</button>`;
      under.querySelectorAll('.cm-tool').forEach((b) => { b.onclick = () => { sfx.tap(); tray = tray === b.dataset.b ? '' : b.dataset.b; draw(); if (tray === 'words') under.querySelector('input')?.focus(); }; });
      under.querySelector('.cm-save').onclick = () => { sfx.tap(); name(); };
      fillTray(); grips();
    }
    function fillTray() {
      const box = under.querySelector('.cm-tray'), p = now();
      const set = (fn) => { sfx.pop(); fn(); changed = true; draw(); };
      if (tray === 'place') {
        box.className = 'cm-tray places';
        box.innerHTML = `<button data-n="1">${p.t === 'night' ? '☀️' : '🌙'}</button>` + PLACES.map((w) => `<button data-w="${w}" class="${p.w === w ? 'on' : ''}">${thumb(w)}</button>`).join('');
        box.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => set(() => { p.w = b.dataset.w; }); });
        box.querySelector('[data-n]').onclick = () => set(() => { p.t = p.t === 'night' ? 'day' : 'night'; });
      } else if (tray === 'who') {
        const on = (k) => has(k) >= 0;
        box.className = 'cm-tray who';
        box.innerHTML = `<button data-k="l" class="${on('l') ? 'on' : ''}">🐰 ${esc(CONFIG.bunny?.en || 'Lucky')}</button><button data-k="d" class="${on('d') ? 'on' : ''}">🐶 ${esc(CONFIG.dog.en)}</button><small>${api.tr('comicFaces')}</small>`;
        box.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => set(() => { const k = b.dataset.k, at = has(k); if (at >= 0) p.a.splice(at, 1); else p.a.unshift(k === 'l' ? L('happy', 32, 52) : D('happy', 76, 40)); }); });
      } else if (tray === 'thing') {
        box.className = 'cm-tray things';
        box.innerHTML = THINGS.map((e) => `<button data-e="${e}">${e}</button>`).join('');
        box.querySelectorAll('[data-e]').forEach((b) => { b.onclick = () => { if (p.a.filter((a) => a.k === 't').length >= 5) p.a.splice(p.a.findIndex((a) => a.k === 't'), 1); set(() => { p.a.push(T(b.dataset.e, 46 + Math.random() * 16, 50 + Math.random() * 12, 20)); }); }; });
      } else if (tray === 'words') {
        box.className = 'cm-tray words';
        box.innerHTML = `<div class="cm-speak"><button data-s="l" class="${speaker() === 'l' ? 'on' : ''}">🐰</button><button data-s="d" class="${speaker() === 'd' ? 'on' : ''}">🐶</button></div><input maxlength="70" autocomplete="off" placeholder="${api.tr('comicType')}" value="${esc(p.say?.[2]?.[1] || '')}">`;
        const inp = box.querySelector('input'), write = () => { const v = inp.value.trim(); p.say = v ? [speaker(), 50, ['', v]] : null; changed = true; };
        inp.oninput = () => { write(); tail(p); const b = stage.querySelector('.cm-say'); if (b) { b.classList.toggle('blank', !p.say); b.innerHTML = p.say ? `<span class="cm-en">${esc(p.say[2][1])}</span>` : `<i>${api.tr('comicTap')}</i>`; } under.querySelector('.cm-save').disabled = !it.p.some((x) => x.say?.[2]); };
        inp.onkeydown = (e) => { if (e.key === 'Enter') { inp.blur(); tray = ''; draw(); } };
        box.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { sfx.pop(); if (p.say) p.say[0] = b.dataset.s; else p.say = [b.dataset.s, 50, ['', '…']]; changed = true; draw(); }; });
      } else { box.className = 'cm-tray hint'; box.innerHTML = `<small>${api.tr('comicHow')}</small>`; }
    }
    // a tap on somebody: another face; a drag: to another place; a thing dragged out of the picture is gone
    function grips() {
      const pnl = stage.querySelector('.cm-panel'), els = [...pnl.querySelectorAll('.cm-a')], p = now();
      pnl.querySelector('.cm-say').onclick = () => { sfx.tap(); tray = 'words'; draw(); under.querySelector('input')?.focus(); };
      els.forEach((el, k) => {
        el.classList.add('grip');
        el.onpointerdown = (e) => {
          e.preventDefault(); e.stopPropagation(); el.setPointerCapture?.(e.pointerId);
          const a = p.a[k], r = pnl.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, ax = a.x, ay = a.y; let far = 0;
          el.onpointermove = (v) => {
            const dx = (v.clientX - x0) / r.width * 100, dy = (y0 - v.clientY) / r.width * 100; far = Math.max(far, Math.hypot(v.clientX - x0, v.clientY - y0));
            if (far < 8) return;
            a.x = ax + dx; a.y = ay + dy; el.style.left = a.x + '%'; el.style.bottom = a.y + 'cqw';
          };
          el.onpointerup = el.onpointercancel = () => {
            el.onpointermove = el.onpointerup = el.onpointercancel = null;
            changed = true;
            if (far < 8) { // another face; a thing grows, then is small again
              sfx.pop();
              if (a.k === 't') a.s = a.s > 40 ? 12 : a.s * 1.45; else { const F = a.k === 'l' ? FACES : DOGS; a.f = F[(F.indexOf(a.f) + 1) % F.length]; }
            } else if (a.k === 't' && (a.x < 2 || a.x > 98 || a.y < -6)) { sfx.whoosh(); p.a.splice(k, 1); }
            a.x = Math.max(4, Math.min(96, a.x)); a.y = Math.max(-4, Math.min(80, a.y));
            draw();
          };
        };
      });
    }
    function name() {
      under.innerHTML = `<div class="cm-write"><input maxlength="24" autocomplete="off" placeholder="${api.tr('comicTitle')}" value="${esc(it.title)}"><button class="btn pink">${api.tr('done')}</button></div><button class="cm-link">◀ ${api.tr('back')}</button>`;
      const inp = under.querySelector('input'), go = () => {
        it.title = inp.value.trim() || api.tr('comicNoName');
        it.p = it.p.filter((p, k) => p.say || k === 0 || p.a.length).map((p) => ({ w: p.w, t: p.t, say: p.say, a: p.a.map((a) => ({ ...a, x: Math.round(a.x * 10) / 10, y: Math.round(a.y * 10) / 10, s: Math.round(a.s * 10) / 10, ...(a.k === 'l' ? { wear: { ...api.wear() } } : {}) })) }));
        const at = m.own.findIndex((x) => x.id === it.id), isNew = at < 0;
        if (isNew) m.own.push(it); else m.own[at] = it;
        while (m.own.length > 40) m.own.shift();
        const T0 = api.T0(); T0.phraseSeen = true;
        if (isNew) { api.stat('comicsMade', 1); api.award(); }
        api.save(); api.changed(); sfx.happy();
        api.speak(COMIC_LINES.mine[1], 'en', 'lucky');
        readOwn(it.id);
      };
      under.querySelector('.btn').onclick = go; inp.onkeydown = (e) => { if (e.key === 'Enter') go(); };
      under.querySelector('.cm-link').onclick = () => draw();
      inp.focus();
    }
    draw();
  }
  function readOwn(id) {
    const m = my(), it = m.own.find((x) => x.id === id);
    if (!it) return open();
    const o = frame(`✏️ ${esc(it.title)}`, `<div class="cm-page n${it.p.length} own">${it.p.map((p, k) => `<div data-p="${k}">${panel(p, { small: true })}</div>`).join('')}</div>
      <div class="cm-under end"><p class="cm-ask">${api.tr('comicHear')}</p><div class="row"><button class="btn purple cm-edit">✏️ ${api.tr('comicEdit')}</button><button class="btn cm-del">🗑️</button></div><button class="btn pink cm-done">${api.tr('done')}</button></div>`);
    alive++;
    o.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { const s = it.p[+b.dataset.p].say; if (s?.[2]) { sfx.tap(); api.speak(s[2][1], /[а-яёіїєґ]/i.test(s[2][1]) ? 'ru' : 'en', voiceOf(s[0])); } }; });
    o.querySelector('.cm-edit').onclick = () => { sfx.tap(); make(it); };
    o.querySelector('.cm-done').onclick = () => { sfx.tap(); quit(); };
    let sure = false;
    o.querySelector('.cm-del').onclick = (e) => { sfx.tap(); if (!sure) { sure = true; e.currentTarget.textContent = '🗑️ ' + api.tr('comicSure'); return; } m.own = m.own.filter((x) => x !== it); my().own = m.own; api.save(); quit(); };
  }

  return { open, read, make, fresh, found, all: () => COMICS.length * 3 };
}
export { comicLines };
