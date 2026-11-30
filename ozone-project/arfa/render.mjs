import { fileURLToPath } from 'url';
// Raazdan — Arfa Karim: youngest Microsoft Certified Professional at 9. Built on lib/layered.mjs:
// talking narrator (lip-sync), 4-key walk cycle (contact/passing x 2), whip transitions, shared camera, close-ups.
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import * as L from '../../.claude/skills/desi-stickman-shorts/lib/layered.mjs';
const { K } = L; K.setStage(720, 1280, 1.5, 60);
const { W, H, SC, FPS } = K, { lerp, ease, backOut, since, title, hash } = K;
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/'), AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(ROOT + '/ozone-project/arfa');

const LEAD = .2, VOICE = 'narration.wav';
const { DUR, cuts } = L.timeline(VOICE, 'script.txt', LEAD, [2, 2, 2, 2, 2, 2, 2, 2]);
await L.loadAssets('.', () => false);
const sana = await L.makeTalker('../_cast/sana');
const env = L.envelope(VOICE, LEAD, FPS);
Object.assign(L.FACE, { a_type: 'R', gates: 'R' });
const WALK = L.makeCycle(['a_w0', 'a_w1', 'a_w2', 'a_w3'], 1.0, .38, [0, -.012, 0, -.012]);
const GY = 1120;
const cap = (c, t, a, b, col = '#ffe2a8') => { title(c, a, W / 2, 180, since(t, .15, .45), { size: 60, color: col, stroke: '#1d140c' }); if (b) title(c, b, W / 2, 262, since(t, .5, .45), { size: 40, color: '#ffffff', stroke: '#1d140c' }); };
const S = (bg, z0, z1, f0, f1, body, over) => (c, t, d) => { c.save(); L.cam(c, t, d, z0, z1, f0, f1); L.bgDraw(c, bg); body && body(c, t, d); c.restore(); over && over(c, t, d); };
const talker = (bg, over) => (c, t, d) => { c.save(); L.cam(c, t, d, 1.08, 1.0); L.bgDraw(c, bg); L.tint(c, '10,5,0', .45); c.restore(); L.spr(c, 'a_close', W / 2, H + 30, 860, { alive: true, t, shadow: false }); over && over(c, t, d); };
// walk in: stride-matched travel, then settle on a standing pose
const walkIn = (bg, h, x0, x1, stand, over) => (c, t, d) => { const sp = WALK.speed(h), tArr = (x1 - x0) / sp, x = Math.min(x1, x0 + sp * t); c.save(); L.cam(c, t, d, 1.04, 1.08, [W / 2, H * .6]); L.bgDraw(c, bg); if (t < tArr) WALK.draw(c, x, GY, h, t, 'R'); else L.spr(c, stand, x, GY, h * 1.02, { alive: true, t, s: backOut(since(t, tArr, .3)) * .04 + .96 }); c.restore(); over && over(c, t, d); };
// a_type sprite includes the desk, so the "talker" world time is absolute for lip-sync
const P = [
  // 0 hook: Sana, then a counter "9"
  [(c, t, d) => { c.save(); L.cam(c, t, d, 1.08, 1.0); L.bgDraw(c, 'room'); L.tint(c, '10,5,0', .45); c.restore(); L.spr(c, 'a_close', W / 2, H + 30, 860, { alive: true, t, shadow: false }); cap(c, t, 'SIRF 9 SAAL KI UMAR', ''); },
   S('lab', 1.0, 1.08, [W / 2, H / 2], [W / 2, H * .55], null, (c, t, d) => { title(c, String(Math.round(lerp(1, 9, ease(since(t, .2, d * .5))))), W / 2, 520, backOut(since(t, .1, .4)), { size: 260, color: '#ffe2a8', stroke: '#1d140c', pop: false }); cap(c, t, 'BADE ENGINEERON JAISA KAAM', ''); })],
  // 1 who: village, walk in
  [S('village', 1.0, 1.08, [W / 2, H * .5], [W / 2, H * .55], null, (c, t) => cap(c, t, 'FAISALABAD', 'EK CHHOTA SA GAAON')), walkIn('village', 470, -80, W * .5, 'a_master', (c, t) => cap(c, t, 'ARFA KARIM', ''))],
  // 2 programming instead of cartoons
  [S('room', 1.0, 1.1, [W / 2, H * .6], [W * .55, H * .62], (c, t) => L.spr(c, 'a_type', W * .5, GY + 40, 520, { face: 'R', alive: true, t, sway: 1.5 }), (c, t) => cap(c, t, 'CARTOON NAHI...', 'PROGRAMMING')), S('room', 1.15, 1.2, [W / 2, H * .55], [W / 2, H * .55], (c, t) => L.spr(c, 'a_close', W / 2, H + 30, 860, { alive: true, t, shadow: false }), (c, t) => { for (let i = 0; i < 14; i++) { const p = (t * .5 + hash(i)) % 1; title(c, ['{ }', '01', '</>', 'if', '()'][i % 5], 80 + hash(i + 2) * 560, 1100 - p * 800, Math.sin(p * Math.PI) * .7, { size: 34, color: '#bfe6ff', stroke: '#1d140c', pop: false }); } })],
  // 3 2004 exam → youngest MCP
  [S('lab', 1.04, 1.1, [W / 2, H * .6], [W / 2, H * .6], (c, t) => L.spr(c, 'a_type', W * .5, GY + 40, 500, { face: 'R', alive: true, t }), (c, t) => cap(c, t, '2004', 'MICROSOFT KA IMTEHAAN')), (c, t, d) => { c.save(); L.shakeAt(c, t, .3, 8); L.cam(c, t, d, 1.0, 1.05, [W / 2, H * .6]); L.bgDraw(c, 'lab'); L.spr(c, 'a_cert', W / 2, GY, 560, { alive: true, t, s: backOut(since(t, .1, .4)) }); c.restore(); L.impact(c, t, .3, W / 2, GY - 300); L.sparks(c, t, 30); cap(c, t, 'DUNIYA KI SAB SE KAM UMAR', 'MICROSOFT CERTIFIED PROFESSIONAL'); }],
  // 4 invited to the USA
  [S('campus', 1.0, 1.1, [W / 2, H * .5], [W / 2, H * .55], null, (c, t) => cap(c, t, 'AMERICA TAK KHABAR', '')), walkIn('campus', 440, -80, W * .4, 'a_master', (c, t) => { title(c, 'BILL GATES KI DAWAT', W / 2, 180, since(t, .15, .45), { size: 56, color: '#ffe2a8', stroke: '#1d140c' }); })],
  // 5 Pride of Performance
  [S('stage', 1.0, 1.08, [W / 2, H * .6], [W / 2, H * .6], (c, t) => L.spr(c, 'a_award', W / 2, GY, 540, { alive: true, t }), (c, t) => { L.sparks(c, t, 35); cap(c, t, 'PRIDE OF PERFORMANCE', ''); }), S('stage', 1.15, 1.22, [W / 2, H * .5], [W / 2, H * .5], (c, t) => L.spr(c, 'a_close', W / 2, H + 30, 860, { alive: true, t, shadow: false }), (c, t) => cap(c, t, 'ITNI CHHOTI UMAR MEIN', ''))],
  // 6 2012
  [S('stars', 1.0, 1.06, [W / 2, H / 2], [W / 2, H * .45], null, (c, t) => cap(c, t, '2012', 'SIRF 16 SAAL', '#d6e4ff')), S('stars', 1.06, 1.12, [W / 2, H * .45], [W / 2, H * .4], (c, t) => L.spr(c, 'a_close', W / 2, H + 30, 760, { alive: true, t, shadow: false, a: .55 }), null)],
  // 7 legacy: tech park, Sana closes
  [S('techpark', 1.1, 1.0, [W / 2, H * .6], [W / 2, H * .5], null, (c, t) => { L.sparks(c, t, 30, '200,230,255'); cap(c, t, 'ARFA SOFTWARE', 'TECHNOLOGY PARK, LAHORE'); }), (c, t, d) => { c.save(); L.cam(c, t, d, 1.08, 1.0); L.bgDraw(c, 'techpark'); L.tint(c, '10,5,20', .4); c.restore(); L.spr(c, 'a_close', W / 2, H + 30, 860, { alive: true, t, shadow: false }); cap(c, t, 'KHWAAB ZINDA HAI', ''); }],
];
const TR = ['whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'cut', 'whip', 'fade', 'fade', 'fade', 'fade', 'cut'];
const flat = P.flat();
if (flat.length !== cuts.length) throw new Error(`shots ${flat.length} vs cuts ${cuts.length}`);
var SHOTS = cuts.map(([, a, b], i) => ({ a, b: i === cuts.length - 1 ? DUR : b, tr: TR[i] || 'cut', f: flat[i] }));
console.log('shots', SHOTS.length, 'dur', DUR.toFixed(1));
const comp = L.compositor(SHOTS, SC);

if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); SHOTS.forEach((s, k) => { const t = lerp(s.a, s.b, .6); comp.setCur(k); comp.frame(t); fs.writeFileSync(`prev/${String(k).padStart(2, '0')}.jpg`, comp.cv.toBuffer('image/jpeg', 70)); }); process.exit(0); }
if (process.env.TEST) { const [a, b] = process.env.TEST.split(',').map(Number); const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', 'test.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] }); for (let t = a; t < b; t += 1 / 60) { const bf = comp.frame(t).toBuffer('image/jpeg', 85); if (!ff.stdin.write(bf)) await new Promise(r => ff.stdin.once('drain', r)); } ff.stdin.end(); await new Promise(r => ff.on('close', r)); process.exit(0); }

const VID = 'v.mp4', OUT = 'arfa_short.mp4', N = Math.ceil(DUR * FPS);
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) { const b = comp.frame(f / FPS).toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (f % 900 === 0) console.log('frame', f, '/', N); }
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';
const fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.6,afade=t=out:st=${(DUR - 1.5).toFixed(2)}:d=1.5,volume=0.045[m];[v][m]amix=inputs=2:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
fs.rmSync(VID); console.log('done', OUT, DUR.toFixed(1));
