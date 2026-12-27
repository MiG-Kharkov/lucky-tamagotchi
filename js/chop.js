// Ninja Chop: vegetables fly up, she draws a stroke with her finger, and Lucky the ninja leaps along it and cuts them in
// mid-air. Several in one stroke are worth much more. The hedgehog sleeping in his cooking pot is not a vegetable: cut
// near him and he wakes up, the row is broken and the blade falls asleep for a second. A golden carrot is full of
// vegetables, and the last five seconds are a rain of them. At the end it is all salad.
//
// The rules (chopRules) know nothing of the page: the balance bots play them in plain node.
import { core, hud, playSfx, clamp, rnd, one, peek, rrect } from './arcade.js';
import { image, bake, paint, fileOf, tag } from './gamekit.js';
import { SPRITES } from './sprites.js';
import { air, visitor, visitPics } from './season.js';

// spoken by Lucky
export const CHOP_LINES = {
  three: ['Три одним махом!', 'Three in one!'], four: ['Супер-удар!', 'Super chop!'], five: ['Ниндзя-комбо!', 'Ninja combo!'],
  gold: ['Золотая морковка!', 'A golden carrot!'], rain: ['Время салата!', 'Salad time!'], done: ['Салат готов!', 'The salad is ready!'],
  hog: ['Ой! Прости, ёжик!', 'Oops! Sorry, hedgehog!'],
};
// what the hedgehog says when he is woken (only written: it isn't Lucky's voice), and at the end
const HOG = [['Эй!', 'Hey!'], ['Я сплю!', "I'm asleep!"], ['Я не овощ!', 'Not a veggie!'], ['Ещё пять минут…', '5 more minutes…'], ['Осторожно, причёска!', 'Mind my hair!'], ['Стучать надо!', 'Knock first!']];
const HOG_END = [['Чур, мне огурец!', 'The cucumber is mine!'], ['Теперь я голодный.', 'Now I am hungry.'], ['Уже обед?', 'Is it lunch yet?']];

// ---------- the rules ----------
export const SECS = 60;
const RAIN = 5, SLOW = 1.5, SLEEP = 1;
// n: how many come in a wave; gap: seconds between waves; hog: how often he is among them; rain: seconds between things;
// g: how quick they fly up and down; fill: with nothing left to cut the next ones come after so many seconds (on Easy the air
// was empty for a quarter of the time; the others need the breath between two groups)
const LEVEL = {
  easy: { n: [1, 3], gap: 1.6, hog: 0.08, rain: 0.2, g: 0.92, fill: 0.3 },
  normal: { n: [2, 4], gap: 1.3, hog: 0.14, rain: 0.16, g: 1 },
  hard: { n: [3, 5], gap: 1.05, hog: 0.24, rain: 0.13, g: 1.25 },
};
// what a stroke is worth by how many it has cut
export const chainOf = (n) => [0, 10, 30, 60, 100, 150][Math.min(n, 5)] + Math.max(0, n - 5) * 50;
// the row: things cut one after another without waking the hedgehog. It is long (there are a hundred and more of them in a game)
export const multOf = (row) => (row >= 45 ? 3 : row >= 15 ? 2 : 1);
const LIFE = 0.35, REACH = 320; // a stroke's: seconds, and px on a phone 390 wide; then the finger lifts (or rests a moment)

// box: { W, H, k, top } of the screen, changed from outside when it changes; kinds: how many kinds of things there are
export function chopRules(level, box, kinds = 8) {
  const lv = LEVEL[level] || LEVEL.normal;
  const R = { t: 0, clock: 0, things: [], points: 0, combo: 0, best: 0, cut: 0, missed: 0, woke: 0, sleep: 0, slow: 0, freeze: 0, over: false, stroke: null, ev: [], hist: [], state: 'up' };
  let id = 0, next = 0.35, wave = 0, golds = 0, goldAt = rnd(17, 30), rainAt = SECS - RAIN, raining = false, still = 0, began = -9, lastKind = -1;
  const say = (type, o) => R.ev.push({ type, ...o });
  const G = () => 1000 * lv.g * box.H / 800;
  const kind = () => { let n = Math.floor(Math.random() * kinds); if (n === lastKind) n = (n + 1) % kinds; return (lastKind = n); };
  // up from below, to its highest point (ax, ay), there in `ta` seconds or a little later
  function toss(ax, ay, wait = 0, o = {}) {
    const size = 80 * box.k * (o.hog ? 1.06 : o.gold ? 1.08 : 1), y0 = box.H + size * 0.65, v = Math.sqrt(2 * G() * (y0 - ay)), ta = v / G(), m = size * 0.55;
    const drift = clamp(rnd(-70, 70) * box.k, Math.max(m - ax, ax - (box.W - m)), Math.min(ax - m, box.W - m - ax));
    const t = { id: ++id, kind: o.hog || o.gold ? -1 : kind(), x: ax - drift, y: y0, vx: drift / ta, vy: -v, g: G(), rot: rnd(-0.6, 0.6), vr: rnd(-1.7, 1.7), size, r: size * (o.hog ? 0.36 : 0.575), wait, safe: 0, ta, ...o };
    if (o.hog) { t.rot = 0; t.vr = rnd(-0.35, 0.35); }
    R.things.push(t);
    return t;
  }
  const peakY = () => Math.max(box.top + 16 + 46 * box.k, box.H * (1 - rnd(0.45, 0.75)));
  function launch() {
    const { W, k } = box, m = 50 * k, x = () => rnd(m, W - m);
    wave++;
    if (golds < 2 && R.t > goldAt) { golds++; goldAt = R.t + 9; toss(rnd(W * 0.35, W * 0.65), box.H * 0.36, 0, { gold: true }); say('goldup'); return; }
    let n = wave < 3 ? wave : Math.floor(rnd(lv.n[0], lv.n[1] + 1));
    const spots = [];
    if (n > 1 && Math.random() < 0.4) { // these can be cut in one stroke: they are at their highest together
      const cx = rnd(m + 50 * k, W - m - 50 * k), cy = peakY(), a0 = rnd(0, 6.28), far = (n > 2 ? 58 : 44) * k;
      for (let i = 0; i < n; i++) { const a = a0 + (i * 6.28) / n; spots.push([clamp(cx + Math.cos(a) * far, m, W - m), Math.max(box.top + 14 + 44 * k, cy + Math.sin(a) * far)]); }
      const list = spots.map(([ax, ay]) => toss(ax, ay)), last = Math.max(...list.map((t) => t.ta));
      list.forEach((t) => { t.wait = last - t.ta; });
    } else { // each on its own, side by side
      const w = (W - 2 * m) / n, order = Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
      order.forEach((i, q) => { const s = [n === 1 ? x() : m + w * (i + rnd(0.2, 0.8)), peakY()]; spots.push(s); toss(s[0], s[1], q * rnd(0.05, 0.2)); });
    }
    if (wave > 2 && Math.random() < lv.hog && R.things.filter((t) => t.hog).length < 2) {
      // near one of them, never on top of it
      const [sx, sy] = one(spots), way = sx > W / 2 ? -1 : 1, ax = clamp(sx + way * rnd(88, 150) * k, m, W - m);
      if (spots.every(([a, b]) => Math.hypot(a - ax, b - sy) > 74 * k)) toss(ax, sy, 0.02, { hog: true });
      else toss(clamp(W - sx, m, W - m), Math.min(box.H * 0.62, sy + 120 * k), 0.1, { hog: true });
    }
  }
  function rain() {
    const s = 80 * box.k;
    R.things.push({ id: ++id, kind: kind(), x: rnd(s * 0.6, box.W - s * 0.6), y: -s * 0.6, vx: rnd(-20, 20), vy: rnd(150, 290) * box.k, g: G() * 0.22, rot: rnd(0, 6), vr: rnd(-2.4, 2.4), size: s, r: s * 0.575, wait: 0, safe: 0, rain: true });
  }

  // ---- the finger
  const awake = () => R.sleep <= 0 && !R.over;
  R.down = (x, y) => { R.state = 'ready'; R.hist = [{ x, y, t: R.clock }]; still = 0; };
  R.up = () => { if (R.stroke) end(); else if (R.state === 'ready' && R.hist.length) say('tap', R.hist.at(-1)); R.state = 'up'; R.hist = []; };
  function end() { const s = R.stroke; R.stroke = null; R.state = 'spent'; if (s) say('end', { n: s.n, stroke: s }); }
  R.move = (x, y) => {
    if (R.state === 'up') return;
    const last = R.hist.at(-1), p = { x, y, t: R.clock };
    R.hist.push(p);
    if (R.hist.length > 40) R.hist.shift();
    if (R.state === 'ready' && awake()) {
      // the stroke begins when the finger really goes: the last 80 ms count, however long it lay there before
      const from = R.hist.find((q) => R.clock - q.t < 0.085) || last, d = Math.hypot(x - from.x, y - from.y);
      if (d < 15 * box.k) return;
      const at = R.hist.indexOf(from);
      R.state = 'cut'; began = R.clock;
      R.stroke = { n: 0, len: 0, t0: from.t, pts: [from], col: multOf(R.combo) };
      say('swing', { x, y, stroke: R.stroke });
      for (let i = at + 1; i < R.hist.length && R.stroke; i++) go(R.hist[i]);
    } else if (R.state === 'cut' && R.stroke) go(p);
  };
  // the next bit of the stroke, cut off where its strength ends
  function go(p) {
    const s = R.stroke, a = s.pts.at(-1), max = REACH * box.k;
    let d = Math.hypot(p.x - a.x, p.y - a.y), b = p;
    if (!d) return;
    if (s.len + d >= max) { const q = (max - s.len) / d; b = { x: a.x + (p.x - a.x) * q, y: a.y + (p.y - a.y) * q, t: p.t }; d = max - s.len; }
    s.len += d; s.pts.push(b);
    if (d > 2) s.a = Math.atan2(b.y - a.y, b.x - a.x);
    slash(a, b, s);
    if (R.stroke === s && s.len >= max - 0.01) end();
  }
  // everything the bit from a to b touches, in the order it is met
  function slash(a, b, s) {
    const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy || 1, hit = [];
    for (const t of R.things) {
      if (t.done || t.wait > 0 || t.safe > 0) continue;
      const q = clamp(((t.x - a.x) * dx + (t.y - a.y) * dy) / len, 0, 1);
      if (Math.hypot(a.x + dx * q - t.x, a.y + dy * q - t.y) <= t.r) hit.push([q, t]);
    }
    for (const [, t] of hit.sort((m, n) => m[0] - n[0])) {
      const ang = s.a || 0, off = (b.x - t.x) * -Math.sin(ang) + (b.y - t.y) * Math.cos(ang); // how far from its middle the blade goes
      if (t.hog) {
        t.hog = false; t.awake = true; t.r = 0; t.vy = Math.min(t.vy, -430 * box.k); t.vx *= 0.4; t.vr = rnd(2, 4) * (Math.random() < 0.5 ? -1 : 1);
        R.sleep = SLEEP; R.woke++;
        const was = R.combo; R.combo = 0;
        say('hog', { thing: t, was }); end();
        return;
      }
      t.done = true; s.n++; R.combo++; R.cut++; R.best = Math.max(R.best, s.n);
      const m = multOf(R.combo), got = (chainOf(s.n) - chainOf(s.n - 1)) * m + (t.gold ? 50 : 0);
      R.points += got;
      if (s.n >= 3) R.freeze = 0.06;
      say('cut', { thing: t, ang, off, n: s.n, got, mult: m, up: m > multOf(R.combo - 1), stroke: s });
      if (t.gold) {
        R.slow = SLOW;
        for (let i = 0; i < 6; i++) { const w = (i / 6) * 6.28 + 0.5, z = 80 * box.k, c = Math.cos(w), n = Math.sin(w); R.things.push({ id: ++id, kind: kind(), x: clamp(t.x + c * z * 0.6, z / 2, box.W - z / 2), y: t.y + n * z * 0.6, vx: c * 330 * box.k, vy: n * 240 * box.k - 320 * box.k, g: G() * 0.8, rot: rnd(0, 6), vr: rnd(-4, 4), size: z, r: z * 0.575, wait: 0, safe: 0.26, out: true }); }
      }
    }
  }

  // dt: real seconds. The world stands still for a blink after a big cut, and is slow after the golden carrot
  R.step = (dt) => {
    R.clock += dt;
    if (R.sleep > 0) { R.sleep -= dt; if (R.sleep <= 0) { say('awake'); if (R.state === 'spent') R.state = 'ready'; } }
    if (R.stroke && R.clock - R.stroke.t0 > LIFE) end();
    // a finger that has rested for a moment, or turned sharply back, may strike again without lifting
    if (R.state === 'spent' && R.sleep <= 0) {
      const h = R.hist, n = h.length;
      if (R.clock - began > 0.62 && n > 4) {
        const a = h[n - 1], b = h[n - 3], c = h[Math.max(0, n - 6)], ux = a.x - b.x, uy = a.y - b.y, vx = b.x - c.x, vy = b.y - c.y;
        if (ux * vx + uy * vy < -0.3 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) { R.state = 'ready'; R.hist = [{ ...b, t: R.clock }, { ...a, t: R.clock }]; still = 0; }
      }
      const l = R.hist.at(-1), f = R.hist.find((q) => R.clock - q.t < 0.09);
      if (R.state === 'spent') still = !f || (l && Math.hypot(l.x - f.x, l.y - f.y) < 7 * box.k) ? still + dt : 0;
      if (still > 0.08) { still = 0; R.state = 'ready'; R.hist = l ? [{ ...l, t: R.clock }] : []; }
    }
    for (const t of R.things) if (t.safe > 0) t.safe -= dt;
    if (R.freeze > 0) { R.freeze -= dt; return; }
    if (R.slow > 0) { R.slow -= dt; dt *= 0.34; }
    if (R.over) return;
    R.t += dt;
    if (R.t >= SECS) { R.over = true; if (R.stroke) end(); say('over'); return; }
    if (R.t >= rainAt) {
      if (!raining) { raining = true; say('rain'); }
      next -= dt;
      if (next <= 0 || next > 0.5) { rain(); next = lv.rain * rnd(0.7, 1.3); }
    } else if ((next = lv.fill && wave > 1 && next > lv.fill && !R.things.some((t) => !t.done && !t.hog && !t.awake) ? lv.fill : next - dt) <= 0) { launch(); next = lv.gap * (1.12 - 0.24 * (R.t / SECS)) * rnd(0.85, 1.15) + (wave < 3 ? 0.5 : 0); }
    for (const t of R.things) {
      if (t.done) continue;
      if (t.wait > 0) { t.wait -= dt; continue; }
      t.vy += t.g * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.rot += t.vr * dt;
      const m = t.size * 0.5;
      if ((t.x < m && t.vx < 0) || (t.x > box.W - m && t.vx > 0)) t.vx *= -0.6;
      if (t.y > box.H + t.size && t.vy > 0) { t.done = true; if (!t.hog && !t.awake) R.missed++; }
    }
    if (R.things.length > 40 || R.things.some((t) => t.done)) R.things = R.things.filter((t) => !t.done);
  };
  return R;
}

// ---------- the pictures ----------
// what is cut: its picture, the colours of its juice, and its inside (the skin, the flesh, the middle, the seeds)
const VEG = [
  { e: '🥕', c: ['#FF8A2B', '#FFC27A'], in: ['#EE7A1C', '#FFA94F', '#FFD09A'] },
  { e: '🥒', c: ['#8CCB5C', '#E2F6C4'], in: ['#3C8B39', '#DDF3B8', '#C5E79F', '#F9FFE9'] },
  { e: 'img/icons/pepper.webp', c: ['#F0392F', '#FFA08F'], in: ['#CF2424', '#FF8B78', '#FFE1D2', '#FFF3C9'] },
  { e: '🥬', c: ['#8BD25E', '#DDF5B8'], in: ['#3E9A3A', '#BFEA8F', '#EDFAD2'] },
  { e: '🥦', c: ['#4FA94E', '#C9EFA6'], in: ['#2F8A3C', '#A9DB7C', '#E0F4C2'] },
  { e: '🥑', c: ['#A8CF5A', '#EEF3B4'], in: ['#3E6B2A', '#E3EC93', '#8A5230'] },
  { e: '🍎', c: ['#F2453D', '#FFF0D0'], in: ['#D9302F', '#FFF4D6', '#FFF9E8', '#6B3A1E'] },
  { e: '🍓', c: ['#F0314A', '#FFB0B8'], in: ['#E2263B', '#FF8E93', '#FFE6E3'] },
];
const seasonal = (skin) => skin.chop.map((x) => ({ e: x.e, c: x.c, in: [x.c[0], x.c[1] || '#FFF3DC', '#FFFFFF'], season: true, sweet: x.sweet }));
// the hidden numbers of ninja's sheet: Lucky from the side (img/games/ninja.webp), or the Big Run's till it is there
const NINJA = SPRITES.games?.ninja
  ? { src: 'img/games/ninja.webp', cols: 4, f: { stance: 0, run: 1, slashR: 2, slashUp: 3, spin: 4, land: 5, oops: 6, cheer: 7 } }
  : { src: 'img/run/lucky.webp', cols: 4, f: { stance: 6, run: 2, slashR: 3, slashUp: 8, spin: 10, land: 9, oops: 12, cheer: 13 } };
const PIC = (n, or) => (SPRITES.games?.[n] ? `img/games/${n}.webp` : or);
const SLEEPER = PIC('hog-sleep', '🦔'), WOKEN = PIC('hog-awake', '🦔');
// the blade by the row: ×1, ×2, ×3 (the edge, the glow)
const BLADE = [null, ['#FFFFFF', '#6FD0FF'], ['#FFFDEB', '#FFC22E'], ['#FFFFFF', '#FF5FAE']];
const BIG = { 3: 'three', 4: 'four', 5: 'five' };
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

function run(ctx) {
  const game = {}, A = core(ctx, game), airy = air(A, ctx), V = visitor(A, ctx);
  const KINDS = [...VEG, ...seasonal(ctx.skin)], season = KINDS.length - VEG.length;
  const box = { W: 390, H: 700, k: 1, top: 57 };
  // about a third of what flies is the season's
  const R = chopRules(ctx.level, box, 1000), what = (t) => (t.kind < 0 ? VEG[0] : t.kind % 100 < 34 && season ? KINDS[VEG.length + (Math.floor(t.kind / 100) % season)] : VEG[t.kind % VEG.length]);
  const sheet = image(NINJA.src), tali = image('img/run/tali.webp');
  const L = { x: 0, y: 0, vx: 0, vy: 0, mode: 'stand', path: null, face: 1, f: 'stance', t: 0, a: 0, size: 120, sad: 0, happy: 0, old: [] };
  let halves = [], drops = [], splats = [], tail = [], banner = null, bubble = null, taps = 0, swings = 0, spoke = -99, said = '', flash = 0, done = null, finger = null, ended = false, hintT = 0, helps = 0, struck = 0, lastTick = 0, warm = 0;
  let knows = !!ctx.played || !!ctx.knows?.('swipe'); // she has cut something before: the hand doesn't wait for her at the start
  const speak = (key, gap = 9) => { if (A.t - spoke < gap || said === key) return; spoke = A.t; said = key; ctx.speak?.(CHOP_LINES[key]); };

  // ---- pictures made once: the golden carrot, slices, splashes, the bowl; and the canvases the halves are cut into
  let pool = [], made = new Map();
  const cached = (key, w, h, draw) => { let c = made.get(key); if (!c) { c = document.createElement('canvas'); c.width = Math.ceil(w * A.dpr); c.height = Math.ceil(h * A.dpr); const x = c.getContext('2d'); x.scale(A.dpr, A.dpr); draw(x, w, h); made.set(key, c); } return c; };
  const put = (c, x, y, { rot = 0, s = 1, al = 1 } = {}) => { const { g } = A, w = c.width / A.dpr * s, h = c.height / A.dpr * s; g.save(); g.globalAlpha = al; g.translate(x, y); if (rot) g.rotate(rot); g.drawImage(c, -w / 2, -h / 2, w, h); g.restore(); };
  const golden = (size) => {
    const src = A.sprite('🥕', size, true); if (!image(fileOf('🥕') || '')?.naturalWidth && fileOf('🥕')) return src;
    return cached('gold' + Math.round(size), src.width / A.dpr, src.height / A.dpr, (x, w, h) => { x.drawImage(src, 0, 0, w, h); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.62; const q = x.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#FFF3A8'); q.addColorStop(0.5, '#FFC21A'); q.addColorStop(1, '#F29A00'); x.fillStyle = q; x.fillRect(0, 0, w, h); });
  };
  const picOf = (t) => (t.gold ? golden(t.size) : A.sprite(what(t).e, t.size, true));
  // the inside, lying on the cut: an ellipse (rx, ry) at the point (0, 0)
  function face(x, c, rx, ry) {
    const el = (k, col, dy = 0) => { x.fillStyle = col; x.beginPath(); x.ellipse(0, dy, rx * k, ry * k, 0, 0, 7); x.fill(); };
    el(1, c.in[0]); el(0.88, c.in[1]); el(0.44, c.in[2]);
    if (c.in[3]) { x.fillStyle = c.in[3]; for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.4; x.beginPath(); x.ellipse(Math.cos(a) * rx * 0.62, Math.sin(a) * ry * 0.62, rx * 0.07, ry * 0.11, 0, 0, 7); x.fill(); } }
    x.fillStyle = '#ffffff55'; x.beginPath(); x.ellipse(-rx * 0.3, -ry * 0.42, rx * 0.34, ry * 0.2, 0, 0, 7); x.fill();
  }
  // which points of a picture are not empty, on a small grid (to find where the cut goes in and out)
  const masks = new Map(), N = 48;
  const mask = (c) => {
    if (masks.has(c)) return masks.get(c);
    const s = document.createElement('canvas'); s.width = s.height = N;
    const x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, N, N);
    let m = null;
    try { const d = x.getImageData(0, 0, N, N).data; m = new Uint8Array(N * N); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 90 ? 1 : 0; } catch { /* the cut goes from edge to edge then */ }
    if (m?.some((v) => v)) masks.set(c, m);
    return m;
  };
  // a thing becomes its two halves, along the angle of the stroke; off: how far from its middle
  function split(t, ang, off, stroke) {
    const src = picOf(t), kind = what(t), s = src.width / A.dpr, m = mask(src), ca = Math.cos(ang), sa = Math.sin(ang), cr = Math.cos(-t.rot), sr = Math.sin(-t.rot);
    off = clamp(off, -t.size * 0.24, t.size * 0.24);
    let x0 = 1e9, x1 = -1e9;
    for (let i = -24; i <= 24; i++) {
      const u = (i / 24) * s * 0.5, wx = u * ca - off * sa, wy = u * sa + off * ca, ix = wx * cr - wy * sr, iy = wx * sr + wy * cr;
      const px = Math.floor((ix / s + 0.5) * N), py = Math.floor((iy / s + 0.5) * N);
      if (px >= 0 && py >= 0 && px < N && py < N && (!m || m[py * N + px])) { x0 = Math.min(x0, u); x1 = Math.max(x1, u); }
    }
    if (x1 < x0 + 8) { x0 = -t.size * 0.3; x1 = t.size * 0.3; }
    const rx = (x1 - x0) / 2, ry = Math.min(rx * 0.3, t.size * 0.12), wide = Math.ceil(s * 1.45 * A.dpr);
    for (const side of [-1, 1]) {
      const c = pool.pop() || document.createElement('canvas'), x = c.getContext('2d');
      if (c.width !== wide) { c.width = c.height = wide; } else { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, wide, wide); }
      x.setTransform(A.dpr, 0, 0, A.dpr, wide / 2, wide / 2);
      x.save(); x.rotate(ang); x.beginPath(); x.rect(-s, side > 0 ? off : off - 2 * s, 2 * s, 2 * s); x.clip(); x.rotate(-ang + t.rot); x.drawImage(src, -s / 2, -s / 2, s, s); x.restore();
      x.save(); x.rotate(ang); x.translate((x0 + x1) / 2, off); face(x, kind, rx * 0.98, ry); x.restore();
      const nx = -sa * side, ny = ca * side, far = t.size * 0.2, kick = rnd(150, 230) * box.k;
      halves.push({ c, x: t.x + nx * far, y: t.y + ny * far, dx: nx * far, dy: ny * far, vx: t.vx * 0.5 + nx * kick + ca * 60, vy: Math.min(t.vy * 0.4, 40) + ny * kick * 0.8 - 120 * box.k + sa * 40, rot: 0, vr: side * rnd(2.5, 6) * (ca >= 0 ? 1 : -1), size: wide / A.dpr });
    }
    if (halves.length > 36) pool.push(halves.shift().c);
    // juice: along the stroke, and a splash that stays on the picture for a moment
    const c = kind.c;
    for (let i = 0; i < 11; i++) { const w = ang + (i % 2 ? 0 : Math.PI) * (i < 8 ? 0 : 1) + rnd(-0.75, 0.75), v = rnd(140, 460) * box.k; drops.push({ x: t.x + rnd(-8, 8), y: t.y + rnd(-8, 8), vx: Math.cos(w) * v, vy: Math.sin(w) * v - 110 * box.k, c: one(c), r: rnd(2.2, 5.6) * box.k, l: rnd(0.35, 0.7) }); }
    splats.push({ x: t.x, y: t.y, c: c[0], n: Math.floor(rnd(0, 3)), rot: rnd(0, 6), l: 1.3, s: rnd(0.85, 1.15) });
    if (splats.length > 14) splats.shift();
    if (stroke) flash = Math.max(flash, stroke.n >= 3 ? 1 : 0);
  }
  const splat = (c, n) => cached(`sp${c}${n}`, 130, 130, (x) => {
    x.translate(65, 65); x.fillStyle = c; x.beginPath(); x.ellipse(0, 0, 25, 21, n, 0, 7); x.fill();
    for (let i = 0; i < 11; i++) { const a = i * 0.571 + n * 1.3, d = 24 + ((i * 37 + n * 17) % 30), r = 3 + ((i * 13 + n * 7) % 7); x.beginPath(); x.moveTo(Math.cos(a - 0.16) * 16, Math.sin(a - 0.16) * 16); x.lineTo(Math.cos(a) * d, Math.sin(a) * d); x.lineTo(Math.cos(a + 0.16) * 16, Math.sin(a + 0.16) * 16); x.fill(); x.beginPath(); x.arc(Math.cos(a) * d, Math.sin(a) * d, r, 0, 7); x.fill(); }
  });
  const slice = (kind, i) => cached('sl' + i, 54 * box.k, 37 * box.k, (x, w, h) => { x.translate(w / 2, h / 2); x.fillStyle = '#0000001f'; x.beginPath(); x.ellipse(0, 2.5, w * 0.46, h * 0.44, 0, 0, 7); x.fill(); face(x, kind, w * 0.46, h * 0.43); });

  game.resize = () => {
    Object.assign(box, { W: A.W, H: A.H, k: Math.min(A.k, 1.25), top: A.top }); made = new Map(); masks.clear(); pool = []; warm = 0;
    L.size = 128 * box.k; if (L.mode === 'stand') { L.x = L.x ? clamp(L.x, L.size * 0.4, A.W - L.size * 0.4) : A.W / 2; L.y = ground(); }
  };
  const ground = () => A.H - 14 * box.k - L.size * 0.41; // his middle, when he stands
  // (a new tail, not the old one emptied: Lucky may still be flying along the last stroke)
  game.down = (x, y) => { finger = { x, y }; if (done) { if (done.t > 0.7) finish(); return; } R.down(x, y); tail = []; A.burst(x, y, ['#FFFFFF', '#BDEBFF'], 3, { speed: 60, size: 11, life: 0.25, gravity: 0 }); };
  // (a finger put down while 3, 2, 1 was counted cuts from its first move on)
  game.move = (x, y) => { if (!finger) { if (A.down) game.down(x, y); return; } finger = { x, y }; R.move(x, y); };
  // (another finger lay there when the first one was lifted: a new stroke, not a leap across the screen)
  game.lead = (x, y) => { if (!finger) return; finger = { x, y }; R.up(); R.down(x, y); };
  game.up = () => { finger = null; R.up(); };
  const finish = () => { if (ended) return; ended = true; ctx.finish(R.points); };
  peek(() => ({ kind: 'chop', A, R, L, box, skins: KINDS.filter((x) => x.season).map((x) => x.e), what, halves, done, bowl: done?.list.map((p) => KINDS[p.i]), helps, knows, hand: hintT > 0 || (!knows && swings === 0) }));

  // ---- what has happened, as pictures and sounds
  const ON = {
    swing() { swings++; struck = R.t; hintT = 0; playSfx(ctx, 'zip'); },
    // a tap isn't a stroke: the thing under it only jiggles, and after a few of them the hand shows how
    tap(e) { taps++; const t = R.things.find((q) => !q.done && Math.hypot(q.x - e.x, q.y - e.y) < q.size * 0.6); playSfx(ctx, t ? 'bubble' : 'tap'); if (t) { t.jig = 0.4; } if (taps > 2 && taps % 3 === 0) help(); },
    end(e) { taps = e.n ? 0 : taps; },
    cut({ thing: t, ang, off, n, got, mult, up, stroke }) {
      split(t, ang, off, stroke); if (!knows) { knows = true; ctx.learn?.('swipe'); }
      playSfx(ctx, 'clap'); playSfx(ctx, 'note', 392 * [1, 1.26, 1.5, 2, 2.52, 3][Math.min(n, 6) - 1]);
      A.float(t.x, t.y - 26, `+${got}`, mult > 1 ? '#FFE27A' : '#fff', 23 + Math.min(n, 5) * 2);
      L.path = stroke; if (L.mode !== 'dash') { L.mode = 'dash'; L.t = 0; }
      if (t.gold) { playSfx(ctx, 'magic'); A.burst(t.x, t.y, ['#FFE27A', '#FFC21A', '#FFFFFF'], 26, { speed: 330, life: 1.1, size: 20 }); speak('gold', 3); V.show(); }
      if (n >= 3) {
        const key = BIG[Math.min(n, 5)];
        banner = { text: ctx.L(CHOP_LINES[key]) + (n > 5 ? ` ${n}!` : ''), n, t: 0, x: t.x, y: t.y - 108 * box.k };
        if (n >= 4) A.shake = 0.18;
        playSfx(ctx, n >= 5 ? 'fanfare' : 'sparkle');
        L.happy = 1.2;
        if (n >= 4) A.burst(t.x, t.y, ['#FFE27A', '#FF9EC8', '#9BD7FF', '#FFFFFF'], 6 + n * 3, { speed: 300, life: 0.9 });
        if (n >= 4) speak(key);
      }
      if (up) { A.float(A.W / 2, A.H * 0.3, `×${mult}!`, '#FFE27A', 44); playSfx(ctx, 'chime'); }
    },
    hog({ thing: t, was }) {
      if (multOf(was) > 1) A.float(t.x, t.y + 40, '×1', '#D5DEEC', 26); playSfx(ctx, 'bonk'); playSfx(ctx, 'squeak'); A.shake = 0.12;
      bubble = { t: 1.7, thing: t, text: ctx.L(one(HOG.filter((h) => h !== bubble?.pair))) }; L.sad = 1.1; if (L.mode === 'dash') fall(); speak('hog', 14);
      A.burst(t.x, t.y - 20, ['💢', '#FFFFFF'], 5, { speed: 120, size: 20, life: 0.6 });
    },
    awake() { playSfx(ctx, 'ding'); if (finger) A.burst(finger.x, finger.y, ['#FFFFFF', '#6FD0FF'], 8, { speed: 120, life: 0.35, gravity: 0 }); },
    goldup() { playSfx(ctx, 'sparkle'); },
    rain() { banner = { text: ctx.L(CHOP_LINES.rain), n: 5, t: -0.35, x: A.W / 2, y: A.H * 0.3 }; playSfx(ctx, 'fanfare'); speak('rain', 2); },
    over() { salad(); },
  };
  const fall = () => { L.mode = 'fall'; L.vx = clamp(L.vx, -260, 260) * 0.5; L.vy = Math.min(L.vy * 0.2, -180 * box.k); L.t = 0; };

  // ---- the end: everything is salad. The bowl fills by what she has earned; the hedgehog sleeps on (or is up already)
  function salad() {
    const share = clamp(R.points / CHOP.target[ctx.level], 0.12, 1.1), n = Math.round(6 + share * 24), w = bowlW();
    const green = KINDS.map((x, i) => (x.sweet ? -1 : i)).filter((i) => i >= 0); // (the bowl is Lucky's: no biscuits, no ice cream)
    const heap = []; // where each piece comes to lie: rows from the bottom up, each shorter
    for (let row = 0; heap.length < n; row++) { const m = Math.max(1, 6 - Math.floor(row * 0.7) - (row < 1 ? 1 : 0)); for (let i = 0; i < m && heap.length < n; i++) heap.push([((i + 0.5) / m - 0.5) * w * (0.8 - row * 0.06) + rnd(-4, 4), -row * 12 * box.k]); }
    done = { t: 0, list: heap.map(([x, y], i) => ({ x, y, d: 0.28 + (i / n) * 1.15, i: one(green), x0: rnd(-0.5, 0.5) * A.W, rot: rnd(-0.5, 0.5), in: false })), top: heap.at(-1)[1], share, hog: R.woke === 0, say: ctx.L(R.woke ? one(HOG_END) : ['Хр-р-р…', 'Zzzzz…']) };
    for (const t of R.things) if (!t.done && !t.awake && t.wait <= 0 && t.y < A.H) { if (t.hog) continue; split(t, rnd(-0.6, 0.6), 0); }
    R.things = [];
    playSfx(ctx, 'gong'); L.path = null; if (L.mode === 'dash') fall();
    ctx.won = R.points; // leaving from here on keeps the record too
    speak('done', 0);
  }
  const bowlW = () => Math.min(A.W * 0.62, 250 * box.k);
  const bowl = (front) => cached('bowl' + front, bowlW() * 1.1, bowlW() * 0.5, (x, w, h) => {
    const cx = w / 2, rx = bowlW() / 2, ry = rx * 0.2, y = ry + 6;
    if (!front) { x.fillStyle = '#B9793F'; x.beginPath(); x.ellipse(cx, y, rx, ry, 0, 0, 7); x.fill(); x.fillStyle = '#7A4A24'; x.beginPath(); x.ellipse(cx, y + 2, rx * 0.93, ry * 0.86, 0, 0, 7); x.fill(); return; }
    const q = x.createLinearGradient(cx - rx, 0, cx + rx, 0); q.addColorStop(0, '#C98848'); q.addColorStop(0.35, '#EDB777'); q.addColorStop(0.7, '#CF8C4B'); q.addColorStop(1, '#9C602D');
    x.fillStyle = q; x.beginPath(); x.moveTo(cx - rx, y); x.ellipse(cx, y, rx, ry, 0, Math.PI, 0, true); x.bezierCurveTo(cx + rx * 0.96, h * 0.82, cx + rx * 0.45, h * 0.97, cx, h * 0.97); x.bezierCurveTo(cx - rx * 0.45, h * 0.97, cx - rx * 0.96, h * 0.82, cx - rx, y); x.fill();
    x.strokeStyle = '#F7D3A0'; x.lineWidth = 4; x.beginPath(); x.ellipse(cx, y, rx - 2, ry - 1, 0, Math.PI, 0, true); x.stroke();
    x.strokeStyle = '#FFFFFF38'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - rx * 0.72, h * 0.5); x.quadraticCurveTo(cx - rx * 0.6, h * 0.74, cx - rx * 0.3, h * 0.84); x.stroke();
  });
  function drawSalad(dt) {
    const { g, W, H } = A, k = box.k, up = 1 - (1 - clamp(done.t / 0.32, 0, 1)) ** 3, w = bowlW(), h = w * 0.5, by = H + h - up * (h * 1.5 + 16 * k), rim = by - h / 2 + w * 0.1 + 6, x = W / 2;
    done.t += dt;
    // Tali comes running to have a look
    const tx = Math.min(W * 0.5 - w * 0.62, -80 + done.t * 330 * k), still = tx >= W * 0.5 - w * 0.62 - 1, ts = 116 * k, tf = still ? 6 : Math.floor(done.t * 14) % 6;
    if (tali.complete && tali.naturalWidth) g.drawImage(tali, (tf % 4) * 320, Math.floor(tf / 4) * 320, 320, 320, tx - ts / 2, H - 14 * k - ts * 0.91 - (still ? Math.abs(Math.sin(done.t * 8)) * 12 * k : 0), ts, ts);
    if (still && !done.bark) { done.bark = true; playSfx(ctx, 'bark'); }
    const b0 = bowl(0), b1 = bowl(1), bh = b0.height / A.dpr;
    put(b0, x, by - h / 2 + bh / 2);
    let landed = 0;
    for (const p of done.list) {
      const q = clamp((done.t - p.d) / 0.42, 0, 1); if (q <= 0) continue;
      const tx1 = x + p.x, ty = rim + p.y + 4 * k, y = -60 + (ty + 60) * q * q, xx = x + p.x0 * (1 - q) + p.x * q;
      if (q >= 1) { landed++; if (!p.in) { p.in = true; done.jolt = 1; playSfx(ctx, landed % 3 ? 'bubble' : 'pop'); } }
      put(slice(KINDS[p.i], p.i), q < 1 ? xx : tx1, y, { rot: p.rot + (1 - q) * 5 });
    }
    // the hedgehog on the very top
    const hq = clamp((done.t - 1.5) / 0.4, 0, 1), hs = 78 * k;
    if (hq > 0) { const ty = rim + done.top - hs * 0.42, y = -80 + (ty + 80) * hq * hq; if (hq >= 1 && !done.hogIn) { done.hogIn = true; done.jolt = 1.6; playSfx(ctx, 'boing'); if (done.share >= 1) { A.burst(x, rim, ['#FFE27A', '#FF9EC8', '#9BD7FF', '#B6F0A0', '#FFFFFF'], 44, { speed: 420, life: 1.4 }); playSfx(ctx, 'fanfare'); } } A.emoji(done.hog ? SLEEPER : WOKEN, x, y + Math.sin(done.t * 3) * 1.5, hs, { outline: true }); if (hq >= 1) say(x + 34 * k, y - hs * 0.56, done.say); }
    done.jolt = Math.max(0, (done.jolt || 0) - dt * 6);
    put(b1, x, by - h / 2 + bh / 2 + done.jolt * 2.5);
  }

  // ---- small drawings
  function say(x, y, text) { // a speech bubble, its tail pointing down to (x, y)
    const { g } = A; g.font = `800 ${16 * Math.max(0.9, box.k)}px ${FONT}`; const w = g.measureText(text).width + 22, h = 32, bx = clamp(x - w * 0.3, 8, A.W - w - 8), by = Math.max(A.top + 6, y - h - 9);
    g.fillStyle = '#FFFFFF'; rrect(g, bx, by, w, h, 14); g.fill(); g.beginPath(); g.moveTo(clamp(x, bx + 14, bx + w - 24), by + h - 1); g.lineTo(x, by + h + 9); g.lineTo(clamp(x + 13, bx + 24, bx + w - 12), by + h - 1); g.fill();
    g.fillStyle = '#4A2B4F'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, bx + w / 2, by + h / 2 + 1);
  }
  // the blade: thin at its end, widest near the tip, sharp in front; smooth through the finger's points
  const PX = new Float32Array(160), PY = new Float32Array(160), PW = new Float32Array(160);
  function blade(pts, now, col, dull) {
    const list = pts.filter((p) => now - p.t < 0.15), n = list.length;
    if (n < 2) return;
    const { g } = A, sub = 5; let m = 0;
    for (let i = 0; i < n - 1; i++) {
      const p0 = list[Math.max(0, i - 1)], p1 = list[i], p2 = list[i + 1], p3 = list[Math.min(n - 1, i + 2)];
      for (let j = 0; j < sub && m < 158; j++) { const t = j / sub, a = t * t, b = a * t; PX[m] = 0.5 * (2 * p1.x + (p2.x - p0.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * a + (3 * p1.x - p0.x - 3 * p2.x + p3.x) * b); PY[m] = 0.5 * (2 * p1.y + (p2.y - p0.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * a + (3 * p1.y - p0.y - 3 * p2.y + p3.y) * b); m++; }
    }
    PX[m] = list[n - 1].x; PY[m] = list[n - 1].y; m++;
    let len = 0; for (let i = 1; i < m; i++) len += Math.hypot(PX[i] - PX[i - 1], PY[i] - PY[i - 1]);
    if (len < 6) return;
    const wide = Math.min(8.5, 2.5 + len * 0.055) * box.k * (dull ? 0.45 : 1);
    let at = 0;
    for (let i = 0; i < m; i++) { if (i) at += Math.hypot(PX[i] - PX[i - 1], PY[i] - PY[i - 1]); const u = at / len; PW[i] = wide * (u < 0.8 ? (u / 0.8) ** 1.25 : Math.sqrt(Math.max(0, (1 - u) / 0.2))); }
    const shape = (k) => {
      g.beginPath(); g.moveTo(PX[0], PY[0]);
      for (const s of [1, -1]) for (let q = 0; q < m; q++) { const i = s > 0 ? q : m - 1 - q, a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1), dx = PX[b] - PX[a], dy = PY[b] - PY[a], d = Math.hypot(dx, dy) || 1; g.lineTo(PX[i] - (dy / d) * PW[i] * k * s, PY[i] + (dx / d) * PW[i] * k * s); }
      g.closePath(); g.fill();
    };
    if (dull) { g.globalAlpha = 0.5; g.fillStyle = '#C9C6D6'; shape(1); g.globalAlpha = 1; return; }
    g.fillStyle = col[1]; g.globalAlpha = 0.28; shape(2.7); g.globalAlpha = 0.85; shape(1.6); g.globalAlpha = 1; g.fillStyle = col[0]; shape(0.92);
  }
  const cell = (f, x, y, s, flip, rot, al = 1) => {
    if (!sheet.complete || !sheet.naturalWidth) return;
    const { g } = A, i = NINJA.f[f]; g.save(); g.globalAlpha = al; g.translate(x, y); if (rot) g.rotate(rot); if (flip) g.scale(-1, 1);
    g.drawImage(sheet, (i % NINJA.cols) * 320, Math.floor(i / NINJA.cols) * 320, 320, 320, -s / 2, -s / 2, s, s); g.restore();
  };
  // ---- Lucky: he flies along the stroke a blink behind the finger, then tumbles down and lands on his feet
  function lucky(dt) {
    const { g } = A, s = L.size, k = box.k;
    L.t += dt; L.sad -= dt; L.happy -= dt;
    if (L.mode === 'dash') {
      const pts = L.path.pts, want = R.clock - 0.05, p = pts.find((q) => q.t >= want) || pts.at(-1), x0 = L.x, y0 = L.y, f = 1 - Math.exp(-dt * 27);
      const gx = clamp(p.x, s * 0.2, A.W - s * 0.2), gy = clamp(p.y, A.top, ground());
      L.x += (gx - L.x) * f; L.y += (gy - L.y) * f;
      if (dt > 0) { L.vx = (L.x - x0) / dt; L.vy = (L.y - y0) / dt; }
      if (Math.abs(L.vx) > 60) L.face = Math.sign(L.vx);
      L.old.push({ x: x0, y: y0 }); if (L.old.length > 5) L.old.shift();
      const steep = Math.abs(L.vy) > Math.abs(L.vx) * 1.5; L.f = steep && L.vy < 0 ? 'slashUp' : 'slashR';
      L.a = clamp(Math.atan2(L.vy, Math.abs(L.vx) + 200), -0.7, 0.7) * L.face * (steep && L.vy < 0 ? 0.25 : 0.8);
      if (L.path !== R.stroke && Math.hypot(gx - L.x, gy - L.y) < 16 * k) fall();
    } else if (L.mode === 'fall') {
      L.old.shift();
      L.vy += 2300 * k * dt; L.x = clamp(L.x + L.vx * dt, s * 0.4, A.W - s * 0.4); L.y += L.vy * dt;
      L.f = 'spin'; L.a = clamp(L.t * 13, 0, 6.28) * L.face; if (L.a === 6.28 * L.face) { L.a = 0; L.f = 'land'; }
      if (L.y >= ground()) { L.y = ground(); L.mode = 'stand'; L.t = 0; L.a = 0; A.burst(L.x, A.H - 16 * k, ['#FFFFFF', '#EDE3D2'], 6, { speed: 90, size: 15, life: 0.35, gravity: 40 }); if (done) playSfx(ctx, 'thump'); }
    } else {
      L.old.length = 0;
      L.f = L.sad > 0 ? 'oops' : L.t < 0.2 ? 'land' : done || L.happy > 0 ? 'cheer' : 'stance';
      if (done) { const x = Math.min(A.W - s * 0.42, A.W / 2 + bowlW() * 0.62); L.x += (x - L.x) * Math.min(1, dt * 6); L.face = -1; }
    }
    const hop = L.mode === 'stand' ? (done || L.happy > 0 ? Math.abs(Math.sin(A.t * 9)) * 16 * k : 0) : 0, br = L.mode === 'stand' && !hop ? Math.sin(A.t * 3.4) * 0.018 : 0;
    if (L.mode === 'stand') { g.fillStyle = 'rgba(30, 25, 50, .2)'; g.beginPath(); g.ellipse(L.x, A.H - 13 * k, s * 0.3, s * 0.05, 0, 0, 7); g.fill(); }
    L.old.forEach((o, i) => cell(L.f, o.x, o.y, s, L.face < 0, L.a, 0.07 * (i + 1)));
    const lx = L.x, ly = L.y - hop;
    if (sheet.complete && sheet.naturalWidth) { g.save(); g.translate(lx, ly + s * 0.41); g.scale(1 - br, 1 + br); cell(L.f, 0, -s * 0.41, s, L.face < 0, L.a); g.restore(); }
    else { const im = bake(L.sad > 0 ? ctx.svgSad : L.mode === 'dash' || L.happy > 0 ? ctx.svgHappy : ctx.svgOk); if (im.complete) { g.save(); g.translate(lx, ly); g.rotate(L.a); paint(g, im, -s * 0.42, -s * 0.46, s * 0.84, s * 0.88); g.restore(); } }
  }
  // the hand that shows how: a stroke through the first thing that is up there. Till her first cut ever; after that only when
  // she has tapped three times, or on Easy hasn't struck for six seconds, and three times a game at most
  const help = () => { if (helps < 3) { helps++; struck = R.t; hintT = 2.6; } };
  function hint(dt) {
    hintT -= dt;
    if ((!knows || ctx.level === 'easy') && R.t - struck > 6 && R.things.some((q) => q.wait <= 0 && !q.hog && !q.awake)) help();
    if (!(!knows && swings === 0 && R.t > 0.7) && hintT <= 0) return;
    if (done || finger || R.state === 'cut') return;
    const t = R.things.filter((q) => q.wait <= 0 && !q.hog && !q.awake && q.y < A.H * 0.86).sort((a, b) => a.y - b.y)[0], x = t ? clamp(t.x, 90, A.W - 90) : A.W / 2, y = t ? t.y : A.H * 0.5;
    const q = (A.t % 0.95) / 0.95, m = clamp(q / 0.55, 0, 1), sp = 84 * box.k, at = (u) => ({ x: x - sp + 2 * sp * u, y: y + 42 * box.k * (1 - 2 * u) });
    if (q < 0.8) blade(Array.from({ length: 6 }, (_, i) => ({ ...at(Math.max(0, m - (5 - i) * 0.11)), t: A.t })), A.t, BLADE[1]);
    const p = at(m); A.emoji('👆', p.x + 8, p.y + 22, 46 * box.k, { alpha: q > 0.8 ? (1 - q) * 5 : 1 });
  }

  game.frame = (dt) => {
    const { g, W, H } = A, k = box.k, real = dt;
    R.step(dt);
    if (warm < KINDS.length) { mask(A.sprite(KINDS[warm].e, 80 * k, true)); splat(KINDS[warm].c[0], warm % 3); warm++; } // one a frame, before the first cut needs them
    const ev = R.ev; R.ev = [];
    for (const e of ev) ON[e.type]?.(e);
    if (R.freeze > 0) dt = 0; else if (R.slow > 0) dt *= 0.34;
    g.clearRect(0, 0, W, H);
    V.draw(real); airy(real);
    if (R.slow > 0) { g.fillStyle = `rgba(40, 24, 80, ${0.26 * clamp(R.slow * 3, 0, 1)})`; g.fillRect(-8, -8, W + 16, H + 16); }
    for (const s of splats) { s.l -= dt; put(splat(s.c, s.n), s.x, s.y + (1.3 - s.l) * 10, { rot: s.rot, s: s.s * k * Math.min(1, 0.6 + (1.3 - s.l) * 6), al: clamp(s.l / 0.9, 0, 1) * 0.5 }); }
    splats = splats.filter((s) => s.l > 0);
    // the halves: in full colour for a moment, then paler, so that what is whole stands out
    for (const h of halves) { h.l = (h.l || 0) + dt; h.vy += box.H * 1.55 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; g.save(); g.globalAlpha = clamp(1 - (h.l - 0.25) * 1.22, 0.45, 1); g.translate(h.x, h.y); g.rotate(h.rot); g.drawImage(h.c, -h.size / 2 - h.dx, -h.size / 2 - h.dy, h.size, h.size); g.restore(); if (h.y > H + h.size) { h.out = true; pool.push(h.c); } }
    if (halves.some((h) => h.out)) halves = halves.filter((h) => !h.out);
    if (done) drawSalad(real);
    lucky(R.freeze > 0 ? 0 : real);
    // ---- what flies
    for (const t of R.things) {
      if (t.done || t.wait > 0) continue;
      if (t.gold) { g.globalAlpha = 0.55 + 0.25 * Math.sin(A.t * 9); const q = g.createRadialGradient(t.x, t.y, 8, t.x, t.y, t.size * 1.05); q.addColorStop(0, '#FFF1A8'); q.addColorStop(1, '#FFE27A00'); g.fillStyle = q; g.beginPath(); g.arc(t.x, t.y, t.size * 1.05, 0, 7); g.fill(); g.globalAlpha = 1; if (Math.random() < 0.3) A.burst(t.x + rnd(-20, 20), t.y + rnd(-20, 20), ['#FFE27A', '#FFFFFF'], 1, { speed: 30, size: 12, life: 0.5, gravity: 40 }); put(picOf(t), t.x, t.y, { rot: t.rot }); continue; }
      if (t.hog || t.awake) { A.emoji(t.awake ? WOKEN : SLEEPER, t.x, t.y, t.size * 1.12, { rot: t.rot, outline: true }); if (t.hog) { const z = (A.t * 0.9 + t.id * 0.3) % 1; g.globalAlpha = Math.sin(z * Math.PI); g.font = `900 ${(13 + z * 9) * k}px ${FONT}`; g.lineWidth = 3; g.strokeStyle = '#4A2B7F99'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.strokeText('z', t.x + (26 + z * 12) * k, t.y - (26 + z * 24) * k); g.fillText('z', t.x + (26 + z * 12) * k, t.y - (26 + z * 24) * k); g.globalAlpha = 1; } continue; }
      if (t.jig > 0) t.jig -= dt;
      A.emoji(what(t).e, t.x, t.y, t.size, { rot: t.rot + (t.jig > 0 ? Math.sin(t.jig * 40) * 0.25 : 0), outline: true });
    }
    for (const d of drops) { d.l -= dt; d.vy += 900 * k * dt; d.x += d.vx * dt; d.y += d.vy * dt; const v = Math.hypot(d.vx, d.vy), a = Math.atan2(d.vy, d.vx); g.globalAlpha = clamp(d.l * 4, 0, 1); g.fillStyle = d.c; g.beginPath(); g.ellipse(d.x, d.y, d.r * (1 + v * 0.0022), d.r * 0.8, a, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    drops = drops.filter((d) => d.l > 0);
    // ---- the blade
    const st = R.stroke; if (st) tail = st.pts;
    blade(tail, R.clock, BLADE[multOf(R.combo)]);
    if (!st && R.state === 'spent' && finger && !done) { blade(R.hist, R.clock, null, true); }
    if (R.sleep > 0 && !done) { const p = finger || L; A.emoji('😴', p.x + (finger ? 0 : 0), p.y - (finger ? 34 : L.size * 0.62), 38 * k, { rot: Math.sin(A.t * 6) * 0.14 }); }
    if (flash > 0) { g.fillStyle = `rgba(255, 255, 255, ${0.24 * flash})`; g.fillRect(-8, -8, W + 16, H + 16); flash = Math.max(0, flash - real * 9); }
    if (bubble) { bubble.t -= real; const t = bubble.thing; if (bubble.t > 0 && !t.done) say(t.x + 10 * k, Math.max(t.y, A.top + 60) - t.size * 0.55, bubble.text); else bubble = null; }
    if (banner) {
      banner.t += real; const b = banner, q = b.t;
      if (q > 1) banner = null;
      else if (q > 0) { const s = (b.n > 4 ? 40 : b.n > 3 ? 35 : 30) * k * (q < 0.13 ? 0.5 + q * 5.4 : 1.2 - Math.min(0.2, (q - 0.13) * 2)), half = b.text.length * s * 0.29 + 8; g.globalAlpha = clamp((1 - q) * 4, 0, 1); g.save(); g.translate(half * 2 > W ? W / 2 : clamp(b.x, half, W - half), clamp(b.y, A.top + 50, H - 90)); g.rotate(-0.07); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${Math.min(s, (W - 24) / (b.text.length * 0.58))}px ${FONT}`; g.lineJoin = 'round'; g.lineWidth = 9 * k; g.strokeStyle = '#6A2A8C'; g.strokeText(b.text, 0, 0); g.fillStyle = b.n > 4 ? '#FFE14D' : b.n > 3 ? '#FF9ED0' : '#FFFFFF'; g.fillText(b.text, 0, 0); g.restore(); g.globalAlpha = 1; }
    }
    if (!done) hint(real);
    const left = SECS - R.t;
    hud(ctx, R.points, multOf(R.combo), done ? 0 : left, {});
    if (done?.t > 3.2) finish();
    if (!done && left < 10 && Math.floor(left) !== lastTick) { lastTick = Math.floor(left); playSfx(ctx, 'tick'); }
  };
  A.start();
  return { cleanup: () => A.cleanup(), stop: () => { A.cleanup(); return R.points; } };
}

// ---------- its card ----------
const halves = (e) => `<b class="h0">${tag(e)}</b><b class="h1">${tag(e)}</b>`;
const ninjaHtml = (cls, me, el = 'i') => `<${el} class="${cls}">${SPRITES.games?.ninja ? '<b class="nin-pic"></b>' : me}</${el}>`;

export const CHOP = {
  id: 'chop', emoji: '🥷', open: true, action: true, energy: 10, great: 24,
  target: { easy: 2800, normal: 4600, hard: 9300 }, heart: { easy: 2400, normal: 3900, hard: 7900 },
  needs: (ctx) => [...VEG.map((v) => v.e), ...ctx.skin.chop.map((x) => x.e), SLEEPER, WOKEN, NINJA.src, 'img/run/tali.webp', ...visitPics(ctx.skin)],
  card: (me, skin) => `<i class="gb-ray"></i><i class="gb-slash"></i><i class="gb-cut c0">${halves(VEG[2].e)}</i><i class="gb-cut c1">${halves(skin.chop[0].e)}</i>${ninjaHtml('gb-nin', me)}`,
  demo: (me, skin) => `<span class="cd-v v0">${halves('🥕')}</span><span class="cd-v v1">${halves(skin.chop[0].e)}</span><span class="cd-v v2">${halves('🥒')}</span><span class="cd-hog">${tag(SLEEPER)}</span>${ninjaHtml('cd-nin', me, 'span')}<span class="cd-blade"></span><span class="cd-pts">+60</span><span class="gd-hand">👆</span>`,
  css: `
.d-chop { background: linear-gradient(#8FD0F7, #DDF3FF 66%, #8CCB5C 67%, #79B94C); }
.d-chop .cd-v { width: 36px; height: 36px; font-size: 32px; animation-name: cdUp; }
.cd-v b, .gb-cut b { position: absolute; inset: 0; } .cd-v .em, .gb-cut .em { display: block; width: 100%; height: 100%; object-fit: contain; }
.cd-v .h0, .gb-cut .h0 { clip-path: polygon(-20% -20%, 120% -20%, 120% 30%, -20% 72%); } .cd-v .h1, .gb-cut .h1 { clip-path: polygon(-20% 72%, 120% 30%, 120% 120%, -20% 120%); }
.d-chop .v0 { left: 44px; --y: 34px; } .d-chop .v1 { left: 98px; --y: 20px; } .d-chop .v2 { left: 152px; --y: 4px; }
.cd-v .h0 { animation: cdHalfA 3.6s infinite; } .cd-v .h1 { animation: cdHalfB 3.6s infinite; } .v1 b { animation-delay: .06s !important; } .v2 b { animation-delay: .12s !important; }
.d-chop .cd-hog { left: 196px; font-size: 0; width: 36px; animation-name: cdHog; } .cd-hog .em { width: 100%; height: auto; }
.d-chop .cd-nin { left: 4px; top: 54px; width: 58px; height: 58px; animation-name: cdNinja; }
.nin-pic { display: block; width: 100%; height: 100%; background: url(img/games/ninja.webp) 0 0 / 400% 200%; } .cd-nin .nin-pic { animation: cdPose 3.6s steps(1) infinite; } .cd-nin .gd-lucky { font-size: 32px; }
.d-chop .cd-blade { left: 22px; top: 55px; width: 186px; height: 11px; background: linear-gradient(90deg, #6FD0FF00, #fff 45%); clip-path: polygon(0 50%, 84% 0, 100% 50%, 84% 100%); transform-origin: 0 50%; filter: drop-shadow(0 0 3px #38AEEF); animation-name: cdBlade; animation-timing-function: linear; }
.d-chop .cd-pts { left: 96px; top: 6px; font-size: 20px; font-weight: 900; color: #FFD21F; text-shadow: 0 2px 0 #7A3BA0, 0 0 3px #7A3BA0; animation-name: cdPts; }
.d-chop .gd-hand { left: 24px; top: 78px; animation-name: cdHand; }
@keyframes cdUp { 0% { top: 118px; } 20%, 28% { top: var(--y); animation-timing-function: ease-in; } 60%, 100% { top: 124px; } }
@keyframes cdHalfA { 0%, 29% { transform: none; } 60%, 100% { transform: translate(-16px, -26px) rotate(-70deg); } }
@keyframes cdHalfB { 0%, 29% { transform: none; } 60%, 100% { transform: translate(14px, 0) rotate(60deg); } }
@keyframes cdHog { 0%, 44% { top: 118px; rotate: -8deg; } 62%, 72% { top: 32px; rotate: 6deg; } 96%, 100% { top: 120px; rotate: 14deg; } }
@keyframes cdBlade { 0%, 24% { transform: rotate(-13deg) scaleX(0); opacity: 1; } 34% { transform: rotate(-13deg) scaleX(1); opacity: 1; } 42%, 100% { transform: rotate(-13deg) scaleX(1); opacity: 0; } }
@keyframes cdHand { 0%, 24% { left: 24px; top: 78px; } 34%, 46% { left: 206px; top: 22px; } 72%, 100% { left: 24px; top: 78px; } }
@keyframes cdPts { 0%, 34% { opacity: 0; scale: .4; } 39%, 54% { opacity: 1; scale: 1.15; } 62%, 100% { opacity: 0; scale: 1; } }
@keyframes cdNinja { 0%, 25% { left: 4px; top: 54px; } 37% { left: 158px; top: 12px; animation-timing-function: ease-in; } 50%, 74% { left: 168px; top: 54px; } 86% { left: 86px; top: 26px; } 97%, 100% { left: 4px; top: 54px; } }
@keyframes cdPose { 0%, 100% { background-position: 0 0; } 25% { background-position: 66.667% 0; } 38% { background-position: 0 100%; } 50% { background-position: 33.333% 100%; } 55% { background-position: 100% 100%; } 74% { background-position: 0 100%; } 97% { background-position: 33.333% 100%; } }
.game-item.gb-chop { background: linear-gradient(#FF9A5C, #FF5F86 62%, #A744A0); }
.gb-ray { inset: -40%; background: repeating-conic-gradient(#FFFFFF26 0 9deg, #FFFFFF00 9deg 20deg); -webkit-mask: radial-gradient(#000, #0000 68%); mask: radial-gradient(#000, #0000 68%); animation: gbRay 26s linear infinite; }
.gb-cut { width: 46px; height: 46px; font-size: 38px; line-height: 1; } .gb-cut.c0 { right: 6%; top: 36px; } .gb-cut.c1 { left: 5%; top: 7px; width: 34px; height: 34px; font-size: 28px; }
.gb-cut .h0 { animation: gbHalfA 2.4s ease-in-out infinite; } .gb-cut .h1 { animation: gbHalfB 2.4s ease-in-out infinite; }
.gb-nin { left: 50%; margin-left: -72px; top: 3px; width: 108px; height: 108px; animation: gbNin 2.4s ease-in-out infinite; } .gb-nin .nin-pic { background-position: 66.667% 0; } .gb-nin .gd-lucky { font-size: 52px; margin: 12px 0 0 16px; }
.gb-slash { left: 3%; top: 60px; width: 98%; height: 11px; background: linear-gradient(90deg, #fff0, #fff 70%); clip-path: polygon(0 50%, 86% 0, 100% 50%, 86% 100%); rotate: -20deg; animation: gbSlash 2.4s ease-in-out infinite; }
@keyframes gbRay { to { rotate: 360deg; } }
@keyframes gbHalfA { 0%, 100% { transform: translate(1px, -5px) rotate(8deg); } 50% { transform: translate(3px, -9px) rotate(15deg); } }
@keyframes gbHalfB { 0%, 100% { transform: translate(1px, 5px) rotate(4deg); } 50% { transform: translate(2px, 9px) rotate(9deg); } }
@keyframes gbNin { 0%, 100% { translate: -3px 3px; } 50% { translate: 4px -3px; } }
@keyframes gbSlash { 0%, 20% { opacity: .95; } 60%, 80% { opacity: .35; } 100% { opacity: .95; } }
`,
  run,
};
