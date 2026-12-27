// Cake Tower in a browser: it starts, is played by a finger to its end card, two total misses end it, Tali catches in more
// than one way, the season's layer is in it, leaving keeps the points and her tallest tower, a pause holds everything,
// and on small phones all of it is on the screen; on Hard every fourth layer is a special one and a hook falls asleep, only at
// the ends of its swing; the hand that taps is there till her first layer has landed.
//   node tower.mjs [rules hard hand play leave pause small season]   PICS=1 pictures, BROWSER=webkit
import { newTower, step, drop, NAP, WAKE } from '../../js/tower.js';
import { few, phone, setup, sleep, shot, tapAt, report } from './lib.mjs';
const R = report('tower'), PICS = process.env.PICS;
const G = (p, fn, arg) => p.evaluate(fn, arg);
async function start(p, { level = 'normal', js = '', turbo = 1 } = {}) {
  await setup(p, { level: 40, js: `S.pet.energy = 100; S.games.best = {}; S.games.at = {}; ${js}` });
  await G(p, () => window.game.game('tower')); await sleep(500);
  await G(p, (l) => document.querySelector(`.g-level[data-l="${l}"]`).click(), level); await sleep(80);
  await G(p, () => document.querySelector('.g-start').click());
  await p.waitForFunction(() => window.game.arcade?.()?.kind === 'tower', null, { timeout: 9000 });
  await G(p, (t) => { window.game.arcade().A.turbo = t; }, turbo);
}
// she taps as the layer goes over the tower; off: how far from the middle, till n layers, then twice beside it
const bot = (p, { off = 5, till = 99 } = {}) => G(p, ([m, n]) => {
  let was = 0; const tap = () => document.querySelector('canvas.arcade')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 3, clientX: innerWidth * 0.5, clientY: innerHeight * 0.7 })), up = () => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 3 }));
  (function f() {
    const a = window.game.arcade?.(); if (!a || a.kind !== 'tower' || a.end || !document.querySelector('canvas.arcade')) return;
    const h = a.T.hang;
    if (h && h.in >= 1 && window.__hold !== h.kind) {
      if (h.at === undefined) { h.at = (Math.random() < 0.5 ? -1 : 1) * m * Math.random(); was = 0; }
      if (a.T.n >= n) { a.T.top.w = Math.min(a.T.top.w, 40); h.w = Math.min(h.w, 40); if (Math.abs(h.x - a.T.top.x) > 60) { tap(); up(); } } else { const d = h.x - a.T.top.x - h.at; if (was && Math.sign(d) !== Math.sign(was)) { tap(); up(); } was = d; }
    }
    requestAnimationFrame(f);
  }());
}, [off, till]);
const wait = async (p, fn, ms = 30000, arg) => { try { await p.waitForFunction(fn, arg, { timeout: ms, polling: 100 }); return true; } catch { return false; } };
const RUN = {
  // in plain node: a player who always hits the middle builds sixty layers of every level
  async rules() {
    for (const level of ['easy', 'normal', 'hard']) {
      const T = newTower(level), every = level === 'hard' ? 4 : 5, kinds = {}; let wrong = 0, odd = 0, naps = 0, long = 0, last = 0, over = 0;
      for (let t = 0; T.n < 60 && t < 60 * 900; t++) {
        const x = T.hang?.x, was = T.nap, n = T.hang?.n; step(T, 1 / 60); const h = T.hang;
        if (h && h.n !== last) { last = h.n; kinds[h.kind] = (kinds[h.kind] || 0) + 1; if (!!h.kind !== (h.n % every === 0)) wrong++; }
        if (h && T.nap > 0) { if (!was) { naps++; long = Math.max(long, T.nap); if (Math.abs(Math.sin(T.ph)) < 0.97 || h.kind !== 'sleepy') odd++; } }
        if (h && h.n === n && x !== undefined && h.in >= 1) over = Math.max(over, Math.abs(h.x - x) / (95 * Math.PI * 2 / T.per / 60 + 2));
        if (h && h.in >= 1 && T.nap <= 0 && Math.abs(h.x - T.top.x) < 4 && (h.kind !== 'sleepy' || h.slept)) drop(T); if (h && T.nap > 0) h.slept = true;
      }
      R.ok(T.n === 60 && !wrong, `rules: ${level}: ${T.n} layers, every ${every}th a special one ${JSON.stringify(kinds)}`);
      R.ok(level === 'hard' ? kinds.sleepy >= 2 && naps && !odd && long <= NAP[0] + NAP[1] && NAP[0] > WAKE : !kinds.sleepy && !naps, `rules: ${level}: ${level === 'hard' ? `the hook sleeps ${naps} times, only at the ends of its swing, ${long.toFixed(2)} s at most` : 'no hook sleeps'}`);
      R.ok(over < 1.05, `rules: ${level}: the swing never jumps (${Math.round(over * 100)}% of its own quickest step at most)`);
    }
  },
  // the sleepy hook on Hard: it sleeps, it wakes, she can drop it at any moment; it brings twice the points
  async hard() {
    const { page: p, errors, ctx } = await phone({ scale: 1 }); await start(p, { level: 'hard', js: "S.howSeen=['tower:tap'];" });
    await G(p, () => { window.game.arcade().T.bag = ['quick', 'sleepy']; window.__hold = 'sleepy'; }); await bot(p, { off: 3 });
    R.ok(await wait(p, () => window.game.arcade().T.hang?.kind === 'sleepy', 30000), 'hard: the fourth layer hangs on the sleepy hook');
    const r = await G(p, () => new Promise((ok) => { let slept = 0, woke = 0, from = null, moved = 0; const t0 = performance.now(); (function f() { const a = window.game.arcade(), h = a.T.hang; if (!h || h.kind !== 'sleepy' || performance.now() - t0 > 6000) return ok({ slept, woke, moved, pts: a.points }); if (a.asleep) { if (from === null) { slept++; from = h.x; } moved = Math.max(moved, Math.abs(h.x - from)); } else { if (from !== null) woke++; from = null; } requestAnimationFrame(f); }()); }));
    R.ok(r.slept >= 2 && r.woke >= 2 && r.moved < 1.5, `hard: it was seen asleep, and still ${JSON.stringify(r)}`); await G(p, () => { window.__hold = null; });
    await wait(p, () => window.game.arcade().T.list.some((q) => q.kind === 'sleepy'), 9000); R.ok(await G(p, () => window.game.arcade().T.list.length === 4 && !window.game.arcade().end), 'hard: and the layer lies on the tower');
    R.ok(!errors.length, `hard: no errors ${errors.slice(0, 2)}`); await ctx.close();
  },
  // the hand: till the first layer of her life has landed; then only on Easy, after a long wait, three taps
  async hand() {
    const { page: p, errors, ctx } = await phone({ scale: 1 }); await start(p, { js: 'S.howSeen=[];' }); await sleep(1500); if (PICS) await shot(p, 'tower-hand');
    const knows = () => G(p, () => (window.game.S().howSeen || []).includes('tower:tap')); R.ok(!await knows(), 'hand: before the first layer');
    await bot(p, { off: 3 }); R.ok(await wait(p, () => window.game.arcade().T.n >= 1, 9000) && await knows(), 'hand: the first one has landed: she knows it'); await ctx.close();
    const { page: q, errors: more, ctx: two } = await phone({ scale: 1 }); await start(q, { level: 'easy', js: "S.howSeen=['tower:tap'];", turbo: 4 }); await sleep(1000); R.ok(await G(q, () => window.game.arcade().taps === 0), 'hand: not at once');
    R.ok(await wait(q, () => window.game.arcade().taps === 3, 12000), 'hand: after a long wait it taps three times'); await sleep(1500); R.ok(await G(q, () => window.game.arcade().taps === 3 && !window.game.arcade().end), 'hand: and leaves her alone');
    const { page: h, ctx: three } = await phone({ scale: 1 }); await start(h, { js: "S.howSeen=['tower:tap'];", turbo: 4 }); await sleep(6000); R.ok(await G(h, () => window.game.arcade().taps === 0), 'hand: on Normal it does not come back'); await three.close();
    R.ok(!errors.length && !more.length, `hand: no errors ${[...errors, ...more].slice(0, 2)}`); await two.close();
  },
  async play() {
    const { page: p, errors, ctx } = await phone({ scale: 1 }); await start(p, { turbo: 2 });
    R.ok(await wait(p, () => /0/.test(document.querySelector('.g-info').textContent), 4000), 'play: it starts');
    await bot(p, { off: 18, till: 11 });
    R.ok(await wait(p, () => window.game.arcade().T.tossed), 'play: past the tower: Tali throws it back once');
    R.ok(await wait(p, () => window.game.arcade().end), 'play: the second time it ends');
    const s = await G(p, () => { const a = window.game.arcade(); return { n: a.T.n, points: a.points, seen: Object.keys(a.seen).filter(Boolean), ph: a.T.list.length }; });
    if (PICS) { await sleep(1500); await shot(p, 'tower-end'); }
    R.ok(await wait(p, () => { const c = document.querySelector('.game-card.over'); return c && !c.hidden; }, 15000), `play: the end card comes ${JSON.stringify(s)}`); await sleep(500);
    if (PICS) await shot(p, 'tower-card');
    const c = await G(p, () => ({ text: document.querySelector('.game-card h2').textContent, stars: document.querySelectorAll('.g-stars .on').length, best: window.game.S().games.best['tower:normal'], at: window.game.S().games.at['tower:normal'] }));
    R.ok(c.text.includes(s.points) && c.stars >= 1 && c.best === s.points && c.at === s.n, `play: points, stars and her tallest tower are kept ${JSON.stringify(c)}`);
    R.ok(s.seen.length >= 4, `play: Tali catches in ${s.seen.length} ways`);
    R.ok(!errors.length, `play: no errors ${errors.slice(0, 2)}`); await ctx.close();
  },
  async leave() {
    const { page: p, errors, ctx } = await phone({ scale: 1 }); await start(p, { turbo: 2 }); await bot(p, { off: 3 });
    await wait(p, () => window.game.arcade().T.n >= 5); const pts = await G(p, () => { const a = window.game.arcade(); return [a.points, a.T.n]; });
    const x = await G(p, () => { const r = document.querySelector('.g-exit').getBoundingClientRect(); return [r.left + 20, r.top + 20]; }); await tapAt(p, x); await sleep(900);
    const s = await G(p, () => ({ hearts: window.game.S().hearts, at: window.game.S().games.at['tower:normal'], open: !!document.querySelector('canvas.arcade') }));
    R.ok(!s.open && s.hearts > 0 && s.at >= pts[1], `leave: in the middle: hearts and the height stay ${JSON.stringify([pts, s])}`);
    R.ok(!errors.length, `leave: no errors ${errors.slice(0, 2)}`); await ctx.close();
  },
  async pause() {
    const { page: p, errors, ctx } = await phone({ scale: 1 }); await start(p); await sleep(1200);
    const hide = (v) => G(p, (h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, v), at = () => G(p, () => { const a = window.game.arcade(); return [a.T.ph, a.T.t]; });
    await hide(true); await sleep(200); const a = await at(); await sleep(900); const b = await at();
    R.ok(a[0] === b[0], 'pause: nothing swings while the app is hidden');
    await hide(false); await sleep(300); R.ok(await G(p, () => !!document.querySelector('.g-count')), 'pause: 3, 2, 1 when she is back'); await wait(p, (ph) => window.game.arcade().T.ph !== ph, 6000, b[0]);
    const c = await at(); R.ok(c[0] > b[0] && c[0] - b[0] < 3, `pause: the swing goes on from where it was (${(c[0] - b[0]).toFixed(2)} rad)`);
    R.ok(!errors.length, `pause: no errors ${errors.slice(0, 2)}`); await ctx.close();
  },
  async small() {
    for (const [w, h] of [[320, 568], [375, 667]]) {
      const { page: p, errors, ctx } = await phone({ device: 'se', scale: 1 }); await p.setViewportSize({ width: w, height: h }); await start(p); await sleep(900);
      const s = await G(p, () => { const a = window.game.arcade(), k = a.A.k; return { k, W: a.A.W, H: a.A.H, top: a.A.top, hook: a.hang - (48 + 74) * k, side: a.A.W / 2 - 190 * k, feet: a.feet, hang: a.hang }; });
      R.ok(s.hook > s.top + 12 && s.side >= -4 && s.feet < s.H - 8, `small: ${w}×${h}: the hook, the widest swing and the friends are on the screen ${JSON.stringify(s)}`);
      await bot(p, { off: 4 }); await wait(p, () => window.game.arcade().T.n >= 3, 25000); if (PICS) await shot(p, `tower-${w}`);
      R.ok(await G(p, () => window.game.arcade().hang - 122 * window.game.arcade().A.k > window.game.arcade().A.top), `small: ${w}×${h}: and so it stays`);
      R.ok(!errors.length, `small: no errors ${errors.slice(0, 2)}`); await ctx.close();
    }
  },
  async season() {
    const { page: p, errors, ctx } = await phone({ when: '2026-12-20T11:00:00', scale: 1 }); await start(p, { turbo: 2 }); await bot(p, { off: 3 });
    R.ok(await wait(p, () => window.game.arcade().T.list.some((q) => q.id === 'lay-christmas')), 'season: a gingerbread layer at Christmas');
    await sleep(300); if (PICS) await shot(p, 'tower-christmas'); R.ok(!errors.length, `season: no errors ${errors.slice(0, 2)}`); await ctx.close();
  },
};
const only = process.argv.slice(2);
await few(Object.keys(RUN).filter((k) => !only.length || only.includes(k)), (k) => RUN[k]().catch((e) => R.ok(false, `${k}: ${e.message.split('\n')[0]}`)), 2);
await R.end();
