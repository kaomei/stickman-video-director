import { fileURLToPath } from 'url';
// Raazdan — Abebe Bikila: Olympic gold, barefoot (Rome 1960). Built on lib/layered.mjs:
// talking narrator (lip-sync), 8-step run cycle (4 key poses x 2 legs) on scrolling ground, whip transitions, impact.
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import * as L from '../../.claude/skills/desi-stickman-shorts/lib/layered.mjs';
const { K } = L; K.setStage(720, 1280, 1.5, 60);
const { W, H, SC, FPS } = K, { clamp, lerp, ease, backOut, since, title } = K;
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/'), AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(ROOT + '/ozone-project/bikila');

const LEAD = .2, VOICE = 'narration.wav';
const { DUR, cuts } = L.timeline(VOICE, 'script.txt', LEAD, [2, 2, 2, 2, 2, 3, 2, 2]);
await L.loadAssets('.', n => n.startsWith('b_') || n.startsWith('run'));
const sana = await L.makeTalker('../_cast/sana');
const env = L.envelope(VOICE, LEAD, FPS);
Object.assign(L.FACE, { b_pain: 'R' });
const RUN = L.makeCycle(['run0', 'run1', 'run2', 'run3', 'run0', 'run1', 'run2', 'run3'], .62, .55, [0, -.012, -.025, -.05, 0, -.012, -.025, -.05]);
const GY = 1120;
const cap = (c, t, a, b, col = '#ffe2a8') => { title(c, a, W / 2, 180, since(t, .15, .45), { size: 62, color: col, stroke: '#1d140c' }); if (b) title(c, b, W / 2, 262, since(t, .5, .45), { size: 40, color: '#ffffff', stroke: '#1d140c' }); };
const S = (bg, z0, z1, f0, f1, body, over) => (c, t, d) => { c.save(); L.cam(c, t, d, z0, z1, f0, f1); L.bgDraw(c, bg); body && body(c, t, d); c.restore(); over && over(c, t, d); };
// running shot: runner held on screen, ground scrolls at the stride speed (feet stay planted)
const runShot = (bg, h, xs, o = {}) => (c, t, d) => { const sp = RUN.speed(h); c.save(); L.cam(c, t, d, o.z ?? 1.0, o.z ?? 1.0, [W / 2, H / 2], [W / 2, H / 2], { drift: true }); L.bgScroll(c, bg, sp * t * (o.par ?? 1)); o.under && o.under(c, t, d); L.dustKick(c, xs - 10, GY, t, RUN.period, o.dust); RUN.draw(c, xs, GY, h, t, 'R'); c.restore(); if (o.lines) L.speedLines(c, t, GY - h, GY, 18, .5); o.over && o.over(c, t, d); };
const talker = (bg, line2) => (c, t, d) => { c.save(); L.cam(c, t, d, 1.0, 1.06); L.bgDraw(c, bg); L.tint(c, '10,5,0', .2); L.spr(c, 'b_close', W / 2, H + 30, 860, { alive: true, t, shadow: false }); c.restore(); line2 && line2(c, t, d); };

const P = [
  // 0 hook: Sana tells it, then the shoes
  [talker('arch', (c, t) => cap(c, t, 'OLYMPIC GOLD...', '')), (c, t, d) => { c.save(); L.cam(c, t, d, 1.15, 1.05); L.bgDraw(c, 'tent'); c.restore(); L.tint(c, '10,5,0', .5); L.spr(c, 'shoes', W / 2, H * .55, 360, { mid: true, s: backOut(since(t, .1, .5)) }); const x = since(t, d * .45, .3); if (x > 0) { c.save(); c.strokeStyle = '#ff4a3a'; c.lineWidth = 22; c.lineCap = 'round'; c.beginPath(); c.moveTo(W * .25, H * .42); c.lineTo(W * .25 + W * .5 * x, H * .42 + H * .26 * x); c.stroke(); c.restore(); } cap(c, t, 'BINA JOOTON KE!', ''); }],
  // 1 Rome 1960
  [S('start', 1.0, 1.08, [W / 2, H * .5], [W / 2, H * .55], null, (c, t) => cap(c, t, 'ROME, 1960', 'OLYMPICS')), S('start', 1.0, 1.05, [W / 2, H / 2], [W / 2, H / 2], (c, t) => L.spr(c, 'b_close', W / 2, H + 30, 860, { alive: true, t, shadow: false }), (c, t) => cap(c, t, 'ABEBE BIKILA', 'ETHIOPIA KA SIPAHI'))],
  // 2 shoes don't fit → barefoot
  [S('tent', 1.0, 1.08, [W / 2, H * .6], [W / 2, H * .62], (c, t) => L.spr(c, 'b_pain', W / 2, GY, 520, { face: 'R', alive: true, t }), (c, t) => cap(c, t, 'JOOTE FIT NAHI', 'CHHALE PAD GAYE')), S('tent', 1.12, 1.18, [W / 2, H * .6], [W / 2, H * .6], (c, t, d) => { const p = ease(since(t, d * .35, .5)); L.spr(c, 'shoes', lerp(W * .5, -200, p), lerp(GY - 80, GY - 260, p) + 300 * p * p, 220, { rot: -p * 2, shadow: p < .1 }); }, (c, t, d) => { L.impact(c, t, d * .35, W * .5, GY - 120); title(c, 'NANGE PAON!', W / 2, 300, backOut(since(t, d * .4, .45)), { size: 84, color: '#ffe2a8', stroke: '#1d140c' }); })],
  // 3 people amazed: 42 km
  [S('start', 1.04, 1.1, [W / 2, H * .6], [W / 2, H * .6], (c, t) => L.spr(c, 'crowd', W / 2, H + 60, 560, { alive: true, t, sway: 2, shadow: false }), (c, t, d) => { title(c, Math.round(lerp(0, 42, ease(since(t, .2, d * .6)))) + ' KM', W / 2, 420, 1, { size: 130, color: '#ffffff', stroke: '#1d140c', pop: false }); cap(c, t, 'LOG HAIRAAN', ''); }), S('start', 1.08, 1.14, [W / 2, H * .62], [W / 2, H * .62], (c, t) => L.spr(c, 'b_master', W / 2, GY, 560, { alive: true, t }), (c, t) => cap(c, t, 'PATHRILI SADAKEN', 'AUR JOOTE NAHI?'))],
  // 4 childhood in the highlands
  [runShot('hills', 430, W * .45, { dust: '190,160,110', over: (c, t) => cap(c, t, 'BACHPAN SE', 'PAHAADON MEIN NANGE PAON') }), runShot('hills', 620, W * .45, { dust: '190,160,110', lines: true })],
  // 5 the race into the night: sunset → torches → lead
  [runShot('start', 450, W * .45, { under: (c, t) => L.tint(c, '120,50,0', .25), over: (c, t) => cap(c, t, 'RACE SHAAM KO SHURU', '') }), runShot('appia', 450, W * .45, { dust: '120,90,60', under: (c, t) => L.torches(c, t, [[90, 760, .8], [630, 760, .8]]), lines: true, over: (c, t) => cap(c, t, 'MASHALON KI ROSHNI MEIN', '') }), runShot('appia', 680, W * .42, { dust: '120,90,60', lines: true, over: (c, t) => cap(c, t, 'SAB SE AAGE!', '') })],
  // 6 win, world record, first Black African Olympic gold
  [(c, t, d) => { c.save(); L.shakeAt(c, t, .25, 12); L.cam(c, t, d, 1.0, 1.06, [W / 2, H * .6]); L.bgDraw(c, 'arch'); L.torches(c, t, [[120, 700], [600, 700]]); L.spr(c, 'b_win', W / 2, GY, 600, { alive: true, t, s: backOut(since(t, .05, .4)) }); c.restore(); L.impact(c, t, .25, W / 2, GY - 420); L.sparks(c, t, 40); cap(c, t, 'WORLD RECORD!', '2:15:16'); },
   S('arch', 1.05, 1.1, [W / 2, H * .6], [W / 2, H * .6], (c, t) => L.spr(c, 'b_medal', W / 2, GY, 600, { alive: true, t }), (c, t) => { L.sparks(c, t, 30); cap(c, t, 'PEHLA SIYAH FAAM AFRIQI', 'OLYMPIC GOLD'); })],
  // 7 his words, Sana closes
  [S('arch', 1.0, 1.06, [W / 2, H / 2], [W / 2, H / 2], (c, t) => L.spr(c, 'b_close', W / 2, H + 30, 860, { alive: true, t, shadow: false }), (c, t) => cap(c, t, 'HIMMAT AUR AZM', 'SE JEETA')), talker('hills', (c, t) => cap(c, t, 'BINA JOOTON KE...', 'POORI DUNIYA SE AAGE'))],
];
const TR = ['whip', 'whip', 'cut', 'whip', 'whip', 'whip', 'cut', 'whip', 'whip', 'whip', 'whip', 'cut', 'cut', 'whip', 'fade', 'fade', 'cut', 'cut'];
const flat = P.flat();
if (flat.length !== cuts.length) throw new Error(`shots ${flat.length} vs cuts ${cuts.length}`);
const SHOTS = cuts.map(([, a, b], i) => ({ a, b: i === cuts.length - 1 ? DUR : b, tr: TR[i] || 'cut', f: flat[i] }));
console.log('shots', SHOTS.length, 'dur', DUR.toFixed(1));
const comp = L.compositor(SHOTS, SC);

if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); SHOTS.forEach((s, k) => { const t = lerp(s.a, s.b, .6); comp.setCur(k); comp.frame(t); fs.writeFileSync(`prev/${String(k).padStart(2, '0')}.jpg`, comp.cv.toBuffer('image/jpeg', 70)); }); process.exit(0); }
if (process.env.TEST) { const [a, b] = process.env.TEST.split(',').map(Number); const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', 'test.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] }); for (let t = a; t < b; t += 1 / 60) { const bf = comp.frame(t).toBuffer('image/jpeg', 85); if (!ff.stdin.write(bf)) await new Promise(r => ff.stdin.once('drain', r)); } ff.stdin.end(); await new Promise(r => ff.on('close', r)); process.exit(0); }

const VID = 'v.mp4', OUT = 'bikila_short.mp4', N = Math.ceil(DUR * FPS);
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) { const b = comp.frame(f / FPS).toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (f % 900 === 0) console.log('frame', f, '/', N); }
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';
const fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.6,afade=t=out:st=${(DUR - 1.5).toFixed(2)}:d=1.5,volume=0.05[m];[v][m]amix=inputs=2:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
fs.rmSync(VID); console.log('done', OUT, DUR.toFixed(1));
