// Offline unit tests for the APIMart adapter, cutout hygiene, and 2-sponsor (APIMart x DeepTime) provider docs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { APIMART_SIGNUP_URL, cutoutOuterBackground, lockRegionOntoBefore, resolveApimartModel } from '../scripts/apimart-image.mjs';
import { OPENSPEAKER_SIGNUP_URL, OPENSPEAKER_MCP_HTTP_URL, normalizeOpenSpeakerVoiceId } from '../scripts/openspeaker-tts.mjs';
import { auditBStyleBreathingPace } from '../scripts/b-style-quality.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SCRIPT = path.join(ROOT, 'scripts/apimart-image.mjs');
const TTS_SCRIPT = path.join(ROOT, 'scripts/openspeaker-tts.mjs');

test('APIMart adapter exposes canonical signup URL, pricing highlights, and offline --help', () => {
  assert.equal(APIMART_SIGNUP_URL, 'https://go.apimart.ai/tw-stickman-video-director');
  const r = spawnSync(process.execPath, [SCRIPT, '--help'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /https:\/\/go\.apimart\.ai\/tw-stickman-video-director/);
  assert.match(r.stdout, /--allow-network/);
  assert.match(r.stdout, /nano-banana-3 \(gemini-nano-banana-3\).*recommended alternative/);
  assert.match(r.stdout, /No automatic failover/);
  assert.match(r.stdout, /gpt-image-2\.6-sunburst \(default/);
  assert.match(r.stdout, /Token billing/);
});

test('resolveApimartModel maps friendly aliases to exact APIMart model IDs and resolution casing', () => {
  const nb2 = resolveApimartModel('nano-banana-2', '2k');
  assert.equal(nb2.apiModel, 'gemini-3.1-flash-image-preview');
  assert.equal(nb2.apiResolution, '2K');
  assert.equal(nb2.maxRefs, 14);

  const nb21 = resolveApimartModel('nano-banana-2.1', '1K');
  assert.equal(nb21.apiModel, 'gemini-nano-banana-2.1-ext');
  assert.equal(nb21.apiResolution, '1K');

  const nb3 = resolveApimartModel('nano-banana-3', '1k');
  assert.equal(nb3.apiModel, 'gemini-nano-banana-3');
  assert.equal(nb3.apiResolution, '1K');
  assert.equal(nb3.maxRefs, 14);

  const defaultModel = resolveApimartModel();
  assert.equal(defaultModel.apiModel, 'gpt-image-2.6-sunburst');
  assert.equal(defaultModel.requestedModel, defaultModel.apiModel);
  assert.equal(defaultModel.quality, 'medium');
  assert.equal(defaultModel.maxRefs, 16);
  assert.deepEqual(resolveApimartModel('gpt-image-2.6-sunburst'), defaultModel);
  assert.equal(resolveApimartModel('gpt-image-2.6-sunburst', '4K').apiResolution, '4k');
  assert.equal(resolveApimartModel('gpt-image-2-ext').apiModel, 'gpt-image-2');
  assert.equal(resolveApimartModel('gpt-image-2-official').apiModel, 'gpt-image-2-official');
  assert.equal(defaultModel.apiResolution, '1k');

  const gpt2 = resolveApimartModel('gpt-image-2', '2K');
  assert.equal(gpt2.apiModel, 'gpt-image-2');
  assert.equal(gpt2.apiResolution, '2k');
  assert.equal(gpt2.maxRefs, 15);

  assert.throws(() => resolveApimartModel('unknown-model', '1K'), /Supported --model values/);
  assert.throws(() => resolveApimartModel('nano-banana-2', '3K'), /Supported --size values/);
});

test('APIMart sends Sunburst medium once, honors explicit overrides and records the actual request offline', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'apimart-offline-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const stub = path.join(dir, 'capture.mjs');
  const trace = path.join(dir, 'trace.jsonl');
  const ref = path.join(dir, 'ref.png');
  fs.writeFileSync(ref, createCanvas(2, 2).toBuffer('image/png'));
  fs.writeFileSync(stub, `
    import fs from 'node:fs';
    globalThis.fetch = async (url, options) => {
      const {model, quality, resolution, size, n, image_urls} = JSON.parse(options.body);
      fs.appendFileSync(process.env.TRACE, JSON.stringify({
        url, method: options.method, model, quality, resolution, size, n, refs: image_urls.length
      }) + '\\n');
      throw Error('offline stop');
    };
  `);
  const invoke = (output, args, count) => spawnSync(process.execPath, [
    '--import', stub, SCRIPT, '--allow-network', '--prompt', 'Test scene',
    '--aspect', '16:9', '--size', '2K', '--output', output, ...args,
    ...Array(count).fill(['--reference', ref]).flat(),
  ], { encoding:'utf8', env:{PATH:process.env.PATH, TRACE:trace, APIMART_API_KEY:'fixture-only'} });
  const rows = () => fs.existsSync(trace) ? fs.readFileSync(trace, 'utf8').trim().split('\n').map(line => JSON.parse(line)) : [];
  const result = path.join(dir, 'test.png');
  assert.match(invoke(result, [], 17).stderr, /at most 16/);
  assert.match(invoke(result, ['--model','unknown'], 1).stderr, /Supported --model/);
  assert.match(invoke(result, ['--model'], 1).stderr, /Missing value/);
  assert.equal(rows().length, 0);
  assert.ok(!fs.existsSync(result + '.request.json'));
  for (const [label, flags, model, quality, refs] of [
    ['implicit', [], 'gpt-image-2.6-sunburst', 'medium', 16],
    ['explicit', ['--model','gpt-image-2.6-sunburst'], 'gpt-image-2.6-sunburst', 'medium', 1],
    ['legacy', ['--model','gpt-image-2'], 'gpt-image-2', undefined, 1],
    ['nano3', ['--model','nano-banana-3'], 'gemini-nano-banana-3', undefined, 1],
    ['nano', ['--model','nano-banana-2'], 'gemini-3.1-flash-image-preview', undefined, 1],
  ]) {
    const output = path.join(dir, label + '.png');
    const before = rows().length;
    const run = invoke(output, flags, refs);
    assert.match(run.stderr, /offline stop/);
    const expected = {url:'https://api.apimart.ai/v1/images/generations',method:'POST',model,
      resolution:label.startsWith('nano') ? '2K' : '2k',size:'16:9',n:1,refs};
    if (quality) expected.quality = quality;
    assert.deepEqual(rows().slice(before), [expected]);
    const receipt = JSON.parse(fs.readFileSync(output + '.request.json'));
    assert.equal(receipt.status, 'failed_or_unknown');
    assert.equal(receipt.api_model, model);
    assert.equal(receipt.quality, quality);
    assert.equal(receipt.model, flags[1] ?? model);
    assert.ok(!JSON.stringify(receipt).includes('fixture-only'));
  }
});

test('APIMart adapter blocks network calls unless --allow-network is passed', () => {
  const r = spawnSync(process.execPath, [SCRIPT, '--prompt', 'test', '--output', 'out.png'], {
    encoding: 'utf8',
    env: { ...process.env, APIMART_API_KEY: 'fixture-unused' },
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Network disabled; require explicit --allow-network/);
});

test('APIMart adapter requires APIMART_API_KEY in environment without printing secrets', () => {
  const env = { ...process.env };
  delete env.APIMART_API_KEY;
  const r = spawnSync(process.execPath, [SCRIPT, '--prompt', 'test', '--output', 'out.png', '--allow-network'], {
    encoding: 'utf8',
    env,
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Set APIMART_API_KEY in the environment/);
});

test('APIMart adapter refuses to overwrite existing output or prior request receipt', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'apimart-receipt-guard-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const out = path.join(dir, 'cel.png');
  fs.writeFileSync(`${out}.request.json`, '{"status":"submitted_or_unknown"}');

  const r = spawnSync(process.execPath, [SCRIPT, '--prompt', 'test', '--output', out, '--allow-network'], {
    encoding: 'utf8',
    env: { ...process.env, APIMART_API_KEY: 'fixture-unused' },
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Output or prior request receipt exists/);
});

test('cutoutOuterBackground strips warm-cream outer ground while preserving pure-white stickman head', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'apimart-cutout-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const c = createCanvas(120, 120);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#F5F2EB';
  ctx.fillRect(0, 0, 120, 120);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#181210';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(60, 60, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const outPath = path.join(dir, 'cutout.png');
  const dims = await cutoutOuterBackground(c.toBuffer('image/png'), outPath);
  assert.ok(dims.w >= 56 && dims.w <= 74);

  const outImg = await loadImage(fs.readFileSync(outPath));
  const check = createCanvas(outImg.width, outImg.height);
  const cctx = check.getContext('2d');
  cctx.drawImage(outImg, 0, 0);
  const cornerAlpha = cctx.getImageData(0, 0, 1, 1).data[3];
  const centerPixel = cctx.getImageData(Math.floor(outImg.width / 2), Math.floor(outImg.height / 2), 1, 1).data;
  assert.equal(cornerAlpha, 0, 'Outer cream background must become transparent');
  assert.equal(centerPixel[3], 255, 'Enclosed white stickman head must remain opaque');
  assert.ok(centerPixel[0] > 245 && centerPixel[1] > 245 && centerPixel[2] > 245);
});

test('2-sponsor mode-routed guide cleanly covers APIMart (B-image + A-Omni) and DeepTime (A-Chinese models) with zero leaks', () => {
  const rec = fs.readFileSync(path.join(ROOT, 'references/recommended-api-providers.md'), 'utf8');
  const play = fs.readFileSync(path.join(ROOT, 'references/cross-platform-code-animation.md'), 'utf8');
  assert.match(rec, /explicit user choice → selected style contract → available configured route/);
  assert.match(rec, /https:\/\/go\.apimart\.ai\/tw-stickman-video-director/);
  assert.match(rec, /https:\/\/deeptimetoken\.com\/\?r=qXc3&utm_source=github&utm_medium=referral&utm_campaign=stickman_video_director_202612/);
  assert.match(rec, /https:\/\/openspeaker\.ai\/\?r=403259&s=stickman/);
  assert.match(rec, /scripts\/openspeaker-tts\.mjs/);
  assert.match(rec, /1,000,000 credits/);
  assert.doesNotMatch(rec, /sjolt\.ai/i);
  assert.match(rec, /gemini-omni-1\.2-flash/);
  assert.match(rec, /Seedance 2\.0 Mini/);
  assert.match(rec, /~\$0\.029\/s/);
  assert.match(rec, /~\$0\.06\/s/);
  assert.match(rec, /720p/);
  assert.doesNotMatch(rec, /MiniMax H3|480p|\b15s\b/);
  assert.match(rec, /B3 · Retro TV.*0` API calls/);
  assert.match(rec, /B7 · Pixel Theater.*0` API calls/);
  assert.match(rec, /B9 · Whiteboard Sketch.*0` API calls/);
  assert.match(rec, /B10 · Slice of Life.*0` API calls/);
  const defaults = rec.split('\n').filter(line => line.startsWith('| **B') && line.includes('--model '));
  assert.deepEqual(defaults.map(line => line.split(' ·')[0].slice(4)), ['B1','B2','B4','B5','B6','B8']);
  for (const line of defaults) assert.ok(line.includes('`--model ' + resolveApimartModel().apiModel + '`'), line);
  assert.match(rec, /prioritize `gpt-image-2\.6-sunburst`/i);
  assert.match(rec, /nano-banana-2/);
  assert.match(rec, /sd-2\.0-mini/);
  assert.match(rec, /kimi-k3\.1-pro/);
  assert.match(rec, /stream: true/);
  assert.match(rec, /Do NOT mention DeepTime at all/);
  const gettingStarted = fs.readFileSync(path.join(ROOT, 'references/getting-started.md'), 'utf8');
  assert.match(gettingStarted, /omit `DeepTime` unless the user explicitly asks/);
  for (const doc of [rec, play]) {
    assert.doesNotMatch(doc, /\/Users\/|\/Volumes\/|sk-[A-Za-z0-9_-]{12,}/);
  }
});

test('all B1-B9 primary style docs wire explicit bundled references or pure-code engines and pass portability audit', async () => {
  const imageBackedChecks = [
    ['references/b1-minimal-handdrawn.md', '--reference assets/b1/character-acting-reference.png', 'assets/b1/character-acting-reference.png'],
    ['references/b2-colorful-handdrawn.md', '--reference assets/b2/approved-style-board.jpg', 'assets/b2/approved-style-board.jpg'],
    ['references/b4-survival-storytelling.md', '--reference assets/b4/reference-01-motor-room.png', 'assets/b4/reference-01-motor-room.png'],
    ['references/b5-character-explainer.md', '--reference assets/b5/reference/0000.png', 'assets/b5/reference/0000.png'],
    ['references/b6-dynamic-meme.md', '--reference assets/b6/reference/approved-character-v21b.png', 'assets/b6/reference/approved-character-v21b.png'],
    ['references/b8-greek-mythology.md', '--reference assets/b8/olympian-pantheon-v1/', 'assets/b8/olympian-pantheon-v1/olympian-pantheon-board.jpg'],
  ];
  for (const [docRel, expectedFlag, assetRel] of imageBackedChecks) {
    const content = fs.readFileSync(path.join(ROOT, docRel), 'utf8');
    assert.ok(content.includes(expectedFlag), `${docRel} must explicitly instruct ${expectedFlag}`);
    assert.ok(fs.existsSync(path.join(ROOT, assetRel)), `Missing bundled reference asset: ${assetRel}`);
    assert.doesNotMatch(content, /\/Users\/|\/Volumes\/|sk-[A-Za-z0-9_-]{12,}/);
  }

  const codeStyleChecks = [
    ['references/b3-television.md', 'scripts/b3_crt_engine.py', 'assets/b3/public-showcases/b3-tv-night-signal.mp4'],
    ['references/b7-pixel-theater.md', 'scripts/b7_pure_pixel_kit.py', 'assets/b7/professions-approved.png'],
    ['references/b9-live-sketch.md', 'scripts/b9_check_stroke_schedule.py', 'assets/b9/reference-index.json'],
  ];
  for (const [docRel, scriptRel, assetRel] of codeStyleChecks) {
    const content = fs.readFileSync(path.join(ROOT, docRel), 'utf8');
    assert.ok(content.includes(scriptRel), `${docRel} must reference ${scriptRel}`);
    assert.ok(fs.existsSync(path.join(ROOT, scriptRel)), `Missing script: ${scriptRel}`);
    assert.ok(fs.existsSync(path.join(ROOT, assetRel)), `Missing asset: ${assetRel}`);
    assert.doesNotMatch(content, /\/Users\/|\/Volumes\/|sk-[A-Za-z0-9_-]{12,}/);
  }

  const crossPlatformScripts = [
    'scripts/apimart-image.mjs',
    'scripts/openspeaker-tts.mjs',
    'scripts/b-audio-mixer.mjs',
    'scripts/b-code-motion-kit.mjs',
    'scripts/b1-ui-kit.mjs',
    'scripts/b4-lock-region.mjs',
    'scripts/b5-caption-rig-kit.mjs',
    'scripts/edge-tts-narrate.mjs',
    'scripts/b3_crt_engine.py',
    'scripts/b6_b8_plate_compositor.py',
    'scripts/b6_b8_youtube_stage_engine.py',
    'scripts/b7_pure_pixel_kit.py',
    'scripts/b8_cinema_presentation_engine.py',
    'scripts/b9_sketch_kit.py',
  ];
  for (const scriptRel of crossPlatformScripts) {
    const full = path.join(ROOT, scriptRel);
    assert.ok(fs.existsSync(full), `Missing cross-platform script: ${scriptRel}`);
    const src = fs.readFileSync(full, 'utf8');
    assert.doesNotMatch(src, /\/Users\/|\/Volumes\/|sk-[A-Za-z0-9_-]{12,}/, `${scriptRel} leaked local path or secret`);
  }
  for (const fontFile of ['ComicNeue-Regular.ttf', 'ComicNeue-Bold.ttf', 'OFL-ComicNeue.txt', 'Poppins-Bold.ttf', 'Poppins-SemiBold.ttf', 'Poppins-ExtraBold.ttf', 'AmaticSC-Regular.ttf', 'AmaticSC-Bold.ttf']) {
    assert.ok(fs.existsSync(path.join(ROOT, 'assets/fonts', fontFile)), `Missing bundled font asset: ${fontFile}`);
  }
  assert.match(fs.readFileSync(path.join(ROOT, 'scripts/b-audio-mixer.mjs'), 'utf8'), /pcm_s16le/);
  assert.equal(auditBStyleBreathingPace({ style: 'B1', shots: [{ id: 's1', start: 0, end: 2.5, layers: [{ type: 'text', from: 0.9 }] }] }, [{ word: 'go', start: 0.9, end: 1.1 }]).ok, true);
  assert.equal(auditBStyleBreathingPace({ style: 'B1', shots: [{ id: 's1', start: 0, end: 2.5, layers: [{ id: 'a', type: 'image', from: 0.4 }, { id: 'b', type: 'image', from: 0.6 }, { id: 'c', type: 'image', from: 0.8 }, { id: 'd', type: 'image', from: 1.0 }] }] }).ok, false);
  assert.equal(auditBStyleBreathingPace({ style: 'B1', shots: [{ id: 's1', start: 0, end: 2.5, layers: [{ id: 'hero', type: 'image', motion: { role: 'actor' }, path: 'hero.png', keys: [{ t: 0, x: 700 }, { t: 1.2, x: 720 }] }] }] }).ok, false);
  const { wordAt, relWordAt } = await import('../scripts/b-code-motion-kit.mjs');
  const sampleWords = [{ word: 'One', start: 0.25 }, { word: 'tab', start: 0.82 }, { word: 'pings.', start: 2.45 }];
  assert.equal(wordAt(sampleWords, 'tab'), 0.82);
  assert.equal(relWordAt(sampleWords, 0.20, 'pings'), 2.25);
  const b5Kit = await import('../scripts/b5-caption-rig-kit.mjs');
  for (const fn of ['drawB5CartoonGlove', 'drawB5NormalStickman', 'solveB5LimbIK', 'B5_NORMAL_ACTOR', 'drawB5PresenterRig']) {
    assert.ok(b5Kit[fn], `Missing B5 arm-geometry export: ${fn}`);
  }
  const b6b8Doc = fs.readFileSync(path.join(ROOT, 'references/b6-b8-cross-platform-production.md'), 'utf8');
  assert.ok(b6b8Doc.includes('`' + resolveApimartModel().apiModel + '`'));
});

test('lockRegionOntoBefore isolates B4 state changes cleanly to the declared region with zero outside drift', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4-lock-region-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const makeImg = (bg, box) => {
    const c = createCanvas(128, 72), ctx = c.getContext('2d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 128, 72);
    ctx.fillStyle = box; ctx.fillRect(72, 22, 28, 28);
    return c.toBuffer('image/png');
  };
  const beforePath = path.join(dir, 'before.png');
  const afterPath = path.join(dir, 'after.png');
  const lockedPath = path.join(dir, 'locked.png');
  fs.writeFileSync(beforePath, makeImg('#101216', '#20242A'));
  fs.writeFileSync(afterPath, makeImg('#14171D', '#E0483E'));
  await lockRegionOntoBefore(beforePath, afterPath, lockedPath, { region: { x: 640, y: 160, w: 400, h: 400 }, feather: 4 });
  const beforeImg = await loadImage(fs.readFileSync(beforePath));
  const lockedImg = await loadImage(fs.readFileSync(lockedPath));
  const readCorner = img => {
    const c = createCanvas(img.width, img.height), ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return [...ctx.getImageData(10, 10, 1, 1).data, ...ctx.getImageData(86, 36, 1, 1).data];
  };
  const bPix = readCorner(beforeImg), lPix = readCorner(lockedImg);
  assert.deepEqual(bPix.slice(0, 4), lPix.slice(0, 4), 'Outside-region pixel must remain bit-identical to before image');
  assert.ok(lPix[4] > 180 && lPix[5] < 100, 'Inside-region center pixel must adopt new state color');
});

test('OpenSpeaker exclusive TTS adapter validates prefixed voice IDs, --allow-network, env key, and receipt guard', t => {
  assert.equal(OPENSPEAKER_SIGNUP_URL, 'https://openspeaker.ai/?r=403259&s=stickman');
  assert.equal(OPENSPEAKER_MCP_HTTP_URL, 'https://mcp.openspeaker.ai/mcp');
  assert.equal(normalizeOpenSpeakerVoiceId('elevenlabs_nPczCjzI2devNBz1zQrb'), 'elevenlabs_nPczCjzI2devNBz1zQrb');
  assert.equal(normalizeOpenSpeakerVoiceId('nPczCjzI2devNBz1zQrb', 'elevenlabs'), 'elevenlabs_nPczCjzI2devNBz1zQrb');
  assert.throws(() => normalizeOpenSpeakerVoiceId('nPczCjzI2devNBz1zQrb'), /must include a provider prefix/);

  const helpRes = spawnSync(process.execPath, [TTS_SCRIPT, '--help'], { encoding: 'utf8' });
  assert.equal(helpRes.status, 0, helpRes.stderr);
  assert.match(helpRes.stdout, /https:\/\/openspeaker\.ai\/\?r=403259&s=stickman/);
  assert.match(helpRes.stdout, /--allow-network/);
  assert.match(helpRes.stdout, /1,000,000 credits/);

  const noNet = spawnSync(process.execPath, [TTS_SCRIPT, '--voice-id', 'elevenlabs_abc', '--text', 'hi', '--output', 'vo.mp3'], {
    encoding: 'utf8',
    env: { ...process.env, OPENSPEAKER_API_KEY: 'fixture-unused' },
  });
  assert.notEqual(noNet.status, 0);
  assert.match(noNet.stderr, /Network disabled; require explicit --allow-network/);

  const envNoKey = { ...process.env };
  delete envNoKey.OPENSPEAKER_API_KEY;
  const noKey = spawnSync(process.execPath, [TTS_SCRIPT, '--voice-id', 'elevenlabs_abc', '--text', 'hi', '--output', 'vo.mp3', '--allow-network'], {
    encoding: 'utf8',
    env: envNoKey,
  });
  assert.notEqual(noKey.status, 0);
  assert.match(noKey.stderr, /Set OPENSPEAKER_API_KEY in the environment/);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openspeaker-receipt-guard-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const out = path.join(dir, 'vo.mp3');
  fs.writeFileSync(`${out}.request.json`, '{"status":"polling"}');
  const dup = spawnSync(process.execPath, [TTS_SCRIPT, '--voice-id', 'elevenlabs_abc', '--text', 'hi', '--output', out, '--allow-network'], {
    encoding: 'utf8',
    env: { ...process.env, OPENSPEAKER_API_KEY: 'fixture-unused' },
  });
  assert.notEqual(dup.status, 0);
  assert.match(dup.stderr, /Output or prior request receipt exists/);
});
