// Small pictures of the rendered worlds for the collection: node tools/render/thumbs.mjs [id…] → img/thumbs/<id>.webp
// They are photographs of the game itself (without Lucky and the buttons), so they always look like the place.
// <id>-snow is the same place in winter (the ones that have a snow picture: garden-snow, gardenPond-snow).
import fs from 'node:fs';
import path from 'node:path';
import { phone, setup, sleep, done, ROOT } from '../e2e/lib.mjs';
const { WORLDS3D } = await import('../../js/worlds3d.js'), { LOCATIONS } = await import('../../js/zones/index.js');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(WORLDS3D).filter((k) => k !== 'night');
const to = path.join(ROOT, 'img/thumbs'); fs.mkdirSync(to, { recursive: true });
const { ctx, page } = await phone({ when: '2026-06-10T12:00:00', device: 'i15' });
await setup(page, { level: 60, js: 'S.layout={};S.settings.holidays=false;' });
// only the world's own layers are seen: nothing the game may show in the meantime (a question, a window) gets in
await page.addStyleTag({ content: 'body *{visibility:hidden!important}.bg,.bg *,.near,.near *{visibility:visible!important}' });
const own = path.join(to, 'places.json'), P = fs.existsSync(own) ? JSON.parse(fs.readFileSync(own)) : {};
for (const id of ids) {
  const snow = id.endsWith('-snow'), key = snow ? id.slice(0, -5) : id, world = LOCATIONS.find?.((l) => l.id === key)?.world || key;
  await ctx.clock.setSystemTime(new Date(snow ? '2027-01-10T12:30:00' : '2026-06-10T12:00:00'));
  await page.evaluate(([w, k]) => window.game.showPlace(w, k), [world, key]);
  await sleep(900);
  const png = await page.screenshot({ clip: { x: 0, y: 190, width: 393, height: 491 } });
  const out = await page.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = 300; c.height = 375; c.getContext('2d').drawImage(i, 0, 0, 300, 375); return c.toDataURL('image/webp', 0.8).split(',')[1]; }, png.toString('base64'));
  fs.writeFileSync(path.join(to, id + '.webp'), Buffer.from(out, 'base64')); P[id] = [0, 0, 300, 375]; console.log(id, (out.length * 0.75 / 1024).toFixed(0) + ' KB');
}
fs.writeFileSync(own, JSON.stringify(P));
console.log('now run pack.mjs once for any set: it writes js/sprites.js from every places.json');
await ctx.close(); await done();
