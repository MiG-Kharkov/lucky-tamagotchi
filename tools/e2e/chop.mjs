// Ninja Chop: played by a finger that draws strokes, to its end card; what is cut really splits; the hedgehog, a pause,
// a second finger, leaving in the middle, small screens, the season, the hand that shows how.   node tools/e2e/chop.mjs   (BROWSER=webkit)
import { chopRules } from '../../js/chop.js';
import { phone, setup, sleep, shot, idle, tap, report, few, PHONES } from './lib.mjs';

const R = report('chop'), pic = async (p, n) => process.env.PICS && shot(p, 'chop-' + n);
PHONES.w320 = { ...PHONES.se, viewport: { width: 320, height: 568 } };
const till = async (f, ms = 15000) => { for (let t = 0; t < ms; t += 120) { const v = await f(); if (v) return v; await sleep(120); } return false; };
const over = (p) => p.evaluate(() => { const c = document.querySelector('.game-card.over:not([hidden])'); return c && { stars: c.querySelectorAll('.g-stars i.on').length, text: c.querySelector('h2')?.textContent }; });
async function start(o, level = 'normal', js = '') {
  const { page: p, errors, ctx } = await phone(o); await setup(p, { level: 36, js: `S.settings.gamesPerRound=99; S.pet.energy=100; S.games.level={chop:'${level}'}; ${js}` }); await idle(p);
  await p.evaluate(() => window.game.game('chop')); await sleep(400); await p.evaluate(() => document.querySelector('.g-start').scrollIntoView({ block: 'center' })); await tap(p, '.g-start'); // (on the smallest phone the card scrolls)
  R.ok(await till(() => p.evaluate(() => window.game.arcade?.()?.kind === 'chop' && window.game.arcade().A.t > 0)), `${level}: it starts`);
  return { p, errors, ctx };
}
// strokes in the page, one after another, through what is up there (never near the hedgehog); it looks at every frame
const BOT = () => {
  const c = document.querySelector('.game canvas'), r = c.getBoundingClientRect(), ev = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: 1, clientX: r.left + x, clientY: r.top + y, bubbles: true, cancelable: true }));
  let s = null, rest = 5; window.__seen = new Set(); window.__out = 0;
  const step = () => {
    const a = window.game.arcade?.(); if (!a || a.kind !== 'chop' || a.done || !c.isConnected) return; requestAnimationFrame(step);
    for (const t of a.R.things) { window.__seen.add(a.what(t).e); if (t.wait <= 0 && !t.out && (t.x < t.size * 0.3 || t.x > a.box.W - t.size * 0.3)) window.__out++; }
    if (a.L.x < 10 || a.L.x > a.box.W - 10 || a.L.y > a.box.H) window.__out++;
    if (s) { s.q = Math.min(1, s.q + 0.2 * a.A.turbo); ev('pointermove', s.x + s.dx * s.q, s.y + s.dy * s.q); if (s.q === 1) { ev('pointerup', s.x + s.dx, s.y + s.dy); s = null; rest = 3; } return; }
    if (--rest > 0 || a.R.sleep > 0) return;
    const lead = 0.03 * a.A.turbo, at = a.R.things.filter((t) => t.wait <= 0 && !t.done && !t.awake && t.y < a.box.H - 50 && t.y > 60).map((t) => [t.x + t.vx * lead, t.y + t.vy * lead, t.hog]), v = at.filter((t) => !t[2]), hogs = at.filter((t) => t[2]);
    for (const [x, y] of v) for (let i = 0; i < 6; i++) { const o = v[(i * 7) % v.length], w = o[0] === x ? i : Math.atan2(o[1] - y, o[0] - x), z = { x: x - Math.cos(w) * 70, y: y - Math.sin(w) * 70, dx: Math.cos(w) * 220, dy: Math.sin(w) * 220, q: 0 }; if (hogs.some((h) => { const u = Math.max(0, Math.min(1, ((h[0] - z.x) * z.dx + (h[1] - z.y) * z.dy) / 48400)); return Math.hypot(z.x + z.dx * u - h[0], z.y + z.dy * u - h[1]) < 62; })) continue; s = z; ev('pointerdown', z.x, z.y); return; }
  };
  step();
};

const RUN = {
  // a whole game at Christmas
  async whole() {
    const { p, errors, ctx } = await start({ when: '2026-12-20T11:00:00' });
    await p.evaluate(BOT); await p.evaluate(() => { window.game.arcade().A.turbo = 4; });
    await till(() => p.evaluate(() => window.game.arcade().R.t > 14), 25000); await pic(p, 'play');
    const m = await p.evaluate(() => { const a = window.game.arcade(); return { cut: a.R.cut, halves: a.halves.length, pts: a.R.points }; });
    R.ok(m.cut > 8 && m.pts >= m.cut * 10, `things are cut (${m.cut}, ${m.pts} points)`);
    await p.evaluate(() => { window.game.arcade().R.t = 48; }); // (the middle of it is more of the same)
    R.ok(await till(() => p.evaluate(() => window.game.arcade().done?.t > 1.6), 25000), 'everything becomes salad'); await pic(p, 'salad');
    const pts = await p.evaluate(() => window.game.arcade().R.points), end = await till(() => over(p), 12000);
    const bowl = await p.evaluate(() => window.game.arcade().bowl), sweet = bowl.filter((x) => x.sweet); R.ok(bowl.length > 5 && !sweet.length, `no sweets in Lucky's salad (${bowl.length} pieces, ${sweet.length} of them sweet)`);
    R.ok(end && end.stars >= 1 && end.text.replace(/\D/g, '') === String(pts), `the end card: ${end?.text}, ${end?.stars} stars`);
    const see = await p.evaluate(() => ({ seen: [...window.__seen], skins: window.game.arcade().skins, out: window.__out, best: window.game.S().games.best['chop:normal'] }));
    R.ok(see.skins.length >= 2 && see.skins.every((s) => see.seen.includes(s)), `the season's things fly among the rest (${see.skins.map((s) => s.split('/').pop()).join(', ')})`);
    R.ok(see.out === 0, 'nothing leaves the sides of the screen'); R.ok(see.best === pts, 'the record is kept');
    R.ok(!errors.length, `no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
  },
  // things put under a slow and a quick finger, by hand
  async rules() {
    const { p, errors, ctx } = await start({}, 'hard');
    const put = (list) => p.evaluate((l) => { const a = window.game.arcade(); a.R.things.length = 0; for (const [x, y, o] of l) a.R.things.push({ id: Math.random(), kind: 41, x, y, vx: 0, vy: 0, g: 0, rot: 0, vr: 0, size: 80, r: 46, wait: 0, safe: 0, ta: 1, ...o }); }, list);
    const ev = (t, x, y, id = 1) => p.evaluate(([t, x, y, id]) => document.querySelector('.game canvas').dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true })), [t, x, y, id]);
    const now = () => p.evaluate(() => { const r = window.game.arcade().R; return { cut: r.cut, pts: r.points, best: r.best, row: r.combo, woke: r.woke, sleep: r.sleep, halves: window.game.arcade().halves.length }; });
    // one jump of the finger over three of them: every one is on its way
    await put([[110, 400], [190, 400], [270, 400]]); await ev('pointerdown', 50, 400); await ev('pointermove', 210, 401); await ev('pointermove', 340, 400); await ev('pointerup', 340, 400); await sleep(60); let s = await now();
    R.ok(s.cut === 3 && s.pts === 60 && s.best === 3 && s.halves >= 6, `a stroke of two points cuts all three: ${s.pts} points, ${s.halves} halves`); await pic(p, 'three');
    // a tap cuts nothing
    await put([[190, 500]]); await ev('pointerdown', 190, 500); await ev('pointerup', 190, 500); await sleep(50); R.ok((await now()).cut === 3, 'a tap cuts nothing');
    // a stroke is only so long: the fourth thing at its far end stays whole
    await put([[60, 300], [350, 300], [350, 600]]); await ev('pointerdown', 20, 300); for (const x of [120, 240, 360]) await ev('pointermove', x, 300); await ev('pointermove', 350, 420); await ev('pointermove', 350, 640); await sleep(50); s = await now();
    R.ok(s.cut === 5, `a stroke that is too long dies on its way (${s.cut - 3} of 3)`); await ev('pointerup', 350, 640);
    // a second finger is nothing, and when the first one is lifted no stroke jumps to it
    await put([[200, 450]]); await ev('pointerdown', 40, 200, 1); await ev('pointerdown', 380, 700, 2); await ev('pointerup', 40, 200, 1); await sleep(60); s = await now(); R.ok(s.cut === 5, 'the second finger makes no stroke of its own'); await ev('pointerup', 380, 700, 2);
    // one stroke right after another, while Lucky still flies along the first
    await put([[110, 400], [270, 560]]); for (const [x, y] of [[60, 400], [200, 560]]) { await ev('pointerdown', x, y); for (const d of [40, 80, 130]) { await ev('pointermove', x + d, y); await sleep(25); } await ev('pointerup', x + 130, y); } await ev('pointerdown', 40, 200); await sleep(120); await ev('pointerup', 40, 200); s = await now(); R.ok(s.cut === 7 && !errors.length, `strokes one right after another: ${s.cut - 5} of 2`);
    // the hedgehog
    await put([[190, 420, { hog: true, r: 30, kind: -1 }]]); await ev('pointerdown', 90, 420); await ev('pointermove', 150, 420); await ev('pointermove', 230, 420); await ev('pointerup', 230, 420); await sleep(60); s = await now();
    R.ok(s.woke === 1 && s.row === 0 && s.sleep > 0.5 && s.pts === 110, `the hedgehog wakes: the row is broken, the points stay (${s.pts})`); await pic(p, 'hog');
    await put([[190, 420]]); await ev('pointerdown', 90, 420); await ev('pointermove', 170, 420); await ev('pointermove', 260, 420); await ev('pointerup', 260, 420); await sleep(40); R.ok((await now()).cut === s.cut, 'a sleeping blade cuts nothing');
    await till(() => p.evaluate(() => window.game.arcade().R.sleep <= 0), 4000); await put([[190, 420]]); await ev('pointerdown', 90, 420); await ev('pointermove', 170, 420); await ev('pointermove', 260, 420); await ev('pointerup', 260, 420); await sleep(40); R.ok((await now()).cut === s.cut + 1, 'and a second later it does again');
    // a pause in the middle of a stroke: 3, 2, 1, and it goes on from where it was
    const hide = (h) => p.evaluate((v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h);
    await ev('pointerdown', 100, 300); await hide(true); const t0 = await p.evaluate(() => window.game.arcade().R.t); await sleep(500); const t1 = await p.evaluate(() => window.game.arcade().R.t); await hide(false); await sleep(200);
    const count = await p.evaluate(() => !!document.querySelector('.g-count')); R.ok(t1 === t0 && count, 'hidden: it stands still, then counts in'); R.ok(await till(() => p.evaluate((t) => window.game.arcade().R.t > t + 0.2, t1), 8000), 'and goes on');
    // left in the middle: the points count
    const h = await p.evaluate(() => { const S = window.game.S(); window.game.arcade().R.points = 6000; return S.level * 1000 + S.hearts; }); await tap(p, '.g-exit'); await sleep(700);
    R.ok(await p.evaluate((b) => { const S = window.game.S(); return window.game.now().mode === 'main' && S.level * 1000 + S.hearts > b; }, h), 'left in the middle: back to Lucky, with hearts for it');
    R.ok(!errors.length, `no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
  },
  // the hand: for somebody new till the first cut; with a record not at the start, only on Easy after six seconds without a stroke
  async hand() {
    { const { p, errors, ctx } = await start({}, 'easy', 'S.games.best={}; S.howSeen=[];'); const now = () => p.evaluate(() => { const a = window.game.arcade(); return { hand: a.hand, knows: a.knows, cut: a.R.cut }; });
      R.ok((await now()).hand, 'nobody has played it here: the hand is there'); await p.evaluate(BOT); await till(async () => (await now()).cut > 0); await sleep(200); const s = await now();
      R.ok(!s.hand && s.knows && await p.evaluate(() => window.game.S().howSeen.includes('chop:swipe')), 'after the first cut it is learned for good'); R.ok(!errors.length, `no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close(); }
    const { p, errors, ctx } = await start({}, 'easy', "S.games.best={'chop:easy':900}; S.howSeen=[];"); const now = () => p.evaluate(() => { const a = window.game.arcade(); return { t: a.R.t, hand: a.hand, helps: a.helps }; }); let early = false, first = 0;
    await p.evaluate(() => { window.game.arcade().A.turbo = 3; }); await till(async () => { const s = await now(); if (s.t < 6) early ||= s.hand; else if (s.hand) first ||= s.t; return s.t > 40; }, 30000); const s = await now();
    R.ok(!early && first > 6 && first < 9 && s.helps === 3, `she has a record: no hand at the start, the first after ${first.toFixed(1)} s without a stroke, ${s.helps} in the whole game`); R.ok(!errors.length, `no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
  },
  // whoever cuts everything at its highest point: how long the air is empty (plain node)
  async empty() {
    const share = (lv) => { let gone = 0, all = 0; for (let g = 0; g < 12; g++) { const Q = chopRules(lv, { W: 393, H: 852, k: 1, top: 57 }, 8); for (let i = 0; i < 60 * 52; i++) { Q.step(1 / 60); for (const t of Q.things) if (t.wait <= 0 && t.vy > -40) t.done = true; if (i > 300) { all++; if (!Q.things.some((t) => !t.done && !t.hog)) gone++; } } } return gone / all; };
    const [easy, normal, hard] = ['easy', 'normal', 'hard'].map(share); R.ok(easy < 0.25, `the air is empty for ${Math.round(easy * 100)}% of the time on Easy (${Math.round(normal * 100)}% on Normal, ${Math.round(hard * 100)}% on Hard)`);
  },
  // nobody cuts: how high things fly and how near the sides, on every screen (plain node)
  async flight() {
    for (const [W, H, k] of [[393, 852, 1], [375, 667, 0.9], [320, 568, 0.8], [430, 932, 1.1]]) for (const lv of ['easy', 'hard']) {
      const R1 = chopRules(lv, { W, H, k, top: 57 }, 8), top = new Map(); let side = 999;
      for (let i = 0; i < 60 * 52; i++) { R1.step(1 / 60); for (const t of R1.things) if (t.wait <= 0 && !t.out) { top.set(t.id, Math.min(top.get(t.id) ?? 1e9, t.y - t.size / 2)); side = Math.min(side, t.x - t.size * 0.3, W - t.x - t.size * 0.3); } }
      const v = [...top.values()], hi = Math.min(...v), low = Math.max(...v.slice(0, -6)); R.ok(hi >= 53 && low < H * 0.72 && side >= 0, `${W}x${H} ${lv}: ${v.length} things fly up to ${Math.round(hi)}…${Math.round(low)} of ${H}, ${Math.round(side)} px from the sides`);
    }
  },
  async small() {
    for (const device of ['se', 'w320']) {
      const { p, errors, ctx } = await start({ device }, 'hard'); await p.evaluate(BOT); await sleep(3000); await till(() => p.evaluate(() => window.game.arcade().R.cut > 1), 6000); await pic(p, device);
      const s = await p.evaluate(() => { const a = window.game.arcade(), c = document.querySelector('.game canvas').getBoundingClientRect(); return { out: window.__out, cut: a.R.cut, fit: c.width <= innerWidth && c.height <= innerHeight, feet: a.L.y + a.L.size * 0.41 <= a.box.H }; });
      R.ok(s.fit && s.feet && s.out === 0 && s.cut > 1, `${device}: all of it on the screen (cut ${s.cut})`);
      R.ok(!errors.length, `${device}: no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
    }
  },
};
const want = process.argv.slice(2);
await few(Object.keys(RUN).filter((k) => !want.length || want.includes(k)), async (k) => { try { await RUN[k](); } catch (e) { R.ok(false, `${k}: ${e.message.split('\n')[0]}`); } }, 2);
await R.end();
