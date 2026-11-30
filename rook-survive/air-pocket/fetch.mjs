// Fetch layered assets (backgrounds + green-screen sprites) from the user's Cloudflare worker. Reads IMAGE_WORKER_URL / IMAGE_WORKER_KEY from env.
import fs from 'fs';
const { IMAGE_WORKER_URL: base, IMAGE_WORKER_KEY: key } = process.env;
const A = JSON.parse(fs.readFileSync('assets.json', 'utf8'));
const jobs = [...Object.entries(A.bg).map(([n, p]) => ['bg/' + n, `${p} ${A.bgStyle} ${A.style}`, 1280, 720]), ...Object.entries(A.spr).map(([n, p]) => ['spr/' + n, `${p} ${(A.magenta||[]).includes(n) ? A.sprStyleM : A.sprStyle} ${A.style}`, 768, 768])];
const only = process.env.ONLY?.split(',');
for (const [n, p, w, h] of jobs) {
  if (only ? !only.includes(n.split('/')[1]) : fs.existsSync(n + '.jpg')) continue;
  const u = new URL(base); if (key) u.searchParams.set('key', key); u.searchParams.set('prompt', p); u.searchParams.set('width', w); u.searchParams.set('height', h); u.searchParams.set('seed', '4242');
  const r = await fetch(u), b = Buffer.from(await r.arrayBuffer());
  if (!r.ok || b.length < 5000) { console.log('FAIL', n, r.status); continue; }
  fs.writeFileSync(n + '.jpg', b); console.log('ok', n);
}
