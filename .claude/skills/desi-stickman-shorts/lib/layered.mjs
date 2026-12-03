// layered.mjs — shared engine for AI-image layered animation (Raazdan 9:16 / Rook 16:9).
// Combines: our B4/B8 layered method, worker-v2 reference frames, and claude-animation-skills /stick-figure
// polish (whip transitions with motion blur, handheld drift, impact = burst + shake + flash).
// Features: key-colour cut-out (green or magenta) + trim + head anchor; "alive" breathing; frame-cycle player
// (walk/run) on ONE scale + head anchor; ONE shared camera with clamp + handheld drift; lip-sync from voice loudness
// (mouth patch swap, blinks); whip/cut transitions; dust, speed lines, sparks, impact.
import fs from 'fs';
import { execFileSync, spawnSync } from 'child_process';
import { createRequire } from 'module';
import * as K from './stickfx.mjs';
const require = createRequire(new URL('../../../../skills/directing-stickman-videos/package.json', import.meta.url));
const { loadImage } = require('@napi-rs/canvas');
export { K };
const { clamp, lerp, ease, eio, backOut, since, hash, glow, contact } = K;

// ---------- assets ----------
export const BG = {}, SP = {}, META = {};
function keyOut(img, mag) {
  const w = img.width, h = img.height, cv = K.createCanvas(w, h), c = cv.getContext('2d'); c.drawImage(img, 0, 0);
  const d = c.getImageData(0, 0, w, h), p = d.data; let x0 = w, y0 = h, x1 = 0, y1 = 0;
  // sample the real background colour from the 4 corners (AI keys drift: dark/red magenta, yellow-green) and key by distance too
  const smp = []; for (const [cx, cy] of [[4, 4], [w - 14, 4], [4, h - 14], [w - 14, h - 14]]) for (let yy = 0; yy < 10; yy++) for (let xx = 0; xx < 10; xx++) { const j = ((cy + yy) * w + cx + xx) * 4; smp.push([p[j], p[j + 1], p[j + 2]]); }
  const BGC = [0, 1, 2].map(k => smp.map(v => v[k]).sort((a, b) => a - b)[smp.length >> 1]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = p[i], g = p[i + 1], b = p[i + 2], k = mag ? Math.min(r, b) - g : g - Math.max(r, b);
    const dist = Math.hypot(r - BGC[0], g - BGC[1], b - BGC[2]), ad = dist < 55 ? 0 : dist > 100 ? 1 : (dist - 55) / 45;
    const a = Math.min(ad, k > 70 ? 0 : k < 25 ? 1 : 1 - (k - 25) / 45);
    if (k > 0) { if (mag) { const m = g + 20; p[i] = Math.min(r, m + 30); p[i + 2] = Math.min(b, m + 30); } else p[i + 1] = Math.max(r, b) + (g - Math.max(r, b)) * .15; }
    p[i + 3] = Math.round(a * 255);
    if (a > .5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  c.putImageData(d, 0, 0); return { cv, x0, y0, x1, y1 };
}
function anchorOf(cv) { const tw = cv.width, th = cv.height, od = cv.getContext('2d').getImageData(0, 0, tw, Math.max(1, Math.round(th * .15))).data; let sx = 0, n = 0; for (let i = 3; i < od.length; i += 4) if (od[i] > 128) { sx += ((i - 3) / 4) % tw; n++; } return n ? sx / n : tw / 2; }
// isMagenta(name) decides the key colour per sprite. Sprites are trimmed to their opaque box.
export async function loadAssets(dir = '.', isMagenta = () => false) {
  for (const f of fs.readdirSync(dir + '/bg')) BG[f.replace(/\.jpg$/, '')] = await loadImage(dir + '/bg/' + f);
  for (const f of fs.readdirSync(dir + '/spr')) { const n = f.replace(/\.jpg$/, ''); await addSprite(n, dir + '/spr/' + f, isMagenta(n)); }
}
export async function addSprite(name, file, mag = false, trim = true) {
  const { cv, x0, y0, x1, y1 } = keyOut(await loadImage(file), mag);
  const out = trim ? (() => { const tw = x1 - x0 + 1, th = y1 - y0 + 1, o = K.createCanvas(tw, th); o.getContext('2d').drawImage(cv, x0, y0, tw, th, 0, 0, tw, th); return o; })() : cv;
  SP[name] = out; META[name] = { hx: anchorOf(out), w: out.width, h: out.height };
}

// ---------- sprites ----------
export const FACE = {};
export function spr(c, n, x, y, hgt, o = {}) {
  const s = SP[n]; if (!s) throw new Error('no sprite ' + n);
  const k = hgt / s.height, w = s.width * k, sc = o.s ?? 1, a = o.a ?? 1; if (sc <= .001 || a <= 0) return;
  const flip = o.face && FACE[n] && o.face !== FACE[n];
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(o.rot || 0); c.scale((flip ? -1 : 1) * sc / Math.sqrt(o.sq || 1), sc * (o.sq || 1));
  if (o.shadow !== false && !o.mid) contact(c, 0, -2, w * .38, .3);
  const yo = o.mid ? hgt / 2 : 0;
  if (o.alive) { const t = o.t || 0, br = 1 + .014 * Math.sin(t * 2.3 + (o.ph || 0)), sw = o.sway ?? 3, N = 26; for (let i = 0; i < N; i++) { const v0 = i / N, dx = sw * Math.pow(1 - v0, 1.6) * Math.sin(t * 1.6 + (o.ph || 0)), dh = hgt * br; c.drawImage(s, 0, s.height * v0, s.width, s.height / N + 1, -w / 2 + dx, -dh + dh * v0 + yo, w, dh / N + 1); } }
  else c.drawImage(s, -w / 2, -hgt + yo, w, hgt);
  c.restore();
}
// ---------- frame cycles (walk / run): ONE scale (tallest frame), head-anchored, feet on the ground ----------
export function makeCycle(frames, period, strideK = .42, bob = null) {
  const H0 = Math.max(...frames.map(n => META[n].h));
  return {
    frames, period, H0,
    speed: h => (h * strideK * 2) / period, // ground speed that keeps feet planted (2 steps per period)
    draw(c, x, y, h, t, face = 'R') {
      const fi = Math.floor(((t / period) % 1 + 1) % 1 * frames.length), n = frames[fi], m = META[n], k = h / H0, dir = face === 'R' ? 1 : -1;
      const dy = bob ? bob[fi] * h : 0;
      c.save(); c.translate(x, y); contact(c, 0, -2, m.w * k * .33, .3 * (1 - Math.min(.6, Math.abs(dy) / (h * .1)))); c.translate(0, dy); c.scale(dir, 1);
      c.drawImage(SP[n], -m.hx * k, -m.h * k, m.w * k, m.h * k); c.restore();
    },
  };
}
// ---------- lip-sync ----------
// Visemes share framing with the master; only the mouth patch (auto-found from the diff) is swapped.
export async function makeTalker(dir, { master = 'master', half = 'm_half', open = 'm_open', oo = 'm_oo', blink = 'blink', mag = false } = {}) {
  const imgs = {}; for (const n of [master, half, open, oo, blink]) imgs[n] = keyOut(await loadImage(`${dir}/${n}.jpg`), mag).cv;
  const W0 = imgs[master].width, H0 = imgs[master].height, ctx = n => imgs[n].getContext('2d').getImageData(0, 0, W0, H0).data;
  function box(a, b, y0f = 0, y1f = 1) { const A = ctx(a), Bd = ctx(b); let x0 = W0, y0 = H0, x1 = 0, y1 = 0; for (let y = Math.floor(H0 * y0f); y < H0 * y1f; y++) for (let x = 0; x < W0; x++) { const i = (y * W0 + x) * 4; if (Math.abs(A[i] - Bd[i]) + Math.abs(A[i + 1] - Bd[i + 1]) + Math.abs(A[i + 2] - Bd[i + 2]) > 90) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } } const pad = 14; return [Math.max(0, x0 - pad), Math.max(0, y0 - pad), Math.min(W0, x1 + pad), Math.min(H0, y1 + pad)]; }
  const mb = box(master, open, .35, .85), eb = box(master, blink, .15, .6);
  function patch(c, from, b, s) { const [x0, y0, x1, y1] = b, w = x1 - x0, h = y1 - y0; const tmp = K.createCanvas(w, h), t = tmp.getContext('2d'); t.drawImage(imgs[from], x0, y0, w, h, 0, 0, w, h); // feather edges
    t.globalCompositeOperation = 'destination-in'; const g = t.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .62); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); t.fillStyle = g; t.fillRect(0, 0, w, h);
    c.drawImage(tmp, x0 * s, y0 * s, w * s, h * s); }
  return {
    // env(t) → 0..1 loudness. Draw at (x, y bottom), height h.
    draw(c, x, y, h, t, env, o = {}) {
      const s = h / H0, v = env(t); c.save(); c.translate(x - W0 * s / 2, y - h);
      if (o.alive) { c.translate(0, Math.sin(t * 2.2) * h * .004); c.rotate(Math.sin(t * 1.3) * .006); }
      c.drawImage(imgs[master], 0, 0, W0 * s, H0 * s);
      const vis = v < .12 ? null : v < .35 ? half : (Math.floor(t * 7) % 5 === 0 ? oo : open);
      if (vis) patch(c, vis, mb, s);
      const bl = t > 1 && ((t + 1.8) % 3.7) < .12; if (bl) patch(c, blink, eb, s);
      c.restore();
    },
  };
}
// loudness envelope of a wav (smoothed, normalised), sampled at fps; lead = seconds of silence before the voice in the film
export function envelope(wav, lead = 0, fps = 60) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', wav, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
  const n = raw.length / 2, per = 8000 / fps, vals = [];
  for (let fi = 0; fi * per < n; fi++) { const i = Math.floor(fi * per); let s = 0, m = 0; for (let j = i; j < Math.min(n, Math.floor((fi + 1) * per)); j++) { const v = raw.readInt16LE(j * 2) / 32768; s += v * v; m++; } vals.push(Math.sqrt(s / Math.max(1, m))); }
  const sorted = [...vals].sort((a, b) => a - b), ref = sorted[Math.floor(sorted.length * .95)] || 1;
  const sm = vals.map((v, i) => Math.min(1, (v * .6 + (vals[i - 1] || 0) * .25 + (vals[i + 1] || 0) * .15) / ref));
  return t => { const i = Math.floor((t - lead) * fps); return i < 0 || i >= sm.length ? 0 : sm[i]; };
}

// ---------- camera: ONE shared transform, clamp to the frame, eased with a settle, optional handheld drift ----------
export function cam(c, t, d, z0, z1, f0 = [K.W / 2, K.H / 2], f1 = f0, o = {}) {
  const W = K.W, H = K.H, p = eio(clamp(t / (d * (o.settle ?? .75)))), z = Math.max(1, lerp(z0, z1, p));
  let fx = lerp(f0[0], f1[0], p), fy = lerp(f0[1], f1[1], p);
  if (o.drift !== false) { fx += Math.sin(t * .9 + 1) * 4 + Math.sin(t * 2.1) * 2; fy += Math.cos(t * .7) * 3 + Math.sin(t * 1.7 + 2) * 1.5; }
  fx = clamp(fx, W / (2 * z), W - W / (2 * z)); fy = clamp(fy, H / (2 * z), H - H / (2 * z));
  c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-fx, -fy);
}
export const bgDraw = (c, n) => c.drawImage(BG[n], 0, 0, K.W, K.H);
// endless scrolling background for running shots (mirrored tiles, so no seam)
export function bgScroll(c, n, off) { const W = K.W, H = K.H, x = -(((off % (2 * W)) + 2 * W) % (2 * W)); for (let k = 0; k < 3; k++) { const tx = x + k * W, mir = (Math.floor((tx - x) / W) % 2) === 1; c.save(); c.translate(tx + (mir ? W : 0), 0); c.scale(mir ? -1 : 1, 1); c.drawImage(BG[n], 0, 0, W, H); c.restore(); } }

// ---------- effects ----------
export function light(c, x, y, r, rgb, a) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, r, rgb, a); c.restore(); }
export function tint(c, rgb, a) { if (a > 0) { c.fillStyle = `rgba(${rgb},${a})`; c.fillRect(0, 0, K.W, K.H); } }
export function speedLines(c, t, y0, y1, n = 22, a = .55, dir = 1) { const W = K.W; c.save(); c.strokeStyle = `rgba(255,255,255,${a})`; c.lineCap = 'round'; for (let i = 0; i < n; i++) { const y = lerp(y0, y1, hash(i + 3)), L = 60 + hash(i) * 140, x = dir > 0 ? W - ((t * 1500 + hash(i + 7) * 1400) % (W + 300)) : ((t * 1500 + hash(i + 7) * 1400) % (W + 300)) - 300; c.lineWidth = 2 + hash(i + 1) * 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + L, y); c.stroke(); } c.restore(); }
export function dustKick(c, x, y, t, period, col = '210,180,140') { for (let k = 0; k < 2; k++) { const ph = ((t / (period / 2)) + k * .5) % 1; c.fillStyle = `rgba(${col},${.45 * (1 - ph)})`; c.beginPath(); c.ellipse(x - 20 - ph * 70, y - 6 - ph * 18, 10 + ph * 26, 6 + ph * 12, 0, 0, 7); c.fill(); } }
export function sparks(c, t, n = 30, rgb = '255,215,120') { const W = K.W, H = K.H; c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const x = hash(i + 1) * W, y = ((hash(i + 2) * H - t * 30 * (.5 + hash(i))) % H + H) % H; c.fillStyle = `rgba(${rgb},${.5 * (.5 + .5 * Math.sin(t * 3 + i))})`; c.beginPath(); c.arc(x, y, 1.5 + hash(i + 4) * 2.5, 0, 7); c.fill(); } c.restore(); }
export function torches(c, t, pts) { for (const [x, y, s = 1] of pts) { light(c, x, y, 120 * s, '255,150,60', .35 + .1 * Math.sin(t * 11 + x)); c.fillStyle = `rgba(255,${190 + 40 * Math.sin(t * 15 + y) | 0},80,.9)`; c.beginPath(); c.ellipse(x + Math.sin(t * 9 + x) * 2, y, 6 * s, 14 * s, 0, 0, 7); c.fill(); } }
// impact: burst + shake + flash (stick-figure skill rule). Call inside the shot; returns shake amount to apply first.
export function impact(c, t, at, x, y) { const p = since(t, at, .5); if (p <= 0 || p >= 1) return; c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = `rgba(255,240,200,${1 - p})`; c.lineWidth = 6; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, r0 = 30 + 140 * p, r1 = r0 + 60 * (1 - p); c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.stroke(); } c.restore(); tint(c, '255,255,240', .5 * (1 - since(t, at, .2))); }
export function shakeAt(c, t, at, amt = 10) { const p = since(t, at, .45); if (p > 0 && p < 1) c.translate(Math.sin(t * 91) * amt * (1 - p), Math.cos(t * 77) * amt * (1 - p)); }

// global film clock (absolute seconds) — set by the compositor before each shot draws; use it for lip-sync
export const clock = { t: 0 };
// ---------- transitions: whip (motion-blur slide, from /stick-figure) or cut/dissolve ----------
// shots: [{a, b, tr:'whip'|'cut'|'fade', f}]; returns frame(t) that draws into ctx at scale SC.
export function compositor(shots, SC, { vignette = .35 } = {}) {
  const W = K.W, H = K.H, cv = K.createCanvas(W * SC, H * SC), ctx = cv.getContext('2d'), tmp = K.createCanvas(W * SC, H * SC), tctx = tmp.getContext('2d');
  const WT = .2;
  function draw(c, i, t, dx = 0) { const s = shots[i]; clock.t = t; c.save(); c.setTransform(SC, 0, 0, SC, dx * SC, 0); c.fillStyle = '#000'; c.fillRect(-W, 0, W * 3, H); s.f(c, Math.max(0, t - s.a), s.b - s.a); K.vignette(c, vignette); c.restore(); }
  let cur = 0;
  function frame(t) {
    if (t < (shots[cur]?.a ?? 0)) cur = 0; while (cur < shots.length - 1 && t >= shots[cur + 1].a) cur++;
    const s = shots[cur], prev = shots[cur - 1];
    if (s.tr === 'whip' && cur < shots.length - 1 && t > s.b - WT) { const p = K.easeIn ? K.easeIn((t - (s.b - WT)) / WT) : Math.pow((t - (s.b - WT)) / WT, 2); whipDraw(cur, t, -p * 420, p); return cv; }
    if (prev && prev.tr === 'whip' && t < s.a + WT) { const p = 1 - Math.pow(1 - (t - s.a) / WT, 2); whipDraw(cur, t, (1 - p) * 420, 1 - p); return cv; }
    draw(ctx, cur, t);
    if (prev && prev.tr === 'fade' && t - s.a < .35) { draw(tctx, cur - 1, t); ctx.globalAlpha = 1 - (t - s.a) / .35; ctx.drawImage(tmp, 0, 0); ctx.globalAlpha = 1; }
    return cv;
  }
  function whipDraw(i, t, dx, amt) { // horizontal motion blur: several offset copies
    draw(tctx, i, t, dx); ctx.clearRect(0, 0, cv.width, cv.height); const N = 7; for (let k = 0; k < N; k++) { ctx.globalAlpha = 1 / N * 1.6; ctx.drawImage(tmp, (k - N / 2) * amt * 40 * SC, 0); } ctx.globalAlpha = 1;
  }
  return { frame, cv, draw, ctx, setCur: i => { cur = i; } };
}

// ---------- timing: paragraph cuts snapped to real pauses, n shots per paragraph ----------
export function timeline(voice, script, lead, perPara, tailPad = 1.0, starts = null) {   // starts: exact paragraph start times (s, from Whisper align) — avoids drift
  const VD = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', voice]).toString();
  const paras = fs.readFileSync(script, 'utf8').split('#### TRANSCRIPT').pop().split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
  const sd = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', voice, '-af', 'silencedetect=n=-35dB:d=0.2', '-f', 'null', '-'], { encoding: 'utf8' });
  const ends = [...sd.stderr.matchAll(/silence_end: ([\d.]+)/g)].map(m => +m[1] + lead);
  const snap = (e, w) => { let b = e, bd = w; for (const x of ends) { const d = Math.abs(x - e); if (d < bd) { bd = d; b = x; } } return b; };
  const tot = paras.reduce((a, p) => a + p.length, 0); let acc = 0; const PB = [lead];
  for (let i = 0; i < paras.length - 1; i++) { acc += paras[i].length; PB.push(starts ? lead + Math.max(0, starts[i + 1]) : snap(lead + acc / tot * VD, 2)); }
  const DUR = lead + VD + tailPad; PB.push(DUR);
  const cuts = []; paras.forEach((_, i) => { const a = PB[i], b = PB[i + 1], n = perPara[i] || 1; const cs = [a]; for (let k = 1; k < n; k++) cs.push(snap(a + (b - a) * k / n, (b - a) / (n * 3))); cs.push(b); for (let k = 0; k < n; k++) cuts.push([i, cs[k], cs[k + 1]]); });
  cuts[0][1] = 0;
  return { VD, DUR, paras, cuts };
}
