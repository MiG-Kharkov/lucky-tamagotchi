// Nothing is closed to her: the phone has its own limits, Lucky only suggests. And the parents' strict breaks still work.
//   node tools/e2e/limits.mjs [play night bedtime tali dojo strict old]
import { phone, setup, idle, sleep, tap, few, closeModals, report } from './lib.mjs';

const R = report('limits'), P = process.env.PICS;
// a long time in short jumps (each timer once a jump: running all of them, frames too, takes minutes)
const pass = async (ctx, ms) => { for (let t = 0; t < ms; t += 20e3) { await ctx.clock.fastForward(Math.min(20e3, ms - t)); await sleep(70); } };
const mode = (p) => p.evaluate(() => window.game.now().mode);
const open = async (o, js = '') => { const x = await phone(o); await setup(x.page, { level: 36, js: `S.settings.holidays=false; S.dog.met=true; ${js}` }); return x; };
const DO = {
  // an hour of play: he suggests a break, stays awake, and there is always one more game
  async play() {
    const { page: p, ctx, errors } = await open({}, 'S.session.activeMs=24.8*60e3; S.dog.day=S.today.date; S.dog.n=9; S.today.stories=9; S.surpriseAt=Date.now();'); await idle(p);
    let said = ''; for (let i = 0; i < 90 && !said; i++) { if (i % 3 === 0) await p.touchscreen.tap(30, 640); await pass(ctx, 5000); await sleep(120); said = await p.evaluate(() => (window.game.S().session.activeMs < 5 * 60e3 ? 'yes' : '')); }
    R.ok(said && await mode(p) === 'main', 'after 25 minutes he only suggests a break, and is awake');
    await p.evaluate(() => { const S = window.game.S(); S.playedMs[S.today.date] = 5 * 3600e3; S.round = { at: Date.now(), n: 9 }; }); await pass(ctx, 4000);
    R.ok(await mode(p) === 'main', 'after five hours too');
    await idle(p); await closeModals(p); await tap(p, '.act[data-id="play"]'); await sleep(500);
    R.ok(await p.evaluate(() => document.querySelectorAll('.game-item:disabled').length === 0 && !/⏳/.test(document.querySelector('#sheet').textContent)), 'every game can be started after nine games');
    await tap(p, '.sheet .x'); await sleep(500);
    await p.evaluate(() => { window.game.S().pet.energy = 12; window.game.game('run'); }); await sleep(700);
    R.ok(await p.evaluate(() => !!document.querySelector('.act.point[data-id="nest"]')), 'too tired: he shows his nest');
    await p.evaluate(() => { const S = window.game.S(); S.pet.energy = 80; S.pet.hunger = 10; window.game.game('run'); }); await sleep(700);
    R.ok(await p.evaluate(() => !!document.querySelector('.act.point[data-id="feed"]')), 'too hungry: he shows the food');
    for (const id of ['slide', 'thieves', 'cookies', 'bwho', 'memory', 'simon']) { await p.evaluate((k) => { const S = window.game.S(); S.pet.energy = 5; S.pet.hunger = 5; window.game.game(k); }, id); await sleep(600); R.ok(await p.evaluate(() => !!document.querySelector('.game-card .g-start')), `${id} is open even then`); await tap(p, '.g-cancel'); await sleep(500); }
    R.ok(!errors.length, 'play: no errors ' + errors.slice(0, 2));
  },
  // opened at night he sleeps; she can wake him, he stays while she is there and lies down again when she is gone
  async night() {
    const { page: p, ctx, errors } = await open({ when: '2026-11-10T22:40:00' }); await sleep(600);
    R.ok(await mode(p) === 'sleep', 'at night he sleeps'); if (P) await p.screenshot({ path: `${process.env.SHOTS || '.'}/lim-night.png`, scale: 'css' });
    R.ok(await tap(p, '.wake-him'), 'she can wake him'); await sleep(2200);
    R.ok(await mode(p) === 'main', 'he is up'); if (P) await p.screenshot({ path: `${process.env.SHOTS || '.'}/lim-woken.png`, scale: 'css' });
    await p.reload(); await sleep(1500); R.ok(await mode(p) === 'main', 'and after a reload too');
    for (let i = 0; i < 10; i++) { await p.touchscreen.tap(40, 600); await pass(ctx, 3 * 60e3); if (i === 6) R.ok(await mode(p) === 'main', 'and up while she is with him (20 minutes on)'); }
    await pass(ctx, 24 * 60e3); await sleep(500);
    R.ok(await mode(p) === 'sleep', 'she is gone: he sleeps again');
    R.ok(!errors.length, 'night: no errors ' + errors.slice(0, 2));
  },
  // the clock reaches his bedtime in the middle of a bath: nothing breaks off
  async bedtime() {
    const { page: p, ctx, errors } = await open({ when: '2026-11-10T21:59:20' }); await idle(p);
    await tap(p, '.act[data-id="care"]'); await sleep(400); await tap(p, '.act[data-id="wash"]'); await sleep(600);
    for (let i = 0; i < 8; i++) { await p.touchscreen.tap(200, 520); await pass(ctx, 10e3); }
    R.ok(await p.evaluate(() => new Date().getHours()) === 22 && await mode(p) !== 'sleep', `bedtime during a bath: he is still up (${await mode(p)})`);
    await p.evaluate(() => document.querySelector('#actions .back')?.click()); await sleep(500);
    await pass(ctx, 32 * 60e3); await sleep(400); R.ok(await mode(p) === 'sleep', 'and goes to sleep when she has stopped');
    R.ok(!errors.length, 'bedtime: no errors ' + errors.slice(0, 2));
  },
  async tali() {
    const { page: p, errors } = await open({}); await idle(p); await p.evaluate(() => window.game.mind.wait(600e3));
    await tap(p, '.act[data-id="play"]'); await sleep(500); await p.evaluate(() => document.querySelector('.tali-item').scrollIntoView({ block: 'center' })); await sleep(200);
    R.ok(await tap(p, '.tali-item'), 'she can call Tali from the games');
    let list = false; for (let i = 0; i < 40 && !list; i++) { await sleep(500); list = await p.evaluate(() => document.querySelectorAll('#sheet .game-item').length === 8); }
    R.ok(list, 'he comes and the eight games are there'); if (P) await p.screenshot({ path: `${process.env.SHOTS || '.'}/lim-tali.png`, scale: 'css' });
    await sleep(500); await p.evaluate(() => document.querySelector('.game-item[data-id="photo"]').scrollIntoView({ block: 'center' })); await sleep(200); // (it may lie below the edge, and the sheet is still coming up)
    const hit = await tap(p, '.game-item[data-id="photo"]'); let on = false; for (let i = 0; i < 24 && !on; i++) { await sleep(250); on = await mode(p) === 'together'; } R.ok(hit && on, `the one she picks starts (${await mode(p)})`);
    await tap(p, '.tg-x, .tg-exit, .tg-close, [aria-label="close"]'); await sleep(1500); await idle(p);
    await tap(p, '.act[data-id="tali"]'); await sleep(500); R.ok(await tap(p, '.act[data-id="together"]'), 'and another one after it'); const t0 = Date.now(); let again = false; for (let i = 0; i < 24 && !again; i++) { await sleep(250); again = await p.evaluate(() => document.querySelectorAll('#sheet .game-item').length === 8); }
    R.ok(again, `the list opens again (${Date.now() - t0} ms)${again ? '' : ' ' + await p.evaluate(() => JSON.stringify([window.game.now(), document.querySelector('#scene').className, document.querySelector('#actions').className, document.querySelector('#actions').innerText.slice(0, 80), document.querySelector('.bubble')?.innerText.slice(0, 80)]))}`);
    R.ok(!errors.length, 'tali: no errors ' + errors.slice(0, 2));
  },
  async dojo() {
    const { page: p, errors } = await open({}, 'S.today.missionDone=true; S.today.missionsDone=[]; S.today.quiz=3;'); await idle(p);
    await tap(p, '.act[data-id="dojo"]'); await sleep(500); R.ok(await p.evaluate(() => document.querySelectorAll('.m-pick').length === 2), 'another mission after today\'s');
    await tap(p, '.sheet .x'); await sleep(500);
    R.ok(!errors.length, 'dojo: no errors ' + errors.slice(0, 2));
  },
  async strict() {
    const { page: p, ctx, errors } = await open({}, 'S.settings.strict=true; S.round={at:Date.now(),n:3}; S.session.activeMs=23.9*60e3;'); await idle(p);
    await tap(p, '.act[data-id="play"]'); await sleep(500);
    R.ok(await p.evaluate(() => document.querySelectorAll('.game-item:disabled').length > 5), 'strict: games come in rounds'); await tap(p, '.sheet .x'); await sleep(400);
    for (let i = 0; i < 24 && await mode(p) !== 'sleep'; i++) { await p.touchscreen.tap(30, 640); await pass(ctx, 10e3); }
    R.ok(await mode(p) === 'sleep' && await p.evaluate(() => !document.querySelector('.wake-him')), 'strict: he rests after 25 minutes, and only a grown-up wakes him');
    R.ok(!errors.length, 'strict: no errors ' + errors.slice(0, 2));
  },
  // a save from before: free, unless the parents had made the limits tighter
  async old() {
    for (const [js, want] of [['', false], ['S.settings.sessionMin=15;', true], ['S.settings.dailyMax=60;', true], ['S.settings.sessionMin=45; S.settings.gamesPerRound=6;', false]]) {
      const { page: p, ctx } = await phone(); await setup(p, { js }); await p.evaluate(() => { const S = window.game.S(); S.v = 3; delete S.settings.strict; window.game.save(); }); await p.reload(); await sleep(900);
      R.ok(await p.evaluate(() => window.game.S().settings.strict) === want, `a save with ${js || 'the usual limits'} → strict ${want}`); await ctx.close();
    }
  },
};
const only = process.argv.slice(2);
await few(Object.keys(DO).filter((k) => !only.length || only.includes(k)), (k) => DO[k]().catch((e) => R.ok(false, `${k}: ${e.message.split('\n')[0]}`)));
await R.end();
