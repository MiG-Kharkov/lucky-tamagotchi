// Leaving, hurrying, two thumbs: the ways out of the games and what a quick hand does.
//   node tools/e2e/exits.mjs [demo chain fingers double hunt last tired badges music]
import { phone, setup, idle, sleep, tap, shot, few, hitPoint, now, report } from './lib.mjs';

const R = report('exits'), P = process.env.PICS;
const open = async (js = '', o = {}) => { const x = await phone(o); await setup(x.page, { level: 40, js: `S.settings.holidays=false; ${js}` }); await idle(x.page); await x.page.evaluate(() => window.game.mind.wait(600e3)); return x; };
const start = async (p, id) => { await p.evaluate((id) => window.game.game(id), id); await sleep(700); await tap(p, '.g-start'); await sleep(700); };
const mode = async (p) => (await now(p)).mode;
const ev = (p, type, id, x, y) => p.evaluate(([type, id, x, y]) => { (type === 'pointerup' ? window : document.querySelector('.game canvas')).dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' })); }, [type, id, x, y]);

const DO = {
  // the first time each brain game shows itself: she can skip it and she can leave it
  async demo() {
    for (const device of ['i15app', 'se']) for (const id of ['bmem', 'bchain', 'bsquares', 'bwho']) {
      const { page: p, ctx, errors } = await open('S.howSeen=[];', { device }); await start(p, id); await sleep(700);
      const on = await p.evaluate(() => !!document.querySelector('.bg-shield')); let free = 0; for (let i = 0; i < 8; i++) { if (await hitPoint(p, '.bg-skip')) free++; await sleep(350); }
      if (P && device === 'i15app') await shot(p, 'exits-demo-' + id); R.ok(on && free === 8, `${id} ${device}: Skip can be tapped all the time (${free}/8)`);
      if (device === 'se') { await tap(p, '.bg-skip'); await sleep(700); R.ok(await p.evaluate(() => !document.querySelector('.bg-shield') && !document.querySelector('.g-info').hidden), `${id}: skipped, her own game is on`); }
      await tap(p, '.g-exit'); await sleep(700); R.ok(await mode(p) === 'main', `${id}: ✕ leaves it`); R.ok(!errors.length, `${id}: no errors ${errors.slice(0, 2)}`); await ctx.close();
    }
  },
  async chain() {
    const { page: p, errors } = await open('S.howSeen=["bchain"];'); await start(p, 'bchain'); let ok = 0;
    for (let i = 0; i < 3; i++) { const r = await p.evaluate(async () => { const t = document.querySelector('.ch-in').parentNode.textContent.replace('−', '-'), m = /(\d+)\s*([+\-×÷])\s*(\d+)/.exec(t), a = +m[1], b = +m[3], r = m[2] === '+' ? a + b : m[2] === '-' ? a - b : m[2] === '÷' ? a / b : a * b, k = (d) => document.querySelector(`.ch-key[data-k="${d}"]`).click(), w = String(r).split('').map((d) => (+d + 1) % 10); const z = (ms) => new Promise((o) => setTimeout(o, ms)), n = document.querySelectorAll('.ch-link').length; if (w[0] === 0) w[0] = 2; for (const d of w) { k(d); await z(60); } await z(120); for (const d of String(r)) { k(d); await z(60); } await z(300); return document.querySelectorAll('.ch-link').length === n + 1; }); if (r) ok++; await sleep(500); }
    R.ok(ok === 3, `chain: the right answer right after a wrong one counts (${ok} of 3)`); R.ok(!errors.length, 'chain: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  // thumb one, thumb two, thumb one goes: he follows the other
  async fingers() {
    const { page: p, errors } = await open(); await start(p, 'catch'); await sleep(400); await ev(p, 'pointerdown', 1, 90, 700); await sleep(100); await ev(p, 'pointerdown', 2, 300, 700); await sleep(100); await ev(p, 'pointerup', 1, 90, 700); await sleep(100);
    await ev(p, 'pointermove', 2, 330, 700); await sleep(900); const x = await p.evaluate(() => window.game.arcade().x); await ev(p, 'pointermove', 2, 80, 700); await sleep(900); const y = await p.evaluate(() => window.game.arcade().x); R.ok(x > 260 && y < 140, `the thumb that stayed leads him (${x.toFixed(0)} → ${y.toFixed(0)})`);
    await ev(p, 'pointerup', 2, 80, 700); await ev(p, 'pointerdown', 3, 250, 700); await sleep(900); R.ok(Math.abs(await p.evaluate(() => window.game.arcade().x) - 250) < 40, 'and a new touch works as ever'); R.ok(!errors.length, 'fingers: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  async double() {
    const { page: p, errors } = await open(); for (const id of ['catch', 'bwho']) { await p.evaluate((id) => window.game.game(id), id); await sleep(700); const b = await hitPoint(p, '.g-exit'); await p.touchscreen.tap(...b); await sleep(120); await p.touchscreen.tap(...b); await sleep(700); const n = await now(p); R.ok(n.mode === 'main' && !n.sheetOpen, `${id}: ✕ tapped twice opens nothing else`); await sleep(300); }
    R.ok(await tap(p, '.act[data-id="care"]'), 'and a moment later everything can be tapped'); R.ok(!errors.length, 'double: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  async hunt() {
    const { page: p, ctx, errors } = await open(); await p.evaluate(() => window.game.mission('pink')); await sleep(900); for (let i = 0; i < 6 && !await p.evaluate(() => !!document.querySelector('.m-slot')); i++) { await p.evaluate(() => document.querySelector('.m-btns .btn:not(:disabled)')?.click()); await sleep(700); }
    for (let i = 0; i < 14 && !await p.evaluate(() => !!document.querySelector('.m-pal')); i++) { await tap(p, '.m-slot:not(.on)'); await sleep(600); } R.ok(await p.evaluate(() => !!document.querySelector('.m-pal')), 'hunt: what did you find?'); if (P) await shot(p, 'exits-hunt');
    await tap(p, '.m-pal-x'); await sleep(400); R.ok(await p.evaluate(() => !document.querySelector('.m-pal') && document.querySelectorAll('.m-slot').length > 1), 'she can go back to look on'); R.ok(!errors.length, 'hunt: no errors ' + errors.slice(0, 2)); await ctx.close();
  },
  // ✕ in the moment between the last pair and the end card: the record is kept
  async last() {
    const { page: p, errors } = await open('S.games.level.memory="easy";'); await start(p, 'memory');
    await p.evaluate(async () => { const z = (ms) => new Promise((o) => setTimeout(o, ms)), by = {}; for (const c of document.querySelectorAll('.mem-card')) (by[c.querySelector('.mc-face').innerHTML] ||= []).push(c); window.__n = Object.keys(by).length; for (const pair of Object.values(by)) for (const c of pair) { c.click(); await z(430); } });
    await tap(p, '.g-exit'); await sleep(600); const b = await p.evaluate(() => [window.game.S().games.best['memory:easy'], window.__n].join()); R.ok(+b.split(',')[0] > 0, `memory: ✕ right after the last pair keeps the record (${b})`); R.ok(!errors.length, 'last: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  async tired() {
    const { page: p, errors } = await open('S.pet.energy=24;'); await start(p, 'catch'); await p.evaluate(() => { window.game.S().pet.energy = 12; window.game.arcade().A.turbo = 40; }); for (let i = 0; i < 40 && !await p.evaluate(() => !!document.querySelector('.g-done')); i++) await sleep(300);
    R.ok(await p.evaluate(() => !document.querySelector('.g-again') && /tired/i.test(document.querySelector('.game-card').textContent)), 'too tired for another one: the card says why'); if (P) await shot(p, 'exits-tired'); R.ok(!errors.length, 'tired: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  async badges() {
    const { page: p, errors } = await open('S.badges=[]; S.dreams=[];'); await tap(p, '.act[data-id="collection"]'); await sleep(500); await p.evaluate(() => document.querySelector('.tab[data-t="badges"]').click()); await sleep(400); await tap(p, '.badge[data-how]'); await sleep(500); R.ok(await p.evaluate(() => document.querySelector('.toast.show')?.textContent.length > 6), `a badge she hasn't got says how (${await p.evaluate(() => document.querySelector('.toast').textContent)})`); if (P) await shot(p, 'exits-badge');
    for (const t of ['dreams', 'stickers']) { await p.evaluate((t) => document.querySelector(`.tab[data-t="${t}"]`).click(), t); await sleep(350); R.ok(await p.evaluate(() => document.querySelector('.sheet-body .center br, #sheet .muted br') !== null), `${t}: how to get more`); if (P) await shot(p, 'exits-' + t); }
    await p.evaluate(() => document.querySelector('.tab[data-t="outfits"]').click()); await sleep(400); const w = await p.evaluate(() => { const b = [...document.querySelectorAll('.tile[data-w]:not(.locked)')].find((x) => x.dataset.w && !x.classList.contains('sel')), id = b.dataset.w; b.click(); document.querySelector(`.tile[data-w="${id}"]`).click(); return [id, JSON.stringify(window.game.S().wear)]; }); R.ok(w[1].includes(w[0]), 'an outfit tapped twice quickly stays on'); R.ok(!errors.length, 'badges: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
};
const want = process.argv.slice(2);
await few(want.length ? want : Object.keys(DO), async (k) => { try { await DO[k](); } catch (e) { R.ok(false, `${k}: ${e.message.split('\n')[0]}`); } });
await R.end();
