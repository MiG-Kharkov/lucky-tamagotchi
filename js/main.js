import * as st from './state.js';
import { T, pick, say2, LUCKY, DOG, CHATS, PRANKS, RIDDLES, FOODS, CARE, DEEDS, BELTS } from './i18n.js';
import { MISSIONS, SKILLS } from './missions.js';
import { JOKES, JOKE_BY_ID } from './jokes.js';
import { IDIOMS, TWISTERS, IDIOM_BY_ID, TWISTER_BY_ID } from './english.js';
import { openMission } from './ninja.js';
import { PLACES, DECOR, ALBUMS, STICKERS, BADGES, BADGE_HOW, SUPER } from './content.js';
import { ZONES, ZONE_IDS, LOCATIONS, LOCATION_IDS, locationsOf, MODULES } from './zones/index.js';
import { ARRIVALS, MOMENTS, DEPARTURES, TALI_CSS } from './together.js';
import { TOGETHER, STEPS, playTogether, stepOf, topOf, recordOf, keepStep } from './tgames.js';
import { WEAR, WEAR_BY_ID, SLOTS } from './wardrobe.js';
import * as care from './care3d.js';
import { VERSION, BUILD } from './version.js';
import { CONFIG } from './config.js';
import * as art from './art.js';
import { prop3d } from './wear3d.js';
import { stage, picture, thumb, skyOf } from './stage.js';
import { SPRITES } from './sprites.js';
import { ready as picsReady } from './gamekit.js';
import { icon, watch, pictureOf } from './icons.js';
import { createLife } from './life.js';
import { createPace } from './pace.js';
import { createNest, DREAMS } from './nest.js';
import { createMind } from './mind.js';
import { createTali } from './tali.js';
import { createStories } from './stories.js';
import { createTouch } from './touch.js';
import { createComics } from './comics.js';
import { MIND, SIGNS, STORIES } from './mindlines.js';
import { sfx, unlockAudio, setSound, setVoice, stopSpeech, speak, soundStatus, testSound } from './sound.js';
import { REPLY, ASKS, MOOD_OPTS, MOOD_REPLY, TOUCH_REPLY, STORY, FROG } from './dialogs.js';
import { GAMES, GAMES_CSS, ARCADE, TRICKY, MEMORY, openGame } from './game.js';
import { skinOf } from './season.js';
import { TRICKY_CSS } from './tricky.js';
import { HOWTO_CSS, PRINT } from './howto.js';
import { createAntics, gestures, DOUBLE_MS } from './antics.js';
import { createTricks } from './tricks.js';
import { speechText } from './voicekey.js';
import { EVENTS, EVENT_BY_ID, eventOn, eventPreview, holidayOnly, justPassed } from './events.js';

// the worlds after level 30 bring their own animations
document.head.insertAdjacentHTML('beforeend', `<style id="zone-css">${MODULES.map((z) => z.css || '').join('\n')}\n${TALI_CSS}\n${TRICKY_CSS}\n${HOWTO_CSS}\n${GAMES_CSS}</style>`);

const $ = (s, r = document) => r.querySelector(s);

let S = st.load();
// ?mute is for automated tests: no sound or voice (settings are not changed)
const MUTE = new URLSearchParams(location.search).has('mute');
const tr = (k, v) => T(S.lang, k, v);
const L = (pair) => say2(pair, S.lang);
const other = () => (S.lang === 'ru' ? 'en' : 'ru');
const P = (key, v) => [T('ru', key, v), T('en', key, v)]; // A UI string as a [ru, en] pair for speech
// Names are fixed: they are baked into the voice clips
const dogName = (lang = S.lang) => T(lang, 'dogDefault');
const idx = () => (S.lang === 'en' ? 1 : 0);
// Turbo mode (for parents): no limits; progress from before Turbo is saved separately
const turbo = () => !!S.turbo;
// The parents' limits (rounds of games, the rest after a session, the day's cap, a sleep she can't end) hold only when they
// have switched them on; without them Lucky suggests a break now and then, and nothing is closed
const strict = () => !!S.settings.strict && !turbo();
// Daily cap on active play: after it Lucky rests until the morning
const dayDone = (T0 = S.today) => strict() && !T0?.lifted && S.settings.dailyMax > 0 && (S.playedMs[T0?.date] || 0) >= S.settings.dailyMax * 60e3;
// the day's limit puts Lucky to bed like the nap: 45 s after its warning was seen (a game can run past the limit: the
// warning then comes when it is over); two minutes past the limit he goes anyway
const dayOver = (T0, now) => dayDone(T0) && (T0.dayWarned ? now - (T0.dayWarnedAt || 0) >= 45e3 : (S.playedMs[T0.date] || 0) >= (S.settings.dailyMax + 2) * 60e3);
const addH = (n, cat, cap) => st.addHearts(S, turbo() ? n * 5 : n, cat, turbo() ? Infinity : cap);
// Lucky with a headband in the current belt colour
const luckyArt = (o) => art.lucky({ ...o, belt: BELTS[S.belt].color });
// Lucky away from the scene (missions, sleep, windows, games) wears the holiday hat too, unless he has a hat on
const luckyPic = (o) => luckyArt({ ...o, extra: EV && EV.stage >= 3 && !o.wear?.head ? art.PROPS[SEASON_HAT[EV.id]]?.art() || '' : '' });

const ui = {
  top: $('#top'), stats: $('#stats'), scene: $('#scene'), bg: $('#bg'), bubble: $('#bubble'),
  decor: $('#decor'), decorFront: $('#decorFront'), hunt: $('#hunt'), dog: $('#dog'), lucky: $('#lucky'), fx: $('#fx'), actions: $('#actions'),
  cam: $('#cam'), near: $('#near'), air: $('#air'), menu: $('#menu'),
  tray: $('#tray'), choices: $('#choices'), editTools: $('#editTools'), sheetWrap: $('#sheetWrap'), sheet: $('#sheet'), overlay: $('#overlay'), modal: $('#modal'), toast: $('#toast'),
};
watch(ui.sheet, ui.modal, ui.toast, ui.actions, ui.menu, ui.bubble, ui.choices, ui.fx, ui.overlay); // emoji there become rendered icons

let mode = 'main'; // main | wash | game | mission | sleep | edit
let tempFace = null, tempFaceUntil = 0;
let shownFace = '', shownOutfit = '';
let dogHere = false;
let lastSpeech = 0, bubbleTimer = 0, tick = 0, sleepKey = '';
let sheetOpen = false;

// ---------- mood ----------

const tier = () => st.moodTier(S.pet);
// Mood-based line: sad and thrilled moods have their own lists
const byTier = (low, normal, max) => { const t = tier(); return t === 'low' ? low : t === 'max' ? max : normal; };

// ---------- speech ----------

const kidName = (lang) => T(lang, 'kidDefault');
const fill = (txt, lang) => txt.replaceAll('{dog}', dogName(lang)).replaceAll('{name}', kidName(lang));

// Don't repeat recent lines; when all of a short list are recent, the one said longest ago (never the same twice)
const recent = [];
function fresh(list) {
  const pool = list.filter((x) => !recent.includes(x));
  const x = pool.length ? pick(pool) : list.reduce((a, b) => (recent.lastIndexOf(b) < recent.lastIndexOf(a) ? b : a), list[0]);
  recent.push(x);
  if (recent.length > 60) recent.shift(); // about six minutes of an active child's lines
  return x;
}

let chainQ = [], chainTimer = 0, chainKeep = false, chainHeld = 0;
let tapWait = false, tapWord = 0, quietUntil = 0;
let lastSaid = null;
let busyUntil = 0;   // the current line plays until this moment
let pending = null;  // one postponed automatic line
function stopChain() { chainQ = []; chainKeep = false; chainHeld = 0; clearTimeout(chainTimer); }
// a scene with lines that taps don't interrupt is going on (Tali's joke, a saying, a tongue twister)
const storyOn = () => chainKeep && chainQ.length > 0;

function speechMs(text) { return Math.max(3200, text.length * 85); }

// Lucky speaks on his own only if the window is visible, focused and the child touched the screen in the last minute.
// He always answers taps while the window is visible.
const ACTIVE_MS = 60e3;
let lastInput = Date.now();
let lastTouch = 0; // a finger on the screen (lastInput also counts coming back to the game)
// When something may begin by itself (pace.js): one thing at a time, with quiet in between; her own play comes first
const pace = createPace();
const windowActive = () => !document.hidden && document.hasFocus();
const userActive = () => windowActive() && Date.now() - lastInput < ACTIVE_MS;

// A line: main-language text, small translation, spoken out loud.
// Speak only in an active window, one line at a time: automatic lines wait for the current one.
// urgent: "soon I'll rest" when the limit has come: it doesn't wait for a second tap or for its own quiet moment
function say(pair, who = 'lucky', { auto = false, chain = false, ambient = false, hold = false, forAsk = false, speed = 1, urgent = false } = {}) {
  if (document.hidden) return 0;
  if (!auto && !chain && !urgent && Date.now() < quietUntil) return 0; // "soon I'll rest" stays a moment (he still moves)
  // a tap's word waits to see whether a second tap follows: then the double tap answers instead, and the first
  // line doesn't flash up and get cut off
  if (tapWait && !auto && !chain && !urgent) {
    clearTimeout(tapWord);
    const opts = { ambient, hold, forAsk, speed };
    tapWord = setTimeout(() => { tapWord = 0; say(pair, who, opts); }, DOUBLE_MS);
    return speechMs(fill(typeof pair === 'string' ? pair : L(pair), S.lang));
  }
  if (ask && !forAsk) return 0; // don't interrupt Lucky's or the frog's question
  if ((auto || chain) && !userActive() && !(ambient && windowActive())) return 0;
  if ((auto || chain) && (mode === 'game' || mode === 'mission')) return 0;
  if (!chain && chainKeep && chainQ.length) return 0; // taps don't talk over Tali's joke (Lucky still reacts)
  const now = Date.now();
  if (auto && (now < busyUntil || chainQ.length)) { pending = { pair, who, at: now }; return 0; }
  if (!chain) stopChain();
  const main = fill(typeof pair === 'string' ? pair : L(pair), S.lang);
  let sub = typeof pair === 'string' || !S.settings.translate ? '' : fill(say2(pair, other()), other());
  if (sub && speechText(sub) === speechText(main)) sub = ''; // the same words in both (a Ukrainian line): one line
  ui.bubble.className = 'bubble show b-' + who + (ui.bubble.classList.contains('aloft') ? ' aloft' : '');
  ui.bubble.innerHTML = `<div class="b-main">${main}</div>${sub ? `<div class="b-sub">🔊 ${sub}</div>` : ''}`;
  if (!ui.choices.hidden) fitAsk(); // a reply while the choices are up (a wrong guess): Lucky refits under it
  else fitBubble();
  // The line plays right away; tapping it plays it again, tapping the small 🔊 line under it plays the translation
  ui.bubble.onclick = (e) => {
    e.stopPropagation();
    if (sub && e.target.closest('.b-sub')) speak(sub, other(), who); else speak(main, S.lang, who);
    if (hold) return;
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => ui.bubble.classList.remove('show'), speechMs(main) + 1500 + (sub ? 1500 : 0));
  };
  setTimeout(fitBubble, 420); // the camera may still be on its way to him
  if (mode !== 'sleep') speak(main, S.lang, who, speed);
  lastSaid = { main, who, at: Date.now() };
  const ms = speechMs(main);
  busyUntil = now + ms;
  clearTimeout(bubbleTimer);
  if (!hold) bubbleTimer = setTimeout(() => ui.bubble.classList.remove('show'), ms + (sub ? 2500 : 0));
  lastSpeech = now;
  return ms;
}

const sayAuto = (pair, who = 'lucky') => say(pair, who, { auto: true });

// On a short screen a long line could reach down over Lucky's head: then the bubble's text gets smaller (measured
// on the layout box, not the bubble's pop-in animation)
function fitBubble() {
  const sc = ui.scene.getBoundingClientRect(), up = (el) => (el ? sc.bottom - el.getBoundingClientRect().top : 0), room = sc.height - ui.bubble.offsetHeight;
  const heads = [ui.lucky, ...ui.lucky.querySelectorAll('.r-head, .w-head, .pp.season'), ...ui.scene.querySelectorAll('.st-castle .top')].filter((el) => el.getBoundingClientRect().width), top = Math.max(...heads.map(up));
  if (top > 0) ui.scene.style.setProperty('--say-b', Math.min(top + 12, room + 4) + 'px');
  if (dogHere) { // Tali's words stand over his head, and over Lucky's hat if they reach it
    const left = sc.left + sc.width * 0.56 - ui.bubble.offsetWidth / 2, own = Math.max(up(ui.dog.querySelector('.dog-body')) + 14, 0);
    const hat = Math.max(0, ...heads.slice(1).filter((el) => el.getBoundingClientRect().right > left + 8).map(up));
    ui.scene.style.setProperty('--say-dog', Math.min(Math.max(own, hat && hat + 10), room) + 'px');
  }
}

function hideBubble() { clearTimeout(bubbleTimer); ui.bubble.classList.remove('show'); }
// Up in a big jump Lucky would go behind the bubble: while he is up there it steps aside (the voice goes on)
const AIR = ['binky', 'bigjump', 'moonjump', 'heli', 'zeroG', 'beamup', 'balloonfly', 'blastoff', 'land', 'parachute', 'levitate', 'backflip', 'starjump', 'heroflight', 'giant', 'outofhat'];
// Raised ears reach higher than his head: the bubble moves up for that second, as far as there is room
// (how much higher, in his widths)
const EARS = { startle: 0.5, 'zj-fly': 0.26, handstand: 0.23, cartwheel: 0.21, robot: 0.2, deflate: 0.2, roll: 0.19 };
new MutationObserver(() => {
  const is = (c) => ui.lucky.classList.contains(c), up = Object.keys(EARS).find(is);
  ui.bubble.classList.toggle('aloft', AIR.some(is));
  if (up && !ui.bubble.classList.contains('eared')) {
    const top = ui.bubble.getBoundingClientRect().top - ui.scene.getBoundingClientRect().top - 66;
    ui.bubble.style.setProperty('--ears', -Math.round(Math.min(ui.lucky.offsetWidth * EARS[up], Math.max(0, top))) + 'px');
  }
  ui.bubble.classList.toggle('eared', !!up);
})
  .observe(ui.lucky, { attributes: true, attributeFilter: ['class'] });

// A postponed line plays when nothing else is speaking; stale ones are dropped
function flushPending(now) {
  if (!pending || ask || now < busyUntil || chainQ.length || antics.busy() || mode !== 'main' || sheetOpen || modalOpen || !userActive()) return;
  const p = pending;
  pending = null;
  if (p.who === 'dog' && !dogHere) return; // he has gone
  if (now - p.at < 15000) sayAuto(p.pair, p.who);
}

function silence() {
  stopChain();
  stopJokeBook();
  stopSpeech();
  pending = null;
  busyUntil = 0;
  hideBubble();
}

// A scene: lines in turn, each starts when the previous one ends
function talk(lines, keep = false) {
  stopChain();
  chainQ = [...lines];
  chainKeep = keep;
  nextLine();
}

// A step is a line [who, ru, en, pause?] or a function (an action) that returns how long to wait, or -1 to stop.
// If a line can't be said (nobody is looking, a question is on screen), the rest of the scene is dropped.
// While a sheet or a window covers the scene the next line waits (up to 30 s), so a punchline isn't lost.
function nextLine() {
  try { nextStep(); } catch (e) { stopChain(); setTimeout(() => { throw e; }); } // a broken step must not leave Lucky silent
}
function nextStep() {
  if (chainQ.length && mode === 'main' && (sheetOpen || modalOpen)) {
    chainHeld ||= Date.now();
    if (Date.now() - chainHeld < 30e3) { chainTimer = setTimeout(nextLine, 400); return; }
    return stopChain();
  }
  chainHeld = 0;
  const line = chainQ.shift();
  if (!line || mode !== 'main' || !windowActive()) return stopChain();
  if (typeof line === 'function') {
    const ms = line();
    if (ms < 0) return stopChain();
    chainTimer = setTimeout(nextLine, ms || 0);
    return;
  }
  const [who, ru, en, pause] = line;
  if (who === 'dog' && !dogHere) return nextLine();
  const ms = say([ru, en], who, { chain: true });
  if (!ms) return stopChain();
  chainTimer = setTimeout(nextLine, pause ?? ms + 600);
}

const reactAt = {};
function react(kind, list, chance = 1) {
  const now = Date.now();
  if (now - (reactAt[kind] || 0) < 20000 || Math.random() > chance || now < busyUntil) return;
  reactAt[kind] = now;
  say(fresh(list));
}

// Tali's pranks: a scene plus a funny action
function prank(p) {
  const dogEl = ui.dog.querySelector('.dog-body');
  if (p.fx === 'steal' && dogEl) {
    const [x1, y1] = luckyPoint(0.5, 0.8);
    const s = document.createElement('span');
    s.className = 'fly';
    s.textContent = '🥕';
    ui.fx.appendChild(s);
    const d = dogEl.getBoundingClientRect(), sc = ui.scene.getBoundingClientRect();
    s.animate([{ transform: `translate(${x1}px, ${y1}px)` }, { transform: `translate(${d.left - sc.left + d.width / 2}px, ${d.top - sc.top + d.height * 0.55}px)` }], { duration: 700, fill: 'forwards' });
    setTimeout(() => s.remove(), 4200);
    hop(dogEl, 'hop');
  }
  if (p.fx === 'sneeze' && dogEl) { hop(dogEl, 'sneeze'); sfx.sneeze(); }
  if (p.fx === 'dance') setTimeout(() => { hop(ui.lucky, 'zoom'); if (dogEl) hop(dogEl, 'zoom'); sfx.happy(); }, 1500);
  talk(acted(p.lines));
}

// A chat with Tali acted out: before each line, the little action that goes with it (antics.js)
const acted = (lines) => lines.flatMap((l) => [() => { antics.chat(l[2]); return 0; }, l]);

function riddle(r) {
  talk([['lucky', ...r[0]], ['lucky', ...r[1]]].map((x, i) => (i === 1 ? ['lucky', '🤔 … ' + x[1], '🤔 … ' + x[2]] : x)));
}

// Hints come one after another (a new badge is no longer swept away by the food fact): each stays its time, at
// least 2.5 s, and never sits on top of a window (they wait until it closes)
const toastQ = [];
let toastOn = false;
function toast(html, ms = 3500) {
  if ((toastOn && toast.now === html) || toastQ.some(([h]) => h === html)) return;
  toastQ.push([html, ms]);
  if (toastQ.length > 4) toastQ.splice(0, toastQ.length - 4);
  if (!toastOn) nextToast();
}
function nextToast() {
  if (toastOn || modalOpen || !toastQ.length || ['together', 'game', 'mission', 'sleep'].includes(mode)) return; // in a game the notices wait
  const [html, ms] = toastQ.shift();
  toastOn = true;
  ui.toast.innerHTML = toast.now = html;
  ui.toast.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { ui.toast.classList.remove('show'); toast.t = setTimeout(() => { toastOn = false; nextToast(); }, 350); }, Math.max(2500, ms));
}
// Small news (a badge, a page in the book) waits for a quiet moment, and what has gathered comes as one notice
const newsQ = [];
function news(kind, e, name) { if (!newsQ.some((n) => n.name === name)) newsQ.push({ kind, e, name }); }
function tellNews() {
  if (!newsQ.length || toastOn || toastQ.length || ask || modalOpen || sheetOpen || mode !== 'main' || storyOn() || stories.running() || !windowActive() || !pace.notice()) return;
  const kind = newsQ[0].kind, list = newsQ.filter((n) => n.kind === kind);
  newsQ.splice(0, newsQ.length, ...newsQ.filter((n) => n.kind !== kind));
  sfx.sparkle();
  if (list.length === 1) toast(kind === 'badge' ? `<b>${list[0].e} ${tr('newBadge')}</b><br>${L(list[0].name)}` : `<b>📖 ${tr('bookNew')}</b>${bi(list[0].name)}`, 4200);
  else toast(`<b>${kind === 'badge' ? '🏅' : '📖'} ${tr(kind === 'badge' ? 'newBadges' : 'bookNews', { n: list.length })}</b><br>${kind === 'badge' ? list.slice(0, 8).map((n) => n.e).join(' ') : list.slice(0, 3).map((n) => L(n.name)).join(' · ')}`, 4200);
}
// a window takes the screen: the hint goes, the queued ones follow when it closes
function hideToast() { clearTimeout(toast.t); ui.toast.classList.remove('show'); toastOn = false; }

// ---------- effects ----------

function sceneXY(e) {
  const r = ui.scene.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
}

function floatFx(x, y, txt, cls = 'heart') {
  const s = document.createElement('span');
  s.className = 'float ' + cls;
  s.textContent = txt;
  s.style.left = x + 'px';
  s.style.top = y + 'px';
  s.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px');
  ui.fx.appendChild(s);
  setTimeout(() => s.remove(), 1400);
}

function heartsBurst(x, y, n = 3) {
  for (let i = 0; i < n; i++) setTimeout(() => floatFx(x + (Math.random() * 40 - 20), y, pick(['💗', '💖', '💕'])), i * 90);
}

function luckyPoint(fx = 0.5, fy = 0.5) {
  const s = ui.scene.getBoundingClientRect(), l = ui.lucky.getBoundingClientRect();
  return [l.left - s.left + l.width * fx, l.top - s.top + l.height * fy];
}

// One-off effect: the class is removed when the element's own animation ends
// (otherwise nested infinite animations, like the helicopter ears, would run forever).
function hop(elm, cls = 'hop', maxMs = 4000) {
  elm.classList.remove(cls);
  const before = new Set(getComputedStyle(elm).animationName.split(', '));
  void elm.getBoundingClientRect(); // restart the animation (works for SVG too)
  elm.classList.add(cls);
  // the animations this class itself starts on the element: only their end takes the class off (a tap's bounce on the
  // same thing ending first must not cut short a class that animates its parts; those go by the timer)
  const mine = getComputedStyle(elm).animationName.split(', ').filter((n) => n !== 'none' && !before.has(n));
  const timers = (elm._fx ||= {});
  clearTimeout(timers[cls]);
  const off = () => { clearTimeout(timers[cls]); elm.classList.remove(cls); elm.removeEventListener('animationend', onEnd); };
  const onEnd = (e) => { if (e.target === elm && mine.includes(e.animationName)) off(); };
  elm.addEventListener('animationend', onEnd);
  timers[cls] = setTimeout(off, maxMs); // safety net in case the animation never ran
}

// What moves by itself: his breath, ears and eyes, the camera, the air (life.js). It rests while the scene is covered.
const life = createLife({ ui, awake: () => mode !== 'game' && mode !== 'sleep' });

// Scene antics: the worlds' details, decorations, Tali and Lucky's props (antics.js)
const antics = createAntics({
  ui, life,
  // while one of the day's stories is on, the world's things wait (a tap on a flower would end it)
  ok: () => mode === 'main' && !sheetOpen && !modalOpen && !stories.running(),
  free: () => mode === 'main' && !sheetOpen && !modalOpen && !ask && !stories.running(),
  talking: () => storyOn(),
  world: () => S.bg,
  place: () => sceneKey(),
  day: () => st.today(S),
  say: (list, who = 'lucky') => say(fresh(list), who),
  hop, setTemp, floatFx, fxAt, luckyPoint, sceneXY,
  hearts: heartsBurst,
  reward: () => { st.boost(S, 'fun', 2); award(addH(1, 'world', 10)); renderStats(); },
  boost: (k, n) => { st.boost(S, k, n); renderStats(); },
  stat,
  idiom: (when, chance) => maybeIdiom(when, chance),
  event: () => EV,
  active: () => userActive(),
  toast: (html) => toast(html, 2500),
  // best scores (keepy-uppy): true when it's a new record
  record: (key, n) => { const k = 'best_' + key; if (n <= (S.stats[k] || 0)) return false; S.stats[k] = n; st.save(S); return true; },
});

// Lucky's tricks (tricks.js): the many ways he answers a touch, and the rare big tricks
let tempWear = null; // an outfit he tries on for a moment in a trick
const wornNow = () => (tempWear ? { ...S.wear, ...tempWear } : S.wear);
// Nothing else is on the screen: no line playing, no question, sheet, window, hint or scene (a rare trick can start)
function quietNow() {
  return mode === 'main' && !sheetOpen && !modalOpen && !ask && windowActive() && !chainQ.length && Date.now() >= busyUntil
    && !antics.busy() && !ui.toast.classList.contains('show');
}
const tricks = createTricks({
  kit: antics.kit, ui, setTemp, hop, fxAt, floatFx, luckyPoint,
  hearts: heartsBurst,
  quiet: quietNow,
  free: () => mode === 'main' && !sheetOpen && !modalOpen && !ask,
  clearBubble: () => { if (Date.now() >= busyUntil) hideBubble(); },
  luckyArt: (face) => luckyPic({ face, wear: wornNow() }),
  outfits: () => WEAR.filter((w) => ownsWear(w) && S.wear[w.slot] !== w.id),
  dressUp: (id) => { tempWear = id ? { [WEAR_BY_ID[id].slot]: id } : null; renderLucky(true); },
  wearing: (id) => Object.values(wornNow()).includes(id),
  dogEl: () => (dogHere ? ui.dog.querySelector('.dog-body') : null),
  helicopter: () => helicopter(),
  sneeze: () => sneeze(),
  thump: () => thump(),
  chase: () => { hop(ui.lucky, 'chase'); setTemp('laugh', 2200); },
  say: (list) => say(fresh(list)),
});

// Tali while he visits: where he runs and what he does by himself (tali.js)
let dogWears = ''; // his sunglasses, while he shows off
const tali = createTali({
  ui, kit: antics.kit, life, hop, fxAt, hearts: heartsBurst,
  here: () => dogHere, active: () => userActive(), wide: () => isWide,
  free: () => mode === 'main' && !sheetOpen && !modalOpen && !ask && !chainQ.length && !leavingAt && !antics.busy() && Date.now() >= busyUntil && !document.hidden,
  may: (rank) => pace.may(rank),
  svg: (face) => art.dog({ face, wear: dogWears }),
});

// Lucky's mind: his wishes, his memory, the ball, the book about him (mind.js)
const mind = createMind({
  S: () => S, hash: st.hash, dayKey: st.dayKey, today: () => st.today(S).date,
  ui, kit: antics.kit, life, hop, fxAt,
  hearts: heartsBurst,
  light: () => placeLight(), winter: () => placeWinter(), air: () => shownAir, outside: () => !INDOORS.has(sceneKey()),
  bedIn: () => st.minutesToBed(Date.now(), S.settings),
  dogHere: () => dogHere, dogEl: () => (dogHere ? ui.dog.querySelector('.dog-body') : null),
  free: () => mode === 'main' && !sheetOpen && !modalOpen && !ask && !storyOn(),
  quiet: () => quietNow() && !careRow && !document.hidden && Date.now() - lastInput > 4500 && !life.away(),
  active: () => userActive(),
  reward: () => { st.boost(S, 'fun', 2); award(addH(1, 'world', 10)); renderStats(); },
  boost: (k, n) => { st.boost(S, k, n); renderStats(); },
  ask: (sign) => askSign(sign),
  bed: () => nest.small(),
  wish: () => { const w = wishOf(); return S.onboarded && !st.today(S).wishDone ? { riddle: w.kind === 'food', pic: w.kind === 'food' ? icon('feed', '🥣') : icon(w.kind, '✨'), go: () => { openCare(); say(fresh(wishHintLine())); } } : null; },
  tali: () => (dogHere ? tali : null),
  food: () => { openCare(); showFoodRow(); },
  brush: () => { openCare(); startBrush(); },
  nest: () => { openCare(); startNest(); },
  icon: (id, e) => icon(id, e),
  may: (rank, o) => pace.may(rank, o),
  news: (p) => { news('book', p.e, p.name); renderTop(); st.save(S); },
});

// Hand to paw: the run of fives and their own handshake (touch.js)
let shakeFrom = null;
const touch = createTouch({
  S: () => S, T0: () => st.today(S), ui, kit: antics.kit, hop, fxAt, hearts: heartsBurst, point: luckyPoint, xy: sceneXY, L, tr,
  kitFace: (f, ms) => setTemp(f, ms), save: () => st.save(S),
  say: (list) => (list ? say(fresh(list), 'lucky', { urgent: true }) : 0),
  open: () => { if (mode === 'shake') return; shakeFrom = careRow; leaveMain('shake'); life.home(); },
  close: () => { if (mode === 'shake') mode = 'main'; if (shakeFrom) showTrainRow(); else buildActions(); },
  back: () => { if (shakeFrom === null && careRow === 'shake') shakeFrom = 'train'; showTrainRow(); },
  row: (html, fn) => {
    careRow = 'shake';
    clearTimeout(careIdle);
    if (mode === 'main') careIdles();
    ui.actions.classList.add('care-row'); ui.actions.classList.toggle('train-row', html.includes('clicker'));
    ui.actions.innerHTML = `<button class="act back" data-id="back"><span class="a-ico">◀</span><span class="a-name">${tr('back')}</span></button>${html}`;
    ui.actions.querySelectorAll('.act').forEach((b) => { b.onclick = () => { sfx.tap(); fn(b.dataset.id, b); }; });
  },
  steps: (pics, on) => careSteps(pics, on),
  free: () => mode === 'main' && !sheetOpen && !modalOpen && !ask && !careRow && !storyOn(),
  quiet: () => quietNow() && !document.hidden && Date.now() - lastInput > 4500 && userActive() && !life.away(),
  may: (o) => pace.may(2, o), playedMs: () => S.session.activeMs,
  tricks: () => learnedTricks().map((t) => ({ ...t, e: TRICK_PIC[t.id] })),
  rewardFives: (n) => { st.boost(S, 'fun', Math.min(8, 2 + n)); if (n >= 4) award(addH(1, 'pet', 8)); renderStats(); },
  rewardShake: (today) => { st.boost(S, 'fun', 6); stat('shakes'); if (today) award(addH(2, 'pet', 8)); renderStats(); st.save(S); },
  thing: (html, label, fn, ms) => offerThing(html, label, fn, ms),
});
// something he offers beside his head: a tap is a yes
function offerThing(html, label, fn, ms) {
  const a = antics.kit.begin('offer'), b = document.createElement('button'), [x, y] = luckyPoint(1.08, 0.12);
  b.className = 'mind-thing offer'; b.innerHTML = html; b.setAttribute('aria-label', label); b.style.left = Math.min(x, ui.scene.clientWidth - 44) + 'px'; b.style.top = y + 'px';
  b.onclick = (e) => { e.stopPropagation(); sfx.tap(); antics.end(); fn(); };
  ui.scene.appendChild(b); antics.kit.onEnd(a, () => b.remove()); antics.kit.at(a, ms, antics.end);
}

// Lucky's comics: she writes the last word (comics.js)
const comics = createComics({
  S: () => S, T0: () => st.today(S), L, tr, overlay: ui.overlay,
  speak: (text, lang, who) => (text ? speak(speechText(text.replaceAll('{name}', tr('kidDefault'))), lang, who) : silence()),
  enter: () => { if (mode === 'comic') return; leaveMain('comic'); silence(); cover(true); },
  leave: closeGame, sheet: openSheet, closeSheet,
  stat, award: () => award(addH(2, 'quiz', 6)), save: () => st.save(S), changed: () => { renderTop(); },
  wear: () => S.wear, toast,
});

// What happens to him in a day: a burr, wet paws, a lost toy, a storm… (stories.js)
const stories = createStories({
  S: () => S, T0: () => st.today(S), ui, kit: antics.kit, life, hop, fxAt, hearts: heartsBurst, point: luckyPoint, xy: sceneXY, L,
  free: () => mode === 'main' && !sheetOpen && !modalOpen && !ask && !careRow && !storyOn(),
  quiet: () => quietNow() && !document.hidden && Date.now() - lastInput > 3500,
  active: () => userActive(), playedMs: () => S.session.activeMs,
  wide: () => isWide, outside: () => !INDOORS.has(sceneKey()), light: () => placeLight(), winter: () => placeWinter(), air: () => shownAir, place: () => sceneKey(),
  dogHere: () => dogHere, icon: (id, e) => icon(id, e), face: (f) => luckyPic({ face: f, wear: S.wear }),
  say: (list) => say(fresh(list), 'lucky', { urgent: true }),
  boost: (k, n) => { st.boost(S, k, n); renderStats(); },
  row: (html, fn) => {
    careRow = 'story';
    clearTimeout(careIdle); // the row stays till the story is over
    ui.actions.classList.add('care-row');
    ui.actions.innerHTML = `<button class="act back" data-id="back"><span class="a-ico">◀</span><span class="a-name">${tr('back')}</span></button>${html}`;
    ui.actions.querySelectorAll('.act').forEach((b) => { b.onclick = () => { sfx.tap(); if (b.dataset.id === 'back') { antics.end(); say(fresh(LUCKY.careLater)); } else fn(b.dataset.id, b); }; });
  },
  bar: () => { if (careRow === 'story') buildActions(); },
  may: (o) => pace.may(3, o),
  found: (e) => { S.finds = [...(S.finds || []), e].slice(-40); }, // what they dug up stays in the book
  done: (id, first) => {
    (S.moments ||= {})[id] ||= st.today(S).date;
    st.boost(S, 'fun', 8);
    award(addH(2, 'world', 10));
    stat('stories');
    careDone('story');
    renderStats();
    if (first) { mind.news(); news('book', STORIES[id].e, STORIES[id].name); }
    st.save(S);
  },
});

function confetti() {
  const colors = EV && EV.stage >= 3 ? EV.confetti : ['#FF5FA2', '#FFD23F', '#8B6CFF', '#4CD37B', '#6FD3FF', '#FF9F43'];
  for (let i = 0; i < 46; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = pick(colors);
    c.style.animationDelay = Math.random() * 0.5 + 's';
    c.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 3200);
  }
}

function setTemp(face, ms) {
  tempFace = face;
  tempFaceUntil = Date.now() + ms;
  renderLucky();
}

// ---------- modals ----------

const modalQ = [];
let modalOpen = false;

// A window never covers a game or a mission: it waits and opens when that is over (closeGame)
function showModal(m) {
  modalQ.push(m);
  if (!modalOpen && mode !== 'game' && mode !== 'mission') nextModal();
}

function nextModal() {
  const m = modalQ.shift();
  if (!m) {
    modalOpen = false;
    ui.modal.className = 'modal';
    nextToast(); // hints that waited for the window
    if (newThing) setTimeout(showNewThing, 700);
    return;
  }
  if (!modalOpen) setTimeout(() => { if (modalOpen) antics.end(); }); // Lucky's scene stops under the window (not mid-step)
  if (!modalOpen && toastOn) { const html = ui.toast.innerHTML; hideToast(); toastQ.unshift([html, 3000]); } // shown again after it
  modalOpen = true; modalAt = Date.now();
  if (m.custom) { ui.modal.className = 'modal show ' + (m.cls ?? 'reveal-host'); m.custom(ui.modal, nextModal); return; }
  const btns = m.buttons || [{ label: tr('hooray') }];
  ui.modal.className = 'modal show';
  ui.modal.innerHTML = `<div class="modal-card">
    ${m.art ? `<div class="m-art">${m.art}</div>` : ''}
    <h2>${m.title}</h2>${m.text ? `<p>${m.text}</p>` : ''}
    <div class="m-btns">${btns.map((b, i) => `<button class="btn ${i === 0 && !m.plain ? 'pink' : ''}" data-i="${i}">${b.label}</button>`).join('')}</div></div>`;
  ui.modal.querySelectorAll('button').forEach((b) => {
    b.onclick = () => { sfx.tap(); const fn = btns[b.dataset.i].onClick; nextModal(); fn?.(); };
  });
}

function award(res) {
  if (!res) return;
  for (const lvl of res.ups) {
    (S.levelsDue ||= []).push(lvl); // its present waits for her even if the game is closed before the window opens
    levelsFresh.add(lvl);
  }
  if (res.ups.length) st.save(S);
  renderTop();
}
const levelsQueued = new Set(); // their windows are on the way
const levelsFresh = new Set(); // reached a moment ago: the window opens as soon as nothing else is on
let levelWait = 0;
function openLevels() {
  if (!levelsFresh.size || mode !== 'main' || modalOpen) return;
  if (!plain()) { if (++levelWait > 25) { levelsFresh.clear(); levelWait = 0; } return; } // then it waits in the present on the grass
  const list = [...levelsFresh];
  levelsFresh.clear(); levelWait = 0;
  for (const l of list) { showLevel(l); if (l === FINALE_LEVEL && !turbo()) finale(); }
}
// Nothing is going on, and she isn't touching anything: only then may a window open by itself
const fingers = new Set();
window.addEventListener('pointerdown', (e) => { if (e.isPrimary) fingers.clear(); fingers.add(e.pointerId); }, true);
for (const k of ['pointerup', 'pointercancel']) window.addEventListener(k, (e) => fingers.delete(e.pointerId), true);
const plain = () => mode === 'main' && !sheetOpen && !modalOpen && !ask && !chainQ.length && Date.now() >= busyUntil && !antics.busy() && !fingers.size && Date.now() - lastInput > 700;
function showLevel(lvl) {
  if (levelsQueued.has(lvl)) return;
  levelsQueued.add(lvl);
  showModal({ custom: (host, done) => { levelsQueued.delete(lvl); S.levelsDue = (S.levelsDue || []).filter((x) => x !== lvl); revealLevel(host, lvl, done); } });
}

// Level 60, the end of the road the worlds make: the Grand Master's robe (the level's present) and a window of its own,
// once (more levels still come, with stickers and hearts)
const FINALE_LEVEL = 60;
function finale() {
  if (S.finaleDone || finale.queued) return;
  finale.queued = true;
  showModal({ art: luckyPic({ face: 'stars', wear: { ...S.wear, body: 'grandMaster' } }), title: tr('finaleTitle'), text: tr('finaleText', { n: S.days.length }),
    buttons: [{ label: tr('hooray'), onClick: () => { S.finaleDone = true; st.save(S); confetti(); sfx.fanfare(); setTimeout(() => sayAuto(fresh(LUCKY.finale)), 400); } }] });
}

// What a level brings: an outfit, a place or a decoration; otherwise a sticker or bonus
function levelRewards(lvl) {
  const out = [
    ...WEAR.filter((x) => x.level === lvl).map((x) => ({ kind: 'outfit', ...x })),
    ...PLACES.filter((x) => x.level === lvl).map((x) => ({ kind: 'place', ...x })),
    ...DECOR.filter((x) => x.level === lvl).map((x) => ({ kind: 'decor', ...x })),
  ];
  if (!out.length) {
    const s = giveSticker();
    out.push(s ? { kind: 'sticker', id: s, name: P('rvSticker') } : { kind: 'hearts', id: '💖', name: P('rvHearts') });
  }
  return out;
}

function nextRewardHint(lvl) {
  const next = [...WEAR.filter((x) => x.level), ...PLACES, ...DECOR].filter((x) => x.level > lvl).sort((a, b) => a.level - b.level)[0];
  return next ? tr('rvNext', { x: `${L(next.name)} (${tr('lv')} ${next.level})` }) : '';
}

function rewardArt(r) {
  if (r.kind === 'outfit') return luckyArt({ face: 'happy', wear: { ...S.wear, [r.slot]: r.id } });
  if (r.kind === 'place') return `<div class="rv-place">${thumb(r.id, lightNow())}</div>`;
  if (r.kind === 'decor') return `<div class="rv-decor">${art.decor(r.id)}</div>`;
  return `<div class="big-emoji">${r.id}</div>`;
}

const REWARD_LABEL = { outfit: 'rvOutfit', place: 'rvPlace', decor: 'rvDecor', sticker: 'rvSticker', hearts: 'rvHearts' };

// The level-up present reveal
function revealLevel(host, lvl, done) {
  revealGift(host, { title: tr('levelUp', { n: lvl }), rewards: levelRewards(lvl), next: nextRewardHint(lvl), line: LUCKY.levelUp }, done);
}

function wearIt(w) {
  S.wear = { ...S.wear, [w.slot]: w.id };
  stat('wearChanges');
  renderLucky(true);
}

// A new decoration stands somewhere in the wide world: when the windows are closed the camera turns to it and comes back
let newThing = null;
function showNewThing() {
  if (!newThing || mode !== 'main' || modalOpen || sheetOpen) return;
  const i = layout().findIndex((it) => it.k === 'decor' && it.id === newThing), el = i >= 0 && thingAt(i);
  newThing = null;
  if (!el) return; // she went to another place meanwhile
  lookThere(layout()[i].x, 3.6);
  setTimeout(() => { if (!el.isConnected) return; hop(el, 'wiggle'); sfx.sparkle(); const r = el.getBoundingClientRect(), s = ui.scene.getBoundingClientRect(); fxAt(r.left - s.left + r.width / 2, r.top - s.top + r.height / 3, ['✨', '⭐'], 6); }, 900);
}
// Present reveal: level-up, daily surprise, album prize, Tali's gift
function revealGift(host, { title, rewards, next = '', line = LUCKY.levelUp }, done) {
  const main = rewards[0], decor = rewards.find((r) => r.kind === 'decor');
  rewards.filter((r) => r.kind === 'decor').forEach((r) => placeNewDecor(r.id));
  if (decor) { renderDecor(); newThing = decor.id; }
  if (main.kind === 'hearts') setTimeout(() => award(addH(5, 'giftBonus', 15)), 0);
  hideToast();
  st.save(S);
  sfx.levelup();
  host.innerHTML = `<div class="reveal">
    <div class="rays"></div><div class="rv-glow"></div>
    <div class="rv-content">
      <div class="rv-level">${title}</div>
      <button class="rv-gift" aria-label="gift"><span>${EV && EV.stage >= 3 ? EV.gift[0] : '🎁'}</span></button>
      <p class="rv-tap">${tr('rvTap')}</p>
    </div>
  </div>`;
  const content = host.querySelector('.rv-content');
  const gift = host.querySelector('.rv-gift');
  gift.onclick = () => {
    gift.onclick = null;
    gift.classList.add('open');
    sfx.sparkle();
    confetti();
    setTimeout(() => {
      const extra = rewards.slice(1).map((r) => `+ ${L(r.name)}`).join('<br>'), world = main.kind !== 'place' && rewards.find((r) => r.kind === 'place');
      const primary = main.kind === 'outfit' ? tr('rvWear') : main.kind === 'place' ? tr('rvGo') : tr('hooray');
      content.innerHTML = `
        <div class="rv-level small">${title}</div>
        ${main.kind === 'sticker' || main.kind === 'hearts' ? '' : `<div class="rv-kind ${main.rarity || ''}">${main.rarity === 'gold' ? '✨ ' + tr('rvGold') : main.rarity === 'rare' ? '💎 ' + tr('rvRare') : tr(REWARD_LABEL[main.kind])}</div>`}
        <div class="rv-art">${rewardArt(main)}<i class="spark s1">✨</i><i class="spark s2">⭐</i><i class="spark s3">✨</i></div>
        <h2>${L(main.name)}</h2>
        ${extra ? `<p class="rv-extra">${extra}</p>` : ''}
        <p class="rv-next">${next}</p>
        <div class="m-btns"><button class="btn pink big rv-ok">${primary}</button>
        ${world ? `<button class="btn rv-world">${L(world.name)}: ${tr('rvGo')}</button>` : ''}
        ${main.kind === 'outfit' || main.kind === 'place' ? `<button class="btn rv-later">${tr('rvLater')}</button>` : ''}</div>`;
      sfx.happy();
      const finish = (worn) => { sfx.tap(); done(); setTimeout(() => sayAuto(fresh(worn && LUCKY.wearSay[main.id] ? LUCKY.wearSay[main.id] : line)), 300); collectionCheck(); };
      content.querySelector('.rv-ok').onclick = () => {
        if (main.kind === 'outfit') wearIt(main);
        if (main.kind === 'place') goPlace(main.id);
        st.save(S);
        finish(main.kind === 'outfit');
      };
      content.querySelector('.rv-world')?.addEventListener('click', () => { if (main.kind === 'outfit') wearIt(main); goPlace(world.id); st.save(S); finish(false); });
      content.querySelector('.rv-later')?.addEventListener('click', () => finish(false));
    }, 450);
  };
}

// Scene layout: each place has its own item list. Coordinates are in % of the background picture (see artBox),
// not of the visible scene, so an item stays on the same spot of grass or sky when the scene gets shorter
// (in Decorate the tray is taller than the action buttons).
const DECOR_W = { rainbow: 72, lantern: 12, hutch: 31, bowl: 18, ball: 13, tent: 30, snowman: 15, igloo: 30, rocket: 15, castle: 34, pond: 32, trampoline: 28, chest: 19, dinoEgg: 13, swing: 24, balloon: 18, mushroom: 24, telescope: 15 };
const DECOR_POS = { rainbow: [50, 35], lantern: [88, 33], hutch: [17, 70], bowl: [86, 92], ball: [10, 93],
  tent: [82, 68], snowman: [88, 76], igloo: [18, 71], rocket: [86, 62], castle: [20, 65], pond: [74, 92], trampoline: [78, 84], chest: [13, 86], dinoEgg: [89, 80],
  swing: [16, 72], balloon: [88, 58], mushroom: [84, 72], telescope: [12, 80] };
// A rendered world is twice as wide as the screen: there the decorations stand round Lucky, not on top of each other.
// By the middle stay his house, the bowl, the ball and what hangs in the sky; the rest is to the left and the right.
const WIDE_POS = { rainbow: [50, 30], lantern: [101, 31], hutch: [9, 69], bowl: [89, 91], ball: [4, 93],
  castle: [-25, 63], igloo: [-12, 74], snowman: [-34, 79], tent: [-22, 87], dinoEgg: [-36, 92], telescope: [-37, 88],
  rocket: [108, 61], chest: [105, 85], pond: [121, 91], swing: [125, 69], mushroom: [130, 62], trampoline: [128, 80], balloon: [117, 42] };
const REACH = [-37, 137]; // how far the camera can be turned: a thing further off would be lost
// where the middle of the sky is taken by the world's own sight (the castle's towers, the planet with its rings)
const SIDE_POS = { castle: { rainbow: [-20, 30] }, space: { rainbow: [124, 26] } };
const widePos = (id, key) => SIDE_POS[key]?.[id] || WIDE_POS[id];
const homePos = (id, key = sceneKey()) => (isWide ? widePos(id, key) : DECOR_POS[id]);
let isWide = false; // the world on the screen is a wide one
// Worlds that became wide: what still stands where the game had put it moves to its new place; what she has moved, turned
// or sized herself stays exactly there.
function spreadOut(key) {
  S.wide ||= {};
  if (S.wide[key]) return;
  S.wide[key] = 1;
  for (const it of S.layout?.[key] || []) {
    const p = it.k === 'decor' && DECOR_POS[it.id];
    if (p && Math.abs(it.x - p[0]) < 1 && Math.abs(it.y - p[1]) < 1.5 && it.s === 1 && !it.f) { [it.x, it.y] = widePos(it.id, key); it.h = 1; }
  }
}
// Once per place: a pile the first versions left (they stood the big things on top of each other, a little higher than
// later) goes apart like the rest, and what stands further than the camera can turn comes back into sight.
function tidy(key) {
  S.tidy ||= {};
  if (S.tidy[key]) return;
  S.tidy[key] = 1;
  const items = S.layout?.[key] || [], old = items.filter((it) => { const p = it.k === 'decor' && DECOR_POS[it.id]; return p && Math.abs(it.x - p[0]) < 2 && Math.abs(it.y - p[1]) < 8 && it.s === 1 && !it.f; });
  for (const it of old.filter((a) => old.some((b) => b !== a && Math.abs(a.x - b.x) < 13 && Math.abs(a.y - b.y) < 16))) { [it.x, it.y] = widePos(it.id, key); it.h = 1; }
  for (const it of items) it.x = Math.max(REACH[0], Math.min(REACH[1], it.x));
}

// The background is a 400×700 picture drawn bottom-aligned and scaled to cover the scene (xMidYMax slice).
// The decoration layers get exactly the same box.
const ART_W = 400, ART_H = 700;
function artBox(w, h) {
  const k = Math.max(w / ART_W, h / ART_H), bw = ART_W * k, bh = ART_H * k;
  return { left: (w - bw) / 2, top: h - bh, width: bw, height: bh };
}
function fitLayer(el, w, h) {
  const b = artBox(w, h);
  Object.assign(el.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });
}
const sceneSize = () => ({ width: ui.scene.clientWidth, height: ui.scene.clientHeight }); // layout size, not the scaled one
function fitDecor() {
  const r = sceneSize();
  if (r.width && r.height) [ui.bg, ui.near, ui.decor, ui.decorFront, ui.hunt].forEach((l) => fitLayer(l, r.width, r.height));
}
// % of the visible scene → % of the picture (for defaults placed in the middle of what's on screen)
function sceneToArt(xp, yp) {
  const r = sceneSize(), b = artBox(r.width, r.height);
  return [((xp / 100) * r.width - b.left) / b.width * 100, ((yp / 100) * r.height - b.top) / b.height * 100];
}
// the top of the picture that is actually visible, in %
const artVisibleTop = () => { const r = sceneSize(), b = artBox(r.width, r.height); return (-b.top / b.height) * 100; };
// Saves from before 1.6.1 kept % of the visible scene: convert them once, with this phone's usual scene size
function migrateLayout() {
  if (S.layoutV >= 2 || mode !== 'main') return;
  const r = sceneSize();
  if (!r.width || !r.height) return;
  for (const list of Object.values(S.layout || {})) {
    for (const it of list || []) { const [x, y] = sceneToArt(it.x, it.y); it.x = +x.toFixed(1); it.y = +y.toFixed(1); }
  }
  S.layoutV = 2;
  st.save(S);
  renderDecor();
}
new ResizeObserver(() => fitDecor()).observe(ui.scene);
const EMOJI_W = 13;
const MAX_ITEMS = 50;
let editSel = -1;

function layout() {
  S.layout ||= {};
  const key = sceneKey();
  if (!S.layout[key]) {
    // the worlds after level 30 and the second places start bare: a dozen decorations would hide their own things
    S.layout[key] = ZONE_IDS.has(S.bg) || key !== S.bg ? [] : DECOR.filter((d) => S.level >= d.level && !S.decorOff.includes(d.id))
      .map((d) => ({ k: 'decor', id: d.id, x: homePos(d.id)[0], y: homePos(d.id)[1], s: 1, f: 0, h: 1 })); // h: put here by the game, may still go aside
  }
  return S.layout[key];
}

// A new decoration is placed in the current world right away
function placeNewDecor(id) {
  if (!S.layout[S.bg]) { const k = S.loc?.[S.bg]; if (k) delete S.loc[S.bg]; layout(); if (k) S.loc[S.bg] = k; } // the first place's layout made as usual
  const items = S.layout[S.bg];
  if (!items.some((it) => it.id === id)) items.push({ k: 'decor', id, x: homePos(id, S.bg)[0], y: homePos(id, S.bg)[1], s: 1, f: 0, h: 1 });
}

// Items below this line (in % of the picture) are closer to the viewer, in front of Lucky
const FRONT_Y = 85;

// A holiday sticker is on the scene only while its holiday is on (it comes back next year)
const shownNow = (it) => !(it.k === 'emoji' && HOLIDAY_ONLY.has(it.id) && !(EV && EV.stage >= 2 ? EV.stickers : []).includes(it.id));

function renderDecor() {
  fitDecor();
  const items = layout();
  const html = (front) => items.map((it, i) => {
    if ((it.y >= FRONT_Y) !== front) return '';
    if (!shownNow(it)) return '';
    const w = it.k === 'decor' ? DECOR_W[it.id] : EMOJI_W;
    return `<div class="pl ${it.k === 'decor' ? 'pl-decor dec-' + it.id : 'pl-emoji'} ${SUPER.has(it.id) ? 'super' : ''} ${editSel === i ? 'sel' : ''}" data-i="${i}"
      style="left:${it.x}%;top:${it.y}%;--w:${w};--s:${it.s};--f:${it.f ? -1 : 1}"><div class="pl-in">${it.k === 'decor' ? art.decor(it.id) : `<span>${it.id}</span>`}</div></div>`;
  }).join('');
  ui.decor.innerHTML = html(false);
  ui.decorFront.innerHTML = html(true);
  ui.editTools.hidden = !(mode === 'edit' && editSel >= 0);
  if (mode !== 'edit') settle(items);
  makeRoom(ui.bg, ui.decor, ui.decorFront);
}

// How the things on the ground share it, in the picture's units: what is taken already (her things, Lucky, and the world's
// own things she can tap: a monkey, a scarecrow, a lantern, not a meadow's flowers and not a whole castle), and how far
// aside a thing must go to be seen, and tapped, on its own.
function ground(bg, box, els) {
  const k = ART_W / box.width, rect = (el) => { const r = el.getBoundingClientRect(); return [(r.left - box.left) * k, (r.top - box.top) * k, r.width * k, r.height * k]; };
  const covers = ([ax, ay, aw, ah], [x, y, w, h]) => (Math.max(0, Math.min(ax + aw, x + w) - Math.max(ax, x)) * Math.max(0, Math.min(ay + ah, y + h) - Math.max(ay, y))) / Math.min(aw * ah, w * h);
  const taken = els.map(rect).map(([x, y, w, h]) => [x + w * 0.06, y + h * 0.06, w * 0.88, h * 0.88]);
  taken.push([110, 430, 180, 215]); // Lucky
  const bed = ui.cam.querySelector('.own-bed'); if (bed) { const [x, y, w, h] = rect(bed); taken.push([x + w * 0.08, y + h * 0.1, w * 0.84, h * 0.8]); }
  for (const el of bg.querySelectorAll('svg:not(.ev-layer) [data-tap]')) {
    const [x, y, w, h] = rect(el);
    if (w > 38 && w < 230 && h > 38 && h < 260 && y + h > 430 && y < 640) taken.push([x + w * 0.12, y + h * 0.1, w * 0.76, h * 0.86]);
  }
  // from: how far aside it stands already; there it stays while no more than `ok` of it is covered
  const aside = (r, from = 0, ok = 0.1) => {
    const worst = (dx) => Math.max(...taken.map((t) => covers([r[0] + dx, r[1], r[2], r[3]], t)));
    let best = from, least = worst(from);
    if (least > ok) for (let d = 12; d < 420 && least > 0.1; d += 12) for (const dx of r[0] + from + r[2] / 2 < 200 ? [from - d, from + d] : [from + d, from - d]) {
      if (r[0] + dx < -175 || r[0] + r[2] + dx > 575) continue;
      const c = worst(dx);
      if (c < least - 0.05) { least = c; best = dx; }
    }
    taken.push([r[0] + best, r[1], r[2], r[3]]);
    return best;
  };
  return { rect, aside };
}

// What the game itself has put on the ground goes aside once, if it hides something of this world, and stays there. Where
// she has put a thing, it stands.
function settle(items) {
  const box = ui.decor.getBoundingClientRect(), all = [...ui.decor.querySelectorAll('.pl'), ...ui.decorFront.querySelectorAll('.pl')];
  if (!isWide || !box.width || !items.some((it) => it.h)) return;
  const mine = (el) => items[el.dataset.i].h && !['rainbow', 'lantern', 'balloon'].includes(items[el.dataset.i].id);
  const g = ground(ui.bg, box, all.filter((el) => !mine(el) && !['rainbow', 'lantern', 'balloon'].includes(items[el.dataset.i].id)));
  for (const { el, r } of all.filter(mine).map((el) => ({ el, r: g.rect(el) })).sort((a, b) => b.r[2] * b.r[3] - a.r[2] * a.r[3])) {
    const it = items[el.dataset.i], dx = g.aside(r);
    if (dx) { it.x = +(it.x + (dx / ART_W) * 100).toFixed(1); el.style.left = it.x + '%'; }
  }
  for (const it of items) delete it.h;
}

// A holiday thing that would stand behind or in front of one of hers goes aside to the nearest free ground of the wide
// world. It stays there (S.aside) while the holiday lasts: when she moves one thing the others don't jump about, only
// what her thing covers now goes on. While she decorates nothing moves by itself.
function makeRoom(bg, ...decor) {
  const layer = bg.querySelector('.ev-layer'), box = decor[0]?.getBoundingClientRect();
  if (!layer || !isWide || !box.width) return;
  const { rect, aside } = ground(bg, box, decor.flatMap((d) => [...d.querySelectorAll('.pl')]));
  const own = `${EV?.id}:${sceneKey()}`, kept = (S.aside ||= {})[own] || {}, count = {};
  for (const k of Object.keys(S.aside)) if (!k.startsWith(EV?.id + ':')) delete S.aside[k]; // the last holiday's
  const things = [...layer.children].filter((el) => el.matches('g') && el.querySelectorAll('[data-tap]').length === 1).map((el) => {
    if (el.dataset.at !== undefined) el.setAttribute('transform', el.dataset.at); else el.dataset.at = el.getAttribute('transform') || '';
    const tap = (el.matches('[data-tap]') ? el : el.querySelector('[data-tap]')).dataset.tap;
    return { el, r: rect(el), id: tap + (count[tap] = (count[tap] || 0) + 1) };
  }).filter(({ r }) => r[1] + r[3] > 440 && r[2] < 130); // what stands on the ground
  for (const { el, r, id } of things.sort((a, b) => b.r[2] * b.r[3] - a.r[2] * a.r[3])) {
    const dx = mode === 'edit' ? kept[id] || 0 : id in kept ? aside(r, kept[id], 0.4) : aside(r);
    if (mode !== 'edit') kept[id] = dx;
    if (dx) el.setAttribute('transform', `translate(${dx} 0) ${el.dataset.at}`);
  }
  if (mode !== 'edit') S.aside[own] = kept;
}

// Tapping an item outside Decorate mode: it answers, and Lucky often joins in (antics.js)
const LAYERS = [ui.decor, ui.decorFront];
const onLayers = (ev, fn) => LAYERS.forEach((l) => l.addEventListener(ev, fn));
LAYERS.forEach((l) => gestures(l, (t) => (mode === 'main' ? t.closest('.pl') : null), (kind, el, p) => {
  const it = layout()[el.dataset.i];
  if (it) antics.decor(kind, el, it, p);
}));

// Dragging in Decorate mode
let drag = null;
onLayers('pointerdown', (e) => {
  if (mode !== 'edit' || drag) return;
  const el = e.target.closest('.pl');
  if (!el) return;
  e.preventDefault();
  const i = Number(el.dataset.i);
  if (editSel !== i) { editSel = i; LAYERS.forEach((l) => l.querySelectorAll('.pl.sel').forEach((x) => x.classList.remove('sel'))); el.classList.add('sel'); ui.editTools.hidden = false; }
  const r = ui.decor.getBoundingClientRect();
  const it = layout()[i];
  drag = { el, i, id: e.pointerId, px: e.clientX, py: e.clientY, gx: e.clientX - (r.left + (it.x / 100) * r.width), gy: e.clientY - (r.top + (it.y / 100) * r.height), sx: e.clientX, sy: e.clientY, minY: artVisibleTop() + 3, moved: false };
  el.setPointerCapture(e.pointerId);
});
// where the finger is, in the picture's own % (the camera may be turned, and turns while she holds a thing at the edge)
function dragTo() {
  const r = ui.decor.getBoundingClientRect(), it = layout()[drag.i]; if (!it) return;
  const [lo, hi] = isWide ? REACH : [2, 98];
  it.x = Math.max(lo, Math.min(hi, ((drag.px - drag.gx - r.left) / r.width) * 100));
  it.y = Math.max(drag.minY, Math.min(95, ((drag.py - drag.gy - r.top) / r.height) * 100));
  drag.el.style.left = it.x + '%';
  drag.el.style.top = it.y + '%';
}
// She carries it to the screen's edge and waits a moment: the camera turns that way. A thing taken at the edge only moves
// (a small move there must not send the world away); the finger comes from inside, or goes on outwards.
setInterval(() => {
  if (!drag?.moved || !isWide) return;
  const side = drag.px < 38 ? 1 : drag.px > innerWidth - 38 ? -1 : 0;
  if (!side) { drag.inside = true; drag.edge = 0; return; }
  if (!drag.inside && (drag.sx - drag.px) * side < 16) return;
  drag.edge ||= Date.now();
  if (Date.now() - drag.edge > 380) { life.pan(side * 6, true); dragTo(); }
}, 30);
onLayers('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return; // a tap only chooses it
  drag.px = e.clientX;
  drag.py = e.clientY;
  drag.moved = true;
  dragTo();
});
const endDrag = (e) => {
  if (!drag || (e && e.pointerId !== drag.id)) return;
  // what she has moved goes on top, but not over the small things that lay on it
  const items = layout();
  if (drag.moved && items[drag.i]) {
    const it = items[drag.i], size = (o) => (o.k === 'decor' ? DECOR_W[o.id] : EMOJI_W) * o.s;
    const small = items.filter((o, i) => i > drag.i && size(o) < size(it) * 0.7);
    items.splice(0, items.length, ...items.filter((o) => o !== it && !small.includes(o)), it, ...small);
    editSel = items.indexOf(it);
  }
  renderDecor(); // the item may have moved to the front or back layer
  if (drag.moved) sfx.tap();
  drag = null;
  st.save(S);
};
onLayers('pointerup', endDrag);
onLayers('pointercancel', endDrag);
onLayers('lostpointercapture', endDrag);

ui.editTools.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || editSel < 0) return;
  const items = layout(), it = items[editSel];
  sfx.tap();
  if (b.dataset.a === 'minus') it.s = Math.max(0.4, +(it.s - 0.2).toFixed(1));
  if (b.dataset.a === 'plus') it.s = Math.min(2.6, +(it.s + 0.2).toFixed(1));
  if (b.dataset.a === 'flip') it.f = it.f ? 0 : 1;
  if (b.dataset.a === 'del') { items.splice(editSel, 1); editSel = -1; sfx.pop(); }
  renderDecor();
  if (b.dataset.a === 'del') renderTray();
  st.save(S);
});

// Decorate tray: categories (super things, home decorations, this world, other worlds, sticker albums) and a grid
let trayCat = null;
function trayCats() {
  const open = PLACES.filter((pl) => S.level >= pl.level);
  const here = PLACES.find((pl) => pl.id === S.bg) || PLACES[0];
  const emo = (id) => ({ k: 'emoji', id });
  const allEmoji = [...new Set([...open.flatMap((pl) => pl.props), ...S.stickers])];
  return [
    { id: 'super', icon: '⭐', label: tr('traySuper'), groups: [{ items: [
      ...DECOR.filter((d) => SUPER.has(d.id) && S.level >= d.level).map((d) => ({ k: 'decor', id: d.id })),
      ...allEmoji.filter((e) => SUPER.has(e)).map(emo)] }] },
    ...(EV && EV.stage >= 2 ? [{ id: 'holiday', icon: EV.icon, label: L(EV.name), groups: [{ items: EV.stickers.map(emo) }] }] : []),
    { id: 'home', icon: '🏡', label: tr('trayHome'), groups: [{ items: DECOR.map((d) => ({ k: 'decor', id: d.id, lv: S.level < d.level ? d.level : 0 })) }] },
    { id: 'world', icon: '🌍', label: L(here.name), groups: [{ items: here.props.map(emo) }] },
    { id: 'worlds', icon: '🗺️', label: tr('trayWorlds'), groups: open.filter((pl) => pl.id !== here.id).map((pl) => ({ title: L(pl.name), items: pl.props.map(emo) })) },
    { id: 'stickers', icon: '📒', label: tr('stickers'), groups: ALBUMS.map((a) => ({ title: L(a.name), items: a.stickers.filter((x) => S.stickers.includes(x)).map(emo) })).filter((g) => g.items.length) },
  ].filter((c) => c.groups.some((g) => g.items.length));
}

function renderTray() {
  const cats = trayCats();
  if (!cats.some((c) => c.id === trayCat)) trayCat = cats.some((c) => c.id === 'world') ? 'world' : cats[0].id;
  const cur = cats.find((c) => c.id === trayCat);
  const placed = (id) => layout().filter((it) => it.id === id).length;
  const tile = (o) => {
    const n = placed(o.id);
    return `<button class="tray-it ${SUPER.has(o.id) ? 'super' : ''} ${o.lv ? 'locked' : ''}" data-k="${o.k}" data-id="${o.id}" ${o.lv ? `data-lv="${o.lv}"` : ''}>
      ${o.k === 'decor' ? art.decor(o.id) : o.id}${n ? `<i class="tray-n">${o.k === 'decor' ? '✓' : n}</i>` : ''}${o.lv ? `<i class="tray-lock">🔒 ${o.lv}</i>` : ''}</button>`;
  };
  const grid = ui.tray.querySelector('.tray-grid'), y = grid && grid.dataset.c === trayCat ? grid.scrollTop : 0;
  // only the open category shows its name, so all of them fit on one line
  ui.tray.innerHTML = `<div class="tray-top"><div class="tray-cats">${cats.map((c) => `<button class="tray-cat ${c.id === trayCat ? 'on' : ''}" data-c="${c.id}" aria-label="${c.label}">${c.icon}<span class="tc-label"> ${c.label}</span></button>`).join('')}</div>
      <button class="btn pink tray-done" aria-label="${tr('done')}">✓</button></div>
    <div class="tray-grid" data-c="${trayCat}">${trayCat === 'super' ? `<p class="tray-note">✨ ${tr('superNote')}</p>` : ''}${cur.groups.map((g) => `${g.title ? `<div class="tray-h">${g.title}</div>` : ''}${g.items.map(tile).join('')}`).join('')}</div>`;
  ui.tray.querySelector('.tray-grid').scrollTop = y;
  ui.tray.querySelector('.tray-done').onclick = finishEdit;
  ui.tray.querySelectorAll('.tray-cat').forEach((b) => { b.onclick = () => { sfx.tap(); trayCat = b.dataset.c; renderTray(); }; });
  ui.tray.querySelectorAll('.tray-it').forEach((b) => {
    b.onclick = () => {
      if (b.dataset.lv) { sfx.tap(); hop(b, 'wiggle'); toast('🔒 ' + tr('unlockAt', { n: b.dataset.lv }), 2000); return; }
      addItem({ k: b.dataset.k, id: b.dataset.id });
    };
  });
}

const thingAt = (i) => LAYERS.flatMap((l) => [...l.querySelectorAll('.pl')]).find((x) => Number(x.dataset.i) === i);
// the camera turns to a thing that stands out of sight (x in % of the picture); secs: how long it stays there (0: she turns it back)
function lookThere(x, secs = 0) {
  const w = ui.decor.offsetWidth || 390, at = x + (life.panX / w) * 100;
  if (isWide && (at < 12 || at > 88)) life.turn(((50 - x) / 100) * w, secs);
}
// Put an item on the scene: decorations go to their usual spot, emoji near the centre
function addItem(o) {
  const items = layout();
  // a decoration is only once on the scene: tapping it again in the tray selects it
  const there = o.k === 'decor' ? items.findIndex((it) => it.id === o.id) : -1;
  if (there >= 0) {
    editSel = there;
    renderDecor();
    sfx.tap();
    lookThere(items[there].x);
    const el = thingAt(there);
    if (el) hop(el, 'wiggle');
    return;
  }
  if (items.filter(shownNow).length >= MAX_ITEMS) return toast('✏️ ' + tr('editFull'), 2500); // hidden holiday stickers don't count
  // it appears where she is looking (in a narrow world a decoration has its own place)
  const seen = (life.panX / (ui.decor.offsetWidth || 390)) * 100;
  const [x, y] = o.k === 'decor' && !isWide && DECOR_POS[o.id] ? DECOR_POS[o.id] : sceneToArt(50 + Math.random() * 20 - 10, o.k === 'decor' ? Math.min(78, homePos(o.id)[1]) : 55 + Math.random() * 16 - 8).map((v, i) => +(v - (i ? 0 : seen)).toFixed(1));
  items.push({ k: o.k, id: o.id, x, y, s: 1, f: 0 });
  editSel = items.length - 1;
  sfx.pop();
  renderDecor();
  st.save(S);
  stat('decorPlaced');
  // the first super thing: Lucky explains the gestures
  if (SUPER.has(o.id) && !S.stats.superHint) { S.stats.superHint = 1; say(fresh(LUCKY.antics.superHint)); }
  else react('place-' + (LUCKY.place_item[o.id] ? o.id : 'sticker'), LUCKY.place_item[o.id] || LUCKY.placeGeneric, 0.9);
  renderTray();
}

// In Decorate the tray is taller than the action buttons. Instead of cutting the top of the scene off,
// show the whole scene scaled down, so things end up exactly where they were put.
let sceneH = 0;
function editScale(on) {
  const st2 = ui.scene.style;
  if (!on) { st2.flex = st2.height = st2.transform = st2.transformOrigin = st2.marginBottom = ''; return; }
  const h = sceneH || ui.scene.offsetHeight;
  st2.flex = st2.height = st2.transform = st2.marginBottom = '';
  const room = ui.scene.offsetHeight; // the space left above the tray
  const k = Math.min(1, room / h);
  Object.assign(st2, { flex: 'none', height: h + 'px', transform: `scale(${k})`, transformOrigin: '50% 0', marginBottom: (room - h) + 'px' });
}

function startEdit(addId = null) {
  if (mode !== 'main') return;
  closeSheet();
  sceneH = ui.scene.offsetHeight; // the scene's usual height, before the tray opens
  leaveMain('edit');
  life.pan(0, true); // the camera stays where she has turned it
  editSel = -1;
  document.body.classList.add('editing');
  renderTray();
  ui.tray.hidden = false;
  editScale(true);
  toast('✏️ ' + tr('editHint'), 2500);
  renderDecor();
  // Opened from Collection → Home with a decoration: put back on the scene right away, or shown where it stands
  if (addId) addItem({ k: 'decor', id: addId });
  else say(LUCKY.decorate[0]);
}

function finishEdit(silent = false) {
  if (mode !== 'edit') return;
  mode = 'main';
  editSel = -1;
  drag = null;
  document.body.classList.remove('editing');
  ui.tray.hidden = true;
  editScale(false);
  life.pan(0); // she sees what she has done, then the camera comes back to him
  renderDecor();
  applyNinjaLook(); // (it may have grown dark meanwhile)
  st.save(S);
  if (silent === true) return;
  sfx.sparkle();
  setTemp('happy', 1500);
  say(fresh(LUCKY.decorate.slice(1)));
  award(addH(3, 'decor', 3));
}

// An item is available if unlocked by level or received as a present / album prize
const ownsWear = (w) => (w.level && S.level >= w.level) || S.owned.includes(w.id);
const albumReward = (id) => ALBUMS.find((a) => a.reward === id);

// The whole collection: every outfit, world, decoration and sticker. When it is complete, a window says so, once
// for each size of the collection (new worlds and albums make it bigger, and the next 100% is celebrated again;
// nothing more to give: the presents after it are bonus hearts)
const collectionSize = () => WEAR.length + PLACES.length + DECOR.length + STICKERS.length;
const collectionFull = () => WEAR.every(ownsWear) && PLACES.every((pl) => S.level >= pl.level) && DECOR.every((d) => S.level >= d.level)
  && STICKERS.every((s) => S.stickers.includes(s));
const collectionNews = () => S.collectionDone !== collectionSize() && !turbo() && S.onboarded && collectionFull();
function collectionCheck() {
  if (!collectionNews()) return;
  S.collectionDone = collectionSize();
  st.save(S);
  showModal({ art: luckyPic({ face: 'laugh', wear: S.wear }), title: tr('collFullTitle'), text: tr('collFullText', { n: STICKERS.length }),
    buttons: [{ label: tr('hooray'), onClick: () => { confetti(); sfx.levelup(); setTimeout(() => sayAuto(fresh(LUCKY.collectionFull)), 400); } }] });
}

// Counters for badges
// what he will remember tomorrow
const REMEMBER = { brushes: 'brush', washes: 'wash', games: 'games', brainGames: 'games', dogVisits: 'tali', missions: 'mission' };
function stat(key, n = 1) {
  S.stats[key] = (S.stats[key] || 0) + n;
  if (REMEMBER[key]) mind.did(REMEMBER[key]);
  checkBadges();
}

function statValue(key) {
  switch (key) {
    case 'days': return S.days.length;
    case 'level': return S.level;
    case 'belt': return S.belt;
    case 'stickers': return S.stickers.length;
    case 'albums': return S.albumsDone.length;
    case 'jokes': return S.jokes.heard.length;
    case 'twisters': return S.twisters.heard.length;
    case 'idioms': return S.idioms.heard.length;
    case 'tricks': return learnedTricks().length;
    case 'places': return (S.placesSeen || []).length;
    case 'dreams': return (S.dreams || []).length;
    case 'checkups': return S.stats.checkups || 0;
    case 'worlds': return S.worldsSeen.length;
    default: return S.stats[key] || 0;
  }
}

// A new badge shines on the Collection button until she has looked (S.newBadges); the notice comes in a quiet moment
function checkBadges() {
  const had = S.badges.length;
  for (const [id, e, name, key, goal] of BADGES) {
    if (S.badges.includes(id) || statValue(key) < goal) continue;
    S.badges.push(id);
    (S.newBadges ||= []).push(id);
    news('badge', e, name);
  }
  if (S.badges.length > had && !careRow && mode === 'main') refreshBar();
}

// Two times in three the sticker comes from the album closest to done, so the albums fill up one after another
// (drawn evenly from all of them, the six albums would finish within a few days of each other)
function giveSticker() {
  const left = STICKERS.filter((s) => !S.stickers.includes(s));
  if (!left.length) return null;
  let pool = left;
  if (Math.random() < 2 / 3) {
    const open = ALBUMS.map((a) => a.stickers.filter((x) => left.includes(x))).filter((miss) => miss.length);
    const fewest = Math.min(...open.map((miss) => miss.length));
    const near = open.filter((miss) => miss.length === fewest).flat();
    if (near.length) pool = near;
  }
  const s = pick(pool);
  S.stickers.push(s);
  checkAlbums();
  checkBadges();
  return s;
}

// A complete album gives a special item
function checkAlbums() {
  for (const a of ALBUMS) {
    if (S.albumsDone.includes(a.id) || !a.stickers.every((x) => S.stickers.includes(x))) continue;
    S.albumsDone.push(a.id);
    if (!S.owned.includes(a.reward)) S.owned.push(a.reward);
    const w = WEAR_BY_ID[a.reward];
    setTimeout(() => showModal({ custom: (host, done) => revealGift(host, { title: tr('albumDone', { x: L(a.name) }), rewards: [{ kind: 'outfit', ...w, rarity: 'gold' }], line: LUCKY.albumDone }, done) }), 1500);
  }
}

// Present: a sticker (common), an item (rare) or a special item (gold)
function rollGift(rareChance, goldChance) {
  const r = Math.random();
  const missing = (rar) => WEAR.filter((w) => w.rarity === rar && !albumReward(w.id) && !S.owned.includes(w.id));
  const pickWear = (rar) => { const list = missing(rar); return list.length ? { kind: 'outfit', ...pick(list), rarity: rar } : null; };
  const g = (r < goldChance && pickWear('gold')) || (r < goldChance + rareChance && pickWear('rare'));
  if (g) { S.owned.push(g.id); return g; }
  const s = giveSticker();
  return s ? { kind: 'sticker', id: s, name: P('rvSticker') } : { kind: 'hearts', id: '💖', name: P('rvHearts') };
}

// ---------- rendering ----------

function moodFace() {
  if (tempFace && Date.now() < tempFaceUntil) return tempFace;
  const p = S.pet;
  if (p.energy < 30) return 'tired';
  if (Math.min(p.hunger, p.fun, p.clean) < 30) return 'sad';
  return 'ok';
}

function renderLucky(force = false) {
  const face = moodFace();
  life.mood({ glad: ['happy', 'laugh', 'stars', 'hearts', 'surprised'].includes(face) ? 1 : tier() === 'max' ? 0.6 : 0.2, sleepy: face === 'sleep' });
  const look = JSON.stringify(wornNow()) + S.belt;
  if (!force && face === shownFace && look === shownOutfit) return;
  const sameLook = look === shownOutfit;
  shownFace = face;
  shownOutfit = look;
  // A new expression swaps only the eyes and the mouth: the ears, paws and body keep their running animations
  if (!force && sameLook && ui.luckyArt && art.setLuckyFace(ui.luckyArt, face)) return;
  // the picture is redrawn; the props layers stay: behind him (a cape) and on top (sunglasses, umbrella…)
  if (!ui.luckyArt) {
    ui.lucky.innerHTML = '<svg class="l-care" viewBox="0 0 200 210" aria-hidden="true"></svg><svg class="l-back" viewBox="0 0 200 210" aria-hidden="true"></svg><div class="l-art"></div><svg class="l-props" viewBox="0 0 200 210" aria-hidden="true"></svg><svg class="l-care l-care-front" viewBox="0 0 200 210" aria-hidden="true"></svg>';
    [ui.careBack, ui.propsBack, ui.luckyArt, ui.props, ui.careFront] = ui.lucky.children;
  }
  ui.luckyArt.innerHTML = luckyArt({ face, wear: wornNow() });
  ui.lucky.classList.toggle('has-hat', !!wornNow()?.head);
}

const STAT_ICONS = { hunger: '🥕', fun: '🎈', clean: '🫧', energy: '⚡' }; // 💗 is the level's hearts

function buildStats() {
  ui.stats.innerHTML = Object.keys(STAT_ICONS).map((k) => `<span class="stat" data-k="${k}"><span class="s-ico">${icon(k, STAT_ICONS[k])}</span></span>`).join('');
}

// Called every second: a ring is touched only when its whole-number value changes (each change animates)
function renderStats() {
  ui.stats.querySelectorAll('.stat').forEach((el) => {
    const v = Math.round(S.pet[el.dataset.k]);
    if (el.v === v) return;
    el.v = v;
    el.style.setProperty('--v', v);
    el.classList.toggle('low', v < 35);
  });
}

function renderTop() {
  $('#lvlNum').textContent = S.level;
  $('#lvlBar').style.strokeDasharray = `${Math.round((S.hearts / st.levelNeed(S.level)) * 100)} 100`;
  if (renderTop.belt !== S.belt) { renderTop.belt = S.belt; $('#beltChip .mi-e').innerHTML = art.belt(BELTS[S.belt].color, 34); }
  $('#turboBadge').hidden = !turbo();
  // something in the menu waits for her: a comic she hasn't read
  const fresh1 = !!comics.fresh();
  ui.stats.classList.toggle('new', !!S.mind?.fresh); // a new page in the book about him
  $('#menuBtn').classList.toggle('new', fresh1);
  $('#wordBtn').classList.toggle('new', fresh1);
}

// The menu: what isn't needed every minute (the comics, decorating, the belt, bed, the parents' area)
function toggleMenu(on = ui.menu.hidden) {
  if (on) for (const [id, k] of [['wordBtn', 'wordTitle'], ['editBtn', 'decorate'], ['beltChip', 'belt'], ['sleepBtn', 'bedBtn'], ['gearBtn', 'parents']]) $(`#${id} .mi-t`).textContent = tr(k);
  ui.menu.hidden = !on;
}

const ACTIONS = [
  { id: 'care', e: () => icon('care', '🥕'), label: 'luckyBtn', fn: () => openCare() }, // ('care' is the real-pet card's word)
  { id: 'play', e: () => icon('play', '🎈'), fn: () => openPlay() },
  { id: 'dojo', e: () => icon('dojo', '🥷'), fn: () => openDojo() },
  { id: 'collection', e: () => icon('collection', '🎀'), fn: () => openCollection() },
];

const TALI_TAB = { id: 'tali', e: () => icon('tali', '🐶'), name: () => dogName() }; // while he is visiting

// The bar again when something around it changed (a holiday's stage, the language): a care flow on the way keeps its
// own row; only the usual bar would leave its buttons dead (they wait for mode 'main')
function refreshBar() {
  if (mode === 'nest') return nest.row();
  if (mode === 'checkup' && checkup) return checkupRow();
  if (mode === 'wash') return showBathRow();
  if (mode === 'train' || mode === 'show' || careRow === 'train') return showTrainRow();
  if (careRow) return showCareRow();
  buildActions();
}

// A quick second tap on the same spot was meant for what was there a moment ago: if the first one has changed the bar,
// opened a sheet or closed it, the second does nothing
let changedAt = 0;
const lastTap = { t: 0, x: 0, y: 0 };
new MutationObserver(() => { changedAt = Date.now(); }).observe(ui.actions, { childList: true });
document.addEventListener('click', (e) => {
  if (!e.isTrusted) return;
  const t = Date.now();
  if (changedAt >= lastTap.t && t - lastTap.t < 400 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 20) { e.stopImmediatePropagation(); e.preventDefault(); } else Object.assign(lastTap, { t, x: e.clientX, y: e.clientY });
}, true);
let taliTab = false; // his tab was drawn already: it pops up when he comes, not each time the bar is drawn again
function buildActions() {
  careRow = null;
  clearTimeout(careIdle);
  careSteps(null);
  ui.actions.classList.remove('care-row', 'train-row');
  const came = dogHere && !taliTab; taliTab = dogHere;
  ui.actions.innerHTML = [...ACTIONS, ...(dogHere ? [TALI_TAB] : [])].map((a) => `<button class="act ${a.id === 'collection' && S.newBadges?.length ? 'new' : ''} ${a === TALI_TAB && came ? 'came' : ''}" data-id="${a.id}"><span class="a-ico">${typeof a.e === 'function' ? a.e() : a.e}</span><span class="a-name">${a.name ? a.name() : tr(a.label || a.id)}</span></button>`).join('');
  ui.actions.querySelectorAll('.act').forEach((b) => {
    b.onclick = () => {
      finishWash();
      finishBrush();
      if (mode !== 'main') return;
      sfx.tap();
      (b.dataset.id === 'tali' ? showTaliRow : ACTIONS.find((a) => a.id === b.dataset.id).fn)();
    };
  });
}

let shownAir = null; // what falls or flies in the air now (snow, petals…)
const INDOORS = new Set(['dojo', 'dojoHall', 'candyFactory', 'space', 'spaceMoon', 'reef']);
function renderBg() {
  const key = sceneKey();
  const world = stage(key, lightNow());
  ui.bg.innerHTML = world.back + holidayLayers(key);
  ui.near.innerHTML = world.near || '';
  ui.scene.classList.toggle('lit', !!world.lit);
  ui.scene.dataset.light = world.light || 'day';
  life.room(world.wide || 0);
  isWide = !!world.wide;
  if (isWide) { spreadOut(key); tidy(key); }
  life.air(shownAir = world.air || null);
  $('#app').style.setProperty('--sky-top', world.top || '#8ECDF2');
  fitDecor();
  ui.hunt.innerHTML = EV ? art.huntScene(EV.id, key, EV.stage, EV.days <= 7) : '';
  antics.refreshEggs();
  shownSky = null;
  applyNinjaLook();
  // a world after level 30 may dress Lucky for itself while he is there (a bubble helmet under the sea)
  if (ui.props) antics.setSticky('zone', ZONES.find((z) => z.id === S.bg)?.wear || null);
  renderLocArrows();
}

// ---------- the places of a world ----------
// A world can have more than one place: arrows at the scene's sides lead from one to the next (the world's own picture
// is the first). The place she was in is kept per world; a new place starts without decorations.
const sceneKey = () => { const l = (S.loc || {})[S.bg]; return l && LOCATION_IDS.has(l) ? l : S.bg; };
const placesOf = () => [S.bg, ...locationsOf(S.bg).map((l) => l.id)];

function renderLocArrows() {
  ui.scene.querySelectorAll('.loc-arrow').forEach((b) => b.remove());
  const list = placesOf();
  if (list.length < 2) return;
  const fresh2 = !(S.locSeen || []).includes(S.bg);
  for (const dir of [-1, 1]) {
    const b = document.createElement('button');
    b.className = `loc-arrow ${dir < 0 ? 'left' : 'right'}${fresh2 ? ' hint' : ''}`;
    b.textContent = dir < 0 ? '‹' : '›';
    b.setAttribute('aria-label', dir < 0 ? 'previous place' : 'next place');
    b.onclick = (e) => { e.stopPropagation(); leaveCare(); goLoc(dir); };
    ui.scene.appendChild(b);
  }
  // the first time in a world with another place: Lucky points it out
  if (fresh2 && renderLocArrows.toldFor !== S.bg) {
    renderLocArrows.toldFor = S.bg;
    locHint = S.bg;
  }
}
let locHint = null;
function maybeLocHint() {
  if (!locHint || mode !== 'main' || ask || careRow || chainQ.length || !userActive()) return;
  if (S.bg !== locHint || (S.locSeen || []).includes(locHint)) { locHint = null; return; }
  if (pace.may(1)) { locHint = null; sayAuto(fresh(LUCKY.locHint)); }
}

function goLoc(dir) {
  if (mode !== 'main' || goLoc.busy) return;
  const list = placesOf(), next = list[(list.indexOf(sceneKey()) + dir + list.length) % list.length];
  goLoc.busy = true;
  sfx.whoosh();
  stopChain();
  antics.end();
  antics.clearProps(); // a boat or a cap from this place's scene stays here
  const layers = [ui.bg, ui.decor, ui.decorFront, ui.hunt];
  layers.forEach((el) => el.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-dir * 35}%)`, opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' }));
  hop(ui.lucky, 'walk', 700);
  setTimeout(() => {
    S.loc ||= {};
    if (next === S.bg) delete S.loc[S.bg]; else S.loc[S.bg] = next;
    S.locSeen ||= [];
    if (!S.locSeen.includes(S.bg)) S.locSeen.push(S.bg);
    if (next !== S.bg) { S.placesSeen ||= []; if (!S.placesSeen.includes(next)) { S.placesSeen.push(next); checkBadges(); } }
    renderBg();
    renderDecor();
    life.arrive(dir);
    layers.forEach((el) => { el.getAnimations().forEach((a) => a.cancel()); el.animate([{ transform: `translateX(${dir * 35}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'ease-out' }); });
    st.save(S);
    setTimeout(() => { goLoc.busy = false; }, 400); // the picture slides in and Lucky walks on first
    setTimeout(() => {
      if (mode !== 'main' || chainQ.length) return;
      if (next === S.bg && S.bg === 'dojo') sfx.gong();
      say(fresh(next === S.bg ? (ARRIVE[S.bg] || LUCKY.place) : (LUCKY.arrive[next] || LUCKY.place)));
    }, 350);
  }, 270);
}

function goPlace(id) {
  S.bg = id;
  if (S.loc) delete S.loc[id];
  if (!S.worldsSeen.includes(id)) { S.worldsSeen.push(id); checkBadges(); }
  renderBg();
  renderDecor();
  life.arrive(Math.random() < 0.5 ? 1 : -1);
}

// ---------- holidays (events.js): the same game, decorated for a few weeks before each holiday ----------

let EV = null; // the holiday that is on (with its stage), or null
// who drops the daily surprise and what Tali rides in on while a holiday is on
const HOLIDAY_CARRIER = { halloween: '🦇', christmas: '🎅', newyear: '🎅', birthday: '🎈', valentine: '🕊️', patrick: '🐦', easter: '🐣', songkran: '🦜', ukraine: '🕊️' };
const HOLIDAY_RIDE = { halloween: '🧹', christmas: '🛷', newyear: '🛷', birthday: '🛼', songkran: '🛺' };
const SEASON_HAT = { halloween: 'witchHat', christmas: 'santaHat', newyear: 'partyHat', birthday: 'bdayHat', valentine: 'heartBand', patrick: 'leprechaunHat', easter: 'flowerCrown',
  songkran: 'goggles', ukraine: 'vinok' };
const HOLIDAY_ONLY = holidayOnly([...PLACES.flatMap((pl) => pl.props), ...STICKERS]);
const holidayLayers = (world) => (EV ? art.eventScene(EV.id, world, EV.stage, EV.days <= 7) + art.eventTop(EV.id, EV.stage) : '');

function currentEvent() {
  if (!S.settings.holidays) return null;
  if (S.eventPreview) return eventPreview(S.eventPreview);
  return eventOn(new Date());
}

// Called at start and every minute: when the holiday or its stage changes, redecorate
function updateEvent(force = false) {
  const keyOf = (e) => (e ? e.id + e.stage + (e.days <= 7 ? 'w' : '') : ''); // the last week brings a few more things
  const ev = currentEvent(), key = keyOf(ev);
  if (!force && key === keyOf(EV)) { EV = ev; renderEventBtn(); antics.refreshEggs(); return; } // a new day: the days to go and the hunt
  if (EV?.id !== ev?.id) birthdayCard.shown = false;
  EV = ev;
  const b = document.body;
  [...b.classList].filter((c) => c.startsWith('ev-')).forEach((c) => b.classList.remove(c));
  if (ev) {
    b.classList.add('ev-' + ev.id);
    for (let i = 1; i <= ev.stage; i++) b.classList.add('ev-s' + i);
    b.style.setProperty('--ev-icon', `"${ev.icon}"`);
  } else b.style.removeProperty('--ev-icon');
  if (ui.props) antics.setSticky('season', ev && ev.stage >= 3 ? SEASON_HAT[ev.id] : null);
  refreshBar();
  renderEventBtn();
  renderBg();
  renderDecor();
  renderTop();
  if (mode === 'sleep') renderSleep(true);
  if (mode === 'edit') renderTray();
}

// ---------- the holiday calendar: one window a day until the holiday; the holiday's own window holds a present ----------
const CAL_TREATS = {
  halloween: ['🍬', '🍭', '🍫', '🎃', '👻', '🦇', '🕸️', '🧙', '🌙', '🧹'],
  christmas: ['🎁', '🍪', '⛄', '🔔', '🧦', '⭐', '🦌', '🎄', '❄️', '🕯️'],
  newyear: ['🎉', '✨', '🎈', '🎆', '🍰', '🎊', '🕛', '🪅'],
  birthday: ['🧁', '🍰', '🎈', '🎁', '🍭', '🎉', '🥳', '🎀'],
  valentine: ['💌', '🍫', '🌹', '💝', '🧸', '💘', '🍓'],
  patrick: ['🍀', '🪙', '🌈', '🎩', '🎻', '☘️', '🥔'],
  easter: ['🥚', '🐣', '🌷', '🐰', '🧺', '🦋', '🐑'],
  songkran: ['🥭', '🍍', '🍉', '🍌', '🌺', '💦', '🐘', '🌴'],
  ukraine: ['🌻', '🌾', '🍒', '🥟', '🍯', '🍎', '🐝', '🕊️'],
};
// the season's days, from the first day of decorations to the holiday (date arithmetic, so a clock change can't shift it)
function calendarDays(ev) {
  const n = new Date(), t0 = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  const target = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + ev.days);
  const days = [];
  for (let k = Math.min(ev.lead, ev.cal ?? ev.lead); k >= 0; k--) {
    const d = new Date(target.getFullYear(), target.getMonth(), target.getDate() - k);
    days.push({ key: st.dayKey(d.getTime()), day: d.getDate(), offset: Math.round((d - t0) / 864e5), big: k === 0 });
  }
  return { id: ev.id + '-' + target.getFullYear(), ev: ev.id, days };
}
const calTreat = (cal, d) => { const ev = EVENT_BY_ID[cal.ev], list = CAL_TREATS[cal.ev] || ev.stickers; return d.big ? ev.icon : list[st.hash(cal.id + d.key) % list.length]; };
// A window opens on its day or any day after: missed ones wait for her (the hearts keep their daily cap)
const calOpenable = (d, opened) => d.offset <= 0 && !opened.includes(d.key);

function renderEventBtn() {
  const b = $('#eventBtn');
  if (!b) return;
  b.hidden = !(EV && EV.stage >= 3);
  if (b.hidden) return;
  const cal = calendarDays(EV), opened = S.calendar[cal.id] || [];
  // it shines while today's window or the holiday's own one is waiting (missed ordinary ones just wait quietly)
  const waiting = cal.days.some((d) => (d.offset === 0 || d.big) && calOpenable(d, opened));
  const html = `${EV.icon}<b>${EV.days > 0 ? EV.days : '!'}</b>`;
  if (b.innerHTML !== html) b.innerHTML = html;
  b.classList.toggle('waiting', waiting);
}

function openCalendar() {
  if (!EV || mode !== 'main') return;
  const cal = calendarDays(EV), opened = (S.calendar[cal.id] ||= []), today = st.today(S).date;
  const head = EV.days > 0 ? tr('calDays', { n: EV.days }) : EV.days > -(EV.span || 1) ? tr('calToday', { x: L(EV.today || EV.name) }) : tr('calAfter');
  // Advent: the calendar starts later than the decorations (Christmas: 1 December)
  const first = cal.days[0], when = new Date(Date.now() + first.offset * 864e5).toLocaleDateString(S.lang === 'ru' ? 'ru-RU' : 'en-IE', { day: 'numeric', month: 'long' });
  const html = `<p class="muted center cal-head">${head}<br><small>${first.offset > 0 ? tr('calFirst', { d: when }) : tr('calHint')}</small></p>
    <div class="cal-grid">${cal.days.map((d) => {
      const open = opened.includes(d.key), now = d.key === today, can = calOpenable(d, opened);
      const cls = open ? 'open' : now ? 'now' : can ? 'missed' : 'future';
      return `<button class="cal-day ${cls}${d.big ? ' big' : ''}" data-k="${d.key}" ${can ? '' : 'disabled'}><span class="cd-num">${d.day}</span><span class="cd-in">${open ? calTreat(cal, d) : can ? '🎁' : d.big ? EV.icon : '🔒'}</span></button>`;
    }).join('')}</div>${opened.includes(today) ? `<p class="done-note center">✅ ${tr('calOpened')}</p>` : ''}`;
  openSheet('📅 ' + tr('calTitle'), html, (root) => {
    root.querySelectorAll('.cal-day.now, .cal-day.missed').forEach((b) => { b.onclick = () => openWindow(b, cal); });
    // on a small phone today's window (or the holiday's own) may be below the fold
    (root.querySelector('.cal-day.now') || root.querySelector('.cal-day.big.missed'))?.scrollIntoView({ block: 'center' });
  });
}

// The window the button stands for (not "today": the sheet may stay open past midnight)
function openWindow(btn, cal) {
  const opened = (S.calendar[cal.id] ||= []), d = cal.days.find((x) => x.key === btn.dataset.k);
  if (!d || !calOpenable(d, opened)) return;
  opened.push(d.key);
  // the holiday's own window holds a real present: chosen and saved now, shown once the window is open
  const g = d.big ? rollGift(0.4, 0.15) : null;
  btn.disabled = true;
  btn.classList.remove('now', 'missed');
  btn.classList.add('opening');
  sfx.sparkle();
  setTimeout(() => { btn.classList.remove('opening'); btn.classList.add('open'); btn.querySelector('.cd-in').textContent = calTreat(cal, d); sfx.happy(); confetti(); }, 380);
  const res = addH(d.big ? 5 : 2, 'calendar', d.big ? 5 : 2);
  const greeted = st.today(S).holidayHi === cal.ev; // the day's greeting is said already: the window has its own line
  say(fresh(d.big && !greeted && LUCKY.holiday[cal.ev]?.greet ? LUCKY.holiday[cal.ev].greet : LUCKY.holidayThings.calendar));
  const give = () => { if (sheetOpen && !btn.isConnected) { setTimeout(give, 800); return; } if (btn.isConnected) closeSheet(); showModal({ custom: (host, done) => revealGift(host, { title: tr('calGift'), rewards: [g], line: LUCKY.levelUp }, done) }); };
  if (g) setTimeout(give, 1500);
  stat('calendar');
  award(res);
  st.save(S);
  renderEventBtn();
}

// A holiday present left in its window waits a week after the holiday: on the next visit Lucky hands it over
function keptPresent() {
  if (!S.settings.holidays) return null;
  if (EV?.id === 'birthday' && EV.days === 0 && S.bdCard !== new Date().getFullYear()) return null; // her birthday comes first
  for (const { ev, date } of justPassed()) {
    if (EV && EV.id === ev.id) continue; // still on: its window is in the calendar
    const id = ev.id + '-' + date.getFullYear(), key = st.dayKey(date.getTime()), opened = (S.calendar[id] ||= []);
    if (opened.includes(key)) continue;
    return () => {
      opened.push(key);
      const g = rollGift(0.4, 0.15);
      st.save(S);
      showModal({ custom: (host, done) => revealGift(host, { title: tr('calKept'), rewards: [g], line: LUCKY.levelUp }, done) });
    };
  }
  return null;
}

// What Lucky says on arriving in a world (the dojo greets him with its gong)
const ARRIVE = { ...LUCKY.arrive, candy: LUCKY.candy, dojo: LUCKY.gong };
function arrive(id) {
  if (id === 'dojo') sfx.gong();
  say(fresh(ARRIVE[id] || LUCKY.place));
}

function applyLang() {
  document.documentElement.lang = S.lang;
  buildStats();
  renderStats();
  refreshBar();
  renderTop();
  if (mode === 'sleep') renderSleep(true);
}

// ---------- bottom sheet ----------

// A window can open by itself while she is tapping something: the tap that was on its way doesn't press its button
let modalAt = 0;
ui.modal.addEventListener('click', (e) => { if (e.isTrusted && Date.now() - modalAt < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
function openSheet(title, html, mount) {
  if (!sheetOpen) changedAt = Date.now();
  cancelAsk();
  antics.end();
  ui.sheet.innerHTML = `<div class="sheet-head"><h2>${title}</h2><button class="x" aria-label="close">✕</button></div><div class="sheet-body">${html}</div>`;
  ui.sheetWrap.classList.add('show');
  sheetOpen = true;
  ui.sheet.querySelector('.x').onclick = closeSheet;
  mount?.(ui.sheet);
}

function closeSheet() {
  changedAt = Date.now();
  ui.sheetWrap.classList.remove('show');
  sheetOpen = false;
  stopJokeBook();
  // clear the content after the closing animation so hidden scenes don't drain the battery
  setTimeout(() => { if (!sheetOpen) ui.sheet.innerHTML = ''; }, 400);
}

ui.sheetWrap.addEventListener('click', (e) => { if (e.target === ui.sheetWrap) closeSheet(); });

// Main-language text with a small translation
const bi = (pair) => `<div class="bi"><div class="bi-main">${L(pair)}</div>${S.settings.translate ? `<div class="bi-sub">${say2(pair, other())}</div>` : ''}</div>`;

// ---------- feeding ----------

function openFeed() {
  const T0 = st.today(S);
  openSheet('🥕 ' + tr('feedTitle'), `<div class="food-grid">${FOODS.map((f) => `<button class="food" data-id="${f.id}">
      <span class="fe">${f.emoji}</span><span class="fn">${L(f.name)}</span>${f.treat ? '<i class="treat">★</i>' : ''}</button>`).join('')}</div>
    <p class="muted center">★ ${tr('treatsLeft', { n: T0.treats })}</p>`,
  (root) => root.querySelectorAll('.food').forEach((b) => {
    b.onclick = () => { closeSheet(); feed(FOODS.find((f) => f.id === b.dataset.id)); };
  }));
}

let lastFeedAt = 0;

// from her hand: a food pulled up out of the bar goes with her finger, he watches it come and opens his mouth
function byHand(btn, f) {
  let d = null;
  const drop = (e) => {
    if (!d) return;
    const g = d.g; d = null;
    if (!g) return;
    byHand.at = Date.now(); // the click after it isn't a tap
    const [x, y] = sceneXY(e), [mx, my] = luckyPoint(0.5, 0.55);
    life.lookAt(null);
    g.remove();
    if (mode === 'main' && e.type === 'pointerup' && Math.hypot(x - mx, y - my) < 110) feed(f, [x, y]); else if (mode === 'main') setTemp('ok', 600);
  };
  // while she holds it the window listens: the bar may change under her finger, and the food must not stay in the air
  btn.addEventListener('pointerdown', (e) => {
    if (d && !e.isPrimary) return;
    d?.g?.remove(); d?.off.abort(); // (a finger the browser has lost)
    const off = new AbortController(), on = (k, fn) => window.addEventListener(k, (ev) => { if (d && ev.pointerId === d.id) fn(ev); }, { signal: off.signal });
    d = { y: e.clientY, g: null, id: e.pointerId, off }; byHand.held = true;
    on('pointermove', move);
    for (const k of ['pointerup', 'pointercancel']) on(k, (ev) => { byHand.held = false; off.abort(); drop(ev); });
    try { btn.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ }
  });
  const move = (e) => {
    if (d.g && mode !== 'main') { d.g.remove(); d.g = null; d.over = true; } // something else has begun: it is put back
    if (d.over || mode !== 'main') return;
    if (!d.g) {
      if (d.y - e.clientY < 16) return;
      d.g = document.createElement('span'); d.g.className = 'food-hand'; d.g.innerHTML = btn.querySelector('.a-ico').innerHTML;
      ui.fx.appendChild(d.g); sfx.pop(); antics.end();
    }
    const [x, y] = sceneXY(e), [mx, my] = luckyPoint(0.5, 0.55), near = Math.hypot(x - mx, y - my) < 130;
    d.g.style.translate = `${x}px ${y - 18}px`;
    life.lookAt(e.clientX, e.clientY, 1);
    if (near !== d.near) { d.near = near; setTemp(near ? 'laugh' : 'happy', 20e3); if (near) sfx.sniff(); }
  };
}

function hiccups() {
  if (mode !== 'main') return;
  say(fresh(LUCKY.hiccup));
  [0, 700, 1400].forEach((t) => setTimeout(() => { hop(ui.lucky, 'hic'); sfx.hic(); }, t));
}

function feed(f, from = null) {
  const T0 = st.today(S);
  if (S.pet.hunger >= 95 && !(wishOf().kind === 'food' && !T0.wishDone)) return say(fresh(LUCKY.full));
  if (f.treat && T0.treats >= 3 && !turbo()) return say(fresh(LUCKY.noTreats));
  if (f.treat) { T0.treats++; ui.actions.querySelectorAll('.treat').forEach((t) => { t.textContent = '★' + Math.max(0, 3 - T0.treats); }); }
  const hungerBefore = S.pet.hunger;
  const [x1, y1] = luckyPoint(0.5, 0.55);
  const r = ui.scene.getBoundingClientRect();
  const s = document.createElement('span');
  s.className = 'fly';
  s.textContent = f.emoji;
  ui.fx.appendChild(s);
  s.animate([
    { transform: from ? `translate(${from[0]}px, ${from[1]}px) scale(1.2)` : `translate(${r.width / 2}px, ${r.height}px) scale(1.4)` },
    { transform: `translate(${x1}px, ${y1}px) scale(.5)`, opacity: 0.3 },
  ], { duration: from ? 260 : 650, easing: 'cubic-bezier(.3,.7,.4,1)' }).onfinish = () => {
    s.remove();
    st.boost(S, 'hunger', f.hunger);
    st.boost(S, 'fun', f.fun);
    setTemp('eat', 1600);
    sfx.yum();
    heartsBurst(x1, y1 - 40, 2);
    const quick = Date.now() - lastFeedAt < 25000;
    lastFeedAt = Date.now();
    stat('feeds');
    const bite = f.treat && T0.treats >= 3 && maybeIdiom('treat', 0.5);
    const liked = mind.did('feed', f.id); // his own taste: the favourite, the polite one, the same again
    const ms = bite ? 4000 : say(fresh(liked || (hungerBefore < 30 ? LUCKY.feedStarving : hungerBefore > 80 ? LUCKY.feedNearlyFull
      : Math.random() < 0.6 && LUCKY.food[f.id] ? LUCKY.food[f.id] : LUCKY.eat)));
    if (liked === MIND.tasteLove) { heartsBurst(x1, y1 - 60, 7); setTemp('hearts', 2200); }
    // Ate too fast: hiccups
    if (quick || Math.random() < 0.12) setTimeout(hiccups, ms + 300);
    award(addH(2, 'feed', 10));
    renderStats();
    const wished = careDone('feed', f.id, (ms || 500) + 300);
    if (!wished && wishOf().kind === 'food' && !T0.wishDone && Math.random() < 0.5) setTimeout(() => say(fresh(LUCKY.wishFoodNo)), (ms || 500) + 300);
    // the facts about each food come in turn
    const facts = [f.fact, ...(f.facts || [])], fi = ((S.factIdx ||= {})[f.id] = ((S.factIdx[f.id] ?? -1) + 1) % facts.length);
    if (!wished) setTimeout(() => toast(`<b>💡 ${tr('didYouKnow')}</b>${bi(facts[fi])}`, 6000), (ms || 500) + 400); // after his line
  };
}

// ---------- washing ----------

let washIdle = 0, washDown = null, washLast = 0, cleanBefore = 100;

// Leaving the scene for Wash, Decorate, a game or a mission: Lucky's scene, a question, a chat and a waiting line end here
function leaveMain(next) {
  cancelAsk();
  antics.end();
  antics.undark();
  stopChain();
  pending = null;
  hideToast(); // a hint doesn't stay on top of what she has opened
  clearTimeout(tapWord); tapWord = 0; // the word for a tap a moment ago would cut what comes now
  ui.scene.querySelectorAll('.fluff-dots, .screen-drops, .cr-towel').forEach((el) => el.remove()); // what the last care left
  careSteps(null);
  if (ui.careFront.firstChild) surroundAway(0);
  mode = next;
}

// What stands round Lucky while he is looked after: the tub, the nest (care3d.js). [behind him, in front of him]
function surround([back, front]) {
  clearTimeout(surround.t);
  ui.lucky.classList.remove('no-tub');
  for (const [el, html] of [[ui.careBack, back], [ui.careFront, front]]) { el.classList.remove('away', 'rinse'); el.innerHTML = html; }
}
function surroundAway(ms = 0) {
  clearTimeout(surround.t);
  surround.t = setTimeout(() => {
    [ui.careBack, ui.careFront].forEach((el) => el.classList.add('away'));
    surround.t = setTimeout(() => surround(['', '']), 700);
  }, ms);
}
// where a point of the screen is in his own picture
// (Safari's getScreenCTM leaves out the camera's zoom, so it is counted from the box on the screen)
function onLuckyArt(e) { const r = ui.careFront.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 200, ((e.clientY - r.top) / r.height) * 210]; }
// the sponge or the brush under her finger; until she takes it, it lies beside him and beckons
let tool = null;
function takeTool(html) {
  dropTool();
  if (!html) return;
  tool = document.createElement('div');
  tool.className = 'care-tool';
  tool.innerHTML = html;
  const [x, y] = luckyPoint(1.02, 0.5);
  tool.style.translate = `${Math.min(x, ui.scene.clientWidth - 48)}px ${y}px`;
  ui.fx.appendChild(tool);
}
function moveTool(x, y) { if (!tool) return; tool.classList.add('held'); tool.style.translate = `${x}px ${y}px`; tool.style.rotate = `${Math.sin((x + y) / 14) * 9}deg`; }
function dropTool() { const t = tool; tool = null; if (t) { t.classList.add('away'); setTimeout(() => t.remove(), 350); } }

// a hand shows how, over him, until she does it herself
function showHow(path, ms = 1700) {
  endHow();
  const h = document.createElement('div');
  h.className = 'st-hand how-hand';
  h.innerHTML = icon('hand', '👆');
  ui.scene.appendChild(h);
  h.animate(path.map(([fx, fy]) => { const [x, y] = luckyPoint(fx, fy); return { transform: `translate(${x}px, ${y}px)` }; }), { duration: ms, iterations: 3, fill: 'forwards', easing: 'ease-in-out' });
  setTimeout(() => { h.classList.add('away'); setTimeout(() => h.remove(), 400); }, ms * 3 - 300); // it shows the way and goes: she has the bunny to herself again
}
const endHow = () => ui.scene.querySelectorAll('.how-hand').forEach((h) => h.remove());
// where she is in it: small pictures over the bar, the one of now is lit
function careSteps(pics, on) {
  let el = ui.scene.querySelector('.care-steps');
  if (!pics) { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.className = 'care-steps'; ui.scene.appendChild(el); }
  el.innerHTML = pics.map((p, i) => `<i class="${i < on ? 'ok' : i === on ? 'on' : ''}">${p}</i>`).join('');
}

// ----- the bath: a sponge, a shower and a hairdryer lie in the bar, and she takes them in any order -----
// What is still to be done is read off him, not off a list of steps: mud wants the sponge (water loosens it too, only
// slower), foam wants the water, wet fur the warm air. The tool that would help now beckons in the bar; when the one in
// her hand has nothing more to do, that next one comes by itself as soon as she lifts her finger. The tub is there while
// she washes him and steps aside for the hairdryer; what is on him stays on him whatever she takes.
const FOAM_FULL = 11, FOAM_MOST = 15;
const BATH = {
  sponge: { say: 'washMud', pic: () => care.img('sponge', '', 64), small: () => care.img('sponge', '', 40) || '🧽', how: [[0.3, 0.3], [0.7, 0.42], [0.3, 0.55], [0.7, 0.68], [0.3, 0.3]] },
  shower: { say: 'washRinse', pic: () => care.shower(), small: () => care.shower(), how: [[0.5, 0.05], [0.25, 0.35], [0.75, 0.45], [0.5, 0.05]] },
  dryer: { say: 'washDry', pic: () => care.dryer(), small: () => care.dryer(), how: [[1, 0.25], [0.75, 0.55], [0.2, 0.7], [0.05, 0.3], [1, 0.25]] },
};
// tool: in her hand; moves: strokes with it since she took it; soaped: a whole coat of foam was on him; rinsed: the water
// took it off; wet / dried: his fur; next: the tool that waits to come
let bath = null, mudSpots = [], mudN = 0, wetSpots = [], windT = 0;
const foamOn = () => ui.careFront.querySelectorAll('.cr-one:not(.gone)').length;
function bathNeeds() {
  if (mudSpots.length || !(bath.soaped || bath.rinsed)) return 'sponge';
  return foamOn() ? 'shower' : bath.wet ? 'dryer' : '';
}
// the tool in her hand has nothing more to do (a hairdryer on a dry bunny may play with his ears for a while)
const toolDone = () => (bath.tool === 'sponge' ? !mudSpots.length && foamOn() >= FOAM_FULL : bath.tool === 'shower' ? !mudSpots.length && !foamOn() && bath.moves > 8 : !foamOn() && !bath.wet && (bath.dried || bath.moves > 45));

function startWash() {
  leaveMain('wash');
  comeNear(60e3, 1.2);
  bath = { tool: '', moves: 0, soaped: false, rinsed: false, wet: false, dried: false, next: 0, nags: 0 };
  cleanBefore = S.pet.clean;
  ui.scene.classList.add('washing');
  if (care.TUB) { surround(care.tub()); sfx.splash(); hop(ui.lucky, 'squash', 700); ui.lucky.classList.add('in-tub'); }
  // two or three spots to scrub off, more after a muddy world or when he asked for a bath
  // (in his own picture, so they stay on him while he walks up and the camera comes near)
  const muddy = ['farm', 'dino', 'jungle', 'village', 'irish'].includes(S.bg) || (wishOf().kind === 'wash' && !st.today(S).wishDone) || cleanBefore < 50;
  mudSpots.forEach((m) => m.d.remove());
  mudSpots = shuffle([[0.27, 0.5], [0.73, 0.54], [0.44, 0.74], [0.63, 0.26], [0.36, 0.28]]).slice(0, muddy ? 4 : 2).map(([fx, fy]) => {
    const d = document.createElementNS('http://www.w3.org/2000/svg', 'g'), x = fx * 200, y = fy * 210;
    d.setAttribute('class', 'cr-mud');
    d.innerHTML = care.mud(x, y, mudN++);
    ui.careFront.prepend(d);
    return { d, x, y, left: 5 };
  });
  showBathRow();
  const duck = Math.random() < 0.35, mine = bath;
  setTimeout(() => { // he is here, and near: the sponge beside him, now and then a duck
    if (mode !== 'wash' || bath !== mine) return;
    if (!bath.tool) { takeBath('sponge'); showHow(BATH.sponge.how, 2600); }
    if (!duck) return;
    const at = (fx) => luckyPoint(fx, 0.85), r = ui.scene.getBoundingClientRect(), free = ([px, py]) => !document.elementFromPoint(r.left + px, r.top + py)?.closest('[data-tap], .pl');
    const [x, y] = free(at(1.05)) ? at(1.05) : at(-0.05); antics.popUp('🦆', x, y, 6000, 34, 'pop-stay duck'); setTimeout(() => sfx.squeak(), 300);
  }, 1100);
  say(fresh(LUCKY.washMud));
  washIdles(13000);
}

// the bar while he is in the bath: ◀ and her three tools
function showBathRow() {
  careRow = 'bath';
  ui.actions.classList.add('care-row');
  ui.actions.classList.remove('train-row');
  ui.actions.innerHTML = `<button class="act back" data-id="back"><span class="a-ico">◀</span><span class="a-name">${tr('back')}</span></button>`
    + Object.keys(BATH).map((id) => `<button class="act bath-act" data-id="${id}"><span class="a-ico">${BATH[id].small()}</span><span class="a-name">${tr('bath_' + id)}</span></button>`).join('');
  bindCareRow((id) => (id === 'back' ? finishWash() : handBath(id)));
  bathMarks();
}
// in her hand, done, or beckoning: only the marks change, the buttons stay where they are
function bathMarks() {
  if (mode !== 'wash' || !bath) return;
  const needs = bathNeeds(), washed = bath.soaped || bath.rinsed;
  const done = { sponge: washed && !mudSpots.length, shower: bath.rinsed && !foamOn(), dryer: bath.dried };
  for (const b of ui.actions.querySelectorAll('.bath-act')) {
    const id = b.dataset.id;
    b.classList.toggle('held', bath.tool === id); b.classList.toggle('ok', !!done[id] && needs !== id); b.classList.toggle('point', !!bath.tool && needs === id && bath.tool !== id);
  }
}
// she taps a tool: the one she holds already shows once more what it is for
function handBath(id) {
  clearTimeout(bath.next); bath.next = 0;
  if (bath.tool !== id) {
    takeBath(id);
    if (id === 'dryer' && !bath.wet && !foamOn()) say(fresh(LUCKY.washNotWet)); else if (id === bathNeeds()) say(fresh(LUCKY[BATH[id].say]));
  }
  if (washDown === null) showHow(BATH[id].how, 2600);
  bath.nags = 0;
  washIdles(14000);
}
// a tool comes into her hand. The hairdryer wants him out of the tub, the others put him back in
function takeBath(id) {
  const was = bath.tool;
  bath.tool = id; bath.moves = 0; bath.dried = false;
  endHow();
  takeTool(BATH[id].pic());
  const out = id === 'dryer';
  if (care.TUB && was && out !== (was === 'dryer')) sfx.splash();
  ui.lucky.classList.toggle('in-tub', !out && care.TUB); ui.lucky.classList.toggle('no-tub', out);
  if (out) {
    if (bath.wet) { ui.lucky.classList.add('wetfur'); hangDrops(); setTemp('surprised', 1800); hop(ui.lucky, 'shiver', 700); }
  } else endDry();
  bathMarks();
}
// the tool in her hand is through: the next one beckons, and comes when her finger is up
function bathOn() {
  bathMarks();
  if (bath.next || !toolDone()) return;
  const to = bathNeeds();
  if (!to) return finishWash();
  if (to === bath.tool) return;
  say(fresh(LUCKY[BATH[to].say]));
  setTemp('happy', 1800);
  const mine = bath, since = Date.now();
  bath.next = setTimeout(function hand() {
    if (mode !== 'wash' || bath !== mine) return;
    if (washDown !== null && Date.now() - since < 1600) { bath.next = setTimeout(hand, 120); return; }
    bath.next = 0;
    if (bathNeeds() !== to) return bathOn();
    takeBath(to);
    if (washDown === null) showHow(BATH[to].how, 2600);
    washIdles(13000);
  }, 420);
}
// she has stopped: he says again what to do, shows it on himself or lets the right tool beckon; twice, and only then the
// bath is over
const washIdles = (ms) => { clearTimeout(washIdle); washIdle = setTimeout(washRemind, ms); };
function washRemind() {
  if (mode !== 'wash') return;
  if (++bath.nags > 2) return finishWash();
  const to = bathNeeds() || bath.tool || 'sponge';
  say(fresh(LUCKY[BATH[to].say]));
  if (to === bath.tool) showHow(BATH[to].how, 2600); else bathMarks();
  washIdles(bath.nags > 1 ? 14000 : 16000);
}

function washMove(e) {
  if (mode !== 'wash' || e.pointerId !== washDown) return;
  const now = Date.now();
  if (now - washLast < 45) return;
  const lr = ui.lucky.getBoundingClientRect(), far = bath.tool === 'dryer' ? 70 : 0; // the air reaches him from the side too
  if (e.clientX < lr.left - far || e.clientX > lr.right + far || e.clientY < lr.top - far || e.clientY > lr.bottom) return;
  washLast = now;
  if (!bath.tool) takeBath('sponge'); // she was quicker than the sponge
  endHow();
  const [x, y] = sceneXY(e), [ax, ay] = onLuckyArt(e);
  bath.moves++; bath.nags = 0;
  washIdles(12000);
  ({ sponge: soapMove, shower: rinseMove, dryer: dryMove })[bath.tool](x, y, ax, ay);
  if (mode === 'wash') bathOn();
}
// soap or water has touched him: he is wet all over, whatever was dry already
const soak = () => { bath.wet = true; bath.dried = false; if (wetSpots.length) endDry(); };
// a spot under her hand fades a little with each stroke
function scrub(x, y, ax, ay, by) {
  for (const m of mudSpots) {
    if (Math.hypot(m.x - ax, m.y - ay) >= 34) continue;
    m.left -= by;
    m.d.style.opacity = Math.max(0.12, m.left / 5);
    if (m.left <= 0) { m.d.remove(); sfx.pop(); fxAt(x, y, ['✨'], 2, 'spark'); }
  }
  mudSpots = mudSpots.filter((m) => m.left > 0);
}
function soapMove(x, y, ax, ay) {
  moveTool(x, y);
  soak();
  floatFx(x, y, '', care.has('bubble0') ? 'soap pic' + (Math.random() < 0.4 ? ' big' : '') : 'soap');
  if (Math.random() < 0.3) sfx.bubble();
  scrub(x, y, ax, ay, 1);
  st.boost(S, 'clean', 0.8);
  renderStats();
  lather(ax, ay);
  if ((foamOn() >= FOAM_FULL || (!care.TUB && bath.moves > 50)) && !mudSpots.length) bath.soaped = true;
}
// the foam grows where she rubs, but never on his eyes and nose
function lather(ax, ay) {
  const n = foamOn();
  if (bath.moves % 5 === 0 && n < FOAM_MOST && Math.hypot((ax - 100) / 84, (ay - 118) / 96) < 1) {
    let fx = ax, fy = ay; const ex = (ax - 100) / 54, ey = (ay - 92) / 42, d = Math.hypot(ex, ey), put = (html, px, py) => ui.careFront.querySelector('.cr-foam')?.insertAdjacentHTML('beforeend', `<g class="cr-one" data-x="${px.toFixed(0)}" data-y="${py.toFixed(0)}">${html}</g>`);
    if (d < 1) { const k = d < 0.05 ? [0, 1] : [ex / d, ey / d]; fx = 100 + k[0] * 56; fy = 92 + k[1] * 46; }
    if (mudSpots.some((m) => Math.hypot(m.x - fx, m.y - fy) < 30)) return; // the mud that is left stays in sight
    put(care.foam(fx, fy, n), fx, fy);
    if (n + 1 >= 8 && !ui.careFront.querySelector('.cr-one:not(.gone) .cr-hat')) put(care.foamHat(), 100, 24);
    bath.rinsed = false;
  }
}
// a heap of foam goes: down with the water (gone) or off with the air (blown)
function foamGoes(ax, ay, up, down, wide, how) {
  for (const f of ui.careFront.querySelectorAll('.cr-one:not(.gone)')) {
    if (Math.abs(f.dataset.x - ax) < wide && f.dataset.y - ay > up && f.dataset.y - ay < down) { f.classList.add('gone', how); setTimeout(() => f.remove(), 900); }
  }
}
// the water: wherever it runs the foam slides down
function rinseMove(x, y, ax, ay) {
  moveTool(x, y - 34);
  soak();
  for (let i = 0; i < 2; i++) fxAt(x - 14 + Math.random() * 28, y - 6, ['💧'], 1, 'drop');
  if (bath.moves % 6 === 0) sfx.bubble();
  foamGoes(ax, ay, -30, 80, 34, 'down');
  scrub(x, y, ax, ay, 0.4);
  if (bath.moves > 8 && !foamOn() && !mudSpots.length) bath.rinsed = true;
}
// the hairdryer: he drips; where the warm air goes the wet locks dry, his ears fly, he gets rounder and rounder, and in the
// end he is a ball of fluff that shakes itself out
function hangDrops() {
  endDrops();
  wetSpots = [[36, 118], [164, 118], [62, 66], [140, 70], [66, 156], [134, 156], [100, 176]].map(([x, y]) => {
    const d = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    d.setAttribute('class', 'cr-wet'); d.innerHTML = care.wet(x, y); ui.props.appendChild(d);
    return { d, x, y, left: 4 };
  });
}
const drying = () => wetSpots.reduce((n, w) => n + (4 - w.left), 0) / (4 * wetSpots.length || 1);
function dryMove(x, y, ax, ay) {
  const side = ax < 100 ? -1 : 1; // it blows towards him from where she is
  tool.classList.add('held'); tool.style.translate = `${x}px ${y}px`; tool.style.rotate = '0deg'; tool.classList.toggle('flip', side < 0);
  if (bath.moves % 4 === 0) { sfx.dryer(); fxAt(x - side * 46, y - 14, ['💨'], 1, 'spark'); }
  ui.lucky.classList.toggle('wind-r', side > 0); ui.lucky.classList.toggle('wind-l', side < 0);
  clearTimeout(windT); windT = setTimeout(() => ui.lucky.classList.remove('wind-l', 'wind-r'), 260);
  if (bath.moves % 9 === 0) setTemp(pick(['laugh', 'happy', 'grin']), 900);
  const mx = ax - side * 26;
  if (foamOn()) { foamGoes(mx, ay, -44, 44, 44, side > 0 ? 'blown-l' : 'blown-r'); if (bath.moves % 3 === 0) floatFx(x - side * 60, y, '', 'soap pic big'); }
  for (const w of wetSpots) if (w.left > 0 && Math.hypot(w.x - mx, w.y - ay) < 40) { w.left--; w.d.style.opacity = 0.25 + w.left * 0.19; if (!w.left) { w.d.remove(); sfx.pop(); } }
  if (!wetSpots.length) return;
  ui.lucky.style.setProperty('--fluff', drying().toFixed(2));
  if (wetSpots.every((w) => !w.left)) { bath.wet = false; bath.dried = true; if (!mudSpots.length && !foamOn()) bath.rinsed = true; }
}
const endDrops = () => { wetSpots.forEach((w) => w.d.remove()); wetSpots = []; };
function endDry() { clearTimeout(windT); endDrops(); ui.lucky.classList.remove('wetfur', 'wind-l', 'wind-r'); ui.lucky.style.removeProperty('--fluff'); }
// dry: a ball of fluff, a big shake, and fluff everywhere; then it is time for the brush
function fluffball() {
  hop(ui.lucky, 'fluffball', 2300); setTemp('surprised', 1500); sfx.puff();
  const ms = say(fresh(LUCKY.washFluff));
  setTimeout(() => {
    if (mode !== 'main') return;
    sfx.shake(); hop(ui.lucky, 'shakeOff', 1200); setTemp('laugh', 1600);
    const [x, y] = luckyPoint(0.5, 0.5);
    for (let i = 0; i < 9; i++) floatFx(x + Math.random() * 180 - 90, y + Math.random() * 90 - 50, '', `soap pic fluffbit${i % 2 ? ' big' : ''}`);
  }, 2350);
  if (!S.bathFact) { S.bathFact = true; setTimeout(() => toast(`<b>💡 ${tr('didYouKnow')}</b>${bi(BATH_FACT)}`, 7000), 4200); }
  if (!(st.today(S).careKinds || []).includes('brush')) setTimeout(() => {
    if (mode !== 'main' || ask || sheetOpen || modalOpen) return;
    const b = ui.actions.querySelector('.act[data-id="brush"]'); // his bar is open: the brush in it calls; else he offers it himself
    if (b) { b.classList.add('point'); setTimeout(() => b.classList.remove('point'), 8000); } else if (!careRow && !antics.busy()) offerThing(icon('brush', '🪮'), tr('brush'), () => { openCare(); startBrush(); }, 9000);
  }, 5200);
  return Math.max(ms, 3500);
}
const BATH_FACT = ['Настоящих кроликов не купают и не сушат феном: они умываются сами.', 'Real rabbits get no baths and no hairdryers: they wash themselves.'];

// a button outside the bar ends whatever care is on (only his few seconds of sleep in the nest are left in peace)
function leaveCare() {
  finishWash();
  finishBrush();
  if (mode === 'nest' && !nest.state()?.asleep) nest.end();
  if (mode === 'train' || mode === 'show') stopTraining();
  if (mode === 'shake') touch.stop();
  if (mode === 'checkup') endCheckup(false);
}
function finishWash() {
  if (mode !== 'wash') return;
  clearTimeout(washIdle); clearTimeout(bath.next);
  // soaped well: the rinse is done for her. dried: to the last drop, with nothing left on him
  const foam = foamOn(), well = bath.soaped || bath.rinsed || foam >= 6, dried = well && bath.dried && !foam && !mudSpots.length;
  mode = 'main'; bath = null;
  stepBack(2600);
  ui.scene.classList.remove('washing');
  ui.lucky.classList.remove('in-tub');
  dropTool(); endHow();
  endDry();
  if (care.TUB) { ui.careFront.classList.add('rinse'); surroundAway(foam ? 900 : 0); } // the foam runs down, the tub goes
  if (careRow === 'bath') showCareRow();
  mudSpots.forEach((m) => m.d.remove());
  mudSpots = [];
  ui.fx.querySelector('.duck')?.remove();
  if (!well) { say(fresh(LUCKY.careLater)); return; }
  S.pet.clean = Math.max(S.pet.clean, 98); st.boost(S, 'clean', 2);
  renderStats();
  const [x, y] = luckyPoint(0.5, 0.3);
  for (let i = 0; i < 5; i++) setTimeout(() => floatFx(x + Math.random() * 120 - 60, y + Math.random() * 60, '✨', 'spark'), i * 80);
  sfx.sparkle();
  setTemp('happy', 1500);
  stat('washes');
  award(addH(3, 'wash', 6));
  let ms = 0;
  // left wet: he shakes himself dry, and the screen gets splashed
  if (dried) ms = fluffball();
  else if (Math.random() < 0.5) {
    sfx.shake();
    hop(ui.lucky, 'shakeOff', 1200);
    screenDrops();
    ms = say(fresh(LUCKY.washShake));
  } else { // a towel over his ears for a moment
    if (care.has('towel')) setTimeout(() => { if (mode !== 'main') return; const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = care.towel(); ui.props.appendChild(g); setTimeout(() => g.remove(), 3000); }, 1500);
    ms = say(fresh(cleanBefore < 30 ? LUCKY.washDirty : LUCKY.clean));
  }
  careDone('wash', null, Math.max(2200, ms + 400));
}
// drops on the glass that run down and dry
function screenDrops() {
  const box = document.createElement('div');
  box.className = 'screen-drops';
  box.innerHTML = Array.from({ length: 9 }, (_, i) => `<i style="left:${8 + ((i * 37) % 84)}%;top:${10 + ((i * 53) % 60)}%;--d:${(i % 4) * 0.15}s;--s:${0.7 + (i % 3) * 0.3}"></i>`).join('');
  ui.scene.appendChild(box);
  setTimeout(() => box.remove(), 2800);
}

ui.scene.addEventListener('pointerdown', (e) => {
  if (mode === 'edit' && !drag && !e.target.closest('.pl, .edit-tools') && editSel >= 0) { editSel = -1; renderDecor(); }
  if (washDown === null || e.isPrimary) washDown = e.pointerId; // one finger holds the tool, a second one doesn't pull it over
  washMove(e);
});
ui.scene.addEventListener('pointermove', washMove);
ui.scene.addEventListener('pointerdown', (e) => brushMove(e));
ui.scene.addEventListener('pointermove', (e) => brushMove(e));
for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => { if (e.pointerId === washDown) washDown = null; });
window.addEventListener('blur', () => { washDown = null; });

// ---------- caring for Lucky: the 🐰 Lucky button ----------
// It turns the bottom bar into his care: feed, wash, brush, teach him tricks. Each day he has one wish (a riddle
// about food, a brushing, a bath), and doing it gives a bonus. Brushing makes fluff balls; every fifth one becomes a
// fluffy friend who sits by him.

const WISH_KINDS = ['food', 'brush', 'wash', 'nest'], WISH_FOODS = ['hay', 'clover', 'carrot', 'apple'];
const wishOf = () => ({ kind: WISH_KINDS[st.dayPick(S, 'wish', WISH_KINDS.length)], food: WISH_FOODS[st.dayPick(S, 'wishFood', WISH_FOODS.length)] });
let careRow = null, careIdle = 0;

const CARE_ITEMS = [
  ['feed', '🥕', () => showFoodRow()],
  ['wash', '🫧', () => startWash()],
  ['brush', '🪮', () => startBrush()],
  ['nest', '🪺', () => startNest()],
  ['ball', '🎾', () => { buildActions(); mind.ball(false); }],
  ['train', '🎯', () => openTraining()],
];

function wishHintLine() {
  const w = wishOf();
  return w.kind === 'food' ? LUCKY.wishHint.food[w.food] : LUCKY.wishHint[w.kind];
}

// point: the button that would help now (he is too tired or too hungry to play)
function openCare(point = '') {
  const T0 = st.today(S);
  showCareRow();
  if (point) { ui.actions.querySelector(`.act[data-id="${point}"]`)?.classList.add('point'); return; }
  // the first time each day he tells her his wish (a riddle when it's food)
  if (!T0.wishDone && !T0.wishSaid) { T0.wishSaid = true; st.save(S); say(fresh(wishHintLine())); }
}

function showCareRow() {
  careRow = 'care';
  const T0 = st.today(S), w = wishOf();
  ui.actions.classList.add('care-row');
  ui.actions.classList.remove('train-row');
  ui.actions.innerHTML = `<button class="act back" data-id="back"><span class="a-ico">◀</span><span class="a-name">${tr('back')}</span></button>`
    + CARE_ITEMS.map(([id, e]) => `<button class="act ${!T0.wishDone && (w.kind === 'food' ? 'feed' : w.kind) === id ? 'wish' : ''}" data-id="${id}"><span class="a-ico">${e}</span><span class="a-name">${tr(id === 'feed' ? 'feed' : id)}</span></button>`).join('');
  bindCareRow((id) => (id === 'back' ? buildActions() : CARE_ITEMS.find(([x]) => x === id)[2]()));
}

function showFoodRow() {
  careRow = 'food';
  const T0 = st.today(S);
  ui.actions.innerHTML = `<button class="act back" data-id="back"><span class="a-ico">◀</span><span class="a-name">${tr('back')}</span></button>`
    + FOODS.map((f) => `<button class="act food-act" data-id="${f.id}"><span class="a-ico">${f.emoji}</span><span class="a-name">${L(f.name)}</span>${f.treat ? `<i class="treat">★${Math.max(0, 3 - T0.treats)}</i>` : ''}</button>`).join('');
  bindCareRow((id) => { if (byHand.at > Date.now() - 400) return; if (id === 'back') showCareRow(); else feed(FOODS.find((f) => f.id === id)); });
  ui.actions.querySelectorAll('.food-act').forEach((b) => byHand(b, FOODS.find((f) => f.id === b.dataset.id)));
  // the riddle again, if food is today's wish and she hasn't heard it lately
  if (wishOf().kind === 'food' && !T0.wishDone && Date.now() - (showFoodRow.saidAt || 0) > 60e3) { showFoodRow.saidAt = Date.now(); say(fresh(wishHintLine())); }
}

// left alone the bar goes back to the usual one (Lucky lives his own life only then)
function careIdles(ms = 40e3) {
  clearTimeout(careIdle);
  careIdle = setTimeout(() => { if (!careRow || careRow === 'story') return; if (mode === 'main' && !byHand.held) buildActions(); else careIdles(10e3); }, ms);
}
function bindCareRow(fn) {
  ui.actions.querySelectorAll('.act').forEach((b) => {
    b.onclick = () => {
      if (mode === 'wash' && careRow === 'bath') { sfx.tap(); fn(b.dataset.id); return; } // her tools
      if (mode === 'brush' && b.dataset.id === 'brush') { sfx.tap(); showHow(BRUSH_HOW, 1900); brushIdles(13000); return; } // she has it in her hand
      finishWash();
      finishBrush();
      if (mode === 'show') { if (b.dataset.id === 'back') stopTraining(); return; } // the show: only ◀
      if (mode === 'train') { if (b.dataset.id === 'back') stopTraining(); else fn(b.dataset.id); return; } // the clicker
      if (mode !== 'main') return;
      sfx.tap();
      careIdles();
      fn(b.dataset.id);
    };
  });
  careIdles();
}

// A kind of care done today (for the plan: two different ones); his wish granted: a bonus. Returns true for the wish.
function careDone(kind, food = null, delay = 0) {
  const T0 = st.today(S);
  T0.careKinds ||= [];
  if (!T0.careKinds.includes(kind)) T0.careKinds.push(kind);
  const w = wishOf();
  const granted = !T0.wishDone && w.kind === (kind === 'feed' ? 'food' : kind) && (kind !== 'feed' || food === w.food);
  if (granted) {
    T0.wishDone = true;
    stat('wishes');
    setTimeout(() => {
      setTemp('stars', 2600);
      hop(ui.lucky, 'binky');
      heartsBurst(...luckyPoint(0.5, 0.2), 8);
      fxAt(...luckyPoint(0.5, 0.1), ['✨', '🌟'], 6, 'spark');
      sfx.levelup();
      if (mode === 'main') say(fresh(LUCKY.wishDone));
      award(addH(3, 'wish', 3));
      if (careRow === 'care') showCareRow();
    }, delay);
  }
  checkPlan(T0);
  st.save(S);
  return granted;
}

// ----- brushing -----
let brushAt = null, brushWrong = 0, brushTufts = 0, brushIdle = 0, brushLast = 0, brushBall = null, brushBallDone = false;

const BRUSH_HOW = [[0.5, 0.12], [0.5, 0.78], [0.5, 0.78]];
const brushTool = () => (pictureOf('🪮') ? `<img src="${pictureOf('🪮')}" alt="" draggable="false" style="width:64px">` : '');
function startBrush() {
  leaveMain('brush');
  comeNear(60e3, 1.2);
  brushAt = null; brushWrong = 0;
  brushTufts = 0;
  brushBallDone = false;
  ui.scene.classList.add('brushing');
  setTimeout(() => { if (mode === 'brush' && !tool) { takeTool(brushTool()); showHow(BRUSH_HOW, 1900); } }, 1100); // beside him, when he is here and near
  brushBall = document.createElement('div');
  brushBall.className = 'fluff-ball';
  brushBall.innerHTML = care.img('fluff1', '', 64);
  ui.scene.appendChild(brushBall);
  fluffDots();
  say(fresh(LUCKY.brushHint));
  brushIdles(13000);
}
function brushIdles(ms) {
  clearTimeout(brushIdle);
  brushIdle = setTimeout(() => {
    if (mode !== 'brush') return;
    say(fresh(LUCKY.brushHint));
    showHow(BRUSH_HOW, 1900);
    brushIdle = setTimeout(finishBrush, 11000);
  }, ms);
}

function brushMove(e) {
  if (mode !== 'brush' || e.pointerId !== washDown) return;
  const now = Date.now();
  if (now - brushLast < 70) return;
  brushLast = now;
  const lr = ui.lucky.getBoundingClientRect();
  if (e.clientX < lr.left || e.clientX > lr.right || e.clientY < lr.top || e.clientY > lr.bottom) return;
  const [x, y] = sceneXY(e), was = brushAt;
  endHow();
  if (!tool) takeTool(brushTool());
  moveTool(x, y);
  brushAt = { x, y, now };
  brushIdles(8000);
  if (!was || now - was.now > 400) return; // the brush was only put on
  // along the fur, downwards: that is how the loose hair comes off. The other way it only ruffles him
  const dx = x - was.x, dy = y - was.y;
  if (dy < 3 || Math.abs(dx) > dy * 2) {
    if (dy < -4 && ++brushWrong === 9) { brushWrong = 0; setTemp('surprised', 900); hop(ui.lucky, 'wiggle', 700); say(fresh(LUCKY.brushWrong)); showHow(BRUSH_HOW, 1900); }
    return;
  }
  brushWrong = Math.max(0, brushWrong - 1);
  // a tuft of fluff flies off into the ball
  const t = document.createElement('i');
  t.className = 'fluff-tuft';
  if (care.has('fluff0')) { t.classList.add('pic'); t.innerHTML = care.img('fluff' + (brushTufts % 2), '', 26); }
  ui.fx.appendChild(t);
  const b = brushBall.getBoundingClientRect(), sc = ui.scene.getBoundingClientRect(), bx = b.left - sc.left + b.width / 2, by = b.top - sc.top + b.height / 2;
  t.animate([{ transform: `translate(${x}px, ${y}px) scale(1)` }, { transform: `translate(${(x + bx) / 2}px, ${Math.min(y, by) - 40}px) scale(.9)`, offset: 0.5 }, { transform: `translate(${bx}px, ${by}px) scale(.4)` }],
    { duration: 700, easing: 'ease-in-out' }).onfinish = () => t.remove();
  if (Math.random() < 0.35) sfx.puff();
  brushTufts++;
  if (brushTufts % 8 === 0) { setTemp('happy', 1400); sfx.purr(); }
  st.boost(S, 'clean', 0.8);
  brushBall.style.setProperty('--n', Math.min(1, brushTufts / 26));
  renderStats();
  if (brushTufts >= 26 && !brushBallDone) fluffBallDone();
}

// how many balls there are till the next fluffy friend
function fluffDots(born = false) {
  let el = ui.scene.querySelector('.fluff-dots');
  if (!el) { el = document.createElement('div'); el.className = 'fluff-dots'; ui.scene.appendChild(el); }
  const n = born ? 5 : (S.fluff || 0) % 5;
  el.innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? 'on' : ''}">${care.img('fluff1', '', 24)}</i>`).join('') + `<b>→</b><span class="${born ? 'born' : ''}">${art.fluffy(0)}</span>`;
}
// a whole ball of fluff: every fifth becomes a fluffy friend
function fluffBallDone() {
  brushBallDone = true;
  S.fluff = (S.fluff || 0) + 1;
  brushBall.classList.add('done');
  sfx.pop();
  sfx.sparkle();
  const born = S.fluff % 5 === 0;
  if (born) { S.fluffy = (S.fluffy || 0) + 1; stat('fluffies'); }
  say(fresh(born ? LUCKY.fluffyBorn : LUCKY.brushBall));
  fluffDots(born);
  st.save(S);
  fluffBallDone.born = born;
  fluffBallDone.t = setTimeout(() => finishBrush(true), 1400);
}

function finishBrush(said = false) {
  if (mode !== 'brush') return;
  clearTimeout(brushIdle);
  clearTimeout(fluffBallDone.t);
  mode = 'main';
  stepBack(2600);
  if (fluffBallDone.born) { fluffBallDone.born = false; renderFluffies(true); }
  ui.scene.classList.remove('brushing');
  dropTool();
  const ball = brushBall;
  brushBall = null;
  if (ball) { ball.classList.add('away'); setTimeout(() => ball.remove(), 600); }
  endHow();
  const dots = ui.scene.querySelector('.fluff-dots'); setTimeout(() => dots?.remove(), 1200);
  if (brushTufts < 8) { if (said !== true) say(fresh(LUCKY.careLater)); return; }
  st.boost(S, 'fun', 6);
  renderStats();
  setTemp('happy', 1800);
  stat('brushes');
  award(addH(3, 'brush', 6));
  st.today(S).shine = true;
  applyShine();
  const ms = said !== true ? say(fresh(LUCKY.brushDone)) : 0;
  const wished = careDone('brush', null, Math.max(2400, ms + 400, typeof said === 'number' ? said + 400 : 0));
  if (!wished) setTimeout(() => toast(`<b>💡 ${tr('didYouKnow')}</b>${bi(pick(BRUSH_FACTS))}`, 6000), 2600);
}
const BRUSH_FACTS = [
  ['Вислоухих кроликов расчёсывают раз в неделю, а когда они линяют — каждый день.', 'Lop bunnies need brushing once a week, and every day when they moult.'],
  ['Кролики линяют весной и осенью: старая шёрстка уступает место новой.', 'Bunnies moult in spring and autumn: old fur makes way for new.'],
  ['Кролики умываются сами, как кошки, но много шерсти им глотать нельзя — поэтому их расчёсывают.', "Bunnies groom themselves like cats, but they mustn't swallow too much fur, so we brush them."],
];

// after a brushing his fur shines for the rest of the day
function applyShine() { ui.lucky.classList.toggle('shiny', !!st.today(S).shine); }

// the fluffy friends (up to three) sit by Lucky; a tap makes one hop
function renderFluffies(fresh2 = false) {
  let box = ui.scene.querySelector('.fluffies');
  const n = Math.min(3, S.fluffy || 0);
  if (!n) { box?.remove(); return; }
  if (!box) {
    box = document.createElement('div');
    box.className = 'fluffies';
    ui.scene.appendChild(box);
    box.addEventListener('click', (e) => { const f = e.target.closest('.fluffy'); if (!f || mode !== 'main') return; hop(f, 'hop'); sfx.squeak(); const r = f.getBoundingClientRect(), sc = ui.scene.getBoundingClientRect(); heartsBurst(r.left - sc.left + r.width / 2, r.top - sc.top, 2); });
  }
  box.innerHTML = Array.from({ length: n }, (_, i) => `<button class="fluffy f${i} ${fresh2 && i === n - 1 ? 'born' : ''}" aria-label="fluffy">${art.fluffy(i)}</button>`).join('');
}

// ----- the nest: his own bed (nest.js). It gives energy (the only care that does), up to three naps a day -----
const nest = createNest({
  S: () => S, ui, hop, setTemp, luckyPoint, floatFx, hearts: heartsBurst, tr, L, icon: (id, e) => icon(id, e),
  mode: () => mode, wide: () => isWide, leaveMain: () => leaveMain('nest'), comeNear, stepBack, surround, surroundAway,
  say: (list) => say(fresh(list)), toast: (html) => toast(html, 3500), save: () => st.save(S),
  goTo: () => { openCare(); startNest(); },
  love: () => mind.taste().bed, found: () => mind.foundBed(),
  tired: () => (turbo() ? '' : strict() && (st.today(S).naps || 0) >= 3 ? 'enough' : S.pet.energy >= 90 && !(wishOf().kind === 'nest' && !st.today(S).wishDone) ? 'fresh' : ''),
  // he has slept: the ring of his energy fills
  slept: (told) => {
    const T0 = st.today(S);
    T0.naps = (T0.naps || 0) + 1;
    stat('naps');
    st.boost(S, 'energy', 25);
    renderStats();
    const ring = ui.stats.querySelector('[data-k="energy"]');
    if (ring) hop(ring, 'filled', 1800);
    award(addH(2, 'nest', 6));
    st.save(S);
    careDone('nest', null, Math.max(3800, told + 400));
  },
  rest: () => { if (mode === 'nest') mode = 'main'; showCareRow(); },
});
function startNest() { nest.open(); }

// ----- teaching tricks: clicker training, the way real bunnies learn -----
// Lucky tries all sorts of things; she taps Click right when he does the trick they are learning. Five good clicks
// and he knows it: he shows it now and then by himself, and in his show.
const TRICKS = [
  { id: 'spin', cls: 'pirouette', ms: 800, name: ['Кружок', 'Spin'] },
  { id: 'jump', cls: 'starjump', ms: 800, name: ['Прыжок', 'Star jump'] },
  { id: 'highfive', cls: 'highfive', ms: 1000, name: ['Дай пять', 'High five'] },
  { id: 'bow', cls: 'bow', ms: 1500, name: ['Поклон', 'Bow'] },
  { id: 'stand', cls: 'stretchUp', ms: 1600, name: ['Столбик', 'Stand up'] },
  { id: 'roll', cls: 'roll', ms: 1400, name: ['Кувырок', 'Roll'] },
];
const DECOYS = [['groom', 1600], ['sniff', 1500], ['look', 1500], ['tilt', 1400], ['thump', 600]];
const TRICK_STEPS = 5, TRAINS_PER_DAY = 5;
const trickOf = () => TRICKS.find((t) => ((S.tricks || {})[t.id] || 0) < TRICK_STEPS);
const learnedTricks = () => TRICKS.filter((t) => ((S.tricks || {})[t.id] || 0) >= TRICK_STEPS);
let train = null;

function showTrainRow() {
  careRow = 'train';
  const t = trickOf(), n = t ? (S.tricks || {})[t.id] || 0 : TRICK_STEPS;
  ui.actions.classList.add('care-row', 'train-row');
  ui.actions.innerHTML = `<button class="act back" data-id="back"><span class="a-ico">◀</span><span class="a-name">${tr('back')}</span></button>
    <button class="act clicker ${!train && t && (st.today(S).trains || 0) >= TRAINS_PER_DAY && !turbo() ? 'resting' : ''}" data-id="click"><span class="a-ico">🔔</span><span class="a-name">${tr('click')}${t ? ` · ${L(t.name)}` : ''} <b class="dots">${t ? '●'.repeat(n) + '○'.repeat(TRICK_STEPS - n) : '★'}</b></span></button>
    ${learnedTricks().length ? `<button class="act" data-id="show"><span class="a-ico">🎪</span><span class="a-name">${tr('show')}</span></button>` : ''}
    <button class="act" data-id="shake"><span class="a-ico">🤝</span><span class="a-name">${tr('shake')}</span></button>`;
  // the big button is the clicker during a training, and starts the next one between them
  bindCareRow((id) => (id === 'back' ? showCareRow() : id === 'shake' ? (dropTraining(), mode === 'main' && touch.shakes()) : id === 'show' ? (dropTraining(), learnedTricks().length > 2 ? showPlan() : startShow()) : train ? clickerTap() : openTraining()));
}

function openTraining() {
  const T0 = st.today(S), t = trickOf();
  showTrainRow();
  if (!t) { say(fresh(LUCKY.allTricks)); return; }
  if ((T0.trains || 0) >= TRAINS_PER_DAY && !turbo()) { say(fresh(LUCKY.trainTired)); return; }
  leaveMain('train');
  // eight moves, the trick among them three or four times (never first)
  const moves = Array.from({ length: 8 }, () => null);
  const spots = shuffle([1, 2, 3, 4, 5, 6, 7]).slice(0, 3 + (Math.random() < 0.5 ? 1 : 0));
  spots.forEach((i) => { moves[i] = 'trick'; });
  train = { t, moves, i: 0, win: null, clicked: false, good: 0, missedSaid: false, timer: 0 };
  const ms = say(fresh(LUCKY.trainHint[t.id]));
  if (!S.trainedOnce) { S.trainedOnce = true; setTimeout(() => toast(`<b>💡 ${tr('didYouKnow')}</b>${bi(TRAIN_FACT)}`, 6000), 400); }
  train.timer = setTimeout(nextMove, Math.max(1800, ms + 300));
}
const TRAIN_FACT = ['Настоящих кроликов тоже учат трюкам: щелчок кликера и маленькое лакомство.', 'Real bunnies learn tricks too: a click of a clicker and a tiny treat.'];

function nextMove() {
  if (!train || mode !== 'train') return;
  lowerPaw();
  // the trick went by without a click
  if (train.win && !train.clicked && !train.missedSaid) { train.missedSaid = true; say(fresh(LUCKY.trainMiss)); }
  if (train.i >= train.moves.length) return endTraining();
  const m = train.moves[train.i++];
  train.clicked = false;
  if (m === 'trick') {
    const five = train.t.id === 'highfive', ms = five ? 2600 : train.t.ms + 650; // the paw waits for her hand
    if (five) { ui.lucky.classList.add('up-r'); setTimeout(() => { if (train?.win) touch.ring(); }, 160); } else hop(ui.lucky, train.t.cls, train.t.ms + 100);
    train.win = { from: Date.now(), to: Date.now() + ms };
    // the very first time the bell shows by itself what "right when he does it" is
    const bell = !(S.tricks || {})[train.t.id] && ui.actions.querySelector('.clicker');
    if (bell) { bell.classList.add('now'); setTimeout(() => bell.classList.remove('now'), ms); }
    train.timer = setTimeout(nextMove, five ? 3000 : 1900 + Math.random() * 400);
    return;
  } else {
    const [cls, ms] = pick(DECOYS);
    hop(ui.lucky, cls, ms);
    if (cls === 'thump') sfx.thump();
    train.win = null;
  }
  train.timer = setTimeout(nextMove, 1900 + Math.random() * 400);
}

const lowerPaw = () => { ui.lucky.classList.remove('up-r'); touch.noRings(); };
// onHim: she tapped Lucky himself; in the right moment it is as good as the bell, at any other just a pat
function clickerTap(onHim = false) {
  if (!train || mode !== 'train') return;
  if (onHim && !(train.win && !train.clicked && Date.now() <= train.win.to)) { sfx.pop(); return; }
  if (!onHim) sfx.note(1568);
  const now = Date.now();
  if (train.win && !train.clicked && now >= train.win.from && now <= train.win.to) {
    train.clicked = true;
    train.good++;
    if (train.t.id === 'highfive') { touch.noRings(); touch.slap('r', train.good); setTimeout(lowerPaw, 420); }
    S.tricks ||= {};
    S.tricks[train.t.id] = ((S.tricks[train.t.id] || 0) + 1);
    antics.fly('🥕', [ui.scene.clientWidth / 2, ui.scene.clientHeight + 10], luckyPoint(0.5, 0.56), 500, { arc: 60, size: 26 });
    setTimeout(() => { setTemp('eat', 900); sfx.crunch(); }, 500);
    heartsBurst(...luckyPoint(0.5, 0.2), 3);
    if (train.good === 1 || Math.random() < 0.3) say(fresh(LUCKY.trainGood));
    st.save(S);
    if (S.tricks[train.t.id] >= TRICK_STEPS) { clearTimeout(train.timer); train.learned = true; train.timer = setTimeout(() => endTraining(true), 1200); }
    else showTrainRow();
    return;
  }
  // a click at the wrong moment: he wonders what that was for
  setTemp('ok', 900);
  hop(ui.lucky, 'tilt', 1400);
  if (Math.random() < 0.5) say(fresh(LUCKY.trainNo));
}

function endTraining(learned = !!train?.learned) {
  if (!train) return;
  lowerPaw();
  clearTimeout(train.timer);
  const t = train.t, good = train.good, T0 = st.today(S);
  train = null;
  if (mode === 'train') mode = 'main';
  if (good) T0.trains = (T0.trains || 0) + 1;
  if (good) stat('trainings');
  st.boost(S, 'fun', 8);
  st.boost(S, 'energy', -5);
  renderStats();
  if (good) award(addH(2 + Math.min(4, good), 'train', 8));
  if (learned) {
    stat('tricks');
    confetti();
    sfx.fanfare();
    setTemp('stars', 2600);
    setTimeout(() => hop(ui.lucky, t.cls, t.ms + 100), 300);
    say(fresh(LUCKY.trickLearned[t.id]));
  } else say(fresh(LUCKY.trainDone));
  careDone('train', null, 2600);
  st.save(S);
  if (careRow === 'train') showTrainRow();
}

// ◀ in the middle of a training: it ends, what was learned stays
function stopTraining() {
  if (mode === 'show') { endShow(); return showCareRow(); }
  dropTraining();
  showCareRow();
}
function dropTraining() {
  // left before the trick came by even once: it doesn't count (no hearts, the day's trainings stay)
  if (train) lowerPaw();
  if (train && !train.good && !train.moves.slice(0, train.i).includes('trick')) { clearTimeout(train.timer); train = null; if (mode === 'train') mode = 'main'; }
  if (train) endTraining();
}

// The show: every trick he knows, one after another, with music and confetti at the end
let show = null;
// She is the director: which tricks, in what order (from three tricks on)
const TRICK_PIC = { spin: '🌀', jump: '⭐', highfive: '🖐️', bow: '🎩', stand: '📏', roll: '🎳' };
function showPlan() {
  careRow = 'show';
  const known = learnedTricks(), plan = [];
  ui.actions.classList.remove('train-row');
  ui.actions.innerHTML = `<button class="act back" data-id="back"><span class="a-ico">◀</span><span class="a-name">${tr('back')}</span></button>`
    + known.map((t) => `<button class="act" data-id="${t.id}"><span class="a-ico">${TRICK_PIC[t.id]}</span><span class="a-name">${L(t.name)}</span></button>`).join('')
    + `<button class="act off" data-id="go"><span class="a-ico">🎬</span><span class="a-name">${tr('start')}</span></button>`;
  const line = () => careSteps(Array.from({ length: 5 }, (_, i) => (plan[i] ? TRICK_PIC[plan[i].id] : '·')), 5), go = ui.actions.querySelector('[data-id="go"]');
  line();
  say(fresh(LUCKY.showPlan));
  bindCareRow((id) => {
    if (id === 'back') { careSteps(null); return showTrainRow(); }
    if (id === 'go') { if (plan.length < 3) { say(fresh(LUCKY.showNeed)); return; } careSteps(null); return startShow([...plan]); }
    if (plan.length >= 5) return;
    const t = known.find((k) => k.id === id);
    plan.push(t); line();
    hop(ui.lucky, t.cls, t.ms + 100); sfx.note(523 + plan.length * 60);
    go.classList.toggle('off', plan.length < 3); go.classList.toggle('go', plan.length >= 3);
  });
}
function startShow(list = learnedTricks()) {
  if (!list.length || mode !== 'main') return;
  leaveMain('show');
  show = { timers: [] };
  const ms0 = say(fresh(LUCKY.showStart));
  let at = Math.max(1600, ms0 + 200);
  show.timers.push(setTimeout(hideBubble, at - 100)); // the stage is his
  list.forEach((t) => { show.timers.push(setTimeout(() => { hop(ui.lucky, t.cls, t.ms + 100); sfx.note(523 + Math.random() * 400); }, at)); at += t.ms + 700; });
  show.timers.push(setTimeout(() => { confetti(); sfx.fanfare(); setTemp('laugh', 2000); heartsBurst(...luckyPoint(0.5, 0.2), 8); say(fresh(LUCKY.showEnd)); const T0 = st.today(S); if (!T0.showDone) { T0.showDone = true; award(addH(3, 'train', 8)); } stat('shows'); endShow(); }, at));
}
// her applause during the show
ui.scene.addEventListener('pointerdown', (e) => { if (mode !== 'show') return; fxAt(...sceneXY(e), [pick(['👏', '👏', '⭐', '💗'])], 1, 'spark'); sfx.pop(); });
function endShow() {
  if (!show) return;
  show.timers.forEach(clearTimeout);
  show = null;
  if (mode === 'show') mode = 'main';
  if (careRow === 'show') showTrainRow();
}

// ----- the weekly check-up -----
// Once a week a doctor's bag turns up in the scene. The check-up is four small steps, each with a real fact: the scales,
// the teeth (a tap on his nose), the ears, the heart (a tap on his chest). Never an illness. A health card at the end.
const CHECKUP_DAYS = 6;
const checkupDue = () => S.level >= 3 && (!S.checkupAt || Date.now() - S.checkupAt >= CHECKUP_DAYS * 864e5);
const CHECKUP_STEPS = [
  { id: 'scale', icon: '⚖️', parts: null },
  { id: 'teeth', icon: '🦷', parts: ['nose'] },
  { id: 'ears', icon: '🔦', parts: ['ear'] },
  { id: 'heart', icon: '🩺', parts: ['body', 'tummy'] },
];
let checkup = null;

// the bag: once a session at most, after a couple of minutes of play
function maybeCheckupBag(now) {
  if (!checkupDue() || mode !== 'main' || dogHere || sheetOpen || modalOpen || ask || antics.busy() || !userActive() || S.session.activeMs < 120e3 || ui.scene.querySelector('.checkup-bag') || maybeCheckupBag.shownAt > now - 10 * 60e3 || !pace.may(3, { id: 'bag' })) return;
  maybeCheckupBag.shownAt = now;
  const b = document.createElement('button');
  b.className = 'checkup-bag';
  b.setAttribute('aria-label', 'check-up');
  b.innerHTML = icon('stethoscope', '🩺');
  b.onclick = (e) => { e.stopPropagation(); if (mode !== 'main') return; sfx.tap(); b.remove(); startCheckup(); };
  ui.scene.appendChild(b);
  sfx.pop();
  if (!chainQ.length) say(fresh(LUCKY.checkup.bag), 'lucky', { auto: true });
}

function startCheckup() {
  leaveMain('checkup');
  checkup = { step: 0, weight: (18 + st.dayPick(S, 'w', 3)) / 10 };
  ui.scene.classList.add('checking');
  checkupRow(); // its own row at once (◀ works during the intro)
  const ms = say(fresh(LUCKY.checkup.intro));
  setTimeout(() => checkupStep(0), Math.max(1500, ms + 200));
}

function checkupRow() {
  const s = CHECKUP_STEPS[checkup.step];
  ui.actions.classList.add('care-row', 'train-row');
  ui.actions.innerHTML = `<button class="act back" data-id="back"><span class="a-ico">◀</span><span class="a-name">${tr('back')}</span></button>
    <button class="act clicker checkup-act" data-id="step"><span class="a-ico">${s.icon}</span><span class="a-name">${tr('checkupStep')} <b class="dots">${'●'.repeat(checkup.step)}${'○'.repeat(CHECKUP_STEPS.length - checkup.step)}</b></span></button>`;
  ui.actions.querySelector('[data-id="back"]').onclick = () => { sfx.tap(); endCheckup(false); };
  ui.actions.querySelector('[data-id="step"]').onclick = () => { sfx.tap(); say(fresh(LUCKY.checkup[s.id])); };
}

// n: the step this call is for (a late timer for a step already done does nothing)
function checkupStep(n = 0) {
  if (!checkup || mode !== 'checkup' || checkup.step !== n) return;
  const s = CHECKUP_STEPS[n];
  if (!s) return;
  checkup.ready = true; // taps count from the moment he asks
  checkupRow();
  say(fresh(LUCKY.checkup[s.id]));
  vetSpot(s);
  if (s.id === 'scale') {
    const sc = document.createElement('button');
    sc.className = 'vet-scale';
    sc.innerHTML = '<span class="vs-num">0.0</span>';
    sc.onclick = (e) => { e.stopPropagation(); if (checkup?.step === 0) checkupScale(sc); };
    ui.scene.appendChild(sc);
  }
}

// a ring shows where to tap
const VET_AT = { teeth: [0.5, 0.5], ears: [0.16, 0.5], heart: [0.5, 0.74] };
function vetSpot(s) {
  ui.scene.querySelector('.vet-spot')?.remove();
  const at = s && VET_AT[s.id];
  if (!at) return;
  const el = document.createElement('i'), [x, y] = luckyPoint(...at);
  el.className = 'vet-spot'; el.style.left = x + 'px'; el.style.top = y + 'px';
  ui.scene.appendChild(el);
}

function checkupScale(sc) {
  checkup.step = 0.5; // busy
  checkup.ready = false;
  hop(ui.lucky, 'bigjump', 1100);
  sfx.boing();
  const num = sc.querySelector('.vs-num'), w = checkup.weight;
  let v = 0;
  const t = setInterval(() => {
    v = Math.min(w, v + 0.1);
    num.textContent = v.toFixed(1);
    sfx.tick();
    if (v >= w) { clearInterval(t); sc.classList.add('done'); sfx.ding(); checkupNext('scaleDone', 900); setTimeout(() => sc.remove(), 3200); }
  }, 130);
}

function checkupNext(doneKey, delay = 300) {
  setTimeout(() => {
    if (!checkup) return;
    const ms = say(fresh(LUCKY.checkup[doneKey]));
    const n = Math.floor(checkup.step) + 1;
    checkup.step = n;
    if (n >= CHECKUP_STEPS.length) setTimeout(() => endCheckup(true), Math.max(1800, ms + 300));
    else setTimeout(() => checkupStep(n), Math.max(1800, ms + 300));
  }, delay);
}

// in a training a tap on him in the right moment is as good as the bell (and for a high five it is the whole point)
ui.lucky.addEventListener('pointerdown', (e) => { if (mode !== 'train' || !train) return; e.stopPropagation(); clickerTap(true); }, true);
ui.lucky.addEventListener('pointerdown', (e) => {
  if (mode !== 'checkup' || !checkup) return;
  e.stopPropagation();
  const s = CHECKUP_STEPS[checkup.step];
  if (!s || !s.parts || !checkup.ready) return;
  const part = partOf(e.target), [x, y] = sceneXY(e), ring = luckyPoint(...VET_AT[s.id]);
  if (!s.parts.includes(part) && Math.hypot(x - ring[0], y - ring[1]) > 40) { hop(ui.lucky, 'tilt', 1400); setTemp('ok', 900); sfx.pop(); vetSpot(s); ui.scene.querySelector('.vet-spot')?.classList.add('here'); if (Date.now() - (checkup.said || 0) > 5000) { checkup.said = Date.now(); say(fresh(LUCKY.checkup[s.id])); } return; }
  vetSpot(null);
  checkup.step += 0.5; // busy until the line
  checkup.ready = false;
  if (s.id === 'teeth') { setTemp('laugh', 2200); fxAt(...luckyPoint(0.5, 0.6), ['✨', '🦷'], 4, 'spark'); sfx.sparkle(); checkupNext('teethDone', 400); }
  else if (s.id === 'ears') { antics.popUp('🔦', x, y - 10, 1800, 34, 'pop-stay'); setTemp('happy', 1800); sfx.chime(); checkupNext('earsDone', 500); }
  else { antics.popUp('🩺', x, y, 2600, 38, 'pop-stay'); [0, 230, 520, 750, 1040, 1270].forEach((d) => setTimeout(() => sfx.drum(), d)); fxAt(x, y - 20, ['💗'], 3, 'spark'); checkupNext('heartDone', 1400); }
}, true);

function endCheckup(complete) {
  if (!checkup) return;
  const w = checkup.weight;
  checkup = null;
  ui.scene.classList.remove('checking');
  ui.scene.querySelector('.vet-scale')?.remove();
  vetSpot(null);
  if (mode === 'checkup') mode = 'main';
  buildActions();
  if (!complete) { maybeCheckupBag.shownAt = Date.now() - 8 * 60e3; return; } // the bag comes again in a couple of minutes
  S.checkupAt = Date.now();
  stat('checkups');
  st.save(S);
  showModal({ art: luckyPic({ face: 'hearts', wear: S.wear }), title: tr('checkupTitle'), text: tr('checkupText', { w: String(w).replace('.', S.lang === 'ru' ? ',' : '.') }),
    buttons: [{ label: tr('hooray'), onClick: () => { sfx.happy(); setTimeout(() => say(fresh(LUCKY.checkup.done)), 300); } }] });
  award(addH(5, 'checkup', 5));
  careDone('checkup');
}

// ---------- looking round ----------
// Lucky's eyes follow her finger. A finger drawn across the picture (not across him or a thing being dragged) turns the
// camera; he waits, and it comes back to him by itself. While she strokes him the camera comes nearer.
let look = null, nearUntil = 0;
ui.scene.addEventListener('pointerdown', (e) => {
  if (drag || (look && look.id !== e.pointerId)) return; // a second finger does nothing
  life.lookAt(e.clientX, e.clientY);
  look = (mode === 'main' || mode === 'edit') && !e.target.closest('.lucky, .dog, button:not(.st-toy), .choices, .pl') ? { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, t: Date.now(), ground: !e.target.closest('[data-tap], .bubble, .surprise, .frog, .mind-ball, .mind-thing') } : null;
  if (e.target.closest('.lucky')) {
    const r = ui.lucky.getBoundingClientRect();
    life.push((e.clientX - r.left) / r.width - 0.5, 0.35);
    if (mode === 'main') comeNear(2600);
  }
});
ui.scene.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && !e.buttons && mode !== 'main') return;
  life.lookAt(e.clientX, e.clientY);
  if (!look || look.id !== e.pointerId || drag) return;
  const dx = e.clientX - look.x;
  if (!look.on && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(e.clientY - look.y) * 1.4) look.on = true;
  if (look.on) { life.pan(dx, mode === 'edit'); look.x = e.clientX; }
});
const endLook = () => { look = null; };
// a tap on the ground (not on a thing): he comes there
ui.scene.addEventListener('pointerup', (e) => {
  const d = look, r = ui.scene.getBoundingClientRect();
  look = null;
  if (d && d.ground && !d.on && mode === 'main' && !stories.running() && Date.now() - d.t < 450 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 14 && e.clientY - r.top > r.height * 0.52) mind.come(e);
});
ui.scene.addEventListener('pointercancel', endLook);
// the camera close to Lucky for a while: a cuddle, a wash, a brush
function comeNear(ms, k = 1.13) {
  life.home();
  life.zoom(k, 6);
  stepBack(ms);
}
// and away from him again: in ms, or when he is no longer looked after
function stepBack(ms) {
  nearUntil = Date.now() + ms;
  clearTimeout(comeNear.t);
  comeNear.t = setTimeout(function back() { const left = nearUntil - Date.now(); if (left > 30) { comeNear.t = setTimeout(back, left); return; } if (['wash', 'brush', 'nest', 'checkup'].includes(mode)) { comeNear.t = setTimeout(back, 1200); return; } life.zoom(1, 0); }, ms);
}

// ---------- taps ----------

let tapCount = 0, tapTimes = [], earTimes = [], tickledAt = 0, answeredAt = 0;
const partOf = (t) => (ui.lucky.classList.contains('chase') ? 'tail' // while he runs round after his tail, any touch is about it
  : t.closest('.nose') ? 'nose' : t.closest('.ear') ? 'ear' : t.closest('.feet') ? 'feet' : t.closest('.paw') ? (ui.lucky.classList.contains('hidenose') ? 'nose' : 'paw') // his paws are over his nose
  : t.closest('.tail') ? 'tail' : t.closest('.tummy') ? 'tummy' : t.closest('.head') ? 'head' : 'body');

// Taps on Lucky: what happens depends on where and how (tap, double tap, long press, stroke, swipe).
// How he answers is tricks.js (several ways for each, now and then a rare big trick); here is what it means for the game.
gestures(ui.lucky, (t) => (mode === 'main' ? ui.lucky : null), (kind, _el, p) => {
  if (mode !== 'main') return;
  const part = partOf(p.target);
  if (kind === 'press') { tapWait = true; try { return luckyPress(part, p); } finally { tapWait = false; } }
  if (kind === 'double') { clearTimeout(tapWord); tapWord = 0; } // the single tap's word gives way
  if (antics.luckyTap() || ask || Date.now() - answeredAt < 700) return;
  // in the middle of a scene or a trick he only shows he felt it (moves of his own would clash with it)
  if (antics.busy()) { if (kind !== 'tap') feltIt(p); return; }
  if (kind === 'tap' && part === 'nose') noseTap();
  if (kind === 'double' && Date.now() - tickledAt > 200) luckyDouble(part);
  if (kind === 'long') luckyLong(part);
  if (kind === 'stroke') stroke(p);
  if (kind === 'swipe') swipe(p);
}, { stroke: true, swipe: true });
ui.scene.addEventListener('contextmenu', (e) => e.preventDefault()); // long presses are gestures here

function feltIt(p) {
  sfx.pop();
  heartsBurst(...sceneXY(p), 2);
  st.boost(S, 'fun', 1);
  renderStats();
}

// the front paws are small: a tap close to them is meant for them
const nearPaws = (p) => { const [x, y] = sceneXY(p), [px, py] = luckyPoint(0.5, 0.84), w = ui.lucky.offsetWidth; return Math.abs(x - px) < w * 0.17 && Math.abs(y - py) < w * 0.11; };
function luckyPress(part, p) {
  if (/tummy|feet|body/.test(part) && nearPaws(p)) part = 'paw';
  if (antics.luckyTap()) return; // found him hiding, or his trick wants the tap (the statue laughs, the grin comes back)
  if (ask?.touch) { if (!p.second) touchAnswer(p); return; }
  if (ask) { sfx.pop(); hop(ui.lucky); heartsBurst(...sceneXY(p), 2); return; }
  if (antics.busy()) { if (!p.second) feltIt(p); return; }
  if (part === 'ear') { ears(); return; }
  if (part === 'nose') return; // a tap sneezes, a double tap boops
  // Many quick taps: tickling
  const now = Date.now();
  tapTimes.push(now);
  while (tapTimes.length && now - tapTimes[0] > 3000) tapTimes.shift();
  if (tapTimes.length >= 6) { tapTimes = []; tickledAt = now; if (!maybeIdiom('fastTaps', 0.3)) tickle(); return; }
  if (p.second) return; // the second tap of a double tap
  if (part === 'paw' && tapTimes.length < 4 && now - tickledAt > 1500) { touch.fives(); return; } // a five at once, and the paw stays up for more (not a paw that flails while she tickles him)
  // feet and tail: a giggle, a wag
  if (part === 'feet' || part === 'tail') {
    if (part === 'tail') mind.tail();
    const w = tricks.touch('tap', part, p);
    if (w.say) antics.line(w.say, w.chain ? 1 : part === 'feet' ? 0.5 : 0.7, w.chain ? 6000 : 15000);
    st.boost(S, 'fun', 2);
    renderStats();
    return;
  }
  pet(part, p);
}

function pet(part, p) {
  const [x, y] = sceneXY(p);
  // Sulks when he badly needs something (except joy: petting is exactly what helps)
  const need = st.lowestNeed(S.pet);
  if (tier() === 'low' && LUCKY.sulk[need] && S.pet[need] < 30 && Math.random() < 0.35) { sulk(need); return; }
  sfx.pop();
  const w = tricks.touch('tap', part, p); // a pat, a clap, a wave, a wink… or now and then a rare trick
  heartsBurst(x, y - 20);
  st.boost(S, 'fun', 3);
  tapCount++;
  if (tapCount % 3 === 0) award(addH(1, 'pet', 8));
  // every other tap a word (a rare trick and the helicopter ears say their own)
  if (w.chain) { if (w.say) antics.line(w.say, 1, 6000); } else if (tapCount % 2 === 1 && !w.special && w.key !== 'heli') {
    const own = w.say ? antics.line(w.say, 0.8, 15000) : part === 'head' ? antics.line('pat', 0.5, 20000) : part === 'tummy' ? antics.line('giggle', 0.7, 20000) : 0;
    if (!own) say(fresh(byTier(LUCKY.tapLow, LUCKY.tap, LUCKY.tapMax)));
  }
  renderStats();
}

// A tap on his nose: usually a sneeze, sometimes one that never comes, or three in a row
function noseTap() {
  const w = tricks.touch('tap', 'nose');
  if (w.say) say(fresh(w.say));
}

const BINKY_LIKE = ['binky', 'backflip', 'ninjajump', 'starjump', 'spin'];
function luckyDouble(part) {
  if (part === 'ear') return; // ear taps count towards the helicopter
  const w = tricks.touch('double', part);
  if (w.say) antics.line(w.say, w.key === 'binky' ? 1 : 0.9, w.key === 'binky' ? 0 : 12000);
  if (part === 'tummy') { st.boost(S, 'fun', 2); renderStats(); }
  if (BINKY_LIKE.includes(w.key)) stat('binkies');
}

function luckyLong(part) {
  const w = tricks.touch('long', part);
  if (part === 'ear') {
    setTemp('happy', 2500);
    hop(ui.lucky, 'melt');
    sfx.purr();
    heartsBurst(...luckyPoint(0.25, 0.35), 4);
    st.boost(S, 'fun', 4);
    award(addH(1, 'pet', 8));
    antics.line('earRub', 1, 10000);
  } else if (part === 'nose') antics.line(w.say || 'kiss', 1, 10000);
  else if (part === 'tummy') {
    heartsBurst(...luckyPoint(0.5, 0.7), 5);
    st.boost(S, 'fun', 4);
    if (w.say) antics.line(w.say, 1, 20000);
  } else if (part === 'feet') thump();
  else if (part === 'tail' || part === 'paw') { if (w.say) antics.line(w.say, 1, 15000); st.boost(S, 'fun', 2); }
  else { hug(w); return; }
  renderStats();
}

// Two quick thumps: that's how bunnies warn each other
function thump() {
  setTemp('ok', 900);
  hop(ui.lucky, 'thump');
  sfx.thump();
  const [x, y] = luckyPoint(0.5, 0.95);
  fxAt(x, y, ['💨'], 3, 'spark');
  // the thump gives Tali a fright ("Eek! Who's knocking?"); without him Lucky explains it
  const dogEl = dogHere && ui.dog.querySelector('.dog-body');
  if (dogEl) setTimeout(() => { hop(dogEl, 'hop'); sfx.bark(); say(fresh(DOG.thumped), 'dog'); }, 300);
  else antics.line('thump', 0.9);
}

// Stroking Lucky with a finger: he purrs (bunnies really do, by gently grinding their teeth), melts, stretches…
function stroke(p) {
  const w = tricks.touch('stroke', partOf(p.target), p);
  const [x, y] = sceneXY(p);
  heartsBurst(x, y, 3);
  st.boost(S, 'fun', 3);
  stat('strokes');
  const liked = mind.stroked(partOf(p.target)); // his favourite spot
  if (liked) antics.line(liked, 1, 9000); else if (w.say) antics.line(w.say, 0.9, 10000);
  renderStats();
}

// A quick fling across him: up he jumps, down he goes flat as a pancake, sideways he slides
function swipe(p) {
  const w = tricks.touch('swipe', 'body', p);
  if (w.say) antics.line(w.say, 0.8, 12000);
  st.boost(S, 'fun', 2);
  renderStats();
}

function sulk(need) {
  sfx.note(196);
  hop(ui.lucky, 'sulk');
  setTemp('sad', 1500);
  say(fresh(LUCKY.sulk[need]));
}

// A long press: a hug (or one of its other ways: a bunny loaf, a cosy doze, melting with love)
function hug(w = { key: 'hug' }) {
  const [x, y] = luckyPoint(0.5, 0.35);
  if (w.key === 'hug') { sfx.happy(); hop(ui.lucky, 'hug'); setTemp('happy', 1800); }
  heartsBurst(x, y, 7);
  st.boost(S, 'fun', 5);
  award(addH(1, 'pet', 8));
  if (w.key === 'hug') {
    // now and then the hug is so tight he gets squashed: "Oof! Too tight!"
    const tight = Math.random() < 0.12;
    say(fresh(tight ? LUCKY.antics.squeeze : byTier(LUCKY.hugLow, LUCKY.hug, LUCKY.hugMax)));
    if (tight) setTimeout(() => { if (mode === 'main' && !antics.busy()) { hop(ui.lucky, 'squash', 700); heartsBurst(x, y, 6); sfx.boing(); } }, 900);
  } else if (!w.special) say(fresh(w.say || byTier(LUCKY.hugLow, LUCKY.hug, LUCKY.hugMax)));
  stat('hugs');
  renderStats();
}

function binky(silent = false) {
  sfx.sparkle();
  hop(ui.lucky, 'binky');
  setTemp('laugh', 1400);
  const [x, y] = luckyPoint(0.5, 0.2);
  for (let i = 0; i < 4; i++) setTimeout(() => floatFx(x + Math.random() * 100 - 50, y, '✨', 'spark'), i * 90);
  if (!silent) say(fresh(LUCKY.binky));
  stat('binkies');
}

function ears() {
  const now = Date.now();
  earTimes.push(now);
  while (earTimes.length && now - earTimes[0] > 2500) earTimes.shift();
  // Three quick ear taps: helicopter ears
  if (earTimes.length >= 3) { earTimes = []; helicopter(); return; }
  sfx.tap();
  setTemp('laugh', 900); // face first: Safari doesn't animate SVG parts re-rendered after the class was added
  ui.lucky.querySelectorAll('.ear').forEach((x) => hop(x, 'wiggle'));
  react('ears', LUCKY.ears);
}

function sneeze() {
  setTemp('sleep', 500);
  sfx.note(880);
  setTimeout(() => {
    sfx.sneeze();
    hop(ui.lucky, 'sneeze');
    setTemp('laugh', 1400);
    const [x, y] = luckyPoint(0.5, 0.45);
    fxAt(x, y, ['💨', '✨', '💫'], 5, 'spark');
    say(fresh(LUCKY.sneeze));
    stat('sneezes');
  }, 450);
}

function helicopter() {
  sfx.whirr();
  // Face first, then the effect: Safari doesn't start CSS animations on SVG parts that are
  // re-rendered after the class was added, so the ears would stay still on iPhone.
  setTemp('laugh', 2400);
  hop(ui.lucky, 'heli');
  say(fresh(LUCKY.heli));
}

function tickle() {
  sfx.happy();
  hop(ui.lucky, 'roll');
  setTemp('laugh', 2200);
  const [x, y] = luckyPoint(0.5, 0.4);
  heartsBurst(x, y, 6);
  fxAt(x, y, ['😂', '💕'], 3, 'spark');
  st.boost(S, 'fun', 6);
  award(addH(1, 'pet', 8));
  // sometimes he laughs so much he flops over: "That's it… I fell over laughing!"
  const flop = Math.random() < 0.2;
  say(fresh(flop ? LUCKY.antics.flopLaugh : LUCKY.tickle));
  if (flop) setTimeout(() => { if (mode === 'main') hop(ui.lucky, 'flop', 2600); }, 1400);
  stat('tickles');
  renderStats();
}

// When happy, Lucky sometimes chases his tail
function chaseTail() {
  hop(ui.lucky, 'chase');
  setTemp('laugh', 2200);
  sayAuto(fresh(LUCKY.tail));
}

// Need cues: flies when dirty, a rumbling tummy when hungry
let nextRumbleAt = 0;
function needCues(now) {
  const dirty = mode === 'main' && S.pet.clean < 30;
  let flies = ui.scene.querySelector('.flies');
  if (dirty && !flies) { flies = document.createElement('div'); flies.className = 'flies'; flies.innerHTML = '<span>🪰</span><span>🪰</span>'; ui.scene.appendChild(flies); }
  if (!dirty && flies) flies.remove();
  if (mode === 'main' && S.pet.hunger < 25 && userActive() && now > nextRumbleAt && now >= busyUntil && !antics.busy() && !sheetOpen && !modalOpen) {
    nextRumbleAt = now + 80e3 + Math.random() * 50e3;
    hop(ui.lucky, 'rumble');
    sfx.rumble();
    const [x, y] = luckyPoint(0.5, 0.75);
    floatFx(x, y, '〰️', 'spark');
  }
}

// ---------- scene: tappable details ----------

function fxAt(x, y, list, n, cls) {
  for (let i = 0; i < n; i++) setTimeout(() => floatFx(x + Math.random() * 60 - 30, y + Math.random() * 20, pick(list), cls), i * 70);
}

// Tappable details of the worlds live in antics.js

// Now and then a visitor flies by and can be caught. Who comes depends on the world (and the time of day);
// each one has its own way of flying and its own ending, and a rare one now and then.
const VISITORS = [
  { e: '🦋', w: 3, in: 'garden dojo candy irish castle beach', path: 'flutter', end: ['nose', 'ear', 'circle', 'miss', 'family'] },
  { e: '🐞', w: 2, in: 'garden irish dojo castle', path: 'flutter', end: ['spots'] },
  { e: '🐝', w: 2, in: 'garden candy irish castle', path: 'zigzag', end: ['bee'] },
  { e: '🐦', w: 2, in: 'garden irish winter castle dojo', path: 'glide', end: ['sing', 'feather'], flip: true },
  { e: '🐠', w: 3, in: 'beach', path: 'jump', end: ['splash', 'release'], flip: true },
  { e: '❄️', w: 3, in: 'winter', path: 'fall', end: ['tongue', 'flakes'] },
  { e: '🌠', w: 3, in: 'space', path: 'streak', end: ['wish', 'starhead'] },
  { e: '🛸', w: 2, in: 'space', path: 'glide', end: ['alien', 'beam'] },
  { e: '🪁', w: 1, in: 'garden beach irish dojo castle', path: 'float', end: ['kite'] },
  { e: '🎈', w: 1, in: 'garden candy beach irish castle', path: 'rise', end: ['pop', 'ride'] },
  { e: '🍬', w: 3, in: 'candy', path: 'float', end: ['sweet', 'lolly'] },
  { e: '🦉', w: 1.5, in: 'garden irish winter castle dojo', path: 'glide', end: ['owl'], evening: true, flip: true },
  { e: '🦄', w: 0.15, in: 'all', path: 'glide', end: ['unicorn'], flip: true },
  { e: '🐉', w: 0.15, in: 'dojo castle space winter', path: 'glide', end: ['dragon'], flip: true },
  // the guests of the worlds after level 30 (js/zones)
  ...ZONES.flatMap((z) => (z.visitors || []).map((v) => ({ ...v, in: z.id }))),
  // a world's second place has its own guests instead of the world's (no kites in the dojo hall)
  ...LOCATIONS.flatMap((l) => (l.visitors || []).map((v) => ({ ...v, in: l.id }))),
];
const FLIGHT = { flutter: 11000, zigzag: 7000, glide: 9000, streak: 3200, jump: 2600, fall: 9000, float: 13000, rise: 10000 };
// holiday visitors come in every world from their stage on
const HOLIDAY_VISITORS = {
  halloween: [{ e: '🦇', w: 3, path: 'zigzag', end: ['batloop'], stage: 2 }, { e: '👻', w: 2, path: 'float', end: ['ghostboo'], stage: 3 }],
  christmas: [{ e: '❄️', w: 2, path: 'fall', end: ['tongue', 'flakes'], stage: 2 }, { e: '🎅', w: 2, path: 'glide', end: ['santa'], stage: 3 }],
  newyear: [{ e: '🎈', w: 3, path: 'rise', end: ['pop', 'ride'], stage: 3 }, { e: '❄️', w: 1, path: 'fall', end: ['tongue', 'flakes'], stage: 3 }],
  birthday: [{ e: '🎈', w: 3, path: 'rise', end: ['pop', 'ride'], stage: 3 }, { e: '🦄', w: 1, path: 'glide', end: ['unicorn'], stage: 4, flip: true }],
  valentine: [{ e: '💌', w: 3, path: 'float', end: ['love'], stage: 3 }, { e: '👼', w: 2, path: 'glide', end: ['cupid'], stage: 3, flip: true }],
  patrick: [{ e: '🍀', w: 3, path: 'flutter', end: ['luck'], stage: 2 }],
  easter: [{ e: '🐣', w: 3, path: 'jump', end: ['chick'], stage: 2 }, { e: '🦋', w: 2, path: 'flutter', end: ['nose', 'ear', 'circle', 'family'], stage: 2 }],
  songkran: [{ e: '💧', w: 3, path: 'fall', end: ['soak'], stage: 3 }, { e: '🦋', w: 2, path: 'flutter', end: ['nose', 'ear', 'circle', 'family'], stage: 3 }],
  ukraine: [{ e: '🕊️', w: 2, path: 'glide', end: ['dove'], stage: 3, flip: true }, { e: '🐝', w: 2, path: 'zigzag', end: ['bee'], stage: 3 },
    { e: '🦋', w: 2, path: 'flutter', end: ['nose', 'ear', 'circle', 'family'], stage: 3 }],
};

// A flight path as keyframes in % of the scene, a little different every time
function flightPath(kind) {
  const right = Math.random() < 0.5, x0 = right ? -12 : 112, x1 = right ? 112 : -12, y = 18 + Math.random() * 28;
  const at = (t) => x0 + (x1 - x0) * t;
  const k = (x, yy) => ({ left: x + '%', top: yy + '%' });
  const n = 9, a = 5 + Math.random() * 8;
  switch (kind) {
    case 'zigzag': return { right, frames: Array.from({ length: 11 }, (_, i) => k(at(i / 10), y + (i % 2 ? a : -a))) };
    case 'glide': return { right, frames: Array.from({ length: 6 }, (_, i) => k(at(i / 5), y - Math.sin((i / 5) * Math.PI) * a)) };
    case 'streak': return { right, frames: [k(x0, 4 + Math.random() * 8), k(x1, 30 + Math.random() * 12)] };
    case 'jump': { const x = 20 + Math.random() * 60, d = right ? 14 : -14; return { right, frames: [k(x, 64), k(x + d / 2, 42), k(x + d, 64), k(x + d * 1.5, 48), k(x + d * 2, 66)] }; }
    case 'fall': { const x = 15 + Math.random() * 70; return { right, frames: Array.from({ length: 8 }, (_, i) => k(x + Math.sin(i) * 6, -8 + i * 13)) }; }
    case 'rise': { const x = 15 + Math.random() * 70; return { right, frames: Array.from({ length: 7 }, (_, i) => k(x + Math.sin(i) * 7, 96 - i * 18)) }; }
    case 'float': return { right, frames: Array.from({ length: 7 }, (_, i) => k(at(i / 6), y + Math.sin(i * 1.3) * a)) };
    default: return { right, frames: Array.from({ length: n }, (_, i) => k(at(i / (n - 1)), y + Math.sin(i * 1.7) * a + (i % 3 === 1 ? -3 : 0))) }; // flutter
  }
}

let nextVisitorAt = Date.now() + 100e3, lastVisitor = '';
function maybeVisitor(now) {
  if (now < nextVisitorAt || mode !== 'main' || sheetOpen || modalOpen || ask || !userActive() || !(nextVisitorAt === 0 || pace.may(1))) return;
  nextVisitorAt = now + 150e3 + Math.random() * 120e3;
  const evening = st.minutesToBed(now, S.settings) <= 120;
  const holiday = (EV && HOLIDAY_VISITORS[EV.id] || []).filter((v) => EV.stage >= v.stage).map((v) => ({ ...v, in: 'all' }));
  const pool = [...VISITORS, ...holiday].filter((v) => (v.in === 'all' || v.in.split(' ').includes(sceneKey())) && (!v.evening || evening) && v.e !== lastVisitor);
  let r = Math.random() * pool.reduce((sum, v) => sum + v.w, 0);
  const v = pool.find((x) => (r -= x.w) < 0) || pool[0];
  if (!v) return;
  lastVisitor = v.e;
  const b = document.createElement('button');
  b.className = 'visitor';
  if (v.html) b.innerHTML = v.html; // a guest drawn by its world (the jungle's toucan: there is no emoji for it)
  else b.textContent = v.e;
  const { right, frames } = flightPath(v.path);
  if (v.flip && right) b.style.transform = 'scaleX(-1)';
  ui.scene.appendChild(b);
  const ms = FLIGHT[v.path];
  b.animate(frames, { duration: ms, easing: v.path === 'streak' || v.path === 'jump' ? 'ease-in-out' : 'linear', fill: 'forwards' });
  if (v.e === '👻') antics.kit.dark(ms); // a ghost going by: the scene goes dim
  b.onclick = (e) => {
    e.stopPropagation();
    const [x, y] = sceneXY(e);
    b.remove();
    if (v.e === '👻') antics.undark(); // the ghost is caught: the light comes back
    sfx.sparkle();
    fxAt(x, y, ['✨', '💖'], 6, 'spark');
    award(addH(1, 'bug', 5));
    stat('bugs');
    if (!antics.visitor(pick(v.end), x, y)) say(fresh(LUCKY.butterfly));
  };
  setTimeout(() => b.remove(), ms + 200);
}

// Quiet moments: now and then a trick he has learned
let nextFidgetAt = Date.now() + 90e3;
function maybeFidget(now) {
  if (now < nextFidgetAt || mode !== 'main' || sheetOpen || modalOpen || ask || chainQ.length || !windowActive() || now - lastInput < 12e3 || now < busyUntil) return;
  const known = learnedTricks();
  if (!known.length || antics.busy() || !pace.may(0)) return;
  nextFidgetAt = now + 140e3 + Math.random() * 110e3;
  const t = pick(known); // a trick she taught him, all by himself (the rest of what he does is mind.js)
  mind.wait(t.ms + 4000);
  hop(ui.lucky, t.cls, t.ms + 100);
  if (Math.random() < 0.4 && pace.may(1)) setTimeout(() => say(fresh(LUCKY.trickSelf)), t.ms + 200);
}

// Daily surprise: a present appears after a few minutes of play
function maybeSurprise(now, T0) {
  if (T0.surprise || ask || mode !== 'main' || sheetOpen || modalOpen || antics.busy() || !userActive() || S.session.activeMs < 150e3 || ui.scene.querySelector('.surprise:not(.own), .gift') || !pace.may(3, { id: 'surprise' })) return;
  showSurprise();
}
function showSurprise() {
  const b = document.createElement('button');
  b.className = 'surprise';
  b.textContent = pick(EV && EV.stage >= 3 ? EV.gift : ['🎁', '🎁', '🎁', '🧺', '📦', '💝']);
  const box = ui.scene.getBoundingClientRect(), free = (p) => !document.elementFromPoint(box.left + ((p + 5) / 100) * box.width, box.top + box.height * 0.87)?.closest('.pl, [data-tap], .own-bed, .lucky, .dog, button');
  const spots = [16, 21, 26, 66, 71, 76].sort(() => Math.random() - 0.5), left = spots.find(free) ?? spots[0];
  b.style.left = left + '%';
  b.onclick = (e) => {
    e.stopPropagation();
    const day = st.today(S);
    if (day.surprise) { b.remove(); return; }
    if (mode !== 'main' || modalOpen) return; // it waits
    day.surprise = true;
    b.remove();
    stat('surprises');
    const g = rollGift(0.35, 0.1);
    showModal({ custom: (host, done) => revealGift(host, { title: tr('surpriseTitle'), rewards: [g], line: LUCKY.levelUp }, done) });
    st.save(S);
  };
  ui.scene.appendChild(b);
  // it pops up, floats down on a parachute, is dropped by a bird or dug up from the ground
  const how = pick(['pop', 'sky', 'bird', 'dig']);
  const r = ui.scene.getBoundingClientRect(), x = (left / 100) * r.width, gy = r.height * 0.9;
  if (how === 'sky') {
    const chute = document.createElement('span');
    chute.className = 'chute';
    chute.textContent = '🪂';
    b.appendChild(chute);
    b.animate([{ bottom: '105%' }, { bottom: '5%' }], { duration: 2800, easing: 'ease-out' }).onfinish = () => chute.remove();
  } else if (how === 'bird') {
    // while a holiday is on someone else brings it: a bat, Santa, a chick…
    const bird = (EV && EV.stage >= 3 && HOLIDAY_CARRIER[EV.id]) || '🐦';
    antics.fly(bird, [-40, r.height * 0.2], [x, r.height * 0.25], 1000, { size: 34 });
    setTimeout(() => antics.fly(bird, [x, r.height * 0.25], [r.width + 40, r.height * 0.1], 1000, { size: 34 }), 1000);
    b.animate([{ bottom: '75%', opacity: 0 }, { bottom: '75%', opacity: 1, offset: 0.4 }, { bottom: '5%' }], { duration: 1900, easing: 'ease-in' });
  } else if (how === 'dig') {
    b.animate([{ transform: 'translateX(-50%) translateY(70px) scale(.3)' }, { transform: 'translateX(-50%) translateY(-12px) scale(1.1)', offset: 0.7 }, { transform: 'translateX(-50%)' }], { duration: 1100, easing: 'ease-out' });
    fxAt(x, gy, ['💨', '🌱'], 6, 'spark');
    sfx.puff();
  }
  if (!maybeIdiom('surprise', 0.35)) sayAuto(fresh(LUCKY.surprise));
}

// ---------- today's plan: a clear 'that's all for today' ----------

const PLAN = [
  ['care', '🐰', (T0) => (T0.careKinds || []).length >= 2, () => openCare()],
  ['wish', '✨', (T0) => !!T0.wishDone, () => openCare()],
  ['mission', '🥷', (T0) => T0.missionDone, () => openDojo()],
  ['phrase', '💬', (T0) => T0.phraseSeen, () => comics.open()],
];

function renderPlan(T0) {
  const html = PLAN.map(([id, e, done]) => `<i class="${done(T0) ? 'on' : ''}">${e}</i>`).join('');
  if (html !== renderPlan.last) { renderPlan.last = html; $('#plan').innerHTML = html; }
}

function checkPlan(T0) {
  renderPlan(T0);
  if (T0.planDone || !PLAN.every(([, , done]) => done(T0)) || mode !== 'main' || modalOpen || sheetOpen || antics.busy()) return;
  T0.planDone = true;
  stat('plans');
  st.save(S);
  confetti();
  sfx.levelup();
  showModal({ art: '<div class="big-emoji">🌟</div>', title: tr('planDone'), text: '+5 💗', buttons: [{ label: tr('hooray'), onClick: () => setTimeout(() => maybeIdiom('planDone', 0.7), 300) }] });
  award(addH(5, 'plan', 5));
  setTimeout(() => say(fresh(LUCKY.planDone)), 400);
}

// What he needs, in words: each ring with its name and what helps it
const NEED_HELP = { hunger: 'feed', fun: 'play', clean: 'wash', energy: 'nest' };
function openNeeds() {
  const html = `<div class="needs">${Object.keys(STAT_ICONS).map((k) => { const v = Math.round(S.pet[k]); return `<button class="need ${v < 35 ? 'low' : ''}" data-k="${k}" style="--v:${v}"><span class="nd-i">${icon(k, STAT_ICONS[k])}</span><span class="nd-t"><b>${tr(k)}</b><span class="nd-bar"><i></i></span></span><span class="nd-go">${tr(NEED_HELP[k])} ›</span></button>`; }).join('')}</div>
    <button class="book-open ${mind.book().fresh ? 'new' : ''}"><span class="bo-i">${icon('book', '📖')}</span><span class="nd-t"><b>${tr('bookTitle')}</b><small>${mind.book().known + stories.list().filter((m) => m.at).length} / ${mind.book().all + stories.ids.length}</small></span><span class="nd-go">›</span></button>`;
  openSheet(tr('luckyBtn'), html, (root) => { root.querySelector('.book-open').onclick = () => { sfx.tap(); openBook(); }; root.querySelectorAll('.need').forEach((b) => {
    b.onclick = () => { sfx.tap(); closeSheet(); if (b.dataset.k === 'fun') return openPlay(); openCare(); setTimeout(() => ui.actions.querySelector(`.act[data-id="${NEED_HELP[b.dataset.k]}"]`)?.click(), 350); };
  }); });
}

// What I know about Lucky: his tastes and the language of his body; what she hasn't found yet says where to look
// what she has, and only the next few of the rest: the book is no wall of question marks
const few = (list, has, n) => [...list.filter(has), ...list.filter((x) => !has(x)).slice(0, n)];
const more = (list, has, n) => { const k = list.filter((x) => !has(x)).length - n; return k > 0 ? `<p class="muted center bk-more">${tr('bookMore', { n: k })}</p>` : ''; };
function openBook() {
  const b = mind.book();
  b.seen();
  renderTop();
  const html = `<div class="bk-stage"><div class="lucky bk">${luckyPic({ face: 'happy', wear: S.wear })}</div></div>
    <h3 class="bk-h">${tr('bookPages')} <i>${b.pages.filter((p) => p.known).length} / ${b.pages.length}</i></h3>
    <div class="bk-list">${few(b.pages, (p) => p.known, 3).map((p) => `<div class="bk-page ${p.known ? 'on' : ''}"><span class="bk-e">${p.known ? p.e : '?'}</span><div>${p.known ? `${bi(p.text)}<p class="bk-tip">🐇 ${L(p.tip)}</p>` : `<b>${L(p.name)}</b><p class="bk-how">${L(p.how)}</p>`}</div></div>`).join('')}</div>${more(b.pages, (p) => p.known, 3)}
    <h3 class="bk-h">${tr('bookMoments')} <i>${stories.list().filter((m) => m.at).length} / ${stories.list().length}</i></h3>
    <div class="bk-moments">${few(stories.list(), (m) => m.at, 3).map((m) => `<div class="bk-moment ${m.at ? 'on' : ''}"><span>${m.at ? m.e : '?'}</span><b>${m.at ? L(m.name) : ''}</b><small>${m.at ? new Date(m.at + 'T12:00').toLocaleDateString('en-IE', { day: 'numeric', month: 'long' }) : ''}</small></div>`).join('')}</div>
    ${(S.finds || []).length ? `<h3 class="bk-h">${tr('bookFinds')} <i>${S.finds.length}</i></h3><div class="bk-finds">${S.finds.map((e) => `<span>${e}</span>`).join('')}</div>` : ''}
    ${(S.photos || []).length ? `<h3 class="bk-h">${tr('bookPhotos')} <i>${S.photos.length}</i></h3><div class="bk-photos">${[...S.photos].reverse().map((p) => `<figure>${photoArt(p)}<figcaption>${new Date(p.at + 'T12:00').toLocaleDateString('en-IE', { day: 'numeric', month: 'long' })}</figcaption></figure>`).join('')}</div>` : ''}
    <h3 class="bk-h">${tr('bookSigns')} <i>${b.signs.filter((x) => x.known).length} / ${b.signs.length}</i></h3>
    <p class="muted center">${tr('bookHint')}</p>
    <div class="bk-signs">${b.signs.map((x) => `<button class="bk-sign ${x.known ? 'on' : ''}" data-id="${x.id}"><b>${x.known ? L(x.name) : '?'}</b><small>${x.known ? L(x.yes) : `👀 ${tr('bookShow')}`}</small></button>`).join('')}</div>`;
  openSheet('📖 ' + tr('bookTitle'), html, (root) => {
    const who = root.querySelector('.lucky');
    root.querySelectorAll('.bk-sign').forEach((c) => { c.onclick = () => {
      const x = b.signs.find((y) => y.id === c.dataset.id);
      sfx.tap();
      root.querySelector('.bk-stage').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      who.innerHTML = luckyPic({ face: x.face, wear: S.wear });
      hop(who, x.cls, x.ms);
      // one she doesn't know yet: the move is the clue, what it means she finds out with him
      if (x.known) speak(speechText(x.yes[1]), 'en', 'lucky'); else toast(`👀 ${tr('bookClue')}`, 4000);
    }; });
  });
}

function openPlan() {
  const T0 = st.today(S);
  const html = `<p class="muted center">${tr('planHint')}</p><div class="plan-list">${PLAN.map(([id, e, done]) => `
    <button class="plan-item ${done(T0) ? 'on' : ''}" data-id="${id}"><span class="pi-e">${e}</span><b>${tr('plan_' + id)}</b><span class="pi-c">${done(T0) ? '✅' : '›'}</span></button>`).join('')}</div>
    ${T0.planDone ? `<p class="done-note center">🌟 ${tr('planDone')}</p>` : ''}`;
  openSheet('📋 ' + tr('planTitle'), html, (root) => root.querySelectorAll('.plan-item:not(.on)').forEach((b) => {
    b.onclick = () => { sfx.tap(); closeSheet(); PLAN.find(([id]) => id === b.dataset.id)[3](); };
  }));
}

// ---------- Lucky's questions with answer choices ----------
// Lucky's lines are voiced; the child's answers are text only (English with a small translation).

const ASK_EVERY = 5 * 60e3;
// what kind of question comes how often: for an older child more "would you rather", quizzes and little stories,
// fewer easy guesses, and no "tap my nose"
const ASK_WEIGHTS = { guess: 1.5, pref: 2, wyr: 3, quiz: 3, mood: 0.5, touch: 0, story: 2 };
let ask = null, lastAskAt = Date.now(), askTimer = 0;
const recentAsks = [];

const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);
const canAsk = () => mode === 'main' && !sheetOpen && !modalOpen && userActive() && Date.now() >= busyUntil && !chainQ.length && !ask && !antics.busy();

function pickAsk() {
  const T0 = st.today(S);
  const pool = ASKS.filter((a) => !recentAsks.includes(a.id) && !(a.kind === 'story' && T0.story && !turbo()));
  const w = (a) => ASK_WEIGHTS[a.kind] ?? 1;
  let x = Math.random() * pool.reduce((sum, a) => sum + w(a), 0);
  return pool.find((a) => w(a) > 0 && (x -= w(a)) < 0) || pool.find((a) => w(a) > 0) || pool[0];
}

function choicesHtml(opts) {
  const noEmoji = (t) => t.replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, '');
  return opts.map((o, i) => `<button class="choice" data-i="${i}"><b>${fill(o[1], 'en')}</b>${S.settings.translate ? `<small>${noEmoji(fill(o[0], 'ru'))}</small>` : ''}</button>`).join('');
}

// A question: the line stays until the child answers; choices are buttons under the bubble
function askQ(q, who, opts, onPick, { compact = false } = {}) {
  asked = [q, who];
  antics.end(); // Lucky walks back to his place above the choices
  say(q, who, { hold: true, forAsk: true });
  ui.choices.innerHTML = choicesHtml(opts) + '<button class="ask-x" aria-label="not now">✕</button>'; // she needn't answer
  ui.choices.querySelector('.ask-x').onclick = (e) => { e.stopPropagation(); sfx.tap(); cancelAsk(); say(fresh(LUCKY.careLater)); };
  ui.choices.className = 'choices' + (compact ? ' compact' : '') + (opts.length === 4 ? ' c4' : '');
  ui.choices.hidden = false;
  // Lucky moves up above the choices so he stays visible; on a short screen the choices go in two columns
  ui.scene.style.setProperty('--choicesH', ui.choices.offsetHeight + 'px');
  if (!compact && opts.length >= 3 && askRoom() < 110) {
    ui.choices.classList.add('compact');
    ui.scene.style.setProperty('--choicesH', ui.choices.offsetHeight + 'px');
  }
  fitAsk();
  ui.scene.classList.add('asking');
  ui.choices.querySelectorAll('.choice').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      if (b.disabled) return;
      sfx.tap();
      onPick(Number(b.dataset.i), b);
    };
  });
  clearTimeout(askTimer);
  askTimer = setTimeout(cancelAsk, 35000); // no answer: quietly remove it, no nagging
}

// The room between the top row and the choices is for the question's bubble and, under it, Lucky: as big as he fits
const askRoom = () => ui.choices.offsetTop - $('#top').offsetHeight - ui.bubble.offsetHeight - 34;
function fitAsk() {
  const w = Math.max(56, Math.min(230, ui.scene.clientWidth * 0.52, (askRoom() * 200) / 210));
  ui.scene.style.setProperty('--askW', Math.round(w) + 'px');
  ui.scene.style.setProperty('--say-b', Math.round(ui.choices.offsetHeight + 14 + w * 1.05 + 16) + 'px');
}

// back from another app: the answers are still there, so is the question
let asked = null;
function askAgain(now = false) {
  if (!ask || !asked || (ui.choices.hidden && !ask.touch) || document.hidden || (!now && ui.bubble.classList.contains('show'))) return;
  say(...asked, { hold: true, forAsk: true });
  if (!ask.touch) fitAsk();
  clearTimeout(askTimer);
  askTimer = setTimeout(cancelAsk, ask.touch ? 20000 : 35000);
}
function hideChoices() {
  ui.choices.hidden = true;
  ui.choices.innerHTML = '';
  ui.scene.classList.remove('asking');
}

function cancelAsk() {
  if (!ask) return;
  clearTimeout(askTimer);
  hideChoices();
  if (ask.frog) frogLeave();
  ask = null;
  hideBubble();
}

// Lucky's reply; on a wrong guess the question stays and another choice can be picked
function answer(pair, who = 'lucky', { end = true, reward = true } = {}) {
  const ms = say(pair, who, { forAsk: true });
  if (!end) { // the question comes back after his reply, and she has all the time again
    const q = ask;
    clearTimeout(askTimer);
    askTimer = setTimeout(cancelAsk, ms + 35000);
    setTimeout(() => { if (ask && ask === q) askAgain(true); }, ms + 500);
    return ms;
  }
  hideChoices();
  clearTimeout(askTimer);
  if (reward) { award(addH(1, 'ask', 5)); stat('asks'); }
  ask = null;
  return ms;
}

function markWrong(btn) {
  btn.disabled = true;
  btn.classList.add('wrong');
}

// What is true right now, in the same order as the face (tiredness first)
const FEEL = { hunger: 'hungry', clean: 'mucky', fun: 'sad' };
function feelings() {
  const p = S.pet;
  const out = [];
  if (p.energy < 30) out.push('sleepy');
  for (const k of Object.keys(FEEL).sort((a, b) => p[a] - p[b])) if (p[k] < 30) out.push(FEEL[k]);
  return out.length ? out : ['happy'];
}

function startAsk(a) {
  if (!a) return;
  const T0 = st.today(S);
  T0.asks++;
  lastAskAt = Date.now();
  recentAsks.push(a.id);
  if (recentAsks.length > 12) recentAsks.shift();
  ask = { a };
  if (a.kind === 'pref') {
    const opts = shuffle(a.opts).slice(0, a.show || 3);
    askQ(a.q, 'lucky', opts, (i) => { setTemp('happy', 1500); answer(a.special?.[opts[i][1]] || fresh(REPLY.like)); });
  } else if (a.kind === 'wyr') {
    askQ(a.q, 'lucky', a.opts, (i) => { setTemp('laugh', 1500); answer(a.replies[i] || fresh(REPLY.funny)); });
  } else if (a.kind === 'guess' || a.kind === 'quiz') {
    const opts = shuffle([a.right, ...shuffle(a.wrong).slice(0, 2)]);
    askQ(a.q, 'lucky', opts, (i, btn) => {
      const ok = opts[i] === a.right;
      if (a.kind === 'guess' && !ok) { markWrong(btn); answer(fresh(REPLY.wrong), 'lucky', { end: false }); return; }
      if (ok) { sfx.happy(); setTemp('laugh', 1500); if (a.binky) setTimeout(() => binky(true), 600); }
      answer(ok ? (a.ok || fresh(REPLY.right)) : a.no);
    });
  } else if (a.kind === 'mood') {
    const truth = feelings(), actual = truth[0];
    // wrong options are only feelings that are definitely not true now
    const keys = shuffle([actual, ...shuffle(Object.keys(MOOD_OPTS).filter((k) => !truth.includes(k))).slice(0, 2)]);
    askQ(a.q, 'lucky', keys.map((k) => MOOD_OPTS[k]), (i) => {
      const ok = truth.includes(keys[i]);
      if (ok) { sfx.happy(); setTemp('happy', 1500); }
      answer(fresh(ok ? MOOD_REPLY.right : MOOD_REPLY[actual]));
    }, { compact: true });
  } else if (a.kind === 'touch') {
    ask.touch = a.target;
    ask.tries = 0;
    asked = [a.q, 'lucky'];
    say(a.q, 'lucky', { hold: true, forAsk: true });
    clearTimeout(askTimer);
    askTimer = setTimeout(cancelAsk, 20000);
  } else if (a.kind === 'story') {
    T0.story = true;
    storyNode(a.start);
  }
}

// "That was in Bunny. Do you know what it means?": he shows the move a few times while she thinks (mind.js)
function askSign(s) {
  if (careRow && careRow !== 'story' && mode === 'main') buildActions(); // she has tapped his "?": that comes first
  if (!ask) silence();
  if (!canAsk() || careRow) return;
  mind.askedSign();
  lastAskAt = Date.now();
  ask = { sign: s.id };
  const opts = shuffle([s.yes, ...s.no]);
  let shown = 0;
  const again = () => { if (ask?.sign !== s.id || shown++ > 2) return; setTemp(s.face, s.ms); hop(ui.lucky, s.cls, s.ms); setTimeout(again, s.ms + 5500); };
  askQ(fresh(MIND.guess), 'lucky', opts, (i, btn) => {
    if (opts[i] !== s.yes) { markWrong(btn); answer(fresh(MIND.guessNo), 'lucky', { end: false }); return; }
    sfx.happy();
    setTemp('laugh', 1500);
    answer(fresh(s.say));
    if (mind.learned(s.id)) { stat('signs'); news('book', '📖', s.name); }
    renderTop();
    st.save(S);
  });
  setTimeout(again, 1600);
}

function storyNode(id) {
  const n = STORY[id];
  if (!n.opts) { setTemp('laugh', 1500); answer(n.say); return; }
  const opts = n.opts.map(([label]) => label);
  askQ(n.say, 'lucky', opts, (i) => { hideChoices(); storyNode(n.opts[i][1]); });
}

// Tapping Lucky in answer to 'tap my ears'
function touchAnswer(e) {
  answeredAt = Date.now();
  const part = e.target.closest('.nose') ? 'nose' : e.target.closest('.ear') ? 'ears' : e.target.closest('.head') ? 'head' : 'body';
  if (part === ask.touch) {
    sfx.happy();
    hop(ui.lucky);
    setTemp('laugh', 1500);
    heartsBurst(...sceneXY(e), 4);
    answer(fresh(TOUCH_REPLY.right));
  } else {
    sfx.tap();
    if (++ask.tries >= 3) { answer(TOUCH_REPLY[part][0], 'lucky', { reward: false }); return; }
    answer(TOUCH_REPLY[part][0], 'lucky', { end: false });
  }
}

// ---------- riddle frog ----------

function showFrog(force = false) {
  if (ui.scene.querySelector('.frog')) return;
  const T0 = st.today(S);
  T0.frogCalls = (T0.frogCalls || 0) + 1; // (met today only when she has tapped her)
  const f = document.createElement('button');
  f.className = 'frog';
  f.innerHTML = icon('frog', '🐸');
  ui.scene.appendChild(f);
  hop(f, 'in', 1200);
  sfx.croak();
  if (!force) setTimeout(() => { if (!ask) maybeIdiom('frog', 0.5); }, 900);
  f.onclick = (e) => {
    e.stopPropagation();
    if (mode !== 'main' || ask) return;
    frogRiddle(f);
  };
  // if nobody comes, the frog hops away by herself
  const leave = () => { if (sheetOpen || modalOpen || mode !== 'main') f.timer = setTimeout(leave, 15e3); else if (!ask?.frog) frogLeave(); };
  f.timer = setTimeout(leave, force ? 120e3 : 60e3);
}

let frogGoneAt = 0;
function frogLeave() {
  antics.thinking(false);
  const f = ui.scene.querySelector('.frog');
  if (!f) return;
  frogGoneAt = Date.now();
  clearTimeout(f.timer);
  f.classList.add('away');
  setTimeout(() => f.remove(), 900);
}

function frogRiddle(f) {
  if (f.classList.contains('asking')) return;
  f.onclick = null;
  st.today(S).frog = true;
  const r = fresh(FROG.riddles);
  ask = { frog: true };
  antics.thinking(true);
  f.classList.add('asking');
  hop(f, 'jump');
  sfx.croak();
  const ms = say(fresh(FROG.hello), 'frog', { forAsk: true });
  setTimeout(() => {
    if (!ask?.frog) return;
    const opts = shuffle([r.right, ...r.wrong]);
    askQ(r.q, 'frog', opts, (i, btn) => {
      if (opts[i] !== r.right) { markWrong(btn); sfx.croak(); answer(fresh(FROG.wrong), 'frog', { end: false }); return; }
      sfx.happy();
      hop(f, 'jump');
      const done = answer(fresh(FROG.right), 'frog', { reward: false });
      award(addH(3, 'frog', 3));
      stat('frogRight');
      const s = giveSticker(); // given now, shown after her goodbye (or once a game started meanwhile is over)
      st.save(S);
      setTimeout(() => {
        frogLeave();
        if (mode === 'main') say(fresh(FROG.bye), 'frog');
        if (s) showModal({ custom: (host, done) => revealGift(host, { title: tr('fromFrog'), rewards: [{ kind: 'sticker', id: s, name: P('rvSticker') }], line: LUCKY.levelUp }, done) });
      }, done + 300);
    });
  }, ms + 300);
}

function maybeFrog(now, T0) {
  if (T0.frog || (T0.frogCalls || 0) > 2 || now - frogGoneAt < 7 * 60e3 || dogHere || !canAsk() || S.session.activeMs < 4 * 60e3 || st.hash(T0.date + 'frog') % 100 >= 60 || !pace.may(3, { id: 'frog' })) return; // not while Tali is here
  showFrog();
}

// ---------- mood check-in and ninja breathing ----------

const MOODS = [['happy', '😊'], ['calm', '😌'], ['tired', '😴'], ['sad', '😢'], ['angry', '😠']];

// The mood check-in: every third day or so (every day felt like too much), after her first things, not on top of them
// (and not on her birthday: the day has its own card)
function maybeMood(T0) {
  if (T0.mood || st.hash(T0.date + 'mood') % 3 || (EV?.id === 'birthday' && EV.days === 0)) return;
  if (!S.onboarded || mode !== 'main' || sheetOpen || modalOpen || antics.busy() || !userActive() || S.session.activeMs < 90e3 || careRow || !plain() || !pace.may(3, { id: 'mood' })) return;
  T0.mood = 'asked';
  sayAuto(LUCKY.moodAsk[0]);
  showModal({
    art: luckyPic({ face: 'ok', wear: S.wear }),
    title: tr('moodTitle'),
    plain: true,
    buttons: MOODS.map(([id, e]) => ({
      label: `${e} ${tr('mood_' + id)}${S.settings.translate ? `<small>${T(other(), 'mood_' + id)}</small>` : ''}`,
      onClick: () => {
        T0.mood = id;
        st.save(S);
        sfx.happy();
        const ms = say(fresh(LUCKY.mood[id])), offer = () => showModal({
          art: '<div class="big-emoji">🌬️</div>', title: tr('breathTitle'),
          buttons: [{ label: tr('breathBtn'), onClick: breathe }, { label: tr('rvLater') }],
        });
        if (id === 'sad' || id === 'angry') setTimeout(() => { if (mode === 'main' && !sheetOpen && !modalOpen && !careRow) offer(); }, Math.max(2500, ms + 300));
        if (id === 'happy') setTemp('laugh', 1500);
      },
    })),
  });
}

function breathe() {
  showModal({ cls: '', custom: (host, done) => {
    silence();
    host.innerHTML = `<div class="breath"><h2>${tr('breathTitle')}</h2><div class="b-circle"><span></span></div><p class="b-text"></p>
      <button class="btn ghost b-stop">${tr('close')}</button></div>`;
    const circle = host.querySelector('.b-circle'), text = host.querySelector('.b-text');
    const timers = [];
    let calm = false;
    const stop = () => { timers.forEach(clearTimeout); done(); if (calm) setTimeout(() => maybeIdiom('calm', 0.6), 400); };
    host.querySelector('.b-stop').onclick = () => { sfx.tap(); stop(); };
    const CYCLES = 3, IN = 4000, OUT = 4000;
    for (let c = 0; c < CYCLES; c++) {
      const t0 = c * (IN + OUT);
      timers.push(setTimeout(() => { circle.className = 'b-circle in'; text.textContent = tr('breathIn'); speak(L(LUCKY.breathIn[0]), S.lang); }, t0));
      timers.push(setTimeout(() => { circle.className = 'b-circle out'; text.textContent = tr('breathOut'); speak(L(LUCKY.breathOut[0]), S.lang); }, t0 + IN));
    }
    timers.push(setTimeout(() => {
      circle.className = 'b-circle';
      text.textContent = fill(L(LUCKY.breathDone[0]), S.lang);
      speak(text.textContent, S.lang);
      sfx.sparkle();
      award(addH(3, 'breath', 3));
      stat('breaths');
      calm = true;
      host.querySelector('.b-stop').textContent = tr('done');
    }, CYCLES * (IN + OUT)));
  } });
}

// ---------- mini-games ----------

// Games come in rounds: a few in a row (gamesPerRound), then a new round roundGapMin after the round's first game.
// left: games left in this round; nextAt: when the next round starts (0 while there are games left)
function gameRound(now = Date.now()) {
  const R = S.round, gap = S.settings.roundGapMin * 60e3;
  if (R.n > 0 && now - R.at >= gap) { R.n = 0; R.at = 0; }
  const left = strict() ? Math.max(0, S.settings.gamesPerRound - R.n) : 99;
  return { left, nextAt: left ? 0 : R.at + gap };
}
const roundNote = () => { if (!strict()) return ''; const { left, nextAt } = gameRound(); return left ? tr('gamesLeft', { n: left }) : `⏳ ${tr('roundNext', { time: fmtTime(nextAt) })}`; };

// the season of the arcade games: the holiday that is on, or the time of the year
const seasonNow = () => (EV && EV.stage >= 3 ? EV.id : null);

// The pictures of the Play list, of Tali and every icon, fetched while she is still with Lucky and kept (gamekit): ordered
// only when a list or a row opens, the last ones in it (Together) came late. What the cards' styles use, and what is on them;
// a few at a time, and never while a game is on: its own come first
const picsIn = (html) => [...new Set([...html.matchAll(/(?:href|src)="([^"]+\.(?:webp|png))"/g)].map((m) => m[1]))];
let warm = false;
async function warmPictures() {
  if (warm) return;
  warm = true;
  const html = playHtml().html + TOGETHER.map((g) => `<i>${g.e}</i>`).join(''), box = new DOMParser().parseFromString(html, 'text/html').body, urls = []; // (a page of its own, which loads nothing)
  for (const s of document.styleSheets) for (const r of s.cssRules) {
    if (!r.selectorText || !r.cssText.includes('url(') || !box.querySelector(r.selectorText.replace(/::?(before|after)/g, ''))) continue;
    for (const [, u] of r.cssText.matchAll(/url\("?([^")]+)"?\)/g)) urls.push(new URL(u, s.href || document.baseURI).href);
  }
  const icons = (ids) => ids.map((id) => `img/icons/${id}.webp`); // (his row first: it is small and opens at once)
  const list = [...new Set([...picsIn(art.dog({ face: 'happy' })), ...icons(['joke', 'twist', 'together']), ...picsIn(html), ...[...box.textContent].map(pictureOf).filter(Boolean), ...urls, ...icons(Object.keys(SPRITES.icons))])];
  while (list.length) { if (mode === 'main') await picsReady(list.splice(0, 6)); else await new Promise((ok) => setTimeout(ok, 1000)); }
}
let shelfEye = null;
// a card out of sight stands still: three dozen moving layers at once made the phone paint the lower ones late
function watchShelf(root) {
  shelfEye?.disconnect();
  shelfEye = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle('still', !e.isIntersecting)), { root: ui.sheet, rootMargin: '90px 0px' });
  root.querySelectorAll('.game-big').forEach((b) => shelfEye.observe(b));
}

function playHtml() {
  const can = gameRound().left > 0, note = roundNote(), skin = skinOf(seasonNow()), me = (face) => `<i class="gb-me">${luckyPic({ face, wear: S.wear })}</i>`;
  const item = (g, off) => {
    const b = bestPoints(g.id), art = (g.card || CARD[g.id] || (() => `<i class="gi-emoji">${icon(g.icon, g.emoji)}</i>`))(me, skin);
    return `<button class="game-item game-big gb-${g.id}" data-id="${g.id}" ${off ? 'disabled' : ''}>${art}<span class="gi-text"><b>${tr('g_' + g.id)}</b></span>${b ? `<i class="gi-best">🏆 ${b}</i>` : ''}</button>`;
  };
  const html = `${note ? `<p class="muted center">${note}</p>` : ''}
    <h3 class="g-shelf">${tr('shelfArcade')}${skin.holiday ? `<i class="g-ribbon">${skin.icon} ${L(EV.name)}</i>` : ''}</h3>
    <div class="game-list">${ARCADE.map((g) => item(g, !can)).join('')}</div>
    <h3 class="g-shelf">${tr('shelfTricky')}<small>${tr('trickyFree')}</small></h3>
    <div class="game-list">${[...TRICKY, ...MEMORY].map((g) => item(g, false)).join('')}</div>
    <h3 class="g-shelf">${tr('shelfTogether')}</h3>
    <div class="game-list wide-list"><button class="game-item tali-item" data-tali="1"><span class="gi-emoji">${icon('tali', '🐶')}</span><span class="gi-text"><b>${tr('playTali')}</b><small>${tr(dogHere ? 'playTaliHere' : 'playTaliCall')}</small></span></button>
    <button class="game-item comic-item" data-comics="1"><span class="gi-emoji">${icon('phrase', '💬')}</span><span class="gi-text"><b>${tr('wordTitle')}</b><small>${tr('comicCard')}</small></span><i class="gi-best">${comics.found()} / ${comics.all()}</i></button></div>`;
  return { html, can };
}
function openPlay() {
  const { html, can } = playHtml();
  if (!can) say(P('noGames'));
  warmPictures();
  openSheet('🎈 ' + tr('pickGame'), html, (root) => { watchShelf(root); root.querySelectorAll('.game-item').forEach((b) => {
    if (b.dataset.tali) { b.onclick = () => { sfx.tap(); closeSheet(); callTali(); }; return; }
    if (b.dataset.comics) { b.onclick = () => { sfx.tap(); comics.open(); }; return; }
    b.onclick = () => { sfx.tap(); closeSheet(); startGame(GAMES.find((g) => g.id === b.dataset.id)); };
  }); });
}
// the pictures of the games that don't bring their own (card, in their files)
const CARD = {
  run: () => `<i class="gb-far"></i><i class="gb-path"></i><i class="gb-runner"></i>`,
  hop: (me) => `<i class="gb-moon"></i><i class="gb-pad p0"></i><i class="gb-pad p1"></i>${me('laugh')}`,
  dig: (me) => `<i class="gb-tun"></i>${icon('carrot', '🥕')}${icon('gem', '💎')}${me('happy')}`,
  memory: () => ['', '🥕', '', '🌸', '🥕', ''].map((e) => `<i class="gb-mc${e ? ' on' : ''}">${e || PRINT}</i>`).join(''),
  simon: () => ['#FF7AB8', '#9B7BFF', '#FFD23F', '#4CD37B'].map((c, i) => `<i class="gb-pd p${i}" style="--c:${c}">${['🌸', '🦋', '⭐', '🍀'][i]}</i>`).join(''),
};

// While a game, a mission or sleep fills the screen, the scene under it is hidden (and its animations aren't drawn)
const cover = (on) => document.body.classList.toggle('covered', on);

function closeGame() {
  shieldTaps();
  ui.overlay.className = 'overlay';
  ui.overlay.innerHTML = '';
  mode = 'main';
  cover(false);
  if (!modalOpen && modalQ.length) nextModal(); // windows that waited for the end of the game
  setTimeout(nextToast, 1200);
}

// the open worlds he can run through
const RUN_WORLDS = ['garden', 'candy', 'beach', 'winter', 'farm', 'irish', 'jungle', 'dino', 'aurora', 'spaceMoon'];
// her best points in a game, at any difficulty (0: never played)
const bestPoints = (id) => Math.max(0, ...Object.entries(S.games.best).filter(([k]) => k.startsWith(id + ':')).map(([, v]) => v));
// what she has seen and done in the games ('slide': its demo, 'bubbles:swap': she has swapped once): a hint is for the one
// who doesn't know it yet, so it comes till then and never again
const knows = (id) => (S.howSeen || []).includes(id);
const learn = (id) => { S.howSeen ||= []; if (!S.howSeen.includes(id)) { S.howSeen.push(id); st.save(S); } };
function startGame(game) {
  // the arcade games are a run for Lucky too: tired or hungry, he asks for his nest or his bowl first. The others are always open
  const tired = () => !game.free && S.pet.energy < 22, hungry = () => !game.free && S.pet.hunger < 25;
  if (tired()) { say(fresh(LUCKY.gameTired)); openCare('nest'); return; }
  if (hungry()) { setTemp('sad', 1500); say(fresh(LUCKY.gameRefuse)); openCare('feed'); return; }
  leaveMain('game');
  antics.clearProps();
  ui.overlay.className = 'overlay show game-ov';
  cover(true);
  openGame(ui.overlay, game, {
    tr, sfx, lang: S.lang, translate: S.settings.translate,
    svgOk: luckyPic({ face: 'ok', wear: S.wear }),
    svgHappy: luckyPic({ face: 'laugh', wear: S.wear }),
    svgSad: luckyPic({ face: 'sad', wear: S.wear }),
    world: picture(sceneKey(), lightNow()), key: sceneKey(), event: seasonNow(), winter: !!lightNow().winter, // they play where he is now
    worlds: RUN_WORLDS.filter((k) => S.worldsSeen.includes(k) || (k === 'spaceMoon' && S.worldsSeen.includes('space'))), skyOf,
    nameOf: (k) => (k === 'spaceMoon' ? tr('theMoon') : L(PLACES.find((p) => p.id === k)?.name || ['', ''])),
    at: (lv) => S.games.at?.[game.id + ':' + lv] || 0, keepAt: (lv, n) => { (S.games.at ||= {})[game.id + ':' + lv] = n; st.save(S); },
    // Lucky's voice in the game (English), and the "How to play" demo seen once per game
    speak: (pair) => speak(fill(L(pair), S.lang), S.lang, 'lucky'),
    howSeen: knows, howDone: learn,
    // the difficulty she chose last time (a fast game she has never played opens on Easy, the others on Normal), the best
    // points, the most stars (kept, whatever the targets become) and the record from before the game changed
    level: S.games.level[game.id] || (game.action && !bestPoints(game.id) ? 'easy' : 'normal'),
    bestOf: (lv) => S.games.best[game.id + ':' + lv] || 0,
    starsOn: (lv) => S.games.stars[game.id + ':' + lv] || 0,
    keepStars: (lv, n) => { const k = game.id + ':' + lv; if (n > (S.games.stars[k] || 0)) { S.games.stars[k] = n; st.save(S); } },
    // how many more she may play now (null: as many as she likes); none when Lucky has to rest, eat or sleep first
    gamesLeft: () => (tired() || hungry() || (strict() && (S.session.activeMs >= S.settings.sessionMin * 60e3 || dayDone() || st.isAsleep(S, Date.now()))) ? 0 : game.free || !strict() ? null : gameRound().left),
    whyNot: () => (hungry() ? '🥕 ' + tr('gHungry') : tired() ? '🪺 ' + tr('gTired') : ''),
    onLevel: (lv) => { S.games.level[game.id] = lv; st.save(S); },
    onRecord: (lv, pts) => { const k = game.id + ':' + lv; if (pts <= (S.games.best[k] || 0)) return false; S.games.best[k] = pts; st.save(S); return true; },
    onCancel: closeGame,
    // a game counts from its start (a reload can't get round the day's games), and what it earned is kept the
    // moment it ends, before the end card is closed (iOS may close the app in the background meanwhile)
    onPlay: () => { if (game.brain && game.how) { stat('brainGames'); st.save(S); } },
    onStart: () => {
      if (game.brain && game.how) return; // it counts when her own play starts, after the demo (onPlay)
      if (game.brain) stat('brainGames');
      if (game.free) { S.lastGameAt = Date.now(); if (!game.brain) stat('games'); st.save(S); return; } // as much as she likes: no round is used up
      const R = S.round; if (!R.n) R.at = Date.now(); R.n++; st.today(S).games++; S.lastGameAt = Date.now(); stat('games'); st.save(S);
    },
    onScore: (score) => {
      if (score >= game.great) stat('gamesGreat');
      st.boost(S, 'fun', score > 0 ? 20 : 5);
      st.boost(S, 'energy', -game.energy / 2);
      // up to 8 hearts a game and 40 a day: five good games count (a new level's window waits for the game to close)
      award(game.brain ? addH(Math.min(6, Math.ceil((score / 30) * 6)), 'brain', 20) : addH(Math.min(8, Math.ceil((score / 30) * 8)), 'game', 40));
      st.save(S);
    },
    onEnd: (score, better) => {
      closeGame();
      renderStats();
      setTemp('happy', 1500);
      // a game left at once (almost no points) gets a kind word, not "you're so fast!"; a new record is never "well done for trying"
      if (!(score >= game.great && maybeIdiom('win', 0.6))) say(fresh(score >= game.great || better ? LUCKY.gameGreat : score <= 2 || Math.random() < 0.5 ? LUCKY.gameOk : LUCKY.gameAfter));
      if (!game.free && strict()) { const note = roundNote(); toast(note.startsWith('⏳') ? note : '🎈 ' + note); }
      st.save(S);
    },
  });
}

// ---------- dojo ----------

// For half a second after a full-screen thing has closed: a second tap on its ✕ must not open what lies under it
function shieldTaps(ms = 450) {
  const d = document.createElement('div');
  d.className = 'tap-shield';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), ms);
}

const taskEnds = {}; // when the 'I did it!' button becomes available (survives sheet re-renders)

function taskFlow(root, key, seconds, onDone) {
  key += st.today(S).date; // tomorrow's task is another one
  const btn = root.querySelector('.go');
  const run = () => {
    btn.disabled = true;
    const tickTask = () => {
      const n = Math.ceil((taskEnds[key] - Date.now()) / 1000);
      if (!btn.isConnected) return false;
      if (n > 0) { btn.textContent = tr('missionWait', { n }); return true; }
      btn.disabled = false;
      btn.textContent = tr('missionDone');
      btn.classList.add('ready');
      btn.onclick = () => { delete taskEnds[key]; onDone(); };
      return false;
    };
    if (!tickTask()) return;
    const t = setInterval(() => { if (!tickTask()) clearInterval(t); }, 500);
  };
  if (taskEnds[key]) return run();
  btn.onclick = () => { sfx.tap(); taskEnds[key] = Date.now() + (turbo() ? 2 : seconds) * 1000; run(); };
}

// Two missions to choose from each day, for different skills
// (those already done today give their place to the next ones)
function todaysMissions() {
  const T0 = st.today(S), left = MISSIONS.filter((m) => !(T0.missionsDone || []).includes(m.id)), n = st.missionIndex(S, MISSIONS.length);
  const a = [...MISSIONS.slice(n), ...MISSIONS.slice(0, n)].find((m) => left.includes(m)) || MISSIONS[n];
  const h = st.hash(T0.date + 'm2');
  for (let i = 0; i < MISSIONS.length; i++) {
    const b = MISSIONS[(h + i) % MISSIONS.length];
    if (b.skill !== a.skill && left.includes(b)) return [a, b];
  }
  return [a];
}

const skillName = (k) => `${SKILLS[k].emoji} ${L(SKILLS[k].name)}`;

function openDojo() {
  const T0 = st.today(S);
  const b = BELTS[S.belt];
  const master = S.belt >= BELTS.length - 1;
  const careList = S.settings.realPet ? CARE : DEEDS;
  const c = careList[st.careIndex(S, careList.length)];
  const scroll = S.ninja.scroll.slice(-8).reverse();
  const html = `
    <div class="belt-box">${art.belt(b.color, 120)}
      <div><div class="muted">${tr('belt')}</div><div class="belt-name">${L(b.name)}</div>
      ${master ? `<div class="muted">${tr('beltMax')}</div>` : `<div class="dots">${[0, 1, 2].map((i) => `<i class="${i < S.beltSteps ? 'on' : ''}"></i>`).join('')}</div><div class="muted">${tr('beltProgress', { n: S.beltSteps })}</div>`}</div>
    </div>
    <div class="card mission">
      <div class="card-title">🥷 ${tr('mission')}</div>
      ${T0.missionDone ? `<p class="done-note">✅ ${tr('missionFinished')}</p><p class="muted">${tr('missionMore')}</p>` : `<p class="muted">${tr('chooseMission')}</p>`}
        ${todaysMissions().map((m) => `<button class="m-pick" data-id="${m.id}"><span class="t-emoji">${m.emoji}</span>
          <span class="mp-text">${bi(m.text)}<small class="mp-skill">${skillName(m.skill)}</small></span></button>`).join('')}
    </div>
    <div class="card skills-card">
      <div class="card-title">⭐ ${tr('skills')}</div>
      <div class="skills">${Object.keys(SKILLS).map((k) => `<div class="skill ${S.ninja.skills[k] ? 'on' : ''}"><span>${SKILLS[k].emoji}</span><b>${S.ninja.skills[k] || 0}</b><small>${L(SKILLS[k].name)}</small></div>`).join('')}</div>
    </div>
    ${scroll.length ? `<div class="card scroll-card"><div class="card-title">📜 ${tr('scroll')}</div><div class="ninja-scroll">${scroll.map((x) => {
      const mm = MISSIONS.find((y) => y.id === x.id);
      return `<div class="stamp-mini"><span>${mm?.emoji || '🥷'}</span>${x.r ? `<small>${x.r}</small>` : ''}</div>`;
    }).join('')}</div></div>` : ''}
    <div class="card care">
      <div class="card-title">💗 ${S.settings.realPet ? tr('care') : tr('deed')}</div>
      ${T0.careDone ? `<p class="done-note">✅ ${tr('careDone')}</p>` : `
        <div class="task"><span class="t-emoji">${c[2]}</span>${bi(c)}</div>
        <div class="row"><button class="btn purple go">${tr('missionStart')}</button></div>`}
    </div>
    <div class="row"><button class="btn ghost breath-go">${tr('breathBtn')}</button></div>`;
  openSheet('🥷 ' + tr('dojoTitle'), html, (root) => {
    root.querySelectorAll('.m-pick').forEach((btn) => {
      btn.onclick = () => { sfx.tap(); closeSheet(); startMission(MISSIONS.find((m) => m.id === btn.dataset.id)); };
    });
    const cc = root.querySelector('.care');
    if (!T0.careDone) taskFlow(cc, 'care', 15, careComplete);
    root.querySelector('.breath-go').onclick = () => { sfx.tap(); closeSheet(); breathe(); };
  });
}

// A mission runs full screen (ninja.js); Lucky stays awake until it's over
function startMission(m) {
  leaveMain('mission');
  silence();
  ui.overlay.className = 'overlay show game-ov';
  cover(true);
  openMission(ui.overlay, m, {
    lang: S.lang, translate: S.settings.translate, fast: turbo(), tr,
    luckyArt: (face) => luckyPic({ face, wear: S.wear }), world: picture('dojo', lightNow()),
    onClose: closeGame,
    onDone: (result) => { closeGame(); missionComplete(m, result); },
  });
}

function missionComplete(m, result = {}) {
  // the first one of the day is the day's step to the next belt; more are for the fun and the skills
  const T0 = st.today(S), more = !!T0.missionDone;
  T0.missionDone = true;
  T0.missionsDone = [...(T0.missionsDone || []), m.id];
  stat('missions');
  const N = S.ninja;
  N.skills[m.skill] = (N.skills[m.skill] || 0) + 1;
  N.scroll.push({ d: T0.date, id: m.id, r: result.found || '' });
  while (N.scroll.length > 30) N.scroll.shift();
  if (result.mask) N.mask = { d: T0.date, c: result.mask };
  if (result.cloud) N.cloud = { d: T0.date, e: result.cloud };
  applyNinjaLook();
  confetti();
  const res = addH(10, 'mission', 10);
  let beltUp = false;
  if (!more && S.belt < BELTS.length - 1) {
    S.beltSteps++;
    if (S.beltSteps >= 3) { beltUp = true; S.beltSteps = 0; S.belt++; }
  }
  const master = S.belt >= BELTS.length - 1;
  // a stamp on the ninja scroll, then the new belt if there is one
  showModal({ cls: '', custom: (host, done) => {
    host.innerHTML = `<div class="modal-card stamp-card"><div class="scroll-paper"><div class="stamp">${m.emoji}</div></div>
      <h2>${tr('stampTitle')}</h2><p class="skill-up">${tr('skillUp', { x: skillName(m.skill) })}</p>
      ${(master && !beltUp) || more ? '' : `<div class="dots">${[0, 1, 2].map((i) => `<i class="${beltUp || i < S.beltSteps ? 'on' : ''}"></i>`).join('')}</div>`}
      <div class="m-btns"><button class="btn pink">${tr('hooray')}</button></div></div>`;
    setTimeout(() => sfx.stamp(), 450);
    host.querySelector('button').onclick = () => { sfx.tap(); done(); setTimeout(missionCheer, 350); };
  } });
  if (beltUp) {
    const b = BELTS[S.belt];
    showModal({ art: art.belt(b.color, 160), title: tr('newBelt'), text: L(b.name) });
    sfx.levelup();
  }
  award(res);
  st.save(S);
  renderTop();
  say(fresh(beltUp ? LUCKY.belt : master ? LUCKY.sensei.stampMaster : LUCKY.sensei.stamp));
}

// Back on the scene after the stamp, Lucky cheers with a happy jump (unless a new belt or level is being shown).
// 'A little more and you get a new belt!' only when one more stamp gives the belt.
function missionCheer() {
  if (mode !== 'main' || modalOpen || sheetOpen) return;
  const oneToGo = S.belt < BELTS.length - 1 && S.beltSteps === 2;
  binky(true);
  say(fresh(LUCKY.missionCheer.filter((x) => oneToGo || !x[1].includes('new belt'))));
}

// Today's ninja look: the mask she drew and the animal cloud she saw
const todayIs = (x) => x && x.d === st.today(S).date;
const ninjaSky = () => (todayIs(S.ninja.cloud) ? S.ninja.cloud.e : null);
// The light in the world is the light in the window: day, the golden hour round sunrise and sunset, night after it,
// by the sun of Ireland (minutes from midnight, month by month), and snow from December to the middle of January.
const SUN = [[515, 990], [470, 1050], [405, 1105], [395, 1220], [330, 1275], [300, 1310], [315, 1300], [365, 1245], [420, 1170], [475, 1100], [470, 990], [510, 965]];
function lightNow(t = Date.now()) {
  const d = new Date(t), m = d.getHours() * 60 + d.getMinutes(), [up, down] = SUN[d.getMonth()];
  const light = m < up - 25 || m > down + 45 ? 'night' : m < up + 45 || m > down - 45 ? 'dusk' : 'day';
  const winter = d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 15);
  return { light, winter };
}
// …and in the place he is in now: the northern lights are always at night, and among the firs it is always winter
const placeLight = () => (['aurora', 'night'].includes(sceneKey()) ? 'night' : lightNow().light);
const placeWinter = () => lightNow().winter || ['winter', 'winterRink', 'aurora'].includes(sceneKey());
let shownSky = null, shownMask = null;
function applyNinjaLook() {
  const mask = todayIs(S.ninja.mask) ? S.ninja.mask.c : null;
  if (mask !== shownMask && ui.props) { shownMask = mask; antics.setSticky('eyes', mask ? 'mask' : null, mask); }
  const sky = ninjaSky();
  if (sky !== shownSky) { shownSky = sky; antics.sky(sky); }
  const L0 = lightNow(), now2 = L0.light + L0.winter;
  if (renderBg.light !== now2 && mode === 'main' && !antics.busy()) {
    const was = renderBg.light;
    renderBg.light = now2; // first: drawing the world comes back here
    if (was) { renderBg(); renderDecor(); }
  }
}

function careComplete() {
  const T0 = st.today(S);
  T0.careDone = true;
  stat('care');
  sfx.happy();
  const res = addH(8, 'care', 8);
  const s = giveSticker();
  if (s) showModal({ custom: (host, done) => revealGift(host, { title: tr('fromCare'), rewards: [{ kind: 'sticker', id: s, name: P('rvSticker') }], line: LUCKY.levelUp }, done) });
  award(res);
  st.save(S);
  openDojo();
}

// ---------- collection ----------

const SLOT_ICON = { head: '🎩', face: '👓', neck: '🧣', body: '🦸' };
let wardSlot = 'head';

// How to get a locked item
function wearLock(w) {
  if (w.level) return `🔒 ${tr('unlockAt', { n: w.level })}`;
  const al = albumReward(w.id);
  if (al) return `📒 ${L(al.name)}`;
  return w.rarity === 'gold' ? `✨ ${tr('giftGold')}` : `🎁 ${tr('giftRare')}`;
}

let bookChip = 'jokes';
function collectionBody(tab) {
  if (tab === 'outfits') {
    const items = WEAR.filter((w) => w.slot === wardSlot);
    const owned = WEAR.filter(ownsWear).length;
    return `<div class="ward-top"><div class="ward-preview">${luckyArt({ face: 'happy', wear: S.wear })}</div>
      <div><div class="muted">${tr('wardOwned', { n: owned, m: WEAR.length })}</div>
      <div class="slot-chips">${SLOTS.map((sl) => `<button class="chip ${sl === wardSlot ? 'on' : ''}" data-slot="${sl}">${SLOT_ICON[sl]} ${tr('slot_' + sl)}</button>`).join('')}</div></div></div>
      <div class="tiles">
        <button class="tile ${!S.wear[wardSlot] ? 'sel' : ''}" data-w=""><div class="tile-art">${luckyArt({ face: 'ok', wear: { ...S.wear, [wardSlot]: null } })}</div><span>${tr('none')}</span></button>
        ${items.map((w) => { const own = ownsWear(w); return `<button class="tile ${S.wear[wardSlot] === w.id ? 'sel' : ''} ${own ? '' : 'locked'} ${w.rarity || ''}" data-w="${w.id}">
          <div class="tile-art">${luckyArt({ face: 'ok', wear: { ...S.wear, [wardSlot]: w.id } })}</div><span>${L(w.name)}</span>${own ? '' : `<i class="lock">${wearLock(w)}</i>`}</button>`; }).join('')}
      </div>`;
  }
  if (tab === 'places') {
    return `<div class="tiles places">${PLACES.map((pl) => { const locked = S.level < pl.level; return `<button class="tile ${S.bg === pl.id ? 'sel' : ''} ${locked ? 'locked' : ''}" data-p="${pl.id}">
      <div class="tile-art place">${thumb(pl.id, lightNow())}</div><span>${L(pl.name)}</span>${S.bg === pl.id ? `<i class="here">📍 ${tr('hereNow')}</i>` : ''}${locked ? `<i class="lock">🔒 ${tr('unlockAt', { n: pl.level })}</i>` : ''}</button>`; }).join('')}</div>`;
  }
  if (tab === 'decor') {
    return `<div class="row"><button class="btn pink big deco-go">${tr('decorateBtn')}</button></div><div class="tiles deco-tiles">${DECOR.map((d) => { const locked = S.level < d.level; return `<button class="tile ${locked ? 'locked' : ''}" data-d="${d.id}">
      <div class="tile-art dec-tile">${art.decor(d.id)}</div><span>${L(d.name)}</span>${locked ? `<i class="lock">🔒 ${tr('unlockAt', { n: d.level })}</i>` : ''}</button>`; }).join('')}</div>`;
  }
  if (tab === 'stickers') {
    return `<p class="muted center">${tr('stickersOf', { n: S.stickers.length, m: STICKERS.length })}${S.stickers.length < STICKERS.length ? `<br>${tr('stickersHow')}` : ''}</p>${ALBUMS.map((a) => {
      const have = a.stickers.filter((x) => S.stickers.includes(x)).length, done = S.albumsDone.includes(a.id), w = WEAR_BY_ID[a.reward];
      return `<div class="album ${done ? 'done' : ''}"><div class="album-head"><b>${L(a.name)}</b><span>${have}/10</span><span class="album-prize">${done ? '✅' : '🎁'} ${L(w.name)}</span></div>
        <div class="stickers">${a.stickers.map((x) => `<div class="stk ${S.stickers.includes(x) ? 'on' : ''}">${S.stickers.includes(x) ? x : '?'}</div>`).join('')}</div></div>`;
    }).join('')}`;
  }
  if (tab === 'dreams') {
    const seen = S.dreams || [];
    return `<p class="muted center">${tr('dreamsOf', { n: seen.length, m: DREAMS.length })}${seen.length < DREAMS.length ? `<br>${tr('dreamsHow')}` : ''}</p><div class="dream-list">${DREAMS.map(([id, e]) => (seen.includes(id)
      ? `<button class="dream-card" data-dream="${id}"><span class="dc-e">${e}</span><span class="dc-t">${bi(LUCKY.dreams[id][0])}</span></button>`
      : '<div class="dream-card locked"><span class="dc-e">💤</span><span class="dc-t">?</span></div>')).join('')}</div>`;
  }
  if (tab === 'english') {
    const chips = `<div class="slot-chips book-chips">${[['jokes', '😂'], ['twisters', '👅'], ['idioms', '🎭']].map(([k, e]) => `<button class="chip ${bookChip === k ? 'on' : ''}" data-chip="${k}">${e} ${tr(k)}</button>`).join('')}</div>`;
    if (bookChip === 'twisters') {
      const heard = S.twisters.heard.map((id) => TWISTER_BY_ID[id]).filter(Boolean).reverse();
      return `${chips}<p class="muted center">${tr('twistersOf', { n: heard.length, m: TWISTERS.length })}${heard.length ? ' · ' + tr('twisterTap') : ''}</p>
        ${heard.length ? '' : `<div class="card center jokes-empty">👅 ${tr('twistersEmpty', { dog: dogName() })}</div>`}
        <div class="joke-list">${heard.map((tw) => `<div class="joke-card twist-card"><b class="jk-a">${fill(L(tw.t), S.lang)}</b>
          ${S.settings.translate ? `<small class="jk-sub">${fill(say2(tw.t, other()), other())}</small>` : ''}
          <div class="tw-speeds">${SPEEDS.map(([sp, ic]) => `<button class="tw-speed" data-tw="${tw.id}" data-s="${sp}">${ic}</button>`).join('')}</div></div>`).join('')}</div>`;
    }
    if (bookChip === 'idioms') {
      const heard = S.idioms.heard.map((id) => IDIOM_BY_ID[id]).filter(Boolean).reverse();
      return `${chips}<p class="muted center">${tr('idiomsOf', { n: heard.length, m: IDIOMS.length })}${heard.length ? ' · ' + tr('idiomTap') : ''}</p>
        ${heard.length ? '' : `<div class="card center jokes-empty">🎭 ${tr('idiomsEmpty')}</div>`}
        <div class="joke-list">${heard.map((it) => `<button class="joke-card idiom-card" data-idiom="${it.id}"><span class="id-e">${it.e}</span>
          <span class="id-txt"><b class="jk-a">${it.idiom}</b><span class="jk-q">${L(it.mean)}</span><small class="jk-sub">${tr('idiomRu')}: ${it.ru}</small></span></button>`).join('')}</div>`;
    }
    return chips + collectionBody('jokes');
  }
  if (tab === 'jokes') {
    const heard = S.jokes.heard.map((id) => JOKE_BY_ID[id]).filter(Boolean).reverse();
    const setup = (j, lang) => fill(j.kk ? [DOG.knock[0], LUCKY.whosThere[0], j.kk, j.who].map((x) => say2(x, lang)).join(' ') : say2(j.q, lang), lang);
    return `<p class="muted center">${tr('jokesOf', { n: heard.length, m: JOKES.length })}${heard.length ? ' · ' + tr('jokeTap') : ''}</p>
      ${heard.length ? '' : `<div class="card center jokes-empty">🐶 ${tr('jokesEmpty', { dog: dogName() })}</div>`}
      <div class="joke-list">${heard.map((j) => `<button class="joke-card" data-j="${j.id}"><span class="jk-q">${setup(j, S.lang)}</span><b class="jk-a">${fill(L(j.a), S.lang)}</b>
        ${S.settings.translate ? `<small class="jk-sub">${setup(j, other())} ${fill(say2(j.a, other()), other())}</small>` : ''}</button>`).join('')}</div>`;
  }
  // badges
  const fresh2 = S.newBadges || [], first = (b) => (fresh2.includes(b[0]) ? 0 : 1); // the new ones come first
  return `<p class="muted center">${tr('badgesOf', { n: S.badges.length, m: BADGES.length })}</p><div class="badges">${[...BADGES].sort((p, q) => first(p) - first(q)).map(([id, e, name, key, goal]) => {
    const got = S.badges.includes(id), v = Math.min(goal, statValue(key));
    return `<div class="badge ${got ? 'on' : ''} ${fresh2.includes(id) ? 'new' : ''}" ${got ? '' : `data-how="${key}" data-goal="${goal}"`}><div class="b-emoji">${e}</div><b>${L(name)}</b>${got ? '' : `<div class="b-bar"><i style="width:${Math.round((v / goal) * 100)}%"></i></div><small>${v}/${goal}</small>`}</div>`;
  }).join('')}</div>`;
}

let tileAt = 0;
function openCollection(tab = 'outfits') {
  const tabs = ['outfits', 'places', 'decor', 'stickers', 'badges', 'dreams', 'english'];
  const html = `<p class="muted center">${tr('daysTogether', { n: S.days.length })} · ${tr('lv')} ${S.level}${collectionFull() ? ' · 🏆 100%' : ''}</p>
    <div class="tabs coll-tabs">${tabs.map((t) => `<button class="tab ${t === tab ? 'on' : ''} ${t === 'badges' && t !== tab && S.newBadges?.length ? 'new' : ''}" data-t="${t}">${tr(t)}</button>`).join('')}</div>${collectionBody(tab)}`;
  if (tab === 'badges' && S.newBadges?.length) { S.newBadges = []; st.save(S); refreshBar(); } // she has seen them
  openSheet('🎀 ' + tr('collection'), html, (root) => {
    const again = () => { const y = root.scrollTop; openCollection(tab); ui.sheet.scrollTop = y; };
    root.querySelectorAll('.tab').forEach((b) => { b.onclick = () => { sfx.tap(); openCollection(b.dataset.t); }; });
    root.querySelectorAll('.chip[data-slot]').forEach((b) => { b.onclick = () => { sfx.tap(); wardSlot = b.dataset.slot; again(); }; });
    root.querySelectorAll('.stk.on').forEach((x) => { x.onclick = () => { sfx.pop(); hop(x, 'wiggle'); }; });
    root.querySelectorAll('.badge[data-how]').forEach((x) => { x.onclick = () => { sfx.tap(); hop(x, 'wiggle'); const h = BADGE_HOW[x.dataset.how]; if (h) { hideToast(); toast(bi(h.map((t) => `${t}${x.dataset.goal > 1 ? ` (${x.dataset.goal})` : ''}`)), 3000); } }; });
    root.querySelectorAll('.badge.on').forEach((x) => { x.onclick = () => { sfx.sparkle(); hop(x, 'wiggle'); }; });
    root.querySelectorAll('.joke-card[data-j]').forEach((x) => { x.onclick = () => { sfx.tap(); hop(x, 'wiggle'); playJoke(JOKE_BY_ID[x.dataset.j]); }; });
    root.querySelectorAll('.dream-card[data-dream]').forEach((x) => { x.onclick = () => { hop(x, 'wiggle'); speak(fill(L(LUCKY.dreams[x.dataset.dream][0]), S.lang), S.lang, 'lucky'); }; });
    root.querySelectorAll('.book-chips .chip').forEach((b) => { b.onclick = () => { sfx.tap(); bookChip = b.dataset.chip; again(); }; });
    root.querySelectorAll('.tw-speed').forEach((b) => { b.onclick = () => { sfx.tap(); hop(b, 'wiggle'); speak(fill(L(TWISTER_BY_ID[b.dataset.tw].t), S.lang), S.lang, 'lucky', Number(b.dataset.s)); }; });
    root.querySelectorAll('.idiom-card').forEach((b) => { b.onclick = () => { sfx.sparkle(); replayIdiom(IDIOM_BY_ID[b.dataset.idiom]); }; });
    root.querySelector('.deco-go')?.addEventListener('click', () => { sfx.tap(); startEdit(); });
    root.querySelectorAll('.tile').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.w !== undefined && Date.now() - tileAt < 350) return; // a quick double tap would put it on and off again
        tileAt = Date.now();
        if (b.classList.contains('locked')) {
          sfx.tap(); hop(b, 'wiggle');
          const n = /\d+/.exec(b.querySelector('.lock')?.textContent || '')?.[0];
          if (n) { hideToast(); toast(bi([`Откроется на уровне ${n}. Сейчас у нас ${S.level}.`, `This opens at level ${n}. We're at level ${S.level} now.`]), 2800); }
          return;
        }
        sfx.sparkle();
        if (b.dataset.d !== undefined) { startEdit(b.dataset.d); return; }
        if (b.dataset.p && b.dataset.p === sceneKey()) { // they are here already: he says so, and they look round
          closeSheet(); hop(ui.lucky, 'hop', 700); setTemp('laugh', 1600); say(fresh(LUCKY.hereAlready));
          if (isWide) lookThere(Math.random() < 0.5 ? -18 : 118, 1.8);
          return;
        }
        if (b.dataset.p) { const first = !S.worldsSeen.includes(b.dataset.p); closeSheet(); goPlace(b.dataset.p); st.save(S); if (!(first && maybeIdiom('newWorld', 0.6))) arrive(b.dataset.p); return; }
        if (b.dataset.w !== undefined) {
          const w = WEAR_BY_ID[b.dataset.w];
          if (!w) S.wear = { ...S.wear, [wardSlot]: null };
          else if (S.wear[wardSlot] === w.id) S.wear = { ...S.wear, [wardSlot]: null };
          else { wearIt(w); setTemp('happy', 1500); say(fresh(LUCKY.wearSay[w.id] || LUCKY.outfit)); }
          renderLucky(true);
        }
        st.save(S);
        again();
      };
    });
  });
}

// ---------- the dog ----------

// What she can do with Tali: he has a tab in the dock while he is here; a tap turns the dock into his row. His buttons
// answer at once: a chat that is on stops for them (waiting for it made them feel broken).
const taliLeft = { joke: () => jokesLeft() > 0, twist: () => twistersLeft() > 0 };
function taliChip() { if (!careRow && mode === 'main') buildActions(); }
function showTaliRow() {
  careRow = 'tali';
  ui.actions.classList.add('care-row');
  const items = [['joke', '😂', 'joke', taliLeft.joke()], ['twist', '👅', 'twister', taliLeft.twist()], ['together', '🐾', 'playTogether', true]];
  ui.actions.innerHTML = `<button class="act back" data-id="back"><span class="a-ico">◀</span><span class="a-name">${tr('back')}</span></button>`
    + items.map(([id, e, k, on]) => `<button class="act" data-id="${id}" ${on ? '' : 'disabled'}><span class="a-ico">${icon(id, e)}</span><span class="a-name">${tr(k)}</span></button>`).join('');
  bindCareRow((id) => {
    if (id === 'back') return buildActions();
    if (!dogHere || ask) return;
    stopChain();
    antics.end();
    buildActions();
    if (id === 'joke') taliJoke(DOG.jokeMore); else if (id === 'twist') taliTwister(); else openTogether();
  });
}

function dogArrive() {
  dogHere = true;
  stat('dogVisits');
  ui.scene.classList.add('has-dog');
  const giftToday = S.dog.giftDay === st.today(S).date;
  ui.dog.innerHTML = `<div class="dog-body">${art.dog({ face: 'happy' })}</div>`;
  // his present lies on the grass between the two of them, wherever he runs
  ui.scene.querySelectorAll('.gift').forEach((g) => g.remove());
  if (!giftToday) ui.dog.insertAdjacentHTML('afterend', `<button class="gift" aria-label="gift">${icon('gift', '🎁')}</button>`);
  taliChip();
  const body = ui.dog.querySelector('.dog-body');
  // never a face without its dog: he is seen when all of him is there
  body.style.visibility = 'hidden'; Promise.race([picsReady(picsIn(body.innerHTML)), new Promise((ok) => setTimeout(ok, 4000))]).then(() => { body.style.visibility = ''; });
  // he runs in with a ball, sneaks up for a "Boo!", comes in sunglasses, brings a letter, somersaults in, jumps in
  // from the sky, pops out of the ground or rolls in on a skateboard
  const arrival = pick(ARRIVALS), entry = arrival.entry;
  tali.reset();
  // most times he comes running from far off; the other entrances (a jump from the sky, a skateboard…) now and then
  if (entry === 'enter' && isWide && !INDOORS.has(sceneKey())) tali.arrive(); else hop(body, entry, 1900);
  nextMomentAt = Date.now() + 50e3 + Math.random() * 30e3;
  if (entry === 'enterSkate') { ui.dog.insertAdjacentHTML('beforeend', `<span class="skate">${(EV && EV.stage >= 3 && HOLIDAY_RIDE[EV.id]) || '🛹'}</span>`); setTimeout(() => ui.dog.querySelector('.skate')?.remove(), 1500); sfx.whoosh(); }
  if (entry === 'enterDig') setTimeout(() => { const d = body.getBoundingClientRect(), sc = ui.scene.getBoundingClientRect(); fxAt(d.left - sc.left + d.width / 2, d.bottom - sc.top - 10, ['💨', '🌱'], 6, 'spark'); sfx.puff(); }, 200);
  if (entry === 'enterJump') setTimeout(() => sfx.boing(), 500);
  const gift = ui.scene.querySelector('.gift');
  // one present a day, even when Tali comes more often
  if (gift) gift.onclick = () => {
    if (mode !== 'main') return;
    S.dog.giftDay = st.today(S).date;
    gift.remove();
    sfx.sparkle();
    say(fresh(DOG.gift), 'dog');
    const g = rollGift(0.25, 0.05);
    setTimeout(() => showModal({ custom: (host, done) => revealGift(host, { title: tr('fromDog', { dog: dogName() }), rewards: [g], line: LUCKY.levelUp }, done) }), 1200);
    st.save(S);
  };
  // hello, then straight away a joke (a cheering-up one if Lucky is sad)
  setTimeout(() => {
    sfx.bark();
    const called = taliCalled; taliCalled = false;
    if (!dogHere || !userActive() || mode !== 'main' || ask) return;
    antics.end(); // a scene the child started in these 0.7 s gives way to the hello
    const sad = tier() === 'low', T0 = st.today(S);
    let hello = S.dog.met ? [timed('dog', fresh(DOG.arrive)), timed('lucky', fresh(sad ? LUCKY.dogSad : LUCKY.dogHappy))] : [timed('lucky', pick(LUCKY.meetDog), 1500)];
    // at Halloween he comes trick-or-treating and Lucky gives him a sweet: on his first visit of the day in the last
    // week, and every time on the day itself
    const trick = S.dog.met && EV?.id === 'halloween' && (EV.days === 0 || (EV.days <= 7 && !T0.trickTreat));
    if (trick) T0.trickTreat = true;
    if (trick) hello =[timed('dog', DOG.trickOrTreat[0]), () => { const d = ui.dog.querySelector('.dog-body'); if (d) { const r = d.getBoundingClientRect(), sc = ui.scene.getBoundingClientRect(); antics.fly('🍬', luckyPoint(0.7, 0.6), [r.left - sc.left + r.width / 2, r.top - sc.top + r.height * 0.45], 700, { arc: 50, spin: 300, size: 26 }); } sfx.pop(); return 200; },
      timed('lucky', LUCKY.holidayThings.trickTreat[0]), () => { const d = ui.dog.querySelector('.dog-body'); if (d) hop(d, 'hop'); sfx.crunch(); return 300; }, timed('dog', DOG.sweetThanks[0])];
    // his arrival scene first (not on the first meeting, nor with a trick or treat); a joke straight away only when
    // Lucky is sad, to cheer him up (the others wait under his button: a long chat at the door is too much)
    const scene = S.dog.met && !trick && !called ? arrival.steps(taliKit()) : [];
    if (called && S.dog.met && !trick) return talk([timed('dog', fresh(DOG.called)), () => { if (dogHere && mode === 'main') openTogether(); return 200; }], true);
    S.dog.met = true;
    if (sad) taliJoke(DOG.cheer, [...scene, ...hello]);
    else talk([...scene, ...hello], true);
  }, entry === 'tgSneak' || tali.busy() ? 1900 : 700);
}

// ---------- Lucky and Tali play together (js/together.js) ----------

let tgRun = null, nextMomentAt = 0, leavingAt = 0;

// the scene kit for his arrivals, moments and departures
function taliKit() {
  const body = () => ui.dog.querySelector('.dog-body');
  return {
    line: (who, key) => timed(who, fresh(who === 'dog' ? DOG[key] : LUCKY.antics[key])),
    dogDo: (cls, ms) => { const b = body(); if (b) hop(b, cls, ms); },
    pose: (face, ms, cls, clsMs) => { setTemp(face, ms); if (cls) hop(ui.lucky, cls, clsMs); },
    fly: antics.fly, popUp: antics.popUp, fxAt, hearts: heartsBurst, sfx,
    luckyAt: luckyPoint,
    dogAt: (fx = 0.5, fy = 0.3) => { const b = body(); if (!b) return luckyPoint(1.4, 0.5); const r = b.getBoundingClientRect(), sc = ui.scene.getBoundingClientRect(); return [r.left - sc.left + r.width * fx, r.top - sc.top + r.height * fy]; },
    dogWear: (emoji, ms) => {
      const pic = emoji === '😎' && prop3d('taliShades');
      if (pic) { // on his nose, and they stay there when he makes a face
        dogWears = pic; tali.face('happy');
        setTimeout(() => { dogWears = ''; if (dogHere && !ui.dog.querySelector('.d-lie')) tali.face('happy'); }, ms);
        return;
      }
      const w = document.createElement('span');
      w.className = 'dog-wear';
      w.textContent = emoji;
      w.style.setProperty('--dw', ui.dog.offsetWidth + 'px');
      ui.dog.appendChild(w);
      setTimeout(() => w.remove(), ms);
    },
  };
}

// she calls him to play: he comes running, and the list of their games is open as soon as he has said hello
let taliCalled = false;
function callTali() {
  if (dogHere) return openTogether();
  if (st.isNight(Date.now(), S.settings) && !turbo()) return say(fresh(LUCKY.taliSleeps));
  taliCalled = true;
  S.dog.forceUntil = Date.now() + DOG_STAY;
  say(fresh(LUCKY.callTali));
  sfx.bark();
}

// "Play together": she picks one of the eight, as many as she likes while he is here
function openTogether() {
  // her stars and the highest step she has been on; the game's own number on the last one
  const list = TOGETHER, both = (k, v) => [T('ru', k, v), T('en', k, v)], stars = (id) => S.games.best['tg_' + id] || 0, rec = (g) => recordOf(S.games, g, both);
  const html = `<div class="game-list">${list.map((g) => `<button class="game-item" data-id="${g.id}">
    <span class="gi-emoji">${g.e}</span><span class="gi-text"><b>${L(g.name)}</b><small>${L(g.hint)}</small></span>${stepOf(S.games, g.id) < topOf(S.games, g.id) ? `<span class="gi-eased">${tr('tgEased')}</span>` : ''}${stars(g.id) ? `<i class="gi-best">${STEPS[topOf(S.games, g.id) - 1]} ${'⭐'.repeat(stars(g.id))}${rec(g) ? `<u>🏆 ${L(rec(g))}</u>` : ''}</i>` : ''}</button>`).join('')}</div>`;
  openSheet(`🐾 ${tr('playTogether')}`, html, (root) => root.querySelectorAll('.game-item').forEach((b) => {
    b.onclick = () => { sfx.tap(); closeSheet(); startTogether(list.find((g) => g.id === b.dataset.id)); };
  }));
}

// a photo of the two of them: where, what faces they pulled, what he had on
const PHOTOS_MAX = 60;
const photoArt = (p) => `<span class="ph">${thumb(p.k)}<span class="ph-l">${luckyPic({ face: p.f, wear: p.w || {} })}</span><span class="ph-d">${art.dog({ face: p.d })}</span></span>`;

function startTogether(game) {
  if (mode !== 'main' || !dogHere || !game) return;
  stopChain();
  antics.end();
  tali.stop();
  mode = 'together';
  if (toastOn) { const html = ui.toast.innerHTML; hideToast(); toastQ.unshift([html, 3000]); } // notices wait for the end of the game
  const d = S.dog;
  d.stayUntil = Math.max(d.stayUntil, Date.now() + 90e3); // he doesn't go home in the middle of a game
  d.games = (d.games || 0) + 1;
  d.playedGames = [...(d.playedGames || []).filter((id) => id !== game.id), game.id];
  stat('dogPlays');
  st.save(S);
  tgRun = playTogether(game, {
    ui, key: sceneKey(), wide: isWide, sfx, hop, setTemp, LUCKY, DOG, lang: S.lang, translate: S.settings.translate, life, skyOf, now: { light: placeLight(), winter: placeWinter() },
    say: (list, who) => say(fresh(list), who),
    fly: antics.fly, popUp: antics.popUp, fxAt, hearts: heartsBurst, luckyPoint, taliFace: (f, ms) => tali.face(f, ms),
    photo: (p) => photoArt({ ...p, k: sceneKey(), w: S.wear }),
    keepPhoto: (p) => { S.photos = [...(S.photos || []), { ...p, k: sceneKey(), w: { ...S.wear }, at: st.dayKey() }].slice(-PHOTOS_MAX); st.save(S); },
    peek: (o) => { if (window.game) window.game.tg = o; },
    knows: (k) => knows(`tg_${game.id}:${k}`), learn: (k) => learn(`tg_${game.id}:${k}`), best: S.games.best['tg_' + game.id] || 0,
    step: (id) => stepOf(S.games, id), pic: (face) => luckyPic({ face, wear: S.wear }), both: (k, v) => [T('ru', k, v), T('en', k, v)],
    // it is over: what it brought is kept before the end card (a window for a new level waits till the card is closed)
    onScore: (stars, id, n) => {
      const step = keepStep(S.games, id, stars, n);
      S.games.best['tg_' + id] = Math.max(S.games.best['tg_' + id] || 0, stars);
      st.boost(S, 'fun', 15);
      renderStats();
      setTemp('happy', 1500);
      // 2 to 5 hearts a game, up to 15 a day
      award(addH(2 + Math.max(0, Math.min(3, stars)), 'dog', 15));
      st.save(S);
      return step;
    },
    // the card is closed (again: once more the same), or she left before the end. While the card is up Tali stays (tgRun)
    onEnd: (again) => {
      tgRun = null;
      if (mode === 'together') mode = 'main';
      tali.wait(16e3);
      nextMomentAt = Date.now() + 60e3;
      S.dog.stayUntil = Math.max(S.dog.stayUntil, Date.now() + 2 * 60e3); // time for another one
      if (again) return startTogether(game);
      shieldTaps();
      setTimeout(nextToast, 1500);
    },
  });
}

// a little moment of theirs while he is here (nose to nose, a butterfly, a stick, a nap, a snack)
function taliMoment(now) {
  if (now < nextMomentAt || mode !== 'main' || sheetOpen || modalOpen || ask || chainQ.length || antics.busy() || tali.busy() || !userActive() || now < busyUntil || !pace.may(2)) return;
  nextMomentAt = now + 100e3 + Math.random() * 60e3;
  talk(pick(MOMENTS)(taliKit()), true);
}

// ---------- Tali's jokes ----------

const JOKES_PER_VISIT = 5;
const jokesLeft = () => (turbo() ? 99 : JOKES_PER_VISIT - S.dog.jokes);
// Roughly how long a line takes when spoken (Tali talks fast), so jokes keep their rhythm
const pauseFor = (pair, min = 900, who = 'dog') => Math.max(min, 400 + pair[1].length * (who === 'lucky' ? 85 : 75)); // long enough for the clip
const timed = (who, pair, min = 1200) => [who, ...pair, pauseFor(pair, min, who)];

// Not repeated soon; new ones first, so the joke book keeps growing
function nextJoke() {
  const J = S.jokes;
  const pool = JOKES.filter((j) => !J.recent.includes(j.id));
  const unheard = pool.filter((j) => !J.heard.includes(j.id));
  const j = pick(unheard.length ? unheard : pool.length ? pool : JOKES);
  J.recent.push(j.id);
  while (J.recent.length > 60) J.recent.shift();
  return j;
}

// A joke as a little scene: the question (Lucky thinks) or a knock-knock (Lucky plays along), the punchline with a
// ba-dum-tss, Lucky laughs and does something that fits the joke, then he comments
function jokeSteps(j) {
  const punch = () => { const b = ui.dog.querySelector('.dog-body'); if (b) hop(b, 'hop'); sfx.rimshot(); return 450; };
  const react = () => {
    if (!dogHere) return -1;
    if (!S.jokes.heard.includes(j.id)) { S.jokes.heard.push(j.id); stat('jokesHeard'); }
    st.boost(S, 'fun', 5);
    renderStats();
    award(addH(1, 'joke', 4));
    st.save(S);
    return antics.laughAt(j.do) || 800;
  };
  const setup = j.kk
    ? [['dog', ...DOG.knock[0], 1300], ['lucky', ...LUCKY.whosThere[0], 1500], ['dog', ...j.kk, pauseFor(j.kk)], ['lucky', ...j.who, j.cut ? 750 : pauseFor(j.who, 900, 'lucky')]]
    : [['dog', ...j.q, pauseFor(j.q, 1500)], () => { antics.think(); return 1300; }];
  return [...setup, ['dog', ...j.a, pauseFor(j.a)], punch, react, ['lucky', ...(j.say || fresh(LUCKY.jokeLaugh))]];
}

// Tali tells a joke (up to 3 a visit); lead is his line before it, before is a scene to play first
function taliJoke(lead = null, before = []) {
  if (!dogHere || jokesLeft() <= 0 || ask || mode !== 'main') return false;
  S.dog.jokes++;
  const ears = lead === DOG.jokeNew ? pickIdiom('joke', 0.35, true) : null;
  // after the last joke of the visit: "That's all my jokes for now! I'll learn some new ones."
  const last = jokesLeft() <= 0 ? [() => { const b = ui.dog.querySelector('.dog-body'); if (b) hop(b, 'hop'); return 300; }, timed('dog', DOG.jokesOut[0])] : [];
  talk([...before, ...(lead ? [timed('dog', fresh(lead))] : []), ...(ears ? idiomSteps(ears) : []), ...jokeSteps(nextJoke()), ...last], true);
  st.save(S);
  return true;
}

// The joke book in the collection: tap a joke to hear it again (and tell it to friends at school)
let jokeTimers = [];
function stopJokeBook() { jokeTimers.forEach(clearTimeout); jokeTimers = []; }
function playJoke(j) {
  stopJokeBook();
  const steps = j.kk ? [['dog', DOG.knock[0]], ['lucky', LUCKY.whosThere[0]], ['dog', j.kk], ['lucky', j.who], ['dog', j.a]] : [['dog', j.q], ['dog', j.a]];
  let t = 0;
  jokeTimers = steps.map(([who, pair], i) => {
    const at = t;
    t += pair === j.who && j.cut ? 750 : pauseFor(pair, i === 0 && j.q ? 1500 : 900) + (pair === j.q ? 800 : 0);
    return setTimeout(() => speak(fill(L(pair), S.lang), S.lang, who), at);
  });
  jokeTimers.push(setTimeout(() => sfx.rimshot(), t));
}

// ---------- fun English: idioms Lucky acts out ----------

const IDIOMS_PER_DAY = 3, IDIOM_GAP = 3 * 864e5;
// An idiom that fits this moment ('any' for any of them): at most 3 a day, each one not again for 3 days, new ones first
function pickIdiom(when, chance = 0.5, inChain = false) {
  if (mode !== 'main' || ask || sheetOpen || modalOpen || (!inChain && (chainQ.length || antics.busy())) || !userActive()) return null;
  const T0 = st.today(S);
  if ((!turbo() && (T0.idioms || 0) >= IDIOMS_PER_DAY) || Math.random() > chance) return null;
  const now = Date.now();
  const pool = IDIOMS.filter((x) => (when === 'any' || x.when === when) && now - (S.idioms.at[x.id] || 0) > IDIOM_GAP);
  if (!pool.length) return null;
  const unheard = pool.filter((x) => !S.idioms.heard.includes(x.id));
  return pick(unheard.length ? unheard : pool);
}

// Lucky says the idiom, acts it out literally, then explains what it really means.
// It counts towards the day's three when the picture really starts (a replay from the collection doesn't count).
function idiomSteps(it, intro = false, counts = true) {
  return [
    ...(intro ? [timed('lucky', fresh(LUCKY.idiomIntro))] : []),
    ['lucky', ...it.say, 1100], // the picture starts while he is still saying it
    () => {
      const ms = antics.idiomShow(it.show);
      if (!ms) return -1;
      if (counts) { const T0 = st.today(S); T0.idioms = (T0.idioms || 0) + 1; S.idioms.at[it.id] = Date.now(); }
      if (!S.idioms.heard.includes(it.id)) { S.idioms.heard.push(it.id); stat('idiomsSeen'); }
      st.save(S);
      return ms;
    },
    ['lucky', ...it.mean],
  ];
}

function maybeIdiom(when, chance = 0.5) {
  if (when !== 'sleepSoon' && Date.now() < quietUntil) return false; // a saying would cut "soon I'll rest" short
  const it = pickIdiom(when, chance);
  if (!it) return false;
  talk(idiomSteps(it, ['any', 'idle', 'rare'].includes(when)), true);
  return true;
}

// From the collection: Lucky acts it out again (doesn't count towards the 3 a day)
function replayIdiom(it) {
  closeSheet();
  setTimeout(() => { if (mode === 'main' && !ask && !modalOpen) talk(idiomSteps(it, false, false), true); }, 450);
}

// ---------- tongue twisters: Tali asks for one a visit, Lucky says it once (all of them, at three speeds, are in the
// collection's English tab) ----------

const TWISTERS_PER_VISIT = 3;
const twistersLeft = () => (turbo() ? 99 : TWISTERS_PER_VISIT - (S.dog.twisters || 0));
const SPEEDS = [[0.85, '🐢'], [1.25, '🐇'], [1.7, '🚀']];

function nextTwister() {
  const T = S.twisters;
  const pool = TWISTERS.filter((x) => !T.recent.includes(x.id));
  const unheard = pool.filter((x) => !T.heard.includes(x.id));
  const tw = pick(unheard.length ? unheard : pool.length ? pool : TWISTERS);
  T.recent.push(tw.id);
  while (T.recent.length > 12) T.recent.shift();
  return tw;
}

function taliTwister() {
  if (!dogHere || twistersLeft() <= 0 || ask || mode !== 'main' || chainQ.length) return false;
  S.dog.twisters = (S.dog.twisters || 0) + 1;
  const tw = nextTwister();
  const frog = pickIdiom('twister', 0.35, true); // sometimes: "Ahem! I've got a frog in my throat!"
  talk([
    timed('dog', fresh(DOG.twisterAsk)),
    ...(frog ? idiomSteps(frog) : []),
    () => {
      const ms = say(tw.t, 'lucky', { chain: true });
      if (!ms) return -1;
      antics.twistPose(1);
      return ms + 600;
    },
    () => {
      if (!S.twisters.heard.includes(tw.id)) { S.twisters.heard.push(tw.id); stat('twistersSaid'); }
      st.boost(S, 'fun', 4);
      renderStats();
      award(addH(1, 'twister', 3));
      st.save(S);
      const b = ui.dog.querySelector('.dog-body');
      if (b) hop(b, 'dogspin', 1400);
      sfx.bark();
      return 300;
    },
    timed('dog', fresh(DOG.twisterDone)),
  ], true);
  st.save(S);
  return true;
}

// Tali: tap - he barks, double tap - spins after his tail, long press - belly rub
gestures(ui.dog, (t) => (mode === 'main' ? t.closest('.dog-body') : null), (kind, body, p) => {
  tali.stop(); // she touches him: he stops what he was doing and comes back
  if (kind === 'press') { if (!p.second) { sfx.bark(); hop(body); say(fresh(DOG.tap), 'dog'); } return; }
  antics.dog(kind, body);
});

// He waves goodbye, yawns and goes for a nap, hears them calling him home, or runs off after a ball
function dogLeave(silent = false) {
  if (!dogHere) return;
  if (leavingAt) { if (silent || Date.now() - leavingAt > 15e3) goHome(silent, true); return; } // a goodbye scene is on
  const dep = !silent && mode === 'main' && !sheetOpen && !modalOpen && !ask && !chainQ.length ? pick(DEPARTURES) : null;
  if (!dep) return goHome(silent);
  leavingAt = Date.now();
  talk([...dep(taliKit()), () => { goHome(false, true); return 0; }], true);
}
function goHome(silent, saidBye = false) {
  if (!dogHere) return;
  dogHere = false;
  if (careRow === 'tali') careRow = null;
  if (!careRow) refreshBar(); // the bar without him; a check-up or a nest keeps its own
  leavingAt = 0;
  if (!silent && !saidBye && mode === 'main' && !sheetOpen) sayAuto(fresh(DOG.bye), 'dog');
  const gone = () => { if (!dogHere) { ui.dog.innerHTML = ''; ui.scene.classList.remove('has-dog'); tali.reset(); ui.scene.querySelector('.gift')?.remove(); } };
  if (silent) return gone();
  if (isWide && !INDOORS.has(sceneKey())) return tali.leave(gone); // back into the distance
  ui.dog.querySelector('.dog-body')?.classList.add('leave');
  setTimeout(gone, 1200);
}

// Tali's visits happen while the child plays, not at set times, so there is nothing to miss:
// in the day's first session always (after 1.5-3.5 minutes of play), in later ones 60% of the time,
// at most 3 a day and 40 minutes apart. He stays about 6 minutes; never at night or while Lucky sleeps.
const DOG_STAY = 6 * 60e3, DOG_GAP = 20 * 60e3, DOG_PER_DAY = 6;
let dogDueAt = null, lastActiveMs = 0;

function planDog() {
  const d = S.dog, seenToday = d.day === st.today(S).date && d.n > 0;
  dogDueAt = Math.random() < (seenToday ? 0.6 : 1) ? (90 + Math.random() * 120) * 1000 : null;
}

function updateDog(now, asleep) {
  const d = S.dog, T0 = st.today(S, now);
  if (d.day !== T0.date) { d.day = T0.date; d.n = 0; }
  if (S.session.activeMs + 5000 < lastActiveMs) planDog(); // a new session has started
  lastActiveMs = S.session.activeMs;
  const forced = now < d.forceUntil;
  if (dogHere) {
    if (forced) { d.stayUntil = Math.max(d.stayUntil, d.forceUntil); d.forceUntil = 0; } // invited while here: he stays longer
    if (asleep && tgRun) tgRun.cancel();
    // time to go home (never in the middle of a joke or a game); at once when Lucky falls asleep
    if (asleep || (now >= d.stayUntil && !chainQ.length && !tgRun && ((!antics.busy() && now >= busyUntil) || now >= d.stayUntil + 90e3))) { d.lastAt = now; dogLeave(asleep); st.save(S); }
    else if (!asleep && !tgRun) taliMoment(now);
    return;
  }
  if (asleep || mode !== 'main' || sheetOpen || modalOpen || ask || chainQ.length || antics.busy() || Date.now() < quietUntil || (!forced && Date.now() < busyUntil)) return; // on his own he lets Lucky finish; invited, he comes at once
  // one visitor at a time: not while the frog is here, nor right after her
  if (!forced && (ui.scene.querySelector('.frog') || now - frogGoneAt < 30e3)) return;
  const due = forced || (dogDueAt !== null && S.session.activeMs >= dogDueAt && d.n < DOG_PER_DAY
    && now - (d.lastAt || 0) > DOG_GAP && !st.isNight(now, S.settings) && windowActive() && now - lastInput < 30e3);
  if (!due || (!forced && !pace.may(3, { id: 'tali' }))) return;
  dogDueAt = null;
  if (!forced) d.n++;
  d.stayUntil = forced ? d.forceUntil : now + DOG_STAY;
  d.forceUntil = 0;
  d.games = 0;
  d.jokes = 0;
  d.twisters = 0;
  dogArrive();
  st.save(S);
}

// ---------- sleep ----------

function fmtTime(t) {
  return new Date(t).toLocaleTimeString(S.lang === 'ru' ? 'ru-RU' : 'en-IE', { hour: '2-digit', minute: '2-digit' });
}

function renderSleep(force = false) {
  const now = Date.now();
  const night = st.isNight(now, S.settings) && now >= (S.session.wakeUntil || 0);
  const done = !night && now >= S.session.napUntil && dayDone();
  const until = night || done ? st.nextWake(now, S.settings) : S.session.napUntil;
  const key = `${night}-${done}-${until}-${S.lang}-${strict()}`;
  if (!force && key === sleepKey) return;
  sleepKey = key;
  const m = MISSIONS[st.missionIndex(S, MISSIONS.length)];
  const time = fmtTime(until);
  ui.overlay.className = 'overlay show sleep-ov' + (night ? '' : ' rest');
  cover(true);
  document.documentElement.style.setProperty('--sleep-top', night ? '#070B26' : '');
  const bgHtml = night ? picture('night', lightNow()) + holidayLayers('night') : `${picture(sceneKey(), lightNow())}${[...ui.bg.querySelectorAll('.ev-layer, .ev-top')].map((l) => l.outerHTML).join('')}<div class="rest-decor">${ui.decor.innerHTML}${ui.decorFront.innerHTML}</div><div class="rest-veil"></div>`;
  requestAnimationFrame(() => {
    const rd = ui.overlay.querySelector('.rest-decor'), bg = ui.overlay.querySelector('.sleep-bg');
    if (rd && bg) { const r = bg.getBoundingClientRect(); fitLayer(rd, r.width, r.height); }
  });
  ui.overlay.innerHTML = `<div class="sleep-bg">${bgHtml}</div>
    <button class="shooting" aria-label="star">🌠</button>
    <button class="icon-btn gear gear-sleep" aria-label="parents">⚙️</button>
    <div class="sleep-content">
      <h1>${night ? tr('nightTitle') : done ? tr('dayDoneTitle') : tr('napTitle')} 🌙</h1>
      <p>${night ? tr('nightSub', { time }) : done ? tr('dayDoneSub', { time }) : tr('napSub', { time })}</p>
      ${strict() ? '' : `<button class="btn wake-him">☀️ ${tr('wakeHim')}${S.settings.translate ? `<small>${T(other(), 'wakeHim')}</small>` : ''}</button>`}
      <div class="sleep-lucky">${nest.art()[0]}${luckyPic({ face: 'sleep', wear: S.wear })}${nest.art()[1]}<div class="zzz"><span>z</span><span>z</span><span>Z</span></div></div>
      ${!night && !S.today.missionDone ? `<div class="card idea" role="button"><div class="muted">${tr('napIdea')}</div><div class="task"><span class="t-emoji">${m.emoji}</span>${bi(m.text)}</div></div>` : ''}
    </div>`;
  ui.overlay.querySelector('.sleep-lucky').onclick = (e) => {
    toast('🤫 ' + tr('shh'), 2000);
    sfx.note(262);
    const r = ui.overlay.getBoundingClientRect();
    const z = document.createElement('span');
    z.className = 'float snore';
    z.textContent = '💤';
    z.style.left = (e.clientX - r.left) + 'px';
    z.style.top = (e.clientY - r.top) + 'px';
    z.style.setProperty('--dx', '20px');
    ui.overlay.appendChild(z);
    setTimeout(() => z.remove(), 1400);
  };
  ui.overlay.querySelector('.sleep-bg').onclick = (e) => {
    const t = e.target.closest('[data-tap]');
    if (!t) return;
    hop(t, 'tapped');
    if (t.dataset.tap === 'moon') sfx.note(523); else sfx.note(pick([784, 880, 988, 1175]));
  };
  const idea = ui.overlay.querySelector('.idea');
  if (idea) idea.onclick = () => { sfx.pop(); hop(idea, 'wiggle', 500); toast('🥷 ' + tr('napIdeaTap'), 3000); };
  ui.overlay.querySelector('.shooting').onclick = (e) => { e.currentTarget.classList.add('caught'); sfx.sparkle(); toast('🌠 ' + tr('wish'), 3000); };
  bindParentGear(ui.overlay.querySelector('.gear-sleep'));
  const wk = ui.overlay.querySelector('.wake-him');
  if (wk) wk.onclick = () => { if (wk.disabled) return; wk.disabled = true; sfx.yawn(); hop(ui.overlay.querySelector('.sleep-lucky'), 'wiggle', 900); setTimeout(() => { if (mode === 'sleep') wakeHim(); }, 900); };
}

function enterSleep() {
  antics.end();
  antics.clearProps();
  if (mode === 'edit') finishEdit(true);
  if (mode === 'wash') finishWash();
  if (mode === 'brush') finishBrush();
  if (mode === 'nest') nest.end();
  if (mode === 'train') endTraining();
  if (mode === 'show') endShow();
  if (mode === 'checkup') endCheckup(false);
  cancelAsk();
  silence();
  ui.scene.querySelectorAll('.surprise, .visitor, .frog').forEach((x) => x.remove());
  closeSheet();
  mode = 'sleep';
  sleepKey = '';
  renderSleep(true);
}

function exitSleep() {
  mode = 'main';
  if (careRow && careRow !== 'story') buildActions();
  ui.overlay.className = 'overlay';
  ui.overlay.innerHTML = '';
  cover(false);
  renderLucky(true);
  pace.open();
  updateEvent(); // a new day may have brought a holiday
  applyNinjaLook();
  if (woken) { woken = false; setTemp('tired', 2600); hop(ui.lucky, 'stretchUp', 1600); sayAuto(fresh(st.isNight(Date.now(), S.settings) ? LUCKY.wokeNight : LUCKY.wokeByYou)); } else if (!holidayHi()) sayAuto(fresh(LUCKY.woke));
  if (!document.hidden) wokeAt = Date.now();
  sfx.happy();
}
let wokeAt = 0; // he has just said good morning (coming back to the app wakes him up first)

// "Soon I'll need a rest": it stays on the screen a few seconds (a tap doesn't sweep it away; he still moves) and
// comes once more 20 s before the rest. It waits until Lucky can say it (not over a question, a joke or a line that is
// playing), and the rest is counted from the moment it was seen: false means not yet, the loop tries again a second
// later. late: the limit passed a while ago, so it cuts in (still not over a question or Tali's joke)
function sleepSoon(late = false) {
  const free = Date.now() >= busyUntil && !ask && !chainQ.length;
  if (!free && !late) return false;
  const shown = free ? maybeIdiom('sleepSoon', 0.5) || sayAuto(fresh(LUCKY.sleepSoon)) > 0 : say(fresh(LUCKY.sleepSoon), 'lucky', { urgent: true }) > 0;
  if (!shown) return false;
  quietUntil = Date.now() + 4000;
  setTimeout(() => { if (mode === 'main' && !document.hidden && sayAuto(fresh(LUCKY.sleepSoon))) quietUntil = Date.now() + 4000; }, 40e3);
  return true;
}

// She has been playing for a while: he has an idea for a little break. Nothing closes; it is a move to do together.
function breakIdea(now) {
  if (turbo() || mode !== 'main' || S.session.activeMs < S.settings.sessionMin * 60e3) return;
  if (sheetOpen || modalOpen || ask || chainQ.length || antics.busy() || now < busyUntil || now - lastInput > 60e3 || !pace.may(3, { id: 'break' })) return;
  S.session.activeMs = 0; // (a new stretch of play begins: Tali may come again)
  S.session.warned = false;
  sayAuto(fresh(LUCKY.breakIdea));
  setTemp('happy', 3200); hop(ui.lucky, 'stretchUp', 1600);
}
// Asleep, but she wants him: he wakes up. At night he stays up while she is with him, and lies down again soon after.
const AWAKE = 15 * 60e3;
function wakeHim() {
  const now = Date.now();
  S.session.napUntil = 0;
  S.session.activeMs = 0;
  S.session.warned = false;
  if (st.isNight(now, S.settings)) S.session.wakeUntil = Math.max(S.session.wakeUntil || 0, now + AWAKE);
  woken = true;
  st.save(S);
  loop();
}
let woken = false; // by her, just now
let wasUp = false; // he was awake a second ago

function startNap() {
  S.session.wakeUntil = 0;
  S.session.napUntil = Date.now() + S.settings.napMin * 60e3;
  S.session.activeMs = 0;
  S.session.warned = false;
  sfx.sleep();
  st.save(S);
  loop();
}

function askBed() {
  if (mode !== 'main') return;
  showModal({
    art: luckyPic({ face: 'tired', wear: S.wear }),
    title: tr('putToBed'),
    text: tr(strict() ? 'bedTill' : 'bedTillSoft', { time: fmtTime(Date.now() + S.settings.napMin * 60e3) }),
    buttons: [
      { label: `🌙 ${tr('yes')}`, onClick: () => {
        say(fresh(S.pet.energy < 45 ? [...LUCKY.bedSleepy, ...LUCKY.bedThanks] : LUCKY.bedNotSleepy));
        award(addH(3, 'bed', 3));
        setTimeout(startNap, 1800);
      } },
      { label: tr('no') },
    ],
  });
}

// ---------- parents ----------

// Password-protected parents' area. A default password works until the parent sets their own inside;
// the recovery password from the README always works (config.js). Only the hash of the parent's own password
// is stored, only on this phone.
let adminUntil = 0;
const pwHash = (v) => st.hash(v.trim().toLowerCase());
const passwordOk = (v) => {
  const h = pwHash(v);
  return h === (st.parentHash() ?? pwHash(CONFIG.parent.password)) || h === pwHash(CONFIG.parent.recovery);
};

function bindParentGear(btn) {
  btn.addEventListener('click', () => { sfx.tap(); askPassword(); });
}

function pwCard(host, text, fields, onOk, done) {
  host.innerHTML = `<div class="modal-card pw-card"><h2>🔒 ${tr('parent')}</h2><p>${text}</p>
    ${fields.map((ph) => `<input type="password" class="pw" placeholder="${ph}" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="done">`).join('')}
    <p class="pw-err"></p>
    <div class="m-btns"><button class="btn pink pw-ok">${tr('pwOk')}</button><button class="btn pw-cancel">${tr('pwCancel')}</button></div></div>`;
  const inputs = [...host.querySelectorAll('.pw')];
  const err = (msg) => { host.querySelector('.pw-err').textContent = msg; inputs.forEach((i) => { i.value = ''; hop(i, 'shake'); }); inputs[0].focus(); sfx.tap(); };
  setTimeout(() => inputs[0].focus(), 60);
  const ok = () => onOk(inputs.map((i) => i.value), err);
  host.querySelector('.pw-ok').onclick = ok;
  inputs.forEach((i, n) => { i.onkeydown = (e) => { if (e.key !== 'Enter') return; if (n < inputs.length - 1) inputs[n + 1].focus(); else ok(); }; });
  host.querySelector('.pw-cancel').onclick = () => { sfx.tap(); done(); };
}

function fmtDateTime(t) {
  return new Date(t).toLocaleString(S.lang === 'ru' ? 'ru-RU' : 'en-IE', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
}

let pwOpen = false;
function askPassword() {
  if (Date.now() < adminUntil) return openParent();
  if (pwOpen) return;
  pwOpen = true;
  showModal({ cls: '', custom: (host, doneModal) => {
    const done = () => { pwOpen = false; doneModal(); };
    const ask = () => {
      pwCard(host, tr('pwHint'), [''], ([a], err) => {
        if (!passwordOk(a)) return err(tr('pwWrong'));
        adminUntil = Date.now() + 3 * 60e3;
        done();
        openParent();
      }, done);
      host.querySelector('.m-btns').insertAdjacentHTML('afterend', `<button class="btn ghost pw-forgot">${tr('pwForgot')}</button>`);
      // Forgot it: the recovery password from the README opens the area, then a new password can be set there
      host.querySelector('.pw-forgot').onclick = () => {
        sfx.tap();
        host.innerHTML = `<div class="modal-card pw-card"><h2>🔒 ${tr('pwForgot')}</h2><p>${tr('pwForgotText')}</p>
          <div class="m-btns"><button class="btn pink pw-back">${tr('pwOk')}</button></div></div>`;
        host.querySelector('.pw-back').onclick = () => { sfx.tap(); ask(); };
      };
    };
    ask();
  } });
}

// Confirm a parent action
function confirmBox(title, text, yes, onYes) {
  showModal({ art: '<div class="big-emoji">⚠️</div>', title, text, buttons: [{ label: yes, onClick: onYes }, { label: tr('pwCancel') }] });
}

function setTurbo(on) {
  if (on) {
    confirmBox(tr('turboOnTitle'), tr('turboOnText'), tr('turboOn'), () => {
      st.snapshot(S);
      S.turbo = true;
      st.save(S);
      renderTop();
      toast('⚡ ' + tr('turboActive'), 3000);
      openParent();
    });
  } else {
    confirmBox(tr('turboOffTitle'), tr('turboOffText'), tr('turboOff'), () => {
      if (st.restoreSnapshot(S.settings)) location.reload();
      else { S.turbo = false; st.save(S); renderTop(); openParent(); }
    });
  }
}

function resetAll() {
  confirmBox(tr('resetTitle'), tr('resetText'), tr('resetYes'), () => {
    confirmBox(tr('resetTitle2'), tr('resetText2'), tr('resetYes2'), () => { st.wipe(); location.reload(); });
  });
}

// Turbo tools: quickly show and test any feature
const TURBO_TOOLS = [
  ['level', '⬆️', () => { closeSheet(); S.hearts = st.levelNeed(S.level) - 1; award(st.addHearts(S, 1, 'turbo', Infinity)); }],
  ['full', '💯', () => { Object.assign(S.pet, { hunger: 100, fun: 100, clean: 100, energy: 100 }); renderStats(); }],
  ['sad', '😢', () => { Object.assign(S.pet, { hunger: 20, fun: 25, clean: 20, energy: 40 }); renderStats(); }],
  ['dog', '🐶', () => { S.dog.forceUntil = Date.now() + DOG_STAY; closeSheet(); loop(); }],
  ['frog', '🐸', () => { closeSheet(); showFrog(true); }],
  ['bug', '🦋', () => { closeSheet(); nextVisitorAt = 0; lastInput = Date.now(); loop(); }],
  ['ask', '❓', () => { closeSheet(); lastInput = Date.now(); busyUntil = 0; startAsk(pickAsk()); }],
  ['day', '🌅', () => { S.today = null; st.today(S); closeSheet(); toast('🌅 ' + tr('newDay'), 2000); }],
  ['nap', '💤', () => { closeSheet(); startNap(); }],
  ['idiom', '🎭', () => { closeSheet(); setTimeout(() => maybeIdiom('any', 1), 450); }],
  ['trick', '🎩', () => { closeSheet(); lastInput = Date.now(); setTimeout(() => { silence(); tricks.special('any', true); }, 600); }],
  ['holiday', '🎃', () => {
    const ids = [null, ...EVENTS.map((e) => e.id)], i = ids.indexOf(S.eventPreview || null);
    S.eventPreview = ids[(i + 1) % ids.length];
    closeSheet();
    updateEvent();
    toast(S.eventPreview ? `${EVENT_BY_ID[S.eventPreview].icon} ${L(EVENT_BY_ID[S.eventPreview].name)}` : `📅 ${tr('holidayAuto')}`, 2500);
  }],
];

function openParent() {
  const s = S.settings;
  const sel = (key, opts, fmt = (v) => v) => `<select data-k="${key}">${(opts.includes(s[key]) ? opts : [...opts, s[key]]).map((o) => `<option value="${o}" ${String(s[key]) === String(o) ? 'selected' : ''}>${fmt(o)}</option>`).join('')}</select>`;
  const times = (from, to) => { const r = []; for (let m = from; m <= to; m += 30) r.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${m % 60 ? '30' : '00'}`); return r; };
  const tog = (key) => `<label class="switch"><input type="checkbox" data-k="${key}" ${s[key] ? 'checked' : ''}><i></i></label>`;
  const played = Math.round((S.playedMs[st.today(S).date] || 0) / 60e3);
  const mood = MOODS.find(([id]) => id === S.today.mood);
  const viewed = Math.round((S.viewMs[st.today(S).date] || 0) / 60e3);
  const html = `<div class="card"><b>${tr('playedToday', { n: played })}</b><br>${tr('viewedToday', { n: viewed })}${mood ? `<br>${tr('moodToday')}: ${mood[1]} ${tr('mood_' + mood[0])}` : ''}</div>
    <div class="form">
      <label>${tr('strict')}${tog('strict')}</label>
      <p class="muted">${tr(s.strict ? 'strictOn' : 'strictOff')}</p>
      ${s.strict ? `<label>${tr('sessionLen')}${sel('sessionMin', [5, 10, 15, 20, 25, 30, 45], (v) => `${v} ${tr('min')}`)}</label>
      <label>${tr('napLen')}${sel('napMin', [15, 30, 60, 90, 120], (v) => `${v} ${tr('min')}`)}</label>
      <label>${tr('gamesPerRound')}${sel('gamesPerRound', [2, 3, 4, 5, 6])}</label>
      <label>${tr('roundGap')}${sel('roundGapMin', [60, 90, 120, 180, 240], (v) => `${String(v / 60).replace('.', S.lang === 'ru' ? ',' : '.')} ${tr('hours')}`)}</label>
      <label>${tr('dailyMax')}${sel('dailyMax', [30, 45, 60, 90, 120, 180, 0], (v) => (v ? `${v} ${tr('min')}` : tr('noLimit')))}</label>` : ''}
      <label>${tr('bedtime')}${sel('bedtime', times(19 * 60, 23 * 60))}</label>
      <label>${tr('wake')}${sel('wake', times(6 * 60, 9 * 60))}</label>
      <label>${tr('sound')}${tog('sound')}</label>
      <label>${tr('voice')}${tog('voice')}</label>
      <label>${tr('translate')}${tog('translate')}</label>
      <label>${tr('realPet')}${tog('realPet')}</label>
      <label>${tr('holidays')}${tog('holidays')}</label>
    </div>
    <div class="card"><div class="card-title">${tr('modeTitle')}</div>
      <div class="tabs mode-tabs"><button class="tab ${turbo() ? '' : 'on'}" data-m="std">🐢 ${tr('modeStd')}</button><button class="tab ${turbo() ? 'on' : ''}" data-m="turbo">⚡ ${tr('modeTurbo')}</button></div>
      <p class="muted">${turbo() ? tr('turboNote') : tr('stdNote')}</p>
      ${turbo() ? `<div class="tools">${TURBO_TOOLS.map(([id, e]) => `<button class="tool" data-t="${id}"><span>${e}</span>${tr('tool_' + id)}</button>`).join('')}</div>` : ''}
    </div>
    <div class="card pw-change"><div class="card-title">🔒 ${tr('pwChangeTitle')}</div>
      ${st.parentHash() ? '' : `<p class="muted">${tr('pwDefaultNote')}</p>`}
      <div class="pw-row"><input type="password" class="pw-new" placeholder="${tr('pwNewPh')}" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="done">
        <button class="btn ghost pw-eye" aria-label="show">👁</button><button class="btn pink pw-save">${tr('pwSave')}</button></div>
      <p class="pw-err"></p>
    </div>
    <div class="card sound-test"><div class="row wrap" style="margin:0"><button class="btn purple test-sound">🔊 ${tr('testSound')}</button></div><p class="muted sound-status"></p></div>
    <div class="row wrap">
      <button class="btn purple wake">⏰ ${tr('wakeLucky')}</button>
      <button class="btn pink invite">🐶 ${tr('inviteDog')}</button>
    </div>
    <p class="muted">${tr('installHint')}</p>
    <div class="row"><button class="btn ghost danger reset">${tr('resetAll')}</button></div>
    <p class="muted center app-version">Lucky v${VERSION} · build ${BUILD}</p>`;
  openSheet('⚙️ ' + tr('parent'), html, (root) => {
    root.querySelectorAll('select').forEach((x) => {
      x.onchange = () => { s[x.dataset.k] = /Min$|PerRound$|Max$/.test(x.dataset.k) ? Number(x.value) : x.value; S.session.warned = st.today(S).dayWarned = false; st.save(S); loop(); };
    });
    root.querySelectorAll('input[type=checkbox]').forEach((x) => {
      x.onchange = () => { s[x.dataset.k] = x.checked; setSound(s.sound); setVoice(s.voice); st.save(S); updateEvent(); if (x.dataset.k === 'strict') { const y = root.scrollTop; loop(); openParent(); ui.sheet.scrollTop = y; } };
    });
    root.querySelector('.wake').onclick = () => {
      S.session.napUntil = 0;
      S.session.activeMs = 0;
      S.session.warned = false;
      if (dayDone()) st.today(S).lifted = true; // the day's limit too, for today
      // At night: wake him until the morning (this night only); next night Lucky sleeps on schedule
      if (st.isNight(Date.now(), s)) { S.session.wakeUntil = st.nextWake(Date.now(), s); toast('⏰ ' + tr('wokeByParent', { time: fmtTime(S.session.wakeUntil) }), 3500); }
      st.save(S);
      closeSheet();
      loop();
    };
    root.querySelector('.invite').onclick = () => {
      S.dog.forceUntil = Date.now() + DOG_STAY;
      closeSheet();
      loop();
    };
    const showStatus = () => { const st2 = soundStatus(); root.querySelector('.sound-status').textContent = `Web Audio: ${st2.webAudio} · session: ${st2.session} · silent track: ${st2.silentTrack} · clips: ${st2.clips} · sound: ${st2.sound ? 'on' : 'off'} · voice: ${st2.voice ? 'on' : 'off'}`; };
    showStatus();
    root.querySelector('.test-sound').onclick = () => { testSound(say2(LUCKY.greet[2], 'en')); setTimeout(showStatus, 600); setTimeout(showStatus, 2000); };
    root.querySelector('.reset').onclick = () => { sfx.tap(); closeSheet(); resetAll(); };
    // a new parent password: no need for the old one, the parent is already inside
    const pwIn = root.querySelector('.pw-new'), pwErr = root.querySelector('.pw-change .pw-err');
    root.querySelector('.pw-eye').onclick = () => { pwIn.type = pwIn.type === 'password' ? 'text' : 'password'; };
    const savePw = () => {
      if (pwIn.value.trim().length < 4) { pwErr.textContent = tr('pwShort'); hop(pwIn, 'shake'); return; }
      st.setParentHash(pwHash(pwIn.value));
      sfx.happy();
      toast('🔒 ' + tr('pwSaved'), 2500);
      openParent();
    };
    root.querySelector('.pw-save').onclick = savePw;
    pwIn.onkeydown = (e) => { if (e.key === 'Enter') savePw(); };
    root.querySelectorAll('.mode-tabs .tab').forEach((b) => {
      b.onclick = () => { if ((b.dataset.m === 'turbo') !== turbo()) { sfx.tap(); closeSheet(); setTurbo(b.dataset.m === 'turbo'); } };
    });
    root.querySelectorAll('.tool').forEach((b) => { b.onclick = () => { sfx.sparkle(); TURBO_TOOLS.find(([id]) => id === b.dataset.t)[2](); }; });
  });
}

// ---------- chatter ----------

// When the child is just watching: rare calm lines, mostly mood-based
function ambientTalk() {
  const list = Math.random() < 0.6 ? LUCKY.tier[tier()] : LUCKY[pick(['idle', 'facts', 'ninja', 'compliments'])];
  say(fresh(list), 'lucky', { auto: true, ambient: true });
}

const IDLE_BAG = [['idle', 3], ['questions', 2], ['jokes', 2], ['facts', 2], ['ninja', 1], ['compliments', 1], ['outside', 2], ['phraseHint', 0.6], ['riddle', 1.5], ['realPet', 1]];
const NEED_LINES = { hunger: 'hungry', energy: 'tired', fun: 'bored', clean: 'dirty' };

// Line choice: mostly about unmet needs and mood, sometimes general topics and rare lines
function idleTalk() {
  const p = S.pet, t = tier();
  if (Math.random() < 0.03) { if (maybeIdiom('rare', 0.5)) return; return sayAuto(fresh(LUCKY.rare)); }
  if (t === 'low' && maybeIdiom('low', 0.25)) return;
  if ((S.playedMs[S.today.date] || 0) > 40 * 60e3 && maybeIdiom('playedLong', 0.3)) return;
  if (Math.random() < 0.08 && maybeIdiom(Math.random() < 0.3 ? 'idle' : 'any', 1)) return;
  // holidays: a word about it now and then (Tali has his own in the last week)
  if (EV && EV.stage >= 2 && LUCKY.holiday[EV.id] && Math.random() < 0.1) return sayAuto(fresh(LUCKY.holiday[EV.id].idle));
  if (dogHere && EV && EV.stage >= 3 && EV.days <= 7 && dogHoliday()?.length && Math.random() < 0.15) return sayAuto(fresh(dogHoliday()), 'dog');
  if (dogHere && jokesLeft() > 0 && Math.random() < (t === 'low' ? 0.6 : 0.2)) return taliJoke(t === 'low' ? DOG.cheer : DOG.jokeMore);
  if (dogHere && Math.random() < 0.25) return prank(fresh(PRANKS));
  if (dogHere && Math.random() < 0.45) return talk(acted(fresh(CHATS)));
  const needs = Object.keys(NEED_LINES).filter((k) => p[k] < 40);
  if (needs.length && Math.random() < 0.7) return sayAuto(fresh(LUCKY[NEED_LINES[pick(needs)]]));
  if (st.minutesToBed(Date.now(), S.settings) <= 60 && Math.random() < 0.4) return sayAuto(fresh(LUCKY.evening));
  if (!S.today.missionDone && Math.random() < 0.12) { if (maybeIdiom('missionHint', 0.4)) return; return sayAuto(fresh(LUCKY.missionHint)); }
  if (Math.random() < (t === 'low' ? 0.75 : 0.5)) return sayAuto(fresh(LUCKY.tier[t]));
  const bag = IDLE_BAG.filter(([k]) => (k !== 'realPet' || S.settings.realPet) && !(t === 'low' && (k === 'jokes' || k === 'riddle')));
  let x = Math.random() * bag.reduce((a, [, w]) => a + w, 0);
  const [kind] = bag.find(([, w]) => (x -= w) < 0) || bag[0];
  if (kind === 'riddle') return riddle(fresh(RIDDLES));
  sayAuto(fresh(LUCKY[kind]));
}

// Mood changes: celebrate recovering and being thrilled; when thrilled he binkies on his own
let prevTier = null, recoveredAt = 0, nextBinkyAt = 0, nextTailAt = Date.now() + 120e3;
function moodEvents(now, T0) {
  const t = tier();
  if (mode === 'main' && userActive() && !antics.busy() && !sheetOpen && !modalOpen) {
    if (prevTier === 'low' && t !== 'low' && now - recoveredAt > 180e3) { recoveredAt = now; sayAuto(fresh(LUCKY.recovered)); }
    else if (t === 'max' && prevTier && prevTier !== 'max' && !T0.maxSaid) { T0.maxSaid = true; if (!maybeIdiom('max', 0.6)) { sayAuto(fresh(LUCKY.maxReached)); binky(true); } }
    else if (t === 'max' && now > nextBinkyAt && pace.may(0)) { nextBinkyAt = now + 110e3 + Math.random() * 80e3; if (prevTier === 'max') binky(true); }
    else if ((t === 'happy' || t === 'max') && now > nextTailAt && now >= busyUntil && !ask && pace.may(1)) { nextTailAt = now + 200e3 + Math.random() * 160e3; if (prevTier && Math.random() < 0.5) chaseTail(); }
  }
  prevTier = t;
}

// ---------- main loop ----------

function loop() {
  const now = Date.now();
  clockBack(now);
  if (clockBack.on && !modalOpen && !sheetOpen && (mode === 'main' || mode === 'sleep')) { newVersion(); return; }
  st.applyDecay(S, now);
  const T0 = st.today(S, now);
  // at night he stays up while she is with him: the clock doesn't put him to sleep under her hands
  if (!strict() && !turbo() && wasUp && !document.hidden && userActive() && st.isNight(now, S.settings) && now >= S.session.napUntil) {
    if ((S.session.wakeUntil || 0) <= now && mode === 'main' && now >= busyUntil && !ask && !chainQ.length) sayAuto(fresh(LUCKY.lateNight));
    S.session.wakeUntil = Math.max(S.session.wakeUntil || 0, now + AWAKE);
  }
  let asleep = turbo() ? now < S.session.napUntil : (st.isAsleep(S, now) || dayOver(T0, now));

  const dt = Math.max(0, Math.min(now - (S.session.lastAt || now), 5000));
  if (!document.hidden) S.viewMs[T0.date] = (S.viewMs[T0.date] || 0) + dt;
  // Session time is used only while the child is active; just watching Lucky is free
  if (S.session.activeMs > 0 && now - (S.session.activeAt || now) > restGap()) { S.session.activeMs = 0; S.session.warned = false; }
  if (!document.hidden && !asleep && userActive()) {
    S.session.activeAt = now;
    S.session.activeMs += dt;
    S.playedMs[T0.date] = (S.playedMs[T0.date] || 0) + dt;
    const limit = S.settings.sessionMin * 60e3;
    if (!strict()) breakIdea(now); else if ((mode === 'main' || mode === 'wash' || mode === 'brush' || mode === 'nest' || mode === 'train' || mode === 'show' || mode === 'checkup' || mode === 'edit')) {
      if (!S.session.warned && S.session.activeMs >= limit - 60e3 && sleepSoon(S.session.activeMs >= limit + 30e3)) { S.session.warned = true; S.session.warnedAt = now; }
      const dayLimit = S.settings.dailyMax * 60e3, played = S.playedMs[T0.date] || 0; // the day's limit: the same minute's notice
      if (dayLimit && !T0.dayWarned && played >= dayLimit - 60e3 && sleepSoon(played >= dayLimit + 30e3)) { T0.dayWarned = true; T0.dayWarnedAt = now; }
      // the nap comes at least 45 s after "soon I'll need a nap" was seen (a game can run past the limit: the warning
      // then comes when it is over, and the nap a little later, not in the same second); two minutes past the limit
      // without a warning (a question left open) he goes anyway
      if (S.session.activeMs >= limit && (S.session.warned ? now - (S.session.warnedAt || 0) >= 45e3 : S.session.activeMs >= limit + 120e3)) {
        S.session.napUntil = now + S.settings.napMin * 60e3;
        S.session.activeMs = 0;
        S.session.warned = false;
        sfx.sleep();
        asleep = true;
      }
    }
  }
  S.session.lastAt = now;
  if (S.session.napUntil && now >= S.session.napUntil) {
    S.session.napUntil = 0;
    S.session.activeMs = 0;
    S.session.warned = false;
    asleep = turbo() ? now < S.session.napUntil : (st.isAsleep(S, now) || dayOver(T0, now));
  }

  if (asleep && !['game', 'mission', 'together'].includes(mode)) {
    if (mode !== 'sleep') enterSleep(); else renderSleep();
  } else if (!asleep && mode === 'sleep') exitSleep();
  wasUp = !asleep;

  pace.tick(now, mode !== 'main' || sheetOpen || modalOpen || !!ask || chainQ.length > 0 || now < busyUntil || !!stories.running(), antics.busy(), modalOpen);
  updateDog(now, asleep);
  if (tick % 60 === 0 || loop.day !== T0.date) { loop.day = T0.date; updateEvent(); } // (at midnight at once: "tonight" isn't tonight any more)
  ui.scene.classList.toggle('evening', st.minutesToBed(now, S.settings) <= 60 || (EV?.id === 'halloween' && EV.stage >= 4));

  flushPending(now);
  checkPlan(T0);
  // what wants her, the most important first: each waits for its turn (pace.js), and the small things keep quiet for it
  openLevels();
  ownPresents();
  birthdayCard();
  if (tick % 15 === 0 && plain() && !careRow && userActive()) holidayHi(); // a holiday that began at midnight, or a greeting that couldn't be said
  stories.tick(now);
  touch.tick(now);
  maybeMood(T0);
  maybeCheckupBag(now);
  maybeSurprise(now, T0);
  maybeFrog(now, T0);
  if (canAsk() && !careRow && now - lastAskAt > ASK_EVERY && (T0.asks < 8 || turbo()) && pace.may(3, { id: 'ask' })) startAsk(pickAsk());
  // small things in between
  moodEvents(now, T0);
  needCues(now);
  if (tick % 10 === 0) checkBadges();
  if (tick % 15 === 0) applyNinjaLook(); // (the light and the first snow too: soon after he has finished what he does)
  mind.tick(now);
  maybeVisitor(now);
  maybeLocHint();
  if (mode === 'main' && !sheetOpen && !modalOpen && windowActive() && now >= busyUntil && !chainQ.length && !antics.busy() && !ask) {
    const idleFor = now - lastInput;
    if (idleFor < ACTIVE_MS && now - lastSpeech > 75e3 && pace.may(1)) idleTalk();
    else if (idleFor >= ACTIVE_MS && idleFor < 10 * 60e3 && now - lastSpeech > 180e3 && pace.may(1)) ambientTalk();
  }
  maybeFidget(now);
  tali.tick(now);
  tellNews();

  renderStats();
  renderLucky();
  renderTop();
  if (++tick % 5 === 0) st.save(S);
}

// What waits for her: a level her hearts already reach, a present kept from a holiday she missed, a full collection. No
// window opens by itself: one present stands on the grass (with how many there are), and she opens it when she likes
function waiting() {
  if (!S.onboarded || turbo()) return [];
  const due = (S.levelsDue || []).filter((l) => !levelsQueued.has(l) && !levelsFresh.has(l));
  return [...due.map((l) => () => showLevel(l)), S.level >= FINALE_LEVEL && !S.finaleDone && !finale.queued && !due.includes(FINALE_LEVEL) ? finale : null,
    keptPresent(), nicholasPresent(), collectionNews() ? () => collectionCheck() : null].filter(Boolean);
}
function ownPresents(now = false) {
  let b = ui.scene.querySelector('.surprise.own');
  if (mode !== 'main' || modalOpen) return;
  if (S.onboarded && !turbo() && S.hearts >= st.levelNeed(S.level)) { (S.levelsDue ||= []).push(...st.addHearts(S, 0, 'settle', 0).ups); st.save(S); renderTop(); } // levels her hearts already reach
  const list = waiting();
  if (!list.length) { b?.remove(); return; }
  if (!b) {
    if (!now && pace.state().opened < 25e3) return; // first the hello, and a look round
    b = document.createElement('button');
    b.className = 'surprise own';
    b.setAttribute('aria-label', 'present');
    b.innerHTML = `<span>${icon('gift', '🎁')}</span><i></i>`;
    b.onclick = (e) => { e.stopPropagation(); if (mode !== 'main' || modalOpen) return; const open = waiting()[0]; b.remove(); sfx.pop(); open?.(); };
    ui.scene.appendChild(b);
  }
  if (b.dataset.n !== String(list.length)) { b.dataset.n = list.length; b.querySelector('i').textContent = list.length; }
}

// Returns how long the player was away. A long break also counts as rest.
// A long break without activity also counts as rest
const restGap = () => Math.min(20, S.settings.napMin) * 60e3;

// The phone's clock was ahead and has been put right: nothing may wait for times that haven't come yet
function clockBack(now = Date.now()) {
  if (now >= (S.session.lastAt || 0) - 90e3) return;
  st.heal(S, now);
  S.session.lastAt = now;
  clockBack.on = true; // what is only remembered while the game is open starts anew too, as soon as she is at the main screen
}
function resume() {
  const now = Date.now();
  const gap = now - (S.session.activeAt || S.session.lastAt || now);
  if (gap > restGap()) { S.session.activeMs = 0; S.session.warned = false; }
  S.session.lastAt = now;
  return gap;
}

document.addEventListener('pointerdown', () => {
  const away = Date.now() - lastInput;
  lastInput = lastTouch = Date.now();
  pace.her();
  // back after a couple of minutes of just looking: "Sorry, I had my head in the clouds!"
  if (away > 120e3 && mode === 'main') setTimeout(() => maybeIdiom('back', 0.35), 350);
}, { capture: true });
window.addEventListener('blur', () => silence());
window.addEventListener('focus', () => { lastInput = Date.now(); lastSpeech = Date.now(); askAgain(); });
window.addEventListener('storage', (e) => { if (e.key === st.KEY && e.newValue && document.hidden) st.leaveSaving(); });

const newVersion = () => { st.save(S); location.reload(); };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (hiTimer) { clearTimeout(hiTimer); hiTimer = 0; hiOn = ''; } silence(); st.save(S); return; } // (a greeting cut off is said again)
  if (st.wasLeft()) { location.reload(); return; } // she has played in the other copy meanwhile
  if (newVersion.waits && !modalOpen && (mode === 'main' || mode === 'sleep')) { newVersion(); return; } // before the hello: the new version says it
  clockBack();
  const gap = resume();
  askAgain();
  if (gap > 5 * 60e3) pace.open();
  lastInput = Date.now();
  lastSpeech = Date.now();
  loop();
  updateEvent(); // the app may have slept in memory overnight: the light, the holiday look and greeting are today's
  applyNinjaLook();
  // one hello: if he has just woken up and said good morning, that was it
  if (mode === 'main' && Date.now() - wokeAt > 2000 && !holidayHi() && gap > 3 * 3600e3) sayAuto(fresh(LUCKY.welcomeBack));
});
window.addEventListener('pagehide', () => st.save(S));

// A picture that didn't come (the network went before everything was stored) leaves no broken square, and is drawn when
// the network is back
let missing = false;
document.addEventListener('error', (e) => { const t = e.target; if (!t?.matches?.('image, img:not(.em)')) return; missing = true; t.style.visibility = 'hidden'; }, true);
window.addEventListener('online', () => { if (missing) setTimeout(() => { missing = false; renderBg(); renderDecor(); renderLucky(true); refreshBar(); renderTop(); }, 900); });

// After a rotation iOS can leave the page scrolled or keep stale sizes: reset and redraw once upright
let rotateT = 0;
const redrawAfterRotate = () => {
  clearTimeout(rotateT);
  rotateT = setTimeout(() => {
    if (window.innerWidth > window.innerHeight) return;
    window.scrollTo(0, 0);
    if (mode === 'edit') { editScale(false); document.body.classList.remove('editing'); ui.tray.hidden = true; sceneH = ui.scene.offsetHeight; document.body.classList.add('editing'); ui.tray.hidden = false; editScale(true); }
    renderBg();
    renderDecor();
    renderLucky(true);
    if (mode === 'sleep') renderSleep(true);
  }, 300);
};
window.addEventListener('orientationchange', redrawAfterRotate);
window.addEventListener('resize', redrawAfterRotate);

['touchend', 'click', 'pointerup'].forEach((ev) => document.addEventListener(ev, unlockAudio, { passive: true, capture: true }));
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ---------- start ----------

function greetList(gap) {
  if (gap > 3 * 3600e3 && Math.random() < 0.6) return LUCKY.welcomeBack;
  const d = new Date(), h = d.getHours(), weekend = d.getDay() === 0 || d.getDay() === 6;
  if (Math.random() < 0.35) return LUCKY.greet;
  if (h < 12) return LUCKY.morning;
  if (h < 18) return weekend ? LUCKY.weekend : LUCKY.afternoon;
  return LUCKY.evening;
}

// Tali's holiday lines: one list, or lines for before the day and for the day itself (his birthday wishes wait for it)
const dogHoliday = () => { const d = EV && DOG.holiday[EV.id]; return Array.isArray(d) ? d : d && (EV.days > 0 ? d.before : d.day); };

// St Nicholas comes in the night before 6 December (in Ukraine, since 2023) and leaves presents under the pillow:
// inside the Christmas weeks the eve and the day have their own greeting, and a present waits for her
const nicholasDay = (d = new Date()) => (d.getMonth() === 11 ? { 5: 'eve', 6: 'greet' }[d.getDate()] : null);

// In a holiday's last week the day's first greeting is about it: on the eve its own line, on the day the greeting
// (the decorations are out for three weeks, the greeting only in the last one)
let hiOn = '', hiTimer = 0; // the greeting that is being said now (written down when it is over, so that a reload in the middle doesn't take it away)
function holidayGreeting() {
  const T0 = st.today(S), nick = EV?.id === 'christmas' && EV.stage >= 3 && !EV.preview && nicholasDay();
  if (nick) {
    if (T0.holidayHi === 'nicholas' || hiOn === T0.date + 'nicholas') return null;
    hiOn = T0.date + 'nicholas';
    return LUCKY.holiday.nicholas[nick];
  }
  const H = EV && EV.stage >= 3 && EV.days <= 7 && LUCKY.holiday[EV.id];
  if (!H || T0.holidayHi === EV.id || hiOn === T0.date + EV.id) return null;
  if (EV.days < 0 && Date.now() - (S.hiDays?.[EV.id] || 0) < 30 * 864e5) return null; // she had it on the day itself
  hiOn = T0.date + EV.id;
  return EV.stage >= 4 ? H.greet : EV.days === 1 && H.eve ? H.eve : H.idle;
}

// Says the day's holiday greeting if there is one (on arrival, on coming back to the app and on waking up);
// on New Year's Day itself the countdown follows, on her birthday a card, on St Nicholas Day his present
function holidayHi() {
  if (document.hidden) return false; // the app is in the background: kept for when she comes back
  const hol = holidayGreeting();
  if (!hol) return false;
  setTemp('happy', 1500);
  const T0 = st.today(S), id = hiOn.slice(T0.date.length), day = EV.days === 0 && !EV.preview;
  const said = (ms) => { clearTimeout(hiTimer); hiTimer = setTimeout(() => { hiTimer = 0; T0.holidayHi = id; if (day) (S.hiDays ||= {})[id] = Date.now(); st.save(S); if (id === 'nicholas') ownPresents(true); }, ms); }; // (his present is there at once)
  // on New Year's Day the countdown is the greeting (it ends with "Happy New Year!" and fireworks)
  if (EV.id === 'newyear' && EV.days === 0) { said(9000); setTimeout(() => { if (mode === 'main' && !antics.busy() && !ask) antics.countdown(); else sayAuto(fresh(hol)); }, 1200); return true; }
  // on the day itself the greeting goes on in Ukrainian (her birthday, Independence Day)
  const more = EV.days === 0 && hol === LUCKY.holiday[EV.id]?.greet ? LUCKY.holiday[EV.id].hello || [] : [];
  let ms = 4000;
  if (more.length) {
    const lines = [timed('lucky', fresh(hol)), ...more.map((l) => timed('lucky', l))];
    ms = lines.reduce((sum, l) => sum + l[3], 1500);
    talk(lines);
  } else sayAuto(fresh(hol));
  said(ms); // (then on her birthday the card, see birthdayCard)
  return true;
}

// Her birthday: after Lucky's greeting, a card from Lucky and Tali with what they have done together (once a year;
// her age is never in the game, so it doesn't say how old she is)
function birthdayCard() {
  const y = new Date().getFullYear();
  if (!EV || EV.id !== 'birthday' || EV.days !== 0 || S.bdCard === y || !S.onboarded || birthdayCard.shown || st.today(S).holidayHi !== 'birthday' || careRow || !plain()) return;
  birthdayCard.shown = true;
  const seen = () => { if (EV?.preview) return; S.bdCard = y; st.save(S); }; // (a parent's preview doesn't use up the real one)
  const tiles = [['📅', S.days.length, 'bdDays'], ['😂', S.jokes.heard.length, 'bdJokes'], ['🥷', S.ninja.scroll.length, 'bdMissions'], ['⭐', S.stickers.length, 'bdStickers'],
    ...(S.stats.best_keepy ? [['⚽', S.stats.best_keepy, 'bdKeepy']] : [])];
  showModal({ cls: 'bd-host', custom: (host, done) => {
    host.innerHTML = `<div class="modal-card bd-card"><div class="m-art">${luckyPic({ face: 'happy', wear: S.wear })}</div>
      <h2>${tr('bdTitle', { name: kidName(S.lang) })}</h2><p class="muted">${tr('bdSub')}</p>
      <div class="bd-grid">${tiles.map(([e, n, k]) => `<div class="bd-tile"><span>${e}</span><b>${n}</b><small>${tr(k, { n })}</small></div>`).join('')}</div>
      <p class="bd-belt">🥋 ${tr('bdBelt', { x: L(BELTS[S.belt].name) })}</p>
      <p class="bd-sign">${tr('bdSign', { dog: dogName(S.lang) })}</p>
      <div class="m-btns"><button class="btn pink">${tr('bdThanks')}</button></div></div>`;
    host.querySelector('.btn').onclick = () => { seen(); sfx.happy(); confetti(); done(); };
  } });
}

// St Nicholas's present: under the pillow on the morning of 6 December (after Lucky's greeting); if she comes later,
// Lucky has kept it for her until Christmas Eve
function nicholasPresent() {
  const n = new Date(), y = n.getFullYear();
  if (!S.settings.holidays || n.getMonth() !== 11 || n.getDate() < 6 || n.getDate() > 24 || S.nicholas === y) return null;
  if (nicholasDay(n) === 'greet' && st.today(S).holidayHi !== 'nicholas') return null; // the greeting comes first
  return () => {
    S.nicholas = y;
    const g = rollGift(0.4, 0.15);
    st.save(S);
    showModal({ custom: (host, done) => revealGift(host, { title: tr('nicholasGift'), rewards: [g], line: LUCKY.holiday.nicholas.gift }, done) });
  };
}

function greet(gap) {
  if (holidayHi()) return;
  const h = new Date().getHours();
  const mine = gap > 1800e3 ? mind.hello() : null; // something he remembers about the two of them
  if (!mine && h < 12 && gap > 6 * 3600e3 && maybeIdiom(h < 8 ? 'early' : 'morning', 0.5)) return;
  setTemp('happy', 1500);
  sayAuto(fresh(mine || greetList(gap)));
}

function start() {
  // A visit doesn't survive closing the app: Tali has gone home, and the next one comes after the usual gap
  if (S.dog.stayUntil > Date.now()) S.dog.lastAt = Date.now();
  S.dog.stayUntil = 0;
  S.dog.forceUntil = 0;
  lastActiveMs = S.session.activeMs;
  planDog();
  // Old saves: a single outfit becomes a wardrobe slot
  const old = WEAR_BY_ID[S.outfit];
  if (old && !Object.values(S.wear).some(Boolean)) S.wear = { [old.slot]: old.id };
  if (old && !ownsWear(old)) S.owned.push(old.id);
  S.outfit = null;
  if (!S.badgesSeeded) {
    // First launch of this version: unlocked worlds count as visited, already earned badges are granted silently
    for (const pl of PLACES) if (S.level >= pl.level && !S.worldsSeen.includes(pl.id)) S.worldsSeen.push(pl.id);
    for (const [id, , , key, goal] of BADGES) if (!S.badges.includes(id) && statValue(key) >= goal) S.badges.push(id);
    for (const a of ALBUMS) if (!S.albumsDone.includes(a.id) && a.stickers.every((x) => S.stickers.includes(x))) { S.albumsDone.push(a.id); if (!S.owned.includes(a.reward)) S.owned.push(a.reward); }
    S.badgesSeeded = true;
  }
  if (!S.worldsSeen.includes(S.bg)) S.worldsSeen.push(S.bg);
  // The UI and Lucky's speech are always English; Russian is the small translation, spoken on tap
  S.lang = 'en';
  setSound(S.settings.sound && !MUTE);
  setVoice(S.settings.voice && !MUTE);
  const gap = resume();
  applyLang();
  renderBg();
  renderDecor();
  renderLucky(true);
  applyNinjaLook();
  applyShine();
  renderFluffies();
  nest.renderBed();
  updateEvent(true);
  migrateLayout();
  // a tap anywhere else closes the menu (before it does its own thing), a choice in it too
  document.addEventListener('pointerdown', (e) => { if (!ui.menu.hidden && !e.target.closest('#menu, #menuBtn')) toggleMenu(false); }, true);
  ui.menu.addEventListener('click', (e) => { if (e.target.closest('.mi')) toggleMenu(false); });
  $('#menuBtn').onclick = () => { leaveCare(); sfx.tap(); toggleMenu(); };
  ui.stats.onclick = () => { leaveCare(); if (mode === 'main') { sfx.tap(); openNeeds(); } };
  $('#beltChip').onclick = () => {
    if (mode !== 'main') return;
    sfx.tap();
    const b = BELTS[S.belt];
    toast(`🥷 <b>${tr('belt')}: ${L(b.name)}</b><br>${S.belt >= BELTS.length - 1 ? tr('beltMax') : tr('beltProgress', { n: S.beltSteps }) + ' · ' + tr('beltGoal')}`, 4500);
    openDojo();
  };
  $('#sleepBtn').onclick = () => { sfx.tap(); askBed(); };
  $('#wordBtn').onclick = () => { leaveCare(); if (mode === 'main') { sfx.tap(); comics.open(); } };
  $('#editBtn').onclick = () => { leaveCare(); sfx.tap(); startEdit(); };
  $('#eventBtn').onclick = () => { leaveCare(); if (mode === 'main') { sfx.tap(); openCalendar(); } };
  $('#lvlCard').onclick = () => { leaveCare(); if (mode === 'main') { sfx.tap(); openPlan(); } };
  bindParentGear($('#gearBtn'));
  lastSpeech = Date.now();
  loop();
  setInterval(loop, 1000);

  if (!S.onboarded) { S.onboarded = true; st.save(S); }
  if (mode === 'main') greet(gap);
  document.body.classList.add('ready'); // the waking-up screen goes away
  setTimeout(warmPictures, 3500);
}

// Offline: the whole game is kept in the phone (sw.js). In local development only when asked for (?sw); otherwise any
// old cache goes, so the browser doesn't mix old and new files.
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker, had = !!sw.controller, t0 = Date.now();
  if (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw')) {
    sw.register('./sw.js').then((r) => { setInterval(() => r.update().catch(() => {}), 3600e3); }).catch(() => {});
    // A new version is ready in full. Right after the start, before anything was touched, it opens at once; later it
    // waits until she comes back to the game (never in the middle of play).
    sw.addEventListener('controllerchange', () => { if (!had) return; if (Date.now() - t0 < 12e3 && lastTouch < t0) newVersion(); else newVersion.waits = true; });
    // the voices that haven't come yet go on coming, a while after the start
    setTimeout(() => sw.ready.then((r) => r.active?.postMessage('voices')).catch(() => {}), 9000);
  } else {
    sw.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
    window.caches?.keys().then((ks) => ks.forEach((k) => caches.delete(k))).catch(() => {});
  }
}
navigator.storage?.persist?.().catch(() => {}); // ask the phone not to clear the game's storage


if (new URLSearchParams(location.search).has('debug')) window.game = { S: () => S, pan: (d) => life.pan(d, true), st, loop, mind, tali, stories, hands: touch, nest, pace, showPlace: (w, k) => { S.bg = w; S.loc = k === w ? {} : { [w]: k }; renderBg(); renderDecor(); }, feed: (id) => feed(FOODS.find((f) => f.id === id)), ask: () => ask, sign: (id) => mind.show(SIGNS.find((x) => x.id === id)), askSign: (id) => { lastInput = Date.now(); busyUntil = 0; askSign(SIGNS.find((x) => x.id === id)); }, book: () => openBook(), save: () => st.save(S), visitorNow: () => { nextVisitorAt = 0; }, askById: (id) => { lastInput = Date.now(); busyUntil = 0; startAsk(ASKS.find((x) => x.id === id)); }, mission: (id) => startMission(MISSIONS.find((m) => m.id === id)), sound: soundStatus, laugh: (name) => antics.laughAt(name), idiom: (id) => talk(idiomSteps(IDIOM_BY_ID[id]), true), twister: () => taliTwister(), visitorEnd: (kind) => antics.visitor(kind, 120, 220), fidget: () => antics.fidget(), chat: (i) => talk(acted(CHATS[i]), true), prank: (i) => prank(PRANKS[i]), event: (spec) => { S.eventPreview = spec || null; updateEvent(); return EV && `${EV.id}:${EV.stage}`; },
  talk: (steps, keep) => talk(steps, keep), modal: (title) => showModal({ title }), level: (n) => showModal({ custom: (host, done) => revealLevel(host, n, done) }), toast: (html) => toast(html), frog: () => showFrog(true), surprise: () => showSurprise(), levelUp: () => { S.hearts = st.levelNeed(S.level) - 1; award(st.addHearts(S, 1, 'turbo', Infinity)); }, dog: () => { S.dog.forceUntil = Date.now() + DOG_STAY; loop(); },
  game: (id) => startGame(GAMES.find((g) => g.id === id)), play: () => openPlay(), together: (id) => startTogether(TOGETHER.find((g) => g.id === id)), taliMoment: () => { nextMomentAt = 0; taliMoment(Date.now()); }, taliLeave: () => dogLeave(), wish: () => wishOf(), goLoc: (d) => goLoc(d), place: () => sceneKey(), checkup: () => startCheckup(), checkupState: () => checkup && { step: checkup.step, w: checkup.weight, ready: !!checkup.ready }, trainWin: () => !!(train && train.win && !train.clicked && Date.now() >= train.win.from && Date.now() <= train.win.to), ask: (id) => { lastInput = Date.now(); busyUntil = 0; startAsk(ASKS.find((x) => x.id === id)); },
  startHoliday: (g) => startGame(g), trick: (k) => tricks.force(k), tricks: () => tricks.names(), touch: (g, part, dir) => tricks.touch(g, part, { dir }),
  now: () => ({ mode, chain: chainQ.length, keep: chainKeep, held: !!chainHeld, busy: antics.busy(), modalOpen, sheetOpen, ask: !!ask, modalQ: modalQ.length }) };

st.rescue().then((back) => { if (back) location.reload(); }); // (looks before the start saves anything)
start();
