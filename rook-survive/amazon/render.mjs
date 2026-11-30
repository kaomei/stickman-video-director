import { fileURLToPath } from 'url';
// Rook Survive — "Lost in the Amazon" (16:9 long, ~8:02). v3: locked Charon voice, master-referenced Rook, 8-frame walk
// (shared scale + head anchor + stride speed), one shared camera per shot, B8 shot grammar. Voice + music only.
import { spawn, execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import { createRequire } from 'module';
import * as K from '../../.claude/skills/desi-stickman-shorts/lib/stickfx.mjs';
const require = createRequire(new URL('../../skills/directing-stickman-videos/package.json', import.meta.url));
const { loadImage } = require('@napi-rs/canvas');
K.setStage(1280, 720, 1.5, 30);
const { W, H, SC, FPS } = K;
const { clamp, lerp, ease, eio, backOut, since, hash, glow, vignette, title, contact } = K;
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/');
const AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(ROOT + '/rook-survive/amazon');

// ---------- timeline: 6 voice parts joined with gaps; paragraph cuts snapped to real pauses ----------
const PARTS = [1, 2, 3, 4, 5, 6].map(i => `v${i}.wav`), GAP = 0.8, LEAD = 0.5;
const dur = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();
const PD = PARTS.map(dur), PS = []; { let t = LEAD; for (const d of PD) { PS.push(t); t += d + GAP; } }
const DUR = PS[5] + PD[5] + 2.0;
const partTexts = fs.readFileSync('transcript.txt', 'utf8').split(/\n---\n/).map(p => p.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean));
const PARA = []; // [start, end] per paragraph (global)
partTexts.forEach((paras, pi) => {
  const sd = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', PARTS[pi], '-af', 'silencedetect=n=-35dB:d=0.25', '-f', 'null', '-'], { encoding: 'utf8' });
  const ends = [...sd.stderr.matchAll(/silence_end: ([\d.]+)/g)].map(m => +m[1]);
  const snap = (e, win) => { let b = e, bd = win; for (const x of ends) { const d = Math.abs(x - e); if (d < bd) { bd = d; b = x; } } return b; };
  const tot = paras.reduce((a, p) => a + p.length, 0); let acc = 0; const b = [0];
  for (let i = 0; i < paras.length - 1; i++) { acc += paras[i].length; b.push(snap(acc / tot * PD[pi], 2.5)); }
  b.push(PD[pi]);
  for (let i = 0; i < paras.length; i++) PARA.push([PS[pi] + b[i] - (i === 0 ? (pi === 0 ? LEAD : GAP / 2) : 0), PS[pi] + b[i + 1] + (i === paras.length - 1 ? GAP / 2 : 0)]);
  PARA.__ends = (PARA.__ends || []).concat(ends.map(e => e + PS[pi]));
});
PARA[0][0] = 0; PARA[PARA.length - 1][1] = DUR;
console.log('paragraphs', PARA.length);
if (process.env.CHAPTERS) { console.log(PARA.map((p, i) => (i + 1) + ' ' + Math.floor(p[0] / 60) + ':' + String(Math.floor(p[0] % 60)).padStart(2, '0')).join(' | ')); process.exit(0); }
if (process.env.CHAPTERS) { console.log(PARA.map((p, i) => (i + 1) + ' ' + Math.floor(p[0] / 60) + ':' + String(Math.floor(p[0] % 60)).padStart(2, '0')).join(' | ')); process.exit(0); }

// ---------- assets ----------
const BG = {}, SP = {};
for (const f of fs.readdirSync('bg')) BG[f.replace('.jpg', '')] = await loadImage('bg/' + f);
for (const f of fs.readdirSync('spr')) {
  const name = f.replace('.jpg', ''), mag = /^r(_|w)/.test(name);
  const img = await loadImage('spr/' + f), w = img.width, h = img.height, cv = K.createCanvas(w, h), c = cv.getContext('2d');
  c.drawImage(img, 0, 0); const d = c.getImageData(0, 0, w, h), p = d.data; let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = p[i], g = p[i + 1], b = p[i + 2];
    const k = mag ? Math.min(r, b) - g : g - Math.max(r, b);
    const a = k > 70 ? 0 : k < 25 ? 1 : 1 - (k - 25) / 45;
    if (k > 0) { if (mag) { const m = g + (Math.min(r, b) - g) * .15; p[i] = Math.min(r, m + 40); p[i + 2] = Math.min(b, m + 40); } else p[i + 1] = Math.max(r, b) + (g - Math.max(r, b)) * .15; }
    p[i + 3] = Math.round(a * 255);
    if (a > .5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  c.putImageData(d, 0, 0); const tw = x1 - x0 + 1, th = y1 - y0 + 1, out = K.createCanvas(tw, th);
  out.getContext('2d').drawImage(cv, x0, y0, tw, th, 0, 0, tw, th); SP[name] = out;
}
const FACE = { r_photo: 'R', r_drink: 'R', r_machete: 'R', alvarez: 'R', helicopter: 'R', canoe: 'L' };
// head anchor per sprite (centre of opaque pixels in top 15%) for walk frames
const META = {}; for (const [n, s0] of Object.entries(SP)) { const tw = s0.width, th = s0.height, od = s0.getContext('2d').getImageData(0, 0, tw, Math.max(1, Math.round(th * .15))).data; let sx = 0, q = 0; for (let i = 3; i < od.length; i += 4) if (od[i] > 128) { sx += ((i - 3) / 4) % tw; q++; } META[n] = { hx: q ? sx / q : tw / 2, w: tw, h: th }; }
const WALK = (process.env.WALK || 'rw0,rw1,rw3,rw2,rw4,rw5,rw6,rw7').split(',');
const WALK_H = Math.max(...WALK.map(n => META[n].h)), CYCLE = 1.1;
function walker(c, x, y, hgt, t, face = 'R', speedMul = 1) { const fi = Math.floor((t * speedMul / CYCLE) * WALK.length) % WALK.length, n = WALK[fi], m = META[n], k = hgt / WALK_H, dir = face === 'R' ? 1 : -1; c.save(); c.translate(x, y); c.scale(dir, 1); contact(c, 0, -2, m.w * k * .35, .3); c.drawImage(SP[n], -m.hx * k, -m.h * k, m.w * k, m.h * k); c.restore(); }
const walkSpeed = h => (h * .42 * 2) / CYCLE;
function camv(c, t, d, z0, z1, fx0 = W / 2, fy0 = H / 2, fx1 = fx0, fy1 = fy0, settle = .75) { const p = eio(clamp(t / (d * settle))), z = lerp(z0, z1, p), zx = Math.max(z, 1); const fx = clamp(lerp(fx0, fx1, p), W / (2 * zx), W - W / (2 * zx)), fy = clamp(lerp(fy0, fy1, p), H / (2 * zx), H - H / (2 * zx)); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-fx, -fy); }

// ---------- drawing helpers ----------
function spr(c, n, x, y, hgt, o = {}) {
  const s = SP[n]; if (!s) throw new Error('no sprite ' + n);
  const k = hgt / s.height, w = s.width * k, sc = o.s ?? 1, a = o.a ?? 1;
  if (sc <= .001 || a <= 0) return;
  const flip = o.face && FACE[n] && o.face !== FACE[n];
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(o.rot || 0); c.scale((flip ? -1 : 1) * sc, sc);
  if (o.shadow) contact(c, 0, -2, w * .4, .3);
  const yo = o.mid ? hgt / 2 : 0;
  if (o.alive) {
    const t = o.t || 0, br = 1 + .016 * Math.sin(t * 2.3 + (o.ph || 0)), sw = o.sway ?? 4, N = 24;
    for (let i = 0; i < N; i++) { const v0 = i / N, up = 1 - v0, dx = sw * Math.pow(up, 1.6) * Math.sin(t * 1.6 + (o.ph || 0)), dh = hgt * br; c.drawImage(s, 0, s.height * v0, s.width, s.height / N + 1, -w / 2 + dx, -dh + dh * v0 + yo, w, dh / N + 1); }
  } else c.drawImage(s, -w / 2, -hgt + yo, w, hgt);
  c.restore();
}
function bgDraw(c, n, z, px, py, rot180, rot = 0) { c.save(); c.translate(W / 2 + px, H / 2 + py); c.rotate((rot180 ? Math.PI : 0) + rot); c.scale(z, z); c.drawImage(BG[n], -W / 2, -H / 2, W, H); c.restore(); }
function light(c, x, y, r, rgb, a) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, r, rgb, a); c.restore(); }
function tint(c, rgb, a) { if (a <= 0) return; c.fillStyle = `rgba(${rgb},${a})`; c.fillRect(0, 0, W, H); }
const DK = K.createCanvas(W, H), dk = DK.getContext('2d');
function darkness(c, a, holes = []) { // dark overlay with soft glowing holes (watch / torch)
  dk.setTransform(1, 0, 0, 1, 0, 0); dk.globalCompositeOperation = 'source-over'; dk.clearRect(0, 0, W, H); dk.fillStyle = `rgba(2,6,14,${a})`; dk.fillRect(0, 0, W, H);
  dk.globalCompositeOperation = 'destination-out';
  for (const [x, y, r, s = 1] of holes) { const g = dk.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${s})`); g.addColorStop(1, 'rgba(0,0,0,0)'); dk.fillStyle = g; dk.fillRect(x - r, y - r, r * 2, r * 2); }
  c.drawImage(DK, 0, 0, W, H);
}
function water(c, y, t, a = .55) { // translucent water from y down, wavy surface, caustics
  c.save(); c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 16) c.lineTo(x, y + Math.sin(x * .025 + t * 2.2) * 5 + Math.sin(x * .061 - t * 1.4) * 3); c.lineTo(W, H); c.closePath();
  const g = c.createLinearGradient(0, y, 0, H); g.addColorStop(0, `rgba(40,110,140,${a})`); g.addColorStop(1, `rgba(8,30,50,${a + .25})`); c.fillStyle = g; c.fill();
  c.strokeStyle = 'rgba(190,240,255,.55)'; c.lineWidth = 2.5; c.beginPath(); for (let x = 0; x <= W; x += 16) { const yy = y + Math.sin(x * .025 + t * 2.2) * 5 + Math.sin(x * .061 - t * 1.4) * 3; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); c.restore();
}
function bubbles(c, t, n = 30, x0 = 0, x1 = W, a = .6) { c.save(); c.strokeStyle = `rgba(210,245,255,${a})`; c.lineWidth = 1.6; for (let i = 0; i < n; i++) { const x = lerp(x0, x1, hash(i)) + Math.sin(t * 2 + i) * 8, y = H - ((t * (60 + hash(i + 1) * 90) + hash(i + 2) * H) % (H + 30)), r = 2 + hash(i + 3) * 6; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); } c.restore(); }
function motes(c, t, n = 60) { c.save(); c.fillStyle = 'rgba(200,230,255,.35)'; for (let i = 0; i < n; i++) { const x = (hash(i) * W + Math.sin(t * .4 + i) * 20 + t * 6) % W, y = (hash(i + 1) * H + Math.cos(t * .3 + i) * 15 - t * 4 + H) % H; c.beginPath(); c.arc(x, y, .8 + hash(i + 2) * 1.8, 0, 7); c.fill(); } c.restore(); }
function rain(c, t, n = 120) { c.save(); c.strokeStyle = 'rgba(200,215,235,.45)'; c.lineWidth = 1.5; for (let i = 0; i < n; i++) { const x = (hash(i) * W + t * 300) % W, y = (hash(i + 1) * H + t * 1400) % H; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 12, y + 34); c.stroke(); } c.restore(); }
function lightning(c, t, seed = 0) { const ph = (t * .35 + seed) % 1; if (ph < .05) tint(c, '220,230,255', .55 * (1 - ph / .05)); }
function shake(c, t, a) { if (a > .05) c.translate(Math.sin(t * 91) * a, Math.cos(t * 77) * a); }
function cap(c, t, a, b) { title(c, a, W / 2, 70, since(t, .2, .5), { size: 50, color: '#ffffff', stroke: '#0b1622' }); if (b) title(c, b, W / 2, 128, since(t, .6, .5), { size: 30, color: '#bfe6ff', stroke: '#0b1622' }); }
function big(c, t, s, y = H / 2, col = '#ffffff', at = .3) { const p = since(t, at, .45); if (p > 0) title(c, s, W / 2, y, backOut(p), { size: 92, color: col, stroke: '#0b1622' }); }
function label(c, t, s, x, y, at) { const p = since(t, at, .4); if (p <= 0) return; c.save(); c.globalAlpha = p; c.strokeStyle = '#ffe9a8'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 60 * p); c.stroke(); c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.restore(); title(c, s, x, y - 82, p, { size: 26, color: '#ffe9a8', stroke: '#0b1622', pop: false }); }
const walk = (t, hz = 4) => (Math.floor(t * hz) % 2 ? 'r_walk2' : 'r_walk1');
const stepBob = (t, hz = 4, a = 6) => -Math.abs(Math.sin(t * hz * Math.PI)) * a;
const GY = 660;
const cam = (c, t, d, z0, z1, px = 0, py = 0) => { const p = eio(clamp(t / d)), z = lerp(z0, z1, p); c.translate(W / 2 + px * p, H / 2 + py * p); c.scale(z, z); c.translate(-W / 2, -H / 2); };
// whole-scene camera wrapper: bg + actors move together (B8: one shared camera)
const scene = (bgn, o, body) => (c, t, d) => { c.save(); cam(c, t, d, o.z0 ?? 1.02, o.z1 ?? 1.08, o.px ?? 0, o.py ?? 0); if (o.rot) shake(c, t, 0); bgDraw(c, bgn, 1.04, 0, 0, o.flip, o.tilt ? o.tilt(t, d) : 0); body(c, t, d); c.restore(); };
// office upside down: water + shelf area
const OFF = (o, body) => scene('office', { flip: true, z0: o.z0 ?? 1.06, z1: o.z1 ?? 1.12, px: o.px ?? 0 }, body);

// ---------- Amazon helpers ----------
const B = (c, n) => c.drawImage(BG[n], 0, 0, W, H);
// shot wrapper: ONE shared camera for background + actors, eased, settles at 75%
const S = (bgn, cm, body, over) => (c, t, d) => { c.save(); camv(c, t, d, ...cm); B(c, bgn); body && body(c, t, d); c.restore(); over && over(c, t, d); };
function counterBig(c, t, d, a, b, pre, suf, y, col = '#ffffff') { title(c, pre + Math.round(lerp(a, b, ease(since(t, .2, d * .6)))).toLocaleString('en-US') + suf, W / 2, y, 1, { size: 96, color: col, stroke: '#0b1622', pop: false }); }
function insert(c, t, d, n, h, bgn, tintA = .55) { c.save(); camv(c, t, d, 1.15, 1.05); B(c, bgn); c.restore(); tint(c, '5,12,8', tintA); light(c, W / 2, H / 2, 380, '255,240,200', .18); spr(c, n, W / 2, H / 2, h * lerp(.94, 1, ease(since(t, 0, .7))), { mid: true }); }
function leafRain(c, t) { rain(c, t, 70); }
function fireflies(c, t, n = 40) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const x = (hash(i) * W + Math.sin(t * .5 + i) * 40) % W, y = (hash(i + 1) * H * .8 + Math.cos(t * .7 + i) * 30), a = .5 + .5 * Math.sin(t * 3 + i * 2); glow(c, x, y, 10, '200,255,120', .5 * a); } c.restore(); }
function fire(c, x, y, t, s = 1) { light(c, x, y - 30 * s, 240 * s, '255,150,60', .35 + .08 * Math.sin(t * 13)); c.save(); for (let i = 0; i < 6; i++) { const ph = (t * 1.8 + i / 6) % 1, h = (40 - ph * 30) * s; c.fillStyle = `rgba(255,${150 + 80 * (1 - ph) | 0},40,${.8 * (1 - ph)})`; c.beginPath(); c.ellipse(x + Math.sin(t * 9 + i) * 6 * s, y - ph * 50 * s, 9 * s * (1 - ph * .6), h * .5, 0, 0, 7); c.fill(); } c.restore(); }
function rings(c, x, y, t, every = .5, col = '255,255,255') { for (let k = 0; k < 3; k++) { const p = ((t / every) + k / 3) % 1; c.save(); c.strokeStyle = `rgba(${col},${.8 * (1 - p)})`; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 30 + 160 * p, 0, 7); c.stroke(); c.restore(); } }
function echoes(c, t, d, words, at = .3) { words.forEach((s, k) => { const p = since(t, at + k * .9, 1.3); if (p > 0 && p < 1) title(c, s, 200 + ((k * 397) % 880), 220 + ((k * 173) % 300), 1 - p, { size: 46, color: '#e8ffe0', stroke: '#0b1622', pop: false }); }); }
function curveDiagram(c, t, d) { B(c, 'deep'); tint(c, '5,15,8', .7); const p = ease(since(t, .3, d * .75)); c.save(); c.strokeStyle = '#ffe9a8'; c.lineWidth = 6; c.setLineDash([16, 12]); c.beginPath(); const N = Math.floor(200 * p); for (let i = 0; i <= N; i++) { const a = i / 200 * Math.PI * 3.2, r = 60 + i * 1.1, x = 640 + Math.cos(a) * r * 1.3, y = 380 + Math.sin(a) * r * .7; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.setLineDash([]); c.fillStyle = '#ff6b4a'; c.beginPath(); c.arc(640, 380, 12, 0, 7); c.fill(); c.restore(); title(c, 'START', 640, 340, since(t, .2, .3), { size: 30, color: '#ff8a6b', stroke: '#0b1622', pop: false }); }
function tally(c, t, d) { B(c, 'night'); tint(c, '0,0,0', .5); fire(c, 640, 600, t, .8); c.save(); c.translate(640, 380); c.rotate(-.08); c.fillStyle = '#5a3a22'; c.beginPath(); c.roundRect(-380, -45, 760, 90, 20); c.fill(); c.strokeStyle = '#2a170c'; c.lineWidth = 4; c.stroke(); const n = Math.min(11, Math.floor(since(t, .3, d * .7) * 11.99)); c.strokeStyle = '#f3e4c4'; c.lineWidth = 5; for (let i = 0; i < n; i++) { const x = -330 + i * 58; c.beginPath(); c.moveTo(x, -30); c.lineTo(x + 6, 30); c.stroke(); } c.restore(); title(c, 'DAY ' + Math.max(1, n), W / 2, 560, 1, { size: 60, color: '#ffe9a8', stroke: '#0b1622', pop: false }); }
const GYA = 660;
const USD = String.fromCharCode(36);
// walk across: stride-matched speed, camera follows, clamped
const walkShot = (bgn, h, x0, mul = 1, extra) => (c, t, d) => { const x = x0 + walkSpeed(h) * mul * t; c.save(); camv(c, t, d, 1.1, 1.1, x, H * .55, x, H * .55, 1); B(c, bgn); extra && extra(c, t, d, x); walker(c, x, GYA + 10, h, t, 'R', mul); c.restore(); };
const R = 'r_master';

// ---------- shots per paragraph ----------
const P = [
/*1*/ [walkShot('trail', 300, 200, .8, (c, t) => leafRain(c, t)), S('deep', [1.0, 1.08], (c, t) => spr(c, 'r_close', 640, H + 30, 640, { alive: true, t, shadow: false }), (c, t) => cap(c, t, '2 MINUTES OFF THE TRAIL', '19 DAYS LOST'))],
/*2*/ [S('canopy', [1.0, 1.12], null, (c, t) => cap(c, t, 'THE AMAZON RAINFOREST')), S('deep', [1.05, 1.1], (c, t) => spr(c, 'r_shout', 640, GYA + 20, 300, { alive: true, t }), (c, t) => cap(c, t, 'A BACKPACK · A KNIFE · 1 GRANOLA BAR'))],
/*3*/ [(c, t, d) => insert(c, t, d, 'whistle', 420, 'night')],
/*4*/ [S('arizona', [1.0, 1.06], (c, t) => spr(c, R, 640, GYA + 30, 380, { alive: true, t, shadow: true }), (c, t) => cap(c, t, 'ARIZONA', 'LAWNS AND GARDENS')), S('arizona', [1.08, 1.14], (c, t) => spr(c, R, 400, GYA + 30, 380, { alive: true, t, shadow: true }), (c, t, d) => { counterBig(c, t, d, 0, 20000, USD, '', 220, '#ff8a6b'); title(c, 'TO OPEN A PLANT NURSERY', W / 2, 310, since(t, d * .5, .4), { size: 36, color: '#ffffff', stroke: '#0b1622' }); })],
/*5*/ [S('camp', [1.0, 1.08], null, (c, t, d) => { counterBig(c, t, d, 0, 4500, USD, ' / MONTH', 200, '#9dffc0'); cap(c, t, 'PERU · 3 MONTHS'); })],
/*6*/ [(c, t, d) => { insert(c, t, d, 'orchid', 520, 'trail'); title(c, '+' + USD + '500', W / 2, 120, backOut(since(t, .4, .5)), { size: 90, color: '#9dffc0', stroke: '#0b1622' }); title(c, 'FOR EVERY NEW PLANT PHOTO', W / 2, 640, since(t, .8, .4), { size: 34, color: '#ffffff', stroke: '#0b1622' }); }],
/*7*/ [S('camp', [1.04, 1.1], (c, t) => { spr(c, 'alvarez', 420, GYA + 30, 340, { face: 'R', alive: true, t }); spr(c, R, 800, GYA + 30, 360, { alive: true, t, ph: 1 }); }, (c, t) => cap(c, t, 'JUNGLE SAFETY COURSE'))],
/*8*/ [S('camp', [1.1, 1.14], null, (c, t, d) => { tint(c, '5,12,8', .6); ['1. STOP', '2. MAKE NOISE', '3. FOLLOW WATER DOWNSTREAM'].forEach((s, k) => title(c, s, W / 2, 230 + k * 120, backOut(since(t, .3 + k * d * .28, .45)), { size: 64, color: k === 2 ? '#9dffc0' : '#ffe9a8', stroke: '#0b1622' })); })],
/*9*/ [S('camp', [1.0, 1.06], (c, t) => spr(c, 'r_close', 640, H + 30, 640, { alive: true, t, shadow: false }), (c, t) => cap(c, t, 'WRITTEN ON HIS HAND'))],
/*10*/ [S('camp', [1.0, 1.0, 400, 380, 880, 380, 1], null, (c, t, d) => { cap(c, t, 'THE CAMP'); label(c, t, 'TENTS', 300, 460, .6); label(c, t, 'COOKING TARP', 640, 420, 1.4); label(c, t, 'ONE SOLAR CHARGER', 980, 500, 2.2); })],
/*11*/ [S('camp', [1.1, 1.18, 500], (c, t) => spr(c, 'alvarez', 560, GYA + 40, 420, { face: 'R', alive: true, t }), (c, t) => cap(c, t, 'DR. ALVAREZ', 'NOBODY LEAVES THE TRAIL ALONE'))],
/*12*/ [(c, t, d) => { insert(c, t, d, 'whistle', 300, 'camp', .65); ['MACHETE', 'WATER BOTTLE', 'LIGHTER IN A BAG', 'RAIN PONCHO', '1 GRANOLA BAR'].forEach((s, k) => title(c, s, 220, 160 + k * 90, since(t, .3 + k * .45, .3), { size: 32, color: '#ffffff', stroke: '#0b1622', pop: false })); title(c, 'REMEMBER THAT WHISTLE', 900, 600, since(t, d * .65, .4), { size: 40, color: '#ffb347', stroke: '#0b1622' }); }],
/*13*/ [walkShot('trail', 280, 150, .8, (c, t) => leafRain(c, t)), S('camp', [1.15, 1.22, 980, 480], (c, t) => leafRain(c, t), (c, t) => cap(c, t, 'DAY 20', 'HIS PHONE: CHARGING AT CAMP'))],
/*14*/ [(c, t, d) => { const stop = d * .6, h = 300, x = Math.min(200 + walkSpeed(h) * .8 * t, 200 + walkSpeed(h) * .8 * stop); c.save(); camv(c, t, d, 1.1, 1.1, x, H * .55, x, H * .55, 1); B(c, 'trail'); leafRain(c, t); if (t < stop) walker(c, x, GYA + 10, h, t, 'R', .8); else spr(c, 'r_photo', x, GYA + 10, h, { face: 'R', alive: true, t }); c.restore(); }, (c, t, d) => { insert(c, t, d, 'orchid', 520, 'trail'); title(c, USD + '500?', W / 2, 120, backOut(since(t, .5, .5)), { size: 80, color: '#9dffc0', stroke: '#0b1622' }); }],
/*15*/ [S('deep', [1.0, 1.06], (c, t) => spr(c, 'r_photo', 640, GYA + 20, 320, { face: 'R', alive: true, t }), (c, t) => cap(c, t, '10 STEPS · 3 PHOTOS')), S('deep', [1.15, 1.25], (c, t) => spr(c, 'r_close', 640, H + 30, 660, { alive: true, t, shadow: false }), (c, t) => cap(c, t, 'THE TRAIL WAS GONE'))],
/*16*/ [S('deep', [1.0, 1.2, 640, 360, 640, 300], null, (c, t) => { tint(c, '0,10,0', .3); cap(c, t, 'EVERY TREE LOOKS THE SAME', 'NO SUN · NO SOUND'); })],
/*17*/ [S('deep', [1.06, 1.1], (c, t) => spr(c, 'r_shout', 640, GYA + 20, 320, { alive: true, t }), (c, t, d) => echoes(c, t, d, ['HELLO?', 'HELLO?'])), walkShot('deep', 300, 150, 1.25)],
/*18*/ [(c, t, d) => { curveDiagram(c, t, d); cap(c, t, 'LOST PEOPLE WALK IN CURVES'); }],
/*19*/ [S('night', [1.0, 1.06], (c, t) => spr(c, 'r_close', 640, H + 30, 640, { alive: true, t, shadow: false }), (c, t) => { fireflies(c, t); big(c, t, 'RULE 1: STOP', 140, '#ffe9a8', .8); })],
/*20*/ [S('night', [1.04, 1.1], (c, t) => { spr(c, 'r_sit', 640, GYA + 20, 300, { alive: true, t }); }, (c, t) => { fireflies(c, t); cap(c, t, 'THE PONCHO'); }), S('night', [1.1, 1.16], (c, t) => { spr(c, 'r_whistle', 640, GYA + 30, 360, { alive: true, t }); rings(c, 660, 330, t, .6, '255,190,90'); }, (c, t) => cap(c, t, '3 SHORT BLASTS', 'A WHISTLE CARRIES FURTHER'))],
/*21*/ [S('deep', [1.08, 1.0], null, (c, t, d) => { tint(c, '0,8,0', .3); echoes(c, t, d, ['ROOK!', 'ROOK!', 'ROOOK!', 'ROOK!']); cap(c, t, 'SOUND BOUNCES OFF THE LEAVES'); })],
/*22*/ [(c, t, d) => { c.save(); camv(c, t, d, 1.0, 1.06); B(c, 'canopy'); spr(c, 'helicopter', lerp(-200, W + 200, t / d), 220 + Math.sin(t * 2) * 10, 160, { face: 'R', mid: true }); c.restore(); cap(c, t, 'DAY 3', 'A HELICOPTER'); }, S('deep', [1.05, 1.12, 640, 420, 640, 300], (c, t) => spr(c, 'r_shout', 640, GYA + 20, 300, { alive: true, t }), (c, t) => cap(c, t, 'A SOLID GREEN ROOF'))],
/*23*/ [S('canopy', [1.08, 1.0], null, (c, t) => { tint(c, '10,10,20', .2); cap(c, t, 'DAY 4'); })],
/*24*/ [S('night', [1.0, 1.08, 640, 420], (c, t) => { spr(c, 'r_sit', 560, GYA + 20, 300, { alive: true, t }); fire(c, 760, GYA, t); }, (c, t) => { fireflies(c, t); cap(c, t, 'ONE MORE DAY'); })],
/*25*/ [S('deep', [1.04, 1.1], (c, t) => spr(c, 'r_drink', 640, GYA + 20, 340, { face: 'R', alive: true, t }), (c, t) => { leafRain(c, t); cap(c, t, 'ENEMY 1: WATER', 'NEVER DRINK STILL WATER'); })],
/*26*/ [S('deep', [1.02, 1.06], (c, t) => spr(c, 'r_machete', 640, GYA + 20, 340, { face: 'R', alive: true, t }), (c, t, d) => { cap(c, t, 'ENEMY 2: FOOD'); title(c, '"IF MONKEYS EAT IT, IT\'S SAFE"', W / 2, 560, since(t, .6, .4), { size: 36, color: '#ffffff', stroke: '#0b1622' }); title(c, 'MYTH', W / 2, 630, backOut(since(t, d * .45, .4)), { size: 60, color: '#ff6b4a', stroke: '#0b1622' }); })],
/*27*/ [S('night', [1.06, 1.14, 640, 440], (c, t) => { spr(c, 'r_sit', 600, GYA + 20, 320, { alive: true, t }); fire(c, 780, GYA, t); }, (c, t) => cap(c, t, 'ENEMY 3: HIS FEET', 'DRY THEM EVERY NIGHT'))],
/*28*/ [S('night', [1.2, 1.3, 760, 560], (c, t) => fire(c, 760, GYA, t, 1.6), (c, t) => cap(c, t, 'THE LIGHTER IN THE BAG'))],
/*29*/ [S('arizona', [1.0, 1.06], null, (c, t) => { tint(c, '20,20,50', .5); cap(c, t, 'DAY 10', 'THE SEARCH IS CALLED OFF'); })],
/*30*/ [(c, t, d) => tally(c, t, d)],
/*31*/ [S('deep', [1.04, 1.1], (c, t) => spr(c, 'r_close', 640, H + 30, 640, { alive: true, t, shadow: false }), (c, t) => cap(c, t, 'DAY 11', 'NOBODY IS COMING'))],
/*32*/ [S('stream', [1.1, 1.0], null, (c, t) => big(c, t, 'FOLLOW IT DOWNSTREAM', 150, '#9dffc0', .4))],
/*33*/ [walkShot('stream', 300, 120, .7, (c, t) => water(c, GYA - 60, t, .35)), S('stream', [1.05, 1.1], null, (c, t) => cap(c, t, 'LESS THAN 2 KM A DAY'))],
/*34*/ [walkShot('stream', 280, 150, .6, (c, t) => { tint(c, '30,40,10', .35); water(c, GYA - 70, t, .45); })],
/*35*/ [S('stream', [1.08, 1.16], (c, t) => { spr(c, 'r_weak', 640, GYA + 40, 280, { alive: true, t, sway: 2 }); water(c, GYA - 40, t, .35); }, (c, t, d) => { cap(c, t, 'DAY 17'); counterBig(c, t, d, 0, 14, '-', ' KG', 600, '#ff8a6b'); })],
/*36*/ [S('stream', [1.0, 1.0], null, (c, t) => cap(c, t, 'EACH DAY A LITTLE WIDER')), S('river', [1.25, 1.0, 640, 480, 640, 360], null, (c, t) => cap(c, t, 'DAY 19', 'A RIVER'))],
/*37*/ [S('river', [1.05, 1.12], (c, t) => spr(c, 'r_weak', 640, GYA + 30, 280, { alive: true, t, sway: 2 }), (c, t) => cap(c, t, 'AN ENGINE'))],
/*38*/ [(c, t, d) => { c.save(); camv(c, t, d, 1.0, 1.06); B(c, 'river'); spr(c, 'canoe', lerp(W + 300, 900, ease(clamp(t / (d * .7)))), 470 + Math.sin(t * 2) * 4, 200, { face: 'L', mid: true }); spr(c, 'r_whistle', 330, GYA + 30, 340, { alive: true, t }); if (t > d * .5) rings(c, 350, 330, t, .5, '255,190,90'); c.restore(); cap(c, t, '3 SHORT BLASTS'); }],
/*39*/ [(c, t, d) => { c.save(); camv(c, t, d, 1.06, 1.12); B(c, 'river'); spr(c, 'canoe', lerp(900, 640, ease(clamp(t / d))), 480, lerp(200, 260, t / d), { face: 'L', mid: true }); spr(c, 'r_happy', 300, GYA + 30, 350, { alive: true, t }); c.restore(); cap(c, t, 'THEY TURNED THE BOAT AROUND'); }],
/*40*/ [(c, t, d) => { insert(c, t, d, 'orchid', 500, 'nursery'); title(c, 'NEW SPECIES', W / 2, 110, backOut(since(t, d * .5, .5)), { size: 80, color: '#9dffc0', stroke: '#0b1622' }); title(c, 'PAID FOR ALL 3 MONTHS', W / 2, 640, since(t, .5, .4), { size: 36, color: '#ffffff', stroke: '#0b1622' }); }],
/*41*/ [S('nursery', [1.0, 1.08], (c, t) => { spr(c, 'r_happy', 640, GYA + 40, 380, { alive: true, t, shadow: true }); spr(c, 'whistle', 640, 140, 120, { mid: true, rot: Math.sin(t * 1.5) * .15 }); }, (c, t, d) => { ['1. STOP', '2. MAKE NOISE', '3. FOLLOW WATER'].forEach((s, k) => title(c, s, 1080, 260 + k * 60, since(t, d * .4 + k * .4, .4), { size: 30, color: '#ffe9a8', stroke: '#0b1622', pop: false })); })],
/*42*/ [S('canopy', [1.06, 1.0], null, (c, t) => big(c, t, 'WHERE NEXT?', 200, '#ffffff', .3))],
];
if (P.length !== PARA.length) throw new Error(`specs ${P.length} vs paragraphs ${PARA.length}`);


// flatten into shots with cut times (B starts at the pause nearest the paragraph middle)
const ENDS = PARA.__ends; const SHOTS = [];
PARA.forEach(([a, b], i) => { const sp = P[i]; if (sp.length === 1) { SHOTS.push([a, b, sp[0]]); return; } let m = (a + b) / 2, bd = (b - a) * .25; for (const e of ENDS) { const dd = Math.abs(e - (a + b) / 2); if (dd < bd && e - a > 2 && b - e > 2) { bd = dd; m = e; } } SHOTS.push([a, m, sp[0]], [m, b, sp[1]]); });
console.log('shots', SHOTS.length, 'duration', DUR.toFixed(1));

const XF = .5, cv = K.createCanvas(W * SC, H * SC), ctx = cv.getContext('2d'), tmp = K.createCanvas(W * SC, H * SC), tctx = tmp.getContext('2d');
function draw(c, i, t) { const [a, b, f] = SHOTS[i]; c.save(); c.setTransform(SC, 0, 0, SC, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); f(c, Math.max(0, t - a), b - a); vignette(c, .35); c.restore(); }
let cur = 0;
function frame(t) { while (cur < SHOTS.length - 1 && t >= SHOTS[cur + 1][0]) cur++; draw(ctx, cur, t); if (cur > 0 && t - SHOTS[cur][0] < XF) { draw(tctx, cur - 1, t); ctx.globalAlpha = 1 - (t - SHOTS[cur][0]) / XF; ctx.drawImage(tmp, 0, 0); ctx.globalAlpha = 1; } const fo = since(t, DUR - 1.5, 1.4); if (fo > 0) { ctx.fillStyle = `rgba(0,0,0,${fo})`; ctx.fillRect(0, 0, W * SC, H * SC); } }
if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); SHOTS.forEach(([a, b], k) => { cur = k; draw(ctx, k, a + (b - a) * .7); fs.writeFileSync(`prev/${String(k).padStart(2, '0')}.jpg`, cv.toBuffer('image/jpeg', 70)); }); process.exit(0); }

// voice track
const VO = 'voice.wav';
{ const inp = []; let fc = ''; PARTS.forEach((p, i) => { inp.push('-i', p); const ms = Math.round(PS[i] * 1000); fc += `[${i}:a]aresample=48000,aformat=channel_layouts=mono,adelay=${ms}|${ms}[p${i}];`; }); fc += PARTS.map((_, i) => `[p${i}]`).join('') + `amix=inputs=${PARTS.length}:normalize=0,apad=whole_dur=${DUR.toFixed(2)},atrim=0:${DUR.toFixed(2)}[a]`; execFileSync('ffmpeg', ['-y', '-v', 'error', ...inp, '-filter_complex', fc, '-map', '[a]', VO]); }
const VID = 'amz_video.mp4', OUT = 'rook_amazon.mp4';
if (!process.env.AUDIO_ONLY) {
  const N = Math.ceil(DUR * FPS); cur = 0;
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < N; f++) { frame(f / FPS); const b = cv.toBuffer('image/jpeg', 90); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (f % 1200 === 0) console.log('frame', f, '/', N); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
// music: tense track through the disaster, warm track from the rescue (paragraph 36) to the end
const M1 = AUD + 'music/bgm-investigations.mp3', M2 = AUD + 'music/bgm-heartbreaking.mp3';
const turn = PARA[36][0];
const fc = `[1:a]aresample=48000,volume=1.5[v];[2:a]aresample=48000,atrim=0:${turn.toFixed(2)},afade=t=in:d=1.5,afade=t=out:st=${(turn - 2).toFixed(2)}:d=2,volume=0.06[m1];[3:a]aresample=48000,atrim=0:${(DUR - turn).toFixed(2)},afade=t=in:d=2,afade=t=out:st=${(DUR - turn - 2.5).toFixed(2)}:d=2.5,volume=0.06,adelay=${Math.round(turn * 1000)}|${Math.round(turn * 1000)}[m2];[v][m1][m2]amix=inputs=3:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VO, '-stream_loop', '-1', '-i', M1, '-stream_loop', '-1', '-i', M2, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
console.log('done', OUT, DUR.toFixed(1));
