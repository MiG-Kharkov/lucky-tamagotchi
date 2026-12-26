// The games: each one is started from the Play list, played by a simple bot (faster than life), ends with its card, gives
// its hearts and its record, and brings her back to Lucky.
//   node tools/e2e/games.mjs [run hop dig memory copy sideways again leave tired stars quick old]
// (chop, bubbles, tower, slide, thieves, cookies and who have their own files)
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
  dig: () => { const seen = {}; return setInterval(() => { const a = window.game.arcade(); a.A.turbo = 5; if (a.over || a.slide || a.A.t - (seen[a.n] ?? -99) < 9) return; seen[a.n] = a.A.t; // (one that rolled into a corner: dug free, as she would)
    const c = document.querySelector('.game canvas'), r = c.getBoundingClientRect(), ev = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: 1, clientX: r.left + a.X(x), clientY: r.top + a.Y(y), bubbles: true, cancelable: true })); for (const [x, y] of a.G.b.c) { ev('pointerdown', x, y); const h = a.G.h, g = a.G.b.g.slice().sort((p, q) => Math.abs(p[0] - x) - Math.abs(q[0] - x))[0]; for (const [qx, qy] of [g, [h, 116]]) ev('pointermove', qx, qy); window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 0, clientY: 0 })); } }, 150); },
};
const PLAY = {
  async bot(p, id, secs) { await p.evaluate((src) => { window.__bot = eval(`(${src})`)(); }, BOT[id].toString()); for (let i = 0; i < secs * 4 && !await over(p); i++) { if (i === 12) await pic(p, id); await sleep(250); } await p.evaluate(() => clearInterval(window.__bot)); },
  run: (p) => PLAY.bot(p, 'run', 40), hop: (p) => PLAY.bot(p, 'hop', 40), dig: (p) => PLAY.bot(p, 'dig', 45),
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
  if (id === 'memory') R.ok(now.n === before.n && before.e - now.e <= 3, `${id}: a quiet game: no round of the arcade is used up (energy ${before.e.toFixed(0)} → ${now.e.toFixed(0)})`);
  else R.ok(now.n === before.n + 1 && now.e < before.e, `${id}: it counts as one of the round, and he is a little tired`);
  await sleep(900); await tap(p, '.g-done'); await sleep(700);
  R.ok(await p.evaluate(() => window.game.now().mode === 'main' && !document.querySelector('.overlay.show')), `${id}: back to Lucky`);
  R.ok(!errors.length, `${id}: no errors ${errors.slice(0, 2).join(' | ')}`);
}
// a game opened by its name, at the level asked for
async function start(p, id, level = 'normal') {
  await p.evaluate(([k, lv]) => { const S = window.game.S(); S.games.level[k] = lv; S.pet = { ...S.pet, hunger: 90, energy: 100 }; window.game.game(k); }, [id, level]);
  await sleep(500); await tap(p, '.g-start'); await sleep(400);
}
const RUN = {
  // Copy Lucky: a wrong pad costs a heart and he plays the same tune again; the third one ends the game
  async copy() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: 'S.settings.holidays=false;' }); await idle(p);
    await start(p, 'simon', 'easy');
    const turn = async () => { for (let i = 0; i < 80; i++) { if (await p.evaluate(() => /Your turn/.test(document.querySelector('.simon-msg')?.textContent))) return true; await sleep(120); } return false; };
    // the pads he lights are the tune; the bot remembers them
    await p.evaluate(() => { window.__tune = []; const pads = [...document.querySelectorAll('.pad')]; pads.forEach((b, i) => new MutationObserver(() => { const on = b.classList.contains('lit'); if (on && !b.__on && !window.__mine) window.__tune.push(i); b.__on = on; }).observe(b, { attributes: true, attributeFilter: ['class'] })); });
    const hearts = () => p.evaluate(() => (document.querySelector('.g-lives').innerHTML.match(/❤/g) || []).length);
    const press = (right) => p.evaluate((ok) => { const t = window.__tune.splice(0), pads = document.querySelectorAll('.pad'); window.__mine = true; pads[ok ? t[0] : (t[0] + 1) % pads.length].click(); setTimeout(() => { window.__mine = false; }, 330); return t[0]; }, right);
    R.ok(await hearts() === 3, 'copy: three hearts');
    await turn(); const first = await press(false); await sleep(500);
    R.ok(await hearts() === 2 && !await over(p), 'copy: one mistake costs a heart and does not end the game');
    R.ok(await turn(), 'copy: he plays it again'); const again = await press(true); await sleep(700);
    R.ok(again === first && !await over(p), 'copy: the same tune');
    for (let i = 0; i < 2; i++) { await turn(); await press(false); await sleep(700); }
    for (let i = 0; i < 20 && !await over(p); i++) await sleep(200);
    R.ok(await over(p) && await hearts() === 0, 'copy: the third mistake ends it');
    R.ok(!errors.length, `copy: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
  // the phone turned sideways: every clock stands still; back again: 3, 2, 1 and on
  async sideways() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: `S.settings.holidays=false; S.settings.gamesPerRound=99;` }); await idle(p);
    const size = p.viewportSize(), info = () => p.evaluate(() => document.querySelector('.g-info').textContent.match(/⏱\D*(\d+(:\d+)?)/)?.[1]);
    for (const id of ['run', 'hop', 'chop']) {
      await start(p, id); await sleep(1300);
      await p.setViewportSize({ width: size.height, height: size.width }); await sleep(300); const a = await info(); await sleep(2300); const b = await info();
      R.ok(a && a === b, `sideways: the clock of ${id} stands still (${a} → ${b})`);
      await p.setViewportSize(size); await sleep(300);
      R.ok(await p.evaluate(() => !!document.querySelector('.g-count')), `sideways: ${id} counts 3, 2, 1 first`);
      let c = b; for (let i = 0; i < 40 && c === b; i++) { await sleep(300); c = await info(); } R.ok(c !== b, `sideways: ${id} goes on (${c})`);
      await tap(p, '.g-exit'); await sleep(600);
    }
    R.ok(!errors.length, `sideways: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
  // Again!: the next game starts the same way; with the parents' strict breaks there is no such button after the third
  async again() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: 'S.settings.holidays=false; S.settings.strict=true; S.round={at:0,n:0};' }); await idle(p);
    await start(p, 'run', 'easy');
    for (let g = 1; g <= 3; g++) {
      await p.evaluate(() => { window.game.arcade().A.turbo = 40; }); for (let i = 0; i < 100 && !await over(p); i++) await sleep(200);
      const s = await p.evaluate(() => ({ n: window.game.S().round.n, again: !!document.querySelector('.g-again'), left: document.querySelector('.g-again small')?.textContent }));
      R.ok(s.n === g, `again: game ${g} is counted (${s.n})`);
      R.ok(s.again === g < 3, `again: ${g < 3 ? `once more (${s.left})` : 'no button after the third'}`);
      if (!s.again) break;
      await sleep(800); await p.evaluate(() => { window.game.S().pet.energy = 100; }); await tap(p, '.g-again'); await sleep(600);
    }
    await sleep(800); await tap(p, '.g-done'); await sleep(700);
    R.ok(await p.evaluate(() => window.game.now().mode === 'main'), 'again: back to Lucky');
    R.ok(!errors.length, `again: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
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
  // strict breaks: three in a round, then the arcade games rest and the tricky ones stay open; without them nothing is closed (limits.mjs)
  async tired() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: 'S.settings.holidays=false; S.settings.strict=true; S.round={at:Date.now(),n:3};' }); await idle(p);
    await tap(p, '.act[data-id="play"]'); await sleep(600);
    R.ok(await p.evaluate(() => { const [arcade, tricky, more] = document.querySelectorAll('.game-list'), all = (l, off) => [...l.querySelectorAll('.game-item')].every((b) => b.disabled === off); return arcade.querySelectorAll('.game-item').length === 6 && tricky.querySelectorAll('.game-item').length === 6 && all(arcade, true) && all(tricky, false) && all(more, false); }), 'tired: the round is over, only the arcade games rest');
    R.ok(!errors.length, `tired: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
  // a save from 2.2: the stars she had by the old targets stay hers, and an arcade game she has never played opens on Easy
  async stars() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: `S.settings.holidays=false; S.v=4; S.games={ level: {}, best: { 'hop:easy': 1800, 'hop:hard': 100, 'run:normal': 4300 } };` }); await idle(p);
    const card = async (id) => { await p.evaluate((k) => window.game.game(k), id); await sleep(500); const c = await p.evaluate(() => ({ on: document.querySelector('.g-level.on').dataset.l, stars: [...document.querySelectorAll('.g-level')].map((b) => b.querySelectorAll('.gl-stars .on').length).join('') })); await tap(p, '.g-cancel'); await sleep(500); return c; };
    const hop = await card('hop'), run = await card('run'), chop = await card('chop'), mem = await card('memory');
    R.ok(hop.stars === '301' && run.stars === '030', `stars: what she had stays (${hop.stars}, ${run.stars})`);
    R.ok(chop.on === 'easy' && run.on === 'normal' && hop.on === 'normal' && mem.on === 'normal', `stars: never played opens on Easy (Ninja Chop ${chop.on}, The Big Run played before ${run.on}, Memory ${mem.on})`);
    await p.reload(); await p.waitForFunction(() => window.game); await sleep(900); R.ok(await p.evaluate(() => { const G = window.game.S().games; return G.stars['hop:easy'] === 3 && G.best['hop:easy'] === 1800; }), 'stars: the same after the next start');
    R.ok(!errors.length, `stars: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
  // the games that are here no more, and the records from before a game changed: nothing of them is shown or kept
  async old() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: `S.settings.holidays=false; S.v=5; S.games={ level: { catch: 'hard' }, best: { 'catch:easy': 900, 'xm_sleigh:hard': 1840, 'bmem:normal': 700, 'run:easy': 50, tg_fetch: 2 }, stars: { 'catch:easy': 3, 'run:easy': 1 }, was: { 'bwho:easy': 900 }, rev: { bwho: 1, bmem: 1 } };` }); await idle(p);
    const G = await p.evaluate(() => window.game.S().games); R.ok(JSON.stringify([G.best, G.stars, G.level, G.rev]) === JSON.stringify([{ 'run:easy': 50, tg_fetch: 2 }, { 'run:easy': 1 }, {}, { bwho: 1 }]) && !G.was, `old: only what is still played is kept ${JSON.stringify(G)}`);
    await tap(p, '.act[data-id="play"]'); await sleep(600);
    const r = await p.evaluate(() => ({ text: document.querySelector('#sheet').textContent, ids: [...document.querySelectorAll('.game-item[data-id]')].map((b) => b.dataset.id) }));
    R.ok(!/record|before:/i.test(r.text) && r.ids.length === 12 && !r.ids.some((i) => /_|^(catch|bmem|bchain|bsquares)$/.test(i)), `old: twelve games in the list and no old records (${r.ids})`);
    R.ok(!errors.length, `old: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
  // Memory for a quick hand: a tap while a wrong pair is still open closes it and turns the new card
  async quick() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: 'S.settings.holidays=false;' }); await idle(p); await start(p, 'memory', 'easy'); await sleep(400);
    const face = await p.evaluate(() => [...document.querySelectorAll('.mem-card .mc-face')].map((f) => f.querySelector('img')?.alt || f.textContent)), b = face.findIndex((f) => f !== face[0]), c = face.findIndex((f, i) => i > 0 && i !== b && f !== face[0] && f !== face[b]);
    for (const [i, ms] of [[0, 200], [b, 330], [c, 150]]) { const at = await p.evaluate((k) => { const r = document.querySelectorAll('.mem-card')[k].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, i); await p.touchscreen.tap(...at); await sleep(ms); }
    const up = await p.evaluate(() => [...document.querySelectorAll('.mem-card')].map((x, i) => (x.classList.contains('flip') ? i : -1)).filter((i) => i >= 0)); R.ok(up.length === 1 && up[0] === c, `quick: the wrong pair is closed and the new card open (${up})`);
    R.ok(!errors.length, `quick: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
};
for (const id of want.length ? want : ['run', 'hop', 'dig', 'memory', 'copy', 'sideways', 'again', 'leave', 'tired', 'stars', 'quick', 'old']) await (RUN[id] ? RUN[id]() : game(id));
await R.end();
