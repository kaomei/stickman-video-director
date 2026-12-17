#!/usr/bin/env node
// Optional one-shot APIMart async image adapter + edge-floodfill cutout; no network calls during install/tests.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import sharp from 'sharp';

export const APIMART_SIGNUP_URL = 'https://go.apimart.ai/tw-stickman-video-director';
const API_BASE = 'https://api.apimart.ai/v1';

const MODEL_ALIASES = {
  'nano-banana-2': { apiModel: 'gemini-3.1-flash-image-preview', lowercaseRes: false, maxRefs: 14 },
  'nano-banana-2-ext': { apiModel: 'gemini-3.1-flash-image-preview', lowercaseRes: false, maxRefs: 14 },
  'gemini-3.1-flash-image-preview': { apiModel: 'gemini-3.1-flash-image-preview', lowercaseRes: false, maxRefs: 14 },
  'nano-banana-2-official': { apiModel: 'gemini-3.1-flash-image-preview-official', lowercaseRes: false, maxRefs: 14 },
  'gemini-3.1-flash-image-preview-official': { apiModel: 'gemini-3.1-flash-image-preview-official', lowercaseRes: false, maxRefs: 14 },
  'nano-banana-2.1': { apiModel: 'gemini-nano-banana-2.1-ext', lowercaseRes: false, maxRefs: 14 },
  'gemini-nano-banana-2.1-ext': { apiModel: 'gemini-nano-banana-2.1-ext', lowercaseRes: false, maxRefs: 14 },
  'gemini-nano-banana-2.1': { apiModel: 'gemini-nano-banana-2.1', lowercaseRes: false, maxRefs: 14 },
  'nano-banana-3': { apiModel: 'gemini-nano-banana-3', lowercaseRes: false, maxRefs: 14 },
  'gemini-nano-banana-3': { apiModel: 'gemini-nano-banana-3', lowercaseRes: false, maxRefs: 14 },
  'gpt-image-2': { apiModel: 'gpt-image-2', lowercaseRes: true, maxRefs: 15 },
  'gpt-image-2-ext': { apiModel: 'gpt-image-2', lowercaseRes: true, maxRefs: 15 },
  'gpt-image-2-official': { apiModel: 'gpt-image-2-official', lowercaseRes: true, maxRefs: 16 },
};

export async function cutoutOuterBackground(rawPngBuffer, outPath, { cleanHoles = false } = {}) {
  const img = await loadImage(rawPngBuffer);
  const w = img.width, h = img.height;
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Sample corner background color so both pure #FFFFFF and warm-cream (#F5F2EB) studio grounds strip cleanly,
  // using FIXED_RANGE tolerance against the corner seed so interior #FFFFFF stickman faces & ball hands stay opaque!
  const seeds = [0, w - 1, (h - 1) * w, (h - 1) * w + (w - 1)];
  let sr = 255, sg = 255, sb = 255;
  for (const s of seeds) {
    const o = s * 4;
    if (d[o + 3] > 180 && d[o] > 220 && d[o + 1] > 216 && d[o + 2] > 206) {
      sr = d[o]; sg = d[o + 1]; sb = d[o + 2];
      break;
    }
  }

  const visited = new Uint8Array(w * h);
  const isBg = idx => {
    const o = idx * 4;
    const r = d[o], g = d[o + 1], b = d[o + 2], a = d[o + 3];
    if (a < 16) return true;
    const nearWhite = r > 236 && g > 236 && b > 234 && Math.max(r, g, b) - Math.min(r, g, b) < 18;
    const nearCorner = Math.abs(r - sr) <= 14 && Math.abs(g - sg) <= 14 && Math.abs(b - sb) <= 16 && r > 220;
    return nearWhite || nearCorner;
  };

  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  const push = idx => {
    if (!visited[idx] && isBg(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + (w - 1)); }

  while (head < tail) {
    const idx = queue[head++];
    d[idx * 4 + 3] = 0;
    const x = idx % w, y = (idx - x) / w;
    if (x > 0) push(idx - 1);
    if (x < w - 1) push(idx + 1);
    if (y > 0) push(idx - w);
    if (y < h - 1) push(idx + w);
  }

  // Strip 1px outer anti-alias halo next to flood-filled background
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (d[o + 3] > 0 && d[o] > 228 && d[o + 1] > 224 && d[o + 2] > 216) {
      const x = i % w, y = (i - x) / w;
      if ((x > 0 && visited[i - 1]) || (x < w - 1 && visited[i + 1]) || (y > 0 && visited[i - w]) || (y < h - 1 && visited[i + w])) {
        d[o + 3] = 0;
      }
    }
  }
  if (cleanHoles) {
    for (let i = 0; i < w * h; i++) {
      if (visited[i]) continue;
      const o = i * 4;
      const r = d[o], g = d[o + 1], b = d[o + 2], a = d[o + 3];
      if (a > 0 && Math.max(r, g, b) - Math.min(r, g, b) < 14 && (
        (r > 240 && g > 238 && b > 234) ||
        (Math.abs(r - sr) <= 10 && Math.abs(g - sg) <= 10 && Math.abs(b - sb) <= 12 && r > 226)
      )) {
        d[o + 3] = 0;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) {
    fs.writeFileSync(outPath, rawPngBuffer, { flag: 'wx' });
    return { w, h };
  }
  const pad = 4;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);
  const tw = maxX - minX + 1, th = maxY - minY + 1;
  const tc = createCanvas(tw, th);
  tc.getContext('2d').drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
  fs.writeFileSync(outPath, tc.toBuffer('image/png'), { flag: 'wx' });
  return { w: tw, h: th };
}

export async function lockRegionOntoBefore(beforePath, afterInput, outPath, {
  region,
  plane = { width: 1280, height: 720 },
  feather = 18,
  overwrite = true,
} = {}) {
  if (!region || !Number.isFinite(region.x) || !Number.isFinite(region.y) || !Number.isFinite(region.w) || !Number.isFinite(region.h)) {
    throw new Error('lockRegionOntoBefore requires numeric region {x,y,w,h}');
  }
  const beforeImg = await loadImage(fs.readFileSync(beforePath));
  const afterBuf = Buffer.isBuffer(afterInput) ? afterInput : fs.readFileSync(afterInput);
  const afterImg = await loadImage(afterBuf);
  const w = beforeImg.width, h = beforeImg.height;

  const bc = createCanvas(w, h), bctx = bc.getContext('2d');
  bctx.drawImage(beforeImg, 0, 0, w, h);
  const bd = bctx.getImageData(0, 0, w, h);

  const ac = createCanvas(w, h), actx = ac.getContext('2d');
  actx.drawImage(afterImg, 0, 0, w, h);
  const ad = actx.getImageData(0, 0, w, h);

  const sx = w / plane.width, sy = h / plane.height;
  const rx0 = Math.max(0, Math.floor(region.x * sx));
  const ry0 = Math.max(0, Math.floor(region.y * sy));
  const rx1 = Math.min(w, Math.ceil((region.x + region.w) * sx));
  const ry1 = Math.min(h, Math.ceil((region.y + region.h) * sy));
  const fPx = Math.max(0, feather);

  const out = bd.data, src = ad.data;
  for (let y = ry0; y < ry1; y++) {
    const dy = Math.min(y - ry0, ry1 - 1 - y);
    for (let x = rx0; x < rx1; x++) {
      const dx = Math.min(x - rx0, rx1 - 1 - x);
      const distIn = Math.min(dx, dy);
      let alpha = 1;
      if (fPx > 0 && distIn < fPx) {
        const u = Math.max(0, Math.min(1, (distIn + 0.5) / fPx));
        alpha = u * u * (3 - 2 * u);
      }
      const o = (y * w + x) * 4;
      out[o] = Math.round(out[o] * (1 - alpha) + src[o] * alpha);
      out[o + 1] = Math.round(out[o + 1] * (1 - alpha) + src[o + 1] * alpha);
      out[o + 2] = Math.round(out[o + 2] * (1 - alpha) + src[o + 2] * alpha);
      out[o + 3] = Math.round(out[o + 3] * (1 - alpha) + src[o + 3] * alpha);
    }
  }
  bctx.putImageData(bd, 0, 0);
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, bc.toBuffer('image/png'), overwrite ? {} : { flag: 'wx' });
  return { w, h, regionPx: { x: rx0, y: ry0, w: rx1 - rx0, h: ry1 - ry0 } };
}

export function resolveApimartModel(modelFlag = 'gpt-image-2', sizeFlag = '1K') {
  const entry = MODEL_ALIASES[modelFlag];
  if (!entry) {
    throw new Error('Supported --model values: gpt-image-2, nano-banana-2, nano-banana-2.1, nano-banana-3');
  }
  const normalizedUpper = String(sizeFlag || '1K').toUpperCase();
  if (!['1K', '2K', '4K'].includes(normalizedUpper)) {
    throw new Error('Supported --size values: 1K, 2K, 4K');
  }
  return {
    requestedModel: modelFlag,
    apiModel: entry.apiModel,
    apiResolution: entry.lowercaseRes ? normalizedUpper.toLowerCase() : normalizedUpper,
    maxRefs: entry.maxRefs,
  };
}

function printHelp() {
  console.log([
    `APIMart One-Shot Async Image & Cutout Adapter (${APIMART_SIGNUP_URL})`,
    'Usage:',
    '  node scripts/apimart-image.mjs --prompt "..." --output out.png --allow-network \\',
    '    [--prompt-file prompt.txt] [--reference ref.png ...] \\',
    '    [--model gpt-image-2|nano-banana-2|nano-banana-2.1|nano-banana-3] [--aspect 16:9|9:16|1:1] [--size 1K|2K|4K] [--cutout] [--clean-holes] \\',
    '    [--lock-before before.png --lock-region x,y,w,h]',
    '',
    'Models & Pricing Highlights:',
    '  - gpt-image-2 (default & recommended primary, $0.0085/img @ 1K, $0.015/img @ 2K): prioritized for strongest B1/B2/B4/B5/B6/B8 --reference character/style fidelity & lowest cost',
    '  - nano-banana-2 ($0.012/img, 80+ imgs/$1), nano-banana-2.1, nano-banana-3: optional alternatives when explicitly requested',
    '',
    'Environment: set APIMART_API_KEY (never paste secret keys in chat).',
    'Safety: requires explicit --allow-network after user authorization; writes <output>.request.json with zero automatic paid retries.',
  ].join('\n'));
}

function encodeLocalReferenceDataUri(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg');
  const b64 = fs.readFileSync(filePath).toString('base64');
  return `data:${mime};base64,${b64}`;
}

async function runCli(args) {
  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    return;
  }
  if (!args.includes('--allow-network')) {
    throw new Error('Network disabled; require explicit --allow-network after user authorization');
  }
  const apiKey = process.env.APIMART_API_KEY;
  if (!apiKey) {
    throw new Error(`Set APIMART_API_KEY in the environment (${APIMART_SIGNUP_URL}); do not paste it in chat`);
  }

  const getVal = flag => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null;
  };
  const getAll = flag => {
    const out = [];
    for (let i = 0; i < args.length; i++) {
      if (args[i] === flag) {
        const next = args[++i];
        if (!next || next.startsWith('--')) throw new Error(`Missing value for ${flag}`);
        out.push(next);
      }
    }
    return out;
  };

  const promptFile = getVal('--prompt-file');
  let prompt = promptFile ? fs.readFileSync(path.resolve(promptFile), 'utf8').trim() : getVal('--prompt');
  const outArg = getVal('--output');
  if (!prompt || !outArg) throw new Error('Required --prompt (or --prompt-file) and --output');
  if (!/\.png$/i.test(outArg)) throw new Error('Output path must end with .png');

  const resolvedModel = resolveApimartModel(getVal('--model') || 'gpt-image-2', getVal('--size') || '1K');
  const aspect = getVal('--aspect') || '1:1';
  if (!/^(?:auto|\d+:\d+)$/.test(aspect)) {
    throw new Error('Invalid --aspect ratio (e.g. 16:9, 9:16, 1:1, or auto)');
  }
  const cutout = args.includes('--cutout');
  const cleanHoles = args.includes('--clean-holes');
  const lockBefore = getVal('--lock-before');
  const lockRegionStr = getVal('--lock-region');
  let lockSpec = null;
  if (lockBefore || lockRegionStr) {
    if (!lockBefore || !lockRegionStr) throw new Error('--lock-before and --lock-region x,y,w,h must be passed together');
    const parts = lockRegionStr.split(',').map(Number);
    if (parts.length !== 4 || parts.some(v => !Number.isFinite(v))) throw new Error('Invalid --lock-region; expected x,y,w,h');
    const planeStr = getVal('--lock-plane') || '1280x720';
    const [pw, ph] = planeStr.split('x').map(Number);
    const feather = Number(getVal('--lock-feather') || '18');
    lockSpec = { beforePath: path.resolve(lockBefore), region: { x: parts[0], y: parts[1], w: parts[2], h: parts[3] }, plane: { width: pw || 1280, height: ph || 720 }, feather: Number.isFinite(feather) ? feather : 18 };
  }

  const refs = getAll('--reference').map(r => {
    const resolved = path.resolve(r);
    if (!/\.(png|jpe?g|webp)$/i.test(resolved) || fs.statSync(resolved).size > 20 * 1024 * 1024) {
      throw new Error('Each --reference must be an existing PNG/JPEG/WEBP up to 20 MiB');
    }
    return resolved;
  });
  let direction;
  if (args.includes('--b-style') || args.includes('--asset')) {
    const {artBrief}=await import('./b-art-direction.mjs');
    ({prompt,direction}=artBrief({style:getVal('--b-style'),asset:getVal('--asset'),prompt,references:refs}));
  }
  if (refs.length > resolvedModel.maxRefs) {
    throw new Error(`Model ${resolvedModel.requestedModel} supports at most ${resolvedModel.maxRefs} --reference images`);
  }

  const output = path.resolve(outArg);
  const receipt = `${output}.request.json`;
  if (fs.existsSync(output) || fs.existsSync(receipt)) {
    throw new Error('Output or prior request receipt exists; inspect it before any retry');
  }

  fs.mkdirSync(path.dirname(output), { recursive: true });
  const record = {
    provider: 'apimart',
    model: resolvedModel.requestedModel,
    api_model: resolvedModel.apiModel,
    aspect,
    size: resolvedModel.apiResolution,
    cutout,
    reference_count: refs.length, ...(direction ? {direction} : {}),
    requested_at: new Date().toISOString(),
    request_id: crypto.randomUUID(),
    status: 'submitted_or_unknown',
    warning: 'One submission only; inspect receipt/provider history before retrying',
  };
  fs.writeFileSync(receipt, JSON.stringify(record, null, 2), { flag: 'wx' });

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };

  try {
    const payload = {
      model: resolvedModel.apiModel,
      prompt,
      size: aspect,
      resolution: resolvedModel.apiResolution,
      n: 1,
    };
    if (refs.length > 0) {
      payload.image_urls = refs.map(encodeLocalReferenceDataUri);
    }

    const sub = await fetch(`${API_BASE}/images/generations`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(60000),
    });
    if (!sub.ok) throw new Error(`APIMart submit HTTP ${sub.status}; response body deliberately omitted`);
    const subJson = await sub.json();
    const dataNode = Array.isArray(subJson?.data) ? subJson.data[0] : subJson?.data;
    const taskId = dataNode?.task_id || dataNode?.id;
    if (!taskId) throw new Error('No task_id returned; inspect provider history before retrying');
    record.task_id = String(taskId);

    let outUrl = null;
    for (let poll = 0; poll < 90; poll++) {
      await new Promise(res => setTimeout(res, 2500));
      const pr = await fetch(`${API_BASE}/tasks/${encodeURIComponent(taskId)}?language=en`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(30000),
      });
      if (!pr.ok) continue;
      const pj = await pr.json();
      const task = pj?.data && !Array.isArray(pj.data) ? pj.data : pj;
      if (task?.status === 'completed') {
        const rawUrl = task?.result?.images?.[0]?.url;
        outUrl = Array.isArray(rawUrl) ? rawUrl[0] : rawUrl;
        if (typeof task?.cost === 'number') record.cost_usd = task.cost;
        if (outUrl) break;
      }
      if (task?.status === 'failed' || task?.status === 'cancelled') {
        throw new Error(`APIMart generation task ${task.status}; inspect provider history`);
      }
    }
    if (!outUrl) throw new Error('APIMart task poll timed out; inspect task_id in receipt before retrying');

    const dl = await fetch(outUrl, { signal: AbortSignal.timeout(60000) });
    if (!dl.ok) throw new Error(`Image download HTTP ${dl.status}`);
    const rawPng = await sharp(Buffer.from(await dl.arrayBuffer())).png().toBuffer();

    let dims;
    if (cutout) {
      dims = await cutoutOuterBackground(rawPng, output, { cleanHoles });
    } else if (lockSpec) {
      dims = await lockRegionOntoBefore(lockSpec.beforePath, rawPng, output, { region: lockSpec.region, plane: lockSpec.plane, feather: lockSpec.feather, overwrite: false });
    } else {
      fs.writeFileSync(output, rawPng, { flag: 'wx' });
      const img = await loadImage(rawPng);
      dims = { w: img.width, h: img.height };
    }
    const finalBytes = fs.readFileSync(output);
    Object.assign(record, {
      status: 'complete',
      output,
      width: dims.w,
      height: dims.h,
      sha256: crypto.createHash('sha256').update(finalBytes).digest('hex'),
    });
    console.log(JSON.stringify({ output, receipt, model: resolvedModel.requestedModel, cutout, ...dims }));
  } catch (err) {
    record.status = 'failed_or_unknown';
    record.error = err.message;
    throw err;
  } finally {
    fs.writeFileSync(receipt, JSON.stringify(record, null, 2));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli(process.argv.slice(2)).catch(err => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
