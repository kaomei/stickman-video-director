// Raazdan — Mansa Musa's Hajj (1324). HYBRID: AI backgrounds (bg/, assets.json) + code-drawn hero, people, map route,
// gold graph and counters using lib/motion.mjs (ported from claude-animation-skills: map-route, graph, kurzgesagt tags,
// stick-figure walk cycle). Run: PREVIEW=1 node render.mjs | node render.mjs
import { fileURLToPath } from 'url';
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import * as L from '../../.claude/skills/desi-stickman-shorts/lib/layered.mjs';
import * as M from '../../.claude/skills/desi-stickman-shorts/lib/motion.mjs';
const { K } = L; K.setStage(720, 1280, 1.5, 60);
const { W, H, SC, FPS } = K, { lerp, eio, backOut, since, title, hash, INK } = K;
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/'), AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(ROOT + '/ozone-project/mansa-musa');
await L.loadAssets('.');
const LEAD = .2, VOICE = 'narration.wav';
const { DUR, cuts } = L.timeline(VOICE, 'script.txt', LEAD, [2, 2, 2, 2, 2, 2, 2, 2]);
const SUN = '255,200,120', GOLD = '255,205,80';
const bg = n => c => L.bgDraw(c, n);
const cap = (c, t, a, b, col = '#ffe066', at = .12) => { title(c, a, W / 2, 180, since(t, at, .4), { size: 62, color: col }); if (b) title(c, b, W / 2, 266, since(t, at + .35, .4), { size: 40, color: '#ffffff' }); };
const S = (draw, z0 = 1, z1 = 1.06, f0, f1, over) => (c, t, d) => { c.save(); L.cam(c, t, d, z0, z1, f0, f1); draw(c, t, d); c.restore(); over && over(c, t, d); K.vignette(c, .4); };
const coinsFall = (c, t, n = 40) => { for (let i = 0; i < n; i++) { const x = hash(i + 1) * W, y = ((hash(i + 2) * H + t * (260 + hash(i) * 200)) % (H + 80)) - 40; c.save(); c.translate(x, y); c.scale(Math.cos(t * 6 + i), 1); c.fillStyle = '#ffd34d'; c.strokeStyle = '#a8741a'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); c.stroke(); c.restore(); } };

// ---- face: hero reacts, blink + head sway (stick-figure "constant life") ----
const face = (t1, t2, col2, bgn = 'cairo') => (c, t, d) => {
  c.save(); L.cam(c, t, d, 1.0, 1.06, [W / 2, H * .5]); L.bgDraw(c, bgn); L.tint(c, '40,20,50', .3);
  K.hero(c, W / 2, 1690, 6, { t, mood: 'wow', look: [0, -1], id: 'face', rim: SUN, tilt: Math.sin(t * 1.6) * .03 });
  c.restore(); coinsFall(c, t, 14);
  title(c, t1, W / 2, 190, 1, { size: 64, color: '#ffe066', pop: false });
  if (t2) title(c, t2, W / 2, 285, col2 ? backOut(since(t, d * .3, .4)) : 1, { size: 46, color: col2 || '#ffffff', pop: !!col2 });
  K.vignette(c, .4);
};

// ---- parchment map with route (map-route skill) ----
const AFR = [[130, 520], [260, 470], [420, 470], [520, 500], [575, 520], [640, 620], [600, 700], [560, 760], [580, 880], [540, 1000], [470, 1100], [420, 1120], [380, 1040], [340, 920], [300, 820], [220, 800], [120, 760], [80, 660], [90, 580]];
const ARB = [[590, 500], [700, 520], [720, 600], [700, 700], [650, 740], [620, 640]];
const CITY = { niani: [200, 760], timbuktu: [250, 660], tuat: [330, 560], cairo: [540, 510], makkah: [655, 640] };
const PATH = M.makePath([CITY.niani, CITY.timbuktu, CITY.tuat, [450, 520], CITY.cairo, [600, 560], CITY.makkah], 40, 3);
function parchment(c) { c.fillStyle = '#9cc9d6'; c.fillRect(-80, -80, W + 160, H + 160); for (const poly of [AFR, ARB]) K.cel(c, () => { c.beginPath(); poly.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); }, '#eed59a', { bbox: [60, 460, 680, 680], lw: 3 });
  c.save(); c.globalAlpha = .18; for (let i = 0; i < 40; i++) { c.fillStyle = '#b08040'; c.beginPath(); c.arc(150 + hash(i) * 400, 540 + hash(i + 9) * 200, 8 + hash(i + 3) * 18, 0, 7); c.fill(); } c.restore(); }
const mapShot = (c, t, d) => {
  const p = M.smooth(.3, d * .78, t), [hx, hy] = M.pathAt(PATH, p), z = lerp(1.6, 1.05, M.smooth(0, d * .85, t));
  const k = (z - 1.05) / .55, fx = lerp(400, hx, k), fy = lerp(800, hy, k); c.save(); c.translate(W / 2, H * .55); c.scale(z * 1.05, z * 1.05); c.translate(-fx, -fy);
  parchment(c); M.placeLabel(c, 'SAHARA', 330, 640, M.smooth(.2, .6, t), { size: 30, color: '#a0763a' });
  M.route(c, PATH, p, t, { color: '#e0392f', width: 8 });
  M.placeLabel(c, 'MALI', CITY.niani[0], CITY.niani[1] + 40, M.smooth(.1, .4, t)); M.placeLabel(c, 'CAIRO', CITY.cairo[0], CITY.cairo[1] - 22, M.smooth(d * .45, d * .55, t));
  M.pinDrop(c, ...CITY.makkah, t, d * .74, { s: .9, color: '#3fa35b' }); M.placeLabel(c, 'MAKKAH', CITY.makkah[0], CITY.makkah[1] + 40, M.smooth(d * .8, d * .9, t));
  c.restore();
  M.card(c, 90, 1040, `${Math.round(5000 * p).toLocaleString('en-US')} KM`, p >= 1 ? 'Karachi → Dhaka → wapas!' : 'Mali → Makkah', M.smooth(.1, .4, t), { w: 540, h: 120, ts: 46, ss: 28, color: '#e0392f', icon: (c, x, y) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); } });
  K.vignette(c, .3);
};
// ---- walking hero across the dunes (stick-figure walk cycle) ----
const walkShot = (c, t, d) => { L.bgDraw(c, 'caravan'); const x = lerp(140, 520, t / d), w = M.walk(t); K.hero(c, x, 1120 + M.walkBob(t, 9, 1.8), 1.8, { t, mood: 'calm', id: 'walk', rim: SUN, ...w }); L.sparks(c, t, 20, '255,220,170'); };
// ---- giving to people: hero + crowd, coins burst (minimal-graphics burst) ----
const PEOPLE = [[150, 1110, '#7a4bc4'], [300, 1150, '#2f63c9'], [560, 1130, '#3fa35b'], [650, 1100, '#e0392f']];
const giveShot = (c, t, d) => { L.bgDraw(c, 'cairo'); L.tint(c, '40,20,40', .15);
  PEOPLE.forEach(([x, y], i) => { const happy = t > .6 + i * .35; K.hero(c, x, y, 1.4, { t: t + i, id: 'p' + i, scarf: false, face: x < W / 2 ? 1 : -1, mood: happy ? 'wow' : 'calm', squash: happy && t < .9 + i * .35 ? .3 : 0, arms: happy ? { f: [-2.4, .2] } : undefined }); });
  const hero = K.hero(c, W / 2 - 10, 1180, 2.1, { t, mood: 'calm', id: 'giver', rim: SUN, arms: { f: [-1.2 + Math.sin(t * 5) * .3, -.4] } });
  for (let i = 0; i < 4; i++) M.burst(c, PEOPLE[i][0], PEOPLE[i][1] - 150, t, .4 + i * .35, { n: 10, d: 50 });
};
// ---- gold value graph (graph skill) + years counter ----
const goldGraph = (c, t, d) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1840'); g.addColorStop(1, '#140c24'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const p = M.smooth(.3, d * .75, t), vals = [100, 100, 99, 62, 44, 46, 49, 53, 57, 61, 64, 68, 72];
  const [, , v] = M.graph(c, { x0: 90, x1: 630, y0: 1050, y1: 560 }, vals, 110, p, t, { color: '#ffd34d', tEnd: d * .78, bg: '#1a1030' });
  title(c, 'SONE KI QEEMAT', W / 2, 200, since(t, .1, .4), { size: 50, color: '#ffe066' }); title(c, '(CAIRO)', W / 2, 270, since(t, .3, .4), { size: 32, color: '#ffffff' });
  M.counter(c, Math.min(12, p * 12.4), W / 2, 450, { size: 110, align: 'center', fmt: v => Math.floor(v) + ' SAAL', color: '#ffffff' });
  M.tag(c, 'GIR GAYI!', 300, 820, M.smooth(d * .3, d * .38, t), { bg: '#ff3d6e' });
  c.save(); c.globalAlpha = .7; c.font = '600 24px "Segoe UI", sans-serif'; c.fillStyle = '#cfc6e8'; c.textAlign = 'center'; c.fillText('1324', 110, 1095); c.fillText('1336', 610, 1095); c.restore(); };
const timbuktu = (c, t, d) => { L.bgDraw(c, 'timbuktu'); for (let i = 0; i < 6; i++) M.sparkle(c, 120 + hash(i) * 480, 300 + hash(i + 5) * 500, 10 + 6 * Math.sin(t * 3 + i), .6); };
const kingThink = (c, t, d) => { L.bgDraw(c, 'king'); M.burst(c, W / 2, 560, t, .3, { n: 22, d: 220 }); };

const P = [
  [face('ITNA SONA BAANTA...', 'QEEMAT GIR GAYI!', '#ff8a6b'),
   S((c, t) => { L.bgDraw(c, 'cairo'); coinsFall(c, t); }, 1.0, 1.1, [W / 2, H * .5], [W / 2, H * .45], (c, t, d) => M.tag(c, 'CAIRO, 1324', W / 2, 1000, M.smooth(.2, .5, t), { bg: '#2f63c9', size: 36 }))],
  [S(bg('king'), 1.12, 1.0, [W / 2, H * .3], [W / 2, H * .45], (c, t) => { M.tag(c, 'MANSA MUSA', W / 2, 190, M.smooth(.1, .4, t), { bg: '#ffc93b', color: '#2a1a00', size: 44 }); M.tag(c, 'MALI KA BADSHAH', W / 2, 1060, M.smooth(.6, .9, t), { bg: '#2f63c9', tilt: 3 }); }),
   S(kingThink, 1.0, 1.08, [W / 2, H * .4], [W / 2, H * .4], (c, t) => cap(c, t, 'SAB SE AMEER?', 'KEHTE HAIN...'))],
  [mapShot, S(walkShot, 1.0, 1.05, [W / 2, H * .6], [W / 2, H * .6], (c, t) => cap(c, t, 'POORA SAHARA', 'PAIDAL AUR OONT PAR'))],
  [S(bg('caravan'), 1.0, 1.15, [W / 2, H * .35], [W / 2, H * .4], (c, t) => M.tag(c, 'HAZARON LOG', W / 2, 220, M.smooth(.2, .5, t), { bg: '#7a4bc4', size: 44 })),
   S((c, t) => { L.bgDraw(c, 'gold'); L.sparks(c, t, 40, GOLD); }, 1.0, 1.12, [W / 2, H * .3], [W / 2, H * .35], (c, t) => cap(c, t, 'SIRF SONA', ''))],
  [S(giveShot, 1.0, 1.05, [W / 2, H * .7], [W / 2, H * .68], (c, t) => cap(c, t, 'JO SAAMNE AATA', '')),
   S((c, t, d) => { L.bgDraw(c, 'cairo'); const r = K.hero(c, W / 2, 1300, 3.4, { t, mood: 'calm', id: 'g2', rim: SUN, arms: { f: [-1.8, -.3] } }); M.burst(c, W / 2 + 120, 640, t, .2, { n: 22, d: 200 }); M.burst(c, W / 2 + 120, 640, t, 1.2, { n: 22, d: 260 }); }, 1.0, 1.06, [W / 2, H * .55], [W / 2, H * .52], (c, t) => cap(c, t, 'BAANT DETA', 'GAREEB KO, FAQEER KO'))],
  [S((c, t) => { L.bgDraw(c, 'cairo'); coinsFall(c, t, 60); }, 1.05, 1.15, [W / 2, H * .5], [W / 2, H * .5], (c, t) => cap(c, t, 'SONA SASTA!', 'CAIRO MEIN', '#ffe066')),
   goldGraph],
  [S(timbuktu, 1.0, 1.08, [W / 2, H * .55], [W / 2, H * .5], (c, t) => { M.tag(c, 'SONA NAHI...', W / 2, 190, M.smooth(.1, .4, t), { bg: '#ffffff', color: '#16181b', size: 40 }); M.tag(c, 'ULAMA!', W / 2, 290, M.smooth(.7, 1, t), { bg: '#3cf2a0', color: '#0d2a1e', size: 52, tilt: 4 }); }),
   S(timbuktu, 1.1, 1.18, [W / 2, H * .7], [W / 2, H * .72], (c, t) => cap(c, t, 'TIMBUKTU', 'KITAABON KA SHEHAR', '#9dffc0'))],
  [S(bg('gold'), 1.0, 1.1, [W / 2, H * .35], [W / 2, H * .35], (c, t) => cap(c, t, 'AAPKE PAAS HOTA...', 'TO?')),
   face('AAP BHI BAANT DETE?', 'COMMENT: HAAN / NAHI', '#9dffc0')],
];
const TR = ['whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip'];
const flat = P.flat();
if (flat.length !== cuts.length) throw new Error(`shots ${flat.length} vs cuts ${cuts.length}`);
const SHOTS = cuts.map(([, a, b], i) => ({ a, b: i === cuts.length - 1 ? DUR : b, tr: TR[i] || 'cut', f: (c, t, d) => { flat[i](c, t, d); K.paper(c); } }));
const comp = L.compositor(SHOTS, SC);
console.log('shots', SHOTS.length, 'dur', DUR.toFixed(1));
if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); SHOTS.forEach((s, k) => { const t = lerp(s.a, s.b, .7); comp.setCur(k); comp.frame(t); fs.writeFileSync(`prev/s_${String(k).padStart(2, '0')}.jpg`, comp.cv.toBuffer('image/jpeg', 70)); }); process.exit(0); }
const VID = 'v.mp4', OUT = 'mansa_musa_short.mp4', N = Math.ceil(DUR * FPS);
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) { const b = comp.frame(f / FPS).toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (f % 900 === 0) console.log('frame', f, '/', N); }
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';
const fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.5,afade=t=out:st=${(DUR - 1.5).toFixed(2)}:d=1.5,volume=0.045[m];[v][m]amix=inputs=2:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
fs.rmSync(VID); console.log('done', OUT, DUR.toFixed(1));
