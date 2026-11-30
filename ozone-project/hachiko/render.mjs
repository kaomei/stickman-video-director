import { fileURLToPath } from 'url';
// Raazdan — Hachiko: the dog who waited 9 years. Improved layered animation:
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
process.chdir(ROOT + '/ozone-project/hachiko');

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
const FACE = { prof_walk: 'R', prof_walk2: 'R', prof_pet: 'R', dog_sit: 'L', dog_sit2: 'R', dog_walk: 'L', dog_walk2: 'R', dog_jump: 'L', dog_lie: 'L', statue: 'L', woman: 'L', puppy: 'L' };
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

// ---------- shots (2 per paragraph) ----------
const SH = [
  // P0 hook — waiting in the snow
  (c, t, d) => { bg(c, 'snow', t, d, 1.12, 1.04); weather(c, 'snow', t, false); spr(c, 'dog_sit', W * .5, GY, 430, { face: 'L', alive: true, t, sway: 4 }); weather(c, 'snow', t, true); cap(c, t, '9 SAAL KA INTEZAAR', ''); },
  (c, t, d) => { bg(c, 'evening', t, d); light(c, W * .3, 600, 260, '255,190,110', .2); spr(c, 'dog_sit2', W * .55, GY, 420, { face: 'L', alive: true, t, sway: 5 }); cap(c, t, 'EK HI STATION PAR', 'KISI KA...'); },
  // P1 Japan 1924, puppy
  (c, t, d) => { bg(c, 'home', t, d); weather(c, 'petals', t, false); spr(c, 'prof_pet', W * .32, GY, 460, { face: 'R', alive: true, t, sway: 3 }); spr(c, 'puppy', W * .74, GY, 200, { s: pop(t, d * .35, .5), alive: true, t, ph: 2, sway: 5 }); weather(c, 'petals', t, true, .6); cap(c, t, 'JAPAN, 1924', 'EK PROFESSOR'); },
  (c, t, d) => { bg(c, 'home', t, d, 1.15, 1.22, -30); weather(c, 'petals', t, false); spr(c, 'puppy', W * .5, GY + 40, 520, { alive: true, t, sway: 9, rot: Math.sin(t * 2.2) * .03 }); weather(c, 'petals', t, true, .6); cap(c, t, 'NAAM RAKHA:', 'HACHIKO ❤'.replace(' ❤', '')); },
  // P2 every morning / every evening
  (c, t, d) => { bg(c, 'morning', t, d, 1.04, 1.1, -40); const x = lerp(-60, W * .6, t / d); spr(c, walk('prof_walk', 'prof_walk2', t), x, GY + stepBob(t), 470, { face: 'R' }); spr(c, walk('dog_walk', 'dog_walk2', t, 6), x - 170, GY + 20 + stepBob(t, 6, 6), 230, { face: 'R' }); cap(c, t, 'HAR SUBAH', 'STATION TAK SAATH'); },
  (c, t, d) => { bg(c, 'evening', t, d); const arr = d * .45, out = t > arr; spr(c, walk('prof_walk', 'prof_walk2', t), lerp(W * .2, W * .42, clamp((t - .2) / arr)), GY - 30 + (t < arr ? stepBob(t) : 0), 420, { face: 'R', a: since(t, .1, .4) });
    spr(c, out ? 'dog_jump' : 'dog_sit2', W * .72, GY + (out ? -Math.abs(Math.sin((t - arr) * 6)) * 50 : 0), out ? 300 : 340, { face: 'L', alive: !out, t }); cap(c, t, 'HAR SHAAM', 'WAHEEN INTEZAAR'); },
  // P3 professor never returns
  (c, t, d) => { bg(c, 'morning', t, d); const p = clamp(t / d); spr(c, walk('prof_walk', 'prof_walk2', t), lerp(W * .45, W * .52, p), lerp(GY - 20, 760, p) + stepBob(t, 4.5, 4), lerp(380, 150, p), { face: 'R', a: 1 - since(t, d * .55, d * .4), shadow: false }); spr(c, 'dog_sit2', W * .3, GY + 20, 340, { face: 'R', alive: true, t }); cap(c, t, 'PHIR EK DIN...', ''); },
  (c, t, d) => { bg(c, 'rain', t, d, 1.1, 1.16); tint(c, '20,25,45', .25 + .2 * since(t, 0, d)); weather(c, 'rain', t, false); spr(c, 'dog_sit2', W * .5, GY, 300, { face: 'R', alive: true, t, sway: 3 }); weather(c, 'rain', t, true); cap(c, t, 'WOH KABHI', 'WAPAS NAHI AAYE', '#b9c7e6'); },
  // P4 next evening, still waits
  (c, t, d) => { bg(c, 'evening', t, d, 1.02, 1.08, 30); const arr = d * .6, sat = t > arr; spr(c, sat ? 'dog_sit2' : walk('dog_walk', 'dog_walk2', t, 6), sat ? W * .55 : lerp(-100, W * .55, t / arr), GY + (sat ? 0 : 10 + stepBob(t, 6, 6)), sat ? 380 : 260, { face: sat ? 'L' : 'R', alive: sat, t }); cap(c, t, 'AGLI SHAAM...', 'PHIR STATION'); },
  (c, t, d) => { bg(c, 'evening', t, d, 1.1, 1.18); tint(c, '15,20,50', .45 * since(t, 0, d)); light(c, W * .3, 640, 200, '255,190,110', .25 * since(t, d * .3, d * .4)); spr(c, 'dog_sit', W * .5, GY, 400, { face: 'L', alive: true, t, sway: 4 }); cap(c, t, 'AUR INTEZAAR', 'KARTA RAHA...'); },
  // P5 seasons, 9 years
  (c, t, d) => { const sea = ['autumn', 'rain', 'snow'], k = Math.min(2, Math.floor(t / d * 3)), kn = sea[k]; bg(c, kn, t, d); const wk = kn === 'autumn' ? 'leaves' : kn; weather(c, wk, t, false); spr(c, 'dog_sit', W * .5, GY, 380, { face: 'L', alive: true, t }); weather(c, wk, t, true); const lb = ['GARMI', 'BAARISH', 'BARF'][k]; title(c, lb, W / 2, 190, 1, { size: 70, color: '#ffe2a8', stroke: '#1d1420' }); },
  (c, t, d) => { bg(c, 'snow', t, d, 1.08, 1.14); weather(c, 'snow', t, false, 1.4); spr(c, 'dog_lie', W * .5, GY, 260, { face: 'L', alive: true, t, sway: 2 }); weather(c, 'snow', t, true, 1.4); title(c, String(Math.round(lerp(1925, 1934, ease(since(t, .2, d * .75))))), W / 2, 420, 1, { size: 120, color: '#ffffff', stroke: '#1d1420' }); cap(c, t, 'PURE 9 SAAL', ''); },
  // P6 people care, statue in his lifetime
  (c, t, d) => { bg(c, 'evening', t, d); light(c, W * .5, 900, 260, '255,200,120', .2); spr(c, 'woman', lerp(W * .9, W * .72, ease(since(t, .2, d * .5))), GY, 330, { face: 'L', alive: true, t, ph: 1 }); spr(c, 'dog_sit2', W * .33, GY, 360, { face: 'R', alive: true, t }); cap(c, t, 'LOG PEHCHAANNE LAGE', 'KHANA DENE LAGE'); },
  (c, t, d) => { bg(c, 'morning', t, d, 1.08, 1.14); light(c, W * .38, 800, 320, '255,215,150', .35 * since(t, .1, .6)); spr(c, 'statue', W * .38, GY, 520, { s: pop(t, .15, .7) }); spr(c, 'dog_lie', W * .78, GY + 10, 200, { face: 'L', alive: true, t, sway: 2 }); cap(c, t, 'ZINDAGI MEIN HI', 'USKA MUJASSAMA BANA'); },
  // P7 today
  (c, t, d) => { bg(c, 'plaza', t, d); weather(c, 'petals', t, false); light(c, W / 2, 900, 300, '255,215,160', .3); spr(c, 'statue', W / 2, GY, 560); weather(c, 'petals', t, true, .5); cap(c, t, 'AAJ BHI', 'WAHEEN KHARA HAI'); },
  (c, t, d) => { bg(c, 'plaza', t, d, 1.14, 1.22); weather(c, 'petals', t, false); spr(c, 'statue', W / 2, GY + 40, 620); const g = since(t, .3, d * .5); spr(c, 'prof_pet', W * .22, GY + 20, 420, { face: 'R', a: .45 * g, alive: true, t, shadow: false }); spr(c, 'dog_jump', W * .78, GY - 20 - Math.abs(Math.sin(t * 3)) * 30, 260, { face: 'L', a: .5 * g, shadow: false }); weather(c, 'petals', t, true, .5); cap(c, t, 'WAFA SEEKHNI HO...', 'TO HACHIKO SE'); },
];
SH.push((c, t, d) => SH[0](c, .5, CUTS[1])); // loop tail = hook frame
const S = SH.map(f => (c, lt, d) => { f(c, lt, d); vignette(c, .4); });
if (S.length !== CUTS.length - 1) throw new Error(`shots ${S.length} vs cuts ${CUTS.length - 1}`);

const XF = .35, cv = K.createCanvas(W * SC, H * SC), ctx = cv.getContext('2d'), tmp = K.createCanvas(W * SC, H * SC), tctx = tmp.getContext('2d');
function draw(c, i, t) { c.save(); c.setTransform(SC, 0, 0, SC, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); S[i](c, Math.max(0, t - CUTS[i]), CUTS[i + 1] - CUTS[i]); c.restore(); }
function frame(t) { let i = 0; for (let k = 0; k < S.length; k++) if (t >= CUTS[k]) i = k; draw(ctx, i, t); if (i > 0 && t - CUTS[i] < XF) { draw(tctx, i - 1, t); ctx.globalAlpha = 1 - (t - CUTS[i]) / XF; ctx.drawImage(tmp, 0, 0); ctx.globalAlpha = 1; } }
if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); CUTS.slice(0, -2).forEach((c0, k) => { const t = lerp(c0, CUTS[k + 1], .7); frame(t); fs.writeFileSync(`prev/${String(k).padStart(2, '0')}.jpg`, cv.toBuffer('image/jpeg', 75)); }); process.exit(0); }
const VID = 'hachiko_video.mp4', OUT = 'hachiko_short.mp4';
const N = Math.ceil(DUR * FPS);
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) { frame(f / FPS); const b = cv.toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); }
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';
const fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.6,afade=t=out:st=${(DUR - 1.2).toFixed(2)}:d=1.2,volume=0.045[m];[v][m]amix=inputs=2:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},alimiter=limit=0.95[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
console.log('done', OUT, DUR.toFixed(1));
