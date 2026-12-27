// Bubble Rescue: animals sit in clear bubbles among coloured ones. She aims with a finger and lets go, and Lucky tosses a
// bubble there: three of a colour pop, a friend beside them is free, and whatever hangs on nothing falls. A board is won
// when all the friends are out. There is no clock; when the bubbles run out, the rest hop out by themselves.
//
// The rules know nothing of the page: the board is a list of cells, everything is measured in the bubble's radius, and
// the little player that counts how many bubbles a board needs (solve) runs in plain node too.
import { core, playSfx, clamp, rnd, one, peek } from './arcade.js';
import { image, bake, paint, tag, fileOf } from './gamekit.js';
import { SPRITES } from './sprites.js';
import { visitor, visitPics } from './season.js';

export const BUBBLES_LINES = {
  hold: ['Держитесь, мы идём!', 'Hold on, we\'re coming!'], free: ['Есть! Свобода!', 'Yes! Free!'], all: ['Все на свободе!', 'Everyone is free!'],
  big: ['Вот это дождь!', 'It\'s raining bubbles!'], rest: ['Остальные выберутся сами!', 'The rest will hop out themselves!'],
};

// ---------- the rules ----------
// cols × rows of bubbles, how many colours and friends; need: how many bubbles a careful player uses (other boards are
// thrown away); spare: how many more she gets; help: how often the next colour is one that two together wait for
export const LEVEL = {
  easy: { cols: 8, colours: 4, rows: 6, friends: 3, need: [6, 9], spare: 0.8, help: 0.75 },
  normal: { cols: 9, colours: 5, rows: 7, friends: 4, need: [9, 13], spare: 0.6, help: 0.55 },
  hard: { cols: 9, colours: 6, rows: 9, friends: 5, need: [13, 19], spare: 0.45, help: 0.45 },
};
export const PTS = { pop: 10, more: 5, fall: 15, friend: 100, left: 60, row: 10 }; // (a bubble that is left is worth more than what it would pop: to free them quickly pays best)
const ROW = Math.sqrt(3), MAX = 22, FRIEND = 10; // a cell is -1 (empty), a colour, or FRIEND + who
// where each cell is, and its neighbours. Every second row is one bubble shorter and half a bubble to the right
const grids = {};
export function gridOf(N) {
  if (grids[N]) return grids[N];
  const G = { N, x: [], y: [], ok: [], near: [], row: [] };
  for (let r = 0; r < MAX; r++) for (let c = 0; c < N; c++) { G.x.push(1 + 2 * c + (r & 1)); G.y.push(1 + r * ROW); G.ok.push(c < N - (r & 1)); G.row.push(r); }
  for (let r = 0; r < MAX; r++) for (let c = 0; c < N; c++) {
    const o = r & 1, l = [];
    for (const [a, b] of [[r, c - 1], [r, c + 1], [r - 1, c - 1 + o], [r - 1, c + o], [r + 1, c - 1 + o], [r + 1, c + o]]) if (a >= 0 && a < MAX && b >= 0 && b < N - (a & 1)) l.push(a * N + b);
    G.near.push(c < N - o ? l : []);
  }
  return (grids[N] = G);
}
export const empty = (N) => new Int8Array(N * MAX).fill(-1);
// where a bubble shot from (x0, y0) at the angle a stops: the way it goes, and the cell it sits in. The picture of the aim,
// the flight and the landing all come from here, so they can't disagree
const TOUCH = 1.74; // two bubbles meet a little closer than their edges, so it slips through narrow places
export function trace(G, b, x0, y0, a) {
  const pts = [[x0, y0]], w = 2 * G.N - 1;
  let x = x0, y = y0, dx = Math.cos(a), dy = -Math.sin(a), last = -1;
  for (let n = b.length - 1; n >= 0; n--) if (b[n] >= 0) { last = n; break; }
  for (let turn = 0; turn < 12; turn++) {
    let t = Math.min((1 - y) / dy, dx > 0 ? (w - x) / dx : dx < 0 ? (1 - x) / dx : 1e9), hit = false;
    for (let i = 0; i <= last; i++) {
      if (b[i] < 0) continue;
      const cx = G.x[i] - x, cy = G.y[i] - y, m = cx * dx + cy * dy;
      if (m <= 0) continue;
      const q = cx * cx + cy * cy - m * m;
      if (q >= TOUCH * TOUCH) continue;
      const s = m - Math.sqrt(TOUCH * TOUCH - q);
      if (s < t) { t = Math.max(0, s); hit = true; }
    }
    x += dx * t; y += dy * t; pts.push([x, y]);
    if (hit || y <= 1.0001) {
      // the nearest free place
      let best = -1, d0 = 1e9;
      const r0 = Math.max(0, Math.round((y - 1) / ROW) - 1);
      for (let i = r0 * G.N; i < Math.min(b.length, (r0 + 3) * G.N); i++) {
        if (b[i] >= 0 || !G.ok[i]) continue;
        if (i >= G.N && !G.near[i].some((j) => b[j] >= 0)) continue;
        const d = (G.x[i] - x) ** 2 + (G.y[i] - y) ** 2;
        if (d < d0) { d0 = d; best = i; }
      }
      return { pts, cell: best, off: Math.sqrt(d0) };
    }
    dx = -dx;
  }
  return { pts, cell: -1, off: 0 };
}
// a bubble of this colour comes to the cell: what pops (d: how far from it), who is free, what falls. b is changed
export function settle(G, b, cell, colour) {
  b[cell] = colour;
  const dist = new Map([[cell, 0]]), group = [cell], pop = [], free = [], fall = [];
  for (let k = 0; k < group.length; k++) for (const j of G.near[group[k]]) if (b[j] === colour && !dist.has(j)) { dist.set(j, dist.get(group[k]) + 1); group.push(j); }
  if (group.length < 3) return { pop, free, fall, same: group.length };
  for (const i of group) { pop.push({ i, v: colour, d: dist.get(i) }); b[i] = -1; }
  for (const i of group) for (const j of G.near[i]) if (b[j] >= FRIEND) { free.push({ i: j, v: b[j], d: dist.get(i) + 1 }); b[j] = -1; }
  const held = new Uint8Array(b.length), q = [];
  for (let i = 0; i < G.N; i++) if (b[i] >= 0) { held[i] = 1; q.push(i); }
  while (q.length) for (const j of G.near[q.pop()]) if (b[j] >= 0 && !held[j]) { held[j] = 1; q.push(j); }
  for (let i = 0; i < b.length; i++) if (b[i] >= 0 && !held[i]) { (b[i] >= FRIEND ? free : fall).push({ i, v: b[i], d: 0, loose: true }); b[i] = -1; }
  return { pop, free, fall, same: group.length };
}
export const friendsIn = (b) => { let n = 0; for (const v of b) if (v >= FRIEND) n++; return n; };
// the next colour: only what is still there; now and then (help) one that has two together waiting for it
export function deal(G, b, help, not = -1) {
  const on = [], two = [];
  for (let i = 0; i < b.length; i++) {
    const v = b[i]; if (v < 0 || v >= FRIEND) continue;
    if (!on.includes(v)) on.push(v);
    if (!two.includes(v) && G.near[i].some((j) => b[j] === v) && G.near[i].some((j) => b[j] < 0 && j > i)) two.push(v);
  }
  if (!on.length) return -1;
  const from = two.length && Math.random() < help ? two : on, other = from.filter((v) => v !== not);
  return one(other.length && Math.random() < 0.7 ? other : from);
}
// the best shot a careful player sees: { a, cell, v (its worth), swap }. see: the share of the ways it notices
export function best(G, b, cur, next, x0, y0, { ways = 60, see = 1, bank = 1, swap = 1 } = {}) {
  let top = null; const done = new Set(), pals = [];
  for (let i = 0; i < b.length; i++) if (b[i] >= FRIEND) pals.push(i);
  const far = (i) => { let d = 9; for (const p of pals) d = Math.min(d, Math.hypot(G.x[p] - G.x[i], G.y[p] - G.y[i]) / 2); return d; };
  for (let n = 0; n < ways; n++) {
    const a = 0.2 + (n + 0.5) / ways * (Math.PI - 0.4), t = trace(G, b, x0, y0, a);
    if (t.cell < 0 || done.has(t.cell)) continue;
    done.add(t.cell);
    if ((see < 1 && Math.random() > see) || (t.pts.length > 2 && Math.random() > bank)) continue;
    for (const [colour, sw] of next >= 0 && next !== cur && Math.random() < swap ? [[cur, false], [next, true]] : [[cur, false]]) {
      const c = b.slice(), s = settle(G, c, t.cell, colour);
      let v = s.pop.length ? 12 + s.pop.length + s.fall.length * 2 + s.free.length * 30 + (9 - far(t.cell)) * 1.6 : s.same * 3 - G.row[t.cell] * 0.35 + (9 - far(t.cell)) * (s.same > 1 ? 0.7 : 0.1);
      v += Math.random() * 0.5 - (sw ? 0.2 : 0);
      if (!top || v > top.v) top = { a, cell: t.cell, v, swap: sw };
    }
  }
  return top;
}
// how many bubbles the little player needs to free them all (max when it can't)
export function solve(G, board, help, x0, y0, max = 60, how = {}) {
  const b = board.slice(); let cur = deal(G, b, help), next = deal(G, b, help, cur), n = 0;
  while (friendsIn(b) && n < max) {
    const s = best(G, b, cur, next, x0, y0, how); if (!s) return max;
    if (s.swap) [cur, next] = [next, cur];
    settle(G, b, s.cell, cur); n++;
    if (!friendsIn(b)) break;
    cur = left(b, next) ? next : deal(G, b, help); next = deal(G, b, help, cur);
  }
  return n;
}
const left = (b, v) => b.includes(v);

// ---- a new board
// the outlines: which of the lower cells are there (x: -1 … 1 across, y: 0 … 1 down)
const SHAPES = [
  () => true,
  (x, y) => y < 0.55 || Math.abs(Math.abs(x) - 0.55) < 0.42,          // two teeth
  (x, y) => y < 0.62 || Math.abs(x) < 0.55,                          // a chin
  (x, y) => y < 0.4 || Math.abs(x) > 0.28,                           // an arch
  (x, y) => y < 0.35 || Math.sin(x * 7.5) > -0.45,                   // icicles
  (x, y) => Math.abs(x) < 1.12 - y * 0.5,                            // a funnel
];
// It is made in small steps (a generator), so that the picture never stands still meanwhile; board() makes it at once
export function* boards(level, x0, y0, who, shape = Math.floor(Math.random() * SHAPES.length)) {
  const lv = LEVEL[level], G = gridOf(lv.cols), N = lv.cols;
  for (let go = 0; ; go++) {
    const b = empty(N), form = SHAPES[(shape + Math.floor(go / 10)) % SHAPES.length];
    // colours lie in small patches
    for (let i = 0; i < lv.rows * N; i++) {
      if (!G.ok[i] || !form(G.x[i] / N - 1, G.row[i] / (lv.rows - 1))) continue;
      const by = G.near[i].filter((j) => b[j] >= 0);
      let v = by.length && Math.random() < 0.38 ? b[one(by)] : Math.floor(Math.random() * lv.colours);
      let n = 0; const seen = new Set([i]), q = [i]; while (q.length) for (const j of G.near[q.pop()]) if (b[j] === v && !seen.has(j)) { seen.add(j); q.push(j); n++; }
      if (n > 4) v = (v + 1 + Math.floor(Math.random() * (lv.colours - 1))) % lv.colours;
      b[i] = v;
    }
    // nothing hangs on air
    const held = new Set(); const q = []; for (let i = 0; i < N; i++) if (b[i] >= 0) { held.add(i); q.push(i); }
    while (q.length) for (const j of G.near[q.pop()]) if (b[j] >= 0 && !held.has(j)) { held.add(j); q.push(j); }
    for (let i = 0; i < b.length; i++) if (b[i] >= 0 && !held.has(i)) b[i] = -1;
    // the friends: deep inside, one to each part of the board, never where the first shot can touch them
    const at = [];
    for (let f = 0; f < lv.friends; f++) {
      const deep = f % 3 === 2 && lv.rows > 5 ? [2, lv.rows - 3] : f % 3 === 1 ? [1, 2] : [0, 1], can = [];
      for (let i = 0; i < b.length; i++) if (b[i] >= 0 && G.row[i] >= deep[0] && G.row[i] <= deep[1] && G.near[i].filter((j) => b[j] >= 0).length >= (G.row[i] ? 5 : 3) && at.every((j) => Math.hypot(G.x[i] - G.x[j], G.y[i] - G.y[j]) > (lv.friends > 4 ? 3.9 : 4.4))) can.push(i);
      if (!can.length) break;
      const i = one(can); at.push(i); b[i] = FRIEND + who[f % who.length];
    }
    if (at.length < lv.friends) continue;
    if (new Set(b.filter((v) => v >= 0 && v < FRIEND)).size < lv.colours) continue;
    // how many bubbles it takes: nine tries of the little player. Everyone gets enough for its worst day
    const need = [], wide = Math.floor(go / 30) * 2, [lo, hi] = [lv.need[0] - wide, lv.need[1] + wide];
    while (need.length < 9) {
      need.push(solve(G, b, lv.help, x0, y0)); yield null;
      if (need.length === 3) { const m = [...need].sort((x, y) => x - y)[1]; if (m < lo - 1 || m > hi + 2) break; }
    }
    if (need.length < 9) continue;
    need.sort((m, n) => m - n);
    if (need[4] < lo || need[4] > hi || need[8] > need[4] * 2.6 + wide) continue;
    return { b, G, shots: Math.max(Math.ceil(need[4] * (1 + lv.spare)), need[8] + 1), need };
  }
}
export function board(...a) { const g = boards(...a); for (;;) { const s = g.next(); if (s.done) return s.value; } }

// ---------- the pictures ----------
const COLOURS = ['pink', 'blue', 'green', 'yellow', 'violet', 'orange'];
const INK = ['#FF6FB0', '#3B8DF0', '#2FB36B', '#FFC91F', '#6F4BE0', '#FF8A2A'];
// what floats inside each colour, so that they can be told apart without it; the season changes some (ctx.skin.bub)
const INSIDE = ['img/icons/flower.webp', '💧', '🍀', '⭐', '🎵', '🥕'];
const FRIENDS = [
  { id: 'fr-chick', e: '🐥', name: ['Солнышко', 'Sunny'] }, { id: 'fr-kitten', e: '🐱', name: ['Тигруша', 'Stripes'] }, { id: 'fr-mouse', e: '🐭', name: ['Пип', 'Pip'] },
  { id: 'fr-bunny', e: '🐰', name: ['Снежок', 'Snowy'] }, { id: 'fr-hedgehog', e: '🦔', name: ['Колючка', 'Prickles'] }, { id: 'fr-duck', e: '🦆', name: ['Кряша', 'Puddles'] },
];
const friendPic = (n) => (SPRITES.games?.[FRIENDS[n].id] ? `img/games/${FRIENDS[n].id}.webp` : FRIENDS[n].e);
const ballPic = (v) => (SPRITES.games?.['bub-' + COLOURS[v]] ? `img/games/bub-${COLOURS[v]}.webp` : null);
const CLEAR = SPRITES.games?.['bub-clear'] ? 'img/games/bub-clear.webp' : null;
// (Easy has four colours only: what the season puts into violet and orange comes in pink and yellow there)
const inside = (skin, v, n = 6) => skin.bub[COLOURS[v]] || (n < 5 && skin.bub[COLOURS[{ 0: 4, 3: 5 }[v]]]) || INSIDE[v];
// where the friends sit when they are out: x across the screen, how far back, the size
const SEATS = [[0.07, 0], [0.93, 0], [0.185, 0], [0.83, 0], [0.125, 1], [0.885, 1], [0.24, 1], [0.985, 1], [0.02, 1], [0.3, 0]];
const BOARDS = 2, FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

function run(ctx) {
  const lv = LEVEL[ctx.level] || LEVEL.normal, level = LEVEL[ctx.level] ? ctx.level : 'normal', G = gridOf(lv.cols), N = lv.cols;
  const game = { calm: true }, A = core(ctx, game), V = visitor(A, ctx);
  const me = { ok: bake(ctx.svgOk), happy: bake(ctx.svgHappy), sad: bake(ctx.svgSad) }, leaf = image('img/run/pad-leaf.webp'), cloud = image('img/run/pad-cloud.webp'), tali = image('img/run/tali.webp');
  const order = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5);
  // the places on the screen: R a bubble's radius, (X0, Y0) the corner of the board, (LX, LY) where Lucky holds the next one
  let R = 20, X0 = 0, Y0 = 70, LX = 195, LY = 600, NX = 270, NY = 640, FLOOR = 800, maxRow = 14, size = 96, near = 220;
  const px = (i) => X0 + G.x[i] * R, py = (i) => Y0 + G.y[i] * R + slide;
  // S: the board now; next: the one that is being made; mode: make, drop, play, won, rest, over
  let S = null, ahead = null, made = null, n = 0, mode = 'make', T = 0, slide = 0, points = 0, shown = 0, row = 0, shots = 0, cur = -1, nxt = -1, spoke = -99, said = '', idle = 0, ended = false, endId = 0, reload = 0, swapT = 0, freed = 0;
  let shot = null, aim = null, queued = null, aiming = false, at = [0, 0], snap = null, lean = 0, jump = 0, face = 0, sad = 0;
  let pops = [], falls = [], pals = [], sat = [], drops = [], rockets = [], nudge = [], runner = null, look = { cell: -1, colour: -1, set: null };
  const speak = (key, gap = 10) => { if (A.t - spoke < gap || said === key) return; spoke = A.t; said = key; ctx.speak?.(BUBBLES_LINES[key]); };
  const start = () => { const who = Array.from({ length: lv.friends }, (_, i) => order[(n * lv.friends + i) % order.length]); return boards(level, N, (LY - Y0) / R, who); };
  const floorOf = () => clamp(Math.floor((LY - Y0 - 2.6 * R) / (R * ROW)) - 1, 8, MAX - 2);

  game.resize = () => {
    const w = Math.min(A.W, A.H * 0.62); R = w / (2 * N); X0 = (A.W - w) / 2; Y0 = A.top + 18; size = 100 * A.k;
    LX = A.W / 2; LY = A.H - Math.max(110, 122 * A.k); FLOOR = A.H - 12 * A.k; NX = LX + 80 * A.k; NY = A.H - 40 * A.k; maxRow = floorOf(); balls.clear();
    near = Math.min(220 * A.k, 0.75 * (LY - Y0 - (1 + (lv.rows - 1) * ROW + TOUCH) * R)); // how far she sees on Hard: on a new board never to its end, on a small phone neither
  };
  // ---- a bubble with its picture inside, drawn once for each size
  const balls = new Map(), awaited = new Set();
  const ball = (v, r = R) => {
    const key = v + '|' + Math.round(r * 2); let c = balls.get(key); if (c) return c;
    const s = r * 2 + 2, d = s * A.dpr, src = v === 'clear' ? CLEAR : ballPic(v), im = src && image(src);
    c = document.createElement('canvas'); c.width = c.height = Math.ceil(d); const x = c.getContext('2d'); x.scale(A.dpr, A.dpr); x.translate(s / 2, s / 2);
    const has = im && im.complete && im.naturalWidth;
    if (has) x.drawImage(im, -r, -r, r * 2, r * 2);
    else { const q = x.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); q.addColorStop(0, '#fff'); q.addColorStop(0.35, v === 'clear' ? '#ffffff30' : INK[v]); q.addColorStop(1, v === 'clear' ? '#cfe9ff90' : INK[v]); x.fillStyle = q; x.beginPath(); x.arc(0, 0, r - 0.5, 0, 7); x.fill(); }
    if (v !== 'clear') { // the picture in it, on a little light of its own, and a breath of the glass over it
      const q = x.createRadialGradient(0, r * 0.05, r * 0.1, 0, r * 0.05, r * 0.72); q.addColorStop(0, '#ffffffd0'); q.addColorStop(0.55, '#ffffff70'); q.addColorStop(1, '#ffffff00'); x.fillStyle = q; x.beginPath(); x.arc(0, r * 0.05, r * 0.72, 0, 7); x.fill();
      const k = A.sprite(inside(ctx.skin, v, lv.colours), r * 0.92), w = k.width / A.dpr; x.drawImage(k, -w / 2, -w / 2 + r * 0.06, w, w);
      if (has) { x.globalAlpha = 0.16; x.drawImage(im, -r, -r, r * 2, r * 2); }
    }
    // always kept: what it looks like without its pictures is good enough till they come, then all are drawn anew
    balls.set(key, c);
    for (const i of [im, v !== 'clear' && fileOf(inside(ctx.skin, v, lv.colours)) && image(fileOf(inside(ctx.skin, v, lv.colours)))]) if (i && !i.complete && !awaited.has(i)) { awaited.add(i); i.addEventListener('load', () => balls.clear(), { once: true }); }
    return c;
  };
  const put = (c, x, y, s = 1, rot = 0, al = 1) => { const { g } = A, w = c.width / A.dpr * s; if (al < 1) g.globalAlpha = al; if (rot) { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(c, -w / 2, -w / 2, w, w); g.restore(); } else g.drawImage(c, x - w / 2, y - w / 2, w, w); if (al < 1) g.globalAlpha = 1; };
  const animal = (id, x, y, s, rot = 0, up = 0) => A.emoji(friendPic(id), x, y - up, s / 1.14, { rot });
  const drip = (x, y, c, k = 7, v = 170) => { for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, s = rnd(0.35, 1) * v * A.k; drops.push({ x: x + Math.cos(a) * R * 0.6, y: y + Math.sin(a) * R * 0.6, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, c, r: rnd(1.6, 4) * A.k, l: rnd(0.25, 0.5) }); } };

  // ---- the boards, one after another
  function begin(b) { S = b; shots = b.shots; cur = deal(G, S.b, lv.help); nxt = shots > 1 ? deal(G, S.b, lv.help, cur) : -1; mode = 'drop'; T = 0; row = 0; look.cell = -1; reload = 0.2; playSfx(ctx, 'whoosh'); if (!n) speak('hold', 0); }
  const work = (ms) => { if (!ahead || made) return; const t0 = performance.now(); do { const s = ahead.next(); if (s.done) { made = s.value; ahead = null; break; } } while (performance.now() - t0 < ms); };
  function clean() { // a board's end: nothing is left hanging
    for (let i = 0; i < S.b.length; i++) if (S.b[i] >= 0 && S.b[i] < FRIEND) falls.push({ x: px(i), y: py(i), v: S.b[i], d: rnd(0, 0.4), vx: rnd(-60, 60), vy: rnd(-120, 0), pts: 0 });
    S.b.fill(-1); aim = queued = null; aiming = false;
  }
  function won() {
    mode = 'won'; T = 0; clean(); playSfx(ctx, 'fanfare'); face = 9; speak('all', 2);
    const k = shots, gap = Math.min(0.14, 1.1 / Math.max(1, k)); points += k * PTS.left; // what is left flies up as fireworks
    for (let i = 0; i < k; i++) rockets.push({ d: 0.35 + i * gap, x: LX, y: LY, tx: A.W * rnd(0.1, 0.9), ty: rnd(A.top + 60, A.H * 0.5), v: Math.floor(Math.random() * lv.colours), t: 0 });
    S.wait = 0.35 + k * gap + 1.15; shots = 0;
    V.show(); if (n >= BOARDS - 1) { ctx.won = points; A.burst(A.W / 2, A.H * 0.35, ['#FFE27A', '#FF9EC8', '#9BD7FF', '#B6F0A0', '#FFFFFF'], 36, { speed: 380, life: 1.3 }); }
  }
  function rest() { // out of bubbles: they hop out by themselves
    mode = 'rest'; T = 0; let k = 0;
    for (let i = 0; i < S.b.length; i++) if (S.b[i] >= FRIEND) { release(i, S.b[i] - FRIEND, 0.35 + k++ * 0.28, false); S.b[i] = -1; }
    clean(); S.wait = 1.1 + k * 0.28 + 0.9; A.float(A.W / 2, A.H * 0.36, ctx.L(BUBBLES_LINES.rest), '#FFFFFF', Math.min(24, A.W / 17)); speak('rest', 0); playSfx(ctx, 'magic');
    if (n >= BOARDS - 1) ctx.won = points;
  }
  function onward() {
    rockets = [];
    if (++n >= BOARDS) { mode = 'over'; T = 0; endId = ctx.finishSoon(points, 350); return; }
    mode = 'make'; T = 0;
  }
  // a friend is out: his bubble bursts and he comes down on a cloud, to a seat beside Lucky
  function release(i, who, d, mine = true) {
    const seat = SEATS[(sat.length + pals.length) % SEATS.length]; if (mine) freed++;
    pals.push({ who, x: px(i), y: py(i), x0: px(i), y0: py(i), d, t: 0, seat, mine, secs: clamp((FLOOR - py(i)) / (270 * A.k), 1.2, 2.3) });
  }

  // ---- her shot
  const angleTo = (x, y) => (y > LY - 4 || Math.hypot(x - LX, y - LY) < 26 ? null : clamp(Math.atan2(LY - y, x - LX), 0.17, Math.PI - 0.17));
  const canShoot = () => mode === 'play' && !shot && reload <= 0 && shots > 0 && cur >= 0;
  function fire(a) {
    if (!canShoot()) { if (mode === 'play' || mode === 'drop') queued = a; return; }
    const w = turn(); if (w.swap) wasted.swap++; if (w.wall !== null) wasted.wall++; // (she shoots though a swap or the wall would have been the thing)
    ctx.learn('aim'); fired++;
    const t = trace(G, S.b, (LX - X0) / R, (LY - Y0) / R, a), pts = t.pts.map(([x, y]) => [X0 + x * R, Y0 + y * R]), len = []; let sum = 0;
    for (let i = 1; i < pts.length; i++) len.push(sum += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    shot = { pts, len, at: 0, v: cur, cell: t.cell, x: LX, y: LY }; shots--; cur = -1; jump = 1; lean = (a - Math.PI / 2) * -0.24; queued = null; idle = 0;
    playSfx(ctx, 'puff'); playSfx(ctx, 'bubble');
  }
  function land() {
    const { cell, v, x, y } = shot, bank = shot.pts.length > 2; shot = null; reload = 0.13;
    if (cell < 0 || G.row[cell] > maxRow) { drip(x, y, INK[v], 12); playSfx(ctx, 'pop'); row = 0; } // no room down here: it only bursts
    else {
      snap = { i: cell, x, y, t: 0 };
      for (let i = 0; i < S.b.length; i++) if (S.b[i] >= 0) { const dx = px(i) - x, dy = py(i) - y, d = Math.hypot(dx, dy); if (d < R * 4.6 && d > 1) nudge.push({ i, x: dx / d, y: dy / d, m: 5.5 * A.k * (1 - d / (R * 4.6)), t: 0 }); }
      const e = settle(G, S.b, cell, v), last = e.pop.reduce((m, p) => Math.max(m, p.d), 0) * 0.036;
      if (e.pop.length) {
        row++; if (bank) ctx.learn('wall');
        const got = e.pop.length * PTS.pop + (e.pop.length - 3) * PTS.more + Math.min(5, row - 1) * PTS.row;
        points += got + e.fall.length * PTS.fall + e.free.length * PTS.friend;
        for (const p of e.pop) pops.push({ x: p.d ? px(p.i) : x, y: p.d ? py(p.i) : y, v: p.v, d: 0.03 + p.d * 0.036, t: 0, k: p.d });
        A.float(px(cell), py(cell) - R, `+${got}`, row > 1 ? '#FFE27A' : '#fff', Math.min(34, 22 + row * 2));
        for (const f of e.fall) falls.push({ x: px(f.i), y: py(f.i), v: f.v, d: last + 0.08 + (G.y[cell] - G.y[f.i] > 0 ? 0.02 : 0) + rnd(0, 0.07), vx: rnd(-35, 35), vy: 0, pts: PTS.fall });
        for (const f of e.free) release(f.i, f.v - FRIEND, 0.05 + f.d * 0.036 + (f.loose ? last : 0));
        face = 0.9;
        if (e.fall.length >= 6) { speak('big', 14); if (!runner) runner = { x: -90, t: 0 }; playSfx(ctx, 'whoosh'); }
      } else { row = 0; playSfx(ctx, 'knock'); }
      if (!friendsIn(S.b)) { S.done = 0.5 + last + (e.free.length ? 0.35 : 0); }
    }
    // the next one hops into his paws; a colour that is gone from the board is not dealt any more
    if (shots > 0 && !S.done) { cur = nxt >= 0 && S.b.includes(nxt) ? nxt : deal(G, S.b, lv.help); nxt = shots > 1 ? deal(G, S.b, lv.help, cur) : -1; if (cur < 0) cur = 0; } else { cur = nxt = -1; }
    look.cell = -1;
  }
  function swap() { if (mode !== 'play' || shot || nxt < 0 || cur < 0) return; [cur, nxt] = [nxt, cur]; swapT = 1; look.cell = -1; playSfx(ctx, 'boing'); ctx.learn('swap'); }
  const nearNext = (x, y) => nxt >= 0 && Math.hypot(x - NX, y - NY) < Math.max(30, R * 1.7);
  game.down = (x, y) => {
    idle = 0;
    if ((mode === 'won' || mode === 'rest') && T > 0.7) { for (const q of rockets) drip(q.tx, q.ty, INK[q.v], 6); onward(); return; }
    if (nearNext(x, y)) { swap(); return; }
    if (Math.hypot(x - LX, y - (FLOOR - size * 0.45)) < size * 0.42 && y > LY + R) { jump = 1; face = 0.6; playSfx(ctx, 'squeak'); } // he is ticklish
    aiming = true; at = [x, y]; aim = angleTo(x, y); if (aim !== null) playSfx(ctx, 'tick');
  };
  // (the finger that aimed has been lifted, and another one still lies there: it's the shot)
  game.lead = () => { if (aiming) game.up(...at); };
  game.move = (x, y) => { if (!aiming || !A.down) return; at = [x, y]; idle = 0; aim = angleTo(x, y); };
  game.up = (x, y) => { if (!aiming) return; aiming = false; const a = aim; aim = null; if (a !== null && (x || y)) fire(a); }; // (0, 0): the app was covered, not a shot
  peek(() => ({ kind: 'bubbles', A, G, level, get S() { return S; }, mode, n, points, shots, cur, nxt, shot, falls: falls.length, pops: pops.length, pals, freed, LX, LY, NX, NY, R, X0, Y0, busy: !!shot || reload > 0, top: Y0, fire, swap, at: (i) => [px(i), py(i)], best: (how) => best(G, S.b, cur, nxt, (LX - X0) / R, (LY - Y0) / R, how), trace: (a) => trace(G, S.b, (LX - X0) / R, (LY - Y0) / R, a), show, tip, turn, near, idle, skins: Object.values(ctx.skin.bub), friendsIn: () => (S ? friendsIn(S.b) : 0) }));

  // ---- the aim: dots along the way, and the bubble's shadow where it will sit. How far it can be seen: all of it on
  // Easy, up to the wall on Normal, a little way on Hard. how: 'all' of it (a wall shot is shown), or only the 'line' (the
  // gesture is shown, not where it would land)
  function drawAim(a, al = 1, how = '') {
    if (cur < 0) return;
    const { g } = A, t = trace(G, S.b, (LX - X0) / R, (LY - Y0) / R, a), pts = t.pts.map(([x, y]) => [X0 + x * R, Y0 + y * R]);
    let far = 0, total = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (i === 1) far = d; total += d; }
    const see = how === 'line' ? near : how === 'all' || level === 'easy' ? total : level === 'normal' ? far : near, whole = how !== 'line' && total <= see + 1, gap = 17 * A.k;
    if (whole && t.cell >= 0 && G.row[t.cell] <= maxRow) {
      if (look.cell !== t.cell || look.colour !== cur) { const c = S.b.slice(), e = settle(G, c, t.cell, cur); look = { cell: t.cell, colour: cur, set: e.pop.length ? e : null }; }
      const x = px(t.cell), y = py(t.cell);
      if (look.set) { g.lineWidth = 3; g.strokeStyle = `rgba(255, 255, 255, ${0.65 + 0.35 * Math.sin(A.t * 9)})`; for (const p of [...look.set.pop, ...look.set.free]) { if (p.i === t.cell) continue; g.beginPath(); g.arc(px(p.i), py(p.i), R * 0.93, 0, 7); g.stroke(); } }
      put(ball(cur), x, y, 1, 0, 0.5 * al); g.globalAlpha = al; g.lineWidth = 2.5; g.strokeStyle = '#FFFFFF'; g.setLineDash([5, 4]); g.beginPath(); g.arc(x, y, R - 1.5, 0, 7); g.stroke(); g.setLineDash([]);
    }
    let d = gap * (1 + (A.t * 2.4) % 1) + R * 0.5, i = 1, from = 0;
    const end = Math.min(see, total - (whole ? R * 0.7 : 0));
    for (; d < end; d += gap) {
      let l; while (i < pts.length && d > from + (l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))) { from += l; i++; }
      if (i >= pts.length) break;
      const q = (d - from) / l, x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * q, y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * q, r = (whole ? 3.4 : 3.6 - 2 * (d / end)) * A.k;
      g.globalAlpha = al * (whole ? 1 : 1 - 0.6 * (d / end)); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r + 1.4, 0, 7); g.fill(); g.fillStyle = INK[cur]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }

  // ---- everything moves
  function step(dt) {
    T += dt; reload -= dt; idle += dt; swapT = Math.max(0, swapT - dt * 6); jump = Math.max(0, jump - dt * 4.5); face -= dt; sad -= dt;
    lean += ((aim !== null && cur >= 0 ? (aim - Math.PI / 2) * -0.16 : 0) - lean) * Math.min(1, dt * 10);
    if (mode === 'make') { work(7); if (made && T > (n ? 0.1 : 0)) { const b = made; made = null; begin(b); if (n + 1 < BOARDS) { n++; ahead = start(); n--; } } }
    else work(3); // the second one is made while she plays the first
    if (mode === 'drop') { const q = clamp(T / 0.6, 0, 1); slide = -(Y0 + lv.rows * R * ROW) * (1 - q) ** 3; if (q >= 1) { slide = 0; mode = 'play'; idle = 0; } }
    if (mode === 'play') {
      if (queued !== null && canShoot()) fire(queued);
      if (S.done !== undefined && !shot && (S.done -= dt) <= 0) won();
      else if (S.done === undefined && !shot && shots === 0 && !pops.length && !falls.length && reload < -0.35) rest();
    }
    if ((mode === 'won' || mode === 'rest') && T > S.wait) onward();
    if (shot) {
      shot.at += 1750 * A.k * dt;
      const L = shot.len, i = L.findIndex((l) => l >= shot.at);
      if (i < 0) { [shot.x, shot.y] = shot.pts.at(-1); land(); } else { const a = i ? L[i - 1] : 0, q = (shot.at - a) / (L[i] - a || 1); if (i !== shot.leg) { if (i) { playSfx(ctx, 'tick'); drip(shot.pts[i][0], shot.pts[i][1], '#FFFFFF', 4, 90); } shot.leg = i; } shot.x = shot.pts[i][0] + (shot.pts[i + 1][0] - shot.pts[i][0]) * q; shot.y = shot.pts[i][1] + (shot.pts[i + 1][1] - shot.pts[i][1]) * q; }
    }
    if (snap && (snap.t += dt / 0.09) >= 1) snap = null;
    for (const q of nudge) q.t += dt / 0.26; nudge = nudge.filter((q) => q.t < 1);
    for (const p of pops) { if (p.d > 0) { p.d -= dt; if (p.d <= 0) { playSfx(ctx, 'note', 392 * 2 ** (Math.min(p.k, 9) * 2 / 12 + Math.min(row - 1, 4) / 12)); if (p.k < 2) playSfx(ctx, 'pop'); drip(p.x, p.y, INK[p.v]); } } else p.t += dt / 0.2; }
    pops = pops.filter((p) => p.t < 1);
    for (const f of falls) {
      if (f.d > 0) { f.d -= dt; continue; }
      f.vy += 1750 * A.k * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot = (f.rot || 0) + f.vx * 0.03 * dt;
      // on Lucky's head it bounces, once
      if (!f.hop && f.vy > 0 && f.y > FLOOR - size * 0.94 && f.y < FLOOR - size * 0.6 && Math.abs(f.x - LX) < size * 0.34) { f.hop = true; f.vy = -330 * A.k; f.vx = (f.x < LX ? -1 : 1) * rnd(110, 190); playSfx(ctx, 'boing'); jump = Math.max(jump, 0.4); }
      if (f.y > FLOOR - R * 0.7) { f.gone = true; drip(f.x, FLOOR - R * 0.6, INK[f.v], 6, 150); playSfx(ctx, 'bubble'); if (f.pts) A.float(f.x, FLOOR - 50 * A.k, `+${f.pts}`, '#fff', 19); }
    }
    falls = falls.filter((f) => !f.gone);
    for (const p of pals) {
      if (p.d > 0) { p.d -= dt; if (p.d <= 0) { playSfx(ctx, 'sparkle'); drip(p.x0, p.y0, '#FFFFFF', 12, 220); A.burst(p.x0, p.y0, ['💖', '✨'], 5, { speed: 130, size: 17, life: 0.8 }); if (p.mine) { A.float(p.x0, p.y0 - R * 1.5, `+${PTS.friend}`, '#FFE27A', 27); if (freed < 3 || Math.random() < 0.3) speak('free', 16); } } continue; }
      p.t += dt / p.secs; const q = Math.min(1, p.t), e = q * q * (3 - 2 * q), tx = p.seat[0] * A.W, ty = seatY(p.seat);
      p.x = p.x0 + (tx - p.x0) * e + Math.sin(q * 9 + p.who) * 16 * A.k * Math.sin(q * Math.PI); p.y = p.y0 + (ty - p.y0) * (q * 0.4 + e * 0.6);
      if (q >= 1) { p.in = true; sat.push({ who: p.who, seat: p.seat, hop: 1.2, ph: Math.random() * 6 }); drip(tx, ty, '#FFFFFF', 7, 110); playSfx(ctx, 'squeak'); }
    }
    pals = pals.filter((p) => !p.in);
    for (const s of sat) s.hop = mode === 'won' || mode === 'over' || (mode === 'rest' && T > 0.8) ? 0.3 : s.hop - dt;
    for (const q of rockets) { if (q.d > 0) { q.d -= dt; if (q.d <= 0) { playSfx(ctx, 'zip'); jump = 1; } continue; } q.t += dt / 0.36; if (q.t >= 1 && !q.gone) { q.gone = true; drip(q.tx, q.ty, INK[q.v], 16, 330); drip(q.tx, q.ty, '#FFFFFF', 6, 200); A.float(q.tx, q.ty, `+${PTS.left}`, '#FFE27A', 22); playSfx(ctx, 'pop'); } }
    rockets = rockets.filter((q) => !q.gone);
    for (const d of drops) { d.l -= dt; d.vy += 520 * dt; d.x += d.vx * dt; d.y += d.vy * dt; } drops = drops.filter((d) => d.l > 0);
    // Tali runs through the rain of bubbles
    if (runner) { runner.t += dt; runner.x += 420 * A.k * dt; if (!runner.barked && runner.x > A.W * 0.2) { runner.barked = true; playSfx(ctx, 'bark'); } if (runner.x > A.W + 90) runner = null; }
    shown += (points - shown) * Math.min(1, dt * 9); if (points - shown < 1) shown = points;
  }
  const seatY = (s) => FLOOR - 21 * A.k - s[1] * 30 * A.k;
  const shift = (i) => { let x = 0, y = 0; for (const q of nudge) if (q.i === i) { const m = q.m * Math.sin(Math.PI * Math.min(1, q.t * 1.25)) * (1 - q.t); x += q.x * m; y += q.y * m; } return [x, y]; };

  game.frame = (dt) => {
    const { g, W, H, k } = A;
    step(dt);
    if (ended) return;
    g.clearRect(0, 0, W, H);
    V.draw(dt);
    // a glass shelf that they hang from, and a light veil so that the colours read on any world
    const bw = 2 * N * R;
    if (S) {
      const q = g.createLinearGradient(0, Y0, 0, LY); q.addColorStop(0, '#FFFFFF52'); q.addColorStop(0.75, '#FFFFFF24'); q.addColorStop(1, '#FFFFFF00'); g.fillStyle = q; g.fillRect(X0, Y0, bw, LY - Y0);
      g.fillStyle = '#FFFFFFE0'; g.fillRect(X0, Y0 - 6 * k, bw, 6 * k); g.fillStyle = '#9CCBE8'; g.fillRect(X0, Y0 - 1.5 * k, bw, 1.5 * k);
    }
    // who is out already, those at the back first
    for (const s of [1, 0]) for (const p of sat) if (p.seat[1] === s) { const up = p.hop > 0 ? Math.abs(Math.sin(A.t * 9 + p.ph)) * 13 * k : 0; animal(p.who, p.seat[0] * W, seatY(p.seat), (s ? 42 : 50) * k, Math.sin(A.t * 2 + p.ph) * 0.06, up); }
    if (runner && tali.complete && tali.naturalWidth) { const f = Math.floor(runner.t * 15) % 6, s = 104 * k; g.drawImage(tali, (f % 4) * 320, Math.floor(f / 4) * 320, 320, 320, runner.x - s / 2, FLOOR - s * 0.91, s, s); }
    // ---- Lucky, a leaf on his head, the bubble on the leaf
    const im = face > 0 ? me.happy : sad > 0 ? me.sad : me.ok, sq = Math.sin(jump * Math.PI) * 0.13, hop = mode === 'won' || mode === 'over' ? Math.abs(Math.sin(A.t * 8)) * 14 * k : Math.sin(jump * Math.PI) * 9 * k, br = Math.sin(A.t * 2.6) * 0.012;
    g.fillStyle = 'rgba(30, 25, 50, .18)'; g.beginPath(); g.ellipse(LX, FLOOR, size * 0.36, size * 0.06, 0, 0, 7); g.fill();
    if (im.complete) { g.save(); g.translate(LX, FLOOR + 2 - hop); g.rotate(lean); g.scale(1 - sq * 0.6 - br, 1 + sq + br); paint(g, im, -size / 2, -size * 1.05, size, size * 1.05); g.restore(); }
    const ly = LY - hop * 0.6, w = R * 3.5;
    if (leaf.complete && leaf.naturalWidth) { g.save(); g.translate(LX, ly + R * 0.86); g.rotate(lean * 2.2); g.drawImage(leaf, -w / 2, -w * leaf.naturalHeight / leaf.naturalWidth * 0.42, w, w * leaf.naturalHeight / leaf.naturalWidth); g.restore(); }
    // ---- the bubble to shoot, and the next one with how many are left
    const play = mode === 'play' || mode === 'drop', come = clamp(1 - reload / 0.13, 0, 1), sw = swapT * swapT;
    if (nxt >= 0) {
      const can = play && !shot && !show && idle > 2.5 && level !== 'hard' && !ctx.knows('swap') && turn().swap, s = 0.82 * (can ? 1 + Math.sin(A.t * 7) * 0.09 : 1), x = NX + (LX - NX) * sw, y = NY + (LY - NY) * sw;
      g.fillStyle = '#FFFFFF9E'; g.beginPath(); g.arc(NX, NY, R * 1.28, 0, 7); g.fill();
      put(ball(nxt), x, y, s);
      g.strokeStyle = '#7A5AA8'; g.lineWidth = 2.4 * k; g.lineCap = 'round'; // the two arrows: a tap changes them over
      for (const a of [0, Math.PI]) { const r = R * 1.28; g.beginPath(); g.arc(NX, NY, r, a - 0.5, a + 0.55); g.stroke(); const e = a + 0.62, ex = NX + Math.cos(e) * r, ey = NY + Math.sin(e) * r; g.beginPath(); g.moveTo(ex + Math.cos(e - 2.25) * 6 * k, ey + Math.sin(e - 2.25) * 6 * k); g.lineTo(ex, ey); g.lineTo(ex + Math.cos(e - 0.75) * 6 * k, ey + Math.sin(e - 0.75) * 6 * k); g.stroke(); }
    }
    if (cur >= 0 && play) { const x = LX + (NX - LX) * ((1 - come) + sw), y = ly + (NY - LY) * ((1 - come) + sw) - Math.sin(come * Math.PI) * 20 * k; put(ball(cur), x, y, 0.82 + 0.18 * come); }
    if (play && S) { // how many are left
      const low = shots <= 3, s = (low ? 21 + Math.sin(A.t * 8) * 2 : 18) * k, x = LX - 74 * k, y = FLOOR - 24 * k; g.fillStyle = low ? '#FF5F93' : '#6F58B8'; g.beginPath(); g.arc(x, y, 18 * k, 0, 7); g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); put(ball('clear', 17 * k), x, y, 1.02, 0, 0.7); g.font = `900 ${s}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(shots, x, y + 1);
    }
    // ---- the board
    if (S && aim !== null && play && !shot && !slide) drawAim(aim);
    if (S) for (let i = 0; i < S.b.length; i++) {
      const v = S.b[i]; if (v < 0) continue;
      let x = px(i), y = py(i); if (y < -R) continue;
      if (nudge.length) { const q = shift(i); x += q[0]; y += q[1]; }
      if (snap?.i === i) { const q = snap.t * (2 - snap.t); x = snap.x + (x - snap.x) * q; y = snap.y + (y - snap.y) * q; }
      if (v >= FRIEND) { animal(v - FRIEND, x, y + R * 0.06, R * 1.62, Math.sin(A.t * 2.1 + i) * 0.1, Math.abs(Math.sin(A.t * 1.7 + i * 0.7)) * R * 0.07); put(ball('clear'), x, y); } else put(ball(v), x, y);
    }
    for (const p of pops) { if (p.d > 0) put(ball(p.v), p.x, p.y); else { const q = p.t; put(ball(p.v), p.x, p.y, 1 + q * 0.42, 0, (1 - q) ** 1.4); g.globalAlpha = 1 - q; g.strokeStyle = '#fff'; g.lineWidth = 3 * (1 - q) + 0.5; g.beginPath(); g.arc(p.x, p.y, R * (0.9 + q * 0.9), 0, 7); g.stroke(); g.globalAlpha = 1; } }
    for (const f of falls) put(ball(f.v), f.x, f.y, 1, f.rot || 0);
    if (shot) { for (let i = 1; i < 4; i++) { const l = shot.at - i * 15 * k; if (l > 0) { const j = shot.len.findIndex((q) => q >= l), a = j > 0 ? shot.len[j - 1] : 0, q = (l - a) / (shot.len[j] - a || 1); put(ball(shot.v), shot.pts[j][0] + (shot.pts[j + 1][0] - shot.pts[j][0]) * q, shot.pts[j][1] + (shot.pts[j + 1][1] - shot.pts[j][1]) * q, 0.95 - i * 0.14, 0, 0.3 - i * 0.07); } } put(ball(shot.v), shot.x, shot.y); }
    for (const q of rockets) if (q.d <= 0) { const e = 1 - (1 - q.t) ** 2; put(ball(q.v), q.x + (q.tx - q.x) * e, q.y + (q.ty - q.y) * e, 1 - q.t * 0.35); }
    // ---- the friends on their way down, waving
    for (const p of pals) {
      if (p.d > 0) { animal(p.who, p.x0, p.y0 + R * 0.06, R * 1.62); put(ball('clear'), p.x0, p.y0); continue; }
      const q = clamp(p.t * 5, 0, 1), s = R * 1.62 + ((p.seat[1] ? 42 : 50) * k * 1.12 - R * 1.62) * q, cw = s * 1.7 * q;
      if (cloud.complete && cloud.naturalWidth) { const ch = cw * cloud.naturalHeight / cloud.naturalWidth; g.drawImage(cloud, p.x - cw / 2, p.y + s * 0.3, cw, ch); }
      animal(p.who, p.x, p.y, s, Math.sin(A.t * 11) * 0.17);
      g.globalAlpha = clamp(p.t * 6, 0, 1) * clamp((1 - p.t) * 5, 0, 1); g.font = `900 ${17 * k}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4.5; g.strokeStyle = '#4A3B78'; const name = ctx.L(FRIENDS[p.who].name), hw = name.length * 5 * k + 8; g.strokeText(name, clamp(p.x, hw, W - hw), p.y - s * 0.72); g.fillStyle = '#fff'; g.fillText(name, clamp(p.x, hw, W - hw), p.y - s * 0.72); g.globalAlpha = 1;
    }
    for (const d of drops) { g.globalAlpha = clamp(d.l * 5, 0, 1); g.fillStyle = d.c; g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill(); } g.globalAlpha = 1;
    hint(dt);
    ctx.info(`⭐ ${Math.round(shown)} &nbsp;🫧 ${shots}`);
  };
  // how this turn stands. swap: this one fits nowhere and the next one does; wall: the angle at which it pops something off
  // a wall, when neither of the two does without (null: no such turn)
  let known = { key: '' };
  function turn() {
    const key = [n, shots, cur, nxt].join(); if (known.key === key) return known;
    const pops = (cell, v) => v >= 0 && settle(G, S.b.slice(), cell, v).pop.length;
    let mine = false, other = false, straight = false, wall = null;
    for (let i = 0; i < 60; i++) {
      const a = 0.2 + (i + 0.5) / 60 * (Math.PI - 0.4), t = trace(G, S.b, (LX - X0) / R, (LY - Y0) / R, a); if (t.cell < 0 || G.row[t.cell] > maxRow) continue;
      const p = pops(t.cell, cur), q = pops(t.cell, nxt), off = t.pts.length > 2;
      if (p) mine = true; if (q) other = true; if ((p || q) && !off) straight = true;
      if (p && off && (wall === null || Math.abs(a - Math.PI / 2) < Math.abs(wall - Math.PI / 2))) wall = a;
    }
    return (known = { key, swap: !mine && other, wall: straight ? null : wall });
  }
  // ---- what she is shown, and when it goes (ctx.knows: for good). The hand aims till she has shot once; after that only
  // on Easy, when she has been still for long, three times a board, and only the gesture. The swap till she has done it herself, the
  // wall once in her life; one of the two a game, not in her first three shots, and only when nothing moves
  const wasted = { swap: 0, wall: 0 }; let tip = null, show = null, told = false, waves = 0, wavesOn = -1, fired = ctx.knows('aim') ? 3 : 0;
  function hint(dt) {
    if (mode !== 'play' || shot || aiming || A.down || cur < 0 || idle <= 0.5) { if (show?.kind === 'wall' && show.t > 2) ctx.learn('wall'); tip = show = null; return; } // (once seen is enough)
    if (show) return void showMore(dt);
    const calm = !pops.length && !falls.length && !pals.length && !runner && S.done === undefined;
    if (calm && !told && fired >= 3 && !(ctx.knows('swap') && (ctx.knows('wall') || level === 'easy'))) {
      const w = turn(), kind = !ctx.knows('swap') ? w.swap && (idle > 2.5 || wasted.swap > 1) && 'swap' : level !== 'easy' && !ctx.knows('wall') && w.wall !== null && (idle > 6 || (idle > 2 && wasted.wall > 1)) && 'wall';
      if (kind) { show = { kind, t: 0, a: w.wall }; told = true; tip = null; return; }
    }
    const first = !ctx.knows('aim');
    if (wavesOn !== n) { wavesOn = n; waves = 0; }
    if (!(first || (level === 'easy' && idle > 20 && waves < 3))) { tip = null; return; }
    if (!tip) { const b = first && best(G, S.b, cur, -1, (LX - X0) / R, (LY - Y0) / R, { bank: 0.1 }); if (first && !b) return; tip = { a: first ? b.a : Math.PI / 2 - 0.45, t: 0 }; }
    tip.t += dt; if (!first && tip.t >= 2.6) { tip.t = 0; if (++waves >= 3) { tip = null; return; } }
    const q = (tip.t % 2.6) / 2.6, m = clamp((q - 0.12) / 0.4, 0, 1), e = m * m * (3 - 2 * m), a = Math.PI / 2 + 0.5 + (tip.a - Math.PI / 2 - 0.5) * e;
    if (q > 0.1 && q < 0.8) drawAim(a, 0.85, first ? '' : 'line');
    handAt(a, q);
  }
  function handAt(a, q) { const d = Math.min(150 * A.k, (LY - Y0) * 0.4); A.emoji('👆', LX + Math.cos(a) * d + 8, LY - Math.sin(a) * d + 24, 46 * A.k * (q > 0.72 && q < 0.8 ? 0.86 : 1), { alpha: clamp(q < 0.1 ? q * 10 : (0.95 - q) * 8, 0, 1) }); }
  function showMore(dt) {
    const { g } = A, k = A.k, long = show.kind === 'swap' ? 1.7 : 2.4; show.t += dt;
    if (show.t >= long * 2) { if (show.kind === 'wall') ctx.learn('wall'); show = null; return; }
    const q = (show.t % long) / long;
    if (show.kind === 'swap') { // the hand taps the next one, and the shadows of the two change places
      const e = clamp((q - 0.36) / 0.36, 0, 1), s = e * e * (3 - 2 * e), up = Math.sin(e * Math.PI) * 30 * k, al = clamp(Math.min((q - 0.34) * 10, (0.95 - q) * 8), 0, 1) * 0.75;
      if (al > 0) { put(ball(cur), LX + (NX - LX) * s, LY + (NY - LY) * s + up * 0.6, 1 - 0.18 * s, 0, al); put(ball(nxt), NX + (LX - NX) * s, NY + (LY - NY) * s - up, 0.82 + 0.18 * s, 0, al); }
      if (q > 0.28 && q < 0.5) { g.globalAlpha = 1 - (q - 0.28) / 0.22; g.strokeStyle = '#FF5FA2'; g.lineWidth = 4 * k; g.beginPath(); g.arc(NX, NY, R * 1.28 + (q - 0.28) * 90 * k, 0, 7); g.stroke(); g.globalAlpha = 1; }
      A.emoji('👆', NX + 9, NY + 20 + (q < 0.28 ? (1 - q / 0.28) * 16 : 0), 44 * k * (q > 0.26 && q < 0.36 ? 0.84 : 1), { alpha: clamp(Math.min(q * 9, (0.8 - q) * 9), 0, 1) });
    } else { // a shot off the wall: the whole way, and a flash where it turns
      const m = clamp((q - 0.1) / 0.35, 0, 1), a = Math.PI / 2 + (show.a - Math.PI / 2) * m * m * (3 - 2 * m);
      if (q > 0.08 && q < 0.85) drawAim(a, 0.9, m >= 1 ? 'all' : 'line');
      if (m >= 1 && q < 0.85) { const p = trace(G, S.b, (LX - X0) / R, (LY - Y0) / R, show.a).pts[1], u = (q - 0.45) / 0.4, x = X0 + p[0] * R + (p[0] < N ? -R : R) * 0.9, y = Y0 + p[1] * R; g.globalAlpha = clamp(1 - u, 0, 1); g.fillStyle = '#FFE27A'; for (let i = 0; i < 7; i++) { const b = (p[0] < N ? -Math.PI / 2 : Math.PI / 2) + i / 6 * Math.PI, d = (10 + 26 * Math.min(1, u * 2)) * k; g.beginPath(); g.arc(x + Math.cos(b) * d, y + Math.sin(b) * d, 4 * k * (1 - u * 0.6), 0, 7); g.fill(); } g.globalAlpha = 1; }
      handAt(a, q);
    }
  }
  A.start();
  Y0 = A.top + 18; ahead = start();
  const cleanup = () => { A.cleanup(); clearTimeout(endId); ended = true; };
  return { cleanup, stop: () => { cleanup(); return points; } };
}

// ---------- its card ----------
const ballHtml = (c, e, cls, el = 'i') => `<${el} class="bb-ball ${cls}" style="background-image:url(img/games/bub-${c}.webp)">${tag(e)}</${el}>`;

export const BUBBLES = {
  id: 'bubbles', emoji: '🫧', open: true, energy: 8, great: 24,
  target: { easy: 2050, normal: 2950, hard: 3600 }, heart: { easy: 1450, normal: 2000, hard: 2800 },
  needs: (ctx) => [...COLOURS.map((_, v) => ballPic(v)), CLEAR, ...COLOURS.map((_, v) => inside(ctx.skin, v)), ...FRIENDS.map((_, i) => friendPic(i)), 'img/run/pad-leaf.webp', 'img/run/pad-cloud.webp', 'img/run/tali.webp', '💖', '✨', ...visitPics(ctx.skin)].filter(Boolean),
  card: (me, skin) => `<i class="gbb-sky"></i>${[['blue', 1], ['pink', 0], ['yellow', 3], ['green', 2], ['violet', 4], ['orange', 5]].map(([c, v], i) => ballHtml(c, inside(skin, v), 'gbb b' + i)).join('')}<i class="gbb-pal">${tag(friendPic(1))}${CLEAR ? `<img src="${CLEAR}" alt="" draggable="false">` : ''}</i>`,
  // the hand changes the two bubbles over, because the first one fits nowhere, then it aims and lets go
  demo: (me, skin) => `<span class="bd-next"></span><span class="bd-line"></span>${[['blue', 1], ['yellow', 3], ['pink', 0], ['pink', 0], ['green', 2], ['green', 2], ['yellow', 3]].map(([c, v], i) => ballHtml(c, inside(skin, v), 'bd-b q' + i, 'span')).join('')}<span class="bd-pal"><b>${tag(friendPic(1))}</b>${CLEAR ? `<img class="bd-clear" src="${CLEAR}" alt="" draggable="false">` : ''}<img class="bd-cloud" src="img/run/pad-cloud.webp" alt="" draggable="false"></span>${ballHtml('green', inside(skin, 2), 'bd-b bd-old', 'span')}${ballHtml('pink', inside(skin, 0), 'bd-b bd-shot', 'span')}<span class="bd-me">${me}</span><span class="gd-hand">👆</span>`,
  css: `
.bb-ball { background: center / 100% 100% no-repeat; } .bb-ball .em { position: absolute; left: 25%; top: 27%; width: 50%; height: 50%; object-fit: contain; }
.d-bubbles { background: linear-gradient(#8FD0F7, #E4F6FF 72%, #8CCB5C 73%, #79B94C); } .d-bubbles > span { animation-duration: 5.4s; }
.d-bubbles .bd-b, .d-bubbles .bd-pal { width: 27px; height: 27px; }
.d-bubbles .q0 { left: 39px; top: 5px; } .d-bubbles .q1 { left: 66px; top: 5px; } .d-bubbles .q2 { left: 120px; top: 5px; animation-name: bdPop; } .d-bubbles .q3 { left: 147px; top: 5px; animation-name: bdPop; animation-delay: .05s; } .d-bubbles .q4 { left: 174px; top: 5px; } .d-bubbles .q5 { left: 53px; top: 28px; } .d-bubbles .q6 { left: 80px; top: 28px; }
.d-bubbles .bd-pal { left: 93px; top: 5px; animation-name: bdPal; z-index: 2; } .bd-pal b { position: absolute; inset: 3px; z-index: 1; animation: bdWave .5s ease-in-out infinite alternate; } .bd-pal b .em { display: block; width: 100%; height: 100%; object-fit: contain; }
.bd-pal img.bd-clear { position: absolute; inset: 0; z-index: 2; width: 100%; height: 100%; animation: bdBurst 5.4s infinite; } .bd-pal img.bd-cloud { position: absolute; left: -7px; top: 19px; width: 41px; animation: bdCloud 5.4s infinite; }
.d-bubbles .bd-shot, .d-bubbles .bd-old { left: 107px; top: 48px; z-index: 3; animation-name: bdShot; animation-timing-function: linear; } .d-bubbles .bd-old { z-index: 2; animation-name: bdOld; }
.d-bubbles .bd-next { left: 143px; top: 76px; width: 33px; height: 33px; border-radius: 50%; background: #ffffffa0; box-shadow: 0 0 0 2px #7A5AA866; }
.d-bubbles .bd-me { left: 98px; top: 66px; z-index: 1; animation-name: bdMe; } .bd-me .gd-lucky { width: 46px; }
.d-bubbles .bd-line { left: 122px; top: 58px; width: 44px; height: 5px; background: radial-gradient(circle, #FF6FB0 1.9px, #fff 2.3px, #fff0 2.9px) 0 50% / 9px 5px; transform-origin: 0 50%; rotate: -52deg; animation-name: bdLine; }
.d-bubbles .gd-hand { left: 160px; top: 90px; animation-name: bdHand; }
@keyframes bdHand { 0%, 4% { left: 160px; top: 90px; opacity: 1; scale: 1; } 8% { left: 160px; top: 90px; scale: .82; } 12%, 18% { left: 160px; top: 90px; scale: 1; } 26% { left: 176px; top: 66px; opacity: 1; scale: 1; } 30% { left: 176px; top: 66px; scale: .84; } 40% { left: 152px; top: 40px; opacity: 1; scale: .84; } 43% { left: 152px; top: 40px; scale: 1; opacity: 1; } 48% { left: 152px; top: 40px; opacity: 0; } 94% { left: 160px; top: 90px; opacity: 0; scale: 1; } 100% { left: 160px; top: 90px; opacity: 1; } }
@keyframes bdLine { 0%, 29% { opacity: 0; rotate: -24deg; } 31% { opacity: 1; rotate: -26deg; } 40%, 42% { opacity: 1; rotate: -52deg; } 43.5%, 100% { opacity: 0; rotate: -52deg; } }
@keyframes bdShot { 0%, 9% { left: 146px; top: 79px; opacity: 1; scale: .82; } 14% { left: 132px; top: 46px; scale: .95; } 18%, 42% { left: 107px; top: 48px; opacity: 1; scale: 1; } 46.5% { left: 134px; top: 28px; opacity: 1; scale: 1; } 48.5% { left: 134px; top: 28px; opacity: 0; scale: 1.5; } 49%, 92% { left: 146px; top: 79px; opacity: 0; scale: .3; } 98%, 100% { left: 146px; top: 79px; opacity: 1; scale: .82; } }
@keyframes bdOld { 0%, 9% { left: 107px; top: 48px; opacity: 1; scale: 1; } 14% { left: 124px; top: 68px; scale: .9; } 18%, 90% { left: 146px; top: 79px; opacity: 1; scale: .82; } 93% { left: 146px; top: 79px; opacity: 0; scale: .6; } 94% { left: 107px; top: 48px; opacity: 0; scale: .6; } 99%, 100% { left: 107px; top: 48px; opacity: 1; scale: 1; } }
@keyframes bdPop { 0%, 48% { opacity: 1; scale: 1; } 51%, 93% { opacity: 0; scale: 1.5; } 94% { opacity: 0; scale: .6; } 99%, 100% { opacity: 1; scale: 1; } }
@keyframes bdPal { 0%, 52% { left: 93px; top: 5px; scale: 1; opacity: 1; } 72%, 90% { left: 52px; top: 74px; scale: 1.25; opacity: 1; } 93% { left: 52px; top: 74px; scale: 1.25; opacity: 0; } 94% { left: 93px; top: 5px; scale: 1; opacity: 0; } 99%, 100% { left: 93px; top: 5px; opacity: 1; } }
@keyframes bdBurst { 0%, 50.5% { opacity: 1; scale: 1; } 53.5%, 93% { opacity: 0; scale: 1.5; } 94%, 100% { opacity: 1; scale: 1; } }
@keyframes bdCloud { 0%, 52% { opacity: 0; } 55%, 71% { opacity: 1; } 74%, 100% { opacity: 0; } }
@keyframes bdWave { from { rotate: -9deg; } to { rotate: 9deg; } }
@keyframes bdMe { 0%, 8% { translate: 0 0; } 11% { translate: 0 -3px; } 15%, 41.5% { translate: 0 0; } 43% { translate: 0 -5px; } 46%, 100% { translate: 0 0; } }
.game-item.gb-bubbles { background: linear-gradient(#6FC3F5, #D6F1FF); }
.gbb-sky { inset: 0; background: radial-gradient(circle at 78% 12%, #FFFBE0, #FFF6C900 38%); }
.gbb { width: 42px; height: 42px; animation: gbBub 3.4s ease-in-out infinite; } .gbb.b0 { left: 5%; top: 6px; } .gbb.b1 { left: 2%; top: 50px; animation-delay: -.6s; } .gbb.b2 { right: 5%; top: 40px; animation-delay: -1.2s; } .gbb.b3 { left: 27%; top: 78px; animation-delay: -1.8s; } .gbb.b4 { right: 13%; top: 82px; animation-delay: -2.3s; } .gbb.b5 { left: 52%; top: 88px; animation-delay: -2.9s; }
.gbb-pal { left: 50%; top: 9px; width: 78px; height: 78px; margin-left: -39px; animation: gbPal 3.4s ease-in-out infinite; } .gbb-pal .em { position: absolute; left: 14%; top: 15%; width: 72%; height: 72%; object-fit: contain; animation: bdWave 1.1s ease-in-out infinite alternate; } .gbb-pal > img:last-child { position: absolute; inset: 0; width: 100%; height: 100%; }
@keyframes gbBub { 0%, 100% { translate: 0 0; } 50% { translate: 0 -5px; } }
@keyframes gbPal { 0%, 100% { translate: 0 2px; } 50% { translate: 0 -4px; } }
`,
  run,
};
