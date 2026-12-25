// Little stories of a day with a rabbit. Once or twice a day something happens to Lucky by himself: a burr in his fur,
// wet paws, a lost toy somewhere in the wide world, a butterfly on his nose, a storm. Each is solved with a gesture of its
// own (rub, pull slowly, look around, keep still, stroke), nothing can go wrong, and it is written into the book about
// him the first time. If she doesn't join in, it ends by itself and comes another day.
//   const stories = createStories(api);  stories.tick(now)  stories.start(id)
import { STORIES, GREENS, NOT_FOR_BUNNIES, NO_SHAKE } from './mindlines.js';
import { sfx } from './sound.js';
import { enrich } from './icons.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);
const PER_DAY = 4, GAP = 12 * 60e3, FIRST = 60e3, WAIT = 32e3;

// api: S(), T0() today's record, ui, kit (antics), life, hop, fxAt, hearts, point(fx, fy) on Lucky, xy(e) in the scene,
// free(), quiet(), may({ id }) it is this event's turn (pace.js), active(), playedMs(), wide(), outside(), light(), winter(), air(), dogHere(), icon(id, emoji), say(list),
// boost(stat, n), done(id) the reward and the book, L(pair), row(html, fn) the bar as a tray, bar() the usual bar back
export function createStories(api) {
  const { ui, kit, life } = api, L = ui.lucky, root = () => ui.fx.parentNode;
  let running = null;
  const say = (id, k = 'start') => api.say(STORIES[id][k]);
  const seen = () => (api.S().moments ||= {});

  // ---------- tools ----------
  // a thing in the scene (removed when the story ends, however it ends)
  function thing(a, cls, html, x, y, tag = 'div', where = root()) {
    const b = document.createElement(tag);
    b.className = 'st-thing ' + cls;
    b.innerHTML = html;
    enrich(b);
    b.style.left = typeof x === 'string' ? x : x + 'px';
    b.style.top = y + 'px';
    where.appendChild(b);
    kit.onEnd(a, () => { b.classList.add('gone'); setTimeout(() => b.remove(), 300); });
    return b;
  }
  // a clear sheet over the scene that feels the finger: move(x, y, speed px/ms, e), down, up
  function pad(a, on) {
    const p = document.createElement('div');
    p.className = 'st-pad';
    let last = null;
    const pt = (e) => { const [x, y] = api.xy(e); return { x, y, t: performance.now(), e }; };
    p.addEventListener('pointerdown', (e) => { e.stopPropagation(); life.lookAt(e.clientX, e.clientY); last = pt(e); touched(a); on.down?.(last.x, last.y, e); });
    p.addEventListener('pointermove', (e) => { if (!last) return; life.lookAt(e.clientX, e.clientY); const n = pt(e), dt = Math.max(1, n.t - last.t), d = Math.hypot(n.x - last.x, n.y - last.y); if (d < 2) return; const v = d / dt; last = n; touched(a); on.move?.(n.x, n.y, v, d); });
    const up = (e) => { if (!last) return; last = null; on.up?.(e); };
    p.addEventListener('pointerup', up); p.addEventListener('pointercancel', up);
    root().appendChild(p);
    kit.onEnd(a, () => p.remove());
    return p;
  }
  // a hand shows the gesture until she makes it herself
  function hand(a, pts, ms = 1500) {
    const h = thing(a, 'st-hand', '👆', 0, 0);
    h.animate(pts.map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), { duration: ms, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    a.hand = h;
  }
  // (a story she let pass comes another day: it counts for the day from her first touch)
  const touched = (a) => { if (!a.mine) { a.mine = true; const T0 = api.T0(); T0.stories = (T0.stories || 0) + 1; } a.at = Date.now(); a.hand?.remove(); a.hand = null; };
  function open(id) {
    kit.end();
    const a = kit.begin('story');
    a.at = Date.now(); a.story = id; running = id;
    kit.onEnd(a, () => { running = null; ui.scene.classList.remove('story'); life.home(); });
    ui.scene.classList.add('story');
    // she isn't here or doesn't want to: it ends quietly, and another day is a new chance
    (function watch() { kit.at(a, 1500, () => { if (Date.now() - a.at > WAIT) { a.left = true; kit.end(); } else watch(); }); }());
    say(id);
    return a;
  }
  // the happy end
  // how he is glad: each story has its own way
  const GLAD = { towel: ['happy', 'shakeOff', 1200], burr: ['laugh', 'pirouette', 800], lost: ['hearts', 'hug', 1800], butterfly: ['shy', 'sway', 2200], salad: ['happy', 'loaf', 2400], storm: ['hearts', 'melt', 2200], castle: ['cheeky', 'starjump', 800], treat: ['laugh', 'bigjump', 1100], dig: ['stars', 'binky', 1200] };
  function close(a, id, ms = 3200, after) {
    a.at = Date.now() + 60e3;
    kit.at(a, 250, () => { sfx.happy(); const [f, cls, cms] = GLAD[id]; kit.pose(f, Math.max(1800, cms), cls, cms); api.hearts(...kit.head(), 7); say(id, 'end'); api.done(id, !seen()[id]); after?.(); });
    kit.at(a, ms, kit.end);
  }
  const px = (p, w = ui.scene.clientWidth) => (p / 100) * w;
  const ground = (k = 0.9) => ui.scene.clientHeight * k;

  // ---------- the stories ----------
  const RUN = {
    // wet paws: rub them dry with a towel
    towel() {
      const a = open('towel');
      kit.pose('sad', 2600, 'shiver', 900); sfx.shake?.();
      const spots = [[0.4, 0.68], [0.6, 0.68], [0.29, 0.92], [0.71, 0.92]].map(([fx, fy]) => { const [x, y] = api.point(fx, fy); return { x, y, left: 5, el: thing(a, 'st-drop', '💧', x, y) }; });
      const t = thing(a, 'st-towel', api.icon('towel', '<i class="towel"></i>'), px(84), ground(0.9));
      hand(a, [[spots[2].x - 20, spots[2].y], [spots[3].x, spots[3].y]], 1300);
      pad(a, { move(x, y) {
        t.style.left = x + 'px'; t.style.top = y + 'px';
        if (Math.random() < 0.12) sfx.puff();
        for (const s of spots) if (s.left > 0 && Math.hypot(s.x - x, s.y - y) < 44) { s.left -= 0.34; s.el.style.opacity = clamp(s.left / 5, 0, 1); if (s.left <= 0) { s.el.remove(); sfx.pop(); api.fxAt(s.x, s.y, ['✨'], 3, 'spark'); kit.pose('happy', 1200); } }
        if (!a.ok && spots.every((s) => s.left <= 0)) { a.ok = true; t.classList.add('gone'); api.boost('clean', 4); close(a, 'towel'); }
      } });
    },
    // burrs: pull them off, slowly
    burr() {
      const a = open('burr');
      kit.pose('sad', 3000, 'groom', 1500);
      const list = shuffle([[0.17, 0.62], [0.84, 0.58], [0.5, 0.1]]).slice(0, 2).map(([fx, fy]) => { const [x, y] = api.point(fx, fy); return { x, y, x0: x, y0: y, el: thing(a, 'st-burr', api.icon('burr', '<i class="burr"></i>'), x, y) }; });
      hand(a, [[list[0].x + 8, list[0].y + 8], [list[0].x + (list[0].x < px(50) ? -80 : 80), list[0].y - 10]], 1900);
      let b = null, gx = 0, gy = 0;
      const back = (o) => { o.x = o.x0; o.y = o.y0; o.el.style.transition = 'left .3s, top .3s'; o.el.style.left = o.x + 'px'; o.el.style.top = o.y + 'px'; };
      pad(a, {
        down(x, y) { b = list.find((o) => !o.off && Math.hypot(o.x - x, o.y - y) < 46) || null; if (b) { gx = b.x - x; gy = b.y - y; b.el.style.transition = 'none'; } },
        move(x, y, v) {
          if (!b) return;
          b.fast = (b.fast || 0) * 0.7 + v * 0.3;
          if (b.fast > 1.15 && Math.hypot(x + gx - b.x0, y + gy - b.y0) > 16) { back(b); b.fast = 0; b = null; sfx.note(196); kit.pose('surprised', 1200, 'startle', 700); if (Date.now() - (a.said || 0) > 5000) { a.said = Date.now(); say('burr', 'fast'); } return; }
          b.x = x + gx; b.y = y + gy; b.el.style.left = b.x + 'px'; b.el.style.top = b.y + 'px';
          if (Math.hypot(b.x - b.x0, b.y - b.y0) > 74) { b.off = true; b.el.classList.add('gone'); sfx.pop(); api.fxAt(b.x, b.y, ['✨', '🍃'], 4, 'spark'); kit.pose('happy', 1600, 'hop'); b = null; if (list.every((o) => o.off)) { api.boost('clean', 4); close(a, 'burr'); } }
        },
        up() { if (b) { back(b); b = null; } },
      });
    },
    // the lost toy: it lies somewhere in the wide picture, she turns the camera to look for it
    lost() {
      const a = open('lost'), left = Math.random() < 0.5, x = left ? -20 - Math.random() * 18 : 120 + Math.random() * 18, e = pick(['🧸', '🪁', '🧦', '🥁', '🎾']);
      kit.pose('surprised', 2200, 'look', 1500);
      const t = thing(a, 'st-toy', e, x + '%', ground(0.72 + Math.random() * 0.14), 'button', ui.cam); // in the picture itself: it moves with the camera
      life.lookAt(left ? 0 : innerWidth, innerHeight * 0.7, 3);
      const w = ui.scene.clientWidth, y = ground(0.66);
      hand(a, left ? [[w * 0.3, y], [w * 0.7, y]] : [[w * 0.7, y], [w * 0.3, y]], 1400);
      a.keep = setInterval(() => { // she turned the camera: the hand goes; near it he says "warm!"
        if (Math.abs(life.panX) > 40) touched(a);
        const r = t.getBoundingClientRect();
        if (!a.warm && r.left > -30 && r.right < innerWidth + 30) { a.warm = true; say('lost', 'near'); }
        if (Math.abs(life.panX) > 40) life.pan(0, true);
      }, 250);
      kit.onEnd(a, () => clearInterval(a.keep));
      t.onclick = (ev) => {
        ev.stopPropagation(); if (a.ok) return; a.ok = true; touched(a);
        sfx.sparkle(); clearInterval(a.keep);
        const r = t.getBoundingClientRect(), s = ui.scene.getBoundingClientRect(); t.classList.add('gone');
        kit.fly(e, [r.left - s.left + r.width / 2, r.top - s.top + r.height / 2], kit.paw(), 900, { arc: 120, spin: 360, size: 40, stay: 2600 });
        life.home(); kit.at(a, 800, () => close(a, 'lost'));
      };
    },
    // a butterfly on his nose: the hard thing is to do nothing
    butterfly() {
      const a = open('butterfly'), n = kit.nose(), b = thing(a, 'st-fly', '🦋', n[0] - 140, n[1] - 220);
      const ring = thing(a, 'st-ring', '<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26"/><circle class="go" cx="30" cy="30" r="26" pathLength="100"/></svg>', n[0], n[1] - 8);
      const to = (x, y, ms) => { b.style.transition = `left ${ms}ms ease-in-out, top ${ms}ms ease-in-out`; b.style.left = x + 'px'; b.style.top = y + 'px'; };
      let still = 0, sits = false, tries = 0;
      const from = Date.now();
      const land = () => { to(n[0] + 2, n[1] - 14, 1600); kit.at(a, 1650, () => { sits = true; still = 0; ring.classList.add('on'); kit.pose('surprised', 9000); L.classList.add('frozen'); a.cls.add('frozen'); life.lookAt(innerWidth / 2, innerHeight * 0.75, 6); }); };
      kit.at(a, 700, land);
      pad(a, { down() {
        if (!sits || a.ok) return;
        sits = false; ring.classList.remove('on'); sfx.whoosh(); L.classList.remove('frozen');
        to(n[0] + (Math.random() < 0.5 ? -150 : 150), n[1] - 230, 800); kit.pose('sad', 1500);
        if (Date.now() - from > 70e3) { a.ok = true; say('butterfly', 'gone'); to(px(114), n[1] - 260, 1600); kit.at(a, 3600, kit.end); return; } // it is tired too
        if (tries++ % 2 === 0) say('butterfly', 'away');
        kit.at(a, 2600, land);
      } });
      (function wait() { kit.at(a, 100, () => {
        if (sits) { a.at = Date.now(); still += 100; ring.querySelector('.go').style.strokeDasharray = `${Math.min(100, still / 55)} 100`; }
        if (a.ok) return;
        if (still < (tries > 3 ? 3200 : 5500)) return wait();
        a.ok = true; ring.classList.remove('on'); L.classList.remove('frozen'); sfx.magic(); a.at = Date.now(); to(n[0] + 90, n[1] - 40, 900); kit.at(a, 950, () => { to(px(114), n[1] - 90, 1500); close(a, 'butterfly', 3800); }); // it goes first, then he tells
      }); }());
    },
    // the salad: three things a rabbit may eat out of six
    salad() {
      const a = open('salad'), good = shuffle(GREENS).slice(0, 3), bad = shuffle(NOT_FOR_BUNNIES).slice(0, 3), all = shuffle([...good, ...bad]);
      const f = kit.feet(), bowl = thing(a, 'st-bowl', '<i class="bowl0"></i>', f[0], f[1] - 4);
      let n = 0;
      kit.pose('happy', 2600, 'hop');
      api.row(all.map(([e, name], i) => `<button class="act" data-id="${i}"><span class="a-ico">${e}</span><span class="a-name">${api.L(name)}</span></button>`).join(''), (id, btn) => {
        const it = all[id]; touched(a);
        if (a.ok || btn.disabled) return;
        if (it.length === 3) { btn.disabled = true; sfx.note(196); kit.pose('surprised', 1600, 'shakeNo', 800); api.say(Math.random() < 0.8 ? [it[2]] : NO_SHAKE); return; }
        btn.disabled = true; btn.classList.add('used'); n++;
        kit.fly(it[0], [f[0], ui.scene.clientHeight], [f[0] + (n - 2) * 13, f[1] - 26], 520, { arc: 90, spin: 200, size: 28, stay: 60e3, cls: 'st-leaf' });
        sfx.pop(); kit.pose('happy', 1200, 'hop');
        if (n === 3) { a.ok = true; kit.at(a, 560, () => { bowl.innerHTML = api.icon('feed', '🥣'); ui.fx.querySelectorAll('.st-leaf').forEach((x) => x.remove()); }); kit.at(a, 900, () => { kit.pose('eat', 2200); sfx.crunch(); kit.at(a, 700, () => sfx.yum()); api.boost('hunger', 14); kit.at(a, 1900, () => { bowl.classList.add('gone'); close(a, 'salad'); }); }); }
      });
      kit.onEnd(a, () => { ui.fx.querySelectorAll('.st-leaf').forEach((x) => x.remove()); api.bar(); });
    },
    // something under the ground: rub the earth away together
    dig() {
      const a = open('dig'), f = kit.feet(), x = f[0] + (f[0] < px(50) ? 74 : -74), y = f[1] - 6, find = pick(['🥕', '🪙', '🐚', '🗝️', '💎', '🦴', '🧦', '🏺']);
      const h = thing(a, 'st-hole', `<i class="soil"></i><b>${find}</b>`, x, y);
      let k = 0;
      kit.pose('happy', 1800, 'dig', 1800);
      hand(a, [[x - 34, y], [x + 34, y + 6]], 700);
      const digs = setInterval(() => { if (!a.ok && k > 0 && k < 1) { api.hop(L, 'dig', 1800); } }, 2100);
      kit.onEnd(a, () => clearInterval(digs));
      pad(a, { move(mx, my, v, d) {
        if (a.ok || Math.hypot(mx - x, my - y) > 80) return;
        k = Math.min(1, k + d / 1500); h.style.setProperty('--k', k);
        if (Math.random() < 0.25) { api.fxAt(mx, my, ['🟤', '💨'], 1, 'spark'); if (Math.random() < 0.4) sfx.puff(); }
        if (k >= 1) { a.ok = true; h.classList.add('found'); sfx.sparkle(); api.found(find); kit.pose('stars', 1800); kit.at(a, 700, () => close(a, 'dig')); }
      } });
    },
    // a storm: he is calm again when she strokes him slowly
    storm() {
      const a = open('storm'), s = thing(a, 'st-storm', '', 0, 0), m = thing(a, 'st-calm', '<i></i>', px(50), kit.head()[1] - 34);
      let k = 0;
      const boom = () => { s.classList.add('flash'); sfx.thunder ? sfx.thunder() : sfx.rumble(); kit.pose('surprised', 1500, 'startle', 700); setTimeout(() => s.classList.remove('flash'), 700); };
      boom(); kit.at(a, 5200, () => { if (!a.ok) boom(); });
      kit.hold(a, 'scaredy');
      const p1 = api.point(0.35, 0.3), p2 = api.point(0.65, 0.75); hand(a, [p1, p2], 2100);
      life.zoom(1.13, 6); kit.onEnd(a, () => life.zoom(1, 0));
      pad(a, { move(x, y, v, d) {
        if (a.ok) return;
        const r = L.getBoundingClientRect(), b = ui.scene.getBoundingClientRect();
        if (x < r.left - b.left || x > r.right - b.left || y < r.top - b.top || y > r.bottom - b.top) return;
        if (v < 0.75) { k = Math.min(1, k + d / 1700); if (Math.random() < 0.05) api.hearts(x, y - 16, 1); if (Math.random() < 0.04) sfx.purr(); if (k > 0.35) L.classList.remove('scaredy'); if (Date.now() - (a.f || 0) > 1600) { a.f = Date.now(); kit.pose(k > 0.5 ? 'shy' : 'sad', 1700); } }
        m.style.setProperty('--k', k);
        if (k >= 1) { a.ok = true; s.classList.add('gone'); close(a, 'storm'); }
      } });
    },
    // a castle of boxes: build it, then find him in its windows
    castle() {
      const a = open('castle'), w = Math.min(290, px(74)), x = px(50), y = ground(0.88), c = thing(a, 'st-castle', '', x, y);
      c.style.setProperty('--cw', w + 'px');
      let n = 0;
      const box = thing(a, 'st-box', api.icon('box', '📦'), px(16), ground(0.9), 'button');
      hand(a, [[px(16) + 6, ground(0.9) + 26], [px(16) + 6, ground(0.9) + 12]], 500);
      kit.go(76, 500);
      const peek = () => {
        let left = 5, win = -1;
        const show = () => { if (a.ok) return; let i; do { i = Math.floor(Math.random() * 3); } while (i === win); win = i; c.querySelectorAll('.w').forEach((q, j) => { q.innerHTML = j === i ? `<span>${api.face(pick(['cheeky', 'laugh', 'wink', 'surprised']))}</span>` : ''; }); sfx.pop(); };
        c.onpointerdown = (e) => { const q = e.target.closest('.w'); touched(a); e.stopPropagation(); if (!q || !q.firstChild || a.ok) return; sfx.boing(); api.fxAt(...api.xy(e), ['✨', '💗'], 3, 'spark'); if (!--left) { a.ok = true; q.innerHTML = ''; L.style.opacity = ''; c.classList.add('drop'); return close(a, 'castle'); } q.innerHTML = ''; kit.at(a, 350, show); };
        show();
      };
      box.onclick = (e) => {
        e.stopPropagation(); touched(a); if (n > 2) return; n++; sfx.bonk(); c.dataset.n = n;
        c.insertAdjacentHTML('beforeend', ['<div class="cs base"><b class="w"></b><b class="w"></b></div>', '<div class="cs mid"><b class="w"></b></div>', '<div class="cs top"><i></i><i></i><i></i></div>'][n - 1]);
        api.fxAt(x, y - 40 * n, ['💨'], 3, 'spark'); kit.pose('happy', 1000, 'hop');
        if (n === 3) { box.classList.add('gone'); kit.at(a, 800, () => { kit.go(50, 500); kit.at(a, 550, () => { L.style.opacity = 0; kit.onEnd(a, () => { L.style.opacity = ''; }); say('castle', 'hide'); peek(); }); }); }
      };
    },
    // she hides a treat, his nose finds it
    treat() {
      const a = open('treat'), xs = [20, 50, 80], y = ground(0.88), e = pick(['🍓', '🍎', '🥕']);
      kit.at(a, 60, () => { L.style.setProperty('--far', 0.42); }); kit.onEnd(a, () => L.style.removeProperty('--far'));
      const pots = xs.map((x, i) => { const p = thing(a, 'st-pot', api.icon('pot', '<i class="pot"></i>'), px(x), y, 'button'); p.style.animationDelay = i * 0.12 + 's'; return p; });
      const t = thing(a, 'st-bait', e, px(50), ground(0.77));
      hand(a, [[px(20) + 6, y + 30], [px(20) + 6, y + 14]], 500);
      pots.forEach((p, i) => { p.onclick = (ev) => {
        ev.stopPropagation(); if (a.ok) return; a.ok = true; touched(a); a.at = Date.now() + 40e3;
        sfx.pop(); t.style.left = px(xs[i]) + 'px'; t.style.top = y - 4 + 'px'; p.classList.add('lift'); kit.pose('sleep', 1600);
        kit.at(a, 700, () => { t.style.opacity = 0; p.classList.remove('lift'); });
        const route = shuffle([0, 1, 2].filter((k) => k !== i)).slice(0, 1 + Math.floor(Math.random() * 2)); route.push(i);
        kit.at(a, 1500, () => { say('treat', 'sniff'); L.style.setProperty('--far', 0.2); });
        route.forEach((k, j) => kit.at(a, 2100 + j * 1900, () => { kit.go(clamp(xs[k], 26, 74), 600); kit.at(a, 650, () => { kit.pose('ok', 1100, 'sniff', 1000); sfx.sniff(); api.hop(pots[k], 'wiggle'); if (k !== i) kit.at(a, 700, () => api.hop(L, 'shakeNo', 700)); }); }));
        kit.at(a, 2100 + route.length * 1900, () => { p.classList.add('lift'); t.style.opacity = ''; sfx.sparkle(); kit.at(a, 700, () => { t.classList.add('gone'); kit.pose('eat', 1700); sfx.crunch(); api.boost('hunger', 5); kit.at(a, 900, () => close(a, 'treat')); }); });
      }; });
    },
  };

  // which fits now: the weather, the hour, the place
  const FITS = {
    towel: (c) => c.air === 'snow' || c.wet, lost: (c) => c.wide, butterfly: (c) => c.outside && !c.winter && c.light === 'day', storm: (c) => c.outside && !c.winter,
    burr: (c) => c.outside && !c.winter, dig: (c) => c.outside, salad: () => true, castle: () => true, treat: () => true,
  };
  let last = 0;
  const ctx = () => ({ air: api.air(), wide: api.wide(), outside: api.outside(), winter: api.winter(), light: api.light(), wet: /pond|beach|winter|irish|jungle/i.test(api.place()) });
  function choose() {
    const c = ctx(), S = api.S(), can = Object.keys(RUN).filter((k) => (FITS[k] ? FITS[k](c) : true)), old = S.storiesLast || [];
    const fresh = can.filter((k) => !old.includes(k)); // not the ones of the last days
    const news = fresh.filter((k) => !seen()[k]);
    return pick(news.length ? news : fresh.length ? fresh : can);
  }
  function tick(now) {
    const T0 = api.T0();
    if ((T0.stories || 0) >= PER_DAY || (T0.storyTries || 0) > PER_DAY || now - last < GAP || api.dogHere() || !api.active() || api.playedMs() < FIRST || !api.free() || !api.quiet() || !api.may({ id: 'story' })) return;
    start(choose());
  }
  function start(id) {
    last = Date.now();
    const T0 = api.T0(), S = api.S();
    T0.storyTries = (T0.storyTries || 0) + 1;
    S.storiesLast = [...(S.storiesLast || []).filter((k) => k !== id), id].slice(-5);
    RUN[id]();
  }
  return { tick, start, running: () => running, ids: Object.keys(RUN), list: () => Object.entries(STORIES).map(([id, s]) => ({ id, e: s.e, name: s.name, at: seen()[id] || null })) };
}
