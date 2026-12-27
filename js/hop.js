// Up to the Moon: Lucky bounces from cloud to cloud, out of the world he is in, through the clouds, the sunset and the
// stars, and lands on the Moon. She only leads him left and right; he hops by himself. He can't be lost: when he falls,
// Tali is there with a cloud and tosses him back up (only the row of catches is broken).
//   hop(ctx) → { stop() → points, cleanup() }; ctx.finish(points) when the Moon is reached or the time is up
import { core, hud, multOf, broken, swipeHand, powerWord, playSfx, clamp, rnd, pickW, peek } from './arcade.js';
import { bake, paint, image } from './gamekit.js';
import { air as specks, visitor } from './season.js';

// tall: how many screens up the Moon is; secs: the time for it (what is left of it is worth 3 points a second up there);
// gap: how far apart the pads are; bad: rain clouds; bend: how far the stars over a mushroom lead aside; row: how much one in a
// row counts (on Hard a row is broken more often, so it grows a little quicker)
const LEVEL = {
  easy: { tall: 16, secs: 90, gap: [0.13, 0.19], pad: 1.2, bad: 0.35, bend: 0.12, row: 1 },
  normal: { tall: 22, secs: 110, gap: [0.15, 0.225], pad: 1, bad: 0.8, bend: 0.22, row: 1 },
  hard: { tall: 28, secs: 125, gap: [0.17, 0.25], pad: 0.86, bad: 1.2, bend: 0.24, row: 1.15 },
};
// the way up: where each part begins (0 the grass, 1 the Moon), its sky, what floats by, what the voice says
export const ZONES = [
  { at: 0, sky: null },
  { at: 0.1, sky: ['#4DA6EE', '#A9DBFA'], say: ['Ого, облака! Они мягкие.', 'Wow, clouds! They are so soft.'] },
  { at: 0.36, sky: ['#6B5FB5', '#FF9E8B'], say: ['Смотри, закат! Как красиво.', 'Look, the sunset! How pretty.'] },
  { at: 0.58, sky: ['#0E1238', '#3A3A86'], say: ['Звёзды! Их так много.', 'Stars! There are so many.'] },
  { at: 0.82, sky: ['#05071C', '#141641'], say: ['Я вижу Луну! Мы почти там.', 'I can see the Moon! We are almost there.'] },
];
// where on its picture he stands (img/run/atlas.json)
const STAND = { cloud: 0.3, leaf: 0.56, cookie: 0.33, cracked: 0.21, star: 0.41, balloons: 0.86, mush: 0.075, moon: 0.065 };
export const HOP_LINES = { moon: ['Мы на Луне! Ура!', 'We are on the Moon! Hooray!'], caught: ['Тали поймал меня!', 'Tali caught me!'] };
const ITEMS = (item) => [{ e: item, common: 1, pts: 5, w: 6 }, // the common one is the season's
  { e: '🍓', pts: 10, w: 2.5 }, { e: '⭐', pts: 15, w: 1.4 }];
const hex = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).map(Number));
const mix = (a, b, k) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`; };
const soft = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

const PADS = ['cloud', 'leaf', 'cookie', 'cracked', 'star', 'balloons'], AIR = [0, 1, 2].map((i) => `img/garden-day/cloud${i}.webp`), PLANETS = [0, 1, 2, 3].map((i) => `img/space-day/planet${i}.webp`), UP = ['img/run/moontop.webp', 'img/space-day/nebula.webp', 'img/spaceMoon-day/myflag.webp'];
export const hopPics = () => [...PADS.map((k) => `img/run/pad-${k}.webp`), 'img/run/mushroom.webp', ...AIR, ...PLANETS, ...UP];

export function hop(ctx) {
  const lv = LEVEL[ctx.level] || LEVEL.normal;
  const game = {};
  const A = core(ctx, game), FOOD = ITEMS(ctx.skin.item), airy = specks(A, ctx), V = visitor(A, ctx);
  const world = ctx.stage.parentNode.querySelector('.game-world');
  const top0 = (getComputedStyle(document.querySelector('#app')).getPropertyValue('--sky-top').trim().match(/^#[0-9a-f]{6}$/i) || [null])[0]; // the colour its sky ends with
  const me = { ok: bake(ctx.svgOk), happy: bake(ctx.svgHappy), sad: bake(ctx.svgSad) };
  const pads = Object.fromEntries(PADS.map((k) => [k, image(`img/run/pad-${k}.webp`)]));
  const mush = image('img/run/mushroom.webp');
  const air = [...AIR, AIR[0]].map(image), planets = PLANETS.map(image);
  const [moon, nebula, flag] = UP.map(image);
  const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(0.6, 1.9), d: rnd(0.04, 0.16), ph: rnd(0, 6) }));
  // y goes up from the grass, in screens (1 = the height of the screen)
  const P = { x: 0.5, y: 0, vy: 0, vx: 0, size: 100, face: 0, sad: 0, squash: 0, lift: 0, magnet: 0 };
  let goal = 0.5, cam = 0, list = [], things = [], made = 0.12, points = 0, combo = 0, zone = 0, best = 0, done = 0, landed = false, ended = false, lastTick = 0, lastBig = 0, falls = 0, last = false, bonus = 0, clock = null, steer = null;
  // one height a game has something to say; and whoever has a record or has led him before needs no hand at the start
  const talks = 1 + Math.floor(Math.random() * (ZONES.length - 1)), knows = !!ctx.played || !!ctx.knows?.('steer');
  const G = 2.7, JUMP = 1.32; // screens per second²; a hop is about a third of the screen
  const TOP = lv.tall, times = (n) => multOf(n * lv.row);
  // smaller sideways on a wide screen: everything is measured from a phone's width
  const wide = () => Math.min(A.W, A.H * 0.62), px = (x) => A.W / 2 + (x - 0.5) * wide(), py = (y) => A.H * 0.9 - (y - cam) * A.H;
  game.resize = () => { P.size = clamp(A.W * 0.27, 88, 128); };
  game.down = (x) => { steer = x; game.move(x); };
  game.move = (x) => { if (steer !== null && Math.abs(x - steer) > 24) { steer = null; if (!ctx.knows?.('steer')) ctx.learn?.('steer'); } const half = P.size * 0.47; goal = (clamp(x, half, A.W - half) - A.W / 2) / wide() + 0.5; goal = clamp(goal, 0.06, 0.94); }; // all of him stays on the screen

  // the next pads and what hangs over them, a screen ahead of him
  function build() {
    while (made < cam + 1.6 && made < TOP - 0.45) {
      const k = made / TOP, prev = list[list.length - 1]?.x ?? 0.5;
      // never too far to reach in one hop
      const x = clamp(prev + rnd(-0.42, 0.42), 0.14, 0.86);
      const kind = made - lastBig > 1.7 && Math.random() < 0.3 ? (Math.random() < 0.6 ? 'mush' : 'balloons') : pickW([{ v: k > 0.55 ? 'star' : 'cloud', w: 5 }, { v: 'leaf', w: k > 0.07 ? 2.2 : 0 }, { v: 'cookie', w: k > 0.15 ? 1.6 * lv.bad + 0.6 : 0 }]).v;
      if (kind === 'mush' || kind === 'balloons') lastBig = made;
      list.push({ kind, x, y: made, x0: x, ph: rnd(0, 6), w: 0.26 * lv.pad, dip: 0 });
      // a pad that breaks always has a safe one near it
      if (kind === 'cookie') list.push({ kind: k > 0.55 ? 'star' : 'cloud', x: clamp(x + (x > 0.5 ? -0.42 : 0.42), 0.14, 0.86), y: made + 0.03, x0: 0, ph: 0, w: 0.26 * lv.pad, dip: 0 });
      const r = Math.random();
      if (kind === 'mush' || kind === 'balloons') for (let i = 0; i < 6; i++) things.push({ e: '⭐', pts: 15, x: clamp(x + (x > 0.5 ? -1 : 1) * Math.sin(i * 0.63) * lv.bend, 0.1, 0.9), y: made + 0.24 + i * 0.12 }); // a bow to be followed
      else if (r < 0.62) { const it = pickW(FOOD), n = r < 0.18 ? 3 : 1; for (let i = 0; i < n; i++) things.push({ ...it, x: clamp(x + (i - (n - 1) / 2) * 0.14, 0.08, 0.92), y: made + 0.13 + (n > 1 && i === 1 ? 0.04 : 0) }); }
      else if (r < 0.62 + 0.09 * lv.bad && k > 0.12) things.push({ bad: true, e: k > 0.55 ? '☄️' : '⛈️', x: clamp(1 - x, 0.12, 0.88), y: made + 0.1, x0: clamp(1 - x, 0.2, 0.8), ph: rnd(0, 6) });
      else if (r > 0.965) things.push({ power: 'magnet', e: '🧲', x, y: made + 0.16 });
      made += rnd(...lv.gap) * (1 + k * 0.16);
    }
    // the last hop: a mushroom under the Moon that he can't miss
    if (!last && made >= TOP - 0.45) { last = true; list.push({ kind: 'mush', x: 0.5, y: list[list.length - 1].y + 0.21, x0: 0.5, ph: 0, w: 0.42, dip: 0 }); }
  }
  const bounce = (v, face = 0.35) => { P.vy = v; P.thrown = v > JUMP + 0.01; // (thrown up he can't choose his way: rain does nothing to him till he stops rising)
    P.squash = 1; P.face = face; };
  peek(() => ({ kind: 'hop', A, V, P, list, things, points, goal: (x) => { goal = x; }, cam, top: TOP, falls }));

  function sky(k) {
    const { g, W, H } = A;
    let i = ZONES.length - 1;
    while (i > 0 && k < ZONES[i].at) i--;
    const a = ZONES[Math.max(1, i)], b = ZONES[Math.min(ZONES.length - 1, i + 1)], m = i === 0 ? 0 : soft((k - a.at) / Math.max(0.01, b.at - a.at) * 1.5 - 0.5);
    // out of the world: its picture slides down and the open sky takes its place
    const away = soft(cam / 1.1), low = top0 ? (c) => mix(top0, c, away) : (c) => c; // near it the sky keeps its colour
    if (world) { world.style.transform = `translate3d(0, ${Math.min(105, cam * 92)}%, 0)`; world.style.visibility = cam > 1.2 ? 'hidden' : ''; }
    g.globalAlpha = 1;
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, low(mix(a.sky[0], b.sky[0], m))); grd.addColorStop(1, low(mix(a.sky[1], b.sky[1], m)));
    g.fillStyle = grd;
    const sunk = world && cam < 1.2 ? H * cam * 0.92 : H; // the sky above the sinking world melts into the world's own
    const melt = 260 * Math.min(1, cam * 3);
    g.fillRect(0, 0, W, Math.min(H, sunk + melt));
    if (sunk < H && melt > 1) { const q = g.createLinearGradient(0, sunk, 0, sunk + melt); q.addColorStop(0, '#0000'); q.addColorStop(0.1, '#0000'); q.addColorStop(1, '#000'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = q; g.fillRect(0, sunk, W, melt + 2); g.globalCompositeOperation = 'source-over'; }
    const night = soft((k - 0.42) / 0.2);
    if (night > 0) {
      if (nebula.complete && nebula.naturalWidth) { g.globalAlpha = night * 0.75; const s = Math.max(W, H) * 1.3; g.drawImage(nebula, W / 2 - s / 2, -s * 0.25 + ((cam * 0.1) % 1) * H * 0.4, s, s); }
      for (const s of stars) { g.globalAlpha = night * (0.55 + 0.4 * Math.sin(A.t * 2 + s.ph)); g.fillStyle = '#fff'; g.beginPath(); g.arc(s.x * W, ((s.y + cam * s.d) % 1) * H, s.r, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
    // far things drift down slower than the pads
    const far = (img, x, y0, s, slow, al = 1) => { const y = H * 0.5 - (y0 - cam) * H * slow; if (y < -s || y > H + s || !img.complete || !img.naturalWidth) return; g.globalAlpha = al; g.drawImage(img, x * W - s / 2, y - s / 2, s, s * img.naturalHeight / img.naturalWidth); g.globalAlpha = 1; };
    for (let n = 0; n < 11; n++) { const at = TOP * (0.03 + n * 0.05), q = at / TOP; far(air[n % 4], (n * 0.37 + 0.15 + A.t * 0.004 * (n % 2 ? 1 : -1)) % 1.2 - 0.1, at, W * (0.42 + (n % 3) * 0.12), 0.45, q > 0.36 ? 0.32 : 0.45); } // pale: nobody should try to land on them
    planets.forEach((p, n) => far(p, [0.78, 0.2, 0.7, 0.22][n], TOP * (0.62 + n * 0.09), W * [0.5, 0.2, 0.26, 0.17][n], 0.3, 0.55)); // (pale too: beside the star pads they looked like something to land on)
  }

  game.frame = (dt) => {
    const { g, W, H } = A;
    const left = lv.secs - A.t, k = clamp(P.y / TOP, 0, 1);
    build();
    // ---- he moves
    P.face -= dt; P.sad -= dt; P.magnet = Math.max(0, P.magnet - dt); P.squash = Math.max(0, P.squash - dt * 4);
    const bx = P.x;
    P.x += (goal - P.x) * Math.min(1, dt * 9);
    P.vx += ((P.x - bx) / Math.max(dt, 1e-3) - P.vx) * Math.min(1, dt * 12);
    if (!landed) {
      if (P.lift > 0) { P.lift -= dt; P.vy = 1.5; } else P.vy -= G * dt;
      const y0 = P.y;
      P.y += P.vy * dt;
      if (P.y <= 0 && P.vy < 0 && cam < 0.3) { P.y = 0; bounce(JUMP); playSfx(ctx, 'boing'); }
      if (P.vy < 0) for (const p of list) {
        if (p.gone || y0 < p.y || P.y > p.y || Math.abs(p.x - P.x) > p.w / 2 + 0.07) continue;
        P.y = p.y; p.dip = 1;
        if (p.kind === 'mush') { bounce(JUMP * 1.62, 1); playSfx(ctx, 'boing'); A.burst(px(p.x), py(p.y), ['#FF8FA3', '#FFFFFF'], 10); }
        else if (p.kind === 'balloons') { p.gone = true; bounce(1.5, 1.6); P.lift = 1.15; playSfx(ctx, 'whoosh'); }
        else { bounce(JUMP); playSfx(ctx, p.kind === 'star' ? 'chime' : 'jump'); if (!ctx.sfx.jump && p.kind !== 'star') playSfx(ctx, 'boing'); if (p.kind === 'cookie') { p.gone = true; A.burst(px(p.x), py(p.y), ['#D99A5B', '#B87333', '#F3CB93'], 12, { gravity: 700 }); playSfx(ctx, 'crunch'); } }
        if (p.y > best) { best = p.y; points += 2; }
        break;
      }
    }
    // the camera only goes up (and down again a little when he is caught)
    const want = P.y - 0.42;
    if (want > cam) cam += (want - cam) * Math.min(1, dt * (P.vy > 1.4 ? 9 : 5));
    // he fell: Tali tosses him up
    if (!landed && P.y < cam - 0.16) {
      falls++; combo = broken(A, combo * lv.row, W / 2, H * 0.68); P.sad = 0.9; P.y = cam - 0.12; bounce(JUMP * 1.32, 0);
      things.push({ tali: true, x: P.x, y: cam + 0.02, life: 1.5 });
      playSfx(ctx, 'bark'); A.float(W / 2, H * 0.62, ctx.tr('hopCaught'), '#FFFFFF', 26);
    }
    // ---- what he meets
    const zoneNow = ZONES.filter((z) => k >= z.at).length - 1;
    if (zoneNow > zone) { zone = zoneNow; points += 20; if (zone === talks) ctx.speak?.(ZONES[zone].say); playSfx(ctx, 'magic'); if (zone === 2) V.show(); }
    for (const t of things) {
      if (t.done) continue;
      if (t.tali) { t.life -= dt; if (t.life < 0) t.done = true; continue; }
      if (t.bad) t.x = t.x0 + Math.sin(A.t * 1.1 + t.ph) * 0.13;
      const dx = t.x - P.x, dy = t.y - (P.y + 0.055);
      if (P.magnet > 0 && t.pts && Math.hypot(dx, dy * 1.8) < 0.5) { t.x -= dx * Math.min(1, dt * 7); t.y -= dy * Math.min(1, dt * 7); }
      const r = t.bad ? 0.085 : 0.12;
      if (Math.abs(dx) > r || Math.abs(dy) > r * W / H + 0.03) continue;
      t.done = true;
      if (t.bad && (P.lift > 0 || (P.thrown && P.vy > 0))) { A.burst(px(t.x), py(t.y), ['#FFFFFF', '#DCEBFA', '#BFD9F2'], 14, { speed: 210, size: 26 }); playSfx(ctx, 'whoosh'); }
      else if (t.bad) { combo = broken(A, combo * lv.row, px(t.x), py(t.y) - 34); points = Math.max(0, points - 10); P.sad = 0.8; P.vy = Math.min(P.vy, 0.15); A.shake = 0.25; A.float(px(t.x), py(t.y), '−10', '#FF9C9C', 26); playSfx(ctx, 'bonk'); A.burst(px(t.x), py(t.y), ['#BFD9F2', '#FFFFFF'], 9); }
      else if (t.power) { P.magnet = 6; playSfx(ctx, 'sparkle'); powerWord(A, ctx, 'magnet', px(t.x), py(t.y)); }
      else {
        combo++;
        const m = times(combo), got = t.pts * m;
        points += got; P.face = 0.4;
        A.float(px(t.x), py(t.y) - 14, `+${got}`, m > 1 ? '#FFE27A' : '#fff', m > 1 ? 27 : 22);
        A.burst(px(t.x), py(t.y), t.pts > 10 ? ['#FFE27A', '#FFFFFF', '#FFC93C'] : ['#FFB570', '#FFFFFF', '#9BE38A'], t.pts > 10 ? 10 : 6, { speed: 130 });
        if (m > times(combo - 1)) { A.float(W / 2, H * 0.3, `×${m}!`, '#FFE27A', 44); playSfx(ctx, 'chime'); }
        playSfx(ctx, t.pts > 10 ? 'sparkle' : 'catch');
      }
    }
    // ---- the Moon
    if (!landed && P.y >= TOP) { landed = true; P.vy = 0; P.y = TOP; P.squash = 1; clock = Math.max(0, left); bonus = Math.ceil(clock) * 3; points += 100 + bonus; done = 2.6; A.float(W / 2, H * 0.3, '+100', '#FFE27A', 46); if (bonus) { A.float(W / 2, H * 0.3 + 46, `⏱ +${bonus}`, '#FFFFFF', 30); A.texts.at(-1).life = 1.7; } A.burst(W / 2, H * 0.4, ['#FFE27A', '#FF9EC8', '#9BD7FF', '#FFFFFF'], 40, { speed: 340, life: 1.4 }); playSfx(ctx, 'fanfare'); ctx.speak?.(HOP_LINES.moon); }

    // ---- the picture
    g.clearRect(0, 0, W, H);
    sky(clamp(cam / TOP, 0, 1)); V.draw(dt); airy(dt);
    const ball = Math.max(W, H * 0.6) * 1.12;
    if (py(TOP) > -ball * 1.6 && moon.complete && moon.naturalWidth) {
      const h0 = ball * moon.naturalHeight / moon.naturalWidth, y = py(TOP) - h0 * STAND.moon;
      const q = g.createRadialGradient(W / 2, y + ball * 0.6, ball * 0.4, W / 2, y + ball * 0.6, ball * 0.95); q.addColorStop(0, '#FFF6D566'); q.addColorStop(1, '#FFF6D500'); g.fillStyle = q; g.fillRect(0, 0, W, H);
      g.drawImage(moon, W / 2 - ball / 2, y, ball, h0);
      g.save(); g.translate(0, y + h0 * 2 - 1); g.scale(1, -1); g.drawImage(moon, W / 2 - ball / 2, 0, ball, h0); g.restore(); // its lower half is the picture upside down: he sees it round from below
      if (flag.complete && flag.naturalWidth) { const h = P.size * 0.95; g.drawImage(flag, W * 0.74, py(TOP) - h * 0.93, h * 0.55, h); }
    }
    // how far it is to the Moon: at the edge, behind everything she plays with
    const x1 = W - 11, y1 = H * 0.2, h1 = H * 0.5;
    g.strokeStyle = '#ffffff80'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1 + 16); g.lineTo(x1, y1 + h1); g.stroke();
    g.strokeStyle = '#FFE27A'; g.beginPath(); g.moveTo(x1, y1 + h1); g.lineTo(x1, y1 + h1 - (h1 - 16) * k); g.stroke();
    A.emoji('🌙', x1 - 2, y1, 22); if (me.ok.complete) paint(g, me.ok, x1 - 11, y1 + h1 - (h1 - 16) * k - 11, 22, 23);
    const wpx = wide();
    for (const p of list) {
      const crumbs = p.gone && p.kind === 'cookie'; // a broken biscuit sinks and fades
      p.dip = Math.max(0, p.dip - dt * (crumbs ? 2.5 : 5));
      if (p.gone && !(crumbs && p.dip)) continue;
      if (p.kind === 'leaf') p.x = p.x0 + Math.sin(A.t * 1.3 + p.ph) * 0.16;
      const y = py(p.y); if (y < -80 || y > H + 90) continue;
      const im = p.kind === 'mush' ? mush : pads[p.kind === 'cookie' && p.dip ? 'cracked' : p.kind];
      const w = p.w * wpx * (p.kind === 'mush' ? 0.85 : 1.12), h = im.naturalWidth ? w * im.naturalHeight / im.naturalWidth : w * 0.36;
      const q = p.dip * 0.12, x = px(p.x), sink = Math.sin(A.t * 1.6 + p.ph) * 2 + p.dip * 9 + (crumbs ? (1 - p.dip) ** 2 * 70 : 0);
      g.save(); if (crumbs) g.globalAlpha = Math.min(1, p.dip * 1.6); g.translate(x, y + sink); g.scale(1 + q, 1 - q);
      if (im.complete && im.naturalWidth) g.drawImage(im, -w / 2, -h * STAND[p.kind === 'cookie' && p.dip ? 'cracked' : p.kind], w, h);
      else { g.fillStyle = { cloud: '#fff', leaf: '#7CCB5C', cookie: '#D99A5B', star: '#FFD84F', mush: '#FF6B6B', balloons: '#C79BFF' }[p.kind]; g.beginPath(); g.ellipse(0, h * 0.2, w / 2, h * 0.32, 0, 0, 7); g.fill(); }
      g.restore();
    }
    for (const t of things) {
      if (t.done) continue;
      const y = py(t.y); if (y < -60 || y > H + 60) continue;
      if (t.tali) { const im = pads.cloud, w = wpx * 0.36, up = Math.sin(Math.min(1, (1.5 - t.life) * 3) * Math.PI / 2) * 20; if (im.complete && im.naturalWidth) g.drawImage(im, px(t.x) - w / 2, y + 26 - up, w, w * im.naturalHeight / im.naturalWidth); A.emoji('🐶', px(t.x), y + 14 - up, 54, { alpha: clamp(t.life * 3, 0, 1) }); continue; }
      if (t.pts > 10) { const q = g.createRadialGradient(px(t.x), y, 3, px(t.x), y, 32); q.addColorStop(0, 'rgba(255, 236, 150, .8)'); q.addColorStop(1, 'rgba(255, 236, 150, 0)'); g.fillStyle = q; g.beginPath(); g.arc(px(t.x), y, 32, 0, 7); g.fill(); }
      A.emoji(t.e, px(t.x), y + Math.sin(A.t * 3 + t.x * 9) * 3, t.bad ? 54 : 36, { rot: Math.sin(A.t * 2 + t.y * 5) * 0.12, outline: !!t.common });
    }
    // Lucky: long on the way up, round when he lands
    const im = P.sad > 0 ? me.sad : P.face > 0 || landed || P.lift > 0 ? me.happy : me.ok, s = P.size, x = px(P.x), y = py(P.y) + 3;
    const st = landed ? Math.sin(A.t * 9) * 0.05 : clamp(P.vy * 0.09, -0.06, 0.13) - P.squash * 0.2;
    if (P.magnet > 0) { g.strokeStyle = `rgba(255, 120, 160, ${0.35 + 0.2 * Math.sin(A.t * 8)})`; g.lineWidth = 4; g.beginPath(); g.arc(x, y - s * 0.5, s * 0.72, 0, 7); g.stroke(); }
    if (P.lift > 0) for (const [dx, dy, e] of [[-0.24, -1.5, '🎈'], [0.2, -1.62, '🎈']]) A.emoji(e, x + dx * s, y + dy * s, s * 0.52, { rot: Math.sin(A.t * 4 + dx) * 0.12 });
    if (im.complete) { g.save(); g.translate(x, y - (landed ? Math.abs(Math.sin(A.t * 5)) * 22 : 0)); g.rotate(clamp(P.vx * 0.13, -0.2, 0.2)); g.scale(1 - st, 1 + st); paint(g, im, -s / 2, -s * 1.05, s, s * 1.05); g.restore(); }
    // she hasn't touched it yet: he hops on one spot, and a hand shows what to do (one who knows it sees it on Easy only, later and three times)
    if (!A.touched && !landed && (knows ? ctx.level === 'easy' && A.t > 8 && A.t < 16.6 : A.t > 3)) swipeHand(A, W / 2, H * 0.94, W * 0.24);
    list = list.filter((p) => p.y > cam - 0.4 && !(p.gone && !p.dip)); things = things.filter((t) => !t.done && t.y > cam - 0.4);

    // up there the clock runs out quickly and its seconds become points
    if (landed && clock > 0) clock = Math.max(0, clock - dt * Math.max(25, bonus / 3 / 1.2));
    hud(ctx, points - Math.min(bonus, Math.ceil(clock ?? 0) * 3), times(combo), clock ?? Math.max(0, left), { magnet: P.magnet });
    if (left < 10 && !landed && Math.floor(left) !== lastTick) { lastTick = Math.floor(left); playSfx(ctx, 'tick'); }
    if (landed) done -= dt;
    if ((landed ? done <= 0 : left <= 0) && !ended) { ended = true; ctx.finish(points); }
  };
  A.start();
  const cleanup = () => A.cleanup();
  return { cleanup, stop: () => { cleanup(); return points; } };
}
