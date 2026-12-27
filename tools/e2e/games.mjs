// The games: each one is started from the Play list, played by a simple bot (faster than life), ends with its card, gives
// its hearts and its record, and brings her back to Lucky.
//   node tools/e2e/games.mjs [run hop dig memory copy six slip trick sideways again leave tired stars quick old tunnels]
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
  run: () => { const a0 = window.game.arcade(); a0.A.turbo = 8; let rel = 0; return setInterval(() => { const a = window.game.arcade(), P = a.P, me = a.dist + a.px, t = a.A.t; if (rel && t > rel) { a.hold(false); rel = 0; } if (!P.ground) return; const th = a.things.filter((q) => q.x > me && q.x < me + 150 && !q.done && !q.food).sort((x, y) => x.x - y.x)[0]; if (!th) return; if (th.hang) { if (th.x - me < 125) a.slide(); } else if (th.bee) return; /* (he runs under it) */ else if ((th.id || th.pad) && th.x - me < 110) { a.hold(true); a.jump(); rel = t + 0.28; } }, 10); },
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
    await pic(p, 'memory'); await sleep(2200);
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
    await turn();
    R.ok(await hearts() === 3 && await p.evaluate(() => window.game.arcade().seq.length === 2 && document.querySelectorAll('.pad').length === 4), 'copy: three hearts, four pads, the first tune on Easy has two notes');
    const first = await press(false); await sleep(500);
    R.ok(await hearts() === 2 && !await over(p), 'copy: one mistake costs a heart and does not end the game');
    R.ok(await turn(), 'copy: he plays it again'); const again = await press(true); await sleep(700);
    // before "Your turn!" is there: a wrong tap is passed over, a right one counts; and she may begin again from the start
    const early = await p.evaluate(async () => { const z = (ms) => new Promise((ok) => setTimeout(ok, ms)), a = () => window.game.arcade(), pads = document.querySelectorAll('.pad'); pads[a().seq[1]].click(); const best = a().best; for (let i = 0; i < 400 && !a().early; i++) await z(10); const s = a().seq, l = a().lives; if (!a().early) return 'never early'; pads[(s[0] + 1) % 4].click(); const kept = a().lives === l && a().ways.join() === '0'; pads[s[0]].click(); const on = a().ways.join(); for (let i = 0; i < 200 && !a().accepting; i++) await z(10); const both = a().ways.join(); for (const i of s) { pads[i].click(); await z(60); } return JSON.stringify([best, kept, on, both, a().lives === l, a().best]); });
    R.ok(early === '[2,true,"1","1,0",true,3]', `copy: a tap a moment too early: ${early}`);

    R.ok(again === first && !await over(p), 'copy: the same tune');
    for (let i = 0; i < 2; i++) { for (let k = 0; k < 80 && !await p.evaluate(() => window.game.arcade().accepting); k++) await sleep(100); await p.evaluate(() => { const a = window.game.arcade(); document.querySelectorAll('.pad')[(a.seq[0] + 1) % 4].click(); }); await sleep(700); }
    R.ok(await p.evaluate(() => document.querySelector('.pad.right')?.dataset.i === String(window.game.arcade().seq[0])), 'copy: after the last mistake too the right one is shown');
    for (let i = 0; i < 20 && !await over(p); i++) await sleep(200);
    R.ok(await over(p) && await hearts() === 0 && await p.evaluate(() => /3 notes/.test(document.querySelector('.g-line').textContent) && window.game.S().games.at['simon:easy'] === 3), 'copy: the third mistake ends it, the card says how long the longest tune was');
    R.ok(!errors.length, `copy: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
  // Copy Lucky near a holiday: other pads, the same notes, a new tune each time; his song once after the first game; six pads on Hard
  async six() {
    for (const [when, song] of [['2026-12-20T11:00:00', true], ['2026-11-10T11:00:00', false]]) {
      const { page: p, errors, ctx } = await phone({ when, device: 'se' }); await setup(p, { level: 36, js: 'S.settings.holidays=true;' }); await idle(p);
      const tunes = []; let late = []; for (let g = 0; g < 2; g++) {
        await start(p, 'simon', 'hard'); await sleep(700); const s = await p.evaluate(() => ({ seq: window.game.arcade().seq, wide: Math.min(...[...document.querySelectorAll('.pad')].map((b) => b.getBoundingClientRect().width)), pads: document.querySelectorAll('.pad').length, low: Math.max(...[...document.querySelectorAll('.pad')].map((b) => b.getBoundingClientRect().bottom)) })); tunes.push(s.seq.join(''));
        if (!g) R.ok(s.pads === 6 && s.wide >= 100 && s.low < 667 && s.seq.length === 4, `six: ${s.pads} pads of ${s.wide.toFixed(0)} px, the first tune has ${s.seq.length} notes`); if (!g) await pic(p, 'six-' + when.slice(5, 7));
        for (let i = 0; i < 3; i++) { for (let k = 0; k < 80 && !await p.evaluate(() => window.game.arcade().accepting); k++) await sleep(100); await p.evaluate(() => { const a = window.game.arcade(); document.querySelectorAll('.pad')[(a.seq[0] + 1) % 6].click(); }); await sleep(300); }
        await sleep(2000); late.push(await over(p)); if (!late[g]) { await tap(p, '.simon-lucky'); await sleep(300); } R.ok(await over(p), `six: ${late[g] ? 'the card is there' : 'his song first, a tap goes on to the card'}`); await sleep(800); await tap(p, '.g-done'); await sleep(600);
      }
      R.ok(late.join() === (song ? 'false,true' : 'true,true') && tunes[0] !== tunes[1], `six, ${when.slice(5, 7)}: ${song ? 'his song after the first game only' : 'no song'}, two different tunes (${tunes})`);
      R.ok(!errors.length, `six: no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
    }
  },
  // Memory: to meet new cards is no mistake, the row goes on; a card seen before and turned for nothing breaks it. A tap that comes too soon waits
  async slip() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: 'S.settings.holidays=false;' }); await idle(p); await start(p, 'memory', 'easy'); await sleep(400);
    const r = await p.evaluate(async () => { const z = (ms) => new Promise((ok) => setTimeout(ok, ms)), a = () => window.game.arcade(), b = [...document.querySelectorAll('.mem-card')], f = b.map((x) => x.querySelector('.mc-face').innerHTML), of = {}; f.forEach((x, i) => (of[x] ||= []).push(i)); const P = Object.values(of), log = [];
      const two = async (i, j) => { b[i].click(); await z(60); b[j].click(); await z(60); };
      await two(...P[0]); await two(...P[1]); log.push(a().streak); await two(P[2][0], P[3][0]); log.push(a().streak); await z(900); // two new ones: the row stays
      await two(P[4][0], P[5][0]); b[P[2][1]].click(); const at = b[P[2][1]].matches('.flip'); await z(330); log.push(a().streak, at, b[P[2][1]].matches('.flip'), b[P[4][0]].matches('.flip')); // tapped too soon: it opens a moment later
      b[P[2][0]].click(); await z(60); log.push(a().streak); await two(P[3][1], P[4][0]); log.push(a().streak); return JSON.stringify(log); }); // its twin was seen: a slip
    R.ok(r === '[2,2,2,false,true,false,3,0]', `slip: the row after two pairs, after two new cards, after a tap that waits, after a pair, after a slip: ${r}`);
    R.ok(!errors.length, `slip: no errors ${errors.slice(0, 2).join(' | ')}`);
  },
  // the ninja trick on Hard: two closed cards change places, slowly, beside each other; what was seen of a card goes with it
  async trick() {
    const { page: p, errors } = await phone({ device: 'se' }); await setup(p, { level: 36, js: "S.settings.holidays=false; S.games.at={'memory:hard':2};" }); await idle(p); await start(p, 'memory', 'hard'); await sleep(400);
    const r = await p.evaluate(async () => { const z = (ms) => new Promise((ok) => setTimeout(ok, ms)), a = () => window.game.arcade(), b = [...document.querySelectorAll('.mem-card')], f = b.map((x) => x.querySelector('.mc-face').innerHTML), of = {}; f.forEach((x, i) => (of[x] ||= []).push(i)); const P = Object.values(of), out = [];
      let hidden = 0, off = 0, moved = 0, n = 0, long = 0; const box = (e) => e.getBoundingClientRect(), pair = async (q) => { for (const i of q) { b[i].click(); await z(80); } };
      const watch = async () => { const o = a().order.join(); for (let i = 0; i < 300 && !document.querySelector('.swaps'); i++) await z(5); const two = [...document.querySelectorAll('.swaps')], t0 = performance.now(), was = two.map((e) => [box(e).left, box(e).top]); two[0].click(); const other = b.find((x) => !x.matches('.flip, .swaps')); other.click(); let shut = !other.matches('.flip');
        while (document.querySelector('.swaps')) { const [x, y] = two.map(box); if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) hidden++; for (const q of [x, y]) if (q.left < 0 || q.right > innerWidth || q.top < 50 || q.bottom > innerHeight) off++; await new Promise(requestAnimationFrame); }
        long = Math.max(long, performance.now() - t0); await z(60); const now = two.map((e) => [box(e).left, box(e).top]); if (Math.hypot(now[0][0] - was[1][0], now[0][1] - was[1][1]) < 2 && Math.hypot(now[1][0] - was[0][0], now[1][1] - was[0][1]) < 2 && o !== a().order.join()) moved++; n++; out.push(shut, other.matches('.flip'), two.some((e) => e.matches('.flip'))); return b.indexOf(other); };
      await pair(P[0]); await pair(P[1]); let o = await watch(); const k = P.findIndex((q) => q.includes(o)); await pair([P[k].find((i) => i !== o)]); const rest = P.filter((_, i) => i > 1 && i !== k); await pair(rest.shift()); o = await watch(); const m = rest.findIndex((q) => q.includes(o)); await pair([rest[m].find((i) => i !== o)]); rest.splice(m, 1);
      for (const q of rest) await pair(q); await z(2200); return { n, moved, hidden, off, long: Math.round(long), out: out.join(), points: a().points, at: window.game.S().games.at['memory:hard'], stars: document.querySelectorAll('.g-stars i.on').length }; });
    R.ok(r.n === 2 && r.moved === 2 && !r.hidden && !r.off && r.long < 1500, `trick: two tricks, the cards are where the other was, never one behind the other, always on the screen, ${r.long} ms (${JSON.stringify(r)})`);
    R.ok(r.out === 'true,true,false,true,true,false', `trick: another card tapped meanwhile opens after it, the two that move don't (${r.out})`);
    R.ok(r.stars === 3 && r.at === 3, `trick: three stars (${r.points}): the next game has three`);
    R.ok(!errors.length, `trick: no errors ${errors.slice(0, 2).join(' | ')}`);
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
    // the targets that went up after 2.4.1: three stars from before stay three
    await p.evaluate(() => { const S = window.game.S(); S.games = { ...S.games, best: { 'run:normal': 4800, 'run:hard': 7400, 'hop:normal': 3750, 'chop:easy': 2600 }, stars: { 'run:normal': 3, 'run:hard': 3, 'hop:normal': 3, 'chop:easy': 3 } }; window.game.save(); });
    const kept = [(await card('run')).stars, (await card('hop')).stars, (await card('chop')).stars]; R.ok(kept.join() === '033,030,300', `stars: a target that goes up takes none away (${kept})`);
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
  // Carrot Tunnels: what she is shown, once, and when it goes (the boards themselves: digboards.mjs)
  async tunnels() {
    const { page: p, errors } = await phone(); await setup(p, { level: 36, js: 'S.settings.holidays=false; S.settings.gamesPerRound=99; S.howSeen=[];' }); await idle(p);
    const go = async (level, at, seen, card) => { // to a board of this level; seen: what she knows by now
      await p.evaluate(([l, n, k]) => { const S = window.game.S(); if (l) S.games.level.dig = l; (S.games.at ||= {})['dig:' + l] = n; S.howSeen = k.map((q) => 'dig:' + q); S.pet.energy = 100; window.game.game('dig'); }, [level, at, seen]); await sleep(400);
      const on = await p.evaluate(() => document.querySelector('.g-level.on').dataset.l); await tap(p, '.g-start'); await p.waitForFunction(() => window.game.arcade?.()?.kind === 'dig', null, { timeout: 9000 }); return on;
    };
    const st = () => p.evaluate(() => { const a = window.game.arcade(); return { show: a.show?.kind, tip: !!a.tip, lost: a.lost, taps: a.taps, idle: a.idle, stuck: document.querySelector('.dg-again').classList.contains('stuck'), knows: window.game.S().howSeen.filter((k) => /^dig:/.test(k)).map((k) => k.slice(4)).join() }; });
    const till = async (f, ms = 9000) => { for (let t = 0; t < ms; t += 60) { const s = await st(); if (f(s)) return s; await sleep(60); } return null; };
    const turbo = (n) => p.evaluate((v) => { window.game.arcade().A.turbo = v; }, n), close = async () => { await tap(p, '.g-exit'); await sleep(600); };
    const dig = (pts) => p.evaluate((l) => { const a = window.game.arcade(), c = document.querySelector('.game canvas'), r = c.getBoundingClientRect(), ev = (t, [x, y]) => c.dispatchEvent(new PointerEvent(t, { pointerId: 1, clientX: r.left + a.X(x), clientY: r.top + a.Y(y), bubbles: true, cancelable: true })); ev('pointerdown', l[0]); for (let i = 1; i < l.length; i++) for (let k = 1; k <= 12; k++) ev('pointermove', [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * k / 12, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * k / 12]); ev('pointerup', l[l.length - 1]); }, pts);
    R.ok(await go('', 0, []) === 'easy', 'tunnels: never played opens on Easy');
    R.ok(await till((q) => q.tip, 3000), 'tunnels: the hand digs before she has begun'); await pic(p, 'dig-hand');
    await dig([[50, 28], [50, 60], [50, 114]]); R.ok(!(await st()).tip, 'tunnels: her finger comes down, the hand goes');
    R.ok(await till((q) => /dig/.test(q.knows)), 'tunnels: the first carrot is home: the hand is done for good'); await close();
    await go('easy', 0, ['dig']); await sleep(2500); R.ok(!(await st()).tip, 'tunnels: the next time there is no hand at once');
    await turbo(8); R.ok(await till((q) => q.tip), 'tunnels: after a long pause it comes'); R.ok(await till((q) => !q.tip && q.idle > 27) && (await sleep(700), !(await st()).tip), 'tunnels: three strokes, and it leaves her alone'); await close();
    // the first board of Hard has onions and a stone: only one new thing a game
    await go('hard', 0, ['dig']); const one = await till((q) => q.show, 4000); R.ok(one?.show === 'onion', `tunnels: a new thing is shown (${one?.show})`);
    const two = await till((q) => !q.show); await sleep(1800); const now = await st(); R.ok(two && now.knows === 'dig,onion' && !now.show, `tunnels: once, and only one in a game (${now.knows})`); await close();
    await go('hard', 0, ['dig', 'onion']); R.ok((await till((q) => q.show, 4000))?.show === 'stone', 'tunnels: the stone the next time'); await dig([[20, 24], [20, 30]]); R.ok(!(await st()).show, 'tunnels: a finger ends it'); await close();
    // a quick child: she touches before the show is over, and the finished board teaches her what was on it
    await go('hard', 0, ['dig']); await till((q) => q.show, 4000); await dig([[50, 100], [50, 104]]); R.ok(!/onion/.test((await st()).knows), 'tunnels: a show cut short is not remembered');
    const ways = await p.evaluate(async () => { const { wayFrom, pocketOf } = await import('./js/digboard.js'), { b } = window.game.arcade().G; return b.c.map(([x, y, k]) => wayFrom(b, x, y + pocketOf(k) - 4)); }); await turbo(3);
    let d = null; for (let k = 0; k < 4 && !d; k++) { for (const w of ways) await dig(w.map(([x, y]) => [x, y - 2 * (k % 2)])); d = await till((q) => /onion/.test(q.knows), 5000); } R.ok(d?.knows === 'dig,onion,stone', `tunnels: the board is done: she knows what was on it (${d?.knows})`); await close();
    // straight down onto the stone in the middle: nothing she digs can help now, and it says so
    await go('easy', 3, ['dig', 'stone']); await dig([[50, 26], [50, 60]]); await turbo(4); const l = await till((q) => q.lost); R.ok(l?.stuck && l.idle > 8, `tunnels: the carrots lie on the stone: the arrow beats after ${l?.idle.toFixed(0)} s`);
    const h = await till((q) => q.taps > 0); R.ok(l?.taps === 0 && h?.idle >= 20, `tunnels: the hand on it comes later, after ${h?.idle.toFixed(0)} s: she can try first`); R.ok(await till((q) => q.taps >= 3), 'tunnels: and taps it three times'); await pic(p, 'dig-lost'); await turbo(1); await tap(p, '.dg-again'); await sleep(200); const f = await st(); R.ok(!f.lost && !f.stuck && /again/.test(f.knows), 'tunnels: a fresh board, and she knows the arrow'); await sleep(900); R.ok(!(await st()).lost, 'tunnels: and it is quiet');
    // a way that only needs more digging is not lost
    await dig([[50, 26], [50, 36]]); await turbo(4); await sleep(4000); R.ok(!(await st()).lost, 'tunnels: a tunnel that stops halfway is not lost'); await close();
    // the stone's own show, on Easy: the hand goes round it
    await go('easy', 3, ['dig']); const stone = await till((q) => q.show === 'stone', 5000); await sleep(1900); await pic(p, 'dig-stone'); const near = await p.evaluate(async () => { const { stoneAt } = await import('./js/digboard.js'), a = window.game.arcade(), w = a.show.way; return { hits: w.some(([x, y]) => stoneAt(a.G.b, x, y, 6)), low: w.at(-1)[1], far: a.show.far }; });
    R.ok(stone && !near.hits && near.far > 30, `tunnels: a stone clinks, and the hand digs round it, well away (${JSON.stringify(near)})`); await close();
    // later no hand by itself: not after the first game on Easy, not on the other levels. A 💡 comes when a board doesn't give
    // in, and the hand when she asks for it (six in a pocket shuffle all the time: it comes there too)
    await go('easy', 5, ['dig', 'stone', 'onion']); await turbo(8); await till((q) => q.idle > 45); R.ok(!(await st()).tip, 'tunnels: the second game on Easy: no hand after a pause'); await close();
    await go('hard', 11, ['dig', 'stone', 'onion']); await turbo(8); let came = false; await till((q) => { came ||= q.tip; return q.idle > 50; }); const bulb = () => p.evaluate(() => window.game.arcade().bulb); R.ok(!came && !await bulb(), 'tunnels: on Hard no hand and no 💡 at first'); await till((q) => q.idle > 62); await turbo(2);
    R.ok(await bulb() && !(await st()).tip, 'tunnels: after a minute there is a 💡, still no hand'); await tap(p, '.dg-bulb'); R.ok(await till((q) => q.tip, 2000), 'tunnels: she asks, and the hand digs'); await sleep(700); await pic(p, 'dig-bulb'); R.ok(await till((q) => !q.tip, 6000) && (await sleep(1500), !(await st()).tip), 'tunnels: twice, and it goes'); await close();
    await go('normal', 2, ['dig', 'stone', 'onion']); for (let i = 0; i < 2; i++) { await dig([[50, 30], [50, 60]]); await sleep(150); const was = await bulb(); await tap(p, '.dg-again'); await sleep(250); if (i) R.ok(!was && await bulb(), 'tunnels: the same board begun again twice: a 💡 too'); } await close();
    await go('hard', 14, ['dig', 'stone', 'onion']); await dig([[82, 20], [78, 52]]); await turbo(4); R.ok(await till((q) => q.lost, 12000), 'tunnels: on the wall with the window: lost, and it says so'); await close();
    R.ok(await p.evaluate(async () => { const { sfx } = await import('./js/sound.js'); return typeof sfx.dig === 'function' && typeof sfx.clink === 'function'; }), 'tunnels: earth and stone have a sound');
    R.ok(!errors.length, `tunnels: no errors ${errors.slice(0, 2).join(' | ')}`);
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
for (const id of want.length ? want : ['run', 'hop', 'dig', 'memory', 'copy', 'six', 'slip', 'trick', 'sideways', 'again', 'leave', 'tired', 'stars', 'quick', 'old', 'tunnels']) await (RUN[id] ? RUN[id]() : game(id));
await R.end();
