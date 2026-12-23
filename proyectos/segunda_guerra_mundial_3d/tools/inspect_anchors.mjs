import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = process.env.LEMO_OPUSCAR_HOME;
const { openDemo, closeServer } = await import(`file://${LIB}/core/render/page.mjs`);
const { browser, page } = await openDemo(ROOT,{w:1080,h:1920,q:'captions=0&ssaa=1'});
for (const t of process.argv.slice(2).map(Number)) {
  const anchors = await page.evaluate(t => window.ANCHORS(t), t);
  console.log(t, JSON.stringify(anchors,null,2));
}
await browser.close();
closeServer();
