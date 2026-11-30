import { fileURLToPath } from 'url';
// Raazdan — Tsutomu Yamaguchi: survived two atomic bombs. Every pose generated from one master via worker v2 references.
// 60 fps, AI walk-cycle frames (A/B poses), "alive" strip-warp breathing/sway, front+back weather layers, light changes.
// AI backgrounds + green-screen sprites (Cloudflare FLUX), keyed and animated locally. Voice + music only (no SFX).
import { spawn, execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import { createRequire } from 'module';
import * as K from '../../.claude/skills/desi-stickman-shorts/lib/stickfx.mjs';
const require = createRequire(new URL('../../skills/directing-stickman-videos/package.json', import.meta.url));
const { loadImage } = require('@napi-rs/canvas');
K.setStage(720, 1280, 1.5, 60);
const { W, H, SC, FPS } = K;
const { clamp, lerp, ease, eio, backOut, since, hash, glow, vignette, title, contact } = K;
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/');
const AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(ROOT + '/ozone-project/yamaguchi');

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
// native facing of each drawing, so every shot can ask for 'L' or 'R'
const FACE = { y_walk1: 'R', y_walk2: 'R', y_look: 'R', y_shield: 'R', y_talk: 'L', boss: 'L' };
// spr: bottom-centre anchor. o.alive = breathing + top sway via horizontal strip warp (more life per frame).
function spr(c, n, x, y, hgt, o = {}) {
  const s = SP[n], k = hgt / s.height, w = s.width * k, sc = o.s ?? 1, a = o.a ?? 1;
  if (sc <= .001 || a <= 0) return;
  const flip = o.face && FACE[n] && o.face !== FACE[n];
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(o.rot || 0); c.scale((flip ? -1 : 1) * sc, sc);
  if (o.shadow !== false) contact(c, 0, -2, w * .42, .32);
  if (o.alive) {
    const t = o.t || 0, br = 1 + .018 * Math.sin(t * 2.4 + (o.ph || 0)), sw = (o.sway ?? 6), N = 28;
    for (let i = 0; i < N; i++) {
      const v0 = i / N, sy = s.height * v0, sh = s.height / N + 1, up = 1 - v0; // up: 1 at top, 0 at feet
      const dx = sw * Math.pow(up, 1.6) * Math.sin(t * 1.7 + (o.ph || 0)), dh = hgt * br;
      c.drawImage(s, 0, sy, s.width, sh, -w / 2 + dx, -dh + dh * v0, w, dh / N + 1);
    }
  } else c.drawImage(s, -w / 2, -hgt, w, hgt);
  c.restore();
}
// walk cycle: alternate A/B drawings with a matching step bob
const walk = (a, b, t, hz = 4.5) => (Math.floor(t * hz) % 2 ? b : a);
const stepBob = (t, hz = 4.5, amp = 7) => -Math.abs(Math.sin(t * hz * Math.PI)) * amp;
function bg(c, n, lt, d, z0 = 1.04, z1 = 1.1, px = 0) { const z = lerp(z0, z1, eio(clamp(lt / d))); c.save(); c.translate(W / 2 + px * eio(clamp(lt / d)), H / 2); c.scale(z, z); c.drawImage(BG[n], -W / 2, -H / 2, W, H); c.restore(); }
function light(c, x, y, r, rgb, a) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, r, rgb, a); c.restore(); }
function tint(c, rgb, a) { if (a <= 0) return; c.fillStyle = `rgba(${rgb},${a})`; c.fillRect(0, 0, W, H); }
// weather in two depth layers: back (small, slow) and front (big, fast, slightly blurred feel)
function weather(c, kind, t, front, amt = 1) {
  const n = Math.round((front ? 26 : 70) * amt), sz = front ? 2.2 : 1, sp = front ? 1.6 : 1;
  for (let i = 0; i < n; i++) {
    const s = i + (front ? 500 : 0), hx = hash(s), hy = hash(s + 1), hr = hash(s + 2);
    if (kind === 'rain') { const x = (hx * W + t * 120 * sp) % W, y = (hy * H + t * 1300 * sp) % H; c.strokeStyle = `rgba(200,215,235,${front ? .55 : .35})`; c.lineWidth = sz; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 6 * sz, y + 28 * sz); c.stroke(); }
    else if (kind === 'snow') { const x = (hx * W + Math.sin(t * .9 + s) * 30 + t * 15) % W, y = (hy * H + t * 80 * sp * (.6 + hr)) % H; c.fillStyle = `rgba(255,255,255,${front ? .9 : .7})`; c.beginPath(); c.arc(x, y, (1.4 + hr * 2) * sz, 0, 7); c.fill(); }
    else { // leaves / petals
      const x = ((hx * W + t * 60 * sp + Math.sin(t * 1.3 + s) * 40) % (W + 40)) - 20, y = (hy * H + t * 110 * sp * (.6 + hr)) % H;
      c.save(); c.translate(x, y); c.rotate(t * 2 + s); c.scale(1, Math.sin(t * 3 + s)); c.fillStyle = kind === 'petals' ? (front ? 'rgba(255,190,210,.95)' : 'rgba(255,205,220,.75)') : ['#d9541e', '#e8892c', '#b8401a'][s % 3];
      c.beginPath(); c.ellipse(0, 0, 7 * sz, 4 * sz, 0, 0, 7); c.fill(); c.restore();
    }
  }
}
const pop = (lt, b, d = .45) => backOut(since(lt, b, d));
function cap(c, lt, a, b, col = '#ffe2a8') { title(c, a, W / 2, 190, since(lt, .15, .5), { size: 62, color: col, stroke: '#1d1420' }); if (b) title(c, b, W / 2, 272, since(lt, .55, .5), { size: 40, color: '#ffffff', stroke: '#1d1420' }); }
const GY = 1130;
function shake(c, t, a) { if (a > .05) c.translate(Math.sin(t * 91) * a, Math.cos(t * 77) * a); }
function big(c, t, s, at = .3) { const p = since(t, at, .45); if (p > 0) title(c, s, W / 2, 300, backOut(p), { size: 96, color: '#ffffff', stroke: '#1d1420' }); }

// ---------- shots (2 per paragraph) ----------
function smoke(c, t, n = 16) { for (let i = 0; i < n; i++) { const ph = (t * .12 + hash(i)) % 1, x = hash(i + 1) * W + Math.sin(t * .5 + i) * 30, y = H * .75 - ph * H * .7, r = 60 + ph * 140; c.fillStyle = `rgba(60,50,50,${.28 * Math.sin(ph * Math.PI)})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }
function embers(c, t, n = 40) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const x = (hash(i) * W + Math.sin(t + i) * 20) % W, y = H - ((t * (40 + hash(i + 1) * 60) + hash(i + 2) * H) % H); c.fillStyle = `rgba(255,140,60,${.5 + .5 * Math.sin(t * 4 + i)})`; c.beginPath(); c.arc(x, y, 1.5 + hash(i + 3) * 2, 0, 7); c.fill(); } c.restore(); }
function flash(c, k) { if (k > 0) { tint(c, '255,252,240', Math.min(1, k)); } }
const walkY = t => walk('y_walk1', 'y_walk2', t, 4);
const SH = [
  // P0 hook
  (c, t, d) => { bg(c, 'ruins', t, d, 1.04, 1.12); smoke(c, t); embers(c, t); spr(c, 'y_hurt', W * .5, GY, 520, { alive: true, t, sway: 4 }); cap(c, t, '2 ATOM BOMB', 'SIRF 3 DIN MEIN'); },
  (c, t, d) => { bg(c, 'office', t, d, 1.1, 1.16); flash(c, .8 * Math.max(0, Math.sin(t * 2.5)) * (1 - since(t, d * .6, .5))); spr(c, 'y_hurt', W * .5, GY, 520, { alive: true, t }); cap(c, t, 'PHIR BHI ZINDA!', ''); },
  // P1 who
  (c, t, d) => { bg(c, 'street', t, d); spr(c, 'y_master', W * .5, GY, 540, { alive: true, t, s: pop(t, .15, .5) }); cap(c, t, 'TSUTOMU YAMAGUCHI', 'ENGINEER — JAPAN'); },
  (c, t, d) => { bg(c, 'street', t, d, 1.04, 1.1, -40); const x = lerp(-80, W * .55, t / d); spr(c, walkY(t), x, GY + stepBob(t, 4, 8), 500, { face: 'R' }); cap(c, t, 'HIROSHIMA', 'GARMIYAN, 1945'); },
  // P2 6 August, the flash
  (c, t, d) => { bg(c, 'street', t, d, 1.06, 1.12); const st = d * .55, mv = t < st; spr(c, mv ? walkY(t) : 'y_look', mv ? lerp(W * .1, W * .5, t / st) : W * .5, GY + (mv ? stepBob(t, 4, 8) : 0), 500, { face: 'R', alive: !mv, t }); light(c, W * .8, 150, 200 + 300 * since(t, st, d - st), '255,250,220', .5 * since(t, st, d - st)); cap(c, t, '6 AUGUST', 'SUBAH, DAFTAR KA RAASTA'); },
  (c, t, d) => { c.save(); shake(c, t, 10 * since(t, .2, .3)); bg(c, 'street', t, d, 1.12, 1.2); spr(c, 'y_shield', W * .5, GY, 500, { face: 'R' }); c.restore(); flash(c, since(t, 0, .35) * (1 - .6 * since(t, d * .6, d * .4))); },
  // P3 3 km, injuries
  (c, t, d) => { bg(c, 'ruins', t, d, 1.0, 1.08); smoke(c, t); embers(c, t); spr(c, 'y_hurt', W * .5, GY, 480, { alive: true, t }); cap(c, t, '~3 KM DOOR', 'DHAMAKE SE'); },
  (c, t, d) => { bg(c, 'ruins', t, d, 1.15, 1.25); smoke(c, t, 20); spr(c, 'y_hurt', W * .5, GY + 220, 900, { alive: true, t, sway: 3, shadow: false }); cap(c, t, 'KAANON KE PARDE PHATE', 'JISM JHULAS GAYA'); },
  // P4 train home
  (c, t, d) => { bg(c, 'train', t, d, 1.02, 1.08, Math.sin(t * 9) * 3); spr(c, 'y_hurt', W * .5, GY + 20, 480, { alive: true, t, rot: Math.sin(t * 9) * .01 }); cap(c, t, 'AGLE DIN', 'TRAIN SE GHAR KI TARAF'); },
  (c, t, d) => { bg(c, 'train', t, d, 1.12, 1.18, Math.sin(t * 9) * 3); spr(c, 'y_hurt', W * .5, GY + 20, 520, { alive: true, t }); big(c, t, 'NAGASAKI', d * .35); },
  // P5 9 August, telling the boss
  (c, t, d) => { bg(c, 'office', t, d); spr(c, 'boss', W * .27, GY + 10, 330, { face: 'R', alive: true, t, ph: 2 }); spr(c, 'y_talk', W * .7, GY + 20, 470, { face: 'L', alive: true, t, sway: 6 }); cap(c, t, '9 AUGUST', 'PATTIYON MEIN, PHIR DAFTAR'); },
  (c, t, d) => { bg(c, 'office', t, d, 1.12, 1.18); spr(c, 'boss', W * .25, GY + 20, 350, { face: 'R', alive: true, t, ph: 2 }); spr(c, 'y_talk', W * .7, GY + 30, 500, { face: 'L', alive: true, t, sway: 8, rot: Math.sin(t * 3) * .02 }); cap(c, t, '"EK BOMB...', 'POORA SHEHR MITA SAKTA HAI"'); },
  // P6 the second flash
  (c, t, d) => { c.save(); const k = since(t, d * .45, d * .4); shake(c, t, 10 * since(t, d * .8, .2)); bg(c, 'office', t, d, 1.06, 1.1); light(c, W * .25, H * .2, 150 + 500 * k, '255,250,220', .7 * k); spr(c, 'boss', W * .27, GY + 10, 330, { face: 'R' }); spr(c, k > .5 ? 'y_shield' : 'y_talk', W * .7, GY + 20, 470, { face: 'L' }); c.restore(); flash(c, since(t, d * .8, .2)); cap(c, t, 'KHIRKI KE BAAHAR...', ''); },
  (c, t, d) => { bg(c, 'ruins', t, d, 1.12, 1.04); smoke(c, t, 22); embers(c, t); flash(c, 1 - since(t, 0, 1.2)); big(c, t, 'DOOSRA BOMB', 1.0); },
  // P7 survived, 93 years
  (c, t, d) => { bg(c, 'park', t, d); weather(c, 'petals', t, false); spr(c, 'y_old', W * .5, GY, 520, { alive: true, t, s: pop(t, .2, .5) }); weather(c, 'petals', t, true, .6); cap(c, t, 'IS BAAR BHI BACH GAYE', '93 SAAL JIYE'); },
  (c, t, d) => { bg(c, 'park', t, d, 1.1, 1.18); weather(c, 'petals', t, false); spr(c, 'y_old', W * .5, GY + 60, 640, { alive: true, t, sway: 3 }); weather(c, 'petals', t, true, .6); cap(c, t, 'AMAN KA PAIGHAM', 'ATOMI HATHIYAARON KE KHILAAF'); },
];
SH.push((c, t, d) => SH[0](c, .5, CUTS[1])); // loop tail = hook frame
const S = SH.map(f => (c, lt, d) => { f(c, lt, d); vignette(c, .4); });
if (S.length !== CUTS.length - 1) throw new Error(`shots ${S.length} vs cuts ${CUTS.length - 1}`);

const XF = .35, cv = K.createCanvas(W * SC, H * SC), ctx = cv.getContext('2d'), tmp = K.createCanvas(W * SC, H * SC), tctx = tmp.getContext('2d');
function draw(c, i, t) { c.save(); c.setTransform(SC, 0, 0, SC, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); S[i](c, Math.max(0, t - CUTS[i]), CUTS[i + 1] - CUTS[i]); c.restore(); }
function frame(t) { let i = 0; for (let k = 0; k < S.length; k++) if (t >= CUTS[k]) i = k; draw(ctx, i, t); if (i > 0 && t - CUTS[i] < XF) { draw(tctx, i - 1, t); ctx.globalAlpha = 1 - (t - CUTS[i]) / XF; ctx.drawImage(tmp, 0, 0); ctx.globalAlpha = 1; } }
if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); CUTS.slice(0, -2).forEach((c0, k) => { const t = lerp(c0, CUTS[k + 1], .7); frame(t); fs.writeFileSync(`prev/${String(k).padStart(2, '0')}.jpg`, cv.toBuffer('image/jpeg', 75)); }); process.exit(0); }
const VID = 'yama_video.mp4', OUT = 'yamaguchi_short.mp4';
const N = Math.ceil(DUR * FPS);
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) { frame(f / FPS); const b = cv.toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); }
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';
const fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.6,afade=t=out:st=${(DUR - 1.2).toFixed(2)}:d=1.2,volume=0.045[m];[v][m]amix=inputs=2:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},alimiter=limit=0.95[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
console.log('done', OUT, DUR.toFixed(1));
