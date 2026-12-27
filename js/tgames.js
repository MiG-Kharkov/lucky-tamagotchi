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
//   g.pad({ down, move, up })   feels the finger all over the scene
//   g.hand(points | () => points, ms, { n, tap })   a hand shows the gesture, n times or till she touches;  g.point(button)
//   g.hint(pair, key)    what stands on the card at the top. The card is open till she has done the game's thing once in her
//                        life: g.learn(). From then on it is a small sign that opens at a tap, and by itself for something
//                        new (key) till g.learn(key);  g.known: she knew the game before this play, g.did: she does by now
//   g.stuck(s, show)     she hasn't touched anything for so long: show() helps, once a game;  g.once()   may one more new
//                        thing be shown in this game?
//   g.buttons([{ html, cls, tap }])   big buttons in the place of the bar;  g.dots(n, i, ok)   how many rounds are left,
//                        and how the ones behind went (true: green, 'half': yellow, 'pale', false: red)
//   g.say(who, key), g.at(ms, fn), g.every(ms, fn), g.tick(fn(dt)), g.sfx, g.fly, g.popUp, g.fxAt, g.hearts
//   g.two(pair), g.line(who, key)   words in both languages, a line of theirs
//   g.step               1–3: how hard it is. After three stars the next play is a step harder, after two weak ones a
//                        step easier; her stars never go down (stepOf, keepStep)
//   g.keep(stars, n)     the result stands (1–3 stars: how well it went): it is hers from now on, and in the scene that closes
//                        the game ✕ leads to the end card too. n: a finer number of the game (num), her best one is kept on the
//                        last step. A game that goes on may keep a better one;  g.done()   the end card comes with what was
//                        kept, and the game's tip or what the next step brings (up)
import { enrich, pictureOf } from './icons.js';
import { landOf } from './dig.js';
import { SPRITES } from './sprites.js';
import { stopSpeech } from './sound.js';
import { watchAway } from './gamekit.js';
import { dance } from './tg-dance.js';
import { race } from './tg-race.js';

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
// brings back… something. Lucky stands on one side and Tali on the other, and now and then they change places. The ring
// lies really near or really far, and on the last step it glides to and fro: it nearly stands where it turns
const RING = { meadow: 'flower', snow: 'snowflake', sand: 'star', candy: 'cookie', moon: 'star' };
const ring = (id) => `<svg viewBox="0 0 200 64"><ellipse cx="100" cy="32" rx="88" ry="25" fill="#fff" opacity=".3"/><ellipse cx="100" cy="32" rx="88" ry="25" fill="none" stroke="#FF5FA2" stroke-width="10"/><ellipse cx="100" cy="32" rx="88" ry="25" fill="none" stroke="#fff" stroke-width="5"/></svg>`
  + Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283; return `<i style="left:${(50 + Math.cos(a) * 44).toFixed(1)}%;top:${(50 + Math.sin(a) * 39).toFixed(1)}%;background-image:url(img/icons/${id}.webp)"></i>`; }).join('');
// how far a flick of v px a ms carries, and the other way round: flatter for a quick hand, or it could never hit
const reach = (v) => 0.35 + 0.56 * Math.min(v, 1.1) + 0.3 * Math.max(0, v - 1.1), speedFor = (far) => (far < reach(1.1) ? (far - 0.35) / 0.56 : 1.1 + (far - reach(1.1)) / 0.3);
const fetch = {
  id: 'fetch', e: '🎾', num: 'pts', name: ['Апорт', 'Fetch'], hint: ['Кинь мячик пальцем прямо в круг', 'Flick the ball into the ring'], tip: ['Чем медленнее бросок, тем ближе упадёт мячик.', 'The slower the flick, the nearer it lands.'],
  up: [['🎾 ⭕', 'Круги меньше, и лежат то близко, то далеко.', 'Smaller rings, some near, some far.'], ['⬅️ ⭕ ➡️', 'Круг не лежит на месте! Бросай, когда он поворачивает.', "The ring won't lie still! Throw when it turns."]],
  run(g) {
    const s = g.step - 1, N = 5, finds = [...shuffle([['🎾', 'tgFetchBack'], ['🧦', 'tgFetchSock'], ['🪵', 'tgFetchStick'], [pick(['🍂', '👢']), '']]), ['🥕', null]], FAR = -0.12, WIDE = [1.5, 1.25, 1.1][s], NEAR = [0.3, 0.25, 0.24][s], [LO, HI] = [[0.7, 1.2], [0.65, 1.2], [0.6, 1.2]][s];
    const GLIDE = s > 1 ? 8 : 0, TURN = 4.5; // % of the width each way, s there and back
    const sides = shuffle([1, -1, 1, -1, pick([1, -1])]), depth = [0.95, ...shuffle([LO, HI, rnd(LO, HI), rnd(LO, HI)])]; // Tali's side; how far the ring lies
    const half = (far) => ((g.unit * WIDE * g.size(far)) / 2 / g.W) * 100; // of the ring, % across
    let round = 0, best = 0, points = 0, goal = null, mid = 0, clock = 0;
    const hits = [], stand = (n, ms) => g.luckyGo(50 - sides[n] * 24, 0.06, ms), ringAt = (t) => mid + GLIDE * Math.sin((t / TURN) * 6.283);
    // Tali waits beside the ring, never in front of it: the first one lies in the middle and he sits at the edge, the
    // others lie at the edge and he stands further back in the middle
    const wait = (n, ms) => g.dogGo(50 + sides[n] * (n ? (GLIDE ? -5 : 3) : 36), n ? (GLIDE ? 0.8 : 0.62) : -0.1, ms);
    stand(0, 700); wait(0, 600);
    g.tick((dt) => { if (goal && GLIDE && !goal.stop) { clock += dt; g.place(goal, ringAt(clock), goal.far); } });
    const next = () => {
      if (round === N) return g.done();
      g.dots(N, round, hits);
      const way = sides[round], x0 = 50 + way * 2, rf = depth[round], near = half(rf) * 1.25;
      mid = 50 + way * (round ? rnd(GLIDE ? 20 : 27, Math.min(35, 48 - half(rf) - GLIDE)) : rnd(9, 12)); clock = rnd(0, TURN);
      goal = g.put(ring(RING[landOf(g.key)] || 'flower'), ringAt(clock), rf, { cls: 'tg-ring', w: WIDE });
      goal.dip = g.unit * WIDE * 0.16; goal.far = rf; g.place(goal, ringAt(clock), rf);
      const ball = g.put('🎾', x0, FAR, { cls: 'tg-ball', w: 0.42 });
      let thrown = false;
      g.dogDo('d-bow', 900); if (round) g.at(700, () => { if (!thrown) g.quiet(); }); // his words don't stand over the ring
      const [bx, by] = g.spot(x0, FAR);
      // the hand flicks as quickly as this ring asks for
      const show = () => { const [tx, ty] = g.spot(ringAt(clock), rf), k = 150 / Math.hypot(tx - bx, ty - by); return [[bx, by - 10], [bx + (tx - bx) * k, by - 10 + (ty - by) * k]]; }, quick = 150 / speedFor(rf);
      if (!g.did) g.hand(show, quick); else g.stuck(8, () => g.hand(show, quick, { n: 3 }));
      const pad = g.pad({
        move(x, y) { if (!thrown) { const dx = clamp(x - bx, -90, 90), dy = clamp(y - by, -100, 24); g.place(ball, x0 + (dx / g.W) * 100, FAR, -dy); } },
        up(p) {
          if (thrown) return;
          thrown = true; pad.remove(); g.stuck(0);
          // its speed says how far, its way where: the ball lies on the line her finger drew; a tap: a short one, anywhere
          const tap = p.d < 12, far = tap ? 0.55 : reach(p.v), side = tap ? rnd(-26, 26) : clamp(((p.dx / Math.max(50, -p.dy)) * (by - g.spot(0, far)[1])) / g.W * 100, -44, 44), to = [clamp(x0 + side, 6, 94), far], ms = 620 + far * 420;
          const from = [parseFloat(ball.style.left), FAR], up = ball.lift || 0, me = goal;
          // near the ring it rolls in. A gliding ring goes on while the ball flies: what counts is where it is then
          const rx = GLIDE ? ringAt(clock + ms / 1000) : mid, dx = (to[0] - rx) / near, dy = (far - rf) / NEAR, off = Math.max(Math.abs(dx), Math.abs(dy)), hit = off < 1, worth = hit ? Math.max(1, Math.round(20 * (1 - off))) : 0;
          hits.push(hit); points += worth;
          if (hits.length === N) { const n = hits.filter(Boolean).length; g.keep(n >= 4 ? 3 : n >= 2 ? 2 : 1, points); }
          const end = hit ? [rx + clamp((to[0] - rx) * 0.4, -half(rf) * 0.5, half(rf) * 0.5), rf + clamp((far - rf) * 0.3, -0.05, 0.05)] : [clamp(to[0] + side * 0.12, 6, 95), Math.min(1.6, far + 0.08)];
          g.sfx.whoosh(); g.pose('happy', 1200, 'throw', 900); if (!round && hit) g.at(120, () => g.say('lucky', 'tgFetchThrow'));
          g.glide(ball, from, to, ms, { arc: 90 + far * 90, lift: up, spin: 900, then: () => {
            g.sfx.bonk(); if (hit) me.stop = true;
            const m = Math.round(5 + far * 16), [x, y] = g.spot(...to), rec = hit && m > best && best; if (hit) best = Math.max(best, m);
            if (g.step > 2 && hit) g.popUp(`+${worth}`, x, y - 34, 1500, 30, 'pop-rise tg-num'); else g.popUp(`${rec ? '🏆 ' : ''}${m} m`, x, y - 34, 1500, 26, 'pop-rise tg-num');
            g.glide(ball, to, end, 380, { arc: 16, spin: 260, then: () => {
              g.dots(N, hits.length, hits);
              if (!hit) return;
              const [ex, ey] = g.spot(...end);
              g.learn(); me.classList.add('hit'); g.sfx.levelup(); g.fxAt(ex, ey - 8, ['⭐', '✨'], 8, 'spark'); if (hits.filter(Boolean).length % 2) g.say('lucky', 'tgFetchHit'); g.pose('laugh', 1400, 'hop');
            } });
          } });
          g.at(330, () => { g.sfx.gallop(); g.dogGo(end[0] + way * 3, end[1], 560 + far * 620, () => fetched(ball, me)); });
        },
      });
    };
    const fetched = (ball, me) => {
      const [item, key] = finds[round], last = round === N - 1, way = sides[last ? round : round + 1], paw = way > 0 ? 0.86 : 0.14;
      g.dogDo('d-sniff', 420); g.sfx.sniff();
      // he comes back to the side where he will wait, Lucky goes over to the other one
      g.at(420, () => { ball.remove(); me.classList.add('off'); if (goal === me) goal = null; g.at(400, () => me.remove()); g.carry(item); g.sfx.bark(); if (!last && way !== sides[round]) stand(round + 1, 800); g.dogGo(50 + way * rnd(14, 25), rnd(-0.06, 0.1), 900, () => {
        const [x, y] = g.dogAt(0.36, 0.5);
        g.carry(null); g.dogDo('hop', 600);
        if (!last) { if (key) g.say('dog', key); else g.sfx.bark(); g.fly(item, [x, y], g.luckyAt(paw, 0.93), 460, { arc: 34, size: 34, stay: 1300 }); g.pose('laugh', 1500, 'hop'); } else {
          g.fly(item, [x, y], g.luckyAt(0.5, 0.52), 560, { arc: 60, spin: 200, size: 34 });
          g.at(560, () => { g.pose('eat', 1900); g.sfx.crunch(); g.say('lucky', 'tgFetchCarrot'); g.hearts(...g.luckyAt(0.5, 0.2), 6); });
        }
        round++;
        g.at(last ? 3600 : 1000, () => { if (!last) wait(round, 400); });
        g.at(last ? 3600 : 1450, next);
      }); });
    };
    g.peek({ get ring() { return goal && { x: ringAt(clock), far: goal.far, wide: half(goal.far) * 1.25, deep: NEAR, at: (ms) => (GLIDE ? ringAt(clock + ms / 1000) : mid) }; }, hits, get points() { return points; } });
    g.at(800, next);
  },
};

// Hide and seek: she closes her eyes while he hides; then she looks round the whole wide world. He can't sit still: his
// ears pop up over the bush now and then, and other bushes have other guests. A round is a whole one when she tried no
// wrong bush and didn't miss his ears right before her eyes; the dot turns yellow at the moment she did
const GUESTS = ['🐸', '🦔', '🐿️', '🦋', '🐞', '🐦'];
const hide = {
  id: 'hide', e: '🌳', name: ['Прятки', 'Hide and seek'], hint: ['Осмотрись вокруг и найди Тали', 'Look around and find Tali'], tip: ['Сначала смотри, потом нажимай: ушки его выдают.', 'Look first, then tap: his ears give him away.'],
  up: [['🐸 ≠ 🐶', 'Из кустов выглядывает не только Тали!', 'Tali is not the only one who peeps out!'], ['🐶 ⚡', 'Ушки показываются на один миг. Не прозевай!', "His ears pop up for a blink. Don't miss them!"]],
  run(g) {
    const [dir, id] = HIDEOUT[landOf(g.key)], html = art(dir, id, BUSH);
    const PLACES = g.wide ? [[-36, 0.65], [-13, 1.05], [49, 0.95], [83, 0.55], [120, 0.8]] : [[48, 0.62], [68, 1.15], [90, 0.6]];
    const s = g.step - 1, PEEP = [1, 0.8, 0.62][s], MISS = [2, 0, 0][s], TURNS = 6, found = []; // each step his ears pop up for a shorter time, and more of the others move. MISS: so often he may show himself on her screen before the round is half a one
    let round = 0, spot = -1, misses = 0, on = false, since = 0, late = false, before = 0, sum = 0, moved = 0, panned = 0, waitTill = 0, taps = 0;
    const turned = () => g.known || g.knows('turn');
    g.stage('hiding'); g.luckyGo(14, 0.3, 600);
    const bushes = PLACES.map(([p, f], i) => g.put(html, p, f, { cls: 'tg-bush', w: 1.62, tap: () => look(i) }));
    const guests = shuffle(GUESTS);
    // the finger turns the camera
    let last = null;
    g.listen('pointerdown', (e) => { last = e.clientX; moved = 0; });
    g.listen('pointermove', (e) => { if (last === null || !g.wide) return; const d = e.clientX - last; last = e.clientX; moved += Math.abs(d); if (moved > 10) { g.pan(d); g.hand(null); panned += Math.abs(d); if (on && panned > 80) { g.stuck(0); if (!g.knows('turn')) g.learn('turn'); } } });
    g.listen('pointerup', () => { last = null; });
    const rustle = (b) => { b.classList.remove('tg-rustle'); void b.offsetWidth; b.classList.add('tg-rustle'); };
    const inSight = (i) => { const [x] = g.spotOf(bushes[i]); return x > 14 && x < g.W - 14; };
    const dots = () => g.dots(3, round, found, on && (late || misses) ? 'half' : '');
    const play = () => {
      if (round === 3) { g.stage(''); g.dogGo(72, 0, 500); g.at(700, g.done); return; }
      on = false; misses = before = panned = 0; late = false; dots(); g.home();
      // the first time he is in sight; the second time, till she has turned the world once, he isn't, so she finds out
      const was = spot, fits = (i) => i !== was && (!g.wide || (round ? round > 1 || turned() || (i !== 2 && i !== 3) : i === 2 || i === 3)); do spot = Math.floor(Math.random() * PLACES.length); while (!fits(spot));
      // eyes closed: the first time she counts from five, then only from three
      const n0 = round ? 3 : 5, open = 1700 + n0 * 440;
      g.say('dog', 'tgHideGo');
      g.at(900, () => { g.pose('sleep', open - 300); g.dogGo(50, 0.7, 700); });
      const veil = g.full('tg-veil', `<b>${n0}</b>`);
      for (let n = n0 - 1; n > 0; n--) g.at(1800 + (n0 - 1 - n) * 520, () => { veil.firstChild.textContent = n; g.sfx.tick(); });
      g.at(1700, () => { const [p, f] = PLACES[spot]; g.dogHide(p, f + 0.02); });
      if (!round) g.at(1500, () => g.say('lucky', 'tgHideCount'));
      g.at(open, () => {
        veil.classList.add('off'); g.quiet(); g.at(500, () => veil.remove());
        on = true; since = 0; g.pose('happy', 800);
        g.at([700, 2100, 3400][round], peep);
        // he is out of sight, and she hasn't turned the world: the hand shows how
        if (g.wide && !inSight(spot)) { const y = g.H * 0.5, show = (n) => g.hand([[g.W * 0.72, y], [g.W * 0.28, y]], 900, { n }); if (turned()) g.stuck(8, () => show(3)); else g.stuck(4, () => show(3)); }
      });
    };
    const slow = () => { if (!late) { late = true; dots(); } };
    const peep = () => {
      if (!on) return;
      since++;
      const n = round;
      // sometimes it is somebody else who moves
      const long = since > TURNS, other = () => { const b = bushes[pick(PLACES.map((_, i) => i).filter((i) => i !== spot))]; rustle(b); return b; };
      if (long) slow();
      if (!round && !taps && (g.known ? long : late) && !g.knows('tap')) g.at(1400, tapping);
      if (!long && (round || s) && since % (s ? 2 : 3) === (s ? 0 : 2)) {
        // from the second step the guest looks out too: a frog is not a dog
        const b = other(); g.sfx.puff();
        if (s && b) { const [x, y] = g.spotOf(b); if (x > 0 && x < g.W) g.popUp(pick(guests), x, y - 66, 800, 34, 'pop-rise'); }
      } else {
        const ms = long ? 1300 : [1250, 900, 700][round] * PEEP; // she has looked for long: he shows himself well
        if (s > 1 && !long) other(); // on the last step two bushes move at once, and only one has ears
        rustle(bushes[spot]); g.sfx.squeak(); g.dogPeep(ms);
        // his ears are up before her eyes: time to see them and tap, then it counts as missed
        g.at(ms * 0.4, () => { if (on && n === round && inSight(spot)) g.at(ms * 0.6 + 900, () => { if (on && n === round && ++before > MISS) slow(); }); });
        const [x] = g.spotOf(bushes[spot]);
        if (since > 2 && (x < 0 || x > g.W)) { g.edge(x < 0 ? -1 : 1); g.sfx.bark(); } // she looks on the wrong side
      }
      g.at([2200, 2700, 3000][round], () => { if (n === round) peep(); });
    };
    // she only looks: once in her life a hand taps at the bushes she sees, at each in turn, so it doesn't say which one
    const seen = () => bushes.filter((_, i) => inSight(i)).map((b) => { const [x, y] = g.spotOf(b); return [x, y - 44]; });
    function tapping() { const n = seen().length; if (!on || round || taps || last !== null || !n || g.knows('tap') || (g.known && !g.once())) return; g.learn('tap'); g.hand(() => (seen().length ? seen() : [[g.W / 2, g.H / 2]]), 600 * n, { n: 2, tap: true }); }
    function look(i) {
      if (!on || moved > 12 || performance.now() < waitTill) return;
      const b = bushes[i], [x, y] = g.spotOf(b);
      taps++; g.learn('tap'); rustle(b); g.hand(null);
      if (i !== spot) {
        misses++; dots();
        g.sfx.puff(); g.fxAt(x, y - 40, ['🍃'], 4, 'drop');
        g.popUp(guests[(i + round) % guests.length], x, y - 62, 1300, 36, 'pop-rise');
        g.say('lucky', 'tgHideMiss');
        // nobody here: the bushes keep still for a moment, so looking first is quicker than trying them all
        const ms = g.wide ? 1000 : 1600;
        waitTill = performance.now() + ms; g.stage('hiding wait'); g.at(ms, () => { if (on) g.stage('hiding'); });
        return;
      }
      on = false;
      const worth = misses > 1 ? 0 : 1 - (misses ? 0.5 : 0) - (late ? 0.5 : 0);
      sum += worth; found.push(worth === 1 ? true : worth ? 'half' : 'pale'); g.dots(3, round + 1, found); g.learn(); g.stuck(0);
      if (found.length === 3) g.keep(sum >= 2.5 ? 3 : sum >= 2 ? 2 : 1);
      g.dogFound(); g.sfx.bark(); g.say('dog', 'tgHideOut'); g.fxAt(x, y - 60, ['✨', '🍃'], 7, 'spark');
      g.at(900, () => { g.home(); g.dogGo(66, 0, 700, () => { g.dogDo('hop', 600); g.hearts(...g.dogAt(0.5, 0.1), 3); }); });
      g.at(1400, () => { g.pose('laugh', 1300, 'binky'); g.say('lucky', 'tgHideFound'); });
      g.at(2700, () => { round++; play(); });
    }
    g.peek({ get spot() { return spot; }, get on() { return on; }, found, get late() { return late; }, bushes, get round() { return round; }, get sum() { return sum; } });
    g.at(700, play);
  },
};

// Football: five kicks at Tali's goal. The ball flies the way she flicks it. He walks along the line and dives after it.
// He learns how she shoots, always there or left and right in turn, and waits where the next one should come; now and then
// he stands on the other side, so no order of corners is sure. From the third kick on he feints: a step, and back again.
// Five goals of five on the last step, and there are more kicks, till one doesn't go in
const football = {
  id: 'football', e: '⚽', num: 'row', name: ['Футбол', 'Football'], hint: ['Пробей туда, где нет вратаря', "Shoot where the goalie isn't"], tip: ['Дождись, когда он уйдёт к одному углу, и бей в другой.', 'Wait till he walks to one corner, then shoot at the other.'],
  up: [['⬅️ 🐶 ➡️', 'Тали быстрее и раньше обманывает: шаг туда, шаг обратно.', 'Tali is quicker and feints sooner: a step, and back.'], ['🐶 ⚡', 'Ещё быстрее! Смотри, куда он идёт.', 'Quicker still! Watch which way he walks.']],
  run(g) {
    const FAR = 0.92, MID = 64, HALF = 28, AT = [MID, -0.1], score = [], land = [];
    const s = g.step - 1, QUICK = 1 + s * 0.35; // each step he walks and dives quicker and feints from an earlier kick
    // side, row: her last corner, how often in a row; alt: how often she has changed sides in a row. habit: where he expects the
    // next one; lean, sure: where he waits, and how near the post. odd: this time he waits elsewhere
    let kick = 0, kx = MID, c = MID, dive = null, t = rnd(0, 4), ready = false, side = 0, row = 0, alt = 0, habit = 0, lean = 0, sure = 0, odd = false, feint = null, feintAt = 0, told = false, run = 0, most = 0;
    g.stage('kick'); g.luckyGo(17, 0.9, 700); g.dogGo(MID, FAR, 800);
    g.put(art('play', 'goal', GOAL), MID, FAR + 0.05, { cls: 'tg-goal', px: g.W * 0.6 });
    g.say('dog', 'tgKeeper');
    g.at(900, () => { ready = true; g.tick((dt) => {
      if (dive) kx += clamp(dive.to - kx, -dive.v * dt, dive.v * dt); else {
        t += dt * (0.95 + kick * 0.17) * QUICK;
        c += (MID + lean * Math.min(17, 2 + sure * 6) - c) * Math.min(1, dt * 1.4);
        if (kick > 1 - s && !feint && t > feintAt) { feint = { way: pick([-1, 1]), t: 0 }; g.dogDo(feint.way < 0 ? 'tgLeanL' : 'tgLeanR', 640); }
        let off = 0;
        if (feint) { feint.t += dt; off = feint.way * 10 * Math.sin(Math.PI * Math.min(1, feint.t / 0.7)); if (feint.t > 0.7) { feint = null; feintAt = t + rnd(1, 2.4); } }
        kx = clamp(c + Math.sin(t * 1.5) * HALF * 0.6 + off, MID - HALF, MID + HALF);
      }
      g.dogSet(kx, FAR);
    }); shoot(); });
    g.peek({ keeper: () => kx, mid: MID, half: HALF, score, land, get waits() { return { lean, odd }; } });
    const shoot = () => {
      const n = score.filter(Boolean).length, more = s > 1 && kick > 4 && n === kick; // all of them in, on the last step: he wants another try
      if (more) { g.count(kick); if (kick === 5) { g.sfx.levelup(); g.hearts(...g.luckyAt(0.5, 0.1), 5); } }
      if (kick > 4 && !more) { g.dogGo(76, 0, 700); return g.at(500, g.done); }
      g.dots(5, kick, score); dive = null; feint = null; feintAt = t + rnd(0.4, 1.6);
      const ball = g.put('⚽', ...AT, { cls: 'tg-ball', w: 0.4 }), [bx, by] = g.spot(...AT);
      // the hand shoots at the corner he isn't in, wherever he is by then
      const show = () => { const w = kx > MID ? -1 : 1; return [[bx, by - 10], [bx + w * 66, by - 140]]; };
      if (!g.did) g.hand(show, 180); else g.stuck(8, () => g.hand(show, 180, { n: 3 }));
      let done = false;
      const pad = g.pad({ down: g.quiet, up(p) {
        if (done || !ready) return;
        // the way of the flick: 28° is a corner, 45° goes wide; a tap: straight to that place
        const tap = p.d < 14;
        if (tap ? p.y > by - 40 : p.dy > -14) return;
        done = true; pad.remove(); g.stuck(0);
        const pct = clamp(tap ? (p.x / g.W) * 100 : MID + clamp(p.dx / Math.max(40, -p.dy), -1.1, 1.1) * 48, MID - HALF * 1.45, MID + HALF * 1.45), out = Math.abs(pct - MID) > HALF * 1.02, post = out && Math.abs(pct - MID) < HALF * 1.16, high = clamp(p.v * 0.22, 0.08, 0.62), ms = clamp(620 - p.v * 110, 380, 620);
        const way = Math.abs(pct - MID) < 9 ? 0 : Math.sign(pct - MID), knew = way && way === habit && !odd;
        g.sfx.bonk(); g.pose('happy', 1000, 'hop', 600);
        // he sees where it goes a moment later and jumps; to the side he has learned from her, at once
        g.at(knew ? 60 : 130, () => { dive = { to: clamp(pct, MID - HALF, MID + HALF), v: (28 + kick * 2) * (knew ? 1.3 : 1) * QUICK }; g.dogDo(pct < kx ? 'tgDiveL' : 'tgDiveR', 900); });
        const lift = g.W * 0.24 * high;
        g.glide(ball, AT, [pct, FAR + 0.02], ms, { arc: lift + 14, up: lift, spin: 720, then: () => {
          const [x, y] = g.spot(pct, FAR), saved = !out && Math.abs(pct - kx) < 6.5;
          score.push(!out && !saved); land.push(Math.round(pct - MID));
          run = !out && !saved ? run + 1 : 0; most = Math.max(most, run);
          if (score.length > 4) { const n = score.filter(Boolean).length; g.keep(n >= 4 ? 3 : n >= 2 ? 2 : 1, most); }
          if (!out && !saved) { g.learn(); g.sfx.fanfare(); g.fxAt(x, y - lift, ['🎉', '⭐', '✨'], 10, 'spark'); g.say('lucky', 'tgGoal'); g.pose('laugh', 1500, 'binky'); g.shakeNet(); } else if (saved) {
            const tell = knew && Math.max(row, alt) > 1 && !told; told ||= tell;
            g.sfx.catch(); g.say(tell ? 'dog' : 'lucky', tell ? 'tgKeeperKnows' : 'tgSaved'); g.pose('surprised', 1300, 'startle', 1000); ball.remove(); g.carry('⚽'); g.at(1300, () => g.carry(null));
          } else { g.sfx[post ? 'bonk' : 'whoosh'](); g.glide(ball, [pct, FAR], post ? [pct + (pct < MID ? -9 : 9), 0.4] : [pct + (pct < MID ? -12 : 12), 1.5], 600, { arc: 30, spin: 500 }); g.pose('surprised', 1000, 'startle', 900); }
          alt = way && way === -side ? alt + 1 : 0; row = way && way === side ? row + 1 : way ? 1 : 0; side = way;
          habit = lean = alt > 1 ? -side : side; sure = alt > 1 ? alt : row; odd = kick > 0 && Math.random() < 0.3; if (odd) { lean = -habit; sure = 2.5; }
          g.dots(5, kick + 1, score);
          kick++;
          g.at(2000, () => { ball.remove(); shoot(); });
        } });
      } });
    };
  },
};

// Tug of war over a puddle, the best of three. It is about rhythm: while Tali pulls she waits (too early, and Lucky is out
// of breath), and when Tali takes a breath she pulls. His breaths get shorter. Till she has won a bout once in her life the
// button says when; then she watches Tali. From the second step he bluffs (a wink instead of puffs of breath): who falls for
// it is jerked towards the puddle. The flag on the scarf shows who is winning. Somebody gets wet
const PULL = ['Тяни!', 'PULL!'], WAIT = ['Подожди…', 'Wait…'];
const tug = {
  id: 'tug', e: '🧣', num: 'sec', name: ['Перетягивание', 'Tug of war'], hint: ['Тяни, когда Тали отдыхает 💨', 'Pull when Tali takes a breath 💨'], tip: ['Не тяни рано: у Лаки кончатся силы. Две победы подряд — три звезды!', 'Too early, and Lucky has no strength left. Win both for three stars!'],
  up: [['💨 ≠ 😏', 'Тали хитрит: подмигнул 😏 — не тяни!', "Tali plays tricks: when he winks 😏, don't pull!"], ['😏 😏 💨', 'Обманов больше, а вдохи короче.', 'More tricks, and shorter breaths.']],
  run(g) {
    const s = g.step - 1, L0 = 28, T0 = 80, BREATH = [[1.15, 0.95, 0.85], [1.25, 1.1, 0.95], [1.12, 0.98, 0.84]][s], HOLD = [[22, 25, 28], [18, 21, 24], [18, 21, 24]][s], PULLS = [18, 20, 23][s], BLUFF = [0, 0.4, 0.6][s], JERK = 40, won = [];
    let pos = 0, power = 1, on = false, tired = false, until = 0, T = 0, last = -9, puffAt = 0, told = -1, trick = false, tricked = false, sure = false, seen = false, time = 0, idle = 0; // sure: the next chance for a bluff is taken; idle: his breaths without a pull
    let fell = false, fooled = false, let1 = false; // she has pulled into this wink; into any; she has let one pass and now pulls in the breath after it
    const winks = s > 1 || g.knows('wink');
    if (s) g.hint(['Тали пыхтит 💨 — тяни. Подмигнул 😏 — это обман!', 'He puffs 💨: pull. He winks 😏: a trick!'], winks ? '' : 'wink');
    const puddle = g.put(art('run', 'puddle', PUDDLE), 54, 0.02, { cls: 'tg-puddle', w: 1.25 });
    const rope = document.createElement('div');
    rope.className = 'tg-scarf'; rope.innerHTML = art('play', 'scarf', '') + '<b></b>'; rope.classList.toggle('drawn', !SPRITES.play?.scarf);
    g.layer.appendChild(rope);
    const flag = rope.querySelector('b');
    g.luckyGo(L0, 0, 600); g.dogGo(T0, 0, 600);
    const tie = () => { const [x0, y0] = g.luckyAt(0.56, 0.83), [x1, y1] = g.dogAt(0.4, 0.5), d = Math.hypot(x1 - x0, y1 - y0); rope.style.width = d + 'px'; rope.style.transform = `translate(${x0}px, ${y0}px) rotate(${Math.atan2(y1 - y0, x1 - x0)}rad)`; flag.style.left = 50 - pos * 0.32 + '%'; };
    tie();
    g.say('dog', 'tgTugGo');
    const [btn] = g.buttons([{ html: g.did || s ? '<i>🐾</i>' : `<i>🐾</i><span class="go">${g.two(PULL)}</span><span class="no">${g.two(WAIT)}</span>`, cls: 'tg-tug' + (g.did || s ? ' plain' : ''), tap: () => pull() }]);
    btn.setAttribute('aria-label', 'pull');
    g.pad({ down: () => pull() });
    const teach = () => !g.did && !btn.classList.contains('plain');
    // when to pull: his pose and the puffs say it, and the button till she knows
    const stance = () => {
      const ms = Math.max(200, (until - T) * 1000 + 80);
      btn.classList.toggle('now', tired && teach()); g.still('strain', tired ? 'tgPull' : 'tgPant');
      if (tired) { g.sfx.puff(); g.dogDo('tgPant', ms); puffAt = 0; } else { g.dogDo('tgPull', ms); if (T > 0.5) g.sfx.thump(); }
      // a tapping hand: in her first breath ever, and when she has let two go by
      if (!tired) g.point(null); else if (!g.did && !won.length && last < 0) g.point(btn); else if (idle > 1) { idle = -99; if (g.once()) g.point(btn); }
      g.pose(power < 0.4 ? 'tired' : 'ok', ms, 'strain', ms);
    };
    const begin = () => {
      const n = won.length, mine = won.filter(Boolean).length;
      if (mine === 2 || n - mine === 2) return finish(mine);
      if (g.did && !btn.classList.contains('plain')) { btn.classList.add('plain'); btn.innerHTML = '<i>🐾</i>'; g.pictures(btn); } // she has won one: from now on she watches him
      g.dots(3, n, won);
      pos = 0; power = 1; tired = trick = tricked = let1 = false; T = 0; last = -9; until = rnd(1.1, 1.6);
      g.luckyGo(L0, 0, 420); g.dogGo(T0, 0, 420);
      g.at(620, () => { on = true; stance(); if (!n && !g.known) g.say('lucky', 'tgTugGo'); });
    };
    const pull = () => {
      if (!on) return;
      last = T; if (idle > 0) idle = 0;
      if (tired) {
        pos += PULLS * power; g.sfx.tap(); g.fxAt(...g.dogAt(0.5, 0.2), ['💦'], 1, 'spark');
        if (let1) { let1 = false; if (!g.knows('wink')) g.learn('wink'); }
        if (pos >= 100) end(true); return;
      }
      // too early: it hardly moves, and he has less strength for the right moment
      pos += 1.5 * power; power = Math.max(0.05, power - (trick ? 0.3 : 0.17));
      if (trick && !fell) { // into a wink: one jerk, and he stumbles towards the puddle (a wink alone never ends a bout)
        fell = true; pos = Math.max(-95, pos - JERK); g.sfx.boing(); g.pose('surprised', 700, 'startle', 600);
        if (!fooled) { fooled = true; g.say('dog', 'tgTugTrick'); }
      }
      g.sfx.tick(); btn.classList.remove('early'); void btn.offsetWidth; btn.classList.add('early');
      g.fxAt(...g.luckyAt(0.7, 0.2), ['💦'], 1, 'drop');
      if (power < 0.4 && told !== won.length && !trick) { told = won.length; g.pose('tired', 1200); g.say('lucky', 'tgTugEarly'); }
    };
    g.peek({ get now() { return on && tired; }, get trick() { return on && trick; }, get on() { return on; }, won, power: () => power, pos: () => pos, get time() { return time; } });
    g.at(900, begin);
    g.tick((dt) => {
      tie();
      if (!on) return;
      T += dt; time += dt;
      if (T > until) {
        // a bluff: he leans back and winks, but he doesn't puff. After one the next is a real breath. The first one comes
        // after his first breath for sure: the hint speaks of it
        if (!tired && !trick && !tricked && (sure || Math.random() < BLUFF)) { trick = tricked = true; fell = sure = false; seen = true; until = T + 0.9; g.still('strain', 'tgPull'); g.dogDo('tgTilt', 880); g.popUp('😏', ...g.dogAt(0.3, -0.12), 880, 38, 'pop-rise'); g.sfx.squeak(); } else if (trick) { trick = false; let1 = !fell; until = T + rnd(0.5, 1); stance(); } else { tired = !tired; if (tired) { tricked = false; sure = s > 0 && !seen; } else { let1 = false; idle = last < T - BREATH[won.length] - 0.1 ? idle + 1 : 0; } until = T + (tired ? BREATH[won.length] : rnd(1.1, 1.8)); stance(); }
      }
      if (T - last > 0.55) power = Math.min(1, power + dt * 1.3);
      if (tired && T > puffAt) { puffAt = T + 0.35; g.popUp('💨', ...g.dogAt(0.3, -0.06), 700, 40, 'pop-rise'); }
      pos = clamp(pos - (tired ? 3 : HOLD[won.length]) * dt, -100, 100);
      const slide = -pos * 0.045;
      g.luckySet(L0 + slide); g.dogSet(T0 + slide, 0);
      if (pos <= -99.9 || T > 9.5 + s * 2) end(pos > 0);
    });
    function end(ok) {
      on = false; won.push(ok); btn.classList.remove('now'); g.point(null); g.still('strain', 'tgPull', 'tgPant'); g.dots(3, won.length, won);
      if (ok) g.learn();
      const mine = won.filter(Boolean).length;
      // a bout won is worth something, whoever gets wet in the end; how long two quick ones took is her own number
      if (mine === 2 || won.length - mine === 2) { const clean = mine === 2 && won.length === 2; g.keep(clean ? 3 : mine ? 2 : 1, clean ? time : null); return g.at(120, begin); }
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
      g.at(3700, g.done);
    }
  },
};

// Treasure: Tali sniffs at three heaps, and his tail wags over the right one. From the second round on it wags at others
// too, only not so many times: she counts, picks one and digs. On the last step he stops in between, so the longest isn't
// always the most. She needn't wait till he has been at all of them
const GOOD = [['💖', 'tgDigHearts'], ['🦴', 'tgDigBone'], ['🥕', 'tgDigCarrot']], JUNK = ['👢', '🧦', '🪱', '🥄', '🍂'];
const dig = {
  id: 'dig', e: '🦴', name: ['Клад', 'Treasure hunt'], hint: ['Где Тали виляет хвостом? Копай там!', "Where does Tali's tail wag? Dig there!"], tip: ['Дождись всех трёх кучек и считай, сколько раз он вильнул.', 'Wait for all three heaps and count the wags!'],
  up: [['🐶 5 · 4 · 2', 'Считай: теперь он виляет почти одинаково.', 'Count: the wags are close now.'], ['🐶 3 … 3', 'Он останавливается посередине. Считай дальше!', 'He stops in the middle. Go on counting!']],
  run(g) {
    // how many times at the right heap, at the next, at the last; how long one wag takes, ms; how long he may stop in between
    const s = g.step - 1, XS = [17, 50, 83], goods = shuffle(GOOD), WAGS = [[[4, 0, 0], [5, 2, 0], [5, 3, 0]], [[5, 3, 0], [5, 4, 2], [6, 5, 3]], [[5, 4, 3], [6, 5, 4], [6, 5, 5]]][s], ONE = [340, 300, 260][s], STOP = [0, 0, 400][s], right = [];
    let round = 0, called = false;
    g.stage('heaps'); g.layer.parentNode.style.setProperty('--wag', ONE + 'ms'); g.luckyGo(24, 0.98, 700); g.dogGo(92, 0.3, 500);
    // so many wags, a yip with each; on the last step in two or three goes; till she digs (on). → how long it takes, ms
    const wag = (n, on) => {
      const cuts = STOP && n > 2 ? shuffle(Array.from({ length: n - 1 }, (_, i) => i + 1)).slice(0, Math.floor(rnd(0, 3))).sort((a, b) => a - b) : [];
      let t = 0; [...cuts, n].forEach((to, i) => { const from = cuts[i - 1] || 0, k = to - from; g.at(t, () => { if (on()) g.dogDo('tgWag', k * ONE); }); for (let j = 0; j < k; j++) g.at(t + j * ONE, () => { if (on()) g.sfx.yip(); }); t += k * ONE + (to < n ? STOP : 0); });
      return t;
    };
    const play = () => {
      if (round === 3) { g.dogGo(76, 0, 500); g.luckyGo(33, 0, 600); return g.at(700, g.done); }
      if (round === 1 || (s && !round)) g.hint(['Где он вильнёт больше раз? Копай там!', 'Where does he wag the most? Dig there!'], 'most');
      g.dots(3, round, right);
      const heaps = XS.map((x, i) => { const h = g.put(art('play', 'mound', MOUND), x, -0.12, { cls: 'tg-mound', w: 1.08, tap: () => scoop(i) }); h.style.animationDelay = i * 140 + 'ms'; h.left = 3; return h; });
      const good = Math.floor(Math.random() * 3), order = shuffle([0, 1, 2]), wags = []; [good, ...shuffle([0, 1, 2].filter((i) => i !== good))].forEach((i, n) => { wags[i] = WAGS[round][n]; });
      const junk = shuffle(JUNK);
      let open = -1, seen = 0;
      // a hand that digs: here, or (she hasn't chosen yet) at each heap in turn, so it names none
      const tap = (i) => { const [x, y] = g.spotOf(heaps[i]); return [x, y - 18]; }, show = (list, n) => g.hand(() => list.map(tap), 380 * list.length, { n, tap: true });
      // the clue: he sniffs at each of them; at an empty one he sneezes or shakes his head
      const visit = (k) => {
        if (open >= 0) return;
        if (k === 3) { g.dogGo(92, 0.34, 420); heaps.forEach((h) => h.classList.add('ask')); if (!g.did) show([0, 1, 2], Infinity); else g.stuck(8, () => show([0, 1, 2], 3)); return; }
        const i = order[k];
        g.dogGo(XS[i] + 4, 0.1, 380, () => {
          if (open >= 0) return;
          g.dogDo('d-sniff', 640); g.sfx.sniff();
          g.at(650, () => {
            if (open >= 0) return;
            seen++;
            const ms = wags[i] ? wag(wags[i], () => open < 0) : 600;
            if (!wags[i]) g.dogDo(k % 2 ? 'sneeze' : 'tgTilt', 600);
            g.at(ms + 160, () => visit(k + 1));
          });
        });
      };
      g.at(550, () => visit(0));
      g.peek({ wags, good, get seen() { return seen; }, get open() { return open; }, right, one: ONE, round });
      function scoop(i) {
        if (!seen || (open >= 0 && open !== i) || heaps[i].left <= 0) return;
        if (open < 0) g.still('strain', 'tgWag');
        open = i; g.hand(null); g.stuck(0);
        heaps.forEach((h) => h.classList.remove('ask'));
        const h = heaps[i], [x, y] = g.spotOf(h);
        h.left--;
        g.sfx.puff(); g.fxAt(x, y - 24, ['🟤', '🟤', '💨'], 5, 'spark'); h.style.setProperty('--dug', 1 - h.left / 3);
        h.classList.remove('tg-hit'); void h.offsetWidth; h.classList.add('tg-hit');
        if (h.left) {
          if (i === good && !called) { called = true; g.say('dog', 'tgDigGo'); } // now it is true
          if (!g.did && h.left === 2) g.at(1600, () => { if (h.left === 2 && !g.did) show([i, i], 3); }); // one tap isn't enough
          return;
        }
        h.innerHTML = art('play', 'hole', HOLE); h.classList.add('open');
        const won = i === good, [e, key] = won ? goods[round] : [junk[0], junk[0] === '👢' ? 'tgDigBoot' : null];
        if (won) { g.learn(); if (WAGS[round][1] && !g.knows('most')) g.learn('most'); }
        g.popUp(e, x, y - 46, 2100, 50, 'pop-rise'); g.sfx[won ? 'levelup' : 'pop']();
        if (key) g.say('lucky', key);
        right.push(won); g.dots(3, round + 1, right);
        if (right.length === 3) g.keep(Math.max(1, right.filter(Boolean).length));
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

// Photo time: they pull faces, and Lucky has a wish: which one to catch (a small picture shows it). Three pictures, a new
// wish for each, and she keeps the best one in the book about Lucky. The wish comes only now and then, so she watches
// and waits; each step the faces change quicker, and some are nearly right (only one of the two)
const FACES = [['laugh', 'hop'], ['wink', 'tilt'], ['cheeky', 'shimmy'], ['surprised', 'startle'], ['stars', 'proud'], ['grin', 'bigears'], ['smug', 'peek'], ['hearts', 'proud']];
const DOG_FACES = [['happy', 'tgTongue'], ['surprised', 'hop'], ['sleep', 'tgTilt'], ['happy', 'sneeze'], ['happy', 'perk'], ['happy', 'tgWiggle']];
// f: Lucky's faces that will do (the first is in the small picture), d: Tali's (none: any), key: his words for it (js/together.js)
const WISHES = [{ f: ['laugh', 'grin'], d: 'happy', key: 'tgWishLaugh' }, { f: ['surprised'], d: 'surprised', key: 'tgWishWow' }, { f: ['wink', 'cheeky'], key: 'tgWishWink' }, { f: ['hearts'], key: 'tgWishHearts' }, { f: ['cheeky'], key: 'tgWishTongue' }];
const photo = {
  id: 'photo', e: '📸', num: 'blink', name: ['Фото на память', 'Photo time'], hint: ['Поймай нужную рожицу! У тебя три фото', 'Catch the right faces! You have three photos'], tip: ['Звезда за каждое верное фото. Жди нужную рожицу!', 'A star for each right photo. Wait for the right faces!'],
  up: [['📸 ⚡', 'Рожицы меняются быстрее, а бывают и почти верные.', 'The faces change faster, and some are nearly right.'], ['📸 ⚡ ⚡', 'Ещё быстрее! Смотри на обоих.', 'Faster still! Watch them both.']],
  run(g) {
    const s = g.step - 1, BEAT = [950, 750, 600][s], GRACE = 150, shots = [], wishes = shuffle(WISHES), fits = (f, d) => wish.f.includes(f) && (!wish.d || d === wish.d);
    let wish = wishes[0], face = FACES[4], dog = DOG_FACES[0], busy = false, over = false, beat = 0, due = 0, since = 0, old = null, hold = false; // old: the faces of the beat before
    g.luckyGo(34, -0.05, 600); g.dogGo(74, 0, 600);
    const frame = g.full('tg-finder', '<i></i><i></i><i></i><i></i>'), model = g.full('tg-wish', '');
    // the faces they pull now, till the next beat; other(): any but these and not what the wish asks for (near: the right
    // face, but only one of the two has it)
    const pull = (ms = BEAT) => { since = performance.now(); g.pose(face[0], ms + 50, face[1], BEAT * 0.84); g.dogDo(dog[1], BEAT * 0.84); g.dogFace(dog[0], ms - 10); };
    const other = (near) => { const was = [face, dog]; do { face = near && Math.random() < 0.5 ? FACES.find((f) => f[0] === wish.f[0]) : pick(FACES.filter((f) => f !== was[0])); dog = pick(DOG_FACES.filter((f) => f !== was[1])); } while (fits(face[0], dog[0])); };
    // a new wish: said, and in the small picture; it comes when she has had time to hear it. A face left from
    // the wish before may fit this one: they pull another, or a quick thumb would get its star for nothing
    const ask = () => {
      wish = wishes[shots.length]; old = null;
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
      if (hold) { hold = false; return; }
      g.point(null);
      old = { face, dog, since };
      if (++beat === due) { // here it is!
        due = beat + Math.ceil(rnd(2600, 4000) / BEAT);
        face = FACES.find((f) => f[0] === wish.f[0]); dog = wish.d ? DOG_FACES.find((f) => f[0] === wish.d) : pick(DOG_FACES.filter((f) => f !== dog));
        // the first right moment in her life stays twice as long, and a hand says: now!
        if (!g.did && !shots.length) { hold = true; pull(BEAT * 2); g.point(btn); return; }
      } else other(s && wish.d && Math.random() < 0.4);
      pull();
    });
    // the button, or a tap anywhere on the two of them in the frame
    const [btn] = g.buttons([{ html: '📸', cls: 'tg-shot pulse', tap: () => snap() }]), touch = g.pad({ down: () => snap() });
    g.peek({ ok: () => beat > 0 && !busy && !over && fits(face[0], dog[0]), shots, get since() { return since; }, beat: BEAT });
    const card = (s) => `<span class="tg-pic">${g.photo({ f: s.f, d: s.d })}</span>${s.ok ? '<em>⭐</em>' : ''}`;
    const snap = () => {
      if (busy || over || !beat) return;
      busy = true; hold = false; g.point(null);
      // the faces have only just changed: she meant the ones before
      const now = performance.now(), meant = !fits(face[0], dog[0]) && old && now - since < GRACE && fits(old.face[0], old.dog[0]) ? old : { face, dog, since };
      const first = !shots.some((x) => x.ok), shot = { f: meant.face[0], d: meant.dog[0], ok: fits(meant.face[0], meant.dog[0]), ms: now - meant.since };
      shots.push(shot); if (shots.length === 3) settle();
      g.sfx.zip(); g.full('tg-flash', '');
      if (shot.ok) { g.learn(); model.classList.add('got'); g.at(250, () => { g.sfx.levelup(); if (first) g.say('lucky', 'tgWishGot'); }); }
      const p = document.createElement('div');
      p.className = 'tg-print p' + (shots.length - 1); p.style.setProperty('--i', shots.length - 1); p.innerHTML = card(shot); g.pictures(p);
      g.layer.appendChild(p);
      g.dots(3, shots.length, shots.map((x) => x.ok));
      g.at(shot.ok ? 1500 : 1000, () => { busy = false; if (shots.length === 3) choose(); else ask(); g.dots(3, shots.length, shots.map((x) => x.ok)); });
    };
    g.at(75000, () => { if (!shots.length) snap(); if (!over) choose(); });
    const settle = () => { const n = shots.filter((x) => x.ok).length; g.keep(Math.max(1, n), n === 3 ? shots.reduce((a, x) => a + x.ms, 0) / 1000 : null); };
    const choose = () => {
      if (over) return;
      over = true; settle();
      g.buttons([]); touch.remove(); frame.remove(); model.remove(); g.layer.querySelectorAll('.tg-print').forEach((p) => p.remove());
      if (shots.length === 1) return keep(0);
      g.hint(['Какое лучшее? Нажми на него!', 'Which one is the best? Tap it!'], g.known ? '' : 'best');
      g.stage('lane');
      const wall = g.full('tg-wall', shots.map((s, i) => `<button class="tg-card" style="--i:${i}">${card(s)}</button>`).join(''));
      wall.querySelectorAll('button').forEach((b, i) => { b.onclick = (e) => { e.stopPropagation(); if (wall.classList.contains('picked')) return; wall.classList.add('picked'); b.classList.add('best'); g.sfx.sparkle(); g.learn('best'); keep(i, wall); }; });
      g.at(20000, () => { if (!wall.classList.contains('picked')) wall.querySelector('button').click(); });
    };
    const keep = (i) => {
      g.keepPhoto({ f: shots[i].f, d: shots[i].d });
      g.fxAt(g.W / 2, g.H * 0.4, ['✨', '⭐', '💖'], 10, 'spark');
      g.at(500, () => g.say('lucky', 'tgPhotoDone'));
      g.at(3800, g.done);
    };
  },
};

export const TOGETHER = [fetch, hide, football, tug, dance, dig, race, photo];

// How hard a game is for her now, 1 to 3 (games: S.games). After three stars the next play is a step harder; two plays in
// a row with one star: a step easier, and the list says so. Her stars (best) never go down, nor does her medal: the
// highest step she has been on (top). Who had three stars before there were steps starts on the second one
export const STEPS = ['🥉', '🥈', '🥇'];
export const stepOf = (games, id) => games.tg?.[id]?.step || ((games.best?.['tg_' + id] || 0) >= 3 ? 2 : 1);
export const topOf = (games, id) => { const q = games.tg?.[id] || {}, step = stepOf(games, id); return Math.min(3, Math.max(step, q.top || 0, q.eased ? step + 1 : 0)); };
// On the last step a game has a finer number, so there is something left to beat: num says which, low: less is better (⏱)
const clock = (n, both) => both('tgSec', { n }).map((t) => '⏱️ ' + t);
const NUM = {
  pts: { show: (n) => [`${n} / 100`, `${n} / 100`] }, pct: { show: (n) => [`${n} %`, `${n}%`] }, row: { show: (n, both) => both('tgRow', { n }) },
  sec: { low: true, show: (n, both) => clock(n.toFixed(1), both) }, blink: { low: true, show: (n, both) => clock(n.toFixed(2), both) },
};
export const recordOf = (games, game, both) => { const n = games.tg?.[game.id]?.rec; return n === undefined || !game.num ? null : NUM[game.num].show(n, both); };
export function keepStep(games, id, stars, n = null) {
  const was = stepOf(games, id), top = topOf(games, id), old = games.tg?.[id]?.rec, weak = stars > 1 ? 0 : (games.tg?.[id]?.weak || 0) + 1, back = weak > 1 && was > 1;
  const step = stars > 2 ? Math.min(3, was + 1) : back ? was - 1 : was, low = NUM[TOGETHER.find((g) => g.id === id)?.num]?.low;
  const num = was > 2 && n ? n : null, first = old === undefined, beat = num !== null && !first && (low ? num < old : num > old), rec = num !== null && (first || beat) ? num : old;
  (games.tg ||= {})[id] = { step, weak: weak > 1 ? 0 : weak, ...(top > step && { top }), ...(rec !== undefined && { rec }) };
  return { was, step, num, rec, beat };
}

// ---------- the stage ----------
// api (from main.js): ui, key (the world he is in), wide, sfx, hop(el, cls, ms), setTemp(face, ms), say(list, who) → ms,
// LUCKY, DOG, lang, translate, fly, popUp, fxAt(x, y, list, n, cls), hearts(x, y, n), luckyPoint(fx, fy), life, taliFace(face, ms),
// skyOf(key), photo({ f, d }) → html, keepPhoto({ f, d }), peek(o), step(id) how hard it is now, pic(face) → Lucky's
// picture, both(key, vars) → a UI string in both languages, onScore(stars, id, n) → { was, step, num, rec, beat } it is over:
// keep what it brought (before the end card, so nothing is lost with the app), onEnd(again) the card is closed, or she left
// (false), best her stars in this game so far, knows(key), learn(key) what she has seen and done in it, for good
export function playTogether(game, api) {
  const { ui, sfx, life } = api, { scene, cam, lucky: L, dog: D } = ui, app = scene.parentNode;
  const timers = new Set(), stops = [], ticks = [], undo = [];
  let over = false, end = null, stageName = '', last = 0, raf = 0, hand = null, pointer = null;
  // What she knows. A game she has had two stars in, or has done right once, starts without a hand and with the card folded.
  // need: what the card is open for; shown: this game's one new thing has been shown; stuck: the help that waits for her
  const knows = (k) => !!api.knows?.(k), known = knows('did') || (api.best || 0) > 1;
  let did = known, need = known ? '' : 'did', peeking = 0, shown = !known, stuck = null, helped = false, held = false;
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
  let rounds = '';
  const fold = () => { const small = !need && !peeking; how.classList.toggle('pill', small); layer.classList.toggle('tg-slim', small); };
  const hint = (p, key) => {
    how.innerHTML = `<b><i>${game.e}</i> ${main(game.name)}</b><span>${main(p)}</span>${api.translate ? `<small>${sub(p)}</small>` : ''}<div class="tg-dots">${rounds}</div>`; enrich(how);
    if (key && !knows(key)) need = key;
    fold();
  };
  hint(game.hint);
  // folded it opens at a tap, for a while; the tap stays here and never reaches the game
  how.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (need) return; clearTimeout(peeking); peeking = peeking ? 0 : at(5000, () => { peeking = 0; fold(); }); sfx.tap(); fold(); });
  const x = document.createElement('button');
  x.className = 'tg-x'; x.setAttribute('aria-label', 'close'); x.textContent = '✕';
  let safe = null; const leave = () => finish(...(safe || [null])); // safe: what is hers already
  x.onclick = (e) => { e.stopPropagation(); sfx.tap(); leave(); };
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
    W, H, unit, size, sfx, layer, known, knows, get did() { return did; }, step: api.step?.(game.id) || 1, key: api.key, wide: api.wide, spot, spotOf: hold, place, at, hint,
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
    learn(key = 'did') { if (!knows(key)) api.learn?.(key); if (key === 'did') did = true; if (need === key) { need = ''; at(1000, fold); } },
    once() { const may = !shown; shown = true; return may; },
    stuck(s, show) { stuck = show ? { s, show, t: 0 } : null; },
    every(ms, fn) { const id = setInterval(() => { if (!over) fn(); }, ms); stops.push(id); return () => clearInterval(id); },
    listen(type, fn) { const f = (e) => { if (!over && !(type === 'pointerdown' && e.target.closest?.('.tg-how, .tg-x'))) fn(e); }; scene.addEventListener(type, f, true); undo.push(() => scene.removeEventListener(type, f, true)); },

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
    // a hand shows the gesture until she makes it herself, or n times: it comes, presses, goes the way in ms and rests; where to
    // is asked anew each time. tap: it taps at each of the points
    hand(pts, ms = 1200, { n = Infinity, tap = false, rest = 900 } = {}) {
      hand?.remove(); hand = null;
      if (!pts || n < 1) return;
      const el = hand = document.createElement('div'); el.className = 'tg-hand'; el.textContent = '👆'; enrich(el);
      layer.appendChild(el);
      const go = () => {
        if (hand !== el) return;
        if (n-- < 1) return g.hand(null);
        const list = typeof pts === 'function' ? pts() : pts, all = 460 + ms + rest, f = [], put = ([a, b], t, k = 1, o = 1) => f.push({ transform: `translate(${a}px, ${b}px) scale(${k})`, opacity: o, offset: Math.min(1, t / all) });
        put(list[0], 0, 1.1, 0); put(list[0], 260);
        if (tap) list.forEach((p, i) => { const t = 300 + (ms * i) / list.length, d = ms / list.length; put(p, t + d * 0.3); put(p, t + d * 0.5, 0.82); put(p, t + d * 0.75); }); else { put(list[0], 400, 0.86); list.slice(1).forEach((p, i) => put(p, 460 + (ms * (i + 1)) / (list.length - 1), 0.9)); }
        put(list.at(-1), 460 + ms + rest * 0.45); put(list.at(-1), all, 1.1, 0);
        el.animate(f, { duration: all, fill: 'both' });
        at(all + 60, go);
      };
      go();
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
    dots(n, i, ok, now = '') { rounds = Array.from({ length: n }, (_, k) => `<i class="${k < i ? (!ok || ok[k] === true ? 'on' : ok[k] || 'no') : k === i ? 'now ' + now : ''}"></i>`).join(''); how.querySelector('.tg-dots').innerHTML = rounds; }, // now: how the one she is in goes ('half')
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
    fly: api.fly, popUp: api.popUp, fxAt: api.fxAt, hearts: api.hearts, skyOf: api.skyOf, now: api.now, photo: api.photo, keepPhoto: api.keepPhoto, peek: api.peek,
    keep: (stars, n) => { safe = [stars, n]; }, done: () => leave(),
  };
  // how long she has been still: a finger anywhere on the scene wakes the clock again
  for (const [type, down] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) { const f = () => { held = down; if (stuck) stuck.t = 0; }; scene.addEventListener(type, f, true); undo.push(() => scene.removeEventListener(type, f, true)); }
  const cover = watchAway(); // the phone is sideways: the world behind the cover waits, as it does when the app is hidden
  raf = requestAnimationFrame(function frame(ms) {
    if (over) return;
    raf = requestAnimationFrame(frame);
    const dt = clamp(last ? (ms - last) / 1000 : 0.016, 0, 0.05); last = ms;
    if (cover.away) return;
    for (const f of ticks.splice(0)) if (f(dt) && !over) ticks.push(f);
    if (stuck && !held && (stuck.t += dt) > stuck.s) { const q = stuck; stuck = null; if (!helped && (!known || g.once())) { helped = true; q.show(); } }
  });

  function finish(stars, n) {
    if (over) return;
    over = true;
    cancelAnimationFrame(raf); cover.stop();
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
    if (stars) endCard(stars, api.onScore(stars, game.id, n)); else api.onEnd(false);
  }
  // The end card: her stars and what the next step brings, or the game's tip while there are stars to get; on the last step
  // the game's own number and her best one. It waits for her as long as she likes (and Tali with it). The buttons wake up
  // after a moment, so a tap meant for the game doesn't close it unseen
  function endCard(stars, { was, step, num = null, rec, beat }) {
    const up = stars > 2 && step > was && game.up[step - 2], next = stars < 3 ? game.tip : up ? up.slice(1) : api.both('tgTop'), show = (n) => main(NUM[game.num].show(n, api.both));
    end = document.createElement('div');
    end.className = 'tg-end';
    end.innerHTML = `<div class="game-card over"><div class="gc-lucky">${api.pic(stars > 1 ? 'laugh' : 'ok')}</div><div class="gc-in">
      <span class="tg-step">${STEPS[was - 1]} ${main(api.both('tgStep', { n: was }))}</span><div class="g-stars">${[1, 2, 3].map((i) => `<i class="${i <= stars ? 'on' : ''}">⭐</i>`).join('')}</div>
      <h2>${main(game.name)}</h2>${num === null ? '' : `<p class="tg-rec"><b>${show(num)}</b>${beat ? `<span class="new">🏆 ${main(api.both('gNewBest'))}</span>` : rec !== num ? `<span>🏆 ${show(rec)}</span>` : ''}</p>`}
      <p class="tg-next">${up ? `<i>${STEPS[step - 1]} ${up[0]}</i>` : ''}${main(next)}${api.translate ? `<small>${sub(next)}</small>` : ''}</p>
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
  return { cancel: () => { if (!end) leave(); if (end) { end.remove(); end = null; api.onEnd(false); } }, on: () => !over || !!end };
}

// The games in the order to offer them: ones not played yet first (in a random order), then the ones played longest ago
export function offerGames(played = []) {
  const fresh = shuffle(TOGETHER.filter((t) => !played.includes(t.id)));
  const old = played.map((id) => TOGETHER.find((t) => t.id === id)).filter(Boolean);
  return [...fresh, ...old];
}
