// motion.mjs — techniques ported from claude-animation-skills (map-route, graph, minimalistic-graphics,
// kurzgesagt, stick-figure) to our 2D canvas kit. Pixel values are for the 720x1280 logical stage.
// Use with stickfx.mjs (K). All functions take local shot time t in seconds.
import * as K from './stickfx.mjs';
const { clamp, lerp, backOut, INK } = K;

// ---------- easing / keyframes (stick-figure lib.js) ----------
export const inv = (a, b, v) => clamp((v - a) / (b - a));
export const easeOut = t => 1 - Math.pow(1 - clamp(t), 3), easeIn = t => Math.pow(clamp(t), 3);
export const smooth = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
export const backOutS = (t, s = 1.7) => { t = clamp(t); return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };
// kf(t, [[t0,v0],[t1,v1,easeFn?],...]) — values may be numbers or arrays
export function kf(t, keys, fn = K.eio) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) { const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) { const e = (keys[i + 1][2] || fn)(inv(t0, t1, t)); return Array.isArray(v0) ? v0.map((x, j) => lerp(x, v1[j], e)) : lerp(v0, v1, e); } }
  return keys[keys.length - 1][1];
}

// ---------- hero walk cycle (stick-figure: knee bends only on forward swing, +1 rad phase lead) ----------
// returns {legs, arms} for K.hero. sp 9 rad/s ≈ 1.4 strides/s. Add bob = walkBob(t) to y.
export const walk = (t, sp = 9, amp = .55) => ({
  legs: { f: [Math.sin(t * sp) * amp + .05, -Math.max(0, Math.sin(t * sp + 1)) * .9], b: [-Math.sin(t * sp) * amp + .05, -Math.max(0, -Math.sin(t * sp + 1)) * .9] },
  arms: { f: [.2 - Math.sin(t * sp) * .5, .35], b: [.2 + Math.sin(t * sp) * .5, .35] } });
export const walkBob = (t, sp = 9, s = 1) => -Math.abs(Math.sin(t * sp)) * 4 * s;

// ---------- path helpers ----------
// round corners (r px) and resample evenly (step px) so a marker moves at constant speed
export function makePath(pts, r = 40, step = 4) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]), rr = Math.min(r, d1 / 2, d2 / 2);
    const p0 = [b[0] + (a[0] - b[0]) * rr / d1, b[1] + (a[1] - b[1]) * rr / d1], p2 = [b[0] + (c[0] - b[0]) * rr / d2, b[1] + (c[1] - b[1]) * rr / d2];
    for (let k = 0; k <= 12; k++) { const u = k / 12; out.push([(1 - u) * (1 - u) * p0[0] + 2 * u * (1 - u) * b[0] + u * u * p2[0], (1 - u) * (1 - u) * p0[1] + 2 * u * (1 - u) * b[1] + u * u * p2[1]]); } }
  out.push(pts[pts.length - 1]);
  const res = [out[0]]; let acc = 0;
  for (let i = 1; i < out.length; i++) { let [x0, y0] = out[i - 1]; const [x1, y1] = out[i]; let seg = Math.hypot(x1 - x0, y1 - y0);
    while (acc + seg >= step) { const u = (step - acc) / seg; x0 += (x1 - x0) * u; y0 += (y1 - y0) * u; res.push([x0, y0]); seg = Math.hypot(x1 - x0, y1 - y0); acc = 0; }
    acc += seg; }
  res.push(out[out.length - 1]); return res;
}
export const pathAt = (P, p) => P[Math.min(P.length - 1, Math.max(0, Math.round(clamp(p) * (P.length - 1))))];

// ---------- map route (map-route skill) ----------
// draws casing + accent route revealed to progress p, a head marker with 1.6 Hz pulse ring
export function route(c, P, p, t, o = {}) {
  const col = o.color || '#2f7cf6', w = o.width || 9, n = Math.max(2, Math.round(clamp(p) * (P.length - 1)) + 1);
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  if (o.ghost !== false) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.setLineDash([2, 14]); c.lineWidth = w * .6; c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.setLineDash([]); }
  for (const [lw, sc] of [[w * 1.7, '#ffffff'], [w, col]]) { c.strokeStyle = sc; c.lineWidth = lw; c.beginPath(); for (let i = 0; i < n; i++) i ? c.lineTo(...P[i]) : c.moveTo(...P[i]); c.stroke(); }
  if (p > 0 && p < 1.02 && o.head !== false) { const [hx, hy] = P[n - 1], ph = (t * 1.6) % 1;
    c.fillStyle = col; c.globalAlpha = .35 * (1 - ph); c.beginPath(); c.arc(hx, hy, w * 1.4 * (.8 + ph * 1.8), 0, 7); c.fill(); c.globalAlpha = 1;
    c.fillStyle = '#fff'; c.beginPath(); c.arc(hx, hy, w * 1.25, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(hx, hy, w * .85, 0, 7); c.fill(); }
  c.restore(); return P[n - 1];
}
// pin that falls, bounces once and squashes (volume-preserving). t0 = drop time
export function pinDrop(c, x, y, t, t0, o = {}) {
  const pt = t - t0; if (pt < 0) return; const s = o.s || 1; let py = 1;
  if (pt < .28) py = 1 - Math.pow(pt / .28, 2); else if (pt < .5) py = .12 * Math.sin(Math.PI * (pt - .28) / .22); else py = 0;
  const sq = pt > .28 && pt < .4 ? 1 - .18 * Math.sin(Math.PI * (pt - .28) / .12) : 1, lift = py * 220 * s;
  c.save(); c.fillStyle = `rgba(30,20,40,${.22 * (1 - py * .8)})`; c.beginPath(); c.ellipse(x, y, 16 * s * (1.2 - py * .5), 5 * s, 0, 0, 7); c.fill();
  c.translate(x, y - lift); c.scale(1 / Math.sqrt(sq), sq);
  c.fillStyle = o.color || '#f0483e'; c.strokeStyle = INK; c.lineWidth = 3 * s;
  c.beginPath(); c.arc(0, -36 * s, 22 * s, Math.PI * .82, Math.PI * .18); c.lineTo(0, 0); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -36 * s, 8 * s, 0, 7); c.fill(); c.restore();
}
// white rounded card with icon square, title + subtitle (ETA / destination card). p = 0..1 appear
export function card(c, x, y, title, sub, p, o = {}) {
  if (p <= 0) return; const w = o.w || 420, h = o.h || 96, col = o.color || '#2f7cf6';
  c.save(); c.globalAlpha = clamp(p * 1.5); c.translate(x, y + (1 - K.eio(p)) * 12);
  c.shadowColor = 'rgba(30,40,60,.18)'; c.shadowBlur = 24; c.shadowOffsetY = 8; c.fillStyle = '#fff';
  c.beginPath(); c.roundRect(0, 0, w, h, 20); c.fill(); c.shadowColor = 'transparent';
  c.fillStyle = col; c.beginPath(); c.roundRect(16, (h - 60) / 2, 60, 60, 14); c.fill();
  if (o.icon) o.icon(c, 46, h / 2);
  c.textBaseline = 'alphabetic'; c.fillStyle = '#16181b'; c.font = `700 ${o.ts || 30}px "Segoe UI", "Arial", sans-serif`; c.fillText(title, 94, sub ? h * .48 : h * .62);
  if (sub) { c.fillStyle = '#6b6f75'; c.font = `500 ${o.ss || 22}px "Segoe UI", "Arial", sans-serif`; c.fillText(sub, 94, h * .8); }
  c.restore();
}
// label with white halo (place names on maps). p = fade
export function placeLabel(c, txt, x, y, p, o = {}) {
  if (p <= 0) return; c.save(); c.globalAlpha = p; c.font = `700 ${o.size || 26}px "Segoe UI", "Arial", sans-serif`; c.textAlign = 'center';
  c.lineJoin = 'round'; c.strokeStyle = o.halo || 'rgba(255,255,255,.9)'; c.lineWidth = 7; c.strokeText(txt, x, y); c.fillStyle = o.color || '#4a4d52'; c.fillText(txt, x, y); c.restore();
}

// ---------- graph (graph skill): Catmull-Rom line reveal + tip dot + live counter + landing halo ----------
export function curve(pts, n = 24) { // returns dense polyline through pts (Catmull-Rom)
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], k = .5 / 3;
    const c1 = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k], c2 = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    for (let j = 0; j < n; j++) { const u = j / n, a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, cc = 3 * u * u * (1 - u), d = u ** 3;
      out.push([a * p1[0] + b * c1[0] + cc * c2[0] + d * p2[0], a * p1[1] + b * c1[1] + cc * c2[1] + d * p2[1]]); } }
  out.push(pts[pts.length - 1]); return makePath(out, 0, 3);
}
// box {x0,x1,y0(baseline),y1(top)}; values array (0..vmax); p reveal; returns tip [x,y,value]
export function graph(c, box, values, vmax, p, t, o = {}) {
  const fg = o.fg || '#ffffff', grid = o.grid || 'rgba(255,255,255,.18)', { x0, x1, y0, y1 } = box;
  const ax = easeOut(inv(0, .45, t));
  c.save(); c.strokeStyle = grid; c.lineWidth = 2; for (const gy of [y0, (y0 + y1) / 2, y1]) { c.beginPath(); c.moveTo(x0, gy); c.lineTo(lerp(x0, x1, ax), gy); c.stroke(); }
  const pts = values.map((v, i) => [lerp(x0, x1, i / (values.length - 1)), lerp(y0, y1, v / vmax)]), P = curve(pts);
  const n = Math.max(2, Math.round(clamp(p) * (P.length - 1)) + 1);
  c.strokeStyle = o.color || fg; c.lineWidth = o.width || 6; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); for (let i = 0; i < n; i++) i ? c.lineTo(...P[i]) : c.moveTo(...P[i]); c.stroke();
  const [tx, ty] = P[n - 1], val = (y0 - ty) / (y0 - y1) * vmax;
  if (p > 0) { c.fillStyle = o.color || fg; c.strokeStyle = o.bg || '#1a1020'; c.lineWidth = 5; c.beginPath(); c.arc(tx, ty, 11, 0, 7); c.fill(); c.stroke(); }
  if (p >= 1 && o.tEnd != null) { const h = easeOut(inv(o.tEnd, o.tEnd + .7, t)); c.strokeStyle = o.color || fg; c.globalAlpha = .3 * (1 - h); c.lineWidth = 3; c.beginPath(); c.arc(tx, ty, lerp(11, 50, h), 0, 7); c.stroke(); c.globalAlpha = 1;
    const dl = K.eio(inv(o.tEnd + .05, o.tEnd + .5, t)); c.setLineDash([3, 9]); c.lineWidth = 2; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx, lerp(ty, y0, dl)); c.stroke(); c.setLineDash([]); }
  c.restore(); return [tx, ty, val];
}
// big counter number (Inter-Tight-like heavy). value formatted with fmt
export function counter(c, value, x, y, o = {}) {
  c.save(); c.font = `800 ${o.size || 110}px "Segoe UI", "Arial", sans-serif`; c.textAlign = o.align || 'left'; c.lineJoin = 'round';
  c.strokeStyle = o.stroke || 'rgba(0,0,0,.55)'; c.lineWidth = 10; const s = (o.fmt || (v => Math.round(v).toLocaleString('en-US')))(value);
  c.strokeText(s, x, y); c.fillStyle = o.color || '#ffffff'; c.fillText(s, x, y); c.restore();
}

// ---------- kurzgesagt-style tag pill: pops with back.out(2.2) and a hand-placed tilt ----------
export function tag(c, txt, x, y, p, o = {}) {
  if (p <= 0) return; const s = backOutS(p, 2.2), size = o.size || 30;
  c.save(); c.font = `700 ${size}px "Segoe UI", "Arial", sans-serif`; const w = c.measureText(txt).width + size * 1.2, h = size * 1.6;
  c.translate(x, y); c.scale(s, s);   // text is always straight (user rule 2026-12-03: no tilted text)
  c.fillStyle = o.bg || '#ff3d6e'; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, h / 2.6); c.fill();
  c.fillStyle = o.color || '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, 2); c.restore();
}
// payoff pulse: wrap a scene draw — 3.5 % punch-in at tp then settle with back.out(2)
export function punch(c, t, tp) { const a = easeOut(inv(tp, tp + .12, t)), b = backOutS(inv(tp + .12, tp + .57, t), 2); const z = 1 + .035 * a - .035 * b; if (z !== 1) { c.translate(K.W / 2, K.H / 2); c.scale(z, z); c.translate(-K.W / 2, -K.H / 2); } }
// 4-point sparkle
export function sparkle(c, x, y, r, a = 1, col = '255,240,180') { c.save(); c.fillStyle = `rgba(${col},${a})`; c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); c.restore(); }
// coins / particles burst from (x,y): 22 sparks power3.out, settle
export function burst(c, x, y, t, t0, o = {}) { const p = easeOut(inv(t0, t0 + .5, t)); if (p <= 0) return; const n = o.n || 22, col = o.col || '255,210,80';
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + (i % 2) * .12, d = (o.d || 130) + (i % 4) * 22; sparkle(c, x + Math.cos(a) * d * p, y + Math.sin(a) * d * p, 9 * (1 - p * .5), i % 3 ? .4 + .6 * (1 - p) : .85, col); } }
