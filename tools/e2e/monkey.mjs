// A child who touches everything: random real touches (buttons, things in the world, Lucky, the ground, drags), the app
// hidden and shown, a reload now and then. After every few of them she wants back to Lucky, and then all must be right:
// the bar answers, nothing is left behind, nothing of hers has moved or gone, no errors.
//   node tools/e2e/monkey.mjs [seed …]    STEPS=120  (one seed: the same run again)   LOG=1 every step
import { phone, setup, sleep, few, closeModals, report } from './lib.mjs';

const R = report('monkey'), STEPS = +process.env.STEPS || 120, LOG = process.env.LOG;
const seeds = process.argv.slice(2).map(Number); if (!seeds.length) seeds.push(...Array.from({ length: 4 }, () => Math.floor(Math.random() * 1e6)));
const WORLDS = ['garden', 'candy', 'beach', 'castle', 'winter', 'space', 'village', 'reef', 'jungle', 'fairy'];
const rng = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// everything she could touch now, with a point that nothing covers
const targets = (p) => p.evaluate(() => {
  const out = [], sel = 'button:not(:disabled), .pl, .mind-ball, .mind-thing, .fr, .frog, .visitor, .surprise, .st-thing.button, [data-id], .chip, .tab, .tile, .who-bunny, .bg-grid > *, .mem-card, #dog, .dog';
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect(); if (r.width < 6 || r.height < 6) continue;
    for (const [fx, fy] of [[0.5, 0.5], [0.3, 0.3], [0.7, 0.7]]) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      if (x < 1 || y < 1 || x > innerWidth - 1 || y > innerHeight - 1) continue;
      const t = document.elementFromPoint(x, y);
      if (t && (t === el || el.contains(t))) { out.push([x, y, (el.id ? '#' + el.id : '') + '.' + String(el.className?.baseVal ?? el.className).split(' ').slice(0, 3).join('.') + (el.dataset?.id ? `[${el.dataset.id}]` : el.dataset?.t ? `[${el.dataset.t}]` : el.dataset?.p ? `[${el.dataset.p}]` : '')]); break; }
    }
  }
  return out;
});
const look = (p) => p.evaluate(() => {
  const S = window.game.S(), n = window.game.now(), $ = (q) => document.querySelector(q);
  return { mode: n.mode, sheet: !!$('.sheet-wrap.show, #sheetWrap.show') || !!n.sheetOpen, modal: !!$('.modal.show') || !!n.modalOpen, overlay: !!$('.overlay.show'), ask: !!n.ask,
    hearts: S.level * 1e4 + S.hearts, layout: JSON.stringify(S.layout), bg: S.bg, stickers: S.stickers.length, level: S.level };
});
// the way back that a child has: what looks like ✕, ◀, Done, OK
const OUT = ['.pw-cancel', '.cm-x', '.overlay.show .g-exit', '.overlay.show .g-done', '.overlay.show .m-exit', '.overlay.show .x', '.overlay.show .btn:not(:disabled)', '.modal.show .x', '.modal.show .btn.ghost:not(:disabled)', '.modal.show .btn:not(:disabled)', '.modal.show button:not(:disabled)', '.sheet .x', '.tg-exit', '#actions .back', '.tray-done', '.act[data-id="back"]'];
async function home(p) {
  for (let i = 0; i < 26; i++) {
    const s = await look(p);
    if (s.mode === 'main' && !s.sheet && !s.modal && !s.overlay && !s.ask && await p.evaluate(() => document.querySelectorAll('#actions .act').length >= 4 && !document.querySelector('#actions .back') && !window.game.stories.running())) return '';
    let did = '';
    for (const q of OUT) {
      const at = await p.evaluate((sel) => { for (const el of document.querySelectorAll(sel)) { const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = r.width && document.elementFromPoint(x, y); if (t && (t === el || el.contains(t))) return [x, y]; } return null; }, q);
      if (at) { await p.touchscreen.tap(...at); did = q; break; }
    }
    await sleep(did ? 450 : 1500);
  }
  return JSON.stringify(await p.evaluate(() => ({ now: window.game.now(), story: window.game.stories.running(), acts: [...document.querySelectorAll('#actions .act')].map((a) => a.dataset.id), scene: document.querySelector('#scene').className })));
}

await few(seeds, async (seed) => {
  const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)], trail = [];
  const { page: p, errors, ctx } = await phone({ device: pick(['i15app', 'se', 'max']), when: pick(['2026-11-10T11:00:00', '2026-12-20T16:00:00', '2026-10-28T18:30:00', '2026-03-10T09:00:00']) });
  await setup(p, { level: pick([3, 14, 36, 60]), world: 'garden', js: `S.nest=['hay','flower','bear']; S.settings.sessionMin=45; S.settings.gamesPerRound=6; S.dog.met=true; if(S.level>30) S.bg='${pick(WORLDS)}';` });
  const bad = (m) => R.ok(false, `${seed}: ${m}\n      after: ${trail.slice(-9).join(' → ')}`);
  let was = await look(p), broken = 0;
  for (let i = 1; i <= STEPS && broken < 3; i++) {
    const s = await look(p), t = await targets(p), size = p.viewportSize(), k = r();
    let what;
    if (k < 0.62 && t.length) { const [x, y, n] = pick(t); what = n; await p.touchscreen.tap(x, y); if (r() < 0.12) await p.touchscreen.tap(x, y); }
    else if (k < 0.8) { const x = size.width * r(), y = size.height * (0.2 + 0.65 * r()); what = `tap ${x.toFixed(0)},${y.toFixed(0)}`; await p.touchscreen.tap(x, y); }
    else if (k < 0.95) { // a drag: slow or quick, anywhere (with the mouse: a finger that stays down)
      let x = size.width * r(), y = size.height * (0.25 + 0.6 * r()); what = `drag ${x.toFixed(0)},${y.toFixed(0)}`;
      await p.mouse.move(x, y); await p.mouse.down(); const vx = (r() - 0.5) * 60, vy = (r() - 0.5) * 50; for (let j = 0; j < 8; j++) { x += vx; y += vy; await p.mouse.move(x, y); await sleep(r() < 0.5 ? 12 : 35); } await p.mouse.up();
    } else if (k < 0.985) { what = 'app away'; await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(300); await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); }
    else { what = 'reload'; await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.game, null, { timeout: 15000 }); await sleep(800); }
    trail.push(what); if (LOG) console.log(seed, i, s.mode, what);
    await sleep(60 + r() ** 3 * 1500);
    const e = await look(p);
    if (e.hearts < was.hearts) { bad(`hearts went down ${was.hearts} → ${e.hearts}`); broken++; }
    if (e.layout !== was.layout && e.level === was.level && s.mode !== 'edit' && e.mode !== 'edit') {
      const A = JSON.parse(was.layout) || {}, B = JSON.parse(e.layout) || {};
      const gone = Object.keys(A).filter((w) => B[w] && JSON.stringify(A[w].map(({ h, ...q }) => q)) !== JSON.stringify(B[w].map(({ h, ...q }) => q)));
      if (gone.length) { bad(`her things changed outside Decorate: ${gone.map((w) => `${w} ${JSON.stringify(A[w].filter((q) => !B[w].some((z) => z.id === q.id && z.x === q.x && z.y === q.y))).slice(0, 200)}`)}`); broken++; }
    }
    was = e;
    if (errors.length) { bad(`error ${errors.splice(0).slice(0, 2).join(' | ')}`); broken++; }
    if (i % 15 === 0) {
      const stuck = await home(p); trail.push('HOME');
      if (stuck) { if (/"mode":"sleep"/.test(stuck)) { R.ok(true, `${seed}: he sleeps, so the run ends at ${i}`); break; } bad('she cannot get back: ' + stuck); broken++; await p.reload({ waitUntil: 'load' }); await sleep(1500); continue; }
      await sleep(4500); // what was going on is over
      await closeModals(p); if (await home(p)) continue;
      const left = await p.evaluate(() => { const L = document.querySelector('#lucky'), c = getComputedStyle(L); return [
        c.opacity !== '1' && c.display !== 'none' && 'Lucky is not to be seen', document.querySelector('.tool, .food-hand, .tg-stage, .cr-foam') && !document.querySelector('.scene.washing') && 'a tool is left',
        document.body.classList.contains('covered') && 'the scene is hidden', !document.querySelector('#bg image, #bg svg') && 'no world',
        [...document.querySelectorAll('#bg, #near, #decor')].some((q) => +getComputedStyle(q).opacity < 0.9) && 'the world is see-through'].filter(Boolean); });
      if (left.length) { bad(left.join(', ')); broken++; }
      const acts = await p.evaluate(() => { const b = document.querySelector('.act[data-id="collection"]').getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, t = document.elementFromPoint(x, y); return [x, y, !!t?.closest('.act'), t?.className?.toString()]; });
      if (!acts[2]) { bad('something lies on the bar: ' + acts[3]); broken++; }
      await p.touchscreen.tap(acts[0], acts[1]); await sleep(500);
      if (!(await look(p)).sheet) { bad(`Collection does not open: ${JSON.stringify(await p.evaluate(() => window.game.now()))}`); broken++; }
      await home(p); was = await look(p);
    }
  }
  R.ok(!broken, `${seed}: ${STEPS} steps`); await ctx.close();
}, +process.env.PAR || 2);
await R.end();
