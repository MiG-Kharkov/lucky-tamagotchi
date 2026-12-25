// The day's little stories: each played to its happy end with the gesture it asks for, then left alone; the scene is as
// before, the moment is in the book, the hearts stay within the day's limits.
import { few, phone, setup, sleep, idle, tap, closeModals, shot, report } from './lib.mjs';
const R = report('stories');
const pic = async (p, n) => { if (process.env.PICS) await shot(p, 'st-' + n); };
const box = (p, sel) => p.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; }, sel);
const drag = async (p, pts, steps = 8, wait = 0) => { const m = p.mouse; await m.move(...pts[0]); await m.down(); for (const q of pts.slice(1)) { await m.move(...q, { steps }); if (wait) await sleep(wait); } await m.up(); };
const PLAY = {
  async towel(p) { const l = await box(p, '#lucky'); for (let i = 0; i < 7 && !await over(p, 'towel'); i++) for (const [fx, fy] of [[-0.1, 0.18], [0.1, 0.18], [-0.21, 0.42], [0.21, 0.42]]) { const x = l[0] + l[2] * fx, y = l[1] + l[3] * fy; await drag(p, [[x - 16, y], [x + 16, y], [x - 16, y + 4], [x + 16, y]], 5); } },
  async burr(p) { for (let i = 0; i < 2; i++) { const b = await box(p, '.st-burr:not(.gone)'); if (!b) break; const d = b[0] < 196 ? -1 : 1; if (i === 0) { await drag(p, [[b[0], b[1]], [b[0] + d * 90, b[1]]], 2); await sleep(500); } const c = await box(p, '.st-burr:not(.gone)'); await p.mouse.move(c[0], c[1]); await p.mouse.down(); for (let k = 1; k <= 22; k++) { await p.mouse.move(c[0] + d * k * 4, c[1] - k); await sleep(22); } await p.mouse.up(); await sleep(400); } },
  async lost(p) { const t = await box(p, '.st-toy'), d = t[0] < 0 ? 1 : -1; await drag(p, [[196 - d * 90, 300], [196 + d * 110, 300]], 12); await drag(p, [[196 - d * 90, 300], [196 + d * 110, 300]], 12); await sleep(500); await pic(p, 'lost-far'); const q = await box(p, '.st-toy'); await p.touchscreen.tap(q[0], q[1]); await sleep(1300); },
  async butterfly(p) { await sleep(3200); await p.touchscreen.tap(200, 300); await sleep(3500); await sleep(7200); },
  async salad(p) { const ids = await p.evaluate(() => [...document.querySelectorAll('.act')].map((b) => [b.dataset.id, b.textContent])); const bad = ids.find(([, t]) => /Choc|Onion|Potato|Cookie|Avoc|Bread/.test(t)); await tap(p, `.act[data-id="${bad[0]}"]`); await sleep(900); for (const [id, t] of ids) if (/Lettuce|Parsley|Clover|Dandelion|Dill|Carrot/.test(t)) { await tap(p, `.act[data-id="${id}"]`); await sleep(600); } await pic(p, 'salad-full'); await sleep(2200); },
  async dig(p) { const h = await box(p, '.st-hole'); for (let i = 0; i < 9 && !await over(p, 'dig'); i++) await drag(p, [[h[0] - 45, h[1]], [h[0] + 45, h[1] + 6], [h[0] - 45, h[1]]], 6); },
  async storm(p) { const l = await box(p, '#lucky'); await p.mouse.move(l[0] - 45, l[1] - 30); await p.mouse.down(); for (let i = 0; i < 260 && !await over(p, 'storm'); i++) { await p.mouse.move(l[0] + Math.sin(i / 4) * 45, l[1] - 30 + (i % 20) * 2); await sleep(35); } await p.mouse.up(); },
  async castle(p) { for (let i = 0; i < 3; i++) { await tap(p, '.st-box'); await sleep(700); } await sleep(1600); await pic(p, 'castle-hide'); for (let i = 0; i < 24 && !await over(p, 'castle'); i++) { const s = await box(p, '.st-castle .w span'); if (s) await p.mouse.click(s[0], s[1]); await sleep(420); } },
  async treat(p) { await tap(p, '.st-pot:nth-of-type(1)') || await p.evaluate(() => document.querySelectorAll('.st-pot')[0].click()); await sleep(1200); await pic(p, 'treat-hide'); await sleep(8200); },
};
const over = (p, id) => p.evaluate((k) => !!game.S().moments?.[k], id);
const WHEN = { towel: '2026-12-10T11:00:00', storm: '2026-10-10T15:00:00' };
async function story(id) {
  const { page: p, errors } = await phone({ when: WHEN[id] }); await setup(p, { level: 40, js: 'S.settings.holidays=false;' });
  await idle(p); await closeModals(p);
  await p.evaluate(() => { game.mind.wait(600e3); });
  const h0 = await p.evaluate(() => game.S().hearts + game.S().level * 1000);
  await p.evaluate((k) => game.stories.start(k), id); await sleep(1300); await pic(p, id);
  await PLAY[id](p); for (let i = 0; i < 40 && !await over(p, id); i++) await sleep(250); await pic(p, id + '-end'); // (a busy machine is slow)
  R.ok(await over(p, id), `${id}: played to the end`);
  await sleep(3600); for (let i = 0; i < 24 && await p.evaluate(() => !!game.stories.running()); i++) await sleep(250); await sleep(1000);
  const c = await p.evaluate(() => ({ left: document.querySelectorAll('.st-thing:not(.gone), .st-pad').length, run: game.stories.running(), op: getComputedStyle(document.querySelector('#lucky')).opacity, far: document.querySelector('#lucky').style.getPropertyValue('--far'), cls: document.querySelector('#lucky').className, bar: document.querySelectorAll('.actions .act').length, d: game.S().hearts + game.S().level * 1000 }));
  R.ok(!c.left && !c.run && c.op === '1' && !c.far && !/scaredy|frozen/.test(c.cls) && c.bar === 4, `${id}: the scene is as before ${JSON.stringify(c)}`);
  R.ok(c.d - h0 <= 10, `${id}: +${c.d - h0} hearts`);
  R.ok(!errors.length, `${id}: no errors ${errors.slice(0, 2)}`);
}
// left alone: it ends by itself
async function alone() {
  const { page: p, errors } = await phone(); await setup(p, { level: 40 }); await idle(p);
  await p.evaluate(() => { game.mind.wait(600e3); game.stories.start('salad'); }); await sleep(1500);
  await p.clock.runFor(36000); await sleep(2500); // (two jumps with fastForward sometimes stop the page's timers)
  R.ok(await p.evaluate(() => !game.stories.running() && !document.querySelector('.st-thing:not(.gone)') && document.querySelectorAll('.actions .act').length === 4), 'left alone: over, the bar is back');
  R.ok(!errors.length, `alone: no errors ${errors.slice(0, 2)}`);
}
const only = process.argv.slice(2), ids = only.length ? only : [...Object.keys(PLAY), 'alone'];
await few(ids, (k) => (k === 'alone' ? alone() : story(k)).catch((e) => R.ok(false, `${k}: ${e.message.split('\n')[0]}`)));
await R.end();
