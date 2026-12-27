// Ice Slide: Lucky on a frozen pond, seen from above. A swipe, and he slides till something stops him; the carrot is
// caught when he slides over it. No clock, nothing can be lost: a hole is only a cold bath, a step can always be taken
// back. Three boards a game, the next game goes on from the board after (the boards and the rules: slideboard.js).
//   run(ctx) → { stop() → points, cleanup() }; a board is worth up to 120: 100 for its three stars, 20 for doing it in one go
import { core, playSfx, clamp, rnd, peek, rrect } from './arcade.js';
import { image, tag } from './gamekit.js';
import { WAYS, DIRS, slide, isMove, solve, board, starsFor, WORTH, CLEAN } from './slideboard.js';

export const SLIDE_LINES = {
  start: ['Каток открыт! Толкай меня пальцем.', 'The rink is open! Swipe to give me a push.'],
  plop: ['Бррр! Холодная ванна!', 'Brrr! A cold bath!'],
  plop2: ['Буль. Я просто проверял воду.', 'Glug. I was only testing the water.'],
  bonk: ['Ой! Кто поставил сюда камень?', 'Ouch! Who put that rock there?'],
  crate: ['Хрусть! Теперь тут можно проехать.', 'Crunch! Now the way is clear.'],
  carrot: ['Моя морковка! На полном ходу!', 'My carrot! At full speed!'],
  perfect: ['С первого раза! Ты видишь лёд насквозь.', 'In one go! You can read the ice.'],
  trap: ['Отсюда дороги нет. Давай на шаг назад.', 'No way out from here. One step back!'],
  hint: ['Я бы поехал сюда.', "I'd go this way."],
};
const ROUNDS = 3;
const pic = (n) => `img/games/${n}.webp`, FLOOR = pic('ice-floor'), SKATE = pic('skate');
const LOOK = { R: pic('ice-rock'), B: pic('ice-bush'), S: pic('ice-bank'), C: pic('ice-crate'), O: pic('ice-hole'), G: pic('ice-goal') };
// the skate atlas, three in a row: where in its square his feet are
const POSES = ['side', 'down', 'up', 'sit', 'oops', 'cheer'], FEET = [0.81, 0.92, 0.95, 0.82, 0.82, 0.82];
const ICON = { back: '<svg viewBox="0 0 24 24"><path d="M9 5 4 10l5 5M4.5 10H14a5.5 5.5 0 0 1 0 11h-3"/></svg>', again: '<svg viewBox="0 0 24 24"><path d="M5 12a7.5 7.5 0 1 0 2.6-5.7M8.5 2.5 7.4 6.7l4.2 1"/></svg>' };
const soft = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

function run(ctx) {
  const game = { calm: true }, A = core(ctx, game), { stage } = ctx;
  const atlas = image(SKATE), floor = image(FLOOR);
  const bar = document.createElement('div');
  bar.className = 'sl-bar';
  bar.innerHTML = `<button class="sl-b sl-hint" aria-label="${ctx.tr('bgHint')}">${tag('💡')}<i>−${tag('⭐')}</i></button><p class="sl-say" hidden></p><button class="sl-b sl-back" aria-label="one step back">${ICON.back}</button><button class="sl-b sl-again" aria-label="start this board again">${ICON.again}</button>`;
  stage.appendChild(bar);
  const [bHint, bBack, bAgain] = ['hint', 'back', 'again'].map((c) => bar.querySelector('.sl-' + c)), bubble = bar.querySelector('.sl-say');

  let n = ctx.at || 0, played = 0, points = 0, b = null, u = 50, X0 = 0, Y0 = 0, rim = 15, ground = null, ended = false;
  let at = 0, gone = 0, moves = 0, hist = [], trail = [], lamps = new Set(), glows = 0, clean = true, trapped = 0, warned = false, idle = 0, phase = 'in', t = 0, stars = 0, got = [];
  let mv = null, next = null, tip = null, hand = null, best = null, rung = 0, saidAt = -20, said = '', quiet = 0, swam = 0, extra = false, point = null, glowing = false;
  // what the board is worth now; lamps: where he has shown her the way (asked again in the same place, it is the same lamp)
  const worthNow = (m = moves) => starsFor(b.len, Math.max(m, 1), lamps.size), here = () => at + '|' + gone;
  const L = { x: 0, y: 0, pose: 'sit', flip: 1, sx: 1, sy: 1, rot: 0, up: 0, hide: false };
  const wob = new Map(); // what was hit still shakes: cell → seconds
  const X = (x) => X0 + (x + 0.5) * u, Y = (y) => Y0 + (y + 0.5) * u, cx = (i) => i % b.w, cy = (i) => Math.floor(i / b.w);

  function say(key, always) {
    if (key === said || (!always && A.t - saidAt < 11)) return;
    said = key; saidAt = A.t; const p = SLIDE_LINES[key], small = ctx.sub(p);
    bubble.innerHTML = `${ctx.L(p)}${small ? `<small>${small}</small>` : ''}`; bubble.hidden = false; quiet = 3.4;
    ctx.speak?.(p);
  }
  const hud = () => ctx.info(`⭐ ${points} &nbsp;🧊 ${n + 1}`); // the points, and which pond of hers this is

  // ---- a board
  function load() {
    b = board(ctx.level, n);
    at = b.start; gone = 0; moves = 0; hist = []; trail = []; lamps.clear(); glows = 0; clean = true; trapped = 0; warned = false; idle = 0; stars = 0; mv = null; tip = null; best = null; wob.clear();
    Object.assign(L, { x: cx(at), y: cy(at), pose: 'sit', sx: 1, sy: 1, rot: 0, up: 0, hide: false });
    hand = n === 0 && !ctx.knows('swipe') ? solve(b)[0] : null; // the very first board of all: a finger shows the first swipe
    phase = 'in'; t = 0;
    layout(); buttons(); hud();
  }
  const buttons = () => {
    bBack.disabled = bAgain.disabled = !hist.length || phase !== 'play';
    bBack.classList.toggle('stuck', warned);
    // what the next tap on the lamp takes: a star, or nothing (then it says nothing)
    bHint.classList.toggle('costs', phase === 'play' && !trapped && !lamps.has(here()) && starsFor(b.len, Math.max(moves, 1), lamps.size + 1) < worthNow());
  };
  function layout() {
    const { W, H } = A, top = A.top + 8, low = bar.offsetTop || H - 80, strip = 34;
    rim = clamp(W * 0.036, 11, 17);
    u = Math.floor(Math.min((W - 2 * rim - 8) / 7, (low - top - strip - 2 * rim - 10) / 9, 60) * A.dpr) / A.dpr;
    X0 = Math.round((W - b.w * u) / 2); Y0 = Math.round(top + strip + rim + Math.max(0, (low - top - strip - 2 * rim - 9 * u) * 0.42));
    ground = lay();
  }
  game.resize = () => { if (b) layout(); else load(); };

  // The pond is painted once: the ice, the snow round it, the dark water on a side that has none
  function lay() {
    const { dpr } = A, w = b.w * u, h = b.h * u, m = rim + 14, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = Math.ceil((w + 2 * m) * dpr); c.height = Math.ceil((h + 2 * m) * dpr);
    g.setTransform(dpr, 0, 0, dpr, m * dpr, m * dpr);
    let seed = n * 97 + 11; const r = () => { seed = (seed * 16807) % 2147483647; return (seed & 0xffff) / 0xffff; };
    for (let i = 5; i > 0; i--) { g.fillStyle = '#1B0D0620'; rrect(g, -rim - i * 2, -rim - i * 2 + 5, w + 2 * rim + i * 4, h + 2 * rim + i * 4, 24 + i * 2); g.fill(); }
    const sea = g.createLinearGradient(0, -rim, 0, h + rim); sea.addColorStop(0, '#0F4C7C'); sea.addColorStop(1, '#0A3358');
    g.fillStyle = sea; rrect(g, -rim, -rim, w + 2 * rim, h + 2 * rim, 20); g.fill();
    // the ice; where the water begins its edge is broken off
    const [wu, wr, wd, wl] = b.water, edge = (x1, y1, x2, y2, wet) => { const k = Math.round(Math.hypot(x2 - x1, y2 - y1) / (u * 0.42)), nx = (y2 - y1) / Math.hypot(x2 - x1, y2 - y1), ny = -(x2 - x1) / Math.hypot(x2 - x1, y2 - y1); for (let i = 1; i <= k; i++) { const q = i < k && wet ? (r() * 0.16 - 0.2) * u : 0; g.lineTo(x1 + (x2 - x1) * i / k + nx * q, y1 + (y2 - y1) * i / k + ny * q); } };
    const ice = () => { g.beginPath(); g.moveTo(0, 0); edge(0, 0, w, 0, wu); edge(w, 0, w, h, wr); edge(w, h, 0, h, wd); edge(0, h, 0, 0, wl); g.closePath(); };
    const s0 = seed; g.fillStyle = '#5FA3CC'; g.save(); g.translate(0, 4); ice(); g.fill(); g.restore(); seed = s0; // how thick it is
    ice(); g.save(); g.clip();
    const blue = g.createLinearGradient(0, 0, w, h);
    blue.addColorStop(0, '#DDF3FD'); blue.addColorStop(0.5, '#B9E0F5'); blue.addColorStop(1, '#C9E9FA');
    g.fillStyle = blue; g.fillRect(0, 0, w, h);
    if (floor.complete && floor.naturalWidth) { const s = u * 4; for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) g.drawImage(floor, x, y, s, s); }
    // the cells, only just to be seen: how far he will slide can be counted
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { g.fillStyle = (x + y) % 2 ? '#FFFFFF2E' : '#2C7DB01C'; g.fillRect(x * u, y * u, u, u); }
    b.cells.forEach((c, i) => { if (!'RBS'.includes(c)) return; const x = cx(i) * u, y = cy(i) * u; for (const [z, col] of [[0, '#2C6E9E33'], [0.05, '#2C6E9E2B']]) { g.fillStyle = col; if ('RB'.includes(c)) { g.beginPath(); g.ellipse(x + u * 0.53, y + u * 0.72, u * (0.52 - z), u * (0.3 - z), 0, 0, 7); } else rrect(g, x + u * (0.02 + z), y + u * (0.2 + z), u * (1 - 2 * z), u * (0.85 - 2 * z), u * 0.18); g.fill(); } });
    g.restore();
    seed = s0; g.strokeStyle = '#F4FCFF'; g.lineWidth = 2; g.lineJoin = 'round'; ice(); g.stroke();
    g.strokeStyle = '#BFE6FF59'; g.lineWidth = 1.6; g.lineCap = 'round';
    b.water.forEach((wet, s) => { if (!wet) return; const flat = s % 2 === 0, l = flat ? w : h; for (let i = 0; i < l / 22; i++) { const p = r() * (l - 14), q = (s === 0 || s === 3 ? -1 : 1) * (4 + r() * (rim - 7)) + (s === 1 ? w : s === 2 ? h : 0), z = 5 + r() * 7; g.beginPath(); if (flat) { g.moveTo(p, q); g.quadraticCurveTo(p + z / 2, q - 2.5, p + z, q); } else { g.moveTo(q - z / 3, p); g.quadraticCurveTo(q, p - 2.5, q + z / 3, p); } g.stroke(); } });
    b.water.forEach((wet, s) => { if (!wet) return; const flat = s % 2 === 0, l = flat ? w : h; for (let i = 0; i < 5; i++) { const p = (0.12 + i * 0.19 + r() * 0.06) * l, q = (s === 0 || s === 3 ? -1 : 1) * rim * (0.25 + r() * 0.35) + (s === 1 ? w : s === 2 ? h : 0), z = 3 + r() * 3.5; g.save(); g.translate(flat ? p : q, flat ? q : p); g.rotate(r() * 3); g.fillStyle = '#EAF7FE'; g.beginPath(); g.moveTo(-z, -z * 0.6); g.lineTo(z * 0.7, -z); g.lineTo(z, z * 0.5); g.lineTo(-z * 0.4, z); g.closePath(); g.fill(); g.restore(); } });
    // snow: soft heaps along the other sides, their blue shade under them
    const heaps = [];
    b.water.forEach((wet, s) => { if (wet) return; const flat = s % 2 === 0, l = flat ? w : h; for (let p = -rim * 0.4; p <= l + rim * 0.4; p += rim * 0.62) { const o = rim * (0.42 + r() * 0.16), q = s === 0 || s === 3 ? -o : (flat ? h : w) + o; heaps.push([flat ? p : q, flat ? q : p, rim * (0.62 + r() * 0.2)]); } });
    for (const [dy, c] of [[3.5, '#7FB2D3'], [0, '#F7FCFF']]) { g.fillStyle = c; for (const [x, y, q] of heaps) { g.beginPath(); g.arc(x, y + dy, q, 0, 7); g.fill(); } }
    g.fillStyle = '#FFFFFF'; for (const [x, y, q] of heaps) { g.beginPath(); g.arc(x - q * 0.2, y - q * 0.28, q * 0.55, 0, 7); g.fill(); }
    c.m = m; c.w = w + 2 * m; c.h = h + 2 * m;
    return c;
  }
  if (!floor.complete) floor.addEventListener('load', () => { if (b) ground = lay(); }, { once: true });

  // ---- her swipes
  let from = null, last = -1, downT = 0;
  const swipe = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
  game.down = (x, y) => {
    from = [x, y]; last = -1; downT = A.t; idle = 0;
    if (phase === 'won' && t > 0.7) { t = 99; from = null; return; } // seen enough
    if (phase === 'play' && !mv && Math.hypot(x - X(L.x), y - Y(L.y)) < u * 0.9) { mv = { kind: 'hop', t: 0, dur: 0.3 }; playSfx(ctx, 'squeak'); }
  };
  // a swipe counts as soon as it is one; without lifting she can draw the next one round the corner
  game.move = (x, y) => {
    if (!from || !A.down) return;
    const dx = x - from[0], dy = y - from[1];
    if (Math.hypot(dx, dy) < 24) return;
    const d = swipe(dx, dy);
    from = [x, y];
    if (d !== last) { last = d; go(d); }
  };
  game.lead = (x, y) => { if (from) { from = [x, y]; last = -1; downT = -9; } };
  game.up = (x, y) => { if (from && last < 0 && A.t - downT < 0.35 && x) { const dx = x - from[0], dy = y - from[1]; if (Math.hypot(dx, dy) > 11) go(swipe(dx, dy)); } from = null; };

  function go(d) {
    idle = 0; hand = null;
    if (phase === 'in') { next = d; return; }
    if (phase !== 'play') return;
    if (mv && !['bump', 'hop', 'lean', 'shake'].includes(mv.kind)) { next = d; return; } // he is still sliding: this one is remembered
    const r = slide(b, at, gone, d), [dx, dy] = DIRS[WAYS[d]];
    Object.assign(L, { x: cx(at), y: cy(at), up: 0, rot: 0, sx: 1, sy: 1, hide: false });
    if (dx) L.flip = dx;
    L.pose = ['up', 'side', 'down', 'side'][d];
    const run = r.hit === 'water' ? r.n - 0.45 : r.n; // over the edge of the ice
    if (!isMove(r)) { mv = { kind: 'lean', d, t: 0, dur: 0.22 }; if (r.thing !== undefined) wob.set(r.thing, 0.2); playSfx(ctx, 'tap'); return; }
    tip = null;
    if (!ctx.knows('swipe')) ctx.learn('swipe');
    hist.push({ at, gone, moves, trail: trail.length });
    moves++;
    trail.push({ from: at, d, n: run });
    mv = { kind: 'slide', d, r, t: 0, dur: 0.12 + 0.05 * r.n, x0: L.x, y0: L.y, x1: L.x + dx * run, y1: L.y + dy * run, puff: 0 };
    if (r.n > 1) playSfx(ctx, 'whoosh');
    if (worthNow() < worthNow(moves - 1)) lost();
    buttons();
  }
  // one of the stars over the board goes out
  const lost = () => { const s = worthNow(), [x, y] = starAt(s); A.burst(x, y, ['#FFE27A', '#FFFFFF'], 7, { speed: 70, size: 14, life: 0.5 }); };
  function arrive() {
    const { r, d } = mv, x = X(L.x), y = Y(L.y), [dx, dy] = DIRS[WAYS[d]];
    if (r.hit === 'carrot') return won();
    if (r.hit === 'hole' || r.hit === 'water') {
      mv = { kind: 'plop', t: 0, dur: 0.95, x0: L.x, y0: L.y, x1: cx(at), y1: cy(at), out: false };
      playSfx(ctx, 'splash'); A.burst(x, y, ['#BFE9FF', '#FFFFFF', '#5FB4E6'], 18, { speed: 210, size: 20, life: 0.75, gravity: 620 });
      say(swam++ % 2 ? 'plop2' : 'plop');
      return;
    }
    at = r.to; gone = r.gone;
    trapped = solve(b, at, gone) ? 0 : trapped + 1; // no way on: he tells her a little later, when she has looked round
    mv = { kind: 'bump', d, t: 0, dur: r.hit === 'rock' && r.n > 2 ? 0.55 : 0.3, hard: r.n > 2 && r.hit !== 'snow' };
    if (r.thing !== undefined) wob.set(r.thing, 0.35);
    const ex = x + dx * u * 0.5, ey = y + dy * u * 0.5;
    if (r.hit === 'crate') { playSfx(ctx, 'crunch'); A.burst(X(cx(r.thing)), Y(cy(r.thing)), ['#C98B4F', '#8A5A2E', '#E8B77C'], 16, { speed: 200, size: 24, life: 0.7, gravity: 520 }); say('crate'); }
    else if (r.hit === 'rock') { playSfx(ctx, r.n > 2 ? 'bonk' : 'tap'); if (r.n > 4 && Math.random() < 0.3) say('bonk'); }
    else playSfx(ctx, 'puff');
    A.burst(ex, ey, ['#FFFFFF', '#DDF2FF'], r.hit === 'snow' ? 9 : 5, { speed: 110, size: 18, life: 0.45, gravity: 200 });
    buttons();
    turn();
  }
  const turn = () => { if (next === null) return; const d = next; next = null; go(d); };
  function back(all) {
    if (phase !== 'play' || !hist.length) return;
    ctx.sfx.tap();
    const h = all ? { ...hist[0], trail: 0 } : hist[hist.length - 1];
    hist.length = all ? 0 : hist.length - 1;
    ({ at, gone, moves } = h); trail.length = h.trail; clean = false; next = null; tip = null; idle = 0;
    trapped = solve(b, at, gone) ? 0 : 1; warned = warned && !!trapped;
    mv = { kind: 'back', t: 0, dur: 0.2, x0: L.x, y0: L.y, x1: cx(at), y1: cy(at) };
    buttons();
  }
  bBack.onclick = () => back(false);
  bAgain.onclick = () => back(true);
  // the lamp: his next move. The board is worth two stars at most then, and one when he has shown her more than half of the
  // way. In a trap it only says so, for nothing
  bHint.onclick = () => {
    ctx.sfx.tap(); idle = 0; bHint.classList.remove('offer'); if (!ctx.knows('lamp')) ctx.learn('lamp');
    if (phase !== 'play' || (mv && mv.kind !== 'bump' && mv.kind !== 'hop')) return;
    const way = solve(b, at, gone);
    if (!way) { say('trap', true); warned = true; buttons(); return; }
    if (!lamps.has(here())) { const was = worthNow(); lamps.add(here()); if (worthNow() < was) lost(); }
    tip = { d: way[0], r: slide(b, at, gone, way[0]), t: 0 }; hand = null;
    playSfx(ctx, 'ding'); say('hint'); buttons();
  };

  function won() {
    phase = 'won'; t = 0; rung = 0; mv = null; next = null; at = b.goal; trapped = 0; warned = false;
    L.x = cx(at); L.y = cy(at); L.pose = 'cheer';
    stars = worthNow();
    clean = clean && !lamps.size;
    const w = WORTH[stars] + (clean ? CLEAN : 0);
    points += w; got.push(stars); played++;
    best = moves > b.len ? pathOf(solve(b)) : null;
    ctx.keepAt?.(n + 1);
    if (played >= ROUNDS) ctx.won = points;
    playSfx(ctx, 'crunch'); hud(); buttons();
    const x = X(L.x), y = Y(L.y);
    A.burst(x, y, ['#FFFFFF', '#DDF2FF', '#BFE6FA'], 16, { speed: 190, size: 20, life: 0.6, gravity: 260 });
    A.burst(x, y - u * 0.3, ['#FFA94D', '#8CE07A'], 8, { speed: 150, size: 18 });
    A.float(x, y - u * 1.75, `+${WORTH[stars]}`, '#FFE27A', 38); extra = clean;
    if (stars === 3 && clean) say('perfect'); else if (played === 1 || stars === 3) say('carrot');
  }
  // the cells' middles along a way, from the start
  function pathOf(way) { const out = [[cx(b.start), cy(b.start)]]; let p = b.start, m = 0; for (const d of way) { const r = slide(b, p, m, d), [dx, dy] = DIRS[WAYS[d]]; out.push([cx(p) + dx * r.n, cy(p) + dy * r.n]); p = r.to; m = r.gone; } return out; }

  peek(() => ({ kind: 'slide', A, b, at, gone, moves, n, phase, t, points, played, hinted: lamps.size > 0, lamps: lamps.size, clean, trapped: !!trapped, warned, L, u, X, Y, busy: !!mv && !['bump', 'hop', 'lean'].includes(mv.kind), go, way: () => solve(b, at, gone), back }));

  // ---- him: what he is doing now
  function act(dt) {
    if (!mv) { L.pose = phase === 'won' ? 'cheer' : 'sit'; L.sy = 1 + Math.sin(A.t * 3) * 0.015; L.sx = 1; L.rot = 0; L.up = 0; return; }
    mv.t += dt;
    const k = clamp(mv.t / mv.dur, 0, 1);
    if (mv.kind === 'slide') {
      const stop = mv.r.hit === 'carrot', q = stop ? 1 - (1 - k) * (1 - k) * (1 + k * 0.3) : k * k * (1.9 - 0.9 * k); // off he goes gently, and hits things at full speed
      L.x = mv.x0 + (mv.x1 - mv.x0) * q; L.y = mv.y0 + (mv.y1 - mv.y0) * q;
      const lean = Math.min(1, mv.r.n / 3) * Math.sin(k * 3.14);
      L.rot = mv.d % 2 ? -0.13 * lean * L.flip : 0; L.sx = mv.d % 2 ? 1 + 0.1 * lean : 1 - 0.06 * lean; L.sy = mv.d % 2 ? 1 - 0.06 * lean : 1 + 0.08 * lean;
      if ((mv.puff += dt) > 0.035) { mv.puff = 0; A.parts.push({ x: X(L.x) + rnd(-6, 6), y: Y(L.y) + u * 0.3, vx: rnd(-24, 24), vy: rnd(-34, -6), e: Math.random() < 0.6 ? '#FFFFFF' : '#D5EEFC', size: rnd(12, 24), life: 0.42, max: 0.42, gravity: 30, rot: 0 }); }
      if (k >= 1) arrive();
      return;
    }
    if (mv.kind === 'bump') { // squashed against it, then he shakes his head
      const s = Math.max(0, 1 - mv.t / 0.16), [dx, dy] = DIRS[WAYS[mv.d]];
      L.x = cx(at) + dx * 0.1 * s; L.y = cy(at) + dy * 0.1 * s;
      L.sx = 1 - (dx ? 0.2 : -0.16) * s; L.sy = 1 - (dy ? 0.2 : -0.12) * s;
      if (mv.hard && mv.t > 0.14) { L.pose = 'oops'; L.rot = Math.sin(mv.t * 34) * 0.13 * (1 - k); } else L.rot = 0;
    } else if (mv.kind === 'lean') { const s = Math.sin(k * 3.14), [dx, dy] = DIRS[WAYS[mv.d]]; L.x = cx(at) + dx * 0.09 * s; L.y = cy(at) + dy * 0.09 * s; }
    else if (mv.kind === 'hop') { L.up = Math.sin(k * 3.14) * 0.3; L.pose = 'sit'; }
    else if (mv.kind === 'back') { const q = soft(k); L.x = mv.x0 + (mv.x1 - mv.x0) * q; L.y = mv.y0 + (mv.y1 - mv.y0) * q; L.pose = 'sit'; L.hide = false; L.up = 0; L.rot = 0; L.sx = L.sy = 1; }
    else if (mv.kind === 'plop') { // down he goes, and up again in a bow
      const q = (mv.t - 0.32) / 0.42;
      L.hide = q < 0;
      if (q >= 0 && !mv.out) { mv.out = true; playSfx(ctx, 'boing'); A.burst(X(mv.x0), Y(mv.y0), ['#BFE9FF', '#FFFFFF'], 9, { speed: 150, size: 16, life: 0.6, gravity: 620 }); }
      if (q >= 0) { const z = Math.min(1, q); L.x = mv.x0 + (mv.x1 - mv.x0) * z; L.y = mv.y0 + (mv.y1 - mv.y0) * z; L.up = Math.sin(z * 3.14) * 1.1; L.rot = z < 1 ? z * 6.283 * L.flip : Math.sin(mv.t * 46) * 0.14; L.pose = 'oops'; L.sx = L.sy = 1; }
      if (q >= 1 && !mv.wet) { mv.wet = true; playSfx(ctx, 'shake'); A.burst(X(L.x), Y(L.y) - u * 0.3, ['#BFE9FF', '#9BD7F7'], 12, { speed: 170, size: 13, life: 0.5, gravity: 420 }); }
      if (q >= 1 && next !== null) { mv = null; turn(); return; }
    }
    if (k >= 1) { mv = null; Object.assign(L, { x: cx(at), y: cy(at), rot: 0, sx: 1, sy: 1, up: 0, hide: false }); turn(); }
  }

  // ---- the picture
  const starAt = (i) => [A.W / 2 + (i - 1) * 27, Y0 - rim - 21];
  const print = (x, y, d, al) => { // a rabbit's: two long hind feet in front, two small ones behind
    const { g } = A, s = u / 52;
    g.save(); g.translate(x, y); g.rotate(d * 1.5708); g.globalAlpha = al; g.fillStyle = '#4C86AE'; g.beginPath();
    for (const q of [-1, 1]) { g.moveTo(q * 5 * s + 2.8 * s, -4 * s); g.ellipse(q * 5 * s, -4 * s, 2.8 * s, 6 * s, q * 0.12, 0, 7); g.moveTo(q * 2.4 * s + 2.1 * s, 7 * s + q); g.ellipse(q * 2.4 * s, 7 * s + q, 2.1 * s, 2.7 * s, 0, 0, 7); }
    g.fill(); g.restore();
  };
  function him() {
    if (L.hide) return;
    const { g } = A, x = X(L.x), y = Y(L.y) + u * 0.4, s = u * 1.7;
    g.fillStyle = '#1C567D3D'; g.beginPath(); g.ellipse(x, y - u * 0.05, u * 0.36 * (1 - L.up * 0.3), u * 0.13, 0, 0, 7); g.fill();
    g.save(); g.translate(x, y - L.up * u); g.scale(L.sx, L.sy);
    if (L.rot) { g.translate(0, -s * 0.36); g.rotate(L.rot); g.translate(0, s * 0.36); }
    const i = POSES.indexOf(L.pose), c = atlas.naturalWidth / 3;
    if (L.pose === 'side' && L.flip < 0) g.scale(-1, 1);
    if (c) g.drawImage(atlas, (i % 3) * c, Math.floor(i / 3) * c, c, c, -s / 2, -s * FEET[i], s, s);
    g.restore();
  }
  function thing(c, i) {
    const { g } = A, x = X(cx(i)), y = Y(cy(i)), k = wob.get(i) || 0, sh = k ? Math.sin(k * 60) * 2.5 * k * 3 : 0;
    if (c === 'O') return A.emoji(LOOK.O, x, y, u * 0.9);
    if (c === 'G') { const p = 1 + Math.sin(A.t * 3.4) * 0.05; return A.emoji(LOOK.G, x, y - u * 0.05 * p, u * 0.96 * p); }
    if (c === 'C') { g.fillStyle = '#2C6E9E4D'; rrect(g, x - u * 0.44, y - u * 0.26, u * 0.94, u * 0.8, u * 0.15); g.fill(); }
    A.emoji(LOOK[c], x + sh, y, u * (c === 'S' ? 0.88 : 0.9));
  }
  // over the board: the boards of this game as little ponds, the stars it is worth now, the swipes made
  function strip() {
    const { g } = A, y = starAt(0)[1], now = phase === 'won' ? stars : worthNow();
    const w = Math.min(A.W - 16, 7 * u + 2 * rim), x0 = (A.W - w) / 2, right = x0 + w - 12, par = now === 3 ? b.len + 1 : b.len * 2;
    g.fillStyle = '#2A1710B8'; rrect(g, x0, y - 16, w, 32, 16); g.fill();
    for (let i = 0; i < ROUNDS; i++) {
      const x = x0 + 9 + i * 27, on = i < got.length;
      g.fillStyle = on ? '#D8F0FC' : i === got.length ? '#FFFFFFB3' : '#FFFFFF40'; rrect(g, x, y - 10, 24, 21, 7); g.fill();
      if (on) { g.fillStyle = '#F0A500'; g.font = '900 12px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${got[i]}★`, x + 12, y + 1); }
      else if (i === got.length) A.emoji('🥕', x + 12, y + 0.5, 14);
    }
    for (let i = 0; i < 3; i++) { const [x] = starAt(i), pop = phase === 'won' && i < stars ? clamp((t - 0.15 - i * 0.18) / 0.22, 0, 1) : 0; A.emoji('⭐', x, y - Math.sin(pop * 3.14) * 9, 23 * (1 + Math.sin(pop * 3.14) * 0.45), { alpha: i < now ? 1 : 0.22 }); }
    A.emoji('✨', starAt(3)[0] - 3, y, 17, { alpha: clean && !lamps.size ? 1 : 0.2 }); // in one go so far: 20 points more
    g.font = '900 17px ui-rounded, system-ui, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
    const txt = now > 1 ? `${moves}/${par}` : `${moves}`, tw = g.measureText(txt).width;
    g.lineWidth = 4; g.strokeStyle = '#00000059'; g.strokeText(txt, right, y + 1); g.fillStyle = '#FFFFFF'; g.fillText(txt, right, y + 1);
    g.save(); g.translate(right - tw - 14, y + 1); g.rotate(0.35); g.fillStyle = '#CFEBFB'; g.beginPath(); for (const q of [-1, 1]) { g.moveTo(q * 3.4 + 2.2, -3); g.ellipse(q * 3.4, -3, 2.2, 5, 0, 0, 7); g.moveTo(q * 2 + 1.7, 6); g.ellipse(q * 2, 6, 1.7, 2, 0, 0, 7); } g.fill(); g.restore();
  }
  // the next board, small: something to come back for
  function peekNext(k) {
    const { g, W } = A, q = board(ctx.level, n + 1), s = 13, w = q.w * s, h = q.h * s, x = W / 2 - w / 2, y = Y0 + 4.5 * u - h / 2 + (1 - soft(k)) * 60;
    g.globalAlpha = soft(k);
    g.fillStyle = '#2A1710D9'; rrect(g, x - 34, y - 40, w + 68, h + 62, 22); g.fill();
    A.emoji('👀', W / 2, y - 20, 24, { alpha: soft(k) });
    g.fillStyle = '#F4FCFF'; rrect(g, x - 5, y - 5, w + 10, h + 10, 9); g.fill();
    g.fillStyle = '#B9E0F5'; g.fillRect(x, y, w, h);
    q.cells.forEach((c, i) => { const a = x + (i % q.w + 0.5) * s, o = y + (Math.floor(i / q.w) + 0.5) * s; if (c === '.') return; if (c === 'G') return A.emoji('🥕', a, o, 13); g.fillStyle = { R: '#8D96A3', B: '#4E9A57', S: '#FFFFFF', C: '#C98B4F', O: '#0D416B' }[c]; g.beginPath(); g.arc(a, o, 5, 0, 7); g.fill(); });
    g.globalAlpha = 1;
  }

  game.frame = (dt) => {
    const { g, W, H } = A;
    t += dt; idle += dt;
    if (quiet > 0 && (quiet -= dt) <= 0) bubble.hidden = true;
    for (const [i, k] of wob) if (k - dt <= 0) wob.delete(i); else wob.set(i, k - dt);
    if (phase === 'in' && t > 0.3) { phase = 'play'; t = 0; buttons(); if (n === 0) say('start', true); turn(); }
    if (phase === 'play') { act(dt); if (trapped && !warned && (trapped > 2 || idle > 4)) { warned = true; say('trap', true); buttons(); } }
    { // still for long: the lamp glows for five seconds, three times at most on one board (once, when she has used it before)
      const wait = ctx.level === 'hard' ? 30 : 20, on = phase === 'play' && !trapped && idle > wait && (idle - wait) % 25 < 5;
      if (on && !glowing) glows++;
      if (on !== glowing) { glowing = on; bHint.classList.toggle('offer', on && glows <= (ctx.knows('lamp') ? 1 : 3)); }
    }
    if (phase === 'won') {
      L.up = Math.abs(Math.sin(t * 7)) * 0.22 * Math.max(0, 1 - t / 1.3); L.pose = 'cheer'; L.rot = 0; L.sx = L.sy = 1;
      while (rung < stars && t > 0.15 + rung * 0.18) { playSfx(ctx, 'note', [659, 784, 1047][rung]); const [x, y] = starAt(rung++); A.burst(x, y, ['#FFE27A', '#FFFFFF'], 5, { speed: 90, size: 13, life: 0.5 }); }
      if (extra && t > 0.6) { extra = false; A.float(X(L.x), Y(L.y) - u * 1.2, `✨ +${CLEAN}`, '#FFFFFF', 27); playSfx(ctx, 'sparkle'); }
      if (t > (best ? 2.3 : 1.35)) { if (played >= ROUNDS) { phase = 'bye'; t = 0; } else { n++; load(); } }
    }
    if (phase === 'bye' && t > 1.1 && !ended) { ended = true; bubble.hidden = true; ctx.finish(points, { line: `✓ ${[...got.keys()].map((i) => n + 2 - ROUNDS + i).join(' · ')} &nbsp;→ 🧊 ${ctx.tr('gPond', { n: n + 2 })}` }); return; }

    g.clearRect(0, 0, W, H);
    strip();
    g.save();
    if (phase === 'in') { const k = 1 - soft(t / 0.3); g.translate(k * W, 0); }
    g.drawImage(ground, X0 - ground.m, Y0 - ground.m, ground.w, ground.h);
    // the way so far: her steps, the older the paler
    trail.forEach((s, i) => { const [dx, dy] = DIRS[WAYS[s.d]], al = phase === 'won' || phase === 'bye' ? 0.75 : Math.max(0.16, 0.7 - 0.1 * (trail.length - 1 - i)), far = i === trail.length - 1 && mv?.kind === 'slide' ? Math.hypot(L.x - cx(s.from), L.y - cy(s.from)) : s.n; for (let k = 0; k + 0.4 < s.n && k + 0.5 < far; k++) print(X(cx(s.from) + dx * (k + 0.5)), Y(cy(s.from) + dy * (k + 0.5)), s.d, al); });
    const cells = b.cells;
    for (let i = 0; i < cells.length; i++) if (cells[i] === 'O') thing('O', i);
    if (best && phase === 'won') { // hers was longer: the short way, dot after dot
      const all = clamp((t - 0.5) / 1.1, 0, 1); let len = 0; for (let i = 1; i < best.length; i++) len += Math.hypot(best[i][0] - best[i - 1][0], best[i][1] - best[i - 1][1]);
      g.lineCap = 'round'; let left = len * all;
      for (let i = 1; i < best.length && left > 0; i++) { const [x1, y1] = best[i - 1], [x2, y2] = best[i], l = Math.hypot(x2 - x1, y2 - y1); for (let q = 0.25; q < Math.min(l, left); q += 0.33) { const x = X(x1 + (x2 - x1) * q / l), y = Y(y1 + (y2 - y1) * q / l); g.fillStyle = '#7A4A00'; g.beginPath(); g.arc(x, y + 1, 5, 0, 7); g.fill(); g.fillStyle = '#FFD23F'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } left -= l; }
    }
    if (tip || (hand !== null && phase === 'play' && !mv)) { // where a swipe would take him, and the finger that makes it
      const d = tip ? tip.d : hand, [dx, dy] = DIRS[WAYS[d]], k = (A.t * 0.75) % 1, n0 = tip ? tip.r.n : 0;
      for (let q = 0.7; q < n0; q += 0.4) { g.globalAlpha = 0.65 + 0.35 * Math.sin(A.t * 6 - q * 2); g.fillStyle = '#FF5FA2'; g.beginPath(); g.arc(X(cx(at) + dx * q), Y(cy(at) + dy * q), 5.5, 0, 7); g.fill(); g.globalAlpha = 1; }
      point = [X(L.x) + dx * u * (0.35 + 1.5 * soft(k * 1.5)), Y(L.y) + dy * u * (0.35 + 1.5 * soft(k * 1.5)), k < 0.72 ? 1 : 1 - (k - 0.72) / 0.28];
    } else point = null;
    // everything that stands on the ice, row by row, so he is behind what is in front of him
    const row = Math.ceil(L.y - 0.01); let drawn = false;
    for (let i = 0; i < cells.length; i++) {
      if (!drawn && i % b.w === 0 && cy(i) > row) { drawn = true; him(); }
      const c = cells[i];
      if (c === '.' || c === 'O' || (c === 'C' && gone >> b.crates.indexOf(i) & 1) || (c === 'G' && (phase === 'won' || phase === 'bye'))) continue;
      thing(c, i);
    }
    if (!drawn) him();
    if (phase === 'won') A.emoji('🥕', X(L.x) + u * 0.05, Y(L.y) - u * (1 + L.up), u * 0.6, { rot: Math.sin(t * 6) * 0.15 });
    if (point) A.emoji('👆', point[0] + 7, point[1] + 18, 40 * A.k, { alpha: point[2] });
    g.restore();
    if (phase === 'bye') peekNext(t / 0.35);
  };
  A.start();
  return { cleanup: A.cleanup, stop: () => { A.cleanup(); return points; } };
}

const CSS = `
.sl-bar { position: absolute; z-index: 3; left: 12px; right: 12px; bottom: calc(env(safe-area-inset-bottom, 0px) + 12px); height: 54px; display: flex; align-items: center; gap: 10px; pointer-events: none; }
.sl-b { flex: none; display: grid; place-items: center; width: 54px; height: 54px; padding: 0; border-radius: 50%; background: #fffffff0; box-shadow: 0 4px 0 #00000026, 0 6px 14px #1B0D0659; color: #2F6F96; pointer-events: auto; -webkit-tap-highlight-color: transparent; transition: opacity .2s; }
.sl-b svg { width: 28px; height: 28px; fill: none; stroke: currentColor; stroke-width: 2.8; stroke-linecap: round; stroke-linejoin: round; } .sl-b .em, .sl-b .em-l { width: 32px; height: 32px; font-size: 28px; }
.sl-b:active { transform: translateY(2px) scale(.96); } .sl-b:disabled { opacity: .5; }
.sl-hint { background: #FFF6CF; box-shadow: 0 0 0 2px #FFD23F, 0 6px 14px #1B0D0659; margin-right: auto; }
.sl-hint.offer { animation: bglLamp 1s ease-in-out infinite; }
.sl-hint { position: relative; } .sl-hint > i { position: absolute; right: -9px; bottom: -5px; display: none; align-items: center; padding: 0 4px 0 5px; height: 20px; border-radius: 10px; background: #fff; box-shadow: 0 0 0 1.5px #E3C15A; color: #6B4A00; font-size: 14px; font-weight: 900; font-style: normal; line-height: 1; } .sl-hint > i .em { width: 15px; height: 15px; }
.sl-hint.costs > i { display: flex; }
.sl-back.stuck { color: #fff; background: var(--pink); animation: slStuck .9s ease-in-out infinite; }
@keyframes slStuck { 50% { transform: scale(1.14); } }
.sl-say { position: absolute; left: 66px; right: 132px; bottom: 4px; margin: 0; width: fit-content; background: #fff; border-radius: 14px; padding: 6px 10px; font-weight: 800; font-size: 13.5px; line-height: 1.2; color: var(--ink); box-shadow: var(--shadow); } .sl-say small { display: block; font-weight: 600; font-size: 11px; color: var(--muted); } .sl-say[hidden] { display: none; }
@media (max-width: 350px) { .sl-b { width: 48px; height: 48px; } .sl-bar { gap: 7px; } .sl-say { left: 56px; right: 110px; font-size: 12.5px; } .sl-say small { display: none; } }
`;

const ICE = `url(${FLOOR}) center / 220px`;
const CARDS = `
/* on its card: a swipe to the right, up to the rock; a swipe up, over the carrot */
.d-slide { background: ${ICE}; } .d-slide .sd-rock > *, .d-slide .sd-goal > * { display: block; width: 100%; height: auto; font-size: 34px; }
.d-slide .sd-rim { inset: 0; border: 7px solid #F7FCFF; border-radius: 18px; box-shadow: inset 0 0 0 1.5px #8CBCDA; }
.d-slide .sd-rock { left: 186px; bottom: 9px; width: 42px; animation-name: sdRock; } .d-slide .sd-goal { left: 141px; top: 6px; width: 42px; animation-name: sdGoal; }
.sk { display: block; background: url(${SKATE}) 0 0 / 300% 200%; } .sk.p2 { background-position: 100% 0; } .sk.p3 { background-position: 0 100%; } .sk.p5 { background-position: 100% 100%; }
.d-slide .sd-me { left: 6px; bottom: -2px; width: 66px; height: 66px; z-index: 2; animation-name: sdMe; animation-timing-function: cubic-bezier(.45, 0, .85, .75); } .d-slide .gd-hand { left: 26px; bottom: -6px; animation-name: sdHand; }
@keyframes sdMe { 0%, 13% { left: 6px; bottom: -2px; opacity: 1; } 32% { left: 133px; bottom: -2px; scale: 1; } 34% { left: 136px; scale: .8 1.1; } 38%, 51% { left: 129px; bottom: -2px; scale: 1; } 62%, 92% { left: 129px; bottom: 44px; opacity: 1; } 68% { bottom: 53px; } 74% { bottom: 44px; } 96%, 100% { left: 129px; bottom: 44px; opacity: 0; } }
.sd-me .sk { position: absolute; inset: 0; opacity: 0; } .sd-me .p3 { animation: sdSit 3.6s infinite; } .sd-me .p0 { animation: sdSide 3.6s infinite; } .sd-me .p2 { animation: sdUp 3.6s infinite; } .sd-me .p5 { animation: sdCheer 3.6s infinite; }
@keyframes sdSit { 0%, 13% { opacity: 1; } 13.1%, 34% { opacity: 0; } 34.1%, 51% { opacity: 1; } 51.1%, 100% { opacity: 0; } } @keyframes sdSide { 0%, 13% { opacity: 0; } 13.1%, 34% { opacity: 1; } 34.1%, 100% { opacity: 0; } }
@keyframes sdUp { 0%, 51% { opacity: 0; } 51.1%, 62% { opacity: 1; } 62.1%, 100% { opacity: 0; } } @keyframes sdCheer { 0%, 62% { opacity: 0; } 62.1%, 100% { opacity: 1; } }
@keyframes sdRock { 0%, 32% { translate: 0; } 34% { translate: 4px 0; } 37%, 100% { translate: 0; } }
@keyframes sdGoal { 0%, 57% { scale: 1; opacity: 1; } 62% { scale: 1.35; opacity: 1; } 68%, 100% { scale: .3; opacity: 0; } }
@keyframes sdHand { 0%, 6% { left: 34px; bottom: -4px; opacity: 1; } 18%, 24% { left: 112px; bottom: -4px; opacity: 1; } 30% { left: 112px; opacity: 0; } 36% { left: 160px; bottom: -14px; opacity: 0; } 42% { left: 160px; bottom: -14px; opacity: 1; } 54%, 60% { left: 160px; bottom: 38px; opacity: 1; } 68%, 100% { left: 160px; bottom: 38px; opacity: 0; } }
.game-item.gb-slide { background: ${ICE}; } .gb-ice { inset: 0; border: 9px solid #F7FCFF; border-bottom-width: 26px; border-radius: 22px; box-shadow: inset 0 0 0 2px #8CBCDA; }
.gb-slide .gb-ib { width: 36px; height: 36px; left: 14px; top: 13px; } .gb-slide .gb-ir { width: 44px; height: 44px; right: 13px; top: 48px; } .gb-slide .gb-ig { width: 40px; height: 40px; left: 60px; top: 10px; }
.gb-slide .sk { width: 84px; height: 84px; bottom: 19px; animation: gbSlide 2.8s cubic-bezier(.5, 0, .8, .8) infinite; }
.gb-streak { left: 14px; bottom: 42px; width: 44%; height: 9px; border-radius: 6px; background: linear-gradient(90deg, #fff0, #fff); animation: gbStreak 2.8s cubic-bezier(.5, 0, .8, .8) infinite; transform-origin: 0 50%; }
@keyframes gbSlide { 0%, 12% { left: 0; opacity: 1; } 44% { left: calc(100% - 128px); scale: 1; } 47% { left: calc(100% - 123px); scale: .84 1.08; } 52%, 84% { left: calc(100% - 130px); scale: 1; opacity: 1; } 91% { left: calc(100% - 130px); opacity: 0; } 92% { left: 0; opacity: 0; } 100% { left: 0; opacity: 1; } }
@keyframes gbStreak { 0%, 20% { scale: 0 1; opacity: 0; } 30%, 44% { scale: 1 1; opacity: .9; } 60%, 100% { scale: 1 1; opacity: 0; } }
`;

export const SLIDE = {
  id: 'slide', emoji: '🧊', place: (n) => ['gPond', n + 1], energy: 2, great: 24, target: { easy: 300, normal: 320, hard: 340 }, heart: { easy: 255, normal: 270, hard: 290 },
  needs: [...Object.values(LOOK), SKATE, FLOOR, '🥕', '💡', '✨'],
  demo: () => `<span class="sd-rim"></span><span class="sd-rock">${tag(LOOK.R)}</span><span class="sd-goal">${tag(LOOK.G)}</span><span class="sd-me"><i class="sk p3"></i><i class="sk p0"></i><i class="sk p2"></i><i class="sk p5"></i></span><span class="gd-hand">👆</span>`,
  card: () => `<i class="gb-ice"></i>${tag(LOOK.B, 'gb-ib')}${tag(LOOK.R, 'gb-ir')}${tag(LOOK.G, 'gb-ig')}<i class="gb-streak"></i><i class="sk p0"></i>`,
  css: CSS + CARDS, run,
};
