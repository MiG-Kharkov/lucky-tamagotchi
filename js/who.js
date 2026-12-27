// Bunny Detective: find the one bunny who fits all the clues. No clock, nothing taken away: a wrong one or Lucky's help
// makes the bunny worth less, and what it is worth can always be seen. Six bunnies a game: a case. The cases are counted;
// one closed with three stars makes the next a little harder, and worth more. A detective's board in the hideout: the clues are notes with a picture and a word, the bunnies photos on pins. A finger that stays on a photo gets
// a magnifying glass; a tap chooses.
//
// The photos are little canvases drawn from pictures that are decoded before the game begins (needs), so a card is never
// empty, not even in its first frame; the cards themselves are made once and only drawn anew.
import { SPRITES } from './sprites.js';
import { image } from './gamekit.js';
import { peek, playSfx } from './arcade.js';
import { luckyCorner, coach, idleWatch, demoOrPlay, flowOf, sayOne, pick, wait, THINK, TRICKY_LINES } from './tricky.js';

const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const cap = (t) => t[0].toUpperCase() + t.slice(1), rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

const EARS = [['up', ['ушки торчком', 'ears up']], ['lop', ['висячие ушки', 'lop ears']]];
const FURS = [['ginger', '#F4A261', ['рыжий', 'ginger']], ['white', '#FFFFFF', ['белый', 'white']], ['grey', '#B8B8C8', ['серый', 'grey']], ['brown', '#9A6B4A', ['шоколадный', 'brown']]];
const MARKS = [['plain', ['без пятнышек', 'no spots']], ['spots', ['в пятнышках', 'with spots']], ['stripe', ['с полоской', 'with a stripe']]];
const THINGS = [['none', ['без украшений', 'nothing on']], ['bow', ['с бантиком', 'with a bow']], ['hat', ['в шляпе', 'in a hat']], ['glasses', ['в очках', 'in glasses']]];
const FEATURES = { ears: EARS, fur: FURS, mark: MARKS, thing: THINGS };
const wordOf = (k, v) => { const it = FEATURES[k].find((x) => x[0] === v); return k === 'fur' ? it[2] : it[1]; };
// "not this one": what the right bunny has
const NOT = {
  'ears:up': ['у нашего ушки торчком', 'ours has its ears up'], 'ears:lop': ['у нашего висячие ушки', 'ours has lop ears'],
  'fur:ginger': ['наш рыжий', 'ours is ginger'], 'fur:white': ['наш белый', 'ours is white'], 'fur:grey': ['наш серый', 'ours is grey'], 'fur:brown': ['наш шоколадный', 'ours is brown'],
  'mark:plain': ['наш без пятнышек', 'ours has no spots'], 'mark:spots': ['наш в пятнышках', 'ours has spots'], 'mark:stripe': ['у нашего полоска', 'ours has a stripe'],
  'thing:none': ['на нашем ничего нет', 'ours has nothing on'], 'thing:bow': ['у нашего бантик', 'ours has a bow'], 'thing:hat': ['наш в шляпе', 'ours has a hat'], 'thing:glasses': ['наш в очках', 'ours has glasses'],
};
export const WHO_LINES = {
  whoStart: [['Найди кролика по приметам!', 'Find the bunny that fits the clues!']],
  whoHow1: [['Читаем приметы. Нажми на примету, и мы проверим кроликов.', 'Read the clues. Tap a clue, and we check the bunnies.']],
  whoHow2: [['Серый? Кто не серый, тот не подходит.', "Grey? Whoever isn't grey can't be it."]],
  whoHow3: [['С бантиком? Остался только один кролик!', 'With a bow? Only one bunny is left!']],
  whoHow4: [['Проверка одна на раунд. Дальше сама!', 'One check a round. The rest is up to you!']],
  whoHow5: [['Тут без проверок. Просто читай и смотри в оба!', 'No checks here. Just read and look closely!']],
  whoHint: [['Нажми на примету, я помогу проверить!', "Tap a clue, and I'll help you check!"]],
  whoOut: [['Этих можно не смотреть.', "It isn't one of these."]],
  whoRead: [['Не-а. Перечитай приметы.', 'Nope. Read the clues again.']],
  whoNot: Object.fromEntries(Object.entries(NOT).map(([k, [ru, en]]) => [k, [[`Не этот: ${ru}!`, `Not this one: ${en}!`]]])),
};

// ---------- the photos ----------
const WHO_PICS = Object.keys(SPRITES.who || {}).map((n) => `img/who/${n}.webp`), pics = (b) => [`${b.fur}-${b.ears}-${b.mark}`, ...(b.thing === 'none' ? [] : b.thing === 'all' ? ['thing-hat', 'thing-glasses', 'thing-bow'] : ['thing-' + b.thing])].map((n) => image(`img/who/${n}.webp`));
// the part of the bunny [x, y, w, h] (of 300×360) as large as the canvas
const ALL = [0, 0, 300, 360];
function draw(cv, b, [x, y, w, h] = ALL) {
  const im = pics(b), g = cv.getContext('2d'), k = cv.width / w;
  cv.now = b;
  const put = () => { if (cv.now !== b) return; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, -x * k, -y * k); im.forEach((i) => { if (i.naturalWidth) g.drawImage(i, 0, 0, 300, 360); }); };
  put();
  im.filter((i) => !i.complete || !i.naturalWidth).forEach((i) => i.addEventListener('load', put, { once: true })); // only when the network was too slow
}
// a clue as a picture: the place on a bunny where one has to look ("no spots" and "nothing on" crossed out: a bunny with
// all three things on)
const LOOK = { ears: { up: [48, 0, 204, 204], lop: [24, 74, 252, 252] }, fur: [56, 92, 176, 176], mark: [38, 92, 224, 224], thing: { bow: [70, 168, 160, 160], hat: [62, 44, 176, 176], glasses: [58, 92, 184, 184], all: [14, 40, 272, 272] } };
const clueIcon = (k, v, no = false) => {
  const off = (k === 'mark' && v === 'plain') || (k === 'thing' && v === 'none'), see = off ? (k === 'mark' ? 'spots' : 'all') : v;
  return `<span class="who-ic${no || off ? ' who-no' : ''}"><canvas width="120" height="120" data-k="${k}" data-v="${see}"></canvas></span>`;
};
const drawClues = (root) => root.querySelectorAll('.who-ic canvas').forEach((c) => { const { k, v } = c.dataset, L = LOOK[k]; draw(c, { ears: 'up', fur: 'grey', mark: 'plain', thing: 'none', [k]: v }, Array.isArray(L) ? L : L[v]); });

// The clues of a round: { k: the feature, how: 'is' | 'not' | 'or', v: [its value(s)] }, or where our bunny hangs:
// { k: 'place', how: 'near' | 'under' | 'above', v: [the colour of the other one], side: where the picture shows ours }
// What a round is made of. n: photos; ask: clues, from and to; near: how many more bunnies fail only one of them; not, or:
// how often a clue is "not grey", "a hat or glasses"; place: with a clue of place; checks: how many clues may be tapped,
// so that the ones who don't fit step back
const free = { n: 6, ask: [2, 2], checks: 9 }, e1 = { n: 6, ask: [2, 2], near: 2, checks: 1 }, e2 = { n: 8, ask: [3, 3], near: 1, checks: 1 };
const n1 = { n: 8, ask: [3, 3], near: 1, not: 1, checks: 1 }, n2 = { ...n1, near: 3 }, n3 = { n: 10, ask: [3, 3], near: 4, not: 1, or: 0.5, checks: 0 }, np = { n: 8, ask: [2, 2], near: 1, place: 1, checks: 0 };
const h1 = { n: 10, ask: [3, 4], near: 2, or: 1, not: 0.6, checks: 0 }, h2 = { n: 10, ask: [4, 4], near: 4, or: 1, not: 1, checks: 0 }, hp = { n: 10, ask: [2, 2], near: 1, place: 1, checks: 0 }, hq = { ...hp, or: 1, not: 1 }, hz = { n: 10, ask: [3, 3], near: 4, place: 1, or: 1, not: 1, checks: 0 };
// the six rounds of a case, from step to step (tools/e2e/who.mjs plays them all: a bunny more is found by reading alone)
const PLAN = {
  easy: [[free, e1, e1, e2, e2, e2]], // it stays easy
  normal: [[n1, n1, n2, n2, n3, np], [n1, n2, n2, n3, np, n3], [n2, n2, n3, np, n3, np], [n2, n3, np, n3, np, n3], [n3, np, n3, np, n3, np]],
  hard: [[h1, h1, h2, h2, hp, h2], [h1, h2, h2, hp, h2, hq], [h1, h2, hq, h2, h2, hz], [h2, hz, h2, h2, h2, hz], [h2, hz, h2, hz, hz, hz]],
};
const DEMO = { easy: free, normal: n1, hard: h1 }; // his "How to play" round
export const whoPlan = (level, step = 0) => PLAN[level][Math.min(PLAN[level].length - 1, step)];
// "no spots" is what it says: a bunny with a stripe has none either
const clueFits = (b, c) => (c.how === 'not' ? b[c.k] !== c.v[0] : c.k === 'mark' && c.v[0] === 'plain' ? b.mark !== 'spots' : c.v.includes(b[c.k]));
const OR = { bow: ['с бантиком', 'a bow'], hat: ['в шляпе', 'a hat'], glasses: ['в очках', 'glasses'] }, NO = { bow: ['без бантика', 'no bow'], hat: ['без шляпы', 'no hat'], glasses: ['без очков', 'no glasses'] };
// where our bunny hangs; one with only the four colours, so "in a hat" and "under a hat" can't be mixed up
const PLACE = { near: ['рядом с', 'next to'], under: ['под', 'under'], above: ['над', 'above'] }, BY = { ginger: 'рыжим', white: 'белым', grey: 'серым', brown: 'шоколадным' };
function clueWords({ k, how, v }) {
  if (k === 'place') return [`${PLACE[how][0]} ${BY[v[0]]}`, `${PLACE[how][1]} a ${wordOf('fur', v[0])[1]} bunny`];
  const w = wordOf(k, v[0]);
  if (how === 'not') return k === 'thing' ? NO[v[0]] : ['не ' + w[0], 'not ' + w[1]];
  if (how === 'or') { const of = (x) => (k === 'thing' ? OR[x] : wordOf(k, x)); return [`${of(v[0])[0]} или ${of(v[1])[0]}`, `${of(v[0])[1]} or ${of(v[1])[1]}`]; }
  return w;
}
// (a clue of place: the other one's photo, and an empty one where ours has to be)
const cluePic = ({ k, how, v, side }) => (k === 'place' ? `<span class="who-pl ${how === 'near' ? (side < 0 ? 'left' : 'right') : how}">${clueIcon('fur', v[0])}<i>?</i></span>` : clueIcon(k, v[0], how === 'not'));

// Where the photos hang, [column, row]: four in a row, the last two of ten in the middle; or ten in two rows (cols 5)
export const spots = (n, cols) => Array.from({ length: n }, (_, i) => (n === 10 && cols === 4 && i > 7 ? [i - 7, 2] : [i % cols, Math.floor(i / cols)]));
// "Next to", "under" and "above" as narrow and as wide as anybody may read them. Our bunny fits the narrow one, and
// nobody else fits even the wide one: she can't be right in her own way and be told she is wrong
export const NARROW = { near: ([x, y], [a, b]) => y === b && Math.abs(x - a) === 1, under: ([x, y], [a, b]) => x === a && y === b + 1, above: ([x, y], [a, b]) => x === a && y === b - 1 };
export const WIDE = { near: ([x, y], [a, b]) => Math.max(Math.abs(x - a), Math.abs(y - b)) === 1, under: ([x, y], [a, b]) => (x === a && y > b) || (y === b + 1 && Math.abs(x - a) === 1), above: ([x, y], [a, b]) => (x === a && y < b) || (y === b - 1 && Math.abs(x - a) === 1) };
// does the bunny on place i fit the clue
export const fitsAt = (all, i, c, at, read = WIDE) => (c.k === 'place' ? all.some((o, j) => j !== i && o.fur === c.v[0] && read[c.how](at[i], at[j])) : clueFits(all[i], c));
// A round: { target, clues, all: the bunnies in the order they hang }. Exactly one fits. For every clue there is one who
// fits all but that one, so no clue can be left out
export function whoRound(L, cols = L.n > 6 ? 4 : 3) {
  const some = () => ({ ears: pick(EARS)[0], fur: pick(FURS)[0], mark: pick(MARKS)[0], thing: pick(THINGS)[0] }), key = (b) => Object.values(b).join();
  const values = (k) => FEATURES[k].map((x) => x[0]), at = spots(L.n, cols), how = pick(['near', 'near', 'under', 'above']);
  for (;;) {
    const target = some(), keys = shuffle(Object.keys(FEATURES)).slice(0, rnd(L.ask[0], L.ask[1])), other = (k) => pick(values(k).filter((v) => v !== target[k] && v !== 'none'));
    const clues = keys.map((k) => ({ k, how: 'is', v: [target[k]] })), turn = (how) => {
      const c = shuffle(clues.filter((x) => x.how === 'is' && (x.k === 'fur' || x.k === 'thing') && (how === 'not' || target[x.k] !== 'none')))[0];
      if (c) { c.how = how; c.v = how === 'not' ? [other(c.k)] : shuffle([target[c.k], other(c.k)]); }
    };
    if (Math.random() < (L.or || 0)) turn('or');
    if (Math.random() < (L.not || 0)) turn('not');
    const fits = (b) => clues.every((c) => clueFits(b, c)), seen = new Set([key(target)]), others = [];
    const add = (b, any) => { if (others.length < L.n - 1 && (any || !fits(b)) && !seen.has(key(b))) { seen.add(key(b)); others.push(b); return true; } return false; };
    // one who fails only this clue (none: one who fits them all)
    const nearly = (miss) => { const b = some(); for (const c of clues) b[c.k] = pick(values(c.k).filter((v) => (c === miss) !== clueFits({ [c.k]: v }, c))); return b; };
    // with a clue of place two or three more fit all the words, so the place decides
    if (L.place) { const twins = rnd(2, 3); for (let i = 0; i < 20 && others.length < twins; i++) add(nearly(null), true); if (others.length < 2) continue; }
    for (const c of [...clues, ...shuffle([...clues, ...clues]).slice(0, L.near || 0)]) for (let i = 0; i < 20 && !add(nearly(c)); i++);
    for (let i = 0; others.length < L.n - 1 && i < 300; i++) add(some());
    if (others.length < L.n - 1) continue;
    if (!L.place) return { target, clues, all: shuffle([target, ...others]) };
    // hang them so that ours is the only one of its kind in that place, and for every clue there is somebody in that place
    // who fails only that one: the words are needed as well (under and above there are too few places for all of that: for
    // one clue at least). One to three of the other colour, so she can look for them first
    const twins = others.filter(fits), fails = clues.map((k) => others.filter((b) => clues.every((x) => (x === k) !== clueFits(b, x))));
    const furs = FURS.map((f) => f[0]).filter((f) => { const n = [target, ...others].filter((b) => b.fur === f).length; return n > 0 && n <= 3; });
    if (!furs.length || fails.some((f) => !f.length)) continue;
    for (let h = 0; h < 300; h++) {
      const all = shuffle([target, ...others]), me = all.indexOf(target), c = { k: 'place', how, v: [pick(furs)] }, there = (b, read) => fitsAt(all, all.indexOf(b), c, at, read);
      if (!there(target, NARROW) || twins.some((b) => there(b)) || !fails[how === 'near' ? 'every' : 'some']((f) => f.some((b) => there(b, NARROW)))) continue;
      const by = all.findIndex((b, i) => b !== target && b.fur === c.v[0] && NARROW[c.how](at[me], at[i])); c.side = at[me][0] - at[by][0];
      return { target, clues: [...clues, c], all };
    }
  }
}

function runWho(ctx) {
  const { stage, sfx } = ctx, flow = flowOf(ctx);
  const level = PLAN[ctx.level] ? ctx.level : 'normal', step = ctx.step, plan = whoPlan(level, step), W = 200 + step * 20;
  const ROUNDS = 6, timers = [], demoT = [];
  let L = plan[0], shown = false, grown = ''; // L: what this round is made of; shown: something new was shown in this game, the next new thing waits
  ctx.more = W / 200;
  // checks: the clues that are switched on; used: the ones she has spent; laid: bunnies Lucky put aside
  let round = 0, points = 0, target = null, clues = [], all = [], checks = new Set(), used = new Set(), laid = new Set(), tries = 0, helped = false, locked = false;
  stage.innerHTML = `<div class="bg-wrap"><div class="who-board"><div class="who-q"></div>
    <div class="bg-grid who" style="--ar:1.27">${Array.from({ length: 10 }, (_, i) => `<button class="who-bunny" data-i="${i}" style="--i:${i};--t:${((i * 7) % 5) - 2}deg"><canvas width="225" height="270"></canvas></button>`).join('')}</div>
    <svg class="who-yarn"></svg></div></div><div class="who-lens" hidden><canvas width="330" height="396"></canvas></div>`;
  const board = stage.querySelector('.who-board'), q = stage.querySelector('.who-q'), box = stage.querySelector('.bg-grid'), yarn = stage.querySelector('.who-yarn'), lens = stage.querySelector('.who-lens'), cards = [...box.children];
  const lucky = luckyCorner(ctx), hand = coach(ctx);
  const hud = () => ctx.info(`⭐ ${points} &nbsp;<span class="who-dots">${Array.from({ length: ROUNDS }, (_, i) => `<i class="${i < round ? 'on' : i === round ? 'now' : ''}"></i>`).join('')}</span>`);
  const text = (pair) => (ctx.lang === 'ru' ? pair[0] : pair[1]);
  const chip = (i) => q.querySelector(`.who-chip[data-c="${i}"]`), at = (i) => cards[i];
  let hang = []; // where the photos of this round hang
  const passes = (b, c) => fitsAt(all, all.indexOf(b), c, hang), fits = (b) => clues.every((c) => passes(b, c));
  // what the bunny is worth now: less after a wrong one or with Lucky's help (checking a clue costs nothing)
  const worth = () => W / [1, 2, 4][Math.min(2, tries + (helped ? 1 : 0))];
  const free = (i) => used.has(i) || used.size < L.checks; // this clue can be tapped
  const marks = () => {
    clues.forEach((_, i) => { chip(i).classList.toggle('can', free(i)); chip(i).classList.toggle('on', checks.has(i)); });
    const w = q.querySelector('.bg-worth');
    if (w) w.textContent = '+' + worth();
    all.forEach((b, i) => at(i).classList.toggle('out', laid.has(i) || [...checks].some((c) => !passes(b, clues[c]))));
  };
  // preset (the demo): { target, clues, others }
  function newRound(preset) {
    locked = false;
    box.classList.remove('found');
    tries = 0;
    helped = false;
    checks = new Set();
    used = new Set();
    laid = new Set();
    hud();
    hand.hide();
    L = preset ? DEMO[level] : plan[round];
    if (L.place && !ctx.knows('place') && shown) L = level === 'hard' ? h2 : n3; // the first clue of place waits for a game with nothing else new in it
    const short = stage.clientHeight < 740, cols = L.n === 6 ? 3 : L.place && L.n === 10 && short ? 5 : 4;
    hang = spots(L.n, cols);
    const r = preset || whoRound(L, cols);
    ({ target, clues, all } = r);
    cards.forEach((c, i) => { c.hidden = i >= L.n; });
    box.classList.toggle('ten', L.n === 10); box.style.setProperty('--cols', L.n === 6 ? 3 : 4); box.style.setProperty('--rows', L.n === 10 ? 3 : 2);
    q.classList.toggle('tap', !!L.checks);
    q.innerHTML = `<span class="who-title">🔎 ${preset ? '' : `${cap(ctx.tr('gCase', { n: ctx.at + 1 }))}. `}${ctx.tr('bgWho')}${ctx.trSub ? ` <small class="bg-sub inline">${ctx.trSub('bgWho')}</small>` : ''}</span>${preset ? '' : '<em class="bg-worth"></em>'}<span class="who-chips">${clues.map((c, i) => `<button class="who-chip" data-c="${i}" data-k="${c.k}">${cluePic(c)}${c.how === 'or' ? clueIcon(c.k, c.v[1]) : ''}<span>${text(clueWords(c))}${ctx.translate ? `<small>${clueWords(c)[ctx.lang === 'ru' ? 1 : 0]}</small>` : ''}</span></button>`).join('')}</span>`;
    drawClues(q);
    box.classList.toggle('flat', L.n === 10 && short && (cols === 5 || q.offsetHeight > 160)); // many notes on a short screen: the photos in two rows
    q.querySelectorAll('.who-chip').forEach((c) => { c.onclick = () => { if (!flow.on) check(+c.dataset.c); }; });
    yarn.innerHTML = '';
    // the same cards, other photos
    all.forEach((b, i) => { const c = cards[i]; c.className = 'who-bunny'; c.querySelector('.who-stamp')?.remove(); draw(c.firstChild, b); if (b === target) c.dataset.ok = '1'; else delete c.dataset.ok; });
    if (!preset) { box.classList.remove('deal'); void box.offsetWidth; box.classList.add('deal'); }
    marks();
    lucky.lamp(!preset);
    idle.reset(true);
    if (preset) return;
    // what is new about the clues he says once in her life: one check a round, then none
    const news = L.checks === 1 ? level === 'easy' && 'one' : !L.checks && level !== 'hard' && 'none';
    if (news && !ctx.knows(news)) { ctx.learn(news); shown = true; timers.push(setTimeout(() => lucky.say(WHO_LINES[news === 'one' ? 'whoHow4' : 'whoHow5'][0]), round ? 500 : 3400)); }
    if (L.place && !ctx.knows('place')) timers.push(setTimeout(where, 900));
  }
  // the first clue of place: for a moment the others of that colour are ringed, and the places meant light up
  let down = false;
  function where() {
    if (locked || !L.place) return;
    if (down) return void timers.push(setTimeout(where, 500)); // not under her finger
    ctx.learn('place'); shown = true;
    const i = clues.findIndex((c) => c.k === 'place'), c = clues[i], on = [chip(i)], by = all.map((b, k) => k).filter((k) => all[k].fur === c.v[0]);
    chip(i).classList.add('see');
    for (const k of by) { at(k).classList.add('see'); on.push(at(k)); all.forEach((_, m) => { if (NARROW[c.how](hang[m], hang[k])) { at(m).classList.add('spot'); on.push(at(m)); } }); }
    sfx.tap();
    timers.push(setTimeout(() => on.forEach((e) => e.classList.remove('see', 'spot')), 1600));
  }
  // a stamp comes down on a photo
  const stamp = (el, ok) => { const s = document.createElement('i'); s.className = 'who-stamp ' + (ok ? 'ok' : 'no'); s.textContent = text(ok ? ['НАШЛА!', 'FOUND!'] : ['НЕ ОН!', 'NOPE!']); el.appendChild(s); playSfx(ctx, 'stamp'); };
  // red yarn from every clue to the one who fits them all
  const tie = (el) => {
    const o = board.getBoundingClientRect(), mid = (e, fy) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2 - o.left - board.clientLeft, r.top + r.height * fy - o.top - board.clientTop]; }, [x, y] = mid(el, 0.03);
    yarn.innerHTML = [...q.querySelectorAll('.who-chip')].map((c, i) => { const [a, b] = mid(c, 0.96); return `<path pathLength="1" style="--i:${i}" d="M${a} ${b} Q${(a + x) / 2 + 6} ${(b + y) / 2 + 12} ${x} ${y}"/>`; }).join('') + `<circle cx="${x}" cy="${y}" r="5"/>`;
  };
  // ---- the magnifying glass: it comes to a finger that stays, and goes along with it; then lifting the finger chooses nobody
  let look = null, seen = false;
  const under = (e) => { const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.who-bunny'); return t && box.contains(t) ? t : null; };
  const glass = (e) => {
    const c = under(e), o = stage.getBoundingClientRect(), x = e.clientX - o.left, y = e.clientY - o.top;
    lens.hidden = !c; if (!c) return;
    if (!seen) { seen = true; sfx.tap(); }
    if (look.at !== c) { look.at = c; draw(lens.firstChild, all[+c.dataset.i]); }
    lens.style.left = Math.max(80, Math.min(stage.clientWidth - 80, x)) + 'px'; lens.style.top = Math.max(112, y - 116) + 'px';
  };
  const away = () => { if (look) clearTimeout(look.t); look = null; lens.hidden = true; down = false; };
  box.addEventListener('pointerdown', (e) => { away(); seen = false; down = true; if (flow.on || locked) return; look = { x: e.clientX, y: e.clientY, e, t: setTimeout(() => { if (look) glass(look.e); }, 280) }; });
  box.addEventListener('pointermove', (e) => { if (!look) return; look.e = e; if (seen || Math.hypot(e.clientX - look.x, e.clientY - look.y) > 14) { clearTimeout(look.t); idle.reset(); glass(e); } });
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, away);
  cards.forEach((el, i) => { el.onclick = () => { if (seen) { seen = false; return; } choose(all[i], el); }; });

  // a clue tapped: the bunnies without it step back (tap it again to bring them back)
  function check(i) {
    if (locked) return;
    idle.reset();
    hand.hide();
    // no check left for this one: the note only says that it has felt her finger
    if (!free(i)) { const c = chip(i); c.classList.remove('nod'); void c.offsetWidth; c.classList.add('nod'); sfx.tick(); return; }
    sfx.tap();
    if (!flow.on && !ctx.knows('check')) ctx.learn('check');
    used.add(i);
    if (checks.has(i)) checks.delete(i); else checks.add(i);
    marks();
  }
  function choose(b, el) {
    if (locked || el.classList.contains('out') || el.classList.contains('wrong')) return; // one who is out already: a slip of the finger costs nothing
    idle.reset();
    hand.hide();
    if (fits(b)) {
      locked = true;
      el.classList.add('right');
      box.classList.add('found');
      stamp(el, true); sfx.catch(); tie(el);
      lucky.lamp(false);
      if (flow.on) return; // the demo goes on by itself
      points += worth();
      if (tries || helped) lucky.say(null, 'happy'); else sayOne(lucky, TRICKY_LINES.yay, 'happy');
      hud();
      if (round + 1 >= ROUNDS) {
        ctx.won = points; grown = ctx.grow(points, 'gCase'); round++; hud();
        timers.push(setTimeout(() => { const c = document.createElement('b'); c.className = 'who-closed'; c.textContent = text(['ДЕЛО ЗАКРЫТО', 'CASE CLOSED']); board.appendChild(c); playSfx(ctx, 'stamp'); playSfx(ctx, 'fanfare'); }, 800), ctx.finishSoon(points, 2300, { line: grown }));
      } else timers.push(setTimeout(() => { round++; newRound(); }, 1250));
      return;
    }
    // not this one: the clue it fails shakes, and Lucky says it (a plain one) or sends her back to read
    tries++;
    el.classList.add('wrong');
    stamp(el, false); playSfx(ctx, 'bonk');
    const i = clues.findIndex((c) => !passes(b, c)), c = clues[i], ch = chip(i);
    ch.classList.remove('miss');
    void ch.offsetWidth;
    ch.classList.add('miss');
    marks();
    lucky.say((c.how === 'is' ? WHO_LINES.whoNot[c.k + ':' + c.v[0]] : WHO_LINES.whoRead)[0], 'sad');
  }
  // a hint: while a clue can still be tapped the finger points at it (that is free, and till her first check it comes by
  // itself, three times at most); after that Lucky puts half of the wrong ones aside, and it takes half of the points: only when she asks for
  // it. The last wrong one stays: the choice is hers
  let gone = 0, called = false;
  const point = (aloud = true) => {
    const i = clues.findIndex((_, k) => free(k) && !checks.has(k));
    if (i < 0) return false;
    hand.to(chip(i), false); if (aloud) lucky.say(WHO_LINES.whoHint[0]);
    clearTimeout(gone); timers.push(gone = setTimeout(() => hand.hide(), 2500));
    return true;
  };
  const idle = idleWatch(THINK[level], () => {
    if (locked || flow.on || point()) return;
    const wrong = all.map((_, k) => k).filter((k) => !fits(all[k]) && !at(k).matches('.out, .wrong'));
    if (wrong.length < 2) { if (!wrong.length) hand.to(at(all.indexOf(target)), false); else lucky.say(WHO_LINES.whoRead[0]); return; }
    helped = true;
    shuffle(wrong).slice(0, Math.floor(wrong.length / 2)).forEach((k) => laid.add(k));
    sfx.puff?.();
    marks();
    lucky.say(WHO_LINES.whoOut[0]);
  }, lucky, () => {
    const c = ['call1', 'call2', 'call3'].find((k) => !ctx.knows(k)); // three times in her life, in words once a game; then the lamp only glows
    if (!c || locked || flow.on || ctx.knows('check') || !point(!called)) return false;
    called = true; ctx.learn(c); return true;
  });
  lucky.onAsk(idle.now);
  // the demo: a grey bunny with a bow. On Easy Lucky taps both clues, on Normal the one he may, on Hard he only reads
  async function demo(on) {
    const W = (ms) => wait(demoT, ms);
    const t = { ears: 'up', fur: 'grey', mark: 'plain', thing: 'bow' };
    const fakes = [{ fur: 'grey', thing: 'hat' }, { fur: 'white', thing: 'bow' }, { fur: 'ginger', thing: 'bow' }, { fur: 'grey', thing: 'none' }, { fur: 'brown', thing: 'glasses' },
      { fur: 'white', thing: 'none' }, { fur: 'grey', thing: 'glasses' }, { fur: 'ginger', thing: 'hat' }, { fur: 'brown', thing: 'bow' }];
    L = DEMO[level]; shown = true;
    newRound({ target: t, clues: [{ k: 'fur', how: 'is', v: ['grey'] }, { k: 'thing', how: 'is', v: ['bow'] }], all: shuffle([t, ...fakes.slice(0, L.n - 1).map((f, i) => ({ ears: i % 2 ? 'lop' : 'up', mark: ['plain', 'spots', 'stripe'][i % 3], ...f }))]) });
    const show = async (i, line) => { const can = free(i); await hand.to(chip(i), can); if (!on()) return; if (can) check(i); if (line) lucky.say(line, 'ok', true); };
    lucky.say((L.checks ? WHO_LINES.whoHow1 : WHO_LINES.whoHow5)[0], 'ok', true);
    await W(2600);
    if (!on()) return;
    await show(0, WHO_LINES.whoHow2[0]);
    await W(2800);
    if (!on()) return;
    if (L.checks === 1) { lucky.say(WHO_LINES.whoHow4[0], 'ok', true); await W(2600); if (!on()) return; }
    await show(1);
    if (!on()) return;
    lucky.say(WHO_LINES.whoHow3[0], 'happy', true);
    await W(2200);
    if (!on()) return;
    const el = box.querySelector('[data-ok="1"]');
    await hand.to(el);
    if (!on()) return;
    choose(target, el);
    await W(1600);
  }
  demoOrPlay(ctx, {
    flow, demo, hand, demoT,
    play: (afterDemo) => { round = 0; points = 0; lucky.say(afterDemo ? TRICKY_LINES.yourTurn[0] : WHO_LINES.whoStart[0], afterDemo ? 'happy' : 'ok'); newRound(); },
  });
  peek(() => ({ kind: 'bwho', round, points, target: all.indexOf(target), clues, all, hang, L, worth: worth(), out: cards.slice(0, all.length).map((c) => c.matches('.out, .wrong')) }));
  const cleanup = () => { for (const t of ['pointerup', 'pointercancel']) window.removeEventListener(t, away); away(); timers.forEach(clearTimeout); demoT.forEach(clearTimeout); idle.stop(); hand.stop(); lucky.stop(); };
  return { cleanup, stop: () => { cleanup(); return points; }, inDemo: () => flow.on };
}

// cork: a warm brown with darker and lighter crumbs, the same every time
const CORK = (() => {
  let n = 7; const r = (a, b) => { n = (n * 16807) % 2147483647; return +(a + (n / 2147483647) * (b - a)).toFixed(1); };
  const bits = Array.from({ length: 150 }, (_, i) => `<ellipse cx="${r(4, 156)}" cy="${r(4, 156)}" rx="${r(0.8, 3.4)}" ry="${r(0.7, 2.2)}" fill="${['#8A552B', '#E9B988', '#7B4A24', '#F0C795', '#A96C3C'][i % 5]}" opacity="${r(0.35, 0.8)}" transform="rotate(${r(0, 170)} 80 80)"/>`).join('');
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160">${bits}</svg>`)}") 0 0 / 160px, linear-gradient(#C98F59, #B67B47)`;
})();
const WHO_CSS = `
.who-board { position: relative; display: grid; justify-items: center; gap: 9px; width: min(100%, 384px); padding: 8px 8px 12px; border: 8px solid; border-color: #A8683A #8A5230 #6E3F22 #97603A; border-radius: 18px; background: ${CORK}; box-shadow: 0 14px 26px #1D0F08a6, inset 0 3px 9px #4A270F99; }
.bg-grid.who { gap: 9px 8px; width: min(100%, 352px, calc((100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 356px) * var(--cols) / var(--rows) / var(--ar, 1))); touch-action: none; }
.who-q { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px 8px; width: 100%; }
.who-title { padding: 3px 12px 4px; border-radius: 4px; background: #FFFDF4; box-shadow: 0 2px 4px #3A1F0C66; font-weight: 800; font-size: 16px; color: var(--ink); rotate: -1deg; }
/* the clues: paper notes; one that can be tapped lies on a thicker pad */
.who-chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; width: 100%; margin-top: 4px; }
.who-chip { position: relative; display: inline-flex; align-items: center; gap: 6px; min-height: 48px; padding: 3px 11px 3px 4px; border-radius: 3px 3px 12px 3px; background: #FFF1A6; color: #3E2350; font-size: 15.5px; font-weight: 800; text-align: left; line-height: 1.08; box-shadow: 0 3px 5px #3A1F0C80; rotate: -1.2deg; -webkit-tap-highlight-color: transparent; }
.who-chip:nth-child(2) { background: #FFD0E0; rotate: 1deg; } .who-chip:nth-child(3) { background: #C9EDFF; rotate: -.6deg; } .who-chip:nth-child(4) { background: #D3F3C6; rotate: 1.3deg; }
.who-chip::before, .who-bunny::before { content: ""; position: absolute; z-index: 2; left: 50%; top: -5px; width: 13px; height: 13px; margin-left: -6px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff 0 12%, #FF8A95 22%, #E2313B 60%, #A3141F); box-shadow: 0 3px 3px #3A1F0C99; }
.who-chip.can { box-shadow: 0 4px 0 #0000002e, 0 6px 8px #3A1F0C80; } .who-chip.can:active { translate: 0 3px; box-shadow: 0 1px 0 #0000002e; }
.who-chip.can::after { content: ""; position: absolute; right: -7px; bottom: -7px; width: 23px; height: 23px; border-radius: 50%; background: #fff url(img/icons/hand.webp) center / 76% no-repeat; box-shadow: 0 1px 4px #3A1F0C80; }
.who-chip.miss { animation: shake .4s; box-shadow: 0 0 0 3px #E2313B, 0 3px 5px #3A1F0C80; }
.who-chip.nod { animation: whoNod .28s ease-in-out; } @keyframes whoNod { 30% { transform: rotate(-2.5deg); } 70% { transform: rotate(2.5deg); } }
.who-chip small { display: block; font-size: 11px; font-weight: 650; opacity: .74; }
.who-chip.on { box-shadow: 0 0 0 3.5px #2FA35A, 0 3px 5px #3A1F0C80; }
.who-chip.on::after { content: "✓"; position: absolute; right: -8px; bottom: -8px; display: grid; place-items: center; width: 23px; height: 23px; border-radius: 50%; background: #2FA35A; color: #fff; font-size: 14px; font-weight: 900; }
.who-ic { position: relative; flex: none; width: 41px; height: 41px; border-radius: 9px; overflow: hidden; background: linear-gradient(#86BCC6, #4F8E9E); } .who-ic + .who-ic { margin-left: -2px; }
.who-ic canvas { display: block; width: 100%; height: 100%; }
/* a clue of place: the other one's photo, and an empty place beside, under or above it */
.who-pl { flex: none; display: flex; align-items: center; gap: 3px; } .who-pl.left { flex-direction: row-reverse; } .who-pl.under { flex-direction: column; } .who-pl.above { flex-direction: column-reverse; }
.who-pl .who-ic { width: 32px; height: 32px; border-radius: 5px; box-shadow: 0 0 0 2px #FFFAEE; } .who-pl > i { display: grid; place-items: center; width: 32px; height: 32px; box-sizing: border-box; border: 2.5px dashed #D81B60; border-radius: 6px; background: #ffffffb0; color: #D81B60; font-size: 21px; font-weight: 900; font-style: normal; line-height: 1; }
.who-chip.see { animation: whoNod .5s ease-in-out 3; } .who-bunny.see { box-shadow: 0 0 0 4px #FFD23F, 0 4px 7px #3A1F0C8c; } .who-bunny.spot::after { content: "?"; position: absolute; inset: 0; border-radius: 4px; border: 4px dashed #FF4F93; background: radial-gradient(circle at 78% 80%, #fff 0 13px, #fff0 14px); padding: 0 9% 5% 0; display: grid; place-items: end; color: #D81B60; font-size: 24px; line-height: 1.1; font-weight: 900; }
.who-no::after { content: ""; position: absolute; left: -2px; right: -2px; top: 50%; height: 5px; margin-top: -2px; border-radius: 3px; background: #E2313B; box-shadow: 0 0 0 1.5px #fff; transform: rotate(-42deg); }
/* the photos: a frame, a wall with height lines, the bunny; each hangs on its pin a little its own way */
.who-bunny { position: relative; display: block; aspect-ratio: 60 / 76; padding: 4px 4px 8px; border-radius: 4px; background: #FFFAEE; box-shadow: 0 4px 7px #3A1F0C8c; rotate: var(--t); transform-origin: 50% 0; transition: transform .25s, filter .25s; -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; }
.who-bunny[hidden] { display: none; }
.who-bunny:nth-child(3n+2)::before { background: radial-gradient(circle at 35% 30%, #fff 0 12%, #8FD0FF 22%, #2E7BD6 60%, #174A8C); } .who-bunny:nth-child(3n)::before { background: radial-gradient(circle at 35% 30%, #fff 0 12%, #FFE58A 22%, #F2B01E 60%, #A87300); }
.who-bunny canvas { display: block; width: 100%; height: 100%; object-fit: contain; border-radius: 2px; background: repeating-linear-gradient(#0000 0 15%, #ffffff40 15% 16.5%), linear-gradient(#86BCC6, #4A8797); }
.bg-grid.who.ten .who-bunny:nth-child(9) { grid-column: 2; } /* ten of them: the last two in the middle */
.bg-grid.who.ten.flat { --cols: 5 !important; --rows: 2 !important; } .flat .who-bunny:nth-child(9) { grid-column: auto !important; } .flat .who-stamp { font-size: 12.5px; border-width: 2px; }
.deal .who-bunny { animation: whoDeal .3s calc(var(--i) * 22ms) ease-out backwards; } @keyframes whoDeal { from { transform: translateY(-14px) scale(1.1); } }
.who-bunny.out { filter: brightness(.5) saturate(.7); transform: scale(.93); }
.who-bunny.out::after { content: ""; position: absolute; inset: 6% 4%; background: linear-gradient(to top right, #0000 46.5%, #FF4A55 47% 53%, #0000 53.5%), linear-gradient(to bottom right, #0000 46.5%, #FF4A55 47% 53%, #0000 53.5%); filter: brightness(1.7); }
.who-bunny.wrong { filter: brightness(.62) saturate(.75); transform: rotate(calc(27deg - var(--t))); animation: whoFall .9s cubic-bezier(.3, .8, .4, 1); } .who-bunny.wrong::after { display: none; }
@keyframes whoFall { 0% { transform: none; filter: none; } 18% { transform: none; filter: none; } 45% { transform: rotate(52deg); } 65% { transform: rotate(14deg); } 82% { transform: rotate(33deg); } }
.who-bunny.right { filter: none; z-index: 3; transform: scale(1.14); box-shadow: 0 0 0 4px #37C46B, 0 0 22px 6px #FFE27A, 0 8px 14px #3A1F0C8c; animation: whoHop .5s cubic-bezier(.3, 1.6, .5, 1); } @keyframes whoHop { 40% { transform: scale(1.24) translateY(-6%); } }
.found .who-bunny:not(.right):not(.out):not(.wrong) { filter: brightness(.72); }
.who-stamp { position: absolute; z-index: 2; left: 50%; bottom: 13%; padding: 1px 5px; border: 3px solid; border-radius: 6px; font-style: normal; font-weight: 900; font-size: 15px; letter-spacing: .5px; line-height: 1.15; white-space: nowrap; background: #FFFAEEd9; transform: translateX(-50%) rotate(-14deg); animation: whoStamp .22s ease-in; } .who-stamp.ok { color: #1B8F45; } .who-stamp.no { color: #C9202C; }
@keyframes whoStamp { from { transform: translateX(-50%) rotate(-24deg) scale(3); opacity: 0; } }
.who-yarn { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 4; pointer-events: none; overflow: visible; } .who-yarn path { fill: none; stroke: #D8232F; stroke-width: 2.6; stroke-linecap: round; stroke-dasharray: 1; stroke-dashoffset: 1; filter: drop-shadow(0 2px 1px #3A1F0C80); animation: whoYarn .35s calc(var(--i) * .08s) ease-out forwards; } .who-yarn circle { fill: #D8232F; } @keyframes whoYarn { to { stroke-dashoffset: 0; } }
.who-closed { position: absolute; z-index: 6; left: 50%; top: 50%; padding: 8px 18px; border: 6px solid #C9202C; border-radius: 12px; color: #C9202C; background: #FFFAEEf2; font-size: 31px; font-weight: 900; letter-spacing: 1px; white-space: nowrap; transform: translate(-50%, -50%) rotate(-11deg); box-shadow: 0 10px 26px #1D0F08b3; animation: whoClosed .3s ease-in; } @keyframes whoClosed { from { transform: translate(-50%, -50%) rotate(-24deg) scale(2.8); opacity: 0; } }
/* the magnifying glass over the finger */
.who-lens { position: absolute; z-index: 11; width: 148px; height: 148px; margin: -74px 0 0 -74px; border-radius: 50%; pointer-events: none; background: linear-gradient(#9CCFD8, #5A9BAA); box-shadow: 0 0 0 9px #E0A83A, 0 0 0 12px #8F5E10, 0 14px 26px #1D0F08a6, inset 0 0 16px #1D3A4480; animation: whoLens .16s ease-out; } .who-lens[hidden] { display: none; } @keyframes whoLens { from { transform: scale(.5); opacity: 0; } }
.who-lens::before { content: ""; position: absolute; z-index: -1; left: 88%; top: 82%; width: 60px; height: 19px; border-radius: 6px 10px 10px 6px; background: linear-gradient(#8A5230, #5C3318); transform: rotate(45deg); transform-origin: 0 50%; box-shadow: 0 5px 8px #1D0F0880; }
.who-lens::after { content: ""; position: absolute; left: 17%; top: 10%; width: 34%; height: 17%; border-radius: 50%; background: #ffffff70; transform: rotate(-32deg); }
.who-lens canvas { position: absolute; left: 0; top: -12px; width: 148px; height: 178px; clip-path: circle(74px at 74px 86px); }
.game-hud .who-dots { display: inline-flex; gap: 4px; vertical-align: middle; padding: 0; background: none; box-shadow: none; } .who-dots i { width: 11px; height: 11px; border-radius: 50%; background: #DFC9A6; } .who-dots .on { background: #37C46B; } .who-dots .now { background: #fff; box-shadow: inset 0 0 0 3px #E2313B; }
/* the picture of its button */
.game-item.gb-bwho { background: ${CORK}; box-shadow: inset 0 0 0 5px #8A5230; }
.wc-p { width: 47px; height: 60px; padding: 3px 3px 6px; box-sizing: border-box; border-radius: 3px; background: #FFFAEE; box-shadow: 0 4px 6px #3A1F0C8c; } .wc-p img { display: block; width: 100%; height: 100%; object-fit: cover; background: repeating-linear-gradient(#0000 0 15%, #ffffff40 15% 16.5%), linear-gradient(#86BCC6, #4A8797); }
.wc-p::before { content: ""; position: absolute; left: 50%; top: -5px; width: 11px; height: 11px; margin-left: -6px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff 0 12%, #FF8A95 22%, #E2313B 60%, #A3141F); box-shadow: 0 2px 2px #3A1F0C99; }
.wc-p.p0 { left: 11%; top: 15px; rotate: -5deg; } .wc-p.p1 { left: 38%; top: 24px; rotate: 3deg; } .wc-p.p2 { right: 9%; top: 34px; rotate: -3deg; } .gb-bwho .wc-g { font-size: 58px; left: 47%; top: 34px; line-height: 1; animation: wcG 4.5s ease-in-out infinite; } .gb-bwho .wc-g .em { width: 66px; height: 66px; filter: drop-shadow(0 4px 4px #3A1F0C80); }
@keyframes wcG { 0%, 14%, 100% { transform: translate(-34px, -4px); } 36%, 58% { transform: none; } 80% { transform: translate(-14px, 10px); } }
@media (max-height: 610px) { .who-board { gap: 5px; padding: 5px 5px 8px; border-width: 5px; } .who-chips { gap: 5px; margin-top: 1px; } .who-title { font-size: 14px; padding: 1px 9px; } .who-chip { font-size: 14px; padding-right: 8px; } .who-pl:is(.under, .above) > * { width: 22px; height: 22px; font-size: 15px; } .bg-grid.who { gap: 7px 6px; } .bg-grid.who.ten { --cols: 5 !important; --rows: 2 !important; } .bg-grid.who.ten .who-bunny:nth-child(9) { grid-column: auto; } .who-stamp { font-size: 12px; border-width: 2px; } }
`;
const wall = () => `${['ginger-up-plain', 'grey-lop-spots', 'white-up-stripe'].map((n, i) => `<i class="wc-p p${i}"><img src="img/who/${n}.webp" alt="" draggable="false"></i>`).join('')}<i class="wc-g">🔎</i>`;

// target: three stars at it, two from 55 % of it; how: a "How to play" demo; heart: the points hearts are counted against
export const DETECTIVE = {
  id: 'bwho', emoji: '🔎', brain: true, how: true, energy: 2, great: 24, target: { easy: 1100, normal: 1100, hard: 1100 }, heart: { easy: 1000, normal: 1050, hard: 1100 }, place: (n) => ['gCase', n + 1],
  needs: WHO_PICS, card: wall, css: WHO_CSS, run: runWho,
};
