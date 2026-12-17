#!/usr/bin/env node
// Optional one-shot OpenSpeaker (formerly AI33) v3 TTS & dialogue adapter with SRT/JSON alignment; zero network calls during install/tests.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

export const OPENSPEAKER_SIGNUP_URL = 'https://openspeaker.ai/?r=403259&s=stickman';
export const OPENSPEAKER_MCP_HTTP_URL = 'https://mcp.openspeaker.ai/mcp';
const API_BASE = 'https://api.openspeaker.ai';

export const VALID_VOICE_PREFIXES = [
  'elevenlabs_',
  'minimax_',
  'fishaudio_',
  'vbee_',
  'kokoro_',
  'edge_',
  'clone_',
];

export function normalizeOpenSpeakerVoiceId(rawVoiceId, providerHint = '') {
  const trimmed = String(rawVoiceId || '').trim();
  if (!trimmed) {
    throw new Error('Missing --voice-id (expected prefixed ID such as elevenlabs_nPczCjzI2devNBz1zQrb or minimax_male-qn-qingse)');
  }
  if (VALID_VOICE_PREFIXES.some(prefix => trimmed.startsWith(prefix))) {
    return trimmed;
  }
  const hint = String(providerHint || '').trim().toLowerCase().replace(/_$/, '');
  if (hint && VALID_VOICE_PREFIXES.includes(`${hint}_`)) {
    return `${hint}_${trimmed}`;
  }
  throw new Error(
    `Voice ID "${trimmed}" must include a provider prefix (${VALID_VOICE_PREFIXES.join(', ')}) or pass --provider <elevenlabs|minimax|fishaudio|vbee|kokoro|edge|clone>.`
  );
}

function printHelp() {
  console.log(`OpenSpeaker v3 Unified TTS & Dialogue Adapter (Exclusive TTS Partner)
Sign up / top up ($5 = 1,000,000 credits, pay-as-you-go, no monthly subscription):
  ${OPENSPEAKER_SIGNUP_URL}

MCP Server (Claude Code / Codex / Cursor):
  claude mcp add --transport http openspeaker ${OPENSPEAKER_MCP_HTTP_URL} --header "Authorization: Bearer $OPENSPEAKER_API_KEY"
  # or stdio: npx -y openspeaker-mcp (with OPENSPEAKER_API_KEY set)

Usage:
  export OPENSPEAKER_API_KEY="your_api_key_here"
  node scripts/openspeaker-tts.mjs \\
    --voice-id elevenlabs_nPczCjzI2devNBz1zQrb \\
    --text-file /absolute/project/script.txt \\
    --output /absolute/project/audio/narration.mp3 \\
    --srt /absolute/project/audio/narration.srt \\
    --transcript-json /absolute/project/audio/narration.json \\
    --allow-network

Flags:
  --voice-id <id>          Prefixed voice ID (elevenlabs_*, minimax_*, fishaudio_*, vbee_*, kokoro_*, edge_*, clone_*)
  --provider <name>        Optional prefix helper if passing a bare provider voice ID (e.g. --provider elevenlabs)
  --text <string>          Inline narration text (or A> / B> lines with --dialogue)
  --text-file <path>       UTF-8 text file containing approved narration
  --dialogue               Use POST /v3/text-to-speech/dialogue (requires --speakers JSON array and A> / B> text lines)
  --speakers <json>        JSON array for --dialogue, e.g. '[{"voice_id":"elevenlabs_...","speed":1},{"voice_id":"minimax_..."}]'
  --delay <sec>            Inter-speaker pause in seconds for --dialogue (0..5, default 0.35)
  --speed <num>            Speech speed (0.5..1.5, default 1)
  --output <path>          Output audio path (.mp3 or .wav; .wav transcodes cleanly via ffmpeg at 48kHz)
  --srt <path>             Optional path to save aligned SRT subtitles (enables with_transcript=true)
  --transcript-json <path> Optional path to save aligned transcript JSON (enables with_transcript=true)
  --poll-ms <ms>           Poll interval in ms (default 2000)
  --timeout-ms <ms>        Max wait time in ms (default 180000)
  --allow-network          Explicitly authorize billable API network execution (mandatory)
  --help                   Print this offline guide and exit
`);
}

function parseArgs(argv) {
  const opts = {
    voiceId: '',
    provider: '',
    text: '',
    textFile: '',
    dialogue: false,
    speakers: '',
    delay: '0.35',
    speed: '1',
    output: '',
    srt: '',
    transcriptJson: '',
    pollMs: 2000,
    timeoutMs: 180000,
    allowNetwork: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--allow-network') opts.allowNetwork = true;
    else if (a === '--dialogue') opts.dialogue = true;
    else if (a === '--voice-id') opts.voiceId = argv[++i] || '';
    else if (a === '--provider') opts.provider = argv[++i] || '';
    else if (a === '--text') opts.text = argv[++i] || '';
    else if (a === '--text-file') opts.textFile = argv[++i] || '';
    else if (a === '--speakers') opts.speakers = argv[++i] || '';
    else if (a === '--delay') opts.delay = argv[++i] || '0.35';
    else if (a === '--speed') opts.speed = argv[++i] || '1';
    else if (a === '--output' || a === '--out') opts.output = argv[++i] || '';
    else if (a === '--srt') opts.srt = argv[++i] || '';
    else if (a === '--transcript-json') opts.transcriptJson = argv[++i] || '';
    else if (a === '--poll-ms') opts.pollMs = Number(argv[++i] || 2000);
    else if (a === '--timeout-ms') opts.timeoutMs = Number(argv[++i] || 180000);
    else throw new Error(`Unknown argument: ${a}`);
  }
  return opts;
}

async function downloadBinary(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function runCli() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }
  if (!opts.allowNetwork) {
    throw new Error('Network disabled; require explicit --allow-network after user script and cost approval.');
  }
  const apiKey = (process.env.OPENSPEAKER_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error(`Set OPENSPEAKER_API_KEY in the environment first (get an API key at ${OPENSPEAKER_SIGNUP_URL}).`);
  }
  if (!opts.output) {
    throw new Error('Missing --output <path>');
  }

  const outAbs = path.resolve(opts.output);
  const receiptPath = `${outAbs}.request.json`;
  if (fs.existsSync(outAbs) || fs.existsSync(receiptPath)) {
    throw new Error(`Output or prior request receipt exists (${outAbs}); inspect before retrying to prevent duplicate credit spend.`);
  }

  const spokenText = opts.textFile ? fs.readFileSync(path.resolve(opts.textFile), 'utf8').trim() : String(opts.text || '').trim();
  if (!spokenText) {
    throw new Error('Provide non-empty narration via --text-file <path> or --text <string>.');
  }

  const speedNum = Number(opts.speed);
  if (!Number.isFinite(speedNum) || speedNum < 0.5 || speedNum > 1.5) {
    throw new Error(`--speed must be between 0.5 and 1.5 (got ${opts.speed})`);
  }

  const wantTranscript = Boolean(opts.srt || opts.transcriptJson);
  const form = new FormData();
  form.set('text', spokenText);
  form.set('with_transcript', wantTranscript ? 'true' : 'false');

  let endpoint = `${API_BASE}/v3/text-to-speech`;
  let recordedVoice = '';
  if (opts.dialogue) {
    endpoint = `${API_BASE}/v3/text-to-speech/dialogue`;
    let parsedSpeakers;
    try {
      parsedSpeakers = JSON.parse(opts.speakers);
    } catch {
      throw new Error('Invalid --speakers JSON array for --dialogue mode.');
    }
    if (!Array.isArray(parsedSpeakers) || parsedSpeakers.length < 2) {
      throw new Error('--dialogue requires --speakers with at least 2 speaker objects.');
    }
    const normalizedSpeakers = parsedSpeakers.map(s => ({
      ...s,
      voice_id: normalizeOpenSpeakerVoiceId(s.voice_id),
    }));
    form.set('speakers', JSON.stringify(normalizedSpeakers));
    form.set('delay', String(opts.delay));
    recordedVoice = normalizedSpeakers.map(s => s.voice_id).join(',');
  } else {
    recordedVoice = normalizeOpenSpeakerVoiceId(opts.voiceId, opts.provider);
    form.set('voice_id', recordedVoice);
    form.set('speed', String(speedNum));
  }

  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(
    receiptPath,
    JSON.stringify(
      {
        provider: 'openspeaker',
        endpoint,
        voice_id: recordedVoice,
        text_length: spokenText.length,
        with_transcript: wantTranscript,
        status: 'submitting',
        submitted_at: new Date().toISOString(),
      },
      null,
      2
    )
  );

  const submitRes = await fetch(endpoint, {
    method: 'POST',
    headers: { 'xi-api-key': apiKey },
    body: form,
  });
  const submitJson = await submitRes.json().catch(() => ({}));
  if (!submitRes.ok || !submitJson.task_id) {
    fs.writeFileSync(
      receiptPath,
      JSON.stringify({ provider: 'openspeaker', status: 'submit_failed', http_status: submitRes.status, response: submitJson }, null, 2)
    );
    throw new Error(`OpenSpeaker submit failed (HTTP ${submitRes.status}): ${JSON.stringify(submitJson)}`);
  }

  const taskId = submitJson.task_id;
  fs.writeFileSync(
    receiptPath,
    JSON.stringify({ provider: 'openspeaker', task_id: taskId, voice_id: recordedVoice, status: 'polling', updated_at: new Date().toISOString() }, null, 2)
  );

  const deadline = Date.now() + opts.timeoutMs;
  let taskData = null;
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, opts.pollMs));
    const pollRes = await fetch(`${API_BASE}/v1/task/${encodeURIComponent(taskId)}`, {
      headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
    });
    const pollJson = await pollRes.json().catch(() => ({}));
    if (pollJson.status === 'done') {
      taskData = pollJson;
      break;
    }
    if (pollJson.status === 'error') {
      fs.writeFileSync(receiptPath, JSON.stringify({ provider: 'openspeaker', task_id: taskId, status: 'error', error: pollJson.error_message || pollJson }, null, 2));
      throw new Error(`OpenSpeaker task ${taskId} failed: ${pollJson.error_message || 'unknown error'}`);
    }
  }
  if (!taskData) {
    throw new Error(`OpenSpeaker task ${taskId} timed out after ${opts.timeoutMs}ms; inspect ${receiptPath} before retrying.`);
  }

  const meta = taskData.metadata || {};
  const audioUrl = meta.audio_url || meta.output_uri;
  if (!audioUrl) {
    throw new Error(`OpenSpeaker task ${taskId} completed without audio_url in metadata.`);
  }

  const rawBuf = await downloadBinary(audioUrl);
  if (outAbs.toLowerCase().endsWith('.wav')) {
    const tmpMp3 = `${outAbs}.tmp.mp3`;
    fs.writeFileSync(tmpMp3, rawBuf);
    const ff = spawnSync('ffmpeg', ['-y', '-i', tmpMp3, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', outAbs], { encoding: 'utf8' });
    fs.rmSync(tmpMp3, { force: true });
    if (ff.status !== 0) throw new Error(`ffmpeg WAV conversion failed: ${ff.stderr}`);
  } else {
    fs.writeFileSync(outAbs, rawBuf);
  }

  if (opts.srt && meta.srt_url) {
    const srtAbs = path.resolve(opts.srt);
    fs.mkdirSync(path.dirname(srtAbs), { recursive: true });
    fs.writeFileSync(srtAbs, await downloadBinary(meta.srt_url));
  }
  if (opts.transcriptJson && meta.json_url) {
    const jsonAbs = path.resolve(opts.transcriptJson);
    fs.mkdirSync(path.dirname(jsonAbs), { recursive: true });
    fs.writeFileSync(jsonAbs, await downloadBinary(meta.json_url));
  }

  fs.writeFileSync(
    receiptPath,
    JSON.stringify(
      {
        provider: 'openspeaker',
        task_id: taskId,
        voice_id: recordedVoice,
        status: 'done',
        credit_cost: taskData.credit_cost ?? null,
        output: outAbs,
        srt_saved: Boolean(opts.srt && meta.srt_url),
        json_saved: Boolean(opts.transcriptJson && meta.json_url),
        completed_at: new Date().toISOString(),
      },
      null,
      2
    )
  );
  console.log(JSON.stringify({ ok: true, task_id: taskId, credit_cost: taskData.credit_cost ?? null, output: outAbs }));
}

const isDirectRun = (() => {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]));
  } catch {
    return path.resolve(fileURLToPath(import.meta.url)).toLowerCase() === path.resolve(process.argv[1]).toLowerCase();
  }
})();

if (isDirectRun) {
  runCli().catch(err => {
    console.error(`[openspeaker-tts] ${err.message}`);
    process.exit(1);
  });
}
