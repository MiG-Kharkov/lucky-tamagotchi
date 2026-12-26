// The eight games Lucky plays with Tali, each played to the end the way a child would: with a finger, by what is seen.
// The same games without looking (hammering the button) may not bring the third star.
//   node together.mjs [fetch hide football tug dance dig race photo corner mash rush snap dance2 tug2 card steps leave]   PICS=1 pictures,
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
// all of Lucky is on the screen (his ears, not the empty edge of his box)
const whole = (p) => p.evaluate(() => { const r = [...document.querySelectorAll('#lucky .r-ear-l, #lucky .r-ear-r, #lucky .r-body')].map((e) => e.getBoundingClientRect()); return Math.min(...r.map((q) => q.left)) >= -2 && Math.max(...r.map((q) => q.right)) <= innerWidth + 2; });
const ready = (p) => until(p, () => !!document.querySelector('.tg-touch') && !!document.querySelector('.tg-ball'));
const tapPad = (p) => p.evaluate(() => { document.querySelector('.tg-btn')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); });
const BOT = {
  async fetch(p) {
    const seen = [];
    for (let i = 0; i < 3; i++) {
      if (!await ready(p)) return;
      await sleep(900);
      const q = await p.evaluate(() => { const c = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, r: r.right, z: r.width }; }, a = c('.tg-ring'), b = c('.tg-ball'), at = document.elementsFromPoint(a.x, a.y).map((e) => e.closest('.lucky, .dog') && 1); return { a, b, w: innerWidth, dog: c('.dog-body').x > innerWidth / 2 ? 1 : -1, lucky: c('#lucky').x > innerWidth / 2 ? 1 : -1, hid: at.includes(1), far: parseFloat(document.querySelector('.tg-ring').style.width) }; });
      if (PICS) await shot(p, 'tg-fetch' + i);
      seen.push(`${q.dog > 0 ? 'right' : 'left'} ${Math.round(q.a.x / q.w * 100)}%`);
      R.ok(q.a.l >= 0 && q.a.r <= q.w && !q.hid && q.dog === -q.lucky, `fetch: the ring is in sight, Lucky and Tali on two sides (${seen.at(-1)})`);
      // the way: 46% of the width across for 45°; how far: from the size of the ring
      const lean = ((q.a.x - q.b.x) / q.w * 100) / 46, unit = Math.min(q.w * 0.33, 165) * 1.5, far = (1 - q.far / unit) * 2, v = (far - 0.35) / 0.56;
      if (i === 1) await fling(p, 0, -150, 110); else await fling(p, lean * 150, -150, Math.hypot(lean * 150, 150) / v); // the second one straight up: past the ring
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
    let k = 0, all = true;
    await p.evaluate(() => { window.pulls = 0; });
    while (!await over(p) && k++ < 900) {
      const s = await p.evaluate(() => { const b = document.querySelector('.tg-tug'); return b && { now: b.classList.contains('now'), pant: !!document.querySelector('.dog-body.tgPant') }; });
      if (!s) break;
      if (s.now) { all &&= s.pant; await tapPad(p); if (k > 8 && PICS && !p.a) { p.a = 1; await shot(p, 'tg-tug-now'); } await sleep(190); } else { if (!p.b && k > 30) { p.b = 1; if (PICS) await shot(p, 'tg-tug-wait'); R.ok(await whole(p), 'tug: all of Lucky is on the screen'); } await sleep(40); }
    }
    R.ok(all, 'tug: the button and his breath say the same');
    const won = await p.evaluate(() => window.game.tg.won); R.ok(won.filter(Boolean).length === 2, `tug: pulled in his breaths, won ${won.map(Number).join(' ')}`);
    await sleep(900); if (PICS) await shot(p, 'tg-tug-end');
  },
  async mash(p) { while (await has(p, '.tg-tug') || !await p.evaluate(() => window.game.tg?.won)) { await tapPad(p); await sleep(120); } const won = await p.evaluate(() => window.game.tg.won); R.ok(won.filter(Boolean).length < 2, `tug: hammering all the time does not win (${won.map(Number).join(' ')})`); },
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
  // three throws past the ring, and she is not quick with the card
  const weak = async () => { for (let i = 0; i < 3; i++) { if (!await ready(p)) return; await sleep(700); await fling(p, 0, -60, 700); await until(p, () => !document.querySelector('.tg-touch'), null, 2000); } await until(p, () => false, null, 12000); await sleep(1000); };
  await p.evaluate(() => { window.game.tali.wait(600e3); window.game.S().games.best.tg_fetch = 3; window.game.together('fetch'); }); await weak();
  R.ok(await step() === '[{"step":2,"weak":1},3]', `card: an old save with three stars plays step two, one weak play changes nothing ${await step()}`);
  await p.evaluate(() => { window.game.S().dog.stayUntil = Date.now() - 1; }); await sleep(3500);
  R.ok(await has(p, '.tg-end') && await has(p, '.dog-body') && await p.evaluate(() => window.game.now().mode === 'together'), 'card: his time is up, but he waits with her and the card stays');
  const a = await box(p, '.tg-end .g-again'); await p.mouse.click(a.x, a.y); await sleep(500);
  R.ok(!await has(p, '.tg-end') && await has(p, '.tg-layer:not(.tg-out)'), 'card: Again! starts it once more'); await weak();
  R.ok(await step() === '[{"step":1,"weak":0,"eased":1},3]', `card: two weak plays: a step back, the stars stay ${await step()}`);
  const d = await box(p, '.tg-end .g-done'); await p.mouse.click(d.x, d.y); await sleep(1500);
  await p.evaluate(() => { const S = window.game.S(); S.games.best.tg_dance = 3; S.games.best.tg_tug = 3; S.games.tg.tug = { step: 3, weak: 0 }; S.games.best.tg_dig = 1; });
  await idle(p); await p.evaluate(() => document.querySelector('.act[data-id="tali"]').click()); await sleep(600); await p.evaluate(() => document.querySelector('[data-id="together"]').click()); await sleep(700); if (PICS) await shot(p, 'tg-list');
  const list = await p.evaluate(() => [...document.querySelectorAll('.game-item')].map((e) => `${e.dataset.id} ${e.querySelector('.gi-best')?.textContent || '–'} ${e.querySelector('.gi-eased')?.textContent || ''}`));
  R.ok(list.some((x) => /^fetch .*easier/.test(x)) && list.filter((x) => /–/.test(x)).length === 4, `card: the list ${list.join(' | ')}`);
  R.ok(!errors.length, `card: no errors ${errors.slice(0, 2)}`); await ctx.close();
}
const only = process.argv.slice(2), ids = [...Object.keys(BOT), 'leave', 'card'].filter((k) => !only.length || only.includes(k));
await few(ids, (k) => (k === 'card' ? card() : play(k)).catch((e) => R.ok(false, `${k}: ${e.message.split('\n')[0]}`)));
await R.end();
