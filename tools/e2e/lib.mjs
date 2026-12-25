// The harness of the browser checks: a server for the game's files (127.0.0.1 only), a phone in Chrome or WebKit with
// its clock set, a ready-made save, taps that land where a finger would, what Lucky says, page errors.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, webkit, devices } from 'playwright-core';

export const ROOT = path.resolve(import.meta.dirname, '../..');
export const SHOTS = process.env.SHOTS || path.join(import.meta.dirname, 'shots');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(SHOTS, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.webp': 'image/webp' };
// the game's files; `gate` can hold or break requests (the offline checks)
export function serve(root = ROOT, gate = null) {
  return new Promise((ready) => {
    const srv = http.createServer(async (req, res) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (gate && (await gate(p, req, res)) === false) return;
      const f = path.join(root, p.endsWith('/') ? p + 'index.html' : p);
      if (!f.startsWith(root) || path.basename(f).startsWith('.env')) { res.writeHead(403); return res.end(); }
      fs.readFile(f, (err, buf) => {
        if (err) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
        res.end(buf);
      });
    });
    srv.listen(0, '127.0.0.1', () => ready({ url: `http://127.0.0.1:${srv.address().port}/`, close: () => new Promise((r) => { srv.closeAllConnections?.(); srv.close(r); }) }));
  });
}

let browsers = {}, server = null;
export async function base() { server ||= serve(); return process.env.BASE || (await server).url; }
// a few at a time: the machine has other work too
export async function few(list, fn, n = +process.env.PAR || 3) { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); }
export async function launch(kind = process.env.BROWSER || 'chrome') {
  browsers[kind] ||= kind === 'webkit' ? webkit.launch() : chromium.launch( // one browser for all: the promise is kept, not awaited
    { channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio', '--disable-audio-output'] });
  return browsers[kind];
}

export const PHONES = {
  i15: { ...devices['iPhone 15'] },
  // as an app on the home screen: no browser bars
  i15app: { ...devices['iPhone 15'], viewport: { width: 393, height: 852 } },
  se: { ...devices['iPhone SE (3rd gen)'], viewport: { width: 375, height: 667 } },
  max: { ...devices['iPhone 15 Pro Max'], viewport: { width: 430, height: 932 } },
};

// a day with no holiday on, unless a check asks for its own
export async function phone({ when = '2026-11-10T11:00:00', device = 'i15app', browser, url, sw = 'block', reduced = false, scale } = {}) {
  const b = await launch(browser);
  const d = { ...PHONES[device] };
  delete d.defaultBrowserType;
  if (scale) d.deviceScaleFactor = scale;
  const ctx = await b.newContext({ ...d, locale: 'en-GB', timezoneId: 'Europe/Dublin', serviceWorkers: sw, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const close = ctx.close.bind(ctx);
  ctx.close = () => Promise.race([close().catch(() => {}), sleep(4000)]);
  if (when) { await ctx.clock.install({ time: new Date(when) }); await ctx.clock.resume(); }
  await ctx.addInitScript(() => {
    window.__robot = [];
    if (window.speechSynthesis) window.speechSynthesis.speak = (u) => { if (u.text !== '.') window.__robot.push(u.text); };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('page: ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|AudioContext encountered an error from the audio device/.test(m.text())) errors.push('console: ' + m.text().slice(0, 300)); });
  page.base = (url || (await base())) + '?debug';
  return { ctx, page, errors };
}

// a child some way into the game: the level's things are hers, the first windows are behind her
export async function setup(page, { level = 35, world = 'garden', js = '' } = {}) {
  await page.goto(page.base, { waitUntil: 'load' });
  await page.waitForFunction(() => window.game, null, { timeout: 15000 });
  await page.evaluate(([lv, w, code]) => {
    const S = window.game.S();
    S.level = lv; S.onboarded = true; S.bg = w; S.lang = 'en'; S.hearts = 0;
    S.pet = { hunger: 75, fun: 75, clean: 80, energy: 85, at: Date.now() };
    S.today.greeted = true; S.surpriseAt = Date.now();
    // eslint-disable-next-line no-new-func
    new Function('S', code)(S);
    window.game.save();
  }, [level, world, js]);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.game, null, { timeout: 15000 });
  await sleep(900);
  await closeModals(page);
}
export async function closeModals(page, n = 10) {
  for (let i = 0; i < n; i++) {
    const open = await page.evaluate(() => { const b = document.querySelector('.modal.show .pw-cancel') || document.querySelector('.modal.show .btn:not(:disabled), .modal.show button:not(:disabled)'); if (b) b.click(); return !!document.querySelector('.modal.show'); });
    if (!open) return;
    await sleep(450);
  }
}
export const now = (page) => page.evaluate(() => window.game.now());
export async function idle(page, max = 40) {
  for (let i = 0; i < max; i++) {
    const n = await now(page);
    if (!n.chain && !n.busy && !n.ask && n.mode === 'main' && !n.modalOpen && !n.sheetOpen) return true;
    await sleep(350);
  }
  return false;
}
export const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png'), scale: 'css' });
// a point of the element that a finger can really touch (nothing on top of it)
export const hitPoint = (page, sel) => page.evaluate((s) => {
  for (const el of document.querySelectorAll(s)) {
    const r = el.getBoundingClientRect();
    for (const fy of [0.5, 0.35, 0.65, 0.2, 0.8]) for (const fx of [0.5, 0.35, 0.65, 0.2, 0.8]) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      if (x < 1 || y < 1 || x > innerWidth - 1 || y > innerHeight - 1) continue;
      const t = document.elementFromPoint(x, y);
      if (t && (t === el || el.contains(t) || t.closest(s) === el)) return [x, y];
    }
  }
  return null;
}, sel);
export const tapAt = (page, p) => page.touchscreen.tap(p[0], p[1]);
export async function tap(page, sel) { const p = await hitPoint(page, sel); if (!p) return false; await tapAt(page, p); return true; }
export const robot = (page) => page.evaluate(() => window.__robot.splice(0));

export async function done() {
  const all = Object.values(browsers); browsers = {};
  await Promise.race([Promise.all(all.map((b) => b.then((x) => x.close()).catch(() => {}))), sleep(4000)]);
  await Promise.race([server?.then((x) => x.close()), sleep(500)]); server = null;
  setTimeout(() => process.exit(process.exitCode ?? 0), 100); // a browser that won't close must not keep the run alive
}
// a run of checks: ok(condition, what), then the verdict as the exit code
export function report(name) {
  const fails = [];
  return {
    ok(c, m) { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails.push(m); },
    async end() { await done(); console.log(fails.length ? `\n${name}: ${fails.length} FAILED` : `\n${name}: ALL OK`); process.exit(fails.length ? 1 : 0); },
  };
}
