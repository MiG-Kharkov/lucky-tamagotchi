// What Lucky and Tali say in the games they play together (the games are js/tgames.js), and Tali's visits: how he
// arrives, little moments while he is here, how he leaves.

export const LINES = {
  lucky: {
    tgFetchThrow: [['Апорт, Тали!', 'Fetch, Tali!'], ['Лови мячик!', 'Catch the ball!'], ['Далеко-далеко!', 'Far, far away!']],
    tgFetchCarrot: [['Морковка? Мне? Тали, ты лучший!', "A carrot? For me? Tali, you're the best!"]],
    tgHideCount: [['Раз, два, три, четыре, пять… Я иду искать!', "One, two, three, four, five… Ready or not, here I come!"]],
    tgHideMiss: [['Тут никого. Ищем дальше!', 'Nobody here. Keep looking!'], ['Пусто! Где же он?', "Empty! Where is he?"]],
    tgHideFound: [['Нашли! Хвостик его выдал!', 'Found you! Your tail gave you away!'], ['Попался, Тали!', 'Gotcha, Tali!']],
    tgGoal: [['Гол! Гол! Го-о-ол!', 'Goal! Goal! Go-o-oal!'], ['Прямо в угол! Вот это удар!', 'Right into the corner! What a shot!']],
    tgSaved: [['Ой, поймал! Тали, ты настоящий вратарь.', "Oh, he caught it! Tali, you're a real goalie."]],
    tgTugGo: [['Тяни-тяни! Помогай мне!', 'Pull, pull! Help me!']],
    tgTugWin: [['Мы победили! Сила кроличьих лап!', 'We won! The power of bunny paws!']],
    tgTugDraw: [['Ничья! Оба в траве. Ха-ха!', "It's a draw! We both fell in the grass. Ha-ha!"]],
    tgDanceMine: [['Моя очередь! Повторяю!', 'My turn! Copy that!']],
    tgDanceOops: [['Ой, запутался в лапах! Ещё раз!', 'Oops, I tripped over my paws! Again!']],
    tgDanceAll: [['А теперь все вместе! Дискотека!', "And now all together! Disco time!"]],
    tgDigBone: [['Косточка! Это для Тали.', "A bone! That's for Tali."]],
    tgDigCarrot: [['Морковка! Это для меня!', "A carrot! That's for me!"]],
    tgDigBoot: [['Старый ботинок? Кто его тут закопал?', 'An old boot? Who buried that here?']],
    tgDigHearts: [['Сердечки! Настоящий клад!', 'Hearts! A real treasure!']],
    tgRaceGo: [['Жми быстрее, помогай мне бежать!', 'Tap fast, help me run!']],
    tgRaceWin: [['Я первый! Кроличья скорость!', 'I won! Bunny speed!']],
    tgRaceLose: [['Тали быстрее. В следующий раз догоню!', "Tali was faster. I'll catch him next time!"]],
    tgRacePhoto: [['Фотофиниш! Ничья! Мы оба чемпионы!', "Photo finish! It's a tie! We're both champions!"]],
    tgPhotoGo: [['Корчим рожицы! Лови момент!', "Let's pull funny faces! Catch the moment!"]],
    tgPhotoDone: [['Вот это фото! Повесим на холодильник.', "What a photo! Let's put it on the fridge."], ['Мы такие смешные! Самое лучшее фото.', "We look so funny! The best photo ever."]],
  },
  dog: {
    tgFetchBack: [['Гав! Принёс!', 'Woof! Got it!'], ['Ещё, ещё! Бросай ещё!', 'Again, again! Throw it again!']],
    tgFetchSock: [['Мячик не нашёл, зато нашёл носок!', "Couldn't find the ball, but I found a sock!"]],
    tgFetchStick: [['Мячик потерялся. Вот палка, тоже хорошая!', 'The ball got lost. Here is a stick, just as good!']],
    tgHideGo: [['Закрой глаза, я прячусь!', "Close your eyes, I'm hiding!"]],
    tgHideOut: [['Ха! Ты меня нашла!', 'Ha! You found me!']],
    tgKeeper: [['Я вратарь! Ни один мяч не пройдёт!', "I'm the goalie! No ball gets past me!"]],
    tgTugGo: [['Р-р-р! Шарфик мой!', 'Grrr! The scarf is mine!']],
    tgDanceShow: [['Смотри и повторяй!', 'Watch and copy!']],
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
  { entry: 'enter', steps: (k) => [k.line('dog', 'taliBallHi'), () => { k.fly('🎾', k.dogAt(0.3, 0.5), k.luckyAt(0.6, 0.92), 700, { arc: 40, spin: 400, size: 26 }); k.sfx.boing(); return 800; },
    () => { k.pose('laugh', 1200, 'kick', 900); k.fly('🎾', k.luckyAt(0.6, 0.92), k.dogAt(0.4, 0.4), 700, { arc: 60, spin: 400, size: 26 }); k.sfx.bonk(); return 900; }, k.line('lucky', 'taliBall')] },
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
  (k) => [() => { k.fly('⚽', k.luckyAt(0.4, 0.95), [k.dogAt(0.5, 0.9)[0] + 200, k.dogAt(0.5, 0.9)[1]], 1200, { spin: 720, size: 26 }); k.sfx.bonk(); return 400; }, k.line('dog', 'taliBallBye')],
];

export const TALI_CSS = `
.dog-body.tgSneak { animation: tgSneak 1.9s ease-out; }
@keyframes tgSneak { from { transform: translateX(120%) scaleY(.8); } 70% { transform: translateX(10%) scaleY(.8); } to { transform: none; } }
.dog-body.tgNap { animation: tgNap 6s ease-in-out; transform-origin: 50% 100%; }
@keyframes tgNap { 10%, 90% { transform: rotate(-8deg) scaleY(.9); } }
.dog-wear { position: absolute; left: 50%; top: 18%; transform: translate(-50%, -50%); font-size: calc(var(--dw, 120px) * .32); pointer-events: none; animation: popIn .4s cubic-bezier(.3, 1.6, .5, 1); }
`;
