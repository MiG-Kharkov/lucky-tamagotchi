// Cookie Code. First the trays, in plain node: for thousands of them every tray that any of the rules could make and that
// agrees with the eight cookies she sees must have the same ninth (a second opinion on js/cookierules.js, made another
// way); then three made-up people who solve them. Then the game in a browser, with taps: wrong ones, a hint, leaving in
// the middle, a covered app, small screens.
//   node tools/e2e/cookies.mjs   PICS=1 pictures, BROWSER=webkit too
import { phone, setup, sleep, tap, few, shot, report } from './lib.mjs';
import { makeGame, VALUES, FEATURES } from '../../js/cookierules.js';

const R = report('cookies'), LEVELS = ['easy', 'normal', 'hard'], TARGET = { easy: 1100, normal: 1100, hard: 1100 };
// ---------- a second opinion
const lines = { row: (l, i) => l * 3 + i, col: (l, i) => i * 3 + l };
// every way the nine places can be filled with kinds of `list`: rule → [name, grid]. What only one line shows isn't a rule
const all = new Map();
function everything(list) {
  if (all.has(list)) return all.get(list);
  const out = [], trip = list.flatMap((a) => list.flatMap((b) => list.map((c) => [a, b, c]))), num = typeof list[0] === 'number';
  for (const [d, at] of Object.entries(lines)) {
    const fill = (ls) => { const g = []; ls.forEach((l, k) => l.forEach((v, i) => { g[at(k, i)] = v; })); return g; };
    for (const t of trip) if (new Set(t).size > 1) out.push(['line ' + d, fill(t.map((v) => [v, v, v]))]); // one kind along a line
    const twins = trip.filter((t) => t[0] === t[2] && t[0] !== t[1]); for (const a of twins) for (const b of twins) for (const c of twins) out.push(['twins ' + d, fill([a, b, c])]);
    if (num) {
      out.push(['step ' + d, fill([[1, 2, 3], [1, 2, 3], [1, 2, 3]])], ['step ' + d, fill([[3, 2, 1], [3, 2, 1], [3, 2, 1]])]);
      for (const [x, y, z] of [[0, 1, 2], [0, 2, 1], [1, 2, 0]]) { const s = trip.filter((t) => t[x] + t[y] === t[z]); for (const a of s) for (const b of s) for (const c of s) out.push([`sum${z} ${d}`, fill([a, b, c])]); }
    }
  }
  for (const p of trip) if (new Set(p).size === 3) for (const sh of [1, 2]) out.push(['once', Array.from({ length: 9 }, (_, c) => p[(c % 3 + Math.floor(c / 3) * sh) % 3])]); // each kind once in every row and column
  for (const [a, b, m] of trip) if (a !== b) out.push([m === a ? 'chess' : 'ring', Array.from({ length: 9 }, (_, c) => (c === 4 ? m : c % 2 ? b : a))]);
  all.set(list, out); return out;
}
{ const N = 700, t0 = Date.now(), kinds = {}; let trays = 0, bad = [], none = 0;
  for (const level of LEVELS) for (let g = 0; g < N / 3; g++) for (const t of makeGame(level)) {
    trays++;
    for (const f of FEATURES) {
      const seen = t.grid.map((c) => c[f]), fits = everything(VALUES[f]).filter(([name, x]) => x.every((v, c) => c === t.hole || v === seen[c]) && !(name === 'ring' && t.hole === 4) && !(/twins/.test(name) && (name.endsWith('row') ? t.hole % 3 : Math.floor(t.hole / 3)) === 1)), nine = new Set(fits.map(([, x]) => x[t.hole]));
      const rule = t.rules.find((r) => r.f === f); if (rule) { kinds[rule.kind] = (kinds[rule.kind] || 0) + 1; if (!fits.length) none++; }
      nine.delete(t.want[f]); if (nine.size) bad.push(`${level} ${f} ${seen.map((v, c) => (c === t.hole ? '?' : v)).join(' ')}: ${t.want[f]} or ${[...nine]} (${[...new Set(fits.map(([n]) => n))]})`);
    }
  }
  R.ok(!bad.length && !none, `${trays} trays: no other reading gives another cookie ${bad.slice(0, 3).join(' | ')} (${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')}; ${Date.now() - t0} ms)`);
}
// ---------- three people. How surely each reads a rule at the first look; a model, not a child: it tells the levels apart
const KNOW = { beginner: { same: 0.98, step: 0.88, check: 0.88, ring: 0.78, once: 0.68, twins: 0.68, sum: 0.4 }, regular: { same: 1, step: 0.97, check: 0.98, ring: 0.93, once: 0.9, twins: 0.9, sum: 0.72 }, skilled: { same: 1, step: 1, check: 1, ring: 0.985, once: 0.985, twins: 0.975, sum: 0.92 } };
const mean = {};
for (const level of LEVELS) {
  const line = [];
  for (const [who, K] of Object.entries(KNOW)) {
    const pts = [], st = [0, 0, 0, 0], one = (a) => a[Math.floor(Math.random() * a.length)];
    for (let g = 0; g < 200; g++) {
      let p = 0;
      for (const t of makeGame(level)) {
        const kinds = {}, mine = {}; let wrong = 0, hints = 0;
        for (const { f, kind } of t.rules) { kinds[f] = [...new Set(t.grid.filter((_, c) => c !== t.hole).map((c) => c[f]))].filter((v) => v !== t.want[f]); const knows = Math.random() < K[kind] || !kinds[f].length; mine[f] = knows ? t.want[f] : one(kinds[f]); if (!knows && Math.random() < 0.17) { hints++; mine[f] = t.want[f]; } }
        for (;;) { const f = t.rules.map((r) => r.f).find((x) => mine[x] !== t.want[x]); if (!f) { p += [200, 100, 50][Math.min(2, wrong + hints)]; break; } if (++wrong >= (level === 'hard' ? 3 : 2)) break; mine[f] = Math.random() < 0.75 ? t.want[f] : one(kinds[f]); }
      }
      pts.push(p); st[p >= TARGET[level] ? 3 : p >= TARGET[level] * 0.55 ? 2 : 1]++;
    }
    pts.sort((a, b) => a - b); mean[level + who] = (st[1] + st[2] * 2 + st[3] * 3) / 200; line.push(`${who} ${pts[100]} (★ ${st.slice(1).map((n) => Math.round(n / 2) + '%').join(' ')})`);
  }
  console.log(`   ${level}: ${line.join(', ')}`);
}
R.ok(mean.easyregular >= 2 && mean.normalregular > 1.8 && mean.normalregular < 2.7 && mean.hardregular < 2.5 && mean.normalskilled > 2.5 && mean.hardskilled > 2.2 && mean.hardbeginner < 2, 'the levels are apart: ' + Object.entries(mean).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));

// ---------- in the browser
const peek = (p) => p.evaluate(() => { const a = window.game.arcade?.(); return a?.kind === 'cookies' ? { n: a.n, points: a.points, busy: a.busy, over: a.over, want: a.tray.want, mine: a.mine, fs: a.tray.rules.map((r) => r.f), worth: a.worth } : null; });
const free = async (p) => { for (let i = 0; i < 80; i++) { const s = await peek(p); if (!s || !s.busy || s.over) return s; await sleep(60); } };
const over = (p) => p.evaluate(() => !!document.querySelector('.game-card.over:not([hidden])'));
const start = async (p, lv) => { await p.evaluate(() => window.game.game('cookies')); await sleep(450); await tap(p, `.g-level[data-l="${lv}"]`); await tap(p, '.g-start'); await sleep(500); return free(p); };
const put = async (p, f, v) => { const ok = await tap(p, `.ck-opt[data-f="${f}"][data-v="${v}"]`); await sleep(40); return ok; };
const OTHER = { shape: (v) => VALUES.shape.find((x) => x !== v), icing: (v) => VALUES.icing.find((x) => x !== v), dots: (v) => (v % 3) + 1 };
const fits = (p) => p.evaluate(() => {
  const bad = [], r = (e) => e.getBoundingClientRect(), hud = document.querySelector('.g-exit').getBoundingClientRect().bottom;
  for (const e of document.querySelectorAll('.ck-opt, .ck-bake, .bgl-btn, .ck-cell')) { const b = r(e), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2), touch = !e.matches('.ck-cell'); if (b.left < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5 || b.top < hud || (touch && (Math.min(b.width, b.height) < 43.5 || !(t === e || e.contains(t))))) bad.push(`${e.className} ${Math.round(b.width)}×${Math.round(b.height)} at ${Math.round(b.left)},${Math.round(b.top)}`); }
  const still = [...document.querySelectorAll('.ck-sheet img')].filter((i) => !i.complete || !i.naturalWidth).length; return { bad, still, cell: Math.round(r(document.querySelector('.ck-cell')).width) };
});
await few([['i15app', 'normal'], ['se', 'hard'], ['small', 'hard']], async ([device, lv]) => {
  const { page: p, errors, ctx } = await phone({ device: device === 'small' ? 'se' : device }), w = `${device}, ${lv}`;
  if (device === 'small') await p.setViewportSize({ width: 320, height: 568 });
  await setup(p, { level: 40, js: "S.howSeen=['cookies'];" }); await p.evaluate(() => window.game.mind.wait(600e3));
  let s = await start(p, lv); R.ok(s?.n === 0 && s.fs.length === (lv === 'hard' ? 3 : 2), `${w}: it begins, ${s?.fs.length} things to find`);
  const q = await fits(p); R.ok(!q.bad.length && !q.still && q.cell >= 52, `${w}: the tray (cookies of ${q.cell} px) and all the buttons on the screen, every picture there ${q.bad.slice(0, 3).join('; ')}`); if (process.env.PICS) await shot(p, `cookies-${device}`);
  const rounds = device === 'i15app' ? 6 : 1; let sum = 0;
  for (let i = 0; i < rounds; i++) {
    s = await free(p); let pays = 200;
    if (i === 0) { // nothing is judged before "Bake!", and an unfinished cookie isn't taken
      await tap(p, '.ck-bake'); await put(p, s.fs[0], OTHER[s.fs[0]](s.want[s.fs[0]])); const a = await peek(p), pic = await p.evaluate(() => document.querySelector('.ck-cell.mine').className + document.querySelectorAll('.ck-opt.on').length);
      R.ok(!a.busy && a.worth === 200 && a.points === 0 && pic.endsWith('1'), `${w}: a choice is shown at once and judged by nobody`);
    }
    if (i === 1) { // a wrong thing: only that one is asked again
      for (const f of s.fs) await put(p, f, f === s.fs[0] ? OTHER[f](s.want[f]) : s.want[f]); await tap(p, '.ck-bake'); await sleep(300); s = await free(p);
      R.ok(s.mine[s.fs[0]] === undefined && s.mine[s.fs[1]] === s.want[s.fs[1]] && s.worth === 100, `${w}: the wrong one is taken off, the right one stays, it pays ${s.worth} now`); pays = 100;
    }
    if (i === 2) { await tap(p, '.bgl-btn'); await sleep(250); const h = await p.evaluate(() => !document.querySelector('.ck-note').hidden && !!document.querySelector('.ck-note svg')); s = await peek(p); R.ok(h && s.worth === 100, `${w}: Lucky's hint is a picture of the rule, it pays ${s.worth} now`); pays = 100; }
    if (i === 3) { // the app is covered in the oven's moment
      for (const f of s.fs) await put(p, f, s.want[f]); await tap(p, '.ck-bake');
      const hide = (v) => p.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, v); await hide(true); await sleep(400); await hide(false);
    } else { for (const f of s.fs) await put(p, f, s.want[f]); await tap(p, '.ck-bake'); }
    for (let k = 0; k < 40 && (await peek(p)).n === i; k++) await sleep(60);
    s = await peek(p); sum += pays; R.ok(s.points === sum && s.n === i + 1, `${w}: tray ${i + 1} pays ${pays}`);
    await p.waitForSelector('.ck-rule:not([hidden]) svg', { timeout: 2500 }).catch(() => {}); R.ok(await p.evaluate(() => document.querySelectorAll('.ck-rule svg').length) === s.fs.length, `${w}: the rule is shown as ${s.fs.length} pictures`); if (process.env.PICS && !i) { await sleep(700); await shot(p, `cookies-rule-${device}`); }
    await tap(p, '.ck-rule'); await sleep(550);
  }
  if (rounds === 6) {
    if (process.env.PICS) { await sleep(1300); await shot(p, 'cookies-party'); }
    for (let k = 0; k < 80 && !await over(p); k++) await sleep(100); await sleep(300);
    const e = await p.evaluate((k) => ({ best: window.game.S().games.best['cookies:' + k], stars: document.querySelectorAll('.g-stars i.on').length }), lv); R.ok(e.best === 1000 && e.stars === 2, `${w}: the end card: ${e.best} points, ${e.stars} stars`); await sleep(700); await tap(p, '.g-done');
  } else { // leaving in the middle keeps the points
    const was = await p.evaluate(() => window.game.S().level * 1000 + window.game.S().hearts); await tap(p, '.g-exit'); await sleep(700); const r = await p.evaluate(() => ({ h: window.game.S().level * 1000 + window.game.S().hearts, mode: window.game.now().mode, best: window.game.S().games.best }));
    R.ok(r.h > was && r.mode === 'main', `${w}: left after one tray: +${r.h - was} hearts, back with Lucky`);
  }
  await sleep(500); R.ok(!errors.length, `${w}: no errors ${errors.slice(0, 2)}`); await ctx.close();
}, 2);
await R.end();
