// Nothing she has earned may be lost: games saved by earlier versions are opened with this one, and everything in the
// save is compared. The old versions come from their git tags (into a temporary folder).
//   node tools/e2e/saves.mjs [v1.10.1 v1.14.1 …]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { serve, ROOT, phone, sleep, closeModals, idle, shot, report } from './lib.mjs';

const want = process.argv.slice(2);
const TAGS = want.length ? want : ['v1.7.0', 'v1.10.1', 'v1.14.1', 'v1.19.0', 'v1.21.1', 'v2.2.0', 'v2.3.0', 'v2.4.0', 'v2.4.1'];
const R = report('saves');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lucky-saves-'));

// a rich game, made of what that version itself has
const fill = async (page) => page.evaluate(async () => {
  const S = window.game.S(), i = await import('./js/i18n.js'), w = await import('./js/wardrobe.js').catch(() => ({}));
  Object.assign(S, { level: 24, hearts: 31, belt: 3, beltSteps: 1, onboarded: true, bg: 'castle', lang: 'en' });
  S.worldsSeen = ['garden', 'dojo', 'candy', 'castle', 'beach'];
  const st = i.STICKERS || (await import('./js/content.js').catch(() => ({}))).STICKERS || [];
  S.stickers = st.slice(0, 37).map((x) => (typeof x === 'string' ? x : x.id));
  S.owned = (w.WEAR || i.WEAR || []).filter((x) => x.rarity).slice(0, 6).map((x) => x.id);
  S.jokes.heard = ['a1', 'x2']; if (S.idioms) S.idioms.heard = ['rain']; if (S.twisters) S.twisters.heard = ['t1'];
  S.stats = { ...S.stats, feed: 211, pet: 1040, games: 88, washes: 40 };
  S.days = Array.from({ length: 60 }, (_, k) => new Date(Date.now() - (60 - k) * 864e5).toISOString().slice(0, 10));
  if (S.ninja) S.ninja.skills = { speed: 9, balance: 4 }; S.dog = { ...S.dog, name: 'Tali', met: true, jokes: 12 };
  if (S.games?.best) S.games.best = { 'hw_zapper:easy': 21, 'catch:normal': 1500, 'catch:hard': 1200, 'bmem:easy': 1500, 'bwho:hard': 700, 'xm_sleigh:easy': 900, 'hop:hard': 3000, 'run:easy': 3400 };
  if (S.games?.stars && S.v >= 5) S.games.stars = { 'hop:hard': 2, 'run:easy': 3 }; // from here on a game keeps its stars itself
  if (S.v >= 6) for (const k in S.games.best) if (!/^(hop|run):/.test(k)) delete S.games.best[k]; // 2.4.1 has already let the old games go
  S.today.greeted = true; S.surpriseAt = Date.now();
  if (S.dreams) S.dreams = ['cloud']; if (S.fluff !== undefined && typeof S.fluff === 'number') S.fluff = 7;
  window.game.save();
});
// her own arrangement: one thing moved and turned, one sticker put down
const arrange = (page) => page.evaluate(() => {
  const S = window.game.S(), l = S.layout?.[S.bg];
  if (l?.length) { Object.assign(l[0], { x: 41.5, y: 81.5, s: 1.3, f: 1 }); l.push({ k: 'emoji', id: '🌷', x: 22, y: 88, s: 1, f: 0, z: 9 }); }
  window.game.save();
});
const read = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('lucky-tamagotchi-v1')));

// what is in the old save and not (or less) in the new one
const GONE = /^((hw|xm|ny|vl|sp|ea|bd|sk|ua)_\w+|catch|bmem|bchain|bsquares)(:|$)/;
const LOOSE = /^(settings\.(napMin|gamesPerDay)$|today|session|pet|v$|playedMs|viewMs|layoutV|round|lastGameAt|dog\.(day|n|lastAt|forceUntil|stayUntil))/;
function lost(a, b, at = '', out = []) {
  for (const k of Object.keys(a)) {
    const p = at ? `${at}.${k}` : k, x = a[k], y = b?.[k];
    if (LOOSE.test(p) || /^games\.(best|was|rev)/.test(p) || (/^games\./.test(p) && GONE.test(k))) continue;
    if (Array.isArray(x)) {
      if (p.startsWith('layout.')) { if (!Array.isArray(y) || y.length < x.length) out.push(`${p}: ${x.length} → ${y?.length}`); else x.forEach((it) => { if (it.f && !y.some((q) => q.id === it.id && q.x === it.x && q.y === it.y && q.s === it.s)) out.push(`${p}: her ${it.id} moved`); }); }
      else { const miss = x.filter((q) => !(y || []).some((r) => JSON.stringify(r) === JSON.stringify(q))); if (miss.length) out.push(`${p}: without ${JSON.stringify(miss).slice(0, 80)}`); }
    } else if (x && typeof x === 'object') lost(x, y, p, out);
    else if (typeof x === 'number' ? !(y >= x) : x !== null && x !== '' && y !== x) out.push(`${p}: ${x} → ${y}`);
  }
  return out;
}

async function check(tag) {
  const dir = path.join(tmp, tag);
  fs.mkdirSync(dir);
  execFileSync('/bin/sh', ['-c', `git -C "${ROOT}" archive ${tag} | tar -x -C "${dir}"`]);
  let root = dir; // one address, two versions: the save stays in the phone
  const old = await serve(dir), now = await serve(ROOT);
  const srv = await serve(dir, async (p, req, res) => { const r = await fetch((root === dir ? old.url : now.url).replace(/\/$/, '') + p); res.writeHead(r.status, { 'content-type': r.headers.get('content-type') || 'text/plain', 'cache-control': 'no-store' }); res.end(Buffer.from(await r.arrayBuffer())); return false; });
  const { page, errors, ctx } = await phone({ url: srv.url });
  await page.goto(page.base, { waitUntil: 'load' });
  await page.waitForFunction(() => window.game, null, { timeout: 25000 });
  await fill(page); await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.game, null, { timeout: 25000 });
  await sleep(700); await closeModals(page); await arrange(page); await page.reload({ waitUntil: 'load' }); await sleep(900);
  const a = await read(page);
  await page.goto('about:blank');
  errors.length = 0; root = ROOT;
  await page.goto(page.base, { waitUntil: 'load' });
  await page.waitForFunction(() => window.game && document.querySelector('#lucky')?.childElementCount, null, { timeout: 25000 });
  await sleep(1200);
  const kept = await page.evaluate(() => localStorage.getItem('lucky-before-2') !== null);
  await closeModals(page); await idle(page, 10); await page.evaluate(() => window.game.save());
  const b = await read(page), bad = lost(a, b);
  // the records and stars of the games that are still played are hers; Bunny Detective began a new record, and the games
  // that are gone have left nothing
  if (a.games?.best) { const g = b.games, k = Object.keys(a.games.best).filter((x) => !GONE.test(x) && !/^bwho/.test(x)); R.ok(k.length > 0 && k.every((x) => g.best[x] >= a.games.best[x]) && !g.was && !Object.keys({ ...g.best, ...g.stars, ...g.level }).some((x) => GONE.test(x)) && g.stars['hop:hard'] === 2 && g.stars['run:easy'] === 3 && (/^v2\.[34]/.test(tag) || g.stars['bwho:hard'] === 2), `${tag}: her stars and records are hers: ${JSON.stringify(g.stars)} ${JSON.stringify(g.best)}`); }
  R.ok(!bad.length, `${tag}: nothing is lost (${Object.keys(a).length} parts, level ${a.level} → ${b.level}, hearts ${a.hearts} → ${b.hearts})${bad.length ? '\n      ' + bad.join('\n      ') : ''}`);
  if (/^v1/.test(tag)) R.ok(kept, `${tag}: the save from before 2.0 is kept beside the new one`);
  // through the worlds she had: each opens with her things in it
  const n = await page.evaluate(async () => { const S = window.game.S(), out = []; for (const w of S.worldsSeen) { window.game.showPlace(w, w); await new Promise((r) => setTimeout(r, 350)); out.push([w, (S.layout[w] || []).length, document.querySelectorAll('#decor > *, #decorFront > *').length]); } return out; });
  R.ok(n.every(([, inSave, onScreen]) => onScreen >= inSave), `${tag}: her things stand in every world ${JSON.stringify(n)}`);
  if (process.env.PICS) await shot(page, 'save-' + tag);
  R.ok(!errors.length, `${tag}: no errors ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close(); await Promise.all([srv.close(), old.close(), now.close()]);
}
await Promise.all(TAGS.map(check)).catch((e) => R.ok(false, e.message.split('\n')[0]));
fs.rmSync(tmp, { recursive: true, force: true });
await R.end();
