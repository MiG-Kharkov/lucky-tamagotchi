// Clouds that the camera cut off at the side of their picture get a soft edge instead of a straight one.
//   node tools/render/softedge.mjs [--dry] img/*/cloud*.webp
// (canvas in the test harness's Chrome; only pictures with a really cut side are written, so it can be run again)
import fs from 'node:fs';
const { launch, done } = await import('../e2e/lib.mjs');
const dry = process.argv.includes('--dry'), files = process.argv.slice(2).filter((f) => !f.startsWith('--'));
const p = await (await launch('chrome')).newPage();
let n = 0;
for (const f of files) {
  const res = await p.evaluate(async (src) => {
    const im = new Image(); im.src = src; await im.decode();
    const c = document.createElement('canvas'), W = (c.width = im.naturalWidth), H = (c.height = im.naturalHeight), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    const col = (x) => { const d = g.getImageData(x, 0, 1, H).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) k++; return k / H; };
    const cut = { l: col(0), r: col(W - 1) }, on = Object.entries(cut).filter(([, v]) => v > 0.06).map(([k]) => k);
    if (!on.length) return null;
    const d = g.getImageData(0, 0, W, H), s = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
    // the cut side melts away, a little sooner at its top and bottom, so it looks round
    for (const side of on) {
      const x0 = side === 'l' ? 0 : W - 1, ys = [];
      for (let y = 0; y < H; y++) if (d.data[(y * W + x0) * 4 + 3] > 60) ys.push(y);
      const mid = (ys[0] + ys.at(-1)) / 2, half = Math.max(H * 0.2, (ys.at(-1) - ys[0]) / 2);
      for (let y = 0; y < H; y++) {
        const q = Math.min(1.6, Math.abs(y - mid) / half), inset = W * 0.05 * q * q;
        for (let i = 0; i < W * 0.34; i++) { const x = side === 'l' ? i : W - 1 - i; d.data[(y * W + x) * 4 + 3] *= s((i - inset) / (W * 0.19)); }
      }
    }
    g.putImageData(d, 0, 0);
    return { cut, url: c.toDataURL('image/webp', 0.9) };
  }, 'data:image/webp;base64,' + fs.readFileSync(f).toString('base64'));
  if (!res) continue;
  n++;
  console.log(f, Object.entries(res.cut).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(' '));
  if (!dry) fs.writeFileSync(f, Buffer.from(res.url.split(',')[1], 'base64'));
}
console.log(`${n} of ${files.length} cut`);
await done();
