// The living movement that no CSS class makes: springs, not timelines. Lucky breathes, his heavy ears swing after his
// head, his eyes and then his head follow a finger, his pupils widen when he is glad; the camera drifts, comes nearer
// for a cuddle and looks round the world when she drags the picture. Everything here turns wrappers (.r-…, .cam, .lay-…)
// that no class animates, so scenes and moves run on top of it.
//   const life = createLife({ ui, awake })
//   life.lookAt(x, y | null)  life.push(vx, vy)  life.mood({ glad, sleepy })  life.zoom(k, ms)  life.pan(px)  life.weather(kind)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// a damped spring towards a target: k how stiff, d how soon it settles
class Spring {
  constructor(k = 120, d = 14, x = 0) { this.k = k; this.d = d; this.x = x; this.v = 0; this.to = x; }
  step(dt) { this.v += ((this.to - this.x) * this.k - this.v * this.d) * dt; this.x += this.v * dt; return this.x; }
}

export function createLife({ ui, awake = () => true, still = matchMedia('(prefers-reduced-motion: reduce)').matches }) {
  const S = {
    hx: new Spring(70, 11), hy: new Spring(70, 11), tilt: new Spring(60, 8),            // the head turns and leans
    ex: new Spring(320, 26), ey: new Spring(320, 26), pupil: new Spring(60, 12, 1),       // the eyes get there first
    earL: new Spring(46, 4.2), earR: new Spring(42, 4), bx: new Spring(80, 10), by: new Spring(140, 9), // ears, body
    tail: new Spring(120, 7), zoom: new Spring(26, 9, 1), pan: new Spring(34, 11), camY: new Spring(26, 9),
    dx: new Spring(80, 11), dy: new Spring(80, 11), dex: new Spring(300, 24), dey: new Spring(300, 24), dEar: new Spring(90, 6), // Tali
  };
  let gaze = null, gazeUntil = 0, glad = 0, sleepy = false, t = 0, last = 0, wide = 0, nose = 0, noseAt = 2, glanceAt = 3, glance = [0, 0], lastX = null, vx = 0, q = {};
  // the parts of the two drawings; looked up again when a drawing is replaced
  const part = (root, sel) => { const c = (q[sel] ||= {}); if (c.root !== root || !c.el?.isConnected) { c.root = root; c.el = root?.querySelector(sel) || null; } return c.el; };
  const set = (el, tr) => { if (el && el._t !== tr) { el._t = tr; el.setAttribute('transform', tr); } };
  const f = (v) => v.toFixed(2);

  function frame(ms) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = 0; return; }
    let dt = last ? (ms - last) / 1000 : 0.016;
    last = ms;
    if (dt > 0.1) dt = 0.1;
    t += dt;
    camera(dt);
    if (!awake()) return;
    for (let left = dt; left > 0; left -= 0.012) animals(Math.min(left, 0.012)); // small steps: a spring stays calm on a slow phone
    draw();
    sky.tick?.(dt);
  }

  function animals(dt) {
    const L = ui.lucky, box = L.offsetWidth;
    // where he looks: her finger, or a slow glance of his own
    let gx = 0, gy = 0;
    if (gaze && t < gazeUntil) [gx, gy] = gaze;
    else {
      if (t > glanceAt) { glanceAt = t + 1.6 + Math.random() * 3.6; glance = Math.random() < 0.4 ? [0, 0] : [Math.random() * 1.6 - 0.8, Math.random() * 0.8 - 0.35]; }
      [gx, gy] = glance;
    }
    if (sleepy) gx = gy = 0;
    S.ex.to = gx * 3; S.ey.to = gy * 2.4;
    S.hx.to = gx * 3.4; S.hy.to = gy * 2.6; S.tilt.to = gx * 2.2 + Math.sin(t * 0.37) * 0.9;
    S.pupil.to = sleepy ? 0.8 : 1 + glad * 0.24 + Math.sin(t * 0.9) * 0.03;
    // his own movement across the scene swings what hangs from him
    const r = L.getBoundingClientRect(), cx = r.left + r.width / 2;
    if (lastX !== null) vx += (clamp((cx - lastX) / dt / (box || 1), -6, 6) - vx) * Math.min(1, dt * 12);
    lastX = cx;
    const swing = -vx * 6 - S.hx.v * 0.35 - S.tilt.v * 0.5;
    S.earL.to = swing + Math.sin(t * 1.1) * 0.7 + S.by.x * 0.5; S.earR.to = swing + Math.sin(t * 1.1 + 0.7) * 0.7 - S.by.x * 0.5;
    S.bx.to = -vx * 1.4; S.by.to = 0;
    S.tail.to = Math.sin(t * 1.7) * 1.5 + glad * Math.sin(t * 16) * 9;
    if (t > noseAt) { nose = 0.55; noseAt = t + 1.4 + Math.random() * 4; } // a bunny's nose is never still for long
    nose = Math.max(0, nose - dt);
    const dgx = gaze && t < gazeUntil ? gaze[0] : glance[0] * -0.7, dgy = gaze && t < gazeUntil ? gaze[1] : glance[1];
    S.dex.to = dgx * 2.8; S.dey.to = dgy * 2.2; S.dx.to = dgx * 4; S.dy.to = dgy * 2.4; S.dEar.to = -S.dx.v * 0.5 + (Math.random() < dt * 0.35 ? 60 : 0);
    for (const k in S) if (k !== 'zoom' && k !== 'pan' && k !== 'camY') S[k].step(dt);
  }

  function draw() {
    if (still) return;
    const A = ui.luckyArt;
    if (A) {
      const br = Math.sin(t * (sleepy ? 1.25 : 2.1)) * (sleepy ? 0.016 : 0.009), sq = clamp(S.by.x / 100, -0.12, 0.12);
      set(part(A, '.r-body'), `translate(${f(S.bx.x)} 0) translate(100 202) scale(${(1 - br * 0.5 - sq * 0.6).toFixed(4)} ${(1 + br + sq).toFixed(4)}) translate(-100 -202)`);
      // the head turns: it moves a little, the face on it moves more, and the ears stay behind
      const hx = S.hx.x, hy = S.hy.x + br * -90;
      set(part(A, '.r-head'), `translate(${f(hx + S.bx.x * 1.3)} ${f(hy + sq * -60)}) rotate(${f(S.tilt.x)} 100 132)`);
      const face = `translate(${f(hx * 0.72)} ${f(S.hy.x * 0.6)}) translate(100 100) scale(${(1 - Math.abs(hx) * 0.004).toFixed(4)} 1) translate(-100 -100)`;
      for (const c of ['.r-face', '.w-face', '.w-under']) set(part(A, c), face); // glasses and masks go with it
      set(part(A, '.r-ear-l'), `translate(${f(-hx * 0.5)} 0) rotate(${f(S.earL.x)} 60 64)`);
      set(part(A, '.r-ear-r'), `translate(${f(-hx * 0.5)} 0) rotate(${f(S.earR.x)} 140 64)`);
      set(part(A, '.r-tail'), `rotate(${f(S.tail.x)} 146 180)`);
      const g = `translate(${f(S.ex.x)} ${f(S.ey.x)})`, p = S.pupil.x;
      for (const e of A.querySelectorAll('.eyes .gaze')) { set(e, g); const c = e.lastElementChild; if (c._p !== (c._p = p.toFixed(2))) c.style.transform = `scale(${c._p})`; }
      const nz = part(A, '.nose path');
      if (nz) set(nz, nose > 0 ? `translate(0 ${f(Math.sin(nose * 46) * 0.7)})` : '');
    }
    const D = ui.dog.firstElementChild && ui.dog;
    if (D) {
      const b = Math.sin(t * 3.4) * 0.012;
      set(part(D, '.r-body'), `translate(100 202) scale(1 ${(1 + b).toFixed(4)}) translate(-100 -202)`);
      set(part(D, '.dog-svg .r-head'), `translate(${f(S.dx.x * 0.8)} ${f(S.dy.x + b * -60)}) rotate(${f(S.dx.x * 0.9)} 100 130)`);
      set(part(D, '.dog-svg .r-face'), `translate(${f(S.dx.x * 0.6)} ${f(S.dy.x * 0.5)})`);
      set(part(D, '.dog-svg .r-ear-l'), `rotate(${f(S.dEar.x * 0.5)} 78 72)`); set(part(D, '.dog-svg .r-ear-r'), `rotate(${f(-S.dEar.x * 0.4)} 122 72)`);
      const dg = `translate(${f(S.dex.x)} ${f(S.dey.x)})`;
      for (const e of D.querySelectorAll('.gaze')) set(e, dg);
    }
  }

  // ---------- the camera ----------
  let backAt = 0;
  function camera(dt) {
    if (backAt && t > backAt) { backAt = 0; S.pan.to = 0; }
    S.zoom.step(dt); S.pan.step(dt); S.camY.step(dt);
    const w = ui.scene.clientWidth, z = still ? S.zoom.to : S.zoom.x, sway = still || !wide ? 0 : Math.sin(t * 0.13) * 5, px = S.pan.x + sway;
    const tr = `translate3d(${f(px)}px, ${f(S.camY.x)}px, 0) scale(${z.toFixed(4)})`;
    if (ui.cam._t !== tr) { ui.cam._t = tr; ui.cam.style.transform = tr; }
    if (!wide) return;
    // what is far moves less: the layers slide back a part of the way (in the picture's own units)
    const u = px * (400 / (w || 400));
    for (const [sel, k] of [['.lay-sky', 0.86], ['.lay-far', 0.62], ['.lay-cloud', 0.74]]) set(part(ui.bg, sel), `translate(${f(-u * k)} 0)`);
    set(part(ui.near, '.lay-near'), `translate(${f(u * 0.35)} 0)`);
  }

  // ---------- the air: petals, snow, fireflies… on one small canvas ----------
  const sky = makeAir(ui, still);

  requestAnimationFrame(frame);
  return {
    // a point of the screen he looks at (null: he looks where he likes)
    lookAt(x, y, secs = 2.4) {
      if (x === null) { gaze = null; return; }
      const r = ui.lucky.getBoundingClientRect();
      gaze = [clamp((x - r.left - r.width / 2) / (r.width * 0.9), -1, 1), clamp((y - r.top - r.height * 0.42) / (r.height * 0.8), -1, 1)];
      gazeUntil = t + secs;
    },
    // a touch pushes him: he gives way and swings back
    push(ax = 0, ay = 0) { S.bx.v += ax * 40; S.by.v += ay * 130; S.tilt.v += ax * 30; S.earL.v -= ax * 120 + ay * 60; S.earR.v -= ax * 120 - ay * 60; },
    mood(m) { if ('glad' in m) glad = m.glad; if ('sleepy' in m) sleepy = m.sleepy; },
    zoom(k = 1, y = 0) { S.zoom.to = k; S.camY.to = y; },
    room(k) { wide = k; if (!k) { S.pan.to = 0; S.pan.x = 0; } },
    // keep: the camera stays where she turned it (while she decorates)
    pan(dx, keep = false) { const lim = (ui.scene.clientWidth || 390) * 0.46 * wide; S.pan.x = S.pan.to = clamp(S.pan.x + dx, -lim, lim); S.pan.v = 0; backAt = keep ? 0 : t + 6; },
    // turns by itself to a place of the wide world (px: how far the picture goes) and stays for secs, or until she turns it (0)
    turn(px, secs = 0) { const lim = (ui.scene.clientWidth || 390) * 0.46 * wide; S.pan.to = clamp(px, -lim, lim); if (still) S.pan.x = S.pan.to; backAt = secs ? t + secs : 0; },
    back(secs) { if (Math.abs(S.pan.to) > 1) backAt = t + secs; },
    // coming to a new place: the camera glides in from the side and stops at him
    arrive(dir) { if (still || !wide) return; S.pan.x = dir * (ui.scene.clientWidth || 390) * 0.4 * wide; S.pan.v = 0; S.pan.to = 0; backAt = 0; },
    get panX() { return S.pan.x; },
    get panTo() { return S.pan.to; }, // where it will be when it has stopped
    home() { backAt = 0; S.pan.to = 0; },
    away: () => Math.abs(S.pan.to) > 24,
    air: (kind) => sky.kind(kind),
    get t() { return t; },
  };
}

// Soft particles over the world: a few dozen, drawn at the screen's half resolution, thirty times a second
function makeAir(ui, still) {
  const cv = ui.air, g = cv.getContext('2d');
  let kind = null, P = [], w = 0, h = 0, acc = 0, wind = 0, T = 0;
  const R = Math.random;
  const KINDS = {
    petals: { n: 12, make: () => ({ x: R() * w, y: R() * h - h, s: 3 + R() * 3.5, v: 16 + R() * 20, a: R() * 6, w: 1 + R() * 2, c: R() < 0.5 ? '#FFC4DA' : '#FFE3EE' }) },
    snow: { n: 70, make: () => ({ x: R() * w, y: R() * h - h, s: 0.8 + R() * R() * 3.4, v: 18 + R() * 34, a: R() * 6, w: 0.6 + R(), c: '#fff' }) },
    fireflies: { n: 16, make: () => ({ x: R() * w, y: h * (0.35 + R() * 0.6), s: 1.4 + R() * 1.5, v: 0, a: R() * 6, w: 0.4 + R() * 0.8, c: '#FFF3A0' }) },
    pollen: { n: 18, make: () => ({ x: R() * w, y: R() * h, s: 0.8 + R() * 1.4, v: -3 - R() * 5, a: R() * 6, w: 0.5 + R(), c: '#FFF8D8' }) },
    bubbles: { n: 18, make: () => ({ x: R() * w, y: h + R() * h, s: 2 + R() * 5, v: -22 - R() * 26, a: R() * 6, w: 1 + R(), c: '#E8FBFF' }) },
    dust: { n: 20, make: () => ({ x: R() * w, y: R() * h, s: 0.6 + R() * 1.1, v: 3 + R() * 4, a: R() * 6, w: 0.3 + R() * 0.5, c: '#FFFFFF' }) },
    rain: { n: 80, make: () => ({ x: R() * w, y: R() * h - h, s: 8 + R() * 8, v: 620 + R() * 260, a: 0, w: 0, c: '#D9ECFF' }) },
  };
  function size() {
    const r = ui.scene.getBoundingClientRect(), top = r.top, k = 1.5;
    w = r.width; h = innerHeight;
    cv.style.top = -top + 'px'; cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = w * k; cv.height = h * k; g.setTransform(k, 0, 0, k, 0, 0);
  }
  return {
    kind(k) {
      if (still) k = null;
      if (k === kind && w) return;
      kind = k; P = []; size();
      if (k && KINDS[k]) { P = Array.from({ length: KINDS[k].n }, () => { const p = KINDS[k].make(); if (k !== 'bubbles') p.y = R() * h; return p; }); } else g.clearRect(0, 0, w, h);
    },
    tick(dt) {
      if (!kind || !P.length) return;
      acc += dt; T += dt;
      if (acc < 0.032) return;
      dt = Math.min(acc, 0.1); acc = 0;
      wind += (Math.sin(T * 0.21) * 14 + Math.sin(T * 0.07) * 10 - wind) * dt;
      g.clearRect(0, 0, w, h);
      for (const p of P) {
        p.a += p.w * dt * 2;
        if (kind === 'fireflies') { p.x += Math.cos(p.a * 0.7) * 12 * dt; p.y += Math.sin(p.a) * 10 * dt; } else { p.y += p.v * dt; p.x += (wind + Math.sin(p.a) * 14) * dt * (kind === 'rain' ? 0.4 : 1); }
        if (p.y > h + 12 || p.y < -h * 0.2 - 20 && p.v < 0 || p.x < -30 || p.x > w + 30) { Object.assign(p, KINDS[kind].make()); if (p.v > 0) p.y = -12; else if (p.v < 0) p.y = h + 12; if (p.x > w + 20) p.x = -10; }
        g.fillStyle = p.c;
        if (kind === 'petals') { g.globalAlpha = 0.92; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.beginPath(); g.ellipse(0, 0, p.s, p.s * (0.35 + 0.3 * Math.abs(Math.sin(p.a * 1.3))), 0, 0, 7); g.fill(); g.restore(); }
        else if (kind === 'fireflies') { const b = 0.35 + 0.65 * Math.max(0, Math.sin(p.a * 2.1)); g.globalAlpha = b * 0.25; g.beginPath(); g.arc(p.x, p.y, p.s * 4.5, 0, 7); g.fill(); g.globalAlpha = b; g.beginPath(); g.arc(p.x, p.y, p.s, 0, 7); g.fill(); }
        else if (kind === 'bubbles') { g.globalAlpha = 0.5; g.strokeStyle = p.c; g.lineWidth = 1; g.beginPath(); g.arc(p.x, p.y, p.s, 0, 7); g.stroke(); g.globalAlpha = 0.8; g.beginPath(); g.arc(p.x - p.s * 0.35, p.y - p.s * 0.35, p.s * 0.2, 0, 7); g.fill(); }
        else if (kind === 'rain') { g.globalAlpha = 0.45; g.fillRect(p.x, p.y, 1, p.s); }
        else { g.globalAlpha = kind === 'snow' ? 0.92 : 0.6; g.beginPath(); g.arc(p.x, p.y, p.s, 0, 7); g.fill(); }
      }
      g.globalAlpha = 1;
    },
  };
}
