#!/usr/bin/env node
// Optional one-shot SJolt image adapter + edge-floodfill cutout; no network calls during install/tests.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import sharp from 'sharp';

// Centralized provider URL so an invite/UTM link can be swapped in one place later.
export const SJOLT_WEBSITE_URL = 'https://sjolt.ai';
const API_BASE = 'https://sjolt.ai/sjolt-ai/v1';

export async function cutoutOuterBackground(rawPngBuffer, outPath) {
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

function printHelp() {
  console.log([
    `SJolt One-Shot Image & Cutout Adapter (${SJOLT_WEBSITE_URL})`,
    'Usage:',
    '  node scripts/sjolt-image.mjs --prompt "..." --output out.png --allow-network \\',
    '    [--prompt-file prompt.txt] [--reference ref.png ...] \\',
    '    [--model nano-banana-2.1|gpt-image-2] [--aspect 16:9|9:16|1:1] [--size 1K|2K] [--cutout]',
    '',
    'Environment: set SJOLT_API_KEY (never paste secret keys in chat).',
    'Safety: requires explicit --allow-network after user authorization; writes <output>.request.json with zero automatic paid retries.',
  ].join('\n'));
}

async function runCli(args) {
  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    return;
  }
  if (!args.includes('--allow-network')) {
    throw new Error('Network disabled; require explicit --allow-network after user authorization');
  }
  const apiKey = process.env.SJOLT_API_KEY;
  if (!apiKey) {
    throw new Error(`Set SJOLT_API_KEY in the environment (${SJOLT_WEBSITE_URL}); do not paste it in chat`);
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
  const prompt = promptFile ? fs.readFileSync(path.resolve(promptFile), 'utf8').trim() : getVal('--prompt');
  const outArg = getVal('--output');
  if (!prompt || !outArg) throw new Error('Required --prompt (or --prompt-file) and --output');
  if (!/\.png$/i.test(outArg)) throw new Error('Output path must end with .png');

  const model = getVal('--model') || 'nano-banana-2.1';
  if (!['nano-banana-2.1', 'gpt-image-2'].includes(model)) {
    throw new Error('Supported --model values: nano-banana-2.1, gpt-image-2');
  }
  const aspect = getVal('--aspect') || '1:1';
  if (!/^\d+:\d+$/.test(aspect)) throw new Error('Invalid --aspect ratio (e.g. 16:9, 9:16, 1:1)');
  const size = getVal('--size') || '1K';
  if (!['1K', '2K', '4K'].includes(size)) throw new Error('Supported --size values: 1K, 2K, 4K');
  const cutout = args.includes('--cutout');

  const refs = getAll('--reference').map(r => {
    const resolved = path.resolve(r);
    if (!/\.(png|jpe?g)$/i.test(resolved) || fs.statSync(resolved).size > 10 * 1024 * 1024) {
      throw new Error('Each --reference must be an existing PNG/JPEG up to 10 MiB');
    }
    return resolved;
  });

  const output = path.resolve(outArg);
  const receipt = `${output}.request.json`;
  if (fs.existsSync(output) || fs.existsSync(receipt)) {
    throw new Error('Output or prior request receipt exists; inspect it before any retry');
  }

  fs.mkdirSync(path.dirname(output), { recursive: true });
  const record = {
    provider: 'sjolt',
    model,
    aspect,
    size,
    cutout,
    reference_count: refs.length,
    requested_at: new Date().toISOString(),
    request_id: crypto.randomUUID(),
    status: 'submitted_or_unknown',
    warning: 'One submission only; inspect receipt/provider history before retrying',
  };
  fs.writeFileSync(receipt, JSON.stringify(record, null, 2), { flag: 'wx' });

  const headers = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
  const uploadRef = async localPath => {
    const contentType = /\.jpe?g$/i.test(localPath) ? 'image/jpeg' : 'image/png';
    const r1 = await fetch(`${API_BASE}/files/upload`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ content_type: contentType }),
      signal: AbortSignal.timeout(45000),
    });
    if (!r1.ok) throw new Error(`Reference upload init HTTP ${r1.status}; response body omitted`);
    const j1 = await r1.json();
    if (!j1.data?.signed_url || !j1.data?.cdn_url) throw new Error('Malformed upload init response');
    const r2 = await fetch(j1.data.signed_url, {
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      body: fs.readFileSync(localPath),
      signal: AbortSignal.timeout(60000),
    });
    if (!r2.ok) throw new Error(`Reference upload PUT HTTP ${r2.status}`);
    return j1.data.cdn_url;
  };

  const endpoint = model === 'gpt-image-2'
    ? (refs.length ? `${API_BASE}/openai/gpt-image-2/image-edit` : `${API_BASE}/openai/gpt-image-2/text-to-image`)
    : (refs.length ? `${API_BASE}/google/nano-banana-2.1/image-edit` : `${API_BASE}/google/nano-banana-2.1/text-to-image`);

  try {
    const refUrls = [];
    for (const r of refs) refUrls.push(await uploadRef(r));
    const input = { prompt, aspect_ratio: aspect, resolution: size };
    if (refUrls.length) input.image_urls = refUrls;

    const sub = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ input }),
      signal: AbortSignal.timeout(60000),
    });
    if (!sub.ok) throw new Error(`SJolt submit HTTP ${sub.status}; response body deliberately omitted`);
    const subJson = await sub.json();
    const taskId = subJson.data?.task_id;
    if (!taskId) throw new Error('No task_id returned; inspect provider history before retrying');
    record.task_id = String(taskId);

    let outUrl = null;
    for (let poll = 0; poll < 90; poll++) {
      await new Promise(res => setTimeout(res, 2000));
      const pr = await fetch(`${API_BASE}/tasks/${encodeURIComponent(taskId)}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(30000),
      });
      if (!pr.ok) continue;
      const pj = await pr.json();
      if (pj.data?.status === 1 && pj.data?.output_urls?.[0]) {
        outUrl = pj.data.output_urls[0];
        break;
      }
      if (pj.data?.status === 2) {
        throw new Error('SJolt generation task reported failure; inspect provider history');
      }
    }
    if (!outUrl) throw new Error('SJolt task poll timed out; inspect task_id in receipt before retrying');

    const dl = await fetch(outUrl, { signal: AbortSignal.timeout(60000) });
    if (!dl.ok) throw new Error(`Image download HTTP ${dl.status}`);
    const rawPng = await sharp(Buffer.from(await dl.arrayBuffer())).png().toBuffer();

    let dims;
    if (cutout) {
      dims = await cutoutOuterBackground(rawPng, output);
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
    console.log(JSON.stringify({ output, receipt, model, cutout, ...dims }));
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
