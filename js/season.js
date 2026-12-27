// The time of the year in the arcade games: they stay the same games, a few things in them change. One common thing of
// each game gets another look (never its size, place, points or rules), tiny specks are in the air, and on a holiday
// something of its own crosses behind the game once: ghosts, Santa's sleigh, fireworks, an elephant with water.
// Hazards, stars, friends and everything with a rule of its own look the same all year. The Tricky ones don't change.
//
//   skinOf(eventId | null, date) → { id, icon, holiday, item, gem, chop, bub, layers, air, visit, light }
import { SPRITES } from './sprites.js';
import { image } from './gamekit.js';
import { playSfx, clamp, rnd, one } from './arcade.js';

const G = (n, or) => (SPRITES.games?.[n] ? `img/games/${n}.webp` : or), H = (n) => `img/holiday/${n}.webp`;
// what can be chopped: e the picture, c the colours of its juice
const CUT = {
  pumpkin: [G('it-pumpkin', '🎃'), ['#FF9A2E', '#FFC46B']], candy: [G('it-candy', '🍬'), ['#B58CFF', '#FFB347']], ginger: [G('ck-star-choco', '🍪'), ['#7A4526', '#F0B25C']], // (a star: the gingerbread ones are rabbits)
 
  cane: [G('it-cane', '🍭'), ['#FF5C6C', '#FFFFFF']], tangerine: [G('it-tangerine', '🍊'), ['#FF9A2E', '#FFD08A']], cupcake: [G('it-cupcake', '🧁'), ['#FF9EC8', '#FFFFFF']],
  egg: [G('it-egg', '🥚'), ['#8A5230', '#FFD36E']], mango: [G('it-mango', '🥭'), ['#FFB52E', '#FFD98A']], coconut: [G('it-coconut', '🥥'), ['#FFFFFF', '#E8DFD2']], varenyk: [G('it-varenyk', '🥟'), ['#FFF3DC', '#D9304A']],
  mushroom: [G('it-mushroom', '🍄'), ['#FFF3DC', '#FF6B6B']], snowball: [G('it-snowball', '❄️'), ['#FFFFFF', '#BFE4FF']], cherry: [G('it-cherry', '🍒'), ['#E2263B', '#FF8A9A']],
  icecream: [G('it-icecream', '🍦'), ['#FFE9F2', '#FFC9DD']], melon: [G('it-melon', '🍉'), ['#FF5C6C', '#8CE07A']], lemon: [G('it-lemon', '🍋'), ['#FFE14D', '#FFF6B0']],
};
// (what never lands in Lucky's salad: sweets, he doesn't eat them; a dumpling and a snowball aren't salad either)
const SWEET = ['candy', 'ginger', 'cane', 'cupcake', 'egg', 'icecream', 'varenyk', 'snowball'];
const cut = (...ids) => ids.map((id) => ({ e: CUT[id][0], c: CUT[id][1], sweet: SWEET.includes(id) }));

const SKINS = {
  // ---- the holidays
  halloween: { icon: '🎃', item: G('it-candy', '🍬'), gem: G('it-pumpkin', '🎃'), chop: cut('pumpkin', 'candy'), bub: { orange: G('it-pumpkin', '🎃'), violet: G('it-candy', '🍬') }, air: { c: ['#FFB347', '#B58CFF', '#FFE27A'], move: 'rise', n: 10 }, visit: 'ghosts', light: 'dusk' },
  christmas: { icon: '🎄', item: G('it-ginger', '🍪'), gem: G('it-bauble', '🎁'), chop: cut('ginger', 'cane', 'tangerine'), bub: { pink: G('it-bauble', '🎁'), blue: '❄️' }, air: { c: ['#FFFFFF'], move: 'fall', n: 12 }, visit: 'sleigh' },
  newyear: { icon: '🎆', item: G('it-tangerine', '🍊'), gem: G('it-bauble', '🎁'), chop: cut('tangerine', 'cupcake', 'snowball'), bub: { orange: G('it-tangerine', '🍊'), blue: '❄️' }, air: { c: ['#FFE27A', '#FF9EC8', '#9BD7FF'], move: 'fall', n: 12 }, visit: 'fireworks', light: 'night' },
  birthday: { icon: '🎂', item: G('it-cupcake', '🧁'), gem: '🎁', chop: cut('cupcake', 'melon', 'icecream'), bub: { pink: G('it-cupcake', '🧁'), violet: '🎁' }, air: { c: ['#FF9EC8', '#FFE27A', '#9BD7FF', '#B6F0A0'], move: 'fall', n: 12 }, visit: 'balloons' },
  valentine: { icon: '💝', item: '💌', gem: '🌹', chop: cut('cherry', 'cupcake'), bub: { pink: '🌹', violet: '💌' }, air: { c: ['#FFB3CF', '#FFD6E4'], move: 'drift', n: 12 }, visit: 'hearts' },
  patrick: { icon: '☘️', item: '🍀', gem: '🪙', chop: cut('lemon', 'mushroom'), bub: { green: '🍀', yellow: '🪙' }, air: { c: ['#9BE38A', '#FFE27A'], move: 'rise', n: 10 }, visit: 'rainbow' },
  easter: { icon: '🐣', item: G('it-egg', '🥚'), gem: G('it-egg', '🥚'), chop: cut('egg', 'lemon'), bub: { violet: G('it-egg', '🥚'), pink: '🌸' }, air: { c: ['#FFC9DD', '#FFFFFF'], move: 'drift', n: 12 }, visit: 'chicks' },
  songkran: { icon: '💦', item: G('it-mango', '🥭'), gem: G('it-coconut', '🥥'), chop: cut('mango', 'coconut', 'melon'), bub: { orange: G('it-mango', '🥭'), blue: '💧' }, air: { c: ['#9BE1FF', '#FFFFFF'], move: 'rise', n: 10 }, visit: 'elephant' },
  ukraine: { icon: '🌻', item: G('it-sunflower', '🌻'), gem: G('it-sunflower', '🌻'), chop: cut('melon', 'varenyk', 'cherry'), bub: { yellow: G('it-sunflower', '🌻'), pink: G('it-cherry', '🍒') }, air: { c: ['#FFE066', '#FFFFFF'], move: 'drift', n: 10 }, visit: 'bluegold' },
  // ---- and the four times of the year between them
  winter: { icon: '❄️', item: '❄️', chop: cut('ginger', 'tangerine'), bub: { blue: '❄️', orange: G('it-tangerine', '🍊') }, air: { c: ['#FFFFFF'], move: 'fall', n: 10 } },
  spring: { icon: '🌸', item: '🌸', chop: cut('cherry', 'lemon'), bub: { pink: '🌸' }, air: { c: ['#FFC9DD', '#FFFFFF'], move: 'drift', n: 8 } },
  summer: { icon: '☀️', item: G('it-cherry', '🍒'), chop: cut('melon', 'icecream', 'lemon'), bub: { yellow: G('it-lemon', '🍋'), pink: G('it-cherry', '🍒') }, air: { c: ['#FFFFFF', '#FFF6C9'], move: 'drift', n: 6 } },
  autumn: { icon: '🍂', item: G('it-leaf', '🍁'), chop: cut('pumpkin', 'mushroom'), bub: { orange: G('it-leaf', '🍁') }, air: { c: ['#F2A03D', '#D9652B', '#E8C04A'], move: 'drift', n: 9 } },
};
for (const [id, s] of Object.entries(SKINS)) { s.id = id; s.holiday = !!s.visit; s.gem ||= '💎'; s.layers = SPRITES.games?.['lay-' + id] ? ['lay-' + id] : []; }

const TIMES = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
export const skinOf = (event, date = new Date()) => SKINS[event] || SKINS[TIMES[date.getMonth()]];
export const SKIN_IDS = Object.keys(SKINS);

// ---------- a few tiny specks in the air, behind the play ----------
export function air(A, ctx) {
  const a = ctx.skin.air; if (!a) return () => {};
  const list = Array.from({ length: a.n }, () => ({ x: Math.random(), y: Math.random(), r: rnd(1.6, 4), v: rnd(0.02, 0.06), ph: rnd(0, 6), c: one(a.c) }));
  const way = { fall: 1, drift: 0.7, rise: -0.8 }[a.move];
  return (dt) => {
    const { g, W, H: high } = A;
    g.globalAlpha = 0.35;
    for (const p of list) {
      p.y += p.v * way * dt; p.x += (a.move === 'drift' ? 0.025 : 0) * dt;
      if (p.y > 1.02) p.y = -0.02; else if (p.y < -0.02) p.y = 1.02;
      if (p.x > 1.05) p.x = -0.05;
      const x = (p.x + Math.sin(A.t * 0.8 + p.ph) * 0.02) * W;
      g.fillStyle = p.c; g.beginPath();
      if (a.move === 'drift') g.ellipse(x, p.y * high, p.r * 1.3, p.r * 0.7, A.t * 0.7 + p.ph, 0, 7); else g.arc(x, p.y * high, p.r, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  };
}

// ---------- the holiday's surprise: V.show() at one good moment of a game, V.draw(dt) right after the background ----------
const PICS = {
  ghosts: [H('ghost')], sleigh: [H('sleigh')], balloons: ['pink', 'blue', 'yellow', 'violet', 'green'].map((c) => H('balloon_' + c)), hearts: ['pink', 'red', 'rose', 'violet'].map((c) => H('heart_' + c)),
  rainbow: [H('rainbow'), H('pot')], chicks: [H('chick')], elephant: [H('elephant')], bluegold: [H('balloon_blue'), H('balloon_yellow')], fireworks: [],
};
export const visitPics = (skin) => PICS[skin.visit] || [];
export function visitor(A, ctx) {
  const kind = ctx.skin.visit, pics = visitPics(ctx.skin).map((s) => image(s));
  let t = -1, list = [], sparks = [], next = 0;
  const put = (im, x, y, w, rot = 0, al = 1, flip = false) => {
    if (!im?.complete || !im.naturalWidth) return;
    const { g } = A, h = w * im.naturalHeight / im.naturalWidth;
    g.save(); g.globalAlpha = al; g.translate(x, y); if (rot) g.rotate(rot); if (flip) g.scale(-1, 1); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
  };
  const spark = (x, y, n, cs, v, grav = 60, life = 1.1) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = v * rnd(0.35, 1); sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, c: one(cs), l: life, m: life, grav }); } };
  const DRAW = {
    // up from below, waving, each a little later than the last
    ghosts: { secs: 7, start: () => { list = Array.from({ length: 6 }, (_, i) => ({ x: 0.12 + (i * 0.37) % 0.8, d: i * 0.45, s: rnd(46, 84), ph: i })); playSfx(ctx, 'whoosh'); },
      draw: () => { for (const q of list) { const k = (t - q.d) / 4.6; if (k > 0 && k < 1) put(pics[0], (q.x + Math.sin(k * 9 + q.ph) * 0.07) * A.W, A.H * (1.08 - k * 1.2), q.s * A.k, Math.sin(k * 7 + q.ph) * 0.2, Math.min(0.85, Math.sin(k * Math.PI) * 1.6), q.ph % 2 > 0); } } },
    // from right to left, on an arc, with a golden trail
    sleigh: { secs: 6.5, start: () => { playSfx(ctx, 'chime'); }, draw: (dt) => { const k = t / 6, x = A.W * (1.35 - k * 1.7), y = A.H * (0.34 - Math.sin(k * Math.PI) * 0.12); if ((next -= dt) < 0 && k < 1) { next = 0.05; spark(x + 70 * A.k, y + 14, 2, ['#FFE27A', '#FFFFFF'], 26, 40, 1.4); } put(pics[0], x, y, 190 * A.k, Math.cos(k * Math.PI) * -0.12); } },
    fireworks: { secs: 7, start: () => { list = Array.from({ length: 8 }, (_, i) => ({ at: 0.3 + i * 0.68, x: rnd(0.14, 0.86), y: rnd(0.14, 0.42), c: one([['#FFE27A', '#FFB347'], ['#FF9EC8', '#FF5FA2'], ['#9BD7FF', '#FFFFFF'], ['#B6F0A0', '#FFFFFF'], ['#C9B2FF', '#FFFFFF']]) })); },
      draw: () => { for (const q of list) { const k = t - q.at; if (k < 0 || q.done) continue; if (k < 0.55) { const y = A.H * (1 + (q.y - 1) * (1 - (1 - k / 0.55) ** 2)), { g } = A; g.fillStyle = '#FFF3C4'; g.beginPath(); g.arc(q.x * A.W, y, 2.6, 0, 7); g.fill(); } else { q.done = true; spark(q.x * A.W, q.y * A.H, 34, q.c, 170 * A.k, 90, 1.3); playSfx(ctx, 'pop'); } } } },
    balloons: { secs: 8, start: () => { list = Array.from({ length: 10 }, (_, i) => ({ x: 0.08 + (i * 0.29) % 0.86, d: i * 0.28, s: rnd(38, 62), ph: i })); playSfx(ctx, 'sparkle'); },
      draw: () => { for (const q of list) { const k = (t - q.d) / 5; if (k > 0 && k < 1.05) put(pics[q.ph % pics.length], (q.x + Math.sin(k * 5 + q.ph) * 0.03) * A.W, A.H * (1.1 - k * 1.3), q.s * A.k, Math.sin(k * 5 + q.ph) * 0.12, 0.95); } } },
    rainbow: { secs: 7, start: () => { playSfx(ctx, 'magic'); }, draw: () => { const { g, W, H: high } = A, k = clamp(t / 1.8, 0, 1), w = W * 1.05; g.save(); g.beginPath(); g.rect(0, 0, W * k, high); g.clip(); put(pics[0], W / 2, high * 0.36, w, 0, 0.8 * clamp((7 - t) / 1.2, 0, 1)); g.restore(); if (k >= 1) put(pics[1], W * 0.88, high * 0.36 + w * 0.2, 74 * A.k, 0, clamp((7 - t) / 1.2, 0, 1)); } },
    chicks: { secs: 8, start: () => { playSfx(ctx, 'squeak'); }, draw: () => { for (let i = 0; i < 5; i++) { const x = A.W * (1.1 - (t - i * 0.55) * 0.23), hop = Math.abs(Math.sin(t * 7 + i)); put(pics[0], x, A.H - (26 + hop * 16) * A.k, 50 * A.k, Math.sin(t * 7 + i) * 0.1); } } },
    // he looks in from the right and sprays an arc of water
    elephant: { secs: 6, start: () => { next = 0; }, draw: (dt) => { const come = Math.min(1, t / 0.7, (6 - t) / 0.7), w = 170 * A.k, x = A.W + w * 0.5 - come * w * 0.82, y = A.H * 0.5; if (t > 1 && t < 4.6) { if (!next) { next = 1; playSfx(ctx, 'splash'); } for (let i = 0; i < 3; i++) sparks.push({ x: x - w * 0.42, y: y - w * 0.16, vx: -rnd(120, 330) * A.k, vy: -rnd(90, 230) * A.k, c: one(['#9BE1FF', '#D7F4FF', '#5BB8F5']), l: 1.5, m: 1.5, grav: 330 }); } put(pics[0], x, y, w, Math.sin(t * 3) * 0.04); } },
  };
  DRAW.hearts = DRAW.balloons; DRAW.bluegold = DRAW.balloons;
  const me = DRAW[kind];
  let shown = false;
  return {
    show() { if (!me || shown) return false; shown = true; t = 0; me.start(); return true; },
    draw(dt) {
      if (t < 0) return;
      t += dt;
      const { g } = A;
      if (t < me.secs) me.draw(dt);
      for (const p of sparks) { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; p.vx *= 1 - dt * 0.8; g.globalAlpha = clamp(p.l / p.m, 0, 1); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, 2.6 * A.k, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      sparks = sparks.filter((p) => p.l > 0);
      if (t > me.secs + 1.6) { t = -1; sparks = []; }
    },
  };
}
