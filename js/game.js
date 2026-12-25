// Mini-games. Shared shell: start screen with Back, ✕ during play, result screen.
// Each game is run(ctx) → { stop(): score, cleanup() }. You can't lose, only score less.
// The usual four are played on ordinary days; while a holiday is on, its three games (holigames.js) take their place.
// The games with a target (all but Chat with Lucky) have a difficulty to choose (easy, normal, hard), count points and
// end with ctx.finish(points): stars, the best score at that difficulty, a record; the game's 0-30 score (for hearts)
// is the points against the game's target.

import { PHRASES, DIALOGS, T } from './i18n.js';
import { speak } from './sound.js';
import { LEVEL_IDS, shooter, catcher, whacker, fireworks, runner, core, hud as pointsHud, multOf, peek, clamp } from './arcade.js';
import { cardDemo } from './howto.js';
import { HOLIDAY_GAMES } from './holigames.js';
import { bake, paint, watchAway } from './gamekit.js';
import { hop } from './hop.js';
import { dig } from './dig.js';
import { run } from './run.js';

const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

// The usual games have the three difficulties too: Carrot Rain lasts longer and falls faster, Memory has more pairs,
// Copy Lucky's tunes grow longer (targets: as for the holiday games of the same kind)
const MEMORY_THEME = { faces: ['🐰', '🥕', '🌸', '🥷', '🐶', '🍓', '🦋', '⭐', '🍀', '🌈'], back: '🐾' };
export const GAMES = [
  { id: 'catch', emoji: '🥕', open: true, energy: 12, great: 24, target: { easy: 900, normal: 1500, hard: 2000 }, run: (ctx) => runCatch(ctx) },
  { id: 'hop', emoji: '🌙', open: true, energy: 10, great: 24, target: { easy: 1800, normal: 2700, hard: 3400 }, run: hop },
  { id: 'dig', emoji: '🥕', icon: 'dig', open: true, energy: 8, great: 24, target: { easy: 340, normal: 340, hard: 330 }, run: dig },
  { id: 'run', emoji: '🐇', open: true, energy: 12, great: 24, target: { easy: 3300, normal: 4300, hard: 5900 }, run },
  { id: 'memory', emoji: '🧠', energy: 6, great: 24, target: { easy: 550, normal: 800, hard: 1100 }, run: (ctx) => runMemory(ctx, MEMORY_THEME) },
  { id: 'simon', emoji: '🎵', energy: 6, great: 24, target: { easy: 360, normal: 550, hard: 800 }, run: (ctx) => runSimon(ctx, {}) },
  { id: 'talk', emoji: '🗣️', energy: 5, great: 12, run: runTalk },
];

// the holiday games run their kind with the holiday's theme at the chosen difficulty
for (const list of Object.values(HOLIDAY_GAMES)) {
  for (const gm of list) {
    gm.great = 24;
    gm.holiday = true;
    gm.run = (ctx) => (gm.kind === 'memory' ? runMemory(ctx, gm.theme) : gm.kind === 'simon' ? runSimon(ctx, gm.theme) : gm.kind(ctx, gm.theme, ctx.level));
  }
}
export { HOLIDAY_GAMES };

const LEVEL_ICON = { easy: '🐢', normal: '🐇', hard: '🚀' };
// stars from the points: three at the target, two from 55% of it, one for any points at all
export const starsOf = (points, target) => (points >= target ? 3 : points >= target * 0.55 ? 2 : points > 0 ? 1 : 0);
// how many points the next star is away (0: all three are there, or none yet)
const toNext = (points, target) => { const s = starsOf(points, target); return s === 3 || !s ? 0 : Math.ceil(s === 2 ? target : target * 0.55) - points; };
const scoreOf = (points, target) => Math.round(30 * Math.min(1, points / target));

// level: the difficulty chosen last time; bestOf(level): the best points there; onLevel(level): remember the choice;
// onRecord(level, points): true when it's a new best. onStart(): the game has begun (it counts from here);
// onScore(score): the game is over, keep what it earned (right away, before the end card is closed);
// onEnd(score): the end card is closed (or the game was left)
// which little moving picture a game's card shows (js/howto.js); the brain games have a full demo instead
const demoKind = (g) => (g.kind === shooter ? 'shoot' : g.kind === catcher || g.id === 'catch' ? 'catch' : g.kind === whacker ? 'whack' : g.kind === fireworks ? 'fire'
  : g.id === 'run' ? 'bigrun' : g.kind === runner ? 'run' : g.kind === 'memory' || g.id === 'memory' ? 'pairs' : g.kind === 'simon' || g.id === 'simon' ? 'copy' : g.id === 'talk' ? 'talk' : g.id === 'hop' ? 'hop' : g.id === 'dig' ? 'dig' : null);

// gamesLeft(): how many more games she may start now (null: as many as she likes); with any left the end card has an
// "Again!" button, which starts a new one just as Start does (onStart counts it)
// speak(pair): Lucky says a [ru, en] line (in the main language); howSeen(id) / howDone(id): the "How to play" demo was seen
export function openGame(host, game, opts) {
  const { tr, sfx, lang, translate = true, svgOk, svgHappy, svgSad, world = '', key = '', worlds = [], skyOf, nameOf, at = () => 0, keepAt, bestOf = () => 0, whyNot, onLevel, onRecord, onStart, onScore, onCancel, onEnd, onPlay, gamesLeft, speak: sayLine, howSeen, howDone, auto } = opts;
  let level = opts.level || 'normal';
  const levels = !!game.target;
  const hint = 'g_' + game.id + '_hint', hintSub = translate ? T(lang === 'ru' ? 'en' : 'ru', hint) : '';
  host.innerHTML = `<div class="game g-${game.id}${game.holiday ? ' g-holiday' : ''}${game.open ? ' g-open' : ''}">
    <div class="game-world" aria-hidden="true">${world}</div>
    <div class="game-stage"></div>
    <div class="game-hud"><button class="g-exit" aria-label="close">✕</button><span class="g-info" hidden></span></div>
    <div class="game-card"><div class="gc-lucky">${svgHappy}</div><div class="gc-in"><div class="game-emoji">${game.emoji}</div><h2>${tr('g_' + game.id)}</h2>${cardDemo(demoKind(game), game.theme || (game.id === 'memory' ? MEMORY_THEME : {}), `<i class="gd-lucky">${svgOk}</i>`)}<button class="g-rules"><span class="spk">🔊</span>${tr(hint)}${hintSub ? `<small class="g-sub">${hintSub}</small>` : ''}</button>
      ${levels ? `<div class="g-levels">${LEVEL_IDS.map((l) => `<button class="g-level${l === level ? ' on' : ''}" data-l="${l}"><b>${LEVEL_ICON[l]}</b>${tr('lvl_' + l)}</button>`).join('')}</div><p class="g-best"></p>` : ''}
      <div class="row"><button class="btn big pink g-start">${tr('start')}</button></div>
      ${game.how ? `<div class="row"><button class="btn purple g-how">👀 ${tr('howToPlay')}</button></div>` : ''}
      <div class="row"><button class="btn ghost g-cancel">${tr('back')}</button></div>
    </div></div>
  </div>`;
  const stage = host.querySelector('.game-stage');
  const card = host.querySelector('.game-card');
  const info = host.querySelector('.g-info');
  let inst = null, ended = false, final = 0;
  // the end card: what came out of it, then "Again!" (when there is a game left) and "Done". The buttons wake up after a
  // moment, so a tap meant for the game doesn't close the card unseen
  const endCard = (face, html) => {
    const n = gamesLeft ? gamesLeft() : 0, more = n === null || n > 0;
    card.classList.add('over');
    card.innerHTML = `<div class="gc-lucky">${face}</div><div class="gc-in">${html}
        ${more ? `<div class="row"><button class="btn big pink g-again">🔁 ${tr('gAgain')}${n ? `<small>${tr('gamesLeft', { n })}</small>` : ''}</button></div>` : ''}
        ${more || !whyNot?.() ? '' : `<p class="g-more">${whyNot()}</p>`}
        <div class="row"><button class="btn ${more ? 'ghost' : 'big pink'} g-done">${tr('done')}</button></div></div>`;
    card.hidden = false;
    const btns = card.querySelectorAll('.btn');
    btns.forEach((b) => { b.disabled = true; });
    setTimeout(() => btns.forEach((b) => { b.disabled = false; }), 700);
    card.querySelector('.g-done').onclick = () => onEnd(final);
    if (more) card.querySelector('.g-again').onclick = () => { sfx.tap(); openGame(host, game, { ...opts, level, auto: true }); };
  };
  // the best points at this difficulty; three stars here already: the next difficulty is suggested
  const showBest = () => {
    const el = card.querySelector('.g-best'), b = bestOf(level), next = LEVEL_IDS[LEVEL_IDS.indexOf(level) + 1];
    if (!el) return;
    const up = next && b >= game.target[level];
    el.innerHTML = (b ? `🏆 ${tr('gBest', { n: b })}` : '') + (up ? `<br><span class="g-next">⭐⭐⭐ ${tr('gTryNext', { x: tr('lvl_' + next) })}</span>` : '');
    card.querySelectorAll('.g-level').forEach((x) => x.classList.toggle('suggest', !!up && x.dataset.l === next));
  };
  showBest();
  card.querySelectorAll('.g-level').forEach((b) => {
    b.onclick = () => { sfx.tap(); level = b.dataset.l; card.querySelectorAll('.g-level').forEach((x) => x.classList.toggle('on', x === b)); onLevel?.(level); showBest(); };
  });

  // the rules, read out by Lucky
  card.querySelector('.g-rules').onclick = () => { sfx.tap(); sayLine?.([T('ru', hint), T('en', hint)]); };
  const ctx = {
    stage, sfx, lang, tr, svgOk, svgHappy, svgSad, translate, key, worlds, skyOf, nameOf,
    // how far she is in a game that goes on from board to board, at this difficulty
    get at() { return at(level); }, keepAt: (n) => keepAt?.(level, n),
    // the translation of a UI string, for the small line under it (none when translating is off)
    trSub: translate ? (key, vars) => T(lang === 'ru' ? 'en' : 'ru', key, vars) : null,
    speak: sayLine,
    demo: false,
    howDone: () => howDone?.(game.id),
    onPlay: () => onPlay?.(), // her own play begins (after a demo)
    get level() { return level; },
    info: (html) => { info.hidden = false; info.innerHTML = html; },
    // the last move is made, the card comes a moment later: leaving in between keeps the record too
    finishSoon: (points, ms) => { ctx.won = points; return setTimeout(() => ctx.finish(points), ms); },
    // the holiday games end with their points
    finish: (points) => {
      if (ended) return;
      ended = true;
      const target = game.target[level];
      final = scoreOf(points, target);
      inst?.cleanup();
      onScore?.(final);
      const stars = starsOf(points, target), record = onRecord?.(level, points);
      if (stars) sfx.levelup(); else sfx.happy();
      const best = bestOf(level), more = toNext(points, target);
      endCard(stars > 1 ? svgHappy : svgOk, `<div class="g-stars">${[1, 2, 3].map((i) => `<i class="${i <= stars ? 'on' : ''}">⭐</i>`).join('')}</div>
        <h2>${stars ? tr('gPoints', { n: points }) : tr('gNone')}</h2>
        ${record ? `<p class="g-record">🏆 ${tr('gNewBest')}</p>` : best ? `<p class="g-best">🏆 ${tr('gBest', { n: best })}</p>` : ''}
        ${more ? `<p class="g-more">${tr('gMore', { n: more, s: '⭐'.repeat(stars + 1) })}</p>` : ''}`);
    },
    end: (score, msg) => {
      if (ended) return;
      ended = true;
      final = score;
      inst?.cleanup();
      onScore?.(final);
      sfx.happy();
      endCard(svgHappy, `<div class="game-emoji">🎉</div><h2>${msg}</h2>`);
    },
  };

  // a game with a demo shows it the first time (and whenever "How to play" is tapped), then the game goes on
  const start = (how) => { if (inst) return; card.hidden = true; sfx.happy(); ctx.demo = !!game.how && (how || !howSeen?.(game.id)); onStart?.(); inst = game.run(ctx); };
  card.querySelector('.g-start').onclick = () => start(false);
  const howBtn = card.querySelector('.g-how');
  if (howBtn) howBtn.onclick = () => start(true);
  card.querySelector('.g-cancel').onclick = () => { sfx.tap(); onCancel(); };
  host.querySelector('.g-exit').onclick = () => {
    sfx.tap();
    if (!inst) return onCancel();          // not started yet: the attempt is not used up
    if (inst.inDemo?.()) { ended = true; inst.cleanup(); return onCancel(); } // only Lucky's demo was watched: nothing to keep
    if (ended) return onEnd(final);
    ended = true;
    if (ctx.won !== undefined) onRecord?.(level, ctx.won);
    const got = inst.stop();               // left mid-game: the score so far counts
    final = levels ? scoreOf(got, game.target[level]) : got;
    onScore?.(final);
    onEnd(final);
  };
  if (auto) start(false);
}

// ---------- Carrot Rain ----------

// Pizza is not for bunnies: catching it takes a point away
const DROPS = [{ e: '🥕', pts: 1, w: 55 }, { e: '🍓', pts: 2, w: 20 }, { e: '💗', pts: 1, w: 15 }, { e: '🌟', pts: 3, w: 10 }, { e: '🍕', pts: -1, w: 16 }];
const DROPS_W = DROPS.reduce((s, i) => s + i.w, 0);
// how long it rains and how fast things fall at each difficulty
const CATCH_LEVEL = { easy: { secs: 30, speed: 1 }, normal: { secs: 45, speed: 1.15 }, hard: { secs: 60, speed: 1.3 } };

function randomDrop() {
  let r = Math.random() * DROPS_W;
  for (const it of DROPS) { if ((r -= it.w) < 0) return it; }
  return DROPS[0];
}

// points: ten for a carrot, twenty for a strawberry, thirty for a star, and more for things caught one after another;
// pizza takes ten away
const GOLD = { e: '🌟', pts: 3 };
function runCatch(ctx) {
  const { sfx } = ctx;
  const { secs: CATCH_SECONDS, speed } = CATCH_LEVEL[ctx.level] || CATCH_LEVEL.easy;
  const game = {}, A = core(ctx, game);
  const img = { ok: bake(ctx.svgOk), happy: bake(ctx.svgHappy), yuck: bake(ctx.svgSad) };
  let lx = 0, vx = 0, target = 0, items = [], points = 0, combo = 0, spawnIn = 0, happyFor = 0, yuckFor = 0, squash = 0, hop = 0, lastTick = 0, ended = false;
  // once in the game it rains gold for a moment (the rest of the rain is a little thinner for it)
  const goldAt = CATCH_SECONDS * (0.4 + Math.random() * 0.25);
  let gold = 0, goldIn = 0, goldX = 0.5;
  const lw = () => Math.min(A.W * 0.36, 160);
  game.resize = () => { if (!lx) lx = target = A.W / 2; };
  game.down = game.move = (x) => { target = x; };
  peek(() => ({ kind: 'rain', A, items, points, x: lx, top: A.H * 0.945 - lw() * 1.02 }));

  game.frame = (dt) => {
    const { g, W, H } = A, left = CATCH_SECONDS - A.t;
    spawnIn -= dt;
    const ground = H * 0.945, w = lw(), top = ground - w * 1.02;
    const drop = (it, x, fast = 1) => items.push({ ...it, x, y: -40, vy: H * (0.26 + Math.random() * 0.1 + Math.min(A.t, 30) * 0.004) * speed * fast, size: 40 + Math.random() * 10, rot: Math.random() * 6 });
    if (!gold && A.t >= goldAt) { gold = 6; goldIn = 0; A.float(W / 2, H * 0.34, ctx.tr('gGold'), '#FFE27A', 34); sfx.sparkle(); }
    // each golden one somewhere else than the last, but not too far to run
    if (gold > 0 && (goldIn -= dt) <= 0) { goldIn = 0.42; gold--; const far = 0.16 + Math.random() * 0.22, side = Math.random() < 0.5 ? -1 : 1; goldX += goldX + side * far < 0.12 || goldX + side * far > 0.88 ? -side * far : side * far; drop(GOLD, W * goldX, 0.85); if (!gold) gold = -1; }
    if (spawnIn <= 0) { drop(randomDrop(), 24 + Math.random() * (W - 48)); spawnIn = (0.47 + Math.random() * 0.42) / speed; }
    // Lucky runs after the finger: hops, leans into it
    const goal = clamp(target, w * 0.5, W - w * 0.5), before = lx;
    lx += (goal - lx) * Math.min(1, dt * 12);
    vx += ((lx - before) / Math.max(dt, 0.001) - vx) * Math.min(1, dt * 14);
    const pace = Math.min(1, Math.abs(vx) / 260);
    hop += dt * 13;
    const up = Math.abs(Math.sin(hop)) * 16 * pace;
    squash += (0 - squash) * Math.min(1, dt * 9);

    g.clearRect(0, 0, W, H);
    // where each one will land
    for (const it of items) if (!it.down && !it.done && it.y > H * 0.25) { const k = (it.y - H * 0.25) / (ground - H * 0.25); g.fillStyle = `rgba(30, 50, 20, ${0.2 * k})`; g.beginPath(); g.ellipse(it.x, ground + 2, 8 + 13 * k, 2.5 + 3 * k, 0, 0, 7); g.fill(); }
    g.fillStyle = `rgba(30, 45, 20, ${0.3 - up * 0.008})`;
    g.beginPath(); g.ellipse(lx, ground + 3, w * 0.4 - up * 0.6, w * 0.075, 0, 0, 7); g.fill();

    for (const it of items) {
      if (it.down) { // missed: it bounces on the grass and is gone
        it.vy += 900 * dt; it.y += it.vy * dt; it.life -= dt;
        if (it.y > ground - 14) { it.y = ground - 14; it.vy *= -0.45; }
      } else { it.y += it.vy * dt; it.rot += dt; }
      if (!it.down && !it.done && it.y > top + w * 0.12 && it.y < top + w * 0.7 && Math.abs(it.x - lx) < w * 0.45) {
        it.done = true; squash = 1;
        if (it.pts < 0) {
          points = Math.max(0, points - 10); combo = 0;
          yuckFor = 0.6; happyFor = 0;
          A.float(it.x, top, '−10', '#FF9C9C', 28);
          sfx.bonk();
        } else {
          combo++;
          const m = multOf(combo), got = it.pts * 10 * m;
          points += got; happyFor = 0.4;
          A.float(it.x, top - 6, `+${got}`, it.pts > 2 || m > 1 ? '#FFE27A' : '#FFFFFF', it.pts > 2 ? 32 : 26);
          A.burst(it.x, top + w * 0.2, it.pts > 2 ? ['#FFE27A', '#FFC93C', '#FFFFFF'] : it.e === '🍓' ? ['#FF6B7D', '#FFB3C1', '#FFFFFF'] : ['#FFA94D', '#FFD8A8', '#8CE07A'], it.pts > 2 ? 16 : 9, { size: 15, life: 0.6, gravity: 420 });
          if (m > multOf(combo - 1)) { A.float(W / 2, H * 0.4, `×${m}!`, '#FFE27A', 42); sfx.chime(); } else if (it.pts > 2) sfx.sparkle(); else sfx.catch();
        }
      }
      if (it.done) continue;
      if (!it.down && it.y > ground - 10) { it.down = true; it.vy = -Math.min(330, it.vy * 0.5); it.life = 0.8; if (it.pts > 0) combo = 0; }
      if (it.pts > 2 && !it.down) { const s = it.size * 1.05, q = g.createRadialGradient(it.x, it.y, 4, it.x, it.y, s); q.addColorStop(0, 'rgba(255, 236, 150, .85)'); q.addColorStop(1, 'rgba(255, 236, 150, 0)'); g.fillStyle = q; g.beginPath(); g.arc(it.x, it.y, s, 0, 7); g.fill(); }
      A.emoji(it.e, it.x, it.y, Math.round(it.size / 2) * 2, { rot: Math.sin(it.rot) * 0.35, alpha: it.down ? clamp(it.life * 2, 0, 1) : 1 });
    }
    items = items.filter((i) => !i.done && (!i.down || i.life > 0));

    happyFor -= dt; yuckFor -= dt;
    const pose = yuckFor > 0 ? img.yuck : happyFor > 0 ? img.happy : img.ok;
    const shake = yuckFor > 0 ? Math.sin(A.t * 60) * 6 : 0; // yuck, pizza!
    if (pose.complete) {
      const q = squash * 0.12 - up * 0.004;
      g.save();
      g.translate(lx + shake, ground + 4 - up);
      g.rotate(clamp(vx / 2600, -0.16, 0.16));
      g.scale(1 + q, 1 - q);
      paint(g, pose, -w / 2, -w * 1.05, w, w * 1.05);
      g.restore();
    }
    pointsHud(ctx, points, multOf(combo), Math.max(0, left), {});
    if (left < 6 && Math.floor(left) !== lastTick) { lastTick = Math.floor(left); sfx.tick(); }
    if (left <= 0 && !ended) { ended = true; ctx.finish(points); }
  };
  A.start();
  return { cleanup: A.cleanup, stop: () => { A.cleanup(); return points; } };
}

// ---------- Ninja Memory ----------

function runMemory(ctx, theme) {
  const { stage, sfx } = ctx;
  const pairs = { easy: 6, normal: 8, hard: 10 }[ctx.level] || 8;
  const set = shuffle(theme.faces).slice(0, pairs);
  const cards = shuffle([...set, ...set]);
  let open = [], moves = 0, found = 0, lock = false, points = 0, streak = 0;
  const t0 = performance.now();
  const timers = [];
  // the time bonus counts only the time the cards are on the screen (not in the background, not turned sideways)
  let away = 0, awaySince = 0;
  const watch = watchAway((off) => { if (off) awaySince = performance.now(); else away += performance.now() - awaySince; });
  stage.innerHTML = `<div class="mem mem-${pairs}">${cards.map((e, i) => `<button class="mem-card" data-i="${i}"><span class="mc-back">${theme.back}</span><span class="mc-face">${e}</span></button>`).join('')}</div>`;
  const hud = () => ctx.info(`⭐ ${points} &nbsp;${ctx.tr('memMoves', { n: moves })}`);
  hud();
  stage.querySelectorAll('.mem-card').forEach((b) => {
    b.onclick = () => {
      if (lock || b.classList.contains('flip')) return;
      b.classList.add('flip');
      sfx.tap();
      open.push(b);
      if (open.length < 2) return;
      moves++;
      hud();
      const [a, c] = open;
      open = [];
      if (cards[a.dataset.i] === cards[c.dataset.i]) {
        a.classList.add('match');
        c.classList.add('match');
        sfx.catch();
        // pairs found one after another are worth more
        streak++;
        points += 40 * Math.min(streak, 5);
        hud();
        if (++found === set.length) {
          const secs = (performance.now() - t0 - away) / 1000;
          points += Math.max(0, pairs * 30 - (moves - pairs) * 10) + Math.max(0, Math.round(pairs * 25 - secs * 2));
          hud(); // the bonus shows in the pill too, so it matches the end card
          timers.push(ctx.finishSoon(points, 700));
        }
      } else {
        streak = 0;
        lock = true;
        timers.push(setTimeout(() => { a.classList.remove('flip'); c.classList.remove('flip'); lock = false; }, 850));
      }
    };
  });
  const cleanup = () => { timers.forEach(clearTimeout); watch.stop(); };
  return { cleanup, stop: () => { cleanup(); return points; } };
}

// ---------- Copy Lucky ----------
// Three hearts: a mistake takes one and he plays the same tune again; the game ends with the last one (or the whole song)
const SIMON_OOPS = ['Почти!', 'Almost!']; // (one of the brain games' lines too, so it has a voice)

function runSimon(ctx, theme) {
  const { stage, sfx } = ctx;
  const pads = theme.pads || [
    { e: '🌸', c: '#FF7AB8', f: 523 }, { e: '🦋', c: '#9B7BFF', f: 659 },
    { e: '⭐', c: '#FFD23F', f: 784 }, { e: '🍀', c: '#4CD37B', f: 988 },
  ];
  // a theme with a song can set how much of it each level plays (the whole song on Hard)
  const MAX = (theme.max || { easy: 10, normal: 16, hard: 24 })[ctx.level] || 16;
  const pace = { easy: 1.1, normal: 1, hard: 0.8 }[ctx.level] || 1;
  let points = 0;
  stage.innerHTML = `<div class="simon">
    <div class="simon-lucky">${ctx.svgOk}</div>
    <div class="simon-msg"></div>
    <div class="simon-grid${pads.length > 4 ? ' many' : ''}">${pads.map((p, i) => `<button class="pad" data-i="${i}" style="--c:${p.c}">${p.e}</button>`).join('')}</div>
  </div>`;
  const btns = [...stage.querySelectorAll('.pad')];
  const msg = stage.querySelector('.simon-msg');
  let seq = [], pos = 0, accepting = false, best = 0, lives = 3, tune = [], waits = false;
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const hud = () => ctx.info(`⭐ ${points} &nbsp;🎵 ${best} &nbsp;<span class="g-lives">${'❤️'.repeat(lives)}${'🤍'.repeat(3 - lives)}</span>`);
  hud();

  // a pad lights up for its note. Each pad has one timer and lights again from the start, and while Lucky plays
  // the flash is shorter than the gap: seven E's in a row are seven flashes, not one long glow
  const off = [];
  function flash(i, ms = 380) {
    const b = btns[i];
    clearTimeout(off[i]);
    b.classList.remove('lit');
    void b.offsetWidth;
    b.classList.add('lit');
    sfx.note(pads[i].f);
    off[i] = setTimeout(() => b.classList.remove('lit'), ms);
    timers.push(off[i]);
  }

  function nextRound() {
    seq.push(theme.melody ? theme.melody[seq.length % theme.melody.length] : Math.floor(Math.random() * pads.length));
    playTune();
  }
  // he plays it; covered in the middle (another app, the phone sideways), he plays it again from the start
  function playTune() {
    tune.forEach(clearTimeout);
    pos = 0;
    accepting = false;
    waits = watch.away;
    if (waits) return;
    msg.textContent = ctx.tr('simonWatch');
    const gap = Math.max(300, (700 - seq.length * 25) * pace), at = (fn, ms) => setTimeout(fn, ms);
    tune = seq.map((i, k) => at(() => flash(i, Math.min(380, gap - 120)), 500 + k * gap));
    tune.push(at(() => { tune = []; accepting = true; msg.textContent = ctx.tr('simonYour'); }, 500 + seq.length * gap));
  }
  const watch = watchAway((away) => { if (away && tune.length) { tune.forEach(clearTimeout); tune = []; waits = true; } else if (!away && waits) playTune(); });

  btns.forEach((b) => {
    b.onclick = () => {
      if (!accepting) return;
      const i = Number(b.dataset.i);
      flash(i);
      if (i !== seq[pos]) {
        accepting = false;
        lives--;
        hud();
        sfx.bonk();
        if (!lives) { ctx.won = points; later(() => ctx.finish(points), 700); return; }
        const right = btns[seq[pos]];
        b.classList.add('wrong');
        msg.textContent = ctx.tr('simonAgain');
        ctx.speak?.(SIMON_OOPS);
        later(() => { b.classList.remove('wrong'); right.classList.add('right'); }, 450); // this was the one
        later(() => { right.classList.remove('right'); playTune(); }, 1500);
        return;
      }
      if (++pos < seq.length) return;
      accepting = false;
      best = seq.length;
      points += best * 10;
      hud();
      if (best >= MAX) { ctx.won = points + 200; later(() => ctx.finish(points + 200), 600); }
      else { msg.textContent = '⭐'; later(nextRound, 800); }
    };
  });
  later(nextRound, 400);
  const cleanup = () => { timers.forEach(clearTimeout); tune.forEach(clearTimeout); watch.stop(); };
  return { cleanup, stop: () => { cleanup(); return points; } };
}

// ---------- Chat with Lucky ----------
// Lucky asks a question out loud, the child picks one of three answers.

function runTalk(ctx) {
  const { stage, sfx, tr } = ctx;
  // Questions are always in English, the hint is in Russian
  const target = 1;
  const hintIdx = 0;
  const tLang = 'en';
  const ROUNDS = 5;
  const byEn = (en) => PHRASES.find((p) => p[1] === en);
  const all = DIALOGS.map(([q, a, topic]) => ({ q: byEn(q), a: byEn(a), topic })).filter((d) => d.q && d.a);
  const rounds = shuffle(all).slice(0, ROUNDS);
  let r = 0, score = 0, right = 0;
  const timers = [];

  function round() {
    const d = rounds[r];
    let tries = 0;
    const wrong = shuffle(all.filter((x) => x.topic !== d.topic)).slice(0, 2).map((x) => x.a);
    const opts = shuffle([d.a, ...wrong]);
    ctx.info(tr('talkRound', { n: r + 1, m: ROUNDS }));
    stage.innerHTML = `<div class="talk">
      <div class="talk-lucky">${ctx.svgOk}</div>
      <button class="talk-q"><span>${d.q[target]}</span> <span class="spk">🔊</span></button>
      <button class="talk-hint">${tr('talkHint')}</button><div class="talk-tr" hidden>${d.q[hintIdx]}</div>
      <div class="talk-opts">${opts.map((o, i) => `<button class="talk-opt" data-i="${i}">${o[target]}</button>`).join('')}</div>
    </div>`;
    const face = stage.querySelector('.talk-lucky');
    stage.querySelector('.talk-q').onclick = () => speak(d.q[target], tLang);
    stage.querySelector('.talk-hint').onclick = (e) => { sfx.tap(); e.currentTarget.hidden = true; stage.querySelector('.talk-tr').hidden = false; };
    timers.push(setTimeout(() => speak(d.q[target], tLang), 300));
    stage.querySelectorAll('.talk-opt').forEach((b) => {
      b.onclick = () => {
        if (b.disabled || stage.querySelector('.talk-opt.right')) return;
        const o = opts[b.dataset.i];
        speak(o[target], tLang);
        if (o !== d.a) {
          tries++;
          sfx.tap();
          b.disabled = true;
          b.classList.add('wrong');
          return;
        }
        b.classList.add('right');
        sfx.catch();
        face.innerHTML = ctx.svgHappy;
        if (tries === 0) right++;
        score += tries === 0 ? 3 : 1;
        r++;
        timers.push(setTimeout(() => (r < ROUNDS ? round() : ctx.end(score, tr('talkEnd', { n: right, m: ROUNDS }))), 2200));
      };
    });
  }
  round();
  const cleanup = () => timers.forEach(clearTimeout);
  return { cleanup, stop: () => { cleanup(); return score; } };
}
