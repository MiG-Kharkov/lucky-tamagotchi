// The games: each one is started from the Play list, played by a simple bot (faster than life), ends with its card, gives
// its hearts and its record, and brings her back to Lucky.
//   node tools/e2e/games.mjs [run hop dig catch memory shooter copy board sideways again leave tired]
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
  await sleep(900); await tap(p, '.g-done'); await sleep(700);
  R.ok(await p.evaluate(() => window.game.now().mode === 'main' && !document.querySelector('.overlay.show')), `${id}: back to Lucky`);
  R.ok(!errors.length, `${id}: no errors ${errors.slice(0, 2).join(' | ')}`);
}
// a game opened by its name (the holiday games too), at the level asked for
async function start(p, id, level = 'normal') {
  await p.evaluate(([k, lv]) => { const S = window.game.S(); S.games.level[k] = lv; S.pet = { ...S.pet, hunger: 90, energy: 100 }; window.game.game(k); }, [id, level]);
  await sleep(500); await tap(p, '.g-start'); await sleep(400);
}
const RUN = {
  // a shooter: without a finger he doesn't shoot, a finger held still is not enough, following the things is
  async shooter() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: 'S.settings.holidays=false; S.settings.gamesPerRound=99;' }); await idle(p);
    const play = async (how) => {
      await start(p, 'hw_zapper'); const [w, h] = await p.evaluate(() => [innerWidth, innerHeight]);
      if (how !== 'none') { await p.mouse.move(w / 2, h - 90); await p.mouse.down(); }
      await p.evaluate((follow) => { window.game.arcade().A.turbo = 8; window.__bot = follow && setInterval(() => { const a = window.game.arcade(), c = document.querySelector('.game canvas'); if (!c || !a.P) return; const bad = a.foes.filter((f) => f.kind === 'hazard' && f.y > a.P.y - 330 && f.y < a.P.y + 30), free = (x) => bad.every((f) => Math.abs(f.x - x) > 66), t = [...a.drops.filter((d) => d.y > 300), ...a.foes.filter((f) => f.kind === 'target' && f.y > 40)].filter((f) => free(f.x)).sort((x, y) => y.y - x.y)[0]; let x = t ? t.x : a.boss ? a.boss.x : a.P.x; for (let d = 0; d < 400 && !free(x); d += 20) { if (free(a.P.x + d) && a.P.x + d < innerWidth - 30) x = a.P.x + d; else if (free(a.P.x - d) && a.P.x - d > 30) x = a.P.x - d; } c.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: x, clientY: 700, bubbles: true })); }, 12); }, how === 'follow');
      for (let i = 0; i < 160 && !await over(p); i++) await sleep(250);
      if (how !== 'none') await p.mouse.up();
      const out = await p.evaluate(() => { clearInterval(window.__bot); return { over: !!document.querySelector('.game-card.over:not([hidden])'), stars: document.querySelectorAll('.g-stars i.on').length, text: document.querySelector('.game-card h2')?.textContent }; });
      await sleep(900); await tap(p, '.g-done'); await sleep(700); return out;
    };
    const none = await play('none'), still = await play('still'), follow = await play('follow');
    R.ok(none.over && none.stars === 0, `shooter: nobody playing gets no star (${none.text})`);
    R.ok(still.over && still.stars < 3, `shooter: a finger held still gets no three stars (${still.stars}, ${still.text})`);
    R.ok(follow.over && follow.stars >= 2, `shooter: following what comes down gets more (${follow.stars}, ${follow.text})`);
    R.ok(!errors.length, `shooter: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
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
  // Remember!: the board is in the same place when the shapes are hidden, all of it on the screen and above Lucky
  async board() {
    for (const device of ['i15app', 'se']) {
      const { page: p, errors, ctx } = await phone({ device }); await setup(p, { level: 36, js: `S.settings.holidays=false; S.howSeen=['bmem'];` }); await idle(p);
      for (const level of ['easy', 'normal', 'hard']) {
        await start(p, 'bmem', level); await sleep(700);
        const at = () => p.evaluate(() => { const c = [...document.querySelectorAll('.bg-cell')], a = c[0].getBoundingClientRect(), b = c.at(-1).getBoundingClientRect(), say = document.querySelector('.bgl-say').getBoundingClientRect(), me = document.querySelector('.bgl-pic').getBoundingClientRect(); return { x: a.left, y: a.top, right: b.right, bottom: b.bottom, free: Math.min(say.height ? say.top : 1e4, me.top) }; });
        const a = await at(); await p.evaluate(() => document.querySelector('.bg-ready').click()); await sleep(500); const b = await at(), w = await p.evaluate(() => innerWidth);
        R.ok(Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.bottom - b.bottom) < 1, `board ${device} ${level}: it stays in its place (${Math.round(a.y)} → ${Math.round(b.y)})`);
        R.ok(b.x >= 0 && b.right <= w && b.bottom <= b.free, `board ${device} ${level}: all of it can be seen (its end ${Math.round(b.bottom)}, Lucky from ${Math.round(b.free)})`);
        await tap(p, '.g-exit'); await sleep(500);
      }
      R.ok(!errors.length, `board ${device}: no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
    }
  },
  // the phone turned sideways: every clock stands still; back again: 3, 2, 1 and on
  async sideways() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: `S.settings.holidays=false; S.settings.gamesPerRound=99; S.howSeen=['bsquares','bmem'];` }); await idle(p);
    const size = p.viewportSize(), info = () => p.evaluate(() => document.querySelector('.g-info').textContent.match(/⏱\D*(\d+(:\d+)?)/)?.[1]);
    for (const id of ['catch', 'run', 'hw_zapper', 'bsquares']) {
      await start(p, id); await sleep(1300);
      await p.setViewportSize({ width: size.height, height: size.width }); await sleep(300); const a = await info(); await sleep(2300); const b = await info();
      R.ok(a && a === b, `sideways: the clock of ${id} stands still (${a} → ${b})`);
      await p.setViewportSize(size); await sleep(300);
      if (id !== 'bsquares') R.ok(await p.evaluate(() => !!document.querySelector('.g-count')), `sideways: ${id} counts 3, 2, 1 first`);
      let c = b; for (let i = 0; i < 40 && c === b; i++) { await sleep(300); c = await info(); } R.ok(c !== b, `sideways: ${id} goes on (${c})`);
      await tap(p, '.g-exit'); await sleep(600);
    }
    R.ok(!errors.length, `sideways: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
  // Again!: the next game starts the same way; with the parents' strict breaks there is no such button after the third
  async again() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: 'S.settings.holidays=false; S.settings.strict=true; S.round={at:0,n:0};' }); await idle(p);
    await start(p, 'memory', 'easy');
    for (let g = 1; g <= 3; g++) {
      await PLAY.memory(p); for (let i = 0; i < 20 && !await over(p); i++) await sleep(150);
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
  // strict breaks: three in a round, then the big games rest and the brain games stay open; without them nothing is closed (limits.mjs)
  async tired() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: 'S.settings.holidays=false; S.settings.strict=true; S.round={at:Date.now(),n:3};' }); await idle(p);
    await tap(p, '.act[data-id="play"]'); await sleep(600);
    R.ok(await p.evaluate(() => [...document.querySelectorAll('.game-list:not(.brain-list) .game-item')].every((b) => b.disabled) && [...document.querySelectorAll('.brain-list .game-item')].every((b) => !b.disabled)), 'tired: the round is over, only the brain games are open');
    R.ok(!errors.length, `tired: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
};
for (const id of want.length ? want : ['run', 'hop', 'dig', 'catch', 'memory', 'shooter', 'copy', 'board', 'sideways', 'again', 'leave', 'tired']) await (RUN[id] ? RUN[id]() : game(id));
await R.end();
