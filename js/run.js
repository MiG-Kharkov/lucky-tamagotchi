// The Big Run: Lucky races through the worlds she has opened. A tap is a jump (hold it: higher), a second one in the
// air spreads his ears and he glides while the finger is down, a swipe down is a slide. He can run along hay and logs,
// mushrooms throw him up to the stars, a bone calls Tali to run along and pick up what is left behind, and a burrow is
// a short cut into another world. A bump costs a little, nothing ends the run but the clock.
//   run(ctx) → { stop() → points, cleanup() }
import { core, hud, multOf, broken, playSfx, clamp, rnd, pickW, one, peek } from './arcade.js';
import { image } from './gamekit.js';
import { SPRITES } from './sprites.js';
import { air, visitor } from './season.js';
import { lane, lanePics, band, path, runner, shadow as shade, canRun } from './lane.js';

// speed in units a second (a screen is 760 units high); dense: how close things come
const LEVEL = { easy: { secs: 75, speed: [225, 300], dense: 0.8 }, normal: { secs: 90, speed: [265, 370], dense: 1 }, hard: { secs: 105, speed: [305, 445], dense: 1.2 } };
export const RUN_LINES = { go: ['На старт! Внимание! Марш!', 'Ready! Steady! Go!'], tali: ['Тали бежит с нами!', 'Tali is running with us!'], burrow: ['Прыгаем в норку!', 'Into the burrow!'] };
// what stands in the way: how wide and high it is, whether he can land on it, how wide its picture is
const THING = {
  log: { w: 74, h: 36, land: true, pic: 100 }, swissroll: { w: 74, h: 36, land: true, pic: 100 }, snowlog: { w: 74, h: 36, land: true, pic: 100 }, rock: { w: 52, h: 42, pic: 78 }, hay: { w: 80, h: 70, land: true, pic: 98 }, stump: { w: 58, h: 46, land: true, pic: 84 },
  sandcastle: { w: 60, h: 58, pic: 92 }, snowpile: { w: 70, h: 44, land: true, pic: 100 }, gumdrop: { w: 52, h: 48, pic: 74 }, moonrock: { w: 56, h: 46, pic: 84 }, puddle: { w: 96, h: 4, wet: true, pic: 130 },
};
const BY_LAND = { meadow: ['log', 'rock', 'hay', 'stump', 'puddle'], sand: ['sandcastle', 'rock', 'log', 'puddle'], snow: ['snowpile', 'snowpile', 'snowlog'], candy: ['gumdrop', 'gumdrop', 'swissroll'], moon: ['moonrock', 'moonrock', 'moonrock'] };
for (const l in BY_LAND) BY_LAND[l] = BY_LAND[l].map((id) => (SPRITES.run?.[id] ? id : 'log'));
// the common one is the season's (ctx.skin.item): it looks different, it is worth the same
const FOODS = (item) => [{ e: item, common: 1, pts: 5, w: 6 }, { e: '🍓', pts: 10, w: 2 }];
// who flies towards him in each land (two frames: wings up and down), and the emoji till it is rendered
const FLYER = { meadow: '🐝', sand: '🕊️', snow: '🐦', candy: '🧁', moon: '🛸' };
const STAR = { e: '⭐', pts: 15 };

const PICS = [...Object.keys(THING), 'mushroom', 'burrow', 'pad-cloud', 'pad-leaf', 'pad-cookie', 'pad-star', ...Object.keys(FLYER).flatMap((l) => [`fly-${l}-0`, `fly-${l}-1`])].filter((k) => SPRITES.run?.[k]);
// the worlds he can run through, the one where he is now first; how they look in this season
const worldsOf = (ctx) => { const all = (ctx.worlds || []).filter(canRun), first = all.includes(ctx.key) ? ctx.key : all[0] || 'garden'; return [first, ...all.filter((k) => k !== first)]; };
const nowOf = (ctx) => ({ winter: ctx.winter, light: ctx.skin.light || 'day' });
export const runPics = (ctx) => [...['lucky', 'tali', ...PICS].map((n) => `img/run/${n}.webp`), ...lanePics(worldsOf(ctx)[0], nowOf(ctx))];

export function run(ctx) {
  const lv = LEVEL[ctx.level] || LEVEL.normal, game = {}, A = core(ctx, game), FOOD = FOODS(ctx.skin.item), airy = air(A, ctx), V = visitor(A, ctx);
  const pic = Object.fromEntries(PICS.map((n) => [n, image(`img/run/${n}.webp`)]));
  const lucky = image('img/run/lucky.webp'), tali = image('img/run/tali.webp');
  const FRAME = Object.fromEntries(['run0', 'run1', 'run2', 'run3', 'run4', 'run5', 'run6', 'run7', 'jump', 'fall', 'glide', 'slide', 'oops', 'cheer'].map((n, i) => [n, i]));
  const worldEl = ctx.stage.parentNode.querySelector('.game-world');
  // the worlds of this run: where he is now first, then others she has seen
  const [first, ...others] = worldsOf(ctx), route = [first, ...others.sort(() => Math.random() - 0.5)].slice(0, 4);
  const now = nowOf(ctx), scenes = {};
  const scene = (k) => (scenes[k] ||= { ...lane(k, now), sky: ctx.skyOf(k, now) });
  let leg = 0, S = scene(route[0]); if (route[1]) scene(route[1]);
  let u = 1, VW = 390, gy = 0, dist = 0, things = [], made = 420, points = 0, combo = 0, hold = false, startY = 0, startT = 0, ended = false, lastTick = 0, wipe = null, legAt = 0, cheer = 0, boneAt = rnd(16, 24);
  const P = { y: 0, vy: 0, jumps: 0, glide: 0, slide: 0, stun: 0, step: 0, ground: true, wet: 0, trail: [], dust: 0 }, T = { on: 0, x: -200 };
  const total = lv.secs, legLen = total / Math.max(1, route.length);
  const speed = () => (lv.speed[0] + (lv.speed[1] - lv.speed[0]) * clamp(A.t / total, 0, 1)) * (P.stun > 0 ? 0.55 : P.wet > 0 ? 0.75 : 1);
  const G = () => (S.moon ? 1150 : 2050);
  const PX = () => VW * 0.25;
  game.resize = () => { u = A.H / 760; VW = A.W / u; gy = A.H * 0.8; };
  // the sky behind the canvas. The next world's is laid under it, all but unseen, a few seconds before he gets there, so its
  // pictures are ready when the burrow opens
  const skies = {};
  const layIn = (k, on) => { if (!worldEl) return; const d = (skies[k] ||= Object.assign(document.createElement('div'), { className: 'run-sky', innerHTML: scene(k).sky })); d.style.opacity = on ? 1 : 0.004; if (!d.isConnected) worldEl.appendChild(d); };
  function setSky() { if (!worldEl) return; layIn(S.key, true); for (const d of [...worldEl.childNodes]) if (d !== skies[S.key]) d.remove(); }

  // ---- what comes next: little ready-made stretches, so that every one can be run
  const put = (x, o) => things.push({ x, y: 0, ...o });
  const arc = (x, n, h, w, food = pickW(FOOD)) => { for (let i = 0; i < n; i++) put(x + (i / (n - 1) - 0.5) * w, { food, y: h * Math.sin(Math.PI * (0.12 + 0.76 * i / (n - 1))) + 34 }); };
  const block = (x, id = one(BY_LAND[S.land])) => { put(x, { id, ...THING[id] }); return THING[id]; };
  const pad = () => ({ meadow: 'pad-leaf', sand: 'pad-leaf', snow: 'pad-cloud', candy: 'pad-cookie', moon: 'pad-star' }[S.land]);
  const STRETCH = [
    { w: 3, make: (x) => { const b = block(x + 130); arc(x + 130, 5, 118 + b.h * 0.4, 190); return 330; } },
    { w: 2, make: (x) => { block(x + 110); block(x + 400); arc(x + 110, 3, 120, 110); arc(x + 400, 3, 120, 110); return 560; } },
    { w: 1.6, make: (x) => { for (let i = 0; i < 5; i++) put(x + 60 + i * 42, { food: pickW(FOOD), y: 26 }); return 330; } },
    { w: 1.6, make: (x) => { put(x + 120, { spring: true, w: 74, h: 46 }); for (let i = 0; i < 7; i++) put(x + 175 + i * 46, { food: STAR, y: 190 + Math.sin(i / 6 * Math.PI) * 95 }); return 620; } },
    { w: 1.6, make: (x) => { const h = 92; for (let k = 0; k < 3; k++) { put(x + 170 + k * 170, { pad: pad(), w: 118, h, y: h + k * 26 }); for (let i = 0; i < 3; i++) put(x + 135 + k * 170 + i * 35, { food: k === 2 ? STAR : pickW(FOOD), y: h + k * 26 + 34 }); } block(x + 330); block(x + 520); return 740; } },
    { w: 1.3, from: 0.12, make: (x) => { put(x + 150, { bee: true, y: 64, w: 44, h: 40 }); for (let i = 0; i < 4; i++) put(x + 90 + i * 40, { food: pickW(FOOD), y: 20 }); return 380; } },
    { w: 1.1, from: 0.25, make: (x) => { if (S.land === 'meadow') { block(x + 100, 'log'); block(x + 215, 'hay'); block(x + 345, 'hay'); for (let i = 0; i < 6; i++) put(x + 90 + i * 60, { food: i > 3 ? STAR : pickW(FOOD), y: 108 + (i === 0 ? -20 : 0) }); return 560; } block(x + 110); block(x + 330); arc(x + 220, 5, 130, 300); return 520; } },
  ];
  function build() {
    const last = leg >= route.length - 1, end = (leg + 1) * legLen;
    while (made < dist + VW + 260) {
      if (!last && A.t > end - 1.6 && !things.some((t) => t.burrow)) { put(made + 170, { burrow: true, w: 60, h: 150 }); arc(made + 40, 4, 40, 150); made += 900; return; }
      if (A.t > boneAt && !T.on) { boneAt = 1e9; put(made + 80, { bone: true, y: 96 }); made += 220; continue; }
      const s = pickW(STRETCH.filter((q) => A.t / total >= (q.from || 0)));
      made += s.make(made) + rnd(30, 110) / lv.dense + (speed() - 230) * 0.32;
    }
  }
  // ---- her finger
  const jump = () => {
    if (wipe) return;
    if (P.ground || P.jumps === 0) { P.vy = S.moon ? 640 : 790; P.jumps = 1; P.ground = false; P.slide = 0; playSfx(ctx, 'boing'); puff(4); } else if (P.jumps === 1) { P.jumps = 2; P.vy = Math.max(P.vy, S.moon ? 330 : 430); P.glide = 1.5; playSfx(ctx, 'whoosh'); }
  };
  game.taps = true;
  game.down = (x, y) => { hold = true; startY = y; startT = A.t; jump(); };
  game.move = (x, y) => { if (hold && y - startY > 34) { hold = false; if (P.ground || A.t - startT < 0.12) { P.vy = Math.min(P.vy, 0); } else P.vy = -900; P.glide = 0; P.slide = 0.75; playSfx(ctx, 'whoosh'); } };
  game.up = () => { hold = false; P.glide = 0; };
  const sx = (x) => (x - dist) * u, sy = (y) => gy - y * u;
  const puff = (n) => A.burst(PX() * u - 20 * u, gy - P.y * u, ['#ffffff', '#EDE3D2'], n, { speed: 70, size: 16, life: 0.4, gravity: 60 });
  peek(() => ({ kind: 'run', A, V, P, T, things, points, dist, leg, route, px: PX(), jump, slide: () => { P.slide = 0.75; }, hold: (v) => { hold = v; } }));

  function bump() { P.stun = 0.8; combo = broken(A, combo, PX() * u, sy(P.y + 175)); points = Math.max(0, points - 10); A.float(PX() * u, sy(P.y + 130), '−10', '#FF9C9C', 26); A.shake = 0.22; playSfx(ctx, 'bonk'); }
  function take(t, byTali) {
    t.done = true;
    if (t.bone) { T.on = 11; T.x = -260; playSfx(ctx, 'bark'); ctx.speak?.(RUN_LINES.tali); A.float(sx(t.x), sy(t.y + 40), '🦴', '#fff', 34); return; }
    if (!byTali) combo++;
    const m = byTali ? 1 : multOf(combo), got = t.food.pts * m;
    points += got;
    A.float(sx(t.x), sy(t.y + 26), `+${got}`, m > 1 ? '#FFE27A' : '#fff', m > 1 ? 26 : 21);
    A.burst(sx(t.x), sy(t.y), t.food.pts > 10 ? ['#FFE27A', '#FFFFFF'] : ['#FFB570', '#FFFFFF', '#9BE38A'], t.food.pts > 10 ? 9 : 5, { speed: 130 });
    if (!byTali && m > multOf(combo - 1)) { A.float(A.W / 2, A.H * 0.3, `×${m}!`, '#FFE27A', 44); playSfx(ctx, 'chime'); }
    playSfx(ctx, t.food.pts > 10 ? 'sparkle' : 'catch');
  }

  game.frame = (dt) => {
    const { g, W, H } = A, left = total - A.t, x0 = PX();
    // through the burrow: a dark ring closes on him and opens in the next world
    if (wipe) { wipe.t += dt; if (!wipe.swapped && wipe.t > 0.42) { wipe.swapped = true; leg++; S = scene(route[leg]); if (route[leg + 1]) scene(route[leg + 1]); setSky(); things = [{ x: dist + x0 + 10, y: 0, burrow: true, w: 0, h: 0, done: true }]; made = dist + VW * 0.95; P.y = 0; P.vy = 0; if (leg === 1) V.show(); A.float(W / 2, H * 0.3, ctx.nameOf(S.key), '#FFFFFF', 34); playSfx(ctx, 'magic'); } if (wipe.t > 1) wipe = null; }
    if (route[leg + 1] && !skies[route[leg + 1]] && A.t > (leg + 1) * legLen - 4) layIn(route[leg + 1], false);
    if (route.length === 1 && A.t > total * 0.45) V.show();
    const v = wipe && !wipe.swapped ? 40 : speed();
    dist += v * dt; build();
    P.stun -= dt; P.wet -= dt; P.slide -= dt; cheer -= dt; T.on = Math.max(0, T.on - dt);
    // up and down
    const before = P.y;
    if (P.glide > 0 && hold && P.vy < 0) { P.glide -= dt; P.vy = Math.max(P.vy - G() * dt, S.moon ? -55 : -95); } else P.vy -= G() * (hold && P.vy > 0 ? 0.62 : 1) * dt;
    P.y += P.vy * dt;
    const me = dist + x0; let floor = 0, on = null;
    for (const t of things) {
      if (t.done || Math.abs(t.x - me) > (t.w || 0) / 2 + 24) continue;
      const top = t.pad ? t.y : t.h;
      if ((t.land || t.pad) && before >= top - 14 && top > floor && P.vy <= 0) { floor = top; on = t; }
      if (t.spring && P.vy <= 0 && P.y < t.h + 6) { t.hit = 1; P.vy = S.moon ? 860 : 1130; P.jumps = 1; P.y = t.h + 7; playSfx(ctx, 'boing'); A.burst(sx(t.x), sy(t.h), ['#FF8FA3', '#FFFFFF'], 10); }
    }
    if (P.y <= floor) { if (!P.ground && P.vy < -300) puff(5); P.y = floor; P.vy = 0; P.jumps = 0; P.ground = true; P.glide = 0; } else P.ground = false;
    // what he meets
    const tall = P.slide > 0 ? 40 : 84;
    for (const t of things) {
      if (t.done) continue;
      const dx = t.x - me;
      if (t.food || t.bone) {
        const cy = P.y + tall * 0.5;
        if (Math.abs(dx) < 46 && Math.abs(t.y - cy) < tall * 0.5 + 24) take(t);
        else if (T.on > 0 && t.food && dx < -40) { const bx = dist + T.x - t.x, by = 34 - t.y; t.x += bx * Math.min(1, dt * 9); t.y += by * Math.min(1, dt * 9); if (Math.abs(bx) < 46 && Math.abs(by) < 40) take(t, true); }
      } else if (t.burrow) { if (Math.abs(dx) < 30 && !wipe) { t.done = true; wipe = { t: 0 }; points += 25; playSfx(ctx, 'whoosh'); } } else if (t.wet) { if (P.y < 4 && Math.abs(dx) < t.w / 2 && !t.hit) { t.hit = 1; P.wet = 0.5; playSfx(ctx, 'splash'); A.burst(sx(t.x), sy(8), ['#9BD7FF', '#FFFFFF'], 14, { speed: 190 }); } } else if (t.bee) {
        if (!t.hit && P.stun <= 0 && Math.abs(dx) < 34 && P.y + tall > t.y + 6 && P.y < t.y + t.h - 6) { t.hit = 1; bump(); }
      } else if (t.id && !t.hit && t !== on && P.stun <= 0 && Math.abs(dx) < t.w / 2 + 13 && P.y < t.h - 14) { t.hit = 1; bump(); }
    }
    things = things.filter((t) => t.x > dist - 170 && !(t.done && !t.burrow));

    // ---- the picture: the world far behind slides slowly, the field quicker, the path under him at full speed
    g.clearRect(0, 0, W, H);
    const off = dist * u;
    band(g, S, 'far', W, H, off, 0.1); V.draw(dt); airy(dt); band(g, S, 'ground', W, H, off, 0.32);
    path(g, S, W, H, u, gy, off);
    const draw = (im, x, base, w, lift = 0) => { if (im?.complete && im.naturalWidth) { const h = w * im.naturalHeight / im.naturalWidth; g.drawImage(im, x - w / 2, base - h + lift, w, h); return true; } return false; };
    const shadow = (...a) => shade(g, ...a);
    for (const t of things) {
      const x = sx(t.x); if (x < -260 || x > W + 260) continue;
      if (t.burrow) { if (!draw(pic.burrow, x, gy + 8 * u, 230 * u)) { g.fillStyle = '#5B8E3E'; g.beginPath(); g.ellipse(x, gy, 110 * u, 150 * u, 0, Math.PI, 0); g.fill(); g.fillStyle = '#1D120C'; g.beginPath(); g.ellipse(x, gy, 48 * u, 86 * u, 0, Math.PI, 0); g.fill(); } } else if (t.pad) { const im = pic[t.pad]; if (im.complete && im.naturalWidth) { const w = (t.w + 26) * u, h = w * im.naturalHeight / im.naturalWidth; g.drawImage(im, x - w / 2, sy(t.y) - h * 0.24 + Math.sin(A.t * 2 + t.x) * 2, w, h); } else { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, sy(t.y) + 9 * u, t.w / 2 * u, 12 * u, 0, 0, 7); g.fill(); } } else if (t.spring) { t.hit = Math.max(0, (t.hit || 0) - dt * 3); g.save(); g.translate(x, gy + 6 * u); g.scale(1 + t.hit * 0.15, 1 - t.hit * 0.22); if (!draw(pic.mushroom, 0, 0, 96 * u)) A.emoji('🍄', 0, -30 * u, 70 * u); g.restore(); } else if (t.bee) { const y = sy(t.y + 20 + Math.sin(A.t * 6 + t.x) * 5); shadow(x, gy + 6 * u, 18 * u, 0.15); const f = pic[`fly-${S.land}-${Math.floor(A.t * 9 + t.x) % 2}`]; if (f?.complete && f.naturalWidth) { const w = 60 * u, h = w * f.naturalHeight / f.naturalWidth; g.drawImage(f, x - w / 2, y - h / 2, w, h); } else A.emoji(FLYER[S.land], x, y, 46 * u, { sx: S.land === 'meadow' ? -1 : 1 }); } else if (t.id) { if (!t.wet) shadow(x, gy + 5 * u, t.pic * 0.46 * u); if (!draw(pic[t.id], x, gy + (t.wet ? 12 : 9) * u, t.pic * u)) { g.fillStyle = t.wet ? '#7FC4F2' : '#8A6A50'; g.fillRect(x - t.w / 2 * u, gy - t.h * u, t.w * u, t.h * u + 4); } }
    }
    for (const t of things) if ((t.food || t.bone) && !t.done) { const x = sx(t.x), y = sy(t.y) + Math.sin(A.t * 4 + t.x * 0.03) * 3; if (x > -40 && x < W + 40) { if (!t.food || t.food.pts > 10) { const q = g.createRadialGradient(x, y, 3, x, y, 30 * u); q.addColorStop(0, 'rgba(255, 236, 150, .85)'); q.addColorStop(1, 'rgba(255, 236, 150, 0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, 30 * u, 0, 7); g.fill(); } A.emoji(t.food ? t.food.e : '🦴', x, y, (t.food ? 34 : 46) * u, { outline: !!t.food?.common && ctx.skin.item !== '🥕' }); } }
    // Tali behind, over the same jumps a moment later
    P.trail.push([dist, P.y]); while (P.trail.length > 2 && P.trail[1][0] < dist - 125) P.trail.shift();
    if (T.on > 0 || T.x > -200) { const to = T.on > 0.6 ? x0 - 112 : -260; T.x += (to - T.x) * Math.min(1, dt * 3); const y = P.trail[0][1], fr = y > 8 ? 6 : Math.floor(dist / 26) % 6, c = 128 * u; shadow(T.x * u, gy + 6 * u, 34 * u, 0.2); if (!runner(g, tali, fr, T.x * u, sy(y) + 8 * u, c)) A.emoji('🐶', T.x * u, sy(y) - 36 * u, 70 * u); }
    // Lucky
    P.step += v * dt / 26; // a frame for every bit of the way, so the feet hold the ground
    const f = P.stun > 0.25 ? FRAME.oops : cheer > 0 ? FRAME.cheer : !P.ground ? (P.glide > 0 && hold && P.vy < 60 ? FRAME.glide : P.vy > 40 ? FRAME.jump : FRAME.fall) : P.slide > 0 ? FRAME.slide : Math.floor(P.step) % 8;
    const c = 172 * u, px = x0 * u, py = sy(P.y) + 8 * u;
    shadow(px, sy(floor) + 6 * u, clamp(46 - (P.y - floor) * 0.12, 16, 46) * u, clamp(0.28 - (P.y - floor) * 0.0012, 0.06, 0.28));
    g.save(); g.translate(px, py); if (!P.ground) g.rotate(clamp(-P.vy / 6500, -0.12, 0.12)); if (P.stun > 0 && Math.floor(A.t * 12) % 2) g.globalAlpha = 0.6;
    if (!runner(g, lucky, f, 0, 0, c)) A.emoji('🐇', 0, -44 * u, 86 * u, { sx: -1 });
    g.restore();
    if (S.near) band(g, S, 'near', W, H, off, 1.5, 26 * u);
    if (wipe) { const q = wipe.t < 0.42 ? 1 - wipe.t / 0.42 : (wipe.t - 0.42) / 0.58, r = Math.max(W, H) * 1.1 * q * q; g.fillStyle = '#1D120C'; g.beginPath(); g.rect(0, 0, W, H); g.arc(px, py - 40 * u, Math.max(0.1, r), 0, 7, true); g.fill('evenodd'); }
    hud(ctx, points, multOf(combo), Math.max(0, left), {});
    if (left < 10 && Math.floor(left) !== lastTick) { lastTick = Math.floor(left); playSfx(ctx, 'tick'); }
    if (left < 1.1 && cheer <= 0 && P.ground) cheer = 2;
    if (left <= 0 && !ended) { ended = true; ctx.finish(points); }
  };
  setSky();
  A.start();
  ctx.speak?.(RUN_LINES.go);
  return { cleanup: A.cleanup, stop: () => { A.cleanup(); return points; } };
}
