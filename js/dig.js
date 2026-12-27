// Carrot Tunnels: the carrots are up in the earth, Lucky is down in his burrow. She digs with her finger, and what is
// round rolls down the way she has made: carrots to Lucky, gems to pick up on the way, onions to keep away from him.
// Four boards a game, no clock; the next game goes on from the board after (the boards and how things roll: digboard.js).
//   dig(ctx) → { stop() → points, cleanup() }; a board is worth up to 100 points
import { core, playSfx, clamp, peek, rrect } from './arcade.js';
import { bake, paint as paintMe, image, sprite } from './gamekit.js'; // (paint() below is the earth's)
import { BOARDS, board, Ground, BALL, DIG, FLOOR, pocketOf, stoneAt, wayFrom } from './digboard.js';

export const DIG_LINES = {
  start: ['Чую морковку! Прокопай ей дорогу ко мне.', 'I can smell carrots! Dig them a way down to me.'],
  yum: ['Ммм, вкусно! Спасибо!', 'Mmm, yummy! Thank you!'],
  onion: ['Фу, лук! Кроликам его нельзя.', 'Yuck, an onion! Bunnies can\'t eat it.'],
};
const ROUNDS = 4;
// the earth of each kind of world: top, bottom, the freshly dug edge, the dark of the tunnel
const EARTH = {
  meadow: ['#8A5A36', '#4A2B1C', '#B98552', ['#2E1A12', '#1D0F0B']], sand: ['#DDB277', '#A66F3C', '#F3D6A0', ['#5E3A1E', '#3E2412']],
  snow: ['#A9CBE6', '#54779F', '#E8F6FF', ['#27405F', '#182A44']], candy: ['#E596BD', '#8C4583', '#FFD3E6', ['#4A1F4A', '#301233']], moon: ['#9B98A8', '#4C4960', '#D4D1DE', ['#211F31', '#141220']],
};
export const landOf = (key) => (/beach|reef|pier/i.test(key) ? 'sand' : /winter|aurora|snow/i.test(key) ? 'snow' : /candy/i.test(key) ? 'candy' : /space|moon/i.test(key) ? 'moon' : 'meadow');

const landNow = (ctx) => (ctx.winter && ctx.snowy ? 'snow' : landOf(ctx.key || ''));
export const digPics = (ctx) => [`ground-${landNow(ctx)}`, 'mushroom', 'rock'].map((n) => `img/run/${n}.webp`);
// the mean colour of a strip's lowest earth
const soilOf = (im, or) => { try { const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d'), h = im.naturalHeight; g.drawImage(im, 0, h * 0.72, im.naturalWidth, h * 0.24, 0, 0, 1, 1); const [r, gg, b] = g.getImageData(0, 0, 1, 1).data; return `rgb(${r}, ${gg}, ${b})`; } catch { return or; } };

export function dig(ctx) {
  const game = { calm: true }, A = core(ctx, game), { stage } = ctx;
  const world = stage.parentNode.querySelector('.game-world');
  const me = { ok: bake(ctx.svgOk), happy: bake(ctx.svgHappy), sad: bake(ctx.svgSad) };
  const land = landNow(ctx), C = EARTH[land], [strip, mush, rock] = digPics(ctx).map(image);
  for (const i of [strip, rock]) if (!i.complete) i.addEventListener('load', () => { if (G) paint(); }, { once: true }); // (a picture that is here never fires: it would hold the whole game in memory)
  let n = ctx.at || 0, played = 0, points = 0, G = null, u = 4, X0 = 0, Y0 = 0, ended = false, face = 0, sad = 0, over = 0, came = 0, digs = 0, idle = 0, chew = 0, from = null, slide = 0, heard = 170, crumb = -1, struck = -1;
  let layers = null, sprites = {};
  // What she is shown, and when it goes (ctx.knows: for good). The hand digs till the first carrot has come home; after that
  // it comes by itself only in the first game on Easy, after a long pause, three strokes a board. An onion, a mushroom, a
  // stone: the first time in her life that a board has one, one of them a game. tip: the hand's way; ask, lost: is there a
  // carrot that nothing can help any more; taps: the hand's on ↺. A board that doesn't give in (begun twice again, or a
  // minute old) brings a 💡 beside ↺: the hand digs when she asks for it (asked: strokes to come)
  const NEW = { onion: ['o', 1.4], mushroom: ['m', 1.4], stone: ['s', 3] };
  let tries = 0, since = 0, asked = 0;
  const wayOf = (b) => wayFrom(G.b, b.x, b.y, 6.5) || wayFrom(G.b, b.x, b.y); // well away from the stones, where there is room
  let show = null, shown = false, tip = null, strokes = 0, ask = null, lost = false, taps = 0;
  if (n && !ctx.knows('dig')) { ctx.learn('dig'); for (const k in NEW) if ((BOARDS[ctx.level] || BOARDS.normal).slice(0, n).some((b) => b[NEW[k][0]])) ctx.learn(k); } // she played before there was this memory
  const endShow = () => { if (!show) return; if (show.t >= 1) ctx.learn(show.kind); show = null; sad = 0; };
  const spark = (x, y) => { playSfx(ctx, 'clink'); A.burst(x, y, ['#FFF6C9', '#FFE27A', '#FFFFFF'], 6, { speed: 150, size: 13, life: 0.4, gravity: 500 }); };
  const again = document.createElement('button');
  again.className = 'dg-again'; again.setAttribute('aria-label', 'start this board again'); again.textContent = '↺';
  stage.appendChild(again);
  const bulb = document.createElement('button');
  bulb.className = 'dg-again dg-bulb'; bulb.setAttribute('aria-label', ctx.tr('bgHint')); bulb.textContent = '💡'; bulb.hidden = true;
  bulb.onclick = () => { if (over || slide) return; ctx.sfx.tap(); tip = null; idle = Math.max(idle, 0.5); if (lost) taps = 0; asked = lost ? 1 : 2; };
  stage.appendChild(bulb);
  const X = (x) => X0 + x * u, Y = (y) => Y0 + y * u;
  const roomTop = () => Y(FLOOR - 1);
  const worth = () => { const gems = G.b.g.length; return Math.max(0, Math.round(70 * G.caught / G.total + 30 * (G.got / gems)) - 15 * G.bad); };
  const hud = () => { const h = `⭐ ${points + (over ? 0 : worth())} &nbsp;${Math.min(ROUNDS, played + 1)}/${ROUNDS}`; if (h !== hud.now) ctx.info(hud.now = h); };

  // ---- the earth is painted once; digging cuts it out of three sheets: its shade, the fresh edge, the earth itself
  function paint() {
    const { W, H, dpr } = A, make = () => { const c = document.createElement('canvas'); c.width = W * dpr; c.height = H * dpr; const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return g; };
    const shade = make(), rim = make(), earth = make(), top = Y0 - 1;
    shade.fillStyle = '#00000080'; shade.fillRect(0, top, W, H - top);
    rim.fillStyle = C[2]; rim.fillRect(0, top + 5, W, H - top);
    const drawn = strip.complete && strip.naturalWidth, sw = W * 1.5, sh = drawn ? sw * strip.naturalHeight / strip.naturalWidth : 0, under = Y0 + sh * 350 / 440;
    // under the painted edge the earth goes on in the edge's own colour
    const grd = earth.createLinearGradient(0, drawn ? under : top, 0, H); grd.addColorStop(0, drawn ? soilOf(strip, C[0]) : C[0]); grd.addColorStop(1, C[1]);
    earth.fillStyle = grd; earth.fillRect(0, top + 6, W, H - top);
    // layers, pebbles, crumbs: the same ones every time the board is drawn
    let seed = n * 7 + 3; const r = () => { seed = (seed * 16807) % 2147483647; return (seed & 0xffff) / 0xffff; };
    for (let i = 0; i < 5; i++) { const y = top + (H - top) * (0.16 + i * 0.18); earth.fillStyle = i % 2 ? '#ffffff12' : '#00000014'; earth.beginPath(); earth.moveTo(0, y); for (let x = 0; x <= W; x += 14) earth.lineTo(x, y + Math.sin(x / 46 + i * 2) * 7); for (let x = W; x >= 0; x -= 14) earth.lineTo(x, y + 20 + Math.sin(x / 60 + i) * 9); earth.fill(); }
    for (let i = 0; i < 240; i++) { earth.fillStyle = r() > 0.5 ? '#ffffff1c' : '#00000022'; earth.beginPath(); earth.arc(r() * W, top + 16 + r() * (H - top), 0.8 + r() * 1.8, 0, 7); earth.fill(); }
    for (let i = 0; i < 26; i++) { const x = r() * W, y = top + 40 + r() * (H - top - 40), q = 3 + r() * 6; earth.save(); earth.translate(x, y); earth.rotate(r() * 3); const p = earth.createRadialGradient(-q * 0.3, -q * 0.4, 1, 0, 0, q); p.addColorStop(0, '#ffffff66'); p.addColorStop(1, '#0000002e'); earth.fillStyle = p; earth.beginPath(); earth.ellipse(0, 0, q, q * 0.68, 0, 0, 7); earth.fill(); earth.restore(); }
    const lay = () => { // its lower end melts into the earth
      const c = document.createElement('canvas'); c.width = Math.round(sw * dpr); c.height = Math.round(sh * dpr); const q = c.getContext('2d'); q.drawImage(strip, 0, 0, c.width, c.height);
      q.globalCompositeOperation = 'destination-out'; const f = q.createLinearGradient(0, c.height * 0.62, 0, c.height * 0.98); f.addColorStop(0, '#0000'); f.addColorStop(1, '#000'); q.fillStyle = f; q.fillRect(0, c.height * 0.62, c.width, c.height);
      earth.drawImage(c, -((n * 137) % (W * 0.5)), Y0 - sh * 90 / 440, sw, sh);
    };
    if (drawn) lay();
    else { earth.fillStyle = '#6DBB47'; for (let x = -4; x < W; x += 7) { earth.beginPath(); earth.moveTo(x, top + 12); earth.quadraticCurveTo(x + 2, top - 6 - r() * 9, x + 6 + r() * 5, top - 9 - r() * 9); earth.quadraticCurveTo(x + 6, top - 2, x + 11, top + 12); earth.fill(); } earth.fillRect(0, top + 5, W, 9); }
    // the board as it is now: what has been dug before a turn of the phone too
    layers = { shade, rim, earth };
    for (const c of G.cuts) cut(...c);
    // stones
    const st = make();
    for (const [x1, y1, x2, y2, q] of G.b.s || []) {
      const a = X(x1), b = X(x2), y = Y(y1), y3 = Y(y2), w = q * u * 2;
      st.lineCap = 'round'; st.strokeStyle = '#00000059'; st.lineWidth = w + 3; st.beginPath(); st.moveTo(a, y + 4); st.lineTo(b, y3 + 4); st.stroke();
      const vert = Math.abs(x2 - x1) < Math.abs(y2 - y1), len = Math.hypot(b - a, y3 - y), k = Math.max(1, Math.round(len / (w * 0.95)));
      for (let i = 0; i <= k; i++) {
        const cx = a + (b - a) * i / k, cy = y + (y3 - y) * i / k, rr = w * (0.56 + r() * 0.12);
        st.save(); st.translate(cx, cy); st.rotate(vert ? r() * 6 : (r() - 0.5) * 0.7);
        if (rock.complete && rock.naturalWidth) { const s = rr * 2.35; st.scale(r() > 0.5 ? 1 : -1, 1); st.drawImage(rock, -s / 2, -s * rock.naturalHeight / rock.naturalWidth / 2, s, s * rock.naturalHeight / rock.naturalWidth); }
        else { const p = st.createRadialGradient(-rr * 0.3, -rr * 0.45, rr * 0.1, 0, 0, rr * 1.1); p.addColorStop(0, '#C9C3BC'); p.addColorStop(0.55, '#948C86'); p.addColorStop(1, '#5A524F'); st.fillStyle = p; st.beginPath(); for (let q = 0; q < 9; q++) { const an = q / 9 * 6.283, d = rr * (0.88 + r() * 0.2); st.lineTo(Math.cos(an) * d * 1.08, Math.sin(an) * d * 0.95); } st.closePath(); st.lineJoin = 'round'; st.lineWidth = 4; st.strokeStyle = p; st.stroke(); st.fill(); }
        st.restore();
      }
    }
    layers.stones = st;
  }
  function cut(x1, y1, x2, y2, r) {
    for (const [g, d] of [[layers.shade, 0], [layers.rim, -0.55], [layers.earth, 0.12]]) {
      g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.lineWidth = Math.max(1, (r + d) * 2 * u); g.beginPath(); g.moveTo(X(x1), Y(y1)); g.lineTo(X(x2) + 0.01, Y(y2)); g.stroke(); g.globalCompositeOperation = 'source-over';
    }
  }
  function load() {
    const b = board(ctx.level, n);
    G = new Ground(b); over = 0; came = 0; digs = 0; idle = 0; from = null;
    show = tip = ask = null; strokes = asked = 0;
    G.cuts = [];
    const pocket = ([x, y, k]) => G.cuts.push([x, y, x, y, pocketOf(k)]);
    b.c.forEach(pocket); (b.o || []).forEach(pocket); G.cuts.push([G.h, FLOOR - 9, G.h, FLOOR + 4, 12]);
    paint(); hud();
  }
  game.resize = () => {
    const { W, H } = A;
    const top = clamp(H * 0.17, 104, 170), room = clamp(H * 0.17, 84, 170);
    u = Math.min(W / 100, (H - top - room) / FLOOR); X0 = (W - 100 * u) / 2; Y0 = H - room - FLOOR * u;
    if (world) { const k = Math.max(W / 400, H / 700); world.style.transform = `translate3d(0, ${(Y0 + 6 - (H - (700 - 560) * k)).toFixed(0)}px, 0)`; }
    sprites = { carrot: sprite('🥕', BALL * 2 * u * 1.25, A.dpr), onion: sprite('🧅', BALL * 2 * u * 1.1, A.dpr), gem: sprite(ctx.skin.gem, 7 * u * (ctx.skin.gem === '💎' ? 1 : 1.12), A.dpr) };
    if (G) paint(); else load();
  };
  // ---- her finger
  const at = (x, y) => [clamp((x - X0) / u, 0, 100), clamp((y - Y0) / u, -3, FLOOR - 2)];
  const cutTo = (a, b) => {
    const had = G.dig(...a, ...b); G.cuts.push([a[0], Math.max(DIG - 1, a[1]), b[0], Math.max(DIG - 1, b[1]), DIG]); cut(...G.cuts[G.cuts.length - 1]);
    if (had > 3) { digs += had / 40; if (Math.random() < 0.4) A.burst(X(b[0]), Y(b[1]), [C[0], C[2]], 2, { speed: 90, size: 14, life: 0.45, gravity: 600 }); if ((heard += had) > 170 && A.t - crumb > 0.14) { heard = 0; crumb = A.t; playSfx(ctx, 'dig'); } }
    if (stoneAt(G.b, ...b, 1) && A.t - struck > 0.25) { struck = A.t; spark(X(b[0]), Y(b[1])); } // a stone only answers
  };
  game.down = (x, y) => { if (over || slide) return; idle = 0; tip = null; asked = 0; if (show) { endShow(); shown = true; } from = at(x, y); if (y > Y0 - 12) cutTo(from, from); };
  game.move = (x, y) => { if (!from || over || !A.down) return; idle = 0; const to = at(x, y); if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.7) return; cutTo(from, to); from = to; };
  game.up = () => { from = null; };
  game.lead = (x, y) => { if (from) from = at(x, y); };
  again.onclick = () => { if (over) return; ctx.sfx.tap(); if (digs > 0.5) { ctx.learn('again'); tries++; } load(); };
  peek(() => ({ kind: 'dig', A, G, points, n, over, slide, X, Y, DIG, show, tip, strokes, lost, taps, idle, bulb: !bulb.hidden }));

  // ---- what she is shown
  // the mushroom springs, and a carrot that isn't there hops off it
  function hopOff(x, y, s) {
    const { g } = A, t = show.t, sq = t > 0.3 ? Math.sin((t - 0.3) * 18) * 0.22 * Math.max(0, 1 - (t - 0.3) * 1.6) : 0, drawn = mush.complete && mush.naturalWidth, h = drawn ? s * mush.naturalHeight / mush.naturalWidth : 11 * u;
    g.save(); g.translate(X(x), Y(y) + h * 0.5); g.scale(1 - sq * 0.5, 1 + sq); if (drawn) g.drawImage(mush, -s / 2, -s * 0.42 - h * 0.5, s, h); else A.emoji('🍄', 0, 2 * u - h * 0.5, 11 * u); g.restore();
    const down = Math.min(1, t / 0.3), q = clamp((t - 0.3) / 0.95, 0, 1), c = sprites.carrot, z = BALL * 2 * u * 1.62;
    g.save(); g.globalAlpha = Math.min(0.65, t * 5) * clamp((1 - q) * 4, 0, 1); g.translate(X(x + 13 * q), Y(y - 9 - (t < 0.3 ? 16 * (1 - down * down) : 26 * 4 * q * (1 - q)))); g.rotate(q * 5); g.drawImage(c, -z / 2, -z / 2, z, z); g.restore();
  }
  const pointOn = (pts, d) => { for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (d <= l) return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * d / l, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * d / l]; d -= l; } return pts[pts.length - 1]; };
  // in its pocket still: in a full one they shuffle a little all the time, and that is lying too
  const inside = (b) => [...G.b.c, ...(G.b.o || [])].some(([x, y, k]) => Math.hypot(b.x - x, b.y - y) < pocketOf(k));
  function hints(dt) {
    const busy = over || slide || A.down, carrots = G.balls.filter((b) => b.kind === 'carrot'), calm = G.balls.every((b) => b.rest > 0.4 || inside(b));
    if (busy || !carrots.length) { tip = ask = null; lost = false; } else {
      // a new thing, before she begins
      if (!shown && !show && !digs && calm && idle > 0.7) { const kind = Object.keys(NEW).find((k) => G.b[NEW[k][0]]?.length && !ctx.knows(k)); if (kind) { show = { kind, t: 0, hits: 0 }; shown = true; if (kind === 'onion') sad = NEW.onion[1]; } }
      // nothing she digs can help one of the carrots: ↺ beats till she taps it or digs on. One carrot a frame is asked about
      if (idle > 8 && digs > 0.5 && G.balls.every((b) => b.still > 1 || b.rest > 3 || b.tries > 1 || inside(b))) { ask ||= carrots.slice(); const b = !lost && ask.pop(); if (b && !wayFrom(G.b, b.x, b.y)) { lost = true; tip = null; } } else { ask = null; lost = false; }
    }
    if (lost !== again.classList.contains('stuck')) again.classList.toggle('stuck', lost);
    if (show) {
      const was = show.t, long = NEW[show.kind][1]; show.t += dt;
      const at = (t) => was < t && show.t >= t;
      if (show.kind === 'mushroom' && at(0.3)) playSfx(ctx, 'boing');
      if (show.kind === 'stone') { // it glints and clinks under the carrots, and the hand digs round it
        const on = (b) => G.b.s.find(([x1, , x2]) => b.x > Math.min(x1, x2) - 4 && b.x < Math.max(x1, x2) + 4), c = show.of ||= carrots.find(on) || carrots[0], s = on(c) || G.b.s[0];
        show.way ||= wayOf(c) || [[c.x, c.y], [c.x, c.y]];
        if (!show.far) { const low = Math.max(s[1], s[3]) + s[4] + 7; for (show.far = 20; show.far < 90 && pointOn(show.way, show.far)[1] < low; show.far += 2); }
        if (at(0.1) || at(0.45)) spark(X(clamp(c.x, Math.min(s[0], s[2]), Math.max(s[0], s[2]))), Y((s[1] + s[3]) / 2 - s[4]));
        if (show.t > 0.7) handDigs(show.way, show.far, (show.t - 0.7) / (long - 0.7));
      }
      if (show.t >= long) { ctx.learn(show.kind); show = null; idle = Math.min(idle, 0.5); }
      return;
    }
    if (lost) { // the hand taps it three times, later than it beats: a stroke along the stone may still help, and she should have
      // the time to try; once she has used it herself it needs no hand
      if (taps >= 3) asked = 0;
      if (!asked && (idle < 20 || ctx.knows('again')) || taps >= 3) return;
      const r = again.getBoundingClientRect(), q = stage.getBoundingClientRect(), t = taps += dt;
      A.emoji('👆', r.left - q.left + r.width / 2 + 8, r.bottom - q.top + 12 + Math.abs(Math.cos(t * Math.PI)) * 12, 44, { alpha: clamp(Math.min(t, 3 - t) * 6, 0, 1) });
      return;
    }
    const first = !ctx.knows('dig');
    if (busy || !calm || !(asked || (first ? idle > (digs ? 3 : 0.8) : ctx.level === 'easy' && n < ROUNDS && idle > 20 && strokes < 3))) { tip = null; return; }
    if (!tip) { const b = carrots.sort((p, q) => q.y - p.y)[0], way = b && wayOf(b); if (!way) return; tip = { way, t: 0, far: asked ? 44 : first ? 30 : 22 }; }
    // it digs the first part of a way that works, and leaves the rest to her
    tip.t += dt;
    if (tip.t >= 2.4) { tip.t = 0; if (asked ? !--asked : !first && ++strokes >= 3) { tip = null; return; } }
    handDigs(tip.way, tip.far, tip.t / 2.4);
  }
  // the hand digs along a way, as far as `far`; t: 0…1
  function handDigs(way, far, t) {
    const { g } = A, e = Math.min(1, t * 1.25), d = far * e * e * (3 - 2 * e), [x, y] = pointOn(way, d), al = clamp(t > 0.86 ? (1 - t) / 0.14 : t * 6, 0, 1);
    g.save(); g.globalAlpha = 0.22 * al; g.strokeStyle = '#FFFFFF'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = DIG * 1.7 * u; g.beginPath(); g.moveTo(X(way[0][0]), Y(way[0][1])); for (let l = 2; l < d; l += 2) { const [px, py] = pointOn(way, l); g.lineTo(X(px), Y(py)); } g.lineTo(X(x), Y(y)); g.stroke(); g.restore();
    A.emoji('👆', X(x) + 6, Y(y) + 16, 42, { alpha: al });
  }

  game.frame = (dt) => {
    const { g, W, H } = A;
    idle += dt; face -= dt; sad -= dt; chew = Math.max(0, chew - dt * 3); slide = Math.max(0, slide - dt * 1.6);
    G.step(dt);
    if (!over && !slide) since += dt;
    if (bulb.hidden !== (over > 0 || (tries < 2 && since < 60))) bulb.hidden = !bulb.hidden;
    for (const e of G.events.splice(0)) {
      const x = X(e.x), y = Y(e.y);
      if (e.t === 'gem') { playSfx(ctx, 'sparkle'); A.burst(x, y, ['#9BE7FF', '#FFFFFF', '#5BC8F5'], 14); A.burst(x, y - 14, [ctx.skin.gem], 1, { speed: 30, size: 26, gravity: -60 }); face = 0.7; }
      else if (e.t === 'carrot') { came++; ctx.learn('dig'); playSfx(ctx, 'crunch'); face = 0.9; chew = 1; A.burst(X(G.h), roomTop() + 12, ['#FFA94D', '#FFFFFF', '#8CE07A'], 8, { speed: 120 }); }
      else if (e.t === 'onion') { sad = 1.8; face = 0; playSfx(ctx, 'bonk'); A.float(X(G.h), roomTop() - 8, '−15', '#FF9C9C', 28); if (!dig.said) { dig.said = true; ctx.speak?.(DIG_LINES.onion); } }
      else if (e.t === 'spring') playSfx(ctx, 'boing');
    }
    if (G.done && !over) {
      const w = worth(); points += w; over = 2.1; played++; n++; tries = since = 0; ctx.keepAt?.(n); for (const k in NEW) if (G.b[NEW[k][0]]?.length) ctx.learn(k); // (what was on it she knows now)
      hud.now = ''; ctx.info(`⭐ ${points} &nbsp;${played}/${ROUNDS}`);
      playSfx(ctx, 'levelup'); A.burst(W / 2, H * 0.4, ['#FFE27A', '#FF9EC8', '#9BD7FF', '#B6F0A0', '#FFFFFF'], 34, { speed: 320, life: 1.2 });
      A.float(W / 2, H * 0.4, `+${w}`, '#FFE27A', 54); if (w >= 100) A.float(W / 2, H * 0.5, ctx.tr('gPerfect'), '#FFFFFF', 34);
      if (played === 1) ctx.speak?.(DIG_LINES.yum);
    }
    if (over) { over -= dt; if (over <= 0) { if (played >= ROUNDS) { if (!ended) { ended = true; over = 1; ctx.finish(points); } return; } slide = 1; load(); } }

    // ---- the picture
    g.clearRect(0, 0, W, H);
    g.save();
    if (slide) { const k = slide * slide; g.translate(0, k * H * 0.12); g.globalAlpha = 1 - k; }
    const dark = g.createLinearGradient(0, Y0, 0, H); dark.addColorStop(0, C[3][0]); dark.addColorStop(1, C[3][1]);
    g.fillStyle = dark; g.fillRect(0, Y0 + 4, W, H);
    const put = (l, dy = 0) => g.drawImage(l.canvas, 0, dy, W, H);
    put(layers.shade, 5); 
    // things in the tunnels, then the earth over their edges
    for (const q of G.gems) { const x = X(q.x), y = Y(q.y), s = 7 * u * (1.3 + 0.06 * Math.sin(A.t * 3 + q.x)); const gl = g.createRadialGradient(x, y, 2, x, y, 6.5 * u); gl.addColorStop(0, '#BFF1FF99'); gl.addColorStop(1, '#BFF1FF00'); q.glow = gl; q.s = s; }
    put(layers.rim); put(layers.earth); put(layers.stones);
    for (const q of G.gems) { const x = X(q.x), y = Y(q.y); g.fillStyle = q.glow; g.beginPath(); g.arc(x, y, 6.5 * u, 0, 7); g.fill(); g.drawImage(sprites.gem, x - q.s / 2, y - q.s / 2, q.s, q.s); }
    if (show?.kind === 'onion') for (const [x, y] of G.b.o) { const r = 15 * u, k = Math.sin(Math.min(1, show.t / 1.4) * Math.PI), q = g.createRadialGradient(X(x), Y(y), r * 0.3, X(x), Y(y), r); q.addColorStop(0, `rgba(255, 90, 70, ${0.6 * k})`); q.addColorStop(1, 'rgba(255, 90, 70, 0)'); g.fillStyle = q; g.beginPath(); g.arc(X(x), Y(y), r, 0, 7); g.fill(); }
    for (const [x, y] of G.b.m || []) { const s = 13 * u; if (show?.kind === 'mushroom') { hopOff(x, y, s); continue; } if (mush.complete && mush.naturalWidth) g.drawImage(mush, X(x) - s / 2, Y(y) - s * 0.42, s, s * mush.naturalHeight / mush.naturalWidth); else A.emoji('🍄', X(x), Y(y) + 2 * u, 11 * u); }
    for (const b of G.balls) { const c = sprites[b.kind], s = BALL * 2 * u * (b.kind === 'carrot' ? 1.62 : 1.43); g.save(); g.translate(X(b.x), Y(b.y)); g.rotate(b.a + (show?.kind === b.kind ? Math.sin(show.t * 26) * 0.35 * Math.sin(Math.min(1, show.t / 1.4) * Math.PI) : 0)); g.drawImage(c, -s / 2, -s / 2, s, s); g.restore(); }
    // the burrow: a warm round room, Lucky under the way down
    const top = roomTop(), h = H - top, cx = X(G.h);
    const lamp = g.createRadialGradient(cx, top + h * 0.35, 8, cx, top + h * 0.45, W * 0.62); lamp.addColorStop(0, '#FFD58A'); lamp.addColorStop(0.45, '#C27A3E'); lamp.addColorStop(1, '#5B2F1C');
    g.fillStyle = lamp; rrect(g, 12, top + 6, W - 24, h + 40, 40); g.fill();
    g.fillStyle = '#FFD58A'; g.beginPath(); g.ellipse(cx, top + 9, 10.5 * u, 9, 0, 0, 7); g.fill();
    g.fillStyle = '#7A4526'; g.fillRect(12, H - 16, W - 24, 20);
    const side = G.h > 50 ? 0.2 : 0.8, q = Math.min(h * 0.62, 88);
    A.emoji('🧺', W * side, H - 8 - q * 0.42, q);
    for (let i = 0; i < Math.min(5, came); i++) A.emoji('🥕', W * side + (i - 2) * q * 0.11, H - 8 - q * (0.62 + (i % 2) * 0.05), q * 0.4, { rot: (i - 2) * 0.25 });
    const im = sad > 0 ? me.sad : face > 0 || over ? me.happy : me.ok, s = Math.min(h * 1.0, 150), hop = over ? Math.abs(Math.sin(A.t * 9)) * 10 : 0, k = Math.sin(chew * 12) * 0.03 * chew;
    g.fillStyle = '#0000004d'; g.beginPath(); g.ellipse(cx, H - 9, s * 0.4, s * 0.07, 0, 0, 7); g.fill();
    if (im.complete) { g.save(); g.translate(cx + (sad > 0 ? Math.sin(A.t * 50) * 3 : 0), H - 8 - hop); g.scale(1 + k, 1 - k); paintMe(g, im, -s / 2, -s * 1.02, s, s * 1.05); g.restore(); }
    hints(dt);
    g.restore();
    if (!over) hud();
  };
  dig.said = false;
  A.start();
  setTimeout(() => { if (!played && !ended) ctx.speak?.(DIG_LINES.start); }, 500);
  return { cleanup: A.cleanup, stop: () => { A.cleanup(); return points + (over ? 0 : worth()); } };
}
