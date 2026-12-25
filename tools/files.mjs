// The list of the game's files for offline play (sw.js): every file with a hash of what is in it, written to files.json.
//   node tools/files.mjs [site folder]        (the deploy runs it on the finished site)
// It also makes sure the list is whole: every module imported and every picture named in js/sprites.js must be there.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const root = path.resolve(process.argv[2] || path.join(import.meta.dirname, '..'));
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = ['index.html', 'manifest.webmanifest', 'audio/manifest.json', ...['css', 'js', 'icons', 'img'].flatMap(walk)].filter((f) => !/places\.json$|\.map$/.test(f)).sort();
const out = {}, missing = [];
for (const f of files) out['./' + f] = createHash('sha1').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 12);
for (const f of files.filter((x) => x.endsWith('.js'))) {
  for (const [, m] of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/(?:from|import)\s+'(\.[^']+)'/g)) { const t = './' + path.join(path.dirname(f), m); if (!out[t]) missing.push(`${f} imports ${m}`); }
}
const { SPRITES } = await import(pathToFileURL(path.join(root, 'js/sprites.js')));
for (const [set, all] of Object.entries(SPRITES)) for (const n of Object.keys(all)) if (!out[`./img/${set}/${n}.webp`]) missing.push(`img/${set}/${n}.webp`);
for (const [, h] of fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/(?:href|src)="((?:css|js|icons|img)\/[^"]+|manifest\.webmanifest)"/g)) if (!out['./' + h]) missing.push('index.html: ' + h);
if (missing.length) { console.error('Missing:\n  ' + missing.join('\n  ')); process.exit(1); }
const build = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').match(/const CACHE = '([^']+)'/)[1]; // the version this list belongs to
fs.writeFileSync(path.join(root, 'files.json'), JSON.stringify({ build, files: out }));
const mb = files.reduce((n, f) => n + fs.statSync(path.join(root, f)).size, 0) / 1048576;
console.log(`${files.length} files, ${mb.toFixed(1)} MB for offline play (voices apart)`);
