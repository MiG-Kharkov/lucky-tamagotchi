// A phone with the last 1.x installed (its own worker and caches, her save) gets this version: it must arrive whole, by
// itself, with everything she has, and then work without a network.   node upgrade.mjs [commit of the old version]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, serve, phone, sleep, report } from './lib.mjs';

const { ok, end } = report('upgrade');

const OLD = process.argv[2] || '0ade47e'; // 1.21.1; a 2.x tag works too (v2.2.0)
const whole2 = /tools\/files\.mjs/.test(execFileSync('git', ['-C', ROOT, 'ls-tree', '-r', '--name-only', OLD, 'tools/'], { encoding: 'utf8' })); // from 2.0 on a version has a list of its files
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lucky-up-')), one = path.join(dir, 'one'), two = path.join(dir, 'two'), site = path.join(dir, 'site');
fs.mkdirSync(one); execFileSync('sh', ['-c', `git -C "${ROOT}" archive ${OLD} index.html manifest.webmanifest sw.js css js icons ${whole2 ? 'img' : ''} | tar x -C "${one}"`]);
fs.mkdirSync(two); for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'icons', 'img']) fs.cpSync(path.join(ROOT, f), path.join(two, f), { recursive: true });
const ids = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio/manifest.json'))).slice(0, 20);
for (const [d, n] of [[one, 'old'], [two, 'new']]) { // as the deploy does it
  fs.mkdirSync(path.join(d, 'audio')); for (const id of ids) fs.copyFileSync(path.join(ROOT, `audio/${id}.mp3`), path.join(d, `audio/${id}.mp3`)); fs.writeFileSync(path.join(d, 'audio/manifest.json'), JSON.stringify(ids));
  const sw = path.join(d, 'sw.js'), v = path.join(d, 'js/version.js');
  fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/const CACHE = '[^']+'/, `const CACHE = 'lucky-${n}'`)); fs.writeFileSync(v, fs.readFileSync(v, 'utf8').replace(/BUILD = '[^']*'/, `BUILD = '${n}'`));
}
{ const f = path.join(one, 'js/main.js'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace("if (location.protocol === 'https:') navigator", 'if (true) navigator')); } // 1.x took its worker on https only
execFileSync('node', [path.join(ROOT, 'tools/files.mjs'), two]); if (whole2) execFileSync('node', [path.join(ROOT, 'tools/files.mjs'), one]);
fs.symlinkSync(one, site);
let net = true, left = Infinity; // left: how many more files come before the network goes
const server = await serve(site, async (p, req) => { if (!net || (net === 'cut' && left-- <= 0)) { req.socket.destroy(); return false; } return true; });
const { ctx, page, errors } = await phone({ url: server.url, sw: 'allow', when: null }), url = server.url + '?debug&sw';
const until = async (fn, secs = 40) => { for (let i = 0; i < secs * 5; i++) { try { if (await fn()) return true; } catch { /* reloading */ } await sleep(200); } return false; };
const build = () => page.evaluate(async () => (await import('./js/version.js')).BUILD), keys = () => page.evaluate(() => caches.keys());
const have = () => page.evaluate(() => { const S = window.game.S(); return { level: S.level, hearts: S.hearts, total: S.totalHearts, stickers: S.stickers.length, wear: S.wearOwned?.length ?? S.owned?.length, decor: S.decor?.length, layout: S.layout?.garden?.length, belt: S.belt, bg: S.bg }; });

await page.goto(url); ok(await until(() => page.evaluate(() => !!window.game)), 'the old version is on the phone');
ok(await until(async () => (await keys()).includes('lucky-old') && await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.active?.state === 'activated'))), 'its worker and its caches ' + (await keys()));
await page.reload(); await until(() => page.evaluate(() => !!window.game && !!navigator.serviceWorker.controller));
await page.evaluate(() => { const S = window.game.S(); S.level = 36; S.onboarded = true; S.hearts = 7; S.belt = 5; S.stickers.push('🌟', '🦄'); (S.layout ||= {}).garden = [{ k: 'decor', id: 'ball', x: 33, y: 88, s: 1.4, f: true }]; window.game.save(); });
const before = await have(); errors.length = 0;

fs.unlinkSync(site); fs.symlinkSync(two, site); // the deploy
await page.reload(); const t = Date.now();
const whole = () => page.evaluate(async () => await caches.has('lucky-new') && !!(await (await caches.open('lucky-new')).match('./files.json')) && !!navigator.serviceWorker.controller); // (not its state: WebKit's page goes on saying 'activating' until the next load)
// one that takes over within 12 s of the start opens at once; a later one doesn't break into her play, it waits for the next start
// (Chrome sometimes lets the old worker go only half a minute after everything has come)
let took = 0; await until(async () => { if (!took && !(await keys()).includes('lucky-old') && await whole()) took = Date.now() - t; return (await build()) === 'new' || (took > 11e3 && Date.now() - t - took > 4000); }, 90);
const atOnce = (await build()) === 'new'; if (!atOnce && took > 11e3) await page.reload();
ok(await until(async () => (await build()) === 'new', 20), `the new version is in ${atOnce ? 'by itself' : 'with the next start'} (it took over after ${took || Date.now() - t} ms)`);
ok(await until(async () => { const k = await keys(); return k.includes('lucky-new') && !k.includes('lucky-old') && await whole(); }, 60), `whole, and the old one is cleared away: ${await keys()} (${Date.now() - t} ms)`);
await sleep(1500); // the page may start once more under the new worker
ok(await until(() => page.evaluate(() => document.body.classList.contains('ready') && !!window.game)), 'it starts');
const after = await have();
ok(Object.keys(before).every((k) => (typeof before[k] === 'number' ? after[k] >= before[k] : after[k] === before[k])), `everything of hers is there ${JSON.stringify(before)} → ${JSON.stringify(after)}`);
ok(await page.evaluate(() => { const b = window.game.S().layout.garden.find((x) => x.id === 'ball'); return b && b.x === 33 && b.y === 88 && b.s === 1.4 && b.f === true; }), 'and what she placed stands where she put it');
// a version that takes over right after the start opens at once; only a finger on the screen holds it back, the window getting the focus doesn't
for (const [what, type, opens] of [['the focus', 'focus', true], ['a touch', 'pointerdown', false]]) {
  await page.reload(); await until(() => page.evaluate(() => document.body.classList.contains('ready') && !!navigator.serviceWorker.controller)); await sleep(300);
  await page.evaluate((e) => { window.same = 1; (e === 'focus' ? window : document).dispatchEvent(new Event(e)); navigator.serviceWorker.dispatchEvent(new Event('controllerchange')); }, type).catch(() => {});
  await sleep(2500); ok((await page.evaluate(() => !window.same).catch(() => true)) === opens, `a new version just after the start and ${what}: ${opens ? 'it opens at once' : 'it waits'}`);
}
net = false; await page.reload();
ok(await until(() => page.evaluate(() => document.body.classList.contains('ready') && !!window.game)), 'without a network it starts too');
ok((await build()) === 'new', 'and it is the new one');
const bad = await page.evaluate(async () => { const out = []; for (const u of new Set([...document.querySelectorAll('image, img')].map((i) => i.getAttribute('href') || i.getAttribute('src')).filter((x) => x && !x.startsWith('data:')))) if (!(await fetch(u).catch(() => null))?.ok) out.push(u); return out; });
ok(!bad.length, 'every picture is there ' + bad.slice(0, 4)); ok(!errors.length, 'no errors ' + errors.slice(0, 3).join(' | '));
await ctx.close();

// the same step, but the network goes while the first page of the new version is on its way
net = true; fs.unlinkSync(site); fs.symlinkSync(one, site);
{
  const { ctx, page } = await phone({ url: server.url, sw: 'allow', when: null }); await page.goto(url); await until(() => page.evaluate(() => !!window.game));
  await until(async () => (await page.evaluate(() => caches.keys())).includes('lucky-old')); await sleep(800); await page.reload(); await until(() => page.evaluate(() => !!window.game && !!navigator.serviceWorker.controller));
  await page.evaluate(() => { const S = window.game.S(); S.level = 36; S.onboarded = true; window.game.save(); });
  fs.unlinkSync(site); fs.symlinkSync(two, site); net = 'cut'; left = 14;
  await page.reload().catch(() => {}); await sleep(2500);
  if (whole2) ok(await until(async () => (await build()) === 'old' && await page.evaluate(() => document.body.classList.contains('ready')), 20), 'the network goes while the new version is on its way: she plays on with the one she has'); // a 2.x phone keeps a whole version
  else ok(await page.evaluate(() => !document.body.classList.contains('ready')), 'the network goes in the middle of the first start: he is still waking up');
  net = true; await page.reload();
  const there = (p) => until(async () => (await p.evaluate(async () => (await import('./js/version.js')).BUILD)) === 'new' && await p.evaluate(() => document.body.classList.contains('ready') && window.game.S().level === 36), 25);
  // Chrome holds a version that came while the page was loading until her next start (looked at without a debugger: it starts well);
  // with Playwright on the worker that next start hangs, so here it only has to be whole and next in line. WebKit starts it at once.
  const waits = () => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state === 'installed' && !!(await (await caches.open('lucky-new')).match('./files.json')) && window.game.S().level === 36);
  const now = await there(page), next = !now && process.env.BROWSER !== 'webkit' && await waits();
  ok(now || next, `with the network back the new version ${next ? 'is whole and waits for her next start' : 'starts by itself, with her game'}`);
  async function build() { return page.evaluate(async () => (await import('./js/version.js')).BUILD); }
  await ctx.close();
}
await server.close(); fs.rmSync(dir, { recursive: true, force: true });
await end();
