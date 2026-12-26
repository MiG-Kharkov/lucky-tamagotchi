// How a game goes, as a little moving picture on its card: a finger plays a few seconds of it, with the game's own
// pictures. The newer games bring theirs with them (demo, in their own files); here are the Big Run, the Moon, the tunnels,
// pairs and Copy Lucky. No words, so it says the same in any language; the rules are under it.
// kind: 'pairs' | 'copy' | 'bigrun' | 'hop' | 'dig'; t: { item, gem } of the season, or Copy Lucky's pads; me: Lucky
import { tag } from './gamekit.js';

export function cardDemo(kind, t = {}, me = '🐰') {
  let html = '';
  switch (kind) {
    case 'pairs': {
      const back = '🐾', a = '🥕', b = '🌸';
      html = [a, b, a, b].map((f, i) => `<span class="gd-card c${i}"><b>${back}</b><b class="face">${f}</b></span>`).join('') + '<span class="gd-hand">👆</span>';
      break;
    }
    case 'copy': {
      const pads = t.pads || [{ e: '🌸', c: '#FF7AB8' }, { e: '🦋', c: '#9B7BFF' }, { e: '⭐', c: '#FFD23F' }, { e: '🍀', c: '#4CD37B' }];
      html = `<span class="gd-ear">${me}🎵</span>${pads.slice(0, 4).map((p, i) => `<span class="gd-pad p${i}" style="--c:${p.c}">${tag(p.e)}</span>`).join('')}<span class="gd-hand">👆</span>`;
      break;
    }
    case 'bigrun':
      // tap: a jump; tap again and hold: he glides; swipe down: he slides
      html = `<span class="gd-ground"></span><span class="gd-rock">🪨</span><span class="gd-rock gd-far">🪨</span><span class="gd-rock gd-far f2">🪨</span><span class="gd-fly">🐝</span><span class="gd-coin">${tag(t.item || '🥕')}</span><span class="gd-runner">${me}</span><span class="gd-ring"></span><span class="gd-hand">👆</span>`;
      break;
    case 'hop':
      html = `<span class="gd-a gd-star">⭐</span><span class="gd-cl c0"></span><span class="gd-cl c1"></span><span class="gd-cl c2"></span><span class="gd-a gd-hopper">${me}</span><span class="gd-hand">👆</span>`;
      break;
    case 'dig':
      html = `<span class="gd-earth"></span><span class="gd-a gd-tun"></span><span class="gd-hole"></span><span class="gd-a gd-car">🥕</span><span class="gd-digme">${me}</span><span class="gd-hand">👆</span>`;
      break;
    default:
      return '';
  }
  return `<div class="g-demo d-${kind}" aria-hidden="true">${html}</div>`;
}

// One 3.6 s loop for all; each kind times its parts in it
export const HOWTO_CSS = `
.g-demo { position: relative; width: 240px; height: 112px; margin: 2px auto 10px; border-radius: 18px; overflow: hidden; background: linear-gradient(#E3F2FF, #FFF0F8); box-shadow: inset 0 0 0 2px #0000000f; }
.g-demo > span { position: absolute; line-height: 1; font-size: 30px; animation-duration: 3.6s; animation-iteration-count: infinite; animation-timing-function: ease-in-out; }
.g-demo .gd-hand { z-index: 4; font-size: 30px; filter: drop-shadow(0 2px 3px #0005); }
.g-demo .gd-yes { color: #2E9E4E; font-weight: 900; font-size: 22px; opacity: 0; }
/* hop: the finger slides, he bounces from cloud to cloud */
.gd-lucky { display: inline-block; width: 1.5em; } .gd-lucky svg { display: block; width: 100%; height: auto; overflow: visible; }
.d-hop { background: linear-gradient(#5DB2F2, #CBE9FC); }
.d-hop .gd-cl { width: 62px; height: 16px; border-radius: 12px; background: #fff; box-shadow: 0 4px 0 #C9E2F5; }
.d-hop .c0 { left: 22px; bottom: 14px; } .d-hop .c1 { left: 92px; bottom: 42px; } .d-hop .c2 { left: 160px; bottom: 68px; }
.d-hop .gd-hopper { left: 34px; bottom: 26px; font-size: 27px; animation-name: gdHop; }
.d-hop .gd-star { left: 178px; top: 2px; font-size: 24px; animation-name: gdGot; }
.d-hop .gd-hand { left: 40px; bottom: -14px; animation-name: gdHopHand; }
@keyframes gdHop { 0% { left: 34px; bottom: 26px; } 10% { left: 34px; bottom: 50px; } 20%, 24% { left: 34px; bottom: 26px; } 36% { left: 74px; bottom: 82px; } 46%, 50% { left: 102px; bottom: 54px; } 62% { left: 142px; bottom: 100px; } 72%, 76% { left: 170px; bottom: 78px; } 86% { left: 170px; bottom: 96px; } 96%, 100% { left: 170px; bottom: 78px; } }
@keyframes gdHopHand { 0%, 22% { left: 40px; } 42%, 50% { left: 108px; } 68%, 100% { left: 176px; } }
@keyframes gdGot { 0%, 82% { opacity: 1; scale: 1; } 88% { opacity: 1; scale: 1.5; } 94%, 100% { opacity: 0; scale: .4; } }
/* dig: the finger makes a way, the carrot rolls down it */
.d-dig { background: linear-gradient(#BFE3FA 0 20px, #79C255 20px 27px, #8A5A36 27px, #5A3520); }
.d-dig .gd-tun { left: 113px; top: 34px; width: 22px; height: 0; border-radius: 12px; background: #2A1710; animation-name: gdTun; }
.d-dig .gd-hole { left: 100px; bottom: -14px; width: 50px; height: 34px; border-radius: 26px 26px 0 0; background: #2A1710; }
.d-dig .gd-car { left: 111px; top: 30px; font-size: 21px; animation-name: gdRoll; }
.d-dig .gd-digme { left: 156px; bottom: -4px; font-size: 27px; }
.d-dig .gd-hand { left: 118px; top: 40px; animation-name: gdDigHand; }
@keyframes gdTun { 0%, 8% { height: 24px; } 45%, 100% { height: 66px; } }
@keyframes gdDigHand { 0%, 8% { top: 42px; opacity: 1; } 45% { top: 84px; opacity: 1; } 56%, 100% { top: 84px; opacity: 0; } }
@keyframes gdRoll { 0%, 12% { top: 34px; rotate: 0deg; } 50% { top: 62px; rotate: 160deg; } 66% { top: 88px; rotate: 320deg; opacity: 1; } 72%, 96% { top: 88px; opacity: 0; } 100% { top: 34px; opacity: 0; } }
/* pairs */
.d-pairs .gd-card { top: 24px; width: 44px; height: 60px; border-radius: 10px; background: #fff; box-shadow: 0 3px 0 #0001, 0 0 0 2px #E8DDF0; font-size: 26px; }
.d-pairs .gd-card b { position: absolute; inset: 0; display: grid; place-items: center; border-radius: 10px; }
.d-pairs .gd-card b:not(.face) { background: linear-gradient(135deg, #FFD1E6, #E3D4FF); }
.d-pairs .gd-card .face { opacity: 0; }
.d-pairs .c0 { left: 14px; } .d-pairs .c1 { left: 68px; } .d-pairs .c2 { left: 122px; } .d-pairs .c3 { left: 176px; }
.d-pairs .c0, .d-pairs .c2 { animation-name: gdMatch; }
.d-pairs .c0 .face { animation: gdFlip0 3.6s infinite; } .d-pairs .c2 .face { animation: gdFlip2 3.6s infinite; }
.d-pairs .c0 b:not(.face) { animation: gdBack0 3.6s infinite; } .d-pairs .c2 b:not(.face) { animation: gdBack2 3.6s infinite; }
.d-pairs .gd-hand { left: 26px; top: 70px; animation-name: gdTapP; }
@keyframes gdFlip0 { 0%, 16% { opacity: 0; } 20%, 90% { opacity: 1; } 94%, 100% { opacity: 0; } }
@keyframes gdBack0 { 0%, 16% { opacity: 1; } 20%, 90% { opacity: 0; } 94%, 100% { opacity: 1; } }
@keyframes gdFlip2 { 0%, 42% { opacity: 0; } 46%, 90% { opacity: 1; } 94%, 100% { opacity: 0; } }
@keyframes gdBack2 { 0%, 42% { opacity: 1; } 46%, 90% { opacity: 0; } 94%, 100% { opacity: 1; } }
@keyframes gdMatch { 0%, 50% { box-shadow: 0 3px 0 #0001, 0 0 0 2px #E8DDF0; } 56%, 88% { box-shadow: 0 0 0 4px #3DBA63; } }
@keyframes gdTapP { 0%, 8% { left: 26px; transform: none; } 16% { left: 26px; transform: scale(.8); } 20% { left: 26px; transform: none; } 34% { left: 134px; transform: none; } 42% { left: 134px; transform: scale(.8); } 46%, 80% { left: 134px; transform: none; } 100% { left: 26px; } }
/* copy me */
.d-copy .gd-ear { left: 8px; top: 8px; font-size: 18px; animation-name: gdEar; }
.d-copy .gd-pad { top: 34px; width: 44px; height: 44px; border-radius: 12px; background: var(--c); display: grid; place-items: center; font-size: 24px; opacity: .55; box-shadow: 0 3px 0 #0002; }
.d-copy .p0 { left: 20px; } .d-copy .p1 { left: 74px; } .d-copy .p2 { left: 128px; } .d-copy .p3 { left: 182px; }
.d-copy .p1 { animation-name: gdLight1; } .d-copy .p3 { animation-name: gdLight3; }
.d-copy .gd-hand { left: 84px; top: 112px; animation-name: gdTapC; }
@keyframes gdEar { 0%, 40% { opacity: 1; } 46%, 100% { opacity: .25; } }
@keyframes gdLight1 { 0%, 6% { opacity: .55; transform: none; } 9%, 16% { opacity: 1; transform: scale(1.12); } 20%, 52% { opacity: .55; transform: none; } 55%, 62% { opacity: 1; transform: scale(1.12); } 66%, 100% { opacity: .55; transform: none; } }
@keyframes gdLight3 { 0%, 22% { opacity: .55; transform: none; } 25%, 32% { opacity: 1; transform: scale(1.12); } 36%, 72% { opacity: .55; transform: none; } 75%, 82% { opacity: 1; transform: scale(1.12); } 86%, 100% { opacity: .55; transform: none; } }
@keyframes gdTapC { 0%, 40% { left: 84px; top: 112px; } 50% { left: 84px; top: 60px; transform: none; } 55% { transform: scale(.8); } 60% { left: 84px; top: 60px; transform: none; } 70% { left: 192px; top: 60px; } 75% { transform: scale(.8); } 80%, 88% { left: 192px; top: 60px; transform: none; } 100% { left: 84px; top: 112px; } }
@keyframes gdGround { to { background-position: -32px 0; } }
.gd-ring { width: 30px; height: 30px; margin: -9px 0 0 -11px; border-radius: 50%; border: 3px solid #FF5BA3; box-sizing: border-box; background: #ff5ba326; opacity: 0; z-index: 3; }
/* the big run: a tap, a tap and hold, a swipe down, each in a third of the loop */
.d-bigrun > span { animation-duration: 9s; animation-timing-function: linear; }
.d-bigrun .gd-ground { left: 0; right: 0; bottom: 0; height: 18px; background: repeating-linear-gradient(90deg, #7ACB6B 0 16px, #6BBE5C 16px 32px); animation: gdGround .5s linear infinite; }
.d-bigrun .gd-runner { left: 40px; bottom: 14px; font-size: 32px; transform-origin: 50% 100%; animation-name: gdRunB; animation-timing-function: ease-in-out; }
.d-bigrun .gd-rock { left: 110%; bottom: 14px; font-size: 25px; animation-name: gdRockB; } .d-bigrun .gd-far { animation-name: gdRockB2; } .d-bigrun .f2 { animation-name: gdRockB3; }
.d-bigrun .gd-fly { left: 110%; bottom: 46px; font-size: 25px; animation-name: gdFlyB; }
.d-bigrun .gd-coin { left: 110%; bottom: 72px; font-size: 20px; animation-name: gdCoinB; }
.d-bigrun .gd-hand { left: 176px; top: 116px; animation-name: gdHandB; animation-timing-function: ease-in-out; }
.d-bigrun .gd-ring { left: 182px; top: 44px; animation-name: gdRingB; }
@keyframes gdRockB { 0%, 4% { left: 110%; } 24%, 100% { left: -16%; } }
@keyframes gdRockB2 { 0%, 34% { left: 110%; } 54%, 100% { left: -16%; } }
@keyframes gdRockB3 { 0%, 40% { left: 110%; } 60%, 100% { left: -16%; } }
@keyframes gdFlyB { 0%, 71% { left: 110%; } 92%, 100% { left: -16%; } }
@keyframes gdCoinB { 0%, 38% { left: 110%; opacity: 1; } 51% { left: 24%; opacity: 1; } 52%, 100% { left: 20%; opacity: 0; } }
@keyframes gdRunB { 0%, 11% { bottom: 14px; scale: 1; } 16% { bottom: 58px; } 21%, 41% { bottom: 14px; } 45% { bottom: 52px; } 47% { bottom: 64px; scale: 1.18 .94; } 55% { bottom: 50px; scale: 1.18 .94; } 59%, 80% { bottom: 14px; scale: 1; } 82%, 88% { bottom: 12px; scale: 1.25 .55; } 91%, 100% { bottom: 14px; scale: 1; } }
@keyframes gdHandB { 0%, 4% { top: 116px; scale: 1; } 9% { top: 48px; scale: 1; } 11% { top: 48px; scale: .82; } 13% { top: 48px; scale: 1; } 24%, 36% { top: 70px; scale: 1; } 40% { top: 48px; scale: 1; } 41.5% { scale: .82; } 43.5% { scale: 1; } 45.5%, 56% { top: 48px; scale: .82; } 58% { top: 48px; scale: 1; } 70%, 76% { top: 26px; scale: 1; } 78% { top: 26px; scale: .82; } 83%, 86% { top: 78px; scale: .82; } 89% { top: 78px; scale: 1; } 100% { top: 116px; } }
@keyframes gdRingB { 0%, 10% { opacity: 0; scale: .5; } 11% { opacity: 1; scale: .8; } 14%, 40.5% { opacity: 0; scale: 1.6; } 41% { opacity: 0; scale: .5; } 42% { opacity: 1; scale: .8; } 44% { opacity: 0; scale: 1.4; top: 44px; } 45% { opacity: 0; scale: .8; } 46%, 48%, 50%, 52%, 54% { opacity: 1; scale: 1; } 47%, 49%, 51%, 53%, 55% { opacity: 1; scale: 1.25; } 57% { opacity: 0; top: 44px; } 77% { opacity: 0; scale: 1; top: 22px; } 78% { opacity: 1; top: 22px; } 83% { opacity: 1; top: 74px; } 87%, 100% { opacity: 0; top: 74px; } }
`;
