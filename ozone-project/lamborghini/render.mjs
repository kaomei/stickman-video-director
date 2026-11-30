import { fileURLToPath } from 'url';
// Raazdan — Lamborghini: one insult built a supercar. B4-style layered animation:
// AI backgrounds + AI green-screen sprites, keyed and animated locally (drive-ins, pose swaps, pops, smoke, speed lines).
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
process.chdir(ROOT + '/ozone-project/lamborghini');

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
for (let i = 0; i < paras.length; i++) { const a = PB[i], b = PB[i + 1]; let m = snap((a + b) / 2, (b - a) * .3); if (m - a < 1.5 || b - m < 1.5) m = (a + b) / 2; CUTS.push(V(a), V(m)); }
CUTS[0] = 0; CUTS.push(DUR - .8, DUR);
console.log('cuts', CUTS.map(x => x.toFixed(1)).join(' '));

// ---------- assets: backgrounds + keyed sprites ----------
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
  if (sc <= 0.001) return;
  c.save(); c.globalAlpha = o.a ?? 1; c.translate(x, y); c.rotate(o.rot || 0); c.scale((o.flip ? -1 : 1) / Math.sqrt(sq) * sc, sq * sc);
  if (o.shadow !== false) contact(c, 0, -2, w * .4, .3);
  c.drawImage(s, -w / 2, -hgt, w, hgt); c.restore();
}
function bg(c, n, lt, d, z0 = 1.04, z1 = 1.1) { const z = lerp(z0, z1, eio(clamp(lt / d))); c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.drawImage(BG[n], -W / 2, -H / 2, W, H); c.restore(); }
function speed(c, t, y0, y1, n = 26, a = .7) { c.save(); c.strokeStyle = `rgba(255,255,255,${a})`; c.lineCap = 'round'; for (let i = 0; i < n; i++) { const y = lerp(y0, y1, hash(i + 3)), L = 80 + hash(i) * 160, x = W - ((t * 1800 + hash(i + 7) * 1400) % (W + 400)); c.lineWidth = 2 + hash(i + 1) * 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + L, y); c.stroke(); } c.restore(); }
function puff(c, x, y, t, n = 9, col = '120,120,120', grow = 1) { for (let i = 0; i < n; i++) { const ph = (t * .9 + hash(i)) % 1, r = (14 + ph * 50) * grow; c.fillStyle = `rgba(${col},${.5 * (1 - ph)})`; c.beginPath(); c.arc(x - ph * 140 * (0.5 + hash(i + 2)), y - ph * 70 - hash(i + 5) * 20, r, 0, 7); c.fill(); } }
function coins(c, t, n = 30) { for (let i = 0; i < n; i++) { const x = hash(i) * W, y = ((t * (300 + hash(i + 1) * 300) + hash(i + 2) * H) % (H + 100)) - 50, s = Math.abs(Math.sin(t * 6 + i)); c.fillStyle = '#ffcf40'; c.strokeStyle = '#8a5a00'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 14 * s + 2, 14, 0, 0, 7); c.fill(); c.stroke(); } }
function sparks(c, t, n = 36) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const x = hash(i + 1) * W, y = ((hash(i + 2) * H - t * 30 * (.5 + hash(i))) % H + H) % H, a = .5 + .5 * Math.sin(t * 3 + i); c.fillStyle = `rgba(255,210,110,${.6 * a})`; c.beginPath(); c.arc(x, y, 1.5 + hash(i + 4) * 2.5, 0, 7); c.fill(); } c.restore(); }
function light(c, x, y, r, rgb, a) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, r, rgb, a); c.restore(); }
const pop = (lt, b, d = .45) => backOut(since(lt, b, d));
function cap(c, lt, a, b, col = '#ffd36b') { title(c, a, W / 2, 190, since(lt, .15, .4), { size: 64, color: col, stroke: '#1a0f05' }); if (b) title(c, b, W / 2, 274, since(lt, .5, .4), { size: 40, color: '#ffffff', stroke: '#1a0f05' }); }
const GY = 1090;
const bob = (t, f = 9, a = 3) => Math.abs(Math.sin(t * f)) * -a;

// ---------- shots (2 per paragraph) ----------
const SH = [
  // P0 hook
  (c, t, d) => { bg(c, 'sunset', t, d); shake(c, t, 3); const x = lerp(-300, W + 350, ease(t / d * 1.1)); speed(c, t, 820, 1080); spr(c, 'newcar', x, GY - 10 + bob(t, 30, 2), 190); cap(c, t, 'DUNIYA KI TEZ SUPERCAR', 'BANAYI KIS NE?'); },
  (c, t, d) => { bg(c, 'farm', t, d); const x = lerp(-250, W * .5, ease(t / (d * .7))); puff(c, x - 150, GY - 250, t, 6, '90,90,90', .7); spr(c, 'tractor', x, GY + bob(t, 12, 4), 300); cap(c, t, 'EK TRACTOR WALE NE!', t > d * .5 ? 'WAJAH: EK TAANA' : ''); },
  // P1 tractor maker gets rich
  (c, t, d) => { bg(c, 'factory', t, d); const x = lerp(W + 250, W * .68, ease(t / (d * .6))); spr(c, 'tractor', x, GY + 20 + bob(t, 12, 3), 260, { flip: true }); spr(c, 'f_happy', W * .27, GY + 30, 420, { s: pop(t, .2) }); cap(c, t, 'FERRUCCIO LAMBORGHINI', 'ITALY — TRACTOR MAKER'); },
  (c, t, d) => { bg(c, 'factory', t, d, 1.1, 1.14); coins(c, t); spr(c, 'money', W * .64, GY + 10, 330, { s: pop(t, .1, .6) }); spr(c, 'f_happy', W * .27, GY + 30 + bob(t, 6, 14), 420); cap(c, t, 'TRACTOR KHOOB BIKE', 'AUR WOH AMEER HO GAYA'); },
  // P2 buys Ferrari, clutch fails
  (c, t, d) => { bg(c, 'road', t, d); const x = lerp(-300, W * .45, ease(t / (d * .7))); spr(c, 'redcar', x, GY - 20 + bob(t, 20, 1.5), 210); spr(c, 'f_happy', W * .8, GY + 20, 360, { s: pop(t, d * .55) }); cap(c, t, 'NAYI FERRARI!', 'SHAUQ SE KHAREEDI'); },
  (c, t, d) => { bg(c, 'road', t, d); c.save(); shake(c, t, since(t, .3, .1) * 6); spr(c, 'redcar', W * .45, GY - 20, 210, { rot: Math.sin(t * 25) * .01 }); c.restore(); if (t > .3) puff(c, W * .45 - 190, GY - 60, t, 12, '70,70,70', 1.2); const sw = t > d * .35; spr(c, sw ? 'f_angry' : 'f_happy', W * .8, GY + 20, 360, { sq: sw ? lerp(1.15, 1, since(t, d * .35, .25)) : 1 }); cap(c, t, 'CLUTCH KHARAB!', 'BAAR BAAR...', '#ff6b4a'); },
  // P3 Enzo laughs
  (c, t, d) => { bg(c, 'office', t, d); const x = lerp(-150, W * .28, ease(t / (d * .75))); spr(c, 'f_angry', x, GY + 40 + bob(t, 8, 10), 420, { rot: Math.sin(t * 8) * .04 }); spr(c, 'enzo', W * .74, GY + 40, 470, { a: since(t, d * .4, .4) }); cap(c, t, 'SEEDHA ENZO FERRARI', 'KE PAAS SHIKAYAT'); },
  (c, t, d) => { bg(c, 'office', t, d, 1.12, 1.2); spr(c, 'f_angry', W * .24, GY + 40, 400, { s: lerp(1, .94, since(t, .3, .5)) }); spr(c, 'enzo', W * .7, GY + 40, 500, { rot: Math.sin(t * 10) * .05, sq: 1 + Math.sin(t * 20) * .02 }); for (let k = 0; k < 3; k++) { const p = (t * .8 + k / 3) % 1; title(c, 'HA HA', W * .75 + (k - 1) * 70, 640 - p * 220, Math.sin(p * Math.PI), { size: 44, color: '#ffffff', stroke: '#1a0f05' }); } cap(c, t, '"TRACTOR HI CHALAO!"', '', '#ff6b4a'); },
  // P4 opens car, same clutch
  (c, t, d) => { bg(c, 'garage', t, d); spr(c, 'redcar', W * .45, GY - 10, 210); const sw = t > d * .45; spr(c, sw ? 'f_shock' : 'f_angry', W * .8, GY + 30, 380, { sq: sw ? lerp(1.18, 1, since(t, d * .45, .25)) : 1 }); cap(c, t, 'DIL PAR LAGI...', 'FERRARI KHOL DI'); },
  (c, t, d) => { bg(c, 'garage', t, d, 1.15, 1.25); const z = lerp(1, 1.12, ease(t / d)); light(c, W * .66, 760, 200 + 40 * Math.sin(t * 4), '255,230,150', .35); spr(c, 'f_shock', W * .5, GY + 180, 900 * z, { shadow: false }); cap(c, t, 'WOHI TRACTOR WALA', 'CLUTCH!'); },
  // P5 decides
  (c, t, d) => { bg(c, 'night', t, d); light(c, W * .5, 450, 320, '120,180,255', .2 + .05 * Math.sin(t * 3)); spr(c, 'f_think', W * .5, GY + 40, 480, { s: pop(t, .15, .5) }); cap(c, t, 'FAISLA HO GAYA', 'AB MAIN KHUD BANAUNGA'); },
  (c, t, d) => { bg(c, 'night', t, d, 1.1, 1.16); const r = ease(since(t, .2, d * .7)); light(c, W * .62, GY - 140, 260, '255,200,100', .25 * r); spr(c, 'newcar', W * .62, GY - 40, 220, { a: r, s: lerp(.85, 1, r), shadow: r > .5 }); spr(c, 'f_think', W * .14, GY + 60, 300); cap(c, t, 'FERRARI SE BHI', 'BEHTAR!'); },
  // P6 launch + bull
  (c, t, d) => { bg(c, 'stage', t, d); const x = lerp(W + 350, W * .5, ease(t / (d * .6))); light(c, W * .5, GY - 120, 330, '255,240,200', .3); spr(c, 'newcar', x, GY - 30, 240); const fl = since(t, d * .6, .08) * (1 - since(t, d * .68, .3)); c.fillStyle = `rgba(255,255,255,${.6 * fl})`; c.fillRect(0, 0, W, H); cap(c, t, '1963', 'LAMBORGHINI KI SHURUAAT'); },
  (c, t, d) => { bg(c, 'stage', t, d, 1.1, 1.15); sparks(c, t); light(c, W / 2, 720, 360, '255,190,60', .35); c.save(); shake(c, t, since(t, d * .5, .1) * 5); spr(c, 'bull', W / 2 + since(t, d * .5, .3) * 20, 900, 380, { s: pop(t, .1, .6), shadow: false }); c.restore(); cap(c, t, 'NISHAAN: GHUSSE WALA BAIL', 'BURJ: SAUR (TAURUS)'); },
  // P7 moral
  (c, t, d) => { bg(c, 'sunset', t, d); shake(c, t, 2); speed(c, t, 780, 1100, 18, .5); const rx = lerp(W * .3, W * .55, t / d), nx = lerp(-350, W + 300, ease(t / d)); spr(c, 'redcar', rx, GY - 120 + bob(t, 25, 1.5), 170); spr(c, 'newcar', nx, GY + bob(t, 30, 2), 220); cap(c, t, 'EK TAANE NE...', 'DUNIYA KO LAMBORGHINI DE DI'); },
  (c, t, d) => { bg(c, 'sunset', t, d, 1.08, 1.14); sparks(c, t, 20); spr(c, 'newcar', W * .66, GY - 20, 210); spr(c, 'f_think', W * .17, GY + 40, 380, { s: pop(t, .1) }); cap(c, t, 'GHUSSA NAHI...', 'KAAM KAREIN!'); },
];
SH.push((c, t, d) => SH[0](c, .4, CUTS[1])); // loop tail
const S = SH.map(f => (c, lt, d) => { f(c, lt, d); vignette(c, .35); });
if (S.length !== CUTS.length - 1) throw new Error(`shots ${S.length} vs cuts ${CUTS.length - 1}`);

const XF = .3, cv = K.createCanvas(W * SC, H * SC), ctx = cv.getContext('2d'), tmp = K.createCanvas(W * SC, H * SC), tctx = tmp.getContext('2d');
function draw(c, i, t) { c.save(); c.setTransform(SC, 0, 0, SC, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); S[i](c, Math.max(0, t - CUTS[i]), CUTS[i + 1] - CUTS[i]); c.restore(); }
function frame(t) { let i = 0; for (let k = 0; k < S.length; k++) if (t >= CUTS[k]) i = k; draw(ctx, i, t); if (i > 0 && t - CUTS[i] < XF) { draw(tctx, i - 1, t); ctx.globalAlpha = 1 - (t - CUTS[i]) / XF; ctx.drawImage(tmp, 0, 0); ctx.globalAlpha = 1; } }
if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); CUTS.slice(0, -2).forEach((c0, k) => { for (const f of [.3, .85]) { const t = lerp(c0, CUTS[k + 1], f); frame(t); fs.writeFileSync(`prev/${String(k).padStart(2, '0')}_${f}.jpg`, cv.toBuffer('image/jpeg', 75)); } }); process.exit(0); }
const VID = 'lambo_video.mp4', OUT = 'lamborghini_short.mp4';
const N = Math.ceil(DUR * FPS);
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) { frame(f / FPS); const b = cv.toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); }
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';
const fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.6,afade=t=out:st=${(DUR - 1.2).toFixed(2)}:d=1.2,volume=0.045[m];[v][m]amix=inputs=2:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},alimiter=limit=0.95[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
console.log('done', OUT, DUR.toFixed(1));
