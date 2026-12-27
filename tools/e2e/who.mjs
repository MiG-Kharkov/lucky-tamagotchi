// Bunny Detective. First the rounds, in plain node: at every step of every level exactly one bunny fits, a clue of place
// may be read as narrowly or as widely as one likes, and three made-up people play them. Then the board: on a slow phone the very first frame has every picture;
// cards that haven't changed aren't made again; the lens looks and chooses nobody; small screens, a covered app, leaving.
//   node tools/e2e/who.mjs   PICS=1 pictures, BROWSER=webkit too (no slowing down there)
import { phone, setup, sleep, tap, few, shot, report } from './lib.mjs';
import { whoRound, whoPlan } from '../../js/who.js';
const R = report('who'), WEBKIT = process.env.BROWSER === 'webkit';
// the clues read as a person reads them: exactly one bunny may fit, and it is the same one. Where the photos hang: four
// (three of six) in a row, the last two of ten in the middle, or five in a row on a short screen. "Next to": left or right
// only, or any of the eight round it; "under" and "above": the very next one, or anywhere there and aside of it too
const hangs = (n, cols) => (i) => (n === 10 && cols === 4 && i > 7 ? [i - 7, 2] : [i % cols, Math.floor(i / cols)]);
const reads = (all, i, { k, how, v }, spot, wide) => {
  const b = all[i], one = (x) => (k === 'mark' && x === 'plain' ? b.mark !== 'spots' : b[k] === x);
  if (k !== 'place') return how === 'not' ? !one(v[0]) : v.some(one);
  const [x, y] = spot(i); return all.some((o, j) => { if (j === i || o.fur !== v[0]) return false; const [a, c] = spot(j), dx = Math.abs(x - a), dy = (y - c) * (how === 'above' ? -1 : 1); return how === 'near' ? (wide ? Math.max(dx, Math.abs(dy)) === 1 : dx === 1 && !dy) : wide ? (dx === 0 && dy > 0) || (dx === 1 && dy === 1) : dx === 0 && dy === 1; });
};
// three people: how often one clue is misread on one bunny, or the bunny misjudged. A model, not a child
const SLIP = { beginner: { is: 0.05, not: 0.15, or: 0.15, place: 0.2 }, regular: { is: 0.02, not: 0.06, or: 0.06, place: 0.08 }, skilled: { is: 0.005, not: 0.015, or: 0.015, place: 0.025 } };
const N = 900, three = {};
for (const lv of ['easy', 'normal', 'hard']) {
  let two = 0, none = 0, odd = 0, placed = 0, rounds = 0, slow = 0; const words = {}, share = {};
  for (let step = 0; step < (lv === 'easy' ? 1 : 5); step++) for (const who in SLIP) { let full = 0;
    for (let g = 0; g < N; g++) { let p = 0;
      for (const L of whoPlan(lv, step)) {
        const cols = L.n === 6 ? 3 : L.n === 10 && g % 2 ? 5 : 4, t0 = performance.now(), r = whoRound(L, cols), spot = hangs(L.n, cols); slow = Math.max(slow, performance.now() - t0); rounds++;
        const fit = (wide) => r.all.filter((_, i) => r.clues.every((c) => reads(r.all, i, c, spot, wide))), a = fit(false), b = fit(true);
        if (a.length > 1 || b.length > 1) two++; if (!a.length || a[0] !== r.target || b[0] !== r.target) none++; if (r.all.length !== L.n || new Set(r.all.map((b) => Object.values(b).join())).size !== L.n) odd++;
        const pl = r.clues.find((c) => c.k === 'place'); if (pl) { placed++; words[pl.how] = (words[pl.how] || 0) + 1; if (r.all.filter((b) => b.fur === pl.v[0]).length > 3) odd++; }
        // she reads clue by clue and lays aside who doesn't fit; the checks she has show it surely
        let left = [...r.all.keys()], checks = L.checks, tries = 0; for (const c of r.clues) { const sure = checks-- > 0; left = left.filter((i) => reads(r.all, i, c, spot, false) !== (!sure && Math.random() < SLIP[who][c.k === 'place' ? 'place' : c.how])); }
        const tried = new Set(), me = r.all.indexOf(r.target); for (;;) { let pool = left.filter((i) => !tried.has(i)); if (!pool.length) pool = [...r.all.keys()].filter((i) => !tried.has(i)); const i = pool[Math.floor(Math.random() * pool.length)]; if (i === me) break; tried.add(i); tries++; }
        p += [1, 0.5, 0.25][Math.min(2, tries)];
      }
      if (p >= 5.5) full++;
    }
    (share[who] ||= []).push(full / N); }
  R.ok(!two && !none && !odd && slow < 400, `${lv}: in ${rounds} rounds of all the steps exactly one bunny fits, however the words are read (${two} with two, ${none} with none or another, ${odd} odd ones); ${placed} with a clue of place ${JSON.stringify(words)}; the slowest took ${slow.toFixed(0)} ms`);
  three[lv] = share; console.log(`   ${lv}, three stars from step to step: ${Object.entries(share).map(([w, a]) => `${w} ${a.map((x) => Math.round(x * 100)).join(' ')}`).join(', ')}`);
}
R.ok(whoPlan('easy', 4) === whoPlan('easy') && ['normal', 'hard'].every((l) => three[l].regular[4] < three[l].regular[0] && three[l].regular[2] < three[l].regular[0] + 0.04 && /* (±0.023 by chance) */ three[l].skilled[4] > 0.6), 'on Normal and Hard the last step is harder than the first, and still to be had; Easy stays as it is');
const peek = (p) => p.evaluate(() => { const a = window.game.arcade?.(); return a?.kind === 'bwho' ? { round: a.round, points: a.points } : null; });
const till = async (fn, ms = 6000) => { for (let i = 0; i < ms / 50; i++) { const r = await fn(); if (r) return r; await sleep(50); } return null; };
const over = (p) => p.evaluate(() => { const c = document.querySelector('.game-card.over:not([hidden])'); return c && { stars: c.querySelectorAll('.g-stars i.on').length }; });
const right = (p) => p.evaluate(() => document.querySelector('.who-bunny[data-ok]')?.dataset.i);
const ready = (p) => till(() => p.evaluate(() => !!document.querySelector('.who-bunny[data-ok]') && !document.querySelector('.who-bunny.right')));
await few([['i15app', 'normal'], ['se', 'hard'], ['small', 'hard']], async ([device, lv]) => {
  const { page: p, errors, ctx } = await phone({ device: device === 'small' ? 'se' : device }), w = `${device}, ${lv}`;
  if (device === 'small') await p.setViewportSize({ width: 320, height: 568 });
  // what is on the board in the frame it first appears in: how many of its canvases are empty, which pictures aren't loaded
  await p.addInitScript(() => {
    window.__first = null;
    const look = () => { if (window.__first || !document.querySelector('.who-bunny')) return; window.__first = 1; requestAnimationFrame(() => {
      const cs = [...document.querySelectorAll('.who-wrap canvas, .who-bunny:not([hidden]) canvas, .who-chip canvas')].filter((c, i, a) => a.indexOf(c) === i), blank = cs.filter((c) => { if (!c.width) return true; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i]) n++; return n < d.length / 40 * 0.04; }).length;
      window.__first = { canvases: cs.length, blank, bunnies: document.querySelectorAll('.who-bunny:not([hidden])').length, imgs: [...document.querySelectorAll('.g-stage img, .game img')].filter((i) => i.offsetWidth && (!i.complete || !i.naturalWidth)).map((i) => i.src.split('/').pop()) }; }); };
    new MutationObserver(look).observe(document, { childList: true, subtree: true });
  });
  await setup(p, { level: 40, js: "S.howSeen=['bwho']; S.games.at={'bwho:normal':4,'bwho:normal:step':1};" }); await p.evaluate(() => window.game.mind.wait(600e3));
  if (!WEBKIT) { const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 6 }); p.fast = () => c.send('Emulation.setCPUThrottlingRate', { rate: 1 }); }
  await p.evaluate(() => window.game.game('bwho')); await sleep(500); await tap(p, `.g-level[data-l="${lv}"]`); await tap(p, '.g-start');
  const f = await till(() => p.evaluate(() => (window.__first?.canvases ? window.__first : null)), 20000); await p.fast?.();
  R.ok(f && !f.blank && !f.imgs.length && f.canvases >= f.bunnies, `${w}: ${WEBKIT ? '' : 'on a six times slower phone '}the first frame has all its pictures: ${JSON.stringify(f)}`);
  await ready(p); await sleep(400); if (process.env.PICS) await shot(p, `who-${device}`);
  const q = await p.evaluate(() => {
    const hud = document.querySelector('.g-exit').getBoundingClientRect().bottom, bad = [], notes = [...document.querySelectorAll('.who-chip')].map((e) => Math.round(e.getBoundingClientRect().height));
    for (const e of document.querySelectorAll('.who-bunny:not([hidden]), .who-chip, .bgl-btn')) { const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (b.left < 0 || b.right > innerWidth + 0.5 || b.top < hud - 2 || b.bottom > innerHeight + 0.5 || Math.min(b.width, b.height) < 43.5 || !(t === e || e.contains(t))) bad.push(`${e.className} ${Math.round(b.width)}×${Math.round(b.height)} at ${Math.round(b.left)},${Math.round(b.top)}`); }
    // what Lucky says doesn't lie over a photo
    const say = document.querySelector('.bgl-say').getBoundingClientRect(); for (const e of document.querySelectorAll('.who-bunny:not([hidden])')) { const b = e.getBoundingClientRect(); if (say.height && b.bottom > say.top + 4 && b.right > say.left && b.left < say.right) bad.push(`photo ${e.dataset.i} under the words`); }
    return { bad, notes, cards: document.querySelectorAll('.who-bunny:not([hidden])').length }; });
  R.ok(!q.bad.length && q.notes.every((h) => h >= 48), `${w}: ${q.cards} photos and ${q.notes.length} notes (${Math.min(...q.notes)} px high) on the screen, each can be tapped ${q.bad.slice(0, 3).join('; ')}`);
  // the lens: a finger that stays looks closer and chooses nobody
  const pt = await p.evaluate(() => { const b = document.querySelector('.who-bunny:not([data-ok])').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }), before = await p.evaluate(() => document.querySelectorAll('.who-bunny.out').length);
  await p.mouse.move(...pt); await p.mouse.down(); await sleep(500); const lens = await p.evaluate(() => { const l = document.querySelector('.who-lens'); return !!l && getComputedStyle(l).display !== 'none' && !l.hidden; }); await p.mouse.up(); await sleep(300);
  R.ok(lens && await p.evaluate(() => document.querySelectorAll('.who-bunny.out').length) === before, `${w}: a finger that stays gets the lens and chooses nobody`);
  // the cards are not made again when a clue is tapped or a wrong one is chosen
  await p.evaluate(() => document.querySelectorAll('.who-bunny').forEach((b) => { b.__mine = true; }));
  const no = await p.evaluate(() => document.querySelector('.who-bunny:not([data-ok])').dataset.i); await tap(p, `.who-bunny[data-i="${no}"]`); await sleep(700);
  R.ok(await p.evaluate((i) => [...document.querySelectorAll('.who-bunny')].every((b) => b.__mine) && document.querySelector(`.who-bunny[data-i="${i}"]`).classList.contains("wrong"), no), `${w}: a wrong one is crossed out, the other cards are left alone`); if (process.env.PICS) await shot(p, `who-wrong-${device}`);
  const hide = (v) => p.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  let sum = 0;
  for (let r = 0; r < (device === 'i15app' ? 6 : 1); r++) {
    await ready(p); await sleep(120); if (r === 5) { // the last one: the notes and the photos are all to be seen, with a clue of place too
      const n = await p.evaluate(() => [...document.querySelectorAll('.who-bunny:not([hidden]), .who-chip')].filter((e) => { const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !(t === e || e.contains(t)); }).length); R.ok(!n, `${w}: the last round is all to be seen (${n} hidden)`);
      const lamp = await p.evaluate(async () => { document.querySelector('.who-chip').click(); await new Promise((ok) => setTimeout(ok, 60)); return [document.querySelector('.who-chip').matches('.nod'), document.querySelector('.who-chip').matches('.on')]; }); R.ok(lamp[0] && !lamp[1], `${w}: a note that can't be checked only wiggles`); }
    const was = (await peek(p)).points; if (r === 2) { await hide(true); await sleep(300); await hide(false); }
    await tap(p, `.who-bunny[data-i="${await right(p)}"]`); if (r === 1 && process.env.PICS) { await sleep(420); await shot(p, 'who-found'); }
    const s = await till(async () => { const s = await peek(p); return s && s.points > was ? s : null; }, 3000); sum = s?.points || sum; if (r < 5) await till(async () => (await peek(p))?.round !== undefined && !await p.evaluate(() => !!document.querySelector('.who-bunny.right')), 4000);
  }
  if (device === 'i15app') {
    const e = await till(() => over(p), 8000); await sleep(300); const at = await p.evaluate(() => [window.game.S().games.at, document.querySelector('.g-line').textContent]); R.ok(e && sum === 1210 && e.stars === 3 && at[0]['bwho:normal'] === 5 && at[0]['bwho:normal:step'] === 2 && /case 5 ✓\s+\+220 → \+240/.test(at[1]), `${w}: a case at the second step, one slip: ${sum} points, ${e?.stars} stars, "${at[1]}"`); if (process.env.PICS) await shot(p, 'who-end'); await sleep(700); await tap(p, '.g-done');
  } else {
    const was = await p.evaluate(() => window.game.S().level * 1000 + window.game.S().hearts); await tap(p, '.g-exit'); await sleep(700); const r = await p.evaluate(() => ({ h: window.game.S().level * 1000 + window.game.S().hearts, mode: window.game.now().mode }));
    R.ok(r.h > was && r.mode === 'main', `${w}: left after one bunny: +${r.h - was} hearts, back with Lucky`);
  }
  await sleep(400); R.ok(!errors.length, `${w}: no errors ${errors.slice(0, 2)}`); await ctx.close();
}, 2);
// somebody who thinks for long and never taps a clue: the finger comes three times in her life, then only the lamp glows
{
  const { page: p, errors, ctx } = await phone(), look = () => p.evaluate(() => ({ hand: !document.querySelector('.bg-hand').hidden, lamp: document.querySelector('.bgl-btn').classList.contains('offer'), calls: window.game.S().howSeen.filter((k) => k.startsWith('bwho:call')).length, say: document.querySelector('.bgl-say').textContent }));
  await setup(p, { level: 40, js: "S.howSeen=['bwho'];" }); await p.evaluate(() => window.game.mind.wait(900e3));
  const go = async () => { await p.evaluate(() => window.game.game('bwho')); await sleep(500); await tap(p, '.g-level[data-l="normal"]'); await tap(p, '.g-start'); await ready(p); await sleep(300); }, seen = [];
  await go(); for (let i = 0; i < 180; i++) { await ctx.clock.runFor(1000); const l = await look(); if (l.hand && !seen.at(-1)?.hand) seen.push(l); else if (!l.hand && seen.at(-1)?.hand) seen.push(l); }
  const one = seen.filter((l) => l.hand); await tap(p, '.g-exit'); await sleep(900); await go(); let two = null; for (let i = 0; i < 30 && !two; i++) { await ctx.clock.runFor(1000); const l = await look(); if (l.hand || l.lamp) two = l; }
  R.ok(one.length === 3 && /Tap a clue/.test(one[0].say) && two && !two.hand && two.lamp && two.calls === 3 && /Tap me/.test(two.say), `three minutes without a touch: the finger ${one.length} times; the next game: only the lamp, "${two?.say}"`);
  R.ok(!errors.length, `no errors ${errors.slice(0, 2)}`); await ctx.close();
}
await R.end();
