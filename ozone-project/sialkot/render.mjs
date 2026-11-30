import { fileURLToPath } from 'url';
// Raazdan — Sialkot: the World Cup ball is stitched in Pakistan.
// B4 layered picture animation + B8-style drawn whole poses (stitch1/stitch2, run/kick) + story SFX.
// AI backgrounds and green-screen sprites (Cloudflare FLUX) keyed and animated locally.
import { spawn, execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import { createRequire } from 'module';
import * as K from '../../.claude/skills/desi-stickman-shorts/lib/stickfx.mjs';
const require = createRequire(new URL('../../skills/directing-stickman-videos/package.json', import.meta.url));
const { loadImage } = require('@napi-rs/canvas');
K.setStage(720, 1280, 1.5, 30);
const { W, H, SC, FPS } = K;
const { clamp, lerp, ease, eio, backOut, since, hash, glow, vignette, title, shake, contact } = K;
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/');
const AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(ROOT + '/ozone-project/sialkot');

// ---------- timing ----------
const VOICE = 'narration.wav', LEAD = 0.2;
const VD = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', VOICE]).toString();
const V = t => t + LEAD, DUR = V(VD) + 0.9;
const paras = fs.readFileSync('script.txt', 'utf8').split('#### TRANSCRIPT')[1].split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
const sd = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', VOICE, '-af', 'silencedetect=n=-35dB:d=0.2', '-f', 'null', '-'], { encoding: 'utf8' });
const ends = [...sd.stderr.matchAll(/silence_end: ([\d.]+)/g)].map(m => +m[1]);
const snap = (est, win = 2) => { let best = est, bd = win; for (const e of ends) { const d = Math.abs(e - est); if (d < bd) { bd = d; best = e; } } return best; };
const tot = paras.reduce((a, p) => a + p.length, 0); let acc = 0; const PB = [0];
for (let i = 0; i < paras.length - 1; i++) { acc += paras[i].length; PB.push(snap(acc / tot * VD)); }
PB.push(VD);
const CUTS = [];
for (let i = 0; i < paras.length; i++) { const a = PB[i], b = PB[i + 1]; let m = snap((a + b) / 2, (b - a) * .3); if (m - a < 1.3 || b - m < 1.3) m = (a + b) / 2; CUTS.push(V(a), V(m)); }
CUTS[0] = 0; CUTS.push(DUR - .8, DUR);
console.log('cuts', CUTS.map(x => x.toFixed(1)).join(' '));

// ---------- assets ----------
const BG = {}, SP = {};
for (const f of fs.readdirSync('bg')) BG[f.replace('.jpg', '')] = await loadImage('bg/' + f);
for (const f of fs.readdirSync('spr')) {
  const img = await loadImage('spr/' + f), w = img.width, h = img.height, cv = K.createCanvas(w, h), c = cv.getContext('2d');
  c.drawImage(img, 0, 0); const d = c.getImageData(0, 0, w, h), p = d.data; let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = p[i], g = p[i + 1], b = p[i + 2], m = Math.max(r, b), k = g - m;
    const a = k > 70 ? 0 : k < 25 ? 1 : 1 - (k - 25) / 45;
    if (k > 0) p[i + 1] = m + (g - m) * .15;
    p[i + 3] = Math.round(a * 255);
    if (a > .5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  c.putImageData(d, 0, 0); const tw = x1 - x0 + 1, th = y1 - y0 + 1, out = K.createCanvas(tw, th);
  out.getContext('2d').drawImage(cv, x0, y0, tw, th, 0, 0, tw, th); SP[f.replace('.jpg', '')] = out;
}
function spr(c, n, x, y, hgt, o = {}) {
  const s = SP[n], k = hgt / s.height, w = s.width * k, sq = o.sq || 1, sc = o.s ?? 1;
  if (sc <= 0.001 || (o.a ?? 1) <= 0) return;
  c.save(); c.globalAlpha = o.a ?? 1; c.translate(x, y); c.rotate(o.rot || 0); c.scale((o.flip ? -1 : 1) / Math.sqrt(sq) * sc, sq * sc);
  if (o.shadow !== false) contact(c, 0, -2, w * .4, .3);
  if (o.mid) c.drawImage(s, -w / 2, -hgt / 2, w, hgt); else c.drawImage(s, -w / 2, -hgt, w, hgt);
  c.restore();
}
function bg(c, n, lt, d, z0 = 1.04, z1 = 1.1) { const z = lerp(z0, z1, eio(clamp(lt / d))); c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.drawImage(BG[n], -W / 2, -H / 2, W, H); c.restore(); }
function light(c, x, y, r, rgb, a) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, r, rgb, a); c.restore(); }
function sparks(c, t, n = 36) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const x = hash(i + 1) * W, y = ((hash(i + 2) * H - t * 30 * (.5 + hash(i))) % H + H) % H, a = .5 + .5 * Math.sin(t * 3 + i); c.fillStyle = `rgba(255,210,110,${.6 * a})`; c.beginPath(); c.arc(x, y, 1.5 + hash(i + 4) * 2.5, 0, 7); c.fill(); } c.restore(); }
function confetti(c, t, n = 70) { const C = ['#ffd23f', '#ffffff', '#3bceac', '#ee4266', '#0ead69']; for (let i = 0; i < n; i++) { const x = (hash(i) * W + Math.sin(t * 2 + i) * 30), y = ((t * (220 + hash(i + 1) * 200) + hash(i + 2) * H) % (H + 40)) - 20; c.save(); c.translate(x, y); c.rotate(t * 4 + i); c.fillStyle = C[i % 5]; c.fillRect(-6, -3, 12, 6); c.restore(); } }
function flashes(c, t, y0, y1, n = 25) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const ph = (t * 1.7 + hash(i)) % 1; if (ph < .12) glow(c, hash(i + 3) * W, lerp(y0, y1, hash(i + 5)), 26, '255,255,255', .9 * (1 - ph / .12)); } c.restore(); }
// stitched thread being drawn — B8-style whole-pose alternation for hand work
const stitchPose = t => (Math.floor(t * 2.4) % 2 ? 'k_stitch2' : 'k_stitch1');
const pop = (lt, b, d = .45) => backOut(since(lt, b, d));
function cap(c, lt, a, b, col = '#ffd36b') { title(c, a, W / 2, 190, since(lt, .15, .4), { size: 64, color: col, stroke: '#10230f' }); if (b) title(c, b, W / 2, 274, since(lt, .5, .4), { size: 40, color: '#ffffff', stroke: '#10230f' }); }
function counter(c, v, x, y, sfx = '') { title(c, Math.round(v) + sfx, x, y, 1, { size: 110, color: '#ffffff', stroke: '#10230f' }); }
const GY = 1100;
const bob = (t, f = 9, a = 3) => Math.abs(Math.sin(t * f)) * -a;
// kick: run in (p_wind = running), swap to kick pose, ball flies to camera
function kick(c, t, d, tk) {
  const run = t < tk, x = run ? lerp(-120, W * .38, t / tk) : W * .38;
  spr(c, run ? 'p_wind' : 'p_kick', x, GY + 40 + (run ? bob(t, 14, 12) : 0), 430);
  if (!run) { const p = since(t, tk, .7); if (p < 1) spr(c, 'ball', lerp(W * .55, W * .5, p), lerp(GY - 80, 620, ease(p)), lerp(60, 520, p * p), { mid: true, rot: t * 12, shadow: false, a: 1 - since(t, tk + .55, .15) }); }
}

// ---------- shots (2 per paragraph) + sound cues [file, seconds into shot, volume] ----------
const SH = [
  // P0 hook
  [(c, t, d) => { bg(c, 'stadium', t, d); flashes(c, t, 420, 640); kick(c, t, d, d * .45); const fl = since(t, d * .45 + .6, .05) * (1 - since(t, d * .45 + .65, .3)); c.fillStyle = `rgba(255,255,255,${.7 * fl})`; c.fillRect(0, 0, W, H); cap(c, t, 'WORLD CUP KI GEND...', ''); },
    [['starninjas-crowd/crowd_shouting_0.ogg', 0, .25], ['kenney-impact/impactSoft_heavy_000.ogg', 'k', .9], ['artisticdude-swishes/swish-3.wav', 'k', .7]]],
  [(c, t, d) => { bg(c, 'world', t, d, 1.0, 1.08); const a = t * 1.6; spr(c, 'ball', W / 2 + Math.cos(a) * 230, 640 + Math.sin(a) * 120, 130, { mid: true, rot: t * 3, shadow: false, s: pop(t, .1) }); cap(c, t, 'BANI HAI...', 'PAKISTAN MEIN!'); },
    [['ez-boings/bing_01_0.mp3', .5, .5]]],
  // P1 Sialkot + officer
  [(c, t, d) => { bg(c, 'city', t, d, 1.0, 1.15); spr(c, 'ball', lerp(-60, W * .5, t / d), GY - 20 - Math.abs(Math.sin(t * 5)) * 220, 110, { rot: t * 8 }); cap(c, t, 'SIALKOT', 'PUNJAB, PAKISTAN'); },
    [['bf-cartoon-bounce/BounceYoFrankie.flac', .2, .35]]],
  [(c, t, d) => { bg(c, 'colonial', t, d); const x = lerp(-100, W * .4, ease(t / (d * .6))); spr(c, 'o_happy', x, GY + 30 + bob(t, 8, 8), 460); const sq = since(t, d * .55, .35); spr(c, 'oldball', W * .74, GY + 10, 150 * lerp(1, .45, sq), { sq: lerp(1, .4, sq) }); if (sq > 0 && sq < 1) title(c, 'PSSSH', W * .74, GY - 190, 1 - sq, { size: 40, color: '#ffffff', stroke: '#222' }); cap(c, t, 'ANGREZ AFSAR KA FOOTBALL', 'PHAT GAYA!', '#ff8c5a'); },
    [['joedeshon-slide-whistle', .55, .4]]],
  // P2 repair + amazed
  [(c, t, d) => { bg(c, 'workshop', t, d); light(c, W * .5, 760, 300, '255,220,150', .25); spr(c, stitchPose(t), W * .5, GY + 20, 520); cap(c, t, 'MAQAMI KAARIGAR', 'NE AISA SIYA...'); },
    [['STITCH', 0, .35]]],
  [(c, t, d) => { bg(c, 'colonial', t, d, 1.1, 1.16); sparks(c, t, 30); spr(c, 'o_sad', W * .42, GY + 30, 500, { s: pop(t, .1, .5) }); spr(c, 'k_proud', W * .8, GY + 30, 400, { a: since(t, d * .4, .3) }); cap(c, t, 'AFSAR HAIRAN!', 'AUR YAHAN SE SHURU HUA'); },
    [['kenney-jingles/jingles_HIT00.ogg', .2, .5]]],
  // P3 32 panels, 650 stitches
  [(c, t, d) => { bg(c, 'workshop', t, d); spr(c, 'panels', W * .5, GY - 60, 340, { s: pop(t, .1, .5) }); counter(c, lerp(0, 32, ease(since(t, .4, d * .55))), W / 2, 560); cap(c, t, '32 TUKRE', 'CHAMRE KE'); },
    [['ez-boings/bung_01.mp3', .1, .5], ['kenney-interface/click_002.ogg', .6, .5]]],
  [(c, t, d) => { bg(c, 'workshop', t, d, 1.2, 1.3); spr(c, stitchPose(t * 1.6), W * .5, GY + 200, 900, { shadow: false }); counter(c, lerp(0, 650, since(t, .2, d * .8)), W / 2, 560, '+'); cap(c, t, 'TAQREEBAN 650 TAANKE', 'HAATH SE!'); },
    [['STITCH', 0, .35]]],
  // P4 spreads, exports
  [(c, t, d) => { bg(c, 'city', t, d); const P = [[.22, 900, 260], [.5, 920, 260], [.78, 900, 260], [.35, 1150, 330], [.68, 1150, 330]]; P.forEach(([x, y, h], k) => spr(c, stitchPose(t + k * .2), W * x, y, h, { s: pop(t, .15 + k * .25, .4) })); cap(c, t, 'HUNAR PURE SHEHR MEIN', 'PHAIL GAYA'); },
    [['ez-boings/bing_02.mp3', .15, .3], ['ez-boings/bing_02.mp3', .65, .3], ['ez-boings/bing_02.mp3', 1.15, .3]]],
  [(c, t, d) => { bg(c, 'world', t, d, 1.08, 1.15); for (let k = 0; k < 5; k++) { const p = clamp((t - k * .35) / 1.4), ang = -2.4 + k * 1.1; if (p > 0) spr(c, 'crate', lerp(W * .55, W / 2 + Math.cos(ang) * 330, p), lerp(560, 640 + Math.sin(ang) * 420, p) - Math.sin(p * Math.PI) * 120, lerp(60, 150, p), { mid: true, shadow: false }); } cap(c, t, 'DUNIYA BHAR MEIN', 'HAATH KE SILE FOOTBALL'); },
    [['artisticdude-swishes/swish-1.wav', 0, .5], ['artisticdude-swishes/swish-2.wav', .7, .5], ['artisticdude-swishes/swish-4.wav', 1.4, .5]]],
  // P5 World Cup balls
  [(c, t, d) => { bg(c, 'factory', t, d); for (let k = 0; k < 14; k++) { const tk = .1 + k * .17, p = since(t, tk, .45), x = W * (.15 + (k % 7) * .117), y = lerp(-80, 900 + Math.floor(k / 7) * 110, ease(p)); if (p > 0) spr(c, 'ball', x, y + (p >= 1 ? 0 : 0), 100, { rot: (1 - p) * 6 }); } cap(c, t, '2014 · 2018 · 2022', ''); },
    [['bf-cartoon-bounce/BounceYoFrankie.flac', .3, .3]]],
  [(c, t, d) => { bg(c, 'stadium', t, d, 1.08, 1.14); light(c, W / 2, 720, 380, '255,200,80', .35); sparks(c, t); spr(c, 'trophy', W / 2, 1000, 520, { s: pop(t, .1, .6), shadow: false }); spr(c, 'ball', W / 2, 520, 150, { mid: true, shadow: false, s: pop(t, .6, .4), rot: Math.sin(t * 2) * .2 }); cap(c, t, 'WORLD CUP KI', 'OFFICIAL GEND — SIALKOT SE!'); },
    [['kenney-jingles/jingles_HIT03.ogg', .15, .5]]],
  // P6 goal
  [(c, t, d) => { bg(c, 'stadium', t, d); flashes(c, t, 420, 640, 35); c.save(); shake(c, t, since(t, d * .4 + .5, .05) * 8); kick(c, t, d, d * .4); c.restore(); const g = since(t, d * .4 + .55, .3); if (g > 0) title(c, 'GOAL!', W / 2, 640, backOut(g), { size: 150, color: '#ffd23f', stroke: '#10230f' }); cap(c, t, 'JAB GOAL HOTA HAI...', ''); },
    [['kenney-impact/impactSoft_heavy_001.ogg', 'k', .9], ['starninjas-crowd/crowd_shouting_0.ogg', 'k+.5', .45]]],
  [(c, t, d) => { bg(c, 'stadium', t, d, 1.1, 1.18); flashes(c, t, 380, 700, 40); confetti(c, t); spr(c, 'p_wind', W * .5, GY + 40 + bob(t, 10, 40), 450); cap(c, t, 'LAAKHON LOG', 'KHUSHI SE UCHHALTE HAIN'); },
    [['expl0it3r-applause/applause-clapping-church-crowd-immersive.wav', 0, .3]]],
  // P7 payoff
  [(c, t, d) => { bg(c, 'workshop', t, d, 1.0, 1.06); light(c, W * .5, 700, 340, '255,210,130', .3); spr(c, stitchPose(t * .8), W * .5, GY + 20, 520); cap(c, t, 'US GEND MEIN...', 'KAHIN NA KAHIN'); },
    [['STITCH', 0, .25]]],
  [(c, t, d) => { bg(c, 'workshop', t, d, 1.08, 1.14); sparks(c, t); light(c, W * .5, 560, 300, '255,220,140', .35 + .05 * Math.sin(t * 3)); spr(c, 'k_proud', W * .5, GY + 30, 560, { s: pop(t, .1, .5) }); cap(c, t, 'AIK PAKISTANI KAARIGAR', 'KI MEHNAT HAI'); },
    [['kenney-jingles/jingles_HIT05.ogg', .2, .45]]],
];
const SHOTS = SH.map(s => s[0]);
SHOTS.push((c, t, d) => SH[0][0](c, .4, CUTS[1])); // loop tail = hook frame
const S = SHOTS.map(f => (c, lt, d) => { f(c, lt, d); vignette(c, .35); });
if (S.length !== CUTS.length - 1) throw new Error(`shots ${S.length} vs cuts ${CUTS.length - 1}`);

// ---------- sound cue list ----------
const CUES = [];
if (!process.env.SFX) SH.length = SH.length; const USE_SFX = !!process.env.SFX;
SH.forEach(([, cues], i) => { if (!USE_SFX) return; const t0 = CUTS[i], d = CUTS[i + 1] - t0, tk = i === 12 ? d * .4 + .5 : d * .45 + .5; for (const [f, at, vol] of cues) {
  if (f === 'STITCH') { for (let s = .2; s < d - .2; s += 1 / 1.2) CUES.push([AUD + 'kenney-interface/click_00' + (1 + Math.floor(hash(i * 50 + s * 7) * 4)) + '.ogg', t0 + s, vol]); continue; }
  const off = at === 'k' ? tk : at === 'k+.5' ? tk + .5 : at;
  const path = fs.statSync(AUD + f).isDirectory() ? AUD + f + '/' + fs.readdirSync(AUD + f).find(x => /\.(wav|ogg|mp3|flac)$/.test(x)) : AUD + f;
  CUES.push([path, t0 + off, vol]); } });
console.log('sfx cues', CUES.length);

const XF = .3, cv = K.createCanvas(W * SC, H * SC), ctx = cv.getContext('2d'), tmp = K.createCanvas(W * SC, H * SC), tctx = tmp.getContext('2d');
function draw(c, i, t) { c.save(); c.setTransform(SC, 0, 0, SC, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); S[i](c, Math.max(0, t - CUTS[i]), CUTS[i + 1] - CUTS[i]); c.restore(); }
function frame(t) { let i = 0; for (let k = 0; k < S.length; k++) if (t >= CUTS[k]) i = k; draw(ctx, i, t); if (i > 0 && t - CUTS[i] < XF) { draw(tctx, i - 1, t); ctx.globalAlpha = 1 - (t - CUTS[i]) / XF; ctx.drawImage(tmp, 0, 0); ctx.globalAlpha = 1; } }
if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); CUTS.slice(0, -2).forEach((c0, k) => { const t = lerp(c0, CUTS[k + 1], .75); frame(t); fs.writeFileSync(`prev/${String(k).padStart(2, '0')}.jpg`, cv.toBuffer('image/jpeg', 75)); }); process.exit(0); }
const VID = 'sialkot_video.mp4', OUT = 'sialkot_short.mp4';
if (!process.env.AUDIO_ONLY) {
  const N = Math.ceil(DUR * FPS);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < N; f++) { frame(f / FPS); const b = cv.toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';
const inputs = ['-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music]; let fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.6,afade=t=out:st=${(DUR - 1.2).toFixed(2)}:d=1.2,volume=0.045[m];`;
CUES.forEach(([f, at, vol], k) => { inputs.push('-i', f); const ms = Math.round(at * 1000); fc += `[${k + 3}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:4,afade=t=out:st=3.4:d=0.6,adelay=${ms}|${ms},volume=${vol}[s${k}];`; });
fc += `[v][m]${CUES.map((_, k) => `[s${k}]`).join('')}amix=inputs=${CUES.length + 2}:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},alimiter=limit=0.95[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', ...inputs, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
console.log('done', OUT, DUR.toFixed(1));
