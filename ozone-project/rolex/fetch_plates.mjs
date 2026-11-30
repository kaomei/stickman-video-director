// Fetch background plates from the user's Cloudflare image worker. Reads IMAGE_WORKER_URL / IMAGE_WORKER_KEY from the environment (never hard-coded).
import fs from 'fs';
const { IMAGE_WORKER_URL: base, IMAGE_WORKER_KEY: key } = process.env;
if (!base) { console.error('Set IMAGE_WORKER_URL in .env'); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync('plates.json', 'utf8'));
fs.mkdirSync('plates', { recursive: true });
for (const [name, p] of Object.entries(cfg.plates)) {
  if (fs.existsSync(`plates/${name}.jpg`) && !process.env.FORCE) { console.log('skip', name); continue; }
  const u = new URL(base); if (key) u.searchParams.set('key', key); u.searchParams.set('prompt', `${p} ${cfg.style}`); if (cfg.ratio) u.searchParams.set('ratio', cfg.ratio); if (cfg.seed) u.searchParams.set('seed', cfg.seed);
  const r = await fetch(u); const b = Buffer.from(await r.arrayBuffer());
  if (!r.ok || b.length < 5000) { console.log('FAIL', name, r.status); continue; }
  fs.writeFileSync(`plates/${name}.jpg`, b); console.log('ok', name, b.length);
}
