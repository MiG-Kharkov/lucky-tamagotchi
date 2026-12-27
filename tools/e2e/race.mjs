// Tali's race in a browser: held he sprints and his breath goes, let go he gets it back; quite out of breath he only
// recovers when he is let; a finger that never lifts comes in last; a clever one gets to the end card with its stars;
// leaving in the middle, another app in the middle, and small phones.
//   node race.mjs [play play3 breath shows hold small]   PICS=1 pictures, BROWSER=webkit
import { few, phone, setup, sleep, idle, shot, tapAt, report } from './lib.mjs';
const R = report('race'), PICS = process.env.PICS;
const G = (p, fn, arg) => p.evaluate(fn, arg);
const wait = async (p, fn, ms = 30000, arg) => { try { await p.waitForFunction(fn, arg, { timeout: ms, polling: 60 }); return true; } catch { return false; } };
async function start({ step = 1, turbo = 1, size, device, js = '' } = {}) {
  const { page: p, errors, ctx } = await phone({ device: device || 'i15app', scale: 1 }); if (size) await p.setViewportSize({ width: size[0], height: size[1] });
  await setup(p, { level: 36, js: `S.locSeen=['garden']; S.badgesSeeded=true; S.badges=[]; S.dog.met=true; (S.games ||= { level: {}, best: {} }).tg = { race: { step: ${step}, weak: 0 } };` + js }); await idle(p, 6);
  await G(p, () => { window.game.mind.wait(600e3); window.game.dog(); }); await sleep(1500);
  const before = await G(p, () => window.game.S().hearts);
  await G(p, () => { window.game.tali.wait(600e3); window.game.together('race'); });
  await wait(p, () => window.game.tg?.L?.v > 0, 15000); await G(p, (t) => { window.game.tg.turbo = t; }, turbo);
  return { p, errors, ctx, before };
}
const finger = (p, down) => G(p, (d) => document.querySelector('.tg-race canvas')?.dispatchEvent(new PointerEvent(d ? 'pointerdown' : 'pointerup', { bubbles: true, clientX: innerWidth * 0.7, clientY: innerHeight * 0.62 })), down);
// how she runs: rests in the mud and against the wind, sprints with the wind behind her and at the end
const bot = (p) => G(p, () => { let down = false; const set = (v) => { if (v !== down) { down = v; document.querySelector('.tg-race canvas')?.dispatchEvent(new PointerEvent(v ? 'pointerdown' : 'pointerup', { bubbles: true, clientX: innerWidth * 0.7, clientY: innerHeight * 0.62 })); } };
  (function f() { if (!document.querySelector('.tg-race')) return; const { L, R, zoneAt, len } = window.game.tg, z = zoneAt(L.d); if (!R.first) set(L.out > 0 ? false : len - L.d < L.b * 900 ? true : z === 'mud' || z === 'head' ? false : z === 'tail' ? (down ? L.b > 0.12 : L.b > 0.35) : down ? L.b > 0.35 : L.b > 0.85); requestAnimationFrame(f); }()); });
const card = (p) => G(p, () => { const e = document.querySelector('.tg-end'); return e && { stars: e.querySelectorAll('.g-stars .on').length, hearts: window.game.S().hearts }; });
const RUN = {
  async play(steps = [1]) {
    for (const step of steps) {
      const { p, errors, ctx, before } = await start({ step, turbo: 5 }); await bot(p);
      if (PICS) { await wait(p, () => window.game.tg.zoneAt(window.game.tg.L.d) === 'tail'); await shot(p, 'race-tail'); }
      R.ok(await wait(p, () => window.game.tg.R.first, 25000), `play: step ${step}: somebody gets to the ribbon`);
      const s = await G(p, () => { const { R: q, L } = window.game.tg; return { t: +q.t.toFixed(1), first: q.first, gap: Math.round(q.gap), outs: L.outs, zones: q.zones.length }; });
      R.ok(s.t > 20 && s.t < 36, `play: step ${step}: a race of ${s.t} s ${JSON.stringify(s)}`);
      R.ok(Math.abs(s.gap) < 900, `play: step ${step}: they come in near each other`);
      R.ok(await wait(p, () => document.querySelector('.tg-end'), 14000), `play: step ${step}: the end card comes`); await sleep(500); const c = await card(p); if (PICS) await shot(p, `race-card-${step}`);
      R.ok(c?.stars >= 2 && c.hearts === before + 2 + c.stars, `play: step ${step}: stars and hearts ${JSON.stringify([before, c])}`);
      R.ok(!errors.length, `play: no errors ${errors.slice(0, 2)}`); await ctx.close();
    }
  },
  play3: () => RUN.play([3]),
  async breath() { // …then another app in the middle, and home in the middle
    const { p, errors, ctx, before } = await start(), L = () => G(p, () => { const q = window.game.tg; return { b: q.L.b, v: q.L.v, out: q.L.out, hold: q.hold, hint: q.hint }; });
    R.ok(await wait(p, () => window.game.tg.hint === 'hold', 6000), 'breath: she does nothing: the hand shows her to hold');
    await finger(p, true); await sleep(1500); const a = await L(); R.ok(a.hold && a.b < 0.85 && a.v > 290, `breath: held: he sprints and it goes ${JSON.stringify(a)}`);
    R.ok(await wait(p, () => window.game.tg.hint === 'lift', 9000), 'breath: little is left: the hand shows her to let go');
    await finger(p, false); const b = await L(); await sleep(1500); const c = await L(); R.ok(!c.hold && c.b > b.b + 0.2 && c.v < 300, `breath: let go: it comes back ${JSON.stringify([b.b, c.b])}`);
    await finger(p, true); await wait(p, () => window.game.tg.L.out > 0, 15000); await sleep(900); const d = await L(); R.ok(d.out > 0 && d.b < 0.05 && d.v < 200, `breath: quite out of it and still held: he crawls ${JSON.stringify(d)}`); if (PICS) await shot(p, 'race-puff');
    await finger(p, false); R.ok(await wait(p, () => window.game.tg.L.out <= 0, 9000), 'breath: let go, he gets over it');
    const easy = () => wait(p, () => window.game.tg.L.b > 0.8 && !/mud|head/.test(window.game.tg.L.kind), 15000);
    await easy(); await finger(p, true); await sleep(500);
    const hide = (v) => G(p, (h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await hide(true); await sleep(150); R.ok(!await G(p, () => window.game.tg.hold), 'leave: another app: the finger is let go');
    await hide(false); await easy(); const e = await G(p, () => window.game.tg.L.b); await finger(p, true); await sleep(900); const f = await G(p, () => [window.game.tg.L.b, window.game.tg.hold]);
    R.ok(f[1] && f[0] < e, `leave: back again, she runs on ${JSON.stringify([e, f])}`);
    const x = await G(p, () => { const r = document.querySelector('.tg-x').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await tapAt(p, x); await sleep(1400);
    const s = await G(p, () => ({ layer: document.querySelectorAll('.tg-layer, .tg-race').length, card: !!document.querySelector('.tg-end'), hearts: window.game.S().hearts, bar: getComputedStyle(document.querySelector('#actions')).visibility }));
    R.ok(!s.layer && !s.card && s.hearts === before && s.bar === 'visible', `leave: in the middle: she is home again ${JSON.stringify(s)}`);
    R.ok(!errors.length, `leave: no errors ${errors.slice(0, 2)}`); await ctx.close();
  },
  // she knows how to run: no hand at the start. Holding in the mud it says once "let go", and in the next race, walking with the
  // wind behind her, "hold"; then never again
  async shows() {
    const { p, errors, ctx } = await start({ js: "(S.howSeen ||= []).push('tg_race:did');" }), seen = () => G(p, () => window.game.S().howSeen.filter((k) => k.startsWith('tg_race')).join()), race = async (how) => {
      await G(p, (kind) => { window.hints = []; let was = '', t = 0; (function f() { const g = window.game.tg; if (!g?.L || !document.querySelector('.tg-race')) return; if (g.hint !== was) { if (was) window.hints.push([was, g.L.kind, Math.round((g.R.t - t) * 10) / 10]); was = g.hint; t = g.R.t; } const z = g.zoneAt(g.L.d), v = kind === 'mud' ? z === 'mud' || z === 'head' : z !== 'tail' && g.L.b > 0.9; if (g.R.first) return; if (v !== g.hold) document.querySelector('.tg-race canvas').dispatchEvent(new PointerEvent(v ? 'pointerdown' : 'pointerup', { bubbles: true, clientX: 200, clientY: 500 })); requestAnimationFrame(f); }()); }, how);
      await wait(p, () => window.game.tg.R.first, 60000); return G(p, () => window.hints);
    }, more = async () => { await wait(p, () => document.querySelector('.tg-end .g-again:not(:disabled)'), 15000); await G(p, () => document.querySelector('.tg-end .g-again').click()); await sleep(300); await wait(p, () => window.game.tg?.L?.v > 0 && !window.game.tg.R.first, 15000); await G(p, () => { window.game.tg.turbo = 2; }); };
    R.ok(await G(p, () => document.querySelector('.tg-how').classList.contains('pill')), 'shows: she knows it: a small sign at the top'); await G(p, () => { window.game.tg.turbo = 2; });
    const a = await race('mud'); R.ok(a.length === 1 && a[0][0] === 'lift' && /mud|head/.test(a[0][1]) && a[0][2] < 1.5, `shows: she sprints in the mud: once, let go ${JSON.stringify(a)}`);
    await more(); const b = await race('tail'); R.ok(b.length === 1 && b[0][0] === 'hold' && b[0][1] === 'tail', `shows: she walks with the wind: once, hold ${JSON.stringify(b)}`);
    const k = await seen(); R.ok(/rest/.test(k) && /tail/.test(k), `shows: both are kept for good (${k})`);
    await more(); const c = await race('mud'); R.ok(!c.filter((x) => x[2] < 2.9 && x[0] !== 'lift').length && c.length <= 1, `shows: never again; only when he is out of breath and still held ${JSON.stringify(c)}`);
    R.ok(!errors.length, `shows: no errors ${errors.slice(0, 2)}`); await ctx.close();
  },
  async hold() {
    const { p, errors, ctx, before } = await start({ turbo: 6 }); await finger(p, true);
    R.ok(await wait(p, () => window.game.tg.R.first === 'tali', 25000), 'hold: a finger that never lifts loses');
    R.ok(await G(p, () => window.game.tg.scene) === 'ride' && await wait(p, () => window.game.tg.T.load > 0, 5000), 'hold: far behind: Tali comes back for him and carries him over the line'); if (PICS) { await sleep(700); await shot(p, 'race-lost'); }
    await wait(p, () => document.querySelector('.tg-end'), 14000); const c = await card(p); R.ok(c?.stars === 1 && c.hearts === before + 3, `hold: one star, no scolding ${JSON.stringify(c)}`);
    R.ok(!errors.length, `hold: no errors ${errors.slice(0, 2)}`); await ctx.close();
  },
  async small() {
    for (const size of [[320, 568], [375, 667]]) {
      const { p, errors, ctx } = await start({ device: 'se', size, step: 2 }); await finger(p, true); await sleep(700);
      const s = await G(p, () => { const { seat: q } = window.game.tg, r = (e) => { const b = document.querySelector(e)?.getBoundingClientRect(); return b && [Math.round(b.top), Math.round(b.bottom), Math.round(b.left), Math.round(b.right)]; }; return { ...q, track: r('.tg-track'), how: r('.tg-how'), sign: q.gy - 240 * q.u, bubble: r('.bubble.show'), w: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight }; });
      R.ok(s.H <= s.ih && s.W <= s.iw && s.w <= s.iw && s.track[1] <= s.ih && s.track[2] >= 0 && s.track[3] <= s.iw && s.track[0] > s.gy + 10, `small: ${size.join('×')}: the lane and the map are on the screen ${JSON.stringify(s)}`);
      R.ok(s.sign > (s.bubble ? s.bubble[1] : s.how[1]) - 4, `small: ${size.join('×')}: the sign is under what they say`); R.ok(!s.bubble || s.how[1] < s.bubble[0] + 14, `small: ${size.join('×')}: the hint and the words don't cover each other`); if (PICS) await shot(p, `race-${size[0]}`);
      R.ok(!errors.length, `small: no errors ${errors.slice(0, 2)}`); await ctx.close();
    }
  },
};
const only = process.argv.slice(2);
await few(Object.keys(RUN).filter((k) => !only.length || only.includes(k)), (k) => RUN[k]().catch((e) => R.ok(false, `${k}: ${e.message.split('\n')[0]}`)), 2);
await R.end();
