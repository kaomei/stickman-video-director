// three.js Short renderer: comp.html exposes setup(data) + renderFrame(t); headless Chrome steps frames,
// screenshots pipe into ffmpeg, then voice + quiet music are mixed (no SFX).
// Usage: node render.mjs <projectDir> [--preview]   (projectDir has script.txt + narration.wav)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn, execFileSync } from 'child_process';
import { fileURLToPath } from 'url'; import puppeteer from 'puppeteer-core';
import * as L from '../.claude/skills/desi-stickman-shorts/lib/layered.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const PROJ = path.resolve(process.argv[2]), PREVIEW = process.argv.includes('--preview'), FPS = +(process.env.FPS || 60);
const OUT = path.join(PROJ, path.basename(PROJ).replace(/-/g, '_') + '_short.mp4'), VID = path.join(PROJ, '_video.mp4'), VOICE = path.join(PROJ, 'narration.wav');
const LEAD = .2, TJ = path.join(PROJ, 'timing.json'), TIM = fs.existsSync(TJ) ? JSON.parse(fs.readFileSync(TJ, 'utf8')) : null;   // timing.json = exact Whisper word timing (scripts/word-timing.py)
const { DUR, paras, cuts } = L.timeline(VOICE, path.join(PROJ, 'script.txt'), LEAD, paras0(), +(process.env.TAIL || 1.0), TIM && TIM.starts);
function paras0() { return Array(20).fill(1); }
const PB = [...cuts.map(c => c[1]), DUR];
// word timings: spread each paragraph's words by character length
const words = TIM ? TIM.words.map(([s, e, w]) => [s + LEAD, e + LEAD, w]) : []; if (!TIM) paras.forEach((p, i) => { const a = PB[i] + .1, b = PB[i + 1] - .35, ws = p.replace(/\.\.\./g, ' ').split(/\s+/).filter(Boolean);
  const tot = ws.reduce((s, w) => s + w.length + 2, 0); let acc = 0; for (const w of ws) { const s = a + (b - a) * acc / tot; acc += w.length + 2; words.push([s, a + (b - a) * acc / tot, w.replace(/[.,?!:;]/g, '').toUpperCase()]); } });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const f = path.join(HERE, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(HERE) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const port = srv.address().port;
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const br = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const pg = await br.newPage(); await pg.setViewport({ width: 1080, height: 1920 });
pg.on('pageerror', e => console.error('PAGE', e.message)); pg.on('console', m => m.type() === 'error' && console.error('CONSOLE', m.text()));
await pg.goto(`http://localhost:${port}/${process.env.PAGE || "comp.html"}`); await pg.waitForFunction('window.READY === true', { timeout: 180000 });
await pg.evaluate(d => window.setup(d), { PB, words });
if (PREVIEW) { fs.mkdirSync(path.join(PROJ, 'prev'), { recursive: true }); let n = 0;
  for (let i = 0; i < PB.length - 1; i++) for (const f of [.15, .5, .85]) { const t = PB[i] + (PB[i + 1] - PB[i]) * f; fs.writeFileSync(path.join(PROJ, 'prev', `p${i}_${String(n++).padStart(2, '0')}.jpg`), Buffer.from(await pg.evaluate(t => window.frame ? window.frame(t) : (window.renderFrame(t), window.grab()), t), 'base64')); }
  const qa = await pg.evaluate(() => ({ warn: window.FACEWARN || [] })); const lum = []; for (let i = 0; i < PB.length - 1; i++) { await pg.evaluate(t => window.frame ? window.frame(t) : 0, PB[i] + (PB[i + 1] - PB[i]) * .5); lum.push(await pg.evaluate(() => window.luma ? window.luma() : -1)); }
  console.log('luma per shot', lum.join(' ')); console.log('face warnings [t, char, deg]', JSON.stringify(qa.warn.slice(0, 40)));
  await br.close(); srv.close(); console.log('preview ok', PB.map(x => x.toFixed(1)).join(' ')); process.exit(0); }
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', VID], { stdio: ['pipe', 'inherit', 'inherit'] });
const N = Math.ceil(DUR * FPS), t0 = Date.now();
for (let f = 0; f < N; f++) { const buf = Buffer.from(await pg.evaluate(t => window.frame ? window.frame(t) : (window.renderFrame(t), window.grab()), f / FPS), 'base64');
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); if (f % 300 === 0) console.log(`frame ${f}/${N} ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
ff.stdin.end(); await new Promise(r => ff.on('close', r)); await br.close(); srv.close();
const music = ROOT + '/skills/directing-stickman-videos/assets/b-audio-library/audio/music/bgm-teller-of-the-tales.mp3';
const fc = `[1:a]adelay=${LEAD * 1000}|${LEAD * 1000},volume=1.0[v];[2:a]volume=0.045,afade=t=out:st=${(DUR - 1.5).toFixed(2)}:d=1.5[m];[v][m]amix=inputs=2:duration=first:normalize=0,apad,loudnorm=I=-14:TP=-1.5[a]`;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-nostdin', '-i', VID, '-i', VOICE, '-stream_loop', '-1', '-i', music, '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', DUR.toFixed(2), OUT], { stdio: 'inherit' });
fs.unlinkSync(VID); console.log('done', OUT, DUR.toFixed(1));
