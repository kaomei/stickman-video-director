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
// v3: workers IMAGE_WORKER_URL, IMAGE_WORKER_URL_2, _3 ... (keys IMAGE_WORKER_KEY, _2 ...) — on quota it moves to the next.
//     --scale 0.5 (or "scale" in assets.json) generates smaller and upscales locally to the target size (saves quota).
//     Cache: identical requests are served from ../../.imgcache (repo root) and cost nothing. --nocache to skip.
// References are resized to fit 512x512 (model limit) and sent as PNG. Max 4.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createRequire } from 'module';
const require = createRequire(new URL('../../../../skills/directing-stickman-videos/package.json', import.meta.url));
const sharp = require('sharp');

const WORKERS = [["IMAGE_WORKER_URL", "IMAGE_WORKER_KEY"], ...[2, 3, 4, 5].map(n => process.env[`IMAGE_WORKER_URL_${n}`] ? [`IMAGE_WORKER_URL_${n}`, `IMAGE_WORKER_KEY_${n}`] : [`IMAGE_WORKER_URL${n}`, `IMAGE_WORKER_KEY${n}`])]
  .filter(([u]) => process.env[u]).map(([u, k]) => ({ base: process.env[u], key: process.env[k] }));
if (!WORKERS.length) { console.error('Set IMAGE_WORKER_URL (load .env first)'); process.exit(1); }
let wi = 0;
const CACHE = new URL('../../../../.imgcache/', import.meta.url);
const args = process.argv.slice(2), val = f => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const all = f => args.flatMap((a, i) => (a === f ? [args[i + 1]] : []));

const RATIOS = { '16:9': [1280, 720], '9:16': [720, 1280], '1:1': [1024, 1024], '4:5': [896, 1120], '3:2': [1152, 768], '2:3': [768, 1152], '21:9': [1536, 656] };
async function gen(o) {
  const { prompt, out, refs = [], ratio, seed, model } = o, scale = Number(o.scale || val('--scale')) || 1;
  const [W, H] = RATIOS[ratio] || [o.w || 768, o.h || 768];
  const hash = crypto.createHash('sha1').update(JSON.stringify([prompt, W, H, seed, model, scale, refs.map(r => fs.readFileSync(r).length)])).digest('hex').slice(0, 16);
  const cached = new URL(hash + '.jpg', CACHE);
  if (!args.includes('--nocache') && fs.existsSync(cached)) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.copyFileSync(cached, out); console.log('cache', out); return true; }
  const fd = new FormData();
  fd.append('prompt', prompt);
  fd.append('width', String(W)); fd.append('height', String(H));
  if (scale < 1) fd.append('scale', String(scale));
  if (seed) fd.append('seed', String(seed));
  if (model) fd.append('model', model);
  for (const [i, r] of refs.slice(0, 4).entries()) {
    const png = await sharp(r).resize(512, 512, { fit: 'inside' }).png().toBuffer();
    fd.append(`ref${i}`, new Blob([png], { type: 'image/png' }), `ref${i}.png`);
  }
  for (let attempt = 1; attempt <= 2 + WORKERS.length; attempt++) {
    const { base, key } = WORKERS[wi], u = new URL(base); if (key) u.searchParams.set('key', key);
    const r = await fetch(u, { method: 'POST', body: fd }); let b = Buffer.from(await r.arrayBuffer());
    if (r.ok && b.length > 5000) {
      if (scale < 1 || model === 'schnell') b = await sharp(b).resize(W, H, { fit: 'cover', kernel: 'lanczos3' }).sharpen({ sigma: 0.6 }).jpeg({ quality: 92 }).toBuffer();
      fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, b);
      fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(cached, b);
      console.log('ok', out, 'worker', wi + 1, 'refs:', r.headers.get('x-refs-used')); return true;
    }
    const msg = b.toString().slice(0, 200);
    if (r.status === 429 || /10,000 neurons|4006|"quota"/.test(msg)) {
      if (++wi >= WORKERS.length) { console.log('QUOTA used up on all', WORKERS.length, 'workers (resets 00:00 UTC = 5 am PKT)'); process.exit(2); }
      console.log('quota on worker', wi, '-> switching to worker', wi + 1); continue;
    }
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
    await gen({ prompt: `${o.p} ${suffix || ''} ${A.style || ''}`.trim(), out, refs: o.refs || [], w: o.w || (isBg ? (land ? 1280 : 720) : 768), h: o.h || (isBg ? (land ? 720 : 1280) : 768), seed: o.seed || A.seed || 4242, model: o.model || A.model, scale: o.scale || A.scale });
  }
} else {
  const prompt = val('--prompt'), out = val('--out');
  if (!prompt || !out) { console.error('Need --prompt and --out (or --batch assets.json)'); process.exit(1); }
  await gen({ prompt, out, refs: all('--ref'), w: +val('--w') || undefined, h: +val('--h') || undefined, ratio: val('--ratio'), seed: val('--seed'), model: val('--model') });
}
