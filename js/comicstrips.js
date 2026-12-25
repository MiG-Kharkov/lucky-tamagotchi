// Lucky's comics: twelve little stories, each with one empty bubble. She picks what Lucky says there (three phrases, all
// of them possible, each another attitude) and that decides how it ends. Texts are [ru, en] and voiced (tools/gen-voices.mjs).
//
// A panel: w the place (art.js / worlds3d.js), t its light, a who and what is in it (from the back to the front), cap a
// line of the storyteller, say [who, x of the tail in %, text], pick the three phrases, each with its ending { t, end }.
//   L(face, x, size, …) Lucky, D(…) Tali, T(emoji or picture, x, y, size, …) a thing. x: the middle, y: how high it
//   stands, all in % of the panel's width. More: r turn, fl mirrored, an how it moves, wear, props (art.js PROPS), up a
//   raised paw, red, tag a text on his forehead.
export const L = (f, x, s, o = {}) => ({ k: 'l', f, x, s, y: 3, ...o });
export const D = (f, x, s, o = {}) => ({ k: 'd', f, x, s, y: 3, ...o });
export const T = (e, x, y, s, o = {}) => ({ k: 't', e, x, y, s, ...o });

export const COMICS = [
  { id: 'wave', e: '👋', name: ['Не мне машут', 'Wrong wave'], p: [
    { w: 'irish', a: [T('🐸', 80, 12, 22), T('👋', 91, 28, 11, { an: 'wave' }), L('surprised', 32, 54)], say: ['l', 32, ['Ой! Мне кто-то машет!', "Oh! Somebody's waving at me!"]] },
    { w: 'irish', a: [T('🐸', 85, 12, 16), T('👋', 93, 24, 8, { an: 'wave' }), L('laugh', 40, 72, { up: 'r', an: 'hop' })], say: ['l', 40, ['Приветик!', 'Hiya!']] },
    { w: 'irish', a: [D('happy', 76, 44, { an: 'hop' }), L('ok', 32, 58, { up: 'r' })], say: ['d', 76, ['Вообще-то это он мне машет.', "Actually, he's waving at ME."]] },
    { w: 'irish', a: [D('happy', 88, 34), L('shy', 44, 86, { up: 'r' })], say: ['l', 44], pick: [
      { t: ['Какой позор, я весь красный.', "I'm scarlet."], end: { w: 'irish', a: [L('shy', 46, 78, { red: 1, up: 'r' }), T('🐝', 78, 72, 15, { an: 'fly' }), T('🐝', 18, 84, 11, { an: 'fly', fl: 1 })], say: ['o', 78, ['Ого, какой огромный мак!', 'Wow, what a HUGE poppy!']] } },
      { t: ['Да я просто потягивался!', 'I was only stretching!'], end: { w: 'irish', t: 'night', cap: ['Полночь.', 'Midnight.'], a: [T('🐸', 85, 8, 14), T('💤', 93, 24, 9, { an: 'fly' }), L('tired', 42, 66, { up: 'b' })], say: ['l', 42, ['Всё ещё… потягиваюсь…', 'Still… stretching…']] } },
      { t: ['Что нового?', "What's the story?"], end: { w: 'irish', a: [D('happy', 88, 28, { an: 'shake' }), L('dizzy', 30, 52, { up: 'r' }), T('🐸', 66, 2, 34)], say: ['o', 66, ['Простите, а вы кто?', 'Sorry, who are you?']] } },
    ] }] },

  { id: 'famous', e: '🕶️', name: ['Звезда', 'Famous'], p: [
    { w: 'village', cap: ['Утро. Сельская улица.', 'Morning in the village.'], a: [D('ok', 74, 44, { shades: 1 }), L('surprised', 28, 48)], say: ['l', 28, ['Тали, это ты?', 'Tali, is that you?']] },
    { w: 'village', a: [T('✨', 18, 74, 14, { an: 'blink' }), T('✨', 84, 88, 18, { an: 'blink' }), T('✨', 88, 30, 11, { an: 'blink' }), D('ok', 50, 84, { shades: 1 })], say: ['d', 50, ['Никаких фото, пожалуйста.', 'No photos, please.']] },
    { w: 'village', a: [D('ok', 80, 38, { shades: 1 }), L('smug', 36, 80)], say: ['l', 36], pick: [
      { t: ['Ишь, зазнался!', 'Notions!'], end: { w: 'village', a: [D('happy', 84, 38, { shades: 1 }), L('surprised', 36, 68, { tag: 1 })], say: ['d', 84, ['Вот тебе автограф. Только не умывайся!', "There's your autograph. Don't wash it!"]] } },
      { t: ['Ну и вид у тебя!', 'The state of you!'], end: { w: 'village', a: [L('laugh', 24, 44, { an: 'shake' }), D('surprised', 66, 66, { shades: 1, price: 1 })], say: ['l', 24, ['Ты ценник забыл снять!', "The price tag's still on!"]] } },
      { t: ['Так держать!', 'Fair play to you!'], end: { w: 'village', cap: ['Час спустя у звезды есть охрана.', 'One hour later. The star has a bodyguard.'], a: [D('happy', 84, 34, { shades: 1 }), L('ok', 44, 70, { props: ['shades'], up: 'l' }), T('🦋', 11, 60, 14, { an: 'fly' })], say: ['l', 44, ['Назад! Он очень занят!', "Stand back! He's very busy!"]] } },
    ] }] },

  { id: 'cake', e: '🎂', name: ['Торт', 'The cake'], p: [
    { w: 'garden', a: [T('🎂', 28, 4, 34), D('happy', 70, 54, { hat: 'chefHat' })], say: ['d', 70, ['Мой торт! Не трогай, я на минутку.', "My cake! Don't touch it. Back in a minute."]] },
    { w: 'garden', a: [T('🎂', 68, 4, 38), L('stars', 28, 56)], say: ['l', 28, ['Я просто посмотрю. Честно.', "I'm only looking. Honest."]] },
    { w: 'garden', cap: ['Минуту спустя.', 'One minute later.'], a: [T('🍽️', 50, 2, 28), T('🕯️', 50, 11, 9, { r: 70 }), D('surprised', 82, 38, { hat: 'chefHat' }), L('eat', 20, 42)], say: ['d', 82, ['Где. Мой. Торт?', 'Where. Is. My. Cake?']] },
    { w: 'garden', a: [D('ok', 86, 36, { hat: 'chefHat' }), L('smug', 40, 84, { crumbs: 1 })], say: ['l', 40], pick: [
      { t: ['Да я пошутил!', "I'm only messing!"], end: { w: 'garden', a: [L('shy', 24, 44, { crumbs: 1 }), D('sad', 66, 66, { hat: 'chefHat' })], say: ['d', 66, ['Торт не смеётся.', "The cake isn't laughing."]] } },
      { t: ['Это не я!', "It wasn't me!"], end: { w: 'garden', a: [D('surprised', 84, 38, { hat: 'chefHat' }), T('🕯️', 66, 58, 13, { r: 40, an: 'fly' }), L('surprised', 34, 74, { crumbs: 1, an: 'hop' })], say: ['l', 34, ['Ик! Ой. Свечка.', 'Hic! Oops. A candle.']] } },
      { t: ['Было неплохо.', 'It was grand.'], end: { w: 'garden', a: [L('dizzy', 18, 36, { crumbs: 1, r: -8 }), D('surprised', 60, 88, { hat: 'chefHat', an: 'shake' })], say: ['d', 60, ['Всего лишь НЕПЛОХО?!', 'Only GRAND?!']] } },
    ] }] },

  { id: 'walkies', e: '☔', name: ['Гулять!', 'Walkies!'], p: [
    { w: 'garden', t: 'dusk', rain: 1, a: [L('happy', 44, 64, { props: ['irishCliffsTea'] })], say: ['l', 44, ['Дождь. Отличный день, чтобы никуда не идти.', 'Rain. A perfect day to go nowhere.']] },
    { w: 'garden', t: 'dusk', rain: 1, a: [L('surprised', 26, 46), D('happy', 68, 66, { an: 'hop' })], say: ['d', 68, ['Гулять! Сейчас же!', 'Walkies! Now!']] },
    { w: 'garden', t: 'dusk', rain: 1, a: [D('happy', 84, 38, { an: 'hop' }), L('tired', 38, 82)], say: ['l', 38], pick: [
      { t: ['Ну ладно, пошли!', 'Go on, so!'], end: { w: 'garden', t: 'dusk', rain: 2, a: [L('sad', 28, 52, { wet: 1 }), D('happy', 72, 50, { an: 'hop', wet: 1 }), T('💧', 12, 40, 7, { an: 'drop' }), T('💧', 50, 52, 6, { an: 'drop' })], say: ['d', 72, ['Лучшая прогулка в мире! Ещё круг?', 'Best walk EVER! One more lap?']] } },
      { t: ['Я без сил.', "I'm wrecked."], end: { w: 'garden', t: 'dusk', rain: 1, a: [L('sleep', 14, 50, { r: 82, y: 18, props: ['auroraScarf'], an: 'pull' }), D('happy', 84, 34, { an: 'hop' })], say: ['d', 80, ['Поспишь по дороге!', 'You can sleep on the way!']] } },
      { t: ['Льёт как из ведра!', "It's lashing rain!"], end: { w: 'garden', t: 'dusk', rain: 1, a: [L('surprised', 24, 38), D('happy', 62, 36), T('⛱️', 56, 22, 72)], say: ['d', 62, ['Поэтому я взял БОЛЬШОЙ зонт.', "That's why I brought the BIG umbrella."]] } },
    ] }] },

  { id: 'homework', e: '📒', name: ['Домашка', 'Homework'], p: [
    { w: 'castle', cap: ['Задание: нарисуй морковку с натуры.', 'Homework: draw a carrot from life.'], a: [T('📒', 76, 4, 24), T('🥕', 60, 4, 22), L('ok', 28, 56, { props: ['villageBrush'] })], say: ['l', 28, ['Модель готова. Начинаем.', 'The model is ready. Here we go.']] },
    { w: 'castle', cap: ['Десять минут спустя.', 'Ten minutes later.'], a: [T('📒', 78, 4, 26), L('eat', 38, 70, { an: 'munch' })], say: ['l', 38, ['Очень… сочная… модель…', 'Very… crunchy… model…']] },
    { w: 'castle', t: 'dusk', a: [L('shy', 28, 48), T('🦉', 74, 6, 36)], say: ['o', 74, ['Домашку сделал?', 'Did you do your homework?']] },
    { w: 'castle', t: 'dusk', a: [T('🦉', 88, 6, 20), L('shy', 40, 84)], say: ['l', 40], pick: [
      { t: ['Сделал!', 'I did!'], end: { w: 'castle', t: 'dusk', a: [L('grin', 24, 46), T('📒', 72, 26, 46, { r: 6 }), T('🌿', 72, 38, 14), T('🦉', 88, 2, 16)], say: ['o', 88, ['Здесь одна ботва.', "This is just the leaves."]] } },
      { t: ['Её съела собака.', 'The dog ate it.'], end: { w: 'castle', t: 'dusk', a: [T('🦉', 88, 6, 20), L('shy', 20, 36), D('surprised', 56, 72)], say: ['d', 56, ['Прошу прощения?!', 'Excuse me?!']] } },
      { t: ['Я её съел. Простите.', 'I ate it. Sorry.'], end: { w: 'castle', t: 'dusk', a: [L('stars', 26, 50, { an: 'hop' }), T('🦉', 74, 6, 34), T('💯', 50, 48, 17, { r: -10, an: 'blink' })], say: ['o', 74, ['Честно и вкусно. Десять из десяти.', 'Honest AND tasty. Ten out of ten.']] } },
    ] }] },

  { id: 'haircut', e: '✂️', name: ['Стрижка', 'The haircut'], p: [
    { w: 'dojoHall', a: [T('✂️', 48, 34, 14, { an: 'wave' }), L('surprised', 26, 48), D('happy', 74, 46)], say: ['d', 74, ['Не бойся. Я посмотрел целое видео.', 'Trust me. I watched one whole video.']] },
    { w: 'dojoHall', cap: ['Чик-чик. Чик. Ой. Чик.', 'Snip-snip. Snip. Oops. Snip.'], a: [L('dizzy', 48, 62, { an: 'shake' }), T('💨', 16, 30, 18, { an: 'fly' }), T('💨', 82, 56, 20, { an: 'fly' }), T('✂️', 74, 74, 16, { an: 'wave', r: 200 }), T('💨', 24, 72, 15, { an: 'fly' })] },
    { w: 'dojoHall', a: [L('ok', 34, 70, { broc: 1 }), D('happy', 82, 36, { an: 'hop' })], say: ['d', 82, ['Готово! Нравится?', 'Ta-da! Do you like it?']] },
    { w: 'dojoHall', a: [D('happy', 87, 32), L('surprised', 42, 82, { broc: 1 })], say: ['l', 42], pick: [
      { t: ['Очень… необычно.', "It's… different."], end: { w: 'village', cap: ['На следующий день.', 'The next day.'], a: [T('🐸', 14, 4, 20), T('🥦', 14, 20, 15), T('🐑', 84, 4, 26), T('🥦', 78, 24, 15), L('smug', 48, 54, { broc: 1 })], say: ['l', 48, ['Это я начал.', 'I started this.']] } },
      { t: ['Мне очень нравится!', 'I love it!'], end: { w: 'dojoHall', a: [L('surprised', 28, 52, { broc: 1 }), D('happy', 72, 52), T('✂️', 52, 30, 16, { r: 20 })], say: ['d', 72, ['Отлично! Теперь ты меня.', 'Great! Now you do mine.']] } },
      { t: ['Мне нужна шапка. Срочно.', 'I need a hat. Now.'], end: { w: 'village', a: [L('grin', 34, 46, { broc: 1 }), T('🎩', 34, 53, 23, { an: 'sway' }), D('ok', 82, 34)], say: ['d', 82, ['Никто ничего не заметит.', 'Nobody will notice a thing.']] } },
    ] }] },

  { id: 'ghost', e: '👻', name: ['Привидение', 'The ghost'], p: [
    { w: 'castle', t: 'night', a: [L('surprised', 40, 60), T('🔦', 66, 14, 16, { r: -30 })], say: ['l', 40, ['Тали? Это ты там шуршишь?', 'Tali? Is that you in there?']] },
    { w: 'castle', t: 'night', a: [L('surprised', 24, 42, { an: 'shake' }), T('👻', 68, 14, 58, { an: 'boo' })], say: ['o', 68, ['Бу-у-у-у!', 'BOOOOO!']] },
    { w: 'castle', t: 'night', a: [T('👻', 86, 20, 26, { an: 'fly' }), L('surprised', 38, 82)], say: ['l', 38], pick: [
      { t: ['Сам ты бу!', 'Boo yourself!'], end: { w: 'castle', t: 'night', a: [L('grin', 26, 48), T('👻', 84, 30, 20, { an: 'shake' }), T('💧', 74, 44, 6, { an: 'drop' })], say: ['o', 84, ['Мамочки!', 'Mammy!']] } },
      { t: ['Не бойся, всё будет хорошо.', "Don't worry, it'll be grand."], end: { w: 'castle', t: 'night', a: [L('happy', 36, 60, { up: 'r' }), T('👻', 68, 10, 34, { r: -14 }), T('💧', 60, 42, 6, { an: 'drop' }), T('💗', 52, 62, 9, { an: 'blink' })], say: ['o', 68, ['Мне этого триста лет никто не говорил.', 'Nobody has said that to me in 300 years.']] } },
      { t: ['Какой тут пароль от вайфая?', "What's the wifi password?"], end: { w: 'castle', t: 'night', a: [L('ok', 26, 48), T('👻', 72, 12, 46, { an: 'fly' }), T('📱', 46, 6, 13)], say: ['o', 72, ['Бу-у-у-у-у. Пять «у».', 'B, O, O, O, O, O. Five Os.']] } },
    ] }] },

  { id: 'gull', e: '🍦', name: ['Чайка', 'The seagull'], p: [
    { w: 'beach', a: [L('stars', 44, 66, { an: 'hop' }), T('🍦', 74, 16, 22)], say: ['l', 44, ['Последнее мороженое! И оно моё!', "The last ice cream! And it's MINE!"]] },
    { w: 'beach', cap: ['Чайка смотрит. Смотрит. И смотрит.', 'The gull looks at him. And looks. And looks.'], a: [L('surprised', 26, 46), T('🍦', 44, 8, 14), T('gull', 78, 4, 40, { pic: 'wear/prop-beachPierGull' })] },
    { w: 'beach', a: [T('gull', 88, 4, 24, { pic: 'wear/prop-beachPierGull' }), L('surprised', 38, 82), T('🍦', 70, 6, 16)], say: ['l', 38], pick: [
      { t: ['Хочешь попробовать?', 'Want a taste?'], end: { w: 'beach', a: [L('sad', 34, 60), T('gull', 74, 62, 38, { pic: 'wear/prop-beachPierGull', r: -18, an: 'fly' }), T('🍦', 90, 54, 16, { r: 20, an: 'fly' })], say: ['l', 34, ['Я сказал ПОПРОБОВАТЬ.', 'I said a TASTE.']] } },
      { t: ['Уходи, пожалуйста.', 'Go away, please.'], end: { w: 'beach', cap: ['Он ушёл. И вернулся с друзьями.', 'He went away. Then he came back with friends.'], a: [T('gull', 14, 24, 20, { pic: 'wear/prop-beachPierGull' }), T('gull', 38, 27, 19, { pic: 'wear/prop-beachPierGull', fl: 1 }), T('gull', 63, 26, 20, { pic: 'wear/prop-beachPierGull' }), T('gull', 86, 24, 21, { pic: 'wear/prop-beachPierGull', fl: 1 }), T('gull', 12, 2, 27, { pic: 'wear/prop-beachPierGull' }), T('gull', 88, 2, 27, { pic: 'wear/prop-beachPierGull', fl: 1 }), L('shy', 50, 44), T('🍦', 66, 4, 13)] } },
      { t: ['Смотри, картошка!', 'Look, a chip!'], end: { w: 'beach', a: [L('smug', 20, 36), T('🍦', 34, 4, 12), D('surprised', 60, 54, { an: 'shake' }), T('🍟', 82, 4, 17), T('gull', 86, 50, 32, { pic: 'wear/prop-beachPierGull', r: 14, an: 'fly' })], say: ['d', 60, ['Это МОЯ картошка!', 'That was MY chip!']] } },
    ] }] },

  { id: 'hide', e: '🌷', name: ['Прятки', 'Hide and seek'], p: [
    { w: 'jungle', a: [L('grin', 78, 34, { an: 'hop' }), D('sleep', 36, 58)], say: ['d', 36, ['Восемь, девять, десять! Я иду искать!', 'Eight, nine, ten! Ready or not!']] },
    { w: 'jungle', cap: ['Идеальное место.', 'The perfect hiding place.'], a: [L('smug', 50, 76), T('🌷', 50, 1, 22)], say: ['l', 50, ['Тут он меня никогда не найдёт.', "He'll never find me here."]] },
    { w: 'jungle', a: [L('surprised', 32, 56), T('🌷', 32, 1, 18), D('ok', 78, 46)], say: ['d', 78, ['Лаки? Ты где?', 'Lucky? Where are you?']] },
    { w: 'jungle', a: [D('ok', 87, 32), L('surprised', 42, 82), T('🌷', 42, 0, 24)], say: ['l', 42], pick: [
      { t: ['Меня тут нет.', "I'm not here."], end: { w: 'jungle', a: [L('surprised', 26, 48), T('🌷', 26, 1, 15), D('happy', 80, 32, { fl: 1, y: 16 })], say: ['d', 80, ['А, ладно! Поищу в другом месте.', "Oh, OK! I'll try somewhere else."]] } },
      { t: ['Как ты меня нашёл?!', 'How did you find me?!'], end: { w: 'jungle', a: [L('surprised', 28, 52), T('🌷', 28, 1, 16), D('happy', 74, 50)], say: ['d', 74, ['Уши. И живот. И весь остальной ты.', 'Your ears. Your tummy. All of you, really.']] } },
      { t: ['Тсс. Я куст.', "Shh. I'm a bush."], end: { w: 'jungle', t: 'dusk', cap: ['Птицы поверили.', 'The birds believed him.'], a: [L('dizzy', 46, 58), T('🪺', 46, 55, 22), T('🐦', 72, 58, 15, { an: 'fly' }), T('🐦', 16, 50, 13, { fl: 1, an: 'fly' }), T('🌷', 46, 0, 20)], say: ['l', 46, ['Я совершил ошибку.', "I've made a mistake."]] } },
    ] }] },

  { id: 'typing', e: '📱', name: ['Тали печатает…', 'Tali is typing…'], p: [
    { w: 'candy', a: [L('happy', 36, 62), T('📱', 72, 12, 28)], say: ['l', 36, ['Тали печатает… Это что-то важное!', 'Tali is typing… Must be big news!']] },
    { w: 'candy', t: 'night', cap: ['Два часа спустя.', 'Two hours later.'], a: [L('dizzy', 36, 62), T('📱', 72, 12, 28, { an: 'shake' })], say: ['l', 36, ['Всё ещё печатает…', 'Still typing…']] },
    { w: 'candy', t: 'night', a: [L('surprised', 24, 42), T('📱', 68, 4, 62, { txt: 'k' })], say: ['d', 68, ['Ок.', 'K.']] },
    { w: 'candy', t: 'night', a: [T('📱', 85, 6, 26, { txt: 'k' }), L('surprised', 40, 84)], say: ['l', 40], pick: [
      { t: ['Два ЧАСА ради одной буквы?!', 'Two HOURS for one letter?!'], end: { w: 'candy', t: 'night', a: [D('sad', 46, 74), T('📱', 82, 6, 24), T('🐾', 82, 13, 9)], say: ['d', 46, ['У меня ЛАПЫ!', 'I have PAWS!']] } },
      { t: ['Может, поговорим вживую?', 'Can we just talk?'], end: { w: 'candy', t: 'night', a: [L('surprised', 30, 56, { an: 'hop' }), D('happy', 76, 50)], say: ['d', 76, ['Да я тут всё время сидел.', "I've been right behind you."]] } },
      { t: ['Ок.', 'K.'], end: { w: 'winter', cap: ['Рождество.', 'Christmas.'], a: [T('🎄', 14, 6, 34), L('sleep', 44, 58, { props: ['santaHat'] }), T('📱', 78, 8, 26, { an: 'shake' })], say: ['l', 44, ['Тали всё ещё печатает…', 'Tali is STILL typing…']] } },
    ] }] },

  { id: 'egg', e: '🥚', name: ['Ничьё яйцо', 'The egg'], p: [
    { w: 'dino', a: [L('stars', 24, 46), T('egg', 60, 5, 34, { pic: 'decor/dinoEgg-egg' })], say: ['l', 26, ['Ого! Ничьё яйцо!', 'Wow! A free egg!']] },
    { w: 'dino', a: [L('surprised', 21, 38), T('💥', 56, 6, 52, { an: 'blink' }), T('🦖', 56, 19, 28, { an: 'shake' }), T('shell', 56, 4, 34, { pic: 'decor/dinoEgg-egg', half: 1 })], say: ['o', 52, ['Мама?', 'Mammy?']] },
    { w: 'dino', a: [T('🦖', 86, 4, 21), L('surprised', 38, 80)], say: ['l', 38], pick: [
      { t: ['Я тебе не мама!', "I'm not your mammy!"], end: { w: 'garden', t: 'dusk', cap: ['Он всё равно пришёл. И братья тоже.', 'He came home with him anyway. So did his brothers.'], a: [L('tired', 24, 44), T('🦖', 48, 4, 21, { an: 'hop' }), T('🦖', 64, 4, 19, { an: 'hop' }), T('🦖', 79, 4, 17, { an: 'hop' }), T('🦖', 92, 4, 15, { an: 'hop' })], say: ['o', 64, ['Мама! Мама! Мама! Мама!', 'Mammy! Mammy! Mammy! Mammy!']] } },
      { t: ['Ну ладно, иди сюда.', 'Go on, so. Come here.'], end: { w: 'dino', cap: ['И тут пришла настоящая мама.', 'That was when the REAL mammy came.'], a: [T('🦖', 66, 6, 80), L('surprised', 20, 34, { an: 'shake' }), T('🦖', 40, 2, 12)], say: ['l', 22, ['Ой. Добрый вечер.', 'Oh. Good evening.']] } },
      { t: ['Да не вопрос!', 'No bother!'], end: { w: 'dino', cap: ['Три недели спустя.', 'Three weeks later.'], a: [T('🦖', 64, 4, 80), L('tired', 20, 34, { props: ['wateringCan'] })], say: ['o', 62, ['Мам, я голодный.', "Mammy, I'm hungry."]] } },
    ] }] },

  { id: 'photo', e: '📸', name: ['Общее фото', 'The group photo'], p: [
    { w: 'fairy', a: [T('🐸', 84, 4, 24), T('📷', 74, 18, 14), D('happy', 54, 34), L('grin', 24, 48)], say: ['o', 84, ['Улыбаемся! Раз, два…', 'Smile! One, two…']] },
    { w: 'fairy', flash: 1, a: [D('happy', 74, 42), L('dizzy', 32, 62, { r: -12, an: 'shake' }), T('💦', 60, 56, 14)], say: ['l', 32, ['А-а-АПЧХИ!', 'Aah… aah… ACHOO!']] },
    { w: 'fairy', a: [L('surprised', 26, 46), T('🐸', 76, 4, 34), T('📷', 60, 18, 14)], say: ['o', 76, ['Чудесно вышло. Выкладываю!', "Lovely. I'm posting it!"]] },
    { w: 'fairy', a: [T('🐸', 88, 4, 20), L('surprised', 40, 84)], say: ['l', 40], pick: [
      { t: ['Не смей!', "Don't you dare!"], end: { w: 'fairy', a: [L('dizzy', 28, 50), T('🐸', 74, 4, 30), T('❤️', 48, 70, 16, { an: 'blink' }), T('❤️', 90, 60, 12, { an: 'blink' }), T('❤️', 62, 50, 9, { an: 'blink' })], say: ['o', 74, ['Упс. Уже тысяча лайков.', 'Oops. A thousand likes already.']] } },
      { t: ['А давай!', 'Go for it!'], end: { w: 'village', cap: ['Через неделю.', 'A week later.'], a: [T('frame', 62, 26, 66, { sneeze: 1 }), L('smug', 18, 34, { props: ['shades'] })], say: ['l', 18, ['Наконец-то слава.', 'Famous at last.']] } },
      { t: ['Удали, пожалуйста.', 'Delete it, please.'], end: { w: 'fairy', a: [L('shy', 18, 34), D('sad', 52, 64, { an: 'shake' }), T('🐸', 86, 4, 22)], say: ['d', 52, ['Он удалил ВСЁ! Мои щенячьи фото!', 'He deleted EVERYTHING! My puppy photos!']] } },
    ] }] },
];
export const COMIC_BY_ID = Object.fromEntries(COMICS.map((c) => [c.id, c]));

// Lucky's own words in this window, and what the others say when she has written a line of her own
export const COMIC_LINES = {
  hello: ['Я рисую комиксы! А слова иногда забываю. Поможешь?', 'I draw comics! But I keep forgetting my words. Help me out?'],
  react: [['d', ['Ты это только что придумал?', 'Did you just make that up?']], ['o', ['Можно я это запишу?', 'Can I write that down?']], ['d', ['Вот это да. Нет слов.', 'Wow. No words.']]],
  mine: ['Твой комикс! Повешу его в норке.', "Your own comic! It's going up in my burrow."],
};
// everything here that is spoken: [who, line]
const VOICE = { l: 'lucky', d: 'dog', o: 'frog' };
export const voiceOf = (w) => VOICE[w] || 'lucky';
export function comicLines() {
  const out = [['lucky', COMIC_LINES.hello], ['lucky', COMIC_LINES.mine], ...COMIC_LINES.react.map(([w, t]) => [voiceOf(w), t])];
  const say = (p) => { if (p?.say?.[2]) out.push([voiceOf(p.say[0]), p.say[2]]); };
  for (const c of COMICS) for (const p of c.p) { say(p); for (const o of p.pick || []) { out.push(['lucky', o.t]); say(o.end); } }
  return out;
}
