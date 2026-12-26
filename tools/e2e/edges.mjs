// The seams: things that happen in the middle of other things. The light changes while the game is open, Tali goes home
// during a check-up, she touches him in his nap, a wash begins while Lucky is walking, a save that broke. node edges.mjs
import { phone, setup, sleep, idle, tap, tapAt, now, report } from './lib.mjs';

const { ok, end } = report('edges'), only = process.argv.slice(2);
const until = async (fn, secs = 10) => { for (let i = 0; i < secs * 5; i++) { try { if (await fn()) return true; } catch { /* reloading */ } await sleep(200); } return false; };
// time that passes with the game open: every second its clock ticks
const pass = async (ctx, secs) => { for (let i = 0; i < secs; i++) { await ctx.clock.fastForward(1000); await sleep(25); } };
const BASE = "S.badgesSeeded = true; S.locSeen = ['garden', 'farm']; S.dog.met = true;";
const BLOCKS = {
  // from day to dusk to night with the game open: the world is drawn again, once, and time goes on
  async light() {
    const { ctx, page, errors } = await phone({ when: '2026-11-10T15:44:30' }); await setup(page, { level: 36, js: BASE + 'S.settings.sessionMin = 600;' }); await idle(page, 16);
    const light = () => page.evaluate(() => document.querySelector('#scene').dataset.light), a = await light();
    const comes = async (l) => { for (let i = 0; i < 6; i++) { await pass(ctx, 65); if (await until(async () => (await light()) === l, 2)) return true; } return false; }; // (not in the middle of something he does)
    ok(await comes('dusk'), `day → dusk while she plays (${a} → ${await light()})`);
    const t0 = await page.evaluate(() => { window.__n = 0; const S = window.game.S(); return S.pet.at || S.lastSeen || 0; }); await sleep(3500);
    ok(await page.evaluate(() => { try { window.game.loop(); return true; } catch { return false; } }), 'the game goes on ' + t0);
    const hour = () => page.evaluate(() => new Date().getHours());
    for (let i = 0; i < 3 && await hour() < 17; i++) { await ctx.clock.fastForward(95 * 60e3); await sleep(500); } // (the browser's clock sometimes misses a jump)
    ok(await comes('night'), `dusk → night (${JSON.stringify(await now(page))} ${await page.evaluate(() => new Date().toTimeString().slice(0, 8))})`);
    ok(!errors.length, 'no errors ' + errors.slice(0, 2).join(' | ')); await ctx.close();
  },
  async winter() {
    const { ctx, page, errors } = await phone({ when: '2026-11-30T21:20:00' }); await setup(page, { level: 36, js: BASE + "S.settings.bedtime='23:55';" }); await idle(page, 16);
    await ctx.clock.setSystemTime(new Date('2026-12-01T10:00:00')); await sleep(1500); for (let i = 0; i < 5; i++) { await pass(ctx, 14); await sleep(600); } // (one long jump sometimes stops the page's timers)
    ok(await until(() => page.evaluate(() => [...document.querySelectorAll('#scene image')].some((i) => /-snow/.test(i.getAttribute('href')))), 20), 'the first snow on the first of December');
    ok(!errors.length, 'no errors ' + errors.slice(0, 2).join(' | ')); await ctx.close();
  },
  async checkup() {
    const { ctx, page, errors } = await phone(); await setup(page, { level: 36, js: BASE }); await idle(page, 16);
    await page.evaluate(() => window.game.dog()); await sleep(2500); await idle(page, 30); await page.evaluate(() => window.game.checkup()); await sleep(1200);
    ok((await now(page)).mode === 'checkup', 'a check-up with Tali here'); await page.evaluate(() => { window.game.S().dog.stayUntil = 1; window.game.S().dog.forceUntil = 1; window.game.taliLeave(); }); await sleep(2500);
    const row = await page.evaluate(() => [...document.querySelectorAll('#actions .act')].map((b) => b.dataset.id)); ok(row.includes('back') && (await now(page)).mode === 'checkup', 'he goes home, and the check-up keeps its buttons: ' + row);
    await tap(page, '#actions .act.back'); ok(await until(async () => (await now(page)).mode === 'main', 4), '◀ ends it'); ok(!errors.length, 'no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  // the riddle frog comes to a garden that has a pond with a frog of its own, and she can be seen and tapped
  async frog() {
    const { ctx, page, errors } = await phone(); await setup(page, { level: 36, js: BASE + 'S.layout = {};' }); await idle(page, 16);
    ok(await page.evaluate(() => !!document.querySelector('.pond-frog') && !document.querySelector('.frog')), 'the pond is in the garden, its frog is not the riddle frog');
    await page.evaluate(() => window.game.frog()); await sleep(1500); ok(await tap(page, '.frog'), 'she can be tapped');
    ok(await until(() => page.evaluate(() => !document.querySelector('.choices').hidden), 15), 'she asks a riddle'); await sleep(900);
    const seen = await page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), f = r('.frog'), hit = (q) => f.left < q.right - 6 && f.right > q.left + 6 && f.top < q.bottom - 6 && f.bottom > q.top + 6; return f.left >= 0 && !hit(r('.bubble')) && !hit(r('.choices')); });
    ok(seen, 'she is in sight, beside the bubble and the answers');
    for (let i = 0; i < 3 && await page.evaluate(() => !document.querySelector('.choices').hidden); i++) { await page.evaluate(() => document.querySelector('.choice:not(:disabled)').click()); await sleep(700); }
    ok(await until(() => page.evaluate(() => !document.querySelector('.frog') && document.querySelector('.modal.show')), 20), 'answered: she hops away and leaves a present'); ok(!errors.length, 'no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  // Tali comes by himself (the pond must not keep him away)
  async visit() {
    const { ctx, page, errors } = await phone(); await setup(page, { level: 36, js: BASE + 'S.layout = {};' }); await idle(page, 16);
    await page.evaluate(() => { window.game.S().session.activeMs = 5 * 60e3; }); // she has been playing for some minutes
    ok(await until(async () => { await page.bringToFront(); await page.touchscreen.tap(330, 300); await ctx.clock.runFor(11000); /* he waits for a pause in her play (pace.js) */ return page.evaluate(() => document.querySelector('#scene').classList.contains('has-dog')); }, 60), 'he comes by himself'); ok(!errors.length, 'no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  async nap() {
    const { ctx, page, errors } = await phone(); await setup(page, { level: 36, js: BASE }); await idle(page, 16);
    await page.evaluate(() => window.game.dog()); await sleep(2500); await idle(page, 30); await page.evaluate(() => window.game.tali.want('nap'));
    const lies = () => page.evaluate(() => document.querySelector('.dog-body').classList.contains('d-lie')), eyes = () => page.evaluate(() => document.querySelector('.dog-body').innerHTML.length + ' ' + [...document.querySelectorAll('.dog-body image')].map((i) => (i.getAttribute('href') || '').split('/').pop()).join(' '));
    const open = await eyes(); ok(await until(lies, 5), 'he lies down for a nap'); await sleep(400); const shut = await eyes(); await tap(page, '.dog-body'); await sleep(2500);
    ok(shut !== open && !(await lies()) && (await eyes()) !== shut, 'touched, he gets up with open eyes'); ok(!errors.length, 'no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  async wash() {
    const { ctx, page, errors } = await phone(); await setup(page, { level: 36, world: 'farm', js: BASE + 'S.pet.clean = 40;' }); await idle(page, 16);
    const width = () => page.evaluate(() => document.querySelector('#lucky').getBoundingClientRect().width), w0 = await width();
    await tapAt(page, [340, 640]); await sleep(350); await page.evaluate(() => document.querySelector('.act[data-id="care"]').click()); await sleep(200); await page.evaluate(() => document.querySelector('.act[data-id="wash"]').click()); await sleep(1600);
    const out = await page.evaluate(() => { const l = document.querySelector('#lucky').getBoundingClientRect(); return [...document.querySelectorAll('.cr-mud')].map((m) => { const r = m.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return x > l.left && x < l.right && y > l.top && y < l.bottom; }); });
    ok(out.length >= 3 && out.every(Boolean), `washed while he was walking: the mud is on him ${out}`);
    const r = await page.evaluate(() => { const b = document.querySelector('#lucky').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
    await page.mouse.move(r[0] + r[2] / 2, r[1] + r[3] / 2); await page.mouse.down(); for (let i = 0; i < 260 && (await page.evaluate(() => document.querySelectorAll('.cr-mud').length)); i++) { await page.mouse.move(r[0] + r[2] * (0.5 + 0.28 * Math.sin(i * 0.31)), r[1] + r[3] * (0.25 + 0.55 * ((i % 40) / 40))); await sleep(48); } await page.mouse.up();
    ok(!(await page.evaluate(() => document.querySelectorAll('.cr-mud').length)), 'every spot comes off');
    await page.evaluate(() => document.querySelector('.act[data-id="back"]').click()); await until(async () => (await now(page)).mode === 'main', 5); ok(await until(async () => Math.abs((await width()) - w0) < w0 * 0.05, 9), `and the camera steps back (${Math.round(w0)} → ${Math.round(await width())})`); ok(!errors.length, 'no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  // the save can't be read, the day's copy is old, the other storage has yesterday evening's game
  async copy() {
    const { ctx, page } = await phone(); await setup(page, { level: 30, js: BASE });
    await page.evaluate(async () => {
      const S = structuredClone(window.game.S()), put = (raw) => new Promise((ok) => { const q = indexedDB.open('lucky', 1); q.onsuccess = () => { const t = q.result.transaction('save', 'readwrite'); t.objectStore('save').put(raw, 'main'); t.oncomplete = ok; }; });
      const key = Object.keys(localStorage).find((k) => { try { return JSON.parse(localStorage.getItem(k))?.pet && !/day|before/.test(k); } catch { return false; } }); addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true); window.game.S = null; Object.defineProperty(document, 'visibilityState', { get: () => 'visible' });
      S.level = 33; S.playedMs = { '2026-11-09': 3e6 }; await put(JSON.stringify(S)); S.level = 31; S.playedMs = { '2026-11-07': 5e6 }; localStorage.setItem('lucky-day-1', JSON.stringify(S)); window.__key = key;
      const set = Storage.prototype.setItem; set.call(localStorage, key, '{"level":33,"pe'); Storage.prototype.setItem = () => {};
    });
    await page.reload(); ok(await until(async () => page.evaluate(() => window.game?.S?.()?.level === 33), 10), `a broken save: the later copy wins (level ${await page.evaluate(() => window.game?.S?.()?.level)})`); await ctx.close();
  },
};
const jobs = Object.entries(BLOCKS).filter(([k]) => !only.length || only.includes(k));
for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map(([k, fn]) => fn().catch((e) => ok(false, `${k}: ${e.message.split('\n')[0]}`))));
await end();
