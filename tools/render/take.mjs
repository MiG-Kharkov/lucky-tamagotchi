// Takes the finished pieces of the games into the game: node take.mjs <folder with *.webp and places.json> [names, comma separated]
// → img/games/, its places.json (one lane at a time holds the lock) and js/sprites.js
import fs from 'node:fs';
import path from 'node:path';
import { writeSprites } from './sprites.mjs';

const root = path.join(import.meta.dirname, '../..'), dir = path.resolve(process.argv[2]), only = process.argv[3]?.split(',');
const to = path.join(root, 'img/games'), own = path.join(to, 'places.json'), lock = path.join(to, '.lock');
const places = JSON.parse(fs.readFileSync(path.join(dir, 'places.json'))), names = Object.keys(places).filter((n) => (!only || only.includes(n)) && fs.existsSync(path.join(dir, n + '.webp')));
for (let i = 0; ; i++) { try { fs.mkdirSync(lock); break; } catch { if (i > 100) throw new Error('img/games/.lock is held'); await new Promise((r) => setTimeout(r, 100)); } }
try {
  const all = fs.existsSync(own) ? JSON.parse(fs.readFileSync(own)) : {};
  let kb = 0;
  for (const n of names) { fs.copyFileSync(path.join(dir, n + '.webp'), path.join(to, n + '.webp')); all[n] = places[n]; kb += fs.statSync(path.join(to, n + '.webp')).size / 1024; }
  fs.writeFileSync(own, JSON.stringify(all));
  writeSprites(root);
  console.log(`${names.length} pieces, ${kb.toFixed(0)} KB`);
} finally { fs.rmdirSync(lock); }
