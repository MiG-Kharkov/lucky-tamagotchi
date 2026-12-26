// Every part of the game once, the way a finger does it. Each block runs in a phone of its own, all side by side.
//   node smoke.mjs [block…]     BROWSER=webkit for Safari's engine
import { phone, setup, sleep, closeModals, idle, now, tap, hitPoint, tapAt, robot, report, shot } from './lib.mjs';
const { ok, end } = report('smoke');
const only = process.argv.slice(2);
const mode = async (page) => (await now(page)).mode;
const act = (page, id) => tap(page, `#actions .act[data-id="${id}"]`);
const until = async (fn, secs = 12) => { for (let i = 0; i < secs * 4; i++) { if (await fn()) return true; await sleep(250); } return false; };
const sheet = (page) => page.evaluate(() => (document.querySelector('#sheetWrap').classList.contains('show') ? document.querySelector('.sheet-head h2').textContent : ''));
const shut = async (page) => { await page.evaluate(() => document.querySelector('.sheet-head .x')?.click()); await sleep(450); };

const BLOCKS = {
  async start({ go }) {
    for (const [lv, when] of [[1, '2026-11-10T11:00:00'], [36, '2026-12-24T17:30:00'], [61, '2027-01-07T10:00:00']]) await go({ level: lv, when }, async (page, at) => {
      ok(await page.evaluate(() => document.body.classList.contains('ready') && !!document.querySelector('.lucky-svg image')), `${at}: level ${lv} starts with Lucky on the scene`);
      const free = await page.evaluate(() => { const L = document.querySelector('#lucky').getBoundingClientRect(); return ['#top', '#actions'].every((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.bottom < L.top + 30 || r.top > L.bottom - 30; }); });
      ok(free, `${at}: neither bar lies on him`);
    });
  },
  async sheets({ go }) {
    await go({}, async (page) => {
      for (const id of ['play', 'dojo', 'collection']) { await act(page, id); ok(await until(() => sheet(page), 3), `${id}: ${await sheet(page)}`); if (id === 'collection') for (const t of await page.evaluate(() => [...document.querySelectorAll('.tab')].map((b) => b.dataset.t))) { await page.evaluate((x) => document.querySelector(`.tab[data-t="${x}"]`).click(), t); await sleep(120); } await shut(page); }
      await tap(page, '#stats'); ok(await until(() => sheet(page), 3), 'needs: ' + (await sheet(page))); await shut(page);
      await tap(page, '#lvlCard'); ok(await until(() => sheet(page), 3), 'plan: ' + (await sheet(page))); await shut(page);
      for (const id of ['wordBtn', 'beltChip']) { await tap(page, '#menuBtn'); await sleep(250); await tap(page, '#' + id); ok(await until(() => sheet(page), 3), `menu → ${await sheet(page)}`); ok(await page.evaluate(() => document.querySelector('#menu').hidden), 'the menu closes'); await shut(page); }
    });
  },
  async care({ go }) {
    await go({ js: 'S.pet = { hunger: 40, fun: 50, clean: 40, energy: 40, at: Date.now() };' }, async (page) => {
      const pet = () => page.evaluate(() => ({ ...window.game.S().pet }));
      await act(page, 'care'); await sleep(250); await act(page, 'feed'); await sleep(450); /* (hay comes under the same finger) */ let p0 = await pet(); await act(page, 'hay'); await sleep(1500); ok((await pet()).hunger > p0.hunger, 'hay fills him');
      await act(page, 'back'); await sleep(200); await act(page, 'wash'); await sleep(900); p0 = await pet();
      const r = await page.evaluate(() => { const b = document.querySelector('#lucky').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
      await page.mouse.move(r[0] + r[2] / 2, r[1] + r[3] / 2); await page.mouse.down();
      // soap: the spots first, then all over; then the water over all of him
      let rinse = false, dry = false; const at = (i) => [r[0] + r[2] * (0.5 + 0.36 * Math.sin(i * 0.34)), r[1] + r[3] * (0.5 + 0.38 * Math.cos(i * 0.166))];
      for (let i = 0; i < 460 && (await mode(page)) === 'wash'; i++) {
        const s = await page.evaluate(() => { const m = document.querySelector('.cr-mud')?.getBoundingClientRect(); return { rinse: !!document.querySelector('.care-tool .shower'), dry: !!document.querySelector('.care-tool .dryer'), m: m && [m.left + m.width / 2, m.top + m.height / 2] }; });
        rinse ||= s.rinse; dry ||= s.dry; const q = s.m && i % 40 < 28 ? [s.m[0] + 10 * Math.sin(i), s.m[1] + 7 * Math.cos(i)] : at(i); await page.mouse.move(...q); await sleep(46);
      }
      await page.mouse.up(); ok(rinse, 'soaped and scrubbed, then the water comes'); ok(dry, 'rinsed, then the hairdryer');
      ok(await until(async () => (await mode(page)) === 'main', 3), 'dried: the wash is over'); ok((await pet()).clean > 96, 'and he is clean'); ok(await until(() => page.evaluate(() => !document.querySelector('.cr-one, .cr-mud, .cr-wet, .care-tool:not(.away), .how-hand')), 5), 'no foam, no sponge left behind');
      await idle(page); if (!(await page.evaluate(() => document.querySelector('#actions .act[data-id="nest"]')))) { await act(page, 'care'); await sleep(250); }
      p0 = await pet(); await act(page, 'nest'); await sleep(500); for (const id of ['leaves', 'moon', 'bear']) { ok(await act(page, id), `the nest: ${id}`); await sleep(400); }
      ok(await until(() => page.evaluate(() => window.game.nest.state()?.stroke), 3), 'he asks to be stroked'); const b = await page.evaluate(() => { const q = document.querySelector('#lucky').getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height * 0.4]; });
      await page.mouse.move(...b); await page.mouse.down(); for (let i = 0; i < 160 && (await page.evaluate(() => window.game.nest.state()?.stroke)); i++) { await page.mouse.move(b[0] + 44 * Math.sin(i / 4), b[1] + 26 * Math.cos(i / 6)); await sleep(40); } await page.mouse.up();
      ok(await page.evaluate(() => window.game.nest.state()?.asleep), 'slow strokes send him to sleep'); ok(await until(() => page.evaluate(() => !!document.querySelector('.dream')), 3), 'he dreams');
      ok(await until(async () => (await pet()).energy > p0.energy + 15, 14), 'a nap in the nest gives energy'); ok(await until(async () => (await mode(page)) === 'main', 12), 'and he wakes'); const s = await page.evaluate(() => ({ n: window.game.S().nest.join(), d: window.game.S().dreams.length, left: document.querySelectorAll('.nest-pad, .nest-calm, .nest-title, .dream').length })); ok(s.n === 'leaves,moon,bear' && s.d === 1 && !s.left, `the bed is kept, the dream too ${JSON.stringify(s)}`);
    });
  },
  async tali({ go }) {
    await go({}, async (page) => {
      await page.evaluate(() => window.game.dog()); ok(await until(() => page.evaluate(() => !!document.querySelector('#actions .act[data-id="tali"]')), 6), 'Tali comes, his tab is in the dock');
      await sleep(5000); await idle(page);
      const apart = await page.evaluate(() => { const a = document.querySelector('#lucky .r-body image').getBoundingClientRect(), b = document.querySelector('.dog-body').getBoundingClientRect(); return Math.round(b.left + b.width * 0.22 - a.right); });
      ok(apart > -14, `he and Lucky stand apart (${apart}px)`);
      await act(page, 'tali'); await sleep(300); ok(await page.evaluate(() => [...document.querySelectorAll('#actions .act')].map((b) => b.dataset.id).join(' ') === 'back joke twist together'), 'his row: joke, twister, play');
      await act(page, 'joke'); ok(await until(async () => (await now(page)).chain > 0 || page.evaluate(() => document.querySelector('.bubble.show')), 4), 'a joke starts'); await idle(page, 60);
      await page.evaluate(() => window.game.taliLeave()); ok(await until(() => page.evaluate(() => !document.querySelector('.dog-body') && !document.querySelector('#actions .act[data-id="tali"]')), 20), 'he goes home, his tab too');
    });
  },
  async talk({ go }) {
    await go({}, async (page) => {
      await page.evaluate(() => window.game.askById('wyr-fly')); await sleep(900);
      const c = await page.evaluate(() => [...document.querySelectorAll('.choice')].map((b) => { const r = b.getBoundingClientRect(); return r.bottom < innerHeight && r.left >= 0 && r.right <= innerWidth; }));
      ok(c.length >= 2 && c.every(Boolean), `a question: ${c.length} answers in view`); ok(await tap(page, '.choice'), 'an answer can be tapped'); ok(await until(() => page.evaluate(() => document.querySelector('#choices').hidden), 6), 'the answers go'); await idle(page);
      await page.evaluate(() => window.game.frog()); await sleep(3500); ok(await hitPoint(page, '.frog'), 'the frog can be tapped');
    });
  },
  async place({ go }) {
    await go({ js: "S.locSeen = ['garden'];" }, async (page) => {
      await tap(page, '.loc-arrow.right'); await sleep(1200); ok((await page.evaluate(() => window.game.place())) === 'gardenPond', 'the arrow leads to the pond'); await sleep(600); await tap(page, '.loc-arrow.left'); await sleep(1200); ok((await page.evaluate(() => window.game.place())) === 'garden', 'and back');
      await tap(page, '#menuBtn'); await sleep(200); await tap(page, '#editBtn'); await sleep(700); const n0 = await page.evaluate(() => document.querySelectorAll('.pl').length);
      await tap(page, '.tray-grid .tray-it'); await sleep(400); ok((await page.evaluate(() => document.querySelectorAll('.pl').length)) >= n0, 'Decorate: a thing is put down'); await tap(page, '.tray-done'); await sleep(500); ok((await mode(page)) === 'main', 'Decorate ends');
    });
  },
  async play({ go }) {
    await go({}, async (page) => {
      for (const g of ['run', 'bwho', 'cookies']) { await page.evaluate((x) => { window.game.S().howSeen = ['bwho']; window.game.game(x); }, g); await sleep(700); await tap(page, '.g-start'); await sleep(1800); ok((await mode(page)) === 'game', `${g} plays`); await tap(page, '.g-exit'); ok(await until(async () => (await mode(page)) === 'main', 4), `${g}: ✕ goes back`); await sleep(400); }
      await page.evaluate(() => window.game.mission('heron')); await sleep(1200); ok((await mode(page)) === 'mission', 'a ninja mission'); await page.evaluate(() => document.querySelector('.ninja-mission .g-exit').click()); ok(await until(async () => (await mode(page)) === 'main', 4), 'and back');
    });
  },
};
const jobs = Object.entries(BLOCKS).filter(([k]) => !only.length || only.includes(k));
const run = async ([name, fn]) => {
  const go = async (o, body) => {
    const { ctx, page, errors } = await phone({ when: o.when || undefined, device: o.device });
    try { await setup(page, { level: o.level || 36, js: `S.badgesSeeded = true; S.locSeen = S.locSeen || []; ${o.js || ''}` }); await idle(page, 16); await body(page, `${name} ${(o.when || '').slice(5, 10)}`.trim()); } catch (e) { ok(false, `${name}: ${e.message.split('\n')[0]}`); }
    ok(!errors.length, `${name}: no errors ${[...new Set(errors)].slice(0, 2).join(' | ')}`);
    const r = await robot(page).catch(() => []); ok(!r.length, `${name}: every line has its voice ${r.slice(0, 2).join(' | ')}`);
    await ctx.close();
  };
  await fn({ go });
};
// three phones at a time: the machine has other work too
for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map(run));
await end();
