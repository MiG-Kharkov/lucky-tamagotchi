// Carrot Thieves: chicks in ninja masks. Some of them show a carrot and hide it under a wing, then all of them run about
// and stop. Who has the carrots? No clock, only watching: they run smoothly, never through each other, and the thieves
// don't keep together. A good round makes the next one a step harder (one more thief, or quicker feet), two mistakes one
// step easier; the highest step she has reached is the thing to beat. On Easy it stays easy: after the first good round one
// more thief, and that is all. Six rounds a game.
//   run(ctx) → { stop() → points, cleanup() }; Flock and STEPS have no screen in them (tools/e2e/thieves.mjs plays them)
import { core, playSfx, clamp, rnd, peek, rrect } from './arcade.js';
import { tag } from './gamekit.js';
import { luckyCorner } from './tricky.js';

export const THIEVES_LINES = {
  start: ['Цыплята-ниндзя! У кого морковка?', 'Ninja chicks! Who has a carrot?'],
  ask: ['Стоп! У кого мои морковки?', 'Freeze! Who has my carrots?'],
  all: ['Все пойманы! Морковки дома.', 'Got them all! The carrots are home.'],
  honest: ['Ой. Это честный цыплёнок.', 'Oops. That one is an honest chick.'],
  trick: ['Эй, да это приём ниндзя!', "Hey, that's a ninja trick!"],
  away: ['Хитрюга! Меня он тоже провёл.', 'Sneaky! That one fooled me too.'],
  more: ['Ого, их стало больше!', 'Uh-oh, there are more of them!'],
  best: ['Так далеко ты ещё не заходила!', "You've never got this far before!"],
};

// the steps: [thieves, chicks, how fast they run (px a second on a phone 390 wide)]
export const STEPS = [[2, 7, 75], [3, 7, 75], [3, 8, 90], [4, 8, 90], [4, 9, 105], [4, 9, 120], [5, 10, 120], [5, 10, 135], [5, 11, 150], [5, 11, 160]];
export const FIRST = { easy: 0, normal: 2, hard: 4 }, ROUNDS = 6;
// what a round brings: each thief found, all of them found, and every clean round in a row a little more
export const pay = (step, level) => (level === 'easy' ? 30 : 20) + step * 2, ALL = 30, rowPay = (row) => Math.min(row, 6) * 10;
export const nextStep = (step, misses, all, level) => (misses >= 2 ? Math.max(0, step - 1) : all ? Math.min(level === 'easy' ? 1 : STEPS.length - 1, step + 1) : step);

// ---------- how they run ----------
// A field w × h (where their middles may be), chicks of a size. Everybody walks in soft curves, turns away from the walls and
// from who is near, and bounces off when they touch all the same: nobody ever runs through anybody.
export class Flock {
  constructor({ w, h, size, k = 1, random = Math.random }) { Object.assign(this, { w, h, size, k, random, list: [], bumps: [] }); }
  between(a, b) { return a + this.random() * (b - a); }
  // a free place, as far from the others as can be found
  spot() { let best = null, far = -1; for (let i = 0; i < 40; i++) { const x = this.between(0, this.w), y = this.between(0, this.h), d = Math.min(this.w, ...this.list.map((c) => Math.hypot(c.x - x, c.y - y))); if (d > far) { far = d; best = [x, y]; } } return best; }
  count(n) { // more or fewer of them; gives the ones that came
    const came = [];
    while (this.list.length > n) this.list.splice(Math.floor(this.random() * this.list.length), 1);
    while (this.list.length < n) { const [x, y] = this.spot(), c = { x, y, a: this.between(0, 6.283), w: 0, want: 0, turn: 0, v: 1, thief: false }; this.list.push(c); came.push(c); }
    return came;
  }
  steal(n) { // new thieves, not all in one corner
    for (const c of this.list) { c.thief = false; c.v = this.between(0.93, 1.07); c.a = this.between(0, 6.283); }
    let best = null, far = -1;
    for (let i = 0; i < 12; i++) { const s = [...this.list].sort(() => this.random() - 0.5).slice(0, n); let d = Infinity; for (const a of s) for (const b of s) if (a !== b) d = Math.min(d, Math.hypot(a.x - b.x, a.y - b.y)); if (d > far) { far = d; best = s; } }
    for (const c of best) c.thief = true;
    return best;
  }
  // go: 0 they stand (and make room between them), 1 they run
  step(dt, speed, go = 1) {
    const { list, w, h, size } = this, v = speed * this.k * go, near = size * 1.75, apart = size * 3.4, edge = size * 1.1;
    for (const c of list) {
      if ((c.turn -= dt) <= 0) { c.turn = this.between(0.5, 1.2); c.want = this.between(-1.5, 1.5); }
      let px = 0, py = 0; // where he would rather go
      if (c.x < edge) px += 1 - c.x / edge; if (c.x > w - edge) px -= 1 - (w - c.x) / edge;
      if (c.y < edge) py += 1 - c.y / edge; if (c.y > h - edge) py -= 1 - (h - c.y) / edge;
      px *= 1.6; py *= 1.6;
      for (const o of list) {
        if (o === c) continue;
        const dx = c.x - o.x, dy = c.y - o.y, d = Math.hypot(dx, dy) || 1, r = c.thief && o.thief ? apart : near;
        if (d < r) { const f = (1 - d / r) * (c.thief && o.thief ? 0.75 : 1); px += (dx / d) * f; py += (dy / d) * f; }
      }
      let w1 = c.want; const p = Math.hypot(px, py);
      if (p > 0.05) { let da = Math.atan2(py, px) - c.a; da = Math.atan2(Math.sin(da), Math.cos(da)); w1 = c.want * Math.max(0, 1 - p * 2) + clamp(da * 3, -4.2, 4.2) * Math.min(1, p * 1.8); }
      c.w += (w1 - c.w) * Math.min(1, dt * 9); // the turning itself is soft too
      c.a += c.w * dt * Math.min(1, go * 2);
      c.x += Math.cos(c.a) * v * c.v * dt; c.y += Math.sin(c.a) * v * c.v * dt;
    }
    // too near: pushed apart, and those who ran at each other turn round
    const room = go > 0.5 ? size * 0.94 : size + 10 * this.k;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      if (d >= room) continue;
      const nx = dx / d, ny = dy / d, m = go > 0.5 ? (room - d) / 2 : Math.min((room - d) / 2, 70 * this.k * dt);
      a.x -= nx * m; a.y -= ny * m; b.x += nx * m; b.y += ny * m;
      if (go > 0.5) {
        const va = Math.cos(a.a) * nx + Math.sin(a.a) * ny, vb = Math.cos(b.a) * nx + Math.sin(b.a) * ny;
        if (va - vb > 0) { const turn = (c, was, now) => { const x = Math.cos(c.a) + (now - was) * nx, y = Math.sin(c.a) + (now - was) * ny; c.a = Math.atan2(y, x); c.w = 0; }; turn(a, va, Math.min(vb, -0.3)); turn(b, vb, Math.max(va, 0.3)); this.bumps.push([a, b]); }
      }
    }
    for (const c of list) {
      if (c.x < 0 || c.x > w) { c.x = clamp(c.x, 0, w); if (go > 0.5) { c.a = Math.PI - c.a; if (Math.cos(c.a) * (c.x < w / 2 ? 1 : -1) < 0) c.a = Math.PI - c.a; } }
      if (c.y < 0 || c.y > h) { c.y = clamp(c.y, 0, h); if (go > 0.5) { c.a = -c.a; if (Math.sin(c.a) * (c.y < h / 2 ? 1 : -1) < 0) c.a = -c.a; } }
    }
  }
  // the least room between two of them
  gap() { let g = Infinity; const l = this.list; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) g = Math.min(g, Math.hypot(l[i].x - l[j].x, l[i].y - l[j].y) - this.size); return g; }
}

// ---------- the game ----------
const PIC = Object.fromEntries(['chick', 'carrot', 'oops', 'hurt'].map((k) => [k, `img/games/th-${k}.webp`]));
const soft = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
// where the carrots lie in Lucky's heap: rows of a pile, from the floor up
const HEAP = []; for (let row = 0; row < 7; row++) for (let i = 0; i < 9 - row; i++) HEAP.push([(i - (8 - row) / 2) * 0.62 + (row % 2 ? 0.08 : -0.05), row * 0.42, ((i * 7 + row * 5) % 9 - 4) * 0.13]);

function run(ctx) {
  const game = { calm: true, taps: true }, A = core(ctx, game), lucky = luckyCorner(ctx), canvas = A.g.canvas;
  const first = !ctx.at && !ctx.knows('watch'); // the very first round of all: rings show the thieves while they run
  const climbs = ctx.level !== 'easy';
  let step = FIRST[ctx.level] ?? 2, top = step, best = (ctx.at || 0) - 1, round = 0, points = 0, row = 0, found = 0, misses = 0, heap = 14, phase = 'show', t = 0, runT = 6, ended = false, rug = null, saidAt = -20, said = '', tricked = false, hands = 0, ask = 0, news = null, noted = 0, proud = false;
  const F = new Flock({ w: 300, h: 500, size: 54, k: 1 }), from = step;
  let X0 = 0, Y0 = 0, size = 54, safe = 0;
  const fly = [], fingers = new Map(); // carrots in the air; every finger that is on the rug
  const thieves = () => F.list.filter((c) => c.thief);
  const say = (key, face, always) => { if (!always && (key === said || A.t - saidAt < 10)) return lucky.say(null, face); said = key; saidAt = A.t; lucky.say(THIEVES_LINES[key], face); };
  const hud = () => ctx.info(`⭐ ${points}${row > 1 ? ` &nbsp;🔥 ${row}` : ''}`);
  const px = (c) => X0 + c.x, py = (c) => Y0 + c.y, heapAt = (i) => { const [x, y, r] = HEAP[clamp(i, 0, HEAP.length - 1)], s = 25 * A.k; return [A.W - 74 * A.k + x * s, A.H - safe - 16 * A.k - y * s, r]; };

  game.resize = () => {
    const { W, H, k } = A, was = [F.w, F.h];
    safe = parseFloat(getComputedStyle(ctx.stage.querySelector('.bg-lucky')).bottom) || 6; // (the phone's own bar along the bottom)
    size = F.size = 54 * k; F.k = k;
    X0 = size / 2 + 13; Y0 = A.top + 46 + size / 2; F.w = W - 2 * X0; F.h = Math.max(200, H - safe - 100 * k - Y0 - size / 2 - 8);
    for (const c of F.list) { c.x *= F.w / was[0]; c.y *= F.h / was[1]; }
    if (!F.list.length) begin();
    rug = weave();
  };
  // the rug they run on: painted once
  function weave() {
    const { dpr } = A, w = F.w + size + 16, h = F.h + size + 16, m = 12, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = Math.ceil((w + 2 * m) * dpr); c.height = Math.ceil((h + 2 * m) * dpr); g.setTransform(dpr, 0, 0, dpr, m * dpr, m * dpr);
    for (let i = 4; i > 0; i--) { g.fillStyle = '#1B0D0622'; rrect(g, -i * 2, -i * 2 + 5, w + i * 4, h + i * 4, 30 + i * 2); g.fill(); }
    const bands = ['#F3E3C3', '#2C7E86', '#F3E3C3', '#D9674A', '#F3E3C3', '#2B6F7C']; let o = 0;
    for (const [i, col] of bands.entries()) { g.fillStyle = col; rrect(g, o, o, w - 2 * o, h - 2 * o, Math.max(8, 30 - o)); g.fill(); o += i % 2 ? 4 : 2.5; }
    const f = g.createRadialGradient(w / 2, h * 0.42, 30, w / 2, h / 2, h * 0.66); f.addColorStop(0, '#4FA3A8'); f.addColorStop(1, '#2A6D79');
    g.save(); rrect(g, o, o, w - 2 * o, h - 2 * o, 12); g.clip(); g.fillStyle = f; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#FFFFFF10'; g.lineWidth = 2; for (let y = o; y < h; y += 7) { g.beginPath(); for (let x = 0; x <= w; x += 7) g.lineTo(x, y + (x / 7 % 2 ? 2 : -1)); g.stroke(); }
    g.strokeStyle = '#FFFFFF0F'; g.lineWidth = 9; for (let q = 0.24; q < 1; q += 0.2) { g.beginPath(); g.ellipse(w / 2, h / 2, (w / 2) * q, (h / 2) * q, 0, 0, 7); g.stroke(); }
    g.restore(); c.m = m; c.w = w + 2 * m; c.h = h + 2 * m; return c;
  }

  // ---- a round
  function begin() {
    const [th, many] = STEPS[step], came = F.count(many);
    for (const c of came) c.drop = 1;
    F.steal(th).forEach((c, i) => { c.gets = 0.35 + i * 0.16; });
    for (const c of F.list) Object.assign(c, { look: 'chick', has: false, open: 0, hop: 0, sad: 0, ph: c.ph ?? rnd(0, 6), side: c.side || (Math.random() < 0.5 ? -1 : 1), run: 0 });
    found = misses = hands = 0; phase = 'show'; t = 0; runT = rnd(5, 6.4) + Math.min(0.6, step * 0.1); noted = 0;
    if (round === 0) say('start', 'ok', true); else if (came.length) say('more', 'ok');
    hud();
  }
  const showT = () => 0.35 + STEPS[step][0] * 0.16 + 0.45 + 1.6; // the last carrot has landed, and 1.6 s to look
  function judge() { // the round is over: how it went
    phase = 'end'; t = 0; if (first && !round) ctx.learn('watch');
    const all = found === STEPS[step][0], was = step;
    if (all) {
      points += ALL; row = misses ? 0 : row + 1; if (row) { points += rowPay(row); heap++; }
      A.float(A.W / 2, Y0 + F.h * 0.42, `+${ALL + (row ? rowPay(row) : 0)}`, '#FFE27A', 46);
      A.burst(A.W / 2, Y0 + F.h * 0.45, ['#FFE27A', '#FF9EC8', '#9BD7FF', '#B6F0A0', '#FFFFFF'], 26, { speed: 300, life: 1.1 });
      playSfx(ctx, 'fanfare'); for (const c of F.list) c.hop = rnd(0.5, 0.9); say('all', 'happy');
    } else { row = 0; say('away', 'sad'); playSfx(ctx, 'squeak'); }
    for (const c of thieves()) if (c.look !== 'oops') { c.look = 'carrot'; c.laugh = 1; } // these got away with it
    step = nextStep(step, misses, all, ctx.level); top = Math.max(top, step);
    news = step === was ? null : { up: step > was, chicks: STEPS[step][1] - STEPS[was][1], thieves: STEPS[step][0] - STEPS[was][0], t: 0 };
    if (climbs && step > best && step > was && best >= 0) { best = step; if (!proud) say('best', 'happy', true); proud = true; }
    if (top + 1 > (ctx.at || 0)) ctx.keepAt?.(top + 1);
    if (++round >= ROUNDS) ctx.won = points;
    hud();
  }

  // ---- her fingers
  const over = (x, y, far) => { let b = null, d = far; for (const c of F.list) { const e = Math.hypot(px(c) - x, py(c) - y); if (e < d) { d = e; b = c; } } return b; };
  const where = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (e) => fingers.set(e.pointerId, [...where(e), 0]));
  canvas.addEventListener('pointermove', (e) => { const f = fingers.get(e.pointerId); if (f) [f[0], f[1]] = where(e); });
  const lift = (e) => fingers.delete(e.pointerId);
  window.addEventListener('pointerup', lift); window.addEventListener('pointercancel', lift);
  game.down = (x, y) => {
    const c = over(x, y, Math.max(34, size * 0.8));
    if (phase !== 'ask') { if (c && phase !== 'run') { c.hop = Math.max(c.hop, 0.4); playSfx(ctx, 'squeak'); } else playSfx(ctx, 'tap'); return; }
    if (!c) { A.burst(x, y, ['#F3E3C3'], 4, { speed: 60, size: 14, life: 0.35 }); playSfx(ctx, 'tap'); return; }
    ask = 0;
    if (c.look !== 'chick') { c.hop = Math.max(c.hop, 0.35); playSfx(ctx, 'tap'); return; } // he has been asked already
    if (c.thief) {
      c.look = 'oops'; c.has = false; c.hop = 0.45; found++; points += pay(step, ctx.level);
      playSfx(ctx, 'note', 523 * [1, 1.189, 1.335, 1.498, 1.782][found - 1]); playSfx(ctx, 'pop');
      A.burst(px(c), py(c) - size * 0.4, ['#FFA94D', '#8CE07A', '#FFFFFF'], 10, { speed: 170 }); A.float(px(c), py(c) - size * 0.8, `+${pay(step, ctx.level)}`, '#FFE27A', 26);
      fly.push({ x: px(c), y: py(c) - size * 0.95, t: 0, dur: 0.75, to: heap, home: true });
      hud(); lucky.say(null, 'happy');
      if (found === STEPS[step][0]) { phase = 'got'; t = 0; }
    } else {
      c.look = 'hurt'; c.sad = 0.5; misses++; playSfx(ctx, 'bonk'); A.float(px(c), py(c) - size * 0.85, '?!', '#FFFFFF', 28);
      say('honest', 'sad');
      if (misses >= 2) { phase = 'got'; t = 0; }
    }
  };
  peek(() => ({ kind: 'thieves', A, F, phase, t, step, top, round, points, row, found, misses, size, want: STEPS[step][0], heap, at: (c) => [px(c), py(c)], best }));

  // ---- the picture
  function chick(c) {
    const { g } = A, B = size / 0.636, x = px(c), y = py(c), fast = c.run, stepPh = A.t * (7 + STEPS[step][2] / 14) + c.ph;
    const up = (c.hop > 0 ? Math.abs(Math.sin(c.hop * 11)) * size * 0.32 : 0) + fast * Math.abs(Math.sin(stepPh)) * size * 0.1 + soft(c.drop || 0) * (y + size), sway = fast * Math.sin(stepPh) * 0.11 + (c.sad > 0 ? Math.sin(c.sad * 50) * 0.09 : 0) + (c.laugh ? Math.sin(A.t * 22 + c.ph) * 0.07 : 0);
    g.fillStyle = '#0B2A3340'; g.beginPath(); g.ellipse(x, y + size * 0.46, size * 0.36, size * 0.12, 0, 0, 7); g.fill();
    if (c.has && (phase === 'show')) { const p = 1 + Math.sin(A.t * 7) * 0.05; g.globalAlpha = 0.6; g.fillStyle = '#FFE27A'; g.beginPath(); g.arc(x, y - size * 0.05, size * 0.72 * p, 0, 7); g.fill(); g.globalAlpha = 1; }
    if (first && round === 0 && phase === 'run' && c.thief) { g.globalAlpha = clamp((runT - t - 0.6) / 0.5, 0, 1); g.strokeStyle = '#FFE27A'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, size * 0.72, 0, 7); g.stroke(); g.globalAlpha = 1; }
    const look = c.look === 'chick' && c.has && phase === 'show' ? 'carrot' : c.look, br = 1 + Math.sin(A.t * 2.6 + c.ph) * 0.018 * (1 - fast);
    g.save(); g.translate(x, y - up + size * 0.5); g.rotate(sway); g.scale(1 / br, br);
    A.emoji(PIC[look], 0, -B * 0.477, B / 1.14, { sx: c.side });
    g.restore();
  }
  function carrots(dt) {
    for (const f of fly) {
      f.t += dt; const k = clamp(f.t / f.dur, 0, 1), [hx, hy] = heapAt(f.to), [x1, y1, x2, y2] = f.home ? [f.x, f.y, hx, hy] : [hx, hy, px(f.c), py(f.c) - size * 0.75], q = soft(k);
      A.emoji('🥕', x1 + (x2 - x1) * q, y1 + (y2 - y1) * q - Math.sin(k * 3.14) * 70 * A.k, 30 * A.k, { rot: k * 6.283 * (f.home ? 1 : -1) });
      if (k >= 1) { f.done = true; if (f.home) { heap++; playSfx(ctx, 'pop'); } else { f.c.has = true; f.c.hop = 0.3; playSfx(ctx, 'catch'); } }
    }
    for (let i = fly.length - 1; i >= 0; i--) if (fly[i].done) fly.splice(i, 1);
  }
  // over the rug: the carrots to find, and how high she has climbed (the flag: her best)
  function strip() {
    const { g, W } = A, y = A.top + 26, x0 = X0 - size / 2, n = STEPS[step][0], live = phase === 'ask' || phase === 'got' ? found : phase === 'end' ? n : 0;
    const shown = phase === 'end' || phase === 'bye' ? 0 : n, dark = (x, w) => { g.fillStyle = '#2A1710B8'; rrect(g, x, y - 16, w, 32, 16); g.fill(); };
    if (shown) dark(x0, 4 + n * 24);
    for (let i = 0; i < shown; i++) { g.fillStyle = i < live ? '#FFF3C4' : '#FFFFFF59'; g.beginPath(); g.arc(x0 + 14 + i * 24, y, 11, 0, 7); g.fill(); A.emoji('🥕', x0 + 14 + i * 24, y, 19, { alpha: i < live ? 1 : 0.55 }); }
    if (!climbs) return;
    const many = STEPS.length, s = Math.min(9, (W * 0.3) / many), x1 = W - x0 - many * s - 12;
    dark(x1 - 60, many * s + 72);
    for (let i = 0; i < many; i++) { const h = 6 + i * 1.4; g.fillStyle = i <= step ? '#FFD23F' : '#FFFFFF4D'; rrect(g, x1 + i * s, y + 9 - h, s - 2.5, h, 2); g.fill(); }
    if (best > from) A.emoji('🚩', x1 + best * s + 6, y - 5 - best * 1.4, 16);
    A.emoji(PIC.chick, x1 - 41, y, 24); g.font = `900 ${16 * (phase === 'end' && news ? 1 + Math.sin(clamp((t - 0.35) / 0.5, 0, 1) * 3.14) * 0.45 : 1)}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#0007'; g.strokeText(STEPS[step][1], x1 - 26, y + 1); g.fillStyle = '#fff'; g.fillText(STEPS[step][1], x1 - 26, y + 1);
  }
  // a plate in the middle: what changes now, and at the end how far she got
  function plate(k, draw, w = 190, x = A.W / 2, y = Y0 + F.h * 0.62) {
    const { g } = A, z = soft(k);
    g.save(); g.globalAlpha = z; g.translate(x, y + (1 - z) * 26); g.fillStyle = '#2A1710E0'; rrect(g, -w / 2, -31, w, 62, 24); g.fill(); draw(g, { alpha: z }); g.restore();
  }
  const word = (g, s, x, size, color = '#fff') => { g.font = `900 ${size}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, 1); };

  game.frame = (dt) => {
    const { g, W, H } = A; t += dt;
    const speed = STEPS[step][2];
    for (const c of F.list) { c.hop = Math.max(0, c.hop - dt); c.sad = Math.max(0, c.sad - dt); if (c.drop) c.drop = Math.max(0, c.drop - dt * 2.4); }
    if (phase === 'show') {
      for (const c of F.list) if (c.gets && t > c.gets) { c.gets = 0; heap--; fly.push({ c, t: 0, dur: 0.45, to: heap }); playSfx(ctx, 'whoosh'); }
      F.step(dt, speed, 0);
      if (t > showT()) { phase = 'hide'; t = 0; for (const c of thieves()) { c.has = false; A.burst(px(c), py(c), ['#FFFFFF', '#D7E6EA'], 8, { speed: 90, size: 22, life: 0.45, gravity: -40 }); } playSfx(ctx, 'poof'); }
    } else if (phase === 'hide') { if (t > 0.5) { phase = 'run'; t = 0; playSfx(ctx, 'go'); } }
    else if (phase === 'run') {
      const go = Math.min(1, t / 0.45) * clamp((runT - t) / 0.45 + 0.05, 0, 1);
      F.bumps.length = 0; F.step(dt, speed, Math.max(0.02, go));
      for (const c of F.list) { c.run = go; const d = Math.cos(c.a); if (Math.abs(d) > 0.35) c.side = d > 0 ? 1 : -1; }
      if (F.bumps.length && go > 0.5 && A.t - noted > 0.5) { noted = A.t; playSfx(ctx, 'squeak'); }
      // a finger that goes along with a chick: she has found the trick, and it is a good one
      for (const f of fingers.values()) { const c = over(f[0], f[1], size); if (c) hands += dt; }
      if (hands > 1.6 && !tricked) { tricked = true; say('trick', 'happy', true); }
      if (t >= runT) { phase = 'stop'; t = 0; playSfx(ctx, 'drum'); }
    } else if (phase === 'stop') { for (const c of F.list) c.run = 0; F.step(dt, speed, 0); if (t > 0.25 && (F.gap() > 7 * A.k || t > 1)) { phase = 'ask'; t = 0; ask = 0; if (round === 0) say('ask', 'ok', true); else if (round === 3) say('ask', 'ok'); } }
    else if (phase === 'ask') { ask += dt; if (ask > 9) { ask = 0; for (const c of F.list) if (c.look === 'chick') c.hop = 0.35; lucky.say(null, 'ok'); } }
    else if (phase === 'got' && t > 0.45) judge();
    else if (phase === 'end') {
      if (news) news.t += dt;
      const slow = thieves().some((c) => c.laugh);
      if (slow && t > 0.95) for (const c of thieves()) if (c.laugh) { c.laugh = 0; c.look = 'chick'; playSfx(ctx, 'crunch'); A.burst(px(c), py(c) - size * 0.6, ['#FFA94D', '#8CE07A'], 8, { speed: 110, size: 15 }); } // eaten
      if (t > 1.45) { if (round >= ROUNDS) { phase = 'bye'; t = 0; playSfx(ctx, 'chime'); } else begin(); }
    } else if (phase === 'bye' && t > 1.7 && !ended) { ended = true; ctx.finish(points); return; }

    g.clearRect(0, 0, W, H);
    if (rug) g.drawImage(rug, X0 - size / 2 - 8 - rug.m, Y0 - size / 2 - 8 - rug.m, rug.w, rug.h);
    strip();
    for (let i = 0; i < Math.min(heap, HEAP.length); i++) { const [x, y, r] = heapAt(i); A.emoji('🥕', x, y, 30 * A.k, { rot: r + 0.6 }); }
    for (const f of fingers.values()) { g.strokeStyle = '#FFFFFF99'; g.lineWidth = 3; g.beginPath(); g.arc(f[0], f[1], size * 0.8, 0, 7); g.stroke(); }
    F.list.sort((a, b) => a.y - b.y); for (const c of F.list) chick(c);
    carrots(dt);
    // the very first time, and she waits: a finger passes over all of them, three times, and stops at none
    if (phase === 'ask' && first && round === 0 && !found && !misses && t > 6 && !fingers.size) {
      const all = [...F.list].sort((a, b) => a.x - b.x), k = (t - 6) / (0.5 * (all.length - 1)), i = Math.floor((k % 1) * (all.length - 1)), q = (k % 1) * (all.length - 1) - i, a = all[i], b = all[i + 1];
      if (k < 3 && b) A.emoji('👆', px(a) + (px(b) - px(a)) * q + 8, py(a) + (py(b) - py(a)) * q + 24, 42 * A.k, { alpha: Math.min(1, (k % 1) * 8, (1 - k % 1) * 8) });
    }
    // one step up: what is new, under the counter. A step down says nothing, the counter only winks
    if (phase === 'end' && news?.up && t > 0.35 && round < ROUNDS) {
      const list = [[news.chicks, PIC.chick], [news.thieves, '🥕']].filter(([v]) => v), w = list.length > 1 ? 178 : 118;
      plate((t - 0.35) / 0.25, (q, al) => {
        if (!list.length) { A.emoji(PIC.chick, -24, 0, 34, al); A.emoji('🚀', 24, 0, 32, al); return; }
        list.forEach(([v, e], i) => { const x = (i - (list.length - 1) / 2) * 88; word(q, `${v > 0 ? '+' : '−'}${Math.abs(v)}`, x - 20, 26, '#FFD23F'); A.emoji(e, x + 18, 0, 34, al); });
      }, w, W - X0 + size / 2 - w / 2 - 6, Y0 + 26);
    }
    if (phase === 'bye' && climbs) plate(t / 0.3, (q, al) => { const k = Math.round(STEPS[from][1] + (STEPS[top][1] - STEPS[from][1]) * soft((t - 0.4) / 0.7)); word(q, STEPS[from][1], -82, 26); A.emoji(PIC.chick, -54, 0, 32, al); word(q, '→', -14, 26, '#FFD23F'); word(q, k, 28, 34, '#FFD23F'); A.emoji(PIC.chick, 66, 0, 40, al); }, 230);
  };
  A.start();
  const cleanup = () => { A.cleanup(); lucky.stop(); window.removeEventListener('pointerup', lift); window.removeEventListener('pointercancel', lift); };
  return { cleanup, stop: () => { cleanup(); return points; } };
}

const CSS = `
.g-thieves .bgl-say { max-width: max(172px, 100vw - 240px); font-size: 13.5px; }
.d-thieves { background: radial-gradient(#4FA3A8, #2A6D79); box-shadow: inset 0 0 0 4px #F3E3C3, inset 0 0 0 7px #D9674A, inset 0 0 0 9px #F3E3C3; }
.d-thieves .td-c > *, .d-thieves .td-car > * { display: block; width: 100%; height: auto; font-size: 44px; }
.d-thieves .td-c { width: 54px; } .td-c .td-b, .td-c .td-o { position: absolute; left: 0; top: 0; }
.d-thieves .c0 { left: 26px; top: 34px; animation-name: td0; } .d-thieves .c1 { left: 93px; top: 34px; animation-name: td1; } .d-thieves .c2 { left: 160px; top: 34px; animation-name: td2; }
.td-a { animation: tdA 3.6s infinite; } .td-b { animation: tdB 3.6s infinite; } .td-o { animation: tdO 3.6s infinite; }
.d-thieves .td-car { left: 170px; top: 30px; width: 30px; opacity: 0; animation-name: tdCar; } .d-thieves .gd-hand { left: 188px; top: 116px; animation-name: tdHand; }
@keyframes td0 { 0%, 44% { left: 26px; top: 34px; } 53% { left: 60px; top: 56px; } 62%, 100% { left: 93px; top: 34px; } }
@keyframes td1 { 0%, 25% { left: 93px; top: 34px; } 34% { left: 128px; top: 56px; } 43%, 100% { left: 160px; top: 34px; } }
@keyframes td2 { 0%, 25% { left: 160px; top: 34px; } 34% { left: 126px; top: 5px; } 44% { left: 93px; top: 34px; } 53% { left: 58px; top: 5px; } 62%, 100% { left: 26px; top: 34px; } }
@keyframes tdA { 0%, 20% { opacity: 0; } 23%, 77% { opacity: 1; } 79%, 100% { opacity: 0; } } @keyframes tdB { 0%, 20% { opacity: 1; } 23%, 100% { opacity: 0; } } @keyframes tdO { 0%, 77% { opacity: 0; } 79%, 97% { opacity: 1; } 100% { opacity: 0; } }
@keyframes tdCar { 0%, 77% { opacity: 0; top: 30px; } 80% { opacity: 1; top: 18px; } 92% { opacity: 1; top: 2px; rotate: 200deg; } 97%, 100% { opacity: 0; top: 0; } }
@keyframes tdHand { 0%, 60% { top: 116px; scale: 1; } 72% { top: 70px; scale: 1; } 77% { top: 70px; scale: .8; } 82%, 94% { top: 70px; scale: 1; } 100% { top: 116px; } }
.game-item.gb-thieves { background: radial-gradient(circle at 50% 42%, #58AEB2, #2A6D79); } .gb-rug { inset: 6px 6px 30px; border: 3px solid #F3E3C3; outline: 3px solid #D9674A; border-radius: 16px; }
.gb-thieves .em { width: 66px; height: 66px; } .gb-thieves .gb-t0 { left: 2%; top: 34px; animation: gbThief 2.4s ease-in-out infinite; } .gb-thieves .gb-t2 { right: 2%; top: 34px; transform: scaleX(-1); animation: gbThief 2.4s ease-in-out -1.2s infinite; } .gb-thieves .gb-t1 { left: 50%; margin-left: -41px; top: 15px; width: 82px; height: 82px; animation: gbThief 1.2s ease-in-out infinite; }
@keyframes gbThief { 0%, 100% { translate: 0 0; rotate: -3deg; } 50% { translate: 0 -5px; rotate: 4deg; } }
`;

export const THIEVES = {
  id: 'thieves', emoji: '🐥', energy: 2, great: 24, target: { easy: 560, normal: 700, hard: 850 }, heart: { easy: 620, normal: 600, hard: 720 },
  needs: [...Object.values(PIC), '🥕', '🔥', '🚩', '🚀', '🐢'],
  // three of them: one shows his carrot and hides it, they change places, a finger points him out
  demo: () => `<span class="td-c c0">${tag(PIC.chick)}</span><span class="td-c c1">${tag(PIC.chick, 'td-a')}${tag(PIC.carrot, 'td-b')}${tag(PIC.oops, 'td-o')}</span><span class="td-c c2">${tag(PIC.chick)}</span><span class="td-car">${tag('🥕')}</span><span class="gd-hand">👆</span>`,
  card: () => `<i class="gb-rug"></i>${tag(PIC.chick, 'gb-t0')}${tag(PIC.chick, 'gb-t2')}${tag(PIC.carrot, 'gb-t1')}`,
  css: CSS, run,
};
