// The canvas games' core: a loop that pauses when the app is hidden, touch, pictures, sparkles, floating points, a hand
// that shows how; and what they count with (combos, the pill with points and time). You can't lose, only score less.
//
// A game makes a `game` object with frame(dt), down/move/up(x, y) and calls core(ctx, game); see js/run.js for a whole one.

import { paint, sprite as draw, watchAway, countIn } from './gamekit.js';

export const LEVEL_IDS = ['easy', 'normal', 'hard'];

export const rnd = (a, b) => a + Math.random() * (b - a);
export const pickW = (list) => { let r = Math.random() * list.reduce((s, x) => s + (x.w ?? 1), 0); return list.find((x) => (r -= x.w ?? 1) < 0) || list[0]; };
export const one = (x) => (Array.isArray(x) ? x[Math.floor(Math.random() * x.length)] : x);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
// a rounded rectangle path (ctx.roundRect is missing in Safari before 16)
export function rrect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// ---------- the core ----------
export function core(ctx, game) {
  const { stage } = ctx;
  stage.innerHTML = '<canvas class="arcade"></canvas>';
  const canvas = stage.querySelector('canvas'), g = canvas.getContext('2d');
  const A = { W: 0, H: 0, dpr: 1, t: 0, g, parts: [], texts: [], shake: 0, k: 1, turbo: 1, top: 57, touched: false }; // touched: she has put a finger down (the hint hand goes)
  const sprites = new Map();
  let stale = false; // the size has changed: the picture has to be drawn again, even in a pause
  const resize = () => {
    A.dpr = Math.min(window.devicePixelRatio || 1, 2);
    A.W = stage.clientWidth; A.H = stage.clientHeight;
    canvas.width = Math.round(A.W * A.dpr); canvas.height = Math.round(A.H * A.dpr);
    canvas.style.width = A.W + 'px'; canvas.style.height = A.H + 'px';
    g.setTransform(A.dpr, 0, 0, A.dpr, 0, 0);
    A.k = clamp(Math.min(A.W / 390, A.H / 700), 0.8, 1.35); // sizes follow the screen
    const x = stage.parentNode?.querySelector('.g-exit'); // the buttons along the top end here (lower on a phone with a notch)
    if (x) A.top = Math.max(57, x.getBoundingClientRect().bottom - stage.getBoundingClientRect().top);
    stale = true;
    sprites.clear();
    game.resize?.();
  };
  // emoji are drawn once into a small canvas and then copied: much faster than text on every frame
  A.sprite = (e, size, outline = false) => {
    const k = e + '|' + Math.round(size) + (outline ? 'o' : '');
    let c = sprites.get(k);
    if (!c) {
      c = draw(e, size, A.dpr, outline);
      sprites.set(k, c);
    }
    return c;
  };
  A.emoji = (e, x, y, size, { rot = 0, alpha = 1, sx = 1, outline = false } = {}) => {
    const c = A.sprite(e, size, outline), s = c.width / A.dpr;
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    if (rot) g.rotate(rot);
    if (sx !== 1) g.scale(sx, 1);
    g.drawImage(c, -s / 2, -s / 2, s, s);
    g.restore();
  };
  A.image = (img, x, y, w, h, { alpha = 1, rot = 0 } = {}) => {
    if (!img.complete) return;
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    if (rot) g.rotate(rot);
    paint(g, img, -w / 2, -h / 2, w, h);
    g.restore();
  };
  // sparkles: emoji or coloured dots flying out
  A.burst = (x, y, list, n = 8, { speed = 160, size = 18, life = 0.8, gravity = 260 } = {}) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = rnd(0.4, 1) * speed;
      A.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, e: one(list), size: size * rnd(0.7, 1.2), life, max: life, gravity, rot: rnd(-3, 3) });
    }
  };
  // points picked up one after another in one place become one growing number, not a heap of them
  A.float = (x, y, text, color = '#fff', size = 22) => {
    const last = A.texts.filter((t) => t.text[0] === '+').at(-1), n = /^\+(\d+)$/.exec(text), was = n && last && last.life > 0.55 && /^\+(\d+)$/.exec(last.text);
    if (was && Math.hypot(last.x - x, last.y - y) < 90) { A.texts.splice(A.texts.indexOf(last), 1); text = `+${Number(was[1]) + Number(n[1])}`; size = Math.min(34, Math.max(size, last.size) + 1); y = Math.min(y, last.y); }
    const half = text.length * size * 0.31 + 6; // a word at the edge stays on the screen
    A.texts.push({ x: half * 2 > A.W ? A.W / 2 : clamp(x, half, A.W - half), y, text, color, size, life: 0.9 });
  };
  const drawParts = (dt) => {
    for (const p of A.parts) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.rot *= 0.98;
      const al = clamp(p.life / p.max, 0, 1);
      if (p.e.startsWith('#')) { g.globalAlpha = al; g.fillStyle = p.e; g.beginPath(); g.arc(p.x, p.y, p.size / 4, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
      else A.emoji(p.e, p.x, p.y, p.size, { rot: p.rot * (1 - al), alpha: al });
    }
    A.parts = A.parts.filter((p) => p.life > 0);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const t of A.texts) {
      t.life -= dt; t.y -= 50 * dt;
      g.globalAlpha = clamp(t.life / 0.6, 0, 1);
      g.font = `900 ${t.size}px ${FONT}`;
      g.lineWidth = 4; g.strokeStyle = '#0006'; g.strokeText(t.text, t.x, t.y);
      g.fillStyle = t.color; g.fillText(t.text, t.x, t.y);
      g.globalAlpha = 1;
    }
    A.texts = A.texts.filter((t) => t.life > 0);
  };
  // the time left: a bar under the buttons along the top
  A.timeBar = (left, total) => {
    const w = A.W - 32, k = clamp(left / total, 0, 1);
    g.fillStyle = '#FFFFFF55';
    rrect(g, 16, A.top + 9, w, 7, 4); g.fill();
    g.fillStyle = left < 10 ? '#FF5C5C' : '#FFE066';
    rrect(g, 16, A.top + 9, Math.max(8, w * k), 7, 4); g.fill();
  };
  A.shadowText = (text, x, y, size, color = '#fff') => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 ${size}px ${FONT}`;
    g.lineWidth = 5; g.strokeStyle = '#0007'; g.strokeText(text, x, y);
    g.fillStyle = color; g.fillText(text, x, y);
  };
  // touch: where the finger is (x, y), and taps. Lucky follows the first finger only (another thumb resting on the
  // screen doesn't pull him away); in the tapping games (game.taps) every finger counts for itself: down, move and up say
  // which one it is (id), so a thumb that rests isn't taken for the one that taps. A finished game is deaf.
  let raf = 0, last = 0, running = true, paused = false, finger = null;
  const held = new Map(); // every finger on the picture and where it is: when the one he follows goes, the next one leads
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!running) return;
    A.touched = true;
    held.set(e.pointerId, pos(e));
    // in a pause the finger only takes its place: the game goes on under it
    if (paused) { if (finger === null) { finger = e.pointerId; A.down = true; game.move?.(...pos(e)); } return; }
    if (finger === null) { finger = e.pointerId; A.down = true; } else if (!game.taps) return;
    game.down?.(...pos(e), e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => { if (held.has(e.pointerId)) held.set(e.pointerId, pos(e)); if (running && ((game.taps ? held.has(e.pointerId) : A.down && e.pointerId === finger) || e.pointerType === 'mouse')) game.move?.(...pos(e), e.pointerId); });
  const up = (e) => {
    const was = held.delete(e.pointerId), next = [...held.keys()].pop();
    if (game.taps) { if (!was) return; finger = next ?? null; A.down = held.size > 0; if (running) game.up?.(...pos(e), e.pointerId); return; }
    if (e.pointerId !== finger) return;
    if (next !== undefined) { finger = next; if (running && !paused) (game.lead || game.move)?.(...held.get(next)); return; } // (lead: the jump to the other finger is not a stroke)
    finger = null; A.down = false; if (running) game.up?.(...(e.type === 'pointercancel' ? [0, 0] : pos(e))); // (taken away by the phone: not a shot, not a swipe)
  };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  // the loop; it pauses while the app is hidden or the phone is turned sideways, then 3, 2, 1 and it goes on (a game
  // with no hurry in it, game.calm, goes on at once)
  let uncount = null;
  const watch = watchAway((away) => {
    uncount?.(); uncount = null;
    if (!running) return;
    if (away) { paused = true; held.clear(); if (finger !== null) { finger = null; A.down = false; game.up?.(0, 0); } return; }
    const go = () => { uncount = null; paused = false; };
    if (game.calm || A.t < 0.3) go(); else uncount = countIn(stage, ctx.sfx, go);
  });
  let broke = 0;
  const frame = (now) => {
    if (!running) return;
    raf = requestAnimationFrame(frame); // first of all: a mistake in one frame must not stop the game for good
    try { step(now); } catch (e) {
      for (let i = 0; i < 9; i++) g.restore();
      g.setTransform(A.dpr, 0, 0, A.dpr, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      if (broke++ < 3) setTimeout(() => { throw e; }); // it is still seen in the console and by the checks
    }
  };
  const step = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05); // (on a slow phone the first frame's time can lie before the start)
    last = now;
    if (!paused) {
      for (let i = 1; i < A.turbo && running; i++) { A.t += dt; game.frame(dt); } // the checks play faster
      if (!running) return;
      A.t += dt;
      g.save();
      if (A.shake > 0) { A.shake -= dt; g.translate(rnd(-4, 4), rnd(-3, 3)); }
      game.frame(dt);
      drawParts(dt);
      g.restore();
      stale = false;
    } else if (stale && !watch.away) { stale = false; g.save(); game.frame(0); drawParts(0); g.restore(); }
  };
  window.addEventListener('resize', resize);
  // the best she has had here is passed: said once, while she plays (hud)
  ctx.cheer = () => { A.float(A.W / 2, A.H * 0.22, ctx.tr('gNewBest'), '#FFE27A', 32); A.texts.at(-1).life = 1.8; A.burst(A.W / 2, A.H * 0.22, ['#FFE27A', '#FF9EC8', '#9BD7FF', '#FFFFFF'], 22, { speed: 260, life: 1.1 }); playSfx(ctx, 'fanfare'); };
  A.start = () => { resize(); paused = watch.away; last = performance.now(); raf = requestAnimationFrame(frame); };
  A.cleanup = () => {
    running = false;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    watch.stop();
    uncount?.();
  };
  return A;
}

// tests (?debug) can look inside a running game to play it like a child would
export const peek = (get) => { if (typeof window !== 'undefined' && window.game) window.game.arcade = get; };
export const mmss = (s) => { const n = Math.max(0, Math.ceil(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const POWER_ICON = { magnet: '🧲' };

// HUD in the game's info pill: points, the combo multiplier, time left and the powers that are on. Twenty points past her
// best (ctx.best; a bump takes ten back) it is a record: the star becomes a cup for the rest of the game
export function hud(ctx, points, mult, left, powers) {
  if (ctx.best && !ctx.beaten && points >= ctx.best + 20) { ctx.beaten = true; ctx.cheer?.(); }
  const on = Object.entries(powers).filter(([, v]) => v > 0).map(([k]) => POWER_ICON[k] || '').join(' ');
  const html = `${ctx.beaten ? '🏆' : '⭐'} ${points}${mult > 1 ? ` <b class="g-mult">×${mult}</b>` : ''} &nbsp;⏱ ${mmss(left)}${on ? ' &nbsp;' + on : ''}`;
  if (html !== ctx.hudNow) { ctx.hudNow = html; ctx.info(html); }
}
// combo → multiplier (the Big Run and the Moon): ×2 from 10 in a row, ×3 from 25, ×4 from 45, ×5 from 70: something to win
// till the end of a round
export const multOf = (combo) => (combo >= 70 ? 5 : combo >= 45 ? 4 : combo >= 25 ? 3 : combo >= 10 ? 2 : 1);
// the row is broken: when there was something to lose, a small ×1 says so. Gives the new combo
export const broken = (A, combo, x, y) => { if (multOf(combo) > 1) A.float(x, y, '×1', '#D5DEEC', 24); return 0; };
// a hand that slides to and fro: how the games led by a finger are played
export function swipeHand(A, x0, y, span) {
  const { g } = A, x = x0 + Math.sin(A.t * 2.2) * span;
  g.strokeStyle = '#FFFFFFCC'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, (17 + Math.sin(A.t * 7) * 3) * A.k, 0, 7); g.stroke();
  A.emoji('👆', x + 7, y + 17, 42 * A.k);
}
// what a power is, in a word: the picture alone doesn't say
export const powerWord = (A, ctx, kind, x, y) => A.float(x, y - 20, ctx.tr('gp_' + kind), '#9BF6FF', 30);
export const playSfx = (ctx, name, ...a) => { const f = ctx.sfx[name]; if (f) f(...a); };
