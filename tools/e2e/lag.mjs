// Pictures in time: a slow phone (the processor 5 times slower, every picture 180 ms away), each game opened for the first
// time and started at once. When it begins, every picture it shows must be there: nothing may be drawn in later.
//   node tools/e2e/lag.mjs [run chop bwho …]      (Chrome only: it slows the processor down)
import { serve, phone, setup, idle, sleep, few, tap, shot, ROOT, report } from './lib.mjs';

const R = report('lag'), DELAY = +process.env.DELAY || 180, SLOW = +process.env.SLOW || 5, WHEN = process.env.WHEN || null; // (with a set clock the frames can't be measured)
const srv = await serve(ROOT, async (p) => { if (/\.(webp|png)$/.test(p)) await sleep(DELAY); return true; });
const ALL = ['run', 'hop', 'dig', 'chop', 'bubbles', 'tower', 'slide', 'thieves', 'cookies', 'bwho', 'memory', 'simon'];
const want = process.argv.slice(2);
await few(want.length ? want : ALL, async (id) => {
  const { page: p, ctx, errors } = await phone({ url: srv.url, when: WHEN });
  await setup(p, { level: 40, js: `${WHEN ? '' : 'S.settings.holidays=false;'} S.pet.energy=100; S.howSeen=['bwho','slide','thieves','cookies'];` }); await idle(p); await sleep(1200);
  const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
  // what the pictures on the page are like in the first frames of the game, and which files come only after it has begun
  await p.evaluate(() => {
    const W = window.__lag = { tap: 0, began: 0, empty: new Set(), frames: 0, long: 0 }; let last = 0;
    const tick = (t) => {
      const card = document.querySelector('.game-card');
      if (card?.hidden) {
        if (!W.began) { W.began = performance.now(); last = t; }
        if (W.frames++ < 90) { W.long = Math.max(W.long, W.frames > 2 ? t - last : 0); for (const im of document.querySelectorAll('.game-stage img')) if (!im.complete || !im.naturalWidth) W.empty.add(im.src.replace(/.*\/(img|js|data)/, '$1').slice(0, 60)); }
        last = t;
      }
      requestAnimationFrame(tick);
    }; requestAnimationFrame(tick);
  });
  await p.evaluate((k) => window.game.game(k), id); await sleep(250);
  await p.evaluate(() => { window.__lag.tap = performance.now(); document.querySelector('.g-start').click(); });
  await p.waitForFunction(() => window.__lag.frames > 60, null, { timeout: 15000 }).catch(() => {});
  const r = await p.evaluate(() => { const W = window.__lag, all = performance.getEntriesByType('resource').filter((e) => /\.(webp|png|svg)/.test(e.name)), had = new Set(all.filter((e) => e.responseEnd <= W.began + 30).map((e) => e.name)); // (one that was here before is only asked for again by this server)
    const card = new Set([...document.querySelectorAll('.game-card img')].map((im) => im.src)); // (the start card's own, closed by now)
    const late = all.filter((e) => W.began && !had.has(e.name) && !card.has(e.name)).map((e) => e.name.replace(/.*\/img\//, '')); return { wait: Math.round(W.began - W.tap), began: !!W.began, empty: [...W.empty], late, long: Math.round(W.long) }; });
  if (id === 'run') r.late = r.late.filter((f) => !/^(?!garden)\w+-(day|dusk|night|snow|snownight)\//.test(f)); // the next worlds come while he runs
  if (process.env.PICS) await shot(p, 'lag-' + id);
  R.ok(r.began && r.wait < 2500, `${id}: begins ${r.wait} ms after Start`);
  R.ok(!r.empty.length && !r.late.length, `${id}: every picture is there when it begins ${[...r.empty, ...r.late.map((x) => 'late ' + x)].slice(0, 12).join(', ')} (longest frame ${r.long} ms)`);
  R.ok(!errors.length, `${id}: no errors ${errors.slice(0, 2).join(' | ')}`);
  await ctx.close();
}, 2);
await R.end();
