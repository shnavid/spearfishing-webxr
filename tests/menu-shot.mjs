// Menu canvas capture for before/after QA: node menu-shot.mjs <out.png> [rowName]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.argv[2] || 'menu.png';
const ROW = process.argv[3] || '';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404); res.end(); return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 300)));
await page.goto(base + '/index.html', { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__spearo && window.__spearo.vrMenu, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const data = await page.evaluate((rowName) => {
  const S = window.__spearo;
  if (rowName) S.setVrMenuRow(S.VR_MENU_ROWS.indexOf(rowName));
  S.openVRMenu();
  const canvas = S.vrMenu.material.map.image;
  return canvas.toDataURL('image/png');
}, ROW);
fs.writeFileSync(OUT, Buffer.from(data.split(',')[1], 'base64'));
console.log('wrote', OUT);
await browser.close(); server.close();
