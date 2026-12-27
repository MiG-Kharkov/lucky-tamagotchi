// The eight games Lucky plays with Tali, each played to the end the way a child would: with a finger, by what is seen.
// The same games without looking (hammering the button) may not bring the third star.
//   node together.mjs [fetch hide football tug dance dig race photo corner mash rush snap dance2 tug2 card known gold more closing tap leave]   PICS=1 pictures,
//   BROWSER=webkit, DEVICE=se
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
// a flick with an exact speed: dx, dy from the ball in ms, felt by the scene like a real finger
const fling = (p, dx, dy, ms) => p.evaluate(([X, Y, T]) => {
  const pad = document.querySelector('.tg-touch'), r = document.querySelector('.tg-ball').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const o = (type, k) => pad.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, clientX: x + X * k, clientY: y + Y * k }));
  const t0 = performance.now(); o('pointerdown', 0);
  for (let i = 1; i <= 8; i++) { while (performance.now() < t0 + (T * i) / 8); o('pointermove', i / 8); }
  o('pointerup', 1);
}, [dx, dy, ms]);
// a throw into the ring: the ball lies on the line the finger drew, as far as it was quick (a gliding ring goes on meanwhile)
const aim = (p, T = 150) => p.evaluate((ms) => { const { x, far, at } = window.game.tg.ring, b = document.querySelector('.tg-ball').getBoundingClientRect(), v = far < 0.966 ? (far - 0.35) / 0.56 : 1.1 + (far - 0.966) / 0.3, up = (far * 16 + 0.96) * innerHeight / 100, fly = 620 + far * 420; let t = ms, dx = 0; for (let i = 0; i < 4; i++) { dx = (at(t + fly) / 100) * innerWidth - (b.left + b.width / 2); t = 150 * Math.hypot(1, dx / up) / v; } return [(dx / up) * 150, -150, t, x, far]; }, T);
// all of Lucky is on the screen (his ears, not the empty edge of his box)
const whole = (p) => p.evaluate(() => { const r = [...document.querySelectorAll('#lucky .r-ear-l, #lucky .r-ear-r, #lucky .r-body')].map((e) => e.getBoundingClientRect()); return Math.min(...r.map((q) => q.left)) >= -2 && Math.max(...r.map((q) => q.right)) <= innerWidth + 2; });
const ready = (p) => until(p, () => !!document.querySelector('.tg-touch') && !!document.querySelector('.tg-ball'));
const tapPad = (p) => p.evaluate(() => { document.querySelector('.tg-btn')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); });
const BOT = {
  async fetch(p) {
    const seen = [];
    for (let i = 0; i < 5; i++) {
      if (!await ready(p)) return;
      await sleep(900);
      const q = await p.evaluate(() => { const c = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, r: r.right, z: r.width }; }, a = c('.tg-ring'), at = document.elementsFromPoint(a.x, a.y).map((e) => e.closest('.lucky, .dog') && 1); return { a, w: innerWidth, dog: c('.dog-body').x > innerWidth / 2 ? 1 : -1, lucky: c('#lucky').x > innerWidth / 2 ? 1 : -1, hid: at.includes(1), hand: !!document.querySelector('.tg-hand') }; });
      if (PICS) await shot(p, 'tg-fetch' + i);
      seen.push(`${q.dog > 0 ? 'right' : 'left'} ${Math.round(q.a.x / q.w * 100)}%`);
      R.ok(q.a.l >= 0 && q.a.r <= q.w && !q.hid && q.dog === -q.lucky, `fetch: the ring is in sight, Lucky and Tali on two sides (${seen.at(-1)})`);
      if (i < 2) R.ok(q.hand === !i && await has(p, '.tg-how.pill') === !!i, `fetch: ${i ? 'she has done it: no hand any more, and the card is folded' : 'the first time a hand shows it, and the card is open'}`);
      const [dx, dy, ms, , far] = await aim(p);
      if (i === 1) await fling(p, 0, -150, 110); else await fling(p, dx, dy, ms); // the second one straight up: past the ring
      await sleep(620 + far * 420 + 400); if (i !== 1) await until(p, () => !!document.querySelector('.tg-ring.hit'), null, 1500); if (PICS) await shot(p, 'tg-fetch' + i + 'b');
      R.ok(await has(p, '.tg-ring.hit') === (i !== 1), `fetch: ${i === 1 ? 'straight up goes past the ring' : 'aimed at the ring, it lands there'}`);
    }
  },
  async hide(p) {
    for (let i = 0; i < 3; i++) {
      if (!await until(p, () => !!document.querySelector('.tg-veil:not(.off)'))) return;
      if (!await until(p, () => !!document.querySelector('.dogHid, .dog-body.tgHid.tgPeep'))) return;
      if (!i) R.ok(await whole(p), 'hide: all of Lucky is on the screen');
      await sleep(350); if (PICS) await shot(p, 'tg-hide' + i);
      const at = (far) => p.evaluate((k) => { const d = document.querySelector('.dog').getBoundingClientRect(), x = d.left + d.width / 2, b = [...document.querySelectorAll('.tg-bush')].map((e) => { const r = e.getBoundingClientRect(); return [Math.abs(r.left + r.width / 2 - x), r.left + r.width / 2, r.top + r.height * 0.5]; }).sort((a, c) => a[0] - c[0])[k]; return { x: b[1], y: b[2] }; }, far);
      let q = await at(0);
      const w = p.viewportSize().width;
      if (i === 2) { // a wrong bush: for a second nothing answers
        const n = await at(1); if (n.x > 20 && n.x < w - 20) { await p.mouse.click(n.x, n.y); await sleep(120); const wait = await has(p, '.scene.tg-wait'); q = await at(0); if (q.x > 20 && q.x < w - 20) await p.mouse.click(q.x, q.y); await sleep(150); R.ok(wait && await has(p, '.dog-body.tgHid'), 'hide: after a wrong bush the search stops for a second'); await sleep(1100); }
      }
      for (let k = 0; k < 4 && (q.x < 30 || q.x > w - 30); k++) { const l = q.x < 30; await flick(p, w * (l ? 0.2 : 0.8), 300, w * (l ? 0.85 : 0.15), 300, 8); await sleep(250); q = await at(0); }
      if (PICS) await shot(p, 'tg-hide' + i + 'b');
      await p.mouse.click(q.x, q.y); await sleep(1500);
      if (!await has(p, '.dog-body:not(.tgHid)')) R.ok(false, 'hide: the bush did not answer');
    }
  },
  async football(p) {
    let n = 0;
    for (let i = 0; i < 5; i++) {
      if (!await ready(p)) return;
      await sleep(400);
      if (!i) R.ok(await has(p, '.tg-thing.tg-goal') && await p.evaluate(() => !document.querySelector('#scene').matches('.tg-goal')) && await whole(p), 'football: a goal, and all of Lucky');
      const k = await p.evaluate(async () => { const { keeper, mid } = window.game.tg; for (let j = 0; j < 80 && Math.abs(keeper() - mid) < 9; j++) await new Promise((r) => { setTimeout(r, 30); }); return keeper() - mid; });
      await fling(p, k > 0 ? -76 : 76, -150, 120);
      await sleep(430); if (PICS && i < 4) await shot(p, 'tg-football' + i);
      await sleep(700); n = await p.evaluate(() => window.game.tg.score.filter(Boolean).length);
    }
    R.ok(n >= 4, `football: ${n} goals of 5, shooting away from the goalie`);
  },
  // the corners are in reach of a natural flick, 45° goes wide
  async corner(p) {
    for (const dx of [-78, 78, 150, 78, -78]) {
      if (!await ready(p)) return;
      await sleep(400);
      await fling(p, dx, -150, 120); await sleep(1200);
    }
    const { score, land } = await p.evaluate(() => ({ score: window.game.tg.score, land: window.game.tg.land }));
    R.ok(land.length === 5 && land.every((x, i) => (i === 2 ? x > 32 && !score[i] : Math.abs(x) >= 23 && Math.abs(x) <= 27 && x > 0 === [0, 1, 0, 1, 0][i] > 0)), `football: 27° is a corner, 45° goes wide (${land.join(' ')}; the posts at ±28)`);
  },
  async tug(p) {
    let k = 0, all = true, plain = true;
    while (!await over(p) && k++ < 900) {
      const s = await p.evaluate(() => { const b = document.querySelector('.tg-tug'), g = window.game.tg; return b && g?.won && { now: g.now, lit: b.classList.contains('now'), plain: b.classList.contains('plain'), won: g.won.length, on: g.on, pant: !!document.querySelector('.dog-body.tgPant') }; });
      if (!s) { if (k > 60) break; await sleep(60); continue; }
      if (s.on) { if (s.won) plain &&= s.plain && !s.lit; else all &&= !s.plain && s.lit === s.pant; }
      if (s.now) { await tapPad(p); if (k > 8 && PICS && !p.a) { p.a = 1; await shot(p, 'tg-tug-now'); } await sleep(190); } else { if (!p.b && k > 30) { p.b = 1; if (PICS) await shot(p, 'tg-tug-wait'); R.ok(await whole(p), 'tug: all of Lucky is on the screen'); } await sleep(40); }
    }
    R.ok(all, 'tug: in her first bout the button and his breath say the same'); R.ok(plain, 'tug: once she has won one, the button is only a button');
    const won = await p.evaluate(() => window.game.tg.won); R.ok(won.filter(Boolean).length === 2, `tug: pulled in his breaths, won ${won.map(Number).join(' ')}`);
    await sleep(900); if (PICS) await shot(p, 'tg-tug-end');
  },
  async mash(p) { while (await has(p, '.tg-tug') || !await p.evaluate(() => !!window.game.tg?.won)) { await tapPad(p); await sleep(120); } const won = await p.evaluate(() => window.game.tg.won); R.ok(won.filter(Boolean).length < 2, `tug: hammering all the time does not win (${won.map(Number).join(' ')})`); },
  // the song goes on by itself: the bot taps the pads a little off the beat, like a good player (tools/e2e/dance.mjs has the rest)
  async dance(p, step = 1) {
    if (!await until(p, () => window.game.tg?.kind === 'dance')) return R.ok(false, 'dance: no song');
    R.ok(await p.evaluate((k) => Math.round(60 / window.game.tg.beat) === [90, 100, 115][k - 1], step), `dance: step ${step} has its own tempo`);
    await p.evaluate(() => {
      const T = window.game.tg, plan = T.notes.filter((n) => !n.demo).map((n) => ({ at: n.t + (Math.random() - 0.4) * 0.06, lane: n.lane }));
      (function f() { if (T.score.over) return; const t = T.pos(); for (const q of plan) if (!q.did && t >= q.at) { q.did = true; document.querySelectorAll('.tg-pad')[q.lane].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); } requestAnimationFrame(f); })();
    });
    if (PICS) { await until(p, () => window.game.tg.pos() > 14); await shot(p, 'tg-dance'); }
    await until(p, () => window.game.tg.score.over, null, 80000); // (the test browser's clock is slower than a real one)
    const q = await p.evaluate(() => window.game.tg.score); R.ok(q.perfect + q.good >= q.all - 2, `dance: ${q.perfect} perfect and ${q.good} good of ${q.all}${await p.evaluate(() => window.game.tg.notes.filter((n) => !n.done).map((n) => ' missed ' + n.t.toFixed(1)).join(''))}`);
    await sleep(900); if (PICS) await shot(p, 'tg-disco');
  },
  // she had three stars before there were steps: the second step, a quicker song
  dance2: (p) => BOT.dance(p, 2),
  // the second step: the button doesn't say when, Tali puffs when he is tired and winks when he bluffs
  async tug2(p) {
    let k = 0, tricks = 0, was = false, now = false, puffs = true;
    while (!await over(p) && k++ < 1500) {
      const s = await p.evaluate(() => { const b = document.querySelector('.tg-tug'), g = window.game.tg; return b && g?.won && { now: g.now, trick: g.trick, lit: b.classList.contains('now'), pant: !!document.querySelector('.dog-body.tgPant'), wink: !!document.querySelector('.dog-body.tgTilt') }; });
      if (!s) { await sleep(60); if (k > 60) break; continue; }
      if (s.lit) R.ok(false, 'tug2: the button gives it away');
      if (s.trick && !was) { tricks++; if (PICS && !p.a) { p.a = 1; await sleep(200); await shot(p, 'tg-tug2-trick'); } }
      if (s.now && !s.pant || s.trick && s.pant) puffs = false;
      was = s.trick;
      if (s.now) { if (PICS && !p.b) { p.b = 1; await sleep(120); await shot(p, 'tg-tug2-breath'); } await tapPad(p); await sleep(170); } else await sleep(40);
    }
    const won = await p.evaluate(() => window.game.tg.won);
    R.ok(puffs, 'tug2: he puffs in a real breath and not in a bluff'); R.ok(won.filter(Boolean).length === 2 && tricks > 0, `tug2: ${tricks} bluffs, pulled when he puffs, won ${won.map(Number).join(' ')}`);
  },
  async dig(p) {
    // how long the tail wagged at each heap
    await p.evaluate(() => { window.wag = []; let t = 0, i = -1; new MutationObserver(() => { const b = document.querySelector('.dog-body.tgWag'); if (b && !t) { const r = b.getBoundingClientRect(), x = r.left + r.width / 2; t = performance.now(); i = [...document.querySelectorAll('.tg-mound:not(.off)')].map((e, k) => { const q = e.getBoundingClientRect(); return [Math.abs(q.left + q.width / 2 - x), k]; }).sort((a, c) => a[0] - c[0])[0]?.[1]; } else if (!b && t) { window.wag.push([i, Math.round(performance.now() - t)]); t = 0; } }).observe(document.querySelector('#dog'), { subtree: true, attributes: true, attributeFilter: ['class'] }); });
    for (let i = 0; i < 3; i++) {
      if (!await until(p, () => !!document.querySelector('.tg-mound.ask'))) return;
      const w = (await p.evaluate(() => window.wag.splice(0))).sort((a, c) => c[1] - a[1]), k = w[0][0];
      R.ok(w.length === (i ? 2 : 1) && (!i || w[0][1] - w[1][1] > 250), `dig: round ${i + 1}, the tail wags at ${w.map(([a, ms]) => `${a + 1} (${ms} ms)`).join(' and ')}`);
      const b = await box(p, '.tg-mound:not(.off)', i === 2 ? (k + 1) % 3 : k); // the last one wrong on purpose
      if (PICS && i < 2) await shot(p, 'tg-dig' + i);
      for (let n = 0; n < 3; n++) { await p.mouse.click(b.x, b.y + 4); await sleep(230); }
      await sleep(700); if (PICS) await shot(p, 'tg-dig' + i + 'b');
      R.ok(await p.evaluate(() => !!document.querySelector('.tg-mound.open')), `dig: heap ${i + 1} is open`);
      await until(p, () => !document.querySelector('.tg-mound.open'));
    }
  },
  // she rests in the mud and against the wind, and sprints with the wind behind her and at the end (js/tg-race.js; more in race.mjs)
  async race(p) {
    await until(p, () => window.game.tg?.L.v > 0); await p.evaluate(() => { window.game.tg.turbo = 2; });
    await p.evaluate(() => { let down = false; const set = (v) => { if (v !== down) { down = v; document.querySelector('.tg-race')?.dispatchEvent(new PointerEvent(v ? 'pointerdown' : 'pointerup', { bubbles: true })); } };
      (function f() { if (!document.querySelector('.tg-race')) return; const { L, R, zoneAt, len } = window.game.tg, z = zoneAt(L.d); if (!R.first) set(L.out > 0 ? false : len - L.d < L.b * 900 ? true : z === 'mud' || z === 'head' ? false : z === 'tail' ? (down ? L.b > 0.12 : L.b > 0.35) : down ? L.b > 0.35 : L.b > 0.85); requestAnimationFrame(f); }()); });
    if (PICS) { await until(p, () => window.game.tg.zoneAt(window.game.tg.L.d) === 'mud'); await shot(p, 'tg-race'); await until(p, () => window.game.tg.zoneAt(window.game.tg.L.d) === 'tail'); await shot(p, 'tg-race-two'); }
    await until(p, () => window.game.tg?.R?.first, null, 40000);
    const s = await p.evaluate(() => { const { R, L } = window.game.tg; return { first: R.first, gap: Math.round(R.gap), t: Math.round(R.t), outs: L.outs }; });
    R.ok(s.first && s.gap > -260 && s.outs < 3, `race: she paces him, they come in close ${JSON.stringify(s)}`);
    await sleep(900); if (PICS) await shot(p, 'tg-race-end');
  },
  async rush(p) { await until(p, () => window.game.tg?.L.v > 0); await p.evaluate(() => { window.game.tg.turbo = 3; }); while (!await over(p)) { await p.evaluate(() => { const e = document.querySelector('.tg-race'); e?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); setTimeout(() => e?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })), 90); }); await sleep(180); } },
  async photo(p) {
    if (PICS) { await sleep(1500); await shot(p, 'tg-photo'); }
    const asked = new Set();
    for (let i = 0; i < 3; i++) { // the second one with a tap on the two of them, not on the button
      await until(p, () => window.game.tg?.ok?.(), null, 20000); asked.add(await p.evaluate(() => document.querySelector('.tg-how > span').textContent)); await sleep(250); const b = await box(p, '.tg-shot'); await p.mouse.click(b.x, i === 1 ? b.y - 170 : b.y); await sleep(700); if (PICS && !i) await shot(p, 'tg-photo-got'); await sleep(500); }
    R.ok(await p.evaluate(() => window.game.tg.shots.length === 3 && window.game.tg.shots.every((s) => s.ok)) && asked.size === 3, `photo: three wishes are caught (${[...asked].join(' / ')})`);
    await until(p, () => !!document.querySelector('.tg-card')); await sleep(600); if (PICS) await shot(p, 'tg-wall');
    const b = await box(p, '.tg-card', 1); await p.mouse.click(b.x, b.y); await sleep(700);
    R.ok(await p.evaluate(() => { const l = window.game.S().photos || []; return l.length === 1 && !('ok' in l[0]) && !!l[0].f && !!l[0].d; }), 'photo: one is kept');
  },
  async snap(p) { await sleep(500); while (!await has(p, '.tg-card')) { await tapPad(p); await sleep(150); } R.ok(await p.evaluate(() => !window.game.tg.shots.some((s) => s.ok)), 'photo: hammering the button does not catch the wish'); await sleep(500); const b = await box(p, '.tg-card', 1); await p.mouse.click(b.x, b.y); },
};
// a game played without looking, the hearts it may bring, and what must be there before it
const AS = { corner: 'football', mash: 'tug', rush: 'race', snap: 'photo', dance2: 'dance', tug2: 'tug', leave: 'tug' }, MOST = { mash: 3, rush: 3, snap: 3 }, LEAST = { fetch: 4, hide: 4, football: 5, tug: 5, tug2: 4, dance: 5, dance2: 5, dig: 4, race: 4, photo: 5 }; // hearts: 2 and a star each
async function play(id) {
  const { page: p, errors, ctx } = await phone({ device: process.env.DEVICE || 'i15app' });
  await setup(p, { level: 36, js: "S.locSeen=['garden']; S.badgesSeeded=true; S.badges=[]; S.dog.met=true;" + (id.endsWith('2') ? ` (S.games ||= { level: {}, best: {} }).best.tg_${AS[id]} = 3;` : '') }); await idle(p, 6);
  await p.evaluate(() => { window.game.mind.wait(600e3); window.game.dog(); }); await sleep(2400);
  const before = await p.evaluate(() => window.game.S().hearts), said = await p.evaluate(() => document.querySelector('.bubble.show')?.innerText || '');
  await p.evaluate((k) => { window.game.tali.wait(600e3); window.game.together(k); }, AS[id] || id);
  const left = await p.evaluate((t) => t && document.querySelector('.bubble.show')?.innerText === t, said);
  R.ok(!left, `${id}: what they said before is gone (${said.split('\n')[0].slice(0, 40) || 'nobody spoke'})`);
  await sleep(300);
  R.ok(await has(p, '.tg-layer'), `${id}: it starts`);
  if (id === 'leave') { await sleep(1800); const x = await box(p, '.tg-x'); await p.mouse.click(x.x, x.y); } else await BOT[id](p);
  for (let i = 0; i < 160 && !await over(p); i++) await sleep(100);
  await sleep(1100);
  // the end card: as many stars as hearts say, nothing but her tap closes it
  const card = await p.evaluate(() => { const e = document.querySelector('.tg-end'); return e && { stars: e.querySelectorAll('.g-stars .on').length, text: e.querySelector('.tg-next').textContent, step: e.querySelector('.tg-step').textContent, mode: window.game.now().mode }; });
  if (id === 'leave') R.ok(!card, 'leave: no end card'); else {
    if (PICS) await shot(p, 'tg-end-' + id);
    R.ok(card && card.stars === await p.evaluate((b) => window.game.S().hearts - b - 2, before) && card.mode === 'together', `${id}: the end card ${JSON.stringify(card)}`);
    const d = await box(p, '.tg-end .g-done'); R.ok(d?.h >= 44, `${id}: Done is ${Math.round(d?.h)} px high`); await p.mouse.click(d.x, d.y); await sleep(700);
    R.ok(!await has(p, '.tg-end') && await p.evaluate(() => window.game.now().mode) !== 'together', `${id}: Done closes it`);
  }
  const s = await p.evaluate(() => { const l = document.querySelector('#lucky'), d = document.querySelector('.dog-body'); return { hearts: window.game.S().hearts, left: l.style.left, far: l.style.getPropertyValue('--far'), cls: [...document.querySelector('#scene').classList].filter((c) => c.startsWith('tg')).join(), dog: d?.className || '', things: document.querySelectorAll('.tg-thing, .tg-layer').length, bar: getComputedStyle(document.querySelector('#actions')).visibility, dx: document.querySelector('#dog').style.getPropertyValue('--dx') }; });
  R.ok(!s.left && !s.far && !s.cls && !/tg|d-/.test(s.dog) && !s.things && s.bar === 'visible' && s.dx === '78%', `${id}: everything is back in its place ${JSON.stringify(s)}`);
  R.ok(id === 'leave' ? s.hearts === before : s.hearts >= before + (LEAST[id] || 2) && s.hearts <= before + (MOST[id] || 5), `${id}: +${s.hearts - before} hearts`);
  R.ok(!errors.length, `${id}: no errors ${errors.slice(0, 2)}`);
  if (PICS && id === 'photo') { await idle(p); await p.evaluate(() => { document.querySelector('#stats').click(); }); await sleep(500); await p.evaluate(() => { document.querySelector('.book-open')?.click(); }); await sleep(700); await p.evaluate(() => { document.querySelector('.bk-photos')?.scrollIntoView({ block: 'center' }); }); await sleep(400); await shot(p, 'tg-book'); }
  await ctx.close();
}
// the end card waits for her; "Again!" starts the same game; the steps go up after three stars and back after two weak plays
async function card() {
  const { page: p, errors, ctx } = await phone({ device: process.env.DEVICE || 'i15app' });
  await setup(p, { level: 36, js: "S.locSeen=['garden']; S.badgesSeeded=true; S.badges=[]; S.dog.met=true;" }); await idle(p, 6);
  await p.evaluate(() => { window.game.mind.wait(600e3); window.game.dog(); }); await sleep(2400);
  const step = () => p.evaluate(() => JSON.stringify([window.game.S().games.tg.fetch, window.game.S().games.best.tg_fetch]));
  // five throws past the ring, and she is not quick with the card
  const weak = async () => { for (let i = 0; i < 5; i++) { if (!await ready(p)) return; await sleep(700); await fling(p, 0, -60, 700); await until(p, () => !document.querySelector('.tg-touch'), null, 2000); } await until(p, () => false, null, 12000); await sleep(1000); };
  await p.evaluate(() => { window.game.tali.wait(600e3); window.game.S().games.best.tg_fetch = 3; window.game.together('fetch'); }); await weak();
  R.ok(await step() === '[{"step":2,"weak":1},3]', `card: an old save with three stars plays step two, one weak play changes nothing ${await step()}`);
  await p.evaluate(() => { window.game.S().dog.stayUntil = Date.now() - 1; }); await sleep(3500);
  R.ok(await has(p, '.tg-end') && await has(p, '.dog-body') && await p.evaluate(() => window.game.now().mode === 'together'), 'card: his time is up, but he waits with her and the card stays');
  const a = await box(p, '.tg-end .g-again'); await p.mouse.click(a.x, a.y); await sleep(500);
  R.ok(!await has(p, '.tg-end') && await has(p, '.tg-layer:not(.tg-out)'), 'card: Again! starts it once more'); await weak();
  R.ok(await step() === '[{"step":1,"weak":0,"top":2},3]', `card: two weak plays: a step back, the stars and the medal stay ${await step()}`);
  const d = await box(p, '.tg-end .g-done'); await p.mouse.click(d.x, d.y); await sleep(1500);
  await p.evaluate(() => { const S = window.game.S(); S.games.best.tg_dance = 3; S.games.best.tg_tug = 3; S.games.tg.tug = { step: 3, weak: 0, rec: 14.52 }; S.games.best.tg_dig = 1; });
  await idle(p); await p.evaluate(() => document.querySelector('.act[data-id="tali"]').click()); await sleep(600); await p.evaluate(() => document.querySelector('[data-id="together"]').click()); await sleep(700); if (PICS) await shot(p, 'tg-list');
  const list = await p.evaluate(() => [...document.querySelectorAll('.game-item')].map((e) => `${e.dataset.id} ${e.querySelector('.gi-best')?.innerText.replace(/\s+/g, ' ') || '–'} ${e.querySelector('.gi-eased')?.textContent || ''}`));
  R.ok(list.some((x) => /^fetch 🥈.*easier/u.test(x)) && list.some((x) => /^tug 🥇.*14\.5 s/u.test(x)) && list.filter((x) => /–/.test(x)).length === 4, `card: the list ${list.join(' | ')}`);
  R.ok(!errors.length, `card: no errors ${errors.slice(0, 2)}`); await ctx.close();
}
// a game she knows: a small sign that opens at a tap and keeps the tap to itself; no hand till she has waited for long
async function known() {
  const { page: p, errors, ctx } = await phone({ device: process.env.DEVICE || 'i15app' });
  await setup(p, { level: 36, js: "S.locSeen=['garden']; S.badgesSeeded=true; S.badges=[]; S.dog.met=true; (S.howSeen ||= []).push('tg_fetch:did');" }); await idle(p, 6);
  await p.evaluate(() => { window.game.mind.wait(600e3); window.game.dog(); }); await sleep(2400);
  await p.evaluate(() => { window.game.tali.wait(600e3); window.game.together('fetch'); }); await ready(p); await sleep(700);
  const s = await box(p, '.tg-how'), open = () => p.evaluate(() => !document.querySelector('.tg-how').classList.contains('pill')), tap = () => p.touchscreen.tap(s.x, s.y);
  R.ok(!await open() && !await has(p, '.tg-hand') && Math.round(s.h) === 44 && s.x < 200, `known: a small sign, no hand (${Math.round(s.w)}×${Math.round(s.h)})`);
  await tap(); await sleep(200); R.ok(await open() && await p.evaluate(() => window.game.tg.hits.length === 0 && !!document.querySelector('.tg-touch')), 'known: a tap opens it, and the game does not feel it'); if (PICS) await shot(p, 'tg-known-open');
  R.ok(await until(p, () => document.querySelector('.tg-how').classList.contains('pill'), null, 9000), 'known: it folds again by itself');
  R.ok(await until(p, () => !!document.querySelector('.tg-hand'), null, 16000), 'known: she has waited for long: the hand shows it'); if (PICS) await shot(p, 'tg-known-hand');
  R.ok(await until(p, () => !document.querySelector('.tg-hand'), null, 16000) && !await until(p, () => !!document.querySelector('.tg-hand'), null, 12000), 'known: three times, once a game');
  R.ok(!errors.length, `known: no errors ${errors.slice(0, 2)}`); await ctx.close();
}
// the last step: the ring glides, and there is a number to beat
async function gold() {
  const { page: p, errors, ctx } = await phone({ device: process.env.DEVICE || 'i15app' });
  await setup(p, { level: 36, js: "S.locSeen=['garden']; S.badgesSeeded=true; S.badges=[]; S.dog.met=true; S.games.best.tg_fetch = 3; S.games.tg = { fetch: { step: 3, weak: 0, rec: 20 } };" }); await idle(p, 6);
  await p.evaluate(() => { window.game.mind.wait(600e3); window.game.dog(); }); await sleep(2400);
  await p.evaluate(() => { window.game.tali.wait(600e3); window.game.together('fetch'); });
  for (let i = 0; i < 5; i++) {
    if (!await ready(p)) break; await sleep(700);
    const x = () => p.evaluate(() => window.game.tg.ring.x), a = await x(); await sleep(500); if (!i) R.ok(Math.abs(await x() - a) > 0.5, 'gold: the ring glides');
    if (PICS) await shot(p, 'tg-gold' + i); const [dx, dy, ms] = await aim(p); await fling(p, dx, dy, ms); await until(p, () => !document.querySelector('.tg-ball'), null, 9000);
  }
  await p.waitForSelector('.tg-end', { timeout: 15000 }); await sleep(800); if (PICS) await shot(p, 'tg-gold-end');
  const c = await p.evaluate(() => ({ hits: window.game.tg.hits.filter(Boolean).length, points: window.game.tg.points, rec: window.game.S().games.tg.fetch.rec, text: document.querySelector('.tg-rec')?.innerText.replace(/\s+/g, ' ') }));
  R.ok(c.hits >= 4 && c.points > 20 && c.rec === c.points && c.text.includes(`${c.points} / 100`) && /record/.test(c.text), `gold: her own number is on the card, and kept ${JSON.stringify(c)}`);
  R.ok(!errors.length, `gold: no errors ${errors.slice(0, 2)}`); await ctx.close();
}
// five goals of five on the last step, watching where he walks (a few tries: the browser's clock isn't even)
async function five(p) {
  const goals = () => p.evaluate(() => window.game.tg.score.filter(Boolean).length); let n = 0, tries = 0;
  while (n < 5 && tries++ < 4) {
    await p.evaluate(() => { document.querySelector('.tg-end')?.remove(); window.game.S().games.tg.football = { step: 3, weak: 0 }; window.game.tali.wait(600e3); window.game.together('football'); });
    for (let i = 0; i < 5; i++) {
      if (!await ready(p)) break; await sleep(i ? 100 : 500);
      const k = await p.evaluate(async () => { const { keeper, mid } = window.game.tg; let q = keeper(); for (let j = 0; j < 200; j++) { await new Promise((r) => { setTimeout(r, 25); }); const w = keeper(), d = w - q; q = w; if (Math.abs(w - mid) > 13 && Math.sign(d) === Math.sign(w - mid)) break; } return keeper() - mid; });
      await fling(p, k > 0 ? -76 : 76, -150, 80); await until(p, (m) => window.game.tg.score.length > m, i, 3000); n = await goals(); if (n <= i) break;
    }
    if (n < 5) { await p.evaluate(() => document.querySelector('.tg-x').click()); await sleep(1200); }
  }
  return [n, tries];
}
// football, the last step: five of five, and there are more kicks; ✕ leads to the end card with what is hers already
async function more() {
  const { page: p, errors, ctx } = await phone({ device: process.env.DEVICE || 'i15app' });
  await setup(p, { level: 36, js: "S.locSeen=['garden']; S.badgesSeeded=true; S.badges=[]; S.dog.met=true; S.games.best.tg_football = 3; S.games.tg = { football: { step: 3, weak: 0 } };" }); await idle(p, 6);
  await p.evaluate(() => { window.game.mind.wait(600e3); window.game.dog(); }); await sleep(2400);
  const [n, tries] = await five(p);
  R.ok(n === 5 && await until(p, () => !!document.querySelector('.tg-ball') && !!document.querySelector('.tg-touch'), null, 5000) && !await has(p, '.tg-end'), `more: five of five (try ${tries}), and there is another ball`); if (PICS) await shot(p, 'tg-more');
  const x = await box(p, '.tg-x'); await p.touchscreen.tap(x.x, x.y); await sleep(900); const s = await p.evaluate(() => ({ stars: document.querySelectorAll('.tg-end .g-stars .on').length, text: document.querySelector('.tg-rec')?.innerText, rec: window.game.S().games.tg.football.rec }));
  R.ok(s.stars === 3 && s.rec === 5 && /5 in a row/.test(s.text), `more: ✕ brings the end card with her stars ${JSON.stringify(s)}`); if (PICS) await shot(p, 'tg-more-end');
  R.ok(!errors.length, `more: no errors ${errors.slice(0, 2)}`); await ctx.close();
}
// the result is hers from the moment it is settled: ✕ in the closing scene leads to the end card, and everything is counted once
async function closing() {
  const { page: p, errors, ctx } = await phone({ device: process.env.DEVICE || 'i15app' });
  await setup(p, { level: 36, js: "S.locSeen=['garden']; S.badgesSeeded=true; S.badges=[]; S.dog.met=true; S.games.best.tg_football = 3; S.games.tg = { football: { step: 3, weak: 0 } };" }); await idle(p, 6);
  await p.evaluate(() => { window.game.mind.wait(600e3); window.game.dog(); }); await sleep(2400);
  // (their games bring 15 hearts a day at most: here every game has a day of its own)
  const fresh = async () => { if (await has(p, '.tg-end')) { await p.evaluate(() => document.querySelector('.tg-end .g-done').click()); await sleep(1500); } await p.evaluate(() => { window.game.tali.wait(600e3); window.game.S().today.hearts.dog = 0; }); }, start = async (id) => { await fresh(); await p.evaluate((k) => window.game.together(k), id); }, hearts = () => p.evaluate(() => window.game.S().hearts);
  const shut = async () => { const x = await box(p, '.tg-x'); await p.touchscreen.tap(x.x, x.y); };
  // the card, the hearts since `was`, and nothing more of them once the scene's own time is over
  const count = async (id, was, what) => {
    const up = await until(p, () => !!document.querySelector('.tg-end'), null, 9000) || await has(p, '.tg-end'); await sleep(500); const one = await hearts(); await sleep(5500);
    const s = await p.evaluate((k) => { const g = window.game.S().games; return { stars: document.querySelectorAll('.tg-end .g-stars .on').length, best: g.best['tg_' + k], ...g.tg[k] }; }, id), two = await hearts();
    R.ok(up && s.stars > 0 && one === was + 2 + s.stars && two === one, `closing: ${what}: the card has her stars, the hearts come once (+${one - was}, later +${two - was}) ${JSON.stringify(s)}`); return s;
  };
  const throws = async () => { for (let i = 0; i < 5; i++) { if (!await ready(p)) return; await sleep(700); const [dx, dy, ms] = await aim(p); await fling(p, dx, dy, ms); await until(p, (k) => window.game.tg.hits.length > k, i, 6000); } };
  let was = await hearts(), s; await start('fetch'); await throws(); await sleep(250); await shut(); s = await count('fetch', was, '✕ after the last throw');
  R.ok(s.stars === 3 && s.step === 2 && s.best === 3, 'closing: three stars are one step up, not two');
  was = await hearts(); await start('fetch'); await throws(); s = await count('fetch', was, 'a game that ends by itself'); R.ok(s.step === (s.stars === 3 ? 3 : 2), 'closing: and one step again');
  was = await hearts(); await start('race'); await BOT.race(p); await shut(); s = await count('race', was, '✕ in the race after the finish'); R.ok(s.best === s.stars && s.step === (s.stars === 3 ? 2 : 1), 'closing: the race is hers');
  let n; was = await hearts(); await fresh(); [n] = await five(p); await shut();
  s = await count('football', was, '✕ right after five of five'); R.ok(n === 5 && s.stars === 3 && s.rec === 5 && s.step === 3 && !s.weak, 'closing: football keeps the stars and the number');
  R.ok(!errors.length, `closing: no errors ${errors.slice(0, 2)}`); await ctx.close();
}
// hide and seek: she only looks and never taps: once in her life a hand taps the bushes in sight, all of them, so it doesn't say which
async function tap() {
  const { page: p, errors, ctx } = await phone({ device: process.env.DEVICE || 'i15app' });
  await setup(p, { level: 36, js: "S.locSeen=['garden']; S.badgesSeeded=true; S.badges=[]; S.dog.met=true;" }); await idle(p, 6);
  await p.evaluate(() => { window.game.mind.wait(600e3); window.game.dog(); }); await sleep(2400);
  await p.evaluate(() => { window.game.tali.wait(600e3); window.game.together('hide'); });
  await until(p, () => window.game.tg?.on); const go = Date.now();
  const at = new Set(); 
  while (Date.now() - go < 60000 && at.size < 2) { const h = await box(p, '.tg-hand'); if (h) { at.add(Math.round(h.x / 40)); if (PICS && !p.a) { p.a = 1; await sleep(300); await shot(p, 'tg-hide-tap'); } } await sleep(60); }
  R.ok(at.size > 1, `tap: the hand goes over the bushes in sight (${[...at].join(' ')}, after ${Math.round((Date.now() - go) / 1000)} s)`);
  R.ok(await p.evaluate(() => window.game.S().howSeen.includes('tg_hide:tap')), 'tap: once in her life');
  R.ok(!errors.length, `tap: no errors ${errors.slice(0, 2)}`); await ctx.close();
}
const EXTRA = { card, known, gold, more, closing, tap };
const only = process.argv.slice(2), ids = [...Object.keys(BOT), 'leave', ...Object.keys(EXTRA)].filter((k) => !only.length || only.includes(k));
await few(ids, (k) => (EXTRA[k] ? EXTRA[k]() : play(k)).catch((e) => R.ok(false, `${k}: ${e.message.split('\n')[0]}`)));
await R.end();
