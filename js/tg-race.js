// The race with Tali: a race of breath, not of jumps. A finger that stays down is a sprint, a lifted one gets the breath
// back. Mud and a wind in the face eat it up, a wind from behind is where a sprint pays, and the last stretch wants
// some of it left. Tali runs by the same rules with a plan of his own: he starts far too fast, and gets cleverer.
//   (what `g` can do: js/tgames.js; the rules, newRace and run, know nothing of the screen: a machine can play them)
import { image, sprite } from './gamekit.js';
import { lane, band, path, runner, shadow, canRun } from './lane.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- the rules ----------
// lengths in units (a runner is about 160 wide), times in seconds; breath 0 … 1
export const LEN = 9000, TROT = 250, DASH = 400, CRAWL = 105, FULL = 3, BACK = 2, START = 0.05;
// trot, dash: how the ground or the wind changes the pace; cost: of a sprint; back: how quickly the breath returns
export const LAND = {
  flat: { trot: 1, dash: 1, cost: 1, back: 1 },
  mud: { trot: 0.84, dash: 0.55, cost: 3, back: 0.9 },
  head: { trot: 0.86, dash: 0.6, cost: 3, back: 0.9 },
  tail: { trot: 1.1, dash: 1.42, cost: 0.55, back: 1 },
};
// what lies on the way, by the step: every step a stretch more, and on the last one it is mixed anew for each race
const WAY = [['mud', 'tail', 'head', 'tail'], ['mud', 'tail', 'head', 'tail', 'mud']];
const mixed = (rand) => ['mud', 'head', rand() < 0.5 ? 'mud' : 'head'].map((k) => [rand(), k]).sort((a, b) => a[0] - b[0]).flatMap(([, k]) => [k, 'tail']);

export function newRace(step = 1, rand = Math.random) {
  const kinds = step > 2 ? mixed(rand) : WAY[step - 1].slice(), zones = [], room = (LEN - 900 - 1100) / kinds.length; // the start and the last stretch are free
  if (rand() < 0.5 && step < 3) kinds.push(kinds.shift()), kinds.reverse();
  if (kinds[0] === 'tail') [kinds[0], kinds[1]] = [kinds[1], kinds[0]]; // no gift before she knows how it goes
  kinds.forEach((kind, i) => { const w = room * (0.5 + rand() * 0.16), from = 900 + room * i + rand() * (room - w - 160); zones.push({ kind, from, to: from + w }); });
  const one = (d) => ({ d, v: 0, b: 1, out: 0, outs: 0, held: false, dash: false, kind: 'flat' });
  return { step, zones, t: 0, first: '', L: one(0), T: { ...one(60), start: true, rest: false }, rand };
}
export const zoneAt = (R, d) => R.zones.find((z) => d >= z.from && d <= z.to)?.kind || 'flat';
export const nextZone = (R, d) => R.zones.find((z) => z.from > d);
function move(R, r, hold, dt, k = 1) {
  const q = LAND[r.kind = zoneAt(R, r.d)];
  let goal;
  r.dash = false;
  if (r.out > 0) { // quite out of breath: he can only get it back when he is let
    goal = CRAWL;
    if (!hold) { r.out -= dt; r.b = Math.min(0.5, r.b + dt * 0.36); }
  } else if (hold) {
    if (!r.held) r.b -= START; // to start a sprint costs a little: hammering isn't running
    goal = DASH * q.dash; r.dash = true; r.b -= q.cost * dt / FULL;
    if (r.b <= 0) { r.b = 0; r.out = 1; r.outs++; r.dash = false; }
  } else { goal = TROT * q.trot; r.b = Math.min(1, r.b + q.back * dt / BACK); }
  r.held = hold;
  r.v += (goal * k - r.v) * Math.min(1, dt * 3.4); r.d += r.v * dt;
}
// Tali's plan. Step one: off like a rocket till nothing is left, then a rest till he is quite fresh, wherever he is. Step
// two: he spares himself in the mud and knows the wind from behind. Step three: he thinks as she should
function plan(R) {
  const T = R.T, left = LEN - T.d, kind = zoneAt(R, T.d), next = nextZone(R, T.d), last = left < T.b * FULL * DASH * 0.9;
  if (T.out > 0) { T.rest = true; T.start = false; return false; }
  if (R.step === 1) { if (T.start) return true; if (T.b > 0.97) T.rest = false; if (T.b < 0.04 + 0.1 * R.rand()) T.rest = true; return !T.rest; }
  if (last) return T.b > 0.02;
  if (kind === 'tail') { if (T.b < 0.08) T.rest = true; if (T.b > 0.5) T.rest = false; return !T.rest; }
  if (kind === 'mud' || (R.step === 3 && kind === 'head')) { T.rest = true; return false; }
  const keep = R.step === 3 ? (next?.kind === 'tail' && next.from - T.d < 420 ? 1 : 0.3) : 0.16;
  if (T.b > 0.92) T.rest = false; if (T.b < keep) T.rest = true;
  return !T.rest;
}
// k: how good he is; near, far: how much he waits when he leads and hurries when he is behind (a race for two)
export const TALI = [{ k: 0.96, wait: 0.1, hurry: 0.05 }, { k: 1.03, wait: 0.075, hurry: 0.06 }, { k: 1.055, wait: 0.05, hurry: 0.07 }];
export function run(R, hold, dt) {
  const { L, T } = R, his = TALI[R.step - 1], gap = L.d - T.d;
  R.t += dt;
  move(R, L, hold, dt);
  move(R, T, plan(R), dt, his.k * (1 + clamp(gap / 1500, -his.wait, his.hurry)));
  if (!R.first && Math.max(L.d, T.d) >= LEN) { R.gap = L.d - T.d; R.first = Math.abs(R.gap) < 9 ? 'both' : R.gap > 0 ? 'lucky' : 'tali'; }
}
// a win with her breath kept in hand is three stars; a win with much puffing, or a close second place, two
export const starsFor = (R) => (R.first !== 'tali' ? (R.L.outs < 2 ? 3 : 2) : R.gap > -260 && R.L.outs < 3 ? 2 : 1);

// ---------- the picture ----------
const FRAMES = { slide: 11, oops: 12, cheer: 13 };
// where his cheek is on every picture of him (px of its 320)
const CHEEK = [[216, 196], [228, 172], [240, 160], [244, 170], [236, 194], [224, 212], [214, 222], [212, 216], null, null, null, [216, 250], [126, 160]];
const EARTH = ['#5B361C', '#6F4526', '#8C5C37'], DARK = ['#33243A', '#443044', '#64495A'], COL = { mud: '#7A4A28', head: '#6D9BE8', tail: '#FFC22E' };

export const race = {
  id: 'race', e: '🏁', num: 'sec', name: ['Гонка', 'Race'], hint: ['Держи, и я мчусь! Отпусти, и я отдыхаю!', 'Hold: sprint! Let go: rest!'], tip: ['Отдыхай в грязи и против ветра, а мчись, когда ветер в спину!', 'Rest in the mud and against the wind. Sprint when the wind is behind you!'],
  up: [['🐶 💨', 'Тали теперь бережёт силы в грязи.', 'Now Tali saves his breath in the mud.'], ['🐶 💨 💨', 'Тали знает все хитрости, а дорога каждый раз новая.', 'Tali knows every trick, and the way is new each time.']],
  run(g) {
    g.stage('lane');
    const R = newRace(g.step), { L, T, zones } = R;
    const box = g.full('tg-race', `<canvas></canvas><div class="tg-track">${zones.map((z) => `<u class="z-${z.kind}" style="left:${(z.from / LEN * 100).toFixed(1)}%;width:${((z.to - z.from) / LEN * 100).toFixed(1)}%"></u>`).join('')}<i class="t"></i><i class="l"></i><b>🏁</b></div>`), cv = box.querySelector('canvas'), x = cv.getContext('2d');
    const key = canRun(g.key) ? g.key : 'garden', now = g.now, S = lane(key, now), MUD = /night/.test(S.look) ? DARK : EARTH, sheet = image('img/run/lucky.webp'), dogs = image('img/run/tali.webp'), flag = image('img/play/finish.webp');
    box.insertAdjacentHTML('afterbegin', `<div class="tg-sky">${g.skyOf(key, now)}</div>`);
    const dpr = Math.min(devicePixelRatio || 1, 2), W = box.clientWidth, H = box.clientHeight, u = Math.min(H / 760, W / 400), VW = W / u, gy = H * 0.765;
    cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const em = {}, put = (e, px, py, s, rot = 0, al = 1) => { const k = e + Math.round(s), c = (em[k] ||= sprite(e, s, dpr)), w = c.width / dpr; x.save(); x.globalAlpha = al; x.translate(px, py); if (rot) x.rotate(rot); x.drawImage(c, -w / 2, -w / 2, w, w); x.restore(); };
    const back = 42 * u, parts = [], wind = Array.from({ length: 16 }, () => ({ x: Math.random(), y: Math.random(), l: rnd(34, 90), v: rnd(0.8, 1.4) }));
    Object.assign(L, { step: 0, lean: 0, cheek: 0 }); Object.assign(T, { step: 0, lean: 0, puff: 0 });
    let go = false, hold = false, at = null, end = 0, lx = VW * 0.3, time = 0, blow = 0, slow = 1, warm = 0, coach = { held: 0, lifts: g.known ? 2 : 0, need: '', show: '', t: 0, late: 0 }, part = { kind: 'flat', t: 0, held: 0, wrong: 0, out: false }, lead = -1, told = 0, scene = '', flash = 0, ribbon = 0, snail = null, was = 'flat', still = 0;

    // ---- her finger: anywhere on the picture; the ring round it is his breath
    let who = null; // the finger that holds: another one that comes and goes doesn't end the sprint
    const press = (e) => { e.stopPropagation(); if (hold && who !== null && e.pointerId !== who) return; who = e.pointerId; hold = true; at = [e.offsetX || W / 2, e.offsetY || H * 0.6]; if (go && !end && L.out <= 0) { g.sfx.whoosh(); dust(L, 7, gy); } else if (L.out > 0) g.sfx.puff(); else g.sfx.tap(); };
    const lift = (e) => { if (!hold || (e && who !== null && e.pointerId !== who)) return; hold = false; who = null; if (go && !end && L.b < 0.75 && ++coach.lifts === 2) g.learn(); };
    box.addEventListener('pointerdown', press); box.addEventListener('pointermove', (e) => { if (hold && at && e.pointerId === who && e.target === box) at = [e.offsetX, e.offsetY]; });
    box.addEventListener('pointerup', lift); box.addEventListener('pointercancel', lift); box.addEventListener('pointerleave', lift);
    // another app, the phone put away: the finger is gone
    document.addEventListener('visibilitychange', function away() { if (box.isConnected) lift(); else document.removeEventListener('visibilitychange', away); });
    g.listen('contextmenu', (e) => e.preventDefault());
    const probe = { L, T, R, zones, len: LEN, turbo: 1, get hold() { return hold; }, get hint() { return coach.need; }, get scene() { return scene; }, seat: { W, H, u, gy }, zoneAt: (d) => zoneAt(R, d), next: () => nextZone(R, L.d) }; // turbo: the tests run the race quicker
    g.peek(probe);

    const spark = (p) => { if (parts.length < 130) parts.push({ vx: 0, vy: 0, g: 0, r: 4, l: 0.6, m: 0.6, ...p }); };
    const dust = (r, n, y, c = ['#ffffff', '#EADFCB']) => { for (let i = 0; i < n; i++) spark({ d: r.d - rnd(20, 60), y: y - rnd(0, 14) * u, vx: r.v * 0.3 - rnd(20, 120), vy: -rnd(20, 90), g: 120, r: rnd(3, 8), c: pick(c), l: rnd(0.3, 0.6), m: 0.6 }); };
    const cough = (r, y, up) => { spark({ d: r.d + 62, y: y - up * u, vx: r.v + rnd(40, 80), vy: -rnd(8, 34), e: '💨', r: rnd(20, 28), l: 0.7, m: 0.7 }); };

    // ---- before the start: he warms up on the spot, and a hand shows how, till she knows: hold and he sprints, lift and he breathes
    if (!g.known) g.say('lucky', 'tgRaceGo');
    ['3', '2', '1'].forEach((n, i) => g.at(900 + i * 700, () => { g.count(n); g.sfx.beep(false); }));
    g.at(3000, () => { g.count('GO!'); g.sfx.beep(true); g.say('dog', 'tgRaceGo'); go = true; L.b = 1; warm = 0; L.v = T.v = 190; dust(T, 12, gy - back); });

    function rules(dt) {
      const out = L.out > 0, tired = T.out > 0;
      run(R, hold, dt);
      if (!out && L.out > 0) { g.sfx.deflate(); g.quiet(); if (!told) { told = 1; g.say('lucky', 'tgRacePuff'); } }
      if (out && L.out <= 0) g.sfx.pop();
      if (!tired && T.out > 0 && Math.abs(T.d - L.d) < 320) { g.sfx.puff(); g.sfx.squeak(); }
      if (L.kind !== was) { was = L.kind; if (was === 'mud') g.sfx.splash(); else if (was === 'tail') g.sfx.magic(); else if (was === 'head') g.sfx.zip(); }
      // who leads: the moment of passing
      const now = L.d > T.d + 30 ? 1 : L.d < T.d - 30 ? -1 : 0;
      if (now && now !== lead) { lead = now; if (R.t > 2) { if (now > 0) { g.sfx.happy(); for (let i = 0; i < 9; i++) spark({ d: L.d, y: gy - 80 * u, vx: L.v + rnd(-160, 160), vy: -rnd(60, 220), g: 330, e: '⭐', r: rnd(14, 24), l: 0.8, m: 0.8 }); } else g.sfx.bark(); } }
      if (hold) coach.held += dt;
      coach.need = says(dt);
      if (R.first && !end) { end = 0.01; finish(); }
    }
    // What the hand has to say. In the first race: hold now; it's time to let go. Later two things, each once in her life, one a
    // race and only when she does the opposite: rest in the mud and against the wind; sprint when it blows from behind. It never
    // says "hold" where a sprint costs much
    const dear = (kind) => LAND[kind].cost > 1.5, shows = (need, s) => { coach.show = need; coach.t = s; return need; };
    function says(dt) {
      const kind = zoneAt(R, L.d);
      if (part.kind !== kind) { // mud or headwind is behind her, and she rested by herself: nothing to show there any more
        if (part.t > 1 && !part.out && coach.lifts && dear(part.kind) && part.held < 0.4) g.learn('rest');
        Object.assign(part, { kind, t: 0, held: 0, wrong: 0, out: false });
      }
      const out = L.out > 0, slow = dear(part.kind), key = slow ? 'rest' : 'tail';
      part.t += dt; if (hold) part.held += dt; if (out) part.out = true;
      part.wrong = !out && (slow ? hold : part.kind === 'tail' && !hold && L.b > 0.5) ? part.wrong + dt : 0;
      coach.late = out && hold ? coach.late + dt : 0;
      if (coach.t > 0) { coach.t -= dt; if (hold !== (coach.show === 'hold') && !(slow && coach.show === 'hold')) return coach.show; coach.t = 0; }
      if (!g.known) return out ? (hold ? 'lift' : '') : !coach.held && R.t > 0.7 && !slow ? 'hold' : coach.lifts < 2 && hold && L.b < 0.3 ? 'lift' : coach.lifts < 2 && !hold && L.b > 0.93 && !slow ? 'hold' : '';
      if (part.wrong > 0.3 && !g.knows(key) && g.once()) { g.learn(key); return shows(slow ? 'lift' : 'hold', 1.2); }
      if (coach.late > 1 && g.once()) return shows('lift', 3);
      const next = nextZone(R, L.d); if (!coach.held && R.t > 4 && !slow && !(next && dear(next.kind) && next.from - L.d < 700) && g.once()) return shows('hold', 5);
      return '';
    }
    g.tick((dt0) => {
      // the last steps of a close race are in slow motion
      const near = go && Math.abs(L.d - T.d) < 90 && Math.max(L.d, T.d) > LEN - 170 && !(end > 0.25);
      if (near && slow === 1) g.sfx.drum();
      slow += ((near ? 0.34 : 1) - slow) * Math.min(1, dt0 * 10); if (!near && slow > 0.98) slow = 1;
      const dt = still > 0 ? 0 : dt0 * slow; still = Math.max(0, still - dt0); flash = Math.max(0, flash - dt0 * 2.2); time += dt0; blow += dt;
      if (go && !end) for (let i = 0; i < probe.turbo && !end; i++) rules(dt); else if (end) after(dt); else { // the warming up
        warm = time < 0.7 ? 0 : (time - 0.7) % 2.6 < 1.35 ? 1 : -1; L.b = clamp(L.b + (hold || warm > 0 ? -0.46 : warm < 0 ? 0.8 : 0) * dt, 0.3, 1); L.dash = hold || warm > 0;
      }
      picture(dt);
    });

    // ---- the finish and what comes after it
    function finish() {
      const [px, py] = [W / 2, H * 0.3]; g.keep(starsFor(R), R.first === 'tali' ? null : R.t);
      ribbon = 0.01; hold = false;
      if (R.first === 'both') { still = 1.15; flash = 1; g.sfx.tick(); g.popUp('📸', px, py, 1700, 62, 'pop-stay'); }
      g.sfx[R.first === 'tali' ? 'bark' : 'fanfare']();
      if (R.first !== 'tali') g.fxAt(px, py, ['🎉', '⭐', '✨'], 14, 'spark');
      // losing is a joke: he lands on his belly, a snail comes by, or Tali fetches him
      scene = R.first === 'tali' ? (R.gap < -330 ? 'ride' : pick(['belly', 'snail'])) : pick(['wrapped', 'dizzy']);
      if (scene === 'ride') { const far = Math.max(0, LEN - 480 - L.d); L.d += far; cam0 += far; T.back = true; T.v = Math.min(T.v, 120); } // (however far behind he is, Tali finds him near the line)
      g.at(R.first === 'both' ? 1500 : 900, () => {
        if (R.first === 'both') { g.sfx.chime(); g.say('lucky', 'tgRacePhoto'); } else if (R.first === 'lucky') g.say('lucky', 'tgRaceWin'); else { g.say('dog', 'tgRaceWin'); g.at(2000, () => g.say('lucky', 'tgRaceLose')); }
      });
      g.at(R.first === 'tali' ? (scene === 'ride' ? 5200 : 4500) : R.first === 'both' ? 4000 : 3300, g.done);
    }
    // a cheek full of air: the same piece of his own picture, blown up, with a soft edge
    const puffs = []; const puffed = (f) => {
      if (puffs[f] || !sheet.naturalWidth) return puffs[f];
      const n = 120, c = document.createElement('canvas'), q = c.getContext('2d'), [a, b] = CHEEK[f]; c.width = c.height = n; q.drawImage(sheet, (f % 4) * 320 + a - 40, Math.floor(f / 4) * 320 + b - 40, 80, 80, 0, 0, n, n);
      q.globalCompositeOperation = 'destination-in'; const gr = q.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); gr.addColorStop(0.7, '#000'); gr.addColorStop(1, '#0000'); q.fillStyle = gr; q.fillRect(0, 0, n, n); return (puffs[f] = c);
    };
    const settle = (r, stop, v, dt) => { const left = stop - r.d; r.v += (clamp(left * 4, 0, v) - r.v) * Math.min(1, dt * 6); r.d += r.v * dt; r.b = Math.min(1, r.b + dt * 0.3); r.out = 0; r.dash = false; };
    function after(dt) {
      end += dt; if (ribbon < 1) ribbon = Math.min(1, ribbon + dt * 1.6);
      if (scene === 'ride') { // he comes back for Lucky and carries him over the line
        if (T.back) { if (end > 0.5) { T.v += (-560 - T.v) * Math.min(1, dt * 6); T.d += T.v * dt; } settle(L, Math.max(L.d, LEN - 300), 130, dt); if (T.d < L.d + 14) { T.back = false; T.load = 0.01; g.sfx.boing(); } } else { T.load = Math.min(1, T.load + dt * 4); settle(T, LEN + 130, 330, dt); L.d = T.d - 4; L.v = 0; if (!snail && T.d > LEN + 60) { snail = {}; g.sfx.happy(); } }
        return;
      }
      settle(T, LEN + 178, 330, dt);
      if (scene === 'belly') { const d0 = L.d; settle(L, LEN + 96, 340, dt); L.belly = L.d > LEN - 130; if (L.belly && d0 <= LEN - 130) g.sfx.zip(); if (L.belly && L.v > 40) dust(L, 1, gy); } else if (scene === 'snail') {
        settle(L, LEN - 74, 300, dt); L.belly = L.v < 70 && end > 0.4;
        if (L.belly && !snail) { snail = { d: L.d - 250, t: 0 }; g.sfx.deflate(); } if (snail) { const d0 = snail.d; snail.t += dt; if (snail.d < LEN + 80) snail.d += 175 * dt; if (d0 < LEN && snail.d >= LEN) { g.sfx.fanfare(); for (let i = 0; i < 12; i++) spark({ d: LEN, y: gy - 40 * u, vx: rnd(-170, 170), vy: -rnd(90, 260), g: 380, e: pick(['⭐', '🎉']), r: rnd(14, 24), l: 1, m: 1 }); } }
      } else settle(L, LEN + 110, 330, dt);
    }

    // ---- what stands and lies on the way
    const sx = (d, cam) => (d - cam) * u;
    function mud(a, b) { // a puddle of mud over both tracks: blots that run into each other, wet and shining
      const mid = gy - back / 2 + 1 * u, step = 44 * u, n = Math.max(3, Math.floor((b - a) / step));
      if (b < -60 || a > W + 60) return;
      const blots = (c, k, dy) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i <= n; i++) { const q = a + (b - a) * i / n; if (q < -90 || q > W + 90) continue; const e = i === 0 || i === n ? 0.62 : 1, rx = (36 + (i * 37) % 17) * u * k, ry = (25 + (i * 23) % 8) * u * e * k; x.moveTo(q + rx, mid + dy); x.ellipse(q, mid + dy + ((i * 13) % 7 - 3) * u, rx, ry, 0, 0, 7); } x.fill(); };
      blots(MUD[0], 1, 3 * u); blots(MUD[1], 0.95, -1 * u);
      for (let i = 0; i < n; i++) {
        const q = a + (b - a) * (i + 0.5) / n; if (q < -40 || q > W + 40) continue;
        const y = mid + ((i * 41) % 34 - 18) * u, p = (time * 0.7 + i * 0.37) % 1;
        x.fillStyle = '#ffffff2e'; x.beginPath(); x.ellipse(q, y, (11 + (i * 17) % 9) * u, 3 * u, 0, 0, 7); x.fill(); x.fillStyle = '#ffffff52'; x.beginPath(); x.ellipse(q - 3 * u, y - u, 5 * u, 1.3 * u, 0, 0, 7); x.fill();
        if (i % 2) { x.globalAlpha = Math.min(1, (1 - p) * 3); x.fillStyle = MUD[2]; x.beginPath(); x.arc(q + 20 * u, mid + ((i * 29) % 26 - 12) * u, p * 6 * u, Math.PI, 0); x.fill(); x.globalAlpha = 1; }
      }
      x.fillStyle = MUD[1]; for (const [dx, dy, w] of [[-58, 6, 8], [-47, -14, 5]]) { x.beginPath(); x.ellipse(a + dx * u, mid + dy * u, w * u, w * 0.5 * u, 0, 0, 7); x.ellipse(b - dx * u, mid - dy * u, w * u, w * 0.5 * u, 0, 0, 7); x.fill(); }
    }
    function arrows(a, b, way) { // painted on the ground: which way the wind goes
      const s = 74 * u, y0 = gy - back, y1 = gy + 8 * u, mid = (y0 + y1) / 2, off = ((blow * 150 * way * u) % s + s) % s;
      for (let q = a + off; q < b; q += s) { if (q < -60 || q > W + 60) continue; const al = clamp(Math.min(q - a, b - q) / (60 * u), 0, 1), d = way * 17 * u; x.globalAlpha = 0.85 * al; x.strokeStyle = way > 0 ? '#FFFFFF' : '#CFE2FF'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 13 * u; x.beginPath(); x.moveTo(q - d, y0 + 4 * u); x.lineTo(q + d, mid); x.lineTo(q - d, y1); x.stroke(); x.strokeStyle = COL[way > 0 ? 'tail' : 'head']; x.lineWidth = 7.5 * u; x.stroke(); }
      x.globalAlpha = 1;
    }
    function sock(q, way, base) { // a wind sock on a pole, striped
      if (q < -90 * u || q > W + 90 * u) return;
      const y = base - 176 * u, c = COL[way > 0 ? 'tail' : 'head'];
      x.fillStyle = '#F4EFE6'; x.fillRect(q - 3 * u, y - 6 * u, 6 * u, base - y + 6 * u); x.fillStyle = '#C9BBA6'; x.fillRect(q + u, y - 6 * u, 2 * u, base - y + 6 * u);
      for (let i = 0; i < 5; i++) { const w0 = (17 - i * 2.3) * u, w1 = (17 - (i + 1) * 2.3) * u, a = q + way * i * 15 * u, b = q + way * (i + 1) * 15.4 * u, h0 = Math.sin(blow * 9 - i * 0.8) * i * 1.8 * u, h1 = Math.sin(blow * 9 - (i + 1) * 0.8) * (i + 1) * 1.8 * u; x.fillStyle = i % 2 ? '#FFFFFF' : c; x.beginPath(); x.moveTo(a, y - w0 / 2 + h0 + 6 * u); x.lineTo(b, y - w1 / 2 + h1 + 6 * u); x.lineTo(b, y + w1 / 2 + h1 + 6 * u); x.lineTo(a, y + w0 / 2 + h0 + 6 * u); x.fill(); }
    }
    function streaks(cam, dt) { // the wind itself, only over its own stretch
      for (const z of zones) {
        const a = sx(z.from, cam), b = sx(z.to, cam); if (z.kind === 'mud' || b < 0 || a > W) continue;
        const way = z.kind === 'tail' ? 1 : -1; x.lineCap = 'round'; x.strokeStyle = way > 0 ? '#FFF6CF' : '#FFFFFF';
        for (const s of wind) { const q = (((s.x * W * 1.4 + blow * 520 * s.v * way * u - cam * 0.25 * u) % (W * 1.4)) + W * 1.4) % (W * 1.4) - W * 0.2, y = gy - (40 + s.y * 250) * u; if (q < a || q + s.l * u > b) continue; x.globalAlpha = 0.75; x.lineWidth = 3.4 * u; x.beginPath(); x.moveTo(q, y); x.quadraticCurveTo(q + s.l * 0.5 * u, y - 8 * u, q + s.l * u, y); if (s.l > 60) x.quadraticCurveTo(q + (s.l + 16) * u, y + 4 * u, q + (s.l + 8) * u, y + 11 * u); x.stroke(); }
      }
      x.globalAlpha = 1;
    }
    function board(z, dt) { // what comes next, a moment before it can be seen: a sign at the right edge
      const far = z.from - L.d, q = W - 43 * u, y = gy - 210 * u, r = 29 * u, on = clamp((820 - far) / 120, 0, 1) * clamp((z.from - cam0 - VW + 60) / 60, 0, 1); if (on <= 0) return;
      const s = on * (1 + 0.06 * Math.sin(time * 8)); x.save(); x.translate(q, y); x.scale(s, s);
      x.fillStyle = '#fff'; x.strokeStyle = COL[z.kind]; x.lineWidth = 6 * u; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.stroke(); x.fillStyle = COL[z.kind]; x.beginPath(); x.moveTo(r + 4 * u, -8 * u); x.lineTo(r + 13 * u, 0); x.lineTo(r + 4 * u, 8 * u); x.fill();
      if (z.kind === 'mud') { x.fillStyle = MUD[1]; x.beginPath(); x.ellipse(0, 11 * u, 20 * u, 7 * u, 0, 0, 7); x.fill(); for (const [a, b, c, t] of [[-11, -3, 4, -0.6], [0, -8, 5, 0], [11, -3, 4, 0.6]]) { x.save(); x.translate(a * u, b * u); x.rotate(t); x.beginPath(); x.moveTo(0, -c * 2.2 * u); x.quadraticCurveTo(c * 1.5 * u, c * 0.4 * u, 0, c * u); x.quadraticCurveTo(-c * 1.5 * u, c * 0.4 * u, 0, -c * 2.2 * u); x.fill(); x.restore(); } } else { const w = z.kind === 'tail' ? 1 : -1; x.strokeStyle = COL[z.kind]; x.lineWidth = 6 * u; x.lineCap = x.lineJoin = 'round'; for (const i of [-1, 0, 1]) { const m = i * 12 * u + Math.sin(time * 9) * 2 * u * w; x.beginPath(); x.moveTo(m - w * 5 * u, -11 * u); x.lineTo(m + w * 5 * u, 0); x.lineTo(m - w * 5 * u, 11 * u); x.stroke(); } }
      x.restore();
    }
    // ---- a runner
    function body(r, im, y, c, cam, dt) {
      const lucky = r === L, q = sx(r.d, cam), w = c * u, on = !go && !end; // on the spot, before the start
      r.lean += ((r.dash ? 1 : 0) - r.lean) * Math.min(1, dt * 9);
      const pace = on ? (lucky ? (r.dash ? 330 : 90) : 210) : r.v; r.step += (Math.abs(pace) * dt) / (lucky ? 21 : 26);
      if (q < -130 * u || q > W + 130 * u) return;
      let f = lucky ? Math.floor(r.step) % 8 : Math.floor(r.step) % 6, rot = r.lean * 0.07, up = 0, sy = 1, flip = r.back && r.v < 0 ? -1 : 1, px = q;
      const spent = r.out > 0 || (lucky && end && r.b < 0.2);
      if (!on && Math.abs(r.v) < 16) f = 0;
      if (spent && !end) { sy = 1 - 0.05 + 0.05 * Math.sin(time * 13); rot = 0.05; }
      if (r.kind === 'mud' && !end) up = -7 * u;
      if (lucky && r.belly) { f = FRAMES.slide; rot = r.v > 40 ? Math.sin(time * 30) * 0.03 : 0; }
      if (lucky && end > 0.9 && r.v < 30 && R.first !== 'tali') { f = FRAMES.cheer; up = Math.abs(Math.sin(end * 7)) * 26 * u; }
      if (lucky && T.load) { f = FRAMES.cheer; up = T.load * 66 * u; px = sx(T.d - 6, cam); }
      if (!lucky && end > 1 && r.v < 30 && R.first !== 'lucky') up = Math.abs(Math.sin(end * 8)) * 18 * u;
      if (!lucky && end > 0.6 && scene === 'dizzy') rot = Math.sin(end * 6) * 0.16;
      if (!up || up < 0) shadow(x, px, y - 3 * u, w * 0.25, 0.24);
      x.save(); x.translate(px, y); x.scale(flip, sy); if (rot) x.rotate(rot); x.translate(0, -up);
      if (!runner(x, im, f, 0, 0, w)) { x.font = `${w * 0.6}px system-ui`; x.textAlign = 'center'; x.scale(-1, 1); x.fillText(lucky ? '🐇' : '🐶', 0, 0); }
      // his cheeks fill as the breath goes, and he goes red
      if (lucky) {
        const full = r.out > 0 ? 0.75 + 0.35 * Math.sin(time * 13) : r.dash || r.b < 0.35 ? clamp((0.85 - r.b) * 1.35, 0, 1) : 0; r.cheek += (full - r.cheek) * Math.min(1, dt * 12);
        const p = CHEEK[f], im2 = r.cheek > 0.06 && p && puffed(f); if (im2) { const e = w / 320, cx = (p[0] - 160 - 7 * r.cheek) * e, cy = (p[1] - 292 + 6 * r.cheek) * e, rr = 40 * (1 + 0.42 * r.cheek) * e; x.drawImage(im2, cx - rr, cy - rr, rr * 2, rr * 2); const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rr * 0.9); gr.addColorStop(0, r.out > 0 ? '#FF4A48' : '#FF6B5E'); gr.addColorStop(1, '#FF5A5200'); x.globalAlpha = Math.min(1, r.cheek) * (r.out > 0 ? 0.62 : 0.42); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill(); x.fillStyle = '#ffffff'; x.globalAlpha = 0.3 * Math.min(1, r.cheek); x.beginPath(); x.ellipse(cx - rr * 0.22, cy - rr * 0.42, rr * 0.26, rr * 0.13, -0.5, 0, 7); x.fill(); x.globalAlpha = 1; }
      }
      if (!lucky && scene === 'wrapped' && end > 0.5 && r.d > LEN) { x.lineWidth = 9 * u; x.lineCap = 'round'; for (const [i, yy] of [[0, -0.5], [1, -0.38], [2, -0.26]]) { x.strokeStyle = i % 2 ? '#fff' : '#FF5FA2'; x.beginPath(); x.moveTo(-w * 0.2, yy * w); x.quadraticCurveTo(0, yy * w + 14 * u, w * 0.2, yy * w - 4 * u); x.stroke(); } }
      x.restore();
      if (r.kind === 'mud' && !end) { x.fillStyle = MUD[1]; x.beginPath(); x.ellipse(px, y - 2 * u, w * 0.3, 7 * u, 0, 0, 7); x.fill(); }
      if (!lucky && scene === 'dizzy' && end > 0.7) put('💫', px + Math.sin(end * 5) * 12 * u, y - w * 0.92, 30 * u);
      // the ground flies, the mud splashes, a tired one puffs
      if (dt > 0 && !end) {
        if (r.dash && Math.random() < dt * 26) { if (r.kind === 'mud') for (let i = 0; i < 2; i++) spark({ d: r.d - rnd(10, 50), y: y - 6 * u, vx: r.v * 0.4 - rnd(60, 190), vy: -rnd(120, 280), g: 720, r: rnd(4, 9), c: pick(MUD), l: 0.7, m: 0.4 }); else if (!on) dust(r, 1, y); else spark({ d: r.d - 50, y: y - 5 * u, vx: -rnd(80, 180), vy: -rnd(20, 70), g: 90, r: rnd(3, 7), c: '#fff', l: 0.4, m: 0.4 }); }
        r.puff = (r.puff || 0) - dt; if (spent && r.puff < 0) { r.puff = 0.42; cough(r, y, w / u * 0.36); if (lucky) { g.sfx.sniff(); } spark({ d: r.d - 6, y: y - w * 0.72, vx: r.v - rnd(30, 90), vy: -rnd(60, 120), g: 420, e: '💧', r: 15, l: 0.6, m: 0.6 }); }
      }
    }
    // his breath, over his head: blue; orange where a sprint costs much, and trembling when little is left; red when it is
    // gone. The same ring lies round her finger
    function breath(cam) {
      if (end) return;
      const w = 104 * u, h = 15 * u, q = clamp(sx(L.d, cam) + 8 * u, w / 2 + 8, W - w / 2 - 8), low = L.b < 0.26 || L.out > 0, y = gy - 158 * u + (low ? Math.sin(time * 40) * 1.6 * u : 0), c = L.out > 0 ? '#FF6B5E' : low || (L.dash && dear(L.kind)) ? '#FF8A3C' : '#3FA9F5';
      const bar = (a, b, ww, hh) => { const r = Math.min(hh / 2, ww / 2); x.beginPath(); x.arc(a + r, b + hh / 2, r, Math.PI / 2, Math.PI * 1.5); x.arc(a + ww - r, b + hh / 2, r, -Math.PI / 2, Math.PI / 2); x.closePath(); };
      x.fillStyle = '#ffffff'; bar(q - w / 2 - 3.5 * u, y - 3.5 * u, w + 7 * u, h + 7 * u); x.fill(); x.fillStyle = '#C9D8E8'; bar(q - w / 2, y, w, h); x.fill();
      if (L.b > 0.02) { x.fillStyle = c; bar(q - w / 2, y, Math.max(h * 0.8, w * L.b), h); x.fill(); x.fillStyle = '#ffffff66'; bar(q - w / 2 + 4 * u, y + 2.5 * u, Math.max(3, w * L.b - 8 * u), h * 0.28); x.fill(); }
      put('💨', q - w / 2 - 4 * u, y + h / 2, (27 + (L.dash ? 3 * Math.sin(time * 14) : 0)) * u);
      if (hold && at) { x.lineCap = 'round'; x.strokeStyle = '#ffffff99'; x.lineWidth = 11; x.beginPath(); x.arc(at[0], at[1], 47, 0, 7); x.stroke(); x.strokeStyle = c; x.lineWidth = 7; x.beginPath(); x.arc(at[0], at[1], 47, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.01, L.b)); x.stroke(); }
    }
    function hand() { // the hand: down and it stays down, with rings; or up and away
      const need = go ? coach.need : g.known ? '' : warm > 0 ? 'hold' : warm < 0 ? 'lift' : ''; if (!need || end || (!go && hold)) return;
      const hx = W * 0.66, hy = H * 0.6, s = 74 * u;
      if (need === 'hold') { for (const i of [0, 0.5]) { const p = (time * 0.9 + i) % 1; x.globalAlpha = 1 - p; x.strokeStyle = '#3FA9F5'; x.lineWidth = 6 * u; x.beginPath(); x.arc(hx - 13 * u, hy - 26 * u, (18 + p * 34) * u, 0, 7); x.stroke(); } x.globalAlpha = 0.9; x.fillStyle = '#ffffff'; x.beginPath(); x.arc(hx - 13 * u, hy - 26 * u, 19 * u, 0, 7); x.fill(); x.globalAlpha = 1; put('👆', hx, hy, s * 0.88); } else {
        const p = go ? (time * 1.6) % 1 : clamp(((time - 0.7) % 2.6 - 1.35) / 0.3, 0, 1), up = p * 30 * u; x.strokeStyle = '#ffffff'; x.globalAlpha = 0.8; x.lineWidth = 4 * u; x.setLineDash([7 * u, 7 * u]); x.beginPath(); x.arc(hx - 13 * u, hy - 26 * u, 22 * u, 0, 7); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; put('👆', hx + 5 * u, hy - up, s);
      }
    }
    let cam0 = 0;
    function picture(dt) {
      // the two of them are kept in the picture: he goes to the back of it when he leads, to the front when he is behind
      const gap = L.d - T.d, want = VW * (end ? 0.4 : clamp(0.33 + gap / 1000, 0.25, 0.54)); lx += (want - lx) * Math.min(1, dt * 1.6);
      const last = LEN + 60 - VW * 0.5, to = scene === 'ride' ? Math.min(last, T.d - VW * 0.5) : last, cam = cam0 = end ? cam0 + (to - cam0) * Math.min(1, dt * (scene === 'ride' ? 7 : 3)) : L.d - lx, off = (cam + 1000) * u;
      x.clearRect(0, 0, W, H);
      band(x, S, 'far', W, H, off, 0.1); band(x, S, 'ground', W, H, off, 0.32); path(x, S, W, H, u, gy, off);
      for (const z of zones) { const a = sx(z.from, cam), b = sx(z.to, cam); if (b < -100 || a > W + 100) continue; if (z.kind === 'mud') mud(a, b); else arrows(a, b, z.kind === 'tail' ? 1 : -1); }
      // the line to start from, and the two poles of the finish with a ribbon
      { const q = sx(-34, cam); if (q > -20 && q < W) { x.fillStyle = '#ffffffd9'; x.beginPath(); x.moveTo(q + 14 * u, gy - back - 4 * u); x.lineTo(q + 26 * u, gy - back - 4 * u); x.lineTo(q + 6 * u, gy + 12 * u); x.lineTo(q - 8 * u, gy + 12 * u); x.fill(); } }
      const fin = sx(LEN, cam), pole = (dx, y, w) => { if (flag.complete && flag.naturalWidth) { const h = w * flag.naturalHeight / flag.naturalWidth; x.drawImage(flag, fin + dx - w * 0.16, y - h + 6 * u, w, h); } else { x.fillStyle = '#fff'; x.fillRect(fin + dx - 3 * u, y - 210 * u, 6 * u, 210 * u); put('🏁', fin + dx + 30 * u, y - 190 * u, 60 * u); } };
      if (fin > -200 * u && fin < W + 200 * u) { x.fillStyle = '#fff'; for (let i = 0; i < 5; i++) for (const j of [0, 1]) { x.fillStyle = (i + j) % 2 ? '#33283C' : '#fff'; x.fillRect(fin + (j - 1) * 9 * u + (4 - i) * 3 * u, gy - back + (i * 11 - 3) * u, 9 * u, 11 * u); } pole(16 * u, gy - back - 3 * u, 128 * u); }
      for (const z of zones) if (z.kind !== 'mud') sock(sx(z.from, cam), z.kind === 'tail' ? 1 : -1, gy - back - 6 * u);
      streaks(cam, dt);
      body(T, dogs, gy - back, 124, cam, dt);
      if (fin > -200 * u && fin < W + 200 * u && scene !== 'wrapped' || (scene === 'wrapped' && ribbon < 0.3)) { // the ribbon tears when the first one runs into it
        const y0 = gy - back - 62 * u, y1 = gy - 66 * u, k = ribbon; x.lineWidth = 9 * u; x.lineCap = 'round'; x.strokeStyle = '#FF5FA2';
        if (!k) { x.beginPath(); x.moveTo(fin + 16 * u, y0); x.quadraticCurveTo(fin + 4 * u, (y0 + y1) / 2 + 8 * u, fin - 6 * u, y1); x.stroke(); } else if (k < 1) { x.globalAlpha = 1 - k; x.beginPath(); x.moveTo(fin + 16 * u, y0); x.quadraticCurveTo(fin + (40 + k * 60) * u, y0 + 10 * u, fin + (30 + k * 80) * u, y0 + (20 + k * 50) * u); x.stroke(); x.beginPath(); x.moveTo(fin - 6 * u, y1); x.quadraticCurveTo(fin + (30 + k * 60) * u, y1 + 6 * u, fin + (22 + k * 90) * u, y1 + (22 + k * 60) * u); x.stroke(); x.globalAlpha = 1; }
      }
      if (T.load) { body(L, sheet, gy - back, 128, cam, dt); } else body(L, sheet, gy + 4 * u, 160, cam, dt);
      if (snail?.d) { const q = sx(snail.d, cam), hop = Math.abs(Math.sin(snail.t * 9)) * 3 * u; x.save(); x.translate(q, gy - 12 * u - hop); x.scale(-1, 1); put('🐌', 0, 0, 44 * u); x.restore(); if (snail.d > LEN) put('🏅', q + 4 * u, gy - 52 * u - hop, 30 * u); }
      if (scene === 'belly' && end > 1.1 && L.v < 40) put('💫', sx(L.d, cam) + 40 * u + Math.sin(end * 5) * 12 * u, gy - 92 * u, 32 * u);
      pole(-24 * u, gy + 12 * u, 150 * u);
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.l -= dt; if (p.l <= 0) { parts.splice(i, 1); continue; } p.d += p.vx * dt; p.y += p.vy * u * dt; p.vy += p.g * dt; const al = clamp(p.l / p.m, 0, 1), q = sx(p.d, cam); if (p.e) put(p.e, q, p.y, Math.round(p.r / 3) * 3 * u, 0, al); else { x.globalAlpha = al * 0.9; x.fillStyle = p.c; x.beginPath(); x.arc(q, p.y, p.r * u, 0, 7); x.fill(); x.globalAlpha = 1; } }
      if (L.dash && !end && go) { x.strokeStyle = '#ffffff'; x.lineCap = 'round'; const q = sx(L.d, cam); for (let i = 0; i < 4; i++) { const p = (time * 3.2 + i * 0.27) % 1; x.globalAlpha = (1 - p) * 0.8 * L.lean; x.lineWidth = 4 * u; x.beginPath(); x.moveTo(q - (74 + p * 70) * u, gy - (26 + i * 24) * u); x.lineTo(q - (112 + p * 90) * u, gy - (26 + i * 24) * u); x.stroke(); } x.globalAlpha = 1; }
      // out of the picture: his head at the edge says where he is
      const tq = sx(T.d, cam); if (go && !end && (tq < -46 * u || tq > W + 46 * u)) { const r = tq > W, q = r ? W - 34 * u : 34 * u, y = gy - back - 52 * u, d = r ? 1 : -1; x.fillStyle = '#ffffffeb'; x.beginPath(); x.arc(q, y, 25 * u, 0, 7); x.fill(); x.beginPath(); x.moveTo(q + d * 22 * u, y - 10 * u); x.lineTo(q + d * 33 * u, y); x.lineTo(q + d * 22 * u, y + 10 * u); x.fill(); put('🐶', q, y, 36 * u); }
      const z = go && !end && nextZone(R, L.d); if (z) board(z, dt);
      breath(cam); hand();
      if (still > 0) { const m = 16 * u; x.fillStyle = '#fff'; x.fillRect(0, 0, W, 0); x.strokeStyle = '#fff'; x.lineWidth = m; x.strokeRect(m / 2 + 10, gy - 330 * u, W - m - 20, 400 * u); x.fillStyle = '#fff'; x.fillRect(10, gy + 52 * u, W - 20, 44 * u); put('🏅', W / 2 - 26 * u, gy + 72 * u, 38 * u); put('🏅', W / 2 + 26 * u, gy + 72 * u, 38 * u); }
      if (flash > 0) { x.globalAlpha = flash; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
      box.style.setProperty('--l', clamp(L.d / LEN, 0, 1)); box.style.setProperty('--t', clamp(T.d / LEN, 0, 1));
    }
  },
};
