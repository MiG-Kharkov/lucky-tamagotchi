// Dusk and night made from the day's pictures, as films do it: for a world whose own dusk or night isn't rendered (yet).
//   node tools/render/grade.mjs                    every world and hour that is missing
//   node tools/render/grade.mjs fairy              one world, again (a rendered hour stays)
//   node tools/render/grade.mjs fairy night        this one, even over a render
// The lamps, the moon and the sky are drawn by js/worlds/<id>.js, as for a rendered night. pack.mjs lays a real render
// over it later: the names are the same. (Playwright of tools/e2e and Chrome do the pixels.)
import fs from 'node:fs';
import path from 'node:path';
import { writeSprites } from './sprites.mjs';
import { chromium } from '../e2e/node_modules/playwright-core/index.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..'), IMG = path.join(ROOT, 'img');
const [,, only, hour] = process.argv;
const INSIDE = new Set(['night', 'space', 'spaceMoon', 'aurora', 'reef', 'dojoHall', 'candyFactory']); // no sun there: one look for all hours
const days = fs.readdirSync(IMG).filter((d) => d.endsWith('-day')).map((d) => d.slice(0, -4)).filter((w) => (only ? w === only : !INSIDE.has(w)));
const jobs = days.flatMap((w) => ['dusk', 'night'].filter((h) => (hour ? h === hour : !fs.existsSync(path.join(IMG, `${w}-${h}`)) || fs.existsSync(path.join(IMG, `${w}-${h}`, '.graded')))).map((h) => [w, h]));
const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage();
await page.evaluate(() => {
  const mix = (a, b, t) => a + (b - a) * t;
  // colours 0…1 in, 0…1 out
  const LOOK = {
    // a low sun: gold on what is light, violet in the shade
    dusk: (r, g, b, l) => { const s = 0.08; return [mix(r, l, s) * mix(0.8, 1.02, l) + (1 - l) * 0.05, mix(g, l, s) * mix(0.66, 0.84, l) + (1 - l) * 0.015, mix(b, l, s) * mix(0.8, 0.72, l) + (1 - l) * 0.075]; },
    // moonlight: little colour, blue, deep in the shade, silver on what is light
    night: (r, g, b, l) => { const warm = Math.max(0, r - b), s = 0.2, k = mix(0.33, 0.66, l * l); return [mix(r, l, s) * k * (0.84 + warm * 0.3) + 0.015, mix(g, l, s) * k * 0.98 + 0.03, mix(b, l, s) * k * 1.3 + 0.07]; },
  };
  window.grade = async (src, hour) => {
    const i = new Image(); i.src = src; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
    const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), p = d.data, f = LOOK[hour];
    for (let k = 0; k < p.length; k += 4) if (p[k + 3]) { const r = p[k] / 255, g = p[k + 1] / 255, b = p[k + 2] / 255, o = f(r, g, b, r * 0.3 + g * 0.59 + b * 0.11); p[k] = o[0] * 255; p[k + 1] = o[1] * 255; p[k + 2] = o[2] * 255; }
    x.putImageData(d, 0, 0);
    return c.toDataURL('image/webp', 0.78).split(',')[1];
  };
});
for (const [w, h] of jobs) {
  const from = path.join(IMG, `${w}-day`), to = path.join(IMG, `${w}-${h}`); fs.mkdirSync(to, { recursive: true });
  let kb = 0;
  for (const f of fs.readdirSync(from).filter((x) => x.endsWith('.webp'))) {
    const out = Buffer.from(await page.evaluate(([s, hh]) => window.grade(s, hh), ['data:image/webp;base64,' + fs.readFileSync(path.join(from, f)).toString('base64'), h]), 'base64');
    fs.writeFileSync(path.join(to, f), out); kb += out.length / 1024;
  }
  fs.copyFileSync(path.join(from, 'places.json'), path.join(to, 'places.json')); fs.writeFileSync(path.join(to, '.graded'), '');
  console.log(`${w} ${h}: ${kb.toFixed(0)} KB`);
}
await browser.close();
writeSprites(ROOT);
