#!/usr/bin/env python3
"""Original 18 s balcony score and material Foley. Local synthesis; no samples.

Build from the project's authoritative timeline, preserve aligned linear stems,
and measure the final WAV. Measurement is never a claim of sensory listening.
"""
from pathlib import Path
import hashlib
import json
import math
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, gaussian_filter1d

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'audio'
PLAN = json.loads((ROOT / 'timeline.json').read_text())
SR = 48000
DURATION = float(PLAN['duration'])
N = round(DURATION * SR)
RNG = np.random.default_rng(202611150918)
CUES, NOTES = [], []
CONTACT = PLAN['contacts']
assert DURATION == 18 and CONTACT['water_on'] == 7.4
assert CONTACT['water_off'] == 8.92 and CONTACT['can_set_down'] == 9.75


def envelope(x, attack=.006, release=.05):
    y = np.asarray(x, dtype=np.float64).copy()
    a, r = min(len(y), round(attack*SR)), min(len(y), round(release*SR))
    if a: y[:a] *= np.sin(np.linspace(0, np.pi/2, a))**2
    if r: y[-r:] *= np.cos(np.linspace(0, np.pi/2, r))**2
    return y


def noise(duration, low=150, high=4500):
    x = RNG.normal(size=round(duration*SR))
    sos = signal.butter(2, [low, high], fs=SR, btype='bandpass', output='sos')
    return signal.sosfilt(sos, x)


def add(bus, mono, start, gain=1., pan=0.):
    index = round(start*SR)
    x = mono[:max(0, min(len(mono), N-index))]*gain
    angle = (np.clip(pan, -.65, .65)+1)*np.pi/4
    bus[index:index+len(x), 0] += x*np.cos(angle)
    bus[index:index+len(x), 1] += x*np.sin(angle)


def cue(start, end, name, layer, material, relation, gain, pan=0.):
    CUES.append(dict(start_seconds=round(start, 6), end_seconds=round(end, 6),
        name=name, layer=layer, material=material, synchronization=relation,
        synthesis_gain=gain, pan=pan, source='original procedural synthesis'))


def key(midi, duration=2., kind='felt'):
    t = np.arange(round(duration*SR))/SR
    f = 440*2**((midi-69)/12)
    y = np.zeros_like(t)
    if kind == 'felt':
        # Damped, slightly stretched piano modes; no sampled or borrowed melody.
        for h, amp in enumerate([1., .36, .13, .055, .021], 1):
            freq = f*h*np.sqrt(1+.000065*h*h)
            decay = 1.2 + .78*h + max(0, midi-60)*.025
            y += amp*np.sin(2*np.pi*freq*t)*np.exp(-decay*t)
            if h < 3:
                y += amp*.13*np.sin(2*np.pi*freq*1.0012*t)*np.exp(-(decay+.3)*t)
        y += .012*noise(duration, 500, 2400)*np.exp(-50*t)
        return envelope(y, .008, .15)
    if kind == 'pluck':
        for h, amp in enumerate([1., .32, .13, .06, .025, .012], 1):
            y += amp*np.sin(2*np.pi*f*h*t)*np.exp(-(2.25+.85*h)*t)
        y += .025*noise(duration, 900, 4300)*np.exp(-95*t)
        return envelope(y, .003, .09)
    if kind == 'bass':
        y = (np.sin(2*np.pi*f*t)+.13*np.sin(2*np.pi*f*2*t))*np.exp(-1.85*t)
        return envelope(y, .02, .2)
    raise ValueError(kind)


def reflection(bus, wet=.045):
    # Small open balcony wall reflection, not a large indoor reverb tail.
    out = bus.copy()
    for seconds, level in [(.027, .8), (.049, .43), (.083, .17)]:
        offset = round(seconds*SR)
        out[offset:, 0] += bus[:-offset, 1]*(wet*level)
        out[offset:, 1] += bus[:-offset, 0]*(wet*level)
    return out


def impact(duration, modes, noise_gain=.08, low=350, high=4300):
    t = np.arange(round(duration*SR))/SR
    y = noise(duration, low, high)*np.exp(-60*t)*noise_gain
    for frequency, amplitude, decay in modes:
        y += amplitude*np.sin(2*np.pi*frequency*t)*np.exp(-decay*t)
    return envelope(y, .0008, min(.06, duration/3))


def paper(duration, strength=1.):
    t = np.arange(round(duration*SR))/SR
    texture = noise(duration, 700, 6300)
    gesture = np.sin(np.pi*t/duration)**1.4
    mod = .30+.45*np.sin(2*np.pi*17*t)**2+.25*np.sin(2*np.pi*43*t)**2
    return envelope(texture*gesture*mod*strength, .015, .025)


def write_wav(path, audio):
    # 32 bit float preserves linear stem summation without intermediate clipping.
    wavfile.write(path, SR, np.asarray(audio, dtype=np.float32))


def measure(path):
    cmd = ['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-vn',
        '-af', 'loudnorm=I=-16:TP=-2:LRA=9:print_format=json', '-f', 'null', '-']
    process = subprocess.run(cmd, capture_output=True, text=True, check=True)
    text = process.stderr
    start = text.rfind('{')
    report = json.loads(text[start:text.find('}', start)+1])
    return dict(integrated_lufs=float(report['input_i']),
        true_peak_dbtp=float(report['input_tp']), loudness_range_lu=float(report['input_lra']),
        measured_with='FFmpeg loudnorm analysis; measurement only', raw=report)


def create():
    OUT.mkdir(parents=True, exist_ok=True)
    music, effects, ambience = [np.zeros((N, 2)) for _ in range(3)]
    # 80 BPM, six 4/4 bars. Gmaj7 / D-F# / Em7 / Asus-add9 / Gmaj7 / D-add9.
    # The same three-note idea starts unsure, rises while acting, and resolves D major.
    chords = [([43, 55, 59, 62, 66], 'Gmaj7'),
              ([42, 54, 57, 62, 66], 'D/F#'),
              ([40, 55, 59, 62, 64], 'Em7'),
              ([45, 57, 59, 62, 64], 'Asus(add9)'),
              ([43, 55, 59, 62, 66], 'Gmaj7'),
              ([38, 54, 57, 62, 64], 'D(add9)')]
    for bar, (chord, symbol) in enumerate(chords):
        start = bar*3.
        # Rubato attack offsets keep it intimate rather than a rigid loop.
        for j, midi in enumerate(chord[1:]):
            at = start+.075+j*.027
            gain = .065*(1-j*.055)
            add(music, key(midi, 2.8), at, gain, (j-1.5)*.16)
            NOTES.append(dict(at=at, midi=midi, duration=2.8, instrument='felt chord', chord=symbol))
        add(music, key(chord[0], 2.9, 'bass'), start+.035, .082, -.05)
        # Light answering plucks; absent under the pour's most distinct detail.
        for offset, midi, velocity in [(1.16, chord[2]+12, .043), (2.25, chord[3]+12, .034)]:
            at = start+offset
            if 7.35 < at < 8.95: velocity *= .45
            if at < 16.2:
                add(music, key(midi, 1.5, 'pluck'), at, velocity, .20)
                NOTES.append(dict(at=at, midi=midi, duration=1.5, instrument='answer pluck', chord=symbol))
    melody = [(0.38,69,.10),(1.15,71,.075),(2.28,69,.07),
              (3.25,69,.083),(4.0,74,.10),(4.80,73,.072),(5.36,71,.068),
              (6.20,67,.085),(6.94,71,.082),(8.55,74,.075),
              (9.18,73,.078),(10.16,71,.067),(11.29,69,.07),
              (12.25,71,.083),(13.00,74,.085),(14.10,76,.09),
              (15.12,78,.085),(15.88,76,.072),(16.62,74,.09)]
    for at, midi, gain in melody:
        duration = min(1.9, DURATION-at)
        add(music, key(midi, duration), at, gain, -.03)
        NOTES.append(dict(at=at, midi=midi, duration=duration, instrument='felt melody'))
    music = reflection(music, .075)
    t = np.arange(N)/SR
    # Brief 2 dB musical space for the close seed/soil/water contacts.
    duck = np.ones(N)
    for a, b, depth in [(3.10, 3.84, .86), (4.22, 4.96, .78),
                        (6.35, 6.76, .72), (7.32, 9.05, .76), (9.66, 10.0, .80)]:
        control = np.interp(t, [0, max(0,a-.09), a, b, min(18,b+.18), 18],
                            [1, 1, depth, depth, 1, 1])
        duck *= control
    music *= duck[:, None]
    # Smooth a few coincident piano peaks before the common linear master gain.
    # Music-only, gentle 2.5:1 peak control; Foley transients remain untouched.
    detector = maximum_filter1d(np.max(np.abs(music), axis=1), size=961)
    music_gain = np.minimum(1., (.16/np.maximum(detector, 1e-12))**.60)
    music_gain = gaussian_filter1d(music_gain, sigma=SR*.003)
    music *= music_gain[:, None]
    music_dynamics = dict(stage='music bus only, before stem export', ratio=2.5,
        threshold_linear=.16, detector_window_seconds=.020,
        maximum_reduction_db=float(-20*np.log10(np.min(music_gain))),
        active_fraction=float(np.mean(music_gain < .999)))
    cue(0, 18, 'original six-bar felt-piano and plucked score', 'music',
        'damped piano modes / soft string plucks / round bass',
        '80 BPM; melodic rise with seed; space for water; D-major cadence at 15–18', 1.)

    # Paper actions are dry and small. No invented sound on every caption entrance.
    for at, duration, gain, name in [(2.45,.42,.030,'decision: seed packet shifts'),
        (3.12,.72,.055,'fingers open and pinch from paper seed packet')]:
        add(effects, paper(duration), at, gain, .04)
        cue(at, at+duration, name, 'Foley', 'thin uncoated paper', 'gesture-aligned', gain, .04)
    at = CONTACT['seed_soil']
    add(effects, impact(.075, [(1900,.28,140),(3300,.11,200)], .30, 1300, 6500), at, .085, .20)
    cue(at, at+.075, 'one seed lands in loose soil', 'Foley', 'small dry seed / granular soil',
        'timeline seed_soil exact onset', .085, .20)
    at = CONTACT['soil_press']
    press = noise(.30, 180, 2600)*np.sin(np.linspace(0,np.pi,round(.30*SR)))**1.5
    add(effects, envelope(press,.012,.04), at, .036, .20)
    cue(at, at+.30, 'fingertip presses and releases soil', 'Foley', 'dry soft soil',
        'timeline soil_press exact onset', .036, .20)
    at = CONTACT['packet_set_down']
    add(effects, paper(.19), at, .034, -.08)
    add(effects, impact(.12,[(220,.3,70)],.12,500,3100), at, .040, -.08)
    cue(at, at+.19, 'seed packet rests on bench', 'Foley', 'paper against wood',
        'timeline packet_set_down exact onset', .040, -.08)
    at = CONTACT['can_grip']
    add(effects, impact(.20,[(610,.38,35),(1410,.12,60)],.06,500,4000), at, .060, -.10)
    cue(at,at+.20,'hand grips watering-can handle','Foley','painted thin metal / skin',
        'timeline can_grip exact onset',.060,-.10)
    at = CONTACT['can_lift']
    add(effects, envelope(noise(.17,180,2300)*np.sin(np.linspace(0,np.pi,round(.17*SR))),.008,.03),at,.028,-.07)
    cue(at,at+.17,'can base separates from wooden bench','Foley','metal base / wood friction',
        'timeline can_lift exact onset',.028,-.07)

    # A continuous fine rose-spout pour with soft droplets; hard contact timing from timeline.
    onset, end = CONTACT['water_on'], CONTACT['water_off']
    duration = end-onset
    tw = np.arange(round(duration*SR))/SR
    flow = noise(duration, 300, 6900)
    rate = .60+.10*np.sin(2*np.pi*8.3*tw)+.08*np.sin(2*np.pi*17.1*tw)
    flow *= rate
    flow = envelope(flow, .025, .065)
    add(effects, flow, onset, .092, .17)
    for at in np.arange(onset+.04, end-.035, .047):
        at = min(float(at+RNG.uniform(-.012,.012)),end-.025)
        d = min(.045,end-at)
        drop = impact(d,[(RNG.uniform(1800,2800),.3,135)],.5,1600,7600)
        add(effects, drop, at, .026+RNG.uniform(0,.016), .16+RNG.uniform(-.06,.06))
    cue(onset,end,'fine watering-can pour onto soil','Foley',
        'small continuous stream and droplets on porous soil; no heavy splash',
        'water_on / water_off exact; dry direct flow ends at water_off',.092,.17)
    at = CONTACT['can_set_down']
    modes=[(168,.60,43),(620,.33,38),(1460,.10,66)]
    add(effects,impact(.31,modes,.20,170,4600),at,.105,-.10)
    cue(at,at+.31,'watering can settles on bench','Foley','thin painted metal on wood',
        'timeline can_set_down exact onset',.105,-.10)
    at = CONTACT['can_release']
    add(effects,envelope(noise(.16,450,2200)*np.sin(np.linspace(0,np.pi,round(.16*SR))),.008,.03),at,.013,-.10)
    cue(at,at+.16,'fingers release can handle','Foley','skin / painted metal',
        'timeline can_release exact onset',.013,-.10)
    effects = reflection(effects,.032)

    # Quiet balcony air with very distant original bird motifs; no voices or traffic.
    for ch in range(2):
        air = noise(18,95,1150)
        sway = .56+.16*np.sin(2*np.pi*(.12+ch*.018)*t+ch*1.1)
        ambience[:,ch] = air*sway*.0105
    for at, f, pan in [(1.72,2440,-.42),(11.52,2760,.40),(15.05,2530,-.3)]:
        for offset, dur in [(0,.115),(.205,.09)]:
            tb=np.arange(round(dur*SR))/SR
            phase=2*np.pi*(f*tb+340*tb*tb/dur+12*np.sin(2*np.pi*18*tb))
            bird=np.sin(phase)*np.sin(np.pi*tb/dur)**2
            add(ambience,bird,at+offset,.0037,pan)
        cue(at,at+.295,'distant small morning bird phrase','ambience','original sinusoidal bird-like chirp',
            'offscreen background; not a visible-contact cue',.0037,pan)
    cue(0,18,'open-balcony morning air','ambience','low filtered outdoor air; slow natural movement',
        'continuous background, quiet across time passage',.0105)
    # All aligned buses share the same gentle start/end fade and a common mastering gain.
    edge = np.ones(N)
    a,r=round(.04*SR),round(.48*SR)
    edge[:a]=np.sin(np.linspace(0,np.pi/2,a))**2
    edge[-r:]=np.cos(np.linspace(0,np.pi/2,r))**2
    stems={name:bus*edge[:,None] for name,bus in
           [('music',music),('effects',effects),('ambience',ambience)]}
    premix=sum(stems.values())
    write_wav(OUT/'mix-premaster.wav',premix)
    before=measure(OUT/'mix-premaster.wav')
    lufs_gain=-16.-before['integrated_lufs']
    peak_gain=-2.25-before['true_peak_dbtp']
    gain_db=min(lufs_gain,peak_gain)
    gain=10**(gain_db/20)
    for name,bus in stems.items():
        stems[name]=bus*gain
        write_wav(OUT/f'{name}.wav',stems[name])
    mix=sum(stems.values())
    write_wav(OUT/'mix.wav',mix)
    after=measure(OUT/'mix.wav')
    # Read delivered float WAVs, rather than only claiming the in-memory sum agrees.
    delivered=[wavfile.read(OUT/f'{name}.wav')[1].astype(np.float64) for name in stems]
    delivered_mix=wavfile.read(OUT/'mix.wav')[1].astype(np.float64)
    delta=delivered_mix-sum(delivered)
    files={}
    for path in sorted(OUT.glob('*.wav')):
        sr,data=wavfile.read(path)
        files[path.name]=dict(sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
            frames=len(data),sample_rate=sr,channels=data.shape[1],duration_seconds=len(data)/sr,
            pcm_format=str(data.dtype),sample_peak_dbfs=float(20*np.log10(max(np.max(np.abs(data)),1e-12))))
    report=dict(status='technical_measurement_complete_listening_not_checked',
        voice_over=False,target=dict(integrated_lufs=-16,true_peak_max_dbtp=-2,
        purpose='project heuristic, not a platform guarantee'),
        premaster_measurement=before,master_gain_db=gain_db,final_measurement=after,
        processing='Music-only gentle peak levelling, then linear common gain; no final limiter or dynamic normalization',
        music_bus_dynamics=music_dynamics,
        stem_sum_max_absolute_error=float(np.max(np.abs(delta))),
        stem_sum_error_rms_dbfs=float(20*np.log10(max(np.sqrt(np.mean(delta**2)),1e-16))),
        final_encoded_audio_listening='not_checked',
        final_video_encoded_measurement='not_checked; this report covers WAV only',
        sensory_claim='No human or model listening is claimed by this script.',
        files=files)
    (OUT/'measurements.json').write_text(json.dumps(report,indent=2)+'\n')
    (OUT/'cue-manifest.json').write_text(json.dumps(dict(
        timeline_sha256=hashlib.sha256((ROOT/'timeline.json').read_bytes()).hexdigest(),
        sample_rate=SR,duration_seconds=DURATION,events=CUES,music_notes=NOTES,
        exact_contacts=CONTACT,review_state='rendered_not_sensory_checked'),indent=2)+'\n')
    sources = dict(project_title=PLAN['title_zh'], version='original-local-audio-v1',
        created_date='2026-11-15', voice_over=False, external_generation=False,
        uploads=False, third_party_recordings_used=False, external_network_used=False,
        synthesis_software=['Python', 'NumPy', 'SciPy'],
        synthesis_source=dict(path='source/make_audio.py',
            sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            deterministic_seed=202611150918),
        timeline=dict(path='timeline.json',
            sha256=hashlib.sha256((ROOT/'timeline.json').read_bytes()).hexdigest()),
        score=dict(type='new original procedural composition', tempo_bpm=80,
            key='D major with Gmaj7 opening; suspended dominant; D(add9) resolution',
            harmony=[symbol for _,symbol in chords],
            instruments=['warm damped modal piano', 'soft harmonic plucked strings', 'round sine bass'],
            melody='authored MIDI notes and onset times in audio/cue-manifest.json',
            external_melody_or_score_copied=False),
        foley=dict(type='original filtered-noise and resonant-mode synthesis',
            materials=['paper seed packet', 'small dry seed', 'soft soil',
                'painted thin-metal watering can', 'wooden bench', 'fine water stream'],
            timing='derived directly from timeline.json contacts',
            no_caption_clicks=True),
        ambience=dict(type='original procedural outdoor air and quiet bird-like chirps',
            perspective='small open balcony; distant birds; no voice or traffic'),
        rights=dict(third_party_audio_license_required=False,
            required_external_attribution=[],
            basis='Every waveform and the composition are newly synthesized in this project; no downloaded or bundled sound recording is used.',
            limitation='This is source provenance, not a Content ID or copyright-clearance guarantee. No platform clearance is claimed.'),
        measurement_path='audio/measurements.json', cue_path='audio/cue-manifest.json',
        final_listening='not_checked', files=files)
    (ROOT/'audio-sources.json').write_text(json.dumps(sources,indent=2,ensure_ascii=False)+'\n')
    contract = f'''# 《先种下，再等待》声音约定

18 秒，48 kHz 双声道，无旁白。三条全长对齐分轨：`audio/music.wav`、`audio/effects.wav`、`audio/ambience.wav`；最终混音为 `audio/mix.wav`。原始合成、时间线与来源记录均保留，暂未发布。

配乐为本次新写的 80 BPM 六小节短曲：轻毛毡钢琴主旋律、柔和拨弦回答与圆润低音。和声从 Gmaj7、D/F#、Em7、Asus(add9)、Gmaj7 到 D(add9) 收束；旋律从犹豫的短动机走向发芽后的高音，16.62 秒落回 D，18 秒前自然淡出。水声和近景接触处降低音乐，避免掩盖细小动作。音乐只做轻度总线峰值整理，动作声保持独立动态；导出前所有分轨应用同一主增益。

## 动作与材料

| 时间 | 声音与同步依据 |
| --- | --- |
| 2.45–2.87 / 3.12–3.84 s | 纸种子包的轻微移位与捏取摩擦，按动作段安排 |
| 4.32 s | 一粒干种子落土，精确接触起点；声音尺度很小 |
| 4.80 s | 指尖压土，柔软颗粒声 |
| 5.65 s | 纸包放在木桌，轻纸响与小接触声 |
| 6.40 / 6.62 s | 手握喷漆金属壶、壶底离桌 |
| 7.40–8.92 s | 细水流与轻落土水滴；直接水流在 8.92 s 停止，仅保留很短的墙面反射 |
| 9.75 / 10.05 s | 金属小壶放回木桌、手指松开；落桌主瞬态严格在 9.75 s |
| 0–18 s | 克制的露台晨风，少量远处鸟鸣，不加入无依据的交通或人声 |

场景为低饱和青绿色喷漆金属小壶、木桌、陶土盆和纸种子包。无电子按键声，不给每次字幕进入另加音效；发芽由音乐回应，不添加“植物爆开”的假接触声。声像仅作小幅空间提示，细节在单声道中仍保留。

## 已测量与待审范围

最终 WAV：**{after['integrated_lufs']:.2f} LUFS / {after['true_peak_dbtp']:.2f} dBTP**，LRA {after['loudness_range_lu']:.2f} LU；项目采用约 −16 LUFS、低于 −2 dBTP 的工作目标。测量工具是 FFmpeg loudnorm，分析值来自 `input_*` 字段；工具日志中的动态归一化输出没有用于生成交付音频。最终混音没有额外限制器、动态响度归一化或削波。

每轨均为 864000 帧、48 kHz、双声道、32 位浮点 WAV。交付分轨相加与最终混音的最大误差为 {report['stem_sum_max_absolute_error']:.3g}，来自浮点舍入。哈希、音符、事件与测量详见 `audio-sources.json`、`audio/cue-manifest.json` 和 `audio/measurements.json`。

这是本地合成与客观测量记录。实际完整听审、手机/耳机听感和最终视频编码后的视听同步仍为 **not_checked**；不得据此标记最终音轨听审通过。程序原创与来源清楚不等于承诺平台 Content ID 清权。
'''
    (ROOT/'audio-contract.md').write_text(contract)
    print(json.dumps(dict(mix=str(OUT/'mix.wav'),gain_db=gain_db,
        final_measurement=after,stem_sum_max_absolute_error=report['stem_sum_max_absolute_error']),indent=2))


if __name__ == '__main__':
    create()
