// stickfx.mjs — Desi Stickman / Rook Survive shared animation kit (v2)
// Usage: import * as K from '<skill>/lib/stickfx.mjs'; K.setStage(720,1280,1.5,30)  (logical size, scale, fps)
import { createRequire } from 'module';
const require = createRequire(new URL('../../../../skills/directing-stickman-videos/package.json', import.meta.url));
const { createCanvas } = require('@napi-rs/canvas');
export { createCanvas };
export let W = 720, H = 1280, SC = 1.5, FPS = 30;
export function setStage(w, h, sc = 1.5, fps = 30) { W = w; H = h; SC = sc; FPS = fps; GRAIN = null; }
// ---------- math ----------
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const eio = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const backOut = t => { t = clamp(t); const s = 1.9; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };
export const elastic = t => { t = clamp(t); return t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (2 * Math.PI / 3)) + 1; };
export const since = (lt, b, d = .5) => clamp((lt - b) / d);
export function hash(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
export function noise(t, s = 0) { return Math.sin(t * 1.3 + s) * .5 + Math.sin(t * 2.7 + s * 1.7) * .3 + Math.sin(t * 4.1 + s * 2.3) * .2; }
export function hex(h) { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); }
export function mix(a, b, t) { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(t))).toString(16).padStart(2, '0')).join(''); }
// pose keyframes with anticipation/overshoot: keys = [[t, {a:..}, easeFn?], ...]
export function keys(lt, ks) {
  if (lt <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (lt < ks[i][0]) {
    const [t0, p0] = ks[i - 1], [t1, p1, ef] = ks[i]; const u = (ef || eio)((lt - t0) / (t1 - t0));
    const o = {}; for (const k in p1) o[k] = Array.isArray(p1[k]) ? p1[k].map((v, j) => lerp((p0[k] || p1[k])[j], v, u)) : lerp(p0[k] ?? p1[k], p1[k], u); return { ...p0, ...o };
  }
  return ks[ks.length - 1][1];
}
export const INK = '#1b1410';

// ---------- FX ----------
export function glow(c, x, y, r, rgb, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
export function fog(c, y, h, rgb, a) { const g = c.createLinearGradient(0, y - h, 0, y + h); g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(.5, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(-50, y - h, W + 100, h * 2); }
export function rays(c, x, y, t, rgb = '255,220,170', a = .12, n = 9) {
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) { const ang = Math.PI * .55 + (i / n) * Math.PI * .9 + Math.sin(t * .3 + i) * .02, w = .03 + hash(i) * .04; c.fillStyle = `rgba(${rgb},${a * (0.5 + hash(i + 3) * .5)})`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(ang - w) * 2000, y + Math.sin(ang - w) * 2000); c.lineTo(x + Math.cos(ang + w) * 2000, y + Math.sin(ang + w) * 2000); c.closePath(); c.fill(); }
  c.restore();
}
export function vignette(c, a = .55) { const g = c.createRadialGradient(W / 2, H * .48, H * .28, W / 2, H * .5, H * .78); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
let GRAIN = null; function makeGrain() { const g = createCanvas(W, H), x = g.getContext('2d'); for (let i = 0; i < 14000; i++) { x.fillStyle = hash(i) > .5 ? 'rgba(0,0,0,.5)' : 'rgba(255,255,255,.5)'; x.fillRect(hash(i + 1) * W, hash(i + 2) * H, 1.4, 1.4); } return g; }
export function paper(c) { if (!GRAIN) GRAIN = makeGrain(); c.globalAlpha = .06; c.drawImage(GRAIN, 0, 0, W, H); c.globalAlpha = 1; }
export function cam(c, z, cx = W / 2, cy = H / 2, dx = 0, dy = 0, rot = 0) { c.translate(cx + dx, cy + dy); c.rotate(rot); c.scale(z, z); c.translate(-cx, -cy); }
export function shake(c, t, amt) { if (amt > 0.05) c.translate(noise(t * 30, 1) * amt, noise(t * 30, 9) * amt); }
export function contact(c, x, y, w, a = .28) { c.save(); c.fillStyle = `rgba(30,10,10,${a})`; c.beginPath(); c.ellipse(x, y, w, w * .22, 0, 0, 7); c.fill(); c.restore(); }
export function ridge(c, y, amp, col, seed, off = 0, line = 'rgba(40,10,10,.35)') {
  c.beginPath(); c.moveTo(-60, H + 60);
  for (let x = -60; x <= W + 60; x += 8) c.lineTo(x, y - amp * (.6 * Math.sin((x + off) * .006 + seed) + .4 * Math.sin((x + off) * .017 + seed * 2.1)));
  c.lineTo(W + 60, H + 60); c.closePath(); c.fillStyle = col; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = 2; c.stroke(); }
}
export function sky(c, top, bot, y1 = H * .6) { const g = c.createLinearGradient(0, 0, 0, y1); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; c.fillRect(-60, -60, W + 120, H + 120); }
export function sun(c, x, y, r, col = '#fff1d6') { glow(c, x, y, r * 6, '255,200,140', .35); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
export function volcano(c, x, y, s, col = '#6a4a5a') { // Ol Doinyo Lengai silhouette
  c.fillStyle = col; c.beginPath(); c.moveTo(x - 260 * s, y); c.quadraticCurveTo(x - 90 * s, y - 170 * s, x - 30 * s, y - 300 * s); c.lineTo(x + 25 * s, y - 300 * s); c.quadraticCurveTo(x + 100 * s, y - 160 * s, x + 280 * s, y); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(x - 30 * s, y - 300 * s); c.lineTo(x + 25 * s, y - 300 * s); c.lineTo(x + 40 * s, y - 250 * s); c.lineTo(x + 5 * s, y - 265 * s); c.lineTo(x - 15 * s, y - 240 * s); c.lineTo(x - 45 * s, y - 260 * s); c.closePath(); c.fill();
}
// red lake surface with salt crust patches and shimmer
export function lake(c, y0, t, o = {}) {
  const g = c.createLinearGradient(0, y0, 0, H); g.addColorStop(0, o.far || '#d0483c'); g.addColorStop(.5, o.mid || '#b8282f'); g.addColorStop(1, o.near || '#8e1a26');
  c.fillStyle = g; c.fillRect(-60, y0, W + 120, H - y0 + 60);
  c.strokeStyle = 'rgba(40,0,0,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-60, y0); c.lineTo(W + 60, y0); c.stroke();
  // salt crust islands (perspective)
  for (let i = 0; i < (o.crust ?? 14); i++) {
    const py = y0 + 20 + Math.pow(hash(i + 3), 1.6) * (H - y0), sc = (py - y0) / (H - y0) + .15;
    const px = ((hash(i + 7) * W * 1.4 - (o.pan || 0) * sc) % (W * 1.4) + W * 1.4) % (W * 1.4) - W * .2;
    c.fillStyle = 'rgba(245,232,222,.85)'; c.beginPath(); c.ellipse(px, py, 60 * sc * (0.6 + hash(i)), 10 * sc, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(120,60,60,.35)'; c.lineWidth = 1.2; c.stroke();
  }
  // shimmer
  c.strokeStyle = 'rgba(255,190,170,.35)'; c.lineWidth = 2;
  for (let i = 0; i < 18; i++) { const py = y0 + 15 + hash(i + 40) * (H - y0), w = 20 + hash(i) * 40, px = (hash(i + 50) * W + Math.sin(t + i) * 12); c.globalAlpha = .4 + .4 * Math.sin(t * 2 + i); c.beginPath(); c.moveTo(px, py); c.lineTo(px + w, py); c.stroke(); }
  c.globalAlpha = 1;
}
export function reeds(c, x, y, s, t, blur = 0, col = '#3b2a1e') {
  c.save(); if (blur) c.filter = `blur(${blur}px)`;
  c.strokeStyle = col; c.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const bx = x + (i - 4) * 14 * s, sw = Math.sin(t * 1.4 + i) * 8 * s; c.lineWidth = (5 - i % 3) * s; c.beginPath(); c.moveTo(bx, y); c.quadraticCurveTo(bx + sw * .5, y - 120 * s, bx + sw, y - (180 + hash(i) * 80) * s); c.stroke(); }
  c.restore();
}

// ---------- spring scarf (verlet) ----------
export const SPR = {};
export function scarfSim(id, ax, ay, t, wind) {
  let s = SPR[id];
  const N = 7, L = 9;
  if (!s || Math.abs(t - s.t) > 0.2) { s = SPR[id] = { t, p: Array.from({ length: N }, (_, i) => [ax - i * L, ay + i * 2]), q: null }; s.q = s.p.map(v => v.slice()); for (let k = 0; k < 40; k++) step(s, ax, ay, wind, 1 / FPS, N, L, t); }
  else step(s, ax, ay, wind, Math.max(1 / FPS, t - s.t), N, L, t);
  s.t = t; return s.p;
}
export function step(s, ax, ay, wind, dt, N, L, t) {
  const sub = 3; dt /= sub;
  for (let k = 0; k < sub; k++) {
    for (let i = 1; i < N; i++) {
      const p = s.p[i], q = s.q[i], vx = (p[0] - q[0]) * .96, vy = (p[1] - q[1]) * .96;
      q[0] = p[0]; q[1] = p[1];
      p[0] += vx + (wind + noise(t * 3, i) * wind * .6) * dt * dt * 60;
      p[1] += vy + 260 * dt * dt * 60 * .08 + noise(t * 4, i + 5) * 30 * dt * dt * 60 * .08;
    }
    s.p[0] = [ax, ay]; s.q[0] = [ax, ay];
    for (let it = 0; it < 4; it++) for (let i = 1; i < N; i++) { const a = s.p[i - 1], b = s.p[i], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, f = (d - L) / d; if (i > 1) { a[0] += dx * f * .5; a[1] += dy * f * .5; b[0] -= dx * f * .5; b[1] -= dy * f * .5; } else { b[0] -= dx * f; b[1] -= dy * f; } }
  }
}

// ---------- character v2 ----------
// tapered segment
export function seg(c, x1, y1, x2, y2, w1, w2) {
  const a = Math.atan2(y2 - y1, x2 - x1), nx = Math.sin(a), ny = -Math.cos(a);
  c.beginPath(); c.moveTo(x1 + nx * w1, y1 + ny * w1); c.lineTo(x2 + nx * w2, y2 + ny * w2); c.lineTo(x2 - nx * w2, y2 - ny * w2); c.lineTo(x1 - nx * w1, y1 - ny * w1); c.closePath(); c.fill();
  c.beginPath(); c.arc(x2, y2, w2, 0, 7); c.fill();
}
export function limb2(c, x, y, a1, l1, a2, l2, f, w0, w1, w2) {
  const kx = x + f * Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1, ex = kx + f * Math.sin(a1 + a2) * l2, ey = ky + Math.cos(a1 + a2) * l2;
  c.beginPath(); c.arc(x, y, w0, 0, 7); c.fill(); seg(c, x, y, kx, ky, w0, w1); seg(c, kx, ky, ex, ey, w1, w2); return [ex, ey, kx, ky];
}
/** hero v2 — feet at (x,y). o: face, t, arms{f,b}, legs{f,b}, crouch, lean, mood, look, squash, rim (rgb of key light), light (dir -1 left/+1 right), id */
export function hero(c, x, y, s, o = {}) {
  const f = o.face ?? 1, t = o.t || 0, id = o.id || 'h';
  const sq = o.squash || 0; // + = squash (wider/shorter)
  c.save(); c.translate(x, y); c.scale(1 + sq * .12, 1 - sq * .12);
  if (o.shadow !== false) contact(c, 0, 0, 34 * s, .3);
  const breath = noise(t * .8, id.length) * 1.2 * s;
  const cr = o.crouch || 0, lean = o.lean || 0;
  const hipY = -76 * s + cr * 28 * s + breath * .3;
  const neck = [f * lean * 22 * s, hipY - 66 * s + breath];
  const tilt = (o.tilt || 0) + noise(t * .6, 3) * .03;
  const head = [neck[0] + f * Math.sin(tilt) * 30 * s, neck[1] - Math.cos(tilt) * 30 * s];
  const Lg = o.legs || {}, A = o.arms || {};
  const lf = Lg.f || [.16 + cr * .9, -cr * 1.9], lb = Lg.b || [-.14 + cr * .5, -cr * 1.3];
  const af = A.f || [.18 + noise(t * .7, 2) * .04, .3], ab = A.b || [-.12, .28];
  const sh = [neck[0], neck[1] + 11 * s];
  const LW = 4.2 * s;
  // back limbs (slightly lighter ink for depth)
  c.fillStyle = '#3d322c';
  limb2(c, 0, hipY, lb[0], 39 * s, lb[1], 38 * s, f, LW * 1.15, LW * .95, LW * .8);
  const hb = limb2(c, sh[0], sh[1], ab[0], 32 * s, ab[1], 30 * s, f, LW, LW * .85, LW * .7);
  // torso (tapered)
  c.fillStyle = INK; seg(c, 0, hipY, neck[0], neck[1], LW * 1.25, LW * 1.1);
  const ff = limb2(c, 0, hipY, lf[0], 39 * s, lf[1], 38 * s, f, LW * 1.15, LW * .95, LW * .8);
  // feet
  for (const [ex, ey, col] of [[ff[0], ff[1], INK]]) { c.fillStyle = col; c.beginPath(); c.ellipse(ex + f * 5 * s, ey - 1 * s, 8 * s, 4 * s, 0, 0, 7); c.fill(); }
  const hf = limb2(c, sh[0], sh[1], af[0], 32 * s, af[1], 30 * s, f, LW, LW * .85, LW * .7);
  // hands
  c.fillStyle = INK; c.beginPath(); c.arc(hf[0], hf[1], 5.2 * s, 0, 7); c.fill(); c.fillStyle = '#3d322c'; c.beginPath(); c.arc(hb[0], hb[1], 5 * s, 0, 7); c.fill();
  // rim light on limbs (toward light)
  const ld = o.light ?? -1, rim = o.rim || '255,210,170';
  c.strokeStyle = `rgba(${rim},.55)`; c.lineWidth = 1.4 * s; c.lineCap = 'round';
  c.beginPath(); c.moveTo(ld * 3 * s, hipY); c.lineTo(neck[0] + ld * 3 * s, neck[1] + 6 * s); c.stroke();
  // scarf (spring)
  const wind = (o.wind ?? 30) * -f;
  const anchor = [x + (neck[0] - f * 6 * s) * (1 + sq * .12), y + (neck[1] + 4 * s) * (1 - sq * .12)];
  const pts = o.scarf === false ? null : scarfSim(id, anchor[0], anchor[1], t, wind);
  c.restore();
  // draw scarf in world coords
  if (pts) {
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = INK; c.lineWidth = 11 * s * .62 + 3; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
  c.strokeStyle = '#1e8a4a'; c.lineWidth = 11 * s * .62; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.2 * s; c.setLineDash([3 * s, 9 * s]); c.stroke(); c.setLineDash([]);
  c.restore();
  }
  c.save(); c.translate(x, y); c.scale(1 + sq * .12, 1 - sq * .12);
  // collar wrap
  if (o.scarf !== false) {
  c.fillStyle = '#1e8a4a'; c.strokeStyle = INK; c.lineWidth = 2.4 * s; c.beginPath(); c.roundRect(neck[0] - 15 * s, neck[1] - 4 * s, 30 * s, 11 * s, 5 * s); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.fillRect(neck[0] - 3 * s, neck[1] - 3 * s, 6 * s, 9 * s);
  }
  // head with squash + rim
  const [hx, hy] = head, hs = 1 + (o.headPop || 0);
  c.save(); c.translate(hx, hy); c.scale(hs * (1 + sq * .1), hs * (1 - sq * .1));
  c.fillStyle = o.skin || '#fdf6e6'; c.lineWidth = 2.8 * s; c.strokeStyle = INK; c.beginPath(); c.arc(0, 0, 27 * s, 0, 7); c.fill(); c.stroke();
  c.fillStyle = 'rgba(190,140,110,.18)'; c.beginPath(); c.arc(-ld * 6 * s, 4 * s, 22 * s, 0, 7); c.fill();          // soft form shadow (away from light)
  c.strokeStyle = `rgba(${rim},.9)`; c.lineWidth = 2.6 * s; c.beginPath(); c.arc(0, 0, 23.5 * s, ld > 0 ? -1.2 : Math.PI + .2, ld > 0 ? .2 : Math.PI + 1.6); c.stroke(); // rim
  // face
  const mood = o.mood || 'calm', lk = o.look || [0, 0];
  const sacc = [Math.round(noise(t * .5, 7) * 1.5) * .6, 0];
  const ex = f * 7 * s + (lk[0] + sacc[0]) * 3 * s, ey = -2 * s + lk[1] * 3 * s;
  const blink = (t + hash(id.length) * 3) % 3.6 < .12;
  c.fillStyle = INK; c.strokeStyle = INK;
  for (const dx of [-8, 8]) {
    const qx = ex + dx * s;
    if (blink) { c.lineWidth = 2.5 * s; c.beginPath(); c.moveTo(qx - 4 * s, ey); c.lineTo(qx + 4 * s, ey); c.stroke(); }
    else if (mood === 'shock') { c.fillStyle = '#fff'; c.beginPath(); c.arc(qx, ey, 5.6 * s, 0, 7); c.fill(); c.lineWidth = 2 * s; c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(qx + lk[0] * 1.5 * s, ey + lk[1] * 1.5 * s, 2.6 * s, 0, 7); c.fill(); }
    else { c.beginPath(); c.ellipse(qx, ey, 3 * s, 4 * s, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(qx + 1 * s, ey - 1.5 * s, 1 * s, 0, 7); c.fill(); c.fillStyle = INK; }
  }
  c.lineWidth = 2.5 * s;
  if (mood === 'worry' || mood === 'pain') { c.beginPath(); c.moveTo(ex - 13 * s, ey - 10 * s); c.lineTo(ex - 5 * s, ey - 8 * s); c.moveTo(ex + 13 * s, ey - 10 * s); c.lineTo(ex + 5 * s, ey - 8 * s); c.stroke(); }
  c.beginPath();
  if (mood === 'shock') { c.ellipse(ex, ey + 13 * s, 4.5 * s, 6 * s, 0, 0, 7); c.fill(); }
  else if (mood === 'happy') { c.arc(ex, ey + 6 * s, 7 * s, .2, Math.PI - .2); c.stroke(); }
  else if (mood === 'pain') { c.moveTo(ex - 6 * s, ey + 13 * s); for (let i = 1; i <= 4; i++) c.lineTo(ex - 6 * s + i * 3 * s, ey + 13 * s + (i % 2 ? -2 : 2) * s); c.stroke(); }
  else if (mood === 'worry') { c.arc(ex, ey + 17 * s, 6 * s, Math.PI + .4, -.4); c.stroke(); }
  else if (mood === 'wow') { c.arc(ex, ey + 12 * s, 3.5 * s, 0, 7); c.stroke(); }
  else { c.moveTo(ex - 5 * s, ey + 11 * s); c.quadraticCurveTo(ex, ey + 14 * s, ex + 5 * s, ey + 11 * s); c.stroke(); }
  if (o.helmet) { c.fillStyle = o.helmet; c.strokeStyle = INK; c.lineWidth = 2.6 * s; c.beginPath(); c.arc(0, -4 * s, 28.5 * s, Math.PI * 1.02, -0.02); c.closePath(); c.fill(); c.stroke(); c.fillRect(-32 * s, -7 * s, 64 * s, 5 * s); c.strokeRect(-32 * s, -7 * s, 64 * s, 5 * s);
    if (o.lamp) { c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(f * 16 * s, -18 * s, 5 * s, 0, 7); c.fill(); c.stroke(); } }
  if (o.blush) { c.fillStyle = 'rgba(240,120,120,.35)'; c.beginPath(); c.ellipse(ex - 14 * s, ey + 8 * s, 5 * s, 3 * s, 0, 0, 7); c.ellipse(ex + 14 * s, ey + 8 * s, 5 * s, 3 * s, 0, 0, 7); c.fill(); }
  c.restore();
  c.restore();
  return { hand: [x + hf[0], y + hf[1]], head: [x + hx, y + hy] };
}

// ---------- props ----------
export function flamingo(c, x, y, s, t, o = {}) {
  const f = o.face ?? 1, stone = o.stone || 0, ph = o.ph || 0;
  const pink = mix('#f58aa0', '#e9e4dc', stone), dark = mix('#e0607e', '#bfb8ad', stone), beak = mix('#222', '#9a948a', stone);
  c.save(); c.translate(x, y); c.scale(f * s, s); c.strokeStyle = mix('#7a2e3e', '#6d675f', stone); c.lineCap = 'round'; c.lineJoin = 'round';
  const bob = stone ? 0 : Math.sin(t * 2 + ph) * 2;
  // legs
  c.lineWidth = 3.2; c.strokeStyle = mix('#e0607e', '#a8a196', stone);
  if (o.oneLeg) { c.beginPath(); c.moveTo(0, -70); c.lineTo(2, 0); c.stroke(); c.beginPath(); c.moveTo(0, -70); c.lineTo(-14, -48); c.lineTo(2, -40); c.stroke(); }
  else { c.beginPath(); c.moveTo(-4, -70); c.lineTo(-8, 0); c.moveTo(4, -70); c.lineTo(10, -36); c.lineTo(6, 0); c.stroke(); }
  // body
  c.strokeStyle = mix('#7a2e3e', '#6d675f', stone); c.lineWidth = 2.4;
  c.fillStyle = pink; c.beginPath(); c.ellipse(0, -84 + bob, 34, 20, -.15, 0, 7); c.fill(); c.stroke();
  c.fillStyle = dark; c.beginPath(); c.moveTo(-30, -80 + bob); c.quadraticCurveTo(-8, -98 + bob, 18, -86 + bob); c.quadraticCurveTo(-6, -76 + bob, -30, -80 + bob); c.fill();
  // neck S + head (down if feeding)
  const feed = o.feed ? (Math.sin(t * 1.2 + ph) * .5 + .5) : 0;
  c.lineWidth = 9; c.strokeStyle = mix('#7a2e3e', '#6d675f', stone);
  const hx = lerp(30, 40, feed), hy = lerp(-160, -30, feed) + bob;
  c.beginPath(); c.moveTo(24, -92 + bob); c.bezierCurveTo(48, -110 + bob, lerp(4, 60, feed), lerp(-130, -80, feed) + bob, hx, hy); c.stroke();
  c.lineWidth = 6; c.strokeStyle = pink; c.stroke();
  c.fillStyle = pink; c.strokeStyle = mix('#7a2e3e', '#6d675f', stone); c.lineWidth = 2.2; c.beginPath(); c.arc(hx, hy, 8, 0, 7); c.fill(); c.stroke();
  c.fillStyle = beak; c.beginPath(); c.moveTo(hx + 5, hy - 3); c.quadraticCurveTo(hx + 20, hy - 2, hx + 18, hy + 12); c.lineTo(hx + 6, hy + 5); c.closePath(); c.fill();
  c.fillStyle = mix('#222', '#6d675f', stone); c.beginPath(); c.arc(hx + 2, hy - 2, 1.8, 0, 7); c.fill();
  if (stone) { c.strokeStyle = `rgba(110,100,90,${stone * .7})`; c.lineWidth = 1.2; for (let i = 0; i < 7; i++) { const a = hash(i) * 6.28, r = 10 + hash(i + 1) * 18; c.beginPath(); c.moveTo(Math.cos(a) * r, -84 + Math.sin(a) * r * .6); c.lineTo(Math.cos(a) * r + 8, -84 + Math.sin(a) * r * .6 + 6); c.stroke(); } }
  c.restore();
}
export function flyingFlamingo(c, x, y, s, t, ph = 0) {
  const fl = Math.sin(t * 7 + ph);
  c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round';
  c.strokeStyle = '#e0607e'; c.lineWidth = 3; c.beginPath(); c.moveTo(-30, 0); c.lineTo(-80, 4); c.stroke();          // legs trailing
  c.strokeStyle = '#7a2e3e'; c.lineWidth = 7; c.beginPath(); c.moveTo(20, 0); c.lineTo(70, -6); c.stroke(); c.strokeStyle = '#f58aa0'; c.lineWidth = 4.5; c.stroke(); // neck
  c.fillStyle = '#f58aa0'; c.beginPath(); c.ellipse(0, 0, 30, 11, 0, 0, 7); c.fill();
  for (const sgn of [-1, 1]) { c.fillStyle = sgn < 0 ? '#e0607e' : '#f58aa0'; c.beginPath(); c.moveTo(-14, 0); c.quadraticCurveTo(0, -60 * fl * sgn, 26, -70 * fl * sgn); c.lineTo(14, 0); c.closePath(); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.moveTo(14, -48 * fl * sgn); c.lineTo(26, -70 * fl * sgn); c.lineTo(20, -40 * fl * sgn); c.fill(); }
  c.fillStyle = '#222'; c.beginPath(); c.moveTo(70, -8); c.lineTo(84, -2); c.lineTo(72, 0); c.fill();
  c.restore();
}
export function nest(c, x, y, s, egg = true) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#c9b8a8'; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-40, 0); c.lineTo(-30, -30); c.quadraticCurveTo(0, -40, 30, -30); c.lineTo(40, 0); c.closePath(); c.fill(); c.stroke();
  if (egg) { c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(0, -36, 11, 14, 0, 0, 7); c.fill(); c.stroke(); }
  c.restore();
}
export function hyena(c, x, y, s, t, f = 1) {
  c.save(); c.translate(x, y); c.scale(f * s, s); c.fillStyle = '#7a6448'; c.strokeStyle = INK; c.lineWidth = 2.5; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-50, -40); c.quadraticCurveTo(-10, -70, 30, -58); c.lineTo(58, -62); c.lineTo(74, -48); c.lineTo(58, -38); c.lineTo(40, -36); c.quadraticCurveTo(0, -24, -50, -30); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#5a4630'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-30 + i * 14, -46 + (i % 2) * 6, 3, 0, 7); c.fill(); }
  c.lineWidth = 5; c.strokeStyle = '#5a4630'; const w = Math.sin(t * 8) * .25;
  for (const [lx, p] of [[-40, w], [-26, -w], [24, -w], [36, w]]) { c.beginPath(); c.moveTo(lx, -32); c.lineTo(lx + Math.sin(p) * 14, 0); c.stroke(); }
  c.fillStyle = '#111'; c.beginPath(); c.arc(60, -54, 2.4, 0, 7); c.fill();
  c.restore();
}
export function pyramid(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = INK; c.lineWidth = 3;
  c.fillStyle = '#e2b56a'; c.beginPath(); c.moveTo(-180, 0); c.lineTo(0, -200); c.lineTo(180, 0); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#c48f45'; c.beginPath(); c.moveTo(0, -200); c.lineTo(180, 0); c.lineTo(40, 0); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(90,60,20,.35)'; c.lineWidth = 1.5; for (let i = 1; i < 8; i++) { const yy = -i * 25, w = 180 * (1 - i / 8); c.beginPath(); c.moveTo(-w, yy); c.lineTo(w, yy); c.stroke(); }
  c.restore();
}
export function mummy(c, x, y, s, wrapP, t) {
  c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = INK; c.lineWidth = 3;
  c.fillStyle = '#efe2c4'; c.beginPath(); c.roundRect(-150, -38, 300, 76, 38); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(150,120,80,.7)'; c.lineWidth = 2.5;
  const n = Math.floor(wrapP * 16);
  for (let i = 0; i < n; i++) { const xx = -140 + i * 18; c.beginPath(); c.moveTo(xx, -36); c.lineTo(xx + 14, 36); c.stroke(); }
  c.fillStyle = INK; c.beginPath(); c.arc(-118, -6, 3, 0, 7); c.arc(-104, -6, 3, 0, 7); c.fill();
  c.restore();
}
export function jar(c, x, y, s, label) {
  c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = INK; c.lineWidth = 3;
  c.fillStyle = '#b8743e'; c.beginPath(); c.moveTo(-26, -90); c.lineTo(26, -90); c.quadraticCurveTo(60, -50, 40, 0); c.lineTo(-40, 0); c.quadraticCurveTo(-60, -50, -26, -90); c.fill(); c.stroke();
  c.fillStyle = '#f7f1e6'; c.beginPath(); c.ellipse(0, -96, 30, 9, 0, 0, 7); c.fill(); c.stroke();
  for (let i = 0; i < 8; i++) { c.fillStyle = '#fffdf7'; c.beginPath(); c.arc(-18 + hash(i) * 36, -100 - hash(i + 4) * 10, 5, 0, 7); c.fill(); }
  c.restore();
  if (label) title(c, label, x, y - 40 * s, 1, { size: 26 * s, color: '#fff7e6', pop: false });
}
export function title(c, str, x, y, p, o = {}) {
  if (p <= 0) return;
  let size = o.size || 70;
  // SAFE-TEXT: shrink to fit, then slide inside margins (5 % left, 7 % right incl. stroke) — never clip
  c.save(); c.font = `900 ${size}px "Segoe UI Black", "Arial Black", sans-serif`;
  let tw = c.measureText(str).width + size * .25; const maxW = W * .88;
  if (tw > maxW) { size *= maxW / tw; tw = maxW; }
  c.restore();
  x = Math.max(W * .05 + tw / 2, Math.min(W * .93 - tw / 2, x));
  c.save(); c.translate(x, y); const k = o.pop === false ? 1 : (o.elastic ? elastic(p) : backOut(p)); c.scale(k, k); c.rotate(o.rot || 0);
  c.globalAlpha = clamp(p * 4);
  c.font = `900 ${size}px "Segoe UI Black", "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = 24; }
  c.lineJoin = 'round'; c.lineWidth = size * .2; c.strokeStyle = o.stroke || INK; c.strokeText(str, 0, 0);
  c.shadowBlur = 0; c.fillStyle = o.color || '#ffd23f'; c.fillText(str, 0, 0);
  c.restore();
}


// =================== v3 GRAPHICS: depth, cel shading, painterly nature ===================
// Atmospheric perspective: depth 0 (near) .. 1 (far) -> lighter, cooler, desaturated toward haze
export function atmos(col, depth, haze = '#cfd8e8') { return mix(col, haze, Math.pow(clamp(depth), 1.2) * .75); }
// shadow colour that is cool/purple-shifted, never black
export function shadeOf(col, amt = .35, cool = '#3a3466') { return mix(col, cool, amt); }
export function lightOf(col, amt = .3, warm = '#fff3d6') { return mix(col, warm, amt); }
// two-tone cel shaded shape: draws path via fn(c), fills base, then shadow on side away from light (lx: -1 left light, +1 right light)
export function cel(c, fn, base, o = {}) {
  const lx = o.light ?? -1, bx = o.bbox || [0, 0, W, H];
  c.save(); fn(c); c.fillStyle = base; c.fill();
  c.clip();
  const [x0, y0, w, h] = bx, cx = x0 + w / 2;
  c.fillStyle = shadeOf(base, o.shadow ?? .38, o.cool);
  c.beginPath(); if (lx < 0) c.rect(cx + w * (o.split ?? .08), y0 - 5, w, h + 10); else c.rect(x0 - 5, y0 - 5, w / 2 - w * (o.split ?? .08) + 5, h + 10); c.fill();
  // rim highlight band on lit edge
  c.fillStyle = lightOf(base, .45); c.globalAlpha = .55;
  c.beginPath(); if (lx < 0) c.rect(x0 - 5, y0 - 5, w * .1 + 5, h + 10); else c.rect(x0 + w * .9, y0 - 5, w * .1 + 5, h + 10); c.fill();
  c.restore();
  if (o.ink !== false) { c.save(); fn(c); c.strokeStyle = o.ink || 'rgba(27,20,16,.85)'; c.lineWidth = o.lw || 2.4; c.stroke(); c.restore(); }
}
// pre-rendered painterly brush dab (cached per colour)
const DABS = {};
export function dab(col, r = 24) {
  const k = col + r; if (DABS[k]) return DABS[k];
  const s = Math.ceil(r * 2.4), cv = createCanvas(s, s), x = cv.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const a = hash(i + r) * 6.28, d = hash(i + 7) * r * .55, rr = r * (.35 + hash(i + 3) * .45);
    x.fillStyle = mix(col, i % 3 ? '#000000' : '#ffffff', (hash(i + 9) - .5) * .12 + .0);
    x.globalAlpha = .55 + hash(i + 11) * .4;
    x.beginPath(); x.ellipse(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d, rr, rr * (.7 + hash(i) * .3), a, 0, 7); x.fill();
  }
  return (DABS[k] = cv);
}
// painterly canopy: cluster of dabs, lit side light/warm, far side cool shadow; sway with wind
export function canopy(c, cx, cy, rx, ry, col, t = 0, o = {}) {
  const n = o.n || Math.round((rx * ry) / 260), lx = o.light ?? -1, sway = Math.sin(t * (o.windSpd || 1.2) + cx * .01) * (o.wind ?? 3);
  const sh = shadeOf(col, .42, o.cool), li = lightOf(col, .35);
  // base mass (shadow tone) for solidity
  c.save(); c.fillStyle = sh; c.beginPath(); c.ellipse(cx + sway * .5, cy, rx, ry, 0, 0, 7); c.fill(); c.restore();
  for (let i = 0; i < n; i++) {
    const a = hash(i + cx) * 6.28, d = Math.sqrt(hash(i + 3 + cy));
    const x = cx + Math.cos(a) * rx * d * .92 + sway * (1 - d * .4), y = cy + Math.sin(a) * ry * d * .9;
    const side = (x - cx) / rx * -lx + (cy - y) / ry * .6;           // + = toward light / top
    const tone = side > .25 ? li : side < -.2 ? sh : col;
    const r = (o.dab || 16) * (.7 + hash(i + 5) * .6);
    const img = dab(tone, Math.round(r)); c.drawImage(img, x - img.width / 2, y - img.height / 2);
  }
  if (o.ink !== false) { c.save(); c.strokeStyle = 'rgba(27,20,16,.55)'; c.lineWidth = 2; c.beginPath(); c.ellipse(cx + sway * .5, cy, rx * 1.02, ry * 1.04, 0, Math.PI * .05, Math.PI * .95); c.stroke(); c.restore(); }
}
// cloud: puff cluster with lit top and shaded flat bottom, drifting
export function cloud(c, x, y, s, t = 0, o = {}) {
  const dx = ((x + t * (o.speed ?? 8)) % (W + 400)) - 200, base = o.col || '#fff8ee', sh = o.shade || '#c9c3dc';
  const puffs = [[-60, 0, 38], [-25, -22, 46], [20, -30, 52], [62, -8, 40], [0, 4, 44], [95, 8, 28], [-95, 10, 26]];
  c.save(); c.globalAlpha = o.alpha ?? .95;
  c.fillStyle = sh; for (const [px, py, r] of puffs) { c.beginPath(); c.arc(dx + px * s, y + (py + 8) * s, r * s, 0, 7); c.fill(); }
  c.fillStyle = base; for (const [px, py, r] of puffs) { c.beginPath(); c.arc(dx + px * s - 4 * s, y + py * s - 4 * s, r * s * .9, 0, 7); c.fill(); }
  c.fillStyle = sh; c.fillRect(dx - 120 * s, y + 18 * s, 240 * s, 30 * s);   // flat cool bottom
  c.restore();
}
// water body with gradient, horizon sparkle, ripple lines and soft reflection band
export function water(c, y0, t, o = {}) {
  const g = c.createLinearGradient(0, y0, 0, H); g.addColorStop(0, o.far || '#7cc6d6'); g.addColorStop(1, o.near || '#1f6f8b');
  c.fillStyle = g; c.fillRect(-60, y0, W + 120, H - y0 + 60);
  if (o.sunX != null) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const yy = y0 + 6 + i * i * .9, w = (40 - i) * 3 * (1 + .3 * Math.sin(t * 2 + i)); c.fillStyle = `rgba(255,240,200,${.35 * (1 - i / 26)})`; c.fillRect(o.sunX - w / 2 + Math.sin(t + i) * 6, yy, w, 3); } c.restore(); }
  c.strokeStyle = o.ripple || 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.lineCap = 'round';
  for (let i = 0; i < 30; i++) { const py = y0 + 10 + Math.pow(hash(i + 60), 1.5) * (H - y0), sc = (py - y0) / (H - y0) + .2, px = (hash(i + 61) * W + t * 20 * sc) % (W + 100) - 50, w = (18 + hash(i) * 40) * sc; c.globalAlpha = .3 + .4 * Math.abs(Math.sin(t * 1.5 + i)); c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + w / 2, py - 3 * sc, px + w, py); c.stroke(); }
  c.globalAlpha = 1;
}
// grass tufts with wind sway (near layer)
export function grass(c, x0, x1, y, t, col = '#6f8a3a', o = {}) {
  c.save(); c.strokeStyle = col; c.lineCap = 'round';
  for (let x = x0; x < x1; x += o.gap || 9) { const h = (o.h || 22) * (.6 + hash(x) * .8), sw = Math.sin(t * 2 + x * .05) * h * .25; c.lineWidth = 2 + hash(x + 1) * 1.5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + sw * .3, y - h * .6, x + sw, y - h); c.stroke(); }
  c.restore();
}
// soft watercolour wash overlay for paper-painted feel
export function wash(c, seed = 1, a = .07) {
  c.save(); c.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 7; i++) { const x = hash(i + seed) * W, y = hash(i + seed + 9) * H, r = 200 + hash(i + seed + 3) * 400; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(170,120,90,${a})`); g.addColorStop(1, 'rgba(170,120,90,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  c.restore();
}
