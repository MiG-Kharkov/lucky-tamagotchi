// The app's icon and the bunny of the waking-up screen: Lucky as the game draws him, in the pink headband of his dream.
//   node tools/render/appicon.mjs → icons/icon-512.png, icon-192.png, icon-180.png, icons/lucky.webp
import fs from 'node:fs';
import path from 'node:path';
import { phone, ROOT, done } from '../e2e/lib.mjs';
const { ctx, page } = await phone({ when: null });
await page.setViewportSize({ width: 1024, height: 1024 });
await page.goto(page.base.replace('?debug', 'manifest.webmanifest'));
await page.evaluate(async () => {
  const art = await import(location.origin + '/js/art.js'), { BELTS } = await import(location.origin + '/js/i18n.js');
  const svg = art.lucky({ face: 'laugh', wear: { head: 'headband' }, belt: BELTS[BELTS.length - 1].color }).replace('class="lucky-svg"', 'class="lucky-svg" width="100%" height="100%" style="overflow:visible"');
  document.documentElement.innerHTML = `<body style="margin:0"><div id="a" style="position:relative;width:1024px;height:1024px;overflow:hidden;background:radial-gradient(circle at 50% 42%,#FFE3F0 0,#FFB3D6 46%,#FF74B1 100%)"><div style="position:absolute;left:92px;top:70px;width:840px;height:882px">${svg}</div></div></body>`;
  await Promise.all([...document.querySelectorAll('image')].map((i) => new Promise((ok) => { const m = new Image(); m.onload = m.onerror = ok; m.src = i.getAttribute('href').startsWith('http') ? i.getAttribute('href') : '/' + i.getAttribute('href'); i.setAttribute('href', m.src); })));
});
await new Promise((r) => setTimeout(r, 900));
const cut = async (clear, w, type, q) => {
  await page.evaluate((c) => { document.querySelector('#a').style.background = c ? 'transparent' : document.querySelector('#a').style.background; }, clear);
  const png = (await page.locator('#a').screenshot({ omitBackground: clear, scale: 'css', animations: 'disabled' })).toString('base64');
  return Buffer.from(await page.evaluate(async ([b, w, type, q]) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, w, w); return c.toDataURL(type, q).split(',')[1]; }, [png, w, type, q]), 'base64');
};
const to = process.argv[2] || path.join(ROOT, 'icons');
for (const w of [512, 192, 180]) fs.writeFileSync(path.join(to, `icon-${w}.png`), await cut(false, w, 'image/png'));
fs.writeFileSync(path.join(to, 'lucky.webp'), await cut(true, 320, 'image/webp', 0.86));
await ctx.close(); await done();
