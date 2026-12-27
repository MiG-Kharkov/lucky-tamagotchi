// Every board of Carrot Tunnels can be solved: for each one the check finds a way down from each pocket of carrots
// round the stones and the onions, digs it as a finger would, and lets the carrots roll. Every gem can be picked up; where one
// way can't bring them all, two ways from the same pocket do; and the hint's own way (wayFrom) is there on every board and
// is a real one: with it alone the carrots come home, and it is gone when a carrot lies on a stone.
//   node tools/e2e/digboards.mjs
import { BOARDS, board, Ground, DIG, FLOOR, pocketOf, stoneAt, wayFrom } from '../../js/digboard.js';

function way(b, from, gems, to = null, close = DIG) { // to: a gem to go through, or the burrow; close: how far from a stone
  // cells of 2 units; steps go down or gently down to the side, never up
  const block = (x, y) => (b.s || []).some(([x1, y1, x2, y2, r]) => { const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, k = l ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)) : 0; return Math.hypot(x - x1 - dx * k, y - y1 - dy * k) < r + close; })
    || (b.o || []).some(([ox, oy, n]) => Math.hypot(x - ox, y - oy) < (n > 2 ? 9 : n > 1 ? 7.4 : 5.4) + DIG + 2) || (b.m || []).some(([mx, my]) => Math.hypot(x - mx, y - my) < 9) || x < close || x > 100 - close;
  const key = (x, y) => x + ',' + y, start = [Math.round(from[0] / 2) * 2, Math.round((from[1] + 6) / 2) * 2], h = b.h ?? 50;
  const open = [[0, ...start, null]], seen = new Map();
  while (open.length) {
    open.sort((p, q) => p[0] - q[0]);
    const [c, x, y, prev] = open.shift(), k = key(x, y);
    if (seen.has(k)) continue;
    seen.set(k, prev);
    if (to ? Math.hypot(x - to[0], y - to[1]) < 5 : y >= FLOOR - 12 && Math.abs(x - h) < 7) { const out = []; let at = [x, y]; while (at) { out.unshift(at); at = seen.get(key(...at)); } return out; }
    for (const [dx, dy, cost] of [[0, 2, 1], [2, 2, 1.4], [-2, 2, 1.4], [4, 2, 2.4], [-4, 2, 2.4], [6, 2, 3.6], [-6, 2, 3.6]]) {
      const nx = x + dx, ny = y + dy;
      if (ny > FLOOR || (block(nx, ny) && Math.hypot(nx - from[0], ny - from[1]) > 9)) continue;
      const near = gems.some(([gx, gy]) => Math.hypot(gx - nx, gy - ny) < 4) ? -0.9 : 0;
      open.push([c + cost + near, nx, ny, [x, y]]);
    }
  }
  return null;
}
let bad = 0;
for (const level of Object.keys(BOARDS)) for (let n = 0; n < BOARDS[level].length * 2; n++) {
  const b = board(level, n), ways = b.c.map((p) => way(b, p, b.g)); let g, rest, ok = false;
  for (let k = 0; k < 3 && !ok; k++) { // (now and then one is stuck in the mouth of its pocket: there is chance in the rolling)
    g = new Ground(b); for (let i = 0; i < 40; i++) g.step(1 / 60);
    rest = g.caught; // nothing falls before she digs
    for (const w of ways) for (let i = 1; w && i < w.length; i++) { g.dig(...w[i - 1], ...w[i]); g.step(1 / 60); g.step(1 / 60); }
    let t = 0; while (!g.done && t < 25) { g.step(1 / 60); t += 1 / 60; }
    ok = ways.every(Boolean) && g.done && !g.bad && !rest;
  }
  if (!ok) { bad++; console.log(`  ✗ ${level} ${n + 1}: ${ways.map((w) => (w ? w.length : 'no way')).join('/')} carrots ${g.caught}/${g.total} onions ${g.bad} early ${rest} left ${g.balls.filter((q) => q.kind === 'carrot').map((q) => `${q.x.toFixed(0)},${q.y.toFixed(0)}`).join(' ')}`); }
}
// the gems: every set of them one way from this pocket can go through, the way home with it (close to the stones: the
// earth beside them goes, they don't)
const through = (b, p) => {
  const out = [], G = b.g.map((g, i) => [...g, i]).sort((q, r) => q[1] - r[1]);
  for (let k = 0; k < 1 << G.length; k++) {
    const set = G.filter((_, i) => k & 1 << i); let at = p, path = [], ok = true;
    for (const to of [...set, null]) { const w = ok && way(b, at, [], to, 3.4); if (!w) { ok = false; break; } path.push(...w); at = [w.at(-1)[0], w.at(-1)[1] - 6]; }
    if (ok) out.push({ set: set.map((q) => q[2]), path });
  }
  return out;
};
const follow = (g, w) => { for (let i = 1; i < w.length; i++) { g.dig(...w[i - 1], ...w[i]); g.step(1 / 60); g.step(1 / 60); } }, roll = (g, s = 25) => { for (let i = 0; i < s * 60 && !g.done; i++) g.step(1 / 60); };
// what is stuck in a narrow place comes free when she goes over the way once more
const again = (g, ways) => { roll(g, 12); if (!g.done) { ways.forEach((w) => follow(g, w.map(([x, y]) => [x, y - 2]))); roll(g); } };
const best = (sets) => sets.reduce((a, q) => (q.set.length > a.set.length || (q.set.length === a.set.length && q.path.length < a.path.length) ? q : a));
let two = {}, most = 0, jumps = 0;
for (const level of Object.keys(BOARDS)) for (let n = 0; n < BOARDS[level].length * 2; n++) {
  const b = board(level, n), P = b.c.map((p) => through(b, p)), say = (t) => { bad++; console.log(`  ✗ ${level} ${n + 1}: ${t}`); }, one = new Set(P.map((q) => best(q).set).flat()).size;
  // (on the two boards where a mushroom stands by a wall, a gem before the wall is had with a jump: a way to it is enough)
  const had = new Set(P.flat().flatMap((q) => q.set)), jump = b.m && b.g.some((_, i) => !had.has(i));
  if (b.g.some((g, i) => !had.has(i) && !(b.m && b.c.some((p) => way(b, p, [], g, 3.4))))) say('a gem no way goes through');
  // all of them with one way from each pocket (any mix of ways), or with two from one
  const mixes = P.reduce((a, q) => a.flatMap((x) => q.map((y) => ({ set: [...new Set([...x.set, ...y.set])], ways: [...x.ways, y.path] }))), [{ set: [], ways: [] }]).sort((x, y) => y.set.length - x.set.length || x.ways.flat().length - y.ways.flat().length), mix = mixes[0];
  const tries = [0, 1, 2, 3, 4, 5]; // there is chance in the rolling: once in six is enough
  if (jump) jumps++; else if (mix.set.length === b.g.length) { if (!mixes.slice(0, 6).some((q) => q.set.length === b.g.length && tries.some(() => { const g = new Ground(b); q.ways.forEach((w) => follow(g, w)); again(g, q.ways); return g.done && !g.gems.length && !g.bad; }))) say('one way: not all of the gems'); } else {
    if (n < BOARDS[level].length) two[level] = (two[level] || 0) + 1;
    const pairs = P.flatMap((q, i) => q.flatMap((x, j) => q.slice(j + 1).map((y) => ({ i, x, y })))).filter(({ i, x, y }) => new Set([...x.set, ...y.set, ...mix.ways.flatMap((_, k) => (k === i ? [] : best(P[k]).set))]).size === b.g.length).sort((q, r) => q.x.path.length + q.y.path.length - r.x.path.length - r.y.path.length).slice(0, 4);
    // both ways are dug up to the pocket first, then it is opened
    const low = (w) => w.findIndex(([, y]) => y > w[0][1] + 14);
    if (!pairs.some(({ i, x, y }) => tries.some(() => { const g = new Ground(b), a = low(x.path), c = low(y.path); P.forEach((q, k) => k !== i && follow(g, best(q).path)); follow(g, x.path.slice(a)); follow(g, y.path.slice(c)); follow(g, y.path.slice(0, c + 1).reverse()); follow(g, x.path.slice(0, a + 1).reverse()); roll(g); return g.done && !g.gems.length && !g.bad; }))) say(`two ways: not all of the gems (${one} with one)`);
  }
  // the hint's way: there from every pocket, never through a stone, and enough by itself
  const from = b.c.map(([x, y, k]) => [x, y + pocketOf(k) - 4]), hint = from.map(([x, y]) => { const t = performance.now(), w = wayFrom(b, x, y, 6.5) || wayFrom(b, x, y), d = performance.now() - t; most = Math.max(most, d); return w; });
  if (!hint.every(Boolean)) say('no way for the hint'); else {
    if (hint.some((w) => w.some(([x, y]) => stoneAt(b, x, y)))) say('the hint goes through a stone');
    if (!tries.some(() => { const g = new Ground(b); hint.forEach((w) => follow(g, w)); again(g, hint); return g.done && !g.bad; })) say('with the way of the hint they are not all home, or an onion is');
  }
  // on the top of a stone that lies level there is no way on; over its end there is
  for (const [x1, y1, x2, y2, r] of b.s || []) if (y1 === y2 && Math.min(x1, x2) < 6 && wayFrom(b, Math.min(x1, x2) + 2, y1 - r - 3)) { const w = wayFrom(b, Math.min(x1, x2) + 2, y1 - r - 3); if (w.some(([x, y]) => stoneAt(b, x, y))) say('through a stone from its top'); }
}
if (jumps > 4) { bad++; console.log(`  ✗ ${jumps} boards that need a jump`); }
for (const l of ['normal', 'hard']) if (!(two[l] >= 3)) { bad++; console.log(`  ✗ ${l}: only ${two[l] || 0} boards for two ways`); }
// along the floor: straight down from each pocket, far from the burrow, then a tunnel along the lowest earth: what lies
// there rolls in by itself; without that tunnel it stays where it is
let floor = 0;
for (const level of Object.keys(BOARDS)) for (let n = 0; n < BOARDS[level].length * 2; n++) {
  const b = board(level, n), h = b.h ?? 50, g = new Ground(b), run = (s) => { for (let i = 0; i < s * 60; i++) g.step(1 / 60); };
  const clear = (x1, y1, x2, y2) => { for (let i = 0; i <= 60; i++) { const x = x1 + (x2 - x1) * i / 60, y = y1 + (y2 - y1) * i / 60; if ((b.s || []).some(([a, c, d, e, r]) => { const l = (d - a) ** 2 + (e - c) ** 2, k = l ? Math.max(0, Math.min(1, ((x - a) * (d - a) + (y - c) * (e - c)) / l)) : 0; return Math.hypot(x - a - (d - a) * k, y - c - (e - c) * k) < r + DIG + 1; }) || (b.o || []).some(([ox, oy, k]) => Math.hypot(x - ox, y - oy) < (k > 2 ? 9 : 7.4) + DIG + 3) || (b.m || []).some(([mx, my]) => Math.hypot(x - mx, y - my) < 9 + DIG)) return false; } return true; };
  const low = FLOOR - 4, from = b.c.filter(([x, y]) => Math.abs(x - h) > 18 && clear(x, y + 6, x, low) && clear(x, low, h, low)); // where nothing is in the way
  if (!from.length || from.length < b.c.length) continue;
  for (const [x, y] of from) g.dig(x, y, x, low);
  run(6); const early = g.caught;
  for (const [x] of from) g.dig(x, low, h, low);
  run(14); floor++;
  if (early || g.caught < g.total) { bad++; console.log(`  ✗ ${level} ${n + 1}: along the floor ${g.caught}/${g.total} rolled in (${early} before the tunnel), left ${g.balls.filter((q) => q.kind === 'carrot').map((q) => `${q.x.toFixed(0)},${q.y.toFixed(0)}`).join(' ')}`); }
}
if (!floor) { bad++; console.log('  ✗ no board to try the floor on'); }
console.log(bad ? `digboards: ${bad} FAILED` : `digboards: ALL OK (${Object.values(BOARDS).reduce((s, l) => s + l.length * 2, 0)} boards with the mirrored ones, two ways on ${two.normal} of Normal and ${two.hard} of Hard, the floor on ${floor}, the hint's way at most ${most.toFixed(1)} ms)`);
process.exit(bad ? 1 : 0);
