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
import { MIND, SIGNS, PAGES, SPOTS, BEDS, TALI } from './mindlines.js';
import { FOODS } from './i18n.js';
import { sfx } from './sound.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SIGN_BY_ID = Object.fromEntries(SIGNS.map((s) => [s.id, s]));

// api: S() the save, hash(text), today(), kit (antics), ui, life, light() → day | dusk | night, winter(), air() what falls,
// outside(), bedIn() minutes to bedtime, dogHere(), free() he may start something, may(rank, o) is it time (pace.js), active() she is here, say(list), reward(),
// ask(sign), food(), brush(), nest(), bed() his nest as a picture, wish() today's wish or null, tali() (null when he isn't here), icon(id, emoji), news() a new page in the book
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
    const love = seed('food', FOODS.length), spots = Object.keys(SPOTS), beds = Object.keys(BEDS);
    let meh = (love + 1 + seed('meh', FOODS.length - 1)) % FOODS.length;
    while (FOODS[meh].id === 'hay' || meh === love) meh = (meh + 1) % FOODS.length; // hay is every rabbit's main food
    return { love: FOODS[love].id, meh: FOODS[meh].id, spot: spots[seed('spot', spots.length)], bed: beds[seed('bed', beds.length)] };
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
  // where he is on the screen, in % (the camera may be turned)
  const here = () => (parseFloat(L.style.left) || (api.dogHere() ? 33 : 50)) + (life.panTo / (ui.scene.clientWidth || 390)) * 100;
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

  // in his quiet life a word comes only when it is time for one (pace.js); what he does says enough
  const word = (...a) => { if (api.may(1)) kit.line(...a); };

  // ---------- wishes ----------
  // w(c): how much he wants it now; gap: how long until he wants it as much again; asks: he shows her something she may
  // answer (the rest is his own quiet life); need: what he really lacks, it doesn't wait for its turn
  const WISHES = {
    bowl: { gap: 150e3, asks: true, need: (c) => c.pet.hunger < 45, w: (c) => (c.pet.hunger < 60 ? 1 + (60 - c.pet.hunger) / 6 : 0), run() {
      const a = kit.begin('bowl'), x = room(here() + (Math.random() < 0.5 ? -16 : 16));
      life.lookAt(null);
      walk(a, x, 0.35, () => {
        kit.pose('ok', 1500, 'sniff', 900); sfx.sniff();
        kit.at(a, 900, () => walk(a, room(50), -0.12, () => {
          const [fx, fy] = kit.feet();
          thing(a, 'bowl', api.icon('feed', '🥣'), 'Food', [fx + 62, fy - 6], () => { answered('bowl'); kit.end(); api.food(); }, 16000);
          sfx.thump(); kit.pose('sad', 2600, 'hop'); atHer(5);
          kit.line(MIND.wantFood, 0.9, 70e3);
          kit.at(a, 5000, () => { kit.pose('ok', 2000, 'nudge', 1500); atHer(4); });
        }));
      });
    } },
    itch: { gap: 170e3, asks: true, need: (c) => c.pet.clean < 40, w: (c) => (c.pet.clean < 60 ? 1 + (60 - c.pet.clean) / 7 : 0), run() {
      const a = kit.begin('itch');
      kit.pose('sad', 2400, 'groom', 1600);
      kit.at(a, 1700, () => {
        kit.hold(a, 'itchy'); kit.line(MIND.wantBrush, 0.9, 70e3); atHer(5);
        const [x, y] = kit.earPt();
        thing(a, 'itch', api.icon('brush', '🪮'), 'Brush', [x - 34, y + 10], () => { answered('itch'); kit.end(); api.brush(); }, 11000);
      });
    } },
    sleepy: { gap: 200e3, asks: true, need: (c) => c.pet.energy < 35, w: (c) => (c.pet.energy < 45 ? 1 + (45 - c.pet.energy) / 6 : c.bed < 45 ? 1.5 : 0), run(c) {
      const a = kit.begin('sleepy');
      kit.pose('tired', 1700, 'stretchUp', 1600); setTimeout(() => sfx.yawn(), 350);
      kit.at(a, 1900, () => {
        kit.pose('sleep', 3200); kit.hold(a, 'sway', 3200); kit.line(MIND.wantNap, 0.9, 80e3);
        if (c.pet.energy < 45) { const [x, y] = kit.feet(); thing(a, 'nap', api.bed(), 'Nest', [x + 98, y - 14], () => { answered('sleepy'); kit.end(); api.nest(); }, 9000); } else kit.at(a, 3400, kit.end);
      });
    } },
    // today's wish: he looks up and thinks of it, and the thought hangs by his head
    dream: { gap: 240e3, asks: true, w: () => (api.wish() ? 2.6 : 0), run() {
      const a = kit.begin('dream'), t = api.wish();
      life.lookAt(innerWidth * 0.8, innerHeight * 0.2, 4); kit.pose('happy', 3000, 'tilt', 1400);
      kit.at(a, 700, () => {
        const [x, y] = kit.head();
        thing(a, 'dreamy', `${t.pic}${t.riddle ? '<b>?</b>' : ''}<i></i><i></i>`, 'Wish', [x + (api.dogHere() ? 74 : 92), y - 26], () => { answered('dream'); kit.end(); t.go(); }, 14000);
        sfx.pop();
      });
    } },
    ball: { gap: 300e3, asks: true, w: (c) => (c.here ? (c.pet.fun < 60 ? 3 : 1.1) : 0), run: () => ball() },
    glass: { gap: 260e3, asks: true, w: (c) => (c.here && !c.dog ? 1.5 : 0), run: () => glass() },
    thingNear: { gap: 50e3, w: () => 2.2, run() {
      const b = ui.scene.getBoundingClientRect(), near = [...ui.bg.querySelectorAll('[data-tap]')].map((el) => { const r = el.getBoundingClientRect(); return { el, x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2 }; })
        .filter((o) => o.x > b.width * 0.06 && o.x < b.width * 0.94 && o.y > b.height * 0.42 && o.y < b.height * 0.97);
      if (!near.length) return sign();
      const o = pick(near), a = kit.begin('near'), px = (o.x / b.width) * 100, up = clamp((kit.feet()[1] - o.y) / (b.height * 0.26), -0.15, 0.9);
      look([o.x, o.y], 4);
      kit.at(a, 450, () => walk(a, room(px < 50 ? px + 17 : px - 17), up, () => {
        look([o.x, o.y], 4); kit.pose('ok', 1700, 'sniff', 1500); sfx.sniff();
        kit.at(a, 1500, () => { if (o.el.getClientRects().length) api.hop(o.el, 'wiggle'); word(/flower|tulip|daisy|clover|rose/i.test(o.el.dataset.tap) ? MIND.flower : MIND.comeSniff, 0.5, 90e3); });
        kit.at(a, 3400, kit.end);
      }));
    } },
    watch: { gap: 45e3, w: () => 1.1, run() {
      const b = ui.scene.getBoundingClientRect(), up = [...ui.bg.querySelectorAll('[data-tap]')].map((el) => { const r = el.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]; }).filter(([x, y]) => x > 0 && x < b.width && y < b.height * 0.42 && y > -40);
      const a = kit.begin('watch'), p = up.length ? pick(up) : [b.width * (0.2 + Math.random() * 0.6), b.height * 0.12];
      look(p, 5); kit.pose('surprised', 900); kit.at(a, 700, () => { kit.pose('happy', 3600, 'stretchUp', 1600); look(p, 4); word(MIND.watch, 0.5, 120e3); });
      kit.at(a, 4300, kit.end);
    } },
    sun: { gap: 170e3, w: (c) => (c.outside && c.light === 'day' && !c.winter ? 1.3 : 0), run() {
      const a = kit.begin('sun');
      walk(a, room(pick([28, 70])), 0.3, () => { kit.pose('happy', 5200); kit.hold(a, 'flop', 2600); sfx.puff(); word(MIND.sun, 0.7, 150e3); kit.at(a, 2700, () => kit.pose('sleep', 2200, 'melt', 2200)); kit.at(a, 5100, kit.end); });
    } },
    snow: { gap: 60e3, w: (c) => (c.air === 'snow' ? 2.6 : 0), run: () => snow() },
    dusk: { gap: 300e3, w: (c) => (c.outside && c.light === 'dusk' ? 3 : 0), run() {
      const a = kit.begin('dusk'), r = ui.scene.getBoundingClientRect();
      walk(a, room(pick([30, 68])), 0.65, () => { look([r.width * 0.5, r.height * 0.2], 9); kit.pose('happy', 8000, 'loaf', 2600); word(MIND.dusk, 0.9, 200e3); kit.at(a, 8200, kit.end); });
    } },
    night: { gap: 300e3, w: (c) => (c.outside && c.light === 'night' ? 1.6 : 0), run() {
      const a = kit.begin('night'), r = ui.scene.getBoundingClientRect();
      look([r.width * 0.4, r.height * 0.08], 6); kit.pose('surprised', 1200, 'stretchUp', 1600);
      kit.at(a, 1600, () => { kit.pose('happy', 3800); look([r.width * 0.7, r.height * 0.1], 5); word(MIND.night, 0.8, 200e3); }); kit.at(a, 5400, kit.end);
    } },
    dog: { gap: 90e3, w: (c) => (c.dog ? 2 : 0), run() {
      const d = api.dogEl(), a = kit.begin('dog');
      if (!d) return kit.end();
      const r = d.getBoundingClientRect(), b = ui.scene.getBoundingClientRect();
      look([r.left - b.left + r.width / 2, r.top - b.top + r.height * 0.4], 5);
      walk(a, 44, 0, () => { kit.pose('happy', 2000, 'nudge', 1500); setTimeout(() => { if (d.isConnected) { api.hop(d, 'hop'); api.hearts(r.left - b.left + r.width * 0.3, r.top - b.top + 10, 2); } }, 700); kit.at(a, 2100, kit.end); });
    } },
    sign: { gap: 40e3, w: () => 2.6, run: () => sign() },
  };

  function sign() {
    const m = M(), c = ctx(), glad = c.pet.fun > 60 && c.pet.hunger > 40;
    const can = SIGNS.filter((s) => s.id !== m.lastSign && (glad || !['binky', 'zoom', 'purr'].includes(s.id)) && !(c.dog && s.id === 'zoom'));
    const s = pick(can);
    m.lastSign = s.id;
    // now and then he asks what it meant: only signals she doesn't know yet, a few a day, when she is here
    const d = api.today();
    if (m.askDay !== d) { m.askDay = d; m.asked = 0; }
    const unknown = !m.signs[s.id];
    const ask = c.here && unknown && m.asked < 4 && Date.now() - (m.askAt || 0) > 200e3 && api.may(2);
    show(s);
    if (ask) setTimeout(() => { if (api.free() && api.quiet()) riddle(s); }, s.ms + 250);
  }
  // a "?" by his head: what did he say? She taps it if she wants to guess
  function riddle(s) {
    const a = kit.begin('riddle'), [x, y] = kit.head();
    M().askAt = Date.now();
    atHer(4); kit.pose('ok', 2000, 'tilt', 1200); sfx.pop();
    thing(a, 'riddle', '?', 'What did he say?', [x + 64, y + 4], () => { kit.end(); api.ask(s); }, 13000);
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
        a.booped = true; answered('glass');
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
      kit.at(a, 2700, () => { kit.pose('laugh', 1500, 'shiver', 700); sfx.sparkle(); word(MIND.snow, 0.7, 100e3); if (api.active()) found('snow'); });
      kit.at(a, 4600, kit.end);
    });
  }

  // ---------- she calls him: a tap on the ground ----------
  function come(e) {
    const b = ui.scene.getBoundingClientRect(), m = M(), x = ((e.clientX - b.left) / b.width) * 100, y = e.clientY - b.top, up = clamp((b.height * 0.8 - y) / (b.height * 0.27), -0.35, 1);
    if (toss) { toss(x, up); return true; } // they are playing ball: there it goes
    if (!api.free()) return false;
    kit.end();
    const a = kit.begin('come');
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
      if (k === 'dig') { const s = SIGN_BY_ID.dig; api.hop(L, s.cls, s.ms); sfx.puff(); [0, 450, 900, 1350].forEach((d) => kit.at(a, d, () => api.fxAt(...kit.feet(), ['💨'], 2, 'spark'))); }
      if (k === 'glad') { atHer(3); kit.pose('laugh', 1400, 'hop'); }
      if (m.count.come >= 2) found('call');
      kit.at(a, 5200, kit.end);
    });
    return true;
  }

  // ---------- the ball: throw it as often as you like ----------
  // It flies where the finger went (a tap: now left, now right; a tap on the ground: there), and what comes of it is not
  // always the same: he jumps for it, or it goes over him, bounces and rolls and he runs after it; Tali catches what
  // comes to his side, and they pass it to each other. She can't lose, the count only goes up.
  const rnd = (a, b) => a + Math.random() * (b - a);
  let toss = null; // while the ball lies there: throw it to (x, up)
  function ball(brought = true) {
    kit.end();
    const a = kit.begin('ball'), r = () => ui.scene.getBoundingClientRect();
    let n = 0, busy = true, last = Date.now(), side = Math.random() < 0.5 ? -1 : 1, lastX = 50, had = '';
    const b = document.createElement('div');
    b.className = 'mind-ball';
    b.innerHTML = api.icon('ball', '🎾');
    const tag = document.createElement('b'), aim = document.createElement('i');
    tag.className = 'ball-n'; aim.className = 'ball-aim';
    const put = (x, y, s) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})`;
    let at = [0, 0, 1];
    const move = (to, ms, arc, spin, then) => {
      const [x0, y0, s0] = at, [x1, y1, s1] = to, mid = [(x0 + x1) / 2, Math.min(y0, y1) - arc, (s0 + s1) / 2];
      const q = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12, k = 1 - t, top = 2 * mid[1] - (y0 + y1) / 2; q.push({ transform: put(x0 + (x1 - x0) * t, k * k * y0 + 2 * k * t * top + t * t * y1, s0 + (s1 - s0) * t) + ` rotate(${spin * t}deg)` }); }
      b.animate(q, { duration: ms, fill: 'forwards', easing: 'linear' });
      at = to;
      kit.at(a, ms, then);
    };
    ui.fx.parentNode.append(b, tag, aim);
    kit.onEnd(a, () => { toss = null; b.classList.add('gone'); tag.remove(); aim.remove(); setTimeout(() => b.remove(), 300); ui.scene.classList.remove('balling'); });
    ui.scene.classList.add('balling');
    // whoever has it nudges it back to her, each time to a little different place
    const back = (from) => {
      const h = kit.nose();
      at = from || [h[0], h[1] - 20, 0.9];
      const x = 50 + clamp((lastX - 50) * 0.35 + rnd(-9, 9), -20, 20);
      move([(r().width * x) / 100, r().height * 0.83, 1.5], 620, rnd(50, 110), x < 50 ? -260 : 260, () => {
        busy = false; last = Date.now(); b.classList.add('wait');
        aim.style.left = at[0] + 'px'; aim.style.top = at[1] + 'px'; aim.classList.add('on'); aim.classList.remove('held'); aim.style.removeProperty('--a');
      });
    };
    const count = () => {
      n++; answered('ball');
      api.fxAt(at[0], at[1], ['✨'], 3, 'spark');
      tag.textContent = n; tag.classList.remove('pop'); void tag.offsetWidth; tag.classList.add('pop');
      tag.style.left = clamp(at[0], 30, r().width - 30) + 'px'; tag.style.top = at[1] - 30 + 'px';
      if (n % 5 === 0) api.reward(); else api.boost('fun', 2);
      if (n === 10) { kit.line(MIND.ballTen, 1, 0); found('ball'); api.hearts(...kit.head(), 6); return true; }
      return false;
    };
    const headY = (up) => kit.head()[1] - up * r().height * 0.12;
    // Tali has it: back to her, or a pass to Lucky
    const talis = (px, up) => {
      had = 'tali';
      kit.pose('laugh', 1000, 'clap', 700); sfx.boing();
      const ten = count();
      if (!ten && Math.random() < 0.3) return kit.at(a, 420, () => { sfx.bonk(); lastX = here(); move([(here() / 100) * r().width, headY(up), 0.75], 620, 70, -300, () => luckys(0.8, true)); });
      if (!ten) { if (n % 3 === 0) kit.line(TALI.mine, 0.8, 15e3, 'dog'); else kit.line(TALI.luckyCheers, 0.3, 40e3); }
      back(at);
    };
    // Lucky has it: back to her, or a pass to Tali
    const luckys = (far, passed = false) => {
      had = 'lucky';
      api.hop(L, far > 0.7 ? 'bigjump' : 'hop', 700); sfx.boing(); kit.pose('laugh', 1200);
      const ten = count();
      if (!ten && !passed && api.dogHere() && Math.random() < 0.3) return kit.at(a, 420, () => { const px = rnd(62, 86); sfx.bonk(); fly(px, rnd(0.05, 0.4), 700, true); });
      if (!ten) kit.line(MIND.ballCatch, 0.3, 20e3);
      back();
    };
    // over him: it bounces, rolls on, and he runs after it
    const chase = (px, up) => {
      const W = r().width, dir = px < here() ? -1 : 1, x1 = clamp(px + dir * 8, 12, api.dogHere() ? 52 : 88), x2 = clamp(x1 + dir * rnd(10, 18), 8, api.dogHere() ? 56 : 92), y = kit.feet()[1] - up * r().height * 0.13;
      api.hop(L, 'bigjump', 700); kit.pose('surprised', 700);
      move([(x1 / 100) * W, y, 0.8], 260, 6, 200 * dir, () => {
        sfx.boing();
        kit.go(room(x2 - dir * 9, up), 900); kit.line(MIND.ballRoll, 0.35, 30e3);
        move([((x1 * 0.5 + x2 * 0.5) / 100) * W, y, 0.76], 420, 34, 260 * dir, () => { sfx.pop(); move([(x2 / 100) * W, y, 0.74], 480, 0, 300 * dir, () => { lastX = x2; luckys(0.4); }); });
      });
    };
    function fly(px, up, ms, his, far = 0.6) {
      if (his && !api.tali()) his = false; // he has just gone home
      const H = r().height, over = !his && far > 0.5 && n > 1 && Math.random() < 0.24;
      lastX = px;
      if (his) api.tali().catch(px, up, ms, () => {}); else { kit.go(over ? room(px * 0.8 + here() * 0.2, up) : px, ms * 0.8); depth(a, up); }
      move([(px / 100) * r().width, headY(up) + (his ? H * 0.04 : over ? -H * 0.05 : 0), 0.75], ms, 60 + far * H * 0.28, px < 50 ? -400 : 400, () => (his ? talis(px, up) : over ? chase(px, up) : luckys(far)));
    }
    // aim: where to, in % of the width; far: how hard (0..1)
    function throwTo(aim0, far, up = clamp(far * 0.8 - 0.1, 0, 0.7)) {
      if (busy) return;
      busy = true;
      b.classList.remove('wait'); aim.classList.remove('on');
      last = Date.now();
      // with Tali here the right side is his; in the middle they take turns
      const his = api.dogHere() && (Math.abs(aim0 - 50) < 8 ? had !== 'tali' : aim0 > 50);
      sfx.whoosh();
      if (far > 0.8) kit.line(MIND.ballFar, 0.4, 40e3);
      fly(his ? clamp(aim0, 60, 88) : room(aim0, up), up, 620 + far * 420, his, far);
    }
    toss = (x, up) => { if (!busy) throwTo(x, clamp(0.35 + up * 0.6, 0.3, 1), clamp(up, 0, 0.7)); };
    // the ball goes a little way with her finger and the arrow shows where it will fly; let go and it is off
    let d = null;
    const lean = (dx, dy) => clamp(dx / Math.max(40, -dy), -1.1, 1.1);
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (busy) return; d = { x: e.clientX, y: e.clientY, tr: [{ x: e.clientX, y: e.clientY, t: performance.now() }] }; last = Date.now(); try { b.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ } });
    b.addEventListener('pointermove', (e) => {
      if (!d || busy) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.tr.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (d.tr.length > 40) d.tr.shift();
      if (Math.hypot(dx, dy) < 12) return;
      last = Date.now();
      aim.classList.add('held'); aim.style.setProperty('--a', (Math.atan(lean(dx, dy)) * 57.3).toFixed(1) + 'deg');
    });
    b.addEventListener('pointerup', (e) => {
      if (!d || busy) return;
      e.stopPropagation();
      const now = performance.now(), dx = e.clientX - d.x, dy = e.clientY - d.y, s = d.tr.filter((q) => now - q.t > 80).pop() || d.tr[0], v = Math.hypot(e.clientX - s.x, e.clientY - s.y) / Math.max(16, now - s.t);
      d = null;
      if (Math.hypot(dx, dy) < 12) { side = -side; return throwTo(50 + side * rnd(12, 34), rnd(0.5, 0.9)); }
      throwTo(clamp(50 + lean(dx, dy) * 52, 8, 92), clamp(0.15 + v / 2, 0.25, 1));
    });
    b.addEventListener('pointercancel', () => { d = null; aim.classList.remove('held'); });
    (function idle() { kit.at(a, 1000, () => { if (!busy && !d && Date.now() - last > 11e3) { if (n > 3) kit.line(MIND.ballDone, 1, 0); kit.pose('happy', 1200, 'hop'); kit.end(); } else idle(); }); }());
    const start = () => { kit.pose('happy', 2200, 'hop'); atHer(3); back(); kit.line(brought ? MIND.wantPlay : MIND.ballCatch, 0.9, 60e3); };
    if (!brought) { depth(a, 0.15); start(); } else { b.style.opacity = 0; walk(a, room(pick([22, 78])), 0.5, () => { kit.pose('happy', 900, 'dig', 900); sfx.puff(); kit.at(a, 900, () => walk(a, room(50), 0.15, () => { b.style.opacity = ''; start(); })); }); }
  }

  // ---------- choosing ----------
  const done = {}; // wish → when he last had it
  const passed = {}; // wish → how many times she let it pass
  let nextAt = Date.now() + 6000, quietAt = 0, prev = '';
  const ctx = () => ({ pet: api.S().pet, light: api.light(), winter: api.winter(), air: api.air(), outside: api.outside(), dog: api.dogHere(), bed: api.bedIn(), here: api.active() });
  function tick(now) {
    if (now < nextAt || !api.free() || !api.quiet()) return;
    const c = ctx();
    // how much he wants each now; what she let pass he asks for less and less often
    const list = Object.entries(WISHES).map(([id, o]) => [id, id === prev ? 0 : o.w(c) * Math.min(1, (now - (done[id] || 0)) / (o.gap * (1 + (passed[id] || 0) * 1.5))) ** 2, o]);
    const choose = (l) => { let x = Math.random() * l.reduce((p, [, w]) => p + w, 0); return l.find(([, w]) => w > 0 && (x -= w) < 0)?.[0]; };
    const needs = list.filter(([, w, o]) => w > 0.4 && o.need?.(c)), asks = list.filter(([, w, o]) => w > 0.4 && o.asks);
    const id = (needs.length && api.may(2, { need: true }) && choose(needs)) || (asks.length && c.here && api.may(2) && choose(asks)) || (now > quietAt && api.may(0) && choose(list.filter(([, , o]) => !o.asks)));
    if (!id) return;
    // between his own little doings he just sits, breathes and looks about
    quietAt = now + (c.here ? 11000 + Math.random() * 9000 : 18000 + Math.random() * 18000);
    nextAt = now + 4000;
    want(id, c);
  }
  function want(id, c = ctx()) { prev = id; done[id] = Date.now(); if (WISHES[id].asks) passed[id] = (passed[id] || 0) + 1; WISHES[id].run(c); }
  const answered = (id) => { passed[id] = 0; };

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
    const x = { loveFood: food(T.love), mehFood: food(T.meh), loveSpot: SPOTS[T.spot], loveBed: BEDS[T.bed] };
    return {
      pages: PAGES.map((p) => ({ ...p, known: !!m.found[p.id], text: x[p.id] ? p.text.map((t, i) => t.replace('{x}', x[p.id][i].toLowerCase())) : p.text })),
      signs: SIGNS.map((s) => ({ ...s, known: !!m.signs[s.id] })),
      known: Object.keys(m.found).length + Object.keys(m.signs).length, all: PAGES.length + SIGNS.length, fresh: !!m.fresh,
      seen: () => { m.fresh = false; },
    };
  }

  const askedSign = () => { const m = M(); m.asked = (m.asked || 0) + 1; m.askAt = Date.now(); };
  return { news: () => { M().fresh = true; }, foundBed: () => found('loveBed'), askedSign, tick, want, come, ball, show, riddle: (id) => riddle(SIGN_BY_ID[id]), did, stroked, tail, hello, learned, book, taste, wait: (ms) => { nextAt = Math.max(nextAt, Date.now() + ms); }, wishes: Object.keys(WISHES) };
}
