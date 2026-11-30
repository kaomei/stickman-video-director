import { fileURLToPath } from 'url';
// Template: copy into ozone-project/<topic>/render.mjs, then edit CUTS + SCENES.
// Run:  PREVIEW=1,5,10 node render.mjs   (contact frames)   |   node render.mjs   (full)   |   AUDIO_ONLY=1 node render.mjs
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import * as K from '../../.claude/skills/desi-stickman-shorts/lib/stickfx.mjs';
const { W, H, SC, FPS } = (K.setStage(720, 1280, 1.5, 30), K);   // portrait Short. Landscape: setStage(1280,720,1.5,24)
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/');
const AUD = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/';
process.chdir(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, '$1'));

const VOICE = 'narration.wav', LEAD = 0.25;
const VD = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', VOICE]).toString();
const V = t => t + LEAD, DUR = V(VD) + 1.2;
// Cut on REAL pauses: ffmpeg -i narration.wav -af silencedetect=n=-35dB:d=0.3 -f null -
const CUTS = [0, V(3.0), V(10.0), DUR - 1.0, DUR];   // last 1 s = loop tail back to the hook frame

const SCENES = [
  (c, lt, d) => { // HOOK: motion + 1-2 word title on frame 1
    K.sky(c, '#f3a86b', '#fbe3c0', H * .45); K.sun(c, 520, 300, 46);
    K.ridge(c, 620, 30, '#a77a7e', 1.2); K.fog(c, 620, 60, '255,220,200', .5);
    const k = K.keys(lt, [[0, { cr: 0 }], [.5, { cr: .4 }], [1.0, { cr: -.05 }, K.backOut], [2, { cr: 0 }]]);   // anticipation -> overshoot
    K.hero(c, 360, 1100, 1.7, { t: lt, face: 1, crouch: Math.max(0, k.cr), mood: lt > .9 ? 'shock' : 'calm', squash: lt > .9 && lt < 1.1 ? -.4 : 0, id: 'h' });
    K.title(c, 'HOOK?!', W / 2, 220, K.since(lt, .8, .45), { size: 100, color: '#fff3e6', elastic: true });
    K.vignette(c, .5);
  },
  (c, lt, d) => { /* story beat */ K.sky(c, '#7fb7dd', '#f5e0b4'); K.hero(c, 360, 1100, 1.6, { t: lt, mood: 'happy', id: 'h' }); },
  (c, lt, d) => { /* payoff */ K.sky(c, '#7a3a6a', '#ffb070'); K.hero(c, 360, 1100, 1.6, { t: lt, mood: 'happy', id: 'h' }); },
  (c, lt, d) => SCENES[0](c, 0, CUTS[1]),   // loop tail = first frame
];

const XF = .3, cv = K.createCanvas(W * SC, H * SC), ctx = cv.getContext('2d'), tmp = K.createCanvas(W * SC, H * SC), tctx = tmp.getContext('2d');
function draw(c, i, t) { c.save(); c.setTransform(SC, 0, 0, SC, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); SCENES[i](c, Math.max(0, t - CUTS[i]), CUTS[i + 1] - CUTS[i]); K.paper(c); c.restore(); }
function frame(t) { let i = 0; for (let k = 0; k < SCENES.length; k++) if (t >= CUTS[k]) i = k; draw(ctx, i, t); if (i > 0 && t - CUTS[i] < XF) { draw(tctx, i - 1, t); ctx.globalAlpha = 1 - (t - CUTS[i]) / XF; ctx.drawImage(tmp, 0, 0); ctx.globalAlpha = 1; } }
if (process.env.PREVIEW) { for (const t of process.env.PREVIEW.split(',').map(Number)) { for (const k in K.SPR) delete K.SPR[k]; frame(t); fs.writeFileSync(`prev_${t}.jpg`, cv.toBuffer('image/jpeg', 85)); } process.exit(0); }

const VID = 'video_only.mp4', OUT = 'final.mp4';
if (!process.env.AUDIO_ONLY) {
  const N = Math.ceil(DUR * FPS);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < N; f++) { frame(f / FPS); const b = cv.toBuffer('image/jpeg', 93); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if (f % 300 === 0) console.log('frame', f, '/', N); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
const music = AUD + 'music/bgm-teller-of-the-tales.mp3';           // keep music ~0.05, SFX 0.2-0.35, max 2-3 SFX
const sfx = [['kenney-impact/impactPunch_heavy_000.ogg', CUTS[1] + .9, .3]];
const ins = ['-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music]; sfx.forEach(([f]) => ins.push('-i', AUD + f));
let fc = `[1:a]aresample=48000,adelay=${LEAD * 1000}|${LEAD * 1000}[v];[2:a]aresample=48000,atrim=0:${DUR.toFixed(2)},afade=t=in:d=0.8,afade=t=out:st=${(DUR - 1.5).toFixed(2)}:d=1.5,volume=0.05[m];`;
sfx.forEach(([f, t, g], i) => { fc += `[${3 + i}:a]aresample=48000,adelay=${Math.round(t * 1000)}|${Math.round(t * 1000)},volume=${g}[s${i}];`; });
fc += `[v][m]${sfx.map((_, i) => `[s${i}]`).join('')}amix=inputs=${2 + sfx.length}:normalize=0:duration=first,atrim=0:${DUR.toFixed(2)},alimiter=limit=0.95[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', ...ins, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
console.log('done', OUT);
