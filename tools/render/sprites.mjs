// js/sprites.js is put together from every folder's places.json, so sets can be packed in any order, side by side
import fs from 'node:fs';
import path from 'node:path';

export function writeSprites(root) {
  const SPRITES = {};
  for (const d of fs.readdirSync(path.join(root, 'img')).sort()) { const f = path.join(root, 'img', d, 'places.json'); if (fs.existsSync(f)) SPRITES[d] = JSON.parse(fs.readFileSync(f)); }
  const body = Object.entries(SPRITES).map(([d, o]) => ` ${JSON.stringify(d)}: { ${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: [${v.join(', ')}]`).join(', ')} },`).join('\n');
  const tmp = path.join(root, 'js', `.sprites-${process.pid}`);
  fs.writeFileSync(tmp, `// Where each rendered piece lies: [x, y, width, height] in its picture's units. Written by tools/render/pack.mjs.\nexport const SPRITES = {\n${body}\n};\n`);
  fs.renameSync(tmp, path.join(root, 'js/sprites.js'));
}
