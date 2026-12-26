// His care, by a child's hand: food held too long, the sponge under the finger, buttons outside the bar in the middle of
// it, a quick second tap, a child who only looks.
//   node tools/e2e/care.mjs [food sponge out twice trick ring sign show nest slow aurora]
import { phone, setup, idle, sleep, tap, tapAt, shot, few, hitPoint, now, report } from './lib.mjs';

const R = report('care'), P = process.env.PICS;
const open = async (js = '', o = {}) => { const x = await phone(o); await setup(x.page, { level: 40, js: `S.settings.holidays=false; S.today.wishSaid=true; ${js}`, ...o }); await idle(x.page); await x.page.evaluate(() => window.game.mind.wait(900e3)); return x; };
const act = (p, id) => tap(p, `#actions .act[data-id="${id}"]`), mode = async (p) => (await now(p)).mode, bar = (p) => p.evaluate(() => [...document.querySelectorAll('#actions .act')].map((b) => b.dataset.id).join());
const care = async (p, id) => { if (!(await bar(p)).includes('wash')) await act(p, 'care'); await sleep(450); if (id) await act(p, id); };
const said = (p) => p.evaluate(() => document.querySelector('#bubble:not([hidden])')?.textContent.trim() || '');
const box = (p, s = '#lucky') => p.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && { x: r.x, y: r.y, w: r.width, h: r.height }; }, s);
const at = async (p, fx, fy) => { const r = await box(p); return [r.x + r.w * fx, r.y + r.h * fy]; };
const until = async (f, ms = 20e3) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await sleep(150); } return false; };
const none = (e, k) => R.ok(!e.length, `${k}: no errors ${e.slice(0, 2)}`);
const rub = async (p, on, max = 200) => { const r = await box(p); await p.mouse.move(r.x + r.w * 0.2, r.y + r.h * 0.3); await p.mouse.down(); for (let i = 0; i < max && await on(); i++) { const row = Math.floor(i / 12) % 8, k = i % 12, f = row % 2 ? 1 - k / 11 : k / 11; await p.mouse.move(r.x + r.w * (0.08 + 0.84 * f), r.y + r.h * (0.1 + 0.8 * row / 7)); await sleep(48); } await p.mouse.up(); };

const DO = {
  // she holds the food and the bar would go back to the usual one: it stays in her hand, and it goes when she lets go
  async food() {
    const { page: p, errors } = await open('S.pet.hunger=40;'); await care(p, 'feed'); await sleep(500); const id = (await bar(p)).split(',')[1], q = await hitPoint(p, `#actions .act[data-id="${id}"]`), to = await at(p, 0.5, 0.55);
    await p.mouse.move(...q); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(q[0], q[1] - i * 20); await sleep(30); } R.ok(await p.evaluate(() => !!document.querySelector('.food-hand')), 'food: it is in her hand');
    await sleep(41e3); R.ok((await bar(p)).includes(id), 'food: the row waits while she holds it');
    await p.evaluate(() => { document.querySelector('#actions').innerHTML = ''; }); await p.mouse.move(...to, { steps: 5 }); await p.mouse.up(); await sleep(1500); // even with the button gone
    R.ok(await p.evaluate(() => !document.querySelector('.food-hand') && window.game.S().pet.hunger > 41), 'food: he eats it, nothing hangs in the air'); none(errors, 'food'); await p.context().close();
  },
  // the point of his picture under the finger, with the camera near (Safari counted it wrongly)
  async sponge() {
    const { page: p, errors } = await open('S.pet.clean=40;'); await care(p, 'wash'); await sleep(2400); const pts = [[0.3, 0.7], [0.7, 0.72]]; let far = 0;
    await p.mouse.move(...await at(p, ...pts[0])); await p.mouse.down();
    for (const [fx, fy] of pts) { await p.evaluate(() => document.querySelectorAll('.cr-one').forEach((x) => x.remove())); for (let i = 0; i < 12; i++) { await p.mouse.move(...await at(p, fx + (i % 2) * 0.02, fy)); await sleep(60); } const d = await p.evaluate(([x, y]) => { const o = [...document.querySelectorAll('.cr-one')].filter((e) => e.dataset.y !== '24').map((e) => Math.hypot(e.dataset.x - x, e.dataset.y - y)); return o.length ? Math.max(...o) : 999; }, [fx * 200, fy * 210]); far = Math.max(far, d); }
    await p.mouse.up(); R.ok(far < 16, `sponge: the foam comes under the finger (${far.toFixed(0)} of 200 off)`); if (P) await shot(p, 'care-foam');
    const held = (id) => p.evaluate((k) => !!document.querySelector(`.bath-act[data-id="${k}"].held`), id); await rub(p, async () => !await held('shower') && await mode(p) === 'wash', 220); await rub(p, async () => await mode(p) === 'wash', 330); await sleep(900);
    R.ok(await mode(p) === 'main' && await p.evaluate(() => window.game.S().pet.clean > 95), 'sponge: soaped and rinsed, he is clean'); none(errors, 'sponge'); await p.context().close();
  },
  // every kind of care, and the buttons at the top in the middle of it
  async out() {
    const { page: p, errors } = await open('S.tricks={spin:5,jump:5,bow:5}; S.trainedOnce=true; S.nest=["hay","flower","bear"];');
    for (const k of ['wash', 'brush', 'nest', 'train', 'checkup']) for (const b of ['#lvlCard', '#menuBtn']) {
      if (k === 'checkup') await p.evaluate(() => window.game.checkup()); else await care(p, k); await sleep(k === 'checkup' ? 1500 : 1300);
      const m = await mode(p); await tap(p, b); await sleep(700);
      const s = await p.evaluate(() => ({ m: window.game.now().mode, open: !!document.querySelector('.sheet-wrap.show, #sheetWrap.show, #menu.show, #menu:not([hidden])'), left: document.querySelectorAll('.care-tool:not(.away), .cr-wet, .how-hand, .vet-spot, .nest-pad').length }));
      R.ok(m !== 'main' && s.m === 'main' && s.open && !s.left, `out: ${b} works in the middle of ${k} (${m}→${s.m}, left ${s.left})`);
      await p.evaluate(() => { document.querySelector('#sheet .x')?.click(); }); await sleep(300); if (b === '#menuBtn') await tap(p, b); await idle(p); await sleep(400);
    }
    none(errors, 'out'); await p.context().close();
  },
  // two quick taps on a button that opens a new bar: the second doesn't land on what has come under the finger
  async twice() {
    const { page: p, errors } = await open('S.tricks={spin:5}; S.trainedOnce=true; S.nest=["hay","flower","bear"]; S.pet.hunger=50;'); const h = () => p.evaluate(() => window.game.S().stats.feeds || 0);
    const dbl = async (id) => { const q = await hitPoint(p, `#actions .act[data-id="${id}"]`); await p.touchscreen.tap(...q); await sleep(130); await p.touchscreen.tap(...q); await sleep(700); };
    await dbl('care'); R.ok((await bar(p)).includes('wash') && await mode(p) === 'main', 'twice: Lucky – only his row'); const f = await h(); await dbl('feed'); R.ok(await h() === f, 'twice: Feed – nothing eaten yet'); const id = (await bar(p)).split(',')[2]; await p.evaluate(() => { window.game.S().pet.hunger = 30; }); await dbl(id); await sleep(900); R.ok(await h() - f >= 1, 'twice: food itself can be tapped as fast as she likes'); await act(p, 'back'); await sleep(500);
    await dbl('nest'); R.ok(await mode(p) === 'nest' && await p.evaluate(() => !document.querySelector('.nest-calm')), 'twice: Nest – it is open, nothing chosen yet'); none(errors, 'twice'); await p.context().close();
  },
  // the last click of a new trick, and ◀ at once: it is learned
  async trick() {
    const { page: p, errors } = await open('S.tricks={spin:4}; S.trainedOnce=true;'); await care(p, 'train'); await sleep(900);
    const ok = await until(() => p.evaluate(() => window.game.S().tricks.spin >= 5 || (/\bpirouette\b/.test(document.querySelector('#lucky').className) && document.querySelector('#actions .clicker')?.click(), false)), 60e3); if (!ok) { const s = await bar(p); R.ok(false, 'trick: could not click it ' + s); }
    await act(p, 'back'); await sleep(900); R.ok(await p.evaluate(() => window.game.S().tricks.spin >= 5) && await mode(p) === 'main', 'trick: ◀ right after the fifth click keeps it'); await sleep(1500); R.ok(await mode(p) === 'main', 'trick: nothing goes on after it'); none(errors, 'trick'); await p.context().close();
  },
  // the check-up: anywhere inside the ring counts
  async ring() {
    const { page: p, errors } = await open(); await p.evaluate(() => window.game.checkup()); const st = () => p.evaluate(() => window.game.checkupState()); await until(async () => (await st())?.ready); await tap(p, '.vet-scale'); let i = 0;
    for (const [k, dx, dy] of [['teeth', 0, -20], ['ears', 20, 4], ['heart', -20, 0]]) { await until(async () => (await st())?.ready && !!await box(p, '.vet-spot')); await sleep(400); const r = await box(p, '.vet-spot'), step = (await st()).step; await tapAt(p, [r.x + r.w / 2 + dx, r.y + r.h / 2 + dy]); await sleep(500); if ((await st())?.step !== step) i++; else R.ok(false, `ring: the edge of ${k} is refused`); }
    R.ok(i === 3, `ring: the edge of the ring counts too (${i} of 3)`); none(errors, 'ring'); await p.context().close();
  },
  // his "?" tapped with his row open
  async sign() {
    const { page: p, errors } = await open(); await p.evaluate(() => window.game.mind.riddle('flop')); await sleep(700); await care(p); R.ok(await tap(p, '.mind-thing.riddle'), 'sign: the "?" is still there'); await sleep(900);
    R.ok(await p.evaluate(() => !!document.querySelector('.choice')), 'sign: the question comes with its answers'); none(errors, 'sign'); await p.context().close();
  },
  async show() {
    const { page: p, errors } = await open('S.tricks={spin:5,jump:5,bow:5,stand:5}; S.trainedOnce=true;'); await care(p, 'train'); await sleep(500); await act(p, 'show'); await sleep(500); await act(p, 'spin'); await sleep(200); await act(p, 'go'); await sleep(500);
    R.ok(/three/i.test(await said(p)) && await mode(p) === 'main', 'show: Start with one trick – he says how many'); await act(p, 'jump'); await sleep(200); await act(p, 'bow'); await sleep(200); await act(p, 'go'); await sleep(700); R.ok(await mode(p) === 'show', 'show: with three it starts');
    R.ok(await until(async () => await mode(p) === 'main', 30e3), 'show: it ends'); await sleep(300); const b = await bar(p); R.ok(b.includes('back') && !b.includes('go') && await p.evaluate(() => !document.querySelector('.care-steps')), 'show: and the tricks are back in the bar: ' + b); none(errors, 'show'); await p.context().close();
  },
  // he has just woken in his nest and she taps Sleep again: it isn't closed over her
  async nest() {
    const { page: p, errors } = await open('S.nest=["hay","flower","bear"]; S.pet.energy=30;'); await care(p, 'nest'); await sleep(900); await act(p, 'sleep'); const st = () => p.evaluate(() => window.game.nest?.state?.() || null);
    await until(async () => (await p.evaluate(() => !!document.querySelector('.dream'))), 30e3); await until(async () => !(await st())?.asleep, 30e3); if (await mode(p) === 'nest') { await act(p, 'sleep'); await sleep(5200); R.ok(await mode(p) === 'nest', 'nest: Sleep again – he sleeps on, the nest stays'); } else R.ok(true, 'nest: it had closed by itself'); none(errors, 'nest'); await p.context().close();
  },
  // a child who only looks: one more word about what to do (in the bath two), then it ends with a kind one
  async slow() {
    const { page: p, errors } = await open(); for (const [k, re] of [['wash', /soap/i], ['brush', /brush/i]]) { await care(p, k); const t = Date.now(); await sleep(9000); await p.evaluate(() => { document.querySelector('#bubble').textContent = ''; }); const again = await until(async () => re.test(await said(p)), 9000); R.ok(again && await mode(p) === k, `slow: ${k} – he says it once more (${((Date.now() - t) / 1000).toFixed(0)} s)`); const over = await until(async () => await mode(p) === 'main', k === 'wash' ? 36e3 : 16e3); await sleep(300); R.ok(over && /another time|later/i.test(await said(p)), `slow: ${k} – ends with a kind word after ${((Date.now() - t) / 1000).toFixed(0)} s`); await sleep(2500); }
    none(errors, 'slow'); await p.context().close();
  },
};
const want = process.argv.slice(2);
await few(want.length ? want : Object.keys(DO), async (k) => { try { await DO[k](); } catch (e) { R.ok(false, `${k}: ${e.message.split('\n')[0]}`); } });
await R.end();
