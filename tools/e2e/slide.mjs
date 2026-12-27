// Ice Slide. First the boards, in plain node: every one can be solved in as many swipes as it says, the first ones have no
// trap, and three made-up people play a game's worth of them (how many stars that brings). Then the game itself in a
// browser: a bot swipes its way through, falls into the water, takes steps back, asks for a hint, leaves in the middle.
//   node tools/e2e/slide.mjs            BROWSER=webkit too
//   node tools/e2e/slide.mjs pick hard  looks for new seeds (js/slideboard.js SEEDS)
import * as B from '../../js/slideboard.js';

const random = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const LEVELS = ['easy', 'normal', 'hard'];

// how a board plays: walk (how many times the shortest way a random walker needs), traps (the part of the places from
// which there is no way on), dead (places one has to go back from), ways, how far he slides, what lies along the way
function rate(b, walks = 60) {
  const all = B.chart(b), start = all[0], best = start.left; if (best === Infinity) return null;
  const r = random(12345), cap = best * 30, len = [];
  for (let i = 0; i < walks; i++) { let s = start, n = 0; while (n < cap) { const e = s.next[Math.floor(r() * s.next.length)]; n++; if (!e.s) break; s = e.s; } len.push(n); }
  len.sort((a, b) => a - b);
  const count = new Map(), ways = (s) => { if (!count.has(s)) { let k = 0; for (const e of s.next) if (e.s ? e.s.left === s.left - 1 : s.left === 1) k += e.s ? ways(e.s) : 1; count.set(s, k); } return count.get(s); }, many = ways(start);
  const dead = all.filter((s) => s !== start && !count.has(s) && (s.left === Infinity || s.next.filter((e) => !e.s || e.s.left < s.left).every((e) => e.s && e.s.deep < s.deep))).length;
  let p = b.start, m = 0, cells = 0, away = 0, crates = 0, falls = 0; const gx = b.goal % b.w, gy = Math.floor(b.goal / b.w), far = (i) => Math.abs(i % b.w - gx) + Math.abs(Math.floor(i / b.w) - gy);
  for (const d of B.solve(b)) { for (let q = 0; q < 4; q++) if (['hole', 'water'].includes(B.slide(b, p, m, q).hit)) falls++; const t = B.slide(b, p, m, d); cells += t.n; if (far(t.to) > far(p)) away++; if (t.hit === 'crate') crates++; p = t.to; m = t.gone; }
  return { best, walk: len[walks >> 1] / best, traps: all.filter((s) => s.left === Infinity).length / all.length, dead, ways: many, slide: cells / best, away, crates, falls };
}

// three people: how many slides they can follow in their head (see), how often one is misjudged (slip), how ready they are
// to take a step back. A model, not a child: it tells boards and levels apart
const PEOPLE = { beginner: { see: 4, slip: 0.08, back: 0.35 }, regular: { see: 12, slip: 0.04, back: 0.6 }, skilled: { see: 45, slip: 0.02, back: 0.8 } };
function person(b, who, r) {
  const P = PEOPLE[who], seen = new Map(), past = [], key = (p, m) => p | m << 8, gx = b.goal % b.w, gy = Math.floor(b.goal / b.w), far = (i) => Math.abs(i % b.w - gx) + Math.abs(Math.floor(i / b.w) - gy);
  let p = b.start, m = 0, moves = 0, swipes = 0, undos = 0, plan = [];
  while (swipes < 200) {
    seen.set(key(p, m), (seen.get(key(p, m)) || 0) + 1);
    if (!plan.length) {
      const q = [[p, m, []]], done = new Set([key(p, m)]); let left = P.see * (0.7 + r() * 0.6);
      look: for (let k = 0; k < q.length && left > 0; k++) for (const d of [0, 1, 2, 3].sort(() => r() - 0.5)) { const t = B.slide(b, q[k][0], q[k][1], d); if (!B.isMove(t)) continue; left--; const way = [...q[k][2], d]; if (t.hit === 'carrot') { plan = way; break look; } if (!done.has(key(t.to, t.gone))) { done.add(key(t.to, t.gone)); q.push([t.to, t.gone, way]); } }
    }
    let d = plan.shift();
    if (d === undefined) {
      const o = [0, 1, 2, 3].map((d) => ({ d, t: B.slide(b, p, m, d) })).filter((x) => B.isMove(x.t));
      for (const x of o) x.v = -(seen.get(key(x.t.to, x.t.gone)) || 0) * 4 - (['hole', 'water'].includes(x.t.hit) ? 6 : 0) + (x.t.hit === 'carrot' ? 50 : -far(x.t.to) * 0.35) + r() * 2.4;
      o.sort((a, b) => b.v - a.v);
      if (seen.get(key(o[0].t.to, o[0].t.gone)) && past.length && r() < P.back) { [p, m, moves] = past.pop(); undos++; swipes++; continue; }
      d = o[0].d;
    }
    if (r() < P.slip) { d = Math.floor(r() * 4); plan = []; }
    const t = B.slide(b, p, m, d); if (!B.isMove(t)) continue;
    past.push([p, m, moves]); moves++; swipes++;
    if (t.hit === 'carrot') return { moves, swipes, undos };
    p = t.to; m = t.gone;
  }
  return { moves: 99, swipes, undos };
}

// ---------- new seeds: thousands of boards of each kind, the ones that are good to play, the easier ones first
if (process.argv[2] === 'pick') {
  const FIT = { easy: { walk: 3, traps: 0, dead: 0, away: 0, band: [1.05, 2.3] }, normal: { walk: 4, traps: 0.15, dead: 2, away: 1, band: [1.3, 3] }, hard: { walk: 4, traps: 0.3, dead: 2, away: 1, band: [1.4, 3] } };
  const lv = process.argv[3], N = +process.argv[4] || 25000, MANY = 90, F = FIT[lv], out = Array(MANY).fill(0), kinds = new Map(), used = new Set();
  for (let n = 0; n < MANY; n++) { const p = B.planOf(lv, n), k = p.kind + p.len; if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(n); }
  for (const [k, slots] of kinds) {
    const n = slots[0], good = []; let made = 0;
    for (let s = 1; s <= N * 20 && made < N; s++) {
      const b = B.make(lv, n, s); if (!b) continue; made++;
      const a = B.chart(b); if (a.filter((x) => x.left === Infinity).length / a.length > F.traps) continue;
      const q = rate(b); if (!q || q.walk < F.walk || q.dead < F.dead || q.away < F.away || q.ways > 3 || q.slide < 2) continue;
      if ((b.kind === 'crate' && !q.crates) || (b.kind === 'mix' && !(q.crates && q.falls)) || (['hole', 'water'].includes(b.kind) && q.falls < 2)) continue; // what is special has to matter
      const full = (i) => b.cells[i] !== '.' && b.cells[i] !== 'G'; let lump = false; for (let y = 0; y < b.h - 1; y++) for (let x = 0; x < b.w - 1; x++) lump ||= [0, 1, b.w, b.w + 1].every((o) => full(y * b.w + x + o)); if (lump) continue;
      if (b.kind === 'crate') { const w = B.solve({ ...b, crates: [], cells: b.cells.map((c) => (c === 'C' ? 'R' : c)) }); if (w && w.length <= b.len) continue; }
      good.push({ s, fun: Math.min(q.walk, 9) / 9 + q.slide / 4 + q.away / 4 - q.ways * 0.1 - b.cells.filter((x) => x !== '.').length * 0.02 });
    }
    good.sort((a, b) => b.fun - a.fun);
    const take = [];
    for (const x of good) { if (take.length >= slots.length) break; if (used.has(x.s)) continue; const b = B.make(lv, n, x.s), r = random(7); let m = 0; for (let i = 0; i < 60; i++) m += Math.min(60, person(b, 'regular', r).swipes); x.hard = m / 60 / b.len; if (x.hard >= F.band[0] && x.hard <= F.band[1]) { used.add(x.s); take.push(x); } }
    take.sort((a, b) => a.hard - b.hard);
    slots.forEach((n, i) => { out[n] = take[i]?.s || 0; });
    console.error(`${k}: ${made} made, ${good.length} good, ${take.length}/${slots.length} taken`);
  }
  console.log(`${lv}: '${out.map((x) => x.toString(36)).join(' ')}',`);
  process.exit(0);
}

const { phone, setup, sleep, tap, few, shot, report } = await import('./lib.mjs');
const { SLIDE } = await import('../../js/slide.js');
const R = report('slide');
for (const lv of LEVELS) {
  let bad = 0, few2 = 0; const n = B.COUNT(lv) * 4, ms = [];
  for (let i = 0; i < n; i++) { const t = performance.now(), b = B.board(lv, i); ms.push(performance.now() - t); const w = B.solve(b); if (!w || w.length !== b.len) { bad++; console.log('   board', lv, i, b.kind, b.len, w?.length); } if (b.kind === 'first' && B.chart(b).some((s) => s.left === Infinity)) bad++; if (b.kind !== 'first' && lv !== 'easy' && rate(b, 20).dead < 2) few2++; }
  ms.sort((a, b) => a - b); const slow = ms[Math.floor(n * 0.97)]; // (the machine has other work too)
  R.ok(!bad && !few2 && slow < 5, `${lv}: ${n} boards, every one solved in the swipes it says, two dead ends at least from Normal on (${bad}, ${few2} bad), made in ${ms[n >> 1].toFixed(2)} ms, at most ${slow.toFixed(1)}`);
}
for (const lv of LEVELS) {
  const line = [];
  for (const who in PEOPLE) {
    const r = random(5), pts = [], st = [0, 0, 0, 0], T = SLIDE.target[lv];
    for (let g = 0; g < 30; g++) for (let j = 0; j < 6; j++) { let p = 0; for (let i = 0; i < 3; i++) { const b = B.board(lv, 6 + g * 3 + i), q = person(b, who, r); p += B.WORTH[B.starsFor(b.len, q.moves, false)] + (q.undos ? 0 : B.CLEAN); } pts.push(p); st[p >= T ? 3 : p >= T * 0.55 ? 2 : 1]++; }
    pts.sort((a, b) => a - b); line.push(`${who} ${pts[pts.length >> 1]} (★ ${st.slice(1).map((x) => Math.round(x / pts.length * 100) + '%').join(' ')})`);
  }
  console.log(`   ${lv}: ${line.join(', ')}`);
}

// the lamp: one star on every board for who only asks it, two at most with one lamp, three without
{ let all = 0, bad = 0; for (const lv of LEVELS) for (let i = 0; i < B.COUNT(lv); i++) { const { len } = B.board(lv, i); all++; if (B.starsFor(len, len, len) !== 1 || B.starsFor(len, len, 1) > 2 || (len > 1 && B.starsFor(len, len, 1) !== 2) || B.starsFor(len, len + 1, 0) !== 3) bad++; }
  R.ok(!bad, `${all} boards: a lamp for every swipe is one star, one lamp two at most, none three (${bad} bad)`); }

// ---------- in the browser
const peek = (p) => p.evaluate(() => { const a = window.game.arcade?.(); return a?.kind === 'slide' ? { phase: a.phase, busy: a.busy, way: a.way(), n: a.n, at: a.at, moves: a.moves, points: a.points, played: a.played, hinted: a.hinted, lamps: a.lamps, costs: document.querySelector('.sl-hint').matches('.costs'), me: [a.X(a.L.x), a.Y(a.L.y)], u: a.u, box: [a.X(-0.5), a.Y(-0.5), a.X(a.b.w - 0.5), a.Y(a.b.h - 0.5)] } : null; });
const over = (p) => p.evaluate(() => !!document.querySelector('.game-card.over:not([hidden])'));
const start = async (p, lv) => { await p.evaluate(() => window.game.game('slide')); await sleep(400); await tap(p, `.g-level[data-l="${lv}"]`); await tap(p, '.g-start'); for (let i = 0; i < 60 && (await peek(p))?.phase !== 'play'; i++) await sleep(80); };
// a real swipe, 45 px long
const DXY = [[0, -45], [45, 0], [0, 45], [-45, 0]];
const swipe = async (p, d) => { const c = await p.evaluate(() => { const r = document.querySelector('canvas.arcade').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await p.mouse.move(...c); await p.mouse.down(); await p.mouse.move(c[0] + DXY[d][0] / 2, c[1] + DXY[d][1] / 2); await p.mouse.move(c[0] + DXY[d][0], c[1] + DXY[d][1]); await p.mouse.up(); };
const ready = async (p) => { for (let i = 0; i < 80; i++) { const s = await peek(p); if (!s || s.phase !== 'play' || !s.busy) return s; await sleep(40); } };

const WEBKIT = process.env.BROWSER === 'webkit';
await few([['i15app', 'normal', 0], ['se', 'hard', 7], ['small', 'easy', 3]], async ([device, lv, at]) => {
  const { page: p, errors, ctx } = await phone({ device: device === 'small' ? 'se' : device, when: '2026-12-20T11:00:00' }), w = `${device}, ${lv}`;
  if (device === 'small') await p.setViewportSize({ width: 320, height: 568 });
  await setup(p, { level: 40, js: `S.games.at = { 'slide:${lv}': ${at} };` });
  await start(p, lv);
  let s = await peek(p);
  R.ok(s?.phase === 'play' && s.n === at, `${w}: begins with board ${at + 1}`);
  const v = p.viewportSize(), fits = await p.evaluate(() => { const top = document.querySelector('.g-exit').getBoundingClientRect().bottom; return { top, bar: Math.min(...[...document.querySelectorAll('.sl-b')].map((b) => b.getBoundingClientRect().top)), low: Math.max(...[...document.querySelectorAll('.sl-b')].map((b) => b.getBoundingClientRect().bottom)), wide: Math.min(...[...document.querySelectorAll('.sl-b')].map((b) => b.getBoundingClientRect().width)) }; });
  R.ok(s.box[0] >= 0 && s.box[2] <= v.width && s.box[1] > fits.top + 12 && s.box[3] <= fits.bar && fits.low <= v.height && fits.wide >= 44, `${w}: the board (cells of ${s.u.toFixed(0)} px) lies between the buttons, all on the screen`);
  // a fall costs a swipe and puts him back; a step back takes it off again
  const wet = await p.evaluate(async () => { const S = await import('./js/slideboard.js'), a = window.game.arcade(); return [0, 1, 2, 3].find((d) => ['hole', 'water'].includes(S.slide(a.b, a.at, a.gone, d).hit)) ?? -1; });
  if (wet >= 0) { const was = s.at; await swipe(p, wet); await sleep(1100); s = await peek(p); R.ok(s.at === was && s.moves === 1, `${w}: plop, he is back where he was, one swipe spent`); await tap(p, '.sl-back'); await sleep(350); s = await peek(p); R.ok(s.moves === 0, `${w}: one step back takes it off again`); }

  for (let g = 0; g < 3; g++) {
    if (g === 1) { // covered in the middle of a slide: it stands still, and goes on
      s = await ready(p); await swipe(p, s.way[0]);
      await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); const t0 = await p.evaluate(() => window.game.arcade().A.t); await sleep(400);
      const t1 = await p.evaluate(() => window.game.arcade().A.t); await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await sleep(300); const t2 = await p.evaluate(() => window.game.arcade().A.t);
      R.ok(t1 - t0 < 0.05 && t2 > t1, `${w}: it waits while the app is hidden and goes on after`);
      s = await ready(p); const c0 = s.costs; await tap(p, '.sl-hint'); await sleep(200); const q = await peek(p); await tap(p, '.sl-hint'); await sleep(200); const q2 = await peek(p);
      R.ok(q.hinted && c0 && !q.costs && q.lamps === 1 && q2.lamps === 1, `${w}: the lamp says what it takes (−⭐), shows the next swipe, and a second tap in the same place takes nothing more`); if (!WEBKIT) await shot(p, `slide-hint-${device}`);
    }
    for (let i = 0; i < 60; i++) { s = await ready(p); if (!s || s.phase !== 'play') break; if (!s.way) { await tap(p, '.sl-back'); await sleep(260); continue; } await swipe(p, s.way[0]); await sleep(60); }
    s = await peek(p); if (g === 0) { await sleep(500); if (!WEBKIT) await shot(p, `slide-${device}`); }
    if (g < 2) for (let i = 0; i < 60 && ((s = await peek(p)).phase !== 'play'); i++) await sleep(80);
  }
  for (let i = 0; i < 60 && !await over(p); i++) await sleep(100);
  const end = await p.evaluate((k) => { const S = window.game.S(); return { best: S.games.best['slide:' + k], at: S.games.at['slide:' + k], stars: document.querySelectorAll('.g-stars i.on').length, line: document.querySelector('.g-line')?.textContent }; }, lv);
  R.ok(end.line?.includes(`${at + 1} · ${at + 2} · ${at + 3}`) && end.line.includes(`pond ${at + 4}`), `${w}: the card says which ponds: "${end.line}"`);
  R.ok(await over(p) && end.at === at + 3 && end.best >= 265 && end.stars >= 2, `${w}: three boards, ${end.best} points, ${end.stars} stars, next time it goes on with board ${end.at + 1}`);
  R.ok(await p.evaluate(() => getComputedStyle(document.querySelector('.game')).backgroundImage.includes('hideout')), `${w}: in the hideout`);
  R.ok(!errors.length, `${w}: no errors ${errors.slice(0, 2)}`);
  // two swipes in one go: the second one is remembered; then she leaves after one board: its points count
  if (device === 'i15app') {
    await p.evaluate(() => { window.game.S().games.at['slide:easy'] = 1; }); await tap(p, '.g-done'); await sleep(500); const h0 = await p.evaluate(() => window.game.S().level * 1000 + window.game.S().hearts);
    await start(p, 'easy'); s = await peek(p); await swipe(p, s.way[0]); await swipe(p, s.way[1]); await sleep(900); s = await peek(p); R.ok(s.moves === 2, `${w}: a swipe made while he slides is remembered`);
    for (let i = 0; i < 20; i++) { s = await ready(p); if (s.phase !== 'play') break; await swipe(p, s.way[0]); await sleep(80); }
    await sleep(300); await tap(p, '.g-exit'); await sleep(700);
    const r = await p.evaluate(() => ({ h: window.game.S().level * 1000 + window.game.S().hearts, at: window.game.S().games.at['slide:easy'], mode: window.game.now().mode }));
    R.ok(r.h > h0 && r.at === 2 && r.mode === 'main', `${w}: left after one board: +${r.h - h0} hearts, the next board waits, back with Lucky`);
    R.ok(!errors.length, `${w}: no errors after it ${errors.slice(0, 2)}`);
  }
  await ctx.close();
}, 2);
await R.end();
