// How a game goes, as a little moving picture on its card: a finger plays a few seconds of it, with the game's own
// pictures (the holiday games bring theirs). One picture for each kind of game: catch, zap, tap-what-peeks, pairs,
// copy-me, hop, the big run, fireworks, and the chat. No words, so it says the same in any language; the rules are under it.
// kind: 'catch' | 'shoot' | 'whack' | 'pairs' | 'copy' | 'run' | 'bigrun' | 'fire' | 'talk'; t: the game's theme (or {})

const bad = (e) => `<span class="gd-bad">${e}<i>✕</i></span>`;

export function cardDemo(kind, t = {}, me = '🐰') {
  const good = t.good?.[0]?.e, nope = t.bad?.[0]?.e;
  let html = '';
  switch (kind) {
    case 'catch':
      // the basket follows the finger under a good thing; the bad one falls past
      html = `<span class="gd-a gd-item">${good || '🥕'}</span>${bad(nope || '🍕')}<span class="gd-a gd-basket">${t.basket || me}</span><span class="gd-a gd-yes">+5</span><span class="gd-hand">👆</span>`;
      break;
    case 'shoot':
      // the finger is held and moved: many small shots. Lifted, he gathers a big one, and it breaks what the small ones can't
      html = `<span class="gd-a gd-target">${t.targets?.[0]?.e || '👻'}</span><span class="gd-a gd-hard">${t.hazards?.[0]?.e || '🕷️'}</span><span class="gd-a gd-boom">✨</span><span class="gd-a gd-boom b2">💥</span>${t.friend ? bad(t.friend.e) : ''}<span class="gd-stream">${[0, 1, 2].map(() => `<i>${t.shot || '⭐'}</i>`).join('')}</span><span class="gd-a gd-shot">${t.shot || '⭐'}</span><span class="gd-a gd-me">${me}</span><span class="gd-ring"></span><span class="gd-hand">👆</span>`;
      break;
    case 'whack':
      html = `<span class="gd-a gd-peek">${t.good?.[0]?.e || '👻'}</span><span class="gd-a gd-peek2">${bad(nope || '🐈')}</span>${[0, 1, 2].map((i) => `<span class="gd-spot s${i}">${t.spot || '🕳️'}</span>`).join('')}<span class="gd-a gd-boom">✨</span><span class="gd-hand">👆</span>`;
      break;
    case 'pairs': {
      // two faces that don't look like the back (some themes use the back's picture as a face too)
      const back = t.back || '🐾', [a, b] = (t.faces || ['🐰', '🥕', '🌸']).filter((f) => f !== back).slice(1, 3);
      html = [a, b, a, b].map((f, i) => `<span class="gd-card c${i}"><b>${back}</b><b class="face">${f}</b></span>`).join('') + '<span class="gd-hand">👆</span>';
      break;
    }
    case 'copy': {
      const pads = t.pads || [{ e: '🌸', c: '#FF7AB8' }, { e: '🦋', c: '#9B7BFF' }, { e: '⭐', c: '#FFD23F' }, { e: '🍀', c: '#4CD37B' }];
      html = `<span class="gd-ear">${me}🎵</span>${pads.slice(0, 4).map((p, i) => `<span class="gd-pad p${i}" style="--c:${p.c}">${p.e}</span>`).join('')}<span class="gd-hand">👆</span>`;
      break;
    }
    case 'run':
      html = `<span class="gd-ground"></span><span class="gd-a gd-coin">${t.items?.[0]?.e || '🥕'}</span><span class="gd-a gd-rock">${t.obstacles?.[0]?.e || '🪨'}</span><span class="gd-a gd-runner">${me}</span><span class="gd-hand">👆</span>`;
      break;
    case 'bigrun':
      // tap: a jump; tap again and hold: he glides; swipe down: he slides
      html = `<span class="gd-ground"></span><span class="gd-rock">🪨</span><span class="gd-rock gd-far">🪨</span><span class="gd-rock gd-far f2">🪨</span><span class="gd-fly">🐝</span><span class="gd-coin">🥕</span><span class="gd-runner">${me}</span><span class="gd-ring"></span><span class="gd-hand">👆</span>`;
      break;
    case 'fire':
      html = `<span class="gd-a gd-rocket"><i>🚀</i></span><span class="gd-a gd-burst">✨</span><span class="gd-a gd-burst b2">⭐</span><span class="gd-hand">👆</span>`;
      break;
    case 'hop':
      html = `<span class="gd-a gd-star">⭐</span><span class="gd-cl c0"></span><span class="gd-cl c1"></span><span class="gd-cl c2"></span><span class="gd-a gd-hopper">${me}</span><span class="gd-hand">👆</span>`;
      break;
    case 'dig':
      html = `<span class="gd-earth"></span><span class="gd-a gd-tun"></span><span class="gd-hole"></span><span class="gd-a gd-car">🥕</span><span class="gd-digme">${me}</span><span class="gd-hand">👆</span>`;
      break;
    case 'talk':
      html = `<span class="gd-q">Hi! 👋</span><span class="gd-opt o1">Hello!</span><span class="gd-opt o2">Thank you!</span><span class="gd-a gd-yes">✓</span><span class="gd-hand">👆</span>`;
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
.gd-bad { position: absolute; line-height: 1; font-size: 28px; }
.gd-bad i { position: absolute; right: -8px; top: -6px; font-style: normal; font-size: 14px; font-weight: 900; color: #fff; background: #E2313B; border-radius: 50%; width: 17px; height: 17px; display: grid; place-items: center; }
/* catch */
.d-catch .gd-item { left: 62%; top: -30%; animation-name: gdFall; }
.d-catch .gd-bad { left: 14%; top: -30%; animation: gdFallBad 3.6s linear infinite; }
.d-catch .gd-basket { left: 18%; bottom: 6px; font-size: 34px; animation-name: gdSlide; }
.d-catch .gd-yes { left: 66%; bottom: 46px; animation-name: gdPop; }
.d-catch .gd-hand { left: 20%; bottom: -14px; animation-name: gdSlideHand; }
@keyframes gdFall { 0%, 15% { top: -30%; opacity: 1; } 55% { top: 52%; opacity: 1; } 58%, 100% { top: 56%; opacity: 0; } }
@keyframes gdFallBad { 0%, 30% { top: -30%; } 95%, 100% { top: 110%; } }
@keyframes gdSlide { 0%, 12% { left: 18%; } 42%, 88% { left: 60%; } 100% { left: 18%; } }
@keyframes gdSlideHand { 0%, 12% { left: 20%; } 42%, 88% { left: 62%; } 100% { left: 20%; } }
@keyframes gdPop { 0%, 56% { opacity: 0; transform: translateY(0); } 62% { opacity: 1; } 85% { opacity: 1; transform: translateY(-14px); } 92%, 100% { opacity: 0; } }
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
/* shoot: hold and move, then lift for the big one (a longer loop) */
.gd-ring { width: 30px; height: 30px; margin: -9px 0 0 -11px; border-radius: 50%; border: 3px solid #FF5BA3; box-sizing: border-box; background: #ff5ba326; opacity: 0; z-index: 3; }
.d-shoot > span { animation-duration: 6s; }
.d-shoot .gd-target { left: 58%; top: 8px; animation-name: gdHit; }
.d-shoot .gd-hard { left: 59%; top: -34px; font-size: 26px; animation-name: gdHard; }
.d-shoot .gd-boom { left: 58%; top: 6px; opacity: 0; animation-name: gdBoom; } .d-shoot .gd-boom.b2 { top: 12px; animation-name: gdBoomB; }
.d-shoot .gd-stream { left: 62%; bottom: 40px; width: 18px; height: 44px; opacity: 0; animation-name: gdStream; animation-timing-function: linear; }
.gd-stream i { position: absolute; left: 0; bottom: 0; font-size: 15px; font-style: normal; animation: gdUp .54s linear infinite; } .gd-stream i:nth-child(2) { animation-delay: -.18s; } .gd-stream i:nth-child(3) { animation-delay: -.36s; }
.d-shoot .gd-bad { left: 14%; top: 12px; }
.d-shoot .gd-me { left: 30%; bottom: 6px; animation-name: gdSlideS; }
.d-shoot .gd-shot { left: 62%; bottom: 38px; font-size: 16px; opacity: 0; animation-name: gdShot; }
.d-shoot .gd-ring { left: 36%; bottom: -4px; animation-name: gdHoldS; }
.d-shoot .gd-hand { left: 34%; bottom: -16px; animation-name: gdSlideSH; }
@keyframes gdSlideS { 0%, 8% { left: 30%; } 24%, 94% { left: 58%; } 100% { left: 30%; } }
@keyframes gdSlideSH { 0% { left: 34%; bottom: -44px; } 6%, 8% { left: 34%; bottom: -16px; } 24%, 50% { left: 62%; bottom: -16px; } 56%, 76% { left: 70%; bottom: -44px; } 80%, 90% { left: 62%; bottom: -16px; } 96%, 100% { left: 62%; bottom: -44px; } }
@keyframes gdHoldS { 0%, 5% { left: 36%; opacity: 0; } 7%, 8% { left: 36%; opacity: 1; } 24%, 50% { left: 64%; opacity: 1; } 53%, 78% { left: 64%; opacity: 0; } 80%, 90% { left: 64%; opacity: 1; } 93%, 100% { left: 64%; opacity: 0; } }
@keyframes gdStream { 0%, 7% { left: 34%; opacity: 0; } 8% { left: 34%; opacity: 1; } 24%, 48% { left: 62%; opacity: 1; } 51%, 100% { left: 62%; opacity: 0; } }
@keyframes gdUp { from { bottom: -4px; opacity: 1; } 80% { opacity: 1; } to { bottom: 40px; opacity: 0; } }
@keyframes gdShot { 0%, 55% { bottom: 38px; opacity: 0; scale: .4; } 58% { opacity: 1; scale: .7; } 74%, 80% { bottom: 40px; opacity: 1; scale: 2; } 87% { bottom: 78px; opacity: 1; scale: 2; } 88%, 100% { bottom: 80px; opacity: 0; scale: 2; } }
@keyframes gdHit { 0%, 42% { opacity: 1; transform: none; } 45%, 95% { opacity: 0; transform: scale(.3); } 100% { opacity: 1; transform: none; } }
@keyframes gdHard { 0%, 50% { top: -34px; opacity: 1; } 84% { top: 14px; opacity: 1; } 87%, 100% { top: 14px; opacity: 0; } }
@keyframes gdBoom { 0%, 42% { opacity: 0; transform: scale(.4); } 46% { opacity: 1; transform: scale(1.3); } 56%, 100% { opacity: 0; transform: scale(1.5); } }
@keyframes gdBoomB { 0%, 85% { opacity: 0; transform: scale(.4); } 88% { opacity: 1; transform: scale(1.4); } 97%, 100% { opacity: 0; transform: scale(1.6); } }
/* whack */
.d-whack .gd-spot { bottom: 6px; font-size: 34px; z-index: 2; }
.d-whack .s0 { left: 10%; } .d-whack .s1 { left: 42%; } .d-whack .s2 { left: 74%; }
.d-whack .gd-peek { left: 44%; bottom: 10px; z-index: 1; animation-name: gdPeek; }
.d-whack .gd-peek2 { left: 76%; bottom: 10px; z-index: 1; animation-name: gdPeek2; }
.d-whack .gd-peek2 .gd-bad { position: static; display: inline-block; position: relative; }
.d-whack .gd-boom { left: 44%; bottom: 40px; opacity: 0; animation-name: gdBoom2; }
.d-whack .gd-hand { left: 46%; bottom: -40px; animation-name: gdTapW; }
@keyframes gdPeek { 0%, 10% { bottom: 10px; opacity: 0; } 16% { opacity: 1; } 22%, 40% { bottom: 44px; opacity: 1; } 44%, 100% { bottom: 10px; opacity: 0; } }
@keyframes gdPeek2 { 0%, 55% { bottom: 10px; opacity: 0; } 60% { opacity: 1; } 66%, 86% { bottom: 44px; opacity: 1; } 94%, 100% { bottom: 10px; opacity: 0; } }
@keyframes gdBoom2 { 0%, 40% { opacity: 0; transform: scale(.4); } 46% { opacity: 1; transform: scale(1.3); } 62%, 100% { opacity: 0; transform: scale(1.5); } }
@keyframes gdTapW { 0%, 14% { bottom: -40px; } 30% { bottom: 26px; transform: none; } 38% { bottom: 26px; transform: scale(.8); } 44% { bottom: 26px; transform: none; } 60%, 100% { bottom: -40px; } }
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
/* a run: tap, and he hops over */
.d-run .gd-ground { left: 0; right: 0; bottom: 0; height: 18px; background: repeating-linear-gradient(90deg, #7ACB6B 0 16px, #6BBE5C 16px 32px); animation: gdGround 1.2s linear infinite; }
.d-run .gd-runner { left: 30px; bottom: 16px; font-size: 32px; animation-name: gdJump; transform: scaleX(-1); }
.d-run .gd-rock { bottom: 16px; left: 110%; animation: gdRock 3.6s linear infinite; }
.d-run .gd-hand { z-index: 5; }
.d-run .gd-coin { top: 18px; left: 110%; font-size: 22px; animation: gdCoin 3.6s linear infinite; }
.d-run .gd-hand { left: 196px; top: 116px; animation-name: gdTapR; }
@keyframes gdGround { to { background-position: -32px 0; } }
@keyframes gdJump { 0%, 34% { bottom: 16px; } 46% { bottom: 64px; } 60%, 100% { bottom: 16px; } }
@keyframes gdRock { 0%, 10% { left: 110%; } 60%, 100% { left: -20%; } }
@keyframes gdCoin { 0% { left: 110%; opacity: 1; } 42% { left: 18%; opacity: 1; } 44%, 100% { left: 14%; opacity: 0; } }
@keyframes gdTapR { 0%, 20% { top: 116px; transform: none; } 28% { top: 30px; transform: none; } 33% { transform: scale(.8); } 38% { top: 30px; transform: none; } 55%, 100% { top: 116px; } }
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
/* fireworks */
.gd-rocket i { display: block; font-style: normal; rotate: -45deg; } /* the drawn rocket points up and to the right */
.d-fire { background: linear-gradient(#1B1F5C, #4A3290); }
.d-fire .gd-rocket { left: 104px; bottom: -40px; animation-name: gdRocket; animation-timing-function: ease-out; }
.d-fire .gd-burst { left: 96px; top: 6px; font-size: 44px; opacity: 0; animation-name: gdBurst; }
.d-fire .gd-burst.b2 { left: 130px; top: 26px; font-size: 26px; }
.d-fire .gd-hand { left: 150px; top: 116px; animation-name: gdTapF; }
@keyframes gdRocket { 0% { bottom: -40px; opacity: 1; } 44% { bottom: 66px; opacity: 1; } 46%, 100% { bottom: 66px; opacity: 0; } }
@keyframes gdBurst { 0%, 45% { opacity: 0; transform: scale(.3); } 52% { opacity: 1; transform: scale(1.2); } 80% { opacity: .9; transform: scale(1.4); } 90%, 100% { opacity: 0; } }
@keyframes gdTapF { 0%, 18% { left: 150px; top: 116px; transform: none; } 40% { left: 112px; top: 34px; transform: none; } 45% { transform: scale(.8); } 50%, 60% { left: 112px; top: 34px; transform: none; } 80%, 100% { left: 150px; top: 116px; } }
/* chat */
.d-talk .gd-q { left: 12px; top: 10px; font-size: 18px; font-weight: 800; background: #fff; border-radius: 14px; padding: 6px 12px; box-shadow: var(--shadow); }
.d-talk .gd-opt { top: 60px; font-size: 15px; font-weight: 800; background: #fff; border-radius: 12px; padding: 7px 10px; box-shadow: 0 3px 0 #0001; color: var(--ink); }
.d-talk .o1 { left: 12px; animation-name: gdRight; } .d-talk .o2 { left: 104px; }
.d-talk .gd-yes { left: 78px; top: 40px; animation-name: gdPop; }
.d-talk .gd-hand { left: 30px; top: 116px; animation-name: gdTapT; }
@keyframes gdRight { 0%, 50% { box-shadow: 0 3px 0 #0001; } 56%, 88% { box-shadow: 0 0 0 3px #3DBA63; } }
@keyframes gdTapT { 0%, 25% { top: 116px; transform: none; } 45% { top: 76px; transform: none; } 50% { transform: scale(.8); } 55%, 70% { top: 76px; transform: none; } 90%, 100% { top: 116px; } }
`;
