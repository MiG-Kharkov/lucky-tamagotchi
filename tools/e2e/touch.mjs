// Hand to paw, by a child's hand: a run of high fives, the high five in training, their own handshake (made up, done from
// memory, forgotten, left in the middle), the same place touched again and again, and the hairdryer.
//   node tools/e2e/touch.mjs [fives train shake both wrong ask out again tickle dryer]
import { phone, setup, idle, sleep, tap, tapAt, shot, few, now, report } from './lib.mjs';

const R = report('touch'), P = process.env.PICS, DEVICE = process.env.DEVICE || 'i15app';
const open = async (js = '') => { const x = await phone({ device: DEVICE }); await setup(x.page, { level: 12, js: `S.settings.holidays=false; S.today.wishSaid=true; S.trainedOnce=true; S.tricks={spin:5,jump:5}; ${js}` }); await idle(x.page); await x.page.evaluate(() => window.game.mind.wait(900e3)); return x; };
const at = async (p, fx, fy) => tapAt(p, await pt(p, fx, fy));
const pt = (p, fx, fy) => p.evaluate(([fx, fy]) => { const r = document.querySelector('#lucky').getBoundingClientRect(); return [r.x + r.width * fx, r.y + r.height * fy]; }, [fx, fy]);
const act = (p, id) => tap(p, `#actions .act[data-id="${id}"]`), mode = async (p) => (await now(p)).mode;
const said = (p) => p.evaluate(() => document.querySelector('#bubble.show .b-main')?.textContent || ''), cls = (p) => p.evaluate(() => document.querySelector('#lucky').className);
const st = (p) => p.evaluate(() => window.game.hands.state()), left = (p) => p.evaluate(() => document.querySelectorAll('.sh-pad, .sh-full, .sh-ring, .sh-arrow, .five-n, .care-steps, .care-tool:not(.away), .cr-wet').length);
const until = async (f, ms = 12e3) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await sleep(100); } return false; };
const none = (e, k) => R.ok(!e.length, `${k}: no errors ${e.slice(0, 2)}`);
const RP = [0.97, 0.56], LP = [0.03, 0.56], NOSE = [0.5, 0.5], TUM = [0.5, 0.8], EAR = [0.18, 0.3];
const swipe = async (p, dx, dy) => { const [x, y] = await pt(p, 0.5, 0.6); await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i < 7; i++) { await p.mouse.move(x + dx * i, y + dy * i); await sleep(16); } await p.mouse.up(); };
const row = async (p) => { await act(p, 'care'); await sleep(500); await act(p, 'train'); await sleep(900); await act(p, 'shake'); await sleep(500); };

const DO = {
  // the first tap on his paws is a five already; then the paw is up and waits; at eight he gives in
  async fives() {
    const { page: p, errors } = await open('S.fiveRuns=0;'); await p.evaluate(() => { window.slapped = 0; new MutationObserver(() => { if (/slap-/.test(document.querySelector('#lucky').className)) window.slapped++; }).observe(document.querySelector('#lucky'), { attributes: true }); }); await at(p, 0.44, 0.84); R.ok(await until(() => p.evaluate(() => window.slapped > 0), 1500), 'fives: the first tap on his paw is a slap'); let n = 1;
    for (; n < 8; n++) { if (!await until(() => p.evaluate(() => !!document.querySelector('.sh-ring')), 4000)) break; const c = await cls(p); if (n === 1 && P) await shot(p, 'touch-five'); await at(p, ...(/up-r/.test(c) ? RP : LP)); await sleep(70); }
    R.ok(n === 8, `fives: eight in a row by the raised paws (${n})`); await sleep(900); R.ok(/on fire|you win/.test(await said(p)), 'fives: he gives in: ' + await said(p));
    R.ok(await until(() => p.evaluate(() => !!document.querySelector('.mind-thing.offer'))), 'fives: after a good run he offers a handshake of their own'); await tap(p, '.mind-thing.offer'); await sleep(600); R.ok((await st(p))?.kind === 'record', 'fives: a tap on it starts one'); await act(p, 'back'); await sleep(400);
    await at(p, 0.44, 0.84); await sleep(5200); R.ok(await left(p) === 0 && !/up-/.test(await cls(p)) && await mode(p) === 'main', 'fives: left alone, he puts the paw down and all is as before'); none(errors, 'fives');
  },
  // in training the paw itself is as good as the bell, and it waits for her
  async train() {
    const { page: p, errors } = await open(); await act(p, 'care'); await sleep(500); await act(p, 'train');
    R.ok(await until(() => p.evaluate(() => /up-r/.test(document.querySelector('#lucky').className) && !!document.querySelector('.sh-ring')), 25e3), 'train: the paw goes up'); await sleep(1500); R.ok(/up-r/.test(await cls(p)), 'train: a second and a half later it is still up'); await at(p, ...RP); await sleep(250);
    R.ok(await p.evaluate(() => window.game.S().tricks.highfive === 1), 'train: a slap on it counts like the bell'); if (P) await shot(p, 'touch-train'); none(errors, 'train');
  },
  // made up by her, ended by him, done from memory
  async shake() {
    const { page: p, errors } = await open(); await row(p); await sleep(1300); if (P) await shot(p, 'touch-record'); await at(p, ...RP); await sleep(380); await at(p, ...NOSE); await sleep(380); await act(p, 'ok'); await sleep(250); R.ok(/Three moves/.test(await said(p)) && (await st(p)).m.length === 2, 'shake: two moves are too few');
    await swipe(p, 0, -13); await sleep(420); await swipe(p, 14, 0); await sleep(420); await at(p, ...EAR); await sleep(420); R.ok((await st(p)).m.join() === 'pawR,nose,up,side,ear', 'shake: he remembers taps and swipes: ' + (await st(p)).m);
    await act(p, 'ok'); await sleep(500); await act(p, 'spin'); await sleep(1800); R.ok((await st(p))?.kind === 'do', 'shake: with his ending chosen they do it together at once');
    await at(p, ...RP); await sleep(260); await at(p, ...NOSE); await sleep(260); await swipe(p, 0, -13); await sleep(260); await swipe(p, 14, 0); await sleep(260); await at(p, ...EAR); await sleep(1400); R.ok(await p.evaluate(() => window.game.S().shakes[0].n === 1 && window.game.S().stats.shakes === 1), 'shake: done, as fast as fingers go'); if (P) await shot(p, 'touch-done');
    await until(async () => await mode(p) === 'main'); R.ok(await mode(p) === 'main' && await left(p) === 0, 'shake: and all is as before'); none(errors, 'shake');
  },
  // two thumbs at once are one move; the sixth closes the list; ◀ from his ending gives the last one back
  async both() {
    const { page: p, errors } = await open(); await row(p); const a = await pt(p, ...RP), b = await pt(p, ...LP);
    await p.evaluate(([a, b]) => { const t = document.querySelector('.sh-full'), f = (type, id, [x, y]) => t.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 5, clientX: x, clientY: y })); f('pointerdown', 5, a); setTimeout(() => { f('pointerdown', 6, b); setTimeout(() => { f('pointerup', 5, a); f('pointerup', 6, b); }, 70); }, 40); }, [a, b]); await sleep(400);
    R.ok((await st(p)).m.join() === 'both', 'both: two thumbs at once are one move'); for (const q of [EAR, NOSE, TUM, RP, LP]) { await at(p, ...q); await sleep(250); } R.ok((await st(p)).m.length === 6, 'both: six is all he can hold'); await until(async () => /big finish/.test(await said(p)), 5000);
    await act(p, 'back'); await sleep(250); const s = await st(p); R.ok(s.m.length === 5 && !s.closed, 'both: ◀ from the endings gives one back'); await act(p, 'ok'); await sleep(450); await act(p, 'wink'); await sleep(1700); await at(p, ...RP); await sleep(200); await at(p, ...LP); await sleep(350); R.ok((await st(p)).i === 1, 'both: with one finger, one paw after the other will do'); none(errors, 'both');
  },
  // wrong ones cost nothing; he shows where, and wonders who she is
  async wrong() {
    const { page: p, errors } = await open('S.shakes=[{m:["pawR","down","nose"],end:"wink",n:1}];'); await row(p); await act(p, '0'); await sleep(400); R.ok(await p.evaluate(() => document.querySelectorAll('.sh-ring').length === 0), 'wrong: from memory, nothing glows at once'); await at(p, ...TUM); await sleep(600); R.ok(await p.evaluate(() => !!document.querySelector('.sh-ring')), 'wrong: after a wrong one the right place glows');
    await at(p, ...TUM); await sleep(600); await at(p, ...TUM); await sleep(500); R.ok(/really Liza/.test(await said(p)), 'wrong: three wrong ones: ' + await said(p)); await at(p, ...RP); await sleep(2700); R.ok(await p.evaluate(() => !!document.querySelector('.sh-arrow.down')), 'wrong: a hand shows which way to swipe'); await swipe(p, 0, 13); await sleep(300); await at(p, ...NOSE); await sleep(900); R.ok(await p.evaluate(() => window.game.S().shakes[0].n === 2), 'wrong: she can still finish it'); none(errors, 'wrong');
  },
  // once a day he holds out a paw himself: it can be taken or left
  async ask() {
    const { page: p, errors } = await open('S.shakes=[{m:["pawR","both","nose"],end:"wink",n:1}];'); await p.evaluate(() => window.game.hands.ask()); await sleep(500); if (P) await shot(p, 'touch-ask'); await sleep(8200); R.ok(await left(p) === 0 && !/up-/.test(await cls(p)), 'ask: nobody took it: the paw goes down, no word about it');
    await p.evaluate(() => window.game.hands.ask()); await sleep(500); await at(p, ...RP); await sleep(400); R.ok((await st(p))?.i === 1, 'ask: her tap on it is the first move already'); none(errors, 'ask');
  },
  // anything at the top, and a long pause, end it cleanly
  async out() {
    const { page: p, errors } = await open('S.shakes=[{m:["pawR","both","nose"],end:"wink",n:1}];');
    for (const b of ['#lvlCard', '#menuBtn']) { await p.evaluate(() => window.game.hands.perform(0)); await sleep(500); await tap(p, b); await sleep(600); R.ok(await mode(p) === 'main' && await left(p) === 0 && !/up-/.test(await cls(p)), `out: ${b} in the middle of it`); await p.evaluate(() => document.querySelector('#sheet .x')?.click()); await sleep(400); if (b === '#menuBtn') { await tap(p, b); await sleep(300); } await idle(p); }
    await p.evaluate(() => window.game.hands.record(1)); R.ok(await until(async () => await mode(p) === 'main', 42e3) && await left(p) === 0, 'out: she has gone away: he stops by himself'); none(errors, 'out');
  },
  // the same place again and again: each answer is a step further
  async again() {
    const { page: p, errors } = await open(); const seen = []; for (let i = 0; i < 5; i++) { await at(p, ...NOSE); await sleep(i === 4 ? 1300 : 800); seen.push(`${(await said(p)).slice(0, 22)}/${(await cls(p)).replace('lucky', '').trim()}`); if (i < 4) await sleep(800); }
    R.ok(/tickles|Achoo|gone/.test(seen[1]) && /hidenose/.test(seen[2]) && /Missed/.test(seen[3]) && /atglass/.test(seen[4]) && /even/.test(seen[4]), 'again: hey – paws over the nose – missed – he boops her: ' + seen.join(' → ')); if (P) await shot(p, 'touch-boop'); await sleep(3500);
    const tail = []; for (let i = 0; i < 4 && !/loaf/.test(tail.at(-1)); i++) { await at(p, 0.835, 0.83); await sleep(600); tail.push((await cls(p)).replace('lucky', '').trim()); await sleep(800); } R.ok(/chase/.test(tail.join()) && /loaf/.test(tail.at(-1)), 'again: his tail: he runs after it, and in the end sits on it: ' + tail.join(' → ')); none(errors, 'again');
  },
  // many quick taps on his tummy are still a tickle, a stroke is still a stroke
  async tickle() {
    const { page: p, errors } = await open(); await idle(p); await p.evaluate(() => { Math.random = () => 0.5; }); for (let i = 0; i < 9; i++) { await at(p, 0.5, 0.7); await sleep(110); } await sleep(500); R.ok(await p.evaluate(() => (window.game.S().stats.tickles || 0) === 1), 'tickle: quick taps on his tummy tickle him'); R.ok(await p.evaluate(() => !window.game.hands.running()), 'tickle: and start no high five'); none(errors, 'tickle');
  },
  // the third step of the bath
  async dryer() {
    const { page: p, errors } = await open('S.pet.clean=50;'); await act(p, 'care'); await sleep(500); await act(p, 'wash'); await sleep(1500);
    const zig = (i) => [0.16 + 0.68 * Math.abs(((i / 9) % 2) - 1), 0.12 + ((i * 0.011) % 0.8)], rub = async (on, max) => { await p.mouse.move(...await pt(p, 0.3, 0.3)); await p.mouse.down(); for (let i = 0; i < max && await on(); i++) { await p.mouse.move(...await pt(p, ...zig(i))); await sleep(48); } await p.mouse.up(); };
    await rub(() => p.evaluate(() => !document.querySelector('#lucky').classList.contains('wetfur')), 420); R.ok(await until(() => p.evaluate(() => document.querySelectorAll('.cr-wet').length === 7 && !!document.querySelector('.care-tool .dryer')), 4000), 'dryer: rinsed, he drips and the hairdryer is there'); await rub(() => false, 1);
    await rub(() => p.evaluate(() => document.querySelectorAll('.cr-wet').length > 3), 200); R.ok(await mode(p) === 'wash', 'dryer: half dry'); if (P) await shot(p, 'touch-dryer'); await rub(async () => await mode(p) === 'wash', 300); await sleep(300); R.ok(/fluffball/.test(await cls(p)), 'dryer: dry: a ball of fluff'); await sleep(3500);
    R.ok(await left(p) === 0 && await p.evaluate(() => window.game.S().stats.washes === 1 && !document.querySelector('#lucky').style.getPropertyValue('--fluff')), 'dryer: nothing left behind, one wash counted'); none(errors, 'dryer');
  },
};
await few(process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(DO), async (k) => { try { await DO[k](); } catch (e) { R.ok(false, `${k}: ${e.message.slice(0, 200)}`); } });
await R.end();
