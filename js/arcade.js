// The holiday games' engine: an arcade core (a canvas, a loop that pauses when the app is hidden, touch, emoji sprites,
// sparkles, floating points, a time bar) and the kinds of game built on it: a shooter, a catcher, a whack-a-mole,
// fireworks and a runner. Each lasts one and a half to three minutes, speeds up as it goes, and counts points with combos;
// you can't lose, only score less. The themes in holigames.js give each its pictures, sounds and twists.
//
// A kind is kind(ctx, theme, level) → { stop() → points, cleanup() }; at the end it calls ctx.finish(points).

import { bake, paint, image, sprite as draw, watchAway, countIn } from './gamekit.js';
import { SPRITES } from './sprites.js';

export const LEVEL_IDS = ['easy', 'normal', 'hard'];
// time: seconds; speed: from → to over the game; dense: how much comes; bad: how many hazards; boss: its strength
export const LEVELS = {
  easy: { time: 120, speed: [0.65, 1.2], dense: 0.75, bad: 0.55, boss: 0.7 },
  normal: { time: 150, speed: [0.85, 1.65], dense: 1, bad: 1, boss: 1 },
  hard: { time: 180, speed: [1.05, 2.15], dense: 1.25, bad: 1.35, boss: 1.35 },
};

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
  A.sprite = (e, size) => {
    const k = e + '|' + Math.round(size);
    let c = sprites.get(k);
    if (!c) {
      c = draw(e, size, A.dpr);
      sprites.set(k, c);
    }
    return c;
  };
  A.emoji = (e, x, y, size, { rot = 0, alpha = 1, sx = 1 } = {}) => {
    const c = A.sprite(e, size), s = c.width / A.dpr;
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
  // screen doesn't pull him away); in the tapping games (game.taps) every finger's tap counts. A finished game is deaf.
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
    game.down?.(...pos(e));
  });
  canvas.addEventListener('pointermove', (e) => { if (held.has(e.pointerId)) held.set(e.pointerId, pos(e)); if (running && ((A.down && e.pointerId === finger) || e.pointerType === 'mouse')) game.move?.(...pos(e)); });
  const up = (e) => {
    held.delete(e.pointerId);
    if (e.pointerId !== finger) return;
    const next = [...held.keys()].pop();
    if (next !== undefined && !game.taps) { finger = next; if (running && !paused) game.move?.(...held.get(next)); return; }
    finger = null; A.down = false; if (running) game.up?.(...pos(e));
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
  const frame = (now) => {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.05);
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
    raf = requestAnimationFrame(frame);
  };
  window.addEventListener('resize', resize);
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

// the background: a sky gradient, the theme's far-away things drifting slowly, a ground strip
function backdrop(A, th) {
  const far = Array.from({ length: th.far?.n || 0 }, (_, i) => ({ x: Math.random(), y: Math.random() * 0.7, s: rnd(0.6, 1.2), v: rnd(0.01, 0.03), e: one(th.far.e), ph: i }));
  const stars = Array.from({ length: th.stars || 0 }, () => ({ x: Math.random(), y: Math.random() * 0.6, r: rnd(0.8, 2.2), ph: rnd(0, 6) }));
  const flakes = Array.from({ length: th.snow || 0 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(1, 2.6), v: rnd(0.02, 0.05), ph: rnd(0, 6) })); // (small dots: a snowflake is a thing to shoot)
  let hillX = 0;
  // the ground of a rendered world, when the theme names one (land: 'garden-night')
  const at = th.land && SPRITES[th.land], land = at && ['far', 'ground'].filter((n) => at[n]).map((n) => [image(`img/${th.land}/${n}.webp`), at[n]]);
  return (dt, run = 0) => {
    const { g, W, H } = A;
    const grd = g.createLinearGradient(0, 0, 0, H);
    th.bg.forEach((c, i) => grd.addColorStop(i / (th.bg.length - 1), c));
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    for (const st of stars) { g.globalAlpha = 0.45 + Math.sin(A.t * 2 + st.ph) * 0.4; g.fillStyle = '#fff'; g.beginPath(); g.arc(st.x * W, st.y * H, st.r, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    if (th.moon) { g.fillStyle = '#FFF3C4'; g.beginPath(); g.arc(W * 0.8, H * 0.13, Math.min(W, H) * 0.07, 0, Math.PI * 2); g.fill(); g.fillStyle = '#F2E3A0'; g.beginPath(); g.arc(W * 0.78, H * 0.12, Math.min(W, H) * 0.014, 0, Math.PI * 2); g.fill(); }
    // far hills that roll by slowly (the runner)
    if (th.hills) {
      hillX = (hillX + run * 0.25 * dt) % (W * 1.5);
      th.hills.forEach((c, i) => {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(0, H);
        const base = H * (0.66 + i * 0.07), amp = H * (0.07 - i * 0.015), off = hillX * (1 + i * 0.6);
        for (let x = 0; x < W + 12; x += 12) g.lineTo(x, base - Math.sin((x + off) / (W * 0.32) + i * 2) * amp);
        g.lineTo(W + 12, H);
        g.closePath();
        g.fill();
      });
    }
    for (const f of far) {
      f.x += f.v * dt;
      if (f.x > 1.1) f.x = -0.1;
      A.emoji(f.e, f.x * W, f.y * H + Math.sin(A.t + f.ph) * 6, 26 * f.s, { alpha: th.far.alpha ?? 0.35 });
    }
    for (const f of flakes) { f.y += f.v * dt; if (f.y > 1) f.y = 0; g.globalAlpha = 0.6; g.fillStyle = '#fff'; g.beginPath(); g.arc(((f.x + Math.sin(A.t * 0.5 + f.ph) * 0.03) % 1) * W, f.y * H, f.r, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    if (land) { const k = Math.max(W / 400, H / 700); for (const [im, p] of land) if (im.complete && im.naturalWidth) g.drawImage(im, W / 2 + (p[0] - 200) * k, H - (700 - p[1]) * k, p[2] * k, p[3] * k); } else if (th.ground) { g.fillStyle = th.ground; g.beginPath(); g.moveTo(0, H - 46); g.quadraticCurveTo(W / 2, H - 80, W, H - 46); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill(); }
  };
}

// tests (?debug) can look inside a running game to play it like a child would
export const peek = (get) => { if (typeof window !== 'undefined' && window.game) window.game.arcade = get; };
const svgImage = (svg) => bake(svg);
export const mmss = (s) => { const n = Math.max(0, Math.ceil(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const POWER_ICON = { rapid: '⚡', triple: '✳️', magnet: '🧲', shield: '🛡️', slow: '🐢', double: '✖️2', big: '⬆️', fly: '🎈', star: '🌟' };

// HUD in the game's info pill: points, the combo multiplier, time left and the powers that are on
export function hud(ctx, points, mult, left, powers) {
  const on = Object.entries(powers).filter(([, v]) => v > 0).map(([k]) => POWER_ICON[k] || '').join(' ');
  const html = `⭐ ${points}${mult > 1 ? ` <b class="g-mult">×${mult}</b>` : ''} &nbsp;⏱ ${mmss(left)}${on ? ' &nbsp;' + on : ''}`;
  if (html !== ctx.hudNow) { ctx.hudNow = html; ctx.info(html); }
}
// every 30 seconds a new wave: it says so, and the speed goes up (the speed itself grows smoothly too)
export function waves(A, ctx, onWave) {
  let next = 30, n = 1;
  return () => { if (A.t >= next) { next += 30; n++; A.float(A.W / 2, A.H * 0.3, ctx.tr('gWave', { n }), '#9BF6FF', 34); playSfx(ctx, 'whoosh'); onWave?.(n); } };
}
// combo → multiplier: ×2 from 6 in a row, ×3 from 14, ×4 from 25
export const multOf = (combo) => (combo >= 25 ? 4 : combo >= 14 ? 3 : combo >= 6 ? 2 : 1);
// the row is broken: when there was something to lose, a small ×1 says so. Gives the new combo
export const broken = (A, combo, x, y) => { if (multOf(combo) > 1) A.float(x, y, '×1', '#D5DEEC', 24); return 0; };
// one that got away costs a little of the row (n), not all of it
const slipped = (A, combo, n, x, y) => { const to = Math.max(0, combo - n), m = multOf(to); if (m < multOf(combo)) A.float(x, y, `×${m}`, '#D5DEEC', 24); return to; };
// a hand that slides to and fro: how the games led by a finger are played
export function swipeHand(A, x0, y, span) {
  const { g } = A, x = x0 + Math.sin(A.t * 2.2) * span;
  g.strokeStyle = '#FFFFFFCC'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, (17 + Math.sin(A.t * 7) * 3) * A.k, 0, 7); g.stroke();
  A.emoji('👆', x + 7, y + 17, 42 * A.k);
}
// what a power is, in a word: the picture alone doesn't say
export const powerWord = (A, ctx, kind, x, y) => A.float(x, y - 20, ctx.tr('gp_' + kind), '#9BF6FF', 30);
export const playSfx = (ctx, name, ...a) => { const f = ctx.sfx[name]; if (f) f(...a); };

// ---------- the shooter: Lucky follows her finger and fires up at what comes down while it is held ----------
// Lifted off, he gathers one big shot instead: it flies at the next touch, goes through everything in its way and is
// the only thing that breaks what must be dodged. So there is something to decide all the time: many small shots and a
// bunny who can run, or a big one and a bunny who stands still.
// The round is shorter than it was, so everything is worth more (worth): the old records can still be beaten.
const SHOOT_TIME = { easy: 75, normal: 90, hard: 100 }, WORTH = { easy: 2, normal: 2, hard: 2.5 }, CHARGE = 1.1, BIG = 5;
export function shooter(ctx, th, lvName) {
  const lv = LEVELS[lvName] || LEVELS.normal;
  const game = {};
  const A = core(ctx, game);
  const sky = backdrop(A, th);
  const img = { ok: svgImage(ctx.svgOk), happy: svgImage(ctx.svgHappy), sad: svgImage(ctx.svgSad) };
  const P = { x: 0, tx: 0, size: 90, stun: 0, safe: 0, happy: 0, charge: 0, lift: 0 };
  const pw = { rapid: 0, triple: 0, magnet: 0, shield: 0, slow: 0 };
  const total = SHOOT_TIME[lvName] || SHOOT_TIME.normal, worth = WORTH[lvName] || WORTH.normal;
  let shots = [], foes = [], drops = [], points = 0, combo = 0, fireIn = 0, spawnIn = 1.2, friendIn = rnd(7, 11), powerIn = rnd(10, 16), dropIn = rnd(4, 6), boss = null, bosses = 0;
  let nextBoss = total * 0.3, lastTick = 0, ended = false, held = 0;
  const speed = () => (lv.speed[0] + (lv.speed[1] - lv.speed[0]) * clamp(A.t / total, 0, 1)) * (pw.slow > 0 ? 0.55 : 1);
  // Hard is faster and longer, with more hazards and stronger bosses, but no more crowded than Normal and the things
  // take as many hits as on Normal: one Lucky can shoot only so fast (he fires a little faster on Hard).
  const hard = lvName === 'hard';
  const crowd = (sp) => (hard ? LEVELS.normal.dense * Math.min(sp, LEVELS.normal.speed[1]) : lv.dense * sp);
  const fireGap = hard ? 0.24 : 0.28;
  const glow = (x, y, r, al = 1) => { const { g } = A, q = g.createRadialGradient(x, y, r * 0.15, x, y, r); q.addColorStop(0, `rgba(255, 236, 150, ${0.85 * al})`); q.addColorStop(1, 'rgba(255, 236, 150, 0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  game.resize = () => { P.size = clamp(A.W * 0.26, 84, 124); if (!P.x) P.x = P.tx = A.W / 2; };
  game.down = (x) => { P.tx = x; };
  game.move = (x) => { P.tx = x; };
  const py = () => A.H - P.size * 0.62 - 26;
  const wave = waves(A, ctx, () => { for (let i = 0; i < 5; i++) spawn(i); });
  const add = (pts, x, y) => {
    const m = multOf(combo), got = Math.round(pts * m * worth);
    points += got;
    A.float(x, y, `+${got}`, m > 1 ? '#FFE066' : '#fff', m > 1 ? 24 : 20);
    if (m > multOf(combo - 1)) { A.float(A.W / 2, A.H * 0.4, `×${m}!`, '#FFE066', 40); playSfx(ctx, 'chime'); }
  };
  const lose = (pts, x, y) => { pts = Math.round(pts * worth); points = Math.max(0, points - pts); combo = broken(A, combo, x, y - 34); A.float(x, y, `−${pts}`, '#FF8080', 22); };
  function spawn(slot = -1) {
    const f = pickW(th.targets), size = (f.size || 44) * 1.18 * A.k;
    const hp = f.hp || 1;
    // a group now and then: three in a row
    const n = slot < 0 && Math.random() < 0.22 ? 3 : 1, x0 = slot >= 0 ? (A.W / 6) * (slot + 1) : rnd(size, A.W - size * (n > 1 ? 3 : 1));
    for (let i = 0; i < n; i++) foes.push({ ...f, x: clamp(x0 + i * size * 1.15, size / 2, A.W - size / 2), y: -size - i * 18, size, hp, ph: rnd(0, 6), dir: Math.random() < 0.5 ? -1 : 1, kind: 'target', flash: 0 });
  }
  // what must be dodged: half of the time it comes down right over him
  function danger(x = Math.random() < 0.5 ? P.x + rnd(-24, 24) : rnd(0, A.W), y = -40) {
    const h = pickW(th.hazards), s = (h.size || 38) * 1.15 * A.k;
    foes.push({ ...h, x: clamp(x, s, A.W - s), y, size: s, hp: 1, ph: 0, dir: 1, kind: 'hazard', flash: 0, top: 0 });
  }
  function fire() {
    const angles = pw.triple > 0 ? [-0.22, 0, 0.22] : [0];
    for (const a of angles) shots.push({ x: P.x, y: py() - P.size * 0.45, vx: Math.sin(a) * 620, vy: -Math.cos(a) * 620 });
    if (Math.random() < 0.3) playSfx(ctx, 'tap');
  }
  function bigShot() {
    P.charge = 0; fireIn = fireGap;
    shots.push({ x: P.x, y: py() - P.size * 0.5, vx: 0, vy: -760, big: new Set() });
    A.burst(P.x, py() - P.size * 0.5, ['#FFE27A', '#FFFFFF'], 10, { speed: 150 });
    playSfx(ctx, 'whoosh');
  }
  function power(p, x, y) {
    pw[p.kind] = p.kind === 'shield' ? 1 : 8;
    powerWord(A, ctx, p.kind, x, y);
    A.burst(x, y, ['✨', '⭐'], 10);
    playSfx(ctx, 'sparkle');
  }
  function startBoss() {
    const b = th.boss, size = clamp(A.W * 0.36, 110, 170), hp = Math.round(b.hp * 0.55 * lv.boss * (1 + bosses * 0.35)); // (a shot is a second on its way and he walks: half of them miss)
    boss = { ...b, x: A.W / 2, y: -size, size, hp, max: hp, vx: 70, dropIn: 2, flash: 0, enter: true };
    A.float(A.W / 2, A.H * 0.35, th.bossName ? ctx.tr(th.bossName) : '!!!', '#FFE066', 30);
    playSfx(ctx, 'whoosh');
    playSfx(ctx, 'gong');
  }
  function bossDown() {
    bosses++;
    const m = multOf(combo), got = Math.round(th.boss.pts * m * worth);
    points += got;
    A.float(boss.x, boss.y, `+${got}`, '#FFE066', 36);
    A.burst(boss.x, boss.y, th.boss.burst || ['✨', '⭐', '💥'], 24, { speed: 260, size: 26 });
    for (let i = 0; i < 9; i++) drops.push({ e: one(th.drop.e), pts: th.drop.pts, x: boss.x + rnd(-60, 60), y: boss.y + rnd(-30, 20), vy: rnd(40, 90), size: 36 * A.k });
    A.shake = 0.4;
    playSfx(ctx, 'levelup');
    boss = null;
    nextBoss = A.t + total * 0.3;
  }
  peek(() => ({ kind: 'shooter', A, P: { ...P, y: py() }, foes, drops, boss, points }));
  game.frame = (dt) => {
    const { g, W, H } = A;
    const sp = speed(), left = total - A.t;
    sky(dt);
    for (const k in pw) if (k !== 'shield') pw[k] = Math.max(0, pw[k] - dt);
    // Lucky
    P.x += (clamp(P.tx, P.size * 0.48, W - P.size * 0.48) - P.x) * Math.min(1, dt * 12);
    P.stun -= dt; P.safe -= dt; P.happy -= dt;
    if (P.stun > 0) P.charge = 0;
    else if (!A.down) { P.lift += dt; if (P.charge < 1 && (P.charge += dt / CHARGE) >= 1) { P.charge = 1; playSfx(ctx, 'chime'); } }
    else {
      P.lift = 0; held += dt; fireIn -= dt;
      if (P.charge >= 1) bigShot();
      P.charge = 0;
      if (fireIn <= 0) { fireIn = pw.rapid > 0 ? 0.12 : fireGap; fire(); }
    }
    // what comes down
    if (!boss) { spawnIn -= dt * crowd(sp); if (spawnIn <= 0) { spawn(); spawnIn = rnd(0.4, 0.8); } }
    else { spawnIn -= dt * crowd(sp) * 0.2; if (spawnIn <= 0) { spawn(); spawnIn = rnd(0.8, 1.3); } }
    wave();
    if (!boss && A.t >= nextBoss && left > 12) startBoss();
    dropIn -= dt * lv.bad * (0.7 + sp * 0.3);
    if (th.hazards && dropIn <= 0) { dropIn = rnd(2.6, 4.2); danger(); }
    // a friend goes by, more and more often: hold the fire, or move away
    friendIn -= dt * (0.6 + lv.bad * 0.4);
    if (th.friend && friendIn <= 0) { friendIn = rnd(9, 14); const right = Math.random() < 0.5; foes.push({ e: th.friend.e, kind: 'friend', x: right ? -30 : W + 30, y: H * rnd(0.25, 0.5), size: 50 * A.k, dir: right ? 1 : -1, hp: 1, ph: 0, flash: 0 }); }
    powerIn -= dt;
    if (th.powers && powerIn <= 0) { powerIn = rnd(14, 22); const p = one(th.powers); drops.push({ ...p, power: true, x: rnd(40, W - 40), y: -30, vy: 90, size: 42 * A.k }); }
    // shots
    for (const s of shots) { s.x += s.vx * dt; s.y += s.vy * dt; if (s.big) glow(s.x, s.y, 46 * A.k); A.emoji(th.shot, s.x, s.y, (s.big ? 52 : 22) * A.k, { rot: s.big ? A.t * 6 : 0 }); }
    shots = shots.filter((s) => s.y > A.top + 14 && !s.hit); // not behind the score: what she can't see can't be hit
    // foes move
    for (const f of foes) {
      f.flash -= dt;
      if (f.kind === 'friend') f.x += f.dir * 90 * dt;
      else if (f.move === 'zigzag') { f.x += f.dir * 110 * dt * sp; if (f.x < f.size / 2) f.dir = 1; else if (f.x > W - f.size / 2) f.dir = -1; f.y += (f.v || 60) * dt * sp; }
      else if (f.move === 'drift') { f.x += Math.sin(A.t * 1.6 + f.ph) * 40 * dt; f.y += (f.v || 60) * dt * sp; }
      else if (f.move === 'drop') { f.top = 0; f.y += (f.v || 200) * dt * Math.min(sp, 1.6); }
      else f.y += (f.v || 55) * dt * sp;
      if (f.move === 'drop') { g.strokeStyle = '#FFFFFF88'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(f.x, 0); g.lineTo(f.x, f.y - f.size / 2); g.stroke(); }
      A.emoji(f.e, f.x, f.y, f.size, { alpha: f.flash > 0 ? 0.5 : 1, sx: f.kind === 'friend' ? -f.dir : 1 });
    }
    // shots hit things
    for (const s of shots) {
      for (const f of foes) {
        const wide = s.big ? 12 * A.k : 0;
        if (f.dead || s.big?.has(f) || Math.abs(s.x - f.x) > f.size * 0.45 + wide || Math.abs(s.y - f.y) > f.size * 0.45 + wide) continue;
        if (s.big) s.big.add(f); else s.hit = true;
        if (f.kind === 'friend') { f.dead = true; lose(15, f.x, f.y); A.burst(f.x, f.y, ['💨'], 4); playSfx(ctx, 'bonk'); P.stun = 0.4; break; }
        // a small shot only sparks on what must be dodged
        if (f.kind === 'hazard' && !s.big) { A.burst(s.x, s.y, ['#FFFFFF', '#FFE27A'], 3, { speed: 90, life: 0.35 }); break; }
        f.hp -= s.big ? BIG : 1; f.flash = 0.12;
        if (f.hp > 0) { playSfx(ctx, 'tap'); if (s.big) continue; break; }
        f.dead = true;
        if (f.kind === 'hazard') { add(10, f.x, f.y); A.burst(f.x, f.y, ['💨', '✨'], 7); playSfx(ctx, 'pop'); continue; }
        combo++;
        add(f.pts, f.x, f.y);
        A.burst(f.x, f.y, th.hit || ['✨', '⭐'], 7);
        playSfx(ctx, th.killSfx || 'pop');
        if (th.drop && Math.random() < (f.drops ?? th.drop.chance)) drops.push({ e: one(th.drop.e), pts: th.drop.pts, x: f.x, y: f.y, vy: 70, size: 36 * A.k });
        if (!s.big) break;
      }
      if (boss && !s.hit && Math.abs(s.x - boss.x) < boss.size * 0.42 && Math.abs(s.y - boss.y) < boss.size * 0.42) {
        s.hit = true; boss.hp -= s.big ? BIG : 1; boss.flash = 0.08;
        if (s.big) A.burst(s.x, s.y, ['#FFE27A', '#FFFFFF', '✨'], 12);
        if (boss.hp <= 0) bossDown(); else if (Math.random() < 0.35) playSfx(ctx, 'tap');
      }
    }
    // things reach Lucky or the ground
    const ly = py();
    for (const f of foes) {
      if (f.dead) continue;
      if (f.kind === 'hazard' && Math.abs(f.x - P.x) < P.size * 0.42 && Math.abs(f.y - ly) < P.size * 0.45) {
        f.dead = true;
        if (pw.shield > 0) { pw.shield = 0; A.burst(f.x, f.y, ['🫧', '✨'], 8); playSfx(ctx, 'bubble'); }
        else if (P.safe <= 0) { P.stun = 0.9; P.safe = 2; lose(10, P.x, ly - P.size * 0.6); A.shake = 0.25; playSfx(ctx, 'bonk'); }
      }
      if (f.y > H + 40) { f.dead = true; if (f.kind === 'target') combo = broken(A, combo, clamp(f.x, 30, W - 30), H - 60); }
      if (f.kind === 'friend' && (f.x < -40 || f.x > W + 40)) f.dead = true;
    }
    foes = foes.filter((f) => !f.dead);
    // drops: treats to catch, and powers
    for (const d of drops) {
      if (pw.magnet > 0 && !d.power) { d.x += (P.x - d.x) * Math.min(1, dt * 3); d.y += (ly - d.y) * Math.min(1, dt * 1.5); }
      d.y += (d.vy || 70) * dt * (0.8 + sp * 0.3);
      A.emoji(d.e, d.x, d.y, d.size, { rot: Math.sin(A.t * 4 + d.x) * 0.2 });
      if (Math.abs(d.x - P.x) < P.size * 0.5 && Math.abs(d.y - ly) < P.size * 0.5) {
        d.got = true;
        if (d.power) power(d, d.x, d.y);
        else { add(d.pts, d.x, d.y); P.happy = 0.35; playSfx(ctx, 'catch'); }
      }
    }
    drops = drops.filter((d) => !d.got && d.y < H + 40);
    // the boss
    if (boss) {
      if (boss.enter) { boss.y += 90 * dt; if (boss.y >= Math.max(110, H * 0.2)) boss.enter = false; }
      else { boss.x += boss.vx * dt * sp; if (boss.x < boss.size / 2) boss.vx = Math.abs(boss.vx); else if (boss.x > W - boss.size / 2) boss.vx = -Math.abs(boss.vx); boss.y = Math.max(110, H * 0.2) + Math.sin(A.t * 1.3) * 18; }
      boss.dropIn -= dt;
      if (!boss.enter && boss.dropIn <= 0 && th.hazards) { boss.dropIn = rnd(1.8, 2.8) / lv.bad; danger(boss.x, boss.y + boss.size * 0.4); }
      boss.flash -= dt;
      A.emoji(boss.e, boss.x, boss.y, boss.size, { alpha: boss.flash > 0 ? 0.6 : 1, rot: Math.sin(A.t * 2) * 0.08 });
      if (boss.crown) A.emoji(boss.crown, boss.x, boss.y - boss.size * 0.52, boss.size * 0.36);
      const bw = boss.size * 1.1, k = boss.hp / boss.max;
      g.fillStyle = '#0006'; rrect(g, boss.x - bw / 2, boss.y + boss.size * 0.55, bw, 9, 5); g.fill();
      g.fillStyle = k > 0.5 ? '#7CF27C' : k > 0.25 ? '#FFD23F' : '#FF6B6B'; rrect(g, boss.x - bw / 2, boss.y + boss.size * 0.55, Math.max(6, bw * k), 9, 5); g.fill();
    }
    // Lucky himself (a bubble while the shield is on)
    const face = P.stun > 0 ? img.sad : P.happy > 0 ? img.happy : img.ok;
    if (pw.shield > 0) { g.fillStyle = '#9BF6FF33'; g.strokeStyle = '#9BF6FFAA'; g.lineWidth = 3; g.beginPath(); g.arc(P.x, ly, P.size * 0.62, 0, Math.PI * 2); g.fill(); g.stroke(); }
    if (P.charge > 0.12) glow(P.x, ly, P.size * (0.5 + 0.35 * P.charge), P.charge);
    A.image(face, P.x + (P.stun > 0 ? Math.sin(A.t * 50) * 4 : 0), ly, P.size, P.size * 1.05, { alpha: P.stun > 0 && Math.floor(A.t * 12) % 2 ? 0.5 : 1 });
    // the big shot grows over his head; full, it trembles
    if (P.charge > 0.12) A.emoji(th.shot, P.x + (P.charge >= 1 ? Math.sin(A.t * 40) * 1.5 : 0), ly - P.size * 0.72, (14 + 38 * P.charge) * A.k, { rot: A.t * 3 });
    // a finger shows how: hold and move (until she has done it, and when she hasn't touched the screen for a while)
    if (!A.down && (held < 1.2 || P.lift > 5)) swipeHand(A, P.x, ly + P.size * 0.3, P.size * 0.55);
    // time
    A.timeBar(left, total);
    if (left < 10 && Math.floor(left) !== lastTick) { lastTick = Math.floor(left); playSfx(ctx, 'tick'); }
    hud(ctx, points, multOf(combo), left, pw);
    if (left <= 0 && !ended) { ended = true; ctx.finish(points); }
  };
  A.start();
  return { cleanup: A.cleanup, stop: () => { A.cleanup(); return points; } };
}

// ---------- the catcher: something at the top drops things; Lucky catches the good ones in his basket ----------
// shorter than the other kinds (its waves are much the same), and a little quicker from the start
const CATCH = { easy: { time: 90, speed: [0.8, 1.3] }, normal: { time: 105, speed: [0.95, 1.7] }, hard: { time: 120, speed: [1.1, 2.15] } };
export function catcher(ctx, th, lvName) {
  const lv = { ...(LEVELS[lvName] || LEVELS.normal), ...(CATCH[lvName] || CATCH.normal) };
  const game = {};
  const A = core(ctx, game);
  const sky = backdrop(A, th);
  const img = { ok: svgImage(ctx.svgOk), happy: svgImage(ctx.svgHappy), sad: svgImage(ctx.svgSad) };
  const P = { x: 0, tx: 0, size: 90, stun: 0, happy: 0 };
  const pw = { magnet: 0, double: 0, big: 0, slow: 0 };
  const dropper = { x: 0, dir: 1 };
  let items = [], points = 0, combo = 0, dropIn = 0.6, rushIn = 24, rush = 0, powerIn = rnd(10, 15), lastTick = 0, ended = false;
  const total = lv.time;
  const speed = () => (lv.speed[0] + (lv.speed[1] - lv.speed[0]) * clamp(A.t / total, 0, 1)) * (pw.slow > 0 ? 0.55 : 1);
  game.resize = () => { P.size = clamp(A.W * 0.26, 84, 124); if (!P.x) P.x = P.tx = dropper.x = A.W / 2; };
  game.down = (x) => { P.tx = x; };
  game.move = (x) => { P.tx = x; };
  const py = () => A.H - P.size * 0.6 - 24;
  const wave = waves(A, ctx);
  peek(() => ({ kind: 'catcher', A, P: { ...P, y: py() }, items, points }));
  game.frame = (dt) => {
    const { g, W, H } = A;
    const sp = speed(), left = total - A.t;
    sky(dt);
    // the first ones are half way down already: something to catch at once
    if (!items.length && A.t < 0.1) for (let i = 0; i < 3; i++) items.push({ ...pickW(th.good), x: W * (0.5 + [0.12, -0.16, 0.2][i]), y: H * (0.5 - i * 0.17), vy: 145, size: 46 * A.k, rot: 0 });
    for (const k in pw) pw[k] = Math.max(0, pw[k] - dt);
    // the dropper sails along the top
    dropper.x += dropper.dir * (60 + 40 * sp) * dt;
    if (dropper.x < 40) dropper.dir = 1; else if (dropper.x > W - 40) dropper.dir = -1;
    const dropY = A.top + 55; // it sails under the score and the time bar
    if (th.dropper) A.emoji(th.dropper, dropper.x, dropY + Math.sin(A.t * 2) * 6, 66 * A.k, { sx: th.dropperFlip ? -dropper.dir : 1 });
    wave();
    // a rush now and then: lots at once
    rushIn -= dt;
    if (rushIn <= 0) { rushIn = rnd(24, 32); rush = 4; A.float(W / 2, H * 0.32, th.rushText ? ctx.tr(th.rushText) : '!!!', '#FFE066', 32); playSfx(ctx, 'fanfare'); }
    rush -= dt;
    dropIn -= dt * lv.dense * sp * (rush > 0 ? 2.6 : 1);
    if (dropIn <= 0) {
      dropIn = rnd(0.36, 0.7);
      const bad = th.bad && Math.random() < 0.18 * lv.bad && rush <= 0;
      const it = bad ? one(th.bad) : pickW(th.good);
      // mostly from the dropper, sometimes from anywhere in the sky
      const fromTop = !th.dropper || Math.random() < 0.3;
      items.push({ ...it, bad, x: fromTop ? rnd(30, W - 30) : dropper.x + rnd(-20, 20), y: fromTop ? -30 : dropY + 28, vy: rnd(120, 170), size: (it.size || 40) * 1.15 * A.k, rot: rnd(-1, 1) });
    }
    powerIn -= dt;
    if (th.powers && powerIn <= 0) { powerIn = rnd(14, 22); const p = one(th.powers); items.push({ ...p, power: true, x: rnd(40, W - 40), y: -30, vy: 110, size: 44 * A.k, rot: 0 }); }
    // Lucky
    P.x += (clamp(P.tx, P.size * 0.48, W - P.size * 0.48) - P.x) * Math.min(1, dt * 12);
    P.stun -= dt; P.happy -= dt;
    const ly = py(), reach = P.size * (pw.big > 0 ? 0.85 : 0.5);
    for (const it of items) {
      if (pw.magnet > 0 && !it.bad && !it.power) it.x += (P.x - it.x) * Math.min(1, dt * 2.5);
      it.y += it.vy * dt * sp;
      it.rot += dt;
      A.emoji(it.e, it.x, it.y, it.size, { rot: Math.sin(it.rot * 2) * 0.25 });
      if (P.stun <= 0 && Math.abs(it.x - P.x) < reach && Math.abs(it.y - (ly - P.size * 0.2)) < P.size * 0.35) {
        it.got = true;
        if (it.power) { pw[it.kind] = 8; powerWord(A, ctx, it.kind, it.x, it.y); A.burst(it.x, it.y, ['✨', '⭐'], 10); playSfx(ctx, 'sparkle'); }
        else if (it.bad) { P.stun = 0.7; combo = broken(A, combo, it.x, it.y - 34); points = Math.max(0, points - 10); A.float(it.x, it.y, '−10', '#FF8080', 22); A.shake = 0.2; playSfx(ctx, 'bonk'); }
        else {
          combo++;
          const m = multOf(combo) * (pw.double > 0 ? 2 : 1), got = it.pts * m;
          points += got;
          A.float(it.x, it.y - 10, `+${got}`, m > 1 ? '#FFE066' : '#fff', m > 1 ? 24 : 20);
          if (multOf(combo) > multOf(combo - 1)) { A.float(W / 2, H * 0.4, `×${multOf(combo)}!`, '#FFE066', 40); playSfx(ctx, 'chime'); }
          A.burst(it.x, it.y, th.hit || ['✨'], it.pts >= 15 ? 10 : 4, { speed: 120, size: 16 });
          P.happy = 0.35;
          playSfx(ctx, it.pts >= 15 ? 'sparkle' : 'catch');
        }
      } else if (it.y > H + 30) { it.got = true; if (!it.bad && !it.power) combo = broken(A, combo, clamp(it.x, 30, W - 30), H - 60); }
    }
    items = items.filter((it) => !it.got);
    const face = P.stun > 0 ? img.sad : P.happy > 0 ? img.happy : img.ok;
    A.image(face, P.x + (P.stun > 0 ? Math.sin(A.t * 50) * 4 : 0), ly, P.size, P.size * 1.05);
    A.emoji(th.basket || '🧺', P.x, ly + P.size * (pw.big > 0 ? 0.36 : 0.4), P.size * (pw.big > 0 ? 0.9 : 0.54)); // on his tummy, his mouth stays in view
    A.timeBar(left, total);
    if (left < 10 && Math.floor(left) !== lastTick) { lastTick = Math.floor(left); playSfx(ctx, 'tick'); }
    hud(ctx, points, multOf(combo) * (pw.double > 0 ? 2 : 1), left, pw);
    if (left <= 0 && !ended) { ended = true; ctx.finish(points); }
  };
  A.start();
  return { cleanup: A.cleanup, stop: () => { A.cleanup(); return points; } };
}

// ---------- whack: things pop up from their spots for a moment; tap the right ones, leave the others ----------
export function whacker(ctx, th, lvName) {
  const lv = LEVELS[lvName] || LEVELS.normal;
  const total = Math.round(lv.time * 0.8);
  const game = {};
  const A = core(ctx, game);
  const sky = backdrop(A, th);
  const cols = lvName === 'hard' ? 4 : 3, rows = lvName === 'easy' ? 3 : 4;
  let spots = [], points = 0, combo = 0, popIn = 0.8, lastTick = 0, ended = false;
  const speed = () => lv.speed[0] + (Math.min(1.6, lv.speed[1]) - lv.speed[0]) * clamp(A.t / total, 0, 1); // no faster than one finger can go
  game.taps = true;
  game.resize = () => {
    // they stand on the ground, row behind row: the far ones smaller and closer together
    const top = A.H * 0.62, bottom = A.H * 0.93, old = spots, wide = Math.min(A.W, A.H * 0.7);
    spots = [];
    for (let r = 0; r < rows; r++) {
      const q = r / (rows - 1), k = 0.74 + 0.26 * q, gw = wide / cols * (0.84 + 0.16 * q);
      for (let c = 0; c < cols; c++) spots.push({ x: A.W / 2 + (c - (cols - 1) / 2) * gw + (r % 2 ? 1 : -1) * gw * 0.06, y: top + (bottom - top) * q ** 1.12, size: Math.min(wide / cols * 0.78, (bottom - top) / (rows - 1) * 0.96) * k, up: old[spots.length]?.up || null });
    }
  };
  game.down = (x, y) => {
    const far = (s) => Math.hypot((x - s.x) / s.size, (y - (s.y - s.size * 0.4)) / s.size);
    for (const s of spots.filter((q) => q.up && !q.up.hit && far(q) < 0.85).sort((p, q) => far(p) - far(q))) { // the nearest one
      const u = s.up;
      u.hit = true;
      u.hitAt = u.t;
      if (u.bad) { combo = broken(A, combo, s.x, s.y - s.size * 1.05); points = Math.max(0, points - 15); A.float(s.x, s.y - s.size * 0.6, '−15', '#FF8080', 24); A.shake = 0.2; playSfx(ctx, 'bonk'); }
      else {
        combo++;
        const m = multOf(combo), got = u.pts * m;
        points += got;
        A.float(s.x, s.y - s.size * 0.7, `+${got}`, m > 1 ? '#FFE066' : '#fff', m > 1 ? 26 : 22);
        if (m > multOf(combo - 1)) { A.float(A.W / 2, A.H * 0.12, `×${m}!`, '#FFE066', 40); playSfx(ctx, 'chime'); }
        A.burst(s.x, s.y - s.size * 0.4, th.hit || ['✨', '⭐'], u.pts >= 25 ? 12 : 6);
        playSfx(ctx, u.pts >= 25 ? 'sparkle' : th.hitSfx || 'pop');
      }
      return;
    }
  };
  peek(() => ({ kind: 'whacker', A, spots, points }));
  game.frame = (dt) => {
    const { g } = A, sp = speed(), left = total - A.t;
    sky(dt);
    popIn -= dt * Math.min(1, lv.dense) * sp;
    if (popIn <= 0) {
      popIn = rnd(0.5, 0.95);
      const free = spots.filter((s) => !s.up);
      const n = Math.min(free.length, sp > 1.4 && Math.random() < 0.35 ? 2 : 1);
      for (let i = 0; i < n; i++) {
        const s = free.splice(Math.floor(Math.random() * free.length), 1)[0];
        const bad = th.bad && Math.random() < 0.2 * lv.bad, gold = !bad && Math.random() < 0.08;
        const it = bad ? one(th.bad) : gold ? th.gold : pickW(th.good);
        s.up = { ...it, bad, t: 0, life: rnd(1.3, 1.7) / sp, hit: false };
      }
    }
    for (const s of spots) {
      const u = s.up;
      g.fillStyle = '#10182440'; g.beginPath(); g.ellipse(s.x, s.y + s.size * 0.47, s.size * 0.5, s.size * 0.12, 0, 0, 7); g.fill();
      A.emoji(th.spot, s.x, s.y, s.size);
      if (!u) continue;
      u.t += dt;
      const k = u.hit ? Math.max(0, 1 - (u.t - u.hitAt) / 0.25) : Math.min(1, u.t / 0.15, (u.life - u.t) / 0.15);
      A.emoji(u.e, s.x, s.y - s.size * 0.42 * clamp(k, 0, 1), s.size * 0.78, { alpha: clamp(k * 1.5, 0, 1) });
      if (u.t >= u.life || (u.hit && k <= 0)) { if (!u.hit && !u.bad) combo = slipped(A, combo, lvName === 'easy' ? 1 : 2, s.x, s.y - s.size * 0.7); s.up = null; }
    }
    A.timeBar(left, total);
    if (left < 10 && Math.floor(left) !== lastTick) { lastTick = Math.floor(left); playSfx(ctx, 'tick'); }
    hud(ctx, points, multOf(combo), left, {});
    if (left <= 0 && !ended) { ended = true; ctx.finish(points); }
  };
  A.start();
  return { cleanup: A.cleanup, stop: () => { A.cleanup(); return points; } };
}

// ---------- fireworks: rockets rise; tap one near the top of its flight for the best burst; bursts set off others ----------
export function fireworks(ctx, th, lvName) {
  const lv = LEVELS[lvName] || LEVELS.normal;
  const game = {};
  const A = core(ctx, game);
  const sky = backdrop(A, th);
  let rockets = [], sparks = [], points = 0, combo = 0, launchIn = 0.6, lastTick = 0, ended = false, farIn = 0.5;
  const wave = waves(A, ctx);
  // the town's roofs along the bottom, and little fireworks far away that go off by themselves
  const roofs = Array.from({ length: 14 }, (_, i) => ({ w: rnd(0.06, 0.11), h: rnd(0.05, 0.13), win: Math.random() < 0.7, i }));
  let far = [];
  const total = lv.time;
  const near = lvName === 'easy' ? [0.3, 0.72] : [0.25, 0.55]; // how near the top is near enough (Easy: a little earlier will do)
  const COLORS = ['#FFD23F', '#FF5FA2', '#6FD3FF', '#9BE15D', '#FF922E', '#B78CFF'];
  const speed = () => lv.speed[0] + (lv.speed[1] - lv.speed[0]) * clamp(A.t / total, 0, 1);
  function boom(r, quality) {
    r.dead = true;
    const c = r.gold ? '#FFE066' : r.color, n = r.gold ? 46 : 30;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, v = rnd(110, 200) * (r.gold ? 1.3 : 1) * A.k; sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: Math.random() < 0.25 ? '#FFFFFF' : c, life: 1.2, max: 1.2 }); }
    A.burst(r.x, r.y, ['✨'], r.gold ? 6 : 3, { speed: 90, size: 18 });
    combo++;
    const m = multOf(combo), base = quality === 'perfect' ? 12 : quality === 'good' ? 7 : 3, got = base * m * (r.gold ? 2 : 1);
    points += got;
    A.float(r.x, r.y - 30, quality === 'perfect' ? ctx.tr('gPerfect') : `+${got}`, quality === 'perfect' ? '#FFE066' : '#fff', quality === 'perfect' ? 28 : 22);
    if (quality === 'perfect') A.float(r.x, r.y - 2, `+${got}`, '#fff', 20);
    if (m > multOf(combo - 1)) { A.float(A.W / 2, A.H * 0.15, `×${m}!`, '#FFE066', 40); playSfx(ctx, 'chime'); }
    playSfx(ctx, 'sparkle');
    // a big burst sets off the rockets right next to it
    for (const o of rockets) if (!o.dead && Math.hypot(o.x - r.x, o.y - r.y) < (r.gold ? 140 : 90)) setTimeout(() => { if (!o.dead && !ended) boom(o, 'good'); }, 120);
  }
  game.taps = true;
  game.down = (x, y) => {
    let best = null, bd = 70;
    for (const r of rockets) { if (r.dead) continue; const d = Math.hypot(r.x - x, r.y - y); if (d < bd) { bd = d; best = r; } }
    if (!best) return;
    // the slower it goes, the closer to the top: that's the best moment
    const k = Math.abs(best.vy) / best.v0;
    boom(best, k < near[0] ? 'perfect' : k < near[1] ? 'good' : 'early');
  };
  peek(() => ({ kind: 'fireworks', A, rockets, points }));
  game.frame = (dt) => {
    const { g, W, H } = A;
    const sp = speed(), left = total - A.t;
    sky(dt);
    farIn -= dt;
    if (farIn <= 0) { farIn = rnd(0.6, 1.4); far.push({ x: rnd(0.1, 0.9) * W, y: rnd(0.12, 0.45) * H, c: one(COLORS), t: 0 }); }
    for (const f of far) {
      f.t += dt;
      const r = f.t * 60 * A.k;
      g.globalAlpha = Math.max(0, 0.5 - f.t * 0.45);
      g.strokeStyle = f.c; g.lineWidth = 2;
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.beginPath(); g.moveTo(f.x + Math.cos(a) * r * 0.5, f.y + Math.sin(a) * r * 0.5); g.lineTo(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r); g.stroke(); }
      g.globalAlpha = 1;
    }
    far = far.filter((f) => f.t < 1.1);
    let rx = 0;
    g.fillStyle = '#120F33';
    for (const r of roofs) { const w = r.w * W, h = r.h * H; g.fillRect(rx, H - h, w + 1, h); if (r.win) { g.fillStyle = '#FFE08A'; g.fillRect(rx + w * 0.3, H - h * 0.7, w * 0.18, h * 0.16); g.fillRect(rx + w * 0.6, H - h * 0.45, w * 0.18, h * 0.16); g.fillStyle = '#120F33'; } rx += w; if (rx > W) break; }
    launchIn -= dt * lv.dense * sp;
    wave();
    if (launchIn <= 0) {
      launchIn = rnd(0.5, 1);
      // a salvo now and then: two or three together
      const n = Math.random() < 0.3 + (sp - 1) * 0.3 ? (Math.random() < 0.4 ? 3 : 2) : 1;
      for (let i = 0; i < n; i++) {
        const v0 = rnd(H * 0.85, H * 1.15);
        rockets.push({ x: rnd(40, W - 40), y: H + 10, vy: -v0, v0, color: one(COLORS), gold: Math.random() < 0.08, dead: false, trail: [] });
      }
    }
    const grav = H * 0.75;
    for (const r of rockets) {
      if (r.dead) continue;
      r.vy += grav * dt * (0.7 + sp * 0.3);
      r.y += r.vy * dt * (0.7 + sp * 0.3);
      r.trail.push([r.x + rnd(-1, 1), r.y]);
      if (r.trail.length > 10) r.trail.shift();
      r.trail.forEach(([x, y], i) => { g.globalAlpha = i / 12; g.fillStyle = r.gold ? '#FFE066' : '#FFE9A8'; g.beginPath(); g.arc(x, y + 12, 3.4 * A.k, 0, Math.PI * 2); g.fill(); });
      g.globalAlpha = 1;
      A.emoji(r.gold ? '🌟' : '🚀', r.x, r.y, (r.gold ? 42 : 36) * A.k, r.gold ? {} : { rot: -0.785 }); // (the drawn rocket points up to the right)
      // falling back without a tap: it fizzles
      if (r.vy > 0 && r.vy > r.v0 * 0.35) { r.dead = true; combo = broken(A, combo, r.x, r.y - 26); A.burst(r.x, r.y, ['💨'], 3, { speed: 40, size: 16 }); }
    }
    rockets = rockets.filter((r) => !r.dead);
    for (const s of sparks) {
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 90 * dt; s.vx *= 0.985;
      g.globalAlpha = clamp(s.life / s.max, 0, 1); g.fillStyle = s.c; g.beginPath(); g.arc(s.x, s.y, 3.4 * A.k, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    sparks = sparks.filter((s) => s.life > 0);
    A.timeBar(left, total);
    if (left < 10 && Math.floor(left) !== lastTick) { lastTick = Math.floor(left); playSfx(ctx, 'tick'); }
    hud(ctx, points, multOf(combo), left, {});
    if (left <= 0 && !ended) { ended = true; ctx.finish(points); }
  };
  A.start();
  return { cleanup: A.cleanup, stop: () => { ended = true; A.cleanup(); return points; } };
}

// ---------- the runner: the world runs by; tap to hop over what's in the way (tap again in the air to hop higher) ----------
// Tapping all the time is no way through: after a high double hop he needs a moment to catch his breath, bees fly where
// a double hop goes, and a hop just in time over something gives points of its own.
export function runner(ctx, th, lvName) {
  const lv = LEVELS[lvName] || LEVELS.normal;
  const game = {};
  const A = core(ctx, game);
  const sky = backdrop(A, { ...th, ground: null });
  const wave = waves(A, ctx);
  const img = { ok: svgImage(ctx.svgOk), happy: svgImage(ctx.svgHappy), sad: svgImage(ctx.svgSad) };
  const P = { x: 0, y: 0, vy: 0, size: 80, jumps: 0, stun: 0, happy: 0, rest: 0, want: -9, safe: 0 };
  const pw = { fly: 0, star: 0, magnet: 0 };
  let things = [], points = 0, combo = 0, dist = 0, nextObs = 1.6, nextItem = 0.8, powerIn = rnd(14, 20), lastTick = 0, ended = false;
  const total = lv.time;
  const speed = () => lv.speed[0] + (lv.speed[1] - lv.speed[0]) * clamp(A.t / total, 0, 1);
  const groundY = () => A.H - Math.max(110, A.H * 0.2);
  game.resize = () => { P.size = clamp(A.W * 0.25, 84, 120); P.x = A.W * 0.24; if (!P.y) P.y = groundY(); };
  game.taps = true;
  game.down = () => {
    if (pw.fly > 0) { P.vy = -A.H * 0.55; return; }
    if (P.jumps >= 2 || P.rest > 0) { P.want = A.t; return; } // a tap a little too early is kept for the landing
    P.vy = -A.H * (P.jumps ? 0.95 : 1.15);
    if (!P.jumps) { const o = things.find((t) => t.kind === 'obs' && !t.done && !t.air && t.x > P.x); if (o && o.x - P.x < P.size * 1.7) o.neat = true; }
    P.jumps++;
    playSfx(ctx, 'boing');
  };
  peek(() => ({ kind: 'runner', A, P, things, points }));
  game.frame = (dt) => {
    const { g, W, H } = A;
    const sp = speed(), left = total - A.t, run = W * (0.34 + 0.19 * sp); // (never so slow that a hop is over before the rock has passed)
    sky(dt, run);
    wave();
    for (const k in pw) pw[k] = Math.max(0, pw[k] - dt);
    // the ground, scrolling
    dist += run * dt;
    const gy = groundY();
    const top = gy + P.size * 0.45;
    g.fillStyle = th.ground || '#7CCB5C';
    g.fillRect(0, top, W, H - top);
    g.fillStyle = th.ground2 || '#6AB84E';
    for (let x = -(dist % 46); x < W + 46; x += 46) { g.beginPath(); g.moveTo(x, top); g.lineTo(x + 8, top - 9); g.lineTo(x + 16, top); g.fill(); }
    g.fillStyle = th.path || '#E9D7A8';
    g.fillRect(0, top + 26, W, 14);
    g.fillStyle = '#0000000d';
    for (let x = -((dist * 1.0) % 70); x < W; x += 70) g.fillRect(x, top + 30, 26, 5);
    // things come in from the right
    nextObs -= dt * sp * lv.dense;
    if (nextObs <= 0) {
      nextObs = Math.max(rnd(1.15, 2) / Math.min(1.3, 0.8 + lv.bad * 0.25), 1.05 * sp * lv.dense); // a second apart at least: a hop takes three quarters of one
      const o = pickW(th.obstacles), os = (o.size || 40) * 1.25 * A.k;
      things.push({ ...o, kind: 'obs', x: W + 40, y: top - os * 0.42 - (o.air ? H * 0.2 : 0), size: os });
      // a bee high up, over what a single hop clears: a double hop would meet it
      const bee = th.obstacles.find((q) => q.air);
      if (bee && !o.air && Math.random() < 0.3 + lv.bad * 0.15) things.push({ ...bee, kind: 'obs', x: W + 40 + rnd(-20, 60), y: gy - H * rnd(0.33, 0.4), size: (bee.size || 32) * 1.25 * A.k });
    }
    nextItem -= dt * sp;
    if (nextItem <= 0) {
      nextItem = rnd(0.45, 0.85);
      const it = pickW(th.items), high = Math.random() < 0.45, is = (it.size || 34) * 1.2 * A.k;
      // coins in a little arc now and then
      const n = Math.random() < 0.25 ? 4 : 1;
      for (let i = 0; i < n; i++) things.push({ ...it, kind: 'item', x: W + 40 + i * is * 1.2, y: gy - (high ? rnd(H * 0.18, H * 0.3) : rnd(10, 40)) - (n > 1 ? Math.sin((i / (n - 1)) * Math.PI) * 50 : 0), size: is });
    }
    powerIn -= dt;
    if (th.powers && powerIn <= 0) { powerIn = rnd(16, 24); const p = one(th.powers); things.push({ ...p, kind: 'power', x: W + 40, y: gy - H * 0.2, size: 46 * A.k }); }
    // Lucky hops
    P.stun -= dt; P.happy -= dt;
    if (P.rest > 0 && (P.rest -= dt) <= 0 && A.t - P.want < 0.16) game.down();
    P.vy += H * (pw.fly > 0 ? 1.4 : 3.1) * dt;
    P.y += P.vy * dt;
    const ceil = 80 + P.size * (pw.fly > 0 ? 1.3 : 0.6); // below the score and the time bar, balloons and all
    if (P.y < ceil) { P.y = ceil; P.vy = Math.max(0, P.vy); }
    if (P.y >= gy) {
      if (P.jumps && pw.fly <= 0) { P.rest = P.jumps > 1 ? 0.42 : 0.05; if (P.jumps > 1) A.burst(P.x, top - 6, ['#FFFFFF', '#EDE3D2'], 6, { speed: 80, life: 0.45, gravity: 60 }); }
      P.y = gy; P.vy = 0; P.jumps = 0;
    }
    if (pw.fly > 0) { P.y = Math.min(P.y, gy); P.rest = 0; P.safe = 0.6; } else if (P.y >= gy) P.safe -= dt; // the balloons carry him over everything, and he comes down safely
    for (const t of things) {
      t.x -= run * dt;
      if (pw.magnet > 0 && t.kind === 'item') { t.x += (P.x - t.x) * Math.min(1, dt * 2); t.y += (P.y - P.size * 0.3 - t.y) * Math.min(1, dt * 2); }
      A.emoji(t.e, t.x, t.y + (t.kind !== 'obs' ? Math.sin(A.t * 4 + t.x * 0.02) * 4 : 0), t.size);
      const near = Math.abs(t.x - P.x) < (t.size + P.size) * (t.kind === 'obs' ? 0.27 : 0.34) && Math.abs(t.y - (P.y - P.size * 0.15)) < (t.size + P.size) * 0.36;
      if (t.neat && !t.done && t.x < P.x - P.size * 0.5) { t.neat = false; combo++; const got = 10 * multOf(combo); points += got; A.float(P.x, P.y - P.size * 0.8, `+${got}`, '#9BF6FF', 24); playSfx(ctx, 'chime'); }
      if (!near || t.done || (t.kind === 'obs' && P.safe > 0)) continue;
      t.done = true;
      if (t.kind === 'obs') {
        if (pw.star > 0) { A.burst(t.x, t.y, ['💥', '✨'], 8); points += 5; playSfx(ctx, 'pop'); continue; }
        P.stun = 0.8; combo = broken(A, combo, P.x, P.y - P.size - 34); points = Math.max(0, points - 10); A.float(P.x, P.y - P.size, '−10', '#FF8080', 22); A.shake = 0.2; playSfx(ctx, 'bonk');
      } else if (t.kind === 'power') { pw[t.power] = t.power === 'star' ? 5 : 6; powerWord(A, ctx, t.power, t.x, t.y); A.burst(t.x, t.y, ['✨', '⭐'], 10); playSfx(ctx, 'sparkle'); }
      else {
        combo++;
        const m = multOf(combo), got = t.pts * m;
        points += got;
        A.float(t.x, t.y - 16, `+${got}`, m > 1 ? '#FFE066' : '#fff', m > 1 ? 24 : 20);
        if (m > multOf(combo - 1)) { A.float(W / 2, H * 0.3, `×${m}!`, '#FFE066', 40); playSfx(ctx, 'chime'); }
        A.burst(t.x, t.y, th.hit || ['✨'], t.pts >= 15 ? 10 : 4, { speed: 120, size: 16 });
        P.happy = 0.35;
        playSfx(ctx, t.pts >= 15 ? 'sparkle' : 'catch');
      }
    }
    things = things.filter((t) => t.x > -60 && !(t.done && t.kind !== 'obs'));
    const face = P.stun > 0 ? img.sad : P.happy > 0 ? img.happy : img.ok;
    if (pw.star > 0) { g.fillStyle = `hsla(${(A.t * 300) % 360}, 90%, 70%, .35)`; g.beginPath(); g.arc(P.x, P.y - P.size * 0.1, P.size * 0.6, 0, Math.PI * 2); g.fill(); }
    if (pw.fly > 0) { A.emoji('🎈', P.x - P.size * 0.25, P.y - P.size * 0.95, P.size * 0.45, { rot: Math.sin(A.t * 3) * 0.15 }); A.emoji('🎈', P.x + P.size * 0.2, P.y - P.size * 1.05, P.size * 0.42, { rot: Math.sin(A.t * 3 + 1) * 0.15 }); }
    const puff = P.rest > 0.06 ? 0.08 : 0; // out of breath: lower and wider
    A.image(face, P.x, P.y - P.size * (0.1 - puff * 0.5), P.size * (1 + puff), P.size * 1.05 * (1 - puff), { rot: P.vy < 0 ? -0.12 : P.y < gy ? 0.08 : Math.sin(A.t * 16) * 0.05, alpha: P.stun > 0 && Math.floor(A.t * 12) % 2 ? 0.5 : 1 });
    A.timeBar(left, total);
    if (left < 10 && Math.floor(left) !== lastTick) { lastTick = Math.floor(left); playSfx(ctx, 'tick'); }
    hud(ctx, points, multOf(combo), left, pw);
    if (left <= 0 && !ended) { ended = true; ctx.finish(points); }
  };
  A.start();
  return { cleanup: A.cleanup, stop: () => { A.cleanup(); return points; } };
}
