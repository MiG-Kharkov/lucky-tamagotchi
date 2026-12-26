// Mini-games. Shared shell: start screen with Back, ✕ during play, result screen.
// Each game is run(ctx) → { stop(): score, cleanup() }. You can't lose, only score less.
// Three shelves (main.js openPlay): ARCADE, dressed for the season (season.js) and tiring for Lucky; TRICKY, puzzles that
// are always the same and always open; MEMORY, always open too. What Lucky and Tali play together is in tgames.js.
// The games have a difficulty to choose (easy, normal, hard), count points and
// end with ctx.finish(points): stars, the best score at that difficulty, a record; the game's 0-30 score (for hearts)
// is the points against the game's target.

import { T } from './i18n.js';
import { LEVEL_IDS } from './arcade.js';
import { cardDemo } from './howto.js';
import { watchAway, ready, isReady, bake, baked, tag } from './gamekit.js';
import { enrich } from './icons.js';
import { SPRITES } from './sprites.js';
import { skinOf, visitPics } from './season.js';
import { hop, hopPics } from './hop.js';
import { dig, digPics } from './dig.js';
import { run, runPics } from './run.js';
import { CHOP } from './chop.js';
import { BUBBLES } from './bubbles.js';
import { TOWER } from './tower.js';
import { SLIDE } from './slide.js';
import { THIEVES } from './thieves.js';
import { COOKIES } from './cookies.js';
import { DETECTIVE } from './who.js';

const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const files = (dir, ...names) => names.map((n) => `img/${dir}/${n}.webp`);

const MEMORY_FACES = ['🐰', '🥕', '🌸', '🥷', '🐶', '🍓', '🦋', '⭐', '🍀', '🌈'];
const PADS = [{ e: '🌸', c: '#FF7AB8', f: 523 }, { e: '🦋', c: '#9B7BFF', f: 659 }, { e: '⭐', c: '#FFD23F', f: 784 }, { e: '🍀', c: '#4CD37B', f: 988 }];
// target: the points for three stars at each difficulty; heart: what the hearts are counted against (the targets there
// were before 2.3, so a game gives as many as ever); action: quick hands are needed, so it opens on Easy at first;
// open: it is played in her world; room: it is played in Lucky's hideout; free: never closed, whatever Lucky's needs are
export const ARCADE = [
  { id: 'run', emoji: '🐇', open: true, action: true, energy: 12, great: 24, target: { easy: 3200, normal: 4700, hard: 7300 }, heart: { easy: 3300, normal: 4300, hard: 5900 }, needs: (ctx) => [...runPics(ctx), ctx.skin.item, '🍓', '🦴', ...visitPics(ctx.skin)], run },
  { id: 'hop', emoji: '🌙', open: true, action: true, energy: 10, great: 24, target: { easy: 3400, normal: 3700, hard: 4800 }, heart: { easy: 1800, normal: 2700, hard: 3400 }, needs: (ctx) => [...hopPics(), ctx.skin.item, '🍓', ...visitPics(ctx.skin)], run: hop },
  { id: 'dig', emoji: '🥕', icon: 'dig', open: true, energy: 8, great: 24, target: { easy: 375, normal: 365, hard: 350 }, heart: { easy: 340, normal: 340, hard: 330 }, needs: (ctx) => ['🥕', '🧅', '🧺', ctx.skin.gem, ...digPics(ctx)], run: dig },
  CHOP, BUBBLES, TOWER,
];
export const TRICKY = [SLIDE, THIEVES, COOKIES, DETECTIVE].map((g) => Object.assign(g, { room: true, brain: true, free: true }));
export const MEMORY = [
  { id: 'memory', emoji: '🧠', icon: 'together', room: true, free: true, energy: 2, great: 24, target: { easy: 750, normal: 1000, hard: 1350 }, heart: { easy: 550, normal: 800, hard: 1100 }, needs: [...MEMORY_FACES, '🐾'], run: runMemory },
  { id: 'simon', emoji: '🎵', room: true, free: true, energy: 2, great: 24, target: { easy: 500, normal: 650, hard: 760 }, heart: { easy: 360, normal: 550, hard: 800 }, needs: (ctx) => [...songOf(ctx).pads.map((p) => p.e), '❤️'], run: runSimon },
];
export const GAMES = [...ARCADE, ...TRICKY, ...MEMORY];
export const GAMES_CSS = GAMES.map((g) => g.css || '').join('\n');
const ROOM = files('games', 'hideout');

// new contents for the pill at the top: only what has changed is changed, so its star doesn't blink at every point
function morph(el, html) {
  const t = document.createElement('div'); t.innerHTML = html; enrich(t);
  const now = [...el.childNodes], next = [...t.childNodes];
  if (now.length !== next.length || now.some((n, i) => n.nodeName !== next[i].nodeName)) return el.replaceChildren(...next);
  next.forEach((n, i) => { if (n.nodeType === 3) { if (n.data !== now[i].data) now[i].data = n.data; } else if (n.outerHTML !== now[i].outerHTML) now[i].replaceWith(n); });
}

const LEVEL_ICON = { easy: '🐢', normal: '🐇', hard: '🚀' };
// stars from the points: three at the target, two from 55% of it, one for any points at all
export const starsOf = (points, target) => (points >= target ? 3 : points >= target * 0.55 ? 2 : points > 0 ? 1 : 0);
// how many points the next star is away (0: all three are there, or none yet)
const toNext = (points, target, s) => (s === 3 || !s ? 0 : Math.ceil(s === 2 ? target : target * 0.55) - points);
const scoreOf = (points, target) => Math.round(30 * Math.min(1, points / target));

// level: the difficulty chosen last time; bestOf(level): the best points there; onLevel(level): remember the choice;
// starsOn(level) / keepStars(level, n): the most stars she has had there, whatever the targets were then; wasOf(level):
// her best from before the game changed its length or its points
// onRecord(level, points): true when it's a new best. onStart(): the game has begun (it counts from here);
// onScore(score): the game is over, keep what it earned (right away, before the end card is closed);
// onEnd(score): the end card is closed (or the game was left)
// the little moving picture on a game's card: the game's own (demo), or one of js/howto.js; a game with a "How to play"
// round of its own (how) has none
const HOWTO = { run: 'bigrun', hop: 'hop', dig: 'dig', memory: 'pairs', simon: 'copy' };

// gamesLeft(): how many more games she may start now (null: as many as she likes); with any left the end card has an
// "Again!" button, which starts a new one just as Start does (onStart counts it)
// speak(pair): Lucky says a [ru, en] line (in the main language); howSeen(id) / howDone(id): the "How to play" demo was seen
export function openGame(host, game, opts) {
  const { tr, sfx, lang, translate = true, svgOk, svgHappy, svgSad, world = '', key = '', event = null, winter = false, worlds = [], skyOf, nameOf, at = () => 0, keepAt, bestOf = () => 0, starsOn = () => 0, keepStars, wasOf = () => 0, whyNot, onLevel, onRecord, onStart, onScore, onCancel, onEnd, onPlay, gamesLeft, speak: sayLine, howSeen, howDone, auto } = opts;
  let level = opts.level || 'normal';
  const levels = !!game.target;
  // stars once had stay: the targets have changed, her old best may count for more now, never for less
  const starsAt = (l) => Math.max(starsOn(l), starsOf(bestOf(l), game.target[l])), starRow = (n) => [1, 2, 3].map((i) => `<b class="${i <= n ? 'on' : ''}">★</b>`).join('');
  const hint = 'g_' + game.id + '_hint', hintSub = translate ? T(lang === 'ru' ? 'en' : 'ru', hint) : '';
  const skin = skinOf(event), meHtml = `<i class="gd-lucky">${svgOk}</i>`;
  const film = game.demo ? `<div class="g-demo d-${game.id}" aria-hidden="true">${game.demo(meHtml, skin)}</div>` : cardDemo(HOWTO[game.id], { ...(game.id === 'simon' ? songOf({ skin }) : {}), item: skin.item, gem: skin.gem }, meHtml);
  host.innerHTML = `<div class="game g-${game.id}${game.open ? ' g-open' : ''}${game.room ? ' g-room' : ''}">
    <div class="game-world" aria-hidden="true">${game.room ? '' : world}</div>
    <div class="game-stage"></div>
    <div class="game-hud"><button class="g-exit" aria-label="close">✕</button><span class="g-info" hidden></span></div>
    <div class="game-card"><div class="gc-lucky">${svgHappy}</div><div class="gc-in"><div class="game-emoji">${game.emoji}</div><h2>${tr('g_' + game.id)}</h2>${film}<button class="g-rules"><span class="spk">🔊</span>${tr(hint)}${hintSub ? `<small class="g-sub">${hintSub}</small>` : ''}</button>
      ${levels ? `<div class="g-levels">${LEVEL_IDS.map((l) => `<button class="g-level${l === level ? ' on' : ''}" data-l="${l}"><b>${LEVEL_ICON[l]}</b>${tr('lvl_' + l)}<i class="gl-stars">${starRow(starsAt(l))}</i></button>`).join('')}</div><p class="g-best"></p>` : ''}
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
    const el = card.querySelector('.g-best'), b = bestOf(level), was = wasOf(level), next = LEVEL_IDS[LEVEL_IDS.indexOf(level) + 1];
    if (!el) return;
    const up = next && starsAt(level) === 3 && starsAt(next) < 3;
    const [what, n] = (at(level) && game.place?.(at(level))) || []; // how far she is there: "pond 21", "16 layers"
    el.innerHTML = (b ? `🏆 ${tr('gBest', { n: b })}${what ? ' · ' + tr(what, { n }) : ''}` : '') + (was > b ? `<small class="g-was">${tr('gWas', { n: was })}</small>` : '') + (up ? `<br><span class="g-next">⭐⭐⭐ ${tr('gTryNext', { x: tr('lvl_' + next) })}</span>` : '');
    card.querySelectorAll('.g-level').forEach((x) => x.classList.toggle('suggest', !!up && x.dataset.l === next));
  };
  showBest();
  card.querySelectorAll('.g-level').forEach((b) => {
    b.onclick = () => { sfx.tap(); level = b.dataset.l; card.querySelectorAll('.g-level').forEach((x) => x.classList.toggle('on', x === b)); onLevel?.(level); showBest(); };
  });

  // the rules, read out by Lucky
  card.querySelector('.g-rules').onclick = () => { sfx.tap(); sayLine?.([T('ru', hint), T('en', hint)]); };
  const ctx = {
    stage, sfx, lang, tr, svgOk, svgHappy, svgSad, translate, key, worlds, skyOf, nameOf, skin, winter, snowy: !!SPRITES[key + '-snow'],
    // a [ru, en] pair in the main language, and the small translation under it ('' when translating is off)
    L: ([ru, en]) => (lang === 'ru' ? ru : en), sub: ([ru, en]) => (translate ? (lang === 'ru' ? en : ru) : ''),
    // how far she is in a game that goes on from board to board, at this difficulty
    get at() { return at(level); }, keepAt: (n) => keepAt?.(level, n),
    // the translation of a UI string, for the small line under it (none when translating is off)
    trSub: translate ? (key, vars) => T(lang === 'ru' ? 'en' : 'ru', key, vars) : null,
    speak: sayLine,
    demo: false,
    howDone: () => howDone?.(game.id),
    onPlay: () => onPlay?.(), // her own play begins (after a demo)
    get level() { return level; },
    info: (html) => { info.hidden = false; morph(info, html); },
    // the last move is made, the card comes a moment later: leaving in between keeps the record too
    finishSoon: (points, ms) => { ctx.won = points; return setTimeout(() => ctx.finish(points), ms); },
    // the game is over, with these points. line: what else came out of it; stars: at least so many for it
    finish: (points, { line = '', stars: least = 0 } = {}) => {
      if (ended) return;
      ended = true;
      const target = game.target[level];
      final = scoreOf(points, (game.heart || game.target)[level]);
      inst?.cleanup();
      onScore?.(final);
      const stars = Math.max(least, starsOf(points, target)), record = onRecord?.(level, points);
      keepStars?.(level, stars);
      if (stars) sfx.levelup(); else sfx.happy();
      const best = bestOf(level), more = toNext(points, target, stars);
      endCard(stars > 1 ? svgHappy : svgOk, `<div class="g-stars">${[1, 2, 3].map((i) => `<i class="${i <= stars ? 'on' : ''}">⭐</i>`).join('')}</div>
        <h2>${stars ? tr('gPoints', { n: points }) : tr('gNone')}</h2>${line ? `<p class="g-line">${line}</p>` : ''}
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
  const start = (how) => { if (inst) return; card.hidden = true; sfx.happy(); onLevel?.(level); // (the one it opened on counts as chosen)
    ctx.demo = !!game.how && (how || !howSeen?.(game.id)); onStart?.(); inst = game.run(ctx); };
  // its pictures come while she looks at the card, and it begins when they are all there: no empty places on a board. A
  // slow network doesn't hold her longer than four seconds
  const needs = [...(typeof game.needs === 'function' ? game.needs(ctx) : game.needs || []), ...(game.room ? ROOM : []), '⭐', '👆'].filter(Boolean), coming = ready(needs), me = game.brain ? [] : [svgOk, svgHappy, svgSad].map(bake);
  let asked = false;
  const begin = (how) => {
    if (inst || asked) return;
    if (isReady(needs) && me.every((c) => c.complete)) return start(how);
    asked = true;
    card.classList.add('waiting');
    Promise.race([Promise.all([coming, baked()]), new Promise((ok) => setTimeout(ok, 4000))]).then(() => { card.classList.remove('waiting'); asked = false; if (host.contains(card) && !ended) start(how); });
  };
  card.querySelector('.g-start').onclick = () => begin(false);
  const howBtn = card.querySelector('.g-how');
  if (howBtn) howBtn.onclick = () => begin(true);
  card.querySelector('.g-cancel').onclick = () => { sfx.tap(); onCancel(); };
  host.querySelector('.g-exit').onclick = () => {
    sfx.tap();
    if (!inst) return onCancel();          // not started yet: the attempt is not used up
    if (inst.inDemo?.()) { ended = true; inst.cleanup(); return onCancel(); } // only Lucky's demo was watched: nothing to keep
    if (ended) return onEnd(final);
    ended = true;
    if (ctx.won !== undefined) { onRecord?.(level, ctx.won); keepStars?.(level, starsOf(ctx.won, game.target[level])); }
    const got = inst.stop();               // left mid-game: the score so far counts
    final = levels ? scoreOf(got, (game.heart || game.target)[level]) : got;
    onScore?.(final);
    onEnd(final);
  };
  if (auto) begin(false);
}

// ---------- Ninja Memory ----------

function runMemory(ctx) {
  const { stage, sfx } = ctx;
  const pairs = { easy: 6, normal: 8, hard: 10 }[ctx.level] || 8;
  const set = shuffle(MEMORY_FACES).slice(0, pairs);
  const cards = shuffle([...set, ...set]);
  let open = [], moves = 0, found = 0, wrong = null, points = 0, streak = 0;
  const t0 = performance.now();
  const timers = [];
  // the time bonus counts only the time the cards are on the screen (not in the background, not turned sideways)
  let away = 0, awaySince = 0;
  const watch = watchAway((off) => { if (off) awaySince = performance.now(); else away += performance.now() - awaySince; });
  stage.innerHTML = `<div class="mem mem-${pairs}">${cards.map((e, i) => `<button class="mem-card" data-i="${i}"><span class="mc-back">🐾</span><span class="mc-face">${e}</span></button>`).join('')}</div>`;
  const hud = () => ctx.info(`⭐ ${points} &nbsp;${ctx.tr('memMoves', { n: moves })}`);
  hud();
  stage.querySelectorAll('.mem-card').forEach((b) => {
    b.onclick = () => {
      if (b.classList.contains('flip')) return;
      // two that don't match lie open for a moment; the next card she taps closes them (once she could see them)
      if (wrong) { if (performance.now() < wrong.seen) return; wrong.close(); }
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
        const close = () => { clearTimeout(id); a.classList.remove('flip'); c.classList.remove('flip'); wrong = null; }, id = setTimeout(close, 850);
        timers.push(id); wrong = { close, seen: performance.now() + 280 };
      }
    };
  });
  const cleanup = () => { timers.forEach(clearTimeout); watch.stop(); };
  return { cleanup, stop: () => { cleanup(); return points; } };
}

// ---------- Copy Lucky ----------
// Three hearts: a mistake takes one and he plays the same tune again; the game ends with the last one (or the whole song)
// Lucky's tune is his own; before Christmas it is "Jingle Bells" (C, D, E, G), round her birthday "Happy Birthday to
// You" on eight pads: Easy plays the first two lines, Normal three, Hard the whole song
const SONGS = {
  christmas: {
    pads: [{ e: '🔔', c: '#FFD23F', f: 523 }, { e: '🎁', c: '#E2313B', f: 587 }, { e: '⭐', c: '#4D9BFF', f: 659 }, { e: 'img/holiday/tree.webp', c: '#2E9E4E', f: 784 }],
    melody: [2, 2, 2, 2, 2, 2, 2, 3, 0, 1, 2, 2, 1, 1, 2, 1, 3, 2, 2, 2, 2, 2, 2, 2, 3, 0, 1, 2],
  },
  birthday: {
    pads: [{ e: '🎂', c: '#FF5FA2', f: 392 }, { e: '🎁', c: '#FF8A1F', f: 440 }, { e: '🎈', c: '#FFD23F', f: 494 }, { e: '⭐', c: '#9BE15D', f: 523 },
      { e: '🧁', c: '#36C5F0', f: 587 }, { e: '🎉', c: '#4D9BFF', f: 659 }, { e: '🍭', c: '#B78CFF', f: 698 }, { e: '👑', c: '#E2A800', f: 784 }],
    melody: [0, 0, 1, 0, 3, 2, 0, 0, 1, 0, 4, 3, 0, 0, 7, 5, 3, 2, 1, 6, 6, 5, 3, 4, 3], max: { easy: 12, normal: 19, hard: 25 },
  },
};
const songOf = (ctx) => SONGS[ctx.skin.id] || { pads: PADS };
const SIMON_OOPS = ['Почти!', 'Almost!']; // (one of the Tricky ones' lines too, so it has a voice)

function runSimon(ctx) {
  const { stage, sfx } = ctx;
  const song = songOf(ctx), pads = song.pads;
  // how much of a song each level plays (the whole of it on Hard)
  const MAX = (song.max || { easy: 10, normal: 16, hard: 24 })[ctx.level] || 16;
  const pace = { easy: 1.1, normal: 1, hard: 0.8 }[ctx.level] || 1;
  let points = 0;
  stage.innerHTML = `<div class="simon">
    <div class="simon-lucky">${ctx.svgOk}</div>
    <div class="simon-msg"></div>
    <div class="simon-grid${pads.length > 4 ? ' many' : ''}">${pads.map((p, i) => `<button class="pad" data-i="${i}" style="--c:${p.c}">${tag(p.e)}</button>`).join('')}</div>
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
    seq.push(song.melody ? song.melody[seq.length % song.melody.length] : Math.floor(Math.random() * pads.length));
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
