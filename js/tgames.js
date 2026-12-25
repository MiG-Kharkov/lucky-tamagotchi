// Lucky and Tali play together: eight short games in the world itself, and the child takes part in each. The bars step
// aside, what to do stands at the top, and the friends run about in the depth of the picture.
// "🐾 Play together" offers a game (new ones first); main.js runs it with playTogether(game, api). A game is
// run(g), where g is the stage:
//   g.W, g.H             the scene's size, px;  g.wide   she can turn the camera
//   g.put(html, pct, far, { cls, w, tap })   a thing on the ground: pct % across, far 0 (near) … 1.5 (far off), w its
//                        width near by, in Tali's widths;  g.place(el, pct, far, lift)   moves it
//   g.glide(el, from, to, ms, { arc, spin, then })   it flies from [pct, far] to [pct, far]
//   g.dogGo(pct, far, ms, then), g.luckyGo(pct, far, ms)   they run there;  g.dogDo(cls, ms), g.pose(face, ms, cls, ms)
//   g.dogAt(fx, fy), g.luckyAt(fx, fy)   a point on them, px;  g.carry(emoji | null)   what Tali has in his mouth
//   g.pad({ down, move, up })   feels the finger all over the scene;  g.hand([[x, y], …], ms)   shows the gesture
//   g.buttons([{ html, cls, tap }])   big buttons in the place of the bar;  g.dots(n, i, ok)   how many rounds are left
//   g.say(who, key), g.at(ms, fn), g.every(ms, fn), g.tick(fn(dt)), g.sfx, g.fly, g.popUp, g.fxAt, g.hearts
//   g.done(stars)        the game is over (0–3 stars: how well it went; every game gives something)
import { enrich, pictureOf } from './icons.js';
import { image, sprite } from './gamekit.js';
import { lane, band, path, runner, shadow, canRun } from './lane.js';
import { landOf } from './dig.js';
import { SPRITES } from './sprites.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
// a rendered picture when there is one, else a drawing
const art = (dir, id, svg) => (SPRITES[dir]?.[id] ? `<img src="img/${dir}/${id}.webp" alt="" draggable="false">` : svg);
const BUSH = '<svg viewBox="0 0 120 100"><ellipse cx="60" cy="96" rx="52" ry="5" fill="#000" opacity=".14"/><g fill="#4CA64C"><circle cx="32" cy="64" r="29"/><circle cx="64" cy="42" r="37"/><circle cx="92" cy="66" r="26"/><rect x="8" y="62" width="106" height="33" rx="15"/></g><g fill="#7FD183"><circle cx="40" cy="48" r="9"/><circle cx="74" cy="32" r="11"/><circle cx="90" cy="58" r="7"/></g></svg>';
const MOUND = '<svg viewBox="0 0 100 53"><ellipse cx="50" cy="49" rx="48" ry="4" fill="#000" opacity=".14"/><path d="M4 49 Q20 8 50 6 Q80 8 96 49Z" fill="#8F5E3A"/><path d="M22 30 Q34 14 50 13 Q64 14 74 26" stroke="#B98557" stroke-width="5" fill="none" stroke-linecap="round"/></svg>';
const HOLE = '<svg viewBox="0 0 100 40"><ellipse cx="50" cy="26" rx="47" ry="13" fill="#8F5E3A"/><ellipse cx="50" cy="25" rx="35" ry="8.5" fill="#2E1A10"/></svg>';
const GOAL = '<svg viewBox="0 0 640 330"><defs><pattern id="tgNet" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 0H24M0 0V24" stroke="#fff" stroke-width="2.4" opacity=".62"/></pattern></defs><path d="M16 14H624V322H16Z" fill="url(#tgNet)"/><path d="M16 326V14H624V326" fill="none" stroke="#fff" stroke-width="15" stroke-linejoin="round"/></svg>';
const PUDDLE = '<svg viewBox="0 0 130 34"><ellipse cx="65" cy="18" rx="62" ry="14" fill="#6FBBEA"/><ellipse cx="50" cy="14" rx="26" ry="4.5" fill="#D6F1FF" opacity=".85"/></svg>';
// what a dog can hide behind here
const HIDEOUT = { meadow: ['play', 'bush'], snow: ['run', 'snowpile'], sand: ['run', 'sandcastle'], candy: ['run', 'gumdrop'], moon: ['run', 'moonrock'] };

// ---------- the games ----------

// Fetch: she flicks the ball into the picture, as far as she likes; Tali runs after it and brings back… something
const fetch = {
  id: 'fetch', e: '🎾', name: ['Апорт', 'Fetch'], hint: ['Кинь мячик пальцем вверх, Тали принесёт', 'Flick the ball up and Tali will fetch it'],
  run(g) {
    const finds = [...shuffle([['🎾', 'tgFetchBack'], ['🧦', 'tgFetchSock'], ['🪵', 'tgFetchStick']]).slice(0, 2), ['🥕', null]], AT = [52, -0.12];
    let round = 0, best = 0;
    g.luckyGo(27, 0.06, 700); g.dogGo(80, 0.12, 600);
    const next = () => {
      if (round === 3) return g.done(3);
      g.dots(3, round);
      const ball = g.put('🎾', ...AT, { cls: 'tg-ball', w: 0.42 });
      let thrown = false;
      g.dogDo('d-bow', 900);
      const [bx, by] = g.spot(...AT);
      if (!round) g.hand([[bx, by - 10], [bx + 14, by - 150]], 900);
      const pad = g.pad({
        move(x, y) { if (!thrown) { const dx = clamp(x - bx, -90, 90), dy = clamp(y - by, -100, 24); g.place(ball, AT[0] + (dx / g.W) * 100, AT[1], -dy); } },
        up(p) {
          if (thrown) return;
          thrown = true; pad.remove();
          const tap = p.d < 12, far = tap ? 0.85 : clamp(0.35 + p.v * 0.62, 0.35, 1.45), side = tap ? rnd(-14, 26) : clamp((p.dx / Math.max(60, -p.dy)) * 46, -42, 42), to = [clamp(AT[0] + side, 8, 94), far];
          const from = [parseFloat(ball.style.left), AT[1]], up = ball.lift || 0;
          g.sfx.whoosh(); g.pose('happy', 1200, 'throw', 900); g.at(120, () => g.say('lucky', 'tgFetchThrow'));
          g.glide(ball, from, to, 620 + far * 420, { arc: 90 + far * 90, lift: up, spin: 900, then: () => {
            g.sfx.bonk();
            const m = Math.round(5 + far * 16), [x, y] = g.spot(...to), rec = m > best && best; best = Math.max(best, m);
            g.popUp(`${rec ? '🏆 ' : ''}${m} m`, x, y - 34, 1500, 26, 'pop-rise tg-num');
            g.glide(ball, to, [clamp(to[0] + side * 0.12, 6, 95), Math.min(1.5, far + 0.08)], 380, { arc: 16, spin: 260 });
          } });
          g.at(330, () => { g.sfx.gallop(); g.dogGo(to[0] + 3, Math.min(1.5, far + 0.08), 560 + far * 620, () => fetched(ball)); });
        },
      });
    };
    const fetched = (ball) => {
      const [item, key] = finds[round];
      g.dogDo('d-sniff', 520); g.sfx.sniff();
      g.at(520, () => { ball.remove(); g.carry(item); g.sfx.bark(); g.dogGo(63, -0.02, 1000, () => {
        const [x, y] = g.dogAt(0.36, 0.5), last = round === 2;
        g.carry(null); g.dogDo('hop', 600);
        if (key) { g.say('dog', key); g.fly(item, [x, y], g.luckyAt(0.86, 0.93), 460, { arc: 34, size: 34, stay: 1500 }); g.pose('laugh', 1500, 'hop'); } else {
          g.fly(item, [x, y], g.luckyAt(0.5, 0.52), 560, { arc: 60, spin: 200, size: 34 });
          g.at(560, () => { g.pose('eat', 1900); g.sfx.crunch(); g.say('lucky', 'tgFetchCarrot'); g.hearts(...g.luckyAt(0.5, 0.2), 6); });
        }
        round++;
        g.at(last ? 3600 : 1500, () => { if (!last) g.dogGo(80, 0.12, 500); });
        g.at(last ? 3600 : 2100, next);
      }); });
    };
    g.at(800, next);
  },
};

// Hide and seek: she closes her eyes while he hides; then she looks round the whole wide world. He can't sit still: his
// ears pop up over the bush now and then, and other bushes have other guests
const GUESTS = ['🐸', '🦔', '🐿️', '🦋', '🐞', '🐦'];
const hide = {
  id: 'hide', e: '🌳', name: ['Прятки', 'Hide and seek'], hint: ['Осмотрись вокруг и найди Тали', 'Look around and find Tali'],
  run(g) {
    const [dir, id] = HIDEOUT[landOf(g.key)], html = art(dir, id, BUSH);
    const PLACES = g.wide ? [[-36, 0.65], [-13, 1.05], [49, 0.95], [83, 0.55], [120, 0.8]] : [[48, 0.62], [68, 1.15], [90, 0.6]];
    let round = 0, first = 0, spot = -1, misses = 0, on = false, since = 0, moved = 0;
    g.stage('hiding'); g.luckyGo(14, 0.3, 600);
    const bushes = PLACES.map(([p, f], i) => g.put(html, p, f, { cls: 'tg-bush', w: 1.62, tap: () => look(i) }));
    const guests = shuffle(GUESTS);
    // the finger turns the camera
    let last = null;
    g.listen('pointerdown', (e) => { last = e.clientX; moved = 0; });
    g.listen('pointermove', (e) => { if (last === null || !g.wide) return; const d = e.clientX - last; last = e.clientX; moved += Math.abs(d); if (moved > 10) { g.pan(d); g.hand(null); } });
    g.listen('pointerup', () => { last = null; });
    const rustle = (b) => { b.classList.remove('tg-rustle'); void b.offsetWidth; b.classList.add('tg-rustle'); };
    const play = () => {
      if (round === 3) { g.stage(''); g.dogGo(72, 0, 500); g.at(700, () => g.done(first)); return; }
      g.dots(3, round);
      on = false; misses = 0; g.home();
      const was = spot; do spot = Math.floor(Math.random() * PLACES.length); while (spot === was || (!round && g.wide && spot !== 2 && spot !== 3));
      g.say('dog', 'tgHideGo');
      // eyes closed
      g.at(900, () => { g.pose('sleep', 3600); g.dogGo(50, 0.7, 700); });
      const veil = g.full('tg-veil', '<b>5</b>');
      [4, 3, 2, 1].forEach((n, i) => g.at(1800 + i * 520, () => { veil.firstChild.textContent = n; g.sfx.tick(); }));
      g.at(1700, () => { const [p, f] = PLACES[spot]; g.dogHide(p, f + 0.02); });
      g.at(1500, () => g.say('lucky', 'tgHideCount'));
      g.at(3900, () => {
        veil.classList.add('off'); g.quiet(); g.at(500, () => veil.remove());
        on = true; since = 0; g.pose('happy', 800);
        if (!round && g.wide) { const y = g.H * 0.5; g.hand([[g.W * 0.72, y], [g.W * 0.28, y]], 1300); }
        g.at([700, 2100, 3400][round], peep);
      });
    };
    const peep = () => {
      if (!on) return;
      since++;
      const n = round;
      // sometimes it is somebody else who moves
      if (round && since % 3 === 2) { rustle(bushes[pick(PLACES.map((_, i) => i).filter((i) => i !== spot))]); g.sfx.puff(); } else {
        rustle(bushes[spot]); g.sfx.squeak(); g.dogPeep([1250, 900, 700][round]);
        const [x] = g.spotOf(bushes[spot]);
        if (since > 2 && (x < 0 || x > g.W)) { g.edge(x < 0 ? -1 : 1); g.sfx.bark(); } // she looks on the wrong side
      }
      g.at([2200, 2700, 3000][round], () => { if (n === round) peep(); });
    };
    function look(i) {
      if (!on || moved > 12) return;
      const b = bushes[i], [x, y] = g.spotOf(b);
      rustle(b); g.hand(null);
      if (i !== spot) {
        misses++;
        g.sfx.puff(); g.fxAt(x, y - 40, ['🍃'], 4, 'drop');
        g.popUp(guests[(i + round) % guests.length], x, y - 62, 1300, 36, 'pop-rise');
        g.say('lucky', 'tgHideMiss');
        return;
      }
      on = false;
      if (!misses) first++;
      g.dogFound(); g.sfx.bark(); g.say('dog', 'tgHideOut'); g.fxAt(x, y - 60, ['✨', '🍃'], 7, 'spark');
      g.at(900, () => { g.home(); g.dogGo(66, 0, 800, () => { g.dogDo('hop', 600); g.hearts(...g.dogAt(0.5, 0.1), 3); }); });
      g.at(1500, () => { g.pose('laugh', 1500, 'binky'); g.say('lucky', 'tgHideFound'); });
      g.at(3600, () => { round++; play(); });
    }
    g.at(700, play);
  },
};

// Football: five kicks at Tali's goal. The ball goes where she flicks it; he walks along the line and dives after it
const football = {
  id: 'football', e: '⚽', name: ['Футбол', 'Football'], hint: ['Пробей туда, где нет вратаря', "Shoot where the goalie isn't"],
  run(g) {
    const FAR = 0.92, MID = 61, HALF = 28, AT = [58, -0.1], score = [];
    let kick = 0, kx = MID, dive = null, t = 0, ready = false;
    g.stage('goal'); g.luckyGo(15, 0.5, 700); g.dogGo(MID, FAR, 800);
    g.put(art('play', 'goal', GOAL), MID, FAR + 0.05, { cls: 'tg-goal', px: g.W * 0.6 });
    g.say('dog', 'tgKeeper');
    g.at(900, () => { ready = true; g.tick((dt) => {
      if (dive) { kx += clamp(dive.to - kx, -dive.v * dt, dive.v * dt); } else { t += dt * (0.95 + kick * 0.17); kx = MID + Math.sin(t * 1.5) * HALF * 0.62; }
      g.dogSet(kx, FAR);
    }); shoot(); });
    const shoot = () => {
      if (kick === 5) { const n = score.filter(Boolean).length; g.dogGo(76, 0, 700); return g.at(500, () => g.done(n >= 4 ? 3 : n >= 2 ? 2 : n)); }
      g.dots(5, kick, score); dive = null;
      const ball = g.put('⚽', ...AT, { cls: 'tg-ball', w: 0.4 }), [bx, by] = g.spot(...AT), [, gy] = g.spot(MID, FAR);
      if (!kick) g.hand([[bx, by - 10], [bx - 46, by - 150]], 900);
      let done = false;
      const pad = g.pad({ down: g.quiet, up(p) {
        if (done || !ready) return;
        // where the finger points: along the line of the flick, or straight to the place she tapped
        const tap = p.d < 14, dy = Math.min(-24, p.dy), tx = tap ? p.x : bx + (p.dx * (by - gy)) / -dy;
        if (tap ? p.y > by - 40 : p.dy > -14) return;
        done = true; pad.remove();
        const pct = clamp(MID + ((tx / g.W) * 100 - MID) * (tap ? 1 : 0.86), MID - HALF * 1.45, MID + HALF * 1.45), out = Math.abs(pct - MID) > HALF * 1.02, post = out && Math.abs(pct - MID) < HALF * 1.16, high = clamp(p.v * 0.22, 0.08, 0.62), ms = clamp(620 - p.v * 110, 380, 620);
        g.sfx.bonk(); g.pose('happy', 1000, 'hop', 600);
        // he sees where it goes a moment later and jumps
        g.at(130, () => { dive = { to: clamp(pct, MID - HALF, MID + HALF), v: 26 + kick * 2 }; g.dogDo(pct < kx ? 'tgDiveL' : 'tgDiveR', 900); });
        const lift = g.W * 0.24 * high;
        g.glide(ball, AT, [pct, FAR + 0.02], ms, { arc: lift + 14, up: lift, spin: 720, then: () => {
          const [x, y] = g.spot(pct, FAR), saved = !out && Math.abs(pct - kx) < 6.5;
          score.push(!out && !saved);
          if (!out && !saved) { g.sfx.fanfare(); g.fxAt(x, y - lift, ['🎉', '⭐', '✨'], 10, 'spark'); g.say('lucky', 'tgGoal'); g.pose('laugh', 1500, 'binky'); g.shakeNet(); } else if (saved) {
            g.sfx.catch(); g.say('lucky', 'tgSaved'); g.pose('surprised', 1300, 'startle', 1000); ball.remove(); g.carry('⚽'); g.at(1300, () => g.carry(null));
          } else { g.sfx[post ? 'bonk' : 'whoosh'](); g.glide(ball, [pct, FAR], post ? [pct + (pct < MID ? -9 : 9), 0.4] : [pct + (pct < MID ? -12 : 12), 1.5], 600, { arc: 30, spin: 500 }); g.pose('surprised', 1000, 'startle', 900); }
          g.dots(5, kick + 1, score);
          kick++;
          g.at(2100, () => { ball.remove(); shoot(); });
        } });
      } });
    };
  },
};

// Tug of war over a puddle: she pulls with Lucky; when Tali takes a breath every pull counts double. Somebody gets wet
const tug = {
  id: 'tug', e: '🧣', name: ['Перетягивание', 'Tug of war'], hint: ['Жми быстро! Особенно когда Тали устал', 'Tap fast! Best when Tali is tired'],
  run(g) {
    let pos = 0, over = false, tired = false, until = 0, T = 0, puffAt = 0;
    const puddle = g.put(art('run', 'puddle', PUDDLE), 53, 0.02, { cls: 'tg-puddle', w: 1.25 });
    const rope = document.createElement('div');
    rope.className = 'tg-scarf'; rope.innerHTML = art('play', 'scarf', ''); rope.classList.toggle('drawn', !rope.firstChild);
    g.layer.appendChild(rope);
    g.luckyGo(24, 0, 600); g.dogGo(80, 0, 600);
    const tie = () => { const [x0, y0] = g.luckyAt(0.56, 0.83), [x1, y1] = g.dogAt(0.4, 0.5), d = Math.hypot(x1 - x0, y1 - y0); rope.style.width = d + 'px'; rope.style.transform = `translate(${x0}px, ${y0}px) rotate(${Math.atan2(y1 - y0, x1 - x0)}rad)`; };
    tie();
    g.say('dog', 'tgTugGo');
    const [btn] = g.buttons([{ html: '🐾', cls: 'tg-pull pulse', tap: () => pull() }]);
    g.point(btn);
    g.pad({ down: () => pull() });
    const pull = () => { if (over || !T) return; pos = Math.min(100, pos + (tired ? 9.5 : 5)); g.sfx.tap(); if (tired) g.fxAt(...g.dogAt(0.5, 0.2), ['💦'], 1, 'spark'); };
    g.at(900, () => { T = 0.01; g.pose('ok', 24000, 'strain', 24000); g.dogDo('tgPull', 24000); g.say('lucky', 'tgTugGo'); until = 2.2; });
    g.tick((dt) => {
      tie();
      if (over || !T) return;
      T += dt;
      if (T > until) { tired = !tired; until = T + (tired ? 1.25 : rnd(1.4, 2.2)); btn.classList.toggle('now', tired); if (tired) g.sfx.puff(); }
      if (tired && T > puffAt) { puffAt = T + 0.35; g.popUp('💨', ...g.dogAt(0.2, 0.2), 700, 24, 'pop-rise'); }
      pos = clamp(pos - (tired ? 4 : 24) * dt, -100, 100);
      const s = -pos * 0.075;
      g.luckySet(24 + s); g.dogSet(80 + s, 0);
      if (Math.abs(pos) >= 100 || T > 18) finish();
    });
    function finish() {
      over = true;
      g.buttons([]); rope.classList.add('gone'); g.pose('ok', 10, null); g.still('strain', 'tgPull');
      const win = pos > 20, draw = !win && pos > -70, splash = () => { g.sfx.splash(); g.fxAt(...g.spotOf(puddle), ['💧', '💦', '💧'], 12, 'spark'); };
      if (win) { // Tali flies into the puddle and shakes himself
        g.dogGo(54, 0.01, 320, () => { splash(); g.dogDo('tgFlop', 1300); }); g.pose('laugh', 2400, 'binky');
        g.at(1900, () => { g.dogDo('tgWiggle', 1000); g.sfx.shake(); [0, 200, 400].forEach((d) => g.at(d, () => g.fxAt(...g.dogAt(0.5, 0.4), ['💧'], 4, 'spark'))); g.pose('laugh', 1600, 'shiver', 700); });
      } else if (draw) { g.sfx.thump(); g.dogDo('tgFlop', 1600); g.pose('laugh', 1800, 'flop', 1600); } else { g.luckyGo(50, 0.01, 320); g.at(330, () => { splash(); g.pose('laugh', 2200, 'flop', 1600); g.dogDo('hop', 600); }); }
      g.at(700, () => g.say('lucky', win ? 'tgTugWin' : 'tgTugDraw'));
      g.at(3700, () => g.done(win ? 3 : draw ? 2 : 1));
    }
  },
};

// Dance-off: Tali shows moves in the coloured lights, she repeats them on the floor pads, Lucky dances them; then a disco
const ICON = { spin: '<svg viewBox="0 0 48 48"><path d="M38 24a14 14 0 1 1-5-10.7" /><path d="M35 5v10H25" /></svg>', jump: '<svg viewBox="0 0 48 48"><path d="M24 41V10M11 22 24 8l13 14" /></svg>', wave: '<svg viewBox="0 0 48 48"><path d="M5 26c5-13 10-13 15 0s10 13 15 0c2-5 5-8 8-8" /></svg>' };
const MOVES = [['spin', '#4DA3FF', 'pirouette', 'dogspin', 523], ['jump', '#FF5FA2', 'bigjump', 'hop', 659], ['wave', '#FFB21A', 'shimmy', 'tgWiggle', 784]];
const dance = {
  id: 'dance', e: '💃', name: ['Танцевальный баттл', 'Dance-off'], hint: ['Смотри на Тали и повтори', 'Watch Tali, then copy the dance'],
  run(g) {
    let round = 0, right = 0, seq = [], want = 0, listening = false, again = false;
    g.luckyGo(29, 0, 600); g.dogGo(76, 0, 600); g.stage('disco');
    const mine = g.put('', 29, 0.02, { cls: 'tg-light', w: 1.9 }), his = g.put('', 76, 0.02, { cls: 'tg-light', w: 1.35 });
    const pads = g.buttons(MOVES.map(([ic, c], i) => ({ html: ICON[ic], cls: 'tg-pad', color: c, tap: () => press(i) })));
    const light = (i, floor) => { pads[i].classList.add('on'); floor.style.setProperty('--c', MOVES[i][1]); floor.classList.add('on'); g.at(430, () => { pads[i].classList.remove('on'); floor.classList.remove('on'); }); };
    const show = () => {
      if (round === 3) return finale();
      g.dots(3, round);
      if (!again) seq = Array.from({ length: round + 2 }, () => Math.floor(Math.random() * 3));
      want = 0; listening = false; g.turn(false);
      const step = 1000 - round * 90;
      g.say('dog', 'tgDanceShow');
      seq.forEach((m, k) => g.at(1200 + k * step, () => { light(m, his); g.dogDo(MOVES[m][3], step - 60); g.sfx.note(MOVES[m][4]); }));
      g.at(1300 + seq.length * step, () => { listening = true; g.turn(true); g.say('lucky', 'tgDanceMine'); });
    };
    function press(i) {
      if (!listening) return;
      light(i, mine); g.sfx.note(MOVES[i][4]); g.pose('laugh', 900, MOVES[i][2], 900);
      if (i !== seq[want]) { // once more the same; the second time it goes on
        listening = false; g.turn(false);
        g.pose('dizzy', 1400, 'spinout', 1100); g.say('lucky', 'tgDanceOops');
        if (again) { again = false; round++; } else again = true;
        g.at(2100, show);
        return;
      }
      if (++want === seq.length) { listening = false; again = false; right++; round++; g.turn(false); g.sfx.sparkle(); g.hearts(...g.luckyAt(0.5, 0.1), 3); g.at(1300, show); }
    }
    function finale() {
      g.buttons([]); g.dots(3, 3);
      g.say('lucky', 'tgDanceAll'); g.sfx.disco(); g.pose('laugh', 3400, 'disco', 3400);
      let k = 0; g.every(260, () => { const c = MOVES[k++ % 3][1]; for (const f of [mine, his]) { f.style.setProperty('--c', c); f.classList.add('on'); } });
      g.dogDo('dogspin', 1400); g.at(1500, () => g.dogDo('hop', 600)); g.at(2100, () => g.dogDo('dogspin', 1400));
      g.fxAt(g.W / 2, g.H * 0.4, ['🎵', '🎶', '✨'], 9, 'spark');
      g.at(3800, () => g.done(right));
    }
    g.at(700, show);
  },
};

// Treasure: Tali sniffs at three heaps, and over the right one his tail goes wild. She watches him, picks one and digs
const GOOD = [['💖', 'tgDigHearts'], ['🦴', 'tgDigBone'], ['🥕', 'tgDigCarrot']], JUNK = ['👢', '🧦', '🪱', '🥄', '🍂'];
const dig = {
  id: 'dig', e: '🦴', name: ['Клад', 'Treasure hunt'], hint: ['Где Тали виляет хвостом? Копай там!', "Where does Tali's tail wag? Dig there!"],
  run(g) {
    const XS = [17, 50, 83], goods = shuffle(GOOD);
    let round = 0, right = 0;
    g.stage('heaps'); g.luckyGo(24, 0.98, 700); g.dogGo(92, 0.3, 500);
    const play = () => {
      if (round === 3) { g.dogGo(76, 0, 500); g.luckyGo(33, 0, 600); return g.at(700, () => g.done(Math.max(1, right))); }
      g.dots(3, round);
      const heaps = XS.map((x, i) => { const h = g.put(art('play', 'mound', MOUND), x, -0.12, { cls: 'tg-mound', w: 1.08, tap: () => scoop(i) }); h.style.animationDelay = i * 140 + 'ms'; h.left = 3; return h; });
      const good = Math.floor(Math.random() * 3), order = shuffle([0, 1, 2]), junk = shuffle(JUNK);
      let open = -1, can = false;
      if (!round) g.say('dog', 'tgDigGo');
      // the clue: he sniffs at each; at the wrong ones he sneezes or shakes his head
      const visit = (k) => {
        if (k === 3) { g.dogGo(92, 0.34, 500); can = true; heaps.forEach((h) => h.classList.add('ask')); return; }
        const i = order[k];
        g.dogGo(XS[i] + 4, 0.1, 480, () => {
          g.dogDo('d-sniff', 800); g.sfx.sniff();
          g.at(820, () => {
            if (i === good) { g.dogDo('tgWag', [1500, 1100, 800][round]); g.sfx.bark(); if (round < 2) g.fxAt(...g.dogAt(0.8, 0.5), ['✨'], 3, 'spark'); } else g.dogDo(round < 2 || k % 2 ? 'sneeze' : 'tgTilt', 700);
            g.at([1550, 1250, 950][round], () => visit(k + 1));
          });
        });
      };
      g.at(700, () => visit(0));
      function scoop(i) {
        if (!can || (open >= 0 && open !== i) || heaps[i].left <= 0) return;
        open = i; g.hand(null);
        heaps.forEach((h) => h.classList.remove('ask'));
        const h = heaps[i], [x, y] = g.spotOf(h);
        h.left--;
        g.sfx.puff(); g.fxAt(x, y - 24, ['🟤', '🟤', '💨'], 5, 'spark'); h.style.setProperty('--dug', 1 - h.left / 3);
        h.classList.remove('tg-hit'); void h.offsetWidth; h.classList.add('tg-hit');
        if (h.left) return;
        h.innerHTML = art('play', 'hole', HOLE); h.classList.add('open');
        const won = i === good, [e, key] = won ? goods[round] : [junk[0], junk[0] === '👢' ? 'tgDigBoot' : null];
        g.popUp(e, x, y - 46, 2400, 50, 'pop-rise'); g.sfx[won ? 'levelup' : 'pop']();
        if (key) g.say('lucky', key);
        if (won) { right++; g.fxAt(x, y - 50, ['✨', '⭐'], 9, 'spark'); g.dogGo(XS[i] + (i === 2 ? -20 : 20), 0.06, 400, () => g.dogDo('hop', 600)); g.pose('laugh', 1600, 'binky'); if (e === '💖') g.hearts(x, y - 50, 6); } else {
          g.pose('laugh', 1600, 'hop'); g.dogDo('sneeze', 600);
          g.at(1100, () => { const [gx, gy] = g.spotOf(heaps[good]); g.popUp(goods[round][0], gx, gy - 34, 1500, 36, 'pop-rise'); }); // it was there
        }
        g.at(2900, () => { heaps.forEach((q) => { q.classList.add('off'); g.at(350, () => q.remove()); }); round++; g.at(450, play); });
      }
    };
    g.at(800, play);
  },
};

// Race: seen from the side, over logs and rocks to the finish. A tap is a jump; carrots give speed
const HURDLE = { meadow: ['log', 'rock', 'stump'], sand: ['sandcastle', 'rock', 'log'], snow: ['snowpile', 'rock', 'log'], candy: ['gumdrop', 'log'], moon: ['moonrock'] };
const WIDE = { log: 92, rock: 74, stump: 78, sandcastle: 84, snowpile: 92, gumdrop: 70, moonrock: 78 }, HIGH = { log: 34, rock: 38, stump: 40, sandcastle: 48, snowpile: 40, gumdrop: 44, moonrock: 42 };
const LEN = 6400, FRAMES = { jump: 8, fall: 9, oops: 12, cheer: 13 };
const race = {
  id: 'race', e: '🏁', name: ['Гонка', 'Race'], hint: ['Нажми, чтобы перепрыгнуть', 'Tap to jump over things'],
  run(g) {
    g.stage('lane');
    const box = g.full('tg-race', '<canvas></canvas><div class="tg-track"><i class="t"></i><i class="l"></i><b>🏁</b></div>'), cv = box.querySelector('canvas'), x = cv.getContext('2d');
    const key = canRun(g.key) ? g.key : 'garden', S = lane(key), sheet = image('img/run/lucky.webp'), dogs = image('img/run/tali.webp'), ids = HURDLE[S.land], pic = Object.fromEntries(ids.map((i) => [i, image(`img/run/${i}.webp`)])), flag = image('img/play/finish.webp');
    box.insertAdjacentHTML('afterbegin', `<div class="tg-sky">${g.skyOf(key)}</div>`);
    const dpr = Math.min(devicePixelRatio || 1, 2), W = box.clientWidth, H = box.clientHeight, u = H / 760, VW = W / u, gy = H * 0.77;
    cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const things = [], food = [], G = S.moon ? 1500 : 2050, carrot = sprite('🥕', 40 * u, dpr);
    for (let d = 760; d < LEN - 420; d += rnd(360, 560)) { things.push({ d, id: pick(ids) }); if (Math.random() < 0.55) food.push({ d: d + rnd(150, 210), y: Math.random() < 0.5 ? 26 : 118 }); }
    const L = { d: 0, y: 0, vy: 0, v: 0, slow: 0, fast: 0, step: 0, hold: false }, T = { d: 66, y: 0, vy: 0, v: 0, slow: 0, step: 0 }; // Tali stands a nose ahead, so both are seen
    let go = false, end = 0, first = null;
    const jump = () => { if (!go || end) return; if (L.y <= 0.5) { L.vy = S.moon ? 700 : 760; L.y = 1; g.sfx.boing(); } };
    box.addEventListener('pointerdown', (e) => { e.stopPropagation(); L.hold = true; g.hand(null); jump(); });
    box.addEventListener('pointerup', () => { L.hold = false; }); box.addEventListener('pointercancel', () => { L.hold = false; });
    g.peek({ L, T, things, food, jump, len: LEN });
    g.say('lucky', 'tgRaceGo');
    ['3', '2', '1'].forEach((n, i) => g.at(900 + i * 700, () => { g.count(n); g.sfx.beep(false); }));
    g.at(3000, () => { g.count('GO!'); g.sfx.beep(true); g.say('dog', 'tgRaceGo'); go = true; L.v = T.v = 200; });
    const fall = (r, dt, hold) => { if (r.y > 0 || r.vy > 0) { r.vy -= G * (hold && r.vy > 0 ? 0.62 : 1) * dt; r.y += r.vy * dt; if (r.y <= 0) { r.y = 0; r.vy = 0; } } };
    g.tick((dt) => {
      if (go && !end) {
        L.slow -= dt; L.fast -= dt; T.slow -= dt;
        const top = 335 * (L.slow > 0 ? 0.42 : 1) * (L.fast > 0 ? 1.28 : 1);
        L.v += (top - L.v) * Math.min(1, dt * 4); L.d += L.v * dt;
        // Tali keeps close: a little quicker when he is behind, slower when she is; he trips now and then
        const gap = T.d - L.d, his = 335 * (T.slow > 0 ? 0.45 : 1) * (gap > 90 ? 0.86 : gap < -120 ? 1.07 : 0.985);
        T.v += (his - T.v) * Math.min(1, dt * 4); T.d += T.v * dt;
        for (const t of things) {
          if (!t.l && Math.abs(t.d - L.d) < WIDE[t.id] * 0.3 + 12 && L.y < HIGH[t.id] - 12) { t.l = 1; L.slow = 0.75; L.fast = 0; g.sfx.bonk(); }
          if (!t.t && t.d - T.d < 74 && t.d > T.d) { t.t = 1; if (Math.random() < 0.84) { T.vy = S.moon ? 520 : 560; T.y = 1; } else t.trip = 1; }
          if (t.trip === 1 && t.d - T.d < 14) { t.trip = 2; T.slow = 0.7; }
        }
        for (const f of food) if (!f.got && Math.abs(f.d - L.d) < 44 && Math.abs(f.y - L.y - 42) < 64) { f.got = 1; L.fast = 1.3; g.sfx.catch(); g.popUp('⚡', VW * 0.3 * u, gy - (L.y + 120) * u, 700, 30, 'pop-rise'); }
        if (!first && Math.max(L.d, T.d) >= LEN) { first = Math.abs(L.d - T.d) < 26 ? 'both' : L.d > T.d ? 'lucky' : 'tali'; end = 0.01; finish(); }
      } else if (end) { end += dt; for (const r of [L, T]) { r.v += ((r.d < LEN + (r === L ? 150 : 210) ? 300 : 0) - r.v) * Math.min(1, dt * 5); r.d += r.v * dt; } }
      fall(L, dt, L.hold); fall(T, dt, true);
      // ---- the picture
      const X0 = VW * 0.3, cam = Math.min(L.d, LEN + 60) - X0, off = (cam + 1000) * u, sx = (d) => (d - cam) * u, back = 40 * u;
      x.clearRect(0, 0, W, H);
      band(x, S, 'far', W, H, off, 0.1); band(x, S, 'ground', W, H, off, 0.32); path(x, S, W, H, u, gy, off);
      const pill = (r, sheetOf, c, y, e) => {
        r.step += (r.v * dt) / (r === L ? 21 : 26);
        const px = sx(r.d), n = r === L ? (r.slow > 0.3 ? FRAMES.oops : r.y > 0 ? (r.vy > 0 ? FRAMES.jump : FRAMES.fall) : end > 0.8 && first !== 'tali' ? FRAMES.cheer : r.v < 20 ? 0 : Math.floor(r.step) % 8) : r.y > 0 ? 6 : r.v < 20 ? 0 : Math.floor(r.step) % 6;
        if (px < -120 || px > W + 120) return;
        shadow(x, px, y + 5 * u, c * 0.25, 0.24);
        if (!runner(x, sheetOf, n, px, y - r.y * u + 8 * u, c)) { x.fillStyle = '#000'; x.font = `${c * 0.6}px system-ui`; x.textAlign = 'center'; x.save(); x.translate(px, y - r.y * u); x.scale(-1, 1); x.fillText(e, 0, 0); x.restore(); }
      };
      const draw = (im, d, w, y, box2) => { const px = sx(d); if (px < -160 || px > W + 160) return; if (im.complete && im.naturalWidth) { const h = (w * im.naturalHeight) / im.naturalWidth; x.drawImage(im, px - (w * u) / 2, y - h * u + 6 * u, w * u, h * u); } else { x.fillStyle = '#8A5A36'; x.fillRect(px - w * 0.3 * u, y - box2 * u, w * 0.6 * u, box2 * u); } };
      if (!flag.complete || !flag.naturalWidth) { const px = sx(LEN); x.fillStyle = '#fff'; x.fillRect(px - 4 * u, gy - 230 * u, 8 * u, 230 * u); x.font = `${70 * u}px system-ui`; x.fillText('🏁', px + 30 * u, gy - 190 * u); } else draw(flag, LEN + 40, 170, gy - back, 200);
      for (const t of things) draw(pic[t.id], t.d, WIDE[t.id] * 0.86, gy - back, HIGH[t.id]);
      pill(T, dogs, 124 * u, gy - back, '🐶');
      for (const t of things) draw(pic[t.id], t.d, WIDE[t.id], gy + 4 * u, HIGH[t.id]);
      for (const f of food) if (!f.got) { const px = sx(f.d); if (px > -40 && px < W + 40) x.drawImage(carrot, px - 26 * u, gy - (f.y + 26) * u + Math.sin(performance.now() / 260 + f.d) * 3, 52 * u, 52 * u); }
      pill(L, sheet, 164 * u, gy + 4 * u, '🐇');
      box.style.setProperty('--l', clamp(L.d / LEN, 0, 1)); box.style.setProperty('--t', clamp(T.d / LEN, 0, 1));
    });
    g.at(2200, () => { const px = W * 0.62; g.hand([[px, g.H * 0.62], [px, g.H * 0.6]], 420); });
    function finish() {
      g.sfx[first === 'tali' ? 'bark' : 'fanfare']();
      const [px, py] = [W / 2, H * 0.3];
      g.fxAt(px, py, ['🎉', '⭐', '✨'], 10, 'spark');
      g.at(1300, () => {
        if (first === 'both') { g.popUp('📸', px, py, 1600, 54, 'pop-stay'); g.sfx.chime(); g.say('lucky', 'tgRacePhoto'); } else if (first === 'lucky') g.say('lucky', 'tgRaceWin'); else { g.say('dog', 'tgRaceWin'); g.at(2300, () => g.say('lucky', 'tgRaceLose')); }
      });
      g.at(first === 'tali' ? 5000 : 3600, () => g.done(first === 'tali' ? 1 : 3));
    }
  },
};

// Photo time: they pull faces, she takes three pictures and keeps the best one in the book about Lucky
const FACES = [['laugh', 'hop'], ['wink', 'tilt'], ['cheeky', 'shimmy'], ['surprised', 'startle'], ['stars', 'proud'], ['grin', 'bigears'], ['smug', 'peek'], ['hearts', 'proud']];
const DOG_FACES = [['happy', 'tgTongue'], ['surprised', 'hop'], ['sleep', 'tgTilt'], ['happy', 'sneeze'], ['happy', 'perk'], ['happy', 'tgWiggle']];
const photo = {
  id: 'photo', e: '📸', name: ['Фото на память', 'Photo time'], hint: ['Сделай три фото и выбери лучшее', 'Take three photos and keep the best'],
  run(g) {
    const shots = [];
    let face = FACES[0], dog = DOG_FACES[0], busy = false, over = false;
    g.luckyGo(34, -0.05, 600); g.dogGo(74, 0, 600);
    const frame = g.full('tg-finder', '<i></i><i></i><i></i><i></i>');
    g.say('lucky', 'tgPhotoGo');
    g.at(1500, () => g.say('dog', 'tgPhotoCheese'));
    g.every(950, () => {
      if (busy || over) return;
      face = pick(FACES.filter((f) => f !== face)); dog = pick(DOG_FACES.filter((f) => f !== dog));
      g.pose(face[0], 1000, face[1], 800); g.dogDo(dog[1], 800); g.dogFace(dog[0], 940);
    });
    const [btn] = g.buttons([{ html: '📸', cls: 'tg-shot pulse', tap: () => snap() }]);
    g.point(btn);
    const card = (s) => `<span class="tg-pic">${g.photo(s)}</span>`;
    const snap = () => {
      if (busy || over) return;
      busy = true;
      shots.push({ f: face[0], d: dog[0] });
      g.sfx.zip(); g.full('tg-flash', '');
      g.dots(3, shots.length);
      const p = document.createElement('div');
      p.className = 'tg-print p' + (shots.length - 1); p.style.setProperty('--i', shots.length - 1); p.innerHTML = card(shots.at(-1));
      g.layer.appendChild(p);
      g.at(700, () => { busy = false; if (shots.length === 3) choose(); });
    };
    g.at(22000, () => { if (!shots.length) snap(); if (!over) choose(); });
    const choose = () => {
      if (over) return;
      over = true;
      g.buttons([]); frame.remove(); g.layer.querySelectorAll('.tg-print').forEach((p) => p.remove());
      if (shots.length === 1) return keep(0);
      g.hint(['Какое лучшее? Нажми на него!', 'Which one is the best? Tap it!']);
      g.stage('lane');
      const wall = g.full('tg-wall', shots.map((s, i) => `<button class="tg-card" style="--i:${i}">${card(s)}</button>`).join(''));
      wall.querySelectorAll('button').forEach((b, i) => { b.onclick = (e) => { e.stopPropagation(); if (wall.classList.contains('picked')) return; wall.classList.add('picked'); b.classList.add('best'); g.sfx.sparkle(); keep(i, wall); }; });
      g.at(20000, () => { if (!wall.classList.contains('picked')) wall.querySelector('button').click(); });
    };
    const keep = (i) => {
      g.keepPhoto(shots[i]);
      g.fxAt(g.W / 2, g.H * 0.4, ['✨', '⭐', '💖'], 10, 'spark');
      g.at(500, () => g.say('lucky', 'tgPhotoDone'));
      g.at(3800, () => g.done(3));
    };
  },
};

export const TOGETHER = [fetch, hide, football, tug, dance, dig, race, photo];

// ---------- the stage ----------
// api (from main.js): ui, key (the world he is in), wide, sfx, hop(el, cls, ms), setTemp(face, ms), say(list, who) → ms,
// LUCKY, DOG, lang, translate, fly, popUp, fxAt(x, y, list, n, cls), hearts(x, y, n), luckyPoint(fx, fy), life, taliFace(face, ms),
// skyOf(key), photo({ f, d }) → html, keepPhoto({ f, d }), peek(o), onDone(stars | null)
export function playTogether(game, api) {
  const { ui, sfx, life } = api, { scene, cam, lucky: L, dog: D } = ui, app = scene.parentNode;
  const timers = new Set(), stops = [], ticks = [], undo = [];
  let over = false, stageName = '', last = 0, raf = 0, hand = null, pointer = null;
  const W = scene.clientWidth, H = scene.clientHeight, vh = innerHeight / 100, unit = Math.min(W * 0.33, 165);
  const box = scene.getBoundingClientRect(), above = box.top, below = Math.max(0, innerHeight - box.bottom);
  const layer = document.createElement('div');
  layer.className = 'tg-layer';
  layer.style.setProperty('--above', above + 'px'); layer.style.setProperty('--below', below + 'px');
  scene.appendChild(layer);
  scene.classList.add('tg-on'); app.classList.add('tg-play');
  life.home?.(); life.zoom?.(1, 0); D.querySelector('.dog-wear')?.remove();
  const body = () => D.querySelector('.dog-body');
  const at = (ms, fn) => { const id = setTimeout(() => { timers.delete(id); if (!over) fn(); }, ms); timers.add(id); return id; };

  // what to do: always there, English with the small Russian under it
  const main = (p) => (api.lang === 'ru' ? p[0] : p[1]), sub = (p) => (api.lang === 'ru' ? p[1] : p[0]);
  const how = document.createElement('div');
  how.className = 'tg-how';
  layer.appendChild(how);
  const hint = (p) => { how.innerHTML = `<b><i>${game.e}</i> ${main(game.name)}</b><span>${main(p)}</span>${api.translate ? `<small>${sub(p)}</small>` : ''}<div class="tg-dots"></div>`; enrich(how); };
  hint(game.hint);
  const x = document.createElement('button');
  x.className = 'tg-x'; x.setAttribute('aria-label', 'close'); x.textContent = '✕';
  x.onclick = (e) => { e.stopPropagation(); sfx.tap(); finish(null); };
  layer.appendChild(x);
  const bar = document.createElement('div');
  bar.className = 'tg-bar';
  layer.appendChild(bar);

  // the ground of the picture: the same depth as Tali's (css/stage.css .dog)
  const lift = (far) => H * 0.085 + Math.min(Math.max(far, 0), 1.6) * 16 * vh + Math.min(far, 0) * 8 * vh;
  const size = (far) => Math.max(0.16, 1 - Math.max(far, 0) * 0.5);
  const spot = (pct, far = 0) => [(W * pct) / 100, H - lift(far)];
  const place = (el, pct, far, up = 0) => {
    el.lift = up;
    el.style.left = pct + '%'; el.style.bottom = lift(far) - (el.dip || 0) * size(far) + up + 'px'; el.style.width = (el.px || unit * el.w * size(far)) + 'px';
    if (el.zz === undefined) el.style.zIndex = far > 0.18 ? 1 : far > 0.03 ? 2 : 3;
  };
  const hold = (el) => { const r = el.getBoundingClientRect(); return [r.left - box.left + r.width / 2, r.bottom - box.top]; };
  const g = {
    W, H, sfx, layer, key: api.key, wide: api.wide, spot, spotOf: hold, place, at, hint,
    put(html, pct, far, { cls = '', w = 1, px = 0, tap } = {}) {
      const el = document.createElement(tap ? 'button' : 'div');
      el.className = 'tg-thing ' + cls; el.w = w; el.px = px;
      el.innerHTML = /^[^<]+$/.test(html) ? (pictureOf(html) ? `<img src="${pictureOf(html)}" alt="" draggable="false">` : `<span style="font-size:${unit * w * 0.86}px">${html}</span>`) : html;
      if (tap) el.onclick = (e) => { e.stopPropagation(); if (!over) tap(e); };
      place(el, pct, far);
      cam.appendChild(el);
      undo.push(() => el.remove());
      return el;
    },
    // a flight over the ground: arc how high it goes, up where it ends over the ground, lift where it starts
    glide(el, [p0, f0], [p1, f1], ms, { arc = 0, spin = 0, up = 0, lift: from = 0, then } = {}) {
      let t = 0; const id = (el.fly = {});
      const step = (dt) => {
        if (el.fly !== id) return false;
        t = Math.min(1, t + (dt * 1000) / ms);
        const f = f0 + (f1 - f0) * t;
        place(el, p0 + (p1 - p0) * t, f, from * (1 - t) + up * t + arc * 4 * t * (1 - t));
        el.style.rotate = spin * t + 'deg';
        if (t >= 1) { then?.(); return false; }
        return true;
      };
      ticks.push(step);
    },
    tick: (fn) => ticks.push((dt) => fn(dt) !== false),
    every(ms, fn) { const id = setInterval(() => { if (!over) fn(); }, ms); stops.push(id); return () => clearInterval(id); },
    listen(type, fn) { const f = (e) => { if (!over) fn(e); }; scene.addEventListener(type, f, true); undo.push(() => scene.removeEventListener(type, f, true)); },

    luckyAt: (fx, fy) => api.luckyPoint(fx, fy),
    dogAt(fx, fy) { const b = body(); if (!b) return spot(78, 0); const r = b.getBoundingClientRect(); return [r.left - box.left + r.width * fx, r.top - box.top + r.height * fy]; },
    pose: (face, ms, cls, clsMs) => { if (face) api.setTemp(face, ms); if (cls) api.hop(L, cls, clsMs); },
    dogDo: (cls, ms) => { const b = body(); if (b) api.hop(b, cls, ms); },
    dogFace: api.taliFace,
    still: (a, b) => { L.classList.remove(a); body()?.classList.remove(b); },
    luckyGo(pct, far = 0, ms = 600) { L.style.setProperty('--go', ms + 'ms'); L.style.left = pct + '%'; L.style.setProperty('--far', far); if (ms > 250) api.hop(L, 'walk', ms + 150); },
    luckySet(pct) { L.style.setProperty('--go', '0ms'); L.style.left = pct + '%'; },
    dogSet(pct, far) { D.style.setProperty('--dgo', '0ms'); D.style.setProperty('--dx', pct + '%'); D.style.setProperty('--dfar', far); },
    dogGo(pct, far = 0, ms = 600, then) {
      const b = body();
      b?.classList.remove('d-sniff', 'd-lie', 'd-bow', 'tgHid', 'tgPeep'); b?.classList.add('d-run');
      D.style.setProperty('--dgo', ms + 'ms'); D.style.setProperty('--dx', pct + '%'); D.style.setProperty('--dfar', far);
      D.classList.toggle('behind', far > 0.18);
      clearTimeout(g.going);
      g.going = at(ms + 30, () => { body()?.classList.remove('d-run'); then?.(); });
    },
    // behind a bush: he is there, small and out of sight, until he pops up
    dogHide(pct, far) { clearTimeout(g.going); const b = body(); b?.classList.remove('d-run'); b?.classList.add('tgHid'); g.dogSet(pct, far); D.classList.add('behind'); },
    dogPeep(ms) { const b = body(); if (!b) return; b.style.setProperty('--ms', ms + 'ms'); b.classList.remove('tgPeep'); void b.offsetWidth; b.classList.add('tgPeep'); at(ms, () => b.classList.remove('tgPeep')); },
    dogFound() { const b = body(); b?.classList.remove('tgHid', 'tgPeep'); D.classList.remove('behind'); g.stage(stageName + ' found'); if (b) api.hop(b, 'd-leap', 650); at(900, () => g.stage(stageName.replace(' found', ''))); },
    carry(e) { D.querySelector('.tg-carry')?.remove(); if (!e) return; const c = document.createElement('span'); c.className = 'tg-carry'; c.textContent = e; enrich(c); (body() || D).appendChild(c); },

    // the finger all over the scene. up gets the whole gesture: dx, dy, d how far, v how quick (px a ms), x, y the end
    pad({ down, move, up }) {
      const p = document.createElement('div');
      p.className = 'tg-touch';
      let tr = null;
      const pt = (e) => ({ x: e.clientX - box.left, y: e.clientY - box.top, t: performance.now() });
      p.addEventListener('pointerdown', (e) => { e.stopPropagation(); const n = pt(e); tr = [n]; p.setPointerCapture?.(e.pointerId); g.hand(null); g.point(null); down?.(n.x, n.y); });
      p.addEventListener('pointermove', (e) => { if (!tr) return; const n = pt(e); tr.push(n); move?.(n.x, n.y); });
      const off = (e) => {
        if (!tr) return;
        const a = tr[0], b = pt(e), l = tr.findLast((q) => b.t - q.t > 70) || a, d = Math.hypot(b.x - a.x, b.y - a.y);
        tr = null;
        up?.({ x: b.x, y: b.y, dx: b.x - a.x, dy: b.y - a.y, d, v: clamp(Math.hypot(b.x - l.x, b.y - l.y) / Math.max(16, b.t - l.t), 0, 3) });
      };
      p.addEventListener('pointerup', off); p.addEventListener('pointercancel', () => { tr = null; });
      layer.insertBefore(p, layer.firstChild);
      return p;
    },
    // a hand shows the gesture until she makes it herself
    hand(pts, ms = 1200) {
      hand?.remove(); hand = null;
      if (!pts) return;
      hand = document.createElement('div'); hand.className = 'tg-hand'; hand.textContent = '👆'; enrich(hand);
      layer.appendChild(hand);
      hand.animate([...pts.map(([a, b], i) => ({ transform: `translate(${a}px, ${b}px)`, opacity: i ? 1 : 0.9 })), { transform: `translate(${pts.at(-1)[0]}px, ${pts.at(-1)[1]}px)`, opacity: 0.2 }], { duration: ms * 1.5, iterations: Infinity, easing: 'ease-in-out' });
    },
    // the same hand on a button
    point(b) { pointer?.classList.remove('point'); pointer = b; b?.classList.add('point'); },
    buttons(list) {
      bar.innerHTML = '';
      return list.map(({ html, cls, tap, color }) => {
        const b = document.createElement('button');
        b.className = 'tg-btn ' + cls; b.innerHTML = html; enrich(b);
        if (color) b.style.setProperty('--c', color);
        b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); g.point(null); if (!over) tap(e); });
        bar.appendChild(b);
        return b;
      });
    },
    turn: (on) => bar.classList.toggle('mine', on),
    dots(n, i, ok) { how.querySelector('.tg-dots').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < i ? (ok && !ok[k] ? 'no' : 'on') : k === i ? 'now' : ''}"></i>`).join(''); },
    full(cls, html) { const f = document.createElement('div'); f.className = 'tg-full ' + cls; f.innerHTML = html; enrich(f); layer.insertBefore(f, how); if (cls === 'tg-flash') at(600, () => f.remove()); return f; },
    count: (n) => g.popUp(n, W / 2, H * 0.36, n === 'GO!' ? 900 : 680, n === 'GO!' ? 76 : 96, 'tg-count'),
    stage(name) { stageName.split(' ').filter(Boolean).forEach((c) => scene.classList.remove('tg-' + c)); stageName = name; name.split(' ').filter(Boolean).forEach((c) => scene.classList.add('tg-' + c)); },
    shakeNet() { const n = cam.querySelector('.tg-goal'); if (n) { n.classList.remove('net'); void n.offsetWidth; n.classList.add('net'); } },
    pan: (d) => life.pan(d, true), home: () => life.home(),
    edge(dir) { const e = document.createElement('div'); e.className = 'tg-edge ' + (dir < 0 ? 'l' : 'r'); e.textContent = dir < 0 ? '‹' : '›'; layer.appendChild(e); at(1500, () => e.remove()); },
    // the words stand over the one who speaks, wherever he is now
    say(who, key) {
      const list = (who === 'dog' ? api.DOG : api.LUCKY.antics)[key];
      if (!list) return 0;
      const ms = api.say(list, who), tail = () => { const [px] = who === 'dog' ? g.dogAt(0.5, 0) : g.luckyAt(0.5, 0), b = ui.bubble, w = b.offsetWidth || 200, left = clamp(px - w / 2, 12, W - w - 12); scene.style.setProperty('--tg-say', left + w / 2 + 'px'); scene.style.setProperty('--tg-tail', clamp(((px - left) / w) * 100, 10, 90) + '%'); };
      tail(); at(450, tail);
      return ms;
    },
    quiet: () => ui.bubble.classList.remove('show'),
    fly: api.fly, popUp: api.popUp, fxAt: api.fxAt, hearts: api.hearts, skyOf: api.skyOf, photo: api.photo, keepPhoto: api.keepPhoto, peek: api.peek,
    done: (stars) => finish(stars),
  };
  raf = requestAnimationFrame(function frame(ms) {
    if (over) return;
    raf = requestAnimationFrame(frame);
    const dt = clamp(last ? (ms - last) / 1000 : 0.016, 0, 0.05); last = ms;
    for (const f of ticks.splice(0)) if (f(dt) && !over) ticks.push(f);
  });

  function finish(stars) {
    if (over) return;
    over = true;
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout); stops.forEach(clearInterval);
    layer.classList.add('tg-out');
    setTimeout(() => layer.remove(), 400);
    undo.forEach((f) => f());
    g.stage(''); g.carry(null);
    scene.classList.remove('tg-on'); app.classList.remove('tg-play');
    scene.style.removeProperty('--tg-say'); scene.style.removeProperty('--tg-tail');
    life.home?.();
    L.classList.remove('strain');
    L.style.setProperty('--go', '600ms'); L.style.left = ''; L.style.removeProperty('--far');
    setTimeout(() => L.style.removeProperty('--go'), 700);
    const b = body();
    if (b) [...b.classList].filter((c) => /^(tg|d-)/.test(c)).forEach((c) => b.classList.remove(c));
    D.style.setProperty('--dgo', '600ms'); D.style.setProperty('--dx', '78%'); D.style.setProperty('--dfar', 0); D.classList.remove('behind');
    api.onDone(stars);
  }
  game.run(g);
  return { cancel: () => finish(null), on: () => !over };
}

// The games in the order to offer them: ones not played yet first (in a random order), then the ones played longest ago
export function offerGames(played = []) {
  const fresh = shuffle(TOGETHER.filter((t) => !played.includes(t.id)));
  const old = played.map((id) => TOGETHER.find((t) => t.id === id)).filter(Boolean);
  return [...fresh, ...old];
}
