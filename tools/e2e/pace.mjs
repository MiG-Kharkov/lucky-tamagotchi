// One thing at a time (js/pace.js): the first minute and more of an ordinary day, of Christmas, of a hungry morning and
// of an old save with a lot waiting. She is here and only looks: nobody talks over anybody, no window opens by itself,
// there is time between two things, and what waits for her waits as a present on the grass.
import { few, phone, sleep, report } from './lib.mjs';
const R = report('pace'), SECS = +process.env.SECS || 75;
const DAYS = {
  plain: { when: '2026-11-10T16:00:00' },
  xmas: { when: '2026-12-25T11:00:00' },
  hungry: { when: '2026-11-10T08:00:00', js: 'S.pet = { hunger: 28, fun: 40, clean: 45, energy: 60, at: Date.now() };' },
  old: { when: '2026-12-28T11:00:00', js: 'S.badgesSeeded = true; S.badges = []; S.hearts = 9999; S.checkupAt = 0;' }, // badges, levels, a kept present, the doctor's bag
};
async function day(name, { when, js = '' }) {
  const { page, errors, ctx } = await phone({ when });
  await page.goto(page.base, { waitUntil: 'load' }); await page.waitForFunction(() => window.game);
  await page.evaluate((code) => {
    const S = window.game.S(), d = (n) => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    S.level = 35; S.onboarded = true; S.bg = 'garden'; S.hearts = 10; S.dog.met = true; S.days = Array.from({ length: 40 }, (_, i) => d(40 - i)); S.createdAt = Date.now() - 60 * 864e5;
    S.session = { ...S.session, activeMs: 0, lastAt: Date.now() - 20 * 3600e3, activeAt: Date.now() - 20 * 3600e3 };
    S.pet = { hunger: 65, fun: 60, clean: 70, energy: 80, at: Date.now() }; S.checkupAt = Date.now() - 2 * 864e5; S.worldsSeen = ['garden', 'beach', 'castle'];
    new Function('S', code)(S); // eslint-disable-line no-new-func
    window.game.save();
  }, js);
  await ctx.addInitScript(() => {
    const t0 = performance.now(), log = (window.__log = []), seen = {};
    addEventListener('DOMContentLoaded', () => setInterval(() => {
      const q = (s) => document.querySelector(s), on = { say: q('#bubble.show') ? (q('#bubble .b-main')?.textContent || '') : '', toast: q('#toast.show') ? q('#toast').textContent : '', window: q('.modal.show') ? 'window' : '',
        thing: [...document.querySelectorAll('.mind-thing:not(.gone), .mind-ball:not(.gone), .visitor, .frog, .surprise:not(.own), .checkup-bag')].map((e) => e.className).join(' '), own: q('.surprise.own') ? 'present' : '', ask: q('#choices:not([hidden])') ? 'question' : '' };
      for (const k in on) if (on[k] !== (seen[k] || '')) { log.push([(performance.now() - t0) / 1000, k, on[k]]); seen[k] = on[k]; }
    }, 100));
  });
  await page.reload({ waitUntil: 'load' });
  for (let i = 0; i < SECS / 15; i++) { await sleep(15000); await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); }
  const log = await page.evaluate(() => window.__log), starts = log.filter(([, k, v]) => v && k !== 'own');
  // what follows at once from another (his line with his bowl) is one thing
  const events = []; let end = -9;
  const open = {}; for (const [t, k, v] of log) { if (k === 'own') continue; const idle = !Object.values(open).some(Boolean); if (v && idle && t - end > 1.5) events.push([t, k, v]); open[k] = v; if (!Object.values(open).some(Boolean)) end = t; }
  const show = events.map(([t, k, v]) => `${t.toFixed(0)}s ${k}: ${v.slice(0, 34)}`).join(' · ');
  if (process.env.LOG) console.log(name, log.map(([t, k, v]) => `${t.toFixed(1)} ${k} ${v.slice(0, 60)}`).join('\n'));
  R.ok(!starts.some(([, k]) => k === 'window' || k === 'ask'), `${name}: no window and no question by itself`);
  R.ok(events.filter(([t]) => t < 60).length <= 4, `${name}: ${events.filter(([t]) => t < 60).length} things in the first minute (${show})`);
  R.ok(!events.some(([t]) => t > 9 && t < 12.5), `${name}: after the hello she has time to look round`);
  if (name === 'old') { R.ok(log.some(([, k, v]) => k === 'own' && v), 'old: what waits for her stands on the grass'); await page.evaluate(() => document.querySelector('.surprise.own').click()); await sleep(900); R.ok(await page.evaluate(() => !!document.querySelector('.modal.show')), 'old: a tap opens it'); }
  R.ok(!errors.length, `${name}: no errors ${errors.slice(0, 2)}`);
  await ctx.close();
}
await few(Object.entries(DAYS), ([k, o]) => day(k, o).catch((e) => R.ok(false, `${k}: ${e.message.split('\n')[0]}`)), 4);
await R.end();
