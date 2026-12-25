// Tali while he visits: a dog with his own life, not a picture at the edge. He comes running from far off, sniffs
// about, digs, lies down by Lucky, runs rings round him and wants to be chased, comes along when Lucky is called and
// catches the ball when it is thrown to his side. He goes the way he came, into the distance.
// Where he is: --dx his middle in % of the scene, --dfar how deep in the picture (0 his place, 1 far off).
//   const tali = createTali(api);  tali.tick(now)  tali.come(x, up)  tali.catch(x, up, ms, then)  tali.arrive()  tali.leave()
import { TALI } from './mindlines.js';
import { sfx } from './sound.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const HOME = 78;

// api: ui, kit (antics), life, hop, fxAt, hearts, here() he is here, free() nothing else goes on, may(rank) it can begin now (pace.js), active(), svg(face), wide()
export function createTali(api) {
  const { ui, kit, life } = api, D = ui.dog;
  let run = 0, busy = null, nextAt = 0, last = '', x = HOME;
  const body = () => D.querySelector('.dog-body');
  const feet = () => { const b = body(); if (!b) return [0, 0]; const r = b.getBoundingClientRect(), s = ui.scene.getBoundingClientRect(); return [r.left - s.left + r.width / 2, r.bottom - s.top - 8]; };
  const headAt = () => { const b = body(); if (!b) return [0, 0]; const r = b.getBoundingClientRect(), s = ui.scene.getBoundingClientRect(); return [r.left - s.left + r.width / 2, r.top - s.top + 6]; };
  function face(f, ms) {
    const b = body(); if (!b) return;
    const set = (k) => { const old = b.querySelector('.dog-svg'); if (old) old.outerHTML = api.svg(k); };
    set(f); clearTimeout(face.t);
    if (ms) face.t = setTimeout(() => { if (body()) set('happy'); }, ms);
  }
  const cls = (c, ms) => { const b = body(); if (b) api.hop(b, c, ms); };

  // ---------- running about ----------
  function place(px, far = 0, ms = 0) {
    D.style.setProperty('--dgo', ms + 'ms');
    D.style.setProperty('--dx', px + '%');
    D.style.setProperty('--dfar', far);
    D.classList.toggle('behind', far > 0.18);
    x = px;
  }
  const timeTo = (px, far, was) => clamp(Math.abs(px - x) * 13 + Math.abs(far - was) * 700, 280, 1700);
  // a scene of his: its steps stop when another begins (a tap, a call, the ball)
  function begin(name) { stop(); const s = { name, id: ++run, timers: [] }; busy = s; return s; }
  const at = (s, ms, fn) => { if (busy === s) s.timers.push(setTimeout(() => { if (busy === s && api.here()) fn(); }, ms)); };
  function stop() { const s = busy; if (!s) return; busy = null; s.timers.forEach(clearTimeout); if (body()?.classList.contains('d-lie')) face('happy'); body()?.classList.remove('d-run', 'd-sniff', 'd-lie', 'd-bow'); }
  const farNow = () => parseFloat(D.style.getPropertyValue('--dfar')) || 0;
  function go(s, px, far, then, quick = 1) {
    const ms = timeTo(px, far, farNow()) / quick, b = body();
    if (b) { b.classList.remove('d-sniff', 'd-lie', 'd-bow'); b.classList.add('d-run'); }
    place(px, far, ms);
    at(s, ms + 40, () => { body()?.classList.remove('d-run'); then?.(); });
    return ms;
  }
  const home = (s) => go(s, HOME, 0, () => { if (busy === s) busy = null; });
  const luckyLooks = (ms = 2) => { const b = body(); if (!b) return; const r = b.getBoundingClientRect(); life.lookAt(r.left + r.width / 2, r.top + r.height * 0.4, ms); };

  // ---------- what he does by himself ----------
  const HABITS = {
    sniff: { w: 3, run(s) {
      const px = 56 + Math.random() * 36, far = 0.15 + Math.random() * (api.wide() ? 0.7 : 0.3);
      go(s, px, far, () => {
        body()?.classList.add('d-sniff'); sfx.sniff(); luckyLooks(3);
        at(s, 1700, () => {
          body()?.classList.remove('d-sniff');
          if (Math.random() < 0.55) return dig(s);
          sfx.bark(); cls('perk', 1300); at(s, 1000, () => home(s));
        });
      });
    } },
    ring: { w: 2, run(s) { // round Lucky and back: come and catch me!
      body()?.classList.add('d-bow'); sfx.bark(); luckyLooks(3);
      at(s, 900, () => { kit.pose('laugh', 2600, 'hop'); go(s, 60, 0.45, () => go(s, 8, 0.5, () => { luckyLooks(2); go(s, 60, -0.04, () => { sfx.happy(); cls('tgTongue', 700); api.hearts(...headAt(), 2); home(s); }, 1.25); }, 1.25), 1.2); });
    } },
    cuddle: { w: 2, run(s) { // he sits right by Lucky
      go(s, 58, 0, () => { face('happy'); luckyLooks(4); kit.pose('happy', 3200); api.hearts(...headAt(), 3); sfx.purr(); at(s, 700, () => cls('tgTilt', 700)); at(s, 3600, () => home(s)); });
    } },
    nap: { w: 1.1, run(s) {
      go(s, 66 + Math.random() * 18, 0.1, () => {
        body()?.classList.add('d-lie'); face('sleep'); sfx.yawn();
        at(s, 900, () => kit.popUp('💤', headAt()[0] + 22, headAt()[1] + 4, 2400, 24, 'pop-rise'));
        at(s, 3300, () => kit.popUp('💤', headAt()[0] + 22, headAt()[1] + 4, 2400, 24, 'pop-rise'));
        at(s, 6200, () => { face('surprised', 700); body()?.classList.remove('d-lie'); cls('perk', 900); at(s, 900, () => home(s)); });
      });
    } },
    look: { w: 2, run(s) { life.lookAt(innerWidth / 2, innerHeight * 0.85, 3); cls('tgTilt', 800); at(s, 900, () => { cls('tgTongue', 700); sfx.pop(); }); at(s, 1700, () => home(s)); } },
    tail: { w: 1, run(s) { cls('dogspin', 1400); sfx.whoosh(); luckyLooks(3); at(s, 1500, () => { face('surprised', 900); at(s, 900, () => home(s)); }); } },
  };
  function dig(s) {
    const b = body(); if (!b) return;
    api.hop(b, 'tgDig', 1500);
    [0, 380, 760, 1140].forEach((d) => at(s, d, () => { api.fxAt(...feet(), ['💨', '🟤'], 2, 'spark'); sfx.puff(); }));
    at(s, 1600, () => {
      const [fx, fy] = feet();
      kit.popUp(pick(['🦴', '🦴', '🧦', '🥕', '🪶']), fx + 26, fy - 14, 2400, 30); sfx.sparkle(); face('happy'); if (api.may(1)) kit.line(TALI.found, 0.8, 60e3, 'dog');
      at(s, 2100, () => home(s));
    });
  }

  function tick(now) {
    if (!api.here() || busy || now < nextAt || !api.free() || !api.may(0)) return;
    nextAt = now + (api.active() ? 17000 + Math.random() * 14000 : 24000 + Math.random() * 20000);
    const list = Object.entries(HABITS).filter(([k]) => k !== last);
    let r = Math.random() * list.reduce((a, [, h]) => a + h.w, 0);
    want((list.find(([, h]) => (r -= h.w) < 0) || list[0])[0]);
  }
  function want(k) { last = k; const s = begin(k); HABITS[k].run(s); }

  // ---------- with Lucky ----------
  // she called Lucky over: Tali comes too, and he is quicker
  // px: on the screen; he himself runs in the wide world, which the camera may have turned
  const off = () => (life.panTo / (ui.scene.clientWidth || 390)) * 100;
  function come(px, up) {
    if (!api.here()) return;
    const s = begin('come');
    sfx.bark();
    go(s, (px + 27 <= 93 ? Math.max(54, px + 27) : clamp(px - 30, 10, 92)) - off(), // beside him, on the side where there is room
      clamp(up, 0, 0.8), () => { cls('hop', 700); at(s, 4200, () => home(s)); }, 1.4);
  }
  // the ball comes his way: he jumps for it; then() when he has it, at the point where it is
  function catchBall(px, up, ms, then) {
    const s = begin('ball');
    go(s, clamp(px, 56, 92) - off(), clamp(up, 0, 0.6), null, 2);
    at(s, ms, () => { cls('d-leap', 650); sfx.bark(); face('happy'); then(headAt()); at(s, 1200, () => home(s)); });
  }

  // ---------- coming and going ----------
  function reset() { stop(); clearTimeout(face.t); place(HOME, 0, 0); D.classList.remove('behind'); nextAt = Date.now() + 14e3; }
  // out of the distance: a small dog on the horizon who grows as he runs
  function arrive(ms = 1900) {
    const s = begin('arrive');
    place(94, 1.55, 0); D.style.opacity = 0;
    void D.offsetWidth;
    requestAnimationFrame(() => { if (busy !== s) return; D.style.opacity = ''; body()?.classList.add('d-run'); luckyLooks(1); place(HOME, 0, ms); });
    [400, 900, 1400].forEach((d) => at(s, d, () => luckyLooks(1.2)));
    at(s, ms + 50, () => { body()?.classList.remove('d-run'); cls('hop', 600); busy = null; });
  }
  function leave(done) {
    const b = body();
    stop();
    if (!b) return done();
    b.classList.add('d-run'); luckyLooks(2);
    place(96, 1.55, 1700); D.classList.add('off');
    setTimeout(() => { D.classList.remove('off'); done(); }, 1650);
  }
  return { tick, want, face, come, catch: catchBall, arrive, leave, reset, stop: () => { const b = busy; stop(); if (b) { const s = begin('back'); home(s); } }, busy: () => !!busy, habits: Object.keys(HABITS), wait: (ms) => { nextAt = Math.max(nextAt, Date.now() + ms); } };
}
