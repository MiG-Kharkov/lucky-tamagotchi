// Lucky's mind: every wish runs to its end and leaves nothing behind, the things he shows open the right care, the
// ball flies, he comes when called, his tastes and signals fill the book, and nothing changes the balance.
import { few, phone, setup, sleep, idle, tap, hitPoint, tapAt, closeModals, shot, report } from './lib.mjs';
const R = report('mind');
const clean = (p) => p.evaluate(() => ({ things: document.querySelectorAll('.mind-thing:not(.gone), .mind-ball:not(.gone)').length, far: document.querySelector('#lucky').style.getPropertyValue('--far'), left: document.querySelector('#lucky').style.left, cls: document.querySelector('#lucky').className }));

async function wishes() {
  const { page: p, errors } = await phone(); await setup(p, { level: 40 });
  const names = await p.evaluate(() => game.mind.wishes);
  for (const id of names) {
    if (id === 'dog' || id === 'ball') continue;
    await idle(p);
    await p.evaluate((w) => { game.mind.wait(60e3); game.mind.want(w); }, id);
    await sleep(2600);
    if (process.env.PICS) await shot(p, 'mind-' + id);
    for (let i = 0; i < 40; i++) { const c = await clean(p); if (!c.far && !c.left && !c.things) break; await sleep(500); }
    const c = await clean(p);
    R.ok(!c.far && !c.left && !c.things && !/atglass|itchy|flop|loaf/.test(c.cls), `${id}: over, all put back ${JSON.stringify(c)}`);
  }
  R.ok(!errors.length, `wishes: no errors ${errors.slice(0, 2)}`);
}
async function answers() {
  const { page: p, errors } = await phone(); await setup(p, { level: 40, js: 'S.pet.hunger=30;S.pet.clean=35;S.pet.energy=30;' });
  for (const [wish, thing, want] of [['bowl', '.mind-thing.bowl', () => !!document.querySelector('.food-act')], ['itch', '.mind-thing.itch', () => document.querySelector('#scene').classList.contains('brushing')], ['sleepy', '.mind-thing.nap', () => [...document.querySelectorAll('.act .a-name')].some((x) => /Leaves/.test(x.textContent))]]) {
    await idle(p);
    await p.evaluate((w) => { game.mind.wait(90e3); game.mind.want(w); }, wish);
    await p.waitForSelector(thing, { timeout: 9000 }).catch(() => 0);
    await sleep(700);
    if (process.env.PICS) await shot(p, 'mind-ans-' + wish);
    R.ok(await tap(p, thing), `${wish}: the thing can be tapped`);
    await sleep(900);
    R.ok(await p.evaluate(want), `${wish}: a tap opens its care`);
    if (process.env.PICS) await shot(p, 'mind-open-' + wish);
    await tap(p, '.act.back'); await sleep(1500);
  }
  R.ok(!errors.length, `answers: no errors ${errors.slice(0, 2)}`);
}
async function ball() {
  const { page: p, errors } = await phone(); await setup(p, { level: 40 });
  await idle(p);
  const h0 = await p.evaluate(() => game.S().hearts + game.S().level * 1000);
  await p.evaluate(() => game.mind.ball(false));
  let n = 0;
  for (let i = 0; i < 11; i++) {
    await p.waitForSelector('.mind-ball.wait', { timeout: 6000 }).catch(() => 0);
    const at = await hitPoint(p, '.mind-ball');
    if (!at) break;
    if (i % 3 === 0) await tapAt(p, at);
    else { // a flick up and to a side
      await p.evaluate(([x, y, dx]) => { const b = document.querySelector('.mind-ball'), o = (t, X, Y) => b.dispatchEvent(new PointerEvent(t, { clientX: X, clientY: Y, bubbles: true, pointerId: 9 })); o('pointerdown', x, y); setTimeout(() => o('pointerup', x + dx, y - 150), 90); }, [...at, i % 2 ? 70 : -60]);
    }
    if (i === 1 && process.env.PICS) { await sleep(420); await shot(p, 'mind-ball-fly'); }
    await sleep(500);
    n = Number(await p.evaluate(() => document.querySelector('.ball-n')?.textContent || 0));
  }
  await sleep(900); n = Number(await p.evaluate(() => document.querySelector('.ball-n')?.textContent || 0));
  R.ok(n >= 10, `ball: ${n} throws in a row caught`);
  R.ok(await p.evaluate(() => !!game.S().mind.found.ball), 'ball: ten in a row is a page of the book');
  const h1 = await p.evaluate(() => game.S().hearts + game.S().level * 1000);
  R.ok(h1 - h0 <= 10, `ball: hearts stay within the day's limit (+${h1 - h0})`);
  if (process.env.PICS) await shot(p, 'mind-ball');
  // (with many browsers at once the page's clock runs late; and a new wish of his may bring something else)
  let away = false; for (let i = 0; i < 50 && !away; i++) { await sleep(400); away = await p.evaluate(() => !document.querySelector('.mind-ball:not(.gone), .ball-n') && !document.querySelector('#scene').classList.contains('balling')); }
  R.ok(away, 'ball: put away when she stops');
  R.ok(!errors.length, `ball: no errors ${errors.slice(0, 2)}`);
}
// the ball goes where the finger goes: left, right, a tap now here and now there, a tap on the ground: there
async function aim(dog) {
  const { page: p, errors } = await phone(dog ? { device: 'se' } : {}); await setup(p, { level: 40 }); await idle(p);
  if (dog) { await p.evaluate(() => game.dog()); await p.waitForFunction(() => document.querySelector('#scene').classList.contains('has-dog')); await sleep(6000); await idle(p, 60); }
  await p.evaluate(() => game.mind.ball(false));
  const land = [], who = dog ? 'with Tali' : 'alone';
  for (const g of [[-70, -110], [70, -110], [-45, -80], [45, -80], [0, 0], [0, 0], 'ground']) {
    if (!(await p.waitForSelector('.mind-ball.wait', { timeout: 9000 }).catch(() => 0))) break;
    const at = await p.evaluate(() => { const r = document.querySelector('.mind-ball').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    if (g === 'ground') await p.evaluate(() => { const r = document.querySelector('#scene').getBoundingClientRect(); game.mind.come({ clientX: r.left + r.width * 0.2, clientY: r.top + r.height * 0.8 }); });
    else { await p.mouse.move(...at); await p.mouse.down(); for (let i = 1; i <= 5 && g[1]; i++) { await p.mouse.move(at[0] + (g[0] * i) / 5, at[1] + (g[1] * i) / 5); await sleep(50); } await p.mouse.up(); }
    land.push(await p.evaluate(async () => { const n0 = document.querySelector('.ball-n').textContent, W = innerWidth; for (let i = 0; i < 120; i++) { await new Promise((r) => setTimeout(r, 25)); const t = document.querySelector('.ball-n'); if (!t) return -1; if (t.textContent !== n0) { const r = document.querySelector('.mind-ball').getBoundingClientRect(); return Math.round(((r.left + r.width / 2) / W) * 100); } } return -2; }));
  }
  const [l, r, l2, r2, t1, t2, gr] = land;
  R.ok(l < 38 && l2 < 40 && r > 60 && r2 > 58 && gr >= 0 && gr < 40, `ball ${who}: it lands where it is thrown (left ${l} ${l2}, right ${r} ${r2}, the ground at 20: ${gr})`);
  R.ok(Math.abs(t1 - t2) > 14, `ball ${who}: two taps, two sides (${t1}, ${t2})`);
  R.ok(!errors.length, `aim ${who}: no errors ${errors.slice(0, 2)}`);
}
// what he offers and she may take: today's wish as a thought, "what did he say?" as a question mark
async function offers() {
  const { page: p, errors } = await phone(); await setup(p, { level: 40, js: 'S.today.wishDone=false;' }); await idle(p);
  await p.evaluate(() => { game.mind.wait(90e3); game.mind.want('dream'); }); await p.waitForSelector('.mind-thing.dreamy', { timeout: 5000 }).catch(() => 0); await sleep(600);
  R.ok(await tap(p, '.mind-thing.dreamy'), 'wish: a thought by his head'); await sleep(900);
  R.ok(await p.evaluate(() => !!document.querySelector('#actions .act.wish')), 'wish: a tap opens his care, the wish is lit'); await tap(p, '.act.back');
  await sleep(5000); await idle(p); await p.evaluate(() => { game.mind.wait(120e3); game.mind.riddle('binky'); }); await sleep(900);
  R.ok(!(await p.$('.choice')) && await tap(p, '.mind-thing.riddle'), 'sign: a "?" by his head, no question by itself'); await sleep(1500);
  R.ok((await p.$$('.choice')).length === 3, 'sign: a tap on it, and he asks');
  R.ok(!errors.length, `offers: no errors ${errors.slice(0, 2)}`);
}
async function touch() {
  const { page: p, errors } = await phone(); await setup(p, { level: 40 });
  await idle(p);
  const x0 = await p.evaluate(() => { const r = document.querySelector('#lucky').getBoundingClientRect(); return r.left + r.width / 2; });
  const free = (xs) => p.evaluate((list) => { const r = document.querySelector('#scene').getBoundingClientRect(); for (let y = 0.86; y > 0.6; y -= 0.02) for (const x of list) { const X = r.left + r.width * x, Y = r.top + r.height * y, e = document.elementFromPoint(X, Y); if (e && !e.closest('[data-tap], .lucky, button, .pl, .actions')) return [X, Y]; } return null; }, xs);
  const left = await free([0.1, 0.14, 0.18]), ground = await free([0.88, 0.84, 0.8]);
  R.ok(!!ground && !!left, 'come: there is free ground'); 
  await tapAt(p, left); await sleep(1900); await tapAt(p, ground); await sleep(1700);
  if (process.env.PICS) await shot(p, 'mind-come');
  const x1 = await p.evaluate(() => { const r = document.querySelector('#lucky').getBoundingClientRect(); return r.left + r.width / 2; });
  R.ok(Math.abs(x1 - ground[0]) < Math.abs(x0 - ground[0]) - 40, `come: he went there (${Math.round(x0)} → ${Math.round(x1)}, tapped ${Math.round(ground[0])})`);
  R.ok(await p.evaluate(() => !!game.S().mind.found.call), 'come: a page of the book');
  // the glass
  await p.evaluate(() => game.mind.wait(90e3)); await sleep(6000); await idle(p);
  await p.evaluate(() => game.mind.want('glass')); await sleep(2300);
  const nose = await hitPoint(p, '#lucky .nose'); if (nose) await tapAt(p, nose);
  await sleep(700); if (process.env.PICS) await shot(p, 'mind-boop');
  R.ok(await p.evaluate(() => !!game.S().mind.found.glass), 'glass: a boop is a page');
  R.ok(!errors.length, `touch: no errors ${errors.slice(0, 2)}`);
}
async function book() {
  const { page: p, errors } = await phone(); await setup(p, { level: 40 });
  await idle(p);
  // his favourite food
  const T = await p.evaluate(() => game.mind.taste());
  await p.evaluate((id) => { game.S().pet.hunger = 30; game.S().today.treats = 0; game.feed(id); }, T.love);
  await sleep(1500);
  R.ok(await p.evaluate(() => !!game.S().mind.found.loveFood), `food: his favourite (${T.love}) is found when she gives it`);
  // the signals
  await sleep(4000); await idle(p); await closeModals(p);
  await p.evaluate(() => { game.mind.wait(90e3); game.askSign('binky'); }); await sleep(2000);
  if (process.env.PICS) await shot(p, 'mind-sign');
  R.ok((await p.$$('.choice')).length === 3, 'sign: a question with three answers');
  const right = await p.evaluate(() => [...document.querySelectorAll('.choice')].findIndex((b) => /happy/.test(b.textContent)) + 1);
  await tap(p, `.choice:nth-child(${right === 1 ? 2 : 1})`); await sleep(1200);
  R.ok((await p.$$('.choice')).length === 3, 'sign: a wrong guess keeps the question');
  await tap(p, `.choice:nth-child(${right})`); await sleep(1500);
  R.ok(await p.evaluate(() => !!game.S().mind.signs.binky), 'sign: learned');
  await sleep(4000); await closeModals(p);
  await p.evaluate(() => game.book()); await sleep(900);
  if (process.env.PICS) await shot(p, 'mind-book');
  R.ok(await p.evaluate(() => document.querySelectorAll('.bk-page.on').length >= 1 && document.querySelectorAll('.bk-sign.on').length === 1), 'book: shows what is found');
  await tap(p, '.bk-sign.on'); await sleep(500);
  if (process.env.PICS) await shot(p, 'mind-book-move');
  R.ok(!errors.length, `book: no errors ${errors.slice(0, 2)}`);
}
// left alone for a while he lives by himself
async function alone() {
  const { page: p, errors } = await phone(); await setup(p, { level: 40 });
  await idle(p);
  const seen = await p.evaluate(() => new Promise((ok) => { const s = new Set(), L = document.querySelector('#lucky'); const o = new MutationObserver(() => { L.classList.forEach((c) => s.add(c)); if (L.style.left) s.add('walks'); }); o.observe(L, { attributes: true }); setTimeout(() => ok([...s]), 45000); }));
  R.ok(seen.length >= 5, `alone: in 45 s he does ${seen.filter((c) => c !== 'lucky').join(', ')}`);
  R.ok(!errors.length, `alone: no errors ${errors.slice(0, 2)}`);
}
const blocks = { wishes, answers, ball, aim: () => aim(false), aimdog: () => aim(true), offers, touch, book, alone }, only = process.argv.slice(2);
await few(Object.entries(blocks).filter(([k]) => !only.length || only.includes(k)), ([k, f]) => f().catch((e) => R.ok(false, `${k}: ${e.message.split('\n')[0]}`)));
await R.end();
