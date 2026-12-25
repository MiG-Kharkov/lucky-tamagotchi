// Moving things in the wide worlds: what she puts down stands there, nothing else jumps, the camera and Lucky keep up.
//   node tools/e2e/things.mjs [edge holiday camera lucky bed fingers tray piles order fresh reach]
import { phone, setup, idle, sleep, tap, shot, few, closeModals, now, report } from './lib.mjs';

const R = report('things'), P = process.env.PICS, WK = process.env.BROWSER === 'webkit';
const open = async (js = '', o = {}) => { const x = await phone(o); await setup(x.page, { level: o.level || 36, js: `S.settings.holidays=${!!o.holidays}; S.dog.day=S.today.date; S.dog.n=9; S.today.stories=9; S.today.surprise=true; ${js}` }); await idle(x.page); await x.page.evaluate(() => window.game.mind.wait(600e3)); return x; };
const edit = async (p) => { await tap(p, '#menuBtn'); await sleep(350); await tap(p, '#editBtn'); await sleep(700); return (await now(p)).mode === 'edit'; };
const finish = async (p) => { await tap(p, '.tray-done'); await sleep(700); };
const pan = (p) => p.evaluate(() => +(/translate3d\(([-\d.]+)px/.exec(document.querySelector('#cam').style.transform)?.[1] ?? 0));
const item = (p, id) => p.evaluate((id) => { const l = window.game.S().layout[window.game.place()] || [], i = l.findIndex((x) => x.id === id); if (i < 0) return null; const r = document.querySelector(`.pl[data-i="${i}"]`)?.getBoundingClientRect(); return { ...l[i], i, sx: r && r.left + r.width / 2, sy: r && r.top + r.height / 2, w: r?.width }; }, id);
const drag = async (p, [x0, y0], [x1, y1], hold = 0) => { await p.mouse.move(x0, y0); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8); await sleep(16); } if (hold) await sleep(hold); await p.mouse.up(); await sleep(150); };
const things = (p) => p.evaluate(() => { const b = document.querySelector('#decor').getBoundingClientRect(), n = {}; return Object.fromEntries([...document.querySelectorAll('#bg .ev-layer > g')].filter((e) => e.querySelectorAll('[data-tap]').length === 1).map((e) => { const t = e.querySelector('[data-tap]').dataset.tap, r = e.getBoundingClientRect(); n[t] = (n[t] || 0) + 1; return [t + n[t], Math.round(((r.left + r.width / 2 - b.left) / b.width) * 400)]; })); });
const same = (a, b) => Object.keys(a).filter((k) => Math.abs(a[k] - (b[k] ?? 1e4)) > 6);

const DO = {
  // a small move by the edge moves only the thing; carried to the edge and held there, the world turns under it
  async edge() {
    const { page: p, errors } = await open('S.layout.garden=[{k:"emoji",id:"🌼",x:94,y:80,s:1,f:0},{k:"emoji",id:"🌵",x:30,y:88,s:1,f:0}];'); await edit(p);
    const a = await item(p, '🌼'); await drag(p, [a.sx, a.sy], [a.sx + 6, a.sy - 30], 900); const b = await item(p, '🌼');
    R.ok(Math.abs(await pan(p)) < 12 && Math.abs(b.x - a.x) < 4, `a small move at the edge: the world stays (camera ${await pan(p)}, thing ${a.x.toFixed(0)} → ${b.x.toFixed(0)} %)`);
    const c = await item(p, '🌵'); await p.mouse.move(c.sx, c.sy); await p.mouse.down(); for (let i = 1; i <= 10; i++) { await p.mouse.move(c.sx + ((380 - c.sx) * i) / 10, c.sy); await sleep(16); } await sleep(1300);
    const held = await item(p, '🌵'), turned = await pan(p); await p.mouse.up();
    R.ok(turned < -60, `carried to the edge the world turns (${turned})`); R.ok(Math.abs(held.sx - 380) < 26, `and the thing stays under the finger (${held.sx.toFixed(0)})`);
    await sleep(800); R.ok(Math.abs(await pan(p) - turned) < 40, 'and nothing runs on after she lets go'); R.ok(!errors.length, 'edge: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  // a holiday: one thing moved, the others stand; it is so after dusk, a reload and in the second place
  async holiday() {
    const { page: p, ctx, errors } = await open('delete S.layout;', { holidays: true, when: '2026-12-20T13:00:00', level: 60 });
    const a = await things(p); R.ok(Object.keys(a).length > 2, `there are holiday things (${Object.keys(a).length})`);
    await edit(p); R.ok(!same(a, await things(p)).length, 'nothing moves when Decorate opens');
    const it = await item(p, 'bowl') || await item(p, 'ball'); await drag(p, [it.sx, it.sy], [200, it.sy - 60]); R.ok(!same(a, await things(p)).length, 'nor while she moves a thing');
    await finish(p); const b = await things(p); R.ok(same(a, b).length <= 1, `after it no more than what she covered moves (${same(a, b)})`);
    await p.reload(); await sleep(1800); await closeModals(p); const c = await things(p); R.ok(!same(b, c).length, `the same after a reload (${same(b, c)})`);
    await p.evaluate(() => { window.game.goLoc(1); }); await sleep(1200); const d = await things(p); await p.evaluate(() => { window.game.goLoc(-1); }); await sleep(1200); R.ok(!same(b, await things(p)).length, 'the same after a walk to the next place and back');
    await p.evaluate(() => { window.game.goLoc(1); }); await sleep(1200); R.ok(!same(d, await things(p)).length, 'and there too'); if (P) await shot(p, 'things-holiday');
    await p.evaluate(() => { window.game.goLoc(-1); }); await ctx.clock.setFixedTime?.(new Date('2026-12-20T13:00:01')).catch(() => {});
    R.ok(!errors.length, 'holiday: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  // the camera she has turned stays while she decorates, and comes back when she has finished
  async camera() {
    const { page: p, errors } = await open('S.layout.garden=[{k:"emoji",id:"🌼",x:110,y:80,s:1,f:0}];'); await drag(p, [350, 520], [170, 520]); const a = await pan(p); R.ok(a < -90, `a finger across the picture turns it (${a})`);
    await sleep(3000); await edit(p); await sleep(5000); const b = await pan(p); R.ok(Math.abs(a - b) < 14, `Decorate keeps it (${a} → ${b})`);
    const c = await item(p, '🌼'); await drag(p, [c.sx, c.sy], [c.sx - 60, c.sy]); await finish(p); R.ok(Math.abs(await pan(p) - a) < 14, 'after ✓ she sees what she has done'); await sleep(7500); R.ok(Math.abs(await pan(p)) < 14, 'then it comes back to Lucky');
    R.ok(!errors.length, 'camera: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  // with the camera turned Lucky (and what flies between them) goes to the thing she sees
  async lucky() {
    const { page: p, errors } = await open('S.layout.garden=[{k:"decor",id:"bowl",x:121,y:88,s:1,f:0},{k:"decor",id:"hutch",x:-20,y:70,s:1,f:0}];');
    for (const [id, to] of [['bowl', -1], ['hutch', 1]]) {
      await drag(p, to < 0 ? [330, 520] : [60, 520], to < 0 ? [60, 520] : [330, 520]); await sleep(400); const t = await item(p, id); await p.touchscreen.tap(t.sx, t.sy); let near = 1e3, seen = false;
      for (let i = 0; i < 14; i++) { await sleep(200); const l = await p.evaluate(() => { const r = document.querySelector('.lucky').getBoundingClientRect(); return r.left + r.width / 2; }), n = await item(p, id); near = Math.min(near, Math.abs(l - n.sx)); if (l > 60 && l < 333) seen = true; }
      R.ok(seen && near < 150, `${id}: he comes to it where she looks (${near.toFixed(0)} px)`); if (P) await shot(p, 'things-lucky-' + id);
      await idle(p); await sleep(3500);
      R.ok(Math.abs(await pan(p)) < 20, 'and the camera comes home with him');
    }
    await drag(p, [330, 520], [80, 520]); await sleep(300); await p.touchscreen.tap(250, 650); await sleep(1500); const x = await p.evaluate(() => { const r = document.querySelector('.lucky').getBoundingClientRect(); return r.left + r.width / 2; });
    R.ok(Math.abs(x - 250) < 60, `called to the ground there, he comes there (${x.toFixed(0)} for 250)`);
    R.ok(!errors.length, 'lucky: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  async bed() {
    const { page: p, errors } = await open('S.nest=["hay","blanket","bear"]; S.layout.garden=[{k:"emoji",id:"🌼",x:-14,y:80,s:1,f:0}];'); await drag(p, [60, 560], [330, 560]); await edit(p);
    R.ok(await p.evaluate(() => !!document.querySelector('.own-bed')), 'his bed stands there'); const a = await item(p, '🌼'); await drag(p, [a.sx, a.sy], [a.sx + 90, a.sy - 20]); const b = await item(p, '🌼'); R.ok(b.x - a.x > 15, `a sticker on it can be taken (${a.x.toFixed(0)} → ${b.x.toFixed(0)})`);
    R.ok(!errors.length, 'bed: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  // a real finger (Chrome's touch events): it turns the world, a second one does nothing
  async fingers() {
    if (WK) return;
    const { page: p, ctx, errors } = await open('S.layout.garden=[{k:"emoji",id:"🌼",x:60,y:88,s:1,f:0}];'), c = await ctx.newCDPSession(p), t = (type, ...pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    await t('touchStart', [320, 560]); for (let i = 1; i <= 10; i++) { await t('touchMove', [320 - i * 18, 560]); await sleep(16); } await t('touchEnd'); await sleep(200); const a = await pan(p); R.ok(a < -120, `one finger turns the camera all the way (${a})`);
    await p.evaluate(() => window.game.pan(1000)); await p.evaluate(() => window.game.pan(-180)); await sleep(300); const a2 = await pan(p);
    await t('touchStart', [100, 560]); await t('touchMove', [120, 560]); await t('touchMove', [140, 560]); const b = await pan(p); await t('touchStart', [140, 560], [320, 600]); await t('touchMove', [142, 560], [322, 600]); await sleep(60); const d = await pan(p); await t('touchEnd');
    R.ok(Math.abs(d - b) < 25, `a second finger doesn't make it jump (${a2} → ${b} → ${d})`);
    await sleep(300); await edit(p); await p.evaluate(() => { window.game.pan(1000); window.game.pan(-180); }); await sleep(300); const q = await item(p, '🌼'), e = await pan(p); await t('touchStart', [q.sx, q.sy]); await t('touchMove', [q.sx + 10, q.sy]); await t('touchMove', [q.sx + 20, q.sy]); await t('touchStart', [q.sx + 20, q.sy], [330, 200]); for (let i = 1; i < 6; i++) await t('touchMove', [q.sx + 20, q.sy], [330 - i * 20, 200]); await sleep(60);
    R.ok(Math.abs(await pan(p) - e) < 12, 'while she holds a thing another finger doesn\'t turn the world'); await t('touchEnd');
    R.ok(!errors.length, 'fingers: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  // a thing that stands far off is found: from the tray and from the Collection
  async tray() {
    const { page: p, errors } = await open('S.layout.garden=[{k:"decor",id:"swing",x:125,y:69,s:1,f:0},{k:"decor",id:"castle",x:-25,y:63,s:1,f:0}];', { level: 60 }); await edit(p);
    await tap(p, '.tray-cat[data-c="home"]'); await sleep(300); await p.evaluate(() => document.querySelector('.tray-it[data-id="swing"]').click()); await sleep(1500);
    let a = await item(p, 'swing'); R.ok(a.sx > 40 && a.sx < 353 && await p.evaluate(() => !!document.querySelector('.dec-swing.sel')), `chosen in the tray it is shown (${a.sx.toFixed(0)} px)`); if (P) await shot(p, 'things-tray');
    await finish(p); await sleep(7000); await idle(p); await tap(p, '.act[data-id="collection"]'); await sleep(500);
    const on = await p.evaluate(() => { document.querySelector('.tab[data-t="decor"]')?.click(); const b = document.querySelector('.tile[data-d="castle"]'); b?.click(); return !!b; }); await sleep(2000); a = await item(p, 'castle');
    R.ok(on && a.sx > 40 && a.sx < 353 && await p.evaluate(() => !!document.querySelector('.dec-castle.sel')), `chosen in the Collection too (${a?.sx?.toFixed(0)} px)`);
    R.ok(!errors.length, 'tray: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  // a save from the first versions: the pile goes apart; what she moved herself stays
  async piles() {
    const { page: p, errors } = await open('S.wide={garden:1}; delete S.tidy; S.layout.garden=[["hutch",17,66.7],["igloo",18,68.4],["castle",20,61.6],["tent",82,65],["snowman",88,73],["rocket",86,58],["bowl",60,90]].map(([id,x,y])=>({k:"decor",id,x,y,s:1,f:0})).concat({k:"emoji",id:"🌼",x:146,y:80,s:1,f:0});');
    const l = await p.evaluate(() => window.game.S().layout.garden), at = Object.fromEntries(l.map((i) => [i.id, i.x])); const big = ['hutch', 'igloo', 'castle', 'tent', 'snowman', 'rocket'];
    R.ok(big.every((a) => big.every((b) => a === b || Math.abs(at[a] - at[b]) > 6 || Math.abs(l.find((i) => i.id === a).y - l.find((i) => i.id === b).y) > 8)), 'the old pile has gone apart ' + big.map((b) => `${b} ${at[b]}`)); R.ok(at.bowl === 60, 'what she moved stands'); R.ok(at['🌼'] <= 137, 'what was out of the camera\'s reach is back');
    R.ok(!errors.length, 'piles: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  async order() {
    const { page: p, errors } = await open('S.layout.garden=[{k:"decor",id:"castle",x:50,y:60,s:1,f:0},{k:"emoji",id:"🌼",x:46,y:62,s:1,f:0},{k:"decor",id:"tent",x:112,y:80,s:1,f:0}];'); await edit(p); const ids = () => p.evaluate(() => window.game.S().layout.garden.map((i) => i.id).join());
    const a = await ids(), c = await item(p, 'castle'); await p.mouse.click(c.sx + 40, c.sy - 30); await sleep(200); R.ok(await ids() === a && await p.evaluate(() => !!document.querySelector('.dec-castle.sel')), 'a tap chooses it and changes nothing');
    await drag(p, [c.sx + 40, c.sy - 30], [c.sx + 48, c.sy - 10]); const b = (await ids()).split(','); R.ok(b.indexOf('🌼') > b.indexOf('castle'), `a flower on the castle stays on it (${b})`); R.ok(await p.evaluate(() => !!document.querySelector('.dec-castle.sel')), 'and it is still the chosen one');
    R.ok(!errors.length, 'order: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  // a new decoration: when the window closes the camera shows where it stands
  async fresh() {
    const { page: p, errors } = await open('S.level=29; S.hearts=0; S.layout.garden=[];'); const lv = await p.evaluate(async () => { const { DECOR } = await import('./js/content.js'); return DECOR?.find((d) => d.id === 'swing')?.level || 0; });
    await p.evaluate((lv) => { window.game.S().level = lv; window.game.level(lv); }, lv); await sleep(900); for (let i = 0; i < 10 && await p.evaluate(() => !!document.querySelector('.modal.show')); i++) { await p.evaluate(() => (document.querySelector('.modal.show .rv-gift.open') ? null : document.querySelector('.modal.show .rv-gift'))?.click()); await sleep(700); await p.evaluate(() => (document.querySelector('.rv-later') || document.querySelector('.rv-ok') || document.querySelector('.modal.show .btn'))?.click()); await sleep(300); }
    let best = 0, name = ''; for (let i = 0; i < 24; i++) { await sleep(150); const x = await pan(p); if (Math.abs(x) > Math.abs(best)) best = x; } name = await p.evaluate(() => window.game.S().layout.garden.map((i) => `${i.id} ${i.x}`).join()); if (P) await shot(p, 'things-fresh');
    R.ok(name && Math.abs(best) > 60, `the camera turns to it (${best}; ${name})`); await sleep(6000); R.ok(Math.abs(await pan(p)) < 14, 'and comes back');
    R.ok(!errors.length, 'fresh: no errors ' + errors.slice(0, 2)); await p.context().close();
  },
  // every decoration the game places can be seen
  async reach() {
    for (const device of ['i15app', 'se', 'max']) {
      const { page: p, errors } = await open('delete S.layout; S.wide={}; S.nest=["hay","blanket","bear"];', { level: 60, device }), seen = {}; for (const d of [1000, -330, -2000]) { await p.evaluate((d) => window.game.pan(d), d); await sleep(350); if (P && device === 'i15app') await shot(p, 'things-reach' + d); Object.entries(await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.pl-decor')].map((e) => { const r = e.getBoundingClientRect(); return [[...e.classList].find((c) => c.startsWith('dec-')), Math.max(0, Math.min(innerWidth, r.right) - Math.max(0, r.left)) / r.width]; })))).forEach(([k, v]) => { seen[k] = Math.max(seen[k] || 0, v); }); }
      const low = Object.entries(seen).filter(([, v]) => v < 0.55); R.ok(Object.keys(seen).length >= 17 && !low.length, `${device}: all ${Object.keys(seen).length} decorations can be seen ${low.map(([k, v]) => k + ' ' + v.toFixed(2))}`); R.ok(!errors.length, 'reach: no errors ' + errors.slice(0, 2)); await p.context().close();
    }
  },
};
const want = process.argv.slice(2);
await few(want.length ? want : Object.keys(DO), async (k) => { try { await DO[k](); } catch (e) { R.ok(false, `${k}: ${e.message.split('\n')[0]}`); } });
await R.end();
