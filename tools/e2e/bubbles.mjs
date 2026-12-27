// Bubble Rescue: a finger that aims and lets go plays it to the end card; three of a colour pop, friends come down and
// sit, the board is empty after its end; swapping, calling off, a pause, leaving in the middle, small screens, the
// season; what she is shown, once (the hand, the swap, the wall); and in plain node: a shot always finds its place, every board can be won.
//   node tools/e2e/bubbles.mjs   (BROWSER=webkit)
import { phone, setup, sleep, shot, idle, tap, report, few, PHONES } from './lib.mjs';
import { LEVEL, gridOf, trace, settle, board, best, deal, friendsIn } from '../../js/bubbles.js';

const R = report('bubbles'), pic = async (p, n) => process.env.PICS && shot(p, 'bubbles-' + n);
PHONES.w320 = { ...PHONES.se, viewport: { width: 320, height: 568 } };
const till = async (f, ms = 15000) => { for (let t = 0; t < ms; t += 100) { const v = await f(); if (v) return v; await sleep(100); } return false; };
const over = (p) => p.evaluate(() => { const c = document.querySelector('.game-card.over:not([hidden])'); return c && { stars: c.querySelectorAll('.g-stars i.on').length, text: c.querySelector('h2')?.textContent }; });
async function start(o, level = 'easy', js = '') {
  const { page: p, errors, ctx } = await phone(o); await setup(p, { level: 36, js: `S.settings.gamesPerRound=99; S.pet.energy=100; S.games.level={bubbles:'${level}'}; ${js}` }); await idle(p);
  await p.evaluate(() => window.game.game('bubbles')); await sleep(400); await p.evaluate(() => document.querySelector('.g-start').scrollIntoView({ block: 'center' })); await tap(p, '.g-start');
  R.ok(await till(() => p.evaluate(() => window.game.arcade?.()?.kind === 'bubbles' && window.game.arcade().mode === 'play')), `${level}: it starts`);
  return { p, errors, ctx };
}
// the careful player, with a finger: aims, waits a moment, lets go
const BOT = () => {
  const c = document.querySelector('.game canvas'), r = c.getBoundingClientRect(), ev = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: 1, clientX: r.left + x, clientY: r.top + y, bubbles: true, cancelable: true }));
  let hold = null; window.__log = { wrong: 0, left: 0, boards: 0 };
  window.__bot = setInterval(() => {
    const a = window.game.arcade?.(); if (!a || a.kind !== 'bubbles') return; const L = window.__log;
    if (a.mode === 'won' || a.mode === 'rest') { if (!L.on) { L.on = 1; L.boards++; } if (a.S.b.some((v) => v >= 0)) L.left++; return; } L.on = 0;
    if (a.mode !== 'play' || a.busy || a.cur < 0) return;
    if (hold) { const n = a.shots, t = a.trace(hold.a); ev('pointerup', hold.x, hold.y); hold = null; if (window.game.arcade().shots !== n - 1 || t.cell < 0 || a.S.b[t.cell] >= 0) L.wrong++; return; }
    const b = a.best(); if (!b) return; if (b.swap) { ev('pointerdown', a.NX, a.NY); ev('pointerup', a.NX, a.NY); return; }
    hold = { a: b.a, x: a.LX + Math.cos(b.a) * 160, y: a.LY - Math.sin(b.a) * 160 }; ev('pointerdown', hold.x - 30, hold.y); ev('pointermove', hold.x, hold.y);
  }, 60);
};

const RUN = {
  async rules() {
    let bad = 0, far = 0, shots = 0, won = 0, all = 0;
    for (const lv of Object.keys(LEVEL)) for (let k = 0; k < 16; k++) {
      const N = LEVEL[lv].cols, B = board(lv, N, N * 3, [0, 1, 2, 3, 4, 5]), { G, b } = B; if (friendsIn(b) !== LEVEL[lv].friends || B.shots <= B.need[4]) bad++;
      const w = b.slice(); let n = B.shots, cur = deal(G, b, LEVEL[lv].help), next = deal(G, b, LEVEL[lv].help, cur); all++;
      while (n > 0 && friendsIn(b)) { const s = best(G, b, cur, next, N, N * 3); if (s.swap) [cur, next] = [next, cur]; settle(G, b, s.cell, cur); n--; cur = b.includes(next) ? next : deal(G, b, LEVEL[lv].help); next = deal(G, b, LEVEL[lv].help, cur); }
      if (!friendsIn(b)) won++;
      for (let i = 0; i < 60; i++) { const t = trace(G, w, N, N * 3, 0.17 + Math.random() * 2.8); shots++; if (t.cell < 0 || w[t.cell] >= 0 || !G.ok[t.cell]) { bad++; break; } far = Math.max(far, t.off); if (G.row[t.cell] > 11) break; settle(G, w, t.cell, i % 6); if (!w.some((v) => v >= 0)) break; }
    }
    R.ok(!bad && far <= 1.16, `${shots} wild shots: each finds a free place beside it (at most ${far.toFixed(2)} of a radius away)`);
    R.ok(won >= all * 0.93, `the careful player wins ${won} of ${all} boards`);
  },
  // a whole game at Christmas
  async whole() {
    const { p, errors, ctx } = await start({ when: '2026-12-20T11:00:00' });
    await p.evaluate(() => { window.game.arcade().A.turbo = 2; }); await p.evaluate(BOT); await sleep(2500); await pic(p, 'play');
    await till(() => p.evaluate(() => window.game.arcade().pals.some((q) => q.t > 0.3)), 9000); await pic(p, 'friend');
    await till(() => p.evaluate(() => window.game.arcade().mode === 'won'), 25000); await sleep(350); await pic(p, 'won');
    const end = await till(() => over(p), 40000), s = await p.evaluate(() => { const a = window.game.arcade(); return { ...window.__log, pts: a.points, freed: a.freed, skins: a.skins, best: window.game.S().games.best['bubbles:easy'] }; });
    const had = await p.evaluate(async (l) => { const o = []; for (const f of l) { const i = new Image(); i.src = f; try { await i.decode(); o.push(f); } catch { /* no such picture */ } } return o; }, s.skins.filter((f) => /webp/.test(f)));
    R.ok(end && end.stars >= 1 && end.text.replace(/\D/g, '') === String(s.pts), `the end card: ${end?.text}, ${end?.stars} stars`);
    R.ok(s.boards === 2 && s.freed >= 4, `two boards, ${s.freed} of 6 friends out`); R.ok(!s.wrong, 'every shot goes where the line shows'); R.ok(!s.left, 'after a board nothing hangs in the air');
    R.ok(s.skins.length === 2 && s.skins.every((f) => !/webp/.test(f) || had.includes(f)), `the season is in the bubbles (${s.skins.map((f) => f.split('/').pop()).join(', ')})`); R.ok(s.best === s.pts, 'the record is kept');
    R.ok(!errors.length, `no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
  },
  // the finger: aim, call it off, swap, a tap; a pause; leaving
  async finger() {
    const { p, errors, ctx } = await start({}, 'normal');
    const ev = (t, x, y, id = 1) => p.evaluate(([t, x, y, id]) => document.querySelector('.game canvas').dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true })), [t, x, y, id]);
    const now = () => p.evaluate(() => { const a = window.game.arcade(); return { shots: a.shots, cur: a.cur, nxt: a.nxt, x: a.LX, y: a.LY, nx: a.NX, ny: a.NY, mode: a.mode, busy: a.busy, pts: a.points }; });
    let s = await now(); const n = s.shots;
    await ev('pointerdown', s.x + 40, 400); await sleep(80); await pic(p, 'aim'); for (let y = 480; y < s.y + 60; y += 80) await ev('pointermove', s.x + 20, y); await ev('pointermove', s.x + 20, s.y + 60); await ev('pointerup', s.x + 20, s.y + 60); await sleep(80); R.ok((await now()).shots === n, 'back below the bubble: the shot is called off');
    await ev('pointerdown', s.nx, s.ny); await ev('pointerup', s.nx, s.ny); await sleep(60); let q = await now(); R.ok(q.cur === s.nxt && q.nxt === s.cur && q.shots === n, 'a tap on the next one changes them over');
    const hide = (h) => p.evaluate((v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h);
    await ev('pointerdown', s.x + 60, 380); await hide(true); await sleep(250); await hide(false); await ev('pointerup', s.x + 60, 380); await sleep(250); q = await now(); R.ok(q.shots === n && q.mode === 'play', 'covered while she aims: no shot is lost, and it goes on at once');
    await ev('pointerdown', s.x - 60, 380); await ev('pointerup', s.x - 60, 380); R.ok(await till(async () => (await now()).shots === n - 1 && !(await now()).busy, 4000), 'a quick tap shoots there');
    await ev('pointerdown', s.x, 300); await ev('pointerup', s.x, 300); await ev('pointerdown', s.x + 90, 300); await ev('pointerup', s.x + 90, 300); R.ok(await till(async () => (await now()).shots === n - 3, 4000), 'a tap while one is flying is not lost');
    const h = await p.evaluate(BOT).then(() => till(() => p.evaluate(() => window.game.arcade().points > 300 && window.game.S().level * 1000 + window.game.S().hearts), 20000)); await p.evaluate(() => clearInterval(window.__bot)); await tap(p, '.g-exit'); await sleep(700);
    R.ok(h && await p.evaluate((b) => { const S = window.game.S(); return window.game.now().mode === 'main' && S.level * 1000 + S.hearts > b; }, h), 'left in the middle: back to Lucky, with hearts for it');
    R.ok(!errors.length, `no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
  },
  // what she is shown: the hand till her first shot, the swap and the wall once each, one of them a game, never over her finger
  async shows() {
    const st = (p) => p.evaluate(() => { const a = window.game.arcade(); return { show: a.show?.kind, tip: !!a.tip, idle: a.idle, knows: (window.game.S().howSeen || []).filter((k) => /^bubbles:/.test(k)).map((k) => k.slice(8)).join() }; });
    const see = (p, f, ms = 9000) => till(async () => { const s = await st(p); return f(s) && s; }, ms), turbo = (p, n) => p.evaluate((v) => { window.game.arcade().A.turbo = v; }, n);
    // shoots till the board is one where only this helps
    const seek = (p, k) => p.evaluate(async (kind) => { const now = () => window.game.arcade(), wait = (ms) => new Promise((r) => setTimeout(r, ms)); for (let i = 0; i < 500; i++) { const s = now(); if (s.mode === 'play' && !s.busy && s.cur >= 0 && !s.pops && !s.falls) { const t = s.turn(); if (kind === 'swap' ? t.swap : t.wall !== null) return true; if (s.shots < 4) return false; const b = kind === 'wall' && s.best({ bank: 0 }); if (b?.swap) s.swap(); now().fire(b ? b.a : 0.5 + Math.random() * 2.1); } await wait(40); } return false; }, k);
    const game = async (level, seen, f) => { const { p, errors, ctx } = await start({}, level, `S.howSeen=${JSON.stringify(seen.map((k) => 'bubbles:' + k))};`); await f(p); R.ok(!errors.length, `shows: no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close(); };
    await game('easy', [], async (p) => {
      R.ok(await see(p, (s) => s.tip, 4000), 'shows: the hand aims before her first shot'); await pic(p, 'hand'); await p.evaluate(() => window.game.arcade().fire(1.3)); await sleep(1500); const s = await st(p); R.ok(!s.tip && s.knows === 'aim', `shows: she has shot, it is gone for good (${s.knows})`);
      await turbo(p, 8); R.ok(await see(p, (q) => q.tip || q.show), 'shows: after a long pause it comes back');
    });
    // (a turn where only the wall helps comes in less than half of the games: another one, till it does)
    for (const [level, kind, seen] of [['normal', 'swap', ['aim']], ['normal', 'wall', ['aim', 'swap']]]) for (let k = 0; k < 12; k++) { let done = false; await game(level, seen, async (p) => {
      await turbo(p, 3); if (!await seek(p, kind)) return; done = true; await turbo(p, 3); const s = await see(p, (q) => q.show, 14000); await turbo(p, 1); R.ok(s?.show === kind, `shows: ${kind}, when only that helps (${s?.show})`); await sleep(500); await pic(p, 'show-' + kind);
      const e = await see(p, (q) => !q.show); if (kind === 'wall') R.ok(e && /wall/.test(e.knows), 'shows: the wall once in her life'); else { R.ok(e && !/swap/.test(e.knows), 'shows: the swap till she does it herself'); await p.evaluate(() => window.game.arcade().swap()); R.ok(/swap/.test((await st(p)).knows), 'shows: she has changed them over: she knows it'); }
      await seek(p, 'wall'); await turbo(p, 4); await sleep(2600); R.ok(!(await st(p)).show, 'shows: only one in a game');
    }); if (done) break; if (k === 11) R.ok(false, `shows: no board for ${kind} in twelve games`); }
  },
  // she shoots on while the last friend floats down: nothing is left to shoot, and the game goes on to its end
  async last() {
    const { p, errors, ctx } = await start({}, 'easy');
    const r = await p.evaluate(async () => {
      const c = document.querySelector('.game canvas'), wait = (ms) => new Promise((k) => setTimeout(k, ms)), now = () => window.game.arcade();
      const tapAt = (a, s) => { for (const t of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(t, { pointerId: 1, clientX: s.LX + Math.cos(a) * 200, clientY: s.LY - Math.sin(a) * 200, bubbles: true, cancelable: true })); };
      for (let i = 0; i < 900; i++) {
        const s = now();
        if (s.S && !s.friendsIn() && s.mode !== 'drop') { for (let k = 0; k < 6; k++) { tapAt(1.2 + k * 0.1, now()); await wait(90); } const t = now().A.t; await wait(400); return { runs: now().A.t > t }; }
        if (s.mode === 'play' && !s.busy && s.cur >= 0) { const b = s.best({ ways: 90 }); if (b) { if (b.swap) s.swap(); tapAt(b.a, now()); tapAt(b.a + 0.2, now()); } }
        await wait(30);
      }
      return null;
    });
    R.ok(r?.runs, `taps after the last friend is free: the game goes on (${JSON.stringify(r)})`);
    R.ok(!errors.length, `last: no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
  },
  // the biggest board on small phones; and out of bubbles: the rest hop out by themselves
  async small() {
    for (const device of ['se', 'w320']) {
      const { p, errors, ctx } = await start({ device }, 'hard'); await pic(p, device);
      const s = await p.evaluate(() => { const a = window.game.arcade(), on = [...a.S.b].map((v, i) => (v >= 0 ? a.at(i) : null)).filter(Boolean); return { side: Math.min(...on.map((q) => q[0])) - a.R, right: innerWidth - Math.max(...on.map((q) => q[0])) - a.R, top: Math.min(...on.map((q) => q[1])) - a.R - a.A.top, room: a.LY - Math.max(...on.map((q) => q[1])), low: innerHeight - a.LY, next: a.NX + a.R < innerWidth && a.NY + a.R < innerHeight }; });
      R.ok(s.side > -1 && s.right > -1 && s.top >= 11 && s.room > 75 && s.low >= 109 && s.next, `${device}: all of it on the screen (${Math.round(s.room)} px between the board and Lucky)`);
      const line = await p.evaluate(() => { const a = window.game.arcade(), l = Math.min(220 * a.A.k, a.near * 0.75); let least = 1e9; for (let q = 0.3; q < 2.85; q += 0.05) { const t = a.trace(q).pts; let d = 0; for (let i = 1; i < t.length; i++) d += Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]) * a.R; least = Math.min(least, d); } return { l: Math.round(l), least: Math.round(least) }; });
      R.ok(line.l > 40 && line.l < line.least, `${device}: on Hard the line ends before the place where it lands (${line.l} of ${line.least} px at least)`);
      if (device === 'w320') { await p.evaluate(() => { window.__sad = setInterval(() => { const a = window.game.arcade(); if (a.mode === 'play' && !a.busy) a.fire(0.3 + (a.shots * 0.37) % 2.5); }, 30); window.game.arcade().A.turbo = 3; }); const r = await till(() => p.evaluate(() => ['rest', 'won'].includes(window.game.arcade().mode)), 25000); await sleep(400); await pic(p, 'rest'); R.ok(r && await p.evaluate(() => { clearInterval(window.__sad); return window.game.arcade().S.b.every((v) => v < 0); }), 'out of bubbles: the rest hop out, the board is empty'); R.ok(await till(() => p.evaluate(() => window.game.arcade().n === 1 && window.game.arcade().mode === 'play'), 12000), 'and the next board comes'); }
      R.ok(!errors.length, `${device}: no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
    }
  },
};
const want = process.argv.slice(2);
await few(Object.keys(RUN).filter((k) => !want.length || want.includes(k)), async (k) => { try { await RUN[k](); } catch (e) { R.ok(false, `${k}: ${e.message.split('\n')[0]}`); } }, 2);
await R.end();
