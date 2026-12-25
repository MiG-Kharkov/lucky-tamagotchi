// Hand to paw: a run of high fives, and their own handshake that nobody else knows.
//
// Fives: a tap on his paws slaps one at once; the paw stays up at the side of his head for the next, then the other one,
// then both, quicker and quicker. Now and then he pulls it away.
// The handshake: she invents it. Whatever she does to him (a paw, both, his nose, tummy, an ear, a swipe) is a move, he
// does it with her and remembers it; three to six moves, and he adds his own ending. Then she does it from memory. Once a
// day he holds out a paw for it himself.
//
// All of it has a pad of its own over him: a touch counts by where it is, never as a double tap, a tickle or a stroke.
//   const touch = createTouch(api);  touch.fives()  touch.shakes()  touch.tick(now)  touch.stop()
import { sfx } from './sound.js';
import { TOUCH } from './mindlines.js';

// the moves: where she touches (in shares of his picture) or which way she swipes, his quick answer (about 0.4 s), a note
// of its own, so that a handshake is a little beat
const R = [0.97, 0.56], L_ = [0.03, 0.56];
export const MOVES = {
  pawR: { e: '🖐️', at: R, cls: 'slap-r', note: 659, name: ['Лапа', 'Paw'] },
  pawL: { e: '<b class="mir">🖐️</b>', at: L_, cls: 'slap-l', note: 587, name: ['Другая лапа', 'Other paw'] },
  both: { e: '🙌', at: null, cls: 'slap-r slap-l', note: 784, name: ['Обе лапы', 'Both paws'] },
  nose: { e: '👃', at: [0.5, 0.5], cls: 'sh-nose', note: 880, name: ['Нос', 'Nose'] },
  tummy: { e: '🥁', at: [0.5, 0.79], cls: 'sh-tummy', note: 392, name: ['Живот', 'Tummy'] },
  ear: { e: '👂', at: [0.2, 0.3], cls: 'sh-ear', note: 740, name: ['Ухо', 'Ear'] },
  up: { e: '⬆️', cls: 'sh-up', note: 988, name: ['Прыжок', 'Jump'] },
  down: { e: '⬇️', cls: 'sh-down', note: 330, name: ['Присед', 'Duck'] },
  side: { e: '🔄', cls: 'sh-side', note: 523, name: ['Кружок', 'Spin'] },
};
const PLACES = [['pawR', R], ['pawL', L_], ['nose', [0.5, 0.5]], ['tummy', [0.5, 0.8]], ['ear', [0.18, 0.3]], ['ear', [0.82, 0.3]]];
const MIN = 3, MAX = 6, KEEP = 3, FIVES = 8;

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// api: S(), T0(), ui, kit (antics), hop, fxAt, hearts, point(fx, fy), xy(e), say(list), L(pair), tr, open() leave the main
// screen for a handshake, close() back, row(html, fn) the bar, steps(pics, on), free(), quiet(), may(o), playedMs(),
// tricks() the tricks he knows [{ id, cls, ms, name, e }], rewardFives(n), rewardShake(first), thing(html, label, fn, ms), back() the row she came from
export function createTouch(api) {
  const { ui, kit } = api, L = ui.lucky;
  const cls = (add, rm = []) => { L.classList.remove(...rm); L.classList.add(...add); };
  const down = () => L.classList.remove('up-r', 'up-l');
  // the soft ring where a touch is waited for; it moves with him
  function ring(at, mark = '', small = false) {
    const el = document.createElement('i'), [x, y] = api.point(...at);
    el.className = 'sh-ring' + (small ? ' small' : ''); el.innerHTML = mark; el.style.left = x + 'px'; el.style.top = y + 'px';
    ui.scene.appendChild(el);
    return el;
  }
  const noRings = () => ui.scene.querySelectorAll('.sh-ring, .sh-arrow').forEach((e) => e.remove());
  function ripple(x, y) {
    const el = document.createElement('i');
    el.className = 'sh-tap'; el.style.left = x + 'px'; el.style.top = y + 'px';
    ui.scene.appendChild(el); setTimeout(() => el.remove(), 380);
  }
  function tag(n, [x, y]) {
    let t = ui.scene.querySelector('.ball-n.five-n');
    if (!t) { t = document.createElement('b'); t.className = 'ball-n five-n'; ui.scene.appendChild(t); }
    t.textContent = n; t.style.left = x + 'px'; t.style.top = y + 'px'; t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop');
  }
  // one slap of a paw: it springs away from her finger and comes back
  function slap(side, n = 0) {
    const both = side === 'b';
    (both ? ['r', 'l'] : [side]).forEach((s) => { api.hop(L, 'slap-' + s, 340); api.fxAt(...api.point(...(s === 'r' ? R : L_)), ['✨', '⭐', '💥'], both ? 3 : 4, 'spark'); });
    sfx.clap(); sfx.note(523 + n * 55);
  }

  // ---------- a run of fives ----------
  let run = null;
  function fives() {
    if (run) return;
    kit.end();
    const a = kit.begin('fives'), S = api.S(), pad = document.createElement('div');
    run = a;
    S.fiveRuns = (S.fiveRuns || 0) + 1;
    // not in the first runs: she has to trust the paw before it can fool her
    const fool = S.fiveRuns > 3 && Math.random() < 0.25 ? 2 + Math.floor(Math.random() * 4) : 0;
    let n = 0, side = 'r', open = false, fooled = false, last = Date.now();
    pad.className = 'sh-pad';
    const lay = () => { const [x0, y0] = api.point(-0.2, 0.05), [x1, y1] = api.point(1.2, 1.02); Object.assign(pad.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' }); };
    lay();
    ui.scene.appendChild(pad);
    kit.onEnd(a, () => { run = null; pad.remove(); noRings(); down(); ui.scene.querySelector('.five-n')?.remove(); if (n) api.rewardFives(n); });
    const sides = () => (side === 'b' ? ['r', 'l'] : [side]);
    const offer = () => {
      down(); noRings();
      side = n >= 5 ? 'b' : n % 2 ? 'l' : 'r';
      cls(sides().map((s) => 'up-' + s));
      open = true; last = Date.now();
      kit.at(a, 170, () => { if (open) sides().forEach((s) => ring(s === 'r' ? R : L_)); });
    };
    const hit = () => {
      open = false; last = Date.now(); n++;
      noRings(); slap(side, n); tag(n, api.point(side === 'l' ? 0 : 1, 0.2));
      api.kitFace(n > 4 ? 'stars' : 'laugh', 1400);
      if (n === 1 || (n === 5 && Math.random() < 0.5)) api.say(TOUCH.five);
      if (n >= FIVES) return kit.at(a, 420, () => { down(); kit.pose('laugh', 2400, 'flop', 2300); sfx.happy(); api.hearts(...kit.head(), 7); api.say(TOUCH.fiveEnd); kit.at(a, 2500, finish); });
      kit.at(a, Math.max(130, 330 - n * 32), offer);
    };
    const finish = () => { const enough = n >= 5; kit.end(); if (enough) invite(); };
    pad.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); e.preventDefault();
      const p = api.xy(e); ripple(...p);
      if (!open) { last = Date.now(); return; } // between two paws: he is putting it up
      const d = Math.min(...sides().map((s) => near(p, api.point(...(s === 'r' ? R : L_)))));
      if (d > 84) { if (near(p, api.point(0.5, 0.84)) > 70) return finish(); return ui.scene.querySelectorAll('.sh-ring').forEach((r) => api.hop(r, 'here', 500)); } // his lowered paws: "up here!"
      if (n === fool && fool && !fooled) { // the paw is gone
        fooled = true; open = false; noRings(); down();
        api.kitFace('cheeky', 1700); api.hop(L, 'dodge', 700); sfx.whoosh(); api.say(TOUCH.tooSlow);
        return kit.at(a, 1300, offer);
      }
      hit();
    });
    (function watch() { kit.at(a, 400, () => { if (open && Date.now() - last > 3200) { if (!n || n < 2) kit.pose('ok', 1300, 'tilt', 1200); finish(); } else watch(); }); }());
    // the tap that began it is the first five already
    cls(['up-r']); hit();
  }
  // after a good run, while they have none yet: "shall we make up our own?"
  function invite() {
    const S = api.S(), T0 = api.T0();
    if (S.shakes?.length || T0.shakeOffer) return;
    T0.shakeOffer = true;
    api.say(TOUCH.offer);
    api.thing('🤝', 'Handshake', () => record(0), 13000);
  }

  // ---------- the handshake ----------
  let hs = null; // { kind: 'record' | 'do', … }
  // how a touch becomes a move: a slide of 40 px at any speed is a swipe, anything else the nearest place on him
  function feel(on) {
    const pad = document.createElement('div'), live = new Map();
    pad.className = 'st-pad sh-full';
    const place = (p) => PLACES.map(([id, at]) => [id, near(p, api.point(...at))]).sort((a, b) => a[1] - b[1])[0];
    const tap = (d) => { if (d.sent) return; d.sent = true; clearTimeout(d.t); const [id, far] = place([d.x, d.y]); if (far < Math.max(76, L.offsetWidth * 0.36)) on(id); };
    pad.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); e.preventDefault();
      const [x, y] = api.xy(e), d = { x, y, sent: false };
      ripple(x, y); live.set(e.pointerId, d);
      d.t = setTimeout(() => { if (!d.moved) tap(d); }, 170); // a finger that rests: it is a touch
    });
    pad.addEventListener('pointermove', (e) => {
      const d = live.get(e.pointerId); if (!d || d.sent) return;
      const [x, y] = api.xy(e), dx = x - d.x, dy = y - d.y, far = Math.hypot(dx, dy);
      if (far > 14) d.moved = true;
      if (far < 40) return;
      d.sent = true; clearTimeout(d.t);
      on(Math.abs(dx) > Math.abs(dy) ? 'side' : dy < 0 ? 'up' : 'down');
    });
    const up = (e) => { const d = live.get(e.pointerId); if (!d) return; live.delete(e.pointerId); if (e.type === 'pointerup') tap(d); else clearTimeout(d.t); };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    ui.scene.appendChild(pad);
    return pad;
  }
  // his answer to a move, together with her
  function play(id, i = 0) {
    const m = MOVES[id];
    m.cls.split(' ').forEach((c) => api.hop(L, c, 430));
    if (id === 'pawR' || id === 'both') api.fxAt(...api.point(...R), ['✨', '⭐'], 2, 'spark');
    if (id === 'pawL' || id === 'both') api.fxAt(...api.point(...L_), ['✨', '⭐'], 2, 'spark');
    if (/paw|both/.test(id)) sfx.clap(); else if (id === 'nose') sfx.squeak(); else if (id === 'tummy') sfx.drum(); else if (id === 'up') sfx.boing(); else if (id === 'side') sfx.whoosh(); else sfx.pop();
    sfx.note(m.note);
    api.kitFace(id === 'nose' ? 'surprised' : i % 2 ? 'laugh' : 'grin', 900);
  }
  const pics = (list) => list.map((id) => MOVES[id].e);
  const later = (ms, fn) => { const h = hs; h.timers.push(setTimeout(() => { if (hs === h) fn(); }, ms)); };
  function enter(kind, x) {
    leave();
    api.open();
    hs = { kind, timers: [], last: Date.now(), ...x };
    ui.scene.classList.add('shaking');
    cls(['up-r', 'up-l']);
    hs.watch = setInterval(() => { if (hs && Date.now() - hs.last > 28e3) stop(); }, 1000); // she has gone away
  }
  function leave() {
    if (!hs) return;
    hs.timers.forEach(clearTimeout); clearInterval(hs.watch); hs.pad?.remove();
    hs = null;
    noRings(); down(); api.steps(null); ui.scene.classList.remove('shaking');
  }
  function stop() { if (!hs) return; leave(); api.close(); }

  // the list: the ones they have (three places), and a new one
  function shakes() {
    const list = api.S().shakes ||= [];
    if (!list.length) return record(0);
    api.row(list.map((s, i) => `<button class="act sh-slot" data-id="${i}"><span class="a-ico">🤝</span><span class="a-name">${s.m.map((id) => MOVES[id].e).join('')}</span></button>`).join('')
      + (list.length < KEEP ? `<button class="act" data-id="new"><span class="a-ico">✨</span><span class="a-name">${api.tr('shakeNew')}</span></button>` : ''), (id) => {
      if (id === 'back') return api.back();
      if (id === 'new') return record(list.length);
      perform(+id);
    });
  }

  function record(slot) {
    enter('record', { slot, m: [] });
    const h = hs;
    const bar = () => {
      api.row(`<button class="act clicker ${h.m.length < MIN ? 'resting' : 'go'}" data-id="ok"><span class="a-ico">🤝</span><span class="a-name">${api.tr('shakeOurs')}</span></button>
        <button class="act" data-id="again"><span class="a-ico">↺</span><span class="a-name">${api.tr('shakeAgain')}</span></button>`, (id) => {
        h.last = Date.now();
        if (id === 'back') return stop();
        if (id === 'again') { h.m = []; sfx.pop(); show(); return bar(); }
        if (h.m.length >= MIN) ending(); else { sfx.note(262); api.say(TOUCH.need); }
      });
      show();
    };
    const show = () => api.steps(h.m.length ? [...pics(h.m), ...(h.m.length < MAX ? ['•'] : [])] : ['•', '•', '•'], h.m.length);
    let pawAt = 0, paw = '';
    h.pad = feel((id) => {
      if (hs !== h || h.closed) return;
      h.last = Date.now(); noRings();
      // the other paw at the same moment (two thumbs): both
      if (/^paw/.test(id) && paw && id !== paw && Date.now() - pawAt < 170 && h.m.at(-1) === paw) { h.m[h.m.length - 1] = 'both'; play(id); paw = ''; return bar(); }
      if (h.m.length >= MAX) return;
      paw = /^paw/.test(id) ? id : ''; pawAt = Date.now();
      h.m.push(id); play(id, h.m.length); bar();
      if (h.m.length === MIN) api.say(TOUCH.more);
      if (h.m.length === MAX) { h.closed = true; later(700, () => { api.say(TOUCH.full); later(1500, ending); }); }
    });
    bar();
    api.say(TOUCH.start);
    later(1500, () => { if (!h.m.length) [R, L_, [0.5, 0.48], [0.5, 0.8]].forEach((p) => ring(p, '', true)); });
    function ending() {
      if (hs !== h || h.asked) return;
      h.closed = h.asked = true; noRings();
      const known = api.tricks();
      if (!known.length) return keep('wink');
      api.say(TOUCH.finish);
      api.row([{ id: 'wink', e: '😉', name: ['Подмигну', 'Wink'] }, ...known].slice(0, 5).map((t) => `<button class="act" data-id="${t.id}"><span class="a-ico">${t.e}</span><span class="a-name">${api.L(t.name)}</span></button>`).join(''), (id) => { if (id === 'back') { h.closed = h.asked = false; if (h.m.length >= MAX) h.m.pop(); return bar(); } keep(id); });
    }
    function keep(end) {
      const S = api.S();
      (S.shakes ||= [])[slot] = { m: [...h.m], end, n: 0 };
      S.shakeLast = slot; api.save();
      flourish(end);
      later(1300, () => perform(slot, { first: true }));
    }
  }
  // his own bit at the end, always the same
  function flourish(end) {
    const t = api.tricks().find((x) => x.id === end);
    if (t) { api.kitFace('stars', t.ms + 500); api.hop(L, t.cls, t.ms + 100); } else { api.kitFace('wink', 1500); api.hop(L, 'sh-wink', 700); L.querySelectorAll('.ear').forEach((e) => api.hop(e, 'wiggle')); }
    sfx.sparkle();
  }

  // she does it from memory. first: right after it was made, with the pictures; from: the touch that began it
  function perform(slot, { first = false, from = '' } = {}) {
    const S = api.S(), s = S.shakes?.[slot];
    if (!s) return;
    enter('do', { slot, i: 0, wrong: 0, helped: 0, half: '', t0: 0 });
    const h = hs, n = s.m.length;
    S.shakeLast = slot;
    // now and then he forgets how it goes on, and she shows him
    h.forget = !first && s.n > 2 && Math.random() < 0.25 ? 1 + Math.floor(Math.random() * (n - 1)) : 0;
    api.row(`<button class="act" data-id="edit"><span class="a-ico">✏️</span><span class="a-name">${api.tr('shakeEdit')}</span></button>`, (id) => (id === 'back' ? stop() : record(slot)));
    const show = () => api.steps(s.m.map((id, i) => (first || i < h.i ? MOVES[id].e : '•')), h.i);
    const glow = () => {
      if (hs !== h) return;
      noRings(); h.helped++;
      const id = s.m[h.i], m = MOVES[id];
      if (id === 'both') { ring(R); ring(L_); } else if (m.at) { ring(m.at); if (id === 'ear') ring([0.82, 0.3]); } else {
        const el = document.createElement('i'), [x, y] = api.point(0.5, 0.5);
        el.className = 'sh-arrow ' + id; el.innerHTML = '👆'; el.style.left = x + 'px'; el.style.top = y + 'px'; ui.scene.appendChild(el);
      }
    };
    const next = () => { clearTimeout(h.gt); show(); h.gt = setTimeout(glow, first ? 1300 : h.i ? 2000 : 2600); h.timers.push(h.gt); };
    const right = (id) => {
      if (!h.t0) h.t0 = Date.now();
      play(id, h.i); h.wrong = 0; h.half = ''; noRings();
      if (h.recall) { h.recall = false; api.say(TOUCH.recall); }
      h.i++;
      if (h.i >= n) return finish();
      if (h.forget === h.i) { h.forget = 0; h.recall = true; h.helped++; clearTimeout(h.gt); show(); return later(420, () => { api.kitFace('surprised', 2200); api.hop(L, 'tilt', 1400); api.say(TOUCH.forget); h.gt = setTimeout(glow, 5000); h.timers.push(h.gt); }); }
      next();
    };
    const got = (id) => {
      if (hs !== h || h.over) return;
      h.last = Date.now();
      const want = s.m[h.i];
      if (want === 'both' && /^paw/.test(id)) { // the two paws in either order, one finger will do
        if (!h.half) { h.half = id; api.hop(L, MOVES[id].cls, 340); sfx.clap(); const k = h.i; later(900, () => { if (h.i === k) h.half = ''; }); return; }
        if (h.half !== id) return right('both');
        return;
      }
      if (id === want) return right(id);
      h.wrong++; clearTimeout(h.gt);
      sfx.note(233); api.hop(L, 'shakeNo', 500); api.kitFace('cheeky', 1300);
      api.say(h.wrong === 3 ? TOUCH.notYou : h.wrong === 1 ? TOUCH.wrong : null);
      later(260, glow);
    };
    const finish = () => {
      h.over = true; clearTimeout(h.gt); show(); noRings();
      const quick = (Date.now() - h.t0) / Math.max(1, n - 1) < 620 && !h.helped;
      later(430, () => {
        down(); flourish(s.end); s.n++;
        const T0 = api.T0(), today = !T0.shook; T0.shook = true;
        api.hearts(...api.point(0.5, 0.1), 6);
        later(500, () => api.say(quick ? TOUCH.fast : TOUCH.done));
        api.rewardShake(today);
        later(2300, stop);
      });
    };
    h.pad = feel(got);
    if (first) api.say(TOUCH.together);
    show();
    if (from && from === s.m[0]) right(from); else next();
  }

  // ---------- once a day he holds out a paw for it ----------
  function tick(now) {
    const S = api.S(), T0 = api.T0();
    if (!S.shakes?.length || T0.shook || (T0.shakeAsk || 0) >= 2 || hs || run || api.playedMs() < 40e3 || now - (S.shakeAskAt || 0) < 12 * 60e3 || !api.free() || !api.quiet() || !api.may({ id: 'shake' })) return;
    ask();
  }
  function ask() {
    const S = api.S(), T0 = api.T0(), a = kit.begin('shakeAsk'), pad = document.createElement('div'), [x, y] = api.point(...R);
    T0.shakeAsk = (T0.shakeAsk || 0) + 1; S.shakeAskAt = Date.now();
    kit.hold(a, 'up-r'); kit.pose('happy', 6500); sfx.pop();
    pad.className = 'sh-pad round'; Object.assign(pad.style, { left: x - 62 + 'px', top: y - 62 + 'px', width: '124px', height: '124px' });
    kit.at(a, 250, () => ring(R, '🤝'));
    ui.scene.appendChild(pad);
    kit.onEnd(a, () => { pad.remove(); noRings(); });
    pad.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); const i = Math.min(S.shakeLast || 0, S.shakes.length - 1); kit.end(); perform(i, { from: 'pawR' }); });
    kit.at(a, 7000, () => { kit.pose('ok', 1500, 'tilt', 1300); kit.end(); });
  }

  return { slap, ring: () => ring(R), noRings, fives, shakes, record, perform, ask, tick, stop, on: () => !!hs, running: () => !!run, state: () => hs && { kind: hs.kind, i: hs.i, m: hs.m || api.S().shakes[hs.slot]?.m, slot: hs.slot, closed: !!hs.closed } };
}
