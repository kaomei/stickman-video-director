import { fileURLToPath } from 'url';
// Raazdan — Snake Island (Ilha da Queimada Grande). Winning formula: strange place / island.
// Rules: frame 1 = hero's terrified face + title; B8 grammar (wide → insert → result → reaction);
// one-word comment ask at the end; whip transitions; voice + music only.
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import * as L from '../../.claude/skills/desi-stickman-shorts/lib/layered.mjs';
const { K } = L; K.setStage(720, 1280, 1.5, 60);
const { W, H, SC, FPS } = K, { lerp, ease, backOut, since, title, hash, clamp } = K;
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/'), AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(ROOT + '/ozone-project/snake-island');

const LEAD = .2, VOICE = 'narration.wav';
const { DUR, cuts } = L.timeline(VOICE, 'script.txt', LEAD, [2, 2, 2, 2, 2, 2, 2, 2]);
await L.loadAssets('.', () => false);
Object.assign(L.FACE, { snake: 'L', bird: 'R' });
const GY = 1120;
const cap = (c, t, a, b, col = '#ffe066', at = .12) => { title(c, a, W / 2, 180, since(t, at, .4), { size: 62, color: col, stroke: '#0d1a0a' }); if (b) title(c, b, W / 2, 266, since(t, at + .35, .4), { size: 40, color: '#ffffff', stroke: '#0d1a0a' }); };
const S = (bg, z0, z1, f0, f1, body, over) => (c, t, d) => { c.save(); L.cam(c, t, d, z0, z1, f0, f1); L.bgDraw(c, bg); body && body(c, t, d); c.restore(); over && over(c, t, d); };
const leaves = (c, t, n = 20) => { c.save(); for (let i = 0; i < n; i++) { const x = (hash(i) * W + t * 40 + Math.sin(t + i) * 30) % W, y = (hash(i + 1) * H + t * 90 * (.5 + hash(i + 2))) % H; c.translate(0, 0); c.fillStyle = `rgba(60,${110 + 60 * hash(i + 3) | 0},40,.7)`; c.beginPath(); c.ellipse(x, y, 9, 4, t * 2 + i, 0, 7); c.fill(); } c.restore(); };
const waves = (c, t, y, a = .5) => { c.save(); c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 3; for (let k = 0; k < 4; k++) { c.beginPath(); for (let x = 0; x <= W; x += 20) { const yy = y + k * 40 + Math.sin(x * .03 + t * 2 + k) * 6; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); } c.restore(); };
const face = (txt1, txt2, col2) => (c, t, d) => { c.save(); L.cam(c, t, d, 1.0, 1.05); L.bgDraw(c, 'jungle'); c.restore(); leaves(c, t); L.spr(c, 'h_shock', W / 2, H + 30, 880, { alive: true, t, shadow: false }); title(c, txt1, W / 2, 190, 1, { size: 70, color: '#ffe066', stroke: '#0d1a0a', pop: false }); if (txt2) title(c, txt2, W / 2, 285, backOut(since(t, col2 ? d * .35 : 0, .4)), { size: 44, color: col2 || '#ffffff', stroke: '#0d1a0a', pop: !!col2 }); };

const P = [
  // 0 hook: FRAME 1 = terrified face + title → the island
  [face('YAHAN JAANA MANA HAI!', 'WAJAH: SAANP'), S('island', 1.15, 1.0, [W / 2, H * .45], [W / 2, H * .5], null, (c, t) => waves(c, t, H * .8, .35))],
  // 1 where: Brazil, 33 km → nickname
  [S('sea', 1.0, 1.1, [W / 2, H * .5], [W / 2, H * .5], null, (c, t, d) => { waves(c, t, H * .78); const p = ease(since(t, .3, d * .5)); c.save(); c.setLineDash([14, 10]); c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(W * .15, H * .42); c.lineTo(W * .15 + W * .45 * p, H * .42 + 120 * p); c.stroke(); c.restore(); cap(c, t, 'BRAZIL', '~33 KM SAHIL SE'); }),
   S('island', 1.0, 1.08, [W / 2, H * .5], [W / 2, H * .45], null, (c, t) => cap(c, t, 'SAANPON KA JAZEERA', ''))],
  // 2 sea rose, island cut off → snakes trapped
  [S('sea', 1.05, 1.0, [W / 2, H * .5], [W / 2, H * .5], null, (c, t, d) => { const y = lerp(H * .95, H * .62, ease(since(t, .2, d * .7))); L.tint(c, '0,0,0', 0); c.save(); c.fillStyle = 'rgba(30,90,140,.55)'; c.fillRect(0, y, W, H - y); c.restore(); waves(c, t, y, .5); cap(c, t, 'HAZARON SAAL PEHLE', 'SAMUNDAR UPAR AAYA'); }),
   S('jungle', 1.0, 1.08, [W / 2, H * .6], [W / 2, H * .55], (c, t) => L.spr(c, 'snakes', W / 2, H * .62, 520, { mid: true, alive: true, t, sway: 2 }), (c, t) => { leaves(c, t); cap(c, t, 'HAMESHA KE LIYE QAID', ''); })],
  // 3 golden lancehead: insert close-up
  [(c, t, d) => { c.save(); L.cam(c, t, d, 1.12, 1.0); L.bgDraw(c, 'jungle'); c.restore(); L.tint(c, '5,15,5', .45); L.light(c, W / 2, H * .55, 380, '255,220,90', .25); L.spr(c, 'snake', W / 2, H * .58, 640, { mid: true, face: 'L', s: lerp(.92, 1, ease(since(t, 0, .7))) }); cap(c, t, 'GOLDEN LANCEHEAD', ''); },
   S('island', 1.0, 1.0, [W / 2, H / 2], [W / 2, H / 2], null, (c, t, d) => { title(c, 'SIRF', W / 2, 440, since(t, .1, .3), { size: 60, color: '#ffffff', stroke: '#0d1a0a' }); title(c, 'ISI JAZEERE PAR', W / 2, 530, backOut(since(t, .4, .4)), { size: 70, color: '#ffe066', stroke: '#0d1a0a' }); })],
  // 4 birds only → venom so fast: bird flies in, snake strikes, impact
  [S('jungle', 1.04, 1.08, [W / 2, H * .55], [W / 2, H * .55], (c, t, d) => { L.spr(c, 'bird', lerp(-80, W * .55, clamp(t / d)), 420 + Math.sin(t * 9) * 12, 150, { mid: true, face: 'R' }); L.spr(c, 'snake', W * .7, 900, 300, { mid: true, face: 'L', alive: true, t }); }, (c, t) => cap(c, t, 'CHOOHE NAHI...', 'SIRF PARINDE')),
   (c, t, d) => { const at = d * .3, p = ease(since(t, at, .25)), fall = ease(since(t, at + .15, .8)); c.save(); L.shakeAt(c, t, at, 10); L.cam(c, t, d, 1.08, 1.08, [W / 2, H * .55]); L.bgDraw(c, 'jungle'); L.spr(c, 'bird', W * .5, lerp(430, 1020, fall), 150, { mid: true, face: 'R', rot: fall * 2.4 }); L.spr(c, 'snake', lerp(W * .72, W * .58, p), lerp(900, 560, p), 320, { mid: true, face: 'L', rot: -p * .3 }); c.restore(); L.impact(c, t, at + .15, W * .5, 440); title(c, 'ZEHAR ITNA TEZ!', W / 2, 200, backOut(since(t, at + .3, .4)), { size: 72, color: '#ff6b4a', stroke: '#0d1a0a' }); }],
  // 5 navy ban
  [S('boat', 1.0, 1.08, [W / 2, H * .55], [W / 2, H * .5], null, (c, t) => { waves(c, t, H * .86, .3); cap(c, t, 'BRAZIL NAVY KI PABANDI', ''); }),
   S('boat', 1.1, 1.16, [W / 2, H * .5], [W / 2, H * .45], (c, t) => L.spr(c, 'h_back', W * .5, GY, 440, { alive: true, t }), (c, t) => cap(c, t, 'SIRF SCIENTISTS', 'KHAAS IJAZAT SE'))],
  // 6 lighthouse legend → runs by itself
  [S('lighthouse', 1.0, 1.1, [W / 2, H * .5], [W / 2, H * .4], null, (c, t) => { L.tint(c, '20,0,40', .2); cap(c, t, 'KAHA JATA HAI...', 'AAKHRI NIGRAN WAPAS NAHI GAYA', '#d9c2ff'); }),
   S('lighthouse', 1.12, 1.18, [W / 2, H * .3], [W / 2, H * .3], null, (c, t) => { const a = t * 1.6; c.save(); c.globalCompositeOperation = 'lighter'; const x = W / 2, y = H * .27; const g = c.createLinearGradient(x, y, x + Math.cos(a) * 700, y + Math.sin(a) * 120); g.addColorStop(0, 'rgba(255,245,200,.6)'); g.addColorStop(1, 'rgba(255,245,200,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 700, y + Math.sin(a) * 120 - 60); c.lineTo(x + Math.cos(a) * 700, y + Math.sin(a) * 120 + 60); c.closePath(); c.fill(); c.restore(); cap(c, t, 'AAJ KHUD BAKHUD', 'CHALTA HAI'); })],
  // 7 the question + one-word comment ask (callback to the frame-1 face)
  [S('island', 1.06, 1.0, [W / 2, H * .5], [W / 2, H * .5], null, (c, t, d) => { title(c, 'Rs 1,00,000', W / 2, 460, backOut(since(t, .2, .4)), { size: 110, color: '#9dffc0', stroke: '#0d1a0a' }); cap(c, t, 'EK RAAT YAHAN?', ''); }),
   face('EK RAAT GUZAARENGE?', 'COMMENT: HAAN / NAHI', '#9dffc0')],
];
const TR = ['whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut'];
const flat = P.flat();
if (flat.length !== cuts.length) throw new Error(`shots ${flat.length} vs cuts ${cuts.length}`);
const SHOTS = cuts.map(([, a, b], i) => ({ a, b: i === cuts.length - 1 ? DUR : b, tr: TR[i] || 'cut', f: flat[i] }));
const comp = L.compositor(SHOTS, SC);
console.log('shots', SHOTS.length, 'dur', DUR.toFixed(1));

if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); SHOTS.forEach((s, k) => { const t = lerp(s.a, s.b, .6); comp.setCur(k); comp.frame(t); fs.writeFileSync(`prev/${String(k).padStart(2, '0')}.jpg`, comp.cv.toBuffer('image/jpeg', 70)); }); process.exit(0); }
const VID = 'v.mp4', OUT = 'snake_island_short.mp4', N = Math.ceil(DUR * FPS);
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) { const b = comp.frame(f / FPS).toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (f % 900 === 0) console.log('frame', f, '/', N); }
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';
const fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.5,afade=t=out:st=${(DUR - 1.5).toFixed(2)}:d=1.5,volume=0.045[m];[v][m]amix=inputs=2:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
fs.rmSync(VID); console.log('done', OUT, DUR.toFixed(1));
