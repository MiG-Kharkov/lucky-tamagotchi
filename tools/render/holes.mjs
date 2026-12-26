// The ground is rendered without the things that stand on it, and where a thing touched it the picture is black. In the
// scene the thing covers that, but the running and holiday games draw only the ground: there the black shows. This fills
// each hole with a piece of the same ground from beside it (the offset whose edges fit best).
//   node tools/render/holes.mjs [--dry] [--dark=16] [--min=60] [--in=…] img/*-day/ground.webp        after world.py. In a night picture look at the
// result: some of it is black by nature, and a hole may be a little lighter than black (--dark=40); --in=x0,y0,x1,y1;… looks only there
import fs from 'node:fs';
const { launch, done } = await import('../e2e/lib.mjs');
const dry = process.argv.includes('--dry'), opt = (n, or) => +(process.argv.find((a) => a.startsWith(`--${n}=`)) || '=' + or).split('=')[1], level = [opt('dark', 16), opt('min', 60), (process.argv.find((a) => a.startsWith('--in=')) || '=').split('=')[1].split(';').filter(Boolean).map((b) => b.split(',').map(Number))], files = process.argv.slice(2).filter((f) => !f.startsWith('--'));
const page = await (await launch('chrome')).newPage();
for (const f of files) {
  const was = fs.readFileSync(f), r = await page.evaluate(async ([src, [LV, MIN, IN]]) => {
    const im = new Image(); im.src = src; await im.decode();
    const W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const I = g.getImageData(0, 0, W, H), d = I.data, o = new Uint8ClampedArray(d), core = new Uint8Array(W * H), mask = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 240 && Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) < LV && (!IN.length || IN.some(([a, b, c, e]) => i % W >= a && i % W <= c && i / W >= b && i / W <= e))) core[i] = 1;
    const grow = 4; // the picture is packed: the rim of a hole is dark too
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (core[y * W + x]) for (let b = -grow; b <= grow; b++) for (let a = -grow; a <= grow; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < W && Y < H) mask[Y * W + X] = 1; }
    let spins = 0; const jobs = [], filled = new Uint8Array(W * H), seen = new Uint8Array(W * H), out = { holes: 0, px: 0, left: [] };
    for (let s = 0; s < W * H; s++) {
      if (!mask[s] || seen[s]) continue;
      const set = [], st = [s]; seen[s] = 1; let dark = 0;
      while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; set.push(i); dark += core[i]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, j = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && mask[j] && !seen[j]) { seen[j] = 1; st.push(j); } } }
      if (dark < MIN) continue; // a blade in the shade
      jobs.push([set, true]);
    }
    // one hole at a time; a big one that no single piece can cover is done tile by tile, from its edges inwards
    const known = (j) => !mask[j] || filled[j];
    while (jobs.length) {
      let [set, whole] = jobs.shift();
      const inside = new Set(set), rim = [];
      for (const i of set) { const x = i % W, y = (i / W) | 0; for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) { const X = x + a, Y = y + b, j = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && known(j) && !inside.has(j) && o[j * 4 + 3] > 240) rim.push(j); } }
      if (!rim.length) { jobs.push([set, false]); if (++spins > 4000) break; continue; } // nothing beside it yet
      const few = (l, n) => (l.length <= n ? l : Array.from({ length: n }, (_, k) => l[Math.floor(k * l.length / n)])), RS = few(rim, 260), IS = few(set, 500);
      let best = null; const mean = [0, 1, 2].map((k) => RS.reduce((t, i) => t + o[i * 4 + k], 0) / RS.length);
      for (let dy = -14; dy <= 14; dy += 2) for (let dx = -W + 8; dx < W; dx += 4) {
        if (Math.abs(dx) < 10) continue;
        const ok = (i) => { const x = (i % W) + dx, y = ((i / W) | 0) + dy; return x >= 0 && y >= 0 && x < W && y < H && !mask[y * W + x] && d[(y * W + x) * 4 + 3] > 240; };
        let miss = 0; for (const i of IS) if (!ok(i) && ++miss > IS.length * 0.02) break;
        if (miss > IS.length * 0.02) continue;
        let e = 0, n = 0; for (const i of RS) if (ok(i)) { const j = i + dy * W + dx; for (let k = 0; k < 3; k++) e += (o[i * 4 + k] - d[j * 4 + k]) ** 2; n++; }
        if (n < RS.length * 0.6) continue;
        // and nothing in it that is not like the ground around: a post, a stone
        let odd = 0; for (const i of IS) if (ok(i)) { const j = (i + dy * W + dx) * 4; if (Math.hypot(d[j] - mean[0], d[j + 1] - mean[1], d[j + 2] - mean[2]) > 95) odd++; }
        e = e / n + odd / IS.length * 9000 + Math.abs(dx) * 0.15 + Math.abs(dy) * 6; if (!best || e < best.e) best = { e, dx, dy };
      }
      if (!best) {
        if (!whole) { // no piece fits (the very edge of a hill): the nearest ground, stretched
          for (const i of set) { const x = i % W, y = (i / W) | 0; find: for (let q = 1; q < 90; q++) for (const [a, b] of [[0, q], [q, 0], [-q, 0], [0, -q]]) { const X = x + a, Y = y + b, j = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && !mask[j] && d[j * 4 + 3] > 240) { for (let k = 0; k < 3; k++) o[i * 4 + k] = d[j * 4 + k]; break find; } } filled[i] = 1; }
          out.holes++; out.px += set.length; continue;
        }
        const tiles = new Map(); for (const i of set) { const k = `${Math.floor((i % W) / 72)},${Math.floor(((i / W) | 0) / 40)}`; if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(i); }
        for (const t of tiles.values()) jobs.push([t, false]);
        continue;
      }
      const { dx, dy } = best, off = dy * W + dx, m = [0, 0, 0]; let n = 0;
      for (const i of RS) { const j = i + off; if (j >= 0 && j < W * H && !mask[j]) { for (let k = 0; k < 3; k++) m[k] += o[i * 4 + k] - d[j * 4 + k]; n++; } }
      for (let k = 0; k < 3; k++) m[k] = Math.max(-18, Math.min(18, m[k] / n));
      const put = (i, al) => { let j = i + off; if (j < 0 || j >= W * H || mask[j]) { for (let q = 1; q < 200 && (j < 0 || j >= W * H || mask[j]); q++) j = i + off + (q % 2 ? 1 : -1) * q; if (j < 0 || j >= W * H || mask[j]) return; } for (let k = 0; k < 3; k++) o[i * 4 + k] = o[i * 4 + k] * (1 - al) + (d[j * 4 + k] + m[k]) * al; o[i * 4 + 3] = 255; };
      for (const i of set) { put(i, 1); filled[i] = 1; }
      const soft = new Map(); for (const i of set) { const x = i % W, y = (i / W) | 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const X = x + a, Y = y + b, j = Y * W + X, q = Math.hypot(a, b); if (q <= 3 && X >= 0 && Y >= 0 && X < W && Y < H && !inside.has(j) && known(j) && o[j * 4 + 3] > 240) soft.set(j, Math.max(soft.get(j) || 0, 1 - q / 4)); } }
      for (const [i, al] of soft) put(i, al);
      out.holes++; out.px += set.length;
    }
    g.putImageData(new ImageData(o, W, H), 0, 0);
    return { ...out, url: out.holes ? c.toDataURL('image/webp', 0.8) : null };
  }, ['data:image/webp;base64,' + was.toString('base64'), level]);
  if (!r.url) { console.log(`${f}: whole${r.left.length ? ', left: ' + r.left.join('; ') : ''}`); continue; }
  const b = Buffer.from(r.url.split(',')[1], 'base64'); if (!dry) fs.writeFileSync(f, b);
  console.log(`${f}: ${r.holes} holes, ${r.px} px, ${Math.round(was.length / 1024)} → ${Math.round(b.length / 1024)} KB${r.left.length ? ', left: ' + r.left.join('; ') : ''}`);
}
await done();
