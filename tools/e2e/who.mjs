// Bunny Detective's board (its rules and points: brain.mjs bwho). On a slow phone the very first frame has every picture;
// cards that haven't changed aren't made again; the lens looks and chooses nobody; small screens, a covered app, leaving.
//   node tools/e2e/who.mjs   PICS=1 pictures, BROWSER=webkit too (no slowing down there)
import { phone, setup, sleep, tap, few, shot, report } from './lib.mjs';
import { whoRound } from '../../js/who.js';
const R = report('who'), WEBKIT = process.env.BROWSER === 'webkit';
// the clues read as a person reads them: exactly one bunny may fit
const reads = (b, { k, how, v }) => { const one = (x) => (k === 'mark' && x === 'plain' ? b.mark !== 'spots' : b[k] === x); return how === 'not' ? !one(v[0]) : v.some(one); };
for (const lv of ['easy', 'normal', 'hard']) {
  let two = 0, none = 0, few = 0; const size = { easy: 6, normal: 8, hard: 10 }[lv];
  for (let i = 0; i < 4000; i++) { const r = whoRound(lv), all = [r.target, ...r.others], fit = all.filter((b) => r.clues.every((c) => reads(b, c))).length; if (fit > 1) two++; if (!fit) none++; if (all.length !== size) few++; }
  R.ok(!two && !none && !few, `${lv}: in 4000 rounds exactly one bunny fits what the clues say (${two} with two, ${none} with none)`);
}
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
      const cs = [...document.querySelectorAll('.who-wrap canvas, .who-bunny canvas, .who-chip canvas')].filter((c, i, a) => a.indexOf(c) === i), blank = cs.filter((c) => { if (!c.width) return true; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i]) n++; return n < d.length / 40 * 0.04; }).length;
      window.__first = { canvases: cs.length, blank, bunnies: document.querySelectorAll('.who-bunny').length, imgs: [...document.querySelectorAll('.g-stage img, .game img')].filter((i) => i.offsetWidth && (!i.complete || !i.naturalWidth)).map((i) => i.src.split('/').pop()) }; }); };
    new MutationObserver(look).observe(document, { childList: true, subtree: true });
  });
  await setup(p, { level: 40, js: "S.howSeen=['bwho'];" }); await p.evaluate(() => window.game.mind.wait(600e3));
  if (!WEBKIT) { const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 6 }); p.fast = () => c.send('Emulation.setCPUThrottlingRate', { rate: 1 }); }
  await p.evaluate(() => window.game.game('bwho')); await sleep(500); await tap(p, `.g-level[data-l="${lv}"]`); await tap(p, '.g-start');
  const f = await till(() => p.evaluate(() => (window.__first?.canvases ? window.__first : null)), 20000); await p.fast?.();
  R.ok(f && !f.blank && !f.imgs.length && f.canvases >= f.bunnies, `${w}: ${WEBKIT ? '' : 'on a six times slower phone '}the first frame has all its pictures: ${JSON.stringify(f)}`);
  await ready(p); await sleep(400); if (process.env.PICS) await shot(p, `who-${device}`);
  const q = await p.evaluate(() => {
    const hud = document.querySelector('.g-exit').getBoundingClientRect().bottom, bad = [], notes = [...document.querySelectorAll('.who-chip')].map((e) => Math.round(e.getBoundingClientRect().height));
    for (const e of document.querySelectorAll('.who-bunny, .who-chip, .bgl-btn')) { const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (b.left < 0 || b.right > innerWidth + 0.5 || b.top < hud - 2 || b.bottom > innerHeight + 0.5 || Math.min(b.width, b.height) < 43.5 || !(t === e || e.contains(t))) bad.push(`${e.className} ${Math.round(b.width)}×${Math.round(b.height)} at ${Math.round(b.left)},${Math.round(b.top)}`); }
    // what Lucky says doesn't lie over a photo
    const say = document.querySelector('.bgl-say').getBoundingClientRect(); for (const e of document.querySelectorAll('.who-bunny')) { const b = e.getBoundingClientRect(); if (say.height && b.bottom > say.top + 4 && b.right > say.left && b.left < say.right) bad.push(`photo ${e.dataset.i} under the words`); }
    return { bad, notes, cards: document.querySelectorAll('.who-bunny').length }; });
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
    await ready(p); await sleep(120); const was = (await peek(p)).points; if (r === 2) { await hide(true); await sleep(300); await hide(false); }
    await tap(p, `.who-bunny[data-i="${await right(p)}"]`); if (r === 1 && process.env.PICS) { await sleep(420); await shot(p, 'who-found'); }
    const s = await till(async () => { const s = await peek(p); return s && s.points > was ? s : null; }, 3000); sum = s?.points || sum; if (r < 5) await till(async () => (await peek(p))?.round !== undefined && !await p.evaluate(() => !!document.querySelector('.who-bunny.right')), 4000);
  }
  if (device === 'i15app') {
    const e = await till(() => over(p), 8000); await sleep(300); R.ok(e && sum === 1100 && e.stars >= 2, `${w}: six cases, one slip: ${sum} points, ${e?.stars} stars`); if (process.env.PICS) await shot(p, 'who-end'); await sleep(700); await tap(p, '.g-done');
  } else {
    const was = await p.evaluate(() => window.game.S().level * 1000 + window.game.S().hearts); await tap(p, '.g-exit'); await sleep(700); const r = await p.evaluate(() => ({ h: window.game.S().level * 1000 + window.game.S().hearts, mode: window.game.now().mode }));
    R.ok(r.h > was && r.mode === 'main', `${w}: left after one case: +${r.h - was} hearts, back with Lucky`);
  }
  await sleep(400); R.ok(!errors.length, `${w}: no errors ${errors.slice(0, 2)}`); await ctx.close();
}, 2);
await R.end();
