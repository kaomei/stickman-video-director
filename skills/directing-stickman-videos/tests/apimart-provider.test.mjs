// Offline unit tests for the APIMart adapter, cutout hygiene, and 2-sponsor (APIMart x DeepTime) provider docs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { APIMART_SIGNUP_URL, cutoutOuterBackground, resolveApimartModel } from '../scripts/apimart-image.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SCRIPT = path.join(ROOT, 'scripts/apimart-image.mjs');

test('APIMart adapter exposes canonical signup URL, pricing highlights, and offline --help', () => {
  assert.equal(APIMART_SIGNUP_URL, 'https://go.apimart.ai/tw-stickman-video-director');
  const r = spawnSync(process.execPath, [SCRIPT, '--help'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /https:\/\/go\.apimart\.ai\/tw-stickman-video-director/);
  assert.match(r.stdout, /--allow-network/);
  assert.match(r.stdout, /0\.012/);
  assert.match(r.stdout, /0\.0085/);
});

test('resolveApimartModel maps friendly aliases to exact APIMart model IDs and resolution casing', () => {
  const nb2 = resolveApimartModel('nano-banana-2', '2k');
  assert.equal(nb2.apiModel, 'gemini-3.1-flash-image-preview');
  assert.equal(nb2.apiResolution, '2K');
  assert.equal(nb2.maxRefs, 14);

  const nb21 = resolveApimartModel('nano-banana-2.1', '1K');
  assert.equal(nb21.apiModel, 'gemini-nano-banana-2.1-ext');
  assert.equal(nb21.apiResolution, '1K');

  const gpt2 = resolveApimartModel('gpt-image-2', '2K');
  assert.equal(gpt2.apiModel, 'gpt-image-2');
  assert.equal(gpt2.apiResolution, '2k');
  assert.equal(gpt2.maxRefs, 15);

  assert.throws(() => resolveApimartModel('unknown-model', '1K'), /Supported --model values/);
  assert.throws(() => resolveApimartModel('nano-banana-2', '3K'), /Supported --size values/);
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
  assert.doesNotMatch(rec, /sjolt\.ai/i);
  assert.match(rec, /gemini-omni-1\.2-flash/);
  assert.match(rec, /Seedance/);
  assert.match(rec, /MiniMax H3/);
  assert.match(rec, /B3 · Retro TV.*0` API calls/);
  assert.match(rec, /B7 · Pixel Theater.*0` API calls/);
  assert.match(rec, /B9 · Whiteboard Sketch.*0` API calls/);
  for (const doc of [rec, play]) {
    assert.doesNotMatch(doc, /\/Users\/|\/Volumes\/|sk-[A-Za-z0-9_-]{12,}/);
  }
});

test('all B1-B9 primary style docs wire explicit bundled references or pure-code engines and pass portability audit', () => {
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
    'scripts/b-audio-mixer.mjs',
    'scripts/b-code-motion-kit.mjs',
    'scripts/b3_crt_engine.py',
    'scripts/b6_b8_plate_compositor.py',
    'scripts/b6_b8_youtube_stage_engine.py',
    'scripts/b7_pure_pixel_kit.py',
    'scripts/b8_cinema_presentation_engine.py',
  ];
  for (const scriptRel of crossPlatformScripts) {
    const full = path.join(ROOT, scriptRel);
    assert.ok(fs.existsSync(full), `Missing cross-platform script: ${scriptRel}`);
    const src = fs.readFileSync(full, 'utf8');
    assert.doesNotMatch(src, /\/Users\/|\/Volumes\/|sk-[A-Za-z0-9_-]{12,}/, `${scriptRel} leaked local path or secret`);
  }
});
