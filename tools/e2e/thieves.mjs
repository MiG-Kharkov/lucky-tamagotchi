// Carrot Thieves. First how the chicks run, in plain node (no jumps, nobody through anybody, the thieves don't keep
// together, room between them when they stop), and three made-up people who follow them with their eyes. Then the game in
// a browser: a bot points out the thieves, taps an honest one now and then, holds a finger on a runner, leaves in the middle.
//   node tools/e2e/thieves.mjs   BROWSER=webkit too
import { phone, setup, sleep, tap, few, shot, report } from './lib.mjs';
import { Flock, STEPS, FIRST, ROUNDS, ALL, pay, rowPay, nextStep, THIEVES } from '../../js/thieves.js';

const R = report('thieves');
// the field on a phone, as the game lays it out
const field = (W, H, k) => { const size = 54 * k; return { size, k, w: W - size - 26, h: H - 6 - 100 * k - (57 + 46) - size - 8 }; };
const PHONES = { '393×852': field(393, 852, 1.008), '375×667': field(375, 667, 0.953), '320×568': field(320, 568, 0.811) };
for (const [name, f] of Object.entries(PHONES)) {
  let near = 9, together = 0, jump = 0, gap = 99, out = 0, moved = 0, n = 0;
  for (let s = 0; s < STEPS.length; s++) for (let r = 0; r < 6; r++) {
    const [th, many, v] = STEPS[s], F = new Flock(f), long = new Map(); F.count(many); F.steal(th); const from = F.list.map((c) => [c.x, c.y]);
    for (let i = 0; i < 360; i++) {
      const was = F.list.map((c) => [c.x, c.y]); F.step(1 / 60, v, 1);
      F.list.forEach((c, q) => { jump = Math.max(jump, Math.hypot(c.x - was[q][0], c.y - was[q][1]) / (v * f.k / 60)); if (c.x < 0 || c.y < 0 || c.x > f.w || c.y > f.h) out++; });
      near = Math.min(near, F.gap() / f.size + 1);
      const T = F.list.filter((c) => c.thief); T.forEach((a, x) => T.forEach((b, y) => { if (y <= x) return; const k = x + '-' + y, t = Math.hypot(a.x - b.x, a.y - b.y) < f.size * 1.6 ? (long.get(k) || 0) + 1 / 60 : 0; long.set(k, t); together = Math.max(together, t); }));
    }
    F.list.forEach((c, q) => { moved += Math.hypot(c.x - from[q][0], c.y - from[q][1]); n++; });
    for (let i = 0; i < 60; i++) F.step(1 / 60, v, 0);
    gap = Math.min(gap, F.gap() / f.k);
  }
  R.ok(near > 0.85 && jump < 2 && !out && together < 3 && gap > 8, `${name}: never nearer than ${near.toFixed(2)} of a chick, no jumps (×${jump.toFixed(1)}), two thieves side by side ${together.toFixed(1)} s at most, ${gap.toFixed(0)} px between them at the stop, ${(moved / n).toFixed(0)} px from where they began`);
}

// three people. ease: how many thieves they follow without trouble; slip: how often one is lost, a second at 100 px a
// second with another chick beside him. A model, not a child: it tells the steps and the levels apart
const PEOPLE = { beginner: { ease: 2, slip: 0.16 }, regular: { ease: 3, slip: 0.085 }, skilled: { ease: 4, slip: 0.045 } };
function watch(s, P, f) {
  const [th, many, v] = STEPS[s], F = new Flock(f), dt = 1 / 30, risk = P.slip * (v / 100) * Math.exp(0.5 * Math.max(0, th - P.ease)); F.count(many); F.steal(th);
  let eyes = F.list.filter((c) => c.thief);
  for (let q = 5 + Math.random() * 1.6; q > 0; q -= dt) {
    F.step(dt, v, 1);
    eyes = eyes.map((c) => { if (!c) return c; let o = null, d = f.size * 1.6; for (const x of F.list) { const e = x === c ? 1e9 : Math.hypot(x.x - c.x, x.y - c.y); if (e < d) { d = e; o = x; } } return Math.random() < risk * dt * (o ? 1 : 0.15) ? (o && Math.random() < 0.6 && !eyes.includes(o) ? o : null) : c; });
  }
  let found = 0, miss = 0; const left = new Set(F.list), ask = (c) => { left.delete(c); if (c.thief) found++; else miss++; };
  for (const c of eyes) if (c && miss < 2 && left.has(c)) ask(c);
  while (found < th && miss < 2) ask([...left][Math.floor(Math.random() * left.size)]);
  return { found, miss, all: found === th };
}
for (const lv in FIRST) {
  const line = [], T = THIEVES.target[lv];
  for (const [who, P] of Object.entries(PEOPLE)) {
    const pts = [], st = [0, 0, 0, 0]; let tops = 0;
    for (let g = 0; g < 30; g++) { let s = FIRST[lv], p = 0, row = 0, top = s; for (let r = 0; r < ROUNDS; r++) { const q = watch(s, P, PHONES[g % 2 ? '393×852' : '375×667']); p += q.found * pay(s, lv); if (q.all) { p += ALL; row = q.miss ? 0 : row + 1; if (row) p += rowPay(row); } else row = 0; s = nextStep(s, q.miss, q.all, lv); top = Math.max(top, s); } pts.push(p); tops += top; st[p >= T ? 3 : p >= T * 0.55 ? 2 : 1]++; }
    pts.sort((a, b) => a - b); line.push(`${who} ${pts[15]}, ${STEPS[FIRST[lv]][1]} → ${STEPS[Math.round(tops / 30)][1]} chicks (★ ${st.slice(1).map((x) => Math.round(x / 0.3) + '%').join(' ')})`);
  }
  console.log(`   ${lv}: ${line.join(', ')}`);
}

// ---------- in the browser
const peek = (p) => p.evaluate(() => { const a = window.game.arcade?.(); if (a?.kind !== 'thieves') return null; const c = (x) => [...a.at(x), x.look]; return { phase: a.phase, t: a.t, round: a.round, step: a.step, points: a.points, found: a.found, want: a.want, row: a.row, heap: a.heap, size: a.size, W: a.A.W, H: a.A.H, all: a.F.list.map(c), thieves: a.F.list.filter((x) => x.thief && x.look === 'chick').map(c), honest: a.F.list.filter((x) => !x.thief && x.look === 'chick').map(c) }; });
const over = (p) => p.evaluate(() => !!document.querySelector('.game-card.over:not([hidden])'));
const fast = (p, n) => p.evaluate((n) => { window.game.arcade().A.turbo = n; }, n);
const until = async (p, ...ph) => { for (let i = 0; i < 400; i++) { const s = await peek(p); if (!s || ph.includes(s.phase) || await over(p)) return s; await sleep(40); } };
const start = async (p, lv) => { await p.evaluate(() => window.game.game('thieves')); await sleep(400); await tap(p, `.g-level[data-l="${lv}"]`); await tap(p, '.g-start'); return until(p, 'show'); };
const WEBKIT = process.env.BROWSER === 'webkit';

await few([['i15app', 'easy', 0], ['se', 'hard', 6], ['small', 'normal', 3]], async ([device, lv, at]) => {
  const { page: p, errors, ctx } = await phone({ device: device === 'small' ? 'se' : device, when: '2026-12-20T11:00:00' }), w = `${device}, ${lv}`;
  if (device === 'small') await p.setViewportSize({ width: 320, height: 568 });
  await setup(p, { level: 40, js: `S.games.at = { 'thieves:${lv}': ${at} };` });
  let s = await start(p, lv);
  R.ok(s?.phase === 'show' && s.all.length === STEPS[FIRST[lv]][1], `${w}: begins with ${STEPS[FIRST[lv]][0]} thieves of ${STEPS[FIRST[lv]][1]}`);
  for (let r = 0; r < ROUNDS; r++) {
    await fast(p, 5); s = await until(p, 'run'); if (r < 3) await fast(p, 1);
    if (r === 1) { // a finger that goes along with a thief: he notices, and it is allowed
      const c = await p.evaluate(() => { const a = window.game.arcade(); return a.at(a.F.list.find((x) => x.thief)); }); await p.mouse.move(...c); await p.mouse.down();
      for (let i = 0; i < 40; i++) { const q = await p.evaluate(() => { const a = window.game.arcade(); return a.phase === 'run' ? a.at(a.F.list.find((x) => x.thief)) : null; }); if (!q) break; await p.mouse.move(...q); await sleep(50); } await p.mouse.up();
      R.ok(/ninja trick/.test(await p.evaluate(() => document.querySelector('.bgl-say').textContent)), `${w}: a finger on a thief: "${await p.evaluate(() => document.querySelector('.bgl-say').firstChild.textContent)}"`);
    } else if (r === 2) {
      await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); const t0 = (await peek(p)).t; await sleep(400); const t1 = (await peek(p)).t;
      await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await sleep(300); R.ok(t1 === t0 && (await peek(p)).t > t1, `${w}: they stand still while the app is hidden, and run on after`);
    }
    if (r === 0) { await sleep(900); if (!WEBKIT) await shot(p, `thieves-run-${device}`); }
    await fast(p, 5); s = await until(p, 'ask'); await fast(p, 1); s = await peek(p);
    if (r === 0) { const top = await p.evaluate(() => document.querySelector('.g-exit').getBoundingClientRect().bottom), low = await p.evaluate(() => document.querySelector('.bgl-btn').getBoundingClientRect().top); R.ok(s.all.every(([x, y]) => x > s.size / 2 && x < s.W - s.size / 2 && y > top + s.size / 2 + 12 && y < low + 6) && s.size >= 38, `${w}: all of them on the screen, between the buttons and Lucky (${s.size.toFixed(0)} px each)`); }
    const was = s.step;
    if (r === 3) { for (const c of s.honest.slice(0, 2)) { await p.touchscreen.tap(c[0], c[1]); await sleep(120); } s = await until(p, 'end'); await sleep(120); s = await peek(p); R.ok(s.step === Math.max(0, was - 1) && s.all.some((c) => c[2] === 'carrot'), `${w}: two mistakes: one step easier, and those who got away show their carrots`); if (!WEBKIT) await shot(p, `thieves-away-${device}`); }
    else { for (const c of s.thieves) { await p.touchscreen.tap(c[0] + 9, c[1] - 7); await sleep(110); } s = await peek(p); if (r === 0) R.ok(s.found === s.want && s.points >= s.want * pay(was, lv), `${w}: all the thieves found (${s.points} points so far)`); }
    if (r === 0 && device === 'i15app') { await until(p, 'end'); R.ok(await p.evaluate(() => window.game.S().howSeen.includes('thieves:watch')), `${w}: the rings and the finger were for the first round of all, they don't come again`); }
    await fast(p, 5); if (r < ROUNDS - 1) await until(p, 'show');
  }
  for (let i = 0; i < 80 && !await over(p); i++) await sleep(100);
  const end = await p.evaluate((k) => { const S = window.game.S(); return { best: S.games.best['thieves:' + k], at: S.games.at['thieves:' + k], stars: document.querySelectorAll('.g-stars i.on').length }; }, lv);
  R.ok(await over(p) && end.best > 400 && end.stars >= 2 && (lv === 'easy' ? end.at === 2 : end.at > FIRST[lv] + 2), `${w}: six rounds, ${end.best} points, ${end.stars} stars, the highest step ${end.at} of ${STEPS.length}`);
  R.ok(await p.evaluate(() => getComputedStyle(document.querySelector('.game')).backgroundImage.includes('hideout')), `${w}: in the hideout`);
  if (device === 'i15app') { // left in the middle
    await tap(p, '.g-done'); await sleep(500); const h0 = await p.evaluate(() => window.game.S().level * 1000 + window.game.S().hearts);
    await start(p, 'easy'); await fast(p, 4); await until(p, 'ask'); await fast(p, 1); s = await peek(p); for (const c of s.thieves) { await p.touchscreen.tap(c[0], c[1]); await sleep(100); }
    await tap(p, '.g-exit'); await sleep(700); const r = await p.evaluate(() => ({ h: window.game.S().level * 1000 + window.game.S().hearts, mode: window.game.now().mode }));
    R.ok(r.h > h0 && r.mode === 'main', `${w}: left after one round: +${r.h - h0} hearts, back with Lucky`);
  }
  R.ok(!errors.length, `${w}: no errors ${errors.slice(0, 2)}`);
  await ctx.close();
}, 3);
await R.end();
