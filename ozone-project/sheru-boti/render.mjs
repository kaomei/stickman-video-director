import { fileURLToPath } from 'url';
// Raazdan × Sheru Bhai #1 — "Aakhri Boti". Multi-voice dialogue: narrator (Achernar, off-screen),
// Sheru Bhai (Algenib), Cheetah Seth (Fenrir). Each character lip-syncs ONLY to his own voice track.
// Rules: frame 1 = reacting face + title; one-word comment ask at the end; whip transitions; no SFX.
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import * as L from '../../.claude/skills/desi-stickman-shorts/lib/layered.mjs';
const { K } = L; K.setStage(720, 1280, 1.5, 60);
const { W, H, SC, FPS } = K, { lerp, ease, backOut, since, title } = K;
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/'), AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(ROOT + '/ozone-project/sheru-boti');

// ---------- assemble dialogue: line timings + one track per speaker ----------
const LEAD = .3, files = fs.readdirSync('lines').filter(f => f.endsWith('.wav')).sort();
const dur = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();
const LINES = []; { let t = LEAD; for (const f of files) { const sp = f.match(/_(\w)\.wav$/)[1], d = dur('lines/' + f); LINES.push({ f: 'lines/' + f, sp, a: t, b: t + d }); t += d + (sp === 'N' ? .35 : .25); } }
const DUR = LINES.at(-1).b + 1.2;
function mixTrack(out, pick) { const sel = LINES.filter(pick); const inp = sel.flatMap(l => ['-i', l.f]); const fc = sel.map((l, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=mono,adelay=${Math.round(l.a * 1000)}|${Math.round(l.a * 1000)}[a${i}]`).join(';') + ';' + sel.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${sel.length}:normalize=0,apad=whole_dur=${DUR.toFixed(2)},atrim=0:${DUR.toFixed(2)}[o]`; execFileSync('ffmpeg', ['-y', '-v', 'error', ...inp, '-filter_complex', fc, '-map', '[o]', out]); }
mixTrack('voice_all.wav', () => true); mixTrack('voice_S.wav', l => l.sp === 'S'); mixTrack('voice_C.wav', l => l.sp === 'C');
const envS = L.envelope('voice_S.wav', 0, FPS), envC = L.envelope('voice_C.wav', 0, FPS);
console.log('lines', LINES.map(l => l.sp + '@' + l.a.toFixed(1)).join(' '), 'dur', DUR.toFixed(1));

// ---------- assets ----------
await L.loadAssets('.', () => false);
const sheru = await L.makeTalker('../_cast/sheru'), cheetah = await L.makeTalker('../_cast/cheetah');
Object.assign(L.FACE, { s_bid: 'L', s_give: 'R', c_bid: 'R', kid: 'L' });
const GY = 1120;
const cap = (c, t, a, b, col = '#ffe2a8', at = .1) => { title(c, a, W / 2, 180, since(t, at, .35), { size: 64, color: col, stroke: '#1d140c' }); if (b) title(c, b, W / 2, 266, since(t, at + .3, .35), { size: 40, color: '#ffffff', stroke: '#1d140c' }); };
const S = (bg, z0, z1, f0, f1, body, over) => (c, t, d) => { c.save(); L.cam(c, t, d, z0, z1, f0, f1); L.bgDraw(c, bg); body && body(c, t, d); c.restore(); over && over(c, t, d); };
const face = (who, env, bg = 'closeup', over) => (c, t, d) => { c.save(); L.cam(c, t, d, 1.0, 1.05); L.bgDraw(c, bg); c.restore(); L.sparks(c, t, 18); who.draw(c, W / 2, H + 10, 960, L.clock.t, env, { alive: true }); over && over(c, t, d); };
const bid = (c, t, s, col = '#9dffc0') => { title(c, s, W / 2, 420, backOut(since(t, .15, .35)), { size: 110, color: col, stroke: '#1d140c' }); };

// ---------- shots: [lineIndex, fraction-of-line where the shot starts, draw] ----------
const SHOTS_DEF = [
  // L0 narrator: FRAME 1 = Sheru's face + title, then the last boti
  [0, 0, (c, t, d) => { face(sheru, () => 0, 'hall')(c, t, d); title(c, 'AAKHRI BOTI!', W / 2, 190, 1, { size: 78, color: '#ffe2a8', stroke: '#1d140c', pop: false }); title(c, 'SHERU BHAI vs CHEETAH SETH', W / 2, 282, 1, { size: 36, color: '#ffffff', stroke: '#1d140c', pop: false }); }, 'whip'],
  [0, .45, (c, t, d) => { c.save(); L.cam(c, t, d, 1.15, 1.0); L.bgDraw(c, 'buffet'); c.restore(); L.tint(c, '20,8,0', .35); L.light(c, W / 2, H * .55, 360, '255,200,120', .35); L.spr(c, 'deg', W / 2, H * .58, 560, { mid: true, s: lerp(.92, 1, ease(since(t, 0, .6))) }); cap(c, t, 'SIRF EK BOTI', ''); }, 'whip'],
  // L1 Sheru: "yeh boti... meri hai"
  [1, 0, face(sheru, envS, 'closeup'), 'whip'],
  // L2 Cheetah: "arey rukiye... das hazaar!"
  [2, 0, face(cheetah, envC, 'closeup', (c, t, d) => { if (t > d * .65) bid(c, t - d * .65, 'Rs 10,000', '#ffb347'); }), 'cut'],
  // L3 Sheru "ek lakh" — two-shot
  [3, 0, S('hall', 1.04, 1.08, [W / 2, H * .6], [W / 2, H * .6], (c, t) => { L.spr(c, 'c_bid', W * .27, GY, 460, { face: 'R', alive: true, t, ph: 1 }); L.spr(c, 's_bid', W * .72, GY, 520, { face: 'L', alive: true, t }); }, (c, t) => bid(c, t, 'Rs 1,00,000')), 'cut'],
  // L4 Cheetah "das lakh"
  [4, 0, S('hall', 1.1, 1.14, [W * .35, H * .6], [W * .35, H * .6], (c, t) => { c.save(); L.shakeAt(c, t, .05, 6); L.spr(c, 'c_bid', W * .35, GY, 560, { face: 'R', alive: true, t, sway: 6 }); c.restore(); }, (c, t) => bid(c, t, 'Rs 10,00,000', '#ffb347')), 'whip'],
  // L5 Sheru "poora shaadi hall" — impact
  [5, 0, (c, t, d) => { c.save(); L.shakeAt(c, t, d * .55, 12); L.cam(c, t, d, 1.0, 1.08, [W / 2, H * .6]); L.bgDraw(c, 'hall'); L.spr(c, 's_glasses', W / 2, GY, 600, { alive: true, t }); c.restore(); L.impact(c, t, d * .55, W / 2, 520); if (t > d * .55) title(c, 'POORA HALL!', W / 2, 300, backOut(since(t, d * .55, .4)), { size: 96, color: '#ffe2a8', stroke: '#1d140c' }); }, 'cut'],
  // L6 narrator: silence, Cheetah's jaw drops
  [6, 0, S('hall', 1.0, 1.25, [W / 2, H * .62], [W / 2, H * .5], (c, t) => L.spr(c, 'c_shock', W / 2, GY, 560, { alive: true, t, sway: 2 }), (c, t) => cap(c, t, 'SANNATA...', '')), 'whip'],
  // L7 narrator: the kid with an empty plate
  [7, 0, S('hall', 1.04, 1.08, [W / 2, H * .6], [W / 2, H * .6], (c, t, d) => { L.spr(c, 's_stand', W * .62, GY, 540, { alive: true, t }); L.spr(c, 'kid', W * .25, GY, 300, { face: 'R', s: backOut(since(t, d * .45, .4)), alive: true, t, sway: 2 }); }), 'cut'],
  [7, .6, S('hall', 1.15, 1.22, [W * .3, H * .7], [W * .3, H * .7], (c, t) => L.spr(c, 'kid', W * .32, GY + 40, 520, { face: 'R', alive: true, t, sway: 3 }), (c, t) => cap(c, t, 'KHAALI PLATE', '')), 'whip'],
  // L8 Sheru: "le beta... sher boti nahi khaata, dil jeetta hai"
  [8, 0, S('hall', 1.04, 1.1, [W / 2, H * .62], [W / 2, H * .62], (c, t) => { L.spr(c, 'kid', W * .72, GY, 300, { face: 'L', alive: true, t, sway: 2 }); L.spr(c, 's_give', W * .36, GY, 520, { face: 'R', alive: true, t }); }), 'cut'],
  [8, .45, face(sheru, envS, 'hall', (c, t) => cap(c, t, 'DIL JEETTA HAI', '')), 'whip'],
  // L9 narrator: applause; Cheetah peeks into the empty deg
  [9, 0, S('hall', 1.0, 1.06, [W / 2, H * .6], [W / 2, H * .6], (c, t) => { L.spr(c, 'guests', W / 2, H + 60, 620, { alive: true, t, sway: 3, shadow: false }); }, (c, t) => L.sparks(c, t, 45)), 'cut'],
  [9, .5, S('buffet', 1.05, 1.12, [W / 2, H * .62], [W / 2, H * .62], (c, t) => { L.spr(c, 'deg', W * .55, GY - 140, 340, { mid: true }); c.fillStyle = 'rgba(62,32,16,1)'; c.beginPath(); c.ellipse(W * .55, GY - 178, 108, 56, 0, 0, 7); c.fill(); L.spr(c, 'c_shock', W * .25, GY + 20, 460, { alive: true, t }); }, (c, t) => cap(c, t, 'CHEETAH SETH...', 'ABHI TAK DEG MEIN')), 'whip'],
  // L10 narrator: one-word comment ask
  [10, 0, S('hall', 1.06, 1.0, [W / 2, H * .62], [W / 2, H * .62], (c, t) => { L.spr(c, 's_stand', W * .66, GY, 520, { alive: true, t }); L.spr(c, 'kid', W * .3, GY, 300, { face: 'R', alive: true, t, sway: 2 }); }, (c, t, d) => { cap(c, t, 'BOTI KISE DETE?', ''); title(c, 'COMMENT: BACHA', W / 2, 520, backOut(since(t, d * .45, .4)), { size: 84, color: '#9dffc0', stroke: '#1d140c' }); }), 'cut'],
];
const SHOTS = SHOTS_DEF.map(([li, fr, f, tr], i) => { const l = LINES[li]; const a = i === 0 ? 0 : (fr === 0 ? l.a - (li ? .12 : 0) : l.a + (l.b - l.a) * fr); return { a, f, tr }; });
SHOTS.forEach((s, i) => { s.b = i < SHOTS.length - 1 ? SHOTS[i + 1].a : DUR; });
const comp = L.compositor(SHOTS, SC);

if (process.env.PREVIEW) { fs.mkdirSync('prev', { recursive: true }); SHOTS.forEach((s, k) => { const t = lerp(s.a, s.b, .6); comp.setCur(k); comp.frame(t); fs.writeFileSync(`prev/${String(k).padStart(2, '0')}.jpg`, comp.cv.toBuffer('image/jpeg', 70)); }); process.exit(0); }
if (process.env.TEST) { const [a, b] = process.env.TEST.split(',').map(Number); const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-ss', String(a), '-t', String(b - a), '-i', 'voice_all.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-shortest', 'test.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] }); for (let t = 0; t < b; t += 1 / 60) { if (t < a) continue; const bf = comp.frame(t).toBuffer('image/jpeg', 85); if (!ff.stdin.write(bf)) await new Promise(r => ff.stdin.once('drain', r)); } ff.stdin.end(); await new Promise(r => ff.on('close', r)); process.exit(0); }

const VID = 'v.mp4', OUT = 'sheru_boti_short.mp4', N = Math.ceil(DUR * FPS);
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) { const b = comp.frame(f / FPS).toBuffer('image/jpeg', 92); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (f % 900 === 0) console.log('frame', f, '/', N); }
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const music = AUD + 'music/' + (fs.existsSync(AUD + 'music/bgm-fluffing-a-duck.mp3') ? 'bgm-fluffing-a-duck.mp3' : 'bgm-teller-of-the-tales.mp3');
const fc = `[1:a]aresample=48000,volume=1.6[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.5,afade=t=out:st=${(DUR - 1.2).toFixed(2)}:d=1.2,volume=0.05[m];[v][m]amix=inputs=2:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},loudnorm=I=-14:TP=-1.5:LRA=11[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', 'voice_all.wav', '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
fs.rmSync(VID); console.log('done', OUT, DUR.toFixed(1));
