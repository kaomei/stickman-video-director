#!/usr/bin/env node
// Portable neural TTS + true continuous 1x WordBoundary timestamp generator via edge-tts + ffmpeg.
// Synthesizes ONE continuous natural speech track (NO chopped pauses, NO artificial stretching),
// capturing exact millisecond WordBoundary events into words.json, captions.json, and timings.json.
//
// Input JSON:
// {
//   "voice": "en-US-AndrewMultilingualNeural",
//   "rate": "+0%",
//   "leadSec": 0.20,
//   "tailSec": 0.45,
//   "lines": [{ "shot": 1, "text": "Spoken phrase.", "caption": "Spoken phrase." }, ...]
// }
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const positional = args.filter(a => !a.startsWith('--'));
const [specPath, outDir] = positional;

if (!specPath || !outDir) {
  console.error('Usage: node edge-tts-narrate.mjs <script.json> <output_dir> [--wav]');
  process.exit(1);
}

const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const voice = spec.voice || 'en-US-AndrewMultilingualNeural';
const rate = spec.rate || '+0%';
const leadSec = spec.leadSec ?? 0.20;
const tailSec = spec.tailSec ?? 0.45;
const lines = Array.isArray(spec.lines) ? spec.lines : [];
if (!lines.length) throw new Error('script.json must contain a non-empty lines array');

const audioDir = path.join(outDir, 'tts_lines');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(audioDir, { recursive: true });

const fullText = lines.map(l => String(l.text || '').trim()).filter(Boolean).join(' ');
const rawMp3 = path.join(audioDir, 'continuous_raw.mp3');
const rawBoundsJson = path.join(audioDir, 'continuous_bounds.json');

const pyRunner = `
import asyncio, json, sys, edge_tts

text, voice, rate, out_mp3, out_bounds = sys.argv[1:6]

async def main():
    comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    words = []
    with open(out_mp3, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({
                    "word": chunk.get("text", ""),
                    "offsetSec": round(chunk.get("offset", 0) / 1e7, 4),
                    "durSec": round(chunk.get("duration", 0) / 1e7, 4),
                })
    with open(out_bounds, "w", encoding="utf-8") as bf:
        json.dump(words, bf, ensure_ascii=False, indent=2)

asyncio.run(main())
`;

let synthesized = false;
for (let attempt = 1; attempt <= 5; attempt++) {
  try {
    execFileSync('python3', ['-c', pyRunner, fullText, voice, rate, rawMp3, rawBoundsJson], { stdio: 'pipe' });
    if (fs.existsSync(rawMp3) && fs.statSync(rawMp3).size > 2048 && fs.existsSync(rawBoundsJson)) {
      const parsed = JSON.parse(fs.readFileSync(rawBoundsJson, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        synthesized = true;
        break;
      }
    }
  } catch (err) {
    if (attempt === 5) throw err;
  }
  execFileSync('sleep', [String(attempt * 1.5)]);
}
if (!synthesized) {
  throw new Error(`edge-tts WordBoundary synthesis failed or returned 0 words for voice ${voice}`);
}

const trimWav = path.join(audioDir, 'continuous_trimmed.wav');
const leadWav = path.join(audioDir, 'lead.wav');
const tailWav = path.join(audioDir, 'tail.wav');

// Detect leading silence duration so WordBoundary offsets shift accurately by (leadSec - trimmedLead).
const rawWav = path.join(audioDir, 'continuous_raw.wav');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', rawMp3, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', rawWav]);
const rawBounds = JSON.parse(fs.readFileSync(rawBoundsJson, 'utf8'));
const firstOffset = rawBounds[0]?.offsetSec ?? 0;
const trimStart = Math.max(0, Math.min(firstOffset - 0.03, 0.25));

execFileSync('ffmpeg', [
  '-v', 'error', '-y', '-ss', String(trimStart.toFixed(4)), '-i', rawWav,
  '-ar', '48000', '-ac', '1', '-af', 'areverse,silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,areverse',
  '-c:a', 'pcm_s16le', trimWav,
]);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', String(leadSec), leadWav]);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', String(tailSec), tailWav]);

const listPath = path.join(audioDir, 'concat.txt');
fs.writeFileSync(listPath, [`file '${leadWav}'`, `file '${trimWav}'`, `file '${tailWav}'`].join('\n'));

const narrationWav = path.join(outDir, 'narration.wav');
const narrationM4a = path.join(outDir, 'narration.m4a');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listPath, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', narrationWav]);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', narrationWav, '-c:a', 'aac', '-b:a', '192k', narrationM4a]);

function ffprobeDuration(file) {
  return parseFloat(execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file,
  ], { encoding: 'utf8' }).trim());
}

const totalDur = +ffprobeDuration(narrationWav).toFixed(3);
const shift = leadSec - trimStart;
const words = rawBounds.map((w, index) => {
  const start = +Math.max(0, w.offsetSec + shift).toFixed(3);
  const end = +Math.min(totalDur, start + Math.max(0.06, w.durSec)).toFixed(3);
  return {
    index,
    word: String(w.word || ''),
    clean: String(w.word || '').toLowerCase().replace(/[^a-z0-9']+/g, ''),
    start,
    end,
  };
});

// Map declared lines sequentially onto WordBoundary tokens for verbatim semantic captions & shot bounds.
const normTokens = txt => String(txt || '').split(/[\s—–-]+/).map(t => t.toLowerCase().replace(/[^a-z0-9']+/g, '')).filter(Boolean);
const captions = [];
const shotBounds = new Map();
let wi = 0;

for (let li = 0; li < lines.length; li++) {
  const line = lines[li];
  const expected = normTokens(line.text);
  const startIdx = wi;
  let matched = 0;
  while (wi < words.length && matched < expected.length) {
    const wc = words[wi].clean;
    if (!wc) { wi++; continue; }
    matched++;
    wi++;
  }
  const firstWord = words[Math.min(startIdx, words.length - 1)];
  const lastWord = words[Math.max(startIdx, Math.min(wi - 1, words.length - 1))];
  const start = +firstWord.start.toFixed(3);
  const nextWord = words[wi];
  const rawEnd = li === lines.length - 1
    ? +Math.min(totalDur - 0.12, lastWord.end + 0.18).toFixed(3)
    : nextWord ? +Math.max(lastWord.end, (lastWord.end + nextWord.start) / 2).toFixed(3) : lastWord.end;
  const capText = String(line.caption || line.text).trim();
  const shotId = Number(line.shot ?? (li + 1));
  captions.push({ start, end: rawEnd, text: capText, shot: shotId });
  if (!shotBounds.has(shotId)) shotBounds.set(shotId, { shot: shotId, start, end: rawEnd });
  else shotBounds.get(shotId).end = rawEnd;
}

const orderedShots = [...shotBounds.values()].sort((a, b) => a.shot - b.shot);
const shots = orderedShots.map((s, idx) => ({
  shot: s.shot,
  start: idx === 0 ? 0 : +((orderedShots[idx - 1].end + s.start) / 2).toFixed(3),
  end: idx === orderedShots.length - 1 ? totalDur : +((s.end + orderedShots[idx + 1].start) / 2).toFixed(3),
}));

const result = { voice, rate, leadSec, tailSec, duration: totalDur, words, captions, shots };
fs.writeFileSync(path.join(outDir, 'timings.json'), JSON.stringify(result, null, 2) + '\n');
fs.writeFileSync(path.join(outDir, 'captions.json'), JSON.stringify(captions.map(({ start, end, text }) => ({ start, end, text })), null, 2) + '\n');
fs.writeFileSync(path.join(outDir, 'words.json'), JSON.stringify(words, null, 2) + '\n');
console.log(JSON.stringify({ narrationWav, narrationM4a, duration: totalDur, wordCount: words.length, captionCount: captions.length, shotCount: shots.length }));
