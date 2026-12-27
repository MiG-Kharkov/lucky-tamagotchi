// What the Tricky ones share: Lucky sits in a corner and plays along, a finger shows how, a hint comes when she has been
// still for a long while. They are always open and always the same (no season, no clock, nothing taken away).
//
// How to play: the first time she opens a game (and any time with "How to play" on its card, ctx.demo), Lucky plays a
// round himself, slowly: a finger shows each step and he says it out loud. In the game Lucky has a 💡: a tap on him
// gives a hint, and the 💡 glows when she has been still for a while. What a hint gave away is worth less, so it never
// comes by itself, and what the next answer is worth can always be seen. English first, the Russian small under it.

import { watchAway } from './gamekit.js';

export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const wait = (list, ms) => new Promise((r) => list.push(setTimeout(r, ms)));

// Lucky's words in all of them ([ru, en]); they are voiced (tools/gen-voices.mjs)
export const TRICKY_LINES = {
  yay: [['Отлично!', 'Brilliant!'], ['Вот это да!', 'Wow!'], ['Точно!', 'Spot on!'], ['Ого. Неплохо.', 'Ooh. Not bad.'], ['Ну ты даёшь!', "You're good at this!"]],
  oops: [['Почти!', 'Almost!'], ['Ой. Почти.', 'Ooh. Close.'], ['Мимо. Тали не скажем.', "Nope. We won't tell Tali."], ['Я бы тоже ошибся!', "I'd have got that wrong too!"]],
  yourTurn: [['Вот так! Теперь ты!', "That's how! Now it's your turn!"]],
  offer: [['Застряла? Нажми на меня, подскажу.', 'Stuck? Tap me for a hint.']],
};
const BL = TRICKY_LINES;

// ---------- what they share ----------

// Lucky in the corner: his face and a word now and then, said out loud (English; the Russian under it when translating).
// With his 💡 on, a tap on him gives a hint: ask() is true when there was one to give
export function luckyCorner(ctx) {
  const box = document.createElement('div');
  box.className = 'bg-lucky';
  box.innerHTML = `<button class="bgl-btn" aria-label="${ctx.tr('bgHint')}"><div class="bgl-pic">${ctx.svgOk}</div><i class="bgl-lamp">💡</i></button><div class="bgl-say" hidden></div>`;
  ctx.stage.appendChild(box);
  const btn = box.querySelector('.bgl-btn'), pic = box.querySelector('.bgl-pic'), bubble = box.querySelector('.bgl-say');
  let t = 0, ask = null;
  const hop = () => { pic.classList.remove('hop'); void pic.offsetWidth; pic.classList.add('hop'); };
  btn.onclick = () => { ctx.sfx.tap(); hop(); if (btn.classList.contains('on')) { if (!ctx.knows?.('lamp')) ctx.learn?.('lamp'); ask?.(); } }; // no hint now: he only hops
  return {
    onAsk(fn) { ask = fn; },
    lamp(on) { btn.classList.toggle('on', on); btn.classList.remove('offer'); },
    // she has been still for a while: his 💡 glows (aloud: with a word too, till she has asked him once). False: there is no
    // hint now
    get asked() { return !!ctx.knows?.('lamp'); },
    offer(aloud) { if (!btn.classList.contains('on')) return false; btn.classList.add('offer'); if (aloud && !this.asked) this.say(BL.offer[0]); hop(); return true; },
    calm() { btn.classList.remove('offer'); },
    // pair: [ru, en]; hold: stays until the next word (the demo)
    say(pair, face = 'ok', hold = false) {
      pic.innerHTML = face === 'happy' ? ctx.svgHappy : face === 'sad' ? ctx.svgSad : ctx.svgOk;
      pic.classList.remove('hop');
      void pic.offsetWidth;
      if (face === 'happy') pic.classList.add('hop');
      if (!pair) return;
      const [ru, en] = pair;
      bubble.innerHTML = `${ctx.lang === 'ru' ? ru : en}${ctx.translate ? `<small>${ctx.lang === 'ru' ? en : ru}</small>` : ''}`;
      bubble.hidden = false;
      ctx.speak?.(pair);
      clearTimeout(t);
      if (!hold) t = setTimeout(() => { bubble.hidden = true; }, 3200);
    },
    hush() { clearTimeout(t); bubble.hidden = true; }, // his bubble goes: something has to be seen there
    stop() { clearTimeout(t); },
  };
}
export const sayOne = (lucky, list, face, hold) => lucky.say(pick(list), face, hold);

// A finger that shows what to do: it moves to a thing and taps it
export function coach(ctx) {
  const hand = document.createElement('div');
  hand.className = 'bg-hand';
  hand.hidden = true;
  hand.textContent = '👆';
  ctx.stage.appendChild(hand);
  const T = [];
  const centre = (el) => { const s = ctx.stage.getBoundingClientRect(), r = el.getBoundingClientRect(); return [r.left - s.left + r.width / 2, r.top - s.top + r.height / 2]; };
  return {
    async to(el, tap = true) {
      if (!el) return;
      const [x, y] = centre(el);
      if (hand.hidden) {
        hand.style.transition = 'none';
        hand.style.translate = `${x}px ${y + 70}px`;
        hand.hidden = false;
        void hand.offsetWidth;
        hand.style.transition = '';
      }
      hand.style.translate = `${x}px ${y}px`;
      await wait(T, 600);
      if (!tap) return;
      hand.classList.remove('tap');
      void hand.offsetWidth;
      hand.classList.add('tap');
      el.classList.remove('bg-ping');
      void el.offsetWidth;
      el.classList.add('bg-ping');
      await wait(T, 320);
    },
    hide() { hand.hidden = true; },
    stop() { T.forEach(clearTimeout); hand.hidden = true; },
  };
}

// The demo: her taps are held off, a "How to play" sign and a Skip button
function demoShield(ctx, onSkip) {
  const sh = document.createElement('div');
  sh.className = 'bg-shield';
  sh.innerHTML = `<span class="bg-demo-tag">👀 ${ctx.tr('howToPlay')}</span><button class="bg-skip">${ctx.tr('skip')} ⏭</button>`;
  ctx.stage.appendChild(sh);
  sh.querySelector('.bg-skip').onclick = (e) => { e.stopPropagation(); onSkip(); };
  return sh;
}

// How long she can think before he offers a hint (ms): long enough to work it out herself
export const THINK = { easy: 20000, normal: 20000, hard: 30000 };

// Still for a while: his 💡 glows for five seconds, three times at most on one board (once, when she knows it), then he leaves
// her to it. In words he says it once a game, till she has asked him for the first time. What a hint takes, it takes only when she asks for it (now: a tap on him). free: a way to show
// something that costs nothing, instead of the offer; true when it did
export function idleWatch(ms, hint, lucky, free) {
  let idle = 0, gap = ms, glows = 0, said = false;
  const id = everySec(() => {
    idle += 500;
    if (idle === 5000) lucky.calm();
    if (glows >= (lucky.asked ? 1 : 3) || idle < gap) return;
    glows++; idle = 0; gap = 25000;
    if (!free?.() && lucky.offer(!said)) said = true;
  }, 500);
  const reset = (anew) => { idle = 0; gap = ms; if (anew) glows = 0; lucky.calm(); }; // anew: another board
  return { reset, now: () => { reset(); said = true; hint(); }, stop: id.stop };
}
// A clock that stands still while the game is covered (another app, the phone turned sideways)
export function everySec(fn, ms = 1000) {
  const watch = watchAway(), id = setInterval(() => { if (!watch.away) fn(); }, ms);
  return { stop() { clearInterval(id); watch.stop(); } };
}

// Runs the game's demo when asked (ctx.demo), then the game itself. flow.on: the demo is on; each game makes its flow
// first of all, because the first round starts right here, before this function is back
export const flowOf = (ctx) => ({ on: !!ctx.demo });
export function demoOrPlay(ctx, { flow, demo, play, hand, demoT }) {
  let shield = null;
  const end = () => {
    if (!flow.on) return;
    flow.on = false;
    demoT.forEach(clearTimeout);
    demoT.length = 0;
    shield?.remove();
    hand.stop();
    ctx.howDone?.();
    ctx.onPlay?.();
    play(true);
  };
  if (flow.on) {
    shield = demoShield(ctx, end);
    demo(() => flow.on).then(end);
  } else { ctx.onPlay?.(); play(false); }
}

export const TRICKY_CSS = `
.bg-wrap { position: absolute; inset: calc(env(safe-area-inset-top, 0px) + 66px) 10px calc(env(safe-area-inset-bottom, 0px) + 92px); display: flex; flex-direction: column; align-items: center; gap: 12px; }
/* in the middle of the free place over Lucky's corner; when there is no free place, from the top */
.bg-wrap > :first-child { margin-top: auto; } .bg-wrap > :last-child { margin-bottom: auto; }
.bg-q { margin: 0; text-align: center; font-weight: 800; font-size: 16px; color: var(--ink); background: #fffd; border-radius: 14px; padding: 8px 12px; box-shadow: var(--shadow); }
.bg-q b { color: var(--pink-d); }
.bg-sub { display: block; font-size: 12px; font-weight: 600; color: var(--muted); margin-top: 2px; }
.bg-sub.inline { display: inline; }
.bg-left { display: block; font-size: 13px; color: var(--muted); }
.bg-grid { position: relative; display: grid; grid-template-columns: repeat(var(--cols, 4), minmax(0, 1fr)); gap: 7px; width: min(100%, 360px); }
.bg-grid.shake { animation: shake .4s; }
.bg-worth { display: inline-block; padding: 2px 8px; border-radius: 10px; background: #FFE9A8; color: #8A5A00; font-size: 13px; font-weight: 800; font-style: normal; line-height: 1.3; }
.bg-lucky { position: absolute; left: 8px; bottom: calc(env(safe-area-inset-bottom, 0px) + 6px); width: 92px; z-index: 9; pointer-events: none; }
.bgl-pic svg { width: 100%; height: auto; display: block; }
.bgl-btn { position: relative; display: block; width: 100%; padding: 0; background: none; pointer-events: auto; -webkit-tap-highlight-color: transparent; }
/* beside his ear: a board may come right down to him, and his bubble is on the other side */
.bgl-lamp { position: absolute; left: -5px; top: 6px; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: #FFF6CF; box-shadow: 0 0 0 2px #FFD23F, var(--shadow); font-size: 19px; font-style: normal; line-height: 1; transition: opacity .25s, scale .25s; }
.bgl-btn:not(.on) .bgl-lamp { opacity: 0; scale: .5; }
.bgl-btn.offer .bgl-lamp { animation: bglLamp 1s ease-in-out infinite; }
@keyframes bglLamp { 50% { scale: 1.3; box-shadow: 0 0 0 3px #FFD23F, 0 0 18px 6px #FFD23FB3; } }
.bgl-pic.hop { animation: trHop .5s cubic-bezier(.3, 1.6, .5, 1); }
.bgl-say { position: absolute; left: 88px; bottom: 12px; width: max-content; max-width: min(260px, 100vw - 112px); background: #fff; border-radius: 14px; padding: 7px 10px; font-weight: 800; font-size: 14px; color: var(--ink); box-shadow: var(--shadow); }
.bgl-say small { display: block; font-weight: 600; font-size: 11.5px; color: var(--muted); }
.bgl-say[hidden] { display: none; }
@keyframes trHop { 50% { transform: translateY(-12%); } }
/* how to play: the finger, the demo's shield */
.bg-hand { position: absolute; left: -17px; top: -6px; z-index: 10; font-size: 42px; line-height: 1; pointer-events: none; transition: translate .55s ease-in-out; filter: drop-shadow(0 3px 4px #0005); }
.bg-hand[hidden] { display: none; }
.bg-hand.tap { animation: bgTap .32s ease-in-out; }
@keyframes bgTap { 50% { scale: .8; } }
.bg-ping { animation: bgPing .45s ease-out; }
@keyframes bgPing { from { box-shadow: 0 0 0 0 #FF5FA2aa; } to { box-shadow: 0 0 0 14px #FF5FA200; } }
.bg-shield { position: absolute; inset: 0; z-index: 8; }
.bg-demo-tag { position: absolute; top: calc(env(safe-area-inset-top, 0px) + 20px); left: 50%; transform: translateX(-50%); padding: 5px 10px; border-radius: 14px; background: #FFE066; color: #6B4A00; font-weight: 800; font-size: 12.5px; box-shadow: var(--shadow); white-space: nowrap; }
.game:has(.bg-shield) .game-hud { z-index: 9; pointer-events: none; } .game:has(.bg-shield) .g-exit { pointer-events: auto; } .game:has(.bg-shield) .g-info { visibility: hidden; }
.bg-skip { position: absolute; right: 14px; top: calc(env(safe-area-inset-top, 0px) + 13px); z-index: 10; padding: 11px 15px; border-radius: 16px; background: #fff; color: var(--muted); font-weight: 800; font-size: 14px; box-shadow: var(--shadow); }
`;
