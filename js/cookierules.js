// Cookie Code: the trays. Nine cookies in rows of three, each with a shape, an icing and one to three sprinkles; what
// changes from place to place follows a rule. One cookie is missing. No DOM here, so that thousands of trays can be tried
// in plain node (tools/e2e/cookies.mjs does it on every run).
//
//   makeGame(level, step) → six trays: { grid: [9 × { shape, icing, dots }], hole: 0…8, want: the missing cookie,
//                     rules: [{ f, kind, dir, g }] what changes and how, set: what stays the same all over the tray }
//   places run 0 1 2 / 3 4 5 / 6 7 8; f is 'shape' | 'icing' | 'dots'
export const SHAPES = ['round', 'square', 'heart', 'star', 'flower'], ICINGS = ['pink', 'choco', 'mint', 'lemon'], DOTS = [1, 2, 3];
export const VALUES = { shape: SHAPES, icing: ICINGS, dots: DOTS }, FEATURES = ['shape', 'icing', 'dots'];

const ROWS = [[0, 1, 2], [3, 4, 5], [6, 7, 8]], COLS = [[0, 3, 6], [1, 4, 7], [2, 5, 8]];
export const LINES = { row: ROWS, col: COLS };
// the diagonals, the short ones going on at the other side
const SLANT = { down: [[0, 4, 8], [1, 5, 6], [2, 3, 7]], up: [[2, 4, 6], [1, 3, 8], [0, 5, 7]] };
const CORNERS = [0, 2, 6, 8], EDGES = [1, 3, 5, 7];

const shuffle = (a, R) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const pick = (a, R) => a[Math.floor(R() * a.length)];
const lay = (lines, of) => { const g = []; lines.forEach((l, i) => l.forEach((c, j) => { g[c] = of(i, j); })); return g; };

// ---------- the rules: each gives the nine values of one thing ----------
const SUMS = { mid: [[1, 2, 1], [1, 3, 2], [2, 3, 1]], end: [[1, 1, 2], [1, 2, 3], [2, 1, 3]] }; // the outer two make the middle one; the first two make the last
const RULES = {
  same: (f, dir, R) => { const v = shuffle(VALUES[f], R); return lay(LINES[dir], (i) => v[i]); },             // a line has one kind
  once: (f, dir, R) => { const v = shuffle(VALUES[f], R); return lay(SLANT[dir === 'row' ? 'down' : 'up'], (i) => v[i]); }, // every row and every column has each kind once (and a diagonal has one)
  step: (f, dir) => lay(LINES[dir], (i, j) => DOTS[j]),                                                        // one more sprinkle each time
  check: (f, dir, R) => { const [a, b] = shuffle(VALUES[f], R); return Array.from({ length: 9 }, (_, c) => (c % 2 ? b : a)); }, // like a chessboard
  ring: (f, dir, R) => { const [a, b, m] = shuffle(VALUES[f], R); return Array.from({ length: 9 }, (_, c) => (c === 4 ? m : c % 2 ? b : a)); }, // the corners one kind, the sides another
  twins: (f, dir, R) => { const e = shuffle(VALUES[f], R); return lay(LINES[dir], (i, j) => (j === 1 ? e[(i + 1 + (e.length > 3 ? Math.floor(R() * (e.length - 1)) : 0)) % e.length] : e[i])); }, // the outer two are the same
  sum: (f, dir, R, how) => { const t = shuffle(SUMS[how], R); return lay(LINES[dir], (i, j) => t[i][j]); },
};

// ---------- what somebody may read out of eight cookies ----------
// Every sensible reading that agrees with what is seen, and the kind it gives for the empty place. A tray is good only
// when they all give the same one: she can never be right in her own way and be told she is wrong.
// g: nine values, the one at the hole not looked at; list: all the kinds there are
export function readings(g, hole, list) {
  const out = [], num = typeof list[0] === 'number', say = (id, v) => { if (v !== undefined && list.includes(v)) out.push([id, v]); };
  const seen = g.filter((_, c) => c !== hole), kinds = [...new Set(seen)];
  const all = { ...LINES, down: SLANT.down, up: SLANT.up };
  for (const [name, lines] of Object.entries(all)) {
    const mine = lines.find((l) => l.includes(hole)), p = mine.indexOf(hole), rest = lines.filter((l) => l !== mine).map((l) => l.map((c) => g[c])), m = mine.map((c) => (c === hole ? undefined : g[c])), two = m.filter((_, i) => i !== p);
    const same = two[0] === two[1];
    // one kind along every line
    if (same && rest.every((l) => l[0] === l[1] && l[1] === l[2])) say('same ' + name, two[0]);
    // three kinds, each once in every line
    if (kinds.length === 3 && !same && rest.every((l) => new Set(l).size === 3)) say('once ' + name, kinds.find((k) => !two.includes(k)));
    if (name === 'row' || name === 'col') {
      // only this line: two alike, so the third too, unless another line shows that it isn't so
      if (same) { const [a, b] = [0, 1, 2].filter((i) => i !== p); if (!rest.some((l) => l[a] === l[b] && l[p] !== l[a])) say('two alike ' + name, two[0]); }
      // the outer two are twins
      if (p !== 1 && rest.every((l) => l[0] === l[2])) say('twins ' + name, m[2 - p]);
      if (num) {
        // the same step each time; one number is the two others together; every line makes as many
        const d = rest[0][1] - rest[0][0], total = (l) => l[0] + l[1] + l[2];
        if (d && rest.every((l) => l[1] - l[0] === d && l[2] - l[1] === d)) { const o = p === 0 ? m[1] - d : p === 1 ? m[0] + d : m[1] + d; if (p === 1 ? m[2] - m[0] === 2 * d : Math.abs(two[1] - two[0]) === Math.abs(d)) say('step ' + name, o); }
        for (let s = 0; s < 3; s++) { const [a, b] = [0, 1, 2].filter((i) => i !== s); if (rest.every((l) => l[a] + l[b] === l[s])) say(`sum${s} ${name}`, p === s ? m[a] + m[b] : m[s] - m[p === a ? b : a]); }
        if (total(rest[0]) === total(rest[1])) say('total ' + name, total(rest[0]) - two[0] - two[1]);
      }
    }
  }
  // along a real diagonal the two others are alike
  for (const l of [SLANT.down[0], SLANT.up[0]]) if (l.includes(hole)) { const [a, b] = l.filter((c) => c !== hole); if (g[a] === g[b]) say('diagonal', g[a]); }
  // the four corners, the four sides
  for (const four of [CORNERS, EDGES]) if (four.includes(hole)) { const o = four.filter((c) => c !== hole).map((c) => g[c]); if (o.every((v) => v === o[0])) say('ring', o[0]); }
  // three of each on the tray
  if (kinds.length === 3) { const few = kinds.filter((k) => seen.filter((v) => v === k).length === 2); if (few.length === 1 && kinds.every((k) => seen.filter((v) => v === k).length <= 3)) say('three of each', few[0]); }
  // folded along a real diagonal both halves are alike
  for (const m of [(c) => (c % 3) * 3 + Math.floor(c / 3), (c) => (2 - c % 3) * 3 + 2 - Math.floor(c / 3)]) if (m(hole) !== hole && g.every((v, c) => c === hole || m(c) === hole || v === g[m(c)])) say('mirror', g[m(hole)]);
  // read like beads on a string, row by row (or there and back): every fourth is alike
  for (const s of [[0, 1, 2, 3, 4, 5, 6, 7, 8], [0, 1, 2, 5, 4, 3, 6, 7, 8]]) {
    const h = s.indexOf(hole), a = g[s[h - 4]], b = g[s[h + 4]];
    if (s.every((c, i) => i > 4 || i === h || i + 4 === h || g[c] === g[s[i + 4]]) && (a === undefined || b === undefined || a === b)) say('beads', a ?? b);
  }
  return out;
}

// the tray as a whole: "the hearts are always pink", "no two are alike"
function together(t) {
  const seen = t.grid.filter((_, c) => c !== t.hole);
  for (const x of FEATURES) for (const y of FEATURES) {
    if (x === y) continue;
    const m = new Map(); let one = true;
    for (const c of seen) { if (m.has(c[x]) && m.get(c[x]) !== c[y]) one = false; m.set(c[x], c[y]); }
    if (one && new Set(m.values()).size > 1 && seen.filter((c) => c[x] === t.want[x]).length && m.get(t.want[x]) !== t.want[y]) return false;
  }
  const key = (c) => c.shape + c.icing + c.dots, keys = new Set(seen.map(key));
  return keys.size < 8 || !keys.has(key(t.want));
}
export const good = (t) => FEATURES.every((f) => { const r = readings(t.grid.map((c) => c[f]), t.hole, VALUES[f]); return r.length > 0 && r.every(([, v]) => v === t.want[f]); }) && together(t);

// ---------- the six trays of a game ----------
// What each tray is made of, from plain to hard; a game takes six of the ten in a row, starting further on with every
// step (0…4). On Easy there are only six, the same for every jar. A word is a rule and what it may be about: any thing, or only the sprinkles
const PLAN = {
  easy: [['same'], ['same|step'], ['once|check'], ['twins|once'], ['once', 'same'], ['check|ring', 'same|step']], // it stays easy
  normal: [['same', 'same'], ['once', 'same|step'], ['once', 'once'], ['check|ring', 'once'], ['twins', 'once|same'], ['sum', 'once'], ['twins', 'ring|once'], ['once', 'once', 'same'], ['sum', 'twins'], ['once', 'twins', 'step|same']],
  hard: [['same', 'same', 'once'], ['once', 'once', 'same'], ['once', 'twins', 'step|same'], ['sum', 'once', 'same'], ['ring|twins', 'once', 'once'], ['sum', 'once', 'once|twins'], ['ring', 'twins', 'once'], ['sum', 'twins', 'once'], ['sum', 'ring', 'once|twins'], ['sum', 'twins', 'ring|twins']],
};
const ONLY_DOTS = { step: 1, sum: 1 };

export function makeTray(kinds, R = Math.random, before = null) {
  for (let n = 0; n < 4000; n++) {
    const ks = kinds.map((k) => pick(k.split('|'), R)), free = shuffle(FEATURES, R), rules = [], dirs = shuffle(['row', 'col'], R);
    // the ones that are only about sprinkles choose first
    for (const kind of [...ks].sort((a, b) => (ONLY_DOTS[b] || 0) - (ONLY_DOTS[a] || 0))) {
      const i = ONLY_DOTS[kind] ? free.indexOf('dots') : 0; if (i < 0 || !free.length) break;
      const f = free.splice(i, 1)[0], twin = rules.filter((r) => r.kind === kind).length, dir = kind === 'same' || kind === 'once' ? dirs[twin % 2] : pick(['row', 'col'], R), how = kind === 'sum' ? pick(['mid', 'end'], R) : '';
      rules.push({ f, kind, dir, how, g: RULES[kind](f, dir, R, how) });
    }
    if (rules.length < ks.length) continue;
    // one, two, three in order is "one more each time", whatever it came from
    for (const r of rules) if (r.f === 'dots' && r.kind === 'same' && r.g.join('') === lay(LINES[r.dir], (i) => i + 1).join('')) { r.kind = 'step'; r.dir = r.dir === 'row' ? 'col' : 'row'; }
    const set = {}; for (const f of free) set[f] = f === 'dots' ? pick([1, 2], R) : pick(VALUES[f], R);
    const grid = Array.from({ length: 9 }, (_, c) => { const x = { ...set }; for (const r of rules) x[r.f] = r.g[c]; return x; });
    rules.sort((a, b) => FEATURES.indexOf(a.f) - FEATURES.indexOf(b.f));
    for (const hole of shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], R)) {
      const t = { grid, hole, want: grid[hole], rules, set };
      if (before && (before.hole === hole || before.rules.map((r) => r.f + r.kind).join() === rules.map((r) => r.f + r.kind).join())) continue;
      // two of a kind and an empty place between them: a sum or a pair of twins is asked for where it can be seen
      if (rules.some((r) => (r.kind === 'ring' && hole === 4) || (r.kind === 'twins' && LINES[r.dir].some((l) => l[1] === hole)))) continue;
      if (good(t)) return t;
    }
  }
  throw new Error('no tray for ' + kinds.join());
}
export function makeGame(level, step = 0, R = Math.random) {
  const out = [];
  const all = PLAN[level] || PLAN.normal, from = Math.min(step, all.length - 6);
  for (const kinds of all.slice(from, from + 6)) out.push(makeTray(kinds, R, out.at(-1)));
  return out;
}

// ---------- how a rule looks ----------
// The places that belong together, in the order they light up in its picture
export function shown(r) {
  if (r.kind === 'check') return [[0, 2, 4, 6, 8], [1, 3, 5, 7]];
  if (r.kind === 'ring') return [CORNERS, EDGES];
  if (r.kind === 'once') return ROWS;
  if (r.kind === 'twins') return LINES[r.dir].map((l) => [l[0], l[2]]);
  return LINES[r.dir];
}
