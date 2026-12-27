// The README's pictures (docs/screenshots), taken from the game itself:
//   node pictures.mjs            all of them
//   node pictures.mjs 05-beach   one again
import path from 'node:path';
import { few, phone, setup, sleep, done, idle, closeModals, ROOT } from './lib.mjs';

const OUT = path.join(ROOT, 'docs/screenshots');
const act = async (page, ...ids) => { for (const id of ids) { await page.evaluate((i) => document.querySelector(`.act[data-id="${i}"]`).click(), id); await sleep(450); } };
const rub = async (page, ms) => {
  const r = await page.evaluate(() => { const b = document.querySelector('#lucky').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
  await page.mouse.move(r[0] + r[2] / 2, r[1] + r[3] / 2); await page.mouse.down();
  for (let i = 0; i < ms / 48; i++) { await page.mouse.move(r[0] + r[2] * (0.5 + 0.28 * Math.sin(i * 0.31)), r[1] + r[3] * (0.25 + 0.55 * ((i % 40) / 40))); await sleep(48); }
};
const run = async (page) => { // a bot jumps over what comes
  await page.evaluate(() => window.game.game('run')); await sleep(500);
  await page.evaluate(() => {
    document.querySelector('.g-start').click(); let up = 0;
    setInterval(() => {
      const a = window.game.arcade(), P = a.P, me = a.dist + a.px, t = a.A.t; if (a.kind !== 'run') return;
      if (up && t > up) { a.hold(false); up = 0; }
      const q = P.ground && a.things.filter((x) => x.x > me && x.x < me + 150 && !x.done && !x.food).sort((x, y) => x.x - y.x)[0];
      if (q?.hang) { if (q.x - me < 125) a.slide(); } else if (q && (q.id || q.pad) && q.x - me < 110) { a.hold(true); a.jump(); up = t + 0.28; }
    }, 12);
  });
  await page.waitForFunction(() => { const a = window.game.arcade(); return a.A.t > 13 && !a.P.ground; }, null, { timeout: 60000 }); await sleep(120);
};

const PICS = {
  '01-home': { when: '2026-10-05T12:00', act: async (p) => { await p.evaluate(() => window.game.dog()); await sleep(9000); await p.waitForFunction(() => +getComputedStyle(document.querySelector('#bubble')).opacity < 0.01, null, { timeout: 15e3 }); } },
  '02-question': { world: 'fairy', act: async (p) => { await p.evaluate(() => window.game.askById('wyr-fly')); await sleep(3500); } },
  '03-wardrobe': { js: 'S.wear={head:"cowboy",face:"moustache",neck:"scarf"};', act: async (p) => { await act(p, 'collection'); await sleep(1500); } },
  '04-albums': { js: 'S.stickers=["🌸","🌻","🌷","🦋","🐞","🐝","🍀","🐣","🌈","🍓","🧁","🍩","🍭","🍪","🎂","🍦","🥷","⭐","🥋","🐉","🏮","🍙","🐚","🐬","🐠"];', act: async (p) => { await act(p, 'collection'); await p.evaluate(() => document.querySelector('.tab[data-t="stickers"]').click()); await sleep(1200); } },
  '05-beach': { quiet: true, world: 'beach', js: 'S.wear={head:"sunhat",face:"heartGlasses",neck:"lei"};', act: () => sleep(1500) },
  '06-frog': { world: 'dojo', act: async (p) => { await sleep(6000); await p.evaluate(() => window.game.frog()); await sleep(2500); await p.evaluate(() => document.querySelector('.frog').click()); await sleep(4500); } },
  '07-reward': { act: async (p) => { await p.evaluate(() => window.game.level(42)); await sleep(700); await p.evaluate(() => document.querySelector('.rv-gift').click()); await sleep(2200); } },
  '08-space': { quiet: true, world: 'space', js: 'S.wear={head:"headphones"};', act: () => sleep(1500) },
  '09-bath': { world: 'farm', js: 'S.pet.clean=35;', act: async (p) => { await act(p, 'care', 'wash'); await sleep(2200); await rub(p, 3400); } },
  '10-nest': { when: '2026-10-05T19:40', world: 'village', js: 'S.pet.energy=40;', act: async (p) => { await act(p, 'care', 'nest'); await sleep(2200); for (let i = 0; i < 3; i++) { await p.evaluate(() => document.querySelectorAll('#actions .act:not(.back)')[0]?.click()); await sleep(1500); } } },
  '11-run': { js: "S.games.level={run:'easy'}; S.worldsSeen=['garden','candy','winter','space'];", act: run },
  '12-castle': { quiet: true, when: '2026-10-05T21:30', world: 'castle', js: 'S.wear={neck:"scarf"};', act: () => sleep(1500) },
};

const want = process.argv.slice(2);
await few(want.length ? want : Object.keys(PICS), async (name) => {
  const P = PICS[name], { ctx, page, errors } = await phone({ scale: 2, when: P.when || '2026-10-05T12:00' });
  await setup(page, { level: 36, world: P.world, js: `S.settings.holidays=false; S.locSeen=['${P.world || 'garden'}']; S.badgesSeeded=true; S.badges=[]; S.dog.met=true; ${P.js || ''}` });
  await closeModals(page); await page.addStyleTag({ content: `#toast${P.quiet ? ',#bubble' : ''}{display:none!important}` }); await idle(page, 12);
  await P.act(page);
  await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 86 });
  if (errors.length) console.log(name, errors.slice(0, 2));
  await ctx.close();
}, 2);
await done();
