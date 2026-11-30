import { fileURLToPath } from 'url';
// Raazdan — Rolex: the company with no owner. AI images + code motion, sparkles, captions.
import { spawn, execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import { createRequire } from 'module';
import * as K from '../../.claude/skills/desi-stickman-shorts/lib/stickfx.mjs';
const require = createRequire(new URL('../../skills/directing-stickman-videos/package.json', import.meta.url));
const { loadImage } = require('@napi-rs/canvas');
K.setStage(720, 1280, 1.5, 30);
const { W, H, SC, FPS } = K;
const { clamp, lerp, eio, since, hash, glow, vignette, title } = K;
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/');
const AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(ROOT + '/ozone-project/rolex');
const VOICE = 'narration.wav', LEAD = 0.2;
const VD = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', VOICE]).toString();
const V = t => t + LEAD, DUR = V(VD) + 0.9;
const tr = fs.readFileSync('script.txt', 'utf8').split('#### TRANSCRIPT')[1];
const paras = tr.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
const sd = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', VOICE, '-af', 'silencedetect=n=-35dB:d=0.2', '-f', 'null', '-'], { encoding: 'utf8' });
const ends = [...sd.stderr.matchAll(/silence_end: ([\d.]+)/g)].map(m => +m[1]);
const tot = paras.reduce((a, p) => a + p.length, 0); let acc = 0; const bounds = [];
for (let i = 0; i < paras.length - 1; i++) { acc += paras[i].length; const est = acc / tot * VD; let best = est, bd = 2.5; for (const e of ends) { const dd = Math.abs(e - est); if (dd < bd) { bd = dd; best = e; } } bounds.push(best); }
const CUTS = [0, ...bounds.map(V), DUR - .8, DUR];
const IMG = []; for (let i = 0; i < 8; i++) IMG.push(await loadImage(`plates/s${i}.jpg`));
console.log('cuts', CUTS.map(x => x.toFixed(1)).join(' '));
function spark(c, t, n = 40) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const x = hash(i + 1) * W, y = ((hash(i + 2) * H - t * 25 * (.5 + hash(i))) % H + H) % H, a = .5 + .5 * Math.sin(t * 3 + i); c.fillStyle = `rgba(255,215,120,${.55 * a})`; c.beginPath(); c.arc(x, y, 1.5 + hash(i + 4) * 2.5, 0, 7); c.fill(); } c.restore(); }
const TXT = { 0: ['MAALIK KAUN?', ''], 1: ['ROLEX', 'GHARI KI QEEMAT = GAARI'], 2: ['HANS WILSDORF', 'YATEEM — SIRF 12 SAAL'], 3: ['1905 — LONDON', 'PHIR SWITZERLAND'], 4: ['KOI BACHCHA NAHI', ''], 5: ['SAARI COMPANY', 'FOUNDATION KE NAAM'], 6: ['0 SHAREHOLDERS', ''], 7: ['AMEER KI GHARI', 'GHAREEB KI FEES'] };
function scene(c, i, lt, d) {
  const img = IMG[i % 8], p = eio(clamp(lt / d));
  const zin = i % 2 === 0, z = zin ? lerp(1.0, 1.1, p) : lerp(1.1, 1.0, p), px = (hash(i) - .5) * 30 * p;
  c.save(); c.translate(W / 2 + px, H / 2); c.scale(z, z); c.drawImage(img, -W / 2, -H / 2, W, H); c.restore();
  if ([0, 1, 5, 7].includes(i)) spark(c, lt);
  if (i === 5) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, W * .62, H * .45, 200 + 60 * p, '255,200,90', .22 + .05 * Math.sin(lt * 3)); c.restore(); }
  if (TXT[i]) { title(c, TXT[i][0], W / 2, 190, since(lt, .25, .45), { size: 70, color: '#ffd36b', stroke: '#2a1a05' }); if (TXT[i][1]) title(c, TXT[i][1], W / 2, 280, since(lt, .7, .45), { size: 42, color: '#ffffff', stroke: '#2a1a05' }); }
  vignette(c, .4);
}
const S = [...Array(8).keys()].map(i => (c, lt, d) => scene(c, i, lt, d));
S.push((c, lt, d) => scene(c, 0, 2.6, CUTS[1]));
const XF = .35, cv = K.createCanvas(W * SC, H * SC), ctx = cv.getContext('2d'), tmp = K.createCanvas(W * SC, H * SC), tctx = tmp.getContext('2d');
function draw(c, i, t) { c.save(); c.setTransform(SC, 0, 0, SC, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); S[i](c, Math.max(0, t - CUTS[i]), CUTS[i + 1] - CUTS[i]); c.restore(); }
function frame(t) { let i = 0; for (let k = 0; k < S.length; k++) if (t >= CUTS[k]) i = k; draw(ctx, i, t); if (i > 0 && t - CUTS[i] < XF) { draw(tctx, i - 1, t); ctx.globalAlpha = 1 - (t - CUTS[i]) / XF; ctx.drawImage(tmp, 0, 0); ctx.globalAlpha = 1; } }
if (process.env.PREVIEW) { const ts = CUTS.slice(0, -2).map((c0, k) => (c0 + CUTS[k + 1]) / 2 + .5); for (const t of ts) { frame(t); fs.writeFileSync(`prev_${t.toFixed(1)}.jpg`, cv.toBuffer('image/jpeg', 80)); } process.exit(0); }
const VID = 'rolex_video.mp4', OUT = 'rolex_short.mp4';
const N = Math.ceil(DUR * FPS);
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) { frame(f / FPS); const b = cv.toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); }
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';
const fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.6,afade=t=out:st=${(DUR - 1.2).toFixed(2)}:d=1.2,volume=0.045[m];[v][m]amix=inputs=2:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},alimiter=limit=0.95[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
console.log('done', OUT, DUR.toFixed(1));
