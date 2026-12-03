// Render the three.js inserts to JPEG sequences: ins/<scene>/f000.jpg (8 s, 24 fps). node ins3d.mjs [scene,...]
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const require = createRequire(path.join(ROOT, 'three3d/package.json')); const puppeteer = require('puppeteer-core');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = u.startsWith('/three3d/') ? path.join(ROOT, u) : path.join(HERE, u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const pg = await br.newPage(); await pg.setViewport({ width: 1920, height: 1080 }); pg.on('pageerror', e => console.error('PAGE', e.message));
await pg.goto(`http://localhost:${srv.address().port}/ins3d.html`); await pg.waitForFunction('window.READY === true', { timeout: 120000 });
const D = 8, FPS = 24, list = (process.argv[2] || 'cme,field,usa').split(',');
for (const n of list) { const dir = path.join(HERE, 'ins', n); fs.mkdirSync(dir, { recursive: true });
  for (let f = 0; f < D * FPS; f++) { const b = await pg.evaluate((n, t, D) => window.frame(n, t, D), n, f / FPS, D); fs.writeFileSync(path.join(dir, `f${String(f).padStart(3, '0')}.jpg`), Buffer.from(b, 'base64')); }
  console.log('done', n); }
await br.close(); srv.close();
