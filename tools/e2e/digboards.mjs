// Every board of Carrot Tunnels can be solved: for each one the check finds a way down from each pocket of carrots
// round the stones and the onions, digs it as a finger would, and lets the carrots roll.
//   node tools/e2e/digboards.mjs
import { BOARDS, board, Ground, DIG, FLOOR } from '../../js/digboard.js';

function way(b, from, gems) {
  // cells of 2 units; steps go down or gently down to the side, never up
  const block = (x, y) => (b.s || []).some(([x1, y1, x2, y2, r]) => { const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, k = l ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)) : 0; return Math.hypot(x - x1 - dx * k, y - y1 - dy * k) < r + DIG; })
    || (b.o || []).some(([ox, oy, n]) => Math.hypot(x - ox, y - oy) < (n > 2 ? 9 : n > 1 ? 7.4 : 5.4) + DIG + 2) || (b.m || []).some(([mx, my]) => Math.hypot(x - mx, y - my) < 9) || x < DIG || x > 100 - DIG;
  const key = (x, y) => x + ',' + y, start = [Math.round(from[0] / 2) * 2, Math.round((from[1] + 6) / 2) * 2], h = b.h ?? 50;
  const open = [[0, ...start, null]], seen = new Map();
  while (open.length) {
    open.sort((p, q) => p[0] - q[0]);
    const [c, x, y, prev] = open.shift(), k = key(x, y);
    if (seen.has(k)) continue;
    seen.set(k, prev);
    if (y >= FLOOR - 12 && Math.abs(x - h) < 7) { const out = []; let at = [x, y]; while (at) { out.unshift(at); at = seen.get(key(...at)); } return out; }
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
  const b = board(level, n), g = new Ground(b), ways = b.c.map((p) => way(b, p, b.g));
  for (let i = 0; i < 40; i++) g.step(1 / 60);
  const rest = g.caught; // nothing falls before she digs
  for (const w of ways) for (let i = 1; w && i < w.length; i++) { g.dig(...w[i - 1], ...w[i]); g.step(1 / 60); g.step(1 / 60); }
  let t = 0; while (!g.done && t < 25) { g.step(1 / 60); t += 1 / 60; }
  const ok = ways.every(Boolean) && g.done && !g.bad && !rest;
  if (!ok) { bad++; console.log(`  ✗ ${level} ${n + 1}: ${ways.map((w) => (w ? w.length : 'no way')).join('/')} carrots ${g.caught}/${g.total} onions ${g.bad} early ${rest} left ${g.balls.filter((q) => q.kind === 'carrot').map((q) => `${q.x.toFixed(0)},${q.y.toFixed(0)}`).join(' ')}`); }
}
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
console.log(bad ? `digboards: ${bad} FAILED` : `digboards: ALL OK (60 boards, the floor on ${floor})`);
process.exit(bad ? 1 : 0);
