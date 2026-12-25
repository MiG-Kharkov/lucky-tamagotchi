// A world's layers one over another, to look at: node preview.mjs <render dir> <out.png> [sky css] [layer order]
// The thin red frame is the old 400×700 sheet: about what a phone shows when the camera looks straight at Lucky.
import { chromium } from '../e2e/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const [,, dir, out, sky = 'linear-gradient(#4FA6E8,#9AD3F6 40%,#E6F5FB 65%)', order = 'far,ground,tree,near'] = process.argv;
import { SPRITES } from '../../js/sprites.js';
// Lucky at his place (LUCKY=1), to judge sizes, light and what he hides
const luckyParts = () => ['tail', 'body', 'feet', 'head', 'ear-l', 'ear-r', 'paw-l', 'paw-r'].map((k) => { const p = SPRITES.lucky[k]; return `<image href="data:image/webp;base64,${fs.readFileSync(new URL(`../../img/lucky/${k}.webp`, import.meta.url)).toString('base64')}" x=${p[0]} y=${p[1]} width=${p[2]} height=${p[3]} />`; }).join('');
const at = {}; for (const f of fs.readdirSync(dir).filter((x) => x.startsWith('places-'))) Object.assign(at, JSON.parse(fs.readFileSync(`${dir}/${f}`)));
const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage({ viewport: { width: 1000, height: 1225 } });
await p.setContent(`<body style="margin:0;background:${sky}"><svg viewBox="-200 -200 800 980" width=1000>${[...order.split(','), ...Object.keys(at).filter((k) => !order.includes(k))].filter((k) => at[k]).map((k) => `<image href="data:image/webp;base64,${fs.readFileSync(`${dir}/${k}.webp`).toString('base64')}" x=${at[k][0]} y=${at[k][1]} width=${at[k][2]} height=${at[k][3]} />`).join('')}${process.env.LUCKY ? `<g transform="translate(78 418) scale(1.17)">${luckyParts()}</g>` : ''}<rect x=0 y=0 width=400 height=700 fill=none stroke=red opacity=.25 /></svg>`);
await p.waitForTimeout(200); await p.screenshot({ path: out }); await b.close();
