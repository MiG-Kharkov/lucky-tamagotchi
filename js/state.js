// Game state: storage, slow stat decay, daily limits, levels.

export const KEY = 'lucky-tamagotchi-v1';
const SNAP = 'lucky-turbo-snapshot-v1';
let wiped = false; // after a reset nothing is saved any more (otherwise pagehide would write the old state back)
const H = 3600e3;
export const FLOOR = 15;
export const MAX = 100;

// Stat change per hour
// Tuned with a daily simulation: with caring play Lucky is sad ~10% of the time (mostly before feeding),
// happy ~70%, thrilled ~18%. With careless play he is sad more often, but gently.
const RATES = {
  awake: { hunger: -6, fun: -5, clean: -3.5, energy: -3.5 },
  sleep: { hunger: -2, fun: -1.2, clean: -0.8, energy: 40 }, // (half an hour in bed is worth a nap in the nest)
};

// Mood tier: low (sad/sulky), ok, happy, max (thrilled)
export function moodTier(p) {
  const min = Math.min(p.hunger, p.fun, p.clean, p.energy);
  const care = Math.min(p.hunger, p.fun, p.clean);
  const avg = (p.hunger + p.fun + p.clean + p.energy) / 4;
  if (min < 30) return 'low';
  if (care >= 78 && p.energy >= 45 && avg >= 80) return 'max';
  if (avg >= 62) return 'happy';
  return 'ok';
}

// The most unmet need
export function lowestNeed(p) {
  return ['hunger', 'clean', 'energy', 'fun'].reduce((a, b) => (p[b] < p[a] ? b : a));
}

function fresh() {
  const now = Date.now();
  return {
    v: 5,
    createdAt: now,
    onboarded: false,
    lang: 'ru',
    pet: { hunger: 80, fun: 80, clean: 85, energy: 90, at: now },
    hearts: 0,
    level: 1,
    belt: 0,
    beltSteps: 0,
    outfit: null,
    wear: {},
    owned: [],
    stats: {},
    badges: [],
    albumsDone: [],
    worldsSeen: ['garden'],
    decorOff: [],
    layout: null,
    layoutV: 2, // decoration coordinates are in % of the background picture
    bg: 'garden',
    stickers: [],
    days: [],
    today: null,
    // Tali's visits: day and n count visits per day, lastAt is when the last one ended, giftDay is the day of his present
    dog: { name: '', met: false, forceUntil: 0, stayUntil: 0, played: false, jokes: 0, twisters: 0, day: '', n: 0, lastAt: 0, giftDay: '' },
    // Tali's jokes: heard (for the joke book) and recent (not repeated soon)
    jokes: { heard: [], recent: [] },
    // fun English: sayings Lucky acted out (at: when each was last shown) and tongue twisters
    idioms: { heard: [], at: {} },
    twisters: { heard: [], recent: [] },
    // ninja missions: stars per skill, the scroll of stamps, today's mask and animal cloud
    ninja: { skills: {}, scroll: [], mask: null, cloud: null },
    session: { activeMs: 0, lastAt: 0, activeAt: 0, napUntil: 0, warned: false },
    // strict: the parent's own limits are on: the rest after sessionMin, the day's dailyMax, games in rounds (gamesPerRound in
    // a row, a new round roundGapMin after the round's first game), and Lucky can't be woken. Off, nothing is closed to her:
    // the phone has its own limits, Lucky only suggests a break every sessionMin
    settings: { strict: false, sessionMin: 25, napMin: 30, bedtime: '22:00', wake: '07:00', sound: true, realPet: true, translate: true, gamesPerRound: 3, roundGapMin: 120, dailyMax: 120, voice: true, holidays: true, voiceUri: { ru: '', en: '' } },
    playedMs: {},
    viewMs: {},
    lastGameAt: 0,
    // the round of games going on: when its first game started and how many have been played
    round: { at: 0, n: 0 },
    // the holiday calendars: the days whose window was opened, per holiday and year ('halloween-2026')
    calendar: {},
    // the games: the difficulty chosen last for each, and per game and difficulty ('hw_zapper:easy') the best points, the
    // most stars (kept: a target that changes later takes none away) and the record from before the game itself changed.
    // rev: which change of a game (REV) this save has already been through
    games: { level: {}, best: {}, stars: {}, was: {}, rev: { ...REV } },
  };
}

// The targets the stars were counted by up to 2.2 (Easy, Normal, Hard): a save from then gets its stars by them, once.
// They are history: new targets go into the games themselves, never here
const T = (a, b, c) => ({ easy: a, normal: b, hard: c });
const SHOOT = { hw_zapper: T(6000, 8000, 10600), xm_storm: T(5000, 5800, 6900), ny_balloons: T(6000, 8400, 10800), vl_cupid: T(6200, 9600, 11500), sp_gold: T(6000, 6500, 8200), sk_splash: T(6000, 9200, 11200) };
const like = (t, ...ids) => Object.fromEntries(ids.map((id) => [id, t]));
const OLD_TARGETS = {
  catch: T(900, 1500, 2000), hop: T(1800, 2700, 3400), dig: T(340, 340, 330), run: T(3300, 4300, 5900), simon: T(360, 550, 800), xm_bells: T(360, 550, 800), bd_song: T(480, 750, 900), ny_fireworks: T(3500, 5500, 8000),
  ...SHOOT, ...like(T(550, 800, 1100), 'memory', 'hw_memory', 'ny_memory', 'vl_memory', 'ua_memory'), ...like(T(2800, 4500, 6800), 'hw_patch', 'bd_candles', 'sp_hats', 'ea_hunt'),
  ...like(T(1500, 2300, 3400), 'xm_sleigh', 'bd_gifts', 'vl_letters', 'ea_catch', 'sk_bowl', 'ua_field'), ...like(T(2800, 5500, 6500), 'sp_run', 'ea_hop', 'sk_run', 'ua_run'),
  bmem: T(1400, 1800, 2200), bchain: T(1050, 1050, 1050), bsquares: T(500, 650, 800), bwho: T(1000, 1050, 1100),
};
// A game whose length or points have changed starts a new record, and the old one is kept beside it (games.was). To do
// that to a game again one day, raise its number here
const REV = { xm_sleigh: 1, bd_gifts: 1, vl_letters: 1, ea_catch: 1, sk_bowl: 1, ua_field: 1, bmem: 1, bchain: 1, bsquares: 1, bwho: 1 };
function updateGames(G, done) {
  for (const id in REV) {
    if ((done[id] || 0) >= REV[id]) continue;
    for (const lv of ['easy', 'normal', 'hard']) { const k = id + ':' + lv; if (G.best[k] > 0) { G.was[k] = G.best[k]; delete G.best[k]; } }
    G.rev[id] = REV[id];
  }
}

function merge(base, s) {
  for (const k in s) {
    const b = base[k], v = s[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && b && typeof b === 'object' && !Array.isArray(b)) merge(b, v);
    else if (b && typeof b === 'object' && (!v || typeof v !== 'object')) continue; // a damaged part: the new game's own takes its place
    else base[k] = v;
  }
  return base;
}

// The save is a child's months of play, so it is never the only copy: the last two days' saves are kept beside it (and
// the one from before 2.0), and a copy in the phone's other storage (IndexedDB). A save that can't be read is put
// aside, not overwritten, and the newest good copy takes its place.
const DAYS = ['lucky-day-1', 'lucky-day-2'], BEFORE2 = 'lucky-before-2';
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const good = (raw) => { try { const o = JSON.parse(raw); return o && typeof o === 'object' && o.pet && o.level >= 1 ? o : null; } catch { return null; } };
function newest() {
  const raw = read(KEY);
  if (raw && good(raw)) return raw;
  if (raw) try { localStorage.setItem('lucky-broken', raw); } catch { /* no room */ }
  const copy = [SNAP, ...DAYS, BEFORE2].map(read).find((r) => r && good(r)) || null; // (SNAP: her game while Turbo is on)
  older = raw ? good(copy) || {} : null;
  return copy;
}
// the last day played and how long, as a text that sorts
const newer = (a, b) => (a.rev && b.rev && a.rev !== b.rev ? a.rev > b.rev : playedTill(a) > playedTill(b)); // rev: counts the saves
const playedTill = (o) => { const d = Object.keys(o.playedMs || {}).sort().pop() || ''; return d + String(Math.round(o.playedMs?.[d] || 0)).padStart(12, '0'); };
let older = null; // the save couldn't be read and this copy took its place: the other storage may have a later one
function keepCopies(raw) {
  try {
    if (good(raw).turbo) raw = read(SNAP); // never the copy of a game in Turbo
    if (!raw || !good(raw)) return;
    if (!read(BEFORE2)) localStorage.setItem(BEFORE2, raw);
    const today = dayKey(), at = 'lucky-day-at';
    if (read(at) === today) return;
    const last = read(DAYS[0]);
    if (last) localStorage.setItem(DAYS[1], last);
    localStorage.setItem(DAYS[0], raw);
    localStorage.setItem(at, today);
  } catch { /* no room for copies: the save itself matters more */ }
}
// the copy in the other storage
const idb = (mode, fn) => new Promise((ok) => {
  try {
    const q = indexedDB.open('lucky', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('save');
    q.onerror = () => ok(null);
    q.onsuccess = () => { const t = q.result.transaction('save', mode), r = fn(t.objectStore('save')); t.oncomplete = () => { ok(r?.result ?? null); q.result.close(); }; t.onerror = () => ok(null); };
  } catch { ok(null); }
});
let mirroredAt = 0;
const mirror = (raw) => { if (Date.now() - mirroredAt < 60e3) return; mirroredAt = Date.now(); idb('readwrite', (o) => o.put(raw, 'main')); };
// Nothing in the usual storage (cleared, or lost by the system): the other one may still have her game. True: it was
// put back, load again.
export async function rescue() {
  if (read('lucky-wiped')) return false;
  const here = older || good(read(KEY)); // (a full storage keeps an old save there while the other one has gone on)
  if (here?.turbo) return false;
  const raw = await idb('readonly', (o) => o.get('main'));
  if (!raw || !good(raw) || (here && !newer(good(raw), here))) return false;
  try { localStorage.setItem(KEY, raw); } catch {
    try { [...DAYS, 'lucky-broken'].forEach((k) => localStorage.removeItem(k)); localStorage.setItem(KEY, raw); } catch { return false; } // the copies make room for the game itself
  }
  wiped = true; // the empty game that has just started must not be saved over it
  return true;
}

export function load() {
  try {
    const raw = newest();
    if (raw) {
      keepCopies(raw);
      const saved = JSON.parse(raw);
      saved.v ??= 1;
      const S = merge(fresh(), saved);
      // decorations were placed in % of the visible scene before 1.6.1 (main.js migrateLayout converts them)
      if (!saved.layoutV) S.layoutV = 1;
      // v2: default bedtime moved from 21:00 to 22:00
      if (S.v < 2) { if (S.settings.bedtime === '21:00') S.settings.bedtime = '22:00'; S.v = 2; }
      // v3: softer limits (the phone has its own) and games in rounds. Limits still at the old defaults take the new
      // ones; anything a parent chose stays
      if (S.v < 3) {
        const st = S.settings, was = saved.settings || {};
        if (was.sessionMin === 15) st.sessionMin = 25;
        if (was.napMin === 60) st.napMin = 30;
        if (was.dailyMax === 60) st.dailyMax = 120;
        if (was.gamesPerDay) st.gamesPerRound = Math.max(3, was.gamesPerDay);
        delete st.gamesPerDay;
        S.v = 3;
      }
      // v4: no hard limits, unless a parent had made them tighter than they came
      if (S.v < 4) {
        const st = S.settings;
        if (saved.settings?.strict === undefined) st.strict = st.sessionMin < 25 || (st.dailyMax > 0 && st.dailyMax < 120) || st.gamesPerRound < 3;
        S.v = 4;
      }
      // v5: the stars are kept by themselves, so new targets can't take away what she has earned
      if (S.v < 5) {
        for (const [k, pts] of Object.entries(S.games.best)) {
          const [id, lv] = k.split(':'), target = OLD_TARGETS[id]?.[lv];
          if (target && pts > 0) S.games.stars[k] = Math.max(S.games.stars[k] || 0, pts >= target ? 3 : pts >= target * 0.55 ? 2 : 1);
        }
        S.v = 5;
      }
      updateGames(S.games, saved.games?.rev || {}); // (what the save itself says: the empty one S began as knows them all)
      heal(S);
      return S;
    }
  } catch { /* corrupted data: start over */ }
  return fresh();
}

// Two copies of the game open: the one she has left must not write its old state over the one she plays in. It stops
// saving when the other one saves, and starts again from the save when she comes back to it (main.js)
let passed = false;
export const leaveSaving = () => { passed = true; };
export const wasLeft = () => passed;

export function save(S) {
  if (wiped || passed) return;
  S.rev = (S.rev || 0) + 1;
  const raw = JSON.stringify(S);
  try { localStorage.setItem(KEY, raw); localStorage.removeItem('lucky-wiped'); } catch { /* private mode */ }
  if (!S.turbo) mirror(raw);
}

export function wipe() {
  wiped = true;
  try { [KEY, SNAP, ...DAYS, BEFORE2, 'lucky-day-at', 'lucky-broken'].forEach((k) => localStorage.removeItem(k)); localStorage.setItem('lucky-wiped', '1'); } catch { /* ignore */ }
  idb('readwrite', (o) => o.delete('main'));
}

// The parent's own password, set in the parents' area: its hash only, on this device only (kept by Start over).
// Without it the default password from config.js works.
const PARENT = 'lucky-parent-v2';
// The old per-device password (v1) was created by whoever opened the parents' area first, which could be the child.
// It is dropped, so the default and recovery passwords work again.
try { localStorage.removeItem('lucky-parent-v1'); } catch { /* ignore */ }
export function parentHash() {
  try { return JSON.parse(localStorage.getItem(PARENT))?.hash ?? null; } catch { return null; }
}
export function setParentHash(h) { try { localStorage.setItem(PARENT, JSON.stringify({ hash: h })); } catch { /* ignore */ } }

// Turbo mode: save progress before switching on, restore it when switching off
export function snapshot(S) {
  try { localStorage.setItem(SNAP, JSON.stringify({ ...S, turbo: false })); } catch { /* ignore */ }
}

export function restoreSnapshot(settings) {
  try {
    const raw = localStorage.getItem(SNAP);
    if (!raw) return false;
    localStorage.setItem(KEY, settings ? JSON.stringify({ ...JSON.parse(raw), settings }) : raw); // what a parent has set in Turbo stays set
    localStorage.removeItem(SNAP);
    wiped = true; // stop saving the current (turbo) state
    return true;
  } catch { return false; }
}

export const clamp = (v) => Math.max(FLOOR, Math.min(MAX, v));

export function dayKey(t = Date.now()) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const minOfDay = (t) => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };

export function isNight(t, st) {
  const m = minOfDay(t), b = toMin(st.bedtime), w = toMin(st.wake);
  return b > w ? (m >= b || m < w) : (m >= b && m < w);
}

export function minutesToBed(t, st) {
  let d = toMin(st.bedtime) - minOfDay(t);
  if (d < 0) d += 1440;
  return d;
}

export function nextWake(t, st) {
  const w = toMin(st.wake);
  const r = new Date(t);
  r.setHours(Math.floor(w / 60), w % 60, 0, 0);
  if (r.getTime() <= t) r.setDate(r.getDate() + 1);
  return r.getTime();
}

// The phone's date was ahead and has been put right: every time that now lies in the future comes back to now, or Lucky
// would sleep, or wait with his games and guests, till that date. Times that may lie ahead have names in …Until
export function heal(S, now = Date.now()) {
  let n = 0;
  const till = { napUntil: now + Math.max(30, S.settings.napMin) * 60e3, wakeUntil: nextWake(now, S.settings) };
  const walk = (o) => {
    for (const k in o) {
      const v = o[k];
      if (v && typeof v === 'object') walk(v);
      else if (typeof v === 'number' && v > 1.5e12 && v > (till[k] || (/Until$/.test(k) ? now + H : now + 2000))) { o[k] = /Until$/.test(k) ? 0 : now; n++; }
    }
  };
  walk(S);
  // a decoration that isn't one would stop the whole world from being drawn
  for (const [k, l] of Object.entries(S.layout || {})) if (Array.isArray(l)) S.layout[k] = l.filter((it) => it && typeof it === 'object' && it.id && Number.isFinite(it.x) && Number.isFinite(it.y)); else delete S.layout[k];
  return n;
}

// A parent can cancel the night until the morning with Wake Lucky (wakeUntil)
export const isAsleep = (S, now) => (isNight(now, S.settings) && now >= (S.session.wakeUntil || 0)) || now < S.session.napUntil;

export function applyDecay(S, now) {
  let t = S.pet.at || now;
  if (now - t > 72 * H) t = now - 72 * H;
  while (t < now) {
    const step = Math.min(10 * 60e3, now - t);
    const r = (isNight(t, S.settings) || t < S.session.napUntil) ? RATES.sleep : RATES.awake;
    for (const k in r) S.pet[k] = clamp(S.pet[k] + r[k] * step / H);
    t += step;
  }
  S.pet.at = now;
}

export function boost(S, stat, n) {
  S.pet[stat] = clamp(S.pet[stat] + n);
}

const blankDay = (k) => ({ date: k, treats: 0, games: 0, hearts: {}, missionSwap: 0, missionDone: false, careDone: false, quiz: 0,
  surprise: false, mood: null, phraseSeen: false, planDone: false, maxSaid: false, asks: 0, frog: false });

export function today(S, now = Date.now()) {
  const k = dayKey(now);
  // the phone's date set back: the day goes on as it was (no new presents and limits), under its right date.
  // A date put back by more than a month was a mistake being put right: today starts anew
  if (S.today && k < S.today.date && dayNumber(S.today.date) - dayNumber(k) <= 30) {
    const was = S.today.date;
    S.today.date = k;
    for (const o of [S.playedMs, S.viewMs]) if (o[was]) { o[k] = Math.max(o[k] || 0, o[was]); delete o[was]; }
    if (S.dog?.day === was) S.dog.day = k;
    S.days = S.days.filter((d) => d !== was);
    if (!S.days.includes(k)) S.days.push(k);
  }
  if (S.today && S.today.date === k && !S.today.filled) S.today = { ...blankDay(k), ...S.today, filled: true }; // old saves
  if (!S.today || S.today.date !== k) {
    S.today = { ...blankDay(k), filled: true };
    if (!S.days.includes(k)) S.days.push(k);
    // keep time stats for 2 weeks only
    const keys = Object.keys(S.playedMs).sort();
    while (keys.length > 14) delete S.playedMs[keys.shift()];
    const vk = Object.keys(S.viewMs).sort();
    while (vk.length > 14) delete S.viewMs[vk.shift()];
  }
  return S.today;
}

// Hearts for the next level: 25 + 10 a level up to level 30, then 150 each (the levels after 30 bring a new world
// every three levels, so they come about every day and a half instead of every three days)
export const levelNeed = (l) => (l >= 30 ? 150 : 25 + l * 10);

// Grants hearts with a daily cap per category. Returns the new levels.
export function addHearts(S, n, cat, cap) {
  const T = today(S);
  const got = T.hearts[cat] || 0;
  const give = Math.max(0, Math.min(n, cap - got));
  T.hearts[cat] = got + give;
  S.hearts += give;
  const ups = [];
  while (S.hearts >= levelNeed(S.level)) { S.hearts -= levelNeed(S.level); S.level++; ups.push(S.level); }
  return { give, ups };
}


export const missionIndex = (S, len) => (hash(S.today.date + 'm') + S.today.missionSwap) % len;
export const careIndex = (S, len) => hash(S.today.date + 'c') % len;
// something picked for the day (Lucky's wish, his favourite spot): the same all day, different the next
export const dayPick = (S, salt, len) => hash(S.today.date + salt) % len;
const dayNumber = (key) => Math.round(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / 864e5);
