import { fileURLToPath } from 'url';
// Raazdan — Fatima al-Fihri & al-Qarawiyyin. v3 animation quality:
// - one approved master; every pose + an 8-frame walk cycle generated with references (worker v2)
// - walk frames locked to ONE scale and the HEAD anchor (no size/position jumping), stride-matched travel (no foot sliding)
// - ONE shared camera per shot (background + characters move together), moves ease in and settle on the payoff
// - B8 shot grammar: wide → contact insert → result → close-up reaction. Voice + music only.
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
process.chdir(ROOT + '/ozone-project/qarawiyyin');

// ---------- timing (2–3 shots per paragraph, cuts on real pauses) ----------
const VOICE = 'narration.wav', LEAD = 0.2;
const VD = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', VOICE]).toString();
const V = t => t + LEAD, DUR = V(VD) + 1.0;
const paras = fs.readFileSync('script.txt', 'utf8').split('#### TRANSCRIPT')[1].split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
const sd = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', VOICE, '-af', 'silencedetect=n=-35dB:d=0.2', '-f', 'null', '-'], { encoding: 'utf8' });
const ends = [...sd.stderr.matchAll(/silence_end: ([\d.]+)/g)].map(m => +m[1]);
const snap = (est, win = 2) => { let best = est, bd = win; for (const e of ends) { const d = Math.abs(e - est); if (d < bd) { bd = d; best = e; } } return best; };
const tot = paras.reduce((a, p) => a + p.length, 0); let acc = 0; const PB = [0];
for (let i = 0; i < paras.length - 1; i++) { acc += paras[i].length; PB.push(snap(acc / tot * VD)); }
PB.push(VD);

// ---------- assets ----------
const BG = {}, SP = {}, META = {};
for (const f of fs.readdirSync('bg')) BG[f.replace('.jpg', '')] = await loadImage('bg/' + f);
const MAG = n => n.startsWith('f') && n !== 'father';
for (const f of fs.readdirSync('spr')) {
  const name = f.replace('.jpg', ''), mag = MAG(name);
  const img = await loadImage('spr/' + f), w = img.width, h = img.height, cv = K.createCanvas(w, h), c = cv.getContext('2d');
  c.drawImage(img, 0, 0); const d = c.getImageData(0, 0, w, h), p = d.data; let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = p[i], g = p[i + 1], b = p[i + 2], k = mag ? Math.min(r, b) - g : g - Math.max(r, b);
    const a = k > 70 ? 0 : k < 25 ? 1 : 1 - (k - 25) / 45;
    if (k > 0) { if (mag) { const m = g + 20; p[i] = Math.min(r, m + 30); p[i + 2] = Math.min(b, m + 30); } else p[i + 1] = Math.max(r, b) + (g - Math.max(r, b)) * .15; }
    p[i + 3] = Math.round(a * 255);
    if (a > .5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  c.putImageData(d, 0, 0); const tw = x1 - x0 + 1, th = y1 - y0 + 1, out = K.createCanvas(tw, th);
  out.getContext('2d').drawImage(cv, x0, y0, tw, th, 0, 0, tw, th); SP[name] = out;
  // head anchor: centre of opaque pixels in the top 15% of the trimmed figure (stable across walk frames)
  const od = out.getContext('2d').getImageData(0, 0, tw, Math.max(1, Math.round(th * .15))).data; let sx = 0, n = 0;
  for (let i = 3; i < od.length; i += 4) if (od[i] > 128) { sx += ((i - 3) / 4) % tw; n++; }
  META[name] = { hx: n ? sx / n : tw / 2, w: tw, h: th };
}
const FACE = { f_dua: 'R', f_give: 'R', father: 'L', builder1: 'L', builder2: 'L', students: 'L' };
// walk cycle: contact → down → passing → up, for each leg
const WALK = ['fw0', 'fw1', 'fw6', 'fw3', 'fw4', 'fw5', 'fw7', 'fw2'];
const WALK_H = Math.max(...WALK.map(n => META[n].h)); // one shared scale for the whole cycle

// ---------- helpers ----------
function spr(c, n, x, y, hgt, o = {}) {
  const s = SP[n]; if (!s) throw new Error('no sprite ' + n);
  const k = hgt / s.height, w = s.width * k, sc = o.s ?? 1, a = o.a ?? 1; if (sc <= .001 || a <= 0) return;
  const flip = o.face && FACE[n] && o.face !== FACE[n];
  c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(o.rot || 0); c.scale((flip ? -1 : 1) * sc, sc);
  if (o.shadow !== false && !o.mid) contact(c, 0, -2, w * .38, .3);
  const yo = o.mid ? hgt / 2 : 0;
  if (o.alive) { const t = o.t || 0, br = 1 + .014 * Math.sin(t * 2.3 + (o.ph || 0)), sw = o.sway ?? 3, N = 26; for (let i = 0; i < N; i++) { const v0 = i / N, dx = sw * Math.pow(1 - v0, 1.6) * Math.sin(t * 1.6 + (o.ph || 0)), dh = hgt * br; c.drawImage(s, 0, s.height * v0, s.width, s.height / N + 1, -w / 2 + dx, -dh + dh * v0 + yo, w, dh / N + 1); } }
  else c.drawImage(s, -w / 2, -hgt + yo, w, hgt);
  c.restore();
}
// walker: frames share one scale (by tallest frame) and are aligned on the head, feet on the ground line
const CYCLE = 1.1; // seconds per full cycle (2 steps)
function walker(c, x, y, hgt, t, face = 'R') {
  const fi = Math.floor((t / CYCLE) * WALK.length) % WALK.length, n = WALK[fi], m = META[n], k = hgt / WALK_H;
  const dir = face === 'R' ? 1 : -1, w = m.w * k, h = m.h * k;
  c.save(); c.translate(x, y); c.scale(dir, 1); contact(c, 0, -2, w * .35, .3);
  c.drawImage(SP[n], -m.hx * k, -h, w, h); c.restore();
}
const STRIDE = h => h * .42; // ground covered per step at this size → speed that keeps feet planted
const walkSpeed = h => (STRIDE(h) * 2) / CYCLE;
function bgDraw(c, n) { c.drawImage(BG[n], 0, 0, W, H); }
// one shared camera: zoom z around focus (fx,fy); eased with a settle (hold) at the end
function cam(c, t, d, z0, z1, fx0 = W / 2, fy0 = H / 2, fx1 = fx0, fy1 = fy0, settle = .75) {
  const p = eio(clamp(t / (d * settle))), z = lerp(z0, z1, p), fx = lerp(fx0, fx1, p), fy = lerp(fy0, fy1, p);
  const zx = Math.max(z, 1), fxc = clamp(fx, W / (2 * zx), W - W / (2 * zx)), fyc = clamp(fy, H / (2 * zx), H - H / (2 * zx));
  c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-fxc, -fyc);
}
function light(c, x, y, r, rgb, a) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, r, rgb, a); c.restore(); }
function tint(c, rgb, a) { if (a > 0) { c.fillStyle = `rgba(${rgb},${a})`; c.fillRect(0, 0, W, H); } }
function dust(c, t, n = 40) { c.save(); for (let i = 0; i < n; i++) { const x = (hash(i) * W + t * 12 + Math.sin(t * .7 + i) * 20) % W, y = (hash(i + 1) * H - t * 8 + H) % H; c.fillStyle = `rgba(255,235,190,${.25 + .2 * Math.sin(t * 2 + i)})`; c.beginPath(); c.arc(x, y, 1 + hash(i + 2) * 2, 0, 7); c.fill(); } c.restore(); }
function sparks(c, t, n = 30) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const x = hash(i + 1) * W, y = ((hash(i + 2) * H - t * 30 * (.5 + hash(i))) % H + H) % H; c.fillStyle = `rgba(255,215,120,${.5 * (.5 + .5 * Math.sin(t * 3 + i))})`; c.beginPath(); c.arc(x, y, 1.5 + hash(i + 4) * 2.5, 0, 7); c.fill(); } c.restore(); }
const pop = (t, b, d = .45) => backOut(since(t, b, d));
function cap(c, t, a, b, col = '#ffe2a8') { title(c, a, W / 2, 180, since(t, .15, .5), { size: 60, color: col, stroke: '#1d140c' }); if (b) title(c, b, W / 2, 262, since(t, .55, .5), { size: 40, color: '#ffffff', stroke: '#1d140c' }); }
const GY = 1120;

// ---------- shots: [paragraph][shots] ----------
const P = [
  // 0 hook: wide establishing → close-up reaction
  [(c, t, d) => { c.save(); cam(c, t, d, 1.0, 1.12, W / 2, H * .45); bgDraw(c, 'fez_today'); c.restore(); sparks(c, t, 20); cap(c, t, 'DUNIYA KI SAB SE PURANI', 'UNIVERSITY — AAJ BHI JAARI'); },
   (c, t, d) => { c.save(); cam(c, t, d, 1.05, 1.0); bgDraw(c, 'mosque'); tint(c, '20,10,0', .25); spr(c, 'f_close', W / 2, H + 40, 860, { alive: true, t, sway: 2, shadow: false }); c.restore(); cap(c, t, 'BANAYI...', 'EK MUSLIM KHATOON NE'); }],
  // 1 migration: walk with stride-matched travel; camera follows her
  [(c, t, d) => { const h = 380, sp = walkSpeed(h) * .55, x0 = 60, xs = W * .48, tArr = (xs - x0) / sp, x = Math.min(xs, x0 + sp * t); c.save(); cam(c, t, d, 1.0, 1.06, W * .55, H * .55); bgDraw(c, 'caravan'); spr(c, 'father', W * .78, GY - 10, 400, { face: 'L', alive: true, t: t + 1, sway: 2 }); if (t < tArr) walker(c, x, GY, h, t * .55, 'R'); else { const m = META.fw6, k = h / WALK_H; c.save(); c.translate(x, GY); contact(c, 0, -2, m.w * k * .35, .3); c.drawImage(SP.fw6, -m.hx * k, -m.h * k, m.w * k, m.h * k); c.restore(); } c.restore(); cap(c, t, '9VIN SADI', 'TUNISIA SE HIJRAT'); },
   (c, t, d) => { const h = 440, x = 40 + walkSpeed(h) * .6 * t; c.save(); const fx = clamp(x, W * .3, W * .7); cam(c, t, d, 1.08, 1.08, fx, H * .55, fx, H * .55, 1); bgDraw(c, 'medina'); walker(c, x, GY, h, t * .6, 'R'); c.restore(); cap(c, t, 'FEZ', 'MOROCCO'); }],
  // 2 father, inheritance
  [(c, t, d) => { c.save(); cam(c, t, d, 1.0, 1.08, W / 2, H * .6); bgDraw(c, 'home'); light(c, W * .5, 760, 300, '255,190,110', .25 + .05 * Math.sin(t * 5)); spr(c, 'father', W * .3, GY, 440, { face: 'R', alive: true, t, ph: 1 }); spr(c, 'f_master', W * .72, GY, 440, { alive: true, t }); c.restore(); cap(c, t, 'WALID: KAMYAB TAJIR', ''); },
   (c, t, d) => { c.save(); cam(c, t, d, 1.05, 1.14, W * .55, H * .6); bgDraw(c, 'home'); tint(c, '5,10,30', .35); light(c, W * .3, 820, 200, '255,180,100', .3 + .08 * Math.sin(t * 7)); spr(c, 'lamp', W * .3, 900, 150, { shadow: false }); spr(c, 'f_think', W * .62, GY, 460, { alive: true, t }); c.restore(); cap(c, t, 'WIRASAT', 'WALID AUR SHOHAR KE BAAD'); }],
  // 3 the choice: medium → close-up
  [(c, t, d) => { c.save(); cam(c, t, d, 1.0, 1.15, W / 2, H * .62); bgDraw(c, 'home'); tint(c, '5,10,30', .3); spr(c, 'f_think', W / 2, GY, 480, { alive: true, t }); c.restore(); cap(c, t, 'APNE UPAR KHARCH?', ''); },
   (c, t, d) => { c.save(); cam(c, t, d, 1.0, 1.06); bgDraw(c, 'home'); tint(c, '5,10,30', .45); light(c, W / 2, 500, 400, '255,210,140', .3 * since(t, .3, 1.5)); spr(c, 'f_close', W / 2, H + 40, 880, { alive: true, t, sway: 2, shadow: false }); c.restore(); cap(c, t, 'YA... SADIYON KA KAAM?', ''); }],
  // 4 859: wide site → contact insert (coins) → result/hold (dua while fasting)
  [(c, t, d) => { c.save(); cam(c, t, d, 1.0, 1.06, W / 2, H * .6); bgDraw(c, 'site'); dust(c, t); const bx = lerp(W * .95, W * .55, (t / d) % 1); spr(c, 'builder1', bx, GY - 60 + Math.abs(Math.sin(t * 7)) * -6, 300, { face: 'L' }); spr(c, 'f_give', W * .62, GY + 30, 440, { face: 'L', alive: true, t }); c.restore(); cap(c, t, '859 CE', 'MASJID KI BUNYAAD'); },
   (c, t, d) => { c.save(); cam(c, t, d, 1.1, 1.0, W / 2, H / 2); bgDraw(c, 'site'); tint(c, '20,10,0', .45); spr(c, 'pouch', W / 2, H * .55, 620, { mid: true, shadow: false, s: lerp(.9, 1, ease(since(t, 0, .6))) }); sparks(c, t, 25); c.restore(); cap(c, t, 'APNI WIRASAT SE', ''); },
   (c, t, d) => { c.save(); cam(c, t, d, 1.04, 1.1, W / 2, H * .62); bgDraw(c, 'site'); tint(c, '60,25,0', .3); light(c, W * .7, 300, 400, '255,170,80', .3); spr(c, 'f_dua', W * .5, GY, 460, { face: 'R', alive: true, t, sway: 2 }); c.restore(); cap(c, t, 'KAHA JATA HAI...', 'ROZE RAKHTI RAHEIN'); }],
  // 5 the result: reveal → teaching
  [(c, t, d) => { c.save(); cam(c, t, d, 1.15, 1.0, W / 2, H * .7, W / 2, H * .5); bgDraw(c, 'mosque'); spr(c, 'f_proud', W / 2, GY + 40, 440, { alive: true, t, sway: 2 }); c.restore(); sparks(c, t, 20); cap(c, t, 'AL-QARAWIYYIN', 'FEZ, MOROCCO'); },
   (c, t, d) => { c.save(); cam(c, t, d, 1.0, 1.06, W / 2, H * .6); bgDraw(c, 'classroom'); spr(c, 'students', W * .5, GY, 300, { face: 'L', alive: true, t, sway: 1.5 }); c.restore(); ['QURAN', 'FIQH', 'RIYAZI', 'FALAKIYAT', 'TIB'].forEach((s, k) => title(c, s, W / 2, 380 + k * 80, backOut(since(t, .4 + k * (d * .14), .4)), { size: 52, color: k % 2 ? '#ffffff' : '#ffe2a8', stroke: '#1d140c' })); }],
  // 6 record
  [(c, t, d) => { c.save(); cam(c, t, d, 1.0, 1.1, W / 2, H * .45); bgDraw(c, 'fez_today'); c.restore(); title(c, String(Math.round(lerp(859, 2026, ease(since(t, .3, d * .6))))), W / 2, 520, 1, { size: 130, color: '#ffffff', stroke: '#1d140c', pop: false }); cap(c, t, 'GUINNESS WORLD RECORDS', 'SAB SE PURANA TALEEMI IDARA'); },
   (c, t, d) => { c.save(); cam(c, t, d, 1.08, 1.0, W / 2, H * .6); bgDraw(c, 'classroom'); spr(c, 'students', W * .5, GY, 320, { face: 'L', alive: true, t, sway: 1.5 }); c.restore(); cap(c, t, 'AAJ TAK JAARI', ''); }],
  // 7 payoff
  [(c, t, d) => { c.save(); cam(c, t, d, 1.0, 1.08, W / 2, H * .6); bgDraw(c, 'mosque'); light(c, W / 2, 500, 420, '255,220,150', .3); spr(c, 'f_dua', W / 2, GY, 470, { face: 'R', alive: true, t, sway: 2 }); c.restore(); sparks(c, t); cap(c, t, '1,200 SAAL PEHLE', 'ILM PAR LAGAYA PAISA'); },
   (c, t, d) => { c.save(); cam(c, t, d, 1.12, 1.0, W / 2, H * .45); bgDraw(c, 'fez_today'); c.restore(); sparks(c, t, 40); title(c, 'SADQA-E-JARIYA', W / 2, 560, backOut(since(t, .4, .5)), { size: 84, color: '#ffe2a8', stroke: '#1d140c' }); }],
];
if (P.length !== paras.length) throw new Error(`paras ${paras.length} vs specs ${P.length}`);
const SHOTS = [];
P.forEach((sp, i) => { const a = V(PB[i]), b = V(PB[i + 1]), n = sp.length; const cuts = [a]; for (let k = 1; k < n; k++) { const est = a + (b - a) * k / n; let m = est, bd = (b - a) / (n * 3); for (const e of ends.map(V)) { const dd = Math.abs(e - est); if (dd < bd) { bd = dd; m = e; } } cuts.push(m); } cuts.push(b); sp.forEach((f, k) => SHOTS.push([cuts[k], cuts[k + 1], f])); });
SHOTS[0][0] = 0; SHOTS[SHOTS.length - 1][1] = DUR;
console.log('shots', SHOTS.length, SHOTS.map(s => s[0].toFixed(1)).join(' '));

const XF = .35, cv = K.createCanvas(W * SC, H * SC), ctx = cv.getContext('2d'), tmp = K.createCanvas(W * SC, H * SC), tctx = tmp.getContext('2d');
function draw(c, i, t) { const [a, b, f] = SHOTS[i]; c.save(); c.setTransform(SC, 0, 0, SC, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); f(c, Math.max(0, t - a), b - a); vignette(c, .35); c.restore(); }
let cur = 0;
function frame(t) { while (cur < SHOTS.length - 1 && t >= SHOTS[cur + 1][0]) cur++; draw(ctx, cur, t); if (cur > 0 && t - SHOTS[cur][0] < XF) { draw(tctx, cur - 1, t); ctx.globalAlpha = 1 - (t - SHOTS[cur][0]) / XF; ctx.drawImage(tmp, 0, 0); ctx.globalAlpha = 1; } }
if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); SHOTS.forEach(([a, b], k) => { cur = k; draw(ctx, k, a + (b - a) * .7); fs.writeFileSync(`prev/${String(k).padStart(2, '0')}.jpg`, cv.toBuffer('image/jpeg', 70)); }); process.exit(0); }
if (process.env.WALKTEST) { // 3 s walk strip test at 60 fps → walktest.mp4
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', 'walktest.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < 180; f++) { cur = 2; draw(ctx, 2, f / 60); ff.stdin.write(cv.toBuffer('image/jpeg', 85)); } ff.stdin.end(); await new Promise(r => ff.on('close', r)); process.exit(0);
}
const VID = 'q_video.mp4', OUT = 'qarawiyyin_short.mp4';
const N = Math.ceil(DUR * FPS); cur = 0;
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) { frame(f / FPS); const b = cv.toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); }
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';
const fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.6,afade=t=out:st=${(DUR - 1.5).toFixed(2)}:d=1.5,volume=0.045[m];[v][m]amix=inputs=2:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
fs.rmSync(VID);
console.log('done', OUT, DUR.toFixed(1));
