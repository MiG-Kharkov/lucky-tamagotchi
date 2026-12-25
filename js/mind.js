// Lucky's mind: what he wants now, what he does about it, and what he remembers.
//
// Every few quiet seconds he chooses a wish. What he needs, the hour and the season, what is around him and what he has
// not done for a while decide how much he wants each one. He shows it with his body first (he brings his bowl, scratches,
// comes up to the glass, catches snowflakes), and the thing he shows can be answered with a tap: the bowl opens the food,
// the itch the brush. A tap on the ground calls him there; a ball can be thrown as often as she likes.
//
// Memory (S.mind) only ever grows: what she feeds him, when she comes, what they did yesterday, and "What I know about
// Lucky": his own tastes (different in every game, they come from the day it began) and the signals of a rabbit's body
// she has learned to read. Nothing here lowers a stat or adds hearts beyond the day's usual limits.
//   const mind = createMind(api);  mind.tick(now)  mind.did(kind, x)  mind.hello()  mind.come(e)  mind.book()
import { MIND, SIGNS, PAGES, SPOTS, TALI } from './mindlines.js';
import { FOODS } from './i18n.js';
import { sfx } from './sound.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SIGN_BY_ID = Object.fromEntries(SIGNS.map((s) => [s.id, s]));

// api: S() the save, hash(text), today(), kit (antics), ui, life, light() → day | dusk | night, winter(), air() what falls,
// outside(), bedIn() minutes to bedtime, dogHere(), free() he may start something, active() she is here, say(list), reward(),
// ask(sign), food(), brush(), nest(), tali() (null when he isn't here), icon(id, emoji), news() a new page in the book
export function createMind(api) {
  const { ui, kit, life } = api, L = ui.lucky;
  const M = () => {
    const S = api.S(), m = (S.mind ||= {});
    m.found ||= {}; m.signs ||= {}; m.last ||= []; m.hours ||= {}; m.did ||= { d: '', k: [] }; m.was ||= { d: '', k: [] }; m.count ||= {};
    return m;
  };
  const seed = (salt, n) => api.hash(`${api.S().createdAt}${salt}`) % n;
  // his own tastes: they never change
  const taste = () => {
    const love = seed('food', FOODS.length), spots = Object.keys(SPOTS);
    let meh = (love + 1 + seed('meh', FOODS.length - 1)) % FOODS.length;
    while (FOODS[meh].id === 'hay' || meh === love) meh = (meh + 1) % FOODS.length; // hay is every rabbit's main food
    return { love: FOODS[love].id, meh: FOODS[meh].id, spot: spots[seed('spot', spots.length)] };
  };

  // ---------- what she finds out ----------
  function found(id) {
    const m = M();
    if (m.found[id]) return false;
    m.found[id] = api.today();
    m.fresh = true;
    api.news(PAGES.find((p) => p.id === id));
    return true;
  }

  // ---------- moving in the depth of the picture ----------
  // up: how far from her (0 his usual place, 1 far off, below 0 towards the glass)
  function depth(a, up) {
    L.style.setProperty('--far', up.toFixed(3));
    if (!a._deep) { a._deep = true; kit.onEnd(a, () => L.style.removeProperty('--far')); }
  }
  const here = () => (parseFloat(L.style.left) || (api.dogHere() ? 33 : 50));
  function walk(a, x, up = 0, then) {
    const ms = clamp(Math.abs(x - here()) * 16 + Math.abs(up) * 500, 350, 1300);
    kit.go(x, ms);
    depth(a, up);
    kit.at(a, ms + 80, then);
    return ms;
  }
  // the whole of him stays in the picture (the nearer, the wider), and Tali keeps his place
  const room = (x, up = 0) => { const h = (L.offsetWidth / 2 / (ui.scene.clientWidth || 390)) * 86 * (up > 0 ? 1 - up * 0.36 : 1 - up * 0.72); return clamp(x, h, Math.max(h, api.dogHere() ? 46 : 100 - h)); };
  const look = ([x, y], s = 3) => { const r = ui.scene.getBoundingClientRect(); life.lookAt(r.left + x, r.top + y, s); };
  const atHer = (s = 3) => life.lookAt(innerWidth / 2, innerHeight * 0.8, s);

  // something he puts in front of her: a tap on it is her answer
  function thing(a, cls, html, label, [x, y], fn, ms) {
    const b = document.createElement('button');
    b.className = 'mind-thing ' + cls;
    b.innerHTML = html;
    b.setAttribute('aria-label', label);
    b.style.left = x + 'px';
    b.style.top = y + 'px';
    b.onclick = (e) => { e.stopPropagation(); if (a.over) return; a.over = true; sfx.tap(); fn(); };
    ui.fx.parentNode.appendChild(b);
    kit.onEnd(a, () => { b.classList.add('gone'); setTimeout(() => b.remove(), 300); });
    if (ms) kit.at(a, ms, kit.end);
    return b;
  }

  // ---------- wishes ----------
  // w(c): how much he wants it now; gap: how long until he wants it as much again
  const WISHES = {
    bowl: { gap: 100e3, w: (c) => (c.pet.hunger < 60 ? 1 + (60 - c.pet.hunger) / 6 : 0), run() {
      const a = kit.begin('bowl'), x = room(here() + (Math.random() < 0.5 ? -16 : 16));
      life.lookAt(null);
      walk(a, x, 0.35, () => {
        kit.pose('ok', 1500, 'sniff', 900); sfx.sniff();
        kit.at(a, 900, () => walk(a, room(50), -0.12, () => {
          const [fx, fy] = kit.feet();
          thing(a, 'bowl', api.icon('feed', '🥣'), 'Food', [fx + 62, fy - 6], () => { kit.end(); api.food(); }, 16000);
          sfx.thump(); kit.pose('sad', 2600, 'hop'); atHer(5);
          kit.line(MIND.wantFood, 0.9, 70e3);
          kit.at(a, 5000, () => { kit.pose('ok', 2000, 'nudge', 1500); atHer(4); });
        }));
      });
    } },
    itch: { gap: 120e3, w: (c) => (c.pet.clean < 60 ? 1 + (60 - c.pet.clean) / 7 : 0), run() {
      const a = kit.begin('itch');
      kit.pose('sad', 2400, 'groom', 1600);
      kit.at(a, 1700, () => {
        kit.hold(a, 'itchy'); kit.line(MIND.wantBrush, 0.9, 70e3); atHer(5);
        const [x, y] = kit.earPt();
        thing(a, 'itch', api.icon('brush', '🪮'), 'Brush', [x - 34, y + 10], () => { kit.end(); api.brush(); }, 11000);
      });
    } },
    sleepy: { gap: 150e3, w: (c) => (c.pet.energy < 45 ? 1 + (45 - c.pet.energy) / 6 : c.bed < 45 ? 1.5 : 0), run(c) {
      const a = kit.begin('sleepy');
      kit.pose('tired', 1700, 'stretchUp', 1600); setTimeout(() => sfx.yawn(), 350);
      kit.at(a, 1900, () => {
        kit.pose('sleep', 3200); kit.hold(a, 'sway', 3200); kit.line(MIND.wantNap, 0.9, 80e3);
        if (c.pet.energy < 45) { const [x, y] = kit.head(); thing(a, 'nap', api.icon('nest', '🪺'), 'Nest', [x + 78, y + 26], () => { kit.end(); api.nest(); }, 9000); } else kit.at(a, 3400, kit.end);
      });
    } },
    ball: { gap: 240e3, w: (c) => (c.here ? (c.pet.fun < 60 ? 3 : 1.1) : 0), run: () => ball() },
    glass: { gap: 200e3, w: (c) => (c.here && !c.dog ? 1.5 : 0), run: () => glass() },
    thingNear: { gap: 26e3, w: () => 2.2, run() {
      const b = ui.scene.getBoundingClientRect(), near = [...ui.bg.querySelectorAll('[data-tap]')].map((el) => { const r = el.getBoundingClientRect(); return { el, x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2 }; })
        .filter((o) => o.x > b.width * 0.06 && o.x < b.width * 0.94 && o.y > b.height * 0.42 && o.y < b.height * 0.97);
      if (!near.length) return sign();
      const o = pick(near), a = kit.begin('near'), px = (o.x / b.width) * 100, up = clamp((kit.feet()[1] - o.y) / (b.height * 0.26), -0.15, 0.9);
      look([o.x, o.y], 4);
      kit.at(a, 450, () => walk(a, room(px < 50 ? px + 17 : px - 17), up, () => {
        look([o.x, o.y], 4); kit.pose('ok', 1700, 'sniff', 1500); sfx.sniff();
        kit.at(a, 1500, () => { if (o.el.getClientRects().length) api.hop(o.el, 'wiggle'); kit.line(/flower|tulip|daisy|clover|rose/i.test(o.el.dataset.tap) ? MIND.flower : MIND.comeSniff, 0.3, 90e3); });
        kit.at(a, 3400, kit.end);
      }));
    } },
    watch: { gap: 45e3, w: () => 1.1, run() {
      const b = ui.scene.getBoundingClientRect(), up = [...ui.bg.querySelectorAll('[data-tap]')].map((el) => { const r = el.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]; }).filter(([x, y]) => x > 0 && x < b.width && y < b.height * 0.42 && y > -40);
      const a = kit.begin('watch'), p = up.length ? pick(up) : [b.width * (0.2 + Math.random() * 0.6), b.height * 0.12];
      look(p, 5); kit.pose('surprised', 900); kit.at(a, 700, () => { kit.pose('happy', 3600, 'stretchUp', 1600); look(p, 4); kit.line(MIND.watch, 0.35, 120e3); });
      kit.at(a, 4300, kit.end);
    } },
    sun: { gap: 170e3, w: (c) => (c.outside && c.light === 'day' && !c.winter ? 1.3 : 0), run() {
      const a = kit.begin('sun');
      walk(a, room(pick([28, 70])), 0.3, () => { kit.pose('happy', 5200); kit.hold(a, 'flop', 2600); sfx.puff(); kit.line(MIND.sun, 0.6, 150e3); kit.at(a, 2700, () => kit.pose('sleep', 2200, 'melt', 2200)); kit.at(a, 5100, kit.end); });
    } },
    snow: { gap: 60e3, w: (c) => (c.air === 'snow' ? 2.6 : 0), run: () => snow() },
    dusk: { gap: 300e3, w: (c) => (c.outside && c.light === 'dusk' ? 3 : 0), run() {
      const a = kit.begin('dusk'), r = ui.scene.getBoundingClientRect();
      walk(a, room(pick([30, 68])), 0.65, () => { look([r.width * 0.5, r.height * 0.2], 9); kit.pose('happy', 8000, 'loaf', 2600); kit.line(MIND.dusk, 0.9, 200e3); kit.at(a, 8200, kit.end); });
    } },
    night: { gap: 300e3, w: (c) => (c.outside && c.light === 'night' ? 1.6 : 0), run() {
      const a = kit.begin('night'), r = ui.scene.getBoundingClientRect();
      look([r.width * 0.4, r.height * 0.08], 6); kit.pose('surprised', 1200, 'stretchUp', 1600);
      kit.at(a, 1600, () => { kit.pose('happy', 3800); look([r.width * 0.7, r.height * 0.1], 5); kit.line(MIND.night, 0.8, 200e3); }); kit.at(a, 5400, kit.end);
    } },
    dog: { gap: 90e3, w: (c) => (c.dog ? 2 : 0), run() {
      const d = api.dogEl(), a = kit.begin('dog');
      if (!d) return kit.end();
      const r = d.getBoundingClientRect(), b = ui.scene.getBoundingClientRect();
      look([r.left - b.left + r.width / 2, r.top - b.top + r.height * 0.4], 5);
      walk(a, 44, 0, () => { kit.pose('happy', 2000, 'nudge', 1500); setTimeout(() => { if (d.isConnected) { api.hop(d, 'hop'); api.hearts(r.left - b.left + r.width * 0.3, r.top - b.top + 10, 2); } }, 700); kit.at(a, 2100, kit.end); });
    } },
    sign: { gap: 22e3, w: () => 2.6, run: () => sign() },
  };

  function sign() {
    const m = M(), c = ctx(), glad = c.pet.fun > 60 && c.pet.hunger > 40;
    const can = SIGNS.filter((s) => s.id !== m.lastSign && (glad || !['binky', 'zoom', 'purr'].includes(s.id)) && !(c.dog && s.id === 'zoom'));
    const s = pick(can);
    m.lastSign = s.id;
    show(s);
    // now and then he asks what it meant: only signals she doesn't know yet, a few a day, when she is here
    const d = api.today();
    if (m.askDay !== d) { m.askDay = d; m.asked = 0; }
    const unknown = !m.signs[s.id];
    if (c.here && unknown && m.asked < 4 && Date.now() - (m.askAt || 0) > 200e3) setTimeout(() => api.ask(s), s.ms + 250);
  }
  // one signal of his body, from start to end
  function show(s) {
    const a = kit.begin('sign');
    kit.pose(s.face, s.ms + 200);
    if (s.id === 'flop' || s.id === 'loaf') kit.hold(a, s.cls, s.ms); else api.hop(L, s.cls, s.ms);
    ({ binky: sfx.sparkle, thump: sfx.thump, purr: sfx.purr, dig: sfx.puff, flop: sfx.puff, zoom: sfx.whoosh, nudge: sfx.pop }[s.id])?.();
    if (s.id === 'purr') api.hearts(...kit.head(), 2);
    if (s.id === 'dig') [0, 450, 900, 1350].forEach((d) => kit.at(a, d, () => api.fxAt(...kit.feet(), ['💨'], 2, 'spark')));
    if (s.id === 'nudge') atHer(2.5);
    kit.at(a, s.ms + 120, kit.end);
  }

  // right up to the glass: a nose to boop
  function glass() {
    const a = kit.begin('glass');
    atHer(1);
    walk(a, 50, -1, () => {
      sfx.pop(); kit.pose('surprised', 1300); atHer(9); L.classList.add('atglass'); a.cls.add('atglass');
      kit.line(MIND.glass, 1, 0);
      a.onLuckyTap = () => {
        if (a.booped) return true;
        a.booped = true;
        sfx.happy(); kit.pose('laugh', 1800, 'boop', 700); api.hearts(...kit.nose(), 5); api.reward();
        found('glass');
        kit.line(MIND.glassBoop, 1, 0);
        kit.at(a, 2600, kit.end);
        return true;
      };
      kit.at(a, 3200, () => { if (!a.booped) kit.pose('ok', 3000, 'tilt', 1200); });
      kit.at(a, 9000, () => { if (!a.booped) kit.end(); });
    });
  }

  function snow() {
    const a = kit.begin('snow'), r = ui.scene.getBoundingClientRect(), x = room(25 + Math.random() * 50);
    walk(a, x, 0.2, () => {
      look([(x / 100) * r.width + 20, r.height * 0.2], 5);
      kit.pose('eat', 2600); [0, 900, 1800].forEach((d) => kit.at(a, d, () => { api.hop(L, 'hop'); const h = kit.head(); kit.fly('❄️', [h[0] + 30 - Math.random() * 60, h[1] - 130], kit.mouth(), 700, { size: 20 }); }));
      kit.at(a, 2700, () => { kit.pose('laugh', 1500, 'shiver', 700); sfx.sparkle(); kit.line(MIND.snow, 0.7, 100e3); if (api.active()) found('snow'); });
      kit.at(a, 4600, kit.end);
    });
  }

  // ---------- she calls him: a tap on the ground ----------
  function come(e) {
    if (!api.free()) return false;
    const b = ui.scene.getBoundingClientRect(), m = M(), x = ((e.clientX - b.left) / b.width) * 100, y = e.clientY - b.top;
    kit.end();
    const a = kit.begin('come'), up = clamp((b.height * 0.8 - y) / (b.height * 0.27), -0.35, 1);
    const f = document.createElement('i');
    f.className = 'here-mark';
    f.style.left = x + '%'; f.style.top = y + 'px';
    ui.fx.appendChild(f);
    setTimeout(() => f.remove(), 900);
    sfx.pop();
    life.lookAt(e.clientX, e.clientY, 2);
    m.count.come = (m.count.come || 0) + 1;
    kit.line(MIND.come, m.count.come < 3 ? 1 : 0.25, 25e3);
    api.tali()?.come(x, up); // Tali comes along
    walk(a, room(x, up), up, () => {
      const k = pick(['sniff', 'look', 'dig', 'glad']);
      if (k === 'sniff') { kit.pose('ok', 1500, 'sniff', 1500); sfx.sniff(); kit.line(MIND.comeSniff, 0.4, 40e3); }
      if (k === 'look') { atHer(4); kit.pose('happy', 2000, 'tilt', 1200); }
      if (k === 'dig') show(SIGN_BY_ID.dig);
      if (k === 'glad') { atHer(3); kit.pose('laugh', 1400, 'hop'); }
      if (m.count.come >= 2) found('call');
      if (k !== 'dig') kit.at(a, 5200, kit.end);
    });
    return true;
  }

  // ---------- the ball: throw it as often as you like ----------
  function ball(brought = true) {
    kit.end();
    const a = kit.begin('ball'), r = () => ui.scene.getBoundingClientRect();
    let n = 0, busy = true, last = Date.now();
    const b = document.createElement('div');
    b.className = 'mind-ball';
    b.innerHTML = api.icon('ball', '🎾');
    const tag = document.createElement('b');
    tag.className = 'ball-n';
    const put = (x, y, s) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})`;
    const rest = () => [r().width * 0.5, r().height * 0.83, 1.5];
    let at = [0, 0, 1];
    const move = (to, ms, arc, spin, then) => {
      const [x0, y0, s0] = at, [x1, y1, s1] = to, mid = [(x0 + x1) / 2, Math.min(y0, y1) - arc, (s0 + s1) / 2];
      const q = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12, k = 1 - t, top = 2 * mid[1] - (y0 + y1) / 2; q.push({ transform: put(x0 + (x1 - x0) * t, k * k * y0 + 2 * k * t * top + t * t * y1, s0 + (s1 - s0) * t) + ` rotate(${spin * t}deg)` }); }
      b.animate(q, { duration: ms, fill: 'forwards', easing: 'linear' });
      at = to;
      kit.at(a, ms, then);
    };
    ui.fx.parentNode.append(b, tag);
    kit.onEnd(a, () => { b.classList.add('gone'); tag.remove(); setTimeout(() => b.remove(), 300); ui.scene.classList.remove('balling'); });
    ui.scene.classList.add('balling');
    const back = (from) => { // whoever has it nudges it back to her
      const h = kit.nose();
      at = from || [h[0], h[1] - 20, 0.9];
      move(rest(), 620, 60 + Math.random() * 50, -260, () => { busy = false; last = Date.now(); b.classList.add('wait'); });
    };
    function throwTo(vx, vy) {
      busy = true;
      b.classList.remove('wait');
      last = Date.now();
      const W = r().width, H = r().height, far = clamp(-vy / 1.6, 0.25, 1), up = clamp(far * 0.7 - 0.1, 0, 0.7), aim = 50 + clamp(vx * 34, -36, 36), ms = 620 + far * 420;
      // with Tali here the right side is his: whoever she throws to catches it
      const his = api.dogHere() && aim > 56, px = his ? clamp(aim, 60, 88) : room(aim, up);
      sfx.whoosh();
      if (far > 0.8) kit.line(MIND.ballFar, 0.4, 40e3);
      if (!his) { kit.go(px, ms * 0.72); depth(a, up); }
      const hy = kit.head()[1] - up * H * 0.12 + (his ? H * 0.04 : 0);
      if (his) api.tali().catch(px, up, ms, () => { if (n % 3 === 0) kit.line(TALI.mine, 0.8, 15e3, 'dog'); else kit.line(TALI.luckyCheers, 0.3, 40e3); });
      move([(px / 100) * W, hy, 0.75], ms, 60 + far * H * 0.28, 400, () => {
        n++;
        if (his) { kit.pose('laugh', 1000, 'clap', 700); sfx.boing(); } else { api.hop(L, far > 0.7 ? 'bigjump' : 'hop', 700); sfx.boing(); kit.pose('laugh', 1200); }
        api.fxAt(at[0], at[1], ['✨'], 3, 'spark');
        tag.textContent = n; tag.classList.remove('pop'); void tag.offsetWidth; tag.classList.add('pop');
        tag.style.left = at[0] + 'px'; tag.style.top = at[1] - 30 + 'px';
        if (n % 5 === 0) api.reward(); else api.boost('fun', 2);
        if (n === 10) { kit.line(MIND.ballTen, 1, 0); found('ball'); api.hearts(...kit.head(), 6); } else if (!his) kit.line(MIND.ballCatch, 0.3, 20e3);
        back(his && at);
      });
    }
    // a flick throws it that way, a tap straight up
    let d = null;
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (busy) return; d = { x: e.clientX, y: e.clientY, t: performance.now() }; try { b.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ } });
    b.addEventListener('pointerup', (e) => {
      if (!d || busy) return;
      e.stopPropagation();
      const dt = Math.max(40, performance.now() - d.t), dx = e.clientX - d.x, dy = e.clientY - d.y, tap = Math.hypot(dx, dy) < 12;
      d = null;
      throwTo(tap ? Math.random() * 0.8 - 0.4 : dx / dt, tap ? -0.9 : Math.min(-0.4, dy / dt));
    });
    b.addEventListener('pointercancel', () => { d = null; });
    (function idle() { kit.at(a, 1000, () => { if (!busy && Date.now() - last > 11e3) { if (n > 3) kit.line(MIND.ballDone, 1, 0); kit.pose('happy', 1200, 'hop'); kit.end(); } else idle(); }); }());
    const start = () => { kit.pose('happy', 2200, 'hop'); atHer(3); back(); kit.line(brought ? MIND.wantPlay : MIND.ballCatch, 0.9, 60e3); };
    if (!brought) { depth(a, 0.15); start(); } else { b.style.opacity = 0; walk(a, room(pick([22, 78])), 0.5, () => { kit.pose('happy', 900, 'dig', 900); sfx.puff(); kit.at(a, 900, () => walk(a, room(50), 0.15, () => { b.style.opacity = ''; start(); })); }); }
  }

  // ---------- choosing ----------
  const done = {}; // wish → when he last had it
  let nextAt = Date.now() + 9000, prev = '';
  const ctx = () => ({ pet: api.S().pet, light: api.light(), winter: api.winter(), air: api.air(), outside: api.outside(), dog: api.dogHere(), bed: api.bedIn(), here: api.active() });
  function tick(now) {
    if (now < nextAt || !api.free() || !api.quiet()) return;
    const c = ctx();
    nextAt = now + (c.here ? 7000 + Math.random() * 7000 : 14000 + Math.random() * 16000);
    let sum = 0;
    const list = Object.entries(WISHES).map(([id, o]) => { const w = id === prev ? 0 : o.w(c) * Math.min(1, (now - (done[id] || 0)) / o.gap) ** 2; sum += w; return [id, w]; });
    let x = Math.random() * sum;
    const id = (list.find(([, w]) => (x -= w) < 0) || ['sign'])[0];
    want(id, c);
  }
  function want(id, c = ctx()) { prev = id; done[id] = Date.now(); WISHES[id].run(c); }

  // ---------- memory ----------
  const part = () => { const h = new Date().getHours(); return h < 12 ? 'morning' : h < 18 ? 'day' : 'evening'; };
  function day() {
    const m = M(), d = api.today();
    if (m.did.d !== d) { if (m.did.d) m.was = m.did; m.did = { d, k: [] }; }
    return m;
  }
  function did(kind, x) {
    const m = day();
    if (!m.did.k.includes(kind)) m.did.k.push(kind);
    m.count[kind] = (m.count[kind] || 0) + 1;
    if (kind === 'feed') return fed(m, x);
    return null;
  }
  // how he likes what he gets: his own words for his favourite (and a page in the book), politeness for the other one
  function fed(m, id) {
    const T = taste();
    m.last = [...m.last, id].slice(-5);
    m.count['f_' + id] = (m.count['f_' + id] || 0) + 1;
    const again = m.last.filter((f) => f === id).length >= 4 && MIND.foodAgain[id];
    if (id === T.love) { const first = found('loveFood'); if (first || Math.random() < 0.4) { setTimeout(() => { if (api.free()) show(SIGN_BY_ID.binky); }, 1500); return MIND.tasteLove; } }
    if (id === T.meh && m.count['f_' + id] >= 2) { const first = found('mehFood'); if (first || Math.random() < 0.35) return MIND.tasteMeh; }
    return again && Math.random() < 0.35 ? again : Math.random() < 0.15 ? MIND.tasteLike : null;
  }
  // a slow stroke: his favourite spot, once she finds it
  function stroked(where) {
    const m = day(), T = taste();
    if (!(where in SPOTS)) return null;
    if (where !== T.spot) return !m.found.loveSpot && Math.random() < 0.25 ? MIND.spotMeh : null;
    m.count.spot = (m.count.spot || 0) + 1;
    if (m.count.spot >= 2 && found('loveSpot')) { api.hearts(...kit.head(), 7); return MIND.spotLove; }
    return Math.random() < 0.3 ? MIND.spotLove : null;
  }
  function tail() { const m = day(); m.count.tail = (m.count.tail || 0) + 1; if (m.count.tail >= 2) found('tail'); }
  // a word about them when she comes: their days together, yesterday, when she usually comes (or null)
  function hello() {
    const m = day(), S = api.S(), n = S.days.length, h = part();
    m.hours[h] = (m.hours[h] || 0) + 1;
    if (MIND.together[n] && m.together !== n) { m.together = n; return MIND.together[n]; }
    const y = new Date(Date.now() - 864e5), was = m.was.d === api.dayKey(y.getTime()) ? m.was.k.filter((k) => MIND.yesterday[k]) : [];
    if (was.length && m.said !== m.did.d) { m.said = m.did.d; return MIND.yesterday[pick(was)]; }
    const all = Object.values(m.hours).reduce((p, q) => p + q, 0);
    return all >= 8 && m.hours[h] / all > 0.55 && Math.random() < 0.3 ? MIND.habit[h] : null;
  }
  function learned(id) { const m = M(), first = !m.signs[id]; m.signs[id] ||= api.today(); if (first) m.fresh = true; return first; }

  // ---------- "What I know about Lucky" ----------
  function book() {
    const m = M(), T = taste(), food = (id) => FOODS.find((f) => f.id === id).name;
    const x = { loveFood: food(T.love), mehFood: food(T.meh), loveSpot: SPOTS[T.spot] };
    return {
      pages: PAGES.map((p) => ({ ...p, known: !!m.found[p.id], text: x[p.id] ? p.text.map((t, i) => t.replace('{x}', x[p.id][i].toLowerCase())) : p.text })),
      signs: SIGNS.map((s) => ({ ...s, known: !!m.signs[s.id] })),
      known: Object.keys(m.found).length + Object.keys(m.signs).length, all: PAGES.length + SIGNS.length, fresh: !!m.fresh,
      seen: () => { m.fresh = false; },
    };
  }

  const askedSign = () => { const m = M(); m.asked = (m.asked || 0) + 1; m.askAt = Date.now(); };
  return { news: () => { M().fresh = true; }, askedSign, tick, want, come, ball, show, did, stroked, tail, hello, learned, book, taste, wait: (ms) => { nextAt = Math.max(nextAt, Date.now() + ms); }, wishes: Object.keys(WISHES) };
}
