// Raazdan — Ibn Battuta (1325–1354). HYBRID: AI backgrounds (bg/, assets.json) + code-drawn hero, long map route
// with camera follow, km counter, 3-laps globe, tags (lib/motion.mjs). Run: PREVIEW=1 node render.mjs | node render.mjs
import { fileURLToPath } from 'url';
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import * as L from '../../.claude/skills/desi-stickman-shorts/lib/layered.mjs';
import * as M from '../../.claude/skills/desi-stickman-shorts/lib/motion.mjs';
const { K } = L; K.setStage(720, 1280, 1.5, 60);
const { W, H, SC, FPS } = K, { lerp, backOut, since, title, hash, INK } = K;
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/'), AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(ROOT + '/ozone-project/ibn-battuta');
await L.loadAssets('.');
const LEAD = .2, VOICE = 'narration.wav';
const { DUR, cuts } = L.timeline(VOICE, 'script.txt', LEAD, [2, 2, 2, 2, 2, 2, 2, 2]);
const SUN = '255,200,120';
const bg = n => c => L.bgDraw(c, n);
const cap = (c, t, a, b, col = '#ffe066', at = .12) => { title(c, a, W / 2, 180, since(t, at, .4), { size: 62, color: col }); if (b) title(c, b, W / 2, 266, since(t, at + .35, .4), { size: 40, color: '#ffffff' }); };
const S = (draw, z0 = 1, z1 = 1.06, f0, f1, over) => (c, t, d) => { c.save(); L.cam(c, t, d, z0, z1, f0, f1); draw(c, t, d); c.restore(); over && over(c, t, d); K.vignette(c, .4); };
const BAG = { f: [-.2, -1.9] }; // hand on shoulder strap

const face = (t1, t2, col2, bgn = 'tangier') => (c, t, d) => {
  c.save(); L.cam(c, t, d, 1.0, 1.06, [W / 2, H * .5]); L.bgDraw(c, bgn); L.tint(c, '40,20,50', .3);
  K.hero(c, W / 2, 1690, 6, { t, mood: 'wow', look: [0, -1], id: 'face', rim: SUN, tilt: Math.sin(t * 1.6) * .03 });
  c.restore();
  title(c, t1, W / 2, 190, 1, { size: 64, color: '#ffe066', pop: false });
  if (t2) title(c, t2, W / 2, 285, col2 ? backOut(since(t, d * .3, .4)) : 1, { size: 46, color: col2 || '#ffffff', pop: !!col2 });
  K.vignette(c, .4);
};

// ---- world map in map space (1400 x 900), camera follows the route head (map-route skill) ----
const LAND = [
  [[-200, 380], [480, 360], [560, 420], [610, 720], [-200, 760]],                                   // N Africa
  [[-200, 80], [560, 60], [640, 280], [480, 330], [-200, 330]],                                       // Europe
  [[600, 420], [760, 430], [800, 560], [690, 650], [620, 500]],                                       // Arabia
  [[620, 60], [1600, 20], [1600, 600], [1260, 620], [1180, 540], [1020, 520], [960, 720], [880, 560], [800, 420], [640, 300]], // Asia + India
];
const C = { tangier: [60, 372], cairo: [560, 400], makkah: [700, 540], baghdad: [770, 360], multan: [890, 420], delhi: [960, 430], maldives: [930, 800], china: [1290, 520] };
const PATH = M.makePath([C.tangier, [300, 365], C.cairo, C.makkah, C.baghdad, [830, 380], C.multan, C.delhi, [900, 600], C.maldives, [1150, 760], [1230, 650], C.china], 30, 3);
const at = q => { let bi = 0, bd = 1e9; PATH.forEach((p, i) => { const dd = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dd < bd) { bd = dd; bi = i; } }); return bi / (PATH.length - 1); };
const F = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, at(v)]));
const NAMES = [['MOROCCO', C.tangier, 0], ['CAIRO', C.cairo, F.cairo], ['MAKKAH', C.makkah, F.makkah], ['BAGHDAD', C.baghdad, F.baghdad], ['MULTAN', C.multan, F.multan], ['DILLI', C.delhi, F.delhi], ['MALDIVES', C.maldives, F.maldives], ['CHINA', C.china, .985]];
function world(c, p, t) {
  c.fillStyle = '#8fc6d8'; c.fillRect(-3000, -3000, 8000, 8000);
  for (const poly of LAND) { c.beginPath(); poly.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.fillStyle = '#eed59a'; c.fill(); c.strokeStyle = '#8a6a3a'; c.lineWidth = 3; c.stroke(); }
  M.route(c, PATH, p, t, { color: '#e0392f', width: 7 });
  for (const [n, [x, y], at] of NAMES) { const a = M.smooth(at - .02, at + .03, p); if (a > 0) { c.fillStyle = INK; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); M.placeLabel(c, n, x, y - 18, a, { size: n === 'MULTAN' ? 30 : 24, color: n === 'MULTAN' ? '#1f7a3a' : '#4a4d52' }); } }
}
// mapShot(p0, p1, z): route progresses p0→p1, camera follows head at zoom z, optional pull-back to overview at end
const mapShot = (p0, p1, z = 1.3, over, pull = false, fixed) => (c, t, d) => {
  const p = lerp(p0, p1, M.smooth(.2, d * .85, t)), [hx, hy] = M.pathAt(PATH, Math.max(p, .001));
  const k = pull ? M.smooth(d * .55, d * .95, t) : 0, zz = lerp(z, .5, k), fx = fixed ? fixed[0] : lerp(hx, 700, k), fy = fixed ? fixed[1] : lerp(hy, 480, k);
  c.save(); c.translate(W / 2, H * .5); c.scale(zz, zz); c.translate(-fx, -fy); world(c, p, t); c.restore();
  over && over(c, t, d, p); K.vignette(c, .3);
};
const kmCard = (c, t, d, p) => M.card(c, 120, 1040, `${(Math.round(120000 * p / 100) * 100).toLocaleString('en-US')} KM`, p > .99 ? 'Zameen ke 3 chakkar!' : 'Ibn Battuta ka safar', M.smooth(.1, .4, t), { w: 480, h: 116, ts: 44, ss: 26, color: '#e0392f' });
// ---- globe with 3 laps (minimal-graphics orbit) ----
const globe = (c, t, d) => {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#140c3f'); g.addColorStop(1, '#26103f'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(217,210,255,${.3 + .5 * hash(i + 4) * (.6 + .4 * Math.sin(t * 2 + i))})`; c.beginPath(); c.arc(hash(i) * W, hash(i + 1) * H, .8 + hash(i + 2) * 2, 0, 7); c.fill(); }
  const cx = W / 2, cy = 680, r = 170;
  K.cel(c, () => { c.beginPath(); c.arc(cx, cy, r, 0, 7); }, '#3d8fd6', { bbox: [cx - r, cy - r, 2 * r, 2 * r], lw: 4 });
  c.save(); c.beginPath(); c.arc(cx, cy, r, 0, 7); c.clip(); c.fillStyle = '#6cc070'; for (const [x, y, rx, ry] of [[-60, -50, 70, 50], [60, 20, 60, 80], [-20, 90, 40, 30]]) { c.beginPath(); c.ellipse(cx + x + Math.sin(t * .3) * 20, cy + y, rx, ry, 0, 0, 7); c.fill(); } c.restore();
  const laps = M.smooth(.3, d * .8, t) * 3, R = 230;
  c.save(); c.strokeStyle = '#ffd34d'; c.lineWidth = 6; c.lineCap = 'round';
  for (let k = 0; k < 3; k++) { const f = Math.min(1, Math.max(0, laps - k)); if (f <= 0) break; c.globalAlpha = .45 + .25 * k; c.beginPath(); c.ellipse(cx, cy, R + k * 22, (R + k * 22) * .38, -.3, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); c.stroke(); }
  c.restore();
  const a = -Math.PI / 2 + (laps % 1) * Math.PI * 2, kk = Math.min(2, Math.floor(laps)), RR = R + kk * 22, px = cx + Math.cos(a) * RR * Math.cos(-.3) - Math.sin(a) * RR * .38 * Math.sin(-.3), py = cy + Math.cos(a) * RR * Math.sin(-.3) + Math.sin(a) * RR * .38 * Math.cos(-.3);
  if (laps < 3) M.sparkle(c, px, py, 16, 1);
  M.counter(c, Math.min(3, Math.floor(laps + .001)), W / 2, 1060, { size: 96, align: 'center', fmt: v => v + ' CHAKKAR', color: '#ffe066' });
  if (laps >= 3) M.burst(c, cx, cy, t, d * .82, { n: 22, d: 260 });
};
const walkOut = (c, t, d) => { L.bgDraw(c, 'tangier'); const x = lerp(220, 470, t / d), w = M.walk(t); K.hero(c, x, 1150 + M.walkBob(t, 9, 1.6), 1.6, { t, mood: 'calm', id: 'walk', rim: SUN, legs: w.legs, arms: { f: BAG.f, b: w.arms.b } }); };
const stormShot = (c, t, d) => { L.shakeAt(c, t, .2, 8); c.save(); c.translate(Math.sin(t * 2) * 10, Math.sin(t * 1.4) * 14); c.rotate(Math.sin(t * 1.7) * .03); c.translate(-20, -20); c.drawImage(L.BG.storm, 0, 0, W + 40, H + 40); c.restore(); if (Math.sin(t * 7) > .97) L.tint(c, '255,255,255', .5); L.speedLines(c, t, 0, H, 26, .25, -1); };

const P = [
  [face('21 SAAL KA LARKA...', '30 SAAL BAAD WAPAS!', '#ff8a6b'),
   S(walkOut, 1.0, 1.06, [W / 2, H * .7], [W / 2, H * .68], (c, t) => M.tag(c, 'MOROCCO, 1325', W / 2, 200, M.smooth(.2, .5, t), { bg: '#2f63c9', size: 38 }))],
  [S(bg('tangier'), 1.08, 1.0, [W / 2, H * .4], [W / 2, H * .5], (c, t) => { M.tag(c, 'IBN BATTUTA', W / 2, 200, M.smooth(.1, .4, t), { bg: '#ffc93b', color: '#2a1a00', size: 50 }); }),
   S((c, t) => { L.bgDraw(c, 'tangier'); L.tint(c, '40,20,50', .2); K.hero(c, W / 2, 1220, 3, { t, mood: 'calm', id: 'bag', rim: SUN, arms: BAG }); }, 1.0, 1.06, [W / 2, H * .6], [W / 2, H * .58], (c, t) => { M.tag(c, 'NA FAUJ', 210, 260, M.smooth(.1, .35, t), { bg: '#ff3d6e', tilt: -5 }); M.tag(c, 'NA KHAZANA', 500, 360, M.smooth(.6, .85, t), { bg: '#ff3d6e', tilt: 4 }); M.tag(c, 'SIRF SHAUQ', W / 2, 480, M.smooth(1.2, 1.45, t), { bg: '#3cf2a0', color: '#0d2a1e', size: 40, tilt: -2 }); })],
  [mapShot(0, F.multan - .04, 1.25), mapShot(F.multan - .04, F.delhi, 2.0, (c, t) => M.tag(c, 'HAMARA MULTAN!', W / 2, 220, M.smooth(.6, .9, t), { bg: '#3fa35b', size: 46 }))],
  [S((c, t) => { L.bgDraw(c, 'delhi'); K.hero(c, W / 2, 1160, 2.2, { t, mood: 'calm', id: 'qazi', rim: SUN, arms: { f: [-.9, -1.4] } }); }, 1.0, 1.06, [W / 2, H * .6], [W / 2, H * .58], (c, t) => M.tag(c, 'DILLI KA QAZI!', W / 2, 220, M.smooth(.3, .6, t), { bg: '#ffc93b', color: '#2a1a00', size: 46 })),
   S(bg('delhi'), 1.12, 1.0, [W / 2, H * .4], [W / 2, H * .5], (c, t) => cap(c, t, 'SAALON', 'WAHIN RAHA'))],
  [mapShot(F.delhi, 1, .8, (c, t) => cap(c, t, 'MALDIVES... CHINA!', '')),
   S(stormShot, 1.0, 1.05, [W / 2, H / 2], [W / 2, H / 2], (c, t) => { title(c, 'DAAKU... TOOFAN...', W / 2, 190, since(t, .1, .4), { size: 52, color: '#ffffff' }); title(c, 'SAB LOOT LIYA!', W / 2, 290, backOut(since(t, 1.2, .4)), { size: 64, color: '#ff6b4a' }); })],
  [mapShot(0, 1, .46, (c, t, d, p) => kmCard(c, t, d, M.smooth(.2, d * .85, t)), false, [720, 480]), globe],
  [S(bg('scribe'), 1.0, 1.1, [W / 2, H * .55], [W / 2, H * .6], (c, t) => { M.tag(c, 'KHUD NAHI LIKHA', W / 2, 200, M.smooth(.1, .4, t), { bg: '#ffffff', color: '#16181b', size: 40 }); M.tag(c, 'SUNAYA!', W / 2, 300, M.smooth(.8, 1.1, t), { bg: '#ff3d6e', size: 52, tilt: 4 }); }),
   S(bg('scribe'), 1.15, 1.3, [W * .55, H * .7], [W * .55, H * .72], (c, t) => cap(c, t, 'AAJ BHI', 'PARHI JAATI HAI', '#9dffc0'))],
  [S((c, t) => { L.bgDraw(c, 'china'); K.hero(c, W / 2, 1180, 2.2, { t, mood: 'calm', id: 'end', rim: SUN, face: -1, look: [0, -.5], arms: BAG }); }, 1.0, 1.06, [W / 2, H * .55], [W / 2, H * .55], (c, t) => cap(c, t, 'AAPKO MAUQA MILE...', '')),
   face('AAP BHI NIKAL JAATE?', 'COMMENT: HAAN / NAHI', '#9dffc0')],
];
const TR = ['whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip'];
const flat = P.flat();
if (flat.length !== cuts.length) throw new Error(`shots ${flat.length} vs cuts ${cuts.length}`);
const SHOTS = cuts.map(([, a, b], i) => ({ a, b: i === cuts.length - 1 ? DUR : b, tr: TR[i] || 'cut', f: (c, t, d) => { flat[i](c, t, d); K.paper(c); } }));
const comp = L.compositor(SHOTS, SC);
console.log('shots', SHOTS.length, 'dur', DUR.toFixed(1));
if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); SHOTS.forEach((s, k) => { const t = lerp(s.a, s.b, .7); comp.setCur(k); comp.frame(t); fs.writeFileSync(`prev/s_${String(k).padStart(2, '0')}.jpg`, comp.cv.toBuffer('image/jpeg', 70)); }); process.exit(0); }
const VID = 'v.mp4', OUT = 'ibn_battuta_short.mp4', N = Math.ceil(DUR * FPS);
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) { const b = comp.frame(f / FPS).toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (f % 900 === 0) console.log('frame', f, '/', N); }
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';
const fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.5,afade=t=out:st=${(DUR - 1.5).toFixed(2)}:d=1.5,volume=0.045[m];[v][m]amix=inputs=2:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
fs.rmSync(VID); console.log('done', OUT, DUR.toFixed(1));
