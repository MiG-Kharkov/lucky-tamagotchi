// The clock and the save: a date set ahead and back, a level's present, a question left for another app, two copies.
//   node tools/e2e/time.mjs [tomorrow years hour level question copies damaged full wake]
import { phone, setup, idle, sleep, closeModals, now, few, report } from './lib.mjs';

const R = report('time');
const open = async (o = {}, js = '') => { const x = await phone(o); await setup(x.page, { level: 36, js: `S.settings.holidays=false; S.dog.met=true; ${js}` }); return x; };
const hide = (p, on) => p.evaluate((on) => { Object.defineProperty(document, 'hidden', { get: () => on, configurable: true }); Object.defineProperty(document, 'visibilityState', { get: () => (on ? 'hidden' : 'visible'), configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, on);
const ready = async (p) => { await p.waitForFunction(() => window.game, null, { timeout: 15000 }); await sleep(1200); };
// she leaves the game, the date changes, she comes back
const jump = async (p, ctx, when) => { await hide(p, true); await sleep(200); await ctx.clock.setSystemTime(new Date(when)); await sleep(200); await hide(p, false).catch(() => {}); await sleep(1800); await ready(p); };
const S = (p, f) => p.evaluate(f);
const future = (p) => S(p, () => { const n = Date.now(), bad = []; const w = (o, at) => { for (const k in o) { const v = o[k]; if (v && typeof v === 'object') w(v, at + k + '.'); else if (typeof v === 'number' && v > 1.5e12 && v > n + 26 * 3600e3) bad.push(at + k); } }; w(window.game.S(), ''); return bad; });
const used = 'const S=window.game.S(), n=Date.now(); S.round={at:n,n:3}; S.dog.lastAt=n; S.checkupAt=n; S.idioms.at.back=n; Object.assign(S.today,{treats:3,missionDone:true,surprise:true}); S.session.napUntil=n+30*60e3; window.game.save();';

const DO = {
  async tomorrow() {
    const { page: p, ctx, errors } = await open({ when: '2026-11-10T16:00:00' }); await jump(p, ctx, '2026-11-11T16:05:00'); await p.evaluate(used);
    await jump(p, ctx, '2026-11-10T16:20:00'); const a = await S(p, () => ({ day: window.game.S().today.date, treats: window.game.S().today.treats, mode: window.game.now().mode, nap: window.game.S().session.napUntil }));
    R.ok(a.mode === 'main' && !a.nap, `a nap begun "tomorrow" is over when the date is put right (${JSON.stringify(a)})`); R.ok(a.day === '2026-11-10' && a.treats === 3, 'the day has its right date and goes on as it was'); R.ok(!(await future(p)).length, 'no time lies ahead ' + await future(p));
    await jump(p, ctx, '2026-11-11T09:00:00'); R.ok(await S(p, () => window.game.S().today.date === '2026-11-11' && !window.game.S().today.treats), 'the next morning is a new day');
    R.ok(!errors.length, 'tomorrow: no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  async years() {
    const { page: p, ctx, errors } = await open({ when: '2036-11-10T16:00:00' }); await p.evaluate(used); const days = await S(p, () => window.game.S().days.length); await jump(p, ctx, '2026-11-10T16:00:00');
    const a = await S(p, () => ({ day: window.game.S().today.date, mode: window.game.now().mode, lv: window.game.S().level, days: window.game.S().days.length })); R.ok(a.mode === 'main' && a.day === '2026-11-10' && a.lv === 36 && a.days >= days, `a date ten years ahead leaves nothing behind (${JSON.stringify(a)})`); R.ok(!(await future(p)).length, 'no time lies ahead ' + await future(p));
    R.ok(!errors.length, 'years: no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  async hour() {
    const { page: p, ctx, errors } = await open({ when: '2026-11-10T16:00:00' }); await sleep(1500); await ctx.clock.setSystemTime(new Date('2026-11-10T15:00:00')); await sleep(3500); await ready(p);
    for (let i = 0; i < 5; i++) { await ctx.clock.fastForward(15e3); await sleep(100); } const w = await S(p, () => window.game.pace.why(3, { id: 'x' })); R.ok(w !== 'open', `an hour back with the game open: the events don't wait an hour (${w || 'may begin'})`);
    R.ok(!errors.length, 'hour: no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  // a level reached at the end of a mission; the game is closed before its window comes
  async level() {
    const { page: p, ctx, errors } = await open({}, 'S.hearts=0; S.level=28; S.levelsDue=[28]; S.stickers=S.stickers.slice(0,3);'); const n = await S(p, () => window.game.S().stickers.length);
    for (let i = 0; i < 40 && !await S(p, () => !!document.querySelector('.surprise.own')); i++) { await ctx.clock.fastForward(2000); await sleep(150); } R.ok(await S(p, () => !!document.querySelector('.surprise.own')), 'the present of a level waits by Lucky');
    await S(p, () => document.querySelector('.surprise.own').click()); await sleep(900); await closeModals(p); R.ok(await S(p, () => window.game.S().stickers.length) === n + 1 && !(await S(p, () => window.game.S().levelsDue.length)), 'and she gets it, once');
    await S(p, () => { const S = window.game.S(); S.level = 29; S.hearts = 314; window.game.feed('carrot'); }); await sleep(3500); const q = await S(p, () => [window.game.S().level, window.game.S().levelsDue, !!document.querySelector('.modal.show')].join());
    R.ok(/^30,,true/.test(q) || /^30,30/.test(q), `a level reached now shows its window (${q})`); R.ok(!errors.length, 'level: no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  async question() {
    const { page: p, ctx, errors } = await open(); await idle(p); await S(p, () => window.game.ask('superpower')).catch(() => {}); await sleep(900); let on = await S(p, () => !document.querySelector('#choices')?.hidden && window.game.now().ask);
    if (!on) { const id = await S(p, async () => { const m = await import('./js/dialogs.js'); const a = m.ASKS[0]; window.game.askById?.(a.id); return a.id; }); await sleep(1200); on = await S(p, () => window.game.now().ask); console.log('   asked', id); }
    R.ok(on, 'a question is on'); const text = await S(p, () => document.querySelector('.bubble').textContent); await hide(p, true); await sleep(500); await hide(p, false); await sleep(900);
    const b = await S(p, () => [document.querySelector('.bubble').classList.contains('show'), document.querySelector('.bubble').textContent]); R.ok(b[0] && b[1] === text, `back from another app the question is there again (${b[1].slice(0, 40)})`);
    R.ok(!errors.length, 'question: no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  // two copies: the one she has left doesn't write over the one she plays in
  async copies() {
    const { page: a, ctx, errors } = await open(); await sleep(300); await hide(a, true); const b = await ctx.newPage(); await b.goto(a.base); await ready(b); await b.evaluate(() => { const S = window.game.S(); S.level = 40; window.game.save(); }); await sleep(7000);
    R.ok(await b.evaluate(() => JSON.parse(localStorage.getItem('lucky-tamagotchi-v1')).level) === 40, 'the copy left open doesn\'t write over it'); await b.close(); await hide(a, false).catch(() => {}); await sleep(2200); await ready(a);
    R.ok(await S(a, () => window.game.S().level) === 40, 'and shows the later game when she comes back to it'); R.ok(!errors.length, 'copies: no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  async damaged() {
    for (const part of ['dog', 'days', 'session', 'settings', 'stats', 'today', 'playedMs', 'layout']) {
      const { page: p, ctx, errors } = await open(); await p.evaluate((part) => { const o = JSON.parse(localStorage.getItem('lucky-tamagotchi-v1')); o[part] = null; window.game.S().turbo = false; localStorage.setItem('x', JSON.stringify(o)); }, part);
      await ctx.addInitScript(() => { const x = localStorage.getItem('x'); if (x) { localStorage.setItem('lucky-tamagotchi-v1', x); localStorage.removeItem('x'); } }); await p.reload(); await ready(p); await sleep(400);
      R.ok(await S(p, () => window.game.S().level === 36 && !!document.querySelector('.lucky svg')) && !errors.length, `a save with a broken "${part}" still starts ${errors.slice(0, 1)}`); await ctx.close();
    }
  },
  // the storage was full and kept an old save; the phone's other storage has the later one
  async full() {
    const { page: p, ctx, errors } = await open(); await S(p, () => { const S = window.game.S(); S.level = 41; }); await ctx.clock.fastForward(61e3); await sleep(1500);
    await p.evaluate(() => { window.game.save(); const o = JSON.parse(localStorage.getItem('lucky-tamagotchi-v1')); o.level = 36; o.rev = 1; localStorage.setItem('x', JSON.stringify(o)); }); await sleep(400);
    await ctx.addInitScript(() => { const x = localStorage.getItem('x'); if (x) { localStorage.setItem('lucky-tamagotchi-v1', x); localStorage.removeItem('x'); } }); await p.reload(); await sleep(1500); await ready(p); await sleep(800);
    R.ok(await S(p, () => window.game.S().level) === 41, `the later game comes back from the other storage (${await S(p, () => window.game.S().level)})`); await p.reload(); await ready(p); R.ok(await S(p, () => window.game.S().level) === 41, 'and stays'); R.ok(!errors.length, 'full: no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  // strict breaks: a parent's Wake lifts the day's limit too
  async wake() {
    const { page: p, ctx, errors } = await open({}, 'S.settings.strict=true; S.playedMs[S.today.date]=130*60e3; S.today.dayWarned=true; S.today.dayWarnedAt=1;'); await sleep(1500); R.ok((await now(p)).mode === 'sleep', 'strict: after the day\'s limit he rests');
    await p.evaluate(() => document.querySelector('.gear-sleep').click()); await sleep(400); await p.fill('.pw', 'mango42'); await p.evaluate(() => document.querySelector('.pw-ok').click()); await sleep(700); await p.evaluate(() => document.querySelector('.wake').click()); await sleep(1800);
    R.ok((await now(p)).mode === 'main', 'a parent\'s Wake lifts it for today'); R.ok(!errors.length, 'wake: no errors ' + errors.slice(0, 2)); await ctx.close();
  },
};
const want = process.argv.slice(2);
await few(want.length ? want : Object.keys(DO), async (k) => { try { await DO[k](); } catch (e) { R.ok(false, `${k}: ${e.message.split('\n')[0]}`); } });
await R.end();
