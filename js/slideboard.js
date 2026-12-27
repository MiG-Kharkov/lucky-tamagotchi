// Ice Slide: the boards and the rules, without a screen (tools/e2e/slide.mjs plays every board in plain node).
//
// Lucky slides till something stops him. Snow round the pond, a rock, a bush or a snow bank stop him. A crate stops him
// too, and breaks: the next time the way is free. In a hole, and in the dark water where the pond has no snow round it,
// he goes plop and is back where he started from. The carrot is caught when he slides over it: that ends the board.
//
// A board is made from its seed: the same level and number are the same board on every phone. The seeds were chosen by
// playing hundreds of thousands of them (node tools/e2e/slide.mjs pick), so on the phone a board is only laid out.

export const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
export const WAYS = ['up', 'right', 'down', 'left'];
const STOPS = 'RBS'; // rock, bush, snow bank: only their looks are different

// rows of text → a board. L Lucky, G the carrot, R B S what stops him, C a crate, O a hole; water: the sides without snow
export function parse(rows, water = '') {
  const h = rows.length, w = rows[0].length, cells = rows.join('').split('');
  const b = { w, h, cells, start: cells.indexOf('L'), goal: cells.indexOf('G'), water: WAYS.map((d) => water.includes(d[0])), crates: [] };
  cells.forEach((c, i) => { if (c === 'C') b.crates.push(i); if (c === 'L') cells[i] = '.'; });
  return b;
}
export const textOf = (b) => Array.from({ length: b.h }, (_, y) => b.cells.slice(y * b.w, y * b.w + b.w).map((c, x) => (y * b.w + x === b.start ? 'L' : c)).join(''));

// One swipe from a cell; gone: which crates are broken already (bits). What came of it:
//   to where he is now, over the cell where his slide ended (the hole he fell into, or `to`), n cells he slid, gone,
//   hit 'carrot' | 'hole' | 'water' (he is back at `at`) | 'crate' | 'snow' (the edge) | 'rock'
export function slide(b, at, gone, d) {
  const [dx, dy] = DIRS[WAYS[d]];
  let x = at % b.w, y = (at - x) / b.w, n = 0;
  for (;;) {
    const nx = x + dx, ny = y + dy, here = y * b.w + x;
    if (nx < 0 || ny < 0 || nx >= b.w || ny >= b.h) return b.water[d] ? { to: at, over: here, n: n + 1, gone, hit: 'water' } : { to: here, over: here, n, gone, hit: 'snow' };
    const i = ny * b.w + nx, c = b.cells[i];
    if (STOPS.includes(c)) return { to: here, over: here, n, gone, hit: 'rock', thing: i };
    if (c === 'C') { const bit = 1 << b.crates.indexOf(i); if (!(gone & bit)) return { to: here, over: here, n, gone: gone | bit, hit: 'crate', thing: i }; }
    x = nx; y = ny; n++;
    if (c === 'O') return { to: at, over: i, n, gone, hit: 'hole' };
    if (c === 'G') return { to: i, over: i, n, gone, hit: 'carrot' };
  }
}
// a swipe against what he already leans on changes nothing and is no move
export const isMove = (r) => r.n > 0 || r.hit === 'crate';

// the shortest way to the carrot from here: the swipes to make, or null when there is none any more
export function solve(b, at = b.start, gone = 0) {
  const seen = new Map([[at | gone << 8, null]]), line = [[at, gone]];
  for (let k = 0; k < line.length; k++) {
    const [p, m] = line[k];
    for (let d = 0; d < 4; d++) {
      const r = slide(b, p, m, d), key = r.to | r.gone << 8;
      if (r.hit === 'carrot') { const way = [d]; let s = seen.get(p | m << 8); while (s) { way.unshift(s.d); s = seen.get(s.from); } return way; }
      if (seen.has(key)) continue;
      seen.set(key, { from: p | m << 8, d }); line.push([r.to, r.gone]);
    }
  }
  return null;
}

// Every place he can get to: how many swipes from the start (deep) and to the carrot (left, Infinity in a trap)
export function chart(b) {
  const at = new Map(), line = [], add = (p, m, deep) => { const k = p | m << 8; if (!at.has(k)) { const s = { p, m, deep, left: Infinity, next: [], back: [] }; at.set(k, s); line.push(s); } return at.get(k); };
  add(b.start, 0, 0);
  for (let k = 0; k < line.length; k++) {
    const s = line[k];
    for (let d = 0; d < 4; d++) {
      const r = slide(b, s.p, s.m, d);
      if (!isMove(r)) continue;
      if (r.hit === 'carrot') { s.left = 1; s.next.push({ d, r, s: null }); continue; }
      const t = add(r.to, r.gone, s.deep + 1);
      s.next.push({ d, r, s: t }); if (t !== s) t.back.push(s);
    }
  }
  const q = line.filter((s) => s.left === 1);
  for (let k = 0; k < q.length; k++) for (const s of q[k].back) if (s.left === Infinity) { s.left = q[k].left + 1; q.push(s); }
  return line;
}

// ---------- a board from its seed ----------
const random = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// how much stands on the ice at each level: [least, most]
const MUCH = { easy: [6, 10], normal: [8, 13], hard: [9, 14] };
// what is special about a board; one after another in this order, so that every game of three has something of its own
const KINDS = ['plain', 'hole', 'plain', 'crate', 'plain', 'narrow', 'plain', 'water', 'mix'];
// the swipes of the shortest way: the first, the second, the third board of a game
const LENGTHS = { easy: [[3], [4], [4, 5]], normal: [[5], [6, 7], [7, 8]], hard: [[8, 9], [9, 10], [10, 11, 12]] };
export const planOf = (level, n) => { const of = LENGTHS[level][n % 3]; return { kind: KINDS[n % KINDS.length], len: of[Math.floor(n / 3) % of.length] }; };

export function make(level, n, seed) {
  const { kind, len } = planOf(level, n), r = random(seed), whole = (a, z) => a + Math.floor(r() * (z - a + 1));
  const w = kind === 'narrow' ? 5 : 7, h = 9, cells = Array(w * h).fill('.'), [least, most] = MUCH[level], few = kind === 'narrow' ? 0.8 : 1;
  const free = () => { for (;;) { const i = whole(0, w * h - 1); if (cells[i] === '.') return i; } };
  for (let i = Math.round(whole(least, most) * few); i > 0; i--) cells[free()] = 'RRBS'[whole(0, 3)];
  const holes = kind === 'hole' ? whole(2, 4) : kind === 'mix' ? whole(1, 2) : level === 'hard' && kind === 'plain' ? whole(0, 1) : 0, crates = kind === 'crate' ? whole(2, 3) : kind === 'mix' ? whole(1, 2) : 0;
  for (let i = 0; i < holes; i++) cells[free()] = 'O';
  for (let i = 0; i < crates; i++) cells[free()] = 'C';
  const b = { w, h, cells, start: free(), goal: -1, water: [0, 0, 0, 0], crates: [], kind, len };
  if (kind === 'water') { const a = whole(0, 3); b.water[a] = 1; if (level !== 'easy' && r() < 0.5) b.water[(a + whole(1, 3)) % 4] = 1; }
  b.water = b.water.map(Boolean);
  cells.forEach((c, i) => { if (c === 'C') b.crates.push(i); });
  // the carrot lies where the shortest way there has the length that is wanted
  const first = new Map();
  for (const s of chart(b)) for (const { d, r: t } of s.next) { const [dx, dy] = DIRS[WAYS[d]]; for (let k = 1, i = s.p; k <= t.n; k++) { i += dx + dy * w; if (t.hit === 'water' && k === t.n) break; if (cells[i] === '.' && !first.has(i)) first.set(i, s.deep + 1); } }
  const good = [...first].filter(([i, deep]) => deep === len && i !== b.start).map(([i]) => i);
  if (!good.length) return null;
  b.goal = good[whole(0, good.length - 1)];
  cells[b.goal] = 'G';
  return b;
}
const mirror = (b, sideways, over) => {
  const at = (i) => { const x = i % b.w, y = (i - x) / b.w; return (over ? b.h - 1 - y : y) * b.w + (sideways ? b.w - 1 - x : x); }, cells = [];
  b.cells.forEach((c, i) => { cells[at(i)] = c; });
  const [u, r, d, l] = b.water;
  return { ...b, cells, start: at(b.start), goal: at(b.goal), crates: b.crates.map(at), water: [over ? d : u, sideways ? l : r, over ? u : d, sideways ? r : l] };
};

// ---------- the boards, one after another ----------
// The first six of a level are made by hand: each shows one thing, and there is always a way on from everywhere. (Hard
// has none: who begins there knows ice, and a hole explains itself.)
const TEACH = {
  easy: [
    [['G......', '.......', '.....B.', '.......', '.......', '.......', '.R.....', '.......', '...L...']],             // the snow round the pond stops him
    [['......R', '.......', '...B...', '.......', '.......', '.......', 'L......', '.....G.', '.......']],             // so does a rock, and he catches the carrot as he passes
    [['.......', 'B.....L', 'B..R...', '....G..', '.......', '..B....', '.S.....', '....S..', '.......']],             // the long way round
    [['...O...', '.L..BG.', '.......', '..S....', 'R......', '.......', '.......', '.......', 'O.....S']],             // holes: plop
    [['.......', '.......', '......C', '.......', '...B...', '.......', '......G', '.......', '.L....B']],             // a crate stops him once
    [['.......', '.......', '.......', '.......', '......G', 'B..R...', 'S......', '....R..', '..S..L.'], 'r'],        // no snow on this side: water
  ],
  normal: [
    [['.......', 'R......', '.......', '.B....G', '.....S.', '..S...S', '.S..S..', '....L..', '.......']],
    [['.L..R.G', '..S....', '.O.....', '..B....', '....B..', '.O.....', '.S.....', '.......', '.R.....']],
    [['......S', '.......', 'R......', '...B...', '.C.....', '.......', '.LCRBG.', '..R....', '.......']],
    [['......B', '...BS..', '......B', '.......', '.......', '.......', 'R..R...', '......L', '.....G.'], 'd'],
    [['....B', '.....', '....S', '.....', '.S..G', '.R...', '.....', '.....', 'L..R.']],
    [['....B..', '..B..C.', '.......', '.....S.', '.......', 'C.RG.S.', '..O....', '......L', '.R.....']],
  ],
  hard: [],
};
// the chosen seeds, in base 36: the n-th is the n-th board after those
const SEEDS = {
  easy: '3uq kch 7qj 7lt 7y8 3ks 9gs fkz cn1 c6w 6ff ctf 779 5mw chg d6w pj8 1a8 5sm 896 ijy 7e8 hlj a eh6 i2u 6es 8aj 9d3 qxp 6wy fo1 6bl 1pt 1q4 7ai an7 pi7 6b9 dz4 j9d rsx 5bg 8ce 8y1 jpn dv6 o4w 5dc koj jci ayc l9f 6oi dah gd1 he5 i9 ljn kuv cv6 3km 866 h8t 7o2 10v bv2 f5q 12f gn1 6ao l3c 9nz g3q 3fj g64 iq4 ftj aaa 7ix 3q8 g8t 2qh 5os 18p c4x g3d 3kn o7r f2i',
  normal: 'ya mq7 17d4 dw 1hii 21v8 10s 5jr fua hjt 2dtb 2lpd ae0 5b6 2brv 6f8 r7w 1rpa 1g7 cl8 kyw 8it 10z5 2tze dyd 1b4l z07 9je 1ify 1hcr 3qt ccy 1os lo6 dvp c8b 92x ya5 x58 5ep 1i1b 3eeu m2e 1njs 8tr f7y 2dex 23zu 77c y16 ljn 914 2eo1 1805 hc7 1dnl 9iw 4hc drd 3fh7 95l vm6 cho m4v 1pcd wia kmh jfb 274t ib2 cyz 161f 5pu 16ar 17wj fhq zvf 14ob nrn 1gco ia0 5jk 2b9r 1pro i6o irh 2o7 3sd 10tc e9o',
  hard: 'zzd 1tlq 3vg0 92j x0t 3nbo 27d1 2oyh 3cq4 1qsg 82fu 64ok 161f 24nc 5wgy 1tcr 63hk 13v9 4qn 2ef4 2vyx 6uy 5zlb 55dy bv8 60o 1fm0 rke afbl 48vd 1ewd 29ty 9kdk 1obp 97jq 485v 28fi 3zc4 21h2 zb3 59sv 33c3 xsq 7ah9 8655 4by2 2z9u 1qj7 10vr 2udg 2zc1 20dd 3b20 56w7 1l56 60yc 2gtf 2det 7i0b 702w 1ljf 4lkf 66c mxt a6dx 16li 9x1 1kvy 4mxu 19i4 13rm 5f8f 1s2s 54lx 3gl3 dlu 63po 81n1 28qo 4ggp 3zo6 2ozq 7hgj 4eqj 10zj 14yz 68vr iny 2uj5 94lx',
};
const lists = {};
export const COUNT = (level) => TEACH[level].length + (lists[level] ||= SEEDS[level].split(' ').map((x) => parseInt(x, 36))).length;
// the n-th board of a level. After the last one they come again in a mirror, then upside down, then both: 360 of them
export function board(level, n) {
  const t = TEACH[level], many = COUNT(level) - t.length;
  if (n < t.length) { const b = parse(...t[n]); return { ...b, kind: 'first', len: solve(b).length }; }
  const k = n - t.length, turn = Math.floor(k / many) % 4, b = make(level, k % many, lists[level][k % many]);
  return turn ? mirror(b, turn !== 2, turn > 1) : b;
}

// ---------- what a board is worth ----------
// three stars for the shortest way or one swipe more, two up to twice as long, one for any. lamps: the places where he
// showed her the way: with one two at most, and one when he showed her more than half of it
export const starsFor = (len, moves, lamps = 0) => (lamps > len / 2 ? 1 : moves <= len + 1 ? (lamps ? 2 : 3) : moves <= len * 2 ? 2 : 1);
export const WORTH = [0, 35, 65, 100], CLEAN = 20; // clean: in one go, no step back, no hint
