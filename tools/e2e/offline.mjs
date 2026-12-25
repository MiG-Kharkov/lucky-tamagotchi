// Offline and updates, as they happen on the phone: the first visit, no network at all, a network that hangs, a new
// version, an update cut off half way, a broken save, a storage wiped by the system.   node offline.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { serve, phone, sleep, report, ROOT, shot } from './lib.mjs';

const { ok, end } = report('offline');
const site = fs.mkdtempSync(path.join(os.tmpdir(), 'lucky-site-'));
// a small site as the deploy makes it (a few voice clips are enough)
for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'icons', 'img']) fs.cpSync(path.join(ROOT, f), path.join(site, f), { recursive: true });
fs.mkdirSync(path.join(site, 'audio'));
const ids = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio/manifest.json'))).slice(0, 24);
for (const id of ids) fs.copyFileSync(path.join(ROOT, 'audio', id + '.mp3'), path.join(site, 'audio', id + '.mp3'));
fs.writeFileSync(path.join(site, 'audio/manifest.json'), JSON.stringify(ids));
const release = (n) => {
  const sw = path.join(site, 'sw.js'), v = path.join(site, 'js/version.js');
  fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/const CACHE = '[^']+'/, `const CACHE = 'lucky-${n}'`));
  fs.writeFileSync(v, fs.readFileSync(v, 'utf8').replace(/BUILD = '[^']*'/, `BUILD = '${n}'`));
  execFileSync('node', [path.join(ROOT, 'tools/files.mjs'), site]);
};
release('one');
let net = 'up', cut = null, asked = 0, stale = null;
const server = await serve(site, async (p, req, res) => {
  asked++;
  if (net === 'down') { req.socket.destroy(); return false; }
  if (net === 'hang') return new Promise(() => {}); // never answers
  if (cut && cut(p)) { req.socket.destroy(); return false; }
  if (stale?.[p]) { res.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'application/json' }); res.end(stale[p]); return false; } // the network's old copy
  return true;
});
const { ctx, page, errors } = await phone({ url: server.url, sw: 'allow', when: null });
const url = server.url + '?debug&sw';
const caches_ = () => page.evaluate(async () => { const o = {}; for (const k of await caches.keys()) o[k] = (await (await caches.open(k)).keys()).length; return o; });
const until = async (fn, secs = 20) => { for (let i = 0; i < secs * 5; i++) { try { if (await fn()) return true; } catch { /* the page is reloading */ } await sleep(200); } return false; };
const build = () => page.evaluate(async () => (await import('./js/version.js')).BUILD);
const started = () => page.waitForFunction(() => window.game && document.body.classList.contains('ready'), null, { timeout: 15000 }).then(() => true, () => false);

await page.goto(url); await started();
ok(await until(async () => { const c = await caches_(); return c['lucky-one'] > 100 && c['lucky-audio-v1'] >= ids.length; }), 'first visit: the whole game and the voices are in the phone ' + JSON.stringify(await caches_()));
await page.evaluate(() => { const S = window.game.S(); S.level = 36; S.onboarded = true; window.game.save(); });

net = 'down'; errors.length = 0;
await page.reload(); ok(await started(), 'no network: the game starts');
const broken = await page.evaluate(() => [...document.querySelectorAll('image')].length);
const pics = await page.evaluate(async () => { const u = [...new Set([...document.querySelectorAll('image')].map((i) => i.getAttribute('href')))]; const bad = []; for (const x of u) { const r = await fetch(x).catch(() => null); if (!r?.ok) bad.push(x); } return [u.length, bad]; });
ok(broken > 10 && !pics[1].length, `no network: all ${pics[0]} pictures on the screen are there ${pics[1].join(' ')}`);
ok(await page.evaluate(() => window.game.S().level === 36), 'no network: her level is there');
ok(!errors.length, 'no network: no errors ' + errors.slice(0, 3).join(' | '));

// as quick as without a network at all: nothing may wait for an answer that never comes
const start = async () => { const t = Date.now(); await page.reload(); return (await started()) ? Date.now() - t : 1e6; };
const quick = await start(); net = 'hang'; const hung = await start();
ok(hung < quick * 1.6 + 1000, `a network that never answers: started in ${hung} ms (${quick} without a network)`);

// a new version whose download breaks: the old one stays, whole; what has come is kept for the next try
const whole = (n) => page.evaluate(async (k) => !!(await (await caches.open(k)).match('./files.json')), 'lucky-' + n);
net = 'up'; const old = fs.readFileSync(path.join(site, 'js/art.js'), 'utf8'), oldList = fs.readFileSync(path.join(site, 'files.json'), 'utf8');
for (const f of ['js/art.js', 'js/i18n.js', 'js/dig.js', 'css/games.css']) fs.appendFileSync(path.join(site, f), '\n/* changed */\n'); release('two');
cut = (p) => p.endsWith('js/art.js');
await page.reload(); await started(); await sleep(9000);
ok((await build()) === 'one' && !(await whole('two')), 'an update cut off half way: the old version goes on');
net = 'down'; await page.reload(); ok(await started(), '…and it still starts without a network'); net = 'up';

// just after a release the network may still hand out an old file, or the old list: that is not taken for the new version
cut = null; stale = { '/js/art.js': old }; await page.reload(); await started(); await sleep(9000);
ok((await build()) === 'one' && !(await whole('two')), 'an old copy from the network is not taken for a new file');
stale = { '/files.json': oldList }; await page.reload(); await started(); await sleep(9000);
ok((await build()) === 'one' && !(await whole('two')), '…nor the old list for the new one'); stale = null;

// the download works: the new version takes over by itself, and only what is still missing is downloaded
const pulled = new Set(); cut = (p) => { pulled.add(p); return false; }; await page.reload();
ok(await until(async () => (await build()) === 'two'), 'the next start: the new version is in');
const again = ['/js/i18n.js', '/js/dig.js', '/css/games.css'].filter((f) => pulled.has(f)); cut = null;
// (WebKit sometimes loses what had come: sw.js then makes the cache anew, and all that changed is downloaded once more)
ok(pulled.has('/js/art.js') && (!again.length || process.env.BROWSER === 'webkit'), `it went on from where it was cut off (again: ${again.join(' ') || 'nothing'}; asked: ${[...pulled].length})`);
ok(await until(async () => Object.keys(await caches_()).filter((k) => k !== 'lucky-audio-v1').join() === 'lucky-two'), 'the old version is cleared away');
ok(await until(() => page.evaluate(() => window.game.S().level === 36)), 'her game went on through the update');
await started(); await sleep(500);

// the save
await page.evaluate(() => localStorage.setItem('lucky-save-v2', '{"level":36,"pet"')).catch(() => {});
const key = await page.evaluate(() => Object.keys(localStorage).join(' '));
const main = await page.evaluate(() => Object.keys(localStorage).find((k) => { try { return JSON.parse(localStorage.getItem(k))?.pet && !/day|before/.test(k); } catch { return false; } }));
await page.route('**/*', (r) => r.continue());
await page.evaluate((k) => { window.game.S = null; window.addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true); const raw = localStorage.getItem(k); Object.defineProperty(document, 'hidden', { get: () => false }); localStorage.setItem(k, raw.slice(0, 200)); }, main);
await page.goto('about:blank'); await page.goto(server.url + 'manifest.webmanifest');
await page.evaluate((k) => localStorage.setItem(k, localStorage.getItem(k).slice(0, 200)), main);
await page.goto(url); await started();
ok(await page.evaluate(() => window.game.S().level === 36), `a broken save: the last good copy is used (${main}; ${key})`);
await sleep(300); await page.goto(server.url + 'manifest.webmanifest');
await page.evaluate(() => localStorage.clear());
await page.goto(url); await started();
ok(await until(async () => page.evaluate(() => window.game?.S()?.level === 36), 8), 'the storage was wiped: the other copy brings her game back');
await ctx.close(); await server.close(); fs.rmSync(site, { recursive: true, force: true });
await end();
