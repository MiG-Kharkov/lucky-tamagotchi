// Cake Tower: a cake layer swings on a hook, a tap lets it go. What hangs over the edge is cut off and tumbles down to Tali,
// who never does the same thing with it twice. Right in the middle: it snaps into place, the chime climbs with every one in
// a row, and from the third on the tower grows wide again. Every fifth layer (on Hard every fourth) is a special one. It
// ends by itself, when the tower has become too thin (or a layer missed it for the second time): a cherry on top, and a
// look at the whole of it.
//   the rules (newTower, step, drop) know nothing of the screen, so they can be played by a machine; run(ctx) draws them
import { core, playSfx, clamp, rnd, one, peek } from './arcade.js';
import { image, bake, paint } from './gamekit.js';
import { air, visitor, visitPics } from './season.js';
import { SPRITES } from './sprites.js';
import { dogSvg } from './chars.js';

export const TOWER_LINES = {
  go: ['Строим самый высокий торт в мире!', "Let's build the tallest cake in the world!"],
  row: ['Ровно-ровно! Вот это глаз!', 'Perfectly straight! Great eye!'],
  hat: ['Тали, это не шляпа!', "Tali, that's not a hat!"],
  caught: ['Тали поймал! Бросай обратно!', 'Tali caught it! Throw it back!'],
  sunset: ['Наш торт дорос до заката!', 'Our cake has reached the sunset!'],
  stars: ['Наш торт достаёт до звёзд!', 'Our cake is touching the stars!'],
  above: ['Мы выше облаков! Где же потолок?', 'We\'re above the clouds! Is there a ceiling?'],
  record: ['Выше всех! Новый рекорд!', 'The tallest ever! A new record!'],
  cherry: ['И вишенка на торте!', 'And the cherry on top!'],
};

// ---------- the rules, free of the screen ----------
// lengths in px of a phone 390 wide, times in seconds, x from the middle of the plate. perfect: how near the middle counts
// as perfect; period: how long the first swing takes, times quick for every layer, never less than least; every: which
// layers are special (the fifth, the tenth…); sleepy: the hook that nods off is among them
export const WIDE = 190, STEP = 33, PLATE = 224, AMP = 95, FALL = 0.25, THIN = 28;
export const RULES = {
  easy: { perfect: 11, period: 3.5, least: 1.9, quick: 0.976 },
  normal: { perfect: 8, period: 3.2, least: 1.5, quick: 0.972 },
  hard: { perfect: 6, period: 2.8, least: 1.2, quick: 0.966, every: 4, sleepy: true },
};
export const PERFECT_PTS = (row) => 20 + 5 * Math.min(row - 1, 6), PTS = 10;
// quick: swings quicker; wind: gusts push it aside; small: a little one, it puffs up when all of it lands on the tower;
// giant: covers everything, and the tower grows; sleepy (Hard): at each end of its swing the hook falls asleep, never over
// the tower and never on the way in, so one can't tap to a beat and has to look. Twice the points for all of them
// (NAP: how long it sleeps, at least and more by chance; WAKE: so long before it goes on it opens its eyes and shakes itself)
export const NAP = [0.45, 0.6], WAKE = 0.22;
const KINDS = ['quick', 'wind', 'small', 'giant'], SIZE = { giant: 1.35, small: 0.62 };

export function newTower(level, rand = Math.random, tune = {}) {
  return { lv: { ...(RULES[level] || RULES.normal), ...tune }, rand, n: 0, list: [], top: { x: 0, w: PLATE, plate: true }, high: 0, ph: -Math.PI / 2, per: 3, cx: 0, nap: 0, gust: 0, blow: 0, way: 1, row: 0, best: 0, misses: 0, tossed: false, points: 0, over: '', hang: null, fall: null, wait: 0.35, t: 0, ev: [], bag: null };
}
function kindOf(T, n) {
  if (n % (T.lv.every || 5)) return '';
  const kinds = T.lv.sleepy ? [...KINDS, 'sleepy'] : KINDS, mix = (a) => a.map((k) => [T.rand(), k]).sort((p, q) => p[0] - q[0]).map((q) => q[1]);
  if (!T.bag) T.bag = [...mix(kinds.filter((k) => k !== 'giant')), 'giant']; // the big one comes first, for a laugh
  else if (!T.bag.length) T.bag = mix(kinds);
  return T.bag.pop();
}
export function drop(T) {
  if (!T.hang || T.hang.in < 0.7 || T.over) return false;
  T.fall = T.hang; T.hang = null; T.fall.t = 0;
  return true;
}
export function step(T, dt) {
  const { lv } = T, kind = (T.hang || T.fall)?.kind;
  T.t += dt;
  // far up it goes on getting quicker, so that every tower has an end
  const goal = Math.max(lv.least * 0.985 ** Math.max(0, T.n - 40), lv.period * lv.quick ** T.n) * (kind === 'quick' ? 0.66 : 1);
  T.per += (goal - T.per) * Math.min(1, dt * 5);
  // the swing never jumps: only its pace changes; the sleepy hook stops where it turns back anyway
  const half = (ph) => Math.floor(ph / Math.PI - 0.5), was = half(T.ph);
  if (kind === 'sleepy' && T.hang && T.nap > 0) T.nap -= dt; else { T.ph += (Math.PI * 2 / T.per) * dt; T.nap = kind === 'sleepy' && T.hang?.in >= 1 && half(T.ph) !== was ? NAP[0] + T.rand() * NAP[1] : 0; }
  T.cx += (T.top.x - T.cx) * Math.min(1, dt * 3);
  T.blow = kind === 'wind' ? T.blow + dt : 0;
  T.gust += ((kind === 'wind' ? 34 * Math.max(0, Math.sin(T.blow * 2.4)) * T.way : 0) - T.gust) * Math.min(1, dt * 6);
  if (T.hang) { T.hang.in = Math.min(1, T.hang.in + dt / 0.3); T.hang.x = T.cx + AMP * Math.sin(T.ph) + T.gust; }
  if (T.fall && (T.fall.t += dt) >= FALL) land(T);
  if (!T.hang && !T.fall && !T.over && (T.wait -= dt) <= 0) {
    const n = T.n + 1, k = kindOf(T, n), sc = SIZE[k] || 1;
    T.way = T.rand() < 0.5 ? -1 : 1;
    T.hang = { n, kind: k, sc, w: Math.min(WIDE, T.top.w) * sc, x: T.cx + AMP * Math.sin(T.ph), in: 0 };
    T.ev.push({ t: 'new', kind: k });
  }
}
function land(T) {
  const { lv, top } = T, f = T.fall, dx = f.x - top.x, base = top.plate ? WIDE : top.w;
  const a = Math.max(f.x - f.w / 2, top.x - top.w / 2), b = Math.min(f.x + f.w / 2, top.x + top.w / 2), on = b - a;
  T.fall = null; T.wait = 0.1;
  if (on <= 0) { // past the tower: Tali throws it back once
    T.row = 0; T.misses++;
    if (f.kind) T.bag.push(f.kind);
    if (T.tossed) T.over = 'miss'; else { T.tossed = true; T.wait = 1.45; }
    T.ev.push({ t: 'miss', f, last: !!T.over, side: Math.sign(dx) });
    return;
  }
  const perfect = Math.abs(dx) <= lv.perfect, whole = f.kind === 'giant' && on >= base - 0.5;
  let x = top.x, w = base, grow = 0;
  let left = Math.max(0, a - f.x + f.w / 2), right = Math.max(0, f.x + f.w / 2 - b); // what hangs over
  if (perfect) { T.row++; T.best = Math.max(T.best, T.row); left = right = Math.max(0, f.w - base) / 2; } else if (!whole) {
    T.row = 0;
    if (f.kind === 'small') { w = base - left - right; x = top.x + (left - right) / 2; } else { w = on; x = (a + b) / 2; }
  }
  if (left < 0.5) left = 0; if (right < 0.5) right = 0;
  const cut = perfect || whole ? 0 : left + right;
  T.misses = cut ? T.misses + 1 : 0;
  if ((perfect && T.row >= 3) || whole) { grow = clamp(WIDE - w, 0, 18); w += grow; }
  T.n++;
  const pts = (perfect ? PERFECT_PTS(T.row) : PTS) * (f.kind ? 2 : 1);
  T.points += pts; T.high += STEP * (f.kind === 'giant' ? 1.35 : 1);
  T.top = { x, w };
  const q = { ...f, was: { x: f.x, w: f.w, sc: f.sc, on }, x, w, sc: f.kind === 'small' ? 1 : f.sc, y: T.high - STEP * (f.kind === 'giant' ? 1.35 : 1) };
  T.list.push(q);
  if (w < THIN) T.over = 'thin';
  T.ev.push({ t: 'land', q, perfect, cut, left, right, pts, grow });
}

// ---------- the pictures ----------
const FILE = (n) => (SPRITES.games?.[n] ? `img/games/${n}.webp` : null);
const LAYERS = ['lay-sponge', 'lay-straw', 'lay-choco', 'lay-mint', 'lay-blueberry', 'lay-honey'];
const COLOR = { sponge: ['#FFF1CF', '#F3B95F'], straw: ['#FF7AA5', '#FFC1D3'], choco: ['#5A2B1C', '#A8673A'], mint: ['#DDFBEE', '#7FDDBB'], blueberry: ['#6B55E0', '#B7A9FA'], honey: ['#F5A033', '#C97F35'], halloween: ['#FF8A3C', '#5E3524'], christmas: ['#FFFFFF', '#C0713A'], newyear: ['#FFC94A', '#2B3A94'], birthday: ['#FF8FBE', '#FFFFFF'], valentine: ['#FFF5EA', '#D7283C'], patrick: ['#3FC065', '#C6F09A'], easter: ['#FFFDF8', '#C9B4FF'], songkran: ['#FFC74D', '#FFFFFF'], ukraine: ['#4B93F2', '#FFDC3C'] };
const colors = (id) => COLOR[id.slice(4)] || COLOR.sponge;
// a layer's picture is 400 × 96, two of its px to one of ours; the front of its top begins 14 px under the back edge, so
// the next one stands there (STEP is 66 of them)
const PIC = 400, TALL = 48;
// Tali as he looks at us, one picture for every face; kept, they are the same in every game
let dogs = null;
const HAT = '<g><path d="M66 52 q-16 -8 -8 -24 q8 -14 24 -8 q18 -18 36 0 q16 -6 24 8 q8 16 -8 24 z" fill="#fff" stroke="#E3D9EA" stroke-width="2"/><path d="M66 50 h68 v15 q-34 9 -68 0z" fill="#FFF6FB" stroke="#E3D9EA" stroke-width="2"/></g>';
const taliPics = () => (dogs ||= { ...Object.fromEntries(['ok', 'happy', 'sleep', 'surprised', 'sad'].map((f) => [f, bake(dogSvg({ face: f }))])), chef: bake(dogSvg({ face: 'happy', wear: HAT })) });

// what the sky is by the number of layers; the first one is the world's own
const SKY = [
  { at: 0, c: ['#4DA6EE', '#A9DBFA'] },
  { at: 10, c: ['#6B5FB5', '#FF9E8B'], say: 'sunset' },
  { at: 20, c: ['#0E1238', '#3A3A86'], say: 'stars' },
  { at: 30, c: ['#090726', '#5A3FA0'], say: 'above' },
];
const hex = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).map(Number));
const mix = (a, b, k) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`; };
const soft = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const spring = (k) => (k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(k * 13));
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24]; // the chime of a row climbs the scale
const FIRST = 14; // what Tali has built: the first height to beat

export function run(ctx) {
  const game = {}, A = core(ctx, game), T = newTower(ctx.level), airy = air(A, ctx), V = visitor(A, ctx);
  const world = ctx.stage.parentNode.querySelector('.game-world');
  const top0 = (getComputedStyle(document.querySelector('#app')).getPropertyValue('--sky-top').trim().match(/^#[0-9a-f]{6}$/i) || [SKY[0].c[0]])[0];
  const me = { ok: bake(ctx.svgOk), happy: bake(ctx.svgHappy), sad: bake(ctx.svgSad) }, dog = taliPics();
  const pics = {}; for (const n of [...LAYERS, ...ctx.skin.layers, 'tower-plate', 'tower-hook', 'tower-cherry']) if (FILE(n)) pics[n] = image(FILE(n));
  const cloud = image('img/run/pad-cloud.webp'), [f0, f1, f2, moon, p0, p1, p2, nebula] = SKYPICS.map((f) => image(f)), far = [f0, f1, f2], planets = [p0, p1, p2];
  const stars = Array.from({ length: 80 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(0.6, 1.9), d: rnd(0.05, 0.2), ph: rnd(0, 6) }));
  const record = ctx.at || 0, mark = record || FIRST; // the flag beside the tower: her tallest one, or Tali's
  let S = 0, k = 1, gy = 0, zoom = 1, cx = 0, idle = 0, ended = false, passed = false, zone = 0, lastSaid = -20, saidKey = '', sign = null, ripple = null, hatSaid = false, nextId = null, wind = 0, taps = 0, pressed = false, sag = 0, dozing = false;
  if (record) ctx.learn('tap'); // she has built towers before
  let deck = [], end = null, beat = 0;
  const rings = [], glow = { t: 9 }, pieces = [], pile = [], streaks = Array.from({ length: 9 }, () => ({ x: Math.random(), y: Math.random(), v: rnd(0.9, 1.5), l: rnd(40, 90) }));
  const L = { jump: 0, high: 0, face: 'ok', faceT: 0 };
  const D = { x: 0, act: '', t: 0, wear: [], cream: null, jump: 0, goal: null, zz: 0, came: false };
  game.resize = () => { k = A.k; gy = A.H * 0.885; D.x ||= home(); };
  const size = () => 90 * k, home = () => A.W - 47 * k, feet = () => A.H * 0.945 - lift() * 14 * k;
  const lift = () => soft(S / (70 * k)); // 0: they stand on the grass, 1: on their clouds
  const Y = (u) => gy - 81 * k + S - u * k, X = (x) => A.W / 2 + (x - cx) * k;
  const say = (key) => { if (A.t - lastSaid < 10 || saidKey === key) return; lastSaid = A.t; saidKey = key; ctx.speak?.(TOWER_LINES[key]); };
  const show = (e, x, y, s) => A.parts.push({ e, x, y, vx: 0, vy: -40, size: s, life: 1.2, max: 0.8, gravity: 0, rot: 0 });
  const smile = (f, ms) => { L.face = f; L.faceT = ms; };
  // the layers come in a mixed order, never the same one twice in a row; the season's own every third or fourth
  const layerId = () => { const s = ctx.skin.layers[0]; if (nextId) { const id = nextId; nextId = null; return id; } if (s && (T.n + 1) % 4 === 2) return s; if (!deck.length) deck = LAYERS.map((id) => [Math.random(), id]).sort((a, b) => a[0] - b[0]).map((q) => q[1]); for (let i = 0; i < 3 && T.list.slice(-2).some((q) => q.id === deck.at(-1)); i++) deck.unshift(deck.pop()); return deck.pop(); };

  // ---- her finger: anywhere
  game.down = (x, y) => {
    ripple = { x, y, t: 0 };
    if (end) { if (end.t > 1.2) end.skip = true; return; }
    if (drop(T)) { idle = 0; playSfx(ctx, 'whoosh'); } else playSfx(ctx, 'tap');
  };
  peek(() => ({ kind: 'tower', A, T, tap: () => game.down(A.W / 2, A.H * 0.7), points: T.points, dog: D, end, over: T.over, S, record, taps, asleep: dozing, seen: D.seen, hang: hangAt(), feet: feet() }));

  // ---- a layer (or a piece of one): x its middle, y its bottom, in px
  function slab(q, x, y, { rot = 0, sq = 0, w = q.w, sc = q.sc, s0 = q.s0, light = 0, scale = 1 } = {}) {
    const { g } = A, im = pics[q.id], sw = Math.min(PIC, w * 2 / sc), dw = w * k * scale, dh = TALL * sc * k * scale, src = clamp(s0 ?? 200 - sw / 2, 0, PIC - sw);
    g.save(); g.translate(x, y); if (rot) { g.translate(0, -dh * 0.42); g.rotate(rot); g.translate(0, dh * 0.42); } if (sq) g.scale(1 + sq * 0.5, 1 - sq);
    if (im?.complete && im.naturalWidth) g.drawImage(im, src, 0, sw, 96, -dw / 2, -dh, dw, dh);
    else { const c = colors(q.id || 'lay-sponge'); g.fillStyle = c[1]; g.fillRect(-dw / 2, -dh * 0.83, dw, dh * 0.83); g.fillStyle = c[0]; g.fillRect(-dw / 2, -dh * 0.83, dw, dh * 0.4); }
    if (light > 0) { g.globalAlpha = light; g.fillStyle = '#fff'; g.fillRect(-dw / 2, -dh * 0.83, dw, dh * 0.83); g.globalAlpha = 1; }
    g.restore();
  }
  const figure = (im, x, y, s, { rot = 0, sx = 1, sy = 1 } = {}) => { if (!im.complete) return; const { g } = A; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(sx, sy); paint(g, im, -s / 2, -s * 1.05, s, s * 1.05); g.restore(); };
  const hangAt = () => Y(T.high) - 112 * k; // the bottom of the layer on the hook

  // ---------- Tali and what falls down to him ----------
  // hat: he wears it; nose: he balances it; splat: right in the face; miss: he waits in the wrong place; nap: a pillow;
  // head: he heads it back up; spin: he turns with it till he is dizzy. And when she lets many go on purpose: all he has
  // caught stands on his head (the fourth in a row), an umbrella (the sixth), a chef's hat (the eighth)
  const STAY = { hat: 0.8, nose: 1.8, splat: 1.35, miss: 1, head: 0.5, spin: 1.9, stack: 1.7, brolly: 1.4, chef: 1, big: 0.8, glad: 0.4 }; // how long he does it on the spot
  const ACTS = ['hat', 'miss', 'nose', 'splat', 'nap', 'head', 'spin'];
  let bag = [...ACTS]; // the first one is always the same: he misses… no, he wears it, so she sees that he catches
  D.seen = {};
  const act = (a) => { D.act = a; D.t = 0; D.seen[a] = (D.seen[a] || 0) + 1; D.goal = null; };
  const pickAct = () => {
    if (T.misses === 4 && pile.length > 2) return 'stack';
    if (T.misses === 6) return 'brolly';
    if (T.misses === 8) return 'chef';
    if (!bag.length) { bag = ACTS.map((a) => [Math.random(), a]).sort((p, q) => p[0] - q[0]).map((q) => q[1]); if (bag[0] === D.last) bag.push(bag.shift()); }
    return bag.shift();
  };
  const headY = () => feet() - size() * 0.8;
  const G = () => 1500 * k;
  function shed(q, x, y, side) { // a piece leaves the tower
    const p = { ...q, x, y, vx: side * rnd(18, 46) * k, vy: -rnd(20, 70) * k, rot: 0, vr: side * rnd(1.6, 3.4), act: pickAct(), t: 0 };
    D.last = p.act;
    // he runs to where it will come down
    const fly = (-p.vy + Math.sqrt(p.vy * p.vy + 2 * G() * Math.max(10, headY() - y))) / G(), lx = clamp(x + p.vx * fly, 44 * k, A.W - 44 * k);
    p.vx = (lx - x) / fly;
    if (D.act === 'nap') { playSfx(ctx, 'squeak'); D.jump = 1; } // it wakes him up
    if (D.wear.length) loose(D.wear.splice(0));
    D.act = ''; D.cream = null;
    D.goal = p.act === 'miss' || p.act === 'nap' ? clamp(lx + (lx > A.W / 2 ? -66 : 66) * k, 50 * k, A.W - 50 * k) : lx;
    pieces.push(p);
  }
  const loose = (list) => list.forEach((q, i) => pieces.push({ ...q, scale: 1, x: D.x + rnd(-8, 8) * k, y: headY() - i * 14 * k, vx: rnd(-150, 150) * k, vy: -rnd(120, 260) * k, rot: q.rot || 0, vr: rnd(-6, 6), act: 'gone', t: 0, done: false }));
  const small = (q) => ({ ...q, scale: Math.min(1, size() * 0.86 / (q.w * k)) }); // what he has on his head isn't wider than his ears
  function arrive(p) {
    const { x, y } = p, c = colors(p.id);
    if (p.act !== 'miss' && p.act !== 'brolly' && p.act !== 'head') { pile.push(small(p)); if (pile.length > 7) pile.shift(); }
    act(p.act);
    const crumbs = (n = 8) => A.burst(x, y, [...c, '#FFFFFF'], n, { speed: 130 * k, gravity: 500 });
    switch (p.act) {
      case 'hat': D.wear = [{ ...small(p), rot: rnd(-0.2, 0.2) }]; playSfx(ctx, 'pop'); crumbs(); if (!hatSaid && T.n > 3) { hatSaid = true; say('hat'); } break;
      case 'nose': D.wear = [small(p)]; playSfx(ctx, 'squeak'); break;
      case 'splat': D.cream = c[0]; playSfx(ctx, 'splash'); A.burst(x, y + 20 * k, [c[0], '#FFFFFF'], 18, { speed: 230 * k, gravity: 600 }); break;
      case 'head': D.jump = 1; playSfx(ctx, 'boing'); p.act = 'gone'; p.vy = -rnd(720, 860) * k; p.vx = (D.x > A.W / 2 ? -1 : 1) * rnd(190, 260) * k; p.vr = 9; p.done = false; L.jump = 1; L.high = 0.3; break;
      case 'spin': D.wear = [small(p)]; playSfx(ctx, 'whirr'); break;
      case 'stack': D.wear = pile.slice(-5); playSfx(ctx, 'grow'); break;
      case 'brolly': playSfx(ctx, 'boing'); p.act = 'gone'; p.vy = -420 * k; p.vx = (D.x > A.W / 2 ? 1 : -1) * 260 * k; p.vr = 7; p.done = false; break;
      case 'chef': D.wear = []; playSfx(ctx, 'honk'); A.burst(x, y, ['✨', '⭐'], 7); break;
      case 'big': D.wear = [{ ...p, scale: 1, rot: 0 }]; playSfx(ctx, 'stomp'); crumbs(14); A.shake = 0.18; break;
      default:
    }
  }
  function fallAll(dt) {
    for (const p of pieces) {
      p.t += dt; p.vy += G() * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.act === 'gone' || p.vy < 0) continue;
      if (p.act === 'miss') { if (!p.looked && p.y > headY() + 10 * k) { p.looked = true; act('miss'); playSfx(ctx, 'honk'); } if (p.y > feet() - 4 * k && lift() < 0.5) { p.done = true; playSfx(ctx, 'puff'); A.burst(p.x, feet(), colors(p.id), 12, { speed: 170 * k, gravity: 500 }); } } else if (p.act === 'nap') { if (p.y > feet() - 8 * k) { p.done = true; act('nap'); D.pillow = { ...small(p), x: p.x }; D.goal = p.x + (p.x > A.W / 2 ? -34 : 34) * k; playSfx(ctx, 'yawn'); pile.push(small(p)); } } else if (p.y > headY() - 4 * k) { p.done = true; p.x = D.x; arrive(p); }
    }
    for (let i = pieces.length - 1; i >= 0; i--) if (pieces[i].done || pieces[i].y > A.H + 90 * k || pieces[i].y < -400) pieces.splice(i, 1);
  }
  function tali(dt) {
    const { g } = A, s = size(), y = feet(), goal = D.goal ?? home(), was = D.x;
    D.t += dt; D.jump = Math.max(0, D.jump - dt * 2.4);
    if (D.goal !== null || !(D.t < (STAY[D.act] ?? 0))) D.x += clamp(goal - D.x, -900 * k * dt, 900 * k * dt);
    const run = Math.abs(D.x - was) > 0.5, a = D.act, t = D.t;
    let f = 'ok', rot = run ? Math.sin(A.t * 24) * 0.07 : 0, sx = 1, sy = 1, hop = run ? Math.abs(Math.sin(A.t * 20)) * 7 * k : 0, dx = 0;
    if (T.fall || pieces.length) f = 'surprised';
    if (a === 'hat') { f = 'happy'; hop += Math.abs(Math.sin(t * 7)) * 8 * k * Math.max(0, 1 - t); if (t > 2.6) { loose(D.wear.splice(0)); act(''); } }
    if (a === 'nose') { f = t < 0.5 ? 'surprised' : 'ok'; dx = Math.sin(t * 6) * 9 * k; rot = Math.sin(t * 6 + 1) * 0.07; if (t > 1.8) { loose(D.wear.splice(0)); act('glad'); playSfx(ctx, 'boing'); } }
    if (a === 'splat') { f = 'surprised'; if (t > 0.85) { dx = Math.sin(t * 60) * 6 * k; rot = Math.sin(t * 60) * 0.12; if (D.cream && t > 1) { A.burst(D.x, y - s * 0.55, [D.cream, '#FFFFFF'], 20, { speed: 260 * k, gravity: 500 }); playSfx(ctx, 'shake'); D.cream = null; } if (t > 1.35) act('glad'); } }
    if (a === 'miss') { f = t < 0.7 ? 'surprised' : 'sad'; sy = 1 - Math.sin(clamp(t * 3, 0, 1) * Math.PI) * 0.1; if (t > 1.5) act(''); }
    if (a === 'nap') { f = 'sleep'; const down = soft(t * 3); rot = (D.pillow.x > D.x ? 1 : -1) * 0.42 * down; sy = 1 - 0.1 * down + Math.sin(A.t * 2.4) * 0.02; if ((D.zz -= dt) < 0) { D.zz = 1; A.parts.push({ x: D.x + 24 * k, y: y - s * 0.8, vx: 14, vy: -34, e: '💤', size: 24 * k, life: 1.4, max: 1.4, gravity: 0, rot: 0.2 }); } if (t > 5) { act(''); D.jump = 1; } }
    if (a === 'spin') { f = t < 1 ? 'happy' : 'surprised'; if (t < 1) sx = Math.cos(t * 19); else { rot = Math.sin(t * 7) * 0.14; if (D.wear.length) loose(D.wear.splice(0)); A.emoji('💫', D.x + Math.sin(t * 5) * 16 * k, y - s * 1.06, 26 * k); } if (t > 2) act(''); }
    if (a === 'stack') { f = 'surprised'; dx = Math.sin(t * 7) * (2 + t * 5) * k; rot = Math.sin(t * 7) * 0.05; if (t > 1.7) { loose(D.wear.splice(0)); playSfx(ctx, 'bonk'); act('glad'); } }
    if (a === 'brolly') { f = 'happy'; if (t > 2) act(''); }
    if (a === 'chef') { f = 'chef'; hop += Math.abs(Math.sin(t * 6)) * 5 * k; if (t > 3.4) act(''); }
    if (a === 'glad') { f = 'happy'; hop += Math.abs(Math.sin(t * 9)) * 8 * k; if (t > 0.9) act(''); }
    if (a === 'big') { f = 'surprised'; sy = 1 - 0.2 * Math.sin(clamp(t / 0.4, 0, 1) * Math.PI); dx = Math.sin(t * 20) * 3 * k; if (!T.over && t > 0.42 && D.wear.length) { const q = D.wear.pop(); pieces.push({ ...q, x: D.x, y: headY() - 20 * k, vx: (A.W / 2 - D.x) * 0.9, vy: -1650 * k, rot: 0, vr: 5, act: 'gone', t: 0, done: false }); playSfx(ctx, 'whoosh'); D.jump = 1; } if (t > 1.2 && !T.over) act('glad'); }
    if (end && !a) f = end.t > 1.4 ? 'happy' : 'ok';
    hop += Math.sin(D.jump * Math.PI) * 30 * k;
    // his cloud, a pillow, then he himself with what he has on his head
    ride(D.x, y);
    if (a === 'nap') { const q = D.pillow, lies = q.w * q.sc < 44; slab(q, q.x, y + (lies ? 8 : 3) * k, { scale: q.scale, rot: lies ? Math.PI / 2 : 0 }); }
    const x = D.x + dx, yy = y - hop;
    if (end && pile.length && !D.wear.length && !a) f = 'ok';
    figure(dog[f], x, yy, s, { rot, sx, sy });
    if (D.cream) { g.fillStyle = D.cream; for (const [px, py, r] of [[0, -0.55, 0.2], [-0.16, -0.62, 0.13], [0.17, -0.6, 0.14], [-0.08, -0.45, 0.13], [0.1, -0.44, 0.12], [0.02, -0.74, 0.12]]) { g.beginPath(); g.arc(x + px * s, yy + (py + Math.min(0.05, t * 0.05)) * s, r * s, 0, 7); g.fill(); } g.fillStyle = '#2B1512'; g.beginPath(); g.arc(x, yy - s * 0.5, s * 0.045, 0, 7); g.fill(); for (const e of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + e * s * 0.1, yy - s * 0.6, s * 0.06, 0, 7); g.fill(); g.fillStyle = '#2B1512'; g.beginPath(); g.arc(x + e * s * 0.1, yy - s * 0.6, s * 0.032, 0, 7); g.fill(); } } // two eyes blink out of the cream
    const load = end && !D.wear.length && !a ? end.pile : D.wear; // at the end: a cake of his own
    if (load.length) {
      if (a === 'nose') { const q = load[0]; slab(q, x + dx * 0.5, yy - s * 0.555, { rot: Math.sin(t * 6 + 2) * 0.16, scale: Math.min(q.scale, s * 0.4 / (q.w * k)) }); } else {
        let up = yy - s * 0.79 * sy;
        load.forEach((q, i) => { const sway = (a === 'stack' ? Math.sin(t * 7 - i * 0.5) * (1 + t * 3) : end ? Math.sin(A.t * 3 - i * 0.6) * 1.4 : 0) * i * k; slab(q, x + sway + (load.length > 1 ? [0, 4, -5, 3, -3, 5, -2][i] * k : 0), up, { rot: (q.rot || 0) * (load.length > 1 ? 0.4 : 1) + rot + (load.length > 1 ? [0.03, -0.08, 0.06, -0.05, 0.08, -0.04, 0.05][i] : 0), scale: q.scale * sx || 0.01 }); up -= STEP * q.sc * k * q.scale * 0.92; });
        if (end && load === end.pile && load.length > 1) flag(x - 14 * k, up + 8 * k, 28 * k, load.length, '🐶', '#7CC8FF', 0.8);
      }
    }
    if (a === 'brolly') { const uy = yy - s * 1.02, r = s * 0.62, o = Math.min(1, t * 8); g.strokeStyle = '#7A4A2A'; g.lineWidth = 4 * k; g.beginPath(); g.moveTo(x + s * 0.3, yy - s * 0.3); g.lineTo(x + s * 0.12, uy); g.stroke(); g.save(); g.translate(x + s * 0.1, uy); g.rotate(-0.12); g.scale(o, o); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#FFFFFF' : '#FF5FA2'; g.beginPath(); g.moveTo(0, -r * 0.62); g.quadraticCurveTo(-r + i * r / 3, -r * 0.55, -r + i * r / 3, 0); g.quadraticCurveTo(-r + (i + 0.5) * r / 3, r * 0.12, -r + (i + 1) * r / 3, 0); g.quadraticCurveTo(-r + (i + 1) * r / 3, -r * 0.55, 0, -r * 0.62); g.fill(); } g.restore(); }
  }
  function ride(x, y) { // the cloud under a friend, when the tower is taller than the garden
    const u = lift(), { g } = A; if (u < 0.02 || !cloud.complete || !cloud.naturalWidth) { g.fillStyle = 'rgba(40, 25, 60, .16)'; g.beginPath(); g.ellipse(x, y, 32 * k, 6 * k, 0, 0, 7); g.fill(); return; }
    const w = 112 * k, h = w * cloud.naturalHeight / cloud.naturalWidth; g.globalAlpha = u; g.drawImage(cloud, x - w / 2, y - h * 0.34 + (1 - u) * 60 * k + Math.sin(A.t * 1.7 + x * 0.01) * 2, w, h); g.globalAlpha = 1;
  }
  function lucky(dt) {
    L.jump = Math.max(0, L.jump - dt * 1.9); L.faceT -= dt;
    const s = size() * 1.04, x = 47 * k, y = feet(), im = L.faceT > 0 ? me[L.face] : end && end.t > 0.6 ? me.happy : me.ok, up = Math.sin(L.jump * Math.PI) * L.high * 150 * k, look = T.hang ? clamp((X(T.hang.x) - A.W / 2) / A.W, -0.3, 0.3) * 0.12 : 0.03;
    const st = L.jump > 0 ? Math.sin(L.jump * Math.PI * 2) * 0.05 : Math.sin(A.t * 2.6) * 0.012;
    ride(x, y); figure(im, x, y - up, s, { rot: look, sx: 1 - st, sy: 1 + st });
  }
  // ---- a flag on its pole; the pole of the one to beat stands on the ground beside the tower
  function flag(x, y, w, n, e, color, big = 1) {
    const { g } = A, h = w * 0.66 * big + 8 * k, wave = Math.sin(A.t * 5) * 2.5 * k;
    g.fillStyle = '#FFFDF7'; g.fillRect(x - 1.6 * k, y - h * 1.35, 3.2 * k, h * 1.35);
    g.fillStyle = color; g.beginPath(); g.moveTo(x, y - h * 1.35); g.quadraticCurveTo(x + w * 0.6, y - h * 1.35 + wave, x + w * 1.45, y - h * 1.3); g.lineTo(x + w * 1.3, y - h * 0.86); g.lineTo(x + w * 1.45, y - h * 0.42); g.quadraticCurveTo(x + w * 0.6, y - h * 0.35 + wave, x, y - h * 0.35); g.closePath(); g.fill();
    A.emoji(e, x + w * 0.34, y - h * 0.86 + wave * 0.3, w * 0.5);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${w * 0.5}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; g.fillStyle = '#fff'; g.strokeStyle = '#00000038'; g.lineWidth = 3; g.strokeText(n, x + w * 0.93, y - h * 0.84 + wave * 0.3); g.fillText(n, x + w * 0.93, y - h * 0.84 + wave * 0.3);
  }
  const heightOf = (n) => (T.list[n - 1] ? T.list[n - 1].y + STEP * (T.list[n - 1].kind === 'giant' ? 1.35 : 1) : T.high + (n - T.n) * STEP);

  // ---------- the sky: her world sinks away, then the sunset, the stars, the sea of clouds ----------
  function sky() {
    const { g, W, H } = A, up = S / (STEP * k), lvl = S < 1 ? 0 : up + 5, sink = (S + 3.2 * S * S / H) / H;
    let i = SKY.length - 1; while (i > 0 && lvl < SKY[i].at - 1) i--;
    const a = SKY[Math.max(0, i - 1)], b = SKY[i], m = i ? soft((lvl - b.at + 1) / 3) : 1, away = soft(sink / 0.9);
    const c0 = mix(a.c[0], b.c[0], m), c1 = mix(a.c[1], b.c[1], m), low = (c, u) => mix(top0, c, u);
    if (world) { world.style.transform = `translate3d(0, ${Math.min(105, sink * 100)}%, 0)`; world.style.visibility = sink > 1.05 ? 'hidden' : ''; }
    const grd = g.createLinearGradient(0, 0, 0, H), u = Math.max(away, i ? m : 0);
    grd.addColorStop(0, low(c0, u)); grd.addColorStop(1, low(c1, u));
    const sunk = world && sink < 1.05 ? H * sink : H, melt = 280 * Math.min(1, sink * 3);
    g.fillStyle = grd; g.fillRect(0, 0, W, Math.min(H, sunk + melt));
    if (sunk < H && melt > 1) { const q = g.createLinearGradient(0, sunk, 0, sunk + melt); q.addColorStop(0, '#0000'); q.addColorStop(0.1, '#0000'); q.addColorStop(1, '#000'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = q; g.fillRect(0, sunk, W, melt + 2); g.globalCompositeOperation = 'source-over'; }
    if (i && sunk < H) { const q = g.createLinearGradient(0, sunk, 0, Math.min(H, sunk + melt)), c = hex(b.c[1]).join(','); q.addColorStop(0, `rgba(${c},0)`); q.addColorStop(1, `rgba(${c},${0.36 * m})`); g.fillStyle = q; g.fillRect(0, sunk, W, H - sunk); } // the light of the evening on what is left of the garden
    const night = soft((lvl - 18.5) / 4), high = soft((lvl - 28.5) / 4);
    if (night > 0) {
      if (nebula.complete && nebula.naturalWidth) { g.globalAlpha = night * 0.6; const s = Math.max(W, H) * 1.3; g.drawImage(nebula, W / 2 - s / 2, -s * 0.25 + S * 0.03, s, s); }
      for (const s of stars) { g.globalAlpha = night * (0.55 + 0.4 * Math.sin(A.t * 2 + s.ph)); g.fillStyle = '#fff'; g.beginPath(); g.arc(s.x * W, ((s.y + S / H * s.d) % 1) * H, s.r, 0, 7); g.fill(); }
      const ball = (im, x, at, s) => { const y = H * 0.3 + (up + 5 - at) * STEP * k * 0.4; if (!im.complete || !im.naturalWidth || y > H + s || y < -s) return; g.globalAlpha = night; g.drawImage(im, W * x - s / 2, y - s / 2, s, s * im.naturalHeight / im.naturalWidth); };
      ball(planets[0], 0.86, 24, 84 * k); ball(planets[1], 0.12, 38, 66 * k); ball(planets[2], 0.88, 48, 74 * k); ball(moon, 0.14, 30, 150 * k);
    }
    g.globalAlpha = 1;
    // clouds drift by, more slowly than the tower goes
    for (let n = 0; n < 9; n++) { const im = far[n % 3], s = W * (0.4 + (n % 4) * 0.1), y = -s * 0.3 + S * 0.55 - n * 210 * k; if (y > H || y < -s || !im.complete || !im.naturalWidth) continue; g.globalAlpha = 0.5 * (1 - night * 0.75); const x = ((n * 0.37 + 0.1 + A.t * 0.006 * (n % 2 ? 1 : -1)) % 1.3 + 1.3) % 1.3 - 0.15; g.drawImage(im, x * W - s / 2, y, s, s * im.naturalHeight / im.naturalWidth); }
    if (high > 0 && cloud.complete && cloud.naturalWidth) for (let r = 0; r < 2; r++) for (let n = -1; n < 4; n++) { const w = W * 0.5, h = w * 0.42; g.globalAlpha = high * (r ? 0.5 : 0.32); g.drawImage(cloud, ((n + r * 0.5) * 0.34 + 0.02 * Math.sin(A.t * 0.5 + n + r * 2)) * W - w * 0.1, H - h * (r ? 0.6 : 0.95) + (1 - high) * 120, w, h); }
    g.globalAlpha = 1;
  }

  // ---------- what the rules say has happened ----------
  function happen(e) {
    if (e.t === 'new') {
      T.hang.id = layerId();
      if (e.kind) { sign = { kind: e.kind, t: 0 }; playSfx(ctx, { quick: 'zip', wind: 'whoosh', small: 'squeak', giant: 'grow', sleepy: 'yawn' }[e.kind]); }
      return;
    }
    if (e.t === 'miss') {
      const y = Y(T.high) - 8 * k, p = { ...e.f, x: X(e.f.x), y, vx: 0, vy: 700 * k, rot: 0, vr: e.side * 0.8, act: 'big', t: 0 };
      D.goal = clamp(p.x, 60 * k, A.W - 60 * k); D.act = ''; D.cream = null; if (D.wear.length) loose(D.wear.splice(0));
      pieces.push(p); nextId = e.f.id; sign = null; smile('sad', 1.3); playSfx(ctx, 'bark');
      if (e.last) finale(); else { say('caught'); }
      return;
    }
    const { q } = e, x = X(q.x), y = Y(q.y), c = colors(q.id), pink = q.kind && '#FF9ACB'; // (a special one counts twice: its number is pink)
    ctx.learn('tap');
    // the part of its picture that has stayed
    q.s0 = q.kind === 'small' ? 200 - q.w : 200 - q.was.w / q.sc + (e.left * 2 - e.grow) / q.sc;
    sign = null; q.t = 0; q.perfect = e.perfect; q.grown = e.grow;
    // what hung over tumbles down: the bigger piece is Tali's
    for (const s of e.left > e.right ? [-1, 1] : [1, -1]) {
      const cut = s < 0 ? e.left : e.right; if (!cut) continue;
      const w = Math.max(22, cut), half = q.was.w / 2, at = e.perfect ? T.top.x : q.was.x, piece = { id: q.id, w, sc: q.was.sc, s0: 200 + (s < 0 ? -half : half - w) * 2 / q.was.sc };
      const px = X(at + s * (half - cut + w / 2));
      if (s === (e.left > e.right ? -1 : 1)) shed(piece, px, y, s); else pieces.push({ ...piece, x: px, y, vx: s * 60 * k, vy: -60 * k, rot: 0, vr: s * 4, act: 'gone', t: 0 });
      playSfx(ctx, cut > 40 ? 'crunch' : 'puff'); A.burst(X(at + s * (half - cut)), y - 14 * k, c, 6, { speed: 110 * k, size: 14 });
    }
    if (e.cut > 46) smile('sad', 0.7);
    if (e.perfect) {
      const r = T.row;
      playSfx(ctx, 'note', 523.25 * 2 ** (SCALE[Math.min(r, SCALE.length) - 1] / 12)); playSfx(ctx, 'pop'); if (r % 3 === 0) playSfx(ctx, 'sparkle');
      rings.push({ q, t: 0, r }); glow.t = 0; glow.r = r;
      L.jump = 1; L.high = Math.min(1, 0.4 + r * 0.12); smile('happy', 0.9);
      A.float(x, y - 60 * k, `+${e.pts}`, pink || '#FFE27A', Math.min(38, (pink ? 28 : 24) + r * 2)); if (r > 2) { A.float(48 * k, y - 20 * k, `×${r}!`, '#FFE27A', Math.min(50, 34 + r * 2)); say('row'); }
      for (const s of [-1, 1]) A.burst(x + s * q.w * k / 2, y - 14 * k, r > 2 ? ['⭐', '#FFE27A', '#FFFFFF'] : ['#FFE27A', '#FFFFFF', c[0]], 5 + Math.min(r, 6), { speed: (150 + r * 14) * k });
    } else { if (!e.cut) playSfx(ctx, 'stomp'); A.float(x, y - 56 * k, `+${e.pts}`, pink || '#fff', pink ? 28 : 22); }
    if (q.kind === 'small') playSfx(ctx, 'grow');
    if (T.n === mark + 1 && !passed) { // over the flag
      passed = true; playSfx(ctx, 'fanfare'); show('🏆', A.W / 2, A.H * 0.36, 84 * k); A.burst(A.W / 2 + 118 * k, Y(T.high), ['🎉', '⭐', '✨', '#FF9EC8', '#9BD7FF'], 26, { speed: 330 * k, life: 1.3 }); lastSaid = -20; say('record'); L.jump = 1; L.high = 1; if (!D.act) act('glad');
    }
    if (T.over) finale();
  }
  function finale() { ctx.won = T.points; if (T.n > record) ctx.keepAt?.(T.n); end = { t: 0, S0: 0, pile: [], part: T.over === 'miss' ? -0.75 : -0.45, dur: 0 }; sign = null; }

  game.frame = (dt) => {
    const { g, W, H } = A;
    if (!end) step(T, dt);
    for (const e of T.ev.splice(0)) happen(e);
    idle += dt; wind += (Math.abs(T.gust) > 4 ? 1 : -1) * dt * 4; wind = clamp(wind, 0, 1);
    // ---- the camera: up with the tower; at the end down along the whole of it, and back until all of it is seen
    const want = Math.max(0, T.high * k + 81 * k - (gy - H * 0.6));
    if (!end) { S += (want - S) * Math.min(1, dt * 5); cx += (T.cx - cx) * Math.min(1, dt * 8); } else {
      end.t += dt; end.part += dt;
      const p = end.part;
      if (p > 0 && !end.cherry) { end.cherry = 0.001; end.S0 = S; end.cx = cx; lastSaid = -20; say('cherry'); }
      if (end.cherry) { const was = end.cherry; end.cherry += dt / 0.34; if (was < 1 && end.cherry >= 1) { playSfx(ctx, 'ding'); playSfx(ctx, 'pop'); A.burst(X(T.top.x), Y(T.high) - 30 * k, ['⭐', '#FFE27A', '#FF8FB4', '#FFFFFF'], 18, { speed: 240 * k }); L.jump = 1; L.high = 0.8; } }
      if (!end.dur) end.dur = clamp(S / (900 * k), 0.5, 2.3);
      if (p > 0.95) {
        const q = soft((p - 0.95) / end.dur); S = end.S0 * (1 - q); cx = end.cx * (1 - q);
        // back until the whole tower fits: from the last part of the way down
        const full = (T.high + 81 + 70) * k, fit = clamp((gy - A.top - 40) / full, 0.2, 1); zoom = 1 - (1 - fit) * soft((p - 0.95 - end.dur * 0.55) / 0.9);
        const i = Math.floor(q * T.n / 4); if (i !== beat && q < 1) { beat = i; playSfx(ctx, 'tick'); }
        const at = p - 0.95 - end.dur;
        if (at > 0 && end.pile.length < pile.length && at > end.pile.length * 0.12) { end.pile.push(pile[end.pile.length]); playSfx(ctx, 'bubble'); }
        if (at > 0.35 && !end.cheer) { end.cheer = true; playSfx(ctx, T.n > mark ? 'fanfare' : 'happy'); L.jump = 1; L.high = 0.6; if (T.n > mark) A.burst(W / 2, H * 0.3, ['🎉', '⭐', '#FF9EC8', '#9BD7FF', '#FFE27A'], 34, { speed: 340 * k, life: 1.4 }); }
        if ((at > 1.7 || (end.skip && at > 0)) && !ended) { ended = true; ctx.finish(T.points, { line: '🎂 ' + ctx.tr('gLayers', { n: T.n }), stars: T.n > FIRST ? 2 : 0 }); return; }
      }
      if (p > 0.95 && !end.free) { end.free = true; act(''); D.wear = []; D.cream = null; D.goal = W - 52 * k; }
      if (end.skip && p < 0.95 + end.dur) end.part += dt * 3;
    }
    const z = SKY.filter((q) => T.n >= q.at).length - 1;
    if (z > zone) { zone = z; playSfx(ctx, 'magic'); say(SKY[z].say); if (z === 1) V.show(); }

    // ---- the picture
    g.clearRect(0, 0, W, H);
    sky(); V.draw(dt); airy(dt);
    const zoomed = zoom < 0.999, Z = (x, y) => [W / 2 + (x - W / 2) * zoom, gy + (y - gy) * zoom];
    // the one to beat: a striped pole as high as that tower was
    { const [px, py] = Z(W / 2 + 128 * k, Y(heightOf(mark))), [, p0] = Z(0, gy + S), bx = zoomed ? W / 2 + Math.max(128 * k * zoom, 62 * k) : px, a = Math.max(-20, py), b = Math.min(H + 20, p0);
      if (py > A.top + 22 * k) flag(bx, py + 26 * k * 0.4, 30 * k, mark, record ? '🏆' : '🐶', T.n > mark ? '#9FD39A' : record ? '#FF7FAE' : '#7CC8FF');
      if (b > a) { g.fillStyle = '#FFFDF7'; g.fillRect(bx - 2 * k, a, 4 * k, b - a); g.fillStyle = '#FF8FB4'; for (let y = b - ((b - py) % (18 * k)) + 18 * k; y > a; y -= 18 * k) if (y - 7 * k > a) g.fillRect(bx - 2 * k, Math.min(b, y) - 7 * k, 4 * k, Math.min(7 * k, b - y + 7 * k)); } }
    g.save();
    if (zoomed) { g.translate(W / 2, gy); g.scale(zoom, zoom); g.translate(-W / 2, -gy); }
    // the plate, then the layers that can be seen, from below
    const plate = pics['tower-plate'], py = Y(0), pw = 237 * k;
    if (py < H + 100 * k || zoomed) { g.fillStyle = 'rgba(40, 25, 60, .18)'; g.beginPath(); g.ellipse(X(0), py + 81 * k, 62 * k, 9 * k, 0, 0, 7); g.fill(); if (plate?.complete && plate.naturalWidth) g.drawImage(plate, X(0) - pw / 2, py - 13 * k, pw, 94 * k); else { g.fillStyle = '#FFF'; g.beginPath(); g.ellipse(X(0), py + 4 * k, pw / 2, 15 * k, 0, 0, 7); g.fill(); g.fillStyle = '#FF7FAE'; g.fillRect(X(0) - 12 * k, py + 18 * k, 24 * k, 62 * k); } }
    glow.t += dt;
    T.list.forEach((q, i) => {
      q.t += dt;
      const y = Y(q.y); if (!zoomed && (y < -60 * k || y > H + 60 * k)) return;
      let { w, sc } = q, x = q.x, s0 = q.s0, sq = 0;
      if (q.kind === 'small' && q.t < 0.7) { const u = spring(q.t / 0.55); sc = q.was.sc + (1 - q.was.sc) * u; w = q.was.on + (q.w - q.was.on) * u; x = q.was.x + (q.x - q.was.x) * clamp(q.t / 0.2, 0, 1); s0 = undefined; } else if (q.perfect && q.t < 0.12) x = q.was.x + (q.x - q.was.x) * soft(q.t / 0.09);
      if (q.grown && q.t < 0.6) { const u = spring(clamp((q.t - 0.08) / 0.5, 0, 1)); w -= q.grown * (1 - u); s0 += q.grown * (1 - u) / q.sc; }
      if (q.t < 0.3) sq = Math.sin(q.t / 0.3 * Math.PI) * (q.perfect ? 0.1 : 0.15);
      // a perfect row lights the tower from the top down
      const deep = T.list.length - 1 - i, light = glow.t < 0.9 && deep < glow.r * 2 ? Math.max(0, 0.55 - Math.abs(glow.t * 20 - deep) * 0.22) * (deep ? 0.6 : 1) : 0;
      slab(q, X(x), y, { w, sc, s0, sq, light: clamp(light, 0, 1) });
    });
    // where it would land: its shadow on the top of the tower
    const h = T.hang || T.fall;
    if (h && !end) { const a = Math.max(h.x - h.w / 2, T.top.x - T.top.w / 2), b = Math.min(h.x + h.w / 2, T.top.x + T.top.w / 2); if (b > a) { g.fillStyle = `rgba(50, 20, 50, ${ctx.level === 'easy' ? 0.3 : 0.2})`; g.beginPath(); g.ellipse((X(a) + X(b)) / 2, Y(T.high) - 3.6 * k, (b - a) * k / 2, 3.6 * k, 0, 0, 7); g.fill(); } }
    for (const r of rings) { r.t += dt; const u = r.t / 0.55, q = r.q, w = q.w * k * (1 + u * 0.5) + 60 * k * u, hh = 34 * k * (1 + u * 1.6); g.globalAlpha = Math.max(0, 1 - u); g.strokeStyle = r.r > 2 ? '#FFE27A' : '#FFFFFF'; g.lineWidth = (7 - 5 * u) * k; g.beginPath(); g.ellipse(X(q.x), Y(q.y) - 16 * k, w / 2, hh / 2, 0, 0, 7); g.stroke(); if (r.r > 2 && u > 0.18) { g.lineWidth = 3 * k; g.beginPath(); g.ellipse(X(q.x), Y(q.y) - 16 * k, w * 0.4, hh * 0.36, 0, 0, 7); g.stroke(); } g.globalAlpha = 1; }
    while (rings[0]?.t > 0.55) rings.shift();
    if (end?.cherry) { const im = pics['tower-cherry'], u = Math.min(1, end.cherry), w = 46 * k, hh = w * (im?.naturalWidth ? im.naturalHeight / im.naturalWidth : 1.4), y = Y(T.high) + 5 * k - (1 - u * u) * 230 * k, sq = end.cherry > 1 ? Math.max(0, 1 - (end.cherry - 1) * 1.2) * Math.sin(end.cherry * 14) * 0.14 : 0; if (im?.complete && im.naturalWidth) { g.save(); g.translate(X(T.top.x), y); g.scale(1 + sq, 1 - sq); g.drawImage(im, -w / 2, -hh, w, hh); g.restore(); } else A.emoji('🍒', X(T.top.x), y - 24 * k, 46 * k); }
    if (end?.cheer || (passed && !end)) flag(X(T.top.x) + (end ? 16 : T.top.w / 2 - 6) * k, Y(T.high) - (end ? 26 : 0) * k, 30 * k / Math.max(0.45, end ? zoom : 1), T.n, '⭐', '#FFB930');
    g.restore();
    if (wind > 0) { g.strokeStyle = '#ffffff'; g.lineCap = 'round'; for (const s of streaks) { s.x += T.way * s.v * dt; if (s.x > 1.2) s.x = -0.2; if (s.x < -0.2) s.x = 1.2; const x = s.x * W, y = A.top + 30 + s.y * H * 0.5; g.globalAlpha = wind * 0.6; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s.l * 0.5, y - 7 * k, x + s.l, y); g.stroke(); } g.globalAlpha = 1; }
    if (!end) hook(dt);
    lucky(dt); fallAll(dt);
    for (const p of pieces) if (p.act === 'gone' && p.vy > 0) slab(p, p.x, p.y, { rot: p.rot, scale: p.scale || 1 });
    tali(dt);
    for (const p of pieces) if (!(p.act === 'gone' && p.vy > 0)) slab(p, p.x, p.y, { rot: p.rot, scale: p.scale || 1 });
    if (ripple) { ripple.t += dt; const u = ripple.t / 0.3; if (u > 1) ripple = null; else { g.strokeStyle = `rgba(255, 255, 255, ${0.8 * (1 - u)})`; g.lineWidth = 4; g.beginPath(); g.arc(ripple.x, ripple.y, 14 + u * 26, 0, 7); g.stroke(); } }
    // how it goes: a hand that taps when the layer is over the tower, till the first layer of her life has landed; later only
    // on Easy, after a long wait, three taps
    const near = T.hang ? Math.abs(T.hang.x - T.top.x) : 90, press = near < 20, hand = !end && !T.fall && A.t > 0.6 && (!ctx.knows('tap') || (ctx.level === 'easy' && idle > 10 && taps < 3));
    if (idle < 0.1) taps = 0; else if (pressed && !press && idle > 10) taps++;
    pressed = press && hand;
    if (hand) { const x = W / 2 + 8 * k, y = H * 0.735; if (press) { g.strokeStyle = '#FFFFFFD9'; g.lineWidth = 5; g.beginPath(); g.arc(x - 8 * k, y - 16 * k, (30 - near * 0.5) * k, 0, 7); g.stroke(); } A.emoji('👆', x, y + (press ? 0 : 10 * k), (press ? 46 : 54) * k); }
    const html = `⭐ ${T.points} &nbsp;🎂 ${T.n}${T.row > 1 ? ` <b class="g-mult">✨${T.row}</b>` : ''}`;
    if (html !== ctx.hudNow) { ctx.hudNow = html; ctx.info(html); }
  };
  // the hook with its layer; a special one has a sign on its rope
  // The sleepy one: its cap has a face. Asleep it sags, eyes shut; just before it goes on it opens them wide and shakes itself
  function face(x, y, asleep, awake) {
    const { g } = A; g.strokeStyle = g.fillStyle = '#5B3A52'; g.lineWidth = 2 * k; g.lineCap = 'round';
    for (const s of [-1, 1]) { g.beginPath(); if (asleep) { g.arc(x + s * 6.5 * k, y - 1.5 * k, 3.2 * k, 0.35, Math.PI - 0.35); g.stroke(); } else { g.arc(x + s * 6.5 * k, y, (awake ? 3 : 2.2) * k, 0, 7); g.fill(); } }
  }
  function hook(dt) {
    const { g, W } = A, q = T.hang || T.fall, im = pics['tower-hook'], y0 = hangAt();
    const hx = T.hang ? T.hang.x : T.cx + AMP * Math.sin(T.ph) + T.gust, come = T.hang ? 1 - soft(T.hang.in) : 0, tilt = T.hang ? clamp(-(hx - T.cx) / 1100 - T.gust / 260, -0.16, 0.16) * (1 + sag * 0.7) : 0;
    const sleepy = T.hang?.kind === 'sleepy', asleep = sleepy && T.nap > WAKE, awake = sleepy && T.nap > 0 && !asleep; sag += ((asleep ? 1 : 0) - sag) * Math.min(1, dt * (asleep ? 9 : 22));
    if (asleep !== dozing) { dozing = asleep; if (asleep) A.parts.push({ e: '💤', x: X(hx) - 34 * k, y: y0 - 92 * k, vx: -12, vy: -30, size: 24 * k, life: 1.1, max: 0.7, gravity: 0, rot: 0.2 }); else if (awake) playSfx(ctx, 'tick'); }
    const base = y0 - come * 130 * k + sag * 8 * k, x = X(hx) + (awake ? Math.sin(A.t * 60) * 2.5 * k : 0), top = base - (T.hang ? (TALL - 7) * T.hang.sc : TALL - 7) * k - (T.hang ? 0 : 14 * k), hw = 44 * k, hh = hw * 1.68, px = W / 2 + (x - W / 2) * 0.35;
    g.strokeStyle = '#8A5A3A'; g.lineWidth = 4 * k; g.beginPath(); g.moveTo(px, -10); g.lineTo(x, top - hh * 0.86); g.stroke(); g.strokeStyle = '#D9A873'; g.lineWidth = 1.6 * k; g.beginPath(); g.moveTo(px - k, -10); g.lineTo(x - k, top - hh * 0.86); g.stroke();
    if (T.hang) slab(T.hang, x, base, { rot: tilt });
    if (T.fall) { const u = clamp(T.fall.t / FALL, 0, 1); slab(T.fall, X(T.fall.x), y0 + (Y(T.high) - y0) * u * u, { sq: -0.06 * u }); }
    if (im?.complete && im.naturalWidth) { g.save(); g.translate(x, top + 8 * k); g.rotate(tilt); g.drawImage(im, -hw / 2, -hh, hw, hh); if (sleepy) face(0, -hh * 0.79, asleep, awake); g.restore(); } else { g.fillStyle = '#FFC93A'; g.beginPath(); g.arc(x, top - 8 * k, 12 * k, 0, 7); g.fill(); }
    if (sign && q) {
      sign.t += dt;
      const s = 1 + 0.7 * Math.max(0, 1 - sign.t * 2.2), r = 23 * k * s, sy = Math.max(A.top + 14 + 23 * k, top - hh - 12 * k), sx = px + (x - px) * clamp((sy + 10) / Math.max(20, top - hh * 0.86 + 10), 0, 1);
      g.fillStyle = '#FFFFFF'; g.strokeStyle = '#FF5FA2'; g.lineWidth = 4 * k; g.beginPath(); g.arc(sx, sy, r, 0, 7); g.fill(); g.stroke();
      if (sign.kind === 'quick') A.emoji('⚡', sx, sy, r * 1.25, { rot: Math.sin(A.t * 14) * 0.2 });
      else if (sign.kind === 'wind') A.emoji('🍃', sx + Math.sin(A.t * 5) * 3 * k, sy, r * 1.15, { rot: Math.sin(A.t * 4) * 0.4, sx: T.way });
      else if (sign.kind === 'sleepy') A.emoji('💤', sx, sy + Math.sin(A.t * 2.4) * 2 * k, r * 1.25);
      else { // big or small: a tiny layer that grows
        const big = sign.kind === 'giant', u = (Math.sin(A.t * 6) + 1) / 2, w = r * (big ? 1.05 + u * 0.45 : 0.5 + u * 0.35), h1 = r * (big ? 0.5 + u * 0.22 : 0.24 + u * 0.3); g.fillStyle = '#FFC1D3'; g.fillRect(sx - w / 2, sy - h1 / 2, w, h1); g.fillStyle = '#FF7AA5'; g.fillRect(sx - w / 2, sy - h1 / 2, w, h1 * 0.4);
        g.fillStyle = '#7C2C9A'; for (const s1 of big ? [-1, 1] : [-1, 1]) { const ax = sx + s1 * r * 0.84, d = big ? s1 : -s1; if (big) { g.beginPath(); g.moveTo(ax + d * 4 * k, sy); g.lineTo(ax - d * 3 * k, sy - 5 * k); g.lineTo(ax - d * 3 * k, sy + 5 * k); g.fill(); } else { const ay = sy + s1 * r * 0.62; g.beginPath(); g.moveTo(sx, ay + s1 * 4 * k); g.lineTo(sx - 5 * k, ay - s1 * 3 * k); g.lineTo(sx + 5 * k, ay - s1 * 3 * k); g.fill(); } }
      }
      const bx = sx + r * 0.86, by = sy + r * 0.74; g.fillStyle = '#FF5FA2'; g.beginPath(); g.arc(bx, by, 10.5 * k, 0, 7); g.fill(); g.lineWidth = 2 * k; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = `900 ${11.5 * k}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('×2', bx, by + 0.5 * k); // it counts twice
    }
  }
  A.start();
  say('go');
  const cleanup = () => { A.cleanup(); if (world && !ended) { world.style.transform = ''; world.style.visibility = ''; } };
  return { cleanup, stop: () => { cleanup(); if (T.n > record) ctx.keepAt?.(T.n); return T.points; } };
}

// ---------- on the card and on the Play page ----------
const pic = (n) => `background-image:url(img/games/${n}.webp)`;
const lay = (cls, n) => `<span class="tw-l ${cls}" style="${pic(n)}"></span>`;

// what is above the garden: clouds, the moon, planets, a nebula. Asked for before the first layer, though only a tall tower sees them
const SKYPICS = [...[0, 1, 2].map((i) => `img/garden-day/cloud${i}.webp`), 'img/night-day/moon.webp', ...[0, 1, 2].map((i) => `img/space-day/planet${i}.webp`), 'img/space-day/nebula.webp'];

export const TOWER = {
  id: 'tower', emoji: '🎂', place: (n) => ['gLayers', n], open: true, action: true, energy: 8, great: 24,
  target: { easy: 420, normal: 490, hard: 490 }, heart: { easy: 360, normal: 420, hard: 400 },
  needs: (ctx) => { taliPics(); return [...[...LAYERS, ...ctx.skin.layers, 'tower-plate', 'tower-hook', 'tower-cherry'].map(FILE), 'img/run/pad-cloud.webp', ...SKYPICS, '🐶', ...visitPics(ctx.skin)].filter(Boolean); },
  // the first tap is a little late and a piece falls down to Tali, the second one is right in the middle
  demo: (me, skin) => `${lay('b0', 'lay-choco')}${lay('b1', 'lay-sponge')}${lay('t1', skin?.layers?.[0] || 'lay-straw')}${lay('p1', skin?.layers?.[0] || 'lay-straw')}${lay('t2', 'lay-mint')}<span class="tw-ring"></span><span class="tw-star">⭐</span><span class="tw-me">${me}</span><span class="tw-dog">🐶</span><span class="gd-ring"></span><span class="gd-hand">👆</span>`,
  card: (me, skin) => `<i class="tw-sun"></i>${['lay-choco', 'lay-sponge', skin?.layers?.[0] || 'lay-blueberry', 'lay-straw'].map((n, i) => `<i class="tw-c c${i}" style="${pic(n)}"></i>`).join('')}<i class="tw-c c4" style="${pic('lay-mint')}"></i>${me('happy')}`,
  css: `
.g-demo.d-tower { background: linear-gradient(#8CCBF7, #DDF1FE 72%, #8CCB5C 73%); }
.d-tower .tw-l { left: 78px; width: 84px; height: 20px; background: center / 84px 20px no-repeat; }
.d-tower .b0 { bottom: 8px; } .d-tower .b1 { bottom: 22px; }
.d-tower .t1 { bottom: 36px; background-position: 0 0; animation-name: twT1; animation-timing-function: linear; }
.d-tower .p1 { left: 148px; width: 14px; bottom: 36px; background-position: 100% 0; opacity: 0; animation-name: twP1; animation-timing-function: ease-in; }
.d-tower .t2 { left: 92px; width: 70px; bottom: 50px; animation-name: twT2; animation-timing-function: linear; }
.d-tower .tw-ring { left: 82px; bottom: 44px; width: 90px; height: 30px; border-radius: 50%; border: 3px solid #fff; box-sizing: border-box; opacity: 0; animation-name: twRing; }
.d-tower .tw-star { left: 112px; top: 12px; font-size: 26px; opacity: 0; animation-name: twStar; }
.d-tower .tw-me { left: 8px; bottom: 2px; font-size: 27px; animation-name: twMe; }
.d-tower .tw-dog { left: 196px; bottom: 6px; font-size: 29px; animation-name: twDog; }
.d-tower .gd-hand { left: 42px; top: 52px; animation-name: twHand; } .d-tower .gd-ring { left: 46px; top: 49px; animation-name: twTap; }
@keyframes twT1 { 0% { opacity: 1; transform: translate(-60px, -42px); } 22% { transform: translate(14px, -42px); } 28% { transform: translate(14px, 0); } 28.1%, 97% { opacity: 1; transform: translate(14px, 0); clip-path: inset(0 14px 0 0); } 97.1%, 100% { transform: translate(-60px, -42px); opacity: 0; } }
@keyframes twP1 { 0%, 28% { opacity: 0; transform: none; left: 162px; } 28.1% { opacity: 1; transform: none; left: 162px; } 44% { opacity: 1; transform: translate(40px, 8px) rotate(60deg); left: 162px; } 45%, 92% { opacity: 1; transform: translate(41px, 5px) rotate(8deg); left: 162px; } 97%, 100% { opacity: 0; } }
@keyframes twT2 { 0%, 34% { opacity: 0; transform: translate(70px, -40px); } 38% { opacity: 1; transform: translate(70px, -30px); } 62% { transform: translate(0, -30px); } 67%, 95% { opacity: 1; transform: none; } 98%, 100% { opacity: 0; transform: none; } }
@keyframes twRing { 0%, 66% { opacity: 0; scale: .7; } 68% { opacity: 1; scale: .8; } 80%, 100% { opacity: 0; scale: 1.5; } }
@keyframes twStar { 0%, 66% { opacity: 0; translate: 0 14px; } 72%, 86% { opacity: 1; translate: 0; } 94%, 100% { opacity: 0; } }
@keyframes twMe { 0%, 66% { translate: 0; } 72% { translate: 0 -22px; } 78% { translate: 0; } 84% { translate: 0 -12px; } 90%, 100% { translate: 0; } }
@keyframes twDog { 0%, 40% { translate: 0; } 45% { translate: 0 4px; scale: 1.08 .9; } 50%, 100% { translate: 0; scale: 1; } }
@keyframes twHand { 0%, 17% { transform: none; } 22% { transform: scale(.8); } 28%, 57% { transform: none; } 62% { transform: scale(.8); } 68%, 100% { transform: none; } }
@keyframes twTap { 0%, 20% { opacity: 0; scale: .5; } 22% { opacity: 1; scale: .8; } 30%, 60% { opacity: 0; scale: 1.5; } 60.1% { opacity: 0; scale: .5; } 62% { opacity: 1; scale: .8; } 70%, 100% { opacity: 0; scale: 1.5; } }
.game-item.gb-tower { background: linear-gradient(#7FC4F6, #FFD9C9 78%, #FFB9A8); }
.tw-sun { left: -34px; top: -30px; width: 120px; height: 120px; border-radius: 50%; background: radial-gradient(#FFF6D0, #FFF1B000 68%); }
.gb-tower .tw-c { left: 8%; width: 92px; height: 22px; background: center / 92px 22px no-repeat; }
.gb-tower .c0 { bottom: 24px; } .gb-tower .c1 { bottom: 39px; } .gb-tower .c2 { bottom: 54px; margin-left: 5px; width: 84px; } .gb-tower .c3 { bottom: 69px; margin-left: 5px; width: 78px; }
.gb-tower .c4 { bottom: 106px; margin-left: 5px; width: 78px; transform-origin: 50% -60px; animation: twSwing 2.6s ease-in-out infinite; } .gb-tower .c4::before { content: ""; position: absolute; left: 50%; bottom: 80%; width: 3px; height: 60px; background: #A8703F; }
@keyframes twSwing { 0%, 100% { transform: translateX(-14px) rotate(4deg); } 50% { transform: translateX(12px) rotate(-4deg); } }
.gb-tower .gb-me { width: 62px; right: 2px; }
`,
  run,
};
