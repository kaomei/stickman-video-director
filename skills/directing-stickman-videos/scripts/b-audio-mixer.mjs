#!/usr/bin/env node
// Unified B-Mode Audio Mixer: mixes narration + real licensed BGM + ambience + frame-accurate Foley SFX
// directly from bundled assets/b-audio-library/audio/ using ffmpeg.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SKILL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO_ROOT = path.join(SKILL_ROOT, 'assets/b-audio-library/audio');

export const SFX_MAP = {
  swish: 'artisticdude-swishes/swish-1.wav',
  swish2: 'artisticdude-swishes/swish-2.wav',
  swish_fast: 'artisticdude-swishes/swish-10.wav',
  bounce: 'bf-cartoon-bounce/BounceYoFrankie.flac',
  boing: 'ez-boings/bing_01_0.mp3',
  boing2: 'ez-boings/bung_01.mp3',
  erase: 'fupi-erase/erase_0.wav',
  rimshot: 'kevin-rimshot/kdum-keesh.wav',
  bah_dum: 'kevin-rimshot/bah-dum.wav',
  drumroll: 'kevin-rimshot/4-second roll.wav',
  scratch: 'record-scratch/160909__raccoonanimator__scratch-speed.wav',
  slide_down: 'joedeshon-slide-whistle/79671__joedeshon__slide-whistle-down-01.wav',
  pop: 'rubberduck-water-40/bubble_01.ogg',
  pop2: 'rubberduck-water-40/bubble_02.ogg',
  click: 'kenney-interface/click_001.ogg',
  bong: 'kenney-interface/bong_001.ogg',
  confirm: 'kenney-interface/confirmation_001.ogg',
  confirm2: 'kenney-interface/confirmation_003.ogg',
  drop: 'kenney-interface/drop_002.ogg',
  error: 'kenney-interface/error_001.ogg',
  close: 'kenney-interface/close_002.ogg',
  book_flip: 'kenney-rpg/bookFlip1.ogg',
  book_flip2: 'kenney-rpg/bookFlip2.ogg',
  book_close: 'kenney-rpg/bookClose.ogg',
  book_place: 'kenney-rpg/bookPlace1.ogg',
  door_open: 'kenney-rpg/doorOpen_1.ogg',
  door_close: 'kenney-rpg/doorClose_1.ogg',
  creak: 'kenney-rpg/creak1.ogg',
  chop: 'kenney-rpg/chop.ogg',
  cloth: 'kenney-rpg/cloth1.ogg',
  coins: 'kenney-rpg/handleCoins.ogg',
  metal_click: 'kenney-rpg/metalClick.ogg',
  metal_latch: 'kenney-rpg/metalLatch.ogg',
  metal_pot: 'kenney-rpg/metalPot1.ogg',
  footstep: 'kenney-impact/footstep_concrete_000.ogg',
  footstep2: 'kenney-impact/footstep_concrete_001.ogg',
  carpet_step: 'kenney-impact/footstep_carpet_000.ogg',
  bell_heavy: 'kenney-impact/impactBell_heavy_000.ogg',
  glass_light: 'kenney-impact/impactGlass_light_000.ogg',
  impact_light: 'kenney-impact/impactGeneric_light_001.ogg',
  digital_up: 'kenney-digital/highUp.ogg',
  digital_down: 'kenney-digital/highDown.ogg',
  low_down: 'kenney-digital/lowDown.ogg',
  pep: 'kenney-digital/pepSound1.ogg',
  pep2: 'kenney-digital/pepSound2.ogg',
  phase_jump: 'kenney-digital/phaseJump1.ogg',
  jingle_hit: 'kenney-jingles/jingles_HIT01.ogg',
  car_door_open: 'looneybits-car-door/door_opening.wav',
  car_door_close: 'looneybits-car-door/door_closing.wav',
  camera: 'owlish-home-202/Camera/Camera_01.wav',
  key_lock: 'owlish-home-202/Keys, Locks, Door/Key_Lock_Door_01.wav',
  rain_loop: 'ylmir-rain/1.ogg',
  shop_drone: 'the-shop/TheShopCollection_convenience_store_drinks_fridge_drone.wav',
  fire_loop: 'antum-fire/fire-1.wav',
};

export function resolveAudioAsset(idOrRel, isMusic = false) {
  if (!idOrRel) return null;
  if (fs.existsSync(idOrRel)) return path.resolve(idOrRel);
  if (isMusic) {
    const mp3 = path.join(AUDIO_ROOT, 'music', idOrRel.endsWith('.mp3') ? idOrRel : `${idOrRel}.mp3`);
    if (fs.existsSync(mp3)) return mp3;
  }
  const mapped = SFX_MAP[idOrRel] || idOrRel;
  const full = path.join(AUDIO_ROOT, mapped);
  if (!fs.existsSync(full)) throw new Error(`Audio asset not found: ${idOrRel} (${full})`);
  return full;
}

export function mixSoundtrack({
  voicePath,
  duration,
  bgm = null,
  bgmGain = 0.13,
  ambience = null,
  ambienceGain = 0.07,
  cues = [],
  outputAudioPath,
}) {
  const args = ['-y', '-v', 'error'];
  const filters = [];
  const mixLabels = [];
  let idx = 0;

  // Input 0: Narration voice (primary master at 1.0)
  args.push('-i', path.resolve(voicePath));
  filters.push(`[${idx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${duration.toFixed(3)}[voice]`);
  mixLabels.push('[voice]');
  idx++;

  // Optional BGM (looped, faded in/out, gently ducked under voice)
  if (bgm) {
    const bgmFile = resolveAudioAsset(bgm, true);
    args.push('-stream_loop', '-1', '-i', bgmFile);
    const fadeOutStart = Math.max(0.5, duration - 1.2).toFixed(3);
    filters.push(
      `[${idx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${duration.toFixed(3)},asetpts=PTS-STARTPTS,` +
      `volume=${bgmGain},afade=t=in:st=0:d=0.45,afade=t=out:st=${fadeOutStart}:d=1.15[bgm]`
    );
    mixLabels.push('[bgm]');
    idx++;
  }

  // Optional continuous ambience loop
  if (ambience) {
    const ambFile = resolveAudioAsset(ambience, false);
    args.push('-stream_loop', '-1', '-i', ambFile);
    const fadeOutStart = Math.max(0.5, duration - 0.9).toFixed(3);
    filters.push(
      `[${idx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${duration.toFixed(3)},asetpts=PTS-STARTPTS,` +
      `volume=${ambienceGain},afade=t=in:st=0:d=0.35,afade=t=out:st=${fadeOutStart}:d=0.85[amb]`
    );
    mixLabels.push('[amb]');
    idx++;
  }

  // Event-synced Foley & Cartoon SFX cues
  const validCues = cues.filter(c => Number.isFinite(c.time) && c.time >= 0 && c.time < duration - 0.05);
  for (let i = 0; i < validCues.length; i++) {
    const c = validCues[i];
    const sfxFile = resolveAudioAsset(c.sfx, false);
    args.push('-i', sfxFile);
    const delayMs = Math.round(c.time * 1000);
    const gain = c.gain ?? 0.28;
    const maxDur = c.maxDur ? `,atrim=0:${c.maxDur.toFixed(3)},afade=t=out:st=${Math.max(0, c.maxDur - 0.08).toFixed(3)}:d=0.08` : '';
    filters.push(
      `[${idx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${maxDur},asetpts=PTS-STARTPTS,` +
      `volume=${gain},adelay=${delayMs}|${delayMs}[sfx${i}]`
    );
    mixLabels.push(`[sfx${i}]`);
    idx++;
  }

  // Sum without volume division (normalize=0) + soft limiter so voice stays at natural 100% loudness!
  filters.push(
    `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:dropout_transition=0:normalize=0,` +
    `alimiter=limit=0.95:level=false[outa]`
  );

  fs.mkdirSync(path.dirname(path.resolve(outputAudioPath)), { recursive: true });
  const ext = path.extname(outputAudioPath).toLowerCase();
  const codecArgs = ext === '.wav' ? ['-c:a', 'pcm_s16le'] : ext === '.mp3' ? ['-c:a', 'libmp3lame', '-b:a', '192k'] : ['-c:a', 'aac', '-b:a', '192k'];
  args.push('-filter_complex', filters.join(';'), '-map', '[outa]', '-t', duration.toFixed(3), ...codecArgs, path.resolve(outputAudioPath));
  execFileSync('ffmpeg', args, { stdio: 'pipe' });
  return path.resolve(outputAudioPath);
}

export function muxVideoAndAudio(silentVideoPath, audioPath, finalMp4Path) {
  fs.mkdirSync(path.dirname(path.resolve(finalMp4Path)), { recursive: true });
  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-i', path.resolve(silentVideoPath),
    '-i', path.resolve(audioPath),
    '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart', '-shortest',
    path.resolve(finalMp4Path),
  ], { stdio: 'pipe' });
  return path.resolve(finalMp4Path);
}

// CLI mode
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const out = mixSoundtrack(spec);
  console.log(JSON.stringify({ outputAudioPath: out }));
}
