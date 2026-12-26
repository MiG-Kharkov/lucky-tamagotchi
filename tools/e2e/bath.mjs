// The bath with its three tools taken in any order: what is on him stays on him, there is one tool in her hand and it is
// the one marked in the bar, whatever is left beckons, and it always comes to a clean, dry bunny. ◀ and other care in the
// middle of it, two fingers, a finger that never lifts, a child who only looks.
//   node tools/e2e/bath.mjs [order same back over fingers hold brush look dry]
import { phone, setup, idle, sleep, tap, shot, few, now, report } from './lib.mjs';

const R = report('bath'), P = process.env.PICS;
const open = async (o = {}) => { const x = await phone(o), p = x.page; await setup(p, { level: 40, js: 'S.settings.holidays=false; S.today.wishSaid=true; S.nest=["hay","flower","bear"]; S.pet.clean=40;' }); await idle(p); await p.evaluate(() => window.game.mind.wait(900e3)); return x; };
const act = (p, id) => tap(p, `#actions .act[data-id="${id}"]`), mode = async (p) => (await now(p)).mode;
const until = async (f, ms = 8e3) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await sleep(80); } return false; };
const none = async (x, k) => { R.ok(!x.errors.length, `${k}: no errors ${x.errors.slice(0, 2)}`); await x.ctx.close(); };
const ev = (p, t, x, y, id = 1) => p.evaluate(([t, x, y, id]) => (document.elementFromPoint(x, y) || document.body).dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1 })), [t, x, y, id]);
const st = (p) => p.evaluate(() => {
  const n = (s) => document.querySelectorAll(s).length, a = [...document.querySelectorAll('.bath-act')], by = (c) => a.filter((b) => b.classList.contains(c)).map((b) => b.dataset.id).join('+'), t = document.querySelector('.care-tool:not(.away)');
  return { m: window.game.now().mode, held: by('held'), next: by('point'), ok: by('ok'), foam: n('.l-care-front:not(.away) .cr-one:not(.gone)'), mud: n('.cr-mud'), wet: n('.cr-wet'), tools: n('.care-tool:not(.away)'), tool: !t ? '' : t.querySelector('.dryer') ? 'dryer' : t.querySelector('.shower') ? 'shower' : 'sponge', cls: document.querySelector('#lucky').className, tub: !!document.querySelector('.l-care-front:not(.away) .cr-foam'), steps: n('.care-steps'), hands: n('.how-hand') };
});
// all over him, with a finger; the box is read anew, he moves
const at = async (p, fx, fy) => { const r = await p.evaluate(() => { const q = document.querySelector('#lucky').getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; }); return [r[0] + r[2] * fx, r[1] + r[3] * fy]; };
let turn = 0; const way = () => { const i = turn++; return [0.5 + 0.42 * Math.sin(i * 0.9), 0.1 + 0.82 * Math.abs(((i / 13) % 2) - 1)]; };
async function rub(p, done, max = 260, lift = 40) {
  let down = false; for (let i = 0; i < max; i++) { if (i % 4 === 0 && await done()) break; const q = await at(p, ...way()); await ev(p, down ? 'pointermove' : 'pointerdown', ...q); down = true; await sleep(48); if (lift && i % lift === lift - 1) { await ev(p, 'pointerup', ...q); down = false; await sleep(150); } }
  if (down) await ev(p, 'pointerup', 5, 5); return done();
}
const start = async (p) => { if (!await p.evaluate(() => !!document.querySelector('#actions .act[data-id="wash"]'))) { await act(p, 'care'); await sleep(500); } await act(p, 'wash'); await until(async () => (await st(p)).tool === 'sponge'); await sleep(200); };
const to = async (p, id) => { await rub(p, async () => { const s = await st(p); return s.held === id || s.m !== 'wash'; }, 420); await sleep(300); };
const clean = (s) => !s.foam && !s.mud && !s.wet && !s.tools && !s.tub && !s.hands && !s.steps && !/in-tub|no-tub|wetfur|wind/.test(s.cls);

const DO = {
  // every order: a little with each, then whatever beckons, to the end
  async order() {
    await few(['sponge shower dryer', 'sponge dryer shower', 'shower sponge dryer', 'shower dryer sponge', 'dryer sponge shower', 'dryer shower sponge'], async (o) => {
      const x = await open(), p = x.page; await start(p); const bad = [];
      for (const id of o.split(' ')) { await act(p, id); await sleep(120); const s = await st(p); if (s.held !== id || s.tool !== id || s.tools !== 1 || s.steps || s.hands > 1 || /no-tub/.test(s.cls) !== (id === 'dryer')) bad.push(id + JSON.stringify(s)); await rub(p, () => false, 14); if (P) await shot(p, `bath-${o.replace(/ /g, '-')}-${id}`); }
      const t = Date.now(); let same = 0; for (let i = 0; i < 30 && await mode(p) === 'wash'; i++) { const s = await st(p); if (s.next) await act(p, s.next); else same++; await rub(p, async () => { const q = await st(p); return q.m !== 'wash' || !!q.next; }, 90); }
      const over = await mode(p) === 'main', c = await p.evaluate(() => window.game.S().pet.clean); await sleep(400); const fluff = /fluffball/.test((await st(p)).cls); const left = await until(async () => clean(await st(p)), 4000);
      R.ok(!bad.length && over && c > 95 && fluff && left, `order: ${o}: clean, dry and a ball of fluff in ${((Date.now() - t) / 1000).toFixed(0)} s ${bad.join(' ')} ${over && c > 95 && fluff && left ? '' : JSON.stringify([over, c, fluff, await st(p)])}`); await none(x, o);
    }, 3);
  },
  // the tool she holds tapped again and again: nothing is lost, nothing doubles
  async same() {
    const x = await open(), p = x.page; await start(p); await rub(p, async () => (await st(p)).foam > 4); const a = await st(p); for (let i = 0; i < 3; i++) { await act(p, 'sponge'); await sleep(200); } let b = await st(p);
    R.ok(b.foam === a.foam && b.mud === a.mud && b.tools === 1 && b.held === 'sponge' && b.hands === 1, `same: the sponge again: ${a.foam}→${b.foam} foam, one tool, one hand`); await to(p, 'dryer'); await rub(p, async () => (await st(p)).wet < 5, 80); const w = (await st(p)).wet; await act(p, 'dryer'); await sleep(200); b = await st(p); R.ok(b.wet === w && b.tools === 1, `same: the hairdryer again: ${w}→${b.wet} wet spots`); await none(x, 'same');
  },
  // ◀ at every stage: the row of his care is back at once, and soon nothing is left of the bath
  async back() {
    await few(['sponge', 'foam', 'shower', 'dryer'], async (k) => {
      const x = await open(), p = x.page; await start(p); if (k === 'foam') await rub(p, async () => (await st(p)).foam > 6); if (k === 'shower' || k === 'dryer') { await to(p, k); await rub(p, () => false, 8); }
      await act(p, 'back'); await sleep(150); const bar = await p.evaluate(() => [...document.querySelectorAll('#actions .act')].map((b) => b.dataset.id).join()); const left = await until(async () => clean(await st(p)), 2600); R.ok(await mode(p) === 'main' && /wash.*brush.*nest/.test(bar) && left, `back: from ${k} (${left ? 'all gone' : JSON.stringify(await st(p))})`); await none(x, `back ${k}`);
    }, 2);
  },
  // straight on to something else, with the tub still leaving
  async over() {
    const x = await open(), p = x.page; for (const [k, m] of [['brush', 'brush'], ['nest', 'nest'], ['wash', 'wash']]) { await start(p); await rub(p, async () => (await st(p)).foam > 6); await act(p, 'back'); await sleep(350); await act(p, k); await sleep(m === 'wash' ? 350 : 750); const s = await st(p); R.ok(s.m === m && !s.foam && (m === 'wash' || (!s.tub && !s.mud)) && !/no-tub/.test(s.cls), `over: ${k} right after ◀: nothing of the bath over it ${JSON.stringify(s)}`); await act(p, 'back'); await sleep(m === 'wash' ? 1500 : 900); if (await mode(p) !== 'main') { await act(p, 'back'); await sleep(900); } }
    await none(x, 'over');
  },
  // a second finger on the glass doesn't pull the tool over, and lifting it doesn't take the tool away
  async fingers() {
    const x = await open(), p = x.page; await start(p); const a = await at(p, 0.3, 0.6), b = await at(p, 0.72, 0.7), pos = () => p.evaluate(() => document.querySelector('.care-tool:not(.away)').style.translate); await ev(p, 'pointerdown', ...a, 1); await sleep(60); await ev(p, 'pointermove', a[0] + 2, a[1], 1); const t0 = await pos(); await sleep(60); await ev(p, 'pointerdown', ...b, 2); await sleep(60); await ev(p, 'pointermove', b[0], b[1] + 3, 2); R.ok(await pos() === t0, 'fingers: the second one doesn\'t pull the sponge over'); await ev(p, 'pointerup', ...b, 2); await sleep(60); await ev(p, 'pointermove', a[0] + 12, a[1] + 9, 1); R.ok(await pos() !== t0, 'fingers: and the first one still rubs after it'); await ev(p, 'pointerup', ...a, 1); const t1 = await pos(); await sleep(60); await ev(p, 'pointermove', ...b, 1); R.ok(await pos() === t1, 'fingers: a finger that isn\'t down moves nothing'); await none(x, 'fingers');
  },
  // she never lifts her finger from the first rub to the ball of fluff
  async hold() { const x = await open(), p = x.page; await start(p); const ok = await rub(p, async () => await mode(p) === 'main', 700, 0); R.ok(ok, 'hold: the whole bath with one long stroke'); await none(x, 'hold'); },
  // the same for the brush: Brush again keeps what she has brushed
  async brush() {
    const x = await open(), p = x.page; await act(p, 'care'); await sleep(500); await act(p, 'brush'); await sleep(1600); const on = () => p.evaluate(() => +(document.querySelector('.fluff-ball')?.style.getPropertyValue('--n') || 0));
    for (let k = 0; k < 2; k++) { for (let i = 0; i < 12; i++) { await ev(p, i ? 'pointermove' : 'pointerdown', ...await at(p, 0.35 + k * 0.05, 0.1 + i * 0.07)); await sleep(75); } await ev(p, 'pointerup', 5, 5); } const n = await on(); await act(p, 'brush'); await sleep(600); const s = await st(p); R.ok(n > 0.1 && s.m === 'brush' && await on() === n && s.tools === 1 && s.hands === 1, `brush: Brush again: the ball of fluff stays as big (${n.toFixed(2)}→${(await on()).toFixed(2)}), the hand shows how`); await none(x, 'brush');
  },
  // a child who only looks: two kind reminders, then it ends by itself
  async look() {
    const x = await open(), p = x.page; await start(p); const t = Date.now(); let said = 0, was = false; while (await mode(p) === 'wash' && Date.now() - t < 70e3) { const h = (await st(p)).hands > 0; if (h && !was) said++; was = h; await sleep(200); } const s = (Date.now() - t) / 1000; R.ok(s > 35 && s < 60 && said >= 3, `look: it waits ${s.toFixed(0)} s, and the hand comes ${said} times and goes again`); R.ok(await until(async () => clean(await st(p)), 3000), 'look: and leaves nothing behind'); await none(x, 'look');
  },
  // the hairdryer on a dry bunny: he says so, and his ears fly all the same
  async dry() {
    const x = await open(), p = x.page; await start(p); await act(p, 'dryer'); await sleep(700); R.ok(/still dry/i.test(await p.evaluate(() => document.querySelector('#bubble:not([hidden])')?.textContent || '')), 'dry: "But I\'m still dry!"'); const a = await at(p, 0.95, 0.4); await ev(p, 'pointerdown', ...a); await sleep(60); await ev(p, 'pointermove', a[0] - 2, a[1] + 3); const s = await st(p); R.ok(/wind-/.test(s.cls) && s.mud > 0 && s.next === 'sponge', `dry: his ears fly, the mud stays, the sponge beckons (${s.next})`); await ev(p, 'pointerup', ...a); await none(x, 'dry');
  },
};
const want = process.argv.slice(2);
for (const k of want.length ? want : Object.keys(DO)) { try { await DO[k](); } catch (e) { R.ok(false, `${k}: ${e.message.split('\n')[0]}`); } }
await R.end();
