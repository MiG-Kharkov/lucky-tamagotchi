// Lucky's comics: read to each ending, her own words, her own comic, the next one, and leaving in the middle.
//   node tools/e2e/comics.mjs [read own make grow leave all words]
import { phone, setup, idle, sleep, tap, tapAt, shot, few, now, report } from './lib.mjs';

const R = report('comics'), P = process.env.PICS, DEVICE = process.env.DEVICE || 'i15app';
const open = async (js = '') => { const x = await phone({ device: DEVICE }); await setup(x.page, { level: 12, js: `S.settings.holidays=false; S.today.wishSaid=true; ${js}` }); await idle(x.page); await x.page.evaluate(() => window.game.mind.wait(900e3)); return x; };
const text = (p, s) => p.evaluate((s) => document.querySelector(s)?.innerText.trim().replace(/\s*\n+\s*/g, ' | ') || '', s), S = (p, f) => p.evaluate(`(() => { const S = window.game.S(); return ${f}; })()`);
const shelf = async (p) => { await tap(p, '#menuBtn'); await sleep(450); await tap(p, '#wordBtn'); await sleep(700); };
const T = async (p, s) => { await p.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'nearest' }), s); let ok = false; for (let i = 0; i < 12 && !ok; i++) { await sleep(i ? 250 : 60); ok = await tap(p, s); } if (!ok) R.ok(false, 'can be tapped: ' + s); await sleep(500); };
const none = (e, k) => R.ok(!e.length, `${k}: no errors ${e.slice(0, 2)}`), ALL = 'S.comics={n:12,day:"2026-11-10",seen:{wave:[0]},words:{},own:[],hello:true};';
const inView = (p, s) => p.evaluate((s) => [...document.querySelectorAll(s)].every((b) => { const r = b.getBoundingClientRect(); return r.width > 40 && r.height >= 43 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), s);

const DO = {
  async read() {
    const { page: p, errors } = await open(); R.ok(await p.evaluate(() => document.querySelector('#menuBtn').classList.contains('new')), 'read: an unread one shows on the menu'); await shelf(p); if (P) await shot(p, 'comics-shelf'); await T(p, '.cm-cover[data-id="wave"]'); if (P) await shot(p, 'comics-first');
    await T(p, '.cm-go.on'); await T(p, '.cm-go.on'); await T(p, '.cm-go.on'); R.ok(/What does Lucky say/.test(await text(p, '.cm-under')), 'read: the last bubble is hers'); R.ok(await inView(p, '.cm-opt'), 'read: the three phrases fit the screen'); if (P) await shot(p, 'comics-pick');
    const box = await p.evaluate(() => { const r = document.querySelector('.cm-panel').getBoundingClientRect(); return [r.x + r.width * 0.8, r.y + r.height * 0.6]; }); await tapAt(p, box); await sleep(300); R.ok(await p.evaluate(() => !!document.querySelector('.cm-opt')), 'read: a tap on the picture goes no further before she has chosen');
    for (const k of [0, 1, 2]) { await T(p, `.cm-opt[data-k="${k}"]`); await sleep(2300); R.ok(new RegExp(k < 2 ? `Endings: ${k + 1} of 3` : 'every ending').test(await text(p, '.cm-found')), `read: ending ${k + 1}: ${(await text(p, '.cm-say .cm-en'))}`); R.ok(await inView(p, '.cm-under .btn'), 'read: its buttons fit'); if (P) await shot(p, 'comics-end' + k); if (k < 2) await T(p, '.cm-again'); }
    await T(p, '.cm-strip'); R.ok(await p.evaluate(() => document.querySelectorAll('.cm-page .cm-panel').length === 5), 'read: the whole strip'); if (P) await shot(p, 'comics-strip'); await T(p, '.cm-done'); R.ok(await S(p, 'S.today.phraseSeen && S.stats.quizRight === 3 && S.comics.n === 2'), "read: it counts for today's plan and the badges, and all three endings open the next one"); await T(p, '#sheet .x'); await idle(p); R.ok((await now(p)).mode === 'main', 'read: back with Lucky'); none(errors, 'read');
  },
  // the fourth answer: her own
  async words() {
    const { page: p, errors } = await open(ALL); await shelf(p); await T(p, '.cm-cover[data-id="wave"]'); for (let i = 0; i < 3; i++) await T(p, '.cm-go.on'); await T(p, '.cm-opt.own'); await p.keyboard.type('<b>I am a teapot</b> & you?'); await T(p, '.cm-write .btn'); { const w = await text(p, '.cm-say'); R.ok(w === '<b>I am a teapot</b> & you?', 'words: what she wrote is in the bubble, as she wrote it: ' + w); } await T(p, '.cm-go.on'); R.ok(/make that up|write that|No words/.test(await text(p, '.cm-say')), 'words: somebody has something to say about it'); none(errors, 'words');
  },
  async make() {
    const { page: p, errors } = await open(); await shelf(p); await T(p, '.cm-make'); R.ok(await inView(p, '.cm-tool, .cm-save'), 'make: the tools fit'); R.ok(await p.evaluate(() => document.querySelector('.cm-save').disabled), 'make: nothing to keep yet');
    await T(p, '.cm-tool[data-b="place"]'); await T(p, '.cm-tray [data-w="beach"]'); await T(p, '.cm-tool[data-b="thing"]'); await T(p, '.cm-tray [data-e="👻"]'); const f0 = await p.evaluate(() => document.querySelector('.cm-l .face-eyes').className.baseVal); await T(p, '.cm-l'); R.ok(f0 !== await p.evaluate(() => document.querySelector('.cm-l .face-eyes').className.baseVal), 'make: a tap on Lucky changes his face');
    const c = await p.evaluate(() => { const r = document.querySelector('.cm-d').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.x]; }); await p.mouse.move(c[0], c[1]); await p.mouse.down(); for (let i = 1; i < 7; i++) await p.mouse.move(c[0] - i * 7, c[1] - i * 10); await p.mouse.up(); await sleep(200); R.ok(await p.evaluate((x) => document.querySelector('.cm-d').getBoundingClientRect().x < x - 25, c[2]), 'make: Tali goes where he is dragged');
    await T(p, '.cm-stage .cm-say'); await p.keyboard.type('I can see a ghost!'); await p.keyboard.press('Enter'); await sleep(200); await T(p, '.cm-tabs .add'); await T(p, '.cm-tool[data-b="words"]'); await T(p, '.cm-speak [data-s="d"]'); await p.evaluate(() => document.querySelector('.cm-tray input').select()); await p.keyboard.type('Just a towel.'); await p.keyboard.press('Enter'); await sleep(200); if (P) await shot(p, 'comics-make');
    await T(p, '.cm-save'); await p.keyboard.type('The towel'); await T(p, '.cm-write .btn'); R.ok(await S(p, 'S.comics.own.length === 1 && S.comics.own[0].p.length === 2 && S.stats.comicsMade === 1 && S.today.phraseSeen'), 'make: kept, two pictures, and it counts for the plan'); if (P) await shot(p, 'comics-made');
    await p.reload(); await p.waitForFunction(() => window.game); await sleep(900); await idle(p); await shelf(p); await T(p, '.cm-cover.own'); R.ok(/ghost.*towel/.test(await text(p, '.cm-page')), 'make: still there after a new start'); await T(p, '.cm-del'); await T(p, '.cm-del'); R.ok(await S(p, 'S.comics.own.length === 0'), 'make: gone only after the second tap on 🗑️'); none(errors, 'make');
  },
  // a new one each day once the last has been read; not before
  async grow() {
    const { page: p, errors } = await open('S.comics={n:3,day:"2026-11-08",seen:{wave:[0],famous:[1],cake:[2]},words:{},own:[],hello:true};'); await shelf(p); R.ok(await p.evaluate(() => document.querySelectorAll('.cm-cover[data-id]').length === 4 && !!document.querySelector('.cm-cover.new[data-id="walkies"]')), 'grow: a new day, a new comic'); await T(p, '#sheet .x'); await shelf(p); R.ok(await p.evaluate(() => document.querySelectorAll('.cm-cover[data-id]').length === 4), 'grow: only one, until it is read'); none(errors, 'grow');
  },
  async leave() {
    const { page: p, errors } = await open(ALL); await shelf(p); await T(p, '.cm-cover[data-id="ghost"]'); await T(p, '.cm-go.on'); await T(p, '.cm-x'); R.ok(await p.evaluate(() => !!document.querySelector('.cm-shelf')), 'leave: ✕ leads back to the shelf'); await T(p, '.cm-cover[data-id="ghost"]'); for (let i = 0; i < 2; i++) await T(p, '.cm-go.on'); await tap(p, '.cm-opt[data-k="1"]'); await sleep(120); await T(p, '.cm-x'); await sleep(2600); R.ok(await p.evaluate(() => !document.querySelector('.cm-ov') && !!document.querySelector('.cm-shelf')), 'leave: nothing opens after she has left'); await T(p, '#sheet .x'); await idle(p); R.ok((await now(p)).mode === 'main' && await p.evaluate(() => !document.body.classList.contains('covered')), 'leave: the scene is back');
    await tap(p, '#actions .act[data-id="play"]'); await sleep(700); await p.evaluate(() => document.querySelector('.comic-item').scrollIntoView({ block: 'center' })); await sleep(300); await T(p, '.comic-item'); await sleep(400); R.ok(await p.evaluate(() => !!document.querySelector('.cm-shelf')), 'leave: the card in Play opens them too'); none(errors, 'leave');
  },
  // every panel of every comic: all the pictures are there, the words fit in the bubble and the bubble in the panel
  async all() {
    const { page: p, errors } = await open(ALL); const bad = await p.evaluate(async () => {
      const { panel } = await import('./js/comics.js'), { COMICS } = await import('./js/comicstrips.js'), out = [], d = document.createElement('div'); d.style.cssText = 'position:fixed;left:12px;top:60px;width:350px;z-index:999'; document.body.appendChild(d);
      for (const c of COMICS) { if (c.p.at(-1).pick.length !== 3) out.push(c.id + ': three phrases'); for (const [i, q] of [...c.p.slice(0, -1), ...c.p.at(-1).pick.map((x) => x.end)].entries()) {
        d.innerHTML = panel(q); d.querySelectorAll('.cm-say, .cm-cap').forEach((e) => { e.style.animation = 'none'; }); const b = d.querySelector('.cm-panel').getBoundingClientRect();
        const w = d.querySelector('.cm-words').getBoundingClientRect(); if (w.height > b.height * 0.45) out.push(`${c.id} ${i}: too many words (${Math.round(w.height / b.height * 100)}%)`);
        for (const e of d.querySelectorAll('.cm-say, .cm-cap')) { const r = e.getBoundingClientRect(); if (r.left < b.left - 1 || r.right > b.right + 1 || e.scrollWidth > e.clientWidth + 2) out.push(`${c.id} ${i}: words outside`); }
        for (const im of d.querySelectorAll('img')) { im.loading = 'eager'; await im.decode().catch(() => out.push(`${c.id} ${i}: ${im.getAttribute('src')}`)); }
        for (const h of new Set([...d.querySelectorAll('image')].map((x) => x.getAttribute('href')))) if (!(await fetch(h, { method: 'HEAD' })).ok) out.push(`${c.id} ${i}: ${h}`);
      } } d.remove(); return out; });
    R.ok(!bad.length, 'all: every panel has its pictures and its words fit ' + bad.join('; ')); none(errors, 'all');
  },
};
await few(process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(DO), async (k) => { try { await DO[k](); } catch (e) { R.ok(false, `${k}: ${e.message.slice(0, 200)}`); } });
await R.end();
