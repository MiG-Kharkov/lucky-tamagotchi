// Tali's visit: he runs in from far off, has a life of his own, comes along when Lucky is called, catches the ball on his
// side and goes home; nothing of a scene is left behind and he never sits on Lucky.
import { few, phone, setup, sleep, idle, tapAt, tap, closeModals, shot, report } from './lib.mjs';
const R = report('tali');
const pos = (p) => p.evaluate(() => { const d = document.querySelector('.dog-body'), l = document.querySelector('#lucky').getBoundingClientRect(), r = d?.getBoundingClientRect(); return d && { x: Math.round(r.left + r.width / 2), w: Math.round(r.width), y: Math.round(r.bottom), lx: Math.round(l.left + l.width / 2), over: Math.max(0, Math.min(l.right, r.right) - Math.max(l.left, r.left)) / r.width, cls: d.className, far: document.querySelector('#dog').style.getPropertyValue('--dfar') }; });
async function guest(js = '') {
  const o = await phone(); await setup(o.page, { level: 40, js });
  await o.page.evaluate(() => { game.mind.wait(600e3); game.dog(); });
  await sleep(9000); await idle(o.page); await o.page.evaluate(() => { game.tali.wait(600e3); });
  for (let i = 0; i < 20 && await o.page.evaluate(() => game.tali.busy()); i++) await sleep(300);
  return o;
}
async function habits() {
  const { page: p, errors } = await guest();
  const home = await pos(p);
  R.ok(home.over < 0.3, `at home he sits beside Lucky (covers ${Math.round(home.over * 100)}%)`);
  for (const h of await p.evaluate(() => game.tali.habits)) {
    await idle(p);
    await p.evaluate((k) => { game.mind.wait(600e3); game.tali.wait(600e3); game.tali.want(k); }, h);
    await sleep(1500); if (process.env.PICS) await shot(p, 'tali-' + h);
    for (let i = 0; i < 40 && await p.evaluate(() => game.tali.busy()); i++) await sleep(350);
    await sleep(700);
    const q = await pos(p);
    R.ok(Math.abs(q.x - home.x) < 16 && !/d-|tgDig/.test(q.cls), `${h}: back at home ${JSON.stringify([q.x, home.x, q.cls])}`);
  }
  R.ok(!errors.length, `habits: no errors ${errors.slice(0, 2)}`);
}
async function together() {
  const { page: p, errors } = await guest();
  // the ball: right to Tali, left to Lucky
  await idle(p); await p.evaluate(() => { Math.random = () => 0.5; game.mind.ball(false); }); // (no passes between the two, no ball over his head)
  let his = 0, mine = 0;
  for (let i = 0; i < 6; i++) {
    if (!await p.waitForSelector('.mind-ball.wait', { timeout: 6000 }).catch(() => 0)) break;
    const dx = i % 2 ? 90 : -80;
    await p.evaluate((d) => { const b = document.querySelector('.mind-ball'), r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, o = (t, X, Y) => b.dispatchEvent(new PointerEvent(t, { clientX: X, clientY: Y, bubbles: true, pointerId: 9 })); o('pointerdown', x, y); setTimeout(() => o('pointerup', x + d, y - 150), 90); }, dx);
    await sleep(700); if (i === 1 && process.env.PICS) await shot(p, 'tali-ball');
    await sleep(700); if (await p.evaluate(() => parseFloat(document.querySelector('.ball-n').style.left) > innerWidth * 0.54)) his++; else mine++;
  }
  R.ok(his === 3 && mine === 3, `the ball: ${his} to Tali, ${mine} to Lucky`);
  await sleep(13500); await idle(p);
  // called over: both come
  const g = await p.evaluate(() => { const r = document.querySelector('#scene').getBoundingClientRect(); for (let y = 0.7; y > 0.58; y -= 0.02) for (const x of [0.3, 0.4, 0.2, 0.6]) { const X = r.left + r.width * x, Y = r.top + r.height * y, e = document.elementFromPoint(X, Y); if (e && !e.closest('[data-tap], .lucky, .dog, button, .pl, .actions')) return [X, Y]; } return null; });
  if (g) { await tapAt(p, g); await sleep(1500); if (process.env.PICS) await shot(p, 'tali-come'); const q = await pos(p); R.ok(q.w < 128 && q.over < 0.6, `called: he comes too (${JSON.stringify(q)})`); } else R.ok(false, 'called: no free ground');
  await sleep(6500);
  // he goes home into the distance
  await idle(p); await closeModals(p);
  await p.evaluate(() => { game.S().dog.stayUntil = 1; }); await sleep(2600);
  for (let i = 0; i < 30; i++) { if (await p.evaluate(() => !document.querySelector('.dog-body') || +document.querySelector('#dog').style.getPropertyValue('--dfar') > 1)) break; await sleep(300); }
  await sleep(900); if (process.env.PICS) await shot(p, 'tali-leave');
  await sleep(2500);
  R.ok(await p.evaluate(() => !document.querySelector('.dog-body') && !document.querySelector('#scene').classList.contains('has-dog')), 'home: gone, the scene is free again');
  R.ok(!errors.length, `together: no errors ${errors.slice(0, 2)}`);
}
async function arrives() {
  const { page: p, errors } = await phone(); await setup(p, { level: 40 });
  await idle(p);
  await p.evaluate(() => { game.mind.wait(600e3); Math.random = () => 0.05; game.dog(); });
  const seen = []; for (let i = 0; i < 14; i++) { await sleep(180); const q = await pos(p); if (q) seen.push(q.w); if (i === 5 && process.env.PICS) await shot(p, 'tali-arrive'); }
  R.ok(Math.min(...seen) < 60 && seen.at(-1) > 100, `arrives: grows as he comes (${seen.join(' ')})`);
  R.ok(!errors.length, `arrives: no errors ${errors.slice(0, 2)}`);
}
const blocks = { habits, together, arrives }, only = process.argv.slice(2);
await few(Object.entries(blocks).filter(([k]) => !only.length || only.includes(k)), ([k, f]) => f().catch((e) => R.ok(false, `${k}: ${e.message.split('\n')[0]}`)));
await R.end();
