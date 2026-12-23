import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = process.env.LEMO_OPUSCAR_HOME;
if (!LIB) throw new Error('Source .env.sh first: LEMO_OPUSCAR_HOME is required');
const { openDemo, closeServer } = await import(`file://${LIB}/core/render/page.mjs`);
const out = path.join(ROOT, 'stills', 'determinism');
fs.mkdirSync(out, { recursive: true });
const requests = [];
const { browser, page } = await openDemo(ROOT, { w: 1080, h: 1920, q: `captions=1&ssaa=${process.env.SSAA || 1}`, warnings: true });
page.on('request', req => requests.push(req.url()));
await page.reload();
await page.waitForFunction(() => window.READY === true);
const geometry = await page.evaluate(() => window.ROUTE_CHECK);
const film = JSON.parse(fs.readFileSync(path.join(ROOT, 'timeline.json'), 'utf8'));
const route = id => geometry.routes.find(r => r.id === id);
const distance = (a,b) => Math.hypot(...a.map((v,i) => v-b[i]));
const line = id => film.lines.find(l => l.id === id);
const geometryChecks = {
  polonia_east: route('polonia').start[0] < route('polonia').end[0] && route('polonia').arrowTangent[0] > 0,
  urss_endpoint_at_pin: distance(route('urss').end, geometry.markers.urss.anchor) < 0.02,
  urss_complete_by_22_5: route('urss').startTime + route('urss').duration <= 22.5,
  normandia_endpoint_at_pin: distance(route('normandia').end, geometry.markers.normandia.anchor) < 0.02,
  normandia_ready_at_voice: geometry.markers.normandia.fullyVisible <= line('07_normandia').start + 0.001,
  europe_ready_at_voice: geometry.markers.europa.fullyVisible <= line('08_europa').start + 0.001
};
const hashes = {};
async function snap(t, name) {
  await page.evaluate(t => window.render(t), t);
  const buffer = await page.screenshot({ type: 'jpeg', quality: 95 });
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');
  hashes[name] = hash;
  fs.writeFileSync(path.join(out, `${name}.jpg`), buffer);
}
try {
  await snap(33, 'a_33');
  await snap(4, 'b_4_first');
  await snap(40, 'c_40');
  await snap(4, 'd_4_second');
  await snap(33, 'e_33_second');
  await snap(51.2, 'f_51_2');
  await snap(4, 'g_4_third');
} finally {
  await browser.close();
  closeServer();
}
const external = requests.filter(url => !/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(url) && !/^(data|blob):/.test(url));
const report = {
  ssaa: Number(process.env.SSAA || 1),
  pass: hashes.b_4_first === hashes.d_4_second && hashes.b_4_first === hashes.g_4_third && hashes.a_33 === hashes.e_33_second && external.length === 0 && Object.values(geometryChecks).every(Boolean),
  geometry_checks: geometryChecks,
  identical_frame_4: hashes.b_4_first === hashes.d_4_second && hashes.b_4_first === hashes.g_4_third,
  identical_frame_33: hashes.a_33 === hashes.e_33_second,
  external_requests: external,
  local_request_count: requests.length - external.length,
  hashes
};
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
if (!report.pass) process.exit(1);
