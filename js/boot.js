// Runs before the game. If a file of the game doesn't come (the network went just as a new version was on its way),
// the waking-up screen stays; as soon as there is a network again the game starts by itself, she needn't tap anything.
(() => {
  const ready = () => document.body && document.body.classList.contains('ready');
  let broken = false, n = 0;
  try { n = +sessionStorage.getItem('boot-n') || 0; } catch { /* private mode */ }
  const again = () => {
    if (!broken || ready() || navigator.onLine === false) return;
    try { sessionStorage.setItem('boot-n', n + 1); } catch { /* private mode */ }
    location.reload();
  };
  addEventListener('error', (e) => { // a module that didn't load, or two that don't fit together
    if (broken || ready() || !(e instanceof ErrorEvent || (e.target && e.target.tagName === 'SCRIPT'))) return;
    broken = true;
    if (n < 8) setTimeout(again, 3000 * (n + 1));
  }, true);
  addEventListener('online', () => setTimeout(again, 600));
  // "Tap to try again" looks first: without a network the link would lead away to the browser's own page
  addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('.boot-retry');
    if (!a) return;
    e.preventDefault();
    a.style.opacity = .5;
    fetch(location.href, { cache: 'no-store' }).then(() => location.reload(), () => { broken = true; a.style.opacity = ''; });
  }, true);
  setTimeout(() => { if (ready()) try { sessionStorage.removeItem('boot-n'); } catch { /* private mode */ } }, 8000);
})();
