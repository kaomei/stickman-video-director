// node thumb.mjs <page> <out.jpg> "<TOP>" "<BOTTOM>"
import http from 'http'; import fs from 'fs'; import path from 'path'; import puppeteer from 'puppeteer-core'; import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url)); const [page, out, top, bottom] = process.argv.slice(2);
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => { const f = path.join(HERE, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(HERE) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const br = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const pg = await br.newPage(); await pg.setViewport({ width: 1080, height: 1920 }); pg.on('pageerror', e => console.error('PAGE', e.message));
await pg.goto(`http://localhost:${srv.address().port}/${page}`); await pg.waitForFunction('window.READY === true', { timeout: 180000 });
fs.writeFileSync(out, Buffer.from(await pg.evaluate((a, b) => window.thumb(a, b), top, bottom), 'base64')); await br.close(); srv.close(); console.log('ok', out);
