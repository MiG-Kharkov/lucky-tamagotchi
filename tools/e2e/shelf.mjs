// The Play list: its pictures are there from the first moment, down to the last row (Together), though the phone is slow to
// bring them; only the cards on the screen move. Tali's row in the bar and the list of his games: the same
//   node tools/e2e/shelf.mjs   BROWSER=webkit too
import { serve, phone, setup, sleep, idle, tap, shot, report } from './lib.mjs';
const R = report('shelf'); let slow = 0;
const srv = await serve(undefined, async (path) => { if (slow && path.startsWith('/img/')) await sleep(slow); }); // each picture takes its time
const { page: p, errors, ctx } = await phone({ url: srv.url });
await setup(p, { level: 36, js: "S.locSeen=['garden']; S.settings.holidays=false; S.worldsSeen=['garden','candy','winter','space'];" });
slow = 400; await p.reload(); await p.waitForFunction(() => window.game); await idle(p); await p.evaluate(() => window.game.mind.wait(600e3)); await sleep(7000);
const missing = () => p.evaluate(() => [...document.querySelectorAll('.sheet .game-item img')].filter((i) => i.offsetParent && (!i.complete || !i.naturalWidth)).map((i) => i.getAttribute('src')));
for (const turn of ['first', 'second']) {
  await p.evaluate(() => { window.__late = null; new MutationObserver((_, o) => { const im = [...document.querySelectorAll('.sheet .game-item img')]; if (!im.length) return; o.disconnect(); requestAnimationFrame(() => requestAnimationFrame(() => { window.__late = im.filter((i) => !i.complete || !i.naturalWidth).map((i) => i.getAttribute('src')); })); }).observe(document.querySelector('.sheet'), { childList: true, subtree: true }); });
  await tap(p, '.act[data-id="play"]'); await sleep(700); const late = await p.evaluate(() => window.__late), n = await p.evaluate(() => document.querySelectorAll('.sheet .game-item img').length);
  R.ok(late && !late.length, `the ${turn} time: all ${n} pictures are there two frames after the list opened ${(late || ['never looked']).slice(0, 4)}`);
  const run = () => p.evaluate(() => [...document.querySelectorAll('.game-big')].map((b) => { const r = b.getBoundingClientRect(), s = document.querySelector('.sheet').getBoundingClientRect(); return { id: b.dataset.id, on: r.bottom > s.top && r.top < innerHeight, moves: b.getAnimations({ subtree: true }).length }; }));
  await sleep(300); const top = await run(); await p.evaluate(() => { const s = document.querySelector('.sheet'); s.scrollTop = s.scrollHeight; }); await sleep(300); const low = await run();
  R.ok([top, low].every((l) => l.some((c) => c.on && c.moves) && l.filter((c) => !c.on && c.moves).length <= 2), `only what can be seen moves: ${top.reduce((a, c) => a + c.moves, 0)} animations at the top, ${low.reduce((a, c) => a + c.moves, 0)} at the end`);
  if (process.env.PICS) await shot(p, 'shelf-' + turn); await p.evaluate(() => document.querySelector('.sheet .x').click()); await sleep(700);
}
// Tali comes: his tab pops up once; his row and the list of his games have their pictures at once
await tap(p, '.act[data-id="play"]'); await sleep(500); await p.evaluate(() => document.querySelector('.tali-item').click()); await p.waitForSelector('.act[data-id="tali"]', { timeout: 20000 });
R.ok(await p.evaluate(() => new Promise((ok) => { const t0 = performance.now(); (function f() { const b = document.querySelector('.dog-body'), im = [...b.querySelectorAll('image, img')].map((i) => i.getAttribute('href') || i.getAttribute('src')); if (getComputedStyle(b).visibility === 'hidden') return performance.now() - t0 < 6000 ? requestAnimationFrame(f) : ok(false); Promise.all(im.map((u) => { const i = new Image(); i.src = u; return i.complete; })).then((l) => ok(l.length > 3 && l.every(Boolean))); }()); })), 'Tali comes in one piece');
 await idle(p); await sleep(600);
const here = (sel) => p.evaluate((q) => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => { const im = [...document.querySelectorAll(q)]; ok({ n: im.length, late: im.filter((i) => !i.complete || !i.naturalWidth).map((i) => i.getAttribute('src')) }); }))), sel);
await p.evaluate(() => document.querySelector('.act[data-id="tali"]').click()); const row = await here('#actions .a-ico img'); R.ok(row.n >= 3 && !row.late.length, `Tali's row: ${row.n} pictures at once ${row.late}`); if (process.env.PICS) await shot(p, 'shelf-row');
await p.evaluate(() => document.querySelector('.act[data-id="back"]').click()); await sleep(60); R.ok(await p.evaluate(() => { const b = document.querySelector('.act[data-id="tali"]'); return !!b && !b.getAnimations().some((a) => a.animationName); }), 'the bar drawn again: his tab stays as it is');
await p.evaluate(() => document.querySelector('.act[data-id="tali"]').click()); await sleep(100); await p.evaluate(() => document.querySelector('.act[data-id="together"]').click()); const list = await here('.sheet .gi-emoji img'); R.ok(list.n >= 3 && !list.late.length, `his games: ${list.n} pictures at once ${list.late}`); if (process.env.PICS) { await sleep(500); await shot(p, 'shelf-tali'); }
const gone = await missing(); R.ok(!gone.length && !errors.length, `no errors ${[...errors.slice(0, 2), ...gone.slice(0, 4)]}`); await ctx.close(); await srv.close();
await R.end();
