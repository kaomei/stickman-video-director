import { fileURLToPath } from 'url';
// Rook Survive — "The Air Pocket" (16:9 long video, ~8:15).
// Layered animation: AI backgrounds + AI sprites (green key; Rook on magenta key because his hoodie is green),
// keyed and animated in code: walk cycles, breathing, water levels, darkness with glow holes, code-drawn science diagrams.
// Voice (Charon) + music only. No SFX (user preference).
import { spawn, execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import { createRequire } from 'module';
import * as K from '../../.claude/skills/desi-stickman-shorts/lib/stickfx.mjs';
const require = createRequire(new URL('../../skills/directing-stickman-videos/package.json', import.meta.url));
const { loadImage } = require('@napi-rs/canvas');
K.setStage(1280, 720, 1.5, 24);
const { W, H, SC, FPS } = K;
const { clamp, lerp, ease, eio, backOut, since, hash, glow, vignette, title, contact } = K;
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/');
const AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(ROOT + '/rook-survive/air-pocket');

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

// ---------- assets ----------
const BG = {}, SP = {};
for (const f of fs.readdirSync('bg')) BG[f.replace('.jpg', '')] = await loadImage('bg/' + f);
for (const f of fs.readdirSync('spr')) {
  const name = f.replace('.jpg', ''), mag = name.startsWith('r_');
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
const FACE = { r_walk1: 'R', r_walk2: 'R', r_reach: 'R', r_hammer: 'L', mom: 'R', diver: 'L', tug: 'R', r_lie: 'L' };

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

// ---------- code-drawn diagrams ----------
function glassDiagram(c, t, d) { // air trapped in an upside-down glass pushed into a sink
  c.fillStyle = '#0d2638'; c.fillRect(0, 0, W, H); const wl = 300; water(c, wl, t, .6);
  const p = eio(since(t, .5, d * .5)), gy = lerp(120, 330, p), gw = 200, gh = 260, cx = W / 2;
  const air = gh - Math.max(0, (gy + gh - wl)) * .12; // compressed a little
  c.save(); c.translate(cx, gy); c.fillStyle = 'rgba(255,255,255,.12)'; c.strokeStyle = '#e8f6ff'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(-gw / 2, gh); c.lineTo(-gw / 2 + 15, 0); c.lineTo(gw / 2 - 15, 0); c.lineTo(gw / 2, gh); c.stroke();
  c.fillStyle = 'rgba(255,240,180,.35)'; c.fillRect(-gw / 2 + 8, 4, gw - 16, Math.min(air, gh) - 8); c.restore();
  title(c, 'AIR', cx, gy + 90, since(t, d * .5, .4), { size: 44, color: '#fff3c4', stroke: '#0b1622' });
  title(c, 'WATER', cx + 330, wl + 180, since(t, .3, .4), { size: 36, color: '#bfe6ff', stroke: '#0b1622' });
  for (let k = -1; k <= 1; k += 2) { const ax = cx + k * 150, a = since(t, d * .6, .4); c.save(); c.globalAlpha = a; c.strokeStyle = '#bfe6ff'; c.lineWidth = 5; c.beginPath(); c.moveTo(ax + k * 60, gy + 300); c.lineTo(ax + k * 10, gy + 240); c.stroke(); c.restore(); }
}
function pressureDiagram(c, t, d) {
  bgDraw(c, 'seabed', 1.05, 0, 0); tint(c, '5,15,30', .45); motes(c, t);
  const p = ease(since(t, .3, d * .55)), depth = Math.round(30 * p), pr = 1 + 3 * p;
  c.save(); c.strokeStyle = '#e8f6ff'; c.lineWidth = 4; c.beginPath(); c.moveTo(240, 140); c.lineTo(240, 600); c.stroke();
  for (let m = 0; m <= 30; m += 10) { const y = lerp(140, 600, m / 30); c.beginPath(); c.moveTo(220, y); c.lineTo(260, y); c.stroke(); title(c, m + ' m', 150, y, 1, { size: 28, color: '#e8f6ff', stroke: '#0b1622', pop: false }); }
  c.fillStyle = '#ffd36b'; c.beginPath(); c.arc(240, lerp(140, 600, p), 14, 0, 7); c.fill(); c.restore();
  const r = 170 / Math.sqrt(pr); c.save(); c.fillStyle = 'rgba(255,240,190,.3)'; c.strokeStyle = '#fff3c4'; c.lineWidth = 4; c.beginPath(); c.arc(760, 380, r, 0, 7); c.fill(); c.stroke(); c.restore();
  title(c, 'AIR', 760, 380, 1, { size: 40, color: '#fff3c4', stroke: '#0b1622', pop: false });
  title(c, `${pr.toFixed(1)}x PRESSURE`, 760, 600, 1, { size: 46, color: '#ffffff', stroke: '#0b1622', pop: false });
  title(c, `${depth} m`, 760, 150, 1, { size: 60, color: '#bfe6ff', stroke: '#0b1622', pop: false });
}
function thermo(c, t, d) {
  const p = since(t, .4, .6); if (p <= 0) return; c.save(); c.globalAlpha = p; c.translate(1080, 330);
  c.fillStyle = 'rgba(10,20,35,.7)'; c.beginPath(); c.roundRect(-110, -200, 220, 400, 26); c.fill(); c.restore();
  title(c, '26°C', 1080, 230, p, { size: 56, color: '#ffd36b', stroke: '#0b1622', pop: false });
  title(c, 'HEAT LOSS', 1080, 330, since(t, d * .45, .4), { size: 28, color: '#ffffff', stroke: '#0b1622', pop: false });
  title(c, '25x FASTER', 1080, 380, since(t, d * .5, .4), { size: 40, color: '#ff8a6b', stroke: '#0b1622' });
  title(c, 'THAN AIR', 1080, 430, since(t, d * .55, .4), { size: 28, color: '#ffffff', stroke: '#0b1622', pop: false });
}
function co2Bar(c, t, d, v0, v1) { const v = lerp(v0, v1, ease(clamp(t / d))); c.save(); c.translate(1050, 180); c.fillStyle = 'rgba(10,20,35,.75)'; c.beginPath(); c.roundRect(-60, -40, 160, 420, 20); c.fill(); c.fillStyle = '#28323f'; c.fillRect(0, 0, 40, 340); const g = c.createLinearGradient(0, 340, 0, 0); g.addColorStop(0, '#5fd38a'); g.addColorStop(.5, '#ffd36b'); g.addColorStop(1, '#ff5a4a'); c.fillStyle = g; c.fillRect(0, 340 - 340 * v, 40, 340 * v); c.restore(); title(c, 'CO2', 1070, 150, 1, { size: 32, color: '#ffffff', stroke: '#0b1622', pop: false }); }
function sodaDiagram(c, t, d) {
  c.fillStyle = '#10202e'; c.fillRect(0, 0, W, H); const op = since(t, d * .35, .2);
  c.save(); c.translate(W / 2, 600); c.rotate(op > 0 ? Math.sin(t * 30) * .03 * (1 - op) : 0); c.fillStyle = 'rgba(120,200,150,.35)'; c.strokeStyle = '#dff'; c.lineWidth = 5; c.beginPath(); c.moveTo(-70, 0); c.lineTo(-70, -260); c.quadraticCurveTo(-70, -320, -25, -350); c.lineTo(-25, -400); c.lineTo(25, -400); c.lineTo(25, -350); c.quadraticCurveTo(70, -320, 70, -260); c.lineTo(70, 0); c.closePath(); c.fill(); c.stroke(); c.restore();
  if (op > 0) { c.save(); c.fillStyle = 'rgba(230,255,240,.8)'; for (let i = 0; i < 70; i++) { const ph = (t * 1.2 + hash(i)) % 1, x = W / 2 + (hash(i + 1) - .5) * 60 + (hash(i + 2) - .5) * 300 * ph, y = 200 - ph * 260 + Math.sin(i) * 10; c.beginPath(); c.arc(x, y + 40, 3 + 5 * hash(i + 3), 0, 7); c.fill(); } c.restore(); }
  title(c, 'NITROGEN', 330, 300, since(t, .3, .4), { size: 44, color: '#bfe6ff', stroke: '#0b1622' });
  title(c, 'FIZZES OUT', 950, 300, since(t, d * .4, .4), { size: 44, color: '#ff8a6b', stroke: '#0b1622' });
}
function counterBig(c, t, d, a, b, suf, y = 360, col = '#ffffff', pre = '') { title(c, pre + Math.round(lerp(a, b, ease(since(t, .2, d * .7)))).toLocaleString('en-US') + suf, W / 2, y, 1, { size: 110, color: col, stroke: '#0b1622', pop: false }); }
// the tug: sailing / rolling / sunk
function tug(c, x, y, h, rot = 0, a = 1) { spr(c, 'tug', x, y, h, { rot, a, mid: true }); }
function watchShot(c, t, d, timeStr, sub) { c.fillStyle = '#03070d'; c.fillRect(0, 0, W, H); light(c, W / 2, H / 2, 380, '90,255,150', .25 + .05 * Math.sin(t * 2)); spr(c, 'watch', W / 2, H / 2, 520 * lerp(1, 1.06, t / d), { mid: true, rot: Math.sin(t * .5) * .03 }); if (timeStr) big(c, t, timeStr, 610, '#9dffc0'); if (sub) title(c, sub, W / 2, 80, since(t, .4, .5), { size: 44, color: '#ffffff', stroke: '#0b1622' }); }
// Rook in the air pocket: upside-down office, water to the chest, dark with watch glow
function pocket(c, t, d, o = {}) {
  const wl = o.wl ?? 430;
  if (o.lie) spr(c, 'r_lie', 640, 340, 200, { alive: true, t, sway: 2 }); else spr(c, o.pose || 'r_swim', o.x ?? 640, wl + 210, 420, { alive: true, t, sway: 6, face: o.face });
  water(c, wl, t, .5); bubbles(c, t, 12, 300, 980, .4);
  if (o.dark !== false) darkness(c, o.dark ?? .82, [[o.gx ?? 700, o.gy ?? 380, o.gr ?? 360, 1]]);
}

// ---------- shots per paragraph: [A, B?] ----------
const P = [];
// 1 hook
P.push([(c, t, d) => { bgDraw(c, 'seabed', lerp(1.0, 1.08, t / d), 0, 0); motes(c, t); tug(c, 640, 470, 300, Math.PI); bubbles(c, t, 20, 500, 800); tint(c, '0,10,25', .25); cap(c, t, '4:30 AM', '30 METRES DOWN'); },
  (c, t, d) => { c.save(); cam(c, t, d, 1.0, 1.08); bgDraw(c, 'office', 1.04, 0, 0, true); pocket(c, t, d, { pose: 'r_scared', wl: 520 }); c.restore(); }]);
// 2
P.push([(c, t, d) => { bgDraw(c, 'seabed', lerp(1.1, 1.0, t / d), 0, 0); motes(c, t); tug(c, 640, 500, 220, Math.PI); counterBig(c, t, d, 0, 30, ' m', 200, '#bfe6ff'); },
  (c, t, d) => { c.save(); cam(c, t, d, 1.04, 1.1); bgDraw(c, 'office', 1.04, 0, 0, true); pocket(c, t, d, { wl: 440 }); c.restore(); cap(c, t, 'NOBODY KNEW HE WAS ALIVE'); }]);
// 3
P.push([(c, t, d) => { watchShot(c, t, d, Math.round(lerp(0, 60, ease(since(t, .3, d * .8)))) + ' HOURS'); }]);
// 4 diner
P.push([scene('diner', { z0: 1.0, z1: 1.08, px: -30 }, (c, t, d) => { spr(c, 'r_cook', 640, GY + 20, 440, { alive: true, t, shadow: true }); cap(c, t, 'TEXAS', 'TRUCK STOP DINER COOK'); }),
  scene('diner', { z0: 1.12, z1: 1.18 }, (c, t, d) => { spr(c, 'r_think', 640, GY + 40, 460, { alive: true, t, shadow: true }); cap(c, t, 'GOOD AT IT', 'TERRIBLE PAY'); })]);
// 5 mom + debt
P.push([scene('diner', { z0: 1.04, z1: 1.1, px: 20 }, (c, t, d) => { spr(c, 'mom', 430, GY + 20, 420, { alive: true, t, face: 'R', shadow: true }); spr(c, 'r_cook', 840, GY + 20, 420, { alive: true, t, ph: 1, shadow: true }); cap(c, t, 'HIS MOM', '20 YEARS AT THE SAME DINER'); }),
  scene('house', { z0: 1.0, z1: 1.08 }, (c, t, d) => { counterBig(c, t, d, 0, 40000, ' OWED', 200, '#ff8a6b', '$'); for (let k = 0; k < 4; k++) { const p = since(t, d * .4 + k * .4, .35); if (p > 0) { c.save(); c.translate(380 + k * 40, 560 - 30 * k * p); c.rotate(-.2 + k * .12); c.globalAlpha = p; c.fillStyle = '#f4f0e6'; c.fillRect(-60, -40, 120, 80); c.strokeStyle = '#a33'; c.lineWidth = 3; c.strokeRect(-60, -40, 120, 80); c.restore(); } } })]);
// 6 offer
P.push([scene('diner', { z0: 1.06, z1: 1.12 }, (c, t, d) => { const s = t > d * .55; spr(c, s ? 'r_happy' : 'r_think', 640, GY + 40, 460, { alive: true, t, shadow: true, s: s ? lerp(1.08, 1, since(t, d * .55, .3)) : 1 }); cap(c, t, 'TUGBOAT COOK', 'GULF OF MEXICO'); }),
  (c, t, d) => { bgDraw(c, 'dock', lerp(1.0, 1.06, t / d), 0, 0); tug(c, 760, 470, 260, Math.sin(t * 1.2) * .02); counterBig(c, t, d, 0, 6000, ' / MONTH', 170, '#9dffc0', '$'); title(c, '4 WEEKS AT SEA · 4 WEEKS HOME', W / 2, 640, since(t, d * .5, .4), { size: 36, color: '#ffffff', stroke: '#0b1622' }); }]);
// 7 pay off house
P.push([scene('house', { z0: 1.06, z1: 1.0 }, (c, t, d) => { light(c, 640, 380, 400, '255,210,120', .25); big(c, t, 'ONE YEAR = HOUSE PAID', 160, '#ffe9a8'); })]);
// 8 training
P.push([(c, t, d) => { bgDraw(c, 'pool', lerp(1.0, 1.06, t / d), 0, 0); cap(c, t, 'SEA SURVIVAL TRAINING'); },
  (c, t, d) => { bgDraw(c, 'pool', 1.18, -60, 40, false, Math.sin(t * 1.4) * .5 * since(t, .2, .5)); water(c, 330, t, .65); spr(c, 'r_swim', 640, 760, 420, { alive: true, t, sway: 10 }); bubbles(c, t, 40); darkness(c, .55 * since(t, d * .3, .6), [[640, 420, 420, .8]]); cap(c, t, 'UPSIDE DOWN · IN THE DARK', 'AGAIN AND AGAIN'); }]);
// 9 the rule
P.push([scene('pool', { z0: 1.1, z1: 1.16 }, (c, t, d) => { tint(c, '5,15,30', .45); spr(c, 'r_think', 640, GY + 60, 440, { alive: true, t }); big(c, t, "DON'T LEAVE THE AIR", 170, '#ffe9a8', d * .45); title(c, 'AIR IS TIME', W / 2, 260, since(t, d * .75, .4), { size: 40, color: '#ffffff', stroke: '#0b1622' }); })]);
// 10 the Sea Mule
P.push([(c, t, d) => { bgDraw(c, 'dock', lerp(1.04, 1.1, t / d), -20, 0); tug(c, 820, 460, 300, Math.sin(t * 1.1) * .02); const x = lerp(80, 420, clamp(t / (d * .8))); spr(c, walk(t), x, GY + 30 + (t < d * .8 ? stepBob(t) : 0), 300, { face: 'R' }); cap(c, t, 'THE SEA MULE', '30 METRE TUGBOAT · 12 CREW · 1 COOK'); }]);
// 11 tour below deck
P.push([scene('galley', { z0: 1.0, z1: 1.08, px: 40 }, (c, t, d) => { spr(c, 'r_cook', 640, GY + 40, 420, { alive: true, t, shadow: true }); cap(c, t, 'THE GALLEY', '3 MEALS A DAY'); }),
  scene('office', { z0: 1.0, z1: 1.1, px: -40 }, (c, t, d) => { cap(c, t, "THE ENGINEER'S OFFICE"); label(c, t, 'TOOLBOX', 300, 610, .6); label(c, t, 'MATTRESS', 1040, 500, 1.4); label(c, t, 'TOILET NEXT DOOR', 640, 400, 2.2); })]);
// 12 the watch
P.push([scene('dock', { z0: 1.06, z1: 1.12 }, (c, t, d) => { spr(c, 'mom', 470, GY + 30, 400, { alive: true, t, face: 'R', shadow: true }); spr(c, 'r_think', 800, GY + 30, 410, { alive: true, t, ph: 1, shadow: true }); cap(c, t, 'A PRESENT FROM MOM'); }),
  (c, t, d) => { watchShot(c, t, d, null, 'REMEMBER THAT WATCH'); }]);
// 13 storm
P.push([(c, t, d) => { bgDraw(c, 'galley', 1.04, 0, 0); light(c, 640, 360, 500, '255,220,150', .15); cap(c, t, '3 EASY WEEKS'); },
  (c, t, d) => { c.save(); shake(c, t, 3); bgDraw(c, 'storm', 1.08, Math.sin(t * .7) * 15, Math.sin(t * 1.1) * 10); tug(c, 640, 470 + Math.sin(t * 1.6) * 25, 230, Math.sin(t * 1.6) * .22); rain(c, t); lightning(c, t, .3); c.restore(); cap(c, t, 'DAY 22', 'WAVES AS TALL AS A HOUSE'); }]);
// 14 bathtub joke
P.push([scene('galley', { z0: 1.06, z1: 1.1, tilt: (t) => Math.sin(t * 1.3) * .05 }, (c, t, d) => { spr(c, 'r_think', 640, GY + 40, 420, { alive: true, t, rot: Math.sin(t * 1.3) * -.05 }); cap(c, t, '"LIKE A BATHTUB TOY"'); })]);
// 15 4:30 toilet
P.push([scene('galley', { z0: 1.02, z1: 1.08, tilt: (t) => Math.sin(t * 1.3) * .04 }, (c, t, d) => { tint(c, '5,10,30', .5); const x = lerp(200, 1100, clamp(t / d)); spr(c, walk(t), x, GY + 30 + stepBob(t), 320, { face: 'R', rot: Math.sin(t * 1.3) * -.04 }); cap(c, t, '4:30 AM'); })]);
// 16 capsize
P.push([(c, t, d) => { c.save(); shake(c, t, 4); bgDraw(c, 'storm', 1.08, 0, 0); const r = Math.PI * ease(since(t, d * .15, d * .7)); tug(c, 640, 470 + r * 30, 260, Math.sin(t * 2) * .1 * (1 - r / Math.PI) + r); rain(c, t); lightning(c, t, .1); c.restore(); cap(c, t, 'THE BOAT TIPPED'); }]);
// 17 lights out, water roars in
P.push([(c, t, d) => { const r = Math.PI * ease(since(t, 0, d * .35)); bgDraw(c, 'office', 1.1, 0, 0, false, r); const wl = lerp(H + 40, 330, ease(since(t, d * .4, d * .5))); c.save(); shake(c, t, 6 * since(t, d * .4, .2)); water(c, wl, t, .65); bubbles(c, t, 60, 0, W, .7); c.restore(); darkness(c, since(t, d * .25, .05) * .85, [[640, 360, 520, .6]]); cap(c, t, 'THE LIGHTS WENT OUT'); }]);
// 18 corridor, air
P.push([(c, t, d) => { bgDraw(c, 'underwater_dark', lerp(1.0, 1.1, t / d), 0, 0); bubbles(c, t, 40); spr(c, 'r_swim', 640, lerp(820, 720, t / d), 380, { alive: true, t, sway: 10 }); darkness(c, .6, [[640, 420, 420, .9]]); },
  (c, t, d) => { c.save(); cam(c, t, d, 1.05, 1.1); bgDraw(c, 'office', 1.04, 0, 0, true); pocket(c, t, d, { wl: 470, dark: .75 }); c.restore(); big(c, t, 'AIR', 180, '#fff3c4', .2); }]);
// 19 shout echo
P.push([(c, t, d) => { c.save(); cam(c, t, d, 1.1, 1.16); bgDraw(c, 'office', 1.04, 0, 0, true); pocket(c, t, d, { pose: 'r_scared', wl: 520, dark: .8 }); c.restore(); for (let k = 0; k < 3; k++) { const p = since(t, .6 + k * .7, 1.2); if (p > 0 && p < 1) title(c, 'HELP!', W / 2 + (k - 1) * 260, 200 + k * 40, 1 - p, { size: 64 - k * 12, color: '#ffffff', stroke: '#0b1622', pop: false }); } }]);
// 20 office upside down
P.push([(c, t, d) => { bgDraw(c, 'office', lerp(1.0, 1.04, t / d), 0, 0, true); water(c, 450, t, .5); spr(c, 'r_swim', 640, 660, 420, { alive: true, t }); tint(c, '0,10,25', .35); cap(c, t, 'UPSIDE DOWN'); label(c, t, 'FLOOR', 640, 110, d * .35); label(c, t, 'AIR POCKET', 380, 280, d * .6); }]);
// 21 glass science
P.push([(c, t, d) => glassDiagram(c, t, d)]);
// 22 sinking + 4:41
P.push([(c, t, d) => { const hit = d * .55; bgDraw(c, 'seabed', 1.04, 0, 0); motes(c, t); const y = lerp(-150, 500, ease(clamp(t / hit))); c.save(); shake(c, t, t > hit ? 7 * (1 - since(t, hit, .8)) : 0); tug(c, 640, Math.min(y, 500), 240, Math.PI); if (t > hit) { const p = since(t, hit, 1); c.fillStyle = `rgba(190,170,130,${.5 * (1 - p)})`; c.beginPath(); c.ellipse(640, 600, 200 + 300 * p, 40 + 30 * p, 0, 0, 7); c.fill(); } c.restore(); },
  (c, t, d) => watchShot(c, t, d, '4:41 AM')]);
// 23 pressure
P.push([(c, t, d) => pressureDiagram(c, t, d), (c, t, d) => { c.save(); cam(c, t, d, 1.1, 1.18); bgDraw(c, 'office', 1.04, 0, 0, true); pocket(c, t, d, { pose: 'r_scared', wl: 540 }); c.restore(); cap(c, t, 'POP YOUR EARS', 'LIKE ON A PLANE'); }]);
// 24 swim out?
P.push([(c, t, d) => { bgDraw(c, 'underwater_dark', lerp(1.0, 1.25, eio(t / d)), 0, 0); motes(c, t); darkness(c, .5 + .3 * since(t, 0, d), [[640, 330, 300, .8]]); cap(c, t, 'SWIM FOR THE HATCH?'); },
  (c, t, d) => { c.save(); cam(c, t, d, 1.04, 1.08); bgDraw(c, 'office', 1.04, 0, 0, true); pocket(c, t, d, { pose: 'r_think', wl: 470 }); c.restore(); big(c, t, "DON'T LEAVE THE AIR", 160, '#ffe9a8'); }]);
// 25 cold
P.push([(c, t, d) => { c.save(); cam(c, t, d, 1.02, 1.06, -60); bgDraw(c, 'office', 1.04, 0, 0, true); pocket(c, t, d, { wl: 440, gx: 640, x: 560 }); c.restore(); cap(c, t, 'ENEMY 1: THE COLD'); thermo(c, t, d); }]);
// 26 mattress
P.push([(c, t, d) => { c.save(); cam(c, t, d, 1.04, 1.1); bgDraw(c, 'office', 1.04, 0, 0, true); const up = since(t, d * .35, d * .3); if (up < 1) pocket(c, t, d, { wl: 470, x: lerp(400, 640, clamp(t / (d * .35))), dark: false }); else { spr(c, 'r_lie', 640, 360, 200, { alive: true, t, sway: 2 }); water(c, 470, t, .5); } darkness(c, .8, [[660, 360, 380, 1]]); c.restore(); cap(c, t, 'THE MATTRESS', 'OUT OF THE WATER'); }]);
// 27 CO2
P.push([(c, t, d) => { c.save(); cam(c, t, d, 1.08, 1.14); bgDraw(c, 'office', 1.04, 0, 0, true); pocket(c, t, d, { lie: true, wl: 480, gy: 340 }); c.restore(); co2Bar(c, t, d, .1, .45); cap(c, t, 'ENEMY 2: HIS OWN BREATH'); title(c, 'HEADACHE → CONFUSION → BLACKOUT', W / 2, 650, since(t, d * .5, .5), { size: 30, color: '#ff8a6b', stroke: '#0b1622' }); }]);
// 28 do nothing
P.push([(c, t, d) => { c.save(); cam(c, t, d, 1.15, 1.25); bgDraw(c, 'office', 1.04, 0, 0, true); pocket(c, t, d, { lie: true, wl: 490, gy: 340, gr: 300 }); c.restore(); cap(c, t, 'LESS MOVING = LESS BREATHING', 'THE AIR LASTS LONGER'); }]);
// 29 silence
P.push([(c, t, d) => { bgDraw(c, 'underwater_dark', lerp(1.06, 1.0, t / d), 0, 0); motes(c, t); darkness(c, .75, [[640, 340, 380, .9]]); cap(c, t, 'ENEMY 3: THE SILENCE'); ['CAPTAIN?', 'CHIEF?', 'ANYONE?'].forEach((s, k) => { const p = since(t, d * .35 + k * 1.2, 1.4); if (p > 0 && p < 1) title(c, s, 360 + k * 280, 400 - k * 30, 1 - p, { size: 44, color: '#d0e4ff', stroke: '#0b1622', pop: false }); }); }]);
// 30 the deal
P.push([(c, t, d) => watchShot(c, t, d, null, 'ONE LOOK EVERY HOUR')]);
// 31 day one, thirst
P.push([(c, t, d) => { c.save(); cam(c, t, d, 1.06, 1.12); bgDraw(c, 'office', 1.04, 0, 0, true); pocket(c, t, d, { lie: true, wl: 480, gy: 340 }); c.restore(); cap(c, t, 'DAY 1'); title(c, '~3 DAYS WITHOUT WATER', W / 2, 640, since(t, d * .5, .5), { size: 36, color: '#ffe9a8', stroke: '#0b1622' }); }]);
// 32 night 2, lowest point
P.push([(c, t, d) => { c.save(); cam(c, t, d, 1.12, 1.22); bgDraw(c, 'office', 1.04, 0, 0, true); pocket(c, t, d, { lie: true, wl: 490, gy: 340, gr: 260, dark: .88 }); c.restore(); co2Bar(c, t, d, .55, .8); tint(c, '60,0,0', .12 + .08 * Math.sin(t * 2.4)); cap(c, t, 'NIGHT 2'); },
  (c, t, d) => { bgDraw(c, 'house', 1.06, 0, 0); tint(c, '10,15,35', .55); spr(c, 'mom', 640, GY + 30, 420, { alive: true, t, a: .7 * since(t, .3, 1) }); darkness(c, .5, [[640, 450, 420, .8]]); }]);
// 33 hammering
P.push([(c, t, d) => { bgDraw(c, 'seabed', 1.04, 0, 0); motes(c, t); tug(c, 640, 500, 240, Math.PI); for (let k = 0; k < 4; k++) { const tk = d * .3 + k * .9, p = since(t, tk, .7); if (p > 0 && p < 1) { c.save(); c.strokeStyle = `rgba(255,255,255,${1 - p})`; c.lineWidth = 4; c.beginPath(); c.arc(700, 520, 40 + 160 * p, 0, 7); c.stroke(); c.restore(); title(c, 'CLANG', 820, 420, 1 - p, { size: 46, color: '#ffffff', stroke: '#0b1622', pop: false }); } } cap(c, t, 'DAY 3', 'METAL ON METAL'); }]);
// 34 divers
P.push([(c, t, d) => { bgDraw(c, 'surface', lerp(1.0, 1.06, t / d), 0, 0); light(c, 900, 120, 300, '255,230,160', .2); cap(c, t, 'THE STORM PASSED'); },
  (c, t, d) => { bgDraw(c, 'seabed', 1.06, 0, 0); motes(c, t); tug(c, 760, 510, 220, Math.PI); spr(c, 'diver', lerp(900, 420, t / d), lerp(120, 380, t / d), 240, { mid: true, face: 'L' }); bubbles(c, t, 15, 300, 900); cap(c, t, 'A RECOVERY TEAM', 'NOT A RESCUE'); }]);
// 35 hammer back
P.push([(c, t, d) => { c.save(); cam(c, t, d, 1.06, 1.1); bgDraw(c, 'office', 1.04, 0, 0, true); const sw = Math.max(0, Math.sin(t * 5)); spr(c, 'r_hammer', 640, 690, 440, { rot: -sw * .25 }); water(c, 470, t, .5); if (sw > .95) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 4; c.beginPath(); c.arc(480, 300, 60, 0, 7); c.stroke(); } darkness(c, .75, [[620, 380, 400, 1]]); c.restore(); if (Math.sin(t * 5) > .9) title(c, 'BANG', 360, 260, 1, { size: 60, color: '#ffffff', stroke: '#0b1622', pop: false }); }]);
// 36 the light, grab
P.push([(c, t, d) => { bgDraw(c, 'underwater_dark', 1.08, 0, 0); motes(c, t); const x = lerp(1400, 900, ease(clamp(t / (d * .6)))); spr(c, 'diver', x, 380, 300, { mid: true, face: 'L' }); darkness(c, .85, [[x - 120, 380, 300, 1], [x - 400, 400, 200, .6]]); light(c, x - 140, 380, 260, '255,250,210', .25); },
  (c, t, d) => { bgDraw(c, 'underwater_dark', 1.12, 0, 0); spr(c, 'r_reach', 420, 600, 380, { alive: true, t, face: 'R' }); spr(c, 'diver', 860, 400, 300, { mid: true, face: 'L' }); water(c, 120, t, .35); darkness(c, .7, [[700, 400, 420, 1]]); light(c, 720, 400, 220, '255,250,210', .25); cap(c, t, 'HE GRABBED THE HAND'); }]);
// 37 scream
P.push([(c, t, d) => { c.save(); shake(c, t, 8 * (1 - since(t, .2, .8))); bgDraw(c, 'underwater_dark', 1.2, 0, 0); spr(c, 'diver', 760, 400, 420, { mid: true, face: 'L', rot: Math.sin(t * 20) * .05 * (1 - since(t, .2, 1)) }); spr(c, 'r_reach', 330, 680, 420, { face: 'R' }); darkness(c, .6, [[600, 400, 480, 1]]); c.restore(); big(c, t, 'SQUEEZE', 150, '#ffe9a8', d * .6); }]);
// 38 sixty hours
P.push([(c, t, d) => watchShot(c, t, d, '60 HOURS')]);
// 39 bends
P.push([(c, t, d) => sodaDiagram(c, t, d)]);
// 40 helmet, bell, chamber
P.push([(c, t, d) => { bgDraw(c, 'underwater_dark', lerp(1.04, 1.12, t / d), 0, 0); motes(c, t); spr(c, 'diver', lerp(700, 300, t / d), 360, 280, { mid: true, face: 'L' }); spr(c, 'r_swim', lerp(980, 580, t / d), 560, 300, { alive: true, t }); darkness(c, .5, [[lerp(600, 300, t / d), 380, 400, .9]]); cap(c, t, 'OUT THROUGH THE CORRIDORS'); },
  scene('chamber', { z0: 1.0, z1: 1.08 }, (c, t, d) => { spr(c, 'r_blanket', 640, GY + 30, 400, { alive: true, t, shadow: true }); cap(c, t, 'DECOMPRESSION CHAMBER', '2.5 DAYS'); })]);
// 41 the crew
P.push([(c, t, d) => { bgDraw(c, 'seabed', lerp(1.0, 1.08, t / d), 0, 0); motes(c, t); tug(c, 640, 490, 260, Math.PI); tint(c, '0,5,15', .35); cap(c, t, 'THE ONLY ONE'); }]);
// 42 house paid
P.push([scene('porch', { z0: 1.0, z1: 1.08 }, (c, t, d) => { spr(c, 'mom', 470, GY + 30, 400, { alive: true, t, face: 'R', shadow: true }); spr(c, 'r_happy', 820, GY + 30, 420, { alive: true, t, ph: 1, shadow: true, s: pop2(t, d * .5) }); big(c, t, 'PAID OFF', 150, '#9dffc0', d * .45); })]);
// 43 watch, 4:30
P.push([(c, t, d) => { bgDraw(c, 'bedroom', lerp(1.0, 1.1, t / d), 0, 0); tint(c, '5,10,30', .4); spr(c, 'r_lie', 400, 470, 150, { alive: true, t, sway: 2 }); light(c, 760, 430, 120, '90,255,150', .35); cap(c, t, '4:30 AM'); },
  (c, t, d) => watchShot(c, t, d, null, null)]);
// 44 CTA
P.push([(c, t, d) => { bgDraw(c, 'seabed', lerp(1.06, 1.0, t / d), 0, 0); motes(c, t); tug(c, 640, 500, 240, Math.PI); tint(c, '0,5,15', .3); big(c, t, 'WHERE NEXT?', 200, '#ffffff', .3); }]);
function pop2(t, at) { return t < at ? 1 : lerp(1.1, 1, since(t, at, .3)); }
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
const VID = 'air_video.mp4', OUT = 'rook_air_pocket.mp4';
if (!process.env.AUDIO_ONLY) {
  const N = Math.ceil(DUR * FPS); cur = 0;
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < N; f++) { frame(f / FPS); const b = cv.toBuffer('image/jpeg', 90); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (f % 1200 === 0) console.log('frame', f, '/', N); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
// music: tense track through the disaster, warm track from the rescue (paragraph 36) to the end
const M1 = AUD + 'music/' + fs.readdirSync(AUD + 'music').find(f => /investigations/i.test(f)), M2 = AUD + 'music/' + fs.readdirSync(AUD + 'music').find(f => /heartbreaking/i.test(f));
const turn = PARA[35][0];
const fc = `[1:a]aresample=48000,volume=1.5[v];[2:a]aresample=48000,atrim=0:${turn.toFixed(2)},afade=t=in:d=1.5,afade=t=out:st=${(turn - 2).toFixed(2)}:d=2,volume=0.06[m1];[3:a]aresample=48000,atrim=0:${(DUR - turn).toFixed(2)},afade=t=in:d=2,afade=t=out:st=${(DUR - turn - 2.5).toFixed(2)}:d=2.5,volume=0.06,adelay=${Math.round(turn * 1000)}|${Math.round(turn * 1000)}[m2];[v][m1][m2]amix=inputs=3:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VO, '-stream_loop', '-1', '-i', M1, '-stream_loop', '-1', '-i', M2, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
console.log('done', OUT, DUR.toFixed(1));
