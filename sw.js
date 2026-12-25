// Offline. The whole version lives in the phone and starts from there, at once, with or without a network.
//  - files.json (tools/files.mjs) lists every file of the version with a hash of what is in it;
//  - a new version is put together in a cache of its own: files that didn't change are taken from the old one, the rest
//    are downloaded and compared with their hash; only when all of it is there does it take over. If the network drops
//    half way, the old version stays, whole, and the next start goes on from there: old and new files are never mixed;
//  - voice clips never change (their name comes from their words), so they have one cache for all versions. They come
//    after the game itself: a clip that isn't there yet is fetched when needed, or the phone's own voice says the line.
const CACHE = 'lucky-v20';
const AUDIO = 'lucky-audio-v1';
const LIST = './files.json';

const PART = './files.part.json'; // the list of a version that isn't whole yet

const each = async (list, n, fn) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); };
const sha = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', b))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 12);
// Downloads a file and looks whether it is the right one: just after a release the network may still hand out the old
// copy (an address with the hash in it asks past that copy).
async function get(url, tag, right, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(new Request(`${url}?v=${tag}${i > 1 ? '.' + i : ''}`, { cache: 'reload' }));
      if (!r.ok) throw new Error(r.status + ' ' + url);
      const b = await r.arrayBuffer();
      if (!(await right(b))) throw new Error('not this version: ' + url);
      return new Response(b, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } });
    } catch (e) { if (i >= tries) throw e; await new Promise((ok) => setTimeout(ok, 800 * i)); }
  }
}
const listOf = async (c) => (await (await c.match(LIST) || await c.match(PART))?.json().catch(() => null))?.files || {};

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const res = await get(LIST, CACHE, (b) => JSON.parse(new TextDecoder().decode(b)).build === CACHE), { files } = await res.clone().json();
    let c = await caches.open(CACHE);
    // what is in the phone already, by hash: the versions before, and what came of this one before the network dropped
    const have = new Map();
    for (const k of (await caches.keys()).filter((x) => x.startsWith('lucky-') && x !== AUDIO)) {
      const old = await caches.open(k);
      for (const [f, h] of Object.entries(await listOf(old))) if (!have.has(h) || k === CACHE) have.set(h, [old, f]);
    }
    await c.put(PART, res.clone());
    // Safari can keep a cache that was cut off half way by its name only: what is put into it is lost, and the new version
    // would never come. Then it is made anew.
    if (!(await c.match(PART))) { await caches.delete(CACHE); c = await caches.open(CACHE); await c.put(PART, res.clone()); }
    await each(Object.entries(files), 8, async ([f, h]) => {
      const was = have.get(h), hit = was && (await was[0].match(was[1]));
      if (hit && was[0] === c && was[1] === f) return;
      await c.put(f, hit || (await get(f, h, async (b) => (await sha(b)) === h)));
    });
    if ((await c.keys()).length < Object.keys(files).length) { await caches.delete(CACHE); throw new Error('files were lost on the way'); } // the next start begins again
    await c.put('./', (await c.match('./index.html')).clone());
    await c.put(LIST, res); // last: a cache with its list is a whole version
    await c.delete(PART);
    await self.skipWaiting();
  })()); // cut off half way, it keeps what has come, and the next try goes on from there
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k !== AUDIO) await caches.delete(k);
    await self.clients.claim();
    voices(); // not waited for: 60 MB can take a while, and the game is ready without them
  })());
});

let busy = false;
async function voices() {
  if (busy) return;
  busy = true;
  try {
    const a = await caches.open(AUDIO), ids = await (await (await caches.open(CACHE)).match('./audio/manifest.json')).json();
    const got = new Set((await a.keys()).map((r) => r.url.split('/').pop()));
    let lost = 0; // without a network it isn't tried a thousand times
    await each(ids.filter((id) => !got.has(id + '.mp3')), 4, (id) => lost < 12 && a.add(`./audio/${id}.mp3`).then(() => { lost = 0; }, () => { lost++; }));
    const now = new Set(ids.map((id) => id + '.mp3'));
    for (const r of await a.keys()) if (!now.has(r.url.split('/').pop())) await a.delete(r); // lines no longer in the game
  } catch { /* the next start goes on */ }
  busy = false;
}
self.addEventListener('message', (e) => { if (e.data === 'voices') e.waitUntil(voices()); });

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (/\/audio\/[0-9a-f]+\.mp3$/.test(url.pathname)) {
    e.respondWith((async () => {
      const a = await caches.open(AUDIO), hit = await a.match(url.pathname);
      if (hit) return ranged(e.request, hit);
      const res = await fetch(url.pathname);
      if (res.ok) a.put(url.pathname, res.clone());
      return ranged(e.request, res);
    })());
    return;
  }
  // the game itself: this version's own files; anything it doesn't have, from the network
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(e.request.mode === 'navigate' ? './index.html' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});

// Safari asks for sound in pieces and won't play an answer that ignores that
async function ranged(req, res) {
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || '');
  if (!m || res.status === 206) return res;
  const b = await res.arrayBuffer(), from = Number(m[1]), to = Math.min(m[2] ? Number(m[2]) : b.byteLength - 1, b.byteLength - 1);
  return new Response(b.slice(from, to + 1), { status: 206, headers: { 'content-type': 'audio/mpeg', 'content-range': `bytes ${from}-${to}/${b.byteLength}`, 'content-length': String(to - from + 1), 'accept-ranges': 'bytes' } });
}
