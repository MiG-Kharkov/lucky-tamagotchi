// Tali's Dance-off (js/tg-dance.js): the song goes on whatever she does, taps in time bring the stars, a covered app waits.
//   node dance.mjs [play silent pause]   PICS=1 pictures, FULL=1 the silent song to its end (half a minute more), BROWSER=webkit, DEVICE=se
import { few, phone, setup, sleep, idle, shot, report } from './lib.mjs';
const R = report('dance'), PICS = process.env.PICS;
const T = (p, f) => p.evaluate((s) => { const T = window.game.tg; return new Function('T', 'return ' + s)(T); }, f);
async function start(step, device, size, js = '') {
  const { page: p, errors, ctx } = await phone({ device });
  if (size) await p.setViewportSize(size);
  await setup(p, { level: 36, js: `S.locSeen=['garden']; S.badgesSeeded=true; S.badges=[]; S.dog.met=true; S.games.tg = { dance: { step: ${step}, weak: 0 } }; S.games.best.tg_dance = ${step > 1 ? 3 : 0};` + js }); await idle(p, 6);
  await p.evaluate(() => { window.game.mind.wait(600e3); window.game.dog(); }); await sleep(2400);
  await p.evaluate(() => { window.game.tali.wait(600e3); window.game.together('dance'); });
  await p.waitForFunction(() => window.game.tg?.kind === 'dance', null, { timeout: 5000 });
  return { p, errors, ctx, hearts: await p.evaluate(() => window.game.S().hearts) };
}
// everything is on the screen, the pads are big, the dancers are not under the card at the top
async function layout(p, who) {
  await p.waitForFunction(() => window.game.tg.pos() > 1.2); await sleep(1100); // (they are on their way to the floor)
  const q = await p.evaluate(() => { const r = (s) => [...document.querySelectorAll(s)].map((e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; }), W = innerWidth, H = innerHeight, all = [...r('.tg-pad'), ...r('#lucky'), ...r('.dog-body'), ...r('.tg-how'), ...r('.tg-x')]; const c = r('.tg-floor canvas')[0];
    return { W, H, off: all.filter((b) => b.l < -2 || b.r > W + 2 || b.t < -2 || b.b > H + 2).length, pads: r('.tg-pad').map((b) => [Math.round(b.w), Math.round(b.h)]), gap: Math.round(r('.tg-pad')[1].l - r('.tg-pad')[0].r), head: Math.round(r('#lucky')[0].t - r('.tg-how')[0].b), covers: c.l <= 0 && c.t <= 0 && c.r >= W && c.b >= H }; });
  R.ok(!q.off && q.pads.length === 3 && q.pads.every(([w, h]) => w >= 72 && h >= 60) && q.head > 20 && q.covers, `${who}: all on the screen of ${q.W}×${q.H}: pads ${q.pads.join(' ')}, ${q.head} px over his head, the floor covers it ${q.covers}`);
  if (PICS) await shot(p, 'dance-' + who);
}
// a player who is off by sd seconds, a little late as people are
const player = (p, sd, late = 0.015) => p.evaluate(([sd, late]) => {
  const T = window.game.tg, n = () => { let u = -3; for (let i = 0; i < 6; i++) u += Math.random(); return u / 0.707; }, plan = T.notes.filter((q) => !q.demo).map((q) => ({ at: q.t + late + n() * sd, lane: q.lane }));
  (function f() { if (T.score.over || !document.querySelector('.tg-floor')) return; const t = T.pos(); for (const q of plan) if (!q.did && t >= q.at) { q.did = true; document.querySelectorAll('.tg-pad')[q.lane].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); } requestAnimationFrame(f); })();
}, [sd, late]);
const end = async (p) => { await p.waitForSelector('.tg-end', { timeout: 100000 }); await sleep(900); return p.evaluate(() => ({ stars: document.querySelectorAll('.tg-end .g-stars .on').length, score: (({ perfect, good, all, best }) => ({ perfect, good, all, best }))(window.game.tg.score) })); };
const TESTS = {
  async play() {
    const { p, errors, ctx, hearts } = await start(3, process.env.DEVICE || 'i15app');
    await player(p, 0.02); await layout(p, 'play');
    R.ok(await T(p, 'T.pos() < T.turns[0] && T.notes.every((n) => !n.demo || n.done)') && await p.evaluate(() => !!document.querySelector('.tgd-hand.off') && !!document.querySelector('.tg-how.pill')), 'play: she knows it: nobody shows her the first bar');
    const move = await p.waitForFunction(() => /tgd(Spin|Jump|Wave)/.test(document.querySelector('#lucky').className.baseVal ?? document.querySelector('#lucky').className) && /tgd(Spin|Jump|Wave)/.test(document.querySelector('.dog-body').className), null, { timeout: 9000 }).then(() => true, () => false);
    R.ok(move, 'play: Lucky and Tali dance the steps');
    if (PICS) { await p.waitForFunction(() => window.game.tg.pos() > 18); await shot(p, 'dance-play2'); }
    const e = await end(p); if (PICS) await shot(p, 'dance-end');
    R.ok(e.stars === 3 && e.score.perfect + e.score.good >= e.score.all - 1, `play: a player in time gets three stars ${JSON.stringify(e)}`);
    R.ok(await p.evaluate(() => window.game.S().hearts) === hearts + 5, 'play: five hearts'); R.ok(!errors.length, `play: no errors ${errors.slice(0, 2)}`); await ctx.close();
  },
  // she only listens: the song doesn't stop, nobody scolds, a star is hers
  async silent() {
    const { p, errors, ctx } = await start(3, 'se');
    await layout(p, 'se');
    await p.waitForFunction(() => window.game.tg.pos() > window.game.tg.turns[0] + 1.5, null, { timeout: 20000 });
    R.ok(await T(p, 'T.score.perfect === 0 && T.score.row === 0 && !T.score.over') && await p.evaluate(() => document.querySelectorAll('.tg-dots .no').length === 1), 'silent: a tune without a tap, and the song goes on');
    if (process.env.FULL) { const e = await end(p); R.ok(e.stars === 1 && e.score.perfect === 0, `silent: the song plays to its end ${JSON.stringify(e)}`); }
    R.ok(!errors.length, `silent: no errors ${errors.slice(0, 2)}`); await ctx.close();
  },
  async pause() {
    const { p, errors, ctx, hearts } = await start(1, 'se', { width: 320, height: 568 });
    await player(p, 0.02); await layout(p, '320');
    // the first time a hand plays the first bar: four steps are done and nothing is asked of her yet
    await p.waitForFunction(() => window.game.tg.notes.filter((n) => n.demo && n.done).length === 4, null, { timeout: 9000 });
    R.ok(await T(p, 'T.score.perfect + T.score.good === 0 && T.score.stray === 0') && await p.evaluate(() => !!document.querySelector('.tgd-hand:not(.off)')), 'pause: the first bar is shown, not counted');
    const hide = (v) => p.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await p.waitForFunction(() => window.game.tg.pos() > 7); await hide(true); const a = await T(p, 'T.pos()'); await sleep(1200); const b = await T(p, 'T.pos()'); await hide(false);
    await sleep(300); const count = await p.evaluate(() => document.querySelector('.g-count')?.textContent); if (PICS) await shot(p, 'dance-count');
    R.ok(a === b && count === '3', `pause: the song stands while the app is covered (${a.toFixed(2)} = ${b.toFixed(2)}), then ${count}, 2, 1`);
    await p.waitForFunction((t) => window.game.tg.pos() !== t, b, { timeout: 4000 }); const c = await T(p, 'T.pos()'); R.ok(c < b && c > b - 1.8, `pause: it goes on two beats earlier (${c.toFixed(2)})`);
    await p.waitForFunction((t) => window.game.tg.pos() > t + 3, b, { timeout: 8000 }); const s = await T(p, 'T.score'); R.ok(s.row >= 3 && s.perfect + s.good === s.row, `pause: no step is lost by it (${s.row} in a row)`);
    // a finger on the floor counts as the pad below it
    const x = await p.evaluate(() => { const r = document.querySelectorAll('.tg-pad')[1].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top - 60 }; }); await p.touchscreen.tap(x.x, x.y); await sleep(60);
    R.ok(await p.evaluate(() => document.querySelectorAll('.tg-pad')[1].classList.contains('on')), 'pause: a tap above the pad presses it');
    await p.evaluate(() => { const b = document.querySelector('.tg-x').getBoundingClientRect(); return [b.left + 22, b.top + 22]; }).then(([l, t]) => p.touchscreen.tap(l, t)); await sleep(900);
    R.ok(await p.evaluate((h) => !document.querySelector('.tg-layer, .tg-floor, .tg-end') && !/tg-/.test(document.querySelector('#scene').className) && window.game.S().hearts === h, hearts), 'pause: ✕ leaves at once, and everything is back');
    await hide(true); await sleep(200); await hide(false); await sleep(500); R.ok(!await p.evaluate(() => document.querySelector('.g-count')), 'pause: after leaving nothing of it is awake'); R.ok(!errors.length, `pause: no errors ${errors.slice(0, 2)}`); await ctx.close();
  },
};
const only = process.argv.slice(2);
await few(Object.keys(TESTS).filter((k) => !only.length || only.includes(k)), (k) => TESTS[k]().catch((e) => R.ok(false, `${k}: ${e.message.split('\n')[0]}`)), 2);
await R.end();
