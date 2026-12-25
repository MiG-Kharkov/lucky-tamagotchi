// The games: each one is started from the Play list, played by a simple bot (faster than life), ends with its card, gives
// its hearts and its record, and brings her back to Lucky.
//   node tools/e2e/games.mjs [run hop dig catch memory leave tired]
import { phone, setup, sleep, shot, tap, idle, report } from './lib.mjs';

const R = report('games');
const want = process.argv.slice(2), pic = async (p, n) => process.env.PICS && shot(p, 'g-' + n);
const over = (p) => p.evaluate(() => !!document.querySelector('.game-card.over:not([hidden])'));
async function open(id, js = '') {
  const { page, errors, ctx } = await phone();
  await setup(page, { level: 36, js: `S.locSeen=['garden']; S.settings.holidays=false; S.worldsSeen=['garden','candy','winter','space']; ${js}` });
  await idle(page); await page.evaluate(() => window.game.mind.wait(600e3));
  await tap(page, '.act[data-id="play"]'); await sleep(500);
  await page.evaluate((k) => document.querySelector(`.game-item[data-id="${k}"]`).click(), id); await sleep(600);
  R.ok(await page.evaluate(() => !!document.querySelector('.game-card .g-start')), `${id}: its card opens`);
  await pic(page, id + '-card');
  return { page, errors, ctx };
}
// bots that live in the page; they play turbo times as fast
const BOT = {
  run: () => { const a0 = window.game.arcade(); a0.A.turbo = 8; let rel = 0; return setInterval(() => { const a = window.game.arcade(), P = a.P, me = a.dist + a.px, t = a.A.t; if (rel && t > rel) { a.hold(false); rel = 0; } if (!P.ground) return; const th = a.things.filter((q) => q.x > me && q.x < me + 150 && !q.done && !q.food).sort((x, y) => x.x - y.x)[0]; if (!th) return; if (th.bee) { if (th.x - me < 90) a.slide(); } else if ((th.id || th.pad) && th.x - me < 110) { a.hold(true); a.jump(); rel = t + 0.28; } }, 10); },
  hop: () => { const a0 = window.game.arcade(); a0.A.turbo = 8; return setInterval(() => { const a = window.game.arcade(), P = a.P, c = a.list.filter((q) => !q.gone && q.y < P.y && q.y > P.y - 0.5).sort((x, y) => y.y - x.y)[0]; if (c && P.vy < 0.25) a.goal(c.x); }, 5); },
  // straight down from every pocket to the burrow (the first boards have nothing in the way)
  dig: () => { const seen = {}; return setInterval(() => { const a = window.game.arcade(); a.A.turbo = 5; if (a.over || a.slide || seen[a.n]) return; seen[a.n] = 1; const c = document.querySelector('.game canvas'), r = c.getBoundingClientRect(), ev = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: 1, clientX: r.left + a.X(x), clientY: r.top + a.Y(y), bubbles: true, cancelable: true })); for (const [x, y] of a.G.b.c) { ev('pointerdown', x, y); const h = a.G.h, g = a.G.b.g.slice().sort((p, q) => Math.abs(p[0] - x) - Math.abs(q[0] - x))[0]; for (const [qx, qy] of [g, [h, 116]]) ev('pointermove', qx, qy); window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 0, clientY: 0 })); } }, 150); },
};
const PLAY = {
  async bot(p, id, secs) { await p.evaluate((src) => { window.__bot = eval(`(${src})`)(); }, BOT[id].toString()); for (let i = 0; i < secs * 4 && !await over(p); i++) { if (i === 12) await pic(p, id); await sleep(250); } await p.evaluate(() => clearInterval(window.__bot)); },
  run: (p) => PLAY.bot(p, 'run', 40), hop: (p) => PLAY.bot(p, 'hop', 40), dig: (p) => PLAY.bot(p, 'dig', 45),
  async catch(p) { for (let i = 0; i < 260 && !await over(p); i++) { await p.mouse.move(60 + (i % 5) * 68, 600); if (i === 8) await pic(p, 'catch'); await sleep(300); } },
  async memory(p) { // it remembers every card it has seen
    const face = await p.evaluate(() => [...document.querySelectorAll('.mem-card .mc-face')].map((f) => f.querySelector('img')?.alt || f.textContent));
    const pairs = {}; face.forEach((f, i) => (pairs[f] ||= []).push(i));
    for (const l of Object.values(pairs)) { for (const i of l) { await p.evaluate((k) => document.querySelectorAll('.mem-card')[k].click(), i); await sleep(120); } await sleep(120); }
    await pic(p, 'memory'); await sleep(900);
  },
};
async function game(id) {
  const { page: p, errors } = await open(id, `S.games.level={${id}:'easy'}`);
  const before = await p.evaluate(() => { const S = window.game.S(); return { h: S.level * 1000 + S.hearts, n: S.round.n || 0, e: S.pet.energy }; });
  await tap(p, '.g-start'); await sleep(500);
  await PLAY[id](p);
  const ended = await over(p); R.ok(ended, `${id}: played to the end ${ended || id !== 'dig' ? '' : await p.evaluate(() => { const a = window.game.arcade(); return JSON.stringify({ n: a.n, got: a.G.caught, of: a.G.total, balls: a.G.balls.map((b) => [b.kind, Math.round(b.x), Math.round(b.y), +b.still.toFixed(1)]), t: a.A.t }); })}`);
  await sleep(300); await pic(p, id + '-end');
  const now = await p.evaluate((k) => { const S = window.game.S(); return { h: S.level * 1000 + S.hearts, n: S.round.n, e: S.pet.energy, best: S.games.best[k + ':easy'], stars: document.querySelectorAll('.g-stars i.on').length }; }, id);
  R.ok(now.best > 0 && now.stars >= 1, `${id}: points ${now.best}, stars ${now.stars}`);
  R.ok(now.h > before.h && now.h - before.h <= 8, `${id}: +${now.h - before.h} hearts (8 at most)`);
  R.ok(now.n === before.n + 1 && now.e < before.e, `${id}: it counts as one of the round, and he is a little tired`);
  await sleep(900); await tap(p, '.game-card .btn'); await sleep(700);
  R.ok(await p.evaluate(() => window.game.now().mode === 'main' && !document.querySelector('.overlay.show')), `${id}: back to Lucky`);
  R.ok(!errors.length, `${id}: no errors ${errors.slice(0, 2).join(' | ')}`);
}
const RUN = {
  // left in the middle: what she had counts, nothing hangs; left before the start: nothing is used up
  async leave() {
    for (const id of ['run', 'hop', 'dig']) {
      const { page: p, errors } = await open(id);
      await tap(p, '.g-exit'); await sleep(400);
      R.ok(await p.evaluate(() => window.game.now().mode === 'main' && !(window.game.S().round.n > 0)), `${id}: closed before the start, nothing used up`);
      await p.evaluate((k) => window.game.game(k), id); await sleep(400); await tap(p, '.g-start'); await sleep(1500); await tap(p, '.g-exit'); await sleep(500);
      R.ok(await p.evaluate(() => window.game.now().mode === 'main' && window.game.S().round.n === 1), `${id}: left in the middle, back to Lucky`);
      R.ok(!errors.length, `${id}: no errors ${errors.slice(0, 2).join(' | ')}`);
    }
  },
  // three in a round, then the big games rest and the brain games stay open
  async tired() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: 'S.settings.holidays=false; S.round={at:Date.now(),n:3};' }); await idle(p);
    await tap(p, '.act[data-id="play"]'); await sleep(600);
    R.ok(await p.evaluate(() => [...document.querySelectorAll('.game-list:not(.brain-list) .game-item')].every((b) => b.disabled) && [...document.querySelectorAll('.brain-list .game-item')].every((b) => !b.disabled)), 'tired: the round is over, only the brain games are open');
    R.ok(!errors.length, `tired: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
};
for (const id of want.length ? want : ['run', 'hop', 'dig', 'catch', 'memory', 'leave', 'tired']) await (RUN[id] ? RUN[id]() : game(id));
await R.end();
