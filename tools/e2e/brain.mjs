// The thinking games on every level, by real taps: a round played right, a mistake, Lucky's 💡, what each of them pays,
// everything on the screen and big enough for a finger; the demo to its end; three stars for a game without a slip.
//   node tools/e2e/brain.mjs [bmem bchain bsquares bwho demo idle]        (DEVICE=se, BROWSER=webkit, PICS=1)
import { phone, setup, idle, sleep, tap, tapAt, shot, few, hitPoint, report } from './lib.mjs';

const R = report('brain'), device = process.env.DEVICE || 'i15app', LEVELS = ['easy', 'normal', 'hard'];
const pic = async (p, n) => process.env.PICS && shot(p, 'b-' + n);
async function open(id, level, js = '') {
  const x = await phone({ device });
  await setup(x.page, { level: 40, js: `S.settings.holidays=false; S.howSeen=['bmem','bchain','bsquares','bwho']; S.games.level={${id}:'${level}'}; ${js}` });
  await idle(x.page); await x.page.evaluate(() => window.game.mind.wait(600e3));
  await x.page.evaluate((k) => window.game.game(k), id); await sleep(600);
  await pic(x.page, `${id}-${level}-card`);
  await tap(x.page, '.g-start'); await sleep(700);
  return x;
}
const points = (p) => p.evaluate(() => +(/\d+/.exec(document.querySelector('.g-info').textContent) || [0])[0]);
const over = (p) => p.evaluate(() => { const c = document.querySelector('.game-card.over:not([hidden])'); return c && { stars: c.querySelectorAll('.g-stars i.on').length, text: c.querySelector('h2')?.textContent }; });
const till = async (fn, ms = 6000) => { for (let i = 0; i < ms / 100; i++) { const r = await fn(); if (r) return r; await sleep(100); } return null; };
// what a finger needs is on the screen, not under anything, and big enough
async function fits(p, what, sel, min = 44) {
  const bad = await p.evaluate(([s, m]) => [...document.querySelectorAll(s)].map((e) => {
    const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const edge = [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]].filter(([x, y]) => { const q = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y); return q && !(q === e || e.contains(q)); }).length;
    return r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5 || Math.min(r.width, r.height) < m - 0.5 || !t || !(t === e || e.contains(t)) || edge > 1 ? `${e.className} ${Math.round(r.width)}x${Math.round(r.height)} at ${Math.round(r.left)},${Math.round(r.top)}${edge ? ' covered ' + edge : ''}` : '';
  }).filter(Boolean), [sel, min]);
  R.ok(!bad.length, `${what}: all of it can be tapped ${bad.slice(0, 3).join('; ')}`);
  const under = await p.evaluate((s) => { const l = document.querySelector('.bgl-lamp').getBoundingClientRect(); return [...document.querySelectorAll(s)].filter((e) => { const r = e.getBoundingClientRect(); return r.right > l.left && r.left < l.right && r.bottom > l.top && r.top < l.bottom; }).length; }, sel);
  R.ok(!under, `${what}: the 💡 lies over nothing (${under})`);
}
const lamp = (p) => p.evaluate(() => !!document.querySelector('.bgl-btn.on'));
const PLAY = {
  async bmem(p, id, level) {
    const w = `${id} ${level}`; let was = 0;
    for (let round = 0; round < 4; round++) {
      await till(() => p.evaluate(() => { const b = document.querySelector('.bg-ready'); return b && !b.hidden && !document.querySelector('.covered'); }));
      const n = await p.evaluate(() => document.querySelectorAll('.rem-shape').length);
      if (!round) { await fits(p, w + ' shapes', '.bg-cell, .bg-ready'); await pic(p, `${id}-${level}-show`); R.ok(!await lamp(p), `${w}: no 💡 while she looks`); }
      await tap(p, '.bg-ready'); await sleep(300);
      const want = await p.evaluate(() => [...document.querySelectorAll('.bg-cell')].filter((c) => c.dataset.w).map((c) => +c.dataset.i));
      R.ok(want.length >= 2 && want.length <= 4 && want.length < n, `${w}: ${want.length} of ${n} to find`);
      let expect = 300;
      if (round === 1) { // Lucky shows one: half of it, and no bonus
        R.ok(await tap(p, '.bgl-btn'), `${w}: the 💡 can be tapped`); await sleep(700); await pic(p, `${id}-${level}-hint`);
        R.ok(await p.evaluate(() => document.querySelectorAll('.bg-cell.shown').length === 1), `${w}: he shows one`); expect = Math.round(200 * (want.length - 0.5) / want.length);
      }
      if (round === 2) { // one wrong: its share is lost, and no bonus
        const k = await p.evaluate(() => +[...document.querySelectorAll('.bg-cell')].find((c) => !c.dataset.w).dataset.i); await tap(p, `.bg-cell[data-i="${k}"]`); await sleep(250); want.pop(); expect = Math.round(200 * want.length / (want.length + 1));
      }
      for (const i of want) { await tap(p, `.bg-cell[data-i="${i}"]`); await sleep(160); }
      const now = await till(async () => { const x = await points(p); return x === was + expect && x; }, 1200) ?? await points(p);
      R.ok(now === was + expect, `${w}: round ${round + 1} pays ${now - was} (${expect})`); was = now;
      if (round === 2) { await sleep(700); await pic(p, `${id}-${level}-miss`); }
      await sleep(1900);
    }
    return 3;
  },
  async bchain(p, id, level) {
    const w = `${id} ${level}`; let was = 0;
    const sum = () => p.evaluate(() => { const m = /(\d+)\s*([+−×÷])\s*(\d+)/.exec(document.querySelector('.ch-sum').textContent), a = +m[1], b = +m[3]; return { t: m[0], r: { '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[m[2]] }; });
    const type = async (x) => { for (const k of String(x)) { await tap(p, `.ch-key[data-k="${k}"]`); await sleep(90); } };
    const wrong = (r) => String(r).split('').map((d) => (+d + 1) % 10 || 2).join('');
    const sums = [];
    for (let i = 0; i < 8; i++) {
      const { t, r } = await sum(); sums.push(t); let expect = 150;
      if (!i) { await fits(p, w, '.ch-key:not(.blank)', 48); await pic(p, `${id}-${level}`); }
      if (i === 1) { await type(wrong(r)); await sleep(650); R.ok(await p.evaluate(() => /\+60/.test(document.querySelector('.bg-worth').textContent) && document.querySelector('.ch-aid').hidden), `${w}: after a slip it says +60, no help yet`); expect = 60; }
      if (i === 2) { R.ok(await tap(p, '.bgl-btn'), `${w}: the 💡 can be tapped`); await sleep(500); await pic(p, `${id}-${level}-hint`); await fits(p, w + ' with the help', '.ch-key:not(.blank)', 48);
        R.ok(await p.evaluate(() => { const a = document.querySelector('.ch-aid'); return !a.hidden && a.scrollHeight <= a.clientHeight + 1 && a.scrollWidth <= a.clientWidth + 1 && /\+30/.test(document.querySelector('.bg-worth').textContent); }), `${w}: the help is all there (${await p.evaluate(() => document.querySelector('.ch-aid').textContent.slice(0, 40) || 'blocks')}), it says +30`); expect = 30; }
      if (i === 3) { await type(wrong(r)); await sleep(650); await type(wrong(r)); await sleep(650); R.ok(await p.evaluate(() => !document.querySelector('.ch-aid').hidden), `${w}: the second slip brings the help`); await pic(p, `${id}-${level}-split`); expect = 30; }
      await type(r); await sleep(250); const now = await points(p);
      R.ok(now === was + expect, `${w}: ${t} = ${r} pays ${now - was} (${expect})`); was = now; await sleep(350);
      if (i === 6) await pic(p, `${id}-${level}-trail`);
    }
    console.log(`    ${level}: ${sums.join(' | ')}`);
    return 2;
  },
  async bsquares(p, id, level) {
    const w = `${id} ${level}`; await fits(p, w, '.sq-tile', 40); await pic(p, `${id}-${level}`);
    const find = (big) => p.evaluate((big) => { const g = []; document.querySelectorAll('.sq-tile').forEach((t) => { (g[+t.dataset.r] ||= [])[+t.dataset.c] = t.style.getPropertyValue('--c'); }); const all = []; for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) for (let c = 0; c < g[0].length; c++) for (let d = c + 1; d < g[0].length; d++) if (g[a][c] === g[a][d] && g[a][c] === g[b][c] && g[a][c] === g[b][d]) all.push([a, c, b, d]); const n = (x) => (x[2] - x[0] + 1) * (x[3] - x[1] + 1); return all.sort((x, y) => (n(y) - n(x)) * (big ? 1 : -1))[0]; }, big);
    const worth = ([a, c, b, d]) => { const n = (b - a + 1) * (d - c + 1); return n * 10 + (n >= 9 ? 50 : 0); }, corner = async (r, c) => { await tap(p, `.sq-tile[data-r="${r}"][data-c="${c}"]`); await sleep(120); };
    const b1 = await find(true), v = worth(b1); await corner(b1[0], b1[1]); await corner(b1[2], b1[3]); await sleep(700); let was = await points(p); R.ok(was === v, `${w}: a box of ${v} pays ${was}`);
    R.ok(await tap(p, '.bgl-btn'), `${w}: the 💡 can be tapped`); await sleep(700); await pic(p, `${id}-${level}-hint`); R.ok(!await lamp(p), `${w}: then his 💡 rests`);
    const h = await p.evaluate(() => [...document.querySelectorAll('.sq-tile.hint')].map((t) => [+t.dataset.r, +t.dataset.c])), hv = worth([h[0][0], h[0][1], h[1][0], h[1][1]]); await corner(...h[0]); await corner(...h[1]); await sleep(700);
    const now = await points(p); R.ok(now - was === Math.round(hv / 2), `${w}: the box he showed pays half (${now - was} of ${hv})`);
    // on to the end, as big as it can find, one box every 2.5 s
    for (let i = 0; i < 45 && !await over(p); i++) { const b = await find(true); if (!b) { await sleep(300); continue; } await corner(b[0], b[1]); await corner(b[2], b[3]); await sleep(2100); }
    return 3;
  },
  async bwho(p, id, level) {
    const w = `${id} ${level}`; let was = 0;
    const st = () => p.evaluate(() => ({ ok: +document.querySelector('[data-ok]').dataset.i, n: document.querySelectorAll('.who-bunny').length, out: document.querySelectorAll('.who-bunny.out').length, can: document.querySelectorAll('.who-chip.can').length, worth: document.querySelector('.bg-worth').textContent, clues: [...document.querySelectorAll('.who-chip')].map((c) => c.lastElementChild.childNodes[0].textContent).join(' + ') }));
    for (let round = 0; round < 6; round++) {
      await till(() => p.evaluate(() => !document.querySelector('.who-bunny.right')), 3000); await sleep(250); const s = await st(); let expect = 200;
      if (!round) { await fits(p, w, '.who-bunny, .who-chip.can'); await pic(p, `${id}-${level}`); }
      console.log(`    ${level}: ${s.clues}`);
      if (round === 1) { // the clues: as many as she likes, one, none
        const chips = await p.evaluate(() => document.querySelectorAll('.who-chip').length); for (let i = 0; i < chips; i++) { await tap(p, `.who-chip[data-c="${i}"]`); await sleep(200); }
        const a = await st(); R.ok(level === 'hard' ? !a.out && !a.can : a.out > 0, `${w}: clues tapped lay ${a.out} down, ${a.can} can still be tapped`); R.ok(level !== 'normal' || a.can === 1, `${w}: one check a round`); R.ok(a.worth === '+200', `${w}: checking is free`); await sleep(300); await pic(p, `${id}-${level}-check`);
      }
      if (round === 2) { const k = await p.evaluate(() => +[...document.querySelectorAll('.who-bunny')].find((b) => !b.dataset.ok).dataset.i); await tap(p, `.who-bunny[data-i="${k}"]`); await sleep(500); await pic(p, `${id}-${level}-wrong`); R.ok((await st()).worth === '+100', `${w}: a wrong one, then it says +100`); expect = 100; }
      if (round === 3) { // Lucky's help
        R.ok(await tap(p, '.bgl-btn'), `${w}: the 💡 can be tapped`); await sleep(700); if (level !== 'hard') { R.ok((await st()).worth === '+200', `${w}: he points at a clue, that is free`); await pic(p, `${id}-${level}-point`); }
        if (level === 'normal') { await tap(p, '.who-chip[data-c="0"]'); await sleep(300); await tap(p, '.bgl-btn'); await sleep(700); }
        const a = await st(); if (level !== 'easy' && a.n - a.out > 2) { R.ok(a.worth === '+100' && a.out > 0, `${w}: he lays ${a.out} aside, it says ${a.worth}`); expect = 100; } else expect = +a.worth.slice(1); await pic(p, `${id}-${level}-hint`);
      }
      await tap(p, `.who-bunny[data-i="${s.ok}"]`); await sleep(350); const now = await points(p); R.ok(now === was + expect, `${w}: round ${round + 1} pays ${now - was} (${expect})`); was = now;
      if (round === 4) await pic(p, `${id}-${level}-right`);
    }
    return 2;
  },
};
const DO = {
  // the demos: to the end by themselves, then her own game begins
  async demo() {
    for (const id of ['bmem', 'bchain', 'bsquares', 'bwho']) for (const level of id === 'bwho' ? LEVELS : ['easy']) {
      const { page: p, ctx, errors } = await open(id, level, 'S.howSeen=[];'); R.ok(await p.evaluate(() => !!document.querySelector('.bg-shield')), `demo ${id} ${level}: it starts`); let n = 0;
      const t0 = Date.now(); while (Date.now() - t0 < 40000 && await p.evaluate(() => !!document.querySelector('.bg-shield'))) { if (n % 5 === 2) await pic(p, `demo-${id}-${level}-${(n - 2) / 5}`); n++; await sleep(500); }
      R.ok(!await p.evaluate(() => !!document.querySelector('.bg-shield')), `demo ${id} ${level}: ends by itself (${Math.round((Date.now() - t0) / 1000)} s)`); await sleep(400);
      R.ok(await points(p) === 0 && !await over(p), `demo ${id} ${level}: her own game is on`); R.ok(!errors.length, `demo ${id} ${level}: no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
    }
  },
  // nothing done for a while: he offers one, that costs nothing; after as long again the hint comes by itself, once
  async idle() {
    const { page: p, ctx, errors } = await open('bchain', 'normal'); const t0 = Date.now(), T = () => (Date.now() - t0) / 1000; await till(() => p.evaluate(() => !!document.querySelector('.bgl-btn.offer')), 26000); const o = T();
    R.ok(o > 17 && o < 26 && await p.evaluate(() => document.querySelector('.ch-aid').hidden && /150/.test(document.querySelector('.bg-worth').textContent)), `idle: he offers after ${o.toFixed(0)} s, and the answer is still worth 150`); await pic(p, 'offer');
    await till(() => p.evaluate(() => !document.querySelector('.ch-aid').hidden), 28000); const s = T(); R.ok(s > 36 && s < 52, `idle: the help by itself after ${s.toFixed(0)} s`); await pic(p, 'idle'); R.ok(!await lamp(p), 'idle: and the 💡 is off then'); await tap(p, '.bgl-btn'); await sleep(200); R.ok(!errors.length, `idle: no errors ${errors.slice(0, 2)}`); await ctx.close();
  },
};
const jobs = (process.argv.slice(2).length ? process.argv.slice(2) : [...Object.keys(PLAY), ...Object.keys(DO)]).flatMap((k) => (PLAY[k] ? LEVELS.map((l) => [k, l]) : [[k]]));
await few(jobs, async ([id, level]) => {
  try {
    if (!level) return await DO[id]();
    const { page: p, ctx, errors } = await open(id, level);
    const most = await PLAY[id](p, id, level), end = await till(() => over(p), 5000);
    R.ok(end && end.stars >= most - 1, `${id} ${level}: the end card, ${end?.stars} stars (${end?.text})`); await sleep(500); await pic(p, `${id}-${level}-end`);
    await sleep(800); await tap(p, '.g-done'); await sleep(700); R.ok(await p.evaluate(() => window.game.now().mode === 'main'), `${id} ${level}: back to Lucky`);
    R.ok(!errors.length, `${id} ${level}: no errors ${errors.slice(0, 2).join(' | ')}`); await ctx.close();
  } catch (e) { R.ok(false, `${id} ${level || ''}: ${e.message.split('\n')[0]}`); }
});
await R.end();
