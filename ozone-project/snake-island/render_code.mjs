import { fileURLToPath } from 'url';
// Raazdan — Snake Island, 100 % CODE-DRAWN (no AI images). Hero, snake, bird, island, jungle, boat, lighthouse, map: all procedural.
// Skills used: desi-stickman-shorts v2/v3 kit (hero rig, spring scarf, cel shading, canopy, water, cloud, atmos, title),
// lib/layered.mjs (voice-timed cuts, whip compositor, cam drift, impact/shake), directing-stickman-videos B8 grammar
// (wide → insert → result → reaction), claude-animation-skills/stick-figure (bright palette, thick ink, constant camera,
// impact = burst+shake+flash, hook in action on frame 1), map-route (route draws itself, pin drops with bounce).
// Run: PREVIEW=1 node render_code.mjs  (works without voice: placeholder 3.2 s shots)  |  node render_code.mjs (full)
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import * as L from '../../.claude/skills/desi-stickman-shorts/lib/layered.mjs';
const { K } = L; K.setStage(720, 1280, 1.5, 60);
const { W, H, SC, FPS } = K, { lerp, ease, eio, backOut, since, title, hash, clamp, noise, INK } = K;
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/'), AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(ROOT + '/ozone-project/snake-island');

const LEAD = .2, VOICE = 'narration.wav', HAVE = fs.existsSync(VOICE);
let DUR, cuts;
if (HAVE) ({ DUR, cuts } = L.timeline(VOICE, 'script.txt', LEAD, [2, 2, 2, 2, 2, 2, 2, 2]));
else { cuts = Array.from({ length: 16 }, (_, i) => [0, i * 3.2, (i + 1) * 3.2]); DUR = 16 * 3.2; }

// ---------------- palette ----------------
const GOLD = '#e9b52a', GOLD_D = '#a8741a', GOLD_L = '#ffe07a';
const cap = (c, t, a, b, col = '#ffe066', at = .12) => { title(c, a, W / 2, 180, since(t, at, .4), { size: 62, color: col }); if (b) title(c, b, W / 2, 266, since(t, at + .35, .4), { size: 40, color: '#ffffff' }); };

// ---------------- environments ----------------
function skyDay(c, t) { K.sky(c, '#4fa6e8', '#cfeefc', H * .5); K.sun(c, 560, 250, 40); K.cloud(c, 100, 210, .9, t); K.cloud(c, 480, 330, .6, t, { speed: 5 }); }
function islandShape(c, cx, by, s) { // rocky cone island with jungle cap
  const pts = [[-1, 0], [-.85, -.18], [-.6, -.35], [-.35, -.62], [-.1, -.8], [.15, -.75], [.4, -.55], [.62, -.4], [.85, -.2], [1, 0]];
  return () => { c.beginPath(); pts.forEach(([x, y], i) => { const X = cx + x * 300 * s, Y = by + y * 330 * s; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.closePath(); };
}
function island(c, cx, by, s, t, o = {}) {
  const d = o.depth ?? 0;
  K.cel(c, islandShape(c, cx, by, s), K.atmos('#8a7a66', d), { bbox: [cx - 300 * s, by - 330 * s, 600 * s, 330 * s], lw: 3 });
  for (let i = 0; i < 7; i++) K.canopy(c, cx + (-200 + i * 62) * s, by - (120 + 110 * Math.sin(i / 6 * Math.PI)) * s, 70 * s, 48 * s, K.atmos('#3f8f3a', d), t, { dab: 13 * s + 4 });
  if (o.lighthouse !== false) lighthouse(c, cx - 20 * s, by - 255 * s, .35 * s, t, { glow: o.glow });
  // foam ring
  c.save(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 4 * s; c.beginPath(); for (let x = -310; x <= 310; x += 10) { const X = cx + x * s, Y = by + 4 + Math.sin(x * .08 + t * 3) * 3 * s; x === -310 ? c.moveTo(X, Y) : c.lineTo(X, Y); } c.stroke(); c.restore();
}
function lighthouse(c, x, y, s, t, o = {}) { // base at (x,y)
  const body = () => { c.beginPath(); c.moveTo(x - 40 * s, y); c.lineTo(x - 26 * s, y - 260 * s); c.lineTo(x + 26 * s, y - 260 * s); c.lineTo(x + 40 * s, y); c.closePath(); };
  K.cel(c, body, '#f4f0e6', { bbox: [x - 40 * s, y - 260 * s, 80 * s, 260 * s], lw: 3 * Math.max(.6, s) });
  c.save(); body(); c.clip(); c.fillStyle = '#c8423a'; for (let k = 0; k < 3; k++) c.fillRect(x - 60 * s, y - (60 + k * 75) * s, 120 * s, 26 * s); c.restore();
  c.fillStyle = '#2b2a33'; c.fillRect(x - 34 * s, y - 272 * s, 68 * s, 12 * s);
  c.fillStyle = o.glow ? '#fff4b8' : '#9fd3e6'; c.fillRect(x - 22 * s, y - 318 * s, 44 * s, 46 * s); c.strokeStyle = INK; c.lineWidth = 2.5 * Math.max(.6, s); c.strokeRect(x - 22 * s, y - 318 * s, 44 * s, 46 * s);
  c.fillStyle = '#c8423a'; c.beginPath(); c.moveTo(x - 30 * s, y - 318 * s); c.lineTo(x, y - 350 * s); c.lineTo(x + 30 * s, y - 318 * s); c.closePath(); c.fill(); c.stroke();
  if (o.glow) L.light(c, x, y - 295 * s, 160 * s + 20, '255,240,170', .55 + .1 * Math.sin(t * 6));
  return [x, y - 295 * s];
}
function seaScene(c, t, o = {}) {
  skyDay(c, t); K.water(c, H * .52, t, { sunX: 560, far: '#7cc8e8', near: '#155f8f' });
  if (o.coast) { c.fillStyle = K.atmos('#5b8a4a', .7); K.ridge(c, H * .52, 22, K.atmos('#5b8a4a', .75), 2.4, 0, null); c.fillStyle = '#155f8f'; }
}
function jungle(c, t, o = {}) {
  K.sky(c, '#1f4a2a', '#4f8a3c', H);
  K.rays(c, 520, -40, t, '255,240,180', .1);
  for (let i = 0; i < 6; i++) K.canopy(c, 60 + i * 130, 260 + (i % 2) * 70, 150, 120, K.atmos('#2f6f2e', .45), t, { dab: 20 });
  K.fog(c, 620, 140, '200,230,190', .25);
  // trunks + vines
  for (const [x, w] of [[90, 46], [600, 60], [380, 30]]) { K.cel(c, () => { c.beginPath(); c.rect(x - w / 2, 300, w, H); }, '#5a3d2a', { bbox: [x - w / 2, 300, w, H] }); }
  c.save(); c.strokeStyle = '#3c6b2a'; c.lineWidth = 5; for (let i = 0; i < 5; i++) { const x = 70 + i * 150; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 40 + Math.sin(t + i) * 12, 220, x + 10, 380 + i * 30); c.stroke(); } c.restore();
  // ground + rocks
  c.fillStyle = '#3d5a2a'; c.fillRect(-60, o.gy ?? 1040, W + 120, H);
  for (let i = 0; i < 5; i++) K.cel(c, () => { c.beginPath(); c.ellipse(80 + i * 150, (o.gy ?? 1040) + 10, 70, 34, 0, Math.PI, 0); c.closePath(); }, '#7d7a6e', { bbox: [10 + i * 150, (o.gy ?? 1040) - 24, 140, 34] });
  K.grass(c, -20, W + 20, (o.gy ?? 1040) + 4, t, '#5f8f34', { h: 30 });
}
function sweat(c, x, y, s, t) { for (let k = 0; k < 2; k++) { const p = ((t * .9 + k * .5) % 1), xx = x + (k ? 1 : -1) * 34 * s, yy = y - 10 * s + p * 40 * s; c.save(); c.globalAlpha = 1 - p; c.fillStyle = '#bfe9ff'; c.strokeStyle = INK; c.lineWidth = 1.5 * s; c.beginPath(); c.moveTo(xx, yy - 8 * s); c.quadraticCurveTo(xx + 5 * s, yy, xx, yy + 4 * s); c.quadraticCurveTo(xx - 5 * s, yy, xx, yy - 8 * s); c.fill(); c.stroke(); c.restore(); } }

// ---------------- creatures ----------------
// Golden lancehead: tapered S-body along a path, scale pattern, arrow head, flicking tongue. strike 0..1 lunges the head forward.
function snake(c, x, y, s, t, o = {}) {
  const f = o.face ?? -1, N = 40, strike = o.strike || 0, len = 360 * s;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N; // 0 = head, 1 = tail
    const coil = (1 - strike * (1 - u)) ;
    const px = x + f * (-u * len * .7 * coil + strike * (1 - u) * 160 * s);
    const py = y + Math.sin(u * 9 + t * 2.2) * 34 * s * (u * .9 + .1) * (1 - strike * .7) - (1 - u) * strike * 40 * s + u * 20 * s;
    pts.push([px, py, lerp(20, 4, Math.pow(u, .8)) * s]);
  }
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  K.contact(c, x - f * len * .3, y + 46 * s, len * .5, .22);
  for (const [col, add] of [[INK, 5], [GOLD_D, 0], [GOLD, -4]]) for (let i = N; i > 0; i--) { const [x0, y0, w0] = pts[i], [x1, y1] = pts[i - 1]; c.strokeStyle = col; c.lineWidth = Math.max(1, w0 * 2 + add * s); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
  // diamond markings + belly highlight
  for (let i = 3; i < N - 2; i += 3) { const [px, py, w] = pts[i]; c.fillStyle = GOLD_D; c.beginPath(); c.moveTo(px - w * .6, py); c.lineTo(px, py - w * .6); c.lineTo(px + w * .6, py); c.lineTo(px, py + w * .6); c.fill(); }
  c.strokeStyle = GOLD_L; c.lineWidth = 3 * s; c.globalAlpha = .7; c.beginPath(); pts.slice(1, N - 4).forEach(([px, py, w], i) => i ? c.lineTo(px, py - w * .5) : c.moveTo(px, py - w * .5)); c.stroke(); c.globalAlpha = 1;
  // head (lance shape)
  const [hx, hy] = pts[0], ang = Math.atan2(pts[0][1] - pts[3][1], pts[0][0] - pts[3][0]);
  c.translate(hx, hy); c.rotate(ang);
  c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = 3.5 * s; c.beginPath(); c.moveTo(42 * s, 0); c.quadraticCurveTo(20 * s, -26 * s, -14 * s, -22 * s); c.quadraticCurveTo(-24 * s, 0, -14 * s, 22 * s); c.quadraticCurveTo(20 * s, 26 * s, 42 * s, 0); c.fill(); c.stroke();
  c.fillStyle = GOLD_D; c.beginPath(); c.ellipse(0, 8 * s, 22 * s, 8 * s, 0, 0, 7); c.fill();
  // eye (vertical slit), brow ridge
  c.fillStyle = '#fff36a'; c.beginPath(); c.ellipse(10 * s, -9 * s, 7 * s, 6 * s, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = INK; c.fillRect(9 * s, -14 * s, 2.6 * s, 10 * s);
  c.lineWidth = 3 * s; c.beginPath(); c.moveTo(0, -17 * s); c.lineTo(20 * s, -14 * s); c.stroke();
  // tongue flick or open mouth + fangs on strike
  if (strike > .3) { c.fillStyle = '#c2304a'; c.beginPath(); c.moveTo(42 * s, 0); c.lineTo(10 * s, 10 * s); c.lineTo(10 * s, 18 * s); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(34 * s, 3 * s); c.lineTo(30 * s, 16 * s); c.lineTo(28 * s, 4 * s); c.fill(); }
  else if ((t * 1.3) % 1 < .25) { c.strokeStyle = '#d0304a'; c.lineWidth = 2.5 * s; c.beginPath(); c.moveTo(42 * s, 0); c.lineTo(62 * s, 0); c.lineTo(70 * s, -5 * s); c.moveTo(62 * s, 0); c.lineTo(70 * s, 5 * s); c.stroke(); }
  c.restore();
}
function bird(c, x, y, s, t, o = {}) { // little songbird, flapping; face +1 right
  const f = o.face ?? 1, fl = o.dead ? 0 : Math.sin(t * 22), rot = o.rot || 0;
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(f, 1);
  c.fillStyle = '#8a5a34'; c.strokeStyle = INK; c.lineWidth = 3 * s;
  c.beginPath(); c.moveTo(-34 * s, 0); c.lineTo(-56 * s, -8 * s); c.lineTo(-54 * s, 8 * s); c.closePath(); c.fill(); c.stroke(); // tail
  c.beginPath(); c.ellipse(0, 0, 36 * s, 22 * s, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#f2c98a'; c.beginPath(); c.ellipse(6 * s, 8 * s, 22 * s, 11 * s, 0, 0, 7); c.fill();
  c.fillStyle = '#8a5a34'; c.beginPath(); c.arc(30 * s, -10 * s, 16 * s, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#f0a020'; c.beginPath(); c.moveTo(44 * s, -12 * s); c.lineTo(58 * s, -8 * s); c.lineTo(44 * s, -4 * s); c.closePath(); c.fill(); c.stroke();
  if (o.dead) { c.lineWidth = 2.5 * s; c.beginPath(); c.moveTo(29 * s, -17 * s); c.lineTo(37 * s, -9 * s); c.moveTo(37 * s, -17 * s); c.lineTo(29 * s, -9 * s); c.stroke(); }
  else { c.fillStyle = INK; c.beginPath(); c.arc(34 * s, -13 * s, 3.2 * s, 0, 7); c.fill(); }
  c.fillStyle = '#6a4024'; c.beginPath(); c.moveTo(-6 * s, -6 * s); c.quadraticCurveTo(-30 * s, -6 * s - 50 * fl * s, -4 * s, -6 * s - 58 * fl * s); c.quadraticCurveTo(10 * s, -30 * fl * s, 14 * s, -6 * s); c.closePath(); c.fill(); c.stroke();
  c.restore();
}

// ---------------- shots ----------------
const S = (draw, z0 = 1, z1 = 1.08, f0, f1, over) => (c, t, d) => { c.save(); L.cam(c, t, d, z0, z1, f0, f1); draw(c, t, d); c.restore(); over && over(c, t, d); K.vignette(c, .35); };
const face = (t1, t2, col2) => (c, t, d) => {
  c.save(); L.cam(c, t, d, 1.0, 1.06, [W / 2, H * .55]); jungle(c, t, { gy: 1500 });
  const sh = Math.sin(t * 40) * 2.5; // terrified tremble
  const r = K.hero(c, W / 2 + sh, 1690, 6, { t, mood: 'shock', look: [0, 0], id: 'face', light: -1, rim: '255,230,150' });
  sweat(c, r.head[0], r.head[1], 6, t);
  snake(c, 120, 1180 - 40 * ease(since(t, .3, 1)), .9, t, { face: 1 }); // the reason, creeping into frame
  c.restore();
  title(c, t1, W / 2, 190, 1, { size: 70, color: '#ffe066', pop: false });
  if (t2) title(c, t2, W / 2, 285, col2 ? backOut(since(t, d * .3, .4)) : 1, { size: 46, color: col2 || '#ffffff', pop: !!col2 });
  K.vignette(c, .4);
};
const mapCard = (c, t, d) => { // map-route style: coast, route draws, pin drops
  c.fillStyle = '#9fd6ee'; c.fillRect(-60, -60, W + 120, H + 120);
  for (let i = 0; i < 12; i++) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, i * 110 + 40); c.lineTo(W, i * 110 + 40); c.stroke(); }
  K.cel(c, () => { c.beginPath(); c.moveTo(-60, 300); c.bezierCurveTo(300, 360, 380, 520, 330, 700); c.bezierCurveTo(300, 860, 170, 1000, 40, 1400); c.lineTo(-60, 1400); c.closePath(); }, '#8cc56a', { bbox: [-60, 300, 440, 1100] });
  title(c, 'BRAZIL', 150, 520, since(t, 0, .4), { size: 50, color: '#ffffff' });
  const A = [300, 760], B = [560, 900], p = eio(since(t, .3, d * .5));
  c.save(); c.setLineDash([16, 12]); c.lineDashOffset = -t * 30; c.strokeStyle = '#e8434a'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(...A); c.lineTo(lerp(A[0], B[0], p), lerp(A[1], B[1], p)); c.stroke(); c.restore();
  K.cel(c, () => { c.beginPath(); c.ellipse(B[0], B[1], 42, 26, 0, 0, 7); }, '#5f8a3a', { bbox: [B[0] - 42, B[1] - 26, 84, 52] });
  const pin = backOut(since(t, .3 + d * .5, .5)); if (pin > 0) { c.save(); c.translate(B[0], B[1] - 30 - (1 - pin) * 200); c.fillStyle = '#e8434a'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(0, -40, 26, Math.PI * .85, Math.PI * .15); c.lineTo(0, 0); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -40, 9, 0, 7); c.fill(); c.restore(); }
  if (p > .5) title(c, '33 KM', (A[0] + B[0]) / 2 + 40, 790, since(t, .3 + d * .25, .4), { size: 56, color: '#ffe066' });
};
const strike = (c, t, d) => {
  const at = d * .35, p = ease(since(t, at, .18)), fall = ease(since(t, at + .15, .9));
  c.save(); L.shakeAt(c, t, at + .1, 14); L.cam(c, t, d, 1.08, 1.12, [W / 2, H * .55]); jungle(c, t);
  const bx = lerp(-60, W * .5, ease(clamp(t / at))), by = 430 + Math.sin(t * 9) * 10;
  bird(c, t < at + .15 ? bx : W * .5 + fall * 40, t < at + .15 ? by : lerp(430, 1010, fall), 1.4, t, { dead: t > at + .15, rot: fall * 2.6 });
  snake(c, W * .78, 960, 1.2, t, { face: -1, strike: t < at ? .15 * Math.sin(t * 3) ** 2 : p * (1 - since(t, at + .4, .5)) });
  c.restore();
  L.impact(c, t, at + .15, W * .5, 440);
  const fl = 1 - since(t, at + .15, .2); if (t > at + .15 && fl > 0) { c.fillStyle = `rgba(255,255,255,${fl * .6})`; c.fillRect(0, 0, W, H); }
  title(c, 'ZEHAR ITNA TEZ!', W / 2, 200, backOut(since(t, at + .3, .4)), { size: 72, color: '#ff6b4a' });
  K.vignette(c, .4);
};
const beam = (c, x, y, t) => { const a = t * 1.6; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(x, y, x + Math.cos(a) * 800, y); g.addColorStop(0, 'rgba(255,245,200,.65)'); g.addColorStop(1, 'rgba(255,245,200,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 800, y + Math.sin(a) * 90 - 70); c.lineTo(x + Math.cos(a) * 800, y + Math.sin(a) * 90 + 70); c.closePath(); c.fill(); c.restore(); };
const dusk = (c, t) => { K.sky(c, '#2a1748', '#c46a8a', H * .62); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${.3 + .5 * Math.abs(Math.sin(t * 2 + i))})`; c.fillRect(hash(i) * W, hash(i + 9) * H * .4, 2, 2); } K.water(c, H * .7, t, { far: '#6a4a8a', near: '#1a1838' }); };

const P = [
  // 0 hook: FRAME 1 = terrified hero + title (snake creeping in) → the island wide
  [face('YAHAN JAANA MANA HAI!', 'WAJAH: SAANP'),
   S((c, t) => { seaScene(c, t); island(c, W / 2, H * .62, 1.05, t); K.fog(c, H * .62, 50, '255,255,255', .25); }, 1.15, 1.0, [W / 2, H * .45], [W / 2, H * .5])],
  // 1 where: map route Brazil → 33 km, then nickname
  [S(mapCard, 1.0, 1.06),
   S((c, t) => { seaScene(c, t); island(c, W / 2, H * .62, 1.05, t); for (let i = 0; i < 6; i++) snake(c, 180 + i * 75, H * .5 - 40 * Math.sin(i), .18, t + i, { face: i % 2 ? 1 : -1 }); }, 1.0, 1.1, [W / 2, H * .5], [W / 2, H * .45], (c, t) => cap(c, t, 'SAANPON KA JAZEERA', ''))],
  // 2 sea rose → island cut off, snakes trapped
  [S((c, t, d) => { skyDay(c, t); c.fillStyle = '#c9b48a'; c.fillRect(-60, H * .6, W + 120, H); island(c, W / 2, H * .66, 1.0, t, { lighthouse: false }); const y = lerp(H * 1.0, H * .62, eio(since(t, .2, d * .7))); K.water(c, y, t, { far: '#5ab0d8', near: '#155f8f' }); }, 1.05, 1.0, [W / 2, H * .55], [W / 2, H * .55], (c, t) => cap(c, t, 'HAZARON SAAL PEHLE', 'SAMUNDAR UPAR AAYA')),
   S((c, t) => { jungle(c, t); for (let i = 0; i < 4; i++) snake(c, 180 + i * 140, 980 - (i % 2) * 90, .75, t + i * .7, { face: i % 2 ? 1 : -1 }); }, 1.0, 1.08, [W / 2, H * .65], [W / 2, H * .6], (c, t) => cap(c, t, 'HAMESHA KE LIYE QAID', ''))],
  // 3 golden lancehead insert (dark, spotlight) → "only here"
  [(c, t, d) => { c.save(); L.cam(c, t, d, 1.14, 1.0, [W / 2, H * .55]); jungle(c, t); c.restore(); L.tint(c, '5,15,5', .5); L.light(c, W / 2, H * .55, 380, '255,220,90', .28); c.save(); const k = backOut(since(t, 0, .6)); c.translate(W / 2, H * .55); c.scale(k, k); c.translate(-W / 2, -H * .55); snake(c, W * .3, H * .55, 1.7, t, { face: -1 }); c.restore(); cap(c, t, 'GOLDEN LANCEHEAD', ''); K.vignette(c, .5); },
   S((c, t) => { seaScene(c, t); island(c, W / 2, H * .66, 1.0, t); }, 1.0, 1.0, [W / 2, H / 2], [W / 2, H / 2], (c, t) => { title(c, 'SIRF', W / 2, 440, since(t, .1, .3), { size: 60, color: '#ffffff' }); title(c, 'ISI JAZEERE PAR', W / 2, 530, backOut(since(t, .4, .4)), { size: 70, color: '#ffe066' }); })],
  // 4 no mice, only birds → strike
  [S((c, t, d) => { jungle(c, t); bird(c, lerp(-80, W * .55, clamp(t / d)), 420 + Math.sin(t * 9) * 12, 1.2, t); bird(c, lerp(W + 60, W * .2, clamp(t / d)), 300, .8, t + .3, { face: -1 }); snake(c, W * .72, 960, 1.0, t, { face: -1 }); const xa = since(t, .2, .3); if (xa > 0) { c.save(); c.globalAlpha = xa; c.fillStyle = '#9a9a9a'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.ellipse(140, 1000, 26, 16, 0, 0, 7); c.fill(); c.stroke(); c.strokeStyle = '#e8434a'; c.lineWidth = 9; c.beginPath(); c.moveTo(100, 960); c.lineTo(180, 1040); c.moveTo(180, 960); c.lineTo(100, 1040); c.stroke(); c.restore(); } }, 1.04, 1.08, [W / 2, H * .55], [W / 2, H * .55], (c, t) => cap(c, t, 'CHOOHE NAHI...', 'SIRF PARINDE')),
   strike],
  // 5 navy ban → hero on the patrol boat, scientists only
  [S((c, t) => { seaScene(c, t); island(c, W * .3, H * .6, .55, t, { depth: .4 }); const bx = W * .62, by = H * .66 + Math.sin(t * 1.5) * 6; K.cel(c, () => { c.beginPath(); c.moveTo(bx - 170, by); c.lineTo(bx + 190, by); c.lineTo(bx + 150, by + 60); c.lineTo(bx - 150, by + 60); c.closePath(); }, '#8d96a3', { bbox: [bx - 170, by, 360, 60] }); K.cel(c, () => { c.beginPath(); c.rect(bx - 60, by - 70, 110, 70); }, '#b7bec8', { bbox: [bx - 60, by - 70, 110, 70] }); c.fillStyle = '#fff'; c.fillRect(bx - 150, by + 18, 300, 8); c.fillStyle = '#1d6a3a'; c.fillRect(bx + 100, by - 120, 4, 120); c.fillStyle = '#2a9a4a'; c.fillRect(bx + 104, by - 120, 40, 26); }, 1.0, 1.08, [W / 2, H * .55], [W * .55, H * .55], (c, t) => cap(c, t, 'BRAZIL NAVY KI PABANDI', '')),
   S((c, t) => { seaScene(c, t); island(c, W * .5, H * .5, .5, t, { depth: .4 }); c.fillStyle = '#7d8693'; c.fillRect(-60, 1040, W + 120, 300); c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(-60, 930); c.lineTo(W + 60, 930); c.stroke(); for (let x = 20; x < W; x += 90) { c.beginPath(); c.moveTo(x, 930); c.lineTo(x, 1040); c.stroke(); } K.hero(c, W * .36, 1110, 1.9, { t, mood: 'worry', id: 'deck', look: [1, -.5] }); K.hero(c, W * .7, 1110, 1.9, { t, face: -1, mood: 'calm', id: 'sci', scarf: false, skin: '#f6e3c8', helmet: '#f4f4f4' }); }, 1.1, 1.16, [W / 2, H * .6], [W / 2, H * .62], (c, t) => cap(c, t, 'SIRF SCIENTISTS', 'KHAAS IJAZAT SE'))],
  // 6 lighthouse legend → runs by itself
  [S((c, t) => { dusk(c, t); island(c, W / 2, H * .72, 1.1, t, { depth: .2, lighthouse: false }); const [lx, ly] = lighthouse(c, W / 2 - 22, H * .72 - 280, 1.0, t, { glow: true }); }, 1.0, 1.1, [W / 2, H * .5], [W / 2, H * .4], (c, t) => { L.tint(c, '20,0,40', .15); cap(c, t, 'KAHA JATA HAI...', 'AAKHRI NIGRAN WAPAS NAHI GAYA', '#d9c2ff'); }),
   S((c, t) => { dusk(c, t); island(c, W / 2, H * .8, 1.3, t, { depth: .2, lighthouse: false }); const [lx, ly] = lighthouse(c, W / 2, H * .8 - 330, 1.25, t, { glow: true }); beam(c, lx, ly, t); }, 1.12, 1.18, [W / 2, H * .35], [W / 2, H * .35], (c, t) => cap(c, t, 'AAJ KHUD BAKHUD', 'CHALTA HAI'))],
  // 7 the question + one-word comment ask (callback to frame 1)
  [S((c, t) => { dusk(c, t); island(c, W / 2, H * .74, 1.0, t, { glow: true }); }, 1.06, 1.0, [W / 2, H * .5], [W / 2, H * .5], (c, t) => { title(c, 'Rs 1,00,000', W / 2, 460, backOut(since(t, .2, .4)), { size: 110, color: '#9dffc0' }); cap(c, t, 'EK RAAT YAHAN?', ''); }),
   face('EK RAAT GUZAARENGE?', 'COMMENT: HAAN / NAHI', '#9dffc0')],
];
const TR = ['whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut'];
const flat = P.flat();
if (flat.length !== cuts.length) throw new Error(`shots ${flat.length} vs cuts ${cuts.length}`);
const SHOTS = cuts.map(([, a, b], i) => ({ a, b: i === cuts.length - 1 ? DUR : b, tr: TR[i] || 'cut', f: (c, t, d) => { flat[i](c, t, d); K.paper(c); } }));
const comp = L.compositor(SHOTS, SC);
console.log('shots', SHOTS.length, 'dur', DUR.toFixed(1), HAVE ? '' : '(placeholder timing, no voice yet)');

if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); SHOTS.forEach((s, k) => { for (const q of [.15, .7]) { const t = lerp(s.a, s.b, q); comp.setCur(k); comp.frame(t); fs.writeFileSync(`prev/${String(k).padStart(2, '0')}_${q}.jpg`, comp.cv.toBuffer('image/jpeg', 70)); } }); process.exit(0); }
if (!HAVE) throw new Error('no narration.wav yet');
const VID = 'v.mp4', OUT = 'snake_island_short.mp4', N = Math.ceil(DUR * FPS);
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) { const b = comp.frame(f / FPS).toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (f % 900 === 0) console.log('frame', f, '/', N); }
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';
const fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.5,afade=t=out:st=${(DUR - 1.5).toFixed(2)}:d=1.5,volume=0.045[m];[v][m]amix=inputs=2:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
fs.rmSync(VID); console.log('done', OUT, DUR.toFixed(1));
