// Carrot Tunnels: the carrots are up in the earth, Lucky is down in his burrow. She digs with her finger, and what is
// round rolls down the way she has made: carrots to Lucky, gems to pick up on the way, onions to keep away from him.
// Four boards a game, no clock; the next game goes on from the board after (the boards and how things roll: digboard.js).
//   dig(ctx) → { stop() → points, cleanup() }; a board is worth up to 100 points
import { core, playSfx, clamp, peek, rrect } from './arcade.js';
import { bake, paint as paintMe, image, sprite } from './gamekit.js'; // (paint() below is the earth's)
import { board, Ground, BALL, DIG, FLOOR } from './digboard.js';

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
  let n = ctx.at || 0, played = 0, points = 0, G = null, u = 4, X0 = 0, Y0 = 0, ended = false, face = 0, sad = 0, over = 0, came = 0, digs = 0, idle = 0, chew = 0, from = null, slide = 0, heard = 170;
  let layers = null, sprites = {};
  const again = document.createElement('button');
  again.className = 'dg-again'; again.setAttribute('aria-label', 'start this board again'); again.textContent = '↺';
  stage.appendChild(again);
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
    G.cuts = [];
    const pocket = ([x, y, k]) => { const r = k > 4 ? 10.5 : k > 2 ? 9 : k > 1 ? 7.4 : 5.4; G.cuts.push([x, y, x, y, r]); };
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
    if (had > 3) { digs += had / 40; if (Math.random() < 0.4) A.burst(X(b[0]), Y(b[1]), [C[0], C[2]], 2, { speed: 90, size: 14, life: 0.45, gravity: 600 }); if ((heard += had) > 170) { heard = 0; playSfx(ctx, 'dig'); } }
  };
  game.down = (x, y) => { if (over || slide) return; idle = 0; from = at(x, y); if (y > Y0 - 12) cutTo(from, from); };
  game.move = (x, y) => { if (!from || over || !A.down) return; idle = 0; const to = at(x, y); if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.7) return; cutTo(from, to); from = to; };
  game.up = () => { from = null; };
  game.lead = (x, y) => { if (from) from = at(x, y); };
  again.onclick = () => { if (over) return; ctx.sfx.tap(); load(); };
  peek(() => ({ kind: 'dig', A, G, points, n, over, slide, X, Y, DIG }));

  game.frame = (dt) => {
    const { g, W, H } = A;
    idle += dt; face -= dt; sad -= dt; chew = Math.max(0, chew - dt * 3); slide = Math.max(0, slide - dt * 1.6);
    G.step(dt);
    for (const e of G.events.splice(0)) {
      const x = X(e.x), y = Y(e.y);
      if (e.t === 'gem') { playSfx(ctx, 'sparkle'); A.burst(x, y, ['#9BE7FF', '#FFFFFF', '#5BC8F5'], 14); A.burst(x, y - 14, [ctx.skin.gem], 1, { speed: 30, size: 26, gravity: -60 }); face = 0.7; }
      else if (e.t === 'carrot') { came++; playSfx(ctx, 'crunch'); face = 0.9; chew = 1; A.burst(X(G.h), roomTop() + 12, ['#FFA94D', '#FFFFFF', '#8CE07A'], 8, { speed: 120 }); }
      else if (e.t === 'onion') { sad = 1.8; face = 0; playSfx(ctx, 'bonk'); A.float(X(G.h), roomTop() - 8, '−15', '#FF9C9C', 28); if (!dig.said) { dig.said = true; ctx.speak?.(DIG_LINES.onion); } }
      else if (e.t === 'spring') playSfx(ctx, 'boing');
    }
    if (G.done && !over) {
      const w = worth(); points += w; over = 2.1; played++; n++; ctx.keepAt?.(n); hud.now = ''; ctx.info(`⭐ ${points} &nbsp;${played}/${ROUNDS}`);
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
    for (const [x, y] of G.b.m || []) { const s = 13 * u; if (mush.complete && mush.naturalWidth) g.drawImage(mush, X(x) - s / 2, Y(y) - s * 0.42, s, s * mush.naturalHeight / mush.naturalWidth); else A.emoji('🍄', X(x), Y(y) + 2 * u, 11 * u); }
    for (const b of G.balls) { const c = sprites[b.kind], s = BALL * 2 * u * (b.kind === 'carrot' ? 1.62 : 1.43); g.save(); g.translate(X(b.x), Y(b.y)); g.rotate(b.a); g.drawImage(c, -s / 2, -s / 2, s, s); g.restore(); }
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
    // carrots have fallen where they can't go on, and she has stopped: the board can be started again
    const lost = !over && !A.down && idle > 6 && digs > 0.5 && G.balls.every((b) => b.still > 1 || b.rest > 3 || b.tries > 1) && G.balls.some((b) => b.kind === 'carrot' && b.y > b.from + 14);
    if (lost !== again.classList.contains('stuck')) again.classList.toggle('stuck', lost);
    if (lost) { const r = again.getBoundingClientRect(), q = stage.getBoundingClientRect(); A.emoji('👆', r.left - q.left + r.width / 2 + 8, r.bottom - q.top + 16 + Math.sin(A.t * 5) * 5, 44); }
    // a finger shows how, at first and when she has not dug for a while
    else if (!over && !A.down && ((digs < 1 && A.t > 0.8) || idle > 18) && G.balls.some((b) => b.kind === 'carrot')) {
      const b = G.balls.filter((x) => x.kind === 'carrot').sort((x, y) => y.y - x.y)[0], t = (A.t % 2.4) / 2.4, e = Math.min(1, t * 1.25), ex = e * e * (3 - 2 * e), y1 = Math.min(FLOOR - 14, b.y + (digs ? 22 : 60));
      A.emoji('👆', X(b.x + (G.h - b.x) * ex * (digs ? 0.3 : 0.7)) + 6, Y(b.y + 3 + (y1 - b.y - 3) * ex) + 16, 42, { alpha: t > 0.86 ? (1 - t) / 0.14 : Math.min(1, t * 6) });
    }
    g.restore();
    if (!over) hud();
  };
  dig.said = false;
  A.start();
  setTimeout(() => { if (!played && !ended) ctx.speak?.(DIG_LINES.start); }, 500);
  return { cleanup: A.cleanup, stop: () => { A.cleanup(); return points + (over ? 0 : worth()); } };
}
