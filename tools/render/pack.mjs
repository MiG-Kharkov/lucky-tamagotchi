// Takes finished renders into the game: node tools/render/pack.mjs <who> <render dir>
// The webp layers go to img/<who>/, and where each one lies on the sheet goes to js/sprites.js.
import fs from 'node:fs';
import path from 'node:path';
import { writeSprites } from './sprites.mjs';
const [,, who, dir] = process.argv, root = path.resolve(import.meta.dirname, '../..');
const places = {};
for (const f of fs.readdirSync(dir).filter((x) => /^places-.*\.json$/.test(x))) Object.assign(places, JSON.parse(fs.readFileSync(path.join(dir, f))));
const to = path.join(root, 'img', who);
fs.mkdirSync(to, { recursive: true });
let kb = 0;
for (const k of Object.keys(places)) { const b = fs.readFileSync(path.join(dir, k + '.webp')); kb += b.length / 1024; fs.writeFileSync(path.join(to, k + '.webp'), b); }
const own = path.join(to, 'places.json'), all = { ...(fs.existsSync(own) ? JSON.parse(fs.readFileSync(own)) : {}), ...places };
for (const k of Object.keys(all)) if (!fs.existsSync(path.join(to, k + '.webp'))) delete all[k];
fs.writeFileSync(own, JSON.stringify(all));
writeSprites(root);
if (fs.existsSync(path.join(to, '.graded'))) fs.rmSync(path.join(to, '.graded')); // a real render now (grade.mjs)
console.log(`${who}: ${Object.keys(places).length} pieces, ${kb.toFixed(0)} KB`);
