// (what `g` can do: js/tgames.js)
// Dance-off: three short tunes, and she plays them. The steps slide down three lanes to a line, a tap on their pad in time
// sounds the next note of the tune, and Lucky and Tali dance it. The drum goes on whatever happens: a missed step is a
// hole in the melody, nothing more. A row of hits lights the disco floor. A hand plays the first bar till she knows how; on
// the first step it helps again, once, when she has lost the beat.
//
// Time: everything is counted on one clock (pos, seconds of the song). The drum is given to sound.js a moment ahead when
// it can take it (later(delay, fn)), else it is struck by a timer; a tap is compared with the moment of the beat, and
// lateness is forgiven more than haste, because sound and glass are late themselves. Somebody who is always late by the
// same bit (headphones) is waited for (lag).
import { watchAway, countIn } from './gamekit.js';
import * as sound from './sound.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);

// ---------- the tunes ----------
// A bar is eight letters, half a beat each: a letter is a note (c d e f g a b, C an octave up, l the g below), - holds it,
// . is a rest. lanes: which pad each note is on (up in the tune is to the right). bass: a root for every bar
const TUNES = {
  ode: { bars: 'e---e---|f---g---|g-f-e-d-', lanes: '00122100', end: 'c---', bass: 'ccgc' },
  bridge: { bars: 'g-a-g-f-|e-f-g---|d-e-f---', lanes: '1210012012', end: 'e-f-g---', bass: 'ccgc' },
  farm: { bars: 'C-C-C-g-|a-a-g---|e-e-d-d-', lanes: '22201102211', end: 'c---', bass: 'cfgc' },
  roach: { bars: '.....ccc|f--a-ccc|f--a----', lanes: '0001200012', end: 'f---', bass: 'cffc' },
  jacques: { bars: 'e-f-g---|gagfe-c-|c-l-c---', lanes: '012121010202', end: 'C---', bass: 'cccc' },
  cancan1: { bars: 'd-f-e-d-|g---g---|g-a-e-f-', lanes: '0110221201', end: 'd---d---', bass: 'gcgg' },
  cancan2: { bars: 'd-f-e-d-|g---g---|gaefd-d-', lanes: '021022120100', end: 'C-C-C---', bass: 'gcgc' },
  cancan3: { bars: 'dfedg-g-|gaefd-d-|dfedC---', lanes: '02102212010002102', end: 'C-C-C---', bass: 'gccc' },
};
const HZ = { l: 392 / 2, c: 261.6, d: 293.7, e: 329.6, f: 349.2, g: 392, a: 440, b: 493.9, C: 523.3 };
// each step quicker, with more half beats in it. two, three: the share of the points for so many stars
export const SETS = [
  { bpm: 90, songs: ['ode', 'bridge', 'cancan1'], two: 0.55, three: 0.86 },
  { bpm: 100, songs: ['farm', 'roach', 'cancan2'], two: 0.58, three: 0.92 },
  { bpm: 115, songs: ['roach', 'jacques', 'cancan3'], two: 0.62, three: 0.95 },
];
// The whole song of a step: { beat, notes: [{ t, lane, hz, song }], sounds: [{ t, s, hz }] (the band), turns: [when each
// tune is over], first: when the demo bar begins, end }. mirror: tunes with left and right changed over
export function chart(step, mirror = []) {
  const S = SETS[step - 1], beat = 60 / S.bpm, bar = beat * 4, notes = [], sounds = [], turns = [];
  const drum = (n, bass, fill) => { // one bar of the band
    const t = n * bar, on = (b, s, hz) => sounds.push({ t: t + b * beat, s, hz });
    on(0, 'kick'); on(1, 'clap'); on(2, 'kick'); on(3, 'clap'); for (const b of [0.5, 1.5, 2.5, 3.5]) on(b, 'tick');
    if (bass) { on(0, 'note', bass / 2); on(2, 'note', (bass * 1.5) / 2); }
    if (fill) { on(2.5, 'clap'); on(3.5, 'clap'); }
  };
  const read = (str, t0, put) => { const u = str.replaceAll('|', ''); [...u].forEach((ch, i) => { if (HZ[ch]) put(t0 + i * beat / 2, HZ[ch] * 2); }); };
  drum(0, HZ.c); drum(1, HZ.g, true);
  [[0, 'c'], [1, 'e'], [2, 'g'], [1, 'e']].forEach(([lane, k], i) => notes.push({ t: bar + i * beat, lane, hz: HZ[k] * 2, demo: true, song: -1 }));
  let n = 2;
  S.songs.forEach((id, song) => {
    const T = TUNES[id], len = T.bars.split('|').length; let k = 0;
    for (let i = 0; i <= len; i++) drum(n + i, HZ[T.bass[i]] || HZ.c, i === len);
    read(T.bars, n * bar, (t, hz) => { const l = +T.lanes[k++]; notes.push({ t, lane: mirror[song] ? 2 - l : l, hz, song }); });
    read(T.end, (n + len) * bar, (t, hz) => sounds.push({ t, s: 'note', hz }));
    n += len; turns.push(n * bar); n++;
  });
  sounds.sort((a, b) => a.t - b.t);
  return { beat, notes, sounds, turns, first: bar, end: n * bar };
}
// How a tap was: d is how late it came (s), early below nought. 2 perfect, 1 good, 0 not this one
export const judge = (d) => (d >= -0.07 && d <= 0.11 ? 2 : d >= -0.14 && d <= 0.18 ? 1 : 0);
// the share of the points: a good step is nearly a perfect one; tapping about for nothing costs, the first two times it doesn't
export const share = (perfect, good, stray, all) => clamp((perfect + good * 0.7 - Math.max(0, stray - 2) * 0.25) / all, 0, 1);
export const starsFor = (p, step) => (p >= SETS[step - 1].three ? 3 : p >= SETS[step - 1].two ? 2 : 1);

// a finer number for the last step: how near the beat each hit was (d, s), 1 to a half
export const fine = (d) => 1 - 0.5 * Math.min(1, Math.abs(d - 0.02) / 0.16);

// ---------- the game ----------
const PATHS = [['M38 24a14 14 0 1 1-5-10.7', 'M35 5v10H25'], ['M24 41V10M11 22 24 8l13 14'], ['M5 26c5-13 10-13 15 0s10 13 15 0c2-5 5-8 8-8']];
const COLORS = ['#4DA3FF', '#FF5FA2', '#FFB21A'], DARK = ['#1F5FB4', '#B52A69', '#B36F00'], PALE = ['#BBDCFF', '#FFC3DC', '#FFE3A3'], MOVES = ['tgdSpin', 'tgdJump', 'tgdWave'];
let lag = 0; // how late she is as a rule (s); it stays from one dance to the next

export const dance = {
  id: 'dance', e: '💃', num: 'pct', name: ['Танцевальный баттл', 'Dance-off'], hint: ['Жми, когда кружок дойдёт до линии', 'Tap when the step hits the line'], tip: ['Слушай барабан и жми вместе с ним. Лишние нажатия мешают!', 'Listen to the drum and tap along. Extra taps only get in the way!'],
  up: [['🎵 ⚡', 'Мелодия быстрее.', 'A quicker tune.'], ['🎵 🎵 ⚡', 'Ещё быстрее, и шаги парами!', 'Quicker still, with double steps!']],
  run(g) {
    const S = chart(g.step, [0, 1, 2].map(() => Math.random() < 0.5)), { beat, notes, sounds, turns } = S, lead = beat * 2.2, mine = notes.filter((n) => !n.demo);
    const got = [], parts = [], words = [], flash = [0, 0, 0], tiles = Array.from({ length: 21 }, () => 0);
    let perfect = 0, good = 0, stray = 0, row = 0, best = 0, miss = 0, turn = 0, told = 0, lastBeat = -1, over = false, lastHit = -9, light = 0, sum = 0, lost = 0, helped = false; // sum: of the fine ones; lost: misses in a row
    g.stage('disco'); g.luckyGo(31, 0, 500); g.dogGo(72, 0, 500);
    const pads = g.buttons(PATHS.map((d, i) => ({ html: `<svg viewBox="0 0 48 48">${d.map((p) => `<path d="${p}"/>`).join('')}</svg>`, cls: 'tg-pad', color: COLORS[i], tap: (e) => press(i, e) })));
    const floor = g.put('<canvas></canvas>', 50, 0, { cls: 'tg-floor' }), cv = floor.firstChild, x = cv.getContext('2d'), scene = g.layer.parentNode;
    scene.style.setProperty('--beat', beat + 's');
    // ---- the lie of the land: pads, line, the far edge of the floor where the two of them stand
    // (the picture of the world moves a little and is a little larger than the glass: so does the canvas, with a margin)
    let W, H, X, half, yh, yt, yv, cx, dpr, art, heads; const M = 28;
    const size = () => {
      const f = floor.getBoundingClientRect(), z = f.width / floor.offsetWidth || 1, r = pads.map((p) => p.getBoundingClientRect()), l = document.querySelector('#lucky').getBoundingClientRect(), under = Math.max(0, innerHeight - f.bottom) / z + M, Y = (y) => (y - f.bottom) / z + H - under;
      dpr = Math.min(devicePixelRatio || 1, 2); W = floor.offsetWidth; H = Math.ceil(f.bottom / z + M + under);
      cv.width = (W + 2 * M) * dpr; cv.height = H * dpr; cv.style.cssText = `width:${W + 2 * M}px;height:${H}px;left:${-M}px;bottom:${-under}px`;
      X = r.map((q) => (q.left + q.width / 2 - f.left) / z); half = (X[2] - X[0]) / 4; cx = X[1]; yh = Y(r[0].top - 30);
      yt = clamp(Y(l.bottom) - 24, H * 0.42, yh - 120); yv = 2 * yt - yh; heads = Y(l.top);
      art = COLORS.map((c, i) => puck(i, half * 1.42 * dpr));
    };
    // a step: a thick round tile with its sign on it, lying on the floor
    const puck = (i, w) => {
      const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = Math.ceil(w); c.height = Math.ceil(w * 0.78);
      const r = w / 2 - 2, e = (y, k, f) => { q.fillStyle = f; q.beginPath(); q.ellipse(w / 2, y, r * k, r * k * 0.64, 0, 0, 7); q.fill(); };
      e(w * 0.44, 1, DARK[i]); q.fillStyle = DARK[i]; q.fillRect(w / 2 - r, w * 0.33, r * 2, w * 0.11); e(w * 0.33, 1, '#fff'); e(w * 0.33, 0.9, COLORS[i]);
      q.save(); q.translate(w / 2, w * 0.33); q.scale(w / 48 * 0.52, w / 48 * 0.52 * 0.72); q.translate(-24, -24); q.lineWidth = 6.5; q.lineCap = q.lineJoin = 'round'; q.strokeStyle = '#fff'; PATHS[i].forEach((p) => q.stroke(new Path2D(p))); q.restore();
      return c;
    };
    const k = (p) => 1 / (1 + p), at = (lane, p) => { const s = k(p); return [cx + (lane - 1) * half * 2 * s, yv + (yh - yv) * s, s]; }; // p: 1 at the far edge, 0 on the line

    // ---- the clock. It stands while the app is covered; after 3, 2, 1 it goes on two beats earlier
    let base = performance.now() + 900, held = null, ei = 0, uncount = null; const strikes = new Set();
    // she knows how it goes: the band plays one bar, not two, and nobody shows her
    if (g.known) { base -= S.first * 1000; while (sounds[ei].t < S.first) ei++; notes.forEach((n) => { if (n.demo) n.done = 2; }); }
    const pos = (now = performance.now()) => (held !== null ? held : (now - base) / 1000);
    const watch = watchAway((away) => {
      if (!cv.isConnected) return watch.stop();
      uncount?.(); uncount = null;
      if (away) { if (held === null) held = pos(); strikes.forEach(clearTimeout); strikes.clear(); return; }
      const all = g.full('', ''), stop = countIn(all, g.sfx, () => { uncount = null; all.remove(); const t = Math.max(-0.5, held - beat * 2); held = null; base = performance.now() - t * 1000; while (ei > 0 && sounds[ei - 1].t > t) ei--; }); uncount = () => { stop(); all.remove(); };
    });
    const play = (q) => { const f = g.sfx[q.s]; if (f) f(q.hz); };
    const band = (t) => {
      while (ei < sounds.length && sounds[ei].t < t + 0.14) {
        const q = sounds[ei++], ms = Math.max(0, (q.t - t) * 1000);
        if (sound.later) sound.later(ms / 1000, () => play(q)); else { const id = setTimeout(() => { strikes.delete(id); play(q); }, ms); strikes.add(id); }
      }
    };

    // ---- a tap
    const press = (lane, e) => {
      if (over || held !== null) return;
      // the moment of the touch itself, when the event knows it
      const now = performance.now(), ago = e?.isTrusted ? now - e.timeStamp : 0, t = pos(ago > 0 && ago < 120 ? e.timeStamp : now);
      lit(lane); hand(false);
      const free = notes.filter((n) => !n.done && !n.demo), n = free.find((q) => q.lane === lane && judge(t - q.t - lag));
      if (!n) {
        // nothing there: the bar of the hand and a tap just for fun are free
        g.sfx.tap();
        if (t > turns[0] - 13 * beat && free.length && free[0].t - t < beat * 1.6 && free[0].song === turn) { stray++; if (free.some((q) => judge(t - q.t - lag))) row = 0; }
        return;
      }
      const d = t - n.t, q = judge(d - lag);
      sum += fine(d - lag); lost = 0;
      lag = clamp(lag + (d - lag) * 0.1, 0, 0.12);
      n.done = q; if (q === 2) perfect++; else good++;
      row++; best = Math.max(best, row); miss = 0; lastHit = t; if (row === 4) { face('laugh'); g.learn(); }
      g.sfx.note(n.hz); if (row % 8 === 0) g.sfx.sparkle();
      flash[lane] = 1; for (let r = 0; r < 7; r++) tiles[r * 3 + lane] = Math.max(tiles[r * 3 + lane], 1 - r * 0.1);
      const [px, py] = at(lane, 0); burst(px, py, lane, q === 2 ? 11 : 6);
      words.push({ x: px, y: py - 34, l: 0.7, t: q === 2 ? 'Perfect!' : d - lag < 0 ? 'Early' : d - lag > 0.05 ? 'Late' : 'Good!', c: q === 2 ? '#FFF08A' : '#FFFFFF', s: q === 2 ? 23 : 18 });
      step(lane);
      if (row === 10 && t - told > 9) { told = t; g.say('lucky', 'tgDanceFire'); }
    };
    let mood = 'happy'; const face = (f) => { mood = f; g.pose(f, beat * 9000); }; // (said again every two bars, so it doesn't stay on him after the game)
    // both of them dance it
    const step = (lane, quick = 1) => { const ms = beat * 1000 * quick; g.pose(null, 0, MOVES[lane], ms); g.dogDo(MOVES[lane], ms); };
    const lit = (i) => { pads[i].classList.add('on'); clearTimeout(pads[i].t); pads[i].t = setTimeout(() => pads[i].classList.remove('on'), 130); };
    const burst = (px, py, lane, n) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(60, 210); parts.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 120, l: 0.6, c: i % 3 ? COLORS[lane] : '#fff', r: rnd(2, 5) }); } };
    // anywhere on the floor is as good as the pad below it
    floor.addEventListener('pointerdown', (e) => { const r = floor.getBoundingClientRect(), y = e.clientY - cv.getBoundingClientRect().top; if (y < yt + 40) return; e.stopPropagation(); e.preventDefault(); press(clamp(Math.floor((e.clientX - r.left - (cx - half * 3)) / (half * 2)), 0, 2), e); });

    // ---- the hand that plays the first bar, and two steps later on when she needs it
    const finger = g.full('tgd-hand off', '<b>👆</b>'); let shows = !g.known, placed = false; // (not seen till it has its place)
    const hand = (on) => { if (shows !== on) { shows = on; finger.classList.toggle('off', !on); } };
    const point = (lane, tap) => { const r = pads[lane].getBoundingClientRect(), o = finger.getBoundingClientRect(), b = finger.firstChild; if (!placed) b.style.transition = 'none'; b.style.left = r.left - o.left + r.width / 2 + 'px'; b.style.top = r.top - o.top + r.height * 0.55 + 'px'; if (!placed) { placed = true; void b.offsetWidth; b.style.transition = ''; finger.classList.toggle('off', !shows); } if (tap) { b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap'); } };

    // ---- the floor, the steps, the lights
    const quad = (a, b, p, q) => { const A = at(a, p), B = at(b, p), C = at(b, q), D = at(a, q); x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.lineTo(C[0], C[1]); x.lineTo(D[0], D[1]); x.closePath(); };
    let grd = null;
    const ball = (() => { const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = c.height = 132; for (let j = 0; j < 11; j++) for (let i = 0; i < 13; i++) { const v = (j + 0.5) / 11 * 2 - 1, w = Math.sqrt(1 - v * v), u = Math.sin(((i + 0.5) / 13 - 0.5) * Math.PI), s = (i * 7 + j * 5) % 6; q.fillStyle = ['#8FA7D8', '#C9D8F5', '#FFFFFF', '#A9B9E2', '#7C8FC4', '#E3D3F7'][s]; const h = 11, l = Math.max(2, Math.cos(((i + 0.5) / 13 - 0.5) * Math.PI) * 15 * w); q.fillRect(66 + u * 62 * w - l / 2, 66 + v * 62 - h / 2 + 0.5, l - 1, h - 1); } return c; })();
    const paint = (t, dt) => {
      const b = t / beat, ph = b - Math.floor(b), pulse = Math.exp(-ph * 5), lvl = over ? 3 : row >= 16 ? 3 : row >= 9 ? 2 : row >= 4 ? 1 : 0;
      light += (lvl - light) * Math.min(1, dt * 4);
      x.setTransform(dpr, 0, 0, dpr, M * dpr, 0); x.clearRect(-M, 0, W + 2 * M, H);
      // the world goes a little dark, so the lights are seen
      if (!grd || grd.h !== H) { grd = x.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#2A1656b8'); grd.addColorStop(0.55, '#3B1D6B8c'); grd.addColorStop(1, '#1B0F3Ae0'); grd.h = H; }
      x.fillStyle = grd; x.fillRect(-M, 0, W + 2 * M, H);
      // the mirror ball, its spots on the walls and its beams
      const by = M + (H - 2 * M) * 0.185, br = Math.min(33, W * 0.085, (H - 2 * M) * 0.04);
      if (light > 0.4) { const n = 14; for (let i = 0; i < n; i++) { const a = i * 2.4 + t * (0.5 + (i % 3) * 0.12), d = 0.24 + (i % 5) * 0.13; x.globalAlpha = Math.min(0.5, light * 0.17) * (0.7 + 0.3 * Math.sin(t * 3 + i)); x.fillStyle = PALE[i % 3]; x.beginPath(); x.ellipse(W / 2 + Math.cos(a) * W * d, by + (0.6 + Math.sin(a * 0.7)) * yt * 0.36, 11 + (i % 3) * 4, 7 + (i % 3) * 2, a, 0, 7); x.fill(); } }
      if (light > 1.4) for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + Math.sin(t * 1.1 + i * 1.7) * 1.05; x.globalAlpha = 0.12 * (light - 1); x.fillStyle = COLORS[i % 3]; x.beginPath(); x.moveTo(W / 2, by); x.lineTo(W / 2 + Math.cos(a - 0.13) * H * 0.75, by + Math.sin(a - 0.13) * H * 0.75); x.lineTo(W / 2 + Math.cos(a + 0.13) * H * 0.75, by + Math.sin(a + 0.13) * H * 0.75); x.fill(); }
      x.globalAlpha = 1; x.strokeStyle = '#D9D2F0'; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2, 0); x.lineTo(W / 2, by - br); x.stroke();
      x.save(); x.translate(W / 2, by); x.drawImage(ball, -br, -br, br * 2, br * 2); x.globalAlpha = 0.35 + 0.3 * Math.sin(t * 5); x.fillStyle = '#fff'; x.beginPath(); x.arc(Math.sin(t * 1.6) * br * 0.5, -br * 0.35, br * 0.16, 0, 7); x.fill(); x.restore();
      // the tiles: dark glass; with a row of hits they light up on the beat, each time others
      const B = Math.floor(b);
      for (let r = 6; r >= 0; r--) for (let l = 0; l < 3; l++) {
        const i = r * 3 + l, p0 = r ? -0.32 + r * 0.19 : -0.5, p1 = Math.min(1, -0.13 + r * 0.19), on = (r + l + B) % 2 === 0;
        tiles[i] = Math.max(0, tiles[i] - dt * 2.6);
        quad(l - 0.5, l + 0.5, p0, p1);
        x.globalAlpha = 0.86; x.fillStyle = '#2C1950'; x.fill();
        const a = Math.max(tiles[i] * 0.75, on ? Math.min(0.85, light * 0.3) * (0.45 + 0.55 * pulse) : 0, over && !on ? 0.35 : 0);
        if (a > 0.01) { x.globalAlpha = a; x.fillStyle = COLORS[light > 1.5 ? (r + l * 2 + B) % 3 : l]; x.fill(); }
        x.globalAlpha = 0.34 + 0.12 * light; x.strokeStyle = '#B79BEA'; x.lineWidth = 1.2; x.stroke();
      }
      // the beat goes over the floor
      for (let n = Math.ceil(b); n < b + 2.2; n++) { const p = (n * beat - t) / lead, A = at(-0.5, p), D = at(2.5, p); x.globalAlpha = 0.5 * (1 - p * 0.7); x.strokeStyle = '#fff'; x.lineWidth = n % 4 ? 1.4 : 3; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(D[0], D[1]); x.stroke(); }
      // the line: three rings, breathing with the drum
      const L0 = at(-0.5, 0), L1 = at(2.5, 0); x.globalAlpha = 0.95; x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(L0[0], yh); x.lineTo(L1[0], yh); x.stroke();
      for (let l = 0; l < 3; l++) {
        flash[l] = Math.max(0, flash[l] - dt * 4); const [px, py] = at(l, 0), rr = half * (0.74 + 0.05 * pulse + flash[l] * 0.22);
        x.globalAlpha = 0.85; x.fillStyle = '#1D1038'; x.beginPath(); x.ellipse(px, py, rr, rr * 0.64, 0, 0, 7); x.fill();
        x.globalAlpha = 1; x.lineWidth = 4 + flash[l] * 5; x.strokeStyle = flash[l] > 0.05 ? '#fff' : COLORS[l]; x.stroke();
      }
      // the steps, the far ones first
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i], p = (n.t - t) / lead; if (n.done > 0 || p > 1 || p < -0.4) continue;
        const [px, py, s] = at(n.lane, p), im = art[n.lane], w = (im.width / dpr) * s, h = (im.height / dpr) * s;
        x.globalAlpha = n.done === 0 ? 0.35 : Math.min(1, (1 - p) * 6); x.drawImage(im, px - w / 2, py - h * 0.5, w, h);
      }
      for (const q of parts) { q.l -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 420 * dt; x.globalAlpha = clamp(q.l / 0.6, 0, 1); x.fillStyle = q.c; x.beginPath(); x.arc(q.x, q.y, q.r, 0, 7); x.fill(); }
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      const text = (s, tx, ty, px, c, a) => { x.globalAlpha = a; x.font = `900 ${px}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`; x.lineWidth = 5; x.strokeStyle = '#2A1656'; x.strokeText(s, tx, ty); x.fillStyle = c; x.fillText(s, tx, ty); };
      for (const q of words) { q.l -= dt; q.y -= 46 * dt; text(q.t, clamp(q.x, 46, W - 46), q.y, q.s, q.c, clamp(q.l / 0.35, 0, 1)); }
      if (row >= 4 && !over) text('×' + row, W * 0.565, H < 760 ? heads + 48 : heads - 8, 27 + 8 * pulse * (t - lastHit < beat ? 1 : 0), '#FFF08A', 1);
      x.globalAlpha = 1;
      for (const list of [parts, words]) for (let i = list.length - 1; i >= 0; i--) if (list[i].l <= 0) list.splice(i, 1);
    };

    // ---- the song goes on
    const tuneOver = () => { // one of the three is over: how it went
      const of = mine.filter((n) => n.song === turn), p = of.reduce((s, n) => s + (n.done === 2 ? 1 : n.done === 1 ? 0.7 : 0), 0) / of.length;
      const st = starsFor(p, g.step); got.push(st === 3 ? true : st === 2 ? 'half' : false); turn++; g.dots(3, turn, got);
      if (turn === 3) g.keep(starsFor(share(perfect, good, stray, mine.length), g.step), Math.round(clamp((sum - Math.max(0, stray - 2) * 0.25) / mine.length, 0, 1) * 100));
      if (st > 1) { g.sfx.sparkle(); g.hearts(...g.luckyAt(0.5, 0.15), 3); }
      if (turn < 3) { g.popUp(st === 3 ? '🤩' : st === 2 ? '👏' : '💪', g.W / 2, g.H * 0.3, 1000, 64, 'pop-rise'); if (st === 3) { told = pos(); g.say('dog', 'tgDanceWow'); } }
    };
    const finale = () => {
      over = true; watch.stop(); g.turn(false); g.sfx.disco(); g.pose('laugh', 4000); g.say('lucky', 'tgDanceAll');
      g.every(beat * 1000, () => { g.dogDo(MOVES[Math.floor(rnd(0, 3))], beat * 950); for (let l = 0; l < 3; l++) { const [px, py] = at(l, rnd(0, 0.6)); burst(px, py, l, 9); flash[l] = 1; } });
      g.fxAt(g.W / 2, g.H * 0.4, ['🎵', '🎶', '✨'], 9, 'spark');
      g.at(2600, () => { scene.style.removeProperty('--beat'); g.done(); });
    };
    g.dots(3, 0, got);
    let said = false, free = false, sized = 0;
    g.tick((dt) => {
      const t = pos();
      if (!sized || (sized < 40 && ++sized % 8 === 0)) { sized ||= 1; size(); } // they are still on their way to their places
      if (held === null && !over) {
        band(t);
        if (!said && t > -0.4) { said = true; face('happy'); if (!g.known) { g.say('dog', 'tgDanceShow'); point(0); } }
        const n = Math.floor(t / beat);
        if (n !== lastBeat) { lastBeat = n; if (n > 0 && n % 8 === 0) face(mood); if (n >= 0 && t - lastHit > beat * 0.9) { g.pose(null, 0, 'tgdBob', beat * 900); g.dogDo('tgdBob', beat * 900); } }
        for (const q of notes) {
          if ((q.demo || (q.help && shows)) && !q.done) { // the hand plays these (done 3: not hers, and not missed)
            if (!q.near && q.t - t < beat * 0.8) { q.near = 1; if (shows) point(q.lane); }
            if (t >= q.t) { q.done = q.demo ? 2 : 3; if (shows) point(q.lane, true); lit(q.lane); flash[q.lane] = 1; g.sfx.note(q.hz); step(q.lane); const [px, py] = at(q.lane, 0); burst(px, py, q.lane, 6); if (q.help > 1) g.at(500, () => hand(false)); }
          } else if (!q.demo && q.done === undefined && t - q.t - lag > 0.18) {
            q.done = 0; if (row >= 4) face('happy'); row = 0; miss++; lost++;
            if (g.step < 2 && lost === 6 && !helped) { const two = notes.filter((n) => n.done === undefined && n.t - t > beat).slice(0, 2); if (two.length > 1) { helped = true; two.forEach((n, i) => { n.help = i + 1; }); point(two[0].lane); hand(true); } }
            if (miss === 4 && t - told > 9) { told = t; miss = 0; g.pose('surprised', 1400, 'spinout', 900); g.at(1450, () => face(mood)); g.say('lucky', 'tgDanceOops'); }
          }
        }
        if (!free && t > S.first + beat * 3.3) { free = true; hand(false); g.turn(true); g.count('GO!'); }
        if (turn < 3 && t > turns[turn] + 0.05) tuneOver();
        if (turn === 3 && t > turns[2] + beat * 2.5) finale();
      }
      paint(t, held === null ? dt : 0);
    });
    g.peek({ kind: 'dance', pos, notes, beat, press, turns, lanes: () => X, get score() { return { perfect, good, stray, row, best, all: mine.length, share: share(perfect, good, stray, mine.length), lag, over }; }, line: () => yh });
  },
};
