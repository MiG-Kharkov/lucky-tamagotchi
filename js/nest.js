// Lucky's bed. The nest is where he really sleeps: what she puts into it stays (S.nest), he lies in it for his nap, at
// night and while the game rests, and it stands in his wide world. What he dreams about comes from what is in it, so a
// new pillow or a new toy is how new dreams are found (they are kept in the collection).
//   the bar: Bedding, Pillow, Toy (the first time he asks for each in turn), Sleep. Falling asleep is hers to do: slow
//   strokes close his eyes; quick ones only tickle. A nap gives energy, up to three a day; he can always lie in it.
//   const nest = createNest(api);  nest.open()  nest.row()  nest.end()  nest.art(back/front)  nest.renderBed()
import * as care from './care3d.js';
import { LUCKY } from './i18n.js';
import { sfx, stopSpeech } from './sound.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const STEPS = [
  ['nestBedding', 'nestAskBed', [['🌾', 'hay', ['Сено', 'Hay']], ['🍂', 'leaves', ['Листья', 'Leaves']], ['🧶', 'wool', ['Шерсть', 'Wool']]]],
  ['nestPillow', 'nestAskPillow', [['🌸', 'flower', ['Цветок', 'Flower']], ['⭐', 'star', ['Звёздочка', 'Star']], ['🌙', 'moon', ['Луна', 'Moon']]]],
  ['nestToy', 'nestAskToy', [['🧸', 'bear', ['Мишка', 'Teddy']], ['🥕', 'carrot', ['Морковка', 'Carrot']], ['🐶', 'tali', ['Тали', 'Tali']]]],
];
export const DREAMS = [
  ['carrotRain', '🥕🌧️'], ['moon', '🚀🌙'], ['taliWings', '🐶☁️'], ['carrotHouse', '🥕🏠'], ['dragon', '🐉🥷'], ['dolphins', '🐬🌊'],
  ['candles', '🎂🕯️'], ['snowman', '⛄❄️'], ['rainbowSlide', '🌈🐰'], ['school', '🏫⭐'], ['king', '👑🥕'], ['tiny', '🐜🍄'],
  ['alien', '👽🛸'], ['rockStar', '🎸🎤'], ['goal', '⚽🏆'], ['balloons', '🎈🎈'], ['pizza', '🍕💨'], ['babyDino', '🦖🥚'],
  ['stars', '⭐✨'], ['rooster', '🐓🌻'], ['robot', '🤖🥕'], ['circus', '🎪🤸'], ['bubble', '🫧🛁'], ['you', '💗🐰'],
];
// which thing brings which dream (every dream has one)
export const BRINGS = {
  flower: ['rooster', 'tiny', 'bubble'], star: ['stars', 'rainbowSlide', 'babyDino'], moon: ['moon', 'alien', 'dolphins'],
  bear: ['you', 'school', 'candles', 'balloons', 'rockStar'], carrot: ['carrotRain', 'carrotHouse', 'king', 'pizza', 'robot'], tali: ['taliWings', 'goal', 'dragon', 'circus', 'snowman'],
};

// api: S(), T0(), ui, mode() / setMode(m), leaveMain(), comeNear(ms, k), stepBack(ms), surround(), surroundAway(ms), say(list),
// setTemp, hop, luckyPoint, floatFx, hearts, tr, L(pair), icon(id, emoji), rest(done) the care bar, love() his favourite
// bedding, found() she has found it, slept(ms) what a nap gives, tired() may he sleep now: '' | 'fresh' | 'enough', toast
export function createNest(api) {
  const { ui, hop } = api;
  let n = null;
  const S = () => api.S(), has = () => (S().nest || []).filter(Boolean).length === 3;
  const dreamed = () => S().dreams || [];
  const newIn = (id) => (BRINGS[id] || []).some((d) => !dreamed().includes(d));

  function open() {
    api.leaveMain();
    n = { ids: [...(S().nest || [])], step: -1, first: !has(), timers: [], calm: 0, asleep: false };
    api.comeNear(120e3, 1.1);
    ui.scene.classList.add('nesting');
    api.surround(care.nest(n.ids, true));
    api.say(LUCKY[n.first ? 'nestHint' : 'nestMine']);
    if (n.first) { n.step = STEPS.findIndex((_, i) => !n.ids[i]); at(3400, () => { if (n.step >= 0 && !n.ids[n.step]) api.say(LUCKY[STEPS[n.step][1]]); }); }
    row();
  }
  const at = (ms, fn) => { const me = n; n.timers.push(setTimeout(() => { if (n === me) fn(); }, ms)); };

  // ---------- the bar ----------
  const btn = (id, ico, name, cls = '', more = '') => `<button class="act ${cls}" data-id="${id}"><span class="a-ico">${ico}</span><span class="a-name">${name}</span>${more}</button>`;
  function row() {
    if (!n) return;
    const bar = ui.actions, { tr, L } = api;
    bar.classList.add('care-row');
    bar.classList.toggle('quiet', n.asleep); // (hidden, but it keeps its place)
    if (n.asleep) return;
    if (n.step >= 0) { // three things to choose from
      const [key, , opts] = STEPS[n.step];
      bar.innerHTML = btn('back', '◀', tr('back'), 'back') + opts.map(([e, id, name]) => btn(id, e, L(name), n.ids[n.step] === id ? 'chosen' : '', newIn(id) ? '<i class="has-dream">💭</i>' : '')).join('');
      title(`${tr(key)}${n.first ? ` ${n.step + 1}/3` : ''}`, STEPS[n.step][0]);
    } else {
      bar.innerHTML = btn('back', '◀', tr('back'), 'back')
        + STEPS.map(([key, , opts], i) => btn(key, opts.find(([, id]) => id === n.ids[i])?.[0] || '＋', tr(key))).join('')
        + btn('sleep', '😴', tr('nestSleepBtn'), 'go');
      title('');
    }
    bar.querySelectorAll('.act').forEach((b) => { b.onclick = () => { sfx.tap(); tap(b.dataset.id); }; });
  }
  // what is being chosen, over the bar
  function title(html) {
    let t = ui.scene.querySelector('.nest-title');
    if (!html) { t?.remove(); return; }
    if (!t) { t = document.createElement('div'); t.className = 'nest-title'; ui.scene.appendChild(t); }
    t.innerHTML = html;
  }
  function tap(id) {
    stopStroke();
    n.over = null; // she goes on: the nest doesn't close by itself
    if (id === 'back') { if (n.step >= 0 && !n.first) { n.step = -1; return row(); } return end(); }
    if (id === 'sleep') return lull();
    const i = STEPS.findIndex(([key]) => key === id);
    if (i >= 0) { n.step = i; api.say(LUCKY[STEPS[i][1]]); return row(); }
    put(id);
  }
  // it drops into the nest and stays there
  function put(id) {
    const i = n.step, same = n.ids[i] === id;
    n.ids[i] = id;
    S().nest = [...n.ids]; // kept at once: she may close the game in the middle
    api.surround(care.nest(n.ids, false, i));
    hop(ui.lucky, 'squash', 500);
    sfx.pop();
    renderBed();
    let ms = 0;
    if (i === 0 && !same) {
      const love = id === api.love();
      if (love) { at(420, () => { api.setTemp('hearts', 2600); hop(ui.lucky, 'wiggle', 900); sfx.happy(); api.hearts(...api.luckyPoint(0.5, 0.15), 6); }); ms = api.say(LUCKY.nestLove); api.found(); } else ms = api.say(LUCKY.nestSoft);
    } else if (i && newIn(id)) at(300, () => api.floatFx(...api.luckyPoint(0.78, 0.05), '💭', 'heart'));
    if (n.first && i < 2) { n.step = i + 1; at(Math.max(900, Math.min(ms, 3200)), () => { if (n.step === i + 1) api.say(LUCKY[STEPS[n.step][1]]); }); } else n.step = -1;
    row();
    if (n.first && i === 2) { n.first = false; at(700, lull); }
    api.save();
  }

  // ---------- falling asleep ----------
  let pad = null;
  function stopStroke() { pad?.remove(); pad = null; ui.scene.querySelectorAll('.nest-hand, .nest-calm').forEach((e) => e.remove()); ui.scene.classList.remove('lull'); }
  function lull() {
    const no = api.tired();
    if (no) { api.setTemp('happy', 2200); hop(ui.lucky, 'loaf', 2400); api.say(LUCKY[no === 'fresh' ? 'nestCosy' : 'nestEnough']); return; }
    if (pad) return;
    n.calm = 0; n.quick = 0; n.last = Date.now();
    title('');
    api.say(LUCKY.nestStroke);
    ui.scene.classList.add('lull');
    api.setTemp('tired', 60e3);
    const bar = document.createElement('div');
    bar.className = 'st-calm nest-calm'; bar.innerHTML = '<i></i>';
    const [hx, hy] = api.luckyPoint(0.5, 0.2);
    ui.scene.appendChild(bar);
    const hand = document.createElement('div');
    hand.className = 'st-hand nest-hand'; hand.innerHTML = api.icon('hand', '👆');
    ui.scene.appendChild(hand);
    hand.animate([{ transform: `translate(${hx - 26}px, ${hy}px)` }, { transform: `translate(${hx + 34}px, ${hy + 74}px)` }], { duration: 1700, iterations: 6, direction: 'alternate', easing: 'ease-in-out' });
    at(6 * 1700, () => hand.remove()); // it has shown the way
    pad = document.createElement('div');
    pad.className = 'st-pad nest-pad';
    let p = null, tickled = 0;
    const show = () => bar.style.setProperty('--k', clamp(n.calm, 0, 1).toFixed(3));
    const down = (e) => { e.stopPropagation(); hand.remove(); p = { x: e.clientX, y: e.clientY, t: performance.now() }; n.last = Date.now(); };
    const move = (e) => {
      if (!p || !n || n.asleep) return;
      const t = performance.now(), dt = Math.max(1, t - p.t), d = Math.hypot(e.clientX - p.x, e.clientY - p.y);
      if (d < 3) return;
      const v = d / dt;
      p = { x: e.clientX, y: e.clientY, t };
      n.last = Date.now(); n.quick = n.quick * 0.8 + v * 0.2;
      const r = ui.lucky.getBoundingClientRect();
      if (e.clientX < r.left - 20 || e.clientX > r.right + 20 || e.clientY < r.top - 30) return;
      if (n.quick > 1.25) { // too quick: that tickles
        if (Date.now() - tickled > 4200) { tickled = Date.now(); api.setTemp('wink', 1300); hop(ui.lucky, 'wiggle', 700); sfx.squeak(); api.say(LUCKY.nestTickle); at(1300, () => { if (pad) api.setTemp(n.calm > 0.55 ? 'sleep' : 'tired', 60e3); }); }
        return;
      }
      const was = n.calm;
      n.calm += Math.min(d, 26) / 950;
      show();
      if (Math.floor(was * 5) !== Math.floor(n.calm * 5)) { sfx.purr(); api.floatFx(...api.luckyPoint(0.5, 0.05), '💗', 'heart'); }
      if (was < 0.55 && n.calm >= 0.55) api.setTemp('sleep', 60e3);
      if (n.calm >= 1) nap();
    };
    pad.addEventListener('pointerdown', down); pad.addEventListener('pointermove', move);
    for (const k of ['pointerup', 'pointercancel']) pad.addEventListener(k, () => { p = null; });
    ui.scene.appendChild(pad);
    // nobody strokes him: he falls asleep by himself, only later
    (function alone() { at(500, () => { if (!pad || n.asleep) return; if (Date.now() - n.last > 6000) { n.calm += 0.09; show(); if (n.calm >= 0.55) api.setTemp('sleep', 60e3); if (n.calm >= 1) return nap(); } alone(); }); }());
  }

  // what he dreams of: something new from what is in the nest; when all of that is known, an old dream again
  function choose() {
    const mine = [...(BRINGS[n.ids[1]] || []), ...(BRINGS[n.ids[2]] || [])], fresh = mine.filter((d) => !dreamed().includes(d));
    const id = pick(fresh.length ? fresh : mine);
    return { id, e: DREAMS.find(([d]) => d === id)[1], isNew: fresh.length > 0 };
  }
  function nap() {
    stopStroke();
    n.asleep = true;
    row();
    ui.scene.classList.add('lull', 'deep');
    stopSpeech(); ui.bubble.classList.remove('show');
    ui.lucky.classList.add('napping'); api.setTemp('sleep', 9000); sfx.yawn();
    [600, 1800, 3000, 4200].forEach((d) => at(d, () => api.floatFx(...api.luckyPoint(0.7, 0.12), '💤', 'spark')));
    const d = choose(), old = dreamed().length;
    at(1300, () => {
      const el = document.createElement('div'), [x, y] = api.luckyPoint(0.5, 0);
      el.className = 'dream';
      el.innerHTML = Array.from(new Intl.Segmenter().segment(d.e), (c) => `<i>${c.segment}</i>`).join('');
      el.style.left = x + 'px'; el.style.top = Math.max(70, y - 128) + 'px';
      ui.scene.appendChild(el);
      at(4600, () => el.remove());
      sfx.magic();
    });
    at(6300, () => {
      ui.lucky.classList.remove('napping'); ui.scene.classList.remove('lull', 'deep');
      hop(ui.lucky, 'stretchUp', 1600); api.setTemp('happy', 2500);
      const told = api.say(LUCKY.dreams[d.id]);
      if (d.isNew) { S().dreams = [...dreamed(), d.id]; api.toast(`💭 <b>${api.tr('newDream')}</b> ${old + 1}/${DREAMS.length}`); }
      api.slept(told, d.isNew);
      if (!d.isNew && dreamed().length < DREAMS.length) at(told + 500, () => { api.say(LUCKY.nestOld); });
      const over = n.over = {};
      at(told + (d.isNew || dreamed().length >= DREAMS.length ? 300 : 4200), () => { if (n.over === over) end(true); });
      n.asleep = false; n.step = -1; row();
    });
  }

  function end(done = false) {
    if (!n) return;
    n.timers.forEach(clearTimeout);
    stopStroke(); title('');
    n = null;
    ui.actions.classList.remove('quiet');
    ui.scene.classList.remove('nesting', 'lull', 'deep');
    ui.lucky.classList.remove('napping');
    ui.scene.querySelectorAll('.dream').forEach((d) => d.remove());
    api.setTemp(done ? 'happy' : 'ok', 600);
    api.surroundAway(done ? 900 : 0);
    api.stepBack(done ? 1800 : 500);
    api.rest();
    renderBed();
  }

  // ---------- the same bed elsewhere ----------
  // behind him and in front of him, for the sleeping screen
  const art = () => care.nest(S().nest || ['hay'], true).map((h, i) => `<svg class="sl-nest ${i ? 'front' : 'back'}" viewBox="0 0 200 210" aria-hidden="true">${h}</svg>`);
  // the whole of it as one picture (standing in the world, brought along when he is sleepy)
  const small = () => `<svg viewBox="-14 88 228 130" aria-hidden="true">${care.nest(S().nest || ['hay'], true).join('')}</svg>`;
  // it stands at the left end of his wide world once she has made it
  function renderBed() {
    let b = ui.cam.querySelector('.own-bed');
    if (!has() || !api.wide()) { b?.remove(); return; }
    if (!b) {
      b = document.createElement('button');
      b.className = 'own-bed';
      b.setAttribute('aria-label', 'nest');
      b.onclick = (e) => { e.stopPropagation(); if (api.mode() !== 'main') return; sfx.tap(); api.goTo(); };
      ui.cam.insertBefore(b, ui.dog);
    }
    const html = small();
    if (b._h !== html) { b._h = html; b.innerHTML = html; }
  }
  return { open, row, end, art, small, renderBed, on: () => !!n, has, state: () => n && { step: n.step, ids: n.ids, calm: n.calm, asleep: n.asleep, stroke: !!pad } };
}
