// The boards of Carrot Tunnels and how things move in the earth: no pictures here, so a check can play every board
// (tools/e2e/digboards.mjs). A board is 100 wide and 130 deep. She digs, round things roll down what she has dug.
//   c: carrots in a pocket [x, y, how many]; o: onions, not for bunnies [x, y, how many]; s: stones that can't be dug,
//   a bar from point to point [x1, y1, x2, y2, half its thickness]; g: gems, picked up by what rolls over them [x, y];
//   m: springy mushrooms [x, y]; h: where the burrow is (the middle: 50)
export const BOARDS = {
  easy: [
    { c: [[50, 22, 4]], g: [[50, 60]] },
    { c: [[24, 24, 4]], g: [[38, 62]], h: 66 },
    { c: [[26, 26, 3], [74, 26, 3]], g: [[30, 66], [70, 66]] },
    { c: [[50, 20, 5]], s: [[34, 62, 66, 62, 4]], g: [[22, 72], [78, 72]] },
    { c: [[72, 22, 4]], s: [[56, 52, 96, 52, 4]], g: [[40, 66]], h: 72 },
    { c: [[26, 22, 4]], o: [[74, 22, 2]], g: [[34, 60]] },
    { c: [[50, 18, 4]], o: [[50, 58, 2]], g: [[24, 62], [76, 62]] },
    { c: [[22, 20, 3], [78, 40, 3]], s: [[40, 74, 60, 74, 4]], g: [[22, 78], [66, 58]] },
    { c: [[30, 20, 5]], s: [[4, 56, 44, 56, 4], [58, 84, 96, 84, 4]], g: [[66, 58], [30, 84]], h: 34 },
    { c: [[50, 20, 4]], o: [[22, 40, 1], [78, 40, 1]], s: [[38, 70, 62, 70, 4]], g: [[50, 46], [28, 84]] },
  ],
  normal: [
    { c: [[24, 20, 4], [76, 20, 3]], o: [[50, 34, 2]], g: [[24, 62], [76, 62]] },
    { c: [[50, 16, 5]], s: [[20, 44, 58, 44, 4], [42, 76, 82, 76, 4]], g: [[74, 50], [28, 72]] },
    { c: [[20, 18, 4]], o: [[46, 40, 2], [24, 66, 1]], s: [[60, 60, 96, 60, 4]], g: [[70, 34], [60, 88]], h: 62 },
    { c: [[50, 40, 4]], o: [[50, 14, 3]], g: [[26, 74], [74, 74]] },
    { c: [[18, 22, 3], [82, 22, 3]], s: [[50, 10, 50, 66, 4]], o: [[34, 54, 1], [66, 54, 1]], g: [[18, 72], [82, 72]] },
    { c: [[78, 14, 5]], s: [[52, 46, 96, 46, 4], [4, 76, 50, 76, 4]], g: [[40, 52], [68, 82]], h: 30 },
    { c: [[30, 18, 4]], m: [[34, 84]], s: [[52, 60, 52, 112, 4]], g: [[20, 52], [66, 66]], h: 78 },
    { c: [[24, 16, 3], [50, 46, 3]], o: [[76, 16, 2]], s: [[62, 40, 88, 40, 4]], g: [[24, 68], [76, 70]] },
    { c: [[50, 14, 6]], o: [[30, 44, 1], [70, 44, 1], [50, 80, 1]], g: [[16, 66], [84, 66]] },
    { c: [[16, 16, 4]], s: [[4, 44, 36, 44, 4], [38, 70, 72, 70, 4], [62, 96, 96, 96, 4]], g: [[52, 48], [26, 78]], h: 36 },
  ],
  hard: [
    { c: [[20, 16, 4], [78, 38, 4]], o: [[50, 26, 2], [40, 74, 1]], s: [[66, 66, 96, 66, 4]], g: [[20, 58], [46, 52]] },
    { c: [[50, 44, 5]], o: [[50, 14, 3], [26, 70, 1]], s: [[36, 66, 64, 66, 4]], g: [[84, 60], [70, 88]], h: 40 },
    { c: [[82, 14, 5]], s: [[56, 46, 96, 46, 4], [4, 70, 50, 70, 4], [44, 94, 96, 94, 4]], g: [[44, 52], [64, 72], [30, 92]], h: 24 },
    { c: [[22, 18, 3], [50, 18, 3], [78, 18, 3]], o: [[36, 48, 2], [64, 48, 2]], g: [[50, 62], [14, 70], [86, 70]] },
    { c: [[24, 16, 5]], m: [[26, 86]], s: [[46, 52, 46, 112, 4]], o: [[70, 40, 2]], g: [[30, 50], [62, 58], [84, 84]], h: 74 },
    { c: [[50, 12, 4], [18, 56, 3]], o: [[36, 36, 2], [78, 50, 2]], s: [[34, 84, 74, 84, 4]], g: [[62, 36], [20, 92], [88, 78]] },
    { c: [[14, 14, 4], [86, 14, 4]], s: [[50, 8, 50, 54, 4], [22, 58, 36, 58, 4], [64, 58, 78, 58, 4]], o: [[50, 74, 2]], g: [[12, 78], [88, 78], [36, 40]] },
    { c: [[70, 16, 6]], o: [[30, 26, 2], [80, 60, 2]], s: [[54, 46, 90, 46, 4], [20, 74, 50, 74, 4]], g: [[42, 50], [62, 80], [14, 90]], h: 60 },
    { c: [[50, 30, 4], [82, 70, 3]], o: [[50, 10, 2], [82, 44, 2]], s: [[14, 58, 58, 58, 4]], g: [[14, 34], [68, 56], [30, 82]], h: 36 },
    { c: [[20, 12, 5]], s: [[4, 42, 40, 42, 4], [34, 64, 96, 64, 4], [4, 92, 44, 92, 4]], o: [[82, 26, 1], [10, 74, 1]], g: [[52, 46], [26, 66], [58, 88]], h: 78 },
  ],
};
// the second time round the boards come mirrored
export const board = (level, n) => {
  const list = BOARDS[level] || BOARDS.normal, b = list[n % list.length];
  if (Math.floor(n / list.length) % 2 === 0) return b;
  const f = (x) => 100 - x;
  return { c: b.c.map(([x, ...r]) => [f(x), ...r]), o: b.o?.map(([x, ...r]) => [f(x), ...r]), g: b.g.map(([x, y]) => [f(x), y]), m: b.m?.map(([x, y]) => [f(x), y]), s: b.s?.map(([x1, y1, x2, y2, r]) => [f(x1), y1, f(x2), y2, r]), h: f(b.h ?? 50) };
};

const N = 1.6, GW = Math.round(100 * N), GH = Math.round(130 * N); // cells: 1.6 to a unit
export const BALL = 3.1, DIG = 4.5, FLOOR = 124; // sizes in units; the burrow's floor
const EARTH = 1, STONE = 2;

export class Ground {
  constructor(b) {
    this.b = b; this.h = b.h ?? 50;
    this.m = new Uint8Array(GW * GH).fill(EARTH);
    this.balls = []; this.gems = b.g.map(([x, y]) => ({ x, y })); this.caught = 0; this.bad = 0; this.got = 0; this.events = [];
    this.hole(this.h, FLOOR - 9, 12);
    const pocket = ([x, y, n], kind) => {
      const r = n > 4 ? 10.5 : n > 2 ? 9 : n > 1 ? 7.4 : 5.4;
      this.hole(x, y, r);
      for (let i = 0; i < n; i++) this.balls.push({ kind, x: x + ((i % 3) - 1) * 4.2 * (n > 1 ? 1 : 0) + (i > 2 ? 2 : 0) * (n > 4 ? 0.5 : 1), y: y + r - 4 - Math.floor(i / 3) * 5.6, from: y, vx: 0, vy: 0, a: i * 2.1, still: 0 });
    };
    b.c.forEach((p) => pocket(p, 'carrot')); (b.o || []).forEach((p) => pocket(p, 'onion'));
    for (const [x1, y1, x2, y2, r] of b.s || []) this.stroke(x1, y1, x2, y2, r, STONE);
    this.total = b.c.reduce((s, p) => s + p[2], 0);
  }
  stroke(x1, y1, x2, y2, r, v) {
    let changed = 0;
    const c = (q) => Math.max(0, q);
    for (let j = c(Math.floor((Math.min(y1, y2) - r) * N)); j <= Math.min(GH - 1, (Math.max(y1, y2) + r) * N); j++) {
      for (let i = c(Math.floor((Math.min(x1, x2) - r) * N)); i <= Math.min(GW - 1, (Math.max(x1, x2) + r) * N); i++) {
        const x = (i + 0.5) / N, y = (j + 0.5) / N, dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, k = l ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)) : 0;
        if (Math.hypot(x - x1 - dx * k, y - y1 - dy * k) > r) continue;
        const at = j * GW + i;
        if (v === 0 ? this.m[at] === EARTH : true) { this.m[at] = v; changed++; }
      }
    }
    return changed;
  }
  hole(x, y, r) { this.stroke(x, y, x, y, r, 0); }
  // she digs from one point to the next; how much earth went (in cells)
  dig(x1, y1, x2, y2, r = DIG) {
    const had = this.stroke(x1, Math.max(r - 1, y1), x2, Math.max(r - 1, y2), r, 0);
    this.balls.forEach((b) => { b.still = 0; b.tries = 0; });
    return had;
  }
  solid(x, y) { const i = Math.floor(x * N), j = Math.floor(y * N); return i < 0 || i >= GW || j >= GH || (j >= 0 && this.m[j * GW + i] > 0); }
  step(dt) {
    const steps = 4, h = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (const b of this.balls) {
        if (b.still > 1.2) continue;
        b.vy += 120 * h; b.vx *= 1 - 0.25 * h;
        if (b.floor) b.vx += Math.sign(this.h - b.x) * 70 * h;
        const sp = Math.hypot(b.vx, b.vy); if (sp > 90) { b.vx *= 90 / sp; b.vy *= 90 / sp; }
        b.x += b.vx * h; b.y += b.vy * h;
        this.wall(b);
        if (b.y > FLOOR - BALL) { b.y = FLOOR - BALL; b.vy = Math.min(0, b.vy); }
      }
      for (let i = 0; i < this.balls.length; i++) for (let j = i + 1; j < this.balls.length; j++) {
        const a = this.balls[i], b = this.balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        // what lay on another one wakes up when that one rolls away
        if (d < BALL * 2.5 && (a.still > 1 || b.still > 1) && Math.max(Math.hypot(a.vx, a.vy), Math.hypot(b.vx, b.vy)) > 4) { a.still = 0; b.still = 0; }
        if (d >= BALL * 2 || d < 1e-4) continue;
        const nx = dx / d, ny = dy / d, p = (BALL * 2 - d) / 2, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p;
        if (v < 0) { a.vx += nx * v * 0.6; a.vy += ny * v * 0.6; b.vx -= nx * v * 0.6; b.vy -= ny * v * 0.6; }
        if (Math.abs(v) > 4) { a.still = 0; b.still = 0; }
      }
      for (const [x, y] of this.b.m || []) for (const b of this.balls) {
        const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
        if (d < BALL + 5 && b.vy > 0) { b.vy = -88; b.vx += dx > 0 || Math.random() < 0.5 ? 16 : -16; b.still = 0; this.events.push({ t: 'spring', x, y }); }
      }
    }
    for (const b of this.balls) {
      const v = Math.hypot(b.vx, b.vy); b.still = v < 2.2 ? b.still + dt : 0; b.a += (b.vx / BALL) * dt;
      // the lowest earth slopes to the burrow: a carrot that lies there rolls in as soon as the way is open
      b.floor = b.kind === 'carrot' && b.y > FLOOR - 17 && this.open(b); if (b.floor && b.still < 3) b.still = Math.min(b.still, 1);
      // in one place for a moment though there is a way on: a little hop, and they come apart
      if (!(Math.hypot(b.x - b.ax, b.y - b.ay) < 0.8)) { b.ax = b.x; b.ay = b.y; b.rest = 0; } else b.rest += dt;
      if (b.kind === 'carrot' && b.rest > 0.6 && (b.tries || 0) < 6 && this.jammed(b)) { b.tries = (b.tries || 0) + 1; b.still = b.rest = 0; b.vy = -40; b.vx = (Math.random() - 0.5) * 24; }
      this.gems = this.gems.filter((q) => { if (Math.hypot(q.x - b.x, q.y - b.y) > BALL + 3.4) return true; this.got++; this.events.push({ t: 'gem', x: q.x, y: q.y }); return false; });
      if (b.y > FLOOR - 16 && Math.abs(b.x - this.h) < 11) { b.in = true; if (b.kind === 'carrot') this.caught++; else this.bad++; this.events.push({ t: b.kind, x: b.x, y: b.y }); }
    }
    this.balls = this.balls.filter((b) => !b.in);
  }
  // two side by side over a hole that would let them through one by one, or one leaning on another that wants to roll away
  jammed(b) {
    if ([1, 4, 7].every((d) => !this.solid(b.x, b.y + BALL + d))) return true;
    return !b.floor && b.y > FLOOR - 20 && this.balls.some((q) => q.floor && q !== b && q.y > b.y && Math.hypot(q.x - b.x, q.y - b.y) < BALL * 2.3);
  }
  // is there a way along the floor from this ball to the burrow
  open(b) {
    const to = Math.sign(this.h - b.x);
    for (let x = b.x + to * BALL; (this.h - x) * to > 11; x += to * 0.8) { let free = false; for (let y = b.y - 5; y <= b.y + 2 && !free; y += 0.7) free = !this.solid(x, y) && !this.solid(x, y - 2); if (!free) return false; }
    return true;
  }
  // out of the earth: away from the solid cells round it, losing most of the speed into it
  wall(b) {
    let nx = 0, ny = 0, n = 0, deep = 0;
    const r = BALL, i0 = Math.floor((b.x - r) * N), i1 = Math.floor((b.x + r) * N), j0 = Math.floor((b.y - r) * N), j1 = Math.floor((b.y + r) * N);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!(i < 0 || i >= GW || j >= GH || (j >= 0 && this.m[j * GW + i] > 0))) continue;
      const dx = b.x - (i + 0.5) / N, dy = b.y - (j + 0.5) / N, d = Math.hypot(dx, dy);
      if (d >= r) continue;
      const w = r - d; nx += (dx / (d || 1)) * w; ny += (dy / (d || 1)) * w; n++; deep = Math.max(deep, w);
    }
    if (!n) return;
    const l = Math.hypot(nx, ny); if (l < 1e-5) return;
    nx /= l; ny /= l;
    b.x += nx * deep * 0.7; b.y += ny * deep * 0.7;
    const v = b.vx * nx + b.vy * ny;
    if (v < 0) { const e = v < -25 ? 1.28 : 1; b.vx -= nx * v * e; b.vy -= ny * v * e; }
  }
  get done() { return this.caught >= this.total; }
}
