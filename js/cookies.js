// Cookie Code: a tray of nine cookies follows a rule, one place is empty, and she makes the cookie that belongs there:
// a shape, an icing, sprinkles. It changes in its place with every tap, and nothing is judged until she says Bake! Then
// the rule is shown as a picture and the cookie goes into the jar for the friends. No clock. Six trays a game: a jar. The
// jars are counted; a full one with three stars makes the next one a little harder, and worth more. The trays and what
// makes one fair are in js/cookierules.js.
import { SPRITES } from './sprites.js';
import { peek, playSfx } from './arcade.js';
import { ready, tag } from './gamekit.js';
import { luckyCorner, coach, idleWatch, THINK } from './tricky.js';
import { makeGame, shown, FEATURES, VALUES, SHAPES, ICINGS } from './cookierules.js';

export const COOKIES_LINES = {
  ckStart: [['Одной печеньки не хватает. Испечём?', 'One cookie is missing. Shall we bake it?']],
  ckYes: [['Вот она! Тёпленькая!', 'There it is! Nice and warm!'], ['Код взломан!', 'Code cracked!'], ['Мм, точно она!', "Mmm, that's the one!"]],
  ckDrool: [['Как пахнет! Нет-нет, это для друзей.', "It smells so good! No, no, it's for our friends."], ['Одну крошечку? Нет. Держусь!', 'Just one crumb? No. I can do this!'], ['Я не ем. Я только нюхаю!', "I'm not eating. I'm only sniffing!"]],
  ckNo: [['Снюх-снюх… Пахнет не так.', "Sniff, sniff… That doesn't smell right."], ['Хм. Что-то тут не то!', 'Hmm. Something is off here!'], ['Нос говорит: почти!', 'My nose says: almost!']],
  ckShow: [['Смотри, вот в чём секрет!', "Look, here's the secret!"]],
  ckHint: [['Видишь, что тут повторяется?', 'Can you see the pattern?']],
  ckAll: [['Полная банка! Зовём друзей!', 'The jar is full! Call our friends!']],
};
const TRAYS = 6, FRIENDS = ['bunny', 'kitten', 'mouse', 'hedgehog', 'chick', 'duck'];

// ---------- the pictures ----------
const has = (n) => !!SPRITES.games?.[n], file = (n) => `img/games/${n}.webp`;
const COLOR = { pink: ['#FF7DB2', '#FFB9D6'], choco: ['#5E321D', '#93603F'], mint: ['#7FD9C0', '#C4F3E5'], lemon: ['#FFDD4A', '#FFF3AE'] };
// the outlines, 100×100: for the rule's picture, and for whole cookies while the rendered ones are missing
const OUT = {
  round: '<circle cx="50" cy="50" r="38"/>', square: '<rect x="14" y="14" width="72" height="72" rx="15"/>',
  heart: '<path d="M50 86C20 64 11 49 11 34 11 20 21 12 32 12c8 0 14 4 18 11 4-7 10-11 18-11 11 0 21 8 21 22 0 15-9 30-39 52Z"/>',
  star: '<path d="M50 9 62 36 91 39 69 58 76 87 50 72 24 87 31 58 9 39 38 36Z" stroke-width="9" stroke-linejoin="round"/>',
  flower: '<path d="M50 50m0-20a16 16 0 1 1 17 10 16 16 0 1 1 0 20 16 16 0 1 1-17 10 16 16 0 1 1-17-10 16 16 0 1 1 0-20 16 16 0 1 1 17-10Z" stroke-width="8" stroke-linejoin="round"/>',
};
const drawn = (s, i) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#DB9A4E" stroke="#DB9A4E">${OUT[s]}</g><g transform="translate(50 50) scale(.8) translate(-50 -50)" fill="${COLOR[i][0]}" stroke="${COLOR[i][0]}">${OUT[s]}</g></svg>`);
const cookie = (s, i) => (has(`ck-${s}-${i}`) ? file(`ck-${s}-${i}`) : drawn(s, i));
const PEARL = has('ck-dot') ? file('ck-dot') : 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#fff" stroke="#6B3A5E" stroke-width="3"/></svg>');
// one to three pearls lie so that they can be counted at a glance
const pearls = (n) => Array.from({ length: 3 }, (_, k) => `<img class="ck-p" src="${PEARL}" alt="" draggable="false"${k < n ? '' : ' hidden'}>`).join('');
const whole = (x, cls = '') => `<span class="ck ${cls}" data-n="${x.dots || 0}" data-s="${x.shape}"><img class="ck-b" src="${cookie(x.shape, x.icing)}" alt="" draggable="false" decoding="sync">${pearls(x.dots)}</span>`;

// ---------- the rule as a picture ----------
// A little tray with only the thing the rule is about, and what belongs together lit one after another. ask: the place
// of her cookie is a question mark (Lucky's hint)
const SPOT = [18, 50, 82], at = (c) => [SPOT[c % 3], SPOT[Math.floor(c / 3)]];
const LIT = ['#FFC93A', '#FF7DB2', '#4FC3A1'];
function mark(f, v, [x, y]) {
  if (f === 'shape') return `<g transform="translate(${x} ${y}) scale(.25) translate(-50 -50)" fill="#D08A3E" stroke="#D08A3E">${OUT[v]}</g>`;
  if (f === 'icing') return `<circle cx="${x}" cy="${y}" r="10.5" fill="${COLOR[v][0]}" stroke="#5B3A2A" stroke-opacity=".35"/><path d="M${x - 6} ${y - 3}a7 7 0 0 1 6-4" fill="none" stroke="${COLOR[v][1]}" stroke-width="2.4" stroke-linecap="round"/>`;
  const P = { 1: [[0, 0]], 2: [[-5.9, 0], [5.9, 0]], 3: [[0, -5.6], [-6, 4.9], [6, 4.9]] }[v];
  return P.map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="4.7" fill="#fff" stroke="#6B3A5E" stroke-width="1.6"/>`).join('');
}
export function rulePic(r, hole, ask = false) {
  const lines = shown(r), out = [];
  const sign = (c, d, t, i) => { const [x, y] = at(c), [a, b] = at(d); return `<text x="${(x + a) / 2}" y="${(y + b) / 2}" class="ck-sg" style="--i:${i}">${t}</text>`; };
  lines.forEach((l, i) => {
    const c = LIT[i % 3], p = l.map(at), go = `style="--i:${i}"`, down = r.dir === 'col';
    if (r.kind === 'check' || r.kind === 'ring') { out.push(`<g ${go} class="ck-gr" fill="${c}">${p.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15.5"/>`).join('')}</g>`); return; }
    const [a, b] = [p[0], p.at(-1)];
    if (r.kind === 'twins') { // an arch from one to its twin
      const [mx, my] = down ? [a[0] - 17, 50] : [50, a[1] - 17];
      out.push(`<g ${go} class="ck-gr" fill="${c}"><circle cx="${a[0]}" cy="${a[1]}" r="15"/><circle cx="${b[0]}" cy="${b[1]}" r="15"/></g><path ${go} class="ck-ln thin" pathLength="1" d="M${a} Q${mx} ${my} ${b}" stroke="${c}"/>`); return;
    }
    out.push(`<path ${go} class="ck-ln" pathLength="1" d="M${a} L${b}" stroke="${c}"/>`);
    if (r.kind === 'step') { const t = down ? '▾' : '▸'; out.push(sign(l[0], l[1], t, i), sign(l[1], l[2], t, i)); }
    if (r.kind === 'sum') { const t = r.how === 'end' ? ['+', '='] : down ? ['▾', '▴'] : ['▸', '◂']; out.push(sign(l[0], l[1], t[0], i), sign(l[1], l[2], t[1], i)); }
  });
  const cells = r.g.map((v, c) => (c === hole && ask ? '' : mark(r.f, v, at(c)))).join(''), [x, y] = at(hole);
  return `<svg class="ck-rp k-${r.kind}" viewBox="0 0 100 100">${out[0].includes('ck-') ? out.filter((s) => !s.startsWith('<text')).join('') : ''}${cells}${out.filter((s) => s.startsWith('<text')).join('')}
    <circle class="ck-me" cx="${x}" cy="${y}" r="15.5"/>${ask ? `<text class="ck-q" x="${x}" y="${y}">?</text>` : ''}</svg>`;
}

// ---------- the game ----------
function run(ctx) {
  const { stage, sfx, level } = ctx, timers = [], later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const step = ctx.step, trays = makeGame(level, step), W = 200 + step * 20, first = !ctx.at && !ctx.knows('bake');
  ctx.more = W / 200;
  let n = 0, points = 0, t = null, mine = null, wrong = 0, hints = 0, asked = new Set(), busy = true, over = false, sheet = null, last = [0, ''], got = [], grown = '';
  stage.innerHTML = `<div class="bg-wrap ck-wrap"><div class="ck-place"></div>
    <div class="ck-work"><div class="ck-rows"></div><button class="ck-bake"><span>${ctx.L(['Испечь!', 'Bake!'])}${ctx.sub(['Испечь!', 'Bake!']) ? `<small>${ctx.sub(['Испечь!', 'Bake!'])}</small>` : ''}</span><em></em></button><button class="ck-rule" hidden></button></div></div>
    <div class="ck-jar${has('ck-jar') ? '' : ' drawn'}"><div class="ck-in"></div>${has('ck-jar') ? `<img src="${file('ck-jar')}" alt="" draggable="false">` : ''}<b class="ck-no">${ctx.at + 1}</b></div><div class="ck-note" hidden></div>`;
  const $ = (s) => stage.querySelector(s), place = $('.ck-place'), rows = $('.ck-rows'), bake = $('.ck-bake'), rule = $('.ck-rule'), jar = $('.ck-jar'), inside = $('.ck-in'), note = $('.ck-note');
  const lucky = luckyCorner(ctx), hand = coach(ctx), nose = $('.bg-lucky');
  // he doesn't talk all the time, and not twice the same
  const tell = (list, face = 'ok', must = false) => {
    const now = Date.now(), pool = list.filter((p) => p[1] !== last[1]), p = (pool.length ? pool : list)[Math.floor(Math.random() * (pool.length || list.length))];
    if (!must && now - last[0] < 9000) return lucky.say(null, face);
    last = [now, p[1]]; lucky.say(p, face);
    if (!note.hidden) lucky.hush(); // the open rule stands where his bubble comes: she only hears him
  };
  const acts = (cls, ms) => { nose.classList.remove(cls); void nose.offsetWidth; nose.classList.add(cls); later(ms, () => nose.classList.remove(cls)); };
  const worth = () => W / [1, 2, 4][Math.min(2, wrong + hints)];
  const pill = () => ctx.info(`⭐ ${points} &nbsp;<span class="ck-dots">${trays.map((_, i) => `<i class="${i < n ? 'on' + (got[i] ? ' all' : '') : i === n ? 'now' : ''}"></i>`).join('')}</span>`);
  const cell = () => sheet.querySelector('.ck-cell.mine'), lacks = () => t.rules.map((r) => r.f).filter((f) => mine[f] === undefined);

  // ---- her cookie, as it is now: dough till it has a shape, bare till it has an icing
  function show(pop) {
    const c = cell(), s = mine.shape, i = mine.icing, img = c.querySelector('.ck-b'), src = cookie(s || 'round', i || 'lemon');
    c.classList.toggle('dough', !s); c.classList.toggle('raw', !i); c.classList.toggle('dotted', !!mine.dots);
    c.querySelector('.ck-ball').style.setProperty('--c', i ? COLOR[i][0] : '#EBCB9B');
    if (!img.src.endsWith(src)) img.src = src;
    const k = c.querySelector('.ck'); k.dataset.n = mine.dots || 0; k.dataset.s = s || 'round';
    k.querySelectorAll('.ck-p').forEach((p, j) => { p.hidden = j >= (mine.dots || 0); });
    if (pop) { k.classList.remove('pop'); void k.offsetWidth; k.classList.add('pop'); }
    rows.querySelectorAll('.ck-opt').forEach((b) => b.classList.toggle('on', String(mine[b.dataset.f]) === b.dataset.v));
    rows.querySelectorAll('.ck-row').forEach((b) => b.classList.toggle('todo', mine[b.dataset.f] === undefined));
    bake.classList.toggle('ready', !lacks().length);
    bake.querySelector('em').textContent = '+' + worth();
  }
  function choose(f, v, b) {
    if (busy || b?.classList.contains('no')) return;
    idle.reset();
    if (mine[f] === v) { sfx.tap(); return show(true); }
    mine[f] = v;
    if (f === 'shape') sfx.pop(); else if (f === 'icing') sfx.bubble(); else playSfx(ctx, 'note', 560 + v * 130);
    show(true);
    hand.hide(); if (!lacks().length && first && !ctx.knows('bake')) hand.to(bake, false); // the first time: now this button
  }

  // ---- a tray slides in
  const look = { shape: (v) => `<img class="ck-raw" src="${cookie(v, 'lemon')}" alt="" draggable="false">`, icing: (v) => `<i class="ck-bowl" style="--c:${COLOR[v][0]};--l:${COLOR[v][1]}"></i>`, dots: (v) => `<span class="ck-dish" data-n="${v}">${pearls(v)}</span>` };
  function next() {
    t = trays[n]; mine = { ...t.set }; wrong = 0; hints = 0; asked = new Set();
    const old = sheet;
    if (old) { old.classList.add('out'); later(380, () => old.remove()); }
    sheet = document.createElement('div');
    sheet.className = `ck-sheet${has('ck-tray') ? '' : ' drawn'}${old ? ' in' : ''}`;
    sheet.innerHTML = t.grid.map((x, i) => `<span class="ck-cell${i === t.hole ? ' mine' : ''}">${i === t.hole ? `<i class="ck-ball">?</i>${whole({ shape: 'round', icing: 'lemon', dots: 0 })}` : whole(x)}</span>`).join('');
    place.appendChild(sheet);
    stage.querySelector('.ck-wrap').style.setProperty('--rows', t.rules.length);
    rows.innerHTML = t.rules.map(({ f }) => `<div class="ck-row" data-f="${f}">${VALUES[f].map((v) => `<button class="ck-opt" data-f="${f}" data-v="${v}">${look[f](v)}</button>`).join('')}</div>`).join('');
    rows.querySelectorAll('.ck-opt').forEach((b) => { const f = b.dataset.f, v = f === 'dots' ? +b.dataset.v : b.dataset.v; b.onclick = () => choose(f, v, b); });
    rule.hidden = true; note.hidden = true; stage.classList.remove('ck-done'); busy = false;
    show(); pill(); lucky.lamp(true); idle.reset(true);
    // the very first tray: a finger shows the empty place, goes along the first row (it stops at none of them) and away
    if (!n && first) later(1300, async () => {
      const row = rows.querySelector('.ck-row').children, me = t, ok = () => me === t && !busy && lacks().length === t.rules.length;
      for (const [el, tap] of [[cell(), true], [row[0], false], [row[row.length - 1], false]]) if (ok()) await hand.to(el, tap);
      if (ok()) hand.hide();
    });
  }

  // ---- into the oven
  // what is still to choose shakes: "Bake!" too early, or a tap on the empty place (the first finger taps it)
  const urge = (miss) => { sfx.tap(); miss.forEach((f) => { const r = rows.querySelector(`[data-f="${f}"]`); r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); }); };
  place.addEventListener('click', (e) => { if (!busy && e.target.closest('.ck-cell.mine') && lacks().length) { idle.reset(); urge(lacks()); } });
  function intoOven() {
    if (busy) return;
    const miss = lacks();
    if (miss.length) { urge(miss); return; }
    busy = true; hand.hide(); idle.reset(); lucky.lamp(false); if (!ctx.knows('bake')) ctx.learn('bake');
    const c = cell(); c.classList.add('baking'); playSfx(ctx, 'whirr');
    later(620, () => {
      c.classList.remove('baking'); c.classList.add('baked'); sfx.ding(); playSfx(ctx, 'puff'); steam(c);
      const bad = t.rules.map((r) => r.f).filter((f) => mine[f] !== t.want[f]);
      later(260, () => (bad.length ? off(bad[0]) : right()));
    });
  }
  const steam = (c) => { for (let k = 0; k < 3; k++) { const s = document.createElement('i'); s.className = 'ck-steam'; s.style.setProperty('--k', k); c.appendChild(s); later(900, () => s.remove()); } };
  function right() {
    points += worth(); got[n] = worth() === W; sfx.levelup(); cell().classList.add('yes'); drool();
    tell(n % 2 ? COOKIES_LINES.ckDrool : COOKIES_LINES.ckYes, 'happy');
    done();
  }
  const drool = () => { acts('drool', 1700); };
  // he sniffs at it: one thing is wrong, and that one shakes. Everything else stays as she made it
  function off(f) {
    wrong++; playSfx(ctx, 'sniff'); acts('sniffs', 900);
    const c = cell(), b = rows.querySelector(`.ck-opt[data-f="${f}"][data-v="${mine[f]}"]`), r = b.closest('.ck-row');
    if (wrong >= (t.rules.length > 2 ? 3 : 2)) { // three things at once: one more try
      tell(COOKIES_LINES.ckShow, 'ok', true); later(700, () => { mine = { ...t.want }; show(true); playSfx(ctx, 'magic'); c.classList.add('yes'); done(); }); return; }
    tell(COOKIES_LINES.ckNo, 'sad');
    later(480, () => {
      sfx.bonk(); c.classList.remove('baked'); c.classList.add('oops'); r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); b.classList.add('no');
      later(520, () => { c.classList.remove('oops'); mine[f] = undefined; busy = false; show(true); lucky.lamp(true); });
    });
  }
  // the rule as pictures in the place of the trays; it goes on by itself, or with a tap
  function done() {
    note.hidden = true; n++; if (n >= TRAYS) { ctx.won = points; grown = ctx.grow(points, 'gJar'); } pill();
    let gone = false;
    const go = () => {
      if (gone) return; gone = true;
      fly(() => { if (n < TRAYS) next(); else party(); });
    };
    later(420, () => { rule.innerHTML = t.rules.map((r) => rulePic(r, t.hole)).join(''); rule.hidden = false; stage.classList.add('ck-done'); rule.onclick = () => { sfx.tap(); go(); }; });
    later(3400, go);
  }
  // her cookie flies into the jar
  function fly(then) {
    const c = cell().querySelector('.ck'), a = c.getBoundingClientRect(), b = inside.getBoundingClientRect(), k = n - 1, spot = [[0.3, 0.8], [0.68, 0.8], [0.5, 0.58], [0.26, 0.42], [0.72, 0.4], [0.48, 0.2]][k];
    const dx = b.left + b.width * spot[0] - (a.left + a.width / 2), dy = b.top + b.height * spot[1] - (a.top + a.height / 2), s = (b.width * 0.52) / a.width;
    playSfx(ctx, 'whoosh'); cell().classList.add('gone'); sheet.classList.add('fly');
    c.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.5}px, ${dy * 0.35 - 90}px) scale(${(1 + s) / 2}) rotate(160deg)`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(${(k % 2 ? 20 : -14) + 360}deg)` }], { duration: 480, easing: 'ease-in', fill: 'forwards' });
    later(470, () => {
      const x = document.createElement('span'); x.className = 'ck-j'; x.style.cssText = `left:${spot[0] * 100}%;top:${spot[1] * 100}%;rotate:${k % 2 ? 20 : -14}deg`; x.innerHTML = whole(t.want); inside.appendChild(x); c.style.visibility = 'hidden';
      sfx.bonk(); jar.classList.remove('got'); void jar.offsetWidth; jar.classList.add('got'); then();
    });
  }
  // the jar is full: six friends, a cookie for each
  function party() {
    over = true; busy = true; stage.classList.add('ck-end'); tell(COOKIES_LINES.ckAll, 'happy', true); playSfx(ctx, 'fanfare');
    const p = document.createElement('div'); p.className = 'ck-party';
    p.innerHTML = FRIENDS.map((f, i) => `<span style="--i:${i}"><i>${tag(has('fr-' + f) ? file('fr-' + f) : ['🐰', '🐱', '🐭', '🦔', '🐥', '🦆'][i])}</i>${whole(trays[i].want)}</span>`).join('');
    stage.appendChild(p);
    [...p.children].forEach((_, i) => later(500 + i * 170, () => { inside.children[0]?.remove(); playSfx(ctx, 'crunch'); }));
    timers.push(ctx.finishSoon(points, 2700, { line: grown }));
  }

  // ---- Lucky's hint: the rule about one of the things as a picture, her place in it a question. It takes half, so it
  // comes only when she asks for it. The picture is as large as the free place under Bake
  const idle = idleWatch(THINK[level] || THINK.normal, () => {
    if (busy || over) return;
    const left = t.rules.filter((r) => mine[r.f] !== t.want[r.f]), r = left.find((x) => !asked.has(x.f)) || left[0];
    if (!r) return hand.to(bake, false);
    if (asked.has(r.f)) { hints = Math.max(hints, 2); show(); return hand.to(rows.querySelector(`[data-f="${r.f}"][data-v="${t.want[r.f]}"]`), false); }
    asked.add(r.f); hints = Math.max(1, hints); playSfx(ctx, 'magic');
    note.innerHTML = rulePic(r, t.hole, true); note.hidden = false; show(); lucky.say(null, 'ok'); lucky.hush(); ctx.speak?.(COOKIES_LINES.ckHint[0]);
    note.style.width = Math.max(78, Math.min(136, stage.getBoundingClientRect().bottom - parseFloat(getComputedStyle(note).bottom) - bake.getBoundingClientRect().bottom - 9)) + 'px';
    const row = rows.querySelector(`[data-f="${r.f}"]`); row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake');
  }, lucky);
  lucky.onAsk(idle.now);
  bake.onclick = intoOven;
  ready([...SHAPES.flatMap((s) => ICINGS.map((i) => cookie(s, i))), PEARL].filter((f) => f.endsWith('.webp')));
  next(); tell(COOKIES_LINES.ckStart, 'ok', true);
  peek(() => ({ kind: 'cookies', n, points, busy, over, tray: t, mine, wrong, hints, worth: worth() }));
  const cleanup = () => { timers.forEach(clearTimeout); idle.stop(); hand.stop(); lucky.stop(); };
  return { cleanup, stop: () => { cleanup(); return points; } };
}

// ---------- the card's film and the picture of its button ----------
const film = () => {
  const row = (s, i, k) => [0, 1, 2].map((j) => `<span class="ckd-c" style="left:${14 + j * 38}px;top:${10 + k * 48}px">${j === 2 && k ? '<i class="ckd-hole"></i><i class="ckd-new">' + whole({ shape: s, icing: i, dots: 0 }) + '</i>' : whole({ shape: s, icing: i, dots: 0 })}</span>`).join('');
  return `<span class="ckd-sheet"></span>${row('heart', 'pink', 0)}${row('star', 'mint', 1)}${['heart', 'star', 'round'].map((s, j) => `<span class="ckd-o o${j}">${whole({ shape: s, icing: ['pink', 'mint', 'lemon'][j], dots: 0 })}</span>`).join('')}<span class="gd-hand">👆</span>`;
};
const button = (me) => `<i class="ckc-sheet"></i>${[['heart', 'pink', 1], ['heart', 'mint', 2], ['star', 'pink', 1]].map(([shape, icing, dots], i) => `<i class="ckc-c c${i}">${whole({ shape, icing, dots })}</i>`).join('')}<i class="ckc-c c3 ckc-hole"></i>${me('happy')}<i class="ckc-drop"></i>`;

const CSS = `
/* a cookie with its pearls: they are placed for its shape */
.ck { position: relative; display: block; width: 100%; aspect-ratio: 1; } .ck img { display: block; pointer-events: none; }
.ck-b { width: 100%; height: 100%; } .ck-p { position: absolute; width: 21%; left: 39.5%; top: 39.5%; } .ck-p[hidden] { display: none !important; }
.ck[data-n="2"] .ck-p:nth-of-type(2), .ck-dish[data-n="2"] .ck-p:nth-of-type(1) { left: 25%; } .ck[data-n="2"] .ck-p:nth-of-type(3), .ck-dish[data-n="2"] .ck-p:nth-of-type(2) { left: 54%; }
.ck[data-n="3"] .ck-p:nth-of-type(2), .ck-dish[data-n="3"] .ck-p:nth-of-type(1) { top: 24%; } .ck[data-n="3"] .ck-p:nth-of-type(3), .ck-dish[data-n="3"] .ck-p:nth-of-type(2) { left: 25%; top: 50%; } .ck[data-n="3"] .ck-p:nth-of-type(4), .ck-dish[data-n="3"] .ck-p:nth-of-type(3) { left: 54%; top: 50%; }
.ck[data-s="heart"] .ck-p { margin-top: -4%; } .ck[data-s="star"] .ck-p { margin-top: 2%; }

.g-cookies { --r: 58px; --bk: 56px; } @media (max-height: 740px) { .g-cookies { --r: 50px; --bk: 50px; } } @media (max-height: 610px) { .g-cookies { --r: 45px; --bk: 46px; } }
.ck-wrap { --rows: 1; --s: min(100%, 372px, calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 172px - var(--rows) * (var(--r) + 6px) - var(--bk))); gap: 8px; }
.ck-place { position: relative; width: var(--s); aspect-ratio: 1; flex: none; }
.ck-sheet { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 2.5%; padding: 7.5%; background: center / 100% 100% no-repeat; filter: drop-shadow(0 10px 14px #1D0F0880); }
.ck-sheet:not(.drawn) { background-image: url(img/games/ck-tray.webp); }
.ck-sheet.drawn { border-radius: 13%/13%; background: linear-gradient(150deg, #8FA2C2, #6D80A6); box-shadow: inset 0 0 0 9px #B9C8E2, inset 0 0 0 11px #5B6D92; }
.ck-sheet.in { animation: ckIn .38s cubic-bezier(.2, 1.1, .4, 1); } .ck-sheet.out { animation: ckOut .38s ease-in forwards; }
@keyframes ckIn { from { transform: translateX(110vw) rotate(8deg); } } @keyframes ckOut { to { transform: translateX(-110vw) rotate(-8deg); } }
.ck-cell { position: relative; display: grid; place-items: center; }
/* the place of her cookie */
.ck-cell.mine::before { content: ""; position: absolute; inset: 3%; border-radius: 50%; border: 3px dashed #FFF3C4; background: #2E3A5A59; animation: ckAsk 1.8s ease-in-out infinite; }
@keyframes ckAsk { 50% { background: #FFE27A66; } }
.ck-ball { position: absolute; inset: 17%; display: none; place-items: center; border-radius: 47% 53% 51% 49% / 52% 48% 53% 47%; background: radial-gradient(circle at 35% 28%, #ffffffb0, #fff0 42%), var(--c, #EBCB9B); box-shadow: inset -3px -5px 0 #6b3a1e26, 0 3px 5px #1D0F0859; color: #fff; font-weight: 900; font-size: 27px; line-height: 1; font-style: normal; text-shadow: 0 2px 0 #6b3a1e80; }
.ck-cell.mine.dotted .ck-ball { padding-bottom: 22%; font-size: 22px; }
.ck-cell.dough .ck-ball { display: grid; } .ck-cell.dough .ck-b { visibility: hidden; } .ck-cell.dough .ck-p { translate: 0 70%; scale: .75; z-index: 1; }
.ck-cell.raw .ck-b, .ck-raw { filter: saturate(.34) brightness(1.13) contrast(.92); }
.ck-cell.mine .ck { transition: scale .2s; } .ck-cell.mine:not(.baked):not(.dough) .ck { scale: .9; }
.ck.pop { animation: ckPop .32s cubic-bezier(.3, 1.7, .5, 1); } @keyframes ckPop { from { transform: scale(.72) rotate(-8deg); } 55% { transform: scale(1.12) rotate(3deg); } }
.ck-cell.baking::after { content: ""; position: absolute; inset: -12%; border-radius: 50%; background: radial-gradient(#FFB03Acc, #FF7A1A80 45%, #ff7a1a00 70%); animation: ckHeat .62s ease-in-out; } @keyframes ckHeat { from { opacity: 0; scale: .6; } 60% { opacity: 1; scale: 1.15; } }
.ck-cell.baking .ck { animation: ckBake .1s linear infinite alternate; } @keyframes ckBake { from { transform: translate(-1.5px, 1px) scale(.95); } to { transform: translate(1.5px, -1px) scale(.98); } }
.ck-cell.baked .ck { scale: 1.06; animation: ckRise .5s cubic-bezier(.3, 1.9, .5, 1); } @keyframes ckRise { from { transform: scale(.7, .5); } 60% { transform: scale(1.12, 1.18); } }
.ck-cell.yes::before { border-color: #7BE08F; border-style: solid; background: #7BE08F80; animation: none; scale: 1.12; } .ck-cell.gone::before { opacity: 0; } .ck-cell.gone { z-index: 5; } .ck-sheet.fly { z-index: 12; }
.ck-cell.oops .ck { animation: ckNo .16s ease-in-out 3 alternate; } @keyframes ckNo { from { transform: rotate(-9deg); } to { transform: rotate(9deg); } }
.ck-steam { position: absolute; left: calc(24% + var(--k) * 22%); top: 10%; width: 22%; aspect-ratio: 1; border-radius: 50%; background: #fffc; opacity: 0; animation: ckSteam .85s calc(var(--k) * 70ms) ease-out; } @keyframes ckSteam { from { opacity: .95; transform: scale(.5); } to { opacity: 0; transform: translateY(-190%) scale(2); } }

/* what she makes it from */
.ck-work { position: relative; display: grid; gap: 7px; width: min(100%, 372px); }
.ck-rows { display: grid; gap: 6px; }
.ck-row { display: flex; justify-content: center; height: var(--r); padding: 0 6px; border-radius: 18px; background: linear-gradient(#FFF6E6, #F3DFC1); box-shadow: 0 4px 0 #B98C5C, 0 8px 14px #1D0F0859; }
.ck-row.todo { box-shadow: 0 4px 0 #B98C5C, 0 0 0 3px #FFD23F, 0 8px 14px #1D0F0859; } .ck-row.shake { animation: shake .4s; }
.ck-opt { position: relative; flex: 1 1 0; max-width: 78px; height: 100%; display: grid; place-items: center; padding: 0; border-radius: 15px; background: none; -webkit-tap-highlight-color: transparent; touch-action: manipulation; transition: transform .12s; }
.ck-opt > * { height: calc(var(--r) - 10px); width: auto; aspect-ratio: 1; } .ck-opt:active { transform: scale(.9); }
.ck-opt.on { background: #FF5FA2; box-shadow: inset 0 -3px 0 #C93A7C; } .ck-opt.on > * { transform: translateY(-1px) scale(1.04); }
.ck-opt.no { opacity: .38; } .ck-opt.no::after { content: ""; position: absolute; left: 14%; right: 14%; top: 50%; height: 5px; margin-top: -2px; border-radius: 3px; background: #E2313B; rotate: -38deg; }
.ck-bowl { display: block; border-radius: 50%; background: radial-gradient(circle at 50% 50%, #0000 0 56%, #FFFFFF 58% 66%, #D9CFE2 70%), radial-gradient(circle at 36% 30%, var(--l) 0 9%, #0000 22%), radial-gradient(circle at 56% 60%, #0000 0 17%, var(--l) 19% 22%, #0000 25%), var(--c); box-shadow: 0 2px 3px #3A20124d; scale: .92; }
.ck-dish { position: relative; display: block; border-radius: 50%; background: radial-gradient(#C79BB6 0 52%, #FFFFFF 56% 64%, #D9CFE2 70%); box-shadow: 0 2px 3px #3A20124d; scale: .92; } .ck-dish .ck-p { width: 23%; left: 38.5%; top: 38.5%; }
.ck-bake { display: flex; align-items: center; justify-content: center; gap: 12px; justify-self: center; min-width: 210px; height: var(--bk); padding: 0 22px; border-radius: 20px; background: linear-gradient(#C9B39A, #A98F74); color: #fff; font-size: 21px; font-weight: 900; line-height: 1.05; box-shadow: 0 5px 0 #7D654D, 0 10px 16px #1D0F0866; transition: transform .1s, box-shadow .1s; -webkit-tap-highlight-color: transparent; }
.ck-bake small { display: block; font-size: 11.5px; font-weight: 700; opacity: .92; } .ck-bake em { font-style: normal; font-size: 14px; padding: 4px 9px; border-radius: 11px; background: #ffffffd9; color: #8A5A00; }
.ck-bake.ready { background: linear-gradient(#FFA23A, #F0640F); box-shadow: 0 5px 0 #AE3F00, 0 0 22px 4px #FF9A3A80, 0 10px 16px #1D0F0866; text-shadow: 0 2px 2px #8a310080; } .ck-bake.ready em { text-shadow: none; } .ck-bake:active { transform: translateY(4px); box-shadow: 0 1px 0 #AE3F00; }
/* the rule: a floured sheet of paper over the trays */
.ck-rule { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 4px; padding: 6px; border-radius: 20px; background: #FFFBEF; box-shadow: 0 6px 0 #D9C6A0, 0 12px 18px #1D0F0880; animation: ckPaper .3s cubic-bezier(.3, 1.5, .5, 1); } .ck-rule[hidden] { display: none; } @keyframes ckPaper { from { transform: scale(.8); opacity: 0; } }
.ck-done .ck-rows, .ck-done .ck-bake { visibility: hidden; }
.ck-rp { flex: 0 1 auto; height: 100%; max-width: 33%; aspect-ratio: 1; overflow: visible; } .ck-rp:only-child { max-width: 60%; } .ck-rp + .ck-rp { border-left: 0; }
.ck-ln { fill: none; stroke-width: 28; stroke-linecap: round; stroke-opacity: .55; stroke-dasharray: 1.4 3; stroke-dashoffset: 1.45; animation: ckLine .36s calc(var(--i) * .3s + .15s) ease-out forwards; } .ck-ln.thin { stroke-width: 5; stroke-opacity: 1; }
@keyframes ckLine { to { stroke-dashoffset: 0; } }
.ck-gr { opacity: 0; transform-origin: 50px 50px; animation: ckGr .36s calc(var(--i) * .3s + .15s) ease-out forwards; } @keyframes ckGr { from { transform: scale(.85); } to { opacity: .55; } }
.ck-sg { font: 900 11px/1 ui-rounded, system-ui; fill: #7A3A62; text-anchor: middle; dominant-baseline: central; opacity: 0; animation: ckSg .2s calc(var(--i) * .3s + .4s) forwards; paint-order: stroke; stroke: #FFFBEF; stroke-width: 3px; } @keyframes ckSg { to { opacity: 1; } }
.ck-me { fill: none; stroke: #E23D86; stroke-width: 2.6; stroke-dasharray: 5 4; } .ck-q { font: 900 21px/1 ui-rounded, system-ui; fill: #E23D86; text-anchor: middle; dominant-baseline: central; }
.ck-note { position: absolute; z-index: 10; left: 104px; right: 88px; margin: 0 auto; bottom: calc(env(safe-area-inset-bottom, 0px) + 5px); aspect-ratio: 1; padding: 5px; border-radius: 20px 20px 20px 6px; background: #FFFBEF; box-shadow: 0 6px 18px #1D0F08a6; animation: ckPaper .3s cubic-bezier(.3, 1.5, .5, 1); } .ck-note[hidden] { display: none; } .ck-note .ck-rp { width: 100%; max-width: none; }

/* the jar, and those it is for */
.ck-jar { position: absolute; z-index: 7; right: 10px; bottom: calc(env(safe-area-inset-bottom, 0px) + 7px); width: 74px; aspect-ratio: 300 / 363; filter: drop-shadow(0 5px 6px #1D0F0880); pointer-events: none; } .ck-jar > img { position: absolute; inset: 0; width: 100%; height: 100%; }
/* its number, on a tag at its neck */
.ck-no { position: absolute; left: -9px; top: 19%; min-width: 22px; padding: 1px 6px; border-radius: 5px; rotate: -9deg; background: #FFFBEF; color: #7A3A62; font-size: 14px; line-height: 1.25; text-align: center; box-shadow: 0 1px 3px #1D0F0866; }
.ck-jar.drawn { border-radius: 14px 14px 20px 20px; background: #D7F1FF40; box-shadow: inset 0 0 0 3px #E8F8FFb3; } .ck-jar.got { animation: ckGot .35s ease-out; } @keyframes ckGot { 40% { transform: scale(1.1, .92); } }
.ck-in { position: absolute; left: 12%; right: 12%; top: 26%; bottom: 7%; } .ck-j { position: absolute; width: 52%; margin: -26% 0 0 -26%; }
.game-hud .ck-dots { display: inline-flex; gap: 4px; vertical-align: middle; padding: 0; background: none; box-shadow: none; } .ck-dots i { width: 11px; height: 11px; border-radius: 50%; background: #DFC9A6; } .ck-dots .on { background: #E8C9A0; box-shadow: inset 0 0 0 2.5px #D58A35; } .ck-dots .all { background: #FFC93A; box-shadow: inset 0 0 0 2.5px #E8890C, 0 0 5px #FFC93A; } .ck-dots .now { background: #fff; box-shadow: inset 0 0 0 3px #D58A35; }
.ck-end .ck-wrap { opacity: 0; transition: opacity .25s; }
.ck-party { position: absolute; inset: calc(env(safe-area-inset-top, 0px) + 90px) 12px 130px; display: grid; grid-template-columns: repeat(3, minmax(0, 120px)); align-content: center; justify-content: center; gap: 24px 8px; }
.ck-party > span { position: relative; display: grid; place-items: end center; animation: ckHop .5s calc(var(--i) * .1s) cubic-bezier(.3, 1.6, .5, 1) backwards; } @keyframes ckHop { from { transform: translateY(60vh); } }
.ck-party > span > i { display: grid; place-items: end center; height: 104px; font-size: 74px; font-style: normal; line-height: 1; animation: ckGlad .42s calc(1s + var(--i) * .07s) ease-in-out infinite alternate; } .ck-party i .em { width: auto; height: 104px; max-width: 100%; object-fit: contain; } @keyframes ckGlad { to { transform: translateY(-9px); } }
.ck-party .ck { width: 58px; margin-top: -32px; animation: ckGift .3s calc(.5s + var(--i) * .17s) cubic-bezier(.3, 1.7, .5, 1) backwards; } @keyframes ckGift { from { transform: translate(60px, 200px) scale(.3); opacity: 0; } }

/* Lucky: his nose goes to the tray, and a drop hangs from his mouth */
.g-cookies .bgl-pic { transform-origin: 40% 100%; } .bg-lucky.sniffs .bgl-pic { animation: ckSniff .85s ease-in-out; } @keyframes ckSniff { 20%, 45%, 70% { transform: rotate(13deg) translate(7px, -11px) scale(1.05); } 32%, 57% { transform: rotate(13deg) translate(10px, -14px) scale(1.09, 1.03); } }
.bg-lucky.drool .bgl-btn::after { content: ""; position: absolute; left: 47%; top: 53%; width: 8px; height: 10px; border-radius: 60% 60% 55% 55% / 30% 30% 70% 70%; background: radial-gradient(circle at 35% 40%, #fff 0 18%, #0000 22%), #8FD3FF; box-shadow: 0 0 0 1px #4AA3DD80; animation: ckDrool 1.6s ease-in; transform-origin: 50% 0; } @keyframes ckDrool { from { transform: scale(0); } 55% { transform: scale(1, 2.1); } 70% { transform: translateY(6px) scale(1); opacity: 1; } to { transform: translateY(40px); opacity: 0; } }

/* the film on the card: a row of hearts, a row of stars, and a star goes into the empty place */
.g-demo.d-cookies { background: linear-gradient(#8A5A3A, #5E3823); } .d-cookies .ck { width: 100%; }
.d-cookies .ckd-sheet { left: 7px; top: 5px; width: 124px; height: 102px; border-radius: 15px; background: linear-gradient(150deg, #8FA2C2, #6D80A6); box-shadow: inset 0 0 0 3px #B9C8E2; } .d-cookies .ckd-c { width: 38px; height: 42px; }
.ckd-hole { position: absolute; inset: 3px; border-radius: 50%; border: 2px dashed #FFF3C4; background: #2E3A5A59; height: 32px; } .ckd-new { position: absolute; inset: 0; animation: ckdNew 3.6s infinite; } @keyframes ckdNew { 0%, 44% { opacity: 0; transform: scale(.4); } 50% { opacity: 1; transform: scale(1.2); } 56%, 94% { opacity: 1; transform: none; } 100% { opacity: 0; } }
.d-cookies .ckd-o { width: 34px; height: 34px; padding: 3px; border-radius: 11px; background: #FFF3DD; box-shadow: 0 3px 0 #B98C5C; } .d-cookies .o0 { left: 146px; top: 14px; } .d-cookies .o1 { left: 190px; top: 38px; } .d-cookies .o2 { left: 146px; top: 62px; }
.d-cookies .o1 { animation-name: ckdPick; } @keyframes ckdPick { 0%, 38% { box-shadow: 0 3px 0 #B98C5C; background: #FFF3DD; } 44%, 94% { box-shadow: 0 0 0 3px #FF5FA2; background: #FFD6E6; } }
.d-cookies .gd-hand { left: 206px; top: 116px; animation-name: ckdHand; } @keyframes ckdHand { 0%, 10% { top: 116px; transform: none; } 34% { top: 58px; transform: none; } 41% { top: 58px; transform: scale(.8); } 47%, 74% { top: 58px; transform: none; } 92%, 100% { top: 116px; } }
/* the picture of its button */
.game-item.gb-cookies { background: radial-gradient(circle at 70% 0, #C98A54, #7A4A2C 62%); }
.ckc-sheet { left: -14px; top: 10px; width: 122px; height: 122px; border-radius: 20px; rotate: -9deg; background: center / 100% 100% no-repeat, linear-gradient(150deg, #8FA2C2, #6D80A6); ${has('ck-tray') ? 'background: url(img/games/ck-tray.webp) center / 100% 100% no-repeat;' : 'box-shadow: inset 0 0 0 5px #B9C8E2;'} filter: drop-shadow(0 5px 6px #1D0F0880); }
.ckc-c { width: 46px; } .ckc-c.c0 { left: 1px; top: 26px; rotate: -9deg; } .ckc-c.c1 { left: 47px; top: 18px; rotate: -4deg; } .ckc-c.c2 { left: 9px; top: 71px; rotate: -12deg; } .ckc-hole { left: 58px; top: 67px; width: 36px; height: 36px; border-radius: 50%; border: 2.5px dashed #FFF3C4; box-sizing: border-box; animation: ckAsk 1.8s ease-in-out infinite; }
.gb-cookies .gb-me { width: 74px; right: 3px; bottom: 30px; } .ckc-drop { right: 38px; bottom: 58px; width: 6px; height: 8px; border-radius: 60% 60% 55% 55% / 30% 30% 70% 70%; background: #8FD3FF; box-shadow: 0 0 0 1px #4AA3DD80; transform-origin: 50% 0; animation: ckDrool 2.6s ease-in infinite; }
`;

export const COOKIES = {
  id: 'cookies', emoji: '🍪', energy: 2, great: 24,
  target: { easy: 1100, normal: 1100, hard: 1100 }, heart: { easy: 1000, normal: 1000, hard: 900 }, place: (n) => ['gJar', n + 1],
  needs: () => [...SHAPES.flatMap((s) => ICINGS.map((i) => cookie(s, i))), PEARL, ...['ck-tray', 'ck-jar', ...FRIENDS.map((f) => 'fr-' + f)].filter(has).map(file)].filter((f) => f.endsWith('.webp')),
  demo: film, card: button, css: CSS, run,
};
