// What Lucky and Tali say in the games they play together (the games are js/tgames.js), and Tali's visits: how he
// arrives, little moments while he is here, how he leaves.

export const LINES = {
  lucky: {
    tgFetchThrow: [['Апорт, Тали!', 'Fetch, Tali!'], ['Лови мячик!', 'Catch the ball!'], ['Далеко-далеко!', 'Far, far away!']],
    tgFetchHit: [['Прямо в круг! Вот это бросок!', 'Right in the ring! What a throw!'], ['Точно в цель!', 'Bullseye!']],
    tgFetchCarrot: [['Морковка? Мне? Тали, ты лучший!', "A carrot? For me? Tali, you're the best!"]],
    tgHideCount: [['Раз, два, три, четыре, пять… Я иду искать!', "One, two, three, four, five… Ready or not, here I come!"]],
    tgHideMiss: [['Тут никого. Ищем дальше!', 'Nobody here. Keep looking!'], ['Пусто! Где же он?', "Empty! Where is he?"]],
    tgHideFound: [['Нашли! Хвостик его выдал!', 'Found you! Your tail gave you away!'], ['Попался, Тали!', 'Gotcha, Tali!']],
    tgGoal: [['Гол! Гол! Го-о-ол!', 'Goal! Goal! Go-o-oal!'], ['Прямо в угол! Вот это удар!', 'Right into the corner! What a shot!']],
    tgSaved: [['Ой, поймал! Тали, ты настоящий вратарь.', "Oh, he caught it! Tali, you're a real goalie."]],
    tgTugGo: [['Тянем, когда Тали переводит дух!', "Let's pull when Tali takes a breath!"]],
    tgTugEarly: [['Уф! Рано! Подождём…', "Phew! Too early! Let's wait…"]],
    tgTugWin: [['Мы победили! Сила кроличьих лап!', 'We won! The power of bunny paws!']],
    tgTugLose: [['Плюх! Тали победил! Лапы мокрые, а мне смешно!', 'Splash! Tali won! Wet paws, happy bunny!']],
    tgDanceFire: [['Пол горит! Не останавливайся!', "The floor is on fire! Don't stop!"], ['Мои лапы сами танцуют!', 'My paws are dancing by themselves!']],
    tgDanceOops: [['Ой, запутался в лапах! Танцуем дальше!', 'Oops, I tripped over my paws! Keep dancing!']],
    tgDanceAll: [['А теперь все вместе! Дискотека!', "And now all together! Disco time!"]],
    tgDigBone: [['Косточка! Это для Тали.', "A bone! That's for Tali."]],
    tgDigCarrot: [['Морковка! Это для меня!', "A carrot! That's for me!"]],
    tgDigBoot: [['Старый ботинок? Кто его тут закопал?', 'An old boot? Who buried that here?']],
    tgDigHearts: [['Сердечки! Настоящий клад!', 'Hearts! A real treasure!']],
    tgRaceGo: [['Держи палец, и я помчусь!', 'Hold your finger down and I will sprint!']],
    tgRacePuff: [['Уф! Отпусти, дай отдышаться!', 'Phew! Let go, let me catch my breath!']],
    tgRaceWin: [['Я первый! Кроличья скорость!', 'I won! Bunny speed!']],
    tgRaceLose: [['Тали быстрее. В следующий раз догоню!', "Tali was faster. I'll catch him next time!"], ['Меня обогнала даже улитка!', 'Even a snail was faster than me!']],
    tgRacePhoto: [['Фотофиниш! Ничья! Мы оба чемпионы!', "Photo finish! It's a tie! We're both champions!"]],
    tgWishLaugh: [['Поймай, как мы оба смеёмся!', 'Catch us both laughing!']],
    tgWishWow: [['Поймай, как мы оба удивились!', 'Catch us both surprised!']],
    tgWishWink: [['Поймай, как я подмигиваю!', 'Catch me winking!']],
    tgWishHearts: [['Поймай сердечки у меня в глазах!', 'Catch me with hearts in my eyes!']],
    tgWishTongue: [['Поймай, как я показываю язык!', 'Catch me with my tongue out!']],
    tgWishGot: [['Есть! Поймала!', 'Yes! You got it!']],
    tgPhotoDone: [['Вот это фото! Повесим на холодильник.', "What a photo! Let's put it on the fridge."], ['Мы такие смешные! Самое лучшее фото.', "We look so funny! The best photo ever."]],
  },
  dog: {
    tgFetchBack: [['Гав! Принёс!', 'Woof! Got it!'], ['Ещё, ещё! Бросай ещё!', 'Again, again! Throw it again!']],
    tgFetchSock: [['Мячик не нашёл, зато нашёл носок!', "Couldn't find the ball, but I found a sock!"]],
    tgFetchStick: [['Мячик потерялся. Вот палка, тоже хорошая!', 'The ball got lost. Here is a stick, just as good!']],
    tgHideGo: [['Закрой глаза, я прячусь!', "Close your eyes, I'm hiding!"]],
    tgHideOut: [['Ха! Ты меня нашла!', 'Ha! You found me!']],
    tgKeeper: [['Я вратарь! Ни один мяч не пройдёт!', "I'm the goalie! No ball gets past me!"]],
    tgKeeperKnows: [['Ага! Я запомнил твой угол!', 'Aha! I remember your corner!']],
    tgTugGo: [['Р-р-р! Шарфик мой!', 'Grrr! The scarf is mine!']],
    tgTugTrick: [['Ха! Попалась!', 'Ha! Fooled you!']],
    tgDanceShow: [['Лови ритм! Смотри, как я!', 'Feel the beat! Watch me!']],
    tgDanceWow: [['Вау! Вот это ритм!', 'Wow! What rhythm!'], ['Гав! Ты настоящий диджей!', "Woof! You're a real DJ!"]],
    tgDigGo: [['Копаю-копаю! Тут что-то есть!', "Digging, digging! There's something here!"]],
    tgRaceGo: [['На старт! Внимание! Марш!', 'Ready! Steady! Go!']],
    tgRaceWin: [['Гав! Я победил! Лапы-ракеты!', 'Woof! I won! Rocket paws!']],
    tgPhotoCheese: [['Скажи «сыр»!', 'Say cheese!']],
  },
};

// ---------- Tali's visits: how he arrives, little moments while he is here, how he leaves ----------
// Each scene is a function of a kit k and returns chat steps for main.js talk(): k.line(who, key) is a timed line
// from TALI_LINES, a function step returns how long to wait. k: line, dogDo(cls, ms), pose(face, ms, cls, clsMs),
// fly, popUp, fxAt, hearts, sfx, luckyAt(fx, fy), dogAt(fx, fy), dogWear(emoji, ms)
export const TALI_LINES = {
  lucky: {
    taliBall: [['Мячик! Потом обязательно поиграем!', "A ball! We'll play with it later, for sure!"]],
    taliBooed: [['Ай! Тали, ты меня напугал!', 'Eek! Tali, you scared me!']],
    taliCool: [['Какие очки! Ты самый модный пёс!', "What shades! You're the coolest dog around!"]],
    taliNote: [['Тут написано: «Лаки, ты лучший!» Подпись… Тали!', "It says: 'Lucky, you're the best!' Signed… Tali!"]],
    taliDizzy: [['Ха-ха! У Тали кружится голова!', "Ha-ha! Tali's head is spinning!"]],
    taliBoop: [['Нос к носу! Бип!', 'Nose to nose! Boop!']],
    taliChase: [['Бабочка! Лови её, Тали!', 'A butterfly! Catch it, Tali!']],
    taliStick: [['Палочка? Мне? Спасибо, буду хранить!', "A stick? For me? Thank you, I'll keep it!"]],
    taliNapLucky: [['Тсс… Тали уснул. Говорим шёпотом.', "Shh… Tali's fallen asleep. Let's whisper."]],
    taliSnack: [['Перекус! Мне морковку, Тали косточку.', 'Snack time! A carrot for me, a bone for Tali.']],
    taliCalled: [['Тали, кажется, тебя зовут домой!', "Tali, I think they're calling you home!"]],
  },
  dog: {
    taliBallHi: [['Смотри, что я нашёл!', 'Look what I found!']],
    taliBoo: [['Бу-у!', 'Boo!']],
    taliShades: [['Привет, крутой кролик!', 'Hey there, cool bunny!']],
    taliLetter: [['Тебе письмо! Срочное!', "A letter for you! It's urgent!"]],
    taliWhee: [['Кувырок! Ой… Всё кружится!', 'A somersault! Whoa… Everything is spinning!']],
    taliStickGift: [['Это тебе! Самая лучшая палка!', "This is for you! The best stick ever!"]],
    taliYawn: [['Ох, я так набегался… Пойду посплю дома.', "Phew, I've run so much… I'll go home for a nap."]],
    taliMum: [['Это меня! Бегу-бегу!', "That's me! Coming, coming!"]],
    taliBallBye: [['Мячик! Догоню! Пока-пока!', "A ball! I'll catch it! Bye-bye!"]],
  },
};

// how he arrives (the entry animation, then a little scene); a joke straight away only some of the time
export const ARRIVALS = [
  { entry: 'enter', steps: (k) => { // the ball comes to one paw or the other; he kicks it back, or up and over his own head
    const to = Math.random() < 0.5 ? 0.2 : 0.72, high = Math.random() < 0.5 ? 40 : 110, over = Math.random() < 0.5;
    return [k.line('dog', 'taliBallHi'), () => { k.fly('🎾', k.dogAt(0.3, 0.5), k.luckyAt(to, 0.92), 700, { arc: high, spin: -400, size: 26 }); k.sfx.boing(); return 720; },
      () => { k.pose('laugh', 1200, 'kick', 900); k.fly('🎾', k.luckyAt(to, 0.92), over ? k.luckyAt(to < 0.5 ? 0.95 : 0.05, 0.92) : k.dogAt(0.4, 0.4), over ? 850 : 700, { arc: over ? 230 : 60, spin: to < 0.5 ? 400 : -400, size: 26, stay: over ? 1200 : 0 }); k.sfx.bonk(); return 1000; }, k.line('lucky', 'taliBall')];
  } },
  { entry: 'tgSneak', steps: (k) => [() => 400, () => { k.dogDo('hop', 600); k.sfx.bark(); return 100; }, k.line('dog', 'taliBoo'), () => { k.pose('surprised', 1400, 'startle', 1100); return 700; }, k.line('lucky', 'taliBooed')] },
  { entry: 'enter', steps: (k) => [() => { k.dogWear('😎', 9000); k.sfx.sparkle(); return 500; }, k.line('dog', 'taliShades'), k.line('lucky', 'taliCool')] },
  { entry: 'enterJump', steps: (k) => [k.line('dog', 'taliLetter'), () => { k.fly('✉️', k.dogAt(0.3, 0.45), k.luckyAt(0.7, 0.7), 700, { arc: 50, size: 28, stay: 2600 }); k.sfx.pop(); return 900; },
    () => { k.pose('happy', 2600, 'think', 2000); return 300; }, k.line('lucky', 'taliNote'), () => { k.hearts(...k.luckyAt(0.5, 0.2), 4); return 300; }] },
  { entry: 'enterSpin', steps: (k) => [k.line('dog', 'taliWhee'), () => { k.popUp('💫', ...k.dogAt(0.5, 0.05), 1800, 30, 'pop-stay'); k.dogDo('tgWiggle', 1000); return 600; }, () => { k.pose('laugh', 1400, 'hop'); return 100; }, k.line('lucky', 'taliDizzy')] },
  { entry: 'enterSkate', steps: () => [] },
  { entry: 'enterDig', steps: () => [] },
];

// little moments while he is here, now and then, when nobody is busy
export const MOMENTS = [
  (k) => [() => { k.pose('happy', 1600, 'boop', 900); k.dogDo('tgTongue', 700); k.sfx.kiss(); k.hearts(...k.luckyAt(0.85, 0.4), 4); return 600; }, k.line('lucky', 'taliBoop')],
  (k) => [() => { k.fly('🦋', [-30, k.luckyAt(0.5, 0.1)[1]], k.dogAt(0.5, -0.4), 2200, { arc: 60, size: 26 }); return 900; }, k.line('lucky', 'taliChase'),
    () => { k.dogDo('hop', 600); k.pose('laugh', 1400, 'bigjump', 1100); k.sfx.boing(); return 900; }, () => { k.dogDo('hop', 600); k.sfx.bark(); return 600; }],
  (k) => [k.line('dog', 'taliStickGift'), () => { k.fly('🪵', k.dogAt(0.3, 0.5), k.luckyAt(0.78, 0.78), 700, { arc: 40, size: 28, stay: 1800 }); k.sfx.pop(); return 800; },
    () => { k.pose('happy', 1600, 'proud', 1200); return 200; }, k.line('lucky', 'taliStick')],
  (k) => [() => { k.dogDo('tgNap', 6000); k.sfx.yawn(); return 900; }, () => { k.popUp('💤', ...k.dogAt(0.6, 0.1), 2600, 28, 'pop-rise'); return 400; }, k.line('lucky', 'taliNapLucky'),
    () => { k.popUp('💤', ...k.dogAt(0.6, 0.1), 2400, 24, 'pop-rise'); return 2600; }],
  (k) => [() => { k.fly('🥕', [k.luckyAt(0.5, 0.1)[0], -40], k.luckyAt(0.5, 0.56), 800, { size: 28 }); k.fly('🦴', [k.dogAt(0.5, 0)[0], -40], k.dogAt(0.3, 0.5), 800, { size: 28 }); return 900; },
    () => { k.pose('eat', 1800); k.sfx.crunch(); k.dogDo('tgTongue', 700); return 300; }, k.line('lucky', 'taliSnack')],
];

// how he leaves: [steps before the run home, the run]
export const DEPARTURES = [
  null, // the usual "Bye!" and off he runs
  (k) => [() => { k.dogDo('tgNap', 1800); k.sfx.yawn(); return 600; }, k.line('dog', 'taliYawn')],
  (k) => [() => { k.dogDo('perk', 1400); k.sfx.note(880); return 700; }, k.line('lucky', 'taliCalled'), k.line('dog', 'taliMum')],
  (k) => { // Lucky kicks the ball away past him, or first off to the left, and it comes flying back over the two of them
    const away = () => [k.dogAt(0.5, 0.9)[0] + 200, k.dogAt(0.5, 0.9)[1] - Math.random() * 150], y = () => k.luckyAt(0.4, 0.95)[1];
    const last = (from, arc) => { k.fly('⚽', from, away(), 1200, { arc, spin: 720, size: 26 }); k.sfx.bonk(); return 400; };
    return [...(Math.random() < 0.5 ? [() => { k.pose('laugh', 1000, 'kick', 900); k.fly('⚽', k.luckyAt(0.4, 0.95), [-40, y() - 60], 600, { spin: -500, size: 26 }); k.sfx.bonk(); return 620; }, () => last([-40, y() - 60], 220)]
      : [() => { k.pose('laugh', 1000, 'kick', 900); return last(k.luckyAt(0.4, 0.95), Math.random() < 0.5 ? 0 : 120); }]), k.line('dog', 'taliBallBye')];
  },
];

export const TALI_CSS = `
.dog-body.tgSneak { animation: tgSneak 1.9s ease-out; }
@keyframes tgSneak { from { transform: translateX(120%) scaleY(.8); } 70% { transform: translateX(10%) scaleY(.8); } to { transform: none; } }
.dog-body.tgNap { animation: tgNap 6s ease-in-out; transform-origin: 50% 100%; }
@keyframes tgNap { 10%, 90% { transform: rotate(-8deg) scaleY(.9); } }
/* the games: how the rounds went, the end card, her step in the list */
.tg-dots .no { background: #E2313B; } .tg-dots .half { background: #FFC93A; }
.tg-end { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: #2E1D4a4d; animation: tgFade .3s; }
.tg-end .game-card { position: relative; left: auto; top: auto; transform: none; margin: 0; text-align: center; }
.tg-step { display: inline-block; padding: 4px 12px; border-radius: 12px; background: #F4ECF7; color: var(--ink); font-size: 14px; font-weight: 800; }
.game-card .tg-next { margin: 4px 0 6px; font-size: 15.5px; font-weight: 700; color: var(--ink); text-wrap: balance; } .tg-next small { display: block; margin-top: 2px; font-size: 12.5px; font-weight: 550; color: var(--muted); }
.tg-next i { display: block; margin-bottom: 3px; font-style: normal; font-size: 21px; line-height: 1.25; }
.game-card .tg-rec { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 2px 12px; margin: 0; font-size: 14.5px; font-weight: 700; color: var(--muted); } .tg-rec b { font-size: 23px; font-weight: 900; color: var(--ink); } .tg-rec .new { color: var(--pink-d); }
.tg-end .game-card .btn { min-height: 48px; }
/* what to do: once she knows it, only a small sign with the rounds on it; it opens at a tap */
.tg-how { pointer-events: auto; touch-action: manipulation; -webkit-tap-highlight-color: transparent; } .tg-dots .pale { background: #CDBCD8; } .tg-dots .now.half { background: #FFC93A; }
.tg-how.pill { right: auto; max-width: calc(100% - 78px); height: 44px; padding: 0 16px 0 14px; display: flex; align-items: center; gap: 13px; } .tg-how.pill > span, .tg-how.pill > small { display: none; } .tg-how.pill .tg-dots { position: static; } .tg-how.pill .tg-dots:empty { display: none; }
.tg-slim .tg-wish { top: calc(var(--safe-t) + 66px - var(--above)); }
/* the button that doesn't say when: she watches Tali. The puffs are drawn on white too */
.tg-tug.plain { width: 128px; background: linear-gradient(#FFFFFF, #E4EEFB); box-shadow: 0 8px 0 #A9BCD8, 0 16px 26px #2814324d; } .tg-tug.plain i { opacity: 1; }
.tg-tug.point::after { animation-duration: .4s; }
.tg-next .em { filter: drop-shadow(0 0 1px #5B4A78) drop-shadow(0 0 1px #5B4A78); }
.tg-how .em { filter: drop-shadow(0 0 1px #5B4A78) drop-shadow(0 0 1px #5B4A78); }
/* the name stays in the middle: the stars are up in the corner */
.game-item:not(.game-big):has(.gi-best) .gi-text { padding-right: 0; }
.gi-best u { display: block; text-decoration: none; text-align: right; }
/* with a number the corner has two lines: the picture stands under them */
.game-item:has(.gi-best u) .gi-emoji { margin-top: 34px; }
.gi-eased { position: relative; font-size: 12px; font-weight: 700; color: #3E2350; opacity: .85; }
.dog-wear { position: absolute; left: 50%; top: 18%; transform: translate(-50%, -50%); font-size: calc(var(--dw, 120px) * .32); pointer-events: none; animation: popIn .4s cubic-bezier(.3, 1.6, .5, 1); }
`;
