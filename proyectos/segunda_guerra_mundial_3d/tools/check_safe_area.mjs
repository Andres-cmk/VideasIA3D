import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = process.env.LEMO_OPUSCAR_HOME;
if (!LIB) throw new Error('Source .env.sh first');
const { openDemo, closeServer } = await import(`file://${LIB}/core/render/page.mjs`);
const { browser, page } = await openDemo(ROOT, { w:1080, h:1920, q:'captions=1&ssaa=1', warnings:true });
const duration = await page.evaluate(() => window.DUR);
const bounds = [], collisions = [];
const ignorePair = new Set(['opening','final','caption','us','pacific']);
const group = id => id.split('-')[0];
try {
  for (let t = 0; t <= duration; t += 0.1) {
    const texts = await page.evaluate(t => window.TEXTS(t), t);
    const essential = texts.filter(o => !o.pass && o.x1 > o.x0 && o.y1 > o.y0);
    for (const o of essential) {
      if (o.x0 < 63 || o.x1 > 897 || o.y0 < 229 || o.y1 > 1501) {
        bounds.push({ t:Number(t.toFixed(2)), id:o.id, box:[o.x0,o.y0,o.x1,o.y1] });
      }
    }
    for (let i = 0; i < essential.length; i++) for (let j = i+1; j < essential.length; j++) {
      const a = essential[i], b = essential[j];
      if (a.id === b.id || (ignorePair.has(group(a.id)) && group(a.id) === group(b.id))) continue;
      const overlapX = Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0);
      const overlapY = Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0);
      if (overlapX > 2 && overlapY > 2) collisions.push({ t:Number(t.toFixed(2)), a:a.id, b:b.id, overlapX, overlapY });
    }
  }
} finally {
  await browser.close();
  closeServer();
}
const out = path.join(ROOT,'stills','safe_area');
fs.mkdirSync(out,{recursive:true});
const report = { pass:bounds.length === 0 && collisions.length === 0,
  rules:{ left_min:64, right_max:896, top_min:230, bottom_max:1500, bottom_reserved_fraction:0.22 },
  duration, bounds_violations:bounds.slice(0,100), collision_violations:collisions.slice(0,100),
  bounds_count:bounds.length, collisions_count:collisions.length };
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
if (!report.pass) process.exit(1);
