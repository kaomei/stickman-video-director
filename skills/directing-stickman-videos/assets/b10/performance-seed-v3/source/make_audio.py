#!/usr/bin/env python3
"""V2 local Foley patch. Reuse the approved V1 score and ambience bit for bit.

Only two small foot landings and a gentle live-leaf touch are synthesized.
This script never recomposes, normalizes or limits the original music.
"""
from pathlib import Path
import hashlib
import json
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'audio'
BASE = OUT/'basis'
SR, N = 48000, 864000
RNG = np.random.default_rng(202611150935)
EXPECTED = {
    'music.wav': '4cddd017b5f58bf5a51a021029ac1aff0a2f1a881b3253d490627710804e3805',
    'ambience.wav': 'cd65d278ea7aed7091122c00395809d0c50fe8b4cc840766876e1cb0304fa84d',
    'effects-v1.wav': '558086cec3f3409243c3f3f162bc6d4313f927321f1493365cdd9ba5fa958c08',
    'mix-v1.wav': '7794c969b4efffb0f5e80bf6b0f208084f0ff68f57b554413afa5a6bb22b3920',
}
NEW_EVENTS = [
    dict(name='small forward step lands', start_seconds=3.35, duration_seconds=.18,
         material='soft foot contact on terracotta balcony tile', gain=.115, pan=-.17,
         narrative='farfoot swings from 2.76s; landing at 3.35s'),
    dict(name='small return step lands', start_seconds=10.48, duration_seconds=.17,
         material='soft foot contact on terracotta balcony tile', gain=.100, pan=-.20,
         narrative='return step begins 10.05s; landing at 10.48s'),
    dict(name='fingertip gently touches live leaf', start_seconds=14.65, duration_seconds=.19,
         material='soft fresh-leaf and skin friction, not dry crunch', gain=.046, pan=.20,
         narrative='touch at 14.65s, release at 15.12s; no invented release click'),
]


def digest(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(256 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def load(path):
    sr, audio = wavfile.read(path)
    assert sr == SR and audio.shape == (N, 2), str(path)
    assert np.isfinite(audio).all(), str(path)
    return audio.astype(np.float64)


def noise(duration, low, high):
    sos = signal.butter(2,[low,high],btype='bandpass',fs=SR,output='sos')
    return signal.sosfilt(sos,RNG.normal(size=round(duration*SR)))


def fade(audio, attack=.002, release=.04):
    audio = audio.copy()
    a,r = round(attack*SR), round(release*SR)
    audio[:a] *= np.sin(np.linspace(0,np.pi/2,a))**2
    audio[-r:] *= np.cos(np.linspace(0,np.pi/2,r))**2
    return audio


def foot(duration, variant):
    t = np.arange(round(duration*SR))/SR
    # Small soft landing, not a hard shoe heel or a heavy stomp.
    body = (.66*np.sin(2*np.pi*(137+variant*9)*t)*np.exp(-37*t)
            + .19*np.sin(2*np.pi*(326+variant*13)*t)*np.exp(-65*t))
    contact = noise(duration,160,2850)*np.exp(-68*t)*.34
    sole = noise(duration,480,2600)*np.exp(-45*t)*.10
    return fade(body+contact+sole,.0012,.055)


def leaf(duration):
    t = np.arange(round(duration*SR))/SR
    # A smooth, short friction gesture. No brittle crack, glitter or magic pop.
    motion = np.sin(np.pi*t/duration)**1.7
    texture = noise(duration,850,4700)
    return fade(texture*motion*(.34+.11*np.sin(2*np.pi*21*t)**2),.013,.045)


def add(bus, mono, at, gain, pan):
    start = round(at*SR)
    angle = (pan+1)*np.pi/4
    bus[start:start+len(mono),0] += mono*gain*np.cos(angle)
    bus[start:start+len(mono),1] += mono*gain*np.sin(angle)


def measure(path):
    p = subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',str(path),'-vn',
        '-af','loudnorm=I=-16:TP=-2:LRA=9:print_format=json','-f','null','-'],
        capture_output=True,text=True,check=True)
    start = p.stderr.rfind('{')
    raw = json.loads(p.stderr[start:p.stderr.find('}',start)+1])
    return dict(integrated_lufs=float(raw['input_i']),true_peak_dbtp=float(raw['input_tp']),
        loudness_range_lu=float(raw['input_lra']),raw=raw,
        method='FFmpeg loudnorm input analysis, not normalized output')


def file_record(path):
    sr,a = wavfile.read(path)
    return dict(sha256=digest(path),frames=len(a),sample_rate=sr,channels=a.shape[1],
        duration_seconds=len(a)/sr,pcm_format=str(a.dtype),
        sample_peak_dbfs=float(20*np.log10(max(1e-12,np.max(abs(a))))))


def build():
    for name, expected in EXPECTED.items():
        path = BASE/name if name.endswith('-v1.wav') else OUT/name
        assert digest(path) == expected, f'Immutable V1 audio mismatch: {path}'
    music,ambience = load(OUT/'music.wav'),load(OUT/'ambience.wav')
    original_effects,original_mix = load(BASE/'effects-v1.wav'),load(BASE/'mix-v1.wav')
    additions = np.zeros((N,2),dtype=np.float64)
    for i,event in enumerate(NEW_EVENTS):
        sound = foot(event['duration_seconds'],i) if i < 2 else leaf(event['duration_seconds'])
        add(additions,sound,event['start_seconds'],event['gain'],event['pan'])
    # A single restrained balcony wall reflection; no long interior reverberation.
    direct = additions.copy()
    delay = round(.031*SR)
    additions[delay:,0] += direct[:-delay,1]*.025
    additions[delay:,1] += direct[:-delay,0]*.025
    wavfile.write(OUT/'effects-v2-additions.wav',SR,additions.astype(np.float32))
    wavfile.write(OUT/'effects.wav',SR,(original_effects+additions).astype(np.float32))
    # Patch the actual V1 mix, preserving all original samples outside new cues.
    wavfile.write(OUT/'mix.wav',SR,(original_mix+additions).astype(np.float32))
    mix = load(OUT/'mix.wav')
    effects = load(OUT/'effects.wav')
    patch = load(OUT/'effects-v2-additions.wav')
    measured = measure(OUT/'mix.wav')
    assert -17 <= measured['integrated_lufs'] <= -15, measured
    assert measured['true_peak_dbtp'] <= -2, measured
    mask = np.zeros(N,dtype=bool)
    for event in NEW_EVENTS:
        a = round(event['start_seconds']*SR)
        b = a+round(event['duration_seconds']*SR)+delay
        mask[a:b] = True
    records = {name:file_record(OUT/name) for name in
        ['music.wav','effects.wav','ambience.wav','effects-v2-additions.wav','mix.wav']}
    verification = dict(status='WAV_technical_checks_only',
        music_sha256_unchanged=digest(OUT/'music.wav')==EXPECTED['music.wav'],
        ambience_sha256_unchanged=digest(OUT/'ambience.wav')==EXPECTED['ambience.wav'],
        original_effects_unchanged_outside_new_windows=bool(np.array_equal(effects[~mask],original_effects[~mask])),
        original_mix_unchanged_outside_new_windows=bool(np.array_equal(mix[~mask],original_mix[~mask])),
        full_duration_seconds=N/SR,all_files_48khz_stereo=True,
        no_sample_clipping=all(r['sample_peak_dbfs'] < 0 for r in records.values()),
        maximum_stem_sum_error=float(np.max(abs(mix-music-effects-ambience))),
        maximum_patch_addition_error=float(np.max(abs(mix-original_mix-patch))),
        measured_cue_onsets=[], final_encoded_listening='not_checked',
        final_encoded_audio_measurement='not_checked; root will mux and measure AAC',
        limitation='Sample-level measurements cannot establish perceived audibility or actual listening quality.')
    for event in NEW_EVENTS:
        a = round(event['start_seconds']*SR)
        block = np.max(abs(patch[a:a+round(.05*SR)]),axis=1)
        first = int(np.flatnonzero(block>1e-7)[0])
        verification['measured_cue_onsets'].append(dict(
            name=event['name'],timeline_seconds=event['start_seconds'],
            first_sample_above_1e_7_seconds=(a+first)/SR,
            offset_ms=first/SR*1000))
    assert verification['music_sha256_unchanged'] and verification['ambience_sha256_unchanged']
    assert verification['original_effects_unchanged_outside_new_windows']
    assert verification['original_mix_unchanged_outside_new_windows']
    (OUT/'verification.json').write_text(json.dumps(verification,indent=2)+'\n')
    measurements = dict(status='WAV_measured_final_listening_not_checked',
        final_measurement=measured,target=dict(lufs_range=[-17,-15],true_peak_max_dbtp=-2),
        processing='Additive local Foley patch only; original music/ambience unchanged; no gain, limiter or normalization',
        original_common_master_gain_db=11.18,additional_v2_master_gain_db=0,
        stem_sum_max_absolute_error=verification['maximum_stem_sum_error'],
        final_encoded_audio_listening='not_checked',files=records)
    (OUT/'measurements.json').write_text(json.dumps(measurements,indent=2)+'\n')
    manifest = json.loads((BASE/'cue-manifest-v1.json').read_text())
    manifest['version'] = 'V2 local motion Foley patch'
    manifest['timing_authority'] = 'Root-approved V2 action timings: forward landing 3.35s, return landing 10.48s, leaf touch 14.65s; original contact times unchanged.'
    manifest['timeline_sha256'] = digest(ROOT/'timeline.json')
    for event in NEW_EVENTS:
        manifest['events'].append(dict(start_seconds=event['start_seconds'],
            end_seconds=event['start_seconds']+event['duration_seconds'],
            name=event['name'],layer='Foley V2 addition',material=event['material'],
            synchronization=event['narrative'],synthesis_gain=event['gain'],pan=event['pan'],
            source='Original local V2 procedural synthesis; 31ms reflection at -32dB'))
    manifest['review_state'] = 'local_patch_measured_not_sensory_checked'
    (OUT/'cue-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    sources = json.loads((BASE/'audio-sources-v1.json').read_text())
    sources['version'] = 'V2-local-motion-foley-patch'
    sources['original_synthesis_source'] = sources['synthesis_source']
    sources['original_synthesis_source']['archived_path'] = 'audio/basis/make_audio_v1.py'
    sources['synthesis_source'] = dict(path='source/make_audio.py',sha256=digest(Path(__file__)),
        deterministic_seed=202611150935,type='additive local patch, no music recomposition')
    sources['timeline'] = dict(path='timeline.json',sha256=digest(ROOT/'timeline.json'))
    sources['v2_changes'] = NEW_EVENTS
    sources['immutable_v1_audio_hashes'] = EXPECTED
    sources['retained_v1_events'] = 'All existing score, ambience and Foley timing/content retained; add only three new motion events.'
    sources['files'] = records
    sources['rights']['basis'] += ' V2 additions are newly synthesized from filtered noise and sinusoidal modes, with no external recordings.'
    sources['verification_path'] = 'audio/verification.json'
    sources['change_summary_path'] = 'audio/change-summary.md'
    sources['final_listening'] = 'not_checked'
    (ROOT/'audio-sources.json').write_text(json.dumps(sources,indent=2,ensure_ascii=False)+'\n')
    summary = f'''# V2 声音局部更新

- 原配乐 `music.wav` 与环境声 `ambience.wav` 按文件 SHA256 原样复用，未重新合成、调音、限幅或归一化。
- 仅加三处：3.35 秒小步踩地、10.48 秒回步踩地、14.65 秒指尖轻触叶片。脚步为露台陶土地砖上的轻接触，叶片为柔软鲜叶摩擦；没有硬鞋跟、重跺脚、电子点击或魔法音。
- 摆腿起点 2.76/10.05 秒不额外发声；15.12 秒松叶不添加假接触声。原落籽、压土、纸包、握壶、提壶、7.40–8.92 秒水流和9.75 秒落壶均保留。
- 新增全长分轨 `effects-v2-additions.wav`，与原音效相加为 `effects.wav`；`mix.wav` 为原实际混音加局部新增声。新事件以外，原音效及原混音的采样均逐点不变。
- 最终 WAV **{measured['integrated_lufs']:.2f} LUFS / {measured['true_peak_dbtp']:.2f} dBTP**；18 秒，48 kHz 双声道。分轨相加误差 {verification['maximum_stem_sum_error']:.3g} 为浮点舍入。
- 历史 V1 原音效、原混音、源码、cue及报告保存在 `audio/basis/`，避免把旧编码测量当作 V2 证明。没有执行视频渲染或封装。
- 这些是本地合成、哈希及客观测量；实际听感与最终 AAC 听审仍为 **not_checked**，未声称听审通过。全部本地，未上传或发布。
'''
    (OUT/'change-summary.md').write_text(summary)
    contract = ('''# V2 声音约定

原音乐、环境声及全部原接触声继续复用。新增两次小步落地与一次叶片轻触，严格从已确认 V2 动作节点派生，不给摆腿、字幕或松手凭空添加响声。新增声具有很短的露台墙面反射，轻、近、干，不改变原曲节奏。

音乐 `audio/music.wav` 和环境声 `audio/ambience.wav` 文件 SHA256 与 V1 一致。`audio/effects-v2-additions.wav` 仅含新增声；`audio/effects.wav` 是完整音效轨。与音乐、环境声同为全长 18 秒、48 kHz 双声道浮点 WAV，可线性相加重组 `audio/mix.wav`（只存在浮点舍入误差）。V1 原基底与合成源码存档在 `audio/basis/`；当前 `source/make_audio.py` 只做局部合成补丁，不重新谱曲。

''' + summary + '''
具体来源、音符、cue、哈希、测量见 `audio-sources.json`、`audio/cue-manifest.json`、`audio/measurements.json`、`audio/verification.json`。V1 历史声音来源说明继续有效；V2 新声同样为本项目原创程序合成，没有外部音源或新增署名要求。这不等于承诺平台 Content ID 清权。
''')
    (ROOT/'audio-contract.md').write_text(contract)
    print(json.dumps(dict(mix=str(OUT/'mix.wav'),final_measurement=measured,
        music_sha256_unchanged=verification['music_sha256_unchanged'],
        original_samples_unchanged_outside_new_windows=verification['original_mix_unchanged_outside_new_windows']),indent=2))


if __name__ == '__main__':
    build()
