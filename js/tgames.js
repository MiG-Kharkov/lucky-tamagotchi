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
//   g.buttons([{ html, cls, tap }])   big buttons in the place of the bar;  g.dots(n, i, ok)   how many rounds are left,
//                        and how the ones behind went (true: green, 'half': yellow, false: red)
//   g.say(who, key), g.at(ms, fn), g.every(ms, fn), g.tick(fn(dt)), g.sfx, g.fly, g.popUp, g.fxAt, g.hearts
//   g.two(pair), g.line(who, key)   words in both languages, a line of theirs
//   g.step               1–3: how hard it is. After three stars the next play is a step harder, after two weak ones a
//                        step easier; her stars never go down (stepOf, keepStep)
//   g.done(stars)        the game is over (1–3 stars: how well it went); the end card comes, with the game's tip on it
import { enrich, pictureOf } from './icons.js';
import { image, sprite } from './gamekit.js';
import { lane, band, path, runner, shadow, canRun } from './lane.js';
import { landOf } from './dig.js';
import { SPRITES } from './sprites.js';
import { stopSpeech } from './sound.js';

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

// Fetch: a ring lies on the grass, every time in another place; she flicks the ball that way and Tali runs after it. He
// brings back… something. Lucky stands on one side and Tali on the other, and now and then they change places
const RING = { meadow: 'flower', snow: 'snowflake', sand: 'star', candy: 'cookie', moon: 'star' };
const ring = (id) => `<svg viewBox="0 0 200 64"><ellipse cx="100" cy="32" rx="88" ry="25" fill="#fff" opacity=".3"/><ellipse cx="100" cy="32" rx="88" ry="25" fill="none" stroke="#FF5FA2" stroke-width="10"/><ellipse cx="100" cy="32" rx="88" ry="25" fill="none" stroke="#fff" stroke-width="5"/></svg>`
  + Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283; return `<i style="left:${(50 + Math.cos(a) * 44).toFixed(1)}%;top:${(50 + Math.sin(a) * 39).toFixed(1)}%;background-image:url(img/icons/${id}.webp)"></i>`; }).join('');
const fetch = {
  id: 'fetch', e: '🎾', name: ['Апорт', 'Fetch'], hint: ['Кинь мячик пальцем прямо в круг', 'Flick the ball into the ring'], tip: ['Чем медленнее бросок, тем ближе упадёт мячик.', 'The slower the flick, the nearer it lands.'],
  run(g) {
    const s = g.step - 1, finds = [...shuffle([['🎾', 'tgFetchBack'], ['🧦', 'tgFetchSock'], ['🪵', 'tgFetchStick']]).slice(0, 2), ['🥕', null]], FAR = -0.12, WIDE = [1.5, 1.2, 1.1][s], NEAR = [0.34, 0.3, 0.28][s];
    const sides = shuffle([1, -1, pick([1, -1])]), depth = [0.95, ...shuffle([[0.85, 1.1], [0.8, 1.15], [0.75, 1.2]][s])]; // Tali's side; how far the ring lies
    const half = (far) => ((g.unit * WIDE * g.size(far)) / 2 / g.W) * 100; // of the ring, % across
    let round = 0, best = 0;
    const hits = [], stand = (n, ms) => g.luckyGo(50 - sides[n] * 24, 0.06, ms);
    // Tali waits beside the ring, never in front of it: the first one lies in the middle and he sits at the edge, the
    // others lie at the edge and he stands further back in the middle
    const wait = (n, ms) => g.dogGo(50 + sides[n] * (n ? 3 : 36), n ? 0.62 : -0.1, ms);
    stand(0, 700); wait(0, 600);
    const next = () => {
      if (round === 3) return g.done(Math.max(1, hits.filter(Boolean).length));
      g.dots(3, round, hits);
      const way = sides[round], x0 = 50 + way * 2, rf = depth[round], near = half(rf) * 1.25, rx = 50 + way * (round ? rnd(27, Math.min(35, 48 - half(rf))) : rnd(9, 12));
      const goal = g.put(ring(RING[landOf(g.key)] || 'flower'), rx, rf, { cls: 'tg-ring', w: WIDE });
      goal.dip = g.unit * WIDE * 0.16; g.place(goal, rx, rf);
      const ball = g.put('🎾', x0, FAR, { cls: 'tg-ball', w: 0.42 });
      let thrown = false;
      g.dogDo('d-bow', 900); if (round) g.at(700, () => { if (!thrown) g.quiet(); }); // his words don't stand over the ring
      const [bx, by] = g.spot(x0, FAR);
      if (!round) { const [tx, ty] = g.spot(rx, rf), k = 150 / Math.hypot(tx - bx, ty - by); g.hand([[bx, by - 10], [bx + (tx - bx) * k, by - 10 + (ty - by) * k]], 900); }
      const pad = g.pad({
        move(x, y) { if (!thrown) { const dx = clamp(x - bx, -90, 90), dy = clamp(y - by, -100, 24); g.place(ball, x0 + (dx / g.W) * 100, FAR, -dy); } },
        up(p) {
          if (thrown) return;
          thrown = true; pad.remove();
          // the way of the flick says where, its speed how far; a tap: a short one, anywhere
          const tap = p.d < 12, far = tap ? 0.55 : clamp(0.35 + p.v * 0.56, 0.35, 1.45), side = tap ? rnd(-26, 26) : clamp((p.dx / Math.max(60, -p.dy)) * 46, -44, 44), to = [clamp(x0 + side, 6, 94), far];
          const from = [parseFloat(ball.style.left), FAR], up = ball.lift || 0;
          // near the ring it rolls in
          const hit = Math.abs(to[0] - rx) < near && Math.abs(far - rf) < NEAR;
          hits.push(hit);
          const end = hit ? [rx + clamp((to[0] - rx) * 0.4, -half(rf) * 0.5, half(rf) * 0.5), rf + clamp((far - rf) * 0.3, -0.05, 0.05)] : [clamp(to[0] + side * 0.12, 6, 95), Math.min(1.5, far + 0.08)];
          g.sfx.whoosh(); g.pose('happy', 1200, 'throw', 900); g.at(120, () => g.say('lucky', 'tgFetchThrow'));
          g.glide(ball, from, to, 620 + far * 420, { arc: 90 + far * 90, lift: up, spin: 900, then: () => {
            g.sfx.bonk();
            const m = Math.round(5 + far * 16), [x, y] = g.spot(...to), rec = m > best && best; best = Math.max(best, m);
            g.popUp(`${rec ? '🏆 ' : ''}${m} m`, x, y - 34, 1500, 26, 'pop-rise tg-num');
            g.glide(ball, to, end, 380, { arc: 16, spin: 260, then: () => {
              g.dots(3, hits.length, hits);
              if (!hit) return;
              const [ex, ey] = g.spot(...end);
              goal.classList.add('hit'); g.sfx.levelup(); g.fxAt(ex, ey - 8, ['⭐', '✨'], 8, 'spark'); g.say('lucky', 'tgFetchHit'); g.pose('laugh', 1400, 'hop');
            } });
          } });
          g.at(330, () => { g.sfx.gallop(); g.dogGo(end[0] + way * 3, end[1], 560 + far * 620, () => fetched(ball, goal)); });
        },
      });
    };
    const fetched = (ball, goal) => {
      const [item, key] = finds[round], last = round === 2, way = sides[last ? 2 : round + 1], paw = way > 0 ? 0.86 : 0.14;
      g.dogDo('d-sniff', 420); g.sfx.sniff();
      // he comes back to the side where he will wait, Lucky goes over to the other one
      g.at(420, () => { ball.remove(); goal.classList.add('off'); g.at(400, () => goal.remove()); g.carry(item); g.sfx.bark(); if (!last && way !== sides[round]) stand(round + 1, 800); g.dogGo(50 + way * rnd(14, 25), rnd(-0.06, 0.1), 900, () => {
        const [x, y] = g.dogAt(0.36, 0.5);
        g.carry(null); g.dogDo('hop', 600);
        if (key) { g.say('dog', key); g.fly(item, [x, y], g.luckyAt(paw, 0.93), 460, { arc: 34, size: 34, stay: 1300 }); g.pose('laugh', 1500, 'hop'); } else {
          g.fly(item, [x, y], g.luckyAt(0.5, 0.52), 560, { arc: 60, spin: 200, size: 34 });
          g.at(560, () => { g.pose('eat', 1900); g.sfx.crunch(); g.say('lucky', 'tgFetchCarrot'); g.hearts(...g.luckyAt(0.5, 0.2), 6); });
        }
        round++;
        g.at(last ? 3600 : 1200, () => { if (!last) wait(round, 400); });
        g.at(last ? 3600 : 1700, next);
      }); });
    };
    g.at(800, next);
  },
};

// Hide and seek: she closes her eyes while he hides; then she looks round the whole wide world. He can't sit still: his
// ears pop up over the bush now and then, and other bushes have other guests. A wrong bush costs a second
const GUESTS = ['🐸', '🦔', '🐿️', '🦋', '🐞', '🐦'];
const hide = {
  id: 'hide', e: '🌳', name: ['Прятки', 'Hide and seek'], hint: ['Осмотрись вокруг и найди Тали', 'Look around and find Tali'], tip: ['Сначала смотри, потом нажимай: ушки его выдают.', 'Look first, then tap: his ears give him away.'],
  run(g) {
    const [dir, id] = HIDEOUT[landOf(g.key)], html = art(dir, id, BUSH);
    const PLACES = g.wide ? [[-36, 0.65], [-13, 1.05], [49, 0.95], [83, 0.55], [120, 0.8]] : [[48, 0.62], [68, 1.15], [90, 0.6]];
    const s = g.step - 1, PEEP = [1, 0.8, 0.62][s], found = []; // each step his ears pop up for a shorter time, and more of the others move
    let round = 0, spot = -1, misses = 0, on = false, since = 0, moved = 0, waitTill = 0;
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
      if (round === 3) { g.stage(''); g.dogGo(72, 0, 500); g.at(700, () => g.done(Math.max(1, found.filter((x) => x === true).length))); return; }
      g.dots(3, round, found);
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
      const long = since > 6, other = () => { const b = bushes[pick(PLACES.map((_, i) => i).filter((i) => i !== spot))]; rustle(b); return b; };
      if (!long && (round || s) && since % (s ? 2 : 3) === (s ? 0 : 2)) {
        // from the second step the guest looks out too: a frog is not a dog
        const b = other(); g.sfx.puff();
        if (s && b) { const [x, y] = g.spotOf(b); if (x > 0 && x < g.W) g.popUp(pick(guests), x, y - 66, 800, 34, 'pop-rise'); }
      } else {
        if (s > 1 && !long) other(); // on the last step two bushes move at once, and only one has ears
        rustle(bushes[spot]); g.sfx.squeak(); g.dogPeep(long ? 1300 : [1250, 900, 700][round] * PEEP); // she has looked for long: he shows himself well
        const [x] = g.spotOf(bushes[spot]);
        if (since > 2 && (x < 0 || x > g.W)) { g.edge(x < 0 ? -1 : 1); g.sfx.bark(); } // she looks on the wrong side
      }
      g.at([2200, 2700, 3000][round], () => { if (n === round) peep(); });
    };
    function look(i) {
      if (!on || moved > 12 || performance.now() < waitTill) return;
      const b = bushes[i], [x, y] = g.spotOf(b);
      rustle(b); g.hand(null);
      if (i !== spot) {
        misses++;
        g.sfx.puff(); g.fxAt(x, y - 40, ['🍃'], 4, 'drop');
        g.popUp(guests[(i + round) % guests.length], x, y - 62, 1300, 36, 'pop-rise');
        g.say('lucky', 'tgHideMiss');
        // nobody here: the bushes keep still for a moment, so looking first is quicker than trying them all
        waitTill = performance.now() + 1000; g.stage('hiding wait'); g.at(1000, () => { if (on) g.stage('hiding'); });
        return;
      }
      on = false;
      found.push(misses ? 'half' : true); g.dots(3, round + 1, found);
      g.dogFound(); g.sfx.bark(); g.say('dog', 'tgHideOut'); g.fxAt(x, y - 60, ['✨', '🍃'], 7, 'spark');
      g.at(900, () => { g.home(); g.dogGo(66, 0, 800, () => { g.dogDo('hop', 600); g.hearts(...g.dogAt(0.5, 0.1), 3); }); });
      g.at(1500, () => { g.pose('laugh', 1500, 'binky'); g.say('lucky', 'tgHideFound'); });
      g.at(3600, () => { round++; play(); });
    }
    g.at(700, play);
  },
};

// Football: five kicks at Tali's goal. The ball flies the way she flicks it. He walks along the line and dives after it,
// remembers the side she used last, and from the third kick on he feints: a step to one side, and back again
const football = {
  id: 'football', e: '⚽', name: ['Футбол', 'Football'], hint: ['Пробей туда, где нет вратаря', "Shoot where the goalie isn't"], tip: ['Дождись, когда он уйдёт к одному углу, и бей в другой.', 'Wait till he walks to one corner, then shoot at the other.'],
  run(g) {
    const FAR = 0.92, MID = 64, HALF = 28, AT = [MID, -0.1], score = [], land = [];
    const s = g.step - 1, QUICK = 1 + s * 0.17; // each step he walks and dives quicker and feints from an earlier kick
    let kick = 0, kx = MID, c = MID, dive = null, t = rnd(0, 4), ready = false, side = 0, row = 0, feint = null, feintAt = 0, told = false;
    g.stage('kick'); g.luckyGo(17, 0.9, 700); g.dogGo(MID, FAR, 800);
    g.put(art('play', 'goal', GOAL), MID, FAR + 0.05, { cls: 'tg-goal', px: g.W * 0.6 });
    g.say('dog', 'tgKeeper');
    g.at(900, () => { ready = true; g.tick((dt) => {
      if (dive) kx += clamp(dive.to - kx, -dive.v * dt, dive.v * dt); else {
        t += dt * (0.95 + kick * 0.17) * QUICK;
        c += (MID + side * Math.min(17, 2 + row * 6) - c) * Math.min(1, dt * 1.4); // he keeps nearer to her favourite corner
        if (kick > 1 - s && !feint && t > feintAt) { feint = { way: pick([-1, 1]), t: 0 }; g.dogDo(feint.way < 0 ? 'tgLeanL' : 'tgLeanR', 640); }
        let off = 0;
        if (feint) { feint.t += dt; off = feint.way * 10 * Math.sin(Math.PI * Math.min(1, feint.t / 0.7)); if (feint.t > 0.7) { feint = null; feintAt = t + rnd(1, 2.4); } }
        kx = clamp(c + Math.sin(t * 1.5) * HALF * 0.6 + off, MID - HALF, MID + HALF);
      }
      g.dogSet(kx, FAR);
    }); shoot(); });
    g.peek({ keeper: () => kx, mid: MID, half: HALF, score, land });
    const shoot = () => {
      if (kick === 5) { const n = score.filter(Boolean).length; g.dogGo(76, 0, 700); return g.at(500, () => g.done(n >= 4 ? 3 : n >= 2 ? 2 : 1)); }
      g.dots(5, kick, score); dive = null; feint = null; feintAt = t + rnd(0.4, 1.6);
      const ball = g.put('⚽', ...AT, { cls: 'tg-ball', w: 0.4 }), [bx, by] = g.spot(...AT);
      if (!kick) { const w = pick([-1, 1]); g.hand([[bx, by - 10], [bx + w * 66, by - 140]], 900); }
      let done = false;
      const pad = g.pad({ down: g.quiet, up(p) {
        if (done || !ready) return;
        // the way of the flick: 28° is a corner, 45° goes wide; a tap: straight to that place
        const tap = p.d < 14;
        if (tap ? p.y > by - 40 : p.dy > -14) return;
        done = true; pad.remove();
        const pct = clamp(tap ? (p.x / g.W) * 100 : MID + clamp(p.dx / Math.max(40, -p.dy), -1.1, 1.1) * 48, MID - HALF * 1.45, MID + HALF * 1.45), out = Math.abs(pct - MID) > HALF * 1.02, post = out && Math.abs(pct - MID) < HALF * 1.16, high = clamp(p.v * 0.22, 0.08, 0.62), ms = clamp(620 - p.v * 110, 380, 620);
        const way = Math.abs(pct - MID) < 9 ? 0 : Math.sign(pct - MID), knew = way && way === side;
        g.sfx.bonk(); g.pose('happy', 1000, 'hop', 600);
        // he sees where it goes a moment later and jumps; to the side he waits for, at once
        g.at(knew ? 60 : 130, () => { dive = { to: clamp(pct, MID - HALF, MID + HALF), v: (28 + kick * 2) * (knew ? 1.3 : 1) * QUICK }; g.dogDo(pct < kx ? 'tgDiveL' : 'tgDiveR', 900); });
        const lift = g.W * 0.24 * high;
        g.glide(ball, AT, [pct, FAR + 0.02], ms, { arc: lift + 14, up: lift, spin: 720, then: () => {
          const [x, y] = g.spot(pct, FAR), saved = !out && Math.abs(pct - kx) < 6.5;
          score.push(!out && !saved); land.push(Math.round(pct - MID));
          if (!out && !saved) { g.sfx.fanfare(); g.fxAt(x, y - lift, ['🎉', '⭐', '✨'], 10, 'spark'); g.say('lucky', 'tgGoal'); g.pose('laugh', 1500, 'binky'); g.shakeNet(); } else if (saved) {
            const tell = knew && row > 1 && !told; told ||= tell;
            g.sfx.catch(); g.say(tell ? 'dog' : 'lucky', tell ? 'tgKeeperKnows' : 'tgSaved'); g.pose('surprised', 1300, 'startle', 1000); ball.remove(); g.carry('⚽'); g.at(1300, () => g.carry(null));
          } else { g.sfx[post ? 'bonk' : 'whoosh'](); g.glide(ball, [pct, FAR], post ? [pct + (pct < MID ? -9 : 9), 0.4] : [pct + (pct < MID ? -12 : 12), 1.5], 600, { arc: 30, spin: 500 }); g.pose('surprised', 1000, 'startle', 900); }
          row = way && way === side ? row + 1 : way ? 1 : 0; side = way;
          g.dots(5, kick + 1, score);
          kick++;
          g.at(2000, () => { ball.remove(); shoot(); });
        } });
      } });
    };
  },
};

// Tug of war over a puddle, the best of three. It is about rhythm: while Tali pulls she waits (too early, and Lucky is out
// of breath), and when Tali takes a breath she pulls. His breaths get shorter. From the second step the button doesn't
// say when any more: she watches Tali, and he bluffs (a wink instead of puffs of breath). Somebody gets wet
const PULL = ['Тяни!', 'PULL!'], WAIT = ['Подожди…', 'Wait…'], WATCH = ['Следи за ним!', 'Watch him!'];
const tug = {
  id: 'tug', e: '🧣', name: ['Перетягивание', 'Tug of war'], hint: ['Тяни, когда Тали отдыхает', 'Pull when Tali takes a breath'], tip: ['Не тяни рано: у Лаки кончатся силы. Две победы подряд — три звезды!', 'Too early, and Lucky has no strength left. Win both for three stars!'],
  run(g) {
    const s = g.step - 1, L0 = 28, T0 = 80, BREATH = [[1.15, 0.95, 0.85], [1.25, 1.1, 0.95], [1.12, 0.98, 0.84]][s], HOLD = [[22, 25, 28], [18, 21, 24], [18, 21, 24]][s], PULLS = [18, 19, 21][s], BLUFF = [0, 0.4, 0.6][s], won = [];
    let pos = 0, power = 1, on = false, tired = false, until = 0, T = 0, last = -9, puffAt = 0, told = -1, trick = false, tricked = false, fooled = false, sure = false, seen = false; // sure: the next chance for a bluff is taken
    if (s) g.hint(['Тали пыхтит 💨 — тяни. Подмигнул 😏 — это обман!', 'He puffs 💨: pull. He winks 😏: a trick!']);
    const puddle = g.put(art('run', 'puddle', PUDDLE), 54, 0.02, { cls: 'tg-puddle', w: 1.25 });
    const rope = document.createElement('div');
    rope.className = 'tg-scarf'; rope.innerHTML = art('play', 'scarf', '') + '<b></b>'; rope.classList.toggle('drawn', !SPRITES.play?.scarf);
    g.layer.appendChild(rope);
    g.luckyGo(L0, 0, 600); g.dogGo(T0, 0, 600);
    const tie = () => { const [x0, y0] = g.luckyAt(0.56, 0.83), [x1, y1] = g.dogAt(0.4, 0.5), d = Math.hypot(x1 - x0, y1 - y0); rope.style.width = d + 'px'; rope.style.transform = `translate(${x0}px, ${y0}px) rotate(${Math.atan2(y1 - y0, x1 - x0)}rad)`; };
    tie();
    g.say('dog', 'tgTugGo');
    const [btn] = g.buttons([{ html: s ? `<i>🐾</i><span>${g.two(WATCH)}</span>` : `<i>🐾</i><span class="go">${g.two(PULL)}</span><span class="no">${g.two(WAIT)}</span>`, cls: 'tg-tug' + (s ? ' watch' : ''), tap: () => pull() }]);
    g.pad({ down: () => pull() });
    // when to pull: the button, his pose and the puffs all say it
    const stance = () => {
      const ms = Math.max(200, (until - T) * 1000 + 80);
      btn.classList.toggle('now', tired && !s); g.still('strain', tired ? 'tgPull' : 'tgPant');
      if (tired) { g.sfx.puff(); g.dogDo('tgPant', ms); puffAt = 0; } else { g.dogDo('tgPull', ms); if (T > 0.5) g.sfx.thump(); }
      g.pose(power < 0.4 ? 'tired' : 'ok', ms, 'strain', ms);
    };
    const begin = () => {
      const n = won.length, mine = won.filter(Boolean).length;
      if (mine === 2 || n - mine === 2) return finish(mine);
      g.dots(3, n, won);
      pos = 0; power = 1; tired = trick = tricked = false; T = 0; last = -9; until = rnd(1.1, 1.6);
      g.luckyGo(L0, 0, 420); g.dogGo(T0, 0, 420);
      g.at(620, () => { on = true; stance(); if (!n) { g.say('lucky', 'tgTugGo'); } });
    };
    const pull = () => {
      if (!on) return;
      last = T;
      if (tired) { pos += PULLS * power; g.sfx.tap(); g.fxAt(...g.dogAt(0.5, 0.2), ['💦'], 1, 'spark'); if (pos >= 100) end(true); return; }
      // too early: it hardly moves, and he has less strength for the right moment
      pos += 1.5 * power; power = Math.max(0.05, power - (trick ? 0.3 : 0.17));
      if (trick && !fooled) { fooled = true; g.say('dog', 'tgTugTrick'); }
      g.sfx.tick(); btn.classList.remove('early'); void btn.offsetWidth; btn.classList.add('early');
      g.fxAt(...g.luckyAt(0.7, 0.2), ['💦'], 1, 'drop');
      if (power < 0.4 && told !== won.length) { told = won.length; g.pose('tired', 1200); g.say('lucky', 'tgTugEarly'); }
    };
    g.peek({ get now() { return on && tired; }, get trick() { return on && trick; }, won, power: () => power, pos: () => pos });
    g.at(900, begin);
    g.tick((dt) => {
      tie();
      if (!on) return;
      T += dt;
      if (T > until) {
        // a bluff: he leans back and winks, but he doesn't puff. After one the next is a real breath. The first one comes
        // after his first breath for sure: the hint speaks of it
        if (!tired && !trick && !tricked && (sure || Math.random() < BLUFF)) { trick = tricked = true; sure = false; seen = true; until = T + 0.9; g.still('strain', 'tgPull'); g.dogDo('tgTilt', 880); g.popUp('😏', ...g.dogAt(0.3, -0.12), 880, 38, 'pop-rise'); g.sfx.squeak(); } else if (trick) { trick = false; until = T + rnd(0.5, 1); stance(); } else { tired = !tired; if (tired) { tricked = false; sure = s > 0 && !seen; } until = T + (tired ? BREATH[won.length] : rnd(1.1, 1.8)); stance(); }
      }
      if (T - last > 0.55) power = Math.min(1, power + dt * 1.3);
      if (tired && T > puffAt) { puffAt = T + 0.35; g.popUp('💨', ...(s ? g.dogAt(0.3, -0.06) : g.dogAt(0.2, 0.2)), 700, s ? 40 : 24, 'pop-rise'); }
      pos = clamp(pos - (tired ? 3 : HOLD[won.length]) * dt, -100, 100);
      const slide = -pos * 0.045;
      g.luckySet(L0 + slide); g.dogSet(T0 + slide, 0);
      if (pos <= -99.9 || T > 9.5 + s * 2) end(pos > 0);
    });
    function end(ok) {
      on = false; won.push(ok); btn.classList.remove('now'); g.still('strain', 'tgPull', 'tgPant'); g.dots(3, won.length, won);
      const mine = won.filter(Boolean).length;
      if (mine === 2 || won.length - mine === 2) return g.at(120, begin);
      // the one who lost stumbles up to the puddle and back
      if (ok) { g.sfx.happy(); g.dogGo(67, 0, 260, () => g.dogDo('tgTilt', 700)); g.pose('laugh', 1300, 'hop'); g.popUp('⭐', ...g.luckyAt(0.5, 0.05), 1300, 34, 'pop-rise'); } else { g.sfx.bark(); g.luckyGo(38, 0, 260); g.pose('surprised', 1200, 'startle', 900); g.dogDo('hop', 600); g.popUp('⭐', ...g.dogAt(0.5, 0.05), 1300, 34, 'pop-rise'); }
      g.at(1400, begin);
    }
    function finish(mine) {
      const win = mine === 2, splash = () => { g.sfx.splash(); g.fxAt(...g.spotOf(puddle), ['💧', '💦', '💧'], 12, 'spark'); };
      g.buttons([]); rope.classList.add('gone'); g.pose('ok', 10, null);
      if (win) { // Tali flies into the puddle and shakes himself
        g.dogGo(55, 0.01, 320, () => { splash(); g.dogDo('tgFlop', 1300); }); g.pose('laugh', 2400, 'binky');
        g.at(1900, () => { g.dogDo('tgWiggle', 1000); g.sfx.shake(); [0, 200, 400].forEach((d) => g.at(d, () => g.fxAt(...g.dogAt(0.5, 0.4), ['💧'], 4, 'spark'))); g.pose('laugh', 1600, 'shiver', 700); });
      } else { g.luckyGo(50, 0.01, 320); g.at(330, () => { splash(); g.pose('laugh', 2200, 'flop', 1600); g.dogDo('hop', 600); }); }
      g.at(700, () => g.say('lucky', win ? 'tgTugWin' : 'tgTugLose'));
      g.at(3700, () => g.done(win ? (won.length === 2 ? 3 : 2) : 1));
    }
  },
};

// Dance-off: Tali shows moves in the coloured lights, she repeats them on the floor pads, Lucky dances them; then a disco
const ICON = { spin: '<svg viewBox="0 0 48 48"><path d="M38 24a14 14 0 1 1-5-10.7" /><path d="M35 5v10H25" /></svg>', jump: '<svg viewBox="0 0 48 48"><path d="M24 41V10M11 22 24 8l13 14" /></svg>', wave: '<svg viewBox="0 0 48 48"><path d="M5 26c5-13 10-13 15 0s10 13 15 0c2-5 5-8 8-8" /></svg>' };
const MOVES = [['spin', '#4DA3FF', 'pirouette', 'dogspin', 523], ['jump', '#FF5FA2', 'bigjump', 'hop', 659], ['wave', '#FFB21A', 'shimmy', 'tgWiggle', 784]];
const dance = {
  id: 'dance', e: '💃', name: ['Танцевальный баттл', 'Dance-off'], hint: ['Смотри на Тали и повтори', 'Watch Tali, then copy the dance'], tip: ['Звезда за каждый танец с первого раза. Называй шаги про себя!', 'A star for each dance copied first time. Name the steps in your head!'],
  run(g) {
    const s = g.step - 1, right = []; // three to five moves; each step one longer (up to seven) and a little quicker
    let round = 0, seq = [], want = 0, listening = false, again = false;
    g.luckyGo(29, 0, 600); g.dogGo(76, 0, 600); g.stage('disco');
    const mine = g.put('', 29, 0.02, { cls: 'tg-light', w: 1.9 }), his = g.put('', 76, 0.02, { cls: 'tg-light', w: 1.35 });
    const pads = g.buttons(MOVES.map(([ic, c], i) => ({ html: ICON[ic], cls: 'tg-pad', color: c, tap: () => press(i) })));
    const light = (i, floor) => { pads[i].classList.add('on'); floor.style.setProperty('--c', MOVES[i][1]); floor.classList.add('on'); g.at(430, () => { pads[i].classList.remove('on'); floor.classList.remove('on'); }); };
    const show = () => {
      if (round === 3) return finale();
      g.dots(3, round, right);
      if (!again) do seq = Array.from({ length: round + 3 + s }, () => Math.floor(Math.random() * 3)); while (new Set(seq).size < 2);
      want = 0; listening = false; g.turn(false);
      const step = 1000 - round * 90 - s * 110;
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
        if (again) { again = false; right.push(false); round++; } else again = true;
        g.at(2100, show);
        return;
      }
      if (++want === seq.length) { listening = false; right.push(again ? 'half' : true); again = false; round++; g.turn(false); g.dots(3, round, right); g.sfx.sparkle(); g.hearts(...g.luckyAt(0.5, 0.1), 3); g.at(1300, show); }
    }
    function finale() {
      g.buttons([]); g.dots(3, 3, right);
      g.say('lucky', 'tgDanceAll'); g.sfx.disco(); g.pose('laugh', 3400, 'disco', 3400);
      let k = 0; g.every(260, () => { const c = MOVES[k++ % 3][1]; for (const f of [mine, his]) { f.style.setProperty('--c', c); f.classList.add('on'); } });
      g.dogDo('dogspin', 1400); g.at(1500, () => g.dogDo('hop', 600)); g.at(2100, () => g.dogDo('dogspin', 1400));
      g.fxAt(g.W / 2, g.H * 0.4, ['🎵', '🎶', '✨'], 9, 'spark');
      // a dance at the second try is half a star; the whole ones count
      g.at(3800, () => g.done(Math.max(1, Math.floor(right.reduce((q, x) => q + (x === true ? 1 : x ? 0.5 : 0), 0)))));
    }
    g.at(700, show);
  },
};

// Treasure: Tali sniffs at three heaps, and his tail wags over the right one. From the second round on it wags at another
// one too, only shorter. She watches him, picks one and digs; she needn't wait till he has been at all of them
const GOOD = [['💖', 'tgDigHearts'], ['🦴', 'tgDigBone'], ['🥕', 'tgDigCarrot']], JUNK = ['👢', '🧦', '🪱', '🥄', '🍂'];
const dig = {
  id: 'dig', e: '🦴', name: ['Клад', 'Treasure hunt'], hint: ['Где Тали виляет хвостом? Копай там!', "Where does Tali's tail wag? Dig there!"], tip: ['Дождись всех трёх кучек и считай, пока он виляет.', 'Wait for all three heaps and count while his tail wags.'],
  run(g) {
    const XS = [17, 50, 83], goods = shuffle(GOOD), WAGS = [[[1100, 0, 0], [1400, 750, 0], [1250, 850, 0]], [[1350, 850, 0], [1300, 950, 600], [1250, 950, 0]], [[1400, 1100, 750], [1300, 1080, 850], [1250, 1060, 750]]][g.step - 1], right = []; // how long at the right heap, at the next, at the last
    let round = 0;
    g.stage('heaps'); g.luckyGo(24, 0.98, 700); g.dogGo(92, 0.3, 500);
    const play = () => {
      if (round === 3) { g.dogGo(76, 0, 500); g.luckyGo(33, 0, 600); return g.at(700, () => g.done(Math.max(1, right.filter(Boolean).length))); }
      if (round === 1 || g.step > 1) g.hint(['Где хвост виляет дольше? Копай там!', 'Where does his tail wag longest? Dig there!']);
      g.dots(3, round, right);
      const heaps = XS.map((x, i) => { const h = g.put(art('play', 'mound', MOUND), x, -0.12, { cls: 'tg-mound', w: 1.08, tap: () => scoop(i) }); h.style.animationDelay = i * 140 + 'ms'; h.left = 3; return h; });
      const good = Math.floor(Math.random() * 3), order = shuffle([0, 1, 2]), wag = []; [good, ...shuffle([0, 1, 2].filter((i) => i !== good))].forEach((i, n) => { wag[i] = WAGS[round][n]; });
      const junk = shuffle(JUNK);
      let open = -1, seen = 0;
      if (!round) g.say('dog', 'tgDigGo');
      // the clue: he sniffs at each of them; at an empty one he sneezes or shakes his head
      const visit = (k) => {
        if (open >= 0) return;
        if (k === 3) { g.dogGo(92, 0.34, 420); heaps.forEach((h) => h.classList.add('ask')); return; }
        const i = order[k];
        g.dogGo(XS[i] + 4, 0.1, 380, () => {
          if (open >= 0) return;
          g.dogDo('d-sniff', 640); g.sfx.sniff();
          g.at(650, () => {
            if (open >= 0) return;
            const ms = wag[i];
            seen++;
            if (ms) { g.dogDo('tgWag', ms); g.sfx.bark(); if (!round) g.fxAt(...g.dogAt(0.8, 0.5), ['✨'], 3, 'spark'); } else g.dogDo(k % 2 ? 'sneeze' : 'tgTilt', 600);
            g.at((ms || 600) + 120, () => visit(k + 1));
          });
        });
      };
      g.at(550, () => visit(0));
      function scoop(i) {
        if (!seen || (open >= 0 && open !== i) || heaps[i].left <= 0) return;
        if (open < 0) g.still('strain', 'tgWag');
        open = i; g.hand(null);
        heaps.forEach((h) => h.classList.remove('ask'));
        const h = heaps[i], [x, y] = g.spotOf(h);
        h.left--;
        g.sfx.puff(); g.fxAt(x, y - 24, ['🟤', '🟤', '💨'], 5, 'spark'); h.style.setProperty('--dug', 1 - h.left / 3);
        h.classList.remove('tg-hit'); void h.offsetWidth; h.classList.add('tg-hit');
        if (h.left) return;
        h.innerHTML = art('play', 'hole', HOLE); h.classList.add('open');
        const won = i === good, [e, key] = won ? goods[round] : [junk[0], junk[0] === '👢' ? 'tgDigBoot' : null];
        g.popUp(e, x, y - 46, 2100, 50, 'pop-rise'); g.sfx[won ? 'levelup' : 'pop']();
        if (key) g.say('lucky', key);
        right.push(won); g.dots(3, round + 1, right);
        if (won) { g.fxAt(x, y - 50, ['✨', '⭐'], 9, 'spark'); g.dogGo(XS[i] + (i === 2 ? -20 : 20), 0.06, 400, () => g.dogDo('hop', 600)); g.pose('laugh', 1600, 'binky'); if (e === '💖') g.hearts(x, y - 50, 6); } else {
          g.pose('laugh', 1600, 'hop'); g.dogDo('sneeze', 600);
          g.at(900, () => { const [gx, gy] = g.spotOf(heaps[good]); g.popUp(goods[round][0], gx, gy - 34, 1300, 36, 'pop-rise'); }); // it was there
        }
        g.at(won ? 2100 : 2300, () => { heaps.forEach((q) => { q.classList.add('off'); g.at(350, () => q.remove()); }); round++; g.at(400, play); });
      }
    };
    g.at(700, play);
  },
};

// Race: seen from the side, over logs and rocks to the finish. A tap is a jump, a finger that stays down a longer one (for
// two logs close together). Carrots and a clean jump give speed; a jump over nothing costs some
const HURDLE = { meadow: ['log', 'rock', 'stump'], sand: ['sandcastle', 'rock', 'log'], snow: ['snowpile', 'rock', 'log'], candy: ['gumdrop', 'log'], moon: ['moonrock'] };
const WIDE = { log: 92, rock: 74, stump: 78, sandcastle: 84, snowpile: 92, gumdrop: 70, moonrock: 78 }, HIGH = { log: 34, rock: 38, stump: 40, sandcastle: 48, snowpile: 40, gumdrop: 44, moonrock: 42 };
const LEN = 6400, FRAMES = { jump: 8, fall: 9, oops: 12, cheer: 13 };
const race = {
  id: 'race', e: '🏁', name: ['Гонка', 'Race'], hint: ['Нажми: прыжок. Держи: длинный прыжок!', 'Tap to jump. Hold for a long jump!'], tip: ['Прыгай у самого бревна. Морковки и чистые прыжки ускоряют!', 'Jump close to the log. Carrots and clean jumps make him faster!'],
  run(g) {
    g.stage('lane');
    const box = g.full('tg-race', '<canvas></canvas><div class="tg-track"><i class="t"></i><i class="l"></i><b>🏁</b></div>'), cv = box.querySelector('canvas'), x = cv.getContext('2d');
    const key = canRun(g.key) ? g.key : 'garden', S = lane(key), sheet = image('img/run/lucky.webp'), dogs = image('img/run/tali.webp'), ids = HURDLE[S.land], pic = Object.fromEntries(ids.map((i) => [i, image(`img/run/${i}.webp`)])), flag = image('img/play/finish.webp');
    box.insertAdjacentHTML('afterbegin', `<div class="tg-sky">${g.skyOf(key)}</div>`);
    const dpr = Math.min(devicePixelRatio || 1, 2), W = box.clientWidth, H = box.clientHeight, u = H / 760, VW = W / u, gy = H * 0.77;
    cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const things = [], food = [], G = S.moon ? 1500 : 2050, carrot = sprite('🥕', 40 * u, dpr);
    // three times on the way (a time more each step) two of them stand close together: only a long jump gets over both
    const s = g.step - 1, PACE = [0.985, 1.08, 1.15][s], SURE = [0.84, 0.9, 0.95][s], WAITS = [0.86, 0.9, 0.95][s], CATCH = [1.07, 1.18, 1.26][s], GAP = S.moon ? 215 : 150, twos = Array.from({ length: 3 + s }, (_, i) => 1450 + (i + rnd(0, 0.45)) * (3900 / (3 + s)));
    for (let d = 760; d < LEN - 420; d += rnd(380, 560)) {
      const id = pick(ids);
      things.push({ d, id });
      if (d > twos[0]) { twos.shift(); d += GAP; things.push({ d, id, two: 1 }); }
      if (Math.random() < 0.55) food.push({ d: d + rnd(150, 210), y: Math.random() < 0.5 ? 26 : 118 });
    }
    const L = { d: 0, y: 0, vy: 0, v: 0, slow: 0, fast: 0, heavy: 0, step: 0, hold: false, from: 0, over: null, got: 0, idle: 0, flaps: 0 }, T = { d: 66, y: 0, vy: 0, v: 0, slow: 0, step: 0 }; // Tali stands a nose ahead, so both are seen
    const CLEAN = 2; // a win with more bumps and empty jumps than this is two stars
    let go = false, end = 0, first = null, bumps = 0, idles = 0;
    const jump = () => { if (!go || end) return; if (L.y > 0.5) { L.flaps++; return; } L.vy = S.moon ? 700 : 760; L.y = 1; L.from = L.d; L.over = null; L.got = 0; L.flaps = 0; g.sfx.boing(); };
    // back on the ground: a clean jump gives a push, a jump over nothing, or
    // tapping on and on in the air, makes him heavy (the more of them, the heavier)
    const land = () => {
      if (L.slow > 0) return;
      if (L.over && L.flaps < 2) { L.idle = 0; if (L.over.d - L.from < 150) { L.fast = Math.max(L.fast, 0.45); g.sfx.sparkle(); g.fxAt(VW * 0.3 * u, gy - 10 * u, ['✨'], 3, 'spark'); } } else if (!L.got || L.flaps > 1) { L.idle++; idles++; L.heavy = Math.min(1.1, 0.35 + L.idle * 0.2); L.fast = 0; g.sfx.puff(); g.fxAt(VW * 0.3 * u, gy - 6 * u, ['💨'], 2, 'spark'); }
    };
    box.addEventListener('pointerdown', (e) => { e.stopPropagation(); L.hold = true; g.hand(null); jump(); });
    box.addEventListener('pointerup', () => { L.hold = false; }); box.addEventListener('pointercancel', () => { L.hold = false; });
    g.peek({ L, T, things, food, jump, len: LEN });
    g.say('lucky', 'tgRaceGo');
    ['3', '2', '1'].forEach((n, i) => g.at(900 + i * 700, () => { g.count(n); g.sfx.beep(false); }));
    g.at(3000, () => { g.count('GO!'); g.sfx.beep(true); g.say('dog', 'tgRaceGo'); go = true; L.v = T.v = 200; });
    const fall = (r, dt, hold) => { if (r.y > 0 || r.vy > 0) { r.vy -= G * (hold && r.vy > 0 ? 0.62 : 1) * dt; r.y += r.vy * dt; if (r.y <= 0) { r.y = 0; r.vy = 0; } } };
    g.tick((dt) => {
      if (go && !end) {
        L.slow -= dt; L.fast -= dt; L.heavy -= dt; T.slow -= dt;
        const top = 335 * (L.slow > 0 ? 0.42 : L.heavy > 0 ? 0.55 : 1) * (L.fast > 0 ? 1.28 : 1);
        L.v += (top - L.v) * Math.min(1, dt * 4); L.d += L.v * dt;
        // Tali keeps close: a little quicker when he is behind, slower when she is; he trips now and then
        const gap = T.d - L.d, his = 335 * (T.slow > 0 ? 0.45 : 1) * (gap > 90 ? WAITS : gap < -120 ? CATCH : PACE);
        T.v += (his - T.v) * Math.min(1, dt * 4); T.d += T.v * dt;
        for (const t of things) {
          if (!t.l && Math.abs(t.d - L.d) < WIDE[t.id] * 0.3 + 12 && L.y < HIGH[t.id] - 12) { t.l = 1; L.slow = 0.75; L.fast = 0; bumps++; g.sfx.bonk(); }
          if (!t.p && L.d > t.d) { t.p = 1; if (!t.l && L.y > 0) L.over ||= t; }
          if (t.two && !t.told && t.d - L.d < 520) { t.told = 1; if (bumps || t === things.find((q) => q.two)) g.popUp('Hold!', W * 0.5, H * 0.4, 1100, 44, 'tg-count'); }
          if (!t.t && t.d - T.d < 74 && t.d > T.d) { t.t = 1; if (T.y > 0) continue; if (Math.random() < SURE) { T.vy = S.moon ? 520 : 560; T.y = 1; } else t.trip = 1; }
          if (t.trip === 1 && t.d - T.d < 14) { t.trip = 2; T.slow = 0.7; }
        }
        for (const f of food) if (!f.got && Math.abs(f.d - L.d) < 44 && Math.abs(f.y - L.y - 42) < 64) { f.got = 1; L.got = 1; L.fast = 1.3; g.sfx.catch(); g.popUp('⚡', VW * 0.3 * u, gy - (L.y + 120) * u, 700, 30, 'pop-rise'); }
        if (!first && Math.max(L.d, T.d) >= LEN) { first = Math.abs(L.d - T.d) < 26 ? 'both' : L.d > T.d ? 'lucky' : 'tali'; end = 0.01; finish(); }
      } else if (end) { end += dt; for (const r of [L, T]) { r.v += ((r.d < LEN + (r === L ? 150 : 210) ? 300 : 0) - r.v) * Math.min(1, dt * 5); r.d += r.v * dt; } }
      const up = L.y > 0; fall(L, dt, L.hold); if (up && !L.y && go && !end) land(); fall(T, dt, true);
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
      g.at(first === 'tali' ? 5000 : 3600, () => g.done(first !== 'tali' ? (bumps + idles <= CLEAN ? 3 : 2) : bumps + idles < 6 ? 2 : 1));
    }
  },
};

// Photo time: they pull faces, and Lucky has a wish: which one to catch (a small picture shows it). Three pictures, a new
// wish for each, and she keeps the best one in the book about Lucky. The wish comes only now and then, so she watches
// and waits; each step the faces change quicker, and some are nearly right (only one of the two)
const FACES = [['laugh', 'hop'], ['wink', 'tilt'], ['cheeky', 'shimmy'], ['surprised', 'startle'], ['stars', 'proud'], ['grin', 'bigears'], ['smug', 'peek'], ['hearts', 'proud']];
const DOG_FACES = [['happy', 'tgTongue'], ['surprised', 'hop'], ['sleep', 'tgTilt'], ['happy', 'sneeze'], ['happy', 'perk'], ['happy', 'tgWiggle']];
// f: Lucky's faces that will do (the first is in the small picture), d: Tali's (none: any), key: his words for it (js/together.js)
const WISHES = [{ f: ['laugh', 'grin'], d: 'happy', key: 'tgWishLaugh' }, { f: ['surprised'], d: 'surprised', key: 'tgWishWow' }, { f: ['wink', 'cheeky'], key: 'tgWishWink' }, { f: ['hearts'], key: 'tgWishHearts' }, { f: ['cheeky'], key: 'tgWishTongue' }];
const photo = {
  id: 'photo', e: '📸', name: ['Фото на память', 'Photo time'], hint: ['Поймай нужную рожицу! У тебя три фото', 'Catch the right faces! You have three photos'], tip: ['Звезда за каждое верное фото. Жди нужную рожицу!', 'A star for each right photo. Wait for the right faces!'],
  run(g) {
    const s = g.step - 1, BEAT = [950, 750, 690][s], shots = [], wishes = shuffle(WISHES), fits = (f, d) => wish.f.includes(f) && (!wish.d || d === wish.d);
    let wish = wishes[0], face = FACES[4], dog = DOG_FACES[0], busy = false, over = false, beat = 0, due = 0, since = 0;
    g.luckyGo(34, -0.05, 600); g.dogGo(74, 0, 600);
    const frame = g.full('tg-finder', '<i></i><i></i><i></i><i></i>'), model = g.full('tg-wish', '');
    // the faces they pull now, till the next beat; other(): any but these and not what the wish asks for (near: the right
    // face, but only one of the two has it)
    const pull = () => { since = performance.now(); g.pose(face[0], BEAT + 50, face[1], BEAT * 0.84); g.dogDo(dog[1], BEAT * 0.84); g.dogFace(dog[0], BEAT - 10); };
    const other = (near) => { const was = [face, dog]; do { face = near && Math.random() < 0.5 ? FACES.find((f) => f[0] === wish.f[0]) : pick(FACES.filter((f) => f !== was[0])); dog = pick(DOG_FACES.filter((f) => f !== was[1])); } while (fits(face[0], dog[0])); };
    // a new wish: said, written, and in the small picture; it comes when she has had time to hear it. A face left from
    // the wish before may fit this one: they pull another, or a quick thumb would get its star for nothing
    const ask = () => {
      wish = wishes[shots.length];
      if (beat && fits(face[0], dog[0])) { other(); pull(); }
      g.hint(g.line('lucky', wish.key));
      model.classList.remove('got');
      model.innerHTML = `<span class="tg-pic">${g.photo({ f: wish.f[0], d: wish.d || 'happy' })}</span>`; g.pictures(model);
      g.say('lucky', wish.key);
      due = beat + Math.ceil(rnd(3300, 5200) / BEAT);
    };
    ask();
    g.every(BEAT, () => {
      if (busy || over) return;
      if (++beat === due) { // here it is!
        due = beat + Math.ceil(rnd(2600, 4000) / BEAT);
        face = FACES.find((f) => f[0] === wish.f[0]); dog = wish.d ? DOG_FACES.find((f) => f[0] === wish.d) : pick(DOG_FACES.filter((f) => f !== dog));
      } else other(s && wish.d && Math.random() < 0.4);
      pull();
    });
    // the button, or a tap anywhere on the two of them in the frame
    const [btn] = g.buttons([{ html: '📸', cls: 'tg-shot pulse', tap: () => snap() }]), touch = g.pad({ down: () => snap() });
    g.point(btn);
    g.peek({ ok: () => beat > 0 && !busy && !over && fits(face[0], dog[0]), shots, get since() { return since; } });
    const card = (s) => `<span class="tg-pic">${g.photo({ f: s.f, d: s.d })}</span>${s.ok ? '<em>⭐</em>' : ''}`;
    const snap = () => {
      if (busy || over || !beat) return;
      busy = true;
      const first = !shots.some((x) => x.ok), shot = { f: face[0], d: dog[0], ok: fits(face[0], dog[0]) };
      shots.push(shot);
      g.sfx.zip(); g.full('tg-flash', '');
      if (shot.ok) { model.classList.add('got'); g.at(250, () => { g.sfx.levelup(); if (first) g.say('lucky', 'tgWishGot'); }); }
      const p = document.createElement('div');
      p.className = 'tg-print p' + (shots.length - 1); p.style.setProperty('--i', shots.length - 1); p.innerHTML = card(shot); g.pictures(p);
      g.layer.appendChild(p);
      g.dots(3, shots.length, shots.map((x) => x.ok));
      g.at(shot.ok ? 1500 : 1000, () => { busy = false; if (shots.length === 3) choose(); else ask(); g.dots(3, shots.length, shots.map((x) => x.ok)); });
    };
    g.at(75000, () => { if (!shots.length) snap(); if (!over) choose(); });
    const choose = () => {
      if (over) return;
      over = true;
      g.buttons([]); touch.remove(); frame.remove(); model.remove(); g.layer.querySelectorAll('.tg-print').forEach((p) => p.remove());
      if (shots.length === 1) return keep(0);
      g.hint(['Какое лучшее? Нажми на него!', 'Which one is the best? Tap it!']);
      g.stage('lane');
      const wall = g.full('tg-wall', shots.map((s, i) => `<button class="tg-card" style="--i:${i}">${card(s)}</button>`).join(''));
      wall.querySelectorAll('button').forEach((b, i) => { b.onclick = (e) => { e.stopPropagation(); if (wall.classList.contains('picked')) return; wall.classList.add('picked'); b.classList.add('best'); g.sfx.sparkle(); keep(i, wall); }; });
      g.at(20000, () => { if (!wall.classList.contains('picked')) wall.querySelector('button').click(); });
    };
    const keep = (i) => {
      g.keepPhoto({ f: shots[i].f, d: shots[i].d });
      g.fxAt(g.W / 2, g.H * 0.4, ['✨', '⭐', '💖'], 10, 'spark');
      g.at(500, () => g.say('lucky', 'tgPhotoDone'));
      g.at(3800, () => g.done(Math.max(1, shots.filter((x) => x.ok).length)));
    };
  },
};

export const TOGETHER = [fetch, hide, football, tug, dance, dig, race, photo];

// How hard a game is for her now, 1 to 3 (games: S.games). After three stars the next play is a step harder; two plays in
// a row with one star: a step easier, and the list says so (eased). Her stars (best) never go down. Who had three stars
// before there were steps starts on the second one
export const STEPS = ['🥉', '🥈', '🥇'];
export const stepOf = (games, id) => games.tg?.[id]?.step || ((games.best?.['tg_' + id] || 0) >= 3 ? 2 : 1);
export function keepStep(games, id, stars) {
  const was = stepOf(games, id), weak = stars > 1 ? 0 : (games.tg?.[id]?.weak || 0) + 1, back = weak > 1 && was > 1;
  const step = stars > 2 ? Math.min(3, was + 1) : back ? was - 1 : was;
  (games.tg ||= {})[id] = { step, weak: weak > 1 ? 0 : weak, ...(back && { eased: 1 }) };
  return { was, step };
}

// ---------- the stage ----------
// api (from main.js): ui, key (the world he is in), wide, sfx, hop(el, cls, ms), setTemp(face, ms), say(list, who) → ms,
// LUCKY, DOG, lang, translate, fly, popUp, fxAt(x, y, list, n, cls), hearts(x, y, n), luckyPoint(fx, fy), life, taliFace(face, ms),
// skyOf(key), photo({ f, d }) → html, keepPhoto({ f, d }), peek(o), step(id) how hard it is now, pic(face) → Lucky's
// picture, both(key, vars) → a UI string in both languages, onScore(stars, id) → { was, step } it is over: keep what it
// brought (before the end card, so nothing is lost with the app), onEnd(again) the card is closed, or she left (false)
export function playTogether(game, api) {
  const { ui, sfx, life } = api, { scene, cam, lucky: L, dog: D } = ui, app = scene.parentNode;
  const timers = new Set(), stops = [], ticks = [], undo = [];
  let over = false, end = null, stageName = '', last = 0, raf = 0, hand = null, pointer = null;
  const W = scene.clientWidth, H = scene.clientHeight, vh = innerHeight / 100, unit = Math.min(W * 0.33, 165);
  const box = scene.getBoundingClientRect(), above = box.top, below = Math.max(0, innerHeight - box.bottom);
  const layer = document.createElement('div');
  layer.className = 'tg-layer';
  layer.style.setProperty('--above', above + 'px'); layer.style.setProperty('--below', below + 'px');
  scene.appendChild(layer);
  scene.classList.add('tg-on'); app.classList.add('tg-play');
  life.home?.(); life.zoom?.(1, 0); D.querySelector('.dog-wear')?.remove();
  ui.bubble.classList.remove('show'); stopSpeech(); // what they were saying before stays behind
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
  // the whole of Lucky stays on the screen, ears and all
  const inside = (pct, far) => { const h = (Math.min(W * 0.52, 262) * (1 - Math.max(far, 0) * 0.36 - Math.min(far, 0) * 0.72) * 0.45 * 100) / W; return clamp(pct, h, 100 - h); };
  let luckyFar = 0;
  const spot = (pct, far = 0) => [(W * pct) / 100, H - lift(far)];
  const place = (el, pct, far, up = 0) => {
    el.lift = up;
    el.style.left = pct + '%'; el.style.bottom = lift(far) - (el.dip || 0) * size(far) + up + 'px'; el.style.width = (el.px || unit * el.w * size(far)) + 'px';
    if (el.zz === undefined) el.style.zIndex = far > 0.18 ? 1 : far > 0.03 ? 2 : 3;
  };
  const hold = (el) => { const r = el.getBoundingClientRect(); return [r.left - box.left + r.width / 2, r.bottom - box.top]; };
  const g = {
    W, H, unit, size, sfx, layer, step: api.step?.(game.id) || 1, key: api.key, wide: api.wide, spot, spotOf: hold, place, at, hint,
    two: (p) => `<b>${main(p)}</b>${api.translate ? `<small>${sub(p)}</small>` : ''}`,
    line: (who, key) => (who === 'dog' ? api.DOG : api.LUCKY.antics)[key][0], pictures: enrich,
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
    still: (a, ...b) => { L.classList.remove(a); body()?.classList.remove(...b); },
    luckyGo(pct, far = 0, ms = 600) { luckyFar = far; L.style.setProperty('--go', ms + 'ms'); L.style.left = inside(pct, far) + '%'; L.style.setProperty('--far', far); if (ms > 250) api.hop(L, 'walk', ms + 150); },
    luckySet(pct) { L.style.setProperty('--go', '0ms'); L.style.left = inside(pct, luckyFar) + '%'; },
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
      p.addEventListener('pointerdown', (e) => { e.stopPropagation(); const n = pt(e); tr = [n]; try { p.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ } g.hand(null); g.point(null); down?.(n.x, n.y); });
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
    dots(n, i, ok) { how.querySelector('.tg-dots').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < i ? (!ok || ok[k] === true ? 'on' : ok[k] || 'no') : k === i ? 'now' : ''}"></i>`).join(''); },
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
    if (stars) endCard(stars, api.onScore(stars, game.id)); else api.onEnd(false);
  }
  // The end card: her stars and what comes next, or the game's tip while there are stars to get. It waits for her as long
  // as she likes (and Tali with it). The buttons wake up after a moment, so a tap meant for the game doesn't close it unseen
  function endCard(stars, { was, step }) {
    const next = stars < 3 ? game.tip : api.both(step > was ? 'tgUp' : 'tgTop', { n: step });
    end = document.createElement('div');
    end.className = 'tg-end';
    end.innerHTML = `<div class="game-card over"><div class="gc-lucky">${api.pic(stars > 1 ? 'laugh' : 'ok')}</div><div class="gc-in">
      <span class="tg-step">${STEPS[was - 1]} ${main(api.both('tgStep', { n: was }))}</span><div class="g-stars">${[1, 2, 3].map((i) => `<i class="${i <= stars ? 'on' : ''}">⭐</i>`).join('')}</div>
      <h2>${main(game.name)}</h2><p class="tg-next">${main(next)}${api.translate ? `<small>${sub(next)}</small>` : ''}</p>
      <div class="row"><button class="btn big pink g-again">🔁 ${main(api.both('gAgain'))}</button></div><div class="row"><button class="btn ghost g-done">${main(api.both('done'))}</button></div></div></div>`;
    enrich(end);
    app.appendChild(end);
    const btns = end.querySelectorAll('.btn');
    btns.forEach((b) => { b.disabled = true; });
    setTimeout(() => btns.forEach((b) => { b.disabled = false; }), 700);
    const close = (again) => { sfx.tap(); end.remove(); end = null; api.onEnd(again); };
    btns[0].onclick = () => close(true); btns[1].onclick = () => close(false);
  }
  game.run(g);
  return { cancel: () => { if (end) { end.remove(); end = null; api.onEnd(false); } else finish(null); }, on: () => !over || !!end };
}

// The games in the order to offer them: ones not played yet first (in a random order), then the ones played longest ago
export function offerGames(played = []) {
  const fresh = shuffle(TOGETHER.filter((t) => !played.includes(t.id)));
  const old = played.map((id) => TOGETHER.find((t) => t.id === id)).filter(Boolean);
  return [...fresh, ...old];
}
