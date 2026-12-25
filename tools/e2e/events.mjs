// Entering the worlds, and what comes by itself: the garden's tile in winter, quick double taps, a hole in the save;
// greetings cut off by a reload, windows that wait, the question that stays with its answers, the frog, the surprise.
//   node tools/e2e/events.mjs [tile holes twice light net born newyear after level frog surprise ask salad butterfly mood present world]
import { phone, setup, idle, sleep, tap, tapAt, shot, few, hitPoint, now, report } from './lib.mjs';

const R = report('events'), P = process.env.PICS;
const open = async (js = '', o = {}) => { const x = await phone(o); await setup(x.page, { level: 40, js: `S.settings.holidays=${!!o.hol}; S.today.wishSaid=true; ${js}`, ...o }); await idle(x.page); await x.page.evaluate(() => window.game.mind.wait(900e3)); return x; };
const act = (p, id) => tap(p, `#actions .act[data-id="${id}"]`), mode = async (p) => (await now(p)).mode, S = (p, f) => p.evaluate(`((S) => (${f}))(window.game.S())`);
const until = async (f, ms = 20e3) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await sleep(150); } return false; };
const said = (p) => p.evaluate(() => document.querySelector('#bubble.show')?.textContent.trim() || ''), modal = (p) => p.evaluate(() => (document.querySelector('.modal.show')?.textContent || '').trim());
const none = (e, k) => R.ok(!e.length, `${k}: no errors ${e.slice(0, 2)}`), bye = (p) => p.context().close();
const places = async (p) => { await act(p, 'collection'); await sleep(600); await p.evaluate(() => document.querySelector('.tab[data-t="places"]').click()); await sleep(600); };
const back = async (p) => { await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.game); };

const DO = {
  // "I tapped the first world and it didn't open": in winter its tile was a summer one, and she was there already
  async tile() {
    const { page: p, errors } = await open('', { when: '2026-12-25T12:00:00' }); await places(p); const src = await p.evaluate(() => document.querySelector('.tile[data-p="garden"] img').getAttribute('src'));
    R.ok(/snow/.test(src) && await p.evaluate(() => !!document.querySelector('.tile[data-p="garden"] .here')), 'tile: the garden has its snow, and says they are here'); if (P) await shot(p, 'ev-tile');
    await tap(p, '.tile[data-p="garden"]'); await sleep(700); R.ok(/here|where we are/i.test(await said(p)) && !(await now(p)).sheetOpen, 'tile: tapped, he answers: ' + await said(p));
    await sleep(2500); await places(p); await p.evaluate(() => document.querySelector('.tile[data-p="farm"]').scrollIntoView({ block: 'center' })); await sleep(300); await tap(p, '.tile[data-p="farm"]'); await sleep(900); R.ok(await S(p, 'S.bg') === 'farm', 'tile: another world opens'); await sleep(2000);
    await places(p); await tap(p, '.tile[data-p="garden"]'); await sleep(900); R.ok(await S(p, 'S.bg') === 'garden' && !(await now(p)).sheetOpen, 'tile: and back into the garden'); none(errors, 'tile'); await bye(p);
    const q = await open('S.level=1;', { when: '2026-12-25T12:00:00' }); await places(q.page); await tap(q.page, '.tile[data-p].locked'); await sleep(400); R.ok(/level \d/i.test(await q.page.evaluate(() => document.querySelector('.toast.show, #toast')?.textContent || '')), 'tile: a locked world says when it opens'); await bye(q.page);
  },
  async holes() {
    const { page: p, errors } = await open('S.bg="farm"; S.layout={garden:[null,{k:"decor",id:"hutch",x:20,y:70,s:1,f:0},undefined,{k:"decor",id:"ball"}],farm:null};'); await p.evaluate(() => window.game.save?.()); await back(p); await sleep(2500);
    R.ok(await p.evaluate(() => document.body.classList.contains('ready')), 'holes: a damaged list of decorations – the game starts'); await p.evaluate(() => window.game.showPlace('garden', 'garden')); await sleep(600); R.ok(await S(p, 'S.bg==="garden" && S.layout.garden.every((x) => x && x.id)'), 'holes: and the garden opens'); none(errors, 'holes'); await bye(p);
  },
  async twice() {
    const { page: p, errors } = await open(); const dbl = async (id, gap) => { const q = await hitPoint(p, `#actions .act[data-id="${id}"]`); await p.touchscreen.tap(...q); await sleep(gap); await p.touchscreen.tap(...q); await sleep(600); };
    for (const [id, gap] of [['collection', 90], ['collection', 220], ['play', 90], ['play', 250], ['dojo', 90]]) { const w = await S(p, 'JSON.stringify(S.wear)'); await dbl(id, gap); const n = await now(p); R.ok(n.sheetOpen && n.mode === 'main' && w === await S(p, 'JSON.stringify(S.wear)'), `twice: ${id} (${gap} ms) – it opens and stays`); await tap(p, '#sheet .x'); await sleep(700); }
    none(errors, 'twice'); await bye(p);
  },
  // closed at night, opened in the morning: the light is the morning's
  async light() {
    const { page: p, ctx, errors } = await open('S.settings.bedtime="23:00";', { when: '2026-11-10T19:30:00' }); const sky = () => p.evaluate(() => [...document.querySelectorAll('#bg image')].map((i) => i.getAttribute('href')).find((h) => /garden-/.test(h)) || ''); const a = await sky();
    await ctx.clock.setSystemTime(new Date('2026-11-11T10:06:00')); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(1500); const b = await sky(); R.ok(/night/.test(a) && /day/.test(b), `light: ${a.split('/')[1]} → ${b.split('/')[1]} at once`); none(errors, 'light'); await bye(p);
  },
  // a picture that can't come leaves no broken square, and comes with the network
  async net() {
    const { page: p, ctx } = await open(); await ctx.route(/gardenPond/, (r) => r.abort()); await p.evaluate(() => window.game.goLoc(1)); await sleep(1500); const n = await p.evaluate(() => [...document.querySelectorAll('#bg image')].filter((i) => i.style.visibility === 'hidden').length);
    await ctx.unroute(/gardenPond/); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(2200); R.ok(n > 0 && await p.evaluate(() => [...document.querySelectorAll('#bg image')].every((i) => i.style.visibility !== 'hidden')), `net: ${n} pictures didn't come, all there after the network`); await bye(p);
  },
  // her birthday: a reload in the middle of the greeting, and the card still comes; the day after it isn't said again
  async born() {
    const { page: p, ctx, errors } = await open('S.today.greeted=false; S.bdCard=0;', { when: '2027-01-07T11:00:00', hol: true }); await p.evaluate(() => { const s = window.game.S(); s.today.holidayHi = null; window.game.st.save(s); }); await back(p); await sleep(2500); R.ok(/birthday/i.test(await said(p)), 'born: he greets her'); await back(p); let hi = false;
    const ok = await until(async () => { hi ||= /birthday/i.test(await said(p)); return /thank/i.test(await modal(p)); }, 45e3); R.ok(hi && ok, 'born: after a reload the greeting and the card come'); if (P) await shot(p, 'ev-card'); await sleep(500); await tap(p, '.bd-card .btn'); await sleep(600); R.ok(await S(p, 'S.bdCard') === 2027, 'born: the card is written down when she has closed it');
    await ctx.clock.setSystemTime(new Date('2027-01-08T11:00:00')); await back(p); let again = false; for (let i = 0; i < 40; i++) { again ||= /blow out/i.test(await said(p)) || /thank/i.test(await modal(p)); await sleep(200); } R.ok(!again, 'born: the day after no candles again'); none(errors, 'born'); await bye(p);
  },
  // midnight with the game open: New Year comes by itself
  async newyear() {
    const { page: p, ctx, errors } = await open('S.settings.bedtime="03:00"; S.settings.wake="07:00";', { when: '2026-12-31T23:40:00', hol: true }); await sleep(9000); if (await mode(p) === 'sleep') { await tap(p, '.wake-him'); await sleep(1500); }
    await ctx.clock.setSystemTime(new Date('2027-01-01T00:00:05')); let ok = false; for (let i = 0; i < 520 && !ok; i++) { if (await mode(p) === 'sleep') await tap(p, '.wake-him'); await p.evaluate(() => { if (!window.__up) { window.__up = 1; } }); R.bad ||= /tonight/i.test(await said(p)) ? 'he said "tonight"' : ''; ok = /happy new year|10|ten/i.test(await said(p) + await p.evaluate(() => document.querySelector('.countdown, .cd-big')?.textContent || '')); if (i % 40 === 39) await tapAt(p, [200, 330]); await sleep(200); } R.ok(ok && !R.bad, 'newyear: the greeting comes at midnight ' + (R.bad || '')); none(errors, 'newyear'); await bye(p);
  },
  // a new level: its window waits until he has finished and she lets go of him
  async level() {
    const { page: p, errors } = await open('S.hearts=0;'); const r = await p.evaluate(() => { const q = document.querySelector('#lucky').getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height * 0.35]; });
    await p.mouse.move(...r); await p.mouse.down(); await p.evaluate(() => window.game.levelUp()); for (let i = 0; i < 16; i++) { await p.mouse.move(r[0] + (i % 2) * 24, r[1] + (i % 4) * 8); await sleep(200); } R.ok(!(await now(p)).modalOpen, 'level: not while she strokes him'); await p.mouse.up();
    R.ok(await until(async () => (await now(p)).modalOpen, 25e3), 'level: a little later, when all is quiet'); if (P) await shot(p, 'ev-level'); none(errors, 'level'); await bye(p);
    const q = await open(); await q.page.evaluate(() => { window.game.S().levelsDue = [41, 42, 43]; }); await sleep(1500); const n = () => q.page.evaluate(() => document.querySelector('.surprise.own i')?.textContent); await until(n, 40e3); R.ok(await n() === '3', 'level: the present on the grass says how many: ' + await n()); if (P) await shot(q.page, 'ev-present'); await bye(q.page);
  },
  async world() {
    const { page: p, errors } = await open('S.level=9; S.bg="garden";', {}); await p.evaluate(() => { window.game.S().levelsDue = [10]; window.game.S().level = 10; }); await until(() => p.evaluate(() => !!document.querySelector('.surprise.own')), 40e3); await tap(p, '.surprise.own'); await sleep(900); await tap(p, '.rv-gift'); await sleep(1200); if (P) await shot(p, 'ev-world');
    const b = await p.evaluate(() => document.querySelector('.rv-world')?.textContent || ''); await tap(p, '.rv-world'); await sleep(1200); R.ok(b && await S(p, 'S.bg') !== 'garden', 'world: an outfit and a world in one level – "' + b + '" takes them there'); none(errors, 'world'); await bye(p);
  },
  async frog() {
    const { page: p, errors } = await open(); await p.evaluate(() => window.game.frog()); await sleep(900); R.ok(!await S(p, 'S.today.frog'), 'frog: not met yet'); await tap(p, '.frog'); await sleep(500); R.ok(await S(p, 'S.today.frog') === true, 'frog: tapped – met'); none(errors, 'frog'); await bye(p);
  },
  // a wrong answer: the question comes back with the answers; ✕ lets her out
  async ask() {
    const { page: p, errors } = await open(); await p.evaluate(() => window.game.mind.riddle('flop')); await sleep(700); await tap(p, '.mind-thing.riddle'); await sleep(900); const q = await said(p);
    for (let i = 0; i < 3 && !await p.evaluate(() => document.querySelector('.choice.wrong')); i++) { const w = await p.evaluate(() => { const right = null; const b = [...document.querySelectorAll('.choice:not(.wrong)')]; return b.length; }); if (!w) break; await p.evaluate(() => {}); await tap(p, '.choice:not(.wrong)'); await sleep(500); }
    if (await p.evaluate(() => !!document.querySelector('.choice.wrong'))) { R.ok(await until(async () => (await said(p)) === q, 9000), 'ask: after "try again" the question is back: ' + q.slice(0, 40)); if (P) await shot(p, 'ev-ask'); await tap(p, '.ask-x'); await sleep(500); R.ok(!(await now(p)).ask && await p.evaluate(() => document.querySelector('.choices').hidden), 'ask: ✕ – no question any more'); } else R.ok(true, 'ask: the first answer was right');
    none(errors, 'ask'); await bye(p);
  },
  async salad() {
    const { page: p, errors } = await open(); await p.evaluate(() => window.game.stories.start('salad')); await sleep(1200); if (P) await shot(p, 'ev-salad'); R.ok(await act(p, 'back'), 'salad: there is ◀'); await sleep(700); const b = await p.evaluate(() => [...document.querySelectorAll('#actions .act')].map((x) => x.dataset.id).join()); R.ok(b.includes('collection') && !(await now(p)).busy, 'salad: and the usual bar comes back: ' + b); none(errors, 'salad'); await bye(p);
  },
  // she can't keep still: it helps her, and it doesn't go on for ever
  async butterfly() {
    const { page: p, errors } = await open(); await p.evaluate(() => window.game.stories.start('butterfly')); const t = Date.now(); let n = 0; while (Date.now() - t < 110e3 && (await now(p)).busy) { await tapAt(p, [200, 420]); n++; await sleep(900); } R.ok(Date.now() - t < 100e3, `butterfly: touched all the time it ends after ${((Date.now() - t) / 1000).toFixed(0)} s`); await sleep(500); R.ok(await mode(p) === 'main', 'butterfly: and all is as before'); none(errors, 'butterfly'); await bye(p);
  },
  // the surprise lies there while she washes him, and is still there after it
  async surprise() {
    const { page: p, errors } = await open('S.today.surprise=false;'); const has = () => p.evaluate(() => !!document.querySelector('.surprise:not(.own)')); await p.evaluate(() => window.game.surprise()); await sleep(3200); R.ok(await has(), 'surprise: it has come');
    await act(p, 'care'); await sleep(500); await act(p, 'wash'); await sleep(1400); R.ok(await p.evaluate(() => getComputedStyle(document.querySelector('.surprise:not(.own)')).pointerEvents) === 'none', 'surprise: out of the way during the bath'); await act(p, 'back'); await sleep(900); R.ok(await has(), 'surprise: still there'); await tap(p, '.surprise:not(.own)'); await sleep(700); R.ok((await now(p)).modalOpen, 'surprise: and it opens'); none(errors, 'surprise'); await bye(p);
  },
};
const want = process.argv.slice(2);
await few(want.length ? want : Object.keys(DO), async (k) => { try { await DO[k](); } catch (e) { R.ok(false, `${k}: ${e.message.split('\n')[0]}`); } });
await R.end();
