// One thing at a time. Lucky, Tali, the frog, the presents and the day's stories all have something to say; this decides
// when one of them may begin, so that she has time to look round, to think of something herself, and to miss them a bit.
//
//   rank 0  a move of his own, without words (he sniffs, stretches, looks at the sky)
//        1  a word, or a guest flying by
//        2  he shows her something she may answer (his bowl, an itch, the ball)
//        3  an event that wants her: Tali, a story, a question, the frog, a present, a window of its own
//
// may(rank)          can it begin now? (yes: it counts as begun)
// may(3, { id })     an event that is due: while it waits its turn, the small things keep quiet for it
// may(2, { need })   he really needs something: that comes sooner after she opens the game
// her()              she touched something: it is her turn, nobody talks into it
// tick(now, loud, moving, windowed)   once a second; loud: a line, a story, a sheet, a game is on; moving: he is in a
//                    scene of his; windowed: a window is up (it counts as an event)
const RULES = [ //  after she opens the game, after her touch, after the last thing was over
  { open: 6e3, her: 5e3, quiet: 5e3 },
  { open: 40e3, her: 10e3, quiet: 32e3 },
  { open: 30e3, her: 9e3, quiet: 38e3 },
  { open: 60e3, her: 9e3, quiet: 30e3, apart: 130e3 }, // apart: from the end of one event to the next
];
const NEED_OPEN = 13e3, PATIENCE = 90e3; // an event that has waited this long only waits for a breath in her play (she may tap things all the time)

export function createPace() {
  let opened = Date.now(), touched = 0, over = 0, eventOver = 0, big = false, small = false, noticed = 0;
  const wait = new Map(); // event → since when it has been due
  let seen = 0; // when an event last asked
  function why(rank, { id, need } = {}, now = Date.now()) {
    const r = RULES[rank], long = rank === 3 && id && now - (wait.get(id) ?? now) > PATIENCE;
    if (now - opened < (need ? NEED_OPEN : r.open)) return 'open';
    if (rank === 3 && now - eventOver < r.apart) return 'apart';
    if (now - touched < (long ? 2500 : r.her)) return 'her';
    if (now - over < (long ? 2500 : need ? 8e3 : r.quiet)) return 'quiet';
    if ((rank === 1 || (rank === 2 && !need)) && now - seen < 2500) return 'event'; // somebody is waiting for a quiet moment
    return '';
  }
  return {
    may(rank, o = {}) {
      const now = Date.now(), no = why(rank, o, now);
      if (no) {
        if (rank === 3 && o.id) { if (!wait.has(o.id)) wait.set(o.id, now); if (no === 'quiet' || no === 'her') seen = now; }
        return false;
      }
      small = rank === 0;
      if (rank) over = now;
      if (rank === 3) { big = true; eventOver = now; wait.delete(o.id); seen = 0; }
      return true;
    },
    why,
    her() { touched = Date.now(); },
    // she is back (the start, waking up, the app opened again after a while)
    open() { opened = Date.now(); wait.clear(); seen = 0; big = false; },
    tick(now, loud, moving, windowed) {
      if (!moving) small = false;
      if (loud || (moving && !small)) { over = now; if (big || windowed) eventOver = now; } else big = false;
    },
    // a small notice (a badge, a page in the book): one at a time, never in the first moments, never on top of an event
    notice() { const now = Date.now(); if (now - opened < 20e3 || now - noticed < 45e3 || now - over < 1500) return false; noticed = now; return true; },
    state: () => ({ opened: Date.now() - opened, touched: Date.now() - touched, over: Date.now() - over, eventOver: Date.now() - eventOver, big, wait: [...wait.keys()] }),
  };
}
