// The eight games Lucky plays with Tali, each played to the end the way a child would: with a finger, by what is seen.
//   node together.mjs [fetch hide football tug dance dig race photo leave]   PICS=1 pictures, BROWSER=webkit
import { few, phone, setup, sleep, idle, shot, report } from './lib.mjs';
const R = report('together'), PICS = process.env.PICS;
const box = (p, sel, i = 0) => p.evaluate(([s, n]) => { const r = document.querySelectorAll(s)[n]?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }, [sel, i]);
const has = (p, sel) => p.evaluate((s) => !!document.querySelector(s), sel);
const over = (p) => p.evaluate(() => !document.querySelector('.tg-layer:not(.tg-out)'));
const until = async (p, fn, arg, ms = 20000) => { for (let i = 0; i < ms / 60; i++) { if (await over(p)) return false; if (await p.evaluate(fn, arg)) return true; await sleep(60); } return false; };
async function flick(p, x0, y0, x1, y1, steps = 5) {
  await p.mouse.move(x0, y0); await p.mouse.down();
  for (let i = 1; i <= steps; i++) { await p.mouse.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); await sleep(16); }
  await p.mouse.up();
}
const BOT = {
  async fetch(p) {
    for (let i = 0; i < 3; i++) {
      if (!await until(p, () => !!document.querySelector('.tg-touch') && !!document.querySelector('.tg-ball'))) return;
      const b = await box(p, '.tg-ball'); await sleep(250);
      if (i === 1) { await p.mouse.click(b.x, b.y); } else await flick(p, b.x, b.y, b.x + (i ? -60 : 70), b.y - 190, i ? 9 : 4);
      await sleep(1500); if (PICS) await shot(p, 'tg-fetch' + i);
    }
  },
  async hide(p) {
    for (let i = 0; i < 3; i++) {
      if (!await until(p, () => !!document.querySelector('.tg-veil:not(.off)'))) return;
      if (!await until(p, () => !!document.querySelector('.dogHid, .dog-body.tgHid.tgPeep'))) return;
      await sleep(350); if (PICS) await shot(p, 'tg-hide' + i);
      const at = () => p.evaluate(() => { const d = document.querySelector('.dog').getBoundingClientRect(), x = d.left + d.width / 2, b = [...document.querySelectorAll('.tg-bush')].map((e) => { const r = e.getBoundingClientRect(); return [Math.abs(r.left + r.width / 2 - x), r.left + r.width / 2, r.top + r.height * 0.5]; }).sort((a, c) => a[0] - c[0])[0]; return { x: b[1], y: b[2] }; });
      let q = await at();
      const w = p.viewportSize().width;
      for (let k = 0; k < 4 && (q.x < 30 || q.x > w - 30); k++) { const l = q.x < 30; await flick(p, w * (l ? 0.2 : 0.8), 300, w * (l ? 0.85 : 0.15), 300, 8); await sleep(250); q = await at(); }
      if (PICS) await shot(p, 'tg-hide' + i + 'b');
      await p.mouse.click(q.x, q.y); await sleep(1500);
      if (!await has(p, '.dog-body:not(.tgHid)')) R.ok(false, 'hide: the bush did not answer');
    }
  },
  async football(p) {
    for (let i = 0; i < 5; i++) {
      if (!await until(p, () => !!document.querySelector('.tg-touch') && !!document.querySelector('.tg-ball'))) return;
      await sleep(300);
      const b = await box(p, '.tg-ball'), g = await box(p, '.tg-goal'), d = await box(p, '.dog-body'), side = d.x > g.x ? -1 : 1, tx = g.x + side * g.w * 0.34;
      const dy = -150, dx = (tx - b.x) * (150 / (b.y - (g.y + g.h / 2)));
      await flick(p, b.x, b.y, b.x + dx, b.y + dy, 5);
      await sleep(420); if (PICS && i < 3) await shot(p, 'tg-football' + i);
      await sleep(900);
    }
  },
  async tug(p) {
    await until(p, () => !!document.querySelector('.dog-body.tgPull'));
    let n = 0; while (await has(p, '.tg-pull')) { const b = await box(p, '.tg-pull'); if (!b) break; await p.mouse.click(b.x, b.y); await sleep(130); if (++n === 12 && PICS) await shot(p, 'tg-tug'); if (n > 200) break; }
    await sleep(900); if (PICS) await shot(p, 'tg-tug-end');
  },
  async dance(p) {
    await p.evaluate(() => { window.seq = []; const pads = () => [...document.querySelectorAll('.tg-pad')]; new MutationObserver((l) => l.forEach((m) => { if (!document.querySelector('.tg-bar.mine') && m.target.matches('.tg-pad.on') && !/\bon\b/.test(m.oldValue || '')) window.seq.push(pads().indexOf(m.target)); })).observe(document.querySelector('.tg-bar'), { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true }); });
    for (let i = 0; i < 3; i++) {
      if (!await until(p, () => !!document.querySelector('.tg-bar.mine'))) return;
      const seq = await p.evaluate(() => window.seq.splice(0));
      R.ok(seq.length === i + 2, `dance: ${seq.length} moves shown in round ${i + 1}`);
      if (PICS && i === 1) await shot(p, 'tg-dance');
      for (const m of seq) { const b = await box(p, '.tg-pad', m); await p.mouse.click(b.x, b.y); await sleep(500); }
      await until(p, () => !document.querySelector('.tg-bar.mine'));
      await sleep(300); await p.evaluate(() => { window.seq = []; });
    }
    await sleep(2500); if (PICS) await shot(p, 'tg-disco');
  },
  async dig(p) {
    await p.evaluate(() => { window.good = -1; new MutationObserver(() => { const b = document.querySelector('.dog-body.tgWag'); if (!b) return; const r = b.getBoundingClientRect(), x = r.left + r.width / 2, l = [...document.querySelectorAll('.tg-mound:not(.off)')].map((e, i) => { const q = e.getBoundingClientRect(); return [Math.abs(q.left + q.width / 2 - x), i]; }).sort((a, c) => a[0] - c[0]); if (l[0]) window.good = l[0][1]; }).observe(document.querySelector('#dog'), { subtree: true, attributes: true, attributeFilter: ['class'] }); });
    for (let i = 0; i < 3; i++) {
      if (!await until(p, () => !!document.querySelector('.tg-mound.ask'))) return;
      const k = await p.evaluate(() => window.good), b = await box(p, '.tg-mound:not(.off)', i === 2 ? (k + 1) % 3 : k); // the last one wrong on purpose
      if (PICS && !i) await shot(p, 'tg-dig');
      for (let n = 0; n < 3; n++) { await p.mouse.click(b.x, b.y + 4); await sleep(230); }
      await sleep(700); if (PICS) await shot(p, 'tg-dig' + i);
      await until(p, () => !document.querySelector('.tg-mound.open'));
    }
  },
  async race(p) {
    await until(p, () => window.game.tg?.L.v > 0);
    let n = 0;
    while (!await over(p) && n++ < 900) {
      const s = await p.evaluate(() => { const { L, things, len } = window.game.tg, t = things.find((q) => q.d > L.d + 4); if (t && L.y <= 0.5 && t.d - L.d < 60 + L.v * 0.13) document.querySelector('.tg-race').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return { d: L.d, len }; });
      if (PICS && (n === 60 || n === 160)) await shot(p, 'tg-race' + n);
      if (s.d > s.len) break;
      await sleep(16);
    }
    await sleep(900); if (PICS) await shot(p, 'tg-race-end');
  },
  async photo(p) {
    await sleep(2200);
    for (let i = 0; i < 3; i++) { const b = await box(p, '.tg-shot'); await p.mouse.click(b.x, b.y); await sleep(1300); if (PICS && i === 1) await shot(p, 'tg-photo'); }
    await until(p, () => !!document.querySelector('.tg-card')); await sleep(600); if (PICS) await shot(p, 'tg-wall');
    const b = await box(p, '.tg-card', 1); await p.mouse.click(b.x, b.y); await sleep(700);
    R.ok(await p.evaluate(() => (window.game.S().photos || []).length === 1), 'photo: one is kept');
  },
};
async function play(id) {
  const { page: p, errors, ctx } = await phone();
  await setup(p, { level: 36, js: "S.locSeen=['garden']; S.badgesSeeded=true; S.badges=[]; S.dog.met=true;" }); await idle(p, 6);
  await p.evaluate(() => { window.game.mind.wait(600e3); window.game.dog(); }); await sleep(2400);
  const before = await p.evaluate(() => window.game.S().hearts);
  await p.evaluate((k) => { window.game.tali.wait(600e3); window.game.together(k); }, id === 'leave' ? 'tug' : id);
  await sleep(300);
  R.ok(await has(p, '.tg-layer'), `${id}: it starts`);
  if (id === 'leave') { await sleep(1800); const x = await box(p, '.tg-x'); await p.mouse.click(x.x, x.y); } else await BOT[id](p);
  for (let i = 0; i < 160 && !await over(p); i++) await sleep(100);
  await sleep(1100);
  const s = await p.evaluate(() => { const l = document.querySelector('#lucky'), d = document.querySelector('.dog-body'); return { hearts: window.game.S().hearts, left: l.style.left, far: l.style.getPropertyValue('--far'), cls: [...document.querySelector('#scene').classList].filter((c) => c.startsWith('tg')).join(), dog: d?.className || '', things: document.querySelectorAll('.tg-thing, .tg-layer').length, bar: getComputedStyle(document.querySelector('#actions')).visibility, dx: document.querySelector('#dog').style.getPropertyValue('--dx') }; });
  R.ok(!s.left && !s.far && !s.cls && !/tg|d-/.test(s.dog) && !s.things && s.bar === 'visible' && s.dx === '78%', `${id}: everything is back in its place ${JSON.stringify(s)}`);
  R.ok(id === 'leave' ? s.hearts === before : s.hearts >= before + 2 && s.hearts <= before + 5, `${id}: +${s.hearts - before} hearts`);
  R.ok(!errors.length, `${id}: no errors ${errors.slice(0, 2)}`);
  if (PICS && id === 'photo') { await idle(p); await p.evaluate(() => { document.querySelector('#stats').click(); }); await sleep(500); await p.evaluate(() => { document.querySelector('.book-open')?.click(); }); await sleep(700); await p.evaluate(() => { document.querySelector('.bk-photos')?.scrollIntoView({ block: 'center' }); }); await sleep(400); await shot(p, 'tg-book'); }
  await ctx.close();
}
const only = process.argv.slice(2), ids = [...Object.keys(BOT), 'leave'].filter((k) => !only.length || only.includes(k));
await few(ids, (k) => play(k).catch((e) => R.ok(false, `${k}: ${e.message.split('\n')[0]}`)));
await R.end();
