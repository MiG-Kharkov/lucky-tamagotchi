// The Big Run and Up to the Moon: two thumbs, the swipe down, who flies high, what is shown (once, short, any touch ends
// it), the sign of a new record; on the Moon the biscuit, the rain and the time that is left. The clock is moved by hand.
//   node tools/e2e/run.mjs [thumbs dive flyers trees shows never cut away first hole record biscuit rain moon]      BROWSER=webkit too
import { LUCKY } from '../../js/i18n.js';
import { phone, setup, idle, sleep, few, report } from './lib.mjs';

const R = report('run');
async function open(id, level, js = '', device) {
  const { page: p, ctx, errors } = await phone({ device }); const clock = ctx.clock;
  await setup(p, { level: 40, js: `S.settings.holidays=false; S.settings.gamesPerRound=99; S.pet.energy=100; S.locSeen=['garden']; S.worldsSeen=['garden']; S.games.level={${id}:'${level}'}; ${js}` }); await idle(p);
  const g = {
    p, errors, a: (f, x) => p.evaluate(([s, v]) => (0, eval)(`(${s})`)(window.game.arcade(), v), [f.toString(), x]),
    go: (ms) => clock.runFor(ms),
    ev: (type, y, i = 1, x = 200) => p.evaluate(([t, y, i, x]) => (t === 'pointerup' ? window : document.querySelector('.game canvas')).dispatchEvent(new PointerEvent(t, { pointerId: i, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true })), [type, y, i, x]),
    async till(f, ms = 60000, step = 50) { for (let t = 0; t < ms; t += step) { if (await g.a(f)) return t; await clock.runFor(step); } return -1; },
    async start() { await p.evaluate((k) => window.game.game(k), id); await clock.runFor(900); await p.evaluate(() => document.querySelector('.g-start').click()); for (let i = 0; i < 60 && !await p.evaluate(() => window.game.arcade?.()?.A?.t > 0); i++) { await clock.runFor(100); await sleep(20); } },
    async leave() { await p.evaluate(() => document.querySelector('.g-exit').click()); await clock.runFor(1500); },
    async end(name) { R.ok(!errors.length, `${name}: no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close(); },
  };
  await clock.pauseAt(new Date(await p.evaluate(() => Date.now()) + 100)); await g.start(); return g;
}
const KNOWN = `S.howSeen=['run:tap','run:duck','run:glide','run:high'];`, BEST = (id, l, n) => `S.games.best={'${id}:${l}':${n}};`;
const bare = (a) => { a.things.length = 0; }; // nothing on the way
const over = (a) => a.P.slide > 0;

const DO = {
  // one thumb rests on the glass, the other one plays
  async thumbs() {
    const g = await open('run', 'easy', KNOWN + BEST('run', 'easy', 900)); await g.go(300); await g.a(bare);
    await g.ev('pointerdown', 700, 1, 80); await g.go(1200); await g.a(bare);
    await g.ev('pointerdown', 600, 2, 320); await g.go(32); await g.ev('pointermove', 701, 1, 80); await g.go(32); let s = await g.a((a) => ({ up: a.P.vy > 0, slide: a.P.slide > 0 }));
    R.ok(s.up && !s.slide, `the resting thumb trembles: the other one's jump stays a jump ${JSON.stringify(s)}`);
    await g.go(100); await g.ev('pointerup', 600, 2, 320); await g.ev('pointermove', 712, 1, 80); await g.go(16); R.ok(!await g.a(over), 'and nothing slides when the other one is lifted'); await g.go(1200); await g.a(bare);
    await g.ev('pointerdown', 600, 3, 320); await g.go(16); await g.ev('pointermove', 626, 3, 320); await g.go(16); R.ok(await g.a(over), 'a swipe of the second thumb is a slide'); await g.ev('pointerup', 626, 3, 320); await g.ev('pointerup', 712, 1, 80); await g.go(1500); await g.a(bare);
    // held for a glide, the thumb slips down slowly
    await g.ev('pointerdown', 600, 4); for (let i = 1; i <= 28; i++) { await g.go(25); await g.ev('pointermove', 600 + i, 4); } R.ok(!await g.a(over), 'a thumb that slips 28 px in 0.7 s is not a swipe');
    for (let i = 1; i <= 4; i++) { await g.go(16); await g.ev('pointermove', 628 + i * 12, 4); } R.ok(await g.a(over), 'and 48 px at once are one'); await g.ev('pointerup', 676, 4); await g.go(1500); await g.a(bare);
    // in a glide a third tap can do nothing: the thumb that holds goes on holding
    await g.ev('pointerdown', 600, 5, 80); await g.go(60); await g.ev('pointerup', 600, 5, 80); await g.go(200); await g.ev('pointerdown', 600, 6, 80); await g.till((a) => a.P.vy < 0, 1500, 16); await g.go(100); await g.ev('pointerdown', 600, 7, 320); await g.go(60); await g.ev('pointerup', 600, 7, 320); await g.go(300);
    s = await g.a((a) => ({ glide: +a.P.glide.toFixed(2), vy: Math.round(a.P.vy) })); R.ok(s.glide > 0 && s.vy >= -100, `one thumb glides, the other one taps: he still glides ${JSON.stringify(s)}`); await g.ev('pointerup', 600, 6, 80); await g.go(32); R.ok(await g.a((a) => !a.P.glide), 'and falls when the first one goes');
    await g.end('thumbs');
  },
  // from the top of a jump: down at once, and the slide counts from the ground
  async dive() {
    const g = await open('run', 'hard', KNOWN + BEST('run', 'hard', 900)); await g.go(300); await g.a(bare);
    await g.ev('pointerdown', 500); await g.go(300); const top = await g.a((a) => Math.round(a.P.y)); await g.ev('pointermove', 560); await g.ev('pointerup', 560); let n = 0; for (; n < 30 && !await g.a((a) => a.P.ground); n++) await g.go(16);
    const s = await g.a((a) => a.P.slide); R.ok(top > 80 && n * 16 < 160 && s > 0.7, `from ${top} units up he is down in ${n * 16} ms and slides ${s.toFixed(2)} s from there`);
    await g.go(500); R.ok(await g.a(over), 'half a second later he still slides'); await g.go(400); R.ok(!await g.a(over), 'then he runs again'); await g.end('dive');
  },
  // who flies is above his ears: stay down
  async flyers() {
    const g = await open('run', 'normal', KNOWN + BEST('run', 'normal', 900)); await g.go(300);
    const meet = async (jump) => { await g.a(bare); await g.go(1200); await g.a((a) => { a.things.length = 0; a.things.push({ x: a.dist + a.px + 210, y: 150, bee: true, high: true, w: 44, h: 40 }); }); let hit = false; for (let i = 0; i < 80; i++) { if (jump && i === 34) await g.ev('pointerdown', 500); if (jump && i === 40) await g.ev('pointerup', 500); await g.go(16); hit ||= await g.a((a) => a.P.stun > 0); } return hit; };
    R.ok(!await meet(false), 'he runs under it'); R.ok(await meet(true), 'a jump ends in it'); await g.end('flyers');
  },
  // what hangs low: only a slide gets him under it, however early it comes; no jump goes over it; down there he can't get up
  async trees() {
    const g = await open('run', 'normal', BEST('run', 'normal', 900) + "S.howSeen=['run:tap','run:glide','run:high','run:duck1','run:duck2','run:duck3'];"); await g.go(300);
    const swipe = async () => { await g.ev('pointerdown', 500); await g.ev('pointermove', 560); await g.ev('pointerup', 560); };
    const meet = async (act, far = 300) => { await g.a(bare); await g.go(1300); await g.a((a, f) => { a.things.length = 0; a.things.push({ x: a.dist + a.px + f, hang: true, w: 144, h: 250 }); }, far); let hit = false, up = 0, low = 0; for (let i = 0; i < 110; i++) { await act?.(i); await g.go(16); const q = await g.a((a) => ({ hit: a.P.stun > 0, y: a.P.y, low: a.beneath(), gap: a.things[0] ? a.things[0].x - a.dist - a.px : -999 })); hit ||= q.hit; if (q.low) low++; if (Math.abs(q.gap) < 72) up = Math.max(up, q.y); } return { hit, up: Math.round(up), low }; };
    const knows = () => g.p.evaluate(() => window.game.S().howSeen.includes('run:duck'));
    let s = await meet(); R.ok(s.hit && !await knows(), 'he runs into it'); const from = [];
    for (const at of [20, 26, 32, 36, 40]) { s = await meet(async (i) => { if (i === at) { await g.ev('pointerdown', 500); from.push('down'); } if (i === at + 22) await g.ev('pointerup', 500); }); if (!s.hit) from.push(at); } R.ok(!from.some((x) => typeof x === 'number'), `a jump, held long, at five moments: always into it ${from.filter((x) => typeof x === 'number')}`);
    s = await meet(async (i) => { if (i === 2) await swipe(); }, 420); R.ok(s.hit, 'a slide before it can be seen is over before the tree');
    for (const at of [4, 14, 26, 36]) { s = await meet(async (i) => { if (i === at) await swipe(); }); R.ok(!s.hit && s.low > 10, `a slide ${at * 16} ms after it came: under it for ${s.low * 16} ms ${JSON.stringify(s)}`); }
    R.ok(await knows(), 'after that she knows it for good');
    s = await meet(async (i) => { if (i === 30) await swipe(); if (i >= 46 && i % 5 === 0 && await g.a((a) => a.beneath())) { await g.ev('pointerdown', 500); await g.ev('pointerup', 500); } }); R.ok(!s.hit && s.up === 0, `taps down there do nothing ${JSON.stringify(s)}`);
    await g.a(bare); await g.go(1300); await g.ev('pointerdown', 500); await g.ev('pointerup', 500); await g.go(120); R.ok(await g.a((a) => a.P.y > 20), 'and out of it he jumps again'); await g.end('trees');
  },
  // each level has what it is said to have: Easy nobody who flies, and one thing at a time; every tree can be reached on the ground
  async levels() {
    for (const [level, best] of [['easy', 900], ['normal', 900], ['hard', 900]]) {
      const g = await open('run', level, KNOWN + BEST('run', level, best)); const n = { hang: 0, bee: 0, block: 0 }; let near = 1e9;
      await g.p.evaluate(() => { window.__met = []; const seen = new Set(); setInterval(() => { const a = window.game.arcade?.(); if (!a?.things) return; for (const t of a.things) if ((t.hang || t.bee || t.id) && !seen.has(t)) { seen.add(t); window.__met.push({ k: t.hang ? 'hang' : t.bee ? 'bee' : 'block', x: t.x, w: t.w, y: t.y }); } }, 100); });
      const secs = level === 'easy' ? 70 : level === 'normal' ? 84 : 99; for (let t = 0; t < secs; t += 3) await g.go(3000);
      const met = (await g.p.evaluate(() => window.__met)).sort((a, b) => a.x - b.x); met.forEach((m, i) => { n[m.k]++; if (m.k === 'hang' && met[i - 1]?.k === 'block') near = Math.min(near, m.x - met[i - 1].x); });
      R.ok(n.hang >= 4 && (level === 'easy' ? !n.bee : n.bee > 0) && !met.some((m) => m.k === 'bee' && m.y < 145) && near > 300, `${level}: ${JSON.stringify(n)}, from a block to the next tree ${Math.round(near)} at least`); await g.end(level);
    }
  },
  // she has records, but nobody has shown her what hangs low and the one that flies high: one a game, then never again
  async shows() {
    const g = await open('run', 'normal', BEST('run', 'normal', 3000)), seen = []; let left = 0;
    for (let k = 1; k <= 3; k++) {
      let at = -1, n = 0, was = false; const free = [];
      for (let t = 0; t < 34000; t += 50) {
        const s = await g.a((a) => ({ k: a.show?.k, t: a.A.t, held: a.held, gap: a.show && a.show.at.x - a.dist - a.px, bare: !a.know.high && a.lesson !== 'high' && !a.show && a.things.some((q) => q.high) })); if (s.bare) free.push(s.t);
        if (s.k && !was) { n++; seen.push(s.k); at = s.t; } was = !!s.k;
        if (s.k === 'duck' && s.t - at > 0.5) { await g.ev('pointerdown', 500); await g.go(16); await g.ev('pointermove', 560); await g.ev('pointerup', 560); const v = await g.a((a) => ({ over: a.show?.over !== false, slide: a.P.slide > 0, stun: a.P.stun > 0 })); await g.go(900); const e = await g.a((a) => ({ show: !!a.show, hit: a.P.stun > 0 })); R.ok(v.over && v.slide && !e.show && !e.hit, `the swipe ends it at once, he slides under that very one ${JSON.stringify({ ...v, ...e })}`); was = false; }
        if (s.k === 'high' && s.t - at > 0.65 && !left) { await g.ev('pointerdown', 500); await g.ev('pointerup', 500); await g.go(200); left = 1; R.ok(await g.a((a) => !a.show && a.P.y > 20), 'any touch ends it, and it is her jump'); was = false; }
        await g.go(50);
      }
      R.ok(n <= 1 && !free.length, `game ${k}: shown ${n ? seen.at(-1) : 'nothing'}, nobody flies high before that`); await g.leave(); if (k < 3) await g.start();
    }
    R.ok(seen.join() === 'duck,high', `in three games: ${seen.join(', ')}`); await g.end('shows');
  },
  // a finger is down: nothing is shown; nobody touches at all: 1.5 s at most, the clock waits, three games at most
  async never() {
    const g = await open('run', 'hard', BEST('run', 'hard', 3000), 'se'), n = [];
    await g.ev('pointerdown', 500); await g.till((a) => a.A.t > 22); R.ok(await g.a((a) => a.shows === 0), 'with a finger down nothing is shown'); await g.ev('pointerup', 500); await g.leave();
    for (let k = 0; k < 5; k++) { await g.start(); const w = await g.till((a) => a.show || a.A.t > 24, 40000, 16), s = w < 0 ? null : await g.a((a) => a.show && { k: a.show.k, t: a.A.t, held: a.held, clock: a.A.t - a.held }); if (!s) { n.push('-'); await g.leave(); continue; }
      n.push(s.k); await g.till((a) => !a.show, 4000, 16); const e = await g.a((a) => ({ t: a.A.t, clock: a.A.t - a.held, gap: Math.min(...a.things.filter((q) => (q.bee || q.hang) && !q.done).map((q) => q.x - a.dist - a.px - (q.hang ? 72 : 0)).filter((x) => x > 0)) })); if (!k) R.ok(e.t - s.t <= 1.55 && e.clock - s.clock < 0.3 && e.gap / 355 > 0.5, `it takes ${(e.t - s.t).toFixed(2)} s, ${(e.clock - s.clock).toFixed(2)} s of the clock, then ${Math.round(e.gap / 355 * 1000)} ms are left`); await g.leave(); }
    R.ok(n.join() === 'duck,high,duck,duck,-', `never touched, five games: ${n.join(', ')}`); await g.end('never');
  },
  // a tap in the first moment of the show of the high one: seen, but not learned; the next game shows it again, and then for good
  async cut() {
    const g = await open('run', 'normal', BEST('run', 'normal', 3000) + "S.howSeen=['run:duck','run:duck1'];"), seen = () => g.p.evaluate(() => window.game.S().howSeen.filter((x) => x.startsWith('run:high')).join());
    for (const [ms, want] of [[200, 'run:high1'], [900, 'run:high1,run:high,run:high2']]) { await g.till((a) => a.show, 30000, 16); const k = await g.a((a) => a.show?.k); await g.go(ms); await g.ev('pointerdown', 500); await g.ev('pointerup', 500); await g.go(300); const s = await seen(); R.ok(k === 'high' && s.split(',').sort().join() === want.split(',').sort().join(), `touched after ${ms} ms: ${k}, learned: ${s}`); await g.leave(); await g.start(); }
    const w = await g.till((a) => a.show, 25000); R.ok(w < 0, 'then never again'); await g.end('cut');
  },
  // a finger is down when the first high one comes: he can't be shown, so he flies away, and the next one is shown
  async away() {
    const g = await open('run', 'normal', BEST('run', 'normal', 3000) + "S.howSeen=['run:duck','run:duck1'];"); await g.ev('pointerdown', 500); const t = await g.till((a) => a.things.some((q) => q.high && Math.abs(q.x - a.dist - a.px) < 40), 30000, 16), s = await g.a((a) => ({ y: Math.round(a.things.find((q) => q.high).y), shows: a.shows, know: a.know.high })); await g.ev('pointerup', 500);
    R.ok(t > 0 && s.y > 250 && !s.shows && !s.know, `over Lucky he is ${s.y} units up`); const u = await g.till((a) => a.show, 25000); R.ok(u > 0 && await g.a((a) => a.show.k === 'high'), `the next one is shown ${(u / 1000).toFixed(1)} s later`); await g.end('away');
  },
  // the burrow: the dark closes round him as a clean hole, all round (no black wedges inside, no gaps outside)
  async hole() {
    const g = await open('run', 'normal', KNOWN + BEST('run', 'normal', 3000) + "S.worldsSeen=['garden','candy'];"); await g.go(300); await g.a((a) => { a.things.length = 0; a.things.push({ x: a.dist + a.px + 60, y: 0, burrow: true, w: 60, h: 150 }); }); await g.till((a) => a.wipe, 3000, 16); let n = 0, bad = 0, most = 0;
    const look = (a) => {
      const { g: c, W, H } = a.A, { t } = a.wipe, q = t < 0.42 ? 1 - t / 0.42 : (t - 0.42) / 0.58, r = Math.max(W, H) * 1.1 * q * q, w = c.canvas.width, z = w / W, d = c.getImageData(0, 0, w, c.canvas.height).data, all = [];
      for (let x = 4; x < W - 4; x += 12) for (let y = H * 0.36; y < H - 4; y += 12) { const i = (Math.round(y * z) * w + Math.round(x * z)) * 4; all.push([x, y, d[i] === 0x1d && d[i + 1] === 0x12 && d[i + 2] === 0x0c]); }
      let wrong = 1e9; for (let cy = H * 0.3; cy < H; cy += 3) wrong = Math.min(wrong, all.filter(([x, y, dark]) => { const l = Math.hypot(x - W * 0.22, y - cy); return Math.abs(l - r) > 5 && dark !== (l > r); }).length); // (where Lucky is just now: tried out; higher up is the name of the new world)
      return { wrong, dark: all.filter((o) => o[2]).length / all.length };
    };
    for (; await g.a((a) => !!a.wipe && a.wipe.t < 0.97); n++) { const s = await g.a(look); bad = Math.max(bad, s.wrong); most = Math.max(most, s.dark); await g.go(32); }
    R.ok(n > 10 && most > 0.95 && bad < 4, `${n} pictures of it, at most ${bad} points of the wrong colour`); await g.end('hole');
  },
  // nobody has played it on this phone: first of all the tap
  async first() { const g = await open('run', 'easy', 'S.games.best={};'); const t = await g.till((a) => a.show, 15000); R.ok(t >= 0 && await g.a((a) => a.show.k === 'tap'), 'a new player is shown the tap first'); await g.end('first'); },
  // the sign of a record: once, 20 points past it, the cup stays; without a record there is none
  async record() {
    for (const best of [40, 0]) { const g = await open('hop', 'easy', best ? BEST('hop', 'easy', best) : 'S.games.best={};'); await g.p.evaluate(() => { window.__signs = new Map(); window.__watch = () => { const a = window.game.arcade(), c = a.list.filter((q) => !q.gone && q.y < a.P.y && q.y > a.P.y - 0.5).sort((x, y) => y.y - x.y)[0]; if (c && a.P.vy < 0.25) a.goal(c.x); for (const t of a.A.texts) if (/record/i.test(t.text ?? t.s ?? JSON.stringify(t)) && !window.__signs.has(t)) window.__signs.set(t, a.points); }; });
      for (let i = 0; i < 1200 && await g.a((a) => a.points < 400); i++) { await g.go(16); await g.p.evaluate(() => window.__watch()); } const s = await g.p.evaluate(() => ({ at: [...window.__signs.values()], cup: document.querySelector('.g-info').innerHTML.includes('🏆') || /1f3c6|trophy|cup/i.test(document.querySelector('.g-info').innerHTML), points: window.game.arcade().points }));
      R.ok(best ? s.at.length === 1 && s.at[0] >= best + 20 && s.cup : !s.at.length && !s.cup, `best ${best}: at ${s.points} points the sign came ${s.at.length} times (${s.at}), cup ${s.cup}`);
      await g.leave(); const kept = await g.p.evaluate(() => window.game.S().games.best['hop:easy'] || 0); R.ok(best ? kept >= s.points : !kept, best ? `left with ✕ after the sign: the record is hers (${kept})` : 'without the sign a round she left is no record, as before');
      if (best) { const said = await g.p.evaluate(() => document.querySelector('.bubble').textContent); R.ok(LUCKY.gameGreat.some((x) => said.includes(x[1] ?? x.en ?? x)), `and Lucky says so: ${said}`); } await g.end('record'); }
  },
  // a broken biscuit is seen to fall
  async biscuit() {
    const g = await open('hop', 'easy', BEST('hop', 'easy', 5000)); await g.go(1500); await g.a((a) => { for (const p of a.list) p.kind = 'cookie'; }); await g.p.evaluate(() => { window.__see = () => { const a = window.game.arcade(), c = a.list.find((q) => q.y < a.P.y); if (c) a.goal(c.x); }; });
    let n = 0; for (let i = 0; i < 200 && !await g.a((a) => a.list.some((q) => q.kind === 'cookie' && q.gone)); i++) { await g.p.evaluate(() => window.__see()); await g.go(16); } while (n < 60 && await g.a((a) => a.list.some((q) => q.kind === 'cookie' && q.gone))) { n++; await g.go(16); } R.ok(n * 16 >= 300 && n * 16 <= 500, `the pieces sink for ${n * 16} ms, then they are gone`); await g.end('biscuit');
  },
  // rain in the way of a throw is harmless, rain in a plain hop is not
  async rain() {
    const g = await open('hop', 'normal', BEST('hop', 'normal', 5000)); await g.go(400);
    const meet = async (vy, thrown) => { await g.till((a) => a.P.vy > 0.6, 4000, 16); await g.a((a, [v, th]) => { a.things.length = 0; a.P.vy = v; a.P.thrown = th; a.things.push({ bad: true, e: '⛈️', x: a.P.x, y: a.P.y + 0.12, x0: a.P.x, ph: -a.A.t * 1.1 }); window.__c = a.things[0]; }, [vy, thrown]); let sad = false; for (let i = 0; i < 25; i++) { await g.go(16); sad ||= await g.a((a) => a.P.sad > 0); } return { done: await g.p.evaluate(() => !!window.__c.done), sad }; };
    const a = await meet(2.1, true), b = await meet(1.3, false); R.ok(a.done && !a.sad && b.done && b.sad, `thrown up: it bursts (${JSON.stringify(a)}); a plain hop: he gets wet (${JSON.stringify(b)})`); await g.end('rain');
  },
  // the time that is left becomes points, counted up in the pill; the card says the same
  async moon() {
    const g = await open('hop', 'easy', BEST('hop', 'easy', 5000), 'se'); await g.go(3000); await g.a((a) => { a.P.y = a.top - 0.02; a.P.vy = 1; }); await g.till((a) => a.P.y >= a.top && a.P.vy === 0, 3000, 16);
    const pill = () => g.p.evaluate(() => { const m = document.querySelector('.g-info').textContent.replace(/[^\d:]+/g, ' ').trim().split(' '); return { n: +m[0], clock: m.at(-1) }; }); const s0 = await pill(); await g.go(600); const s1 = await pill(); await g.go(1000); const s2 = await pill(), all = await g.a((a) => a.points); // (a star right at the Moon may still be his)
    R.ok(s0.n < s1.n && s1.n < s2.n && s2.n === all && s2.clock === '0:00' && all - s0.n > 200, `the pill counts ${s0.n} → ${s1.n} → ${s2.n}, the clock ${s0.clock} → ${s2.clock}`);
    await g.go(4000); const card = await g.p.evaluate(() => document.querySelector('.game-card.over h2')?.textContent.replace(/\D/g, '')); R.ok(card === String(all), `the card says ${card}`); await g.end('moon');
  },
};
const want = process.argv.slice(2);
await few(Object.keys(DO).filter((k) => !want.length || want.includes(k)), async (k) => { try { await DO[k](); } catch (e) { R.ok(false, `${k}: ${e.message.split('\n')[0]}`); } }, 1);
await R.end();
