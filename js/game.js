// Mini-games. Shared shell: start screen with Back, ✕ during play, result screen.
// Each game is run(ctx) → { stop(): score, cleanup() }. You can't lose, only score less.
// Three shelves (main.js openPlay): ARCADE, dressed for the season (season.js) and tiring for Lucky; TRICKY, puzzles that
// are always the same and always open; MEMORY, always open too. What Lucky and Tali play together is in tgames.js.
// The games have a difficulty to choose (easy, normal, hard), count points and
// end with ctx.finish(points): stars, the best score at that difficulty, a record; the game's 0-30 score (for hearts)
// is the points against the game's target.

import { T } from './i18n.js';
import { LEVEL_IDS, peek } from './arcade.js';
import { cardDemo, PRINT } from './howto.js';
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
// Copy Lucky's pads, from the lowest note to the highest; the first and the last are only for Hard. The season changes how
// they look, never how they sound
const PAD_NOTES = [440, 523, 659, 784, 988, 1175], PADS = {
  '': [['🥕', '#FF8A2B'], ['🌸', '#FF7AB8'], ['🦋', '#9B7BFF'], ['⭐', '#FFD23F'], ['🍀', '#4CD37B'], ['💧', '#35B7F0']],
  christmas: [['🧦', '#A06BFF'], ['🔔', '#FFD23F'], ['🎁', '#E2313B'], ['⭐', '#4D9BFF'], ['img/holiday/tree.webp', '#2E9E4E'], ['🍊', '#FF8A2B']],
  birthday: [['🍭', '#FF8A2B'], ['🎂', '#FF5FA2'], ['🎁', '#9B7BFF'], ['🎈', '#FFD23F'], ['🧁', '#4CD37B'], ['🎉', '#35B7F0']],
};
const padsOf = (skin, six) => (PADS[skin.id] || PADS['']).map(([e, c], i) => ({ e, c, f: PAD_NOTES[i] })).slice(six ? 0 : 1, six ? 6 : 5);
// target: the points for three stars at each difficulty; heart: what the hearts are counted against (the targets there
// were before 2.3, so a game gives as many as ever); action: it opens on Easy the first time (quick hands are needed, or a new idea);
// open: it is played in her world; room: it is played in Lucky's hideout; free: never closed, whatever Lucky's needs are
export const ARCADE = [
  { id: 'run', emoji: '🐇', open: true, action: true, energy: 12, great: 24, target: { easy: 3200, normal: 5400, hard: 7800 }, heart: { easy: 3300, normal: 4100, hard: 5500 }, needs: (ctx) => [...runPics(ctx), ctx.skin.item, '🍓', '🦴', ...visitPics(ctx.skin)], run },
  { id: 'hop', emoji: '🌙', open: true, action: true, energy: 10, great: 24, target: { easy: 3400, normal: 3900, hard: 4800 }, heart: { easy: 1800, normal: 2700, hard: 3400 }, needs: (ctx) => [...hopPics(), '🔊', ctx.skin.item, '🍓', ...visitPics(ctx.skin)], run: hop },
  { id: 'dig', emoji: '🥕', icon: 'dig', open: true, action: true, energy: 8, great: 24, target: { easy: 375, normal: 365, hard: 385 }, heart: { easy: 340, normal: 340, hard: 330 }, needs: (ctx) => ['🥕', '🧅', '🧺', ctx.skin.gem, ...digPics(ctx)], run: dig },
  CHOP, BUBBLES, TOWER,
];
export const TRICKY = [SLIDE, THIEVES, COOKIES, DETECTIVE].map((g) => Object.assign(g, { room: true, brain: true, free: true }));
export const MEMORY = [
  { id: 'memory', emoji: '🧠', icon: 'together', room: true, free: true, energy: 2, great: 24, target: { easy: 940, normal: 1360, hard: 1750 }, heart: { easy: 610, normal: 880, hard: 1210 }, needs: [...MEMORY_FACES, '💨'], place: (n) => ['gTricks', n], run: runMemory },
  { id: 'simon', emoji: '🎵', room: true, free: true, energy: 2, great: 24, target: { easy: 360, normal: 650, hard: 650 }, heart: { easy: 360, normal: 550, hard: 700 }, needs: (ctx) => [...padsOf(ctx.skin, true).map((p) => p.e), '❤️'], place: (n) => ['gNotes', n], run: runSimon },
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
// starsOn(level) / keepStars(level, n): the most stars she has had there, whatever the targets were then
// onRecord(level, points): true when it's a new best. onStart(): the game has begun (it counts from here);
// onScore(score): the game is over, keep what it earned (right away, before the end card is closed);
// onEnd(score, better): the end card is closed (or the game was left); better: an earlier best of hers was passed
// the little moving picture on a game's card: the game's own (demo), or one of js/howto.js; a game with a "How to play"
// round of its own (how) has none
const HOWTO = { run: 'bigrun', hop: 'hop', dig: 'dig', memory: 'pairs', simon: 'copy' };

// gamesLeft(): how many more games she may start now (null: as many as she likes); with any left the end card has an
// "Again!" button, which starts a new one just as Start does (onStart counts it)
// speak(pair): Lucky says a [ru, en] line (in the main language); howSeen(id) / howDone(id): the "How to play" demo was seen
export function openGame(host, game, opts) {
  const { tr, sfx, lang, translate = true, svgOk, svgHappy, svgSad, world = '', key = '', event = null, winter = false, worlds = [], skyOf, nameOf, at = () => 0, keepAt, bestOf = () => 0, starsOn = () => 0, keepStars, whyNot, onLevel, onRecord, onStart, onScore, onCancel, onEnd, onPlay, gamesLeft, speak: sayLine, howSeen, howDone, auto } = opts;
  let level = opts.level || 'normal';
  const levels = !!game.target;
  // stars once had stay: the targets have changed, her old best may count for more now, never for less
  const starsAt = (l) => Math.max(starsOn(l), starsOf(bestOf(l), game.target[l])), starRow = (n) => [1, 2, 3].map((i) => `<b class="${i <= n ? 'on' : ''}">★</b>`).join('');
  const hint = 'g_' + game.id + '_hint', hintSub = translate ? T(lang === 'ru' ? 'en' : 'ru', hint) : '';
  const skin = skinOf(event), meHtml = `<i class="gd-lucky">${svgOk}</i>`;
  const film = game.demo ? `<div class="g-demo d-${game.id}" aria-hidden="true">${game.demo(meHtml, skin)}</div>` : cardDemo(HOWTO[game.id], { ...(game.id === 'simon' ? { pads: padsOf(skin) } : {}), item: skin.item, gem: skin.gem }, meHtml);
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
  let inst = null, ended = false, final = 0, better = false; // (better: she has passed an earlier best of hers)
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
    card.querySelector('.g-done').onclick = () => onEnd(final, better);
    if (more) card.querySelector('.g-again').onclick = () => { sfx.tap(); openGame(host, game, { ...opts, level, auto: true }); };
  };
  // the best points at this difficulty; three stars here already: the next difficulty is suggested
  const showBest = () => {
    const el = card.querySelector('.g-best'), b = bestOf(level), next = LEVEL_IDS[LEVEL_IDS.indexOf(level) + 1];
    if (!el) return;
    const up = next && starsAt(level) === 3 && starsAt(next) < 3;
    const [what, n] = (at(level) && game.place?.(at(level))) || []; // how far she is there: "pond 21", "16 layers"
    el.innerHTML = (b ? `🏆 ${tr('gBest', { n: b })}${what ? ' · ' + tr(what, { n }) : ''}` : '') + (up ? `<br><span class="g-next">⭐⭐⭐ ${tr('gTryNext', { x: tr('lvl_' + next) })}</span>` : '');
    card.querySelectorAll('.g-level').forEach((x) => x.classList.toggle('suggest', !!up && x.dataset.l === next));
  };
  showBest();
  card.querySelectorAll('.g-level').forEach((b) => {
    b.onclick = () => { sfx.tap(); level = b.dataset.l; card.querySelectorAll('.g-level').forEach((x) => x.classList.toggle('on', x === b)); onLevel?.(level); showBest(); };
  });

  // the rules, read out by Lucky
  card.querySelector('.g-rules').onclick = () => { sfx.tap(); sayLine?.([T('ru', hint), T('en', hint)]); };
  const targetOf = () => Math.round(game.target[level] * ctx.more), heartOf = () => (game.heart || game.target)[level] * ctx.more;
  const ctx = {
    stage, sfx, lang, tr, svgOk, svgHappy, svgSad, translate, key, worlds, skyOf, nameOf, skin, winter, snowy: !!SPRITES[key + '-snow'],
    // a [ru, en] pair in the main language, and the small translation under it ('' when translating is off)
    L: ([ru, en]) => (lang === 'ru' ? ru : en), sub: ([ru, en]) => (translate ? (lang === 'ru' ? en : ru) : ''),
    // how far she is in a game that goes on from board to board, at this difficulty
    get at() { return at(level); }, keepAt: (n) => keepAt?.(level, n),
    // A game of cases or jars is finished: their number grows with every one. How hard it is and what it is worth goes up
    // in steps (0…4), only with three stars, and never back; Easy stays easy: after its three stars comes Normal. what: the
    // word for the number, as in game.place
    get step() { return level === 'easy' ? 0 : Math.min(4, at(level + ':step')); }, stepUp: () => keepAt?.(level + ':step', ctx.step + 1),
    grow(points, what) {
      const n = ctx.at + 1, was = ctx.step, worth = (i) => `<em class="bg-worth">+${200 + i * 20}</em>`;
      ctx.keepAt(n);
      if (level !== 'easy' && was < 4 && starsOf(points, targetOf()) === 3) ctx.stepUp();
      return `${tr(what, { n })} ✓${ctx.step > was ? ` &nbsp;${worth(was)} → ${worth(was + 1)}` : ''}`;
    },
    more: 1, // how much more than at the first step can be won: stars and hearts are measured with it
    // the translation of a UI string, for the small line under it (none when translating is off)
    trSub: translate ? (key, vars) => T(lang === 'ru' ? 'en' : 'ru', key, vars) : null,
    speak: sayLine,
    demo: false,
    howDone: () => howDone?.(game.id),
    // what she can already do here, for good (a word of the game's own: 'swap', 'stone'): its hint doesn't come any more
    knows: (k) => !!howSeen?.(`${game.id}:${k}`), learn: (k) => howDone?.(`${game.id}:${k}`),
    onPlay: () => onPlay?.(), // her own play begins (after a demo)
    get level() { return level; },
    info: (html) => { info.hidden = false; morph(info, html); },
    // the last move is made, the card comes a moment later: leaving in between keeps the record too
    finishSoon: (points, ms, more) => { ctx.won = points; return setTimeout(() => ctx.finish(points, more), ms); },
    // the game is over, with these points. line: what else came out of it; stars: at least so many for it
    finish: (points, { line = '', stars: least = 0 } = {}) => {
      if (ended) return;
      ended = true;
      const target = targetOf();
      final = scoreOf(points, heartOf());
      inst?.cleanup();
      onScore?.(final);
      const stars = Math.max(least, starsOf(points, target)), record = onRecord?.(level, points); better = !!record && ctx.best > 0;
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
    // best: her record here, to be passed while she plays; played: she has points in this game, so nobody shows her its first move
    ctx.best = levels ? bestOf(level) : 0; ctx.played = levels && LEVEL_IDS.some((l) => bestOf(l) > 0);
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
    if (ended) return onEnd(final, better);
    ended = true;
    if (ctx.won !== undefined) { onRecord?.(level, ctx.won); keepStars?.(level, starsOf(ctx.won, targetOf())); }
    const got = inst.stop();               // left mid-game: the score so far counts
    if (ctx.beaten) { better = !!onRecord?.(level, got); keepStars?.(level, starsOf(got, targetOf())); } // (and so does the record she was told of)
    final = levels ? scoreOf(got, heartOf()) : got;
    onScore?.(final);
    onEnd(final, better);
  };
  if (auto) begin(false);
}

// ---------- Ninja Memory ----------
// Pairs found one after another are worth more. The row breaks only on a slip: a card she had seen already, turned for
// nothing. To meet a new one is no mistake, so who remembers everything always gets three stars.
// On Hard there is a ninja trick in it, one more after every game with three stars (three at most): two closed cards rise
// and change places before her eyes. A card stays the same button all the time, so what she has seen of it goes with it.

const TRICK = { up: 250, across: 700, down: 250, points: 40, after: [2, 4, 6] }; // after: this many pairs

function runMemory(ctx) {
  const { stage, sfx, level } = ctx;
  const pairs = { easy: 6, normal: 8, hard: 10 }[level] || 8;
  const tricks = level === 'hard' ? TRICK.after.slice(0, ctx.at) : [];
  ctx.more = 1 + (tricks.length * TRICK.points) / MEMORY[0].target.hard;
  const set = shuffle(MEMORY_FACES).slice(0, pairs);
  const cards = shuffle([...set, ...set]);
  let open = [], moves = 0, found = 0, wrong = null, points = 0, streak = 0, busy = false, next = null, trickOn = false;
  const t0 = performance.now(), seen = new Set(), timers = [], later = (ms, fn) => timers.push(setTimeout(fn, ms));
  // the time bonus counts only the time the cards are on the screen (not in the background, not turned sideways) and not
  // the time of a trick
  let away = 0, awaySince = 0;
  const watch = watchAway((off) => { if (off) awaySince = performance.now(); else away += performance.now() - awaySince; });
  stage.innerHTML = `<div class="mem mem-${pairs}">${cards.map((e, i) => `<button class="mem-card" data-i="${i}" style="order:${i}"><span class="mc-back">${PRINT}</span><span class="mc-face">${e}</span></button>`).join('')}</div>`;
  const grid = stage.firstChild, btns = [...grid.children], face = (b) => cards[b.dataset.i];
  const hud = () => ctx.info(`⭐ ${points} &nbsp;${streak > 1 ? `<span class="mem-row">🔥${streak}</span> &nbsp;` : ''}${ctx.tr('memMoves', { n: moves })}`);
  // a word that rises over the board: what a pair was worth, the row that is gone
  const say = (html, els, cls = '') => {
    const o = stage.getBoundingClientRect(), r = els.map((e) => e.getBoundingClientRect()), mid = (a, w) => r.reduce((s, x) => s + x[a] + x[w] / 2, 0) / r.length, el = document.createElement('b');
    el.className = 'mem-say ' + cls; el.innerHTML = html;
    el.style.left = Math.max(60, Math.min(o.width - 60, mid('left', 'width') - o.left)) + 'px'; el.style.top = mid('top', 'height') - o.top + 'px';
    stage.appendChild(el); later(1100, () => el.remove());
  };
  hud();

  function tap(b) {
    if (b.classList.contains('flip')) return;
    if (busy) { if (!b.classList.contains('swaps')) next = b; return; } // a card tapped in the middle of something opens after it: one, the last
    // two that don't match lie open for a moment; the next card she taps closes them (once she could see them)
    if (wrong) { const left = wrong.seen - performance.now(); if (left > 0) { next = b; if (!wrong.waits) { wrong.waits = true; later(left + 5, go); } return; } wrong.close(); }
    b.classList.add('flip');
    sfx.tap();
    open.push(b);
    if (open.length < 2) return;
    moves++;
    const [a, c] = open, twin = btns.find((x) => x !== a && face(x) === face(a));
    open = [];
    if (face(a) === face(c)) {
      a.classList.add('match');
      c.classList.add('match');
      sfx.catch();
      streak++;
      let won = 40 * Math.min(streak, 5);
      if (trickOn) { won += TRICK.points; trickOn = false; } // she has kept her eye on them
      points += won;
      hud();
      say('+' + won, [a, c]);
      if (++found === set.length) return end();
      if (tricks.includes(found)) { busy = true; const from = performance.now(); later(1100, () => trick(() => { away += performance.now() - from; busy = false; go(); })); }
    } else {
      if (seen.has(c) || seen.has(twin)) { if (streak > 1) { say('💨', [a, c], 'puff'); sfx.puff(); } streak = 0; trickOn = false; }
      hud();
      const close = () => { clearTimeout(id); a.classList.remove('flip'); c.classList.remove('flip'); wrong = null; }, id = setTimeout(close, 850);
      timers.push(id); wrong = { close, seen: performance.now() + 280 };
    }
    seen.add(a); seen.add(c);
  }
  const go = () => { const b = next; next = null; if (b) tap(b); };

  // two closed cards, one of them seen before and not more than two places apart, rise, pass each other side by side (never
  // one behind the other) and come down, each where the other was
  function trick(then) {
    const at = (b) => [b.style.order % 4, Math.floor(b.style.order / 4)], far = ([a, b]) => { const [x, y] = at(a), [u, v] = at(b); return Math.abs(x - u) + Math.abs(y - v); };
    const shut = btns.filter((b) => !b.matches('.flip')), some = shut.some((b) => seen.has(b)), all = shut.flatMap((a) => (some && !seen.has(a) ? [] : shut.filter((b) => b !== a).map((b) => [a, b]))), near = Math.max(2, Math.min(...all.map(far)));
    const two = shuffle(all.filter((p) => far(p) <= near))[0], o = grid.getBoundingClientRect(), [A, B] = two.map((b) => b.getBoundingClientRect()), w = A.width * 1.06 + 4, h = A.height * 1.06 + 4;
    const dx = B.left - A.left, dy = B.top - A.top, d = Math.hypot(dx, dy), px = -dy / d, py = dx / d;
    let s = 30; const meet = () => { for (let t = 0; t <= 1; t += 0.05) if (Math.abs(dx * (1 - 2 * t) + 2 * s * px) < w && Math.abs(dy * (1 - 2 * t) + 2 * s * py) < h) return true; return false; };
    while (s < 200 && meet()) s += 4; // how far to its side each of them has to go
    // at the edge of the screen both go a little further in
    const x0 = Math.min(A.left, B.left) - s * Math.abs(px), x1 = Math.max(A.right, B.right) + s * Math.abs(px), sx = x0 < 8 ? 8 - x0 : x1 > stage.clientWidth - 8 ? stage.clientWidth - 8 - x1 : 0;
    const ms = TRICK.up + TRICK.across + TRICK.down, P = (x, y, z) => `translate(${x}px, ${y}px) scale(${z})`;
    trickOn = true; sfx.whoosh();
    const g = document.createElement('i'); g.className = 'mem-ninja'; g.textContent = '🥷'; g.style.left = (A.left + B.right) / 2 + sx - o.left + 'px'; g.style.top = (A.top + B.bottom) / 2 - o.top + 'px'; grid.appendChild(g);
    const run = two.map((b, i) => {
      const q = i ? 1 : -1, x = q * s * px + sx, y = q * s * py, u = -q * dx, v = -q * dy;
      b.classList.add('swaps');
      return b.animate([{ transform: P(0, 0, 1), easing: 'ease-out' }, { transform: P(x, y, 1.06), offset: TRICK.up / ms, easing: 'ease-in-out' }, { transform: P(u + x, v + y, 1.06), offset: (TRICK.up + TRICK.across) / ms, easing: 'ease-in' }, { transform: P(u, v, 1) }], { duration: ms, fill: 'forwards' });
    });
    later(ms, () => {
      [two[0].style.order, two[1].style.order] = [two[1].style.order, two[0].style.order];
      run.forEach((x) => x.cancel()); two.forEach((b) => b.classList.remove('swaps'));
      g.remove(); sfx.tap(); then();
    });
  }

  // the last pair: what few moves and little time are worth is counted before her eyes
  function end() {
    const secs = (performance.now() - t0 - away) / 1000, few = Math.max(0, pairs * 30 - (moves - pairs) * 10), quick = Math.max(0, Math.round(pairs * 25 - secs * 2)), all = points + few + quick;
    if (level === 'hard' && ctx.at < TRICK.after.length && all >= MEMORY[0].target.hard * ctx.more) ctx.keepAt(ctx.at + 1);
    const add = (n, sign) => { if (!n) return; points += n; hud(); sfx.pop(); say(`${sign} +${n}`, [grid], 'big'); };
    later(500, () => add(few, '👆')); later(1000, () => add(quick, '⏱️'));
    timers.push(ctx.finishSoon(all, 1700, { line: [few && `👆 +${few}`, quick && `⏱️ +${quick}`].filter(Boolean).join(' &nbsp;') }));
  }
  btns.forEach((b) => { b.onclick = () => tap(b); });
  peek(() => ({ kind: 'memory', points, moves, found, streak, busy, tricks: tricks.length, seen: btns.map((b) => seen.has(b)), order: btns.map((b) => +b.style.order) }));
  const cleanup = () => { timers.forEach(clearTimeout); watch.stop(); };
  return { cleanup, stop: () => { cleanup(); return ctx.won ?? points; } };
}

// ---------- Copy Lucky ----------
// Three hearts: a mistake takes one and he plays the same tune again; the game ends with the last one (or the longest
// tune). It is a new tune in every game, all year round; near a holiday the pads are dressed for it, and after the first
// game each time the app is opened he plays its song (a tap skips it).
// a song: [pad, note, beats]
const SONGS = {
  christmas: { beat: 230, notes: [[2, 659, 1], [2, 659, 1], [2, 659, 2], [2, 659, 1], [2, 659, 1], [2, 659, 2], [2, 659, 1], [3, 784, 1], [0, 523, 1.5], [1, 587, .5], [2, 659, 4]] },
  birthday: { beat: 330, notes: [[0, 392, .75], [0, 392, .25], [1, 440, 1], [0, 392, 1], [2, 523, 1], [1, 494, 2], [0, 392, .75], [0, 392, .25], [1, 440, 1], [0, 392, 1], [3, 587, 1], [2, 523, 2]] },
};
let sung = false; // his song was heard since the app was opened
const SIMON_OOPS = ['Почти!', 'Almost!']; // (one of the Tricky ones' lines too, so it has a voice)

function runSimon(ctx) {
  const { stage, sfx } = ctx;
  const pads = padsOf(ctx.skin, ctx.level === 'hard');
  // the longest tune of each level, how long the first one is, how quick they are
  const MAX = { easy: 10, normal: 16, hard: 24 }[ctx.level] || 16, FIRST = { easy: 2, normal: 3, hard: 4 }[ctx.level] || 3;
  const pace = { easy: 1.1, normal: 1, hard: 0.8 }[ctx.level] || 1, steady = ctx.level === 'easy'; // (from Normal on a longer tune is quicker too)
  let points = 0;
  stage.innerHTML = `<div class="simon">
    <div class="simon-lucky">${ctx.svgOk}</div>
    <div class="simon-msg"></div>
    <div class="simon-grid${pads.length > 4 ? ' six' : ''}">${pads.map((p, i) => `<button class="pad" data-i="${i}" style="--c:${p.c}">${tag(p.e)}</button>`).join('')}</div>
  </div>`;
  const btns = [...stage.querySelectorAll('.pad')];
  const msg = stage.querySelector('.simon-msg'), tell = (key) => { msg.innerHTML = ctx.tr(key) + (ctx.trSub ? `<small>${ctx.trSub(key)}</small>` : ''); };
  // ways: how far she may be in the tune (two when she began before "Your turn!": going on from there, or once more from
  // the start). early: his last note is out, but it isn't said yet: a right tap counts already, a wrong one is passed over
  let seq = [], ways = [0], accepting = false, early = false, best = 0, lives = 3, tune = [], waits = false;
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const hud = () => ctx.info(`⭐ ${points} &nbsp;🎵 ${best} &nbsp;<span class="g-lives">${'❤️'.repeat(lives)}${'🤍'.repeat(3 - lives)}</span>`);
  hud();

  // a pad lights up for its note. Each pad has one timer and lights again from the start, and while Lucky plays
  // the flash is shorter than the gap: seven E's in a row are seven flashes, not one long glow
  const off = [];
  function flash(i, ms = 380, f = pads[i].f) {
    const b = btns[i];
    clearTimeout(off[i]);
    b.classList.remove('lit');
    void b.offsetWidth;
    b.classList.add('lit');
    sfx.note(f);
    off[i] = setTimeout(() => b.classList.remove('lit'), ms);
    timers.push(off[i]);
  }

  function nextRound() {
    do { let i; do i = Math.floor(Math.random() * pads.length); while (i === seq.at(-1) && i === seq.at(-2)); seq.push(i); } while (seq.length < FIRST); // (never three alike in a row)
    playTune();
  }
  // he plays it; covered in the middle (another app, the phone sideways), he plays it again from the start
  function playTune() {
    tune.forEach(clearTimeout);
    ways = [0];
    accepting = early = false;
    waits = watch.away;
    if (waits) return;
    tell('simonWatch');
    const gap = steady ? 700 : Math.max(300, (700 - seq.length * 25) * pace), lit = Math.min(380, gap - 120), at = (fn, ms) => setTimeout(fn, ms), end = 500 + seq.length * gap;
    tune = seq.map((i, k) => at(() => flash(i, lit), 500 + k * gap));
    tune.push(at(() => { early = true; }, end - gap + lit), at(() => { tune = []; early = false; accepting = true; if (ways[0]) ways.push(0); tell('simonYour'); }, end));
  }
  const watch = watchAway((away) => { if (away && tune.length) { tune.forEach(clearTimeout); tune = []; early = false; waits = true; } else if (!away && waits) playTune(); });

  btns.forEach((b) => {
    b.onclick = () => {
      const i = Number(b.dataset.i), on = ways.filter((p) => seq[p] === i).map((p) => p + 1);
      if (!accepting && !(early && on.length)) return;
      flash(i);
      if (!on.length) {
        accepting = false;
        lives--;
        hud();
        sfx.bonk();
        const right = btns[seq[ways[0]]];
        b.classList.add('wrong');
        if (lives) { tell('simonAgain'); ctx.speak?.(SIMON_OOPS); } else { msg.textContent = ''; ctx.won = points; }
        later(() => { b.classList.remove('wrong'); right.classList.add('right'); }, 450); // this was the one
        later(() => { right.classList.remove('right'); if (lives) playTune(); else end(points); }, lives ? 1500 : 1350);
        return;
      }
      ways = on;
      if (!on.includes(seq.length)) return;
      tune.forEach(clearTimeout); tune = [];
      accepting = early = false;
      points += seq.length * 10 + (best ? 0 : (FIRST * (FIRST - 1)) * 5); // (the first one pays for the shorter ones too)
      best = seq.length;
      if (best > ctx.at) ctx.keepAt(best);
      hud();
      if (best >= MAX) { ctx.won = points + 200; later(() => end(points + 200), 600); }
      else { msg.textContent = '⭐'; later(nextRound, 800); }
    };
  });
  // the holiday's song before the card, once each time the app is opened
  function end(all) {
    const song = SONGS[ctx.skin.id], done = () => ctx.finish(all, { line: best ? `🎵 ${ctx.tr('gNotes', { n: best })}` : '' });
    if (!song || sung) return done();
    sung = true; msg.textContent = '🎵'; stage.querySelector('.simon-lucky').innerHTML = ctx.svgHappy;
    let t = 350; const low = pads.length > 4 ? 1 : 0; // (the pads of the song are the four in the middle)
    for (const [p, f, beats] of song.notes) { const ms = beats * song.beat; later(() => flash(p + low, Math.min(380, ms - 60), f), t); t += ms; }
    later(done, t + 200);
    later(() => { stage.onpointerdown = done; }, 300);
  }
  later(nextRound, 400);
  peek(() => ({ kind: 'simon', seq, ways, accepting, early, best, lives, points }));
  const cleanup = () => { stage.onpointerdown = null; timers.forEach(clearTimeout); tune.forEach(clearTimeout); watch.stop(); };
  return { cleanup, stop: () => { cleanup(); return ctx.won ?? points; } };
}
