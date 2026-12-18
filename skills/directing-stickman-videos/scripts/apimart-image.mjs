#!/usr/bin/env node
// Optional one-shot APIMart async image adapter + edge-floodfill cutout; no network calls during install/tests.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {cutoutOuterBackground,savePreparation} from './b-cutout.mjs';
export {cutoutOuterBackground};
import sharp from 'sharp';

export const APIMART_SIGNUP_URL = 'https://go.apimart.ai/tw-stickman-video-director';
const API_BASE = 'https://api.apimart.ai/v1';

const DEFAULT_IMAGE_MODEL = 'gpt-image-2.6-sunburst';
const MODEL_ALIASES = {
  [DEFAULT_IMAGE_MODEL]: { apiModel: DEFAULT_IMAGE_MODEL, lowercaseRes: true, maxRefs: 16, quality: 'medium' },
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

export function validateLock(region,plane,feather) {
  const {x,y,w,h}=region||{};
  const {width,height}=plane||{};
  if(![x,y,w,h,width,height,feather].every(Number.isFinite)||width<=0||height<=0||w<=0||h<=0||
      x<0||y<0||x+w>width||y+h>height||feather<0)
    throw Error('Invalid lock: use a positive region inside its plane and a nonnegative feather');
}

export function parseLock(value,plane='1280x720',feather='18') {
  const values=value.split(',');
  if(values.length!==4||values.some(v=>!v.trim())||!/^\d+x\d+$/.test(plane)||!String(feather).trim())
    throw Error('Expected --region x,y,w,h and --plane WIDTHxHEIGHT');
  const [x,y,w,h]=values.map(Number),[width,height]=plane.split('x').map(Number);
  const result={region:{x,y,w,h},plane:{width,height},feather:Number(feather)};
  validateLock(result.region,result.plane,result.feather);
  return result;
}

export async function lockRegionOntoBefore(beforePath, afterInput, outPath, {
  region,
  plane = { width: 1280, height: 720 },
  feather = 18,
  overwrite = false, evidence = false,
} = {}) {
  validateLock(region,plane,feather);
  if([beforePath,afterInput].some(p=>typeof p==='string'&&path.resolve(p)===path.resolve(outPath)))
    throw Error('Keep before and after files separate from the locked output');
  const beforeBuf=fs.readFileSync(beforePath);
  const afterBuf=Buffer.isBuffer(afterInput)?afterInput:fs.readFileSync(afterInput);
  // Decode raster bytes with libvips. No SVG sniffing or canvas alpha round trip.
  const rgba=input=>sharp(input).toColourspace('srgb').ensureAlpha();
  const {data:out,info:{width:w,height:h}}=await rgba(beforeBuf).raw().toBuffer({resolveWithObject:true});
  const src=await rgba(afterBuf).resize(w,h,{fit:'fill'}).raw().toBuffer();
  const sx = w / plane.width, sy = h / plane.height;
  const rx0 = Math.max(0, Math.floor(region.x * sx));
  const ry0 = Math.max(0, Math.floor(region.y * sy));
  const rx1 = Math.min(w, Math.ceil((region.x + region.w) * sx));
  const ry1 = Math.min(h, Math.ceil((region.y + region.h) * sy));
  const fPx = Math.max(0, feather);

  const outside=Buffer.from(out);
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
  const png=await sharp(out,{raw:{width:w,height:h,channels:4}}).png().toBuffer();
  const pixels=await rgba(png).raw().toBuffer();
  let changed=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    if(pixels.readUInt32LE(i)===outside.readUInt32LE(i))continue;
    if(x<rx0||x>=rx1||y<ry0||y>=ry1)throw Error('B4 lock changed pixels outside the requested region');
    changed++;
  }
  if(!changed)throw Error('B4 lock has no visible pixel change in region. Inspect the source and coordinates.');
  const result={w,h,regionPx:{x:rx0,y:ry0,w:rx1-rx0,h:ry1-ry0},changedInside:changed,changedOutside:0};
  fs.mkdirSync(path.dirname(path.resolve(outPath)),{recursive:true});
  if(evidence&&fs.existsSync(outPath+'.prep.json'))throw Error('Use a fresh output for this lock');
  fs.writeFileSync(outPath,png,overwrite?{}:{flag:'wx'});
  if(evidence)savePreparation(outPath,afterBuf,png,{...result,style:'B4',asset:'scene',operation:'lock',region,plane,feather,
    before_sha256:crypto.createHash('sha256').update(beforeBuf).digest('hex'),issues:[],visual_acceptance:'pending'});
  return result;
}

export function resolveApimartModel(modelFlag = DEFAULT_IMAGE_MODEL, sizeFlag = '1K') {
  if (!Object.hasOwn(MODEL_ALIASES, modelFlag)) {
    throw new Error(`Supported --model values: ${Object.keys(MODEL_ALIASES).join(', ')}`);
  }
  const entry = MODEL_ALIASES[modelFlag];
  const normalizedUpper = String(sizeFlag || '1K').toUpperCase();
  if (!['1K', '2K', '4K'].includes(normalizedUpper)) {
    throw new Error('Supported --size values: 1K, 2K, 4K');
  }
  return {
    requestedModel: modelFlag,
    apiModel: entry.apiModel,
    apiResolution: entry.lowercaseRes ? normalizedUpper.toLowerCase() : normalizedUpper,
    maxRefs: entry.maxRefs,
    ...(entry.quality ? { quality: entry.quality } : {}),
  };
}

function printHelp() {
  console.log([
    `APIMart One-Shot Async Image & Cutout Adapter (${APIMART_SIGNUP_URL})`,
    'Usage:',
    '  node scripts/apimart-image.mjs --prompt "..." --output out.png --allow-network \\',
    '    [--prompt-file prompt.txt] [--reference ref.png ...] \\',
    '    [--model MODEL] [--aspect 16:9|9:16|1:1] [--size 1K|2K|4K] [--cutout] [--clean-holes] \\',
    '    [--lock-before before.png --lock-region x,y,w,h]',
    '',
    'APIMart still images:',
    `  - ${DEFAULT_IMAGE_MODEL} (default, GPT Image 2.6 Sunburst, quality ${MODEL_ALIASES[DEFAULT_IMAGE_MODEL].quality}, up to ${MODEL_ALIASES[DEFAULT_IMAGE_MODEL].maxRefs} references)`,
    '    Token billing includes the prompt, reference images and generated image. Confirm the estimate before submission.',
    '  - gpt-image-2, gpt-image-2-ext, gpt-image-2-official: explicit choices for GPT Image 2',
    '  - nano-banana-3 (gemini-nano-banana-3): recommended alternative, explicit choice only. No automatic failover.',
    '  - nano-banana-2 and nano-banana-2.1: legacy explicit choices. Verify current pricing before use.',
    '  - --cutout --b-style B1|B6 --asset character: protect faces and check inner spaces. Use prop for B1 objects.',
    '  - --clean-holes is conservative. It never deletes all white pixels. Inspect the composited result.',
    '  - Keep the .source file and .prep.json. Review-only files are not production assets.',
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

  const requestedModel = getVal('--model');
  if (args.includes('--model') && !requestedModel) throw new Error('Missing value for --model');
  const resolvedModel = resolveApimartModel(requestedModel ?? undefined, getVal('--size') || '1K');
  const quality = resolvedModel.quality ? { quality: resolvedModel.quality } : {};
  const aspect = getVal('--aspect') || '1:1';
  if (!/^(?:auto|\d+:\d+)$/.test(aspect)) {
    throw new Error('Invalid --aspect ratio (e.g. 16:9, 9:16, 1:1, or auto)');
  }
  const cutout = args.includes('--cutout');
  const cleanHoles = args.includes('--clean-holes');
  const lockBefore = getVal('--lock-before');
  const lockRegionStr = getVal('--lock-region');
  let lockSpec = null;
  if (cleanHoles&&!cutout)throw Error('--clean-holes requires --cutout');
  if (args.includes('--lock-before') || args.includes('--lock-region')) {
    if(cutout)throw Error('Choose cutout or lock, not both');
    if (!lockBefore || !lockRegionStr) throw new Error('--lock-before and --lock-region x,y,w,h must be passed together');
    for(const flag of ['--lock-plane','--lock-feather'])
      if(args.includes(flag)&&!getVal(flag))throw Error('Missing value for '+flag);
    lockSpec={beforePath:path.resolve(lockBefore),...parseLock(lockRegionStr,getVal('--lock-plane')??undefined,getVal('--lock-feather')??undefined)};
    await sharp(fs.readFileSync(lockSpec.beforePath)).metadata();
  }
  if(!lockSpec&&(args.includes('--lock-plane')||args.includes('--lock-feather')))throw Error('Incomplete lock request');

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

  if(cutout&&direction&&!(direction.asset==='character'||direction.style==='B1'&&direction.asset==='prop'))
    throw Error('Use cutout for an isolated character or B1 prop only');
  if(lockSpec&&direction&&(direction.style!=='B4'||direction.asset!=='scene'))throw Error('Lock requires a B4 scene');
  if(lockSpec&&direction?.style==='B4'){
    const baseHash=crypto.createHash('sha256').update(fs.readFileSync(lockSpec.beforePath)).digest('hex');
    if(!direction.reference_sha256.includes(baseHash))
      throw Error('Include the B4 before frame explicitly as an authorized --reference for this local edit');
  }
  const output = path.resolve(outArg);
  const receipt = `${output}.request.json`;
  if (fs.existsSync(output) || fs.existsSync(receipt) || ((cutout||lockSpec)&&
      ['.prep.json','.review.png','.review.png.prep.json','.source.png','.source.jpg','.source.webp'].some(s=>fs.existsSync(output+s)))) {
    throw new Error('Output or prior request receipt exists; inspect it before any retry');
  }

  fs.mkdirSync(path.dirname(output), { recursive: true });
  const record = {
    provider: 'apimart',
    model: resolvedModel.requestedModel,
    api_model: resolvedModel.apiModel,
    ...quality,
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
      ...quality,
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
    const original=Buffer.from(await dl.arrayBuffer());
    const meta=await sharp(original).metadata();
    if(cutout||lockSpec){
      const suffix={png:'png',jpeg:'jpg',webp:'webp'}[meta.format];
      if(!suffix)throw Error('Expected a PNG, JPEG or WebP for local preparation');
      record.source=output+'.source.'+suffix;
      fs.writeFileSync(record.source,original,{flag:'wx'});
      record.source_sha256=crypto.createHash('sha256').update(original).digest('hex');
    }

    let dims;
    if (cutout) {
      dims=await cutoutOuterBackground(original,output,{cleanHoles,style:direction?.style,asset:direction?.asset,evidence:true});
      record.preparation=dims;
      if(dims.issues.length){
        record.status='needs_review';
        console.error('Inspect the saved candidate. Do not retry or animate it.',JSON.stringify(dims));
        process.exitCode=2;
        return;
      }
    } else if (lockSpec) {
      dims=await lockRegionOntoBefore(lockSpec.beforePath,original,output,{...lockSpec,overwrite:false,evidence:true});
      record.preparation=dims;
    } else {
      fs.writeFileSync(output,await sharp(original).png().toBuffer(),{flag:'wx'});
      dims={w:meta.width,h:meta.height};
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
    record.status = record.source_sha256?'local_preparation_failed':'failed_or_unknown';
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
