// gen-image.mjs — call the Cloudflare FLUX.2 klein worker (v2) with optional reference images.
// Reads IMAGE_WORKER_URL / IMAGE_WORKER_KEY from the environment (load .env first). Never hard-code them.
//
// Single image:
//   node gen-image.mjs --prompt "..." --out spr/r_walk3.jpg [--ref spr/r_master.jpg --ref spr/r_walk1.jpg]
//                      [--ratio 9:16 | --w 768 --h 768] [--seed 4242] [--model 4b|9b]
// Batch (from a project's assets.json; run inside the project folder):
//   node gen-image.mjs --batch assets.json [--only a,b,c] [--force]
//   assets.json entries may be a string prompt (as before) or an object:
//     "r_walk3": { "p": "<pose prompt>", "refs": ["spr/r_master.jpg"], "w": 768, "h": 768, "magenta": true }
//   Top-level keys used: style, bgStyle, sprStyle, sprStyleM, magenta[], seed, model.
// References are resized to fit 512x512 (model limit) and sent as PNG. Max 4.
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const require = createRequire(new URL('../../../../skills/directing-stickman-videos/package.json', import.meta.url));
const sharp = require('sharp');

const { IMAGE_WORKER_URL: base, IMAGE_WORKER_KEY: key } = process.env;
if (!base) { console.error('Set IMAGE_WORKER_URL (load .env first)'); process.exit(1); }
const args = process.argv.slice(2), val = f => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const all = f => args.flatMap((a, i) => (a === f ? [args[i + 1]] : []));

async function gen({ prompt, out, refs = [], w, h, ratio, seed, model }) {
  const fd = new FormData();
  fd.append('prompt', prompt);
  if (ratio) fd.append('ratio', ratio); else { fd.append('width', String(w || 768)); fd.append('height', String(h || 768)); }
  if (seed) fd.append('seed', String(seed));
  if (model) fd.append('model', model);
  if (key) fd.append('key', key);
  for (const [i, r] of refs.slice(0, 4).entries()) {
    const png = await sharp(r).resize(512, 512, { fit: 'inside' }).png().toBuffer();
    fd.append(`ref${i}`, new Blob([png], { type: 'image/png' }), `ref${i}.png`);
  }
  const u = new URL(base); if (key) u.searchParams.set('key', key);
  for (let attempt = 1; attempt <= 2; attempt++) {
    const r = await fetch(u, { method: 'POST', body: fd }), b = Buffer.from(await r.arrayBuffer());
    if (r.ok && b.length > 5000) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, b); console.log('ok', out, 'refs:', r.headers.get('x-refs-used')); return true; }
    const msg = b.toString().slice(0, 200);
    if (/10,000 neurons|4006/.test(msg)) { console.log('QUOTA used up (resets 00:00 UTC)'); process.exit(2); }
    console.log('FAIL', out, r.status, msg);
  }
  return false;
}

if (val('--batch')) {
  const A = JSON.parse(fs.readFileSync(val('--batch'), 'utf8')), only = val('--only')?.split(','), force = args.includes('--force');
  const items = [...Object.entries(A.bg || {}).map(([n, e]) => ['bg', n, e]), ...Object.entries(A.spr || {}).map(([n, e]) => ['spr', n, e])];
  for (const [kind, n, e] of items) {
    const o = typeof e === 'string' ? { p: e } : e, out = `${kind}/${n}.jpg`;
    if (only ? !only.includes(n) : (!force && fs.existsSync(out))) continue;
    const mag = o.magenta ?? (A.magenta || []).includes(n);
    const suffix = kind === 'bg' ? A.bgStyle : mag ? A.sprStyleM : A.sprStyle;
    const isBg = kind === 'bg', land = A.ratio === '16:9';
    await gen({ prompt: `${o.p} ${suffix || ''} ${A.style || ''}`.trim(), out, refs: o.refs || [], w: o.w || (isBg ? (land ? 1280 : 720) : 768), h: o.h || (isBg ? (land ? 720 : 1280) : 768), seed: o.seed || A.seed || 4242, model: o.model || A.model });
  }
} else {
  const prompt = val('--prompt'), out = val('--out');
  if (!prompt || !out) { console.error('Need --prompt and --out (or --batch assets.json)'); process.exit(1); }
  await gen({ prompt, out, refs: all('--ref'), w: +val('--w') || undefined, h: +val('--h') || undefined, ratio: val('--ratio'), seed: val('--seed'), model: val('--model') });
}
