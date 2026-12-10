#!/usr/bin/env python3
"""Original local score + synchronized Foley. No downloaded samples or cloud calls.

Python 3.10+, numpy, scipy, ffmpeg. Run from this folder:
  python3 make_audio.py --picture ../two-room-smooth-v13/one-more-video-9x16-v13.mp4
All three rendered stems have a common start and exactly 777600 samples.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parent
SR, DURATION = 48000, 16.2
N = round(SR * DURATION)
RNG = np.random.default_rng(140011)
CUES = []


def fade(x, attack=.005, release=.04):
    x = np.array(x, dtype=np.float64, copy=True)
    a, r = min(len(x), round(attack * SR)), min(len(x), round(release * SR))
    if a:
        x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if r:
        x[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return x


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def noise(d, lo=200, hi=4500):
    a = RNG.normal(0, 1, round(d * SR))
    sos = signal.butter(2, [lo, hi], btype='bandpass', fs=SR, output='sos')
    return signal.sosfilt(sos, a)


def add(bus, x, at, gain=1, pan=0):
    start = round(at * SR)
    x = x[:max(0, min(len(x), N - start))] * gain
    if start < 0:
        x, start = x[-start:], 0
    # Essential information stays near center, mono-compatible constant power pan.
    angle = (np.clip(pan, -.75, .75) + 1) * np.pi / 4
    bus[start:start + len(x), 0] += x * np.cos(angle)
    bus[start:start + len(x), 1] += x * np.sin(angle)


def instrument(midi, d=1.1, kind='key'):
    t = np.arange(round(d * SR)) / SR
    f = hz(midi)
    if kind == 'key':
        # Muted electric-piano/plucked-key hybrid, softly struck, no pure sine lead.
        y = np.sin(2*np.pi*f*t + .42*np.exp(-12*t)*np.sin(2*np.pi*2*f*t)) * np.exp(-3.2*t)
        y += .23*np.sin(2*np.pi*2*f*t)*np.exp(-7*t)
        y += .10*np.sin(2*np.pi*3*f*t)*np.exp(-10*t)
        y += .05*noise(d, 900, 4200)*np.exp(-65*t)
        return fade(y, .003, .10)
    if kind == 'wood':
        y = np.sin(2*np.pi*f*t)*np.exp(-5.3*t)
        y += .25*np.sin(2*np.pi*2.758*f*t)*np.exp(-17*t)
        y += .07*np.sin(2*np.pi*5.404*f*t)*np.exp(-30*t)
        return fade(y, .002, .08)
    if kind == 'bass':
        y = np.sin(2*np.pi*f*t)*np.exp(-3.7*t)
        y += .3*np.sin(2*np.pi*2*f*t)*np.exp(-5*t)
        y += .12*np.sin(2*np.pi*3*f*t)*np.exp(-8*t)
        return fade(y, .012, .09)
    if kind == 'pad':
        y = (np.sin(2*np.pi*f*t) + .2*np.sin(2*np.pi*2*f*t))
        return fade(y * np.exp(-1.3*t), .07, .4)
    raise ValueError(kind)


def cue(at, name, duration, material, priority='midground', sync='frame-locked'):
    CUES.append({'start': at, 'end': round(at + duration, 4), 'name': name,
                 'material_or_source': material, 'priority': priority,
                 'sync': sync, 'provenance': 'Original local procedural synthesis'})


def soft_room(bus, wet=.065):
    y = bus.copy()
    for delay, level in [(.039,.75),(.061,.56),(.094,.32),(.143,.18)]:
        s = round(delay*SR)
        y[s:, 0] += wet*level*bus[:-s, 1]
        y[s:, 1] += wet*level*bus[:-s, 0]
    return y


def compose():
    music, fx, ambience = [np.zeros((N, 2)) for _ in range(3)]
    # Eight bars at 120 BPM. G major, original syncopated, sparse melody.
    # Gmaj7, D6/F#, Em7, Cmaj7, Am7, D7, Cmaj7, G6.
    chords = [[55,59,62,66], [54,57,62,64], [52,55,59,62], [48,55,59,64],
              [45,52,55,60], [50,57,60,66], [48,55,59,64], [43,55,59,64]]
    for bar, chord in enumerate(chords):
        start = bar*2.0
        if bar < 4:
            for offset, vel in [(0,.105),(.75,.066),(1.5,.082)]:
                for i, note in enumerate(chord[1:]):
                    add(music, instrument(note+12, 1.05), start+offset+i*.009,
                        vel*(1-.1*i), (i-1)*.24)
            for off, note, vel in [(0,chord[0],.19),(.98,chord[0]+7,.12),(1.5,chord[0]+12,.10)]:
                add(music, instrument(note,.64,'bass'), start+off, vel)
        elif bar in [4,5]:
            # Sleep and call: arrangement thins; no percussive competition.
            for i, note in enumerate(chord[1:]):
                add(music, instrument(note+12,2.1,'pad'),start+i*.015,.038,(i-1)*.25)
        else:
            for offset in [0,.75]:
                for i,note in enumerate(chord[1:]):
                    add(music,instrument(note+12,1.2),start+offset+i*.011,.075,(i-1)*.25)
            add(music,instrument(chord[0]+12,1.2,'bass'),start,.12)

    melody = [(0.06,74,.10),(.37,78,.075),(.82,79,.10),(1.53,74,.065),
              (2.15,76,.085),(2.83,74,.09),(3.33,71,.06),
              (4.07,71,.10),(4.40,74,.07),(4.88,78,.105),(5.57,76,.075),
              (6.10,76,.10),(6.61,74,.075),(7.12,71,.085),
              (12.12,72,.065),(12.84,71,.065),(13.35,69,.055),
              (13.85,71,.075),(14.10,74,.085),(14.60,79,.10)]
    for t, m, v in melody:
        add(music, instrument(m, .95, 'wood'), t, v, -.13 if m%2 else .13)

    # Light brushed rhythm, never an incessant metronome or hard club beat.
    for step in range(31):
        at = step*.25 + (.012 if step%2 else 0)
        if at > 7.55:
            break
        t = np.arange(round(.075*SR))/SR
        sh = noise(.075,4200,9000)*np.exp(-55*t)
        add(music,fade(sh,.003,.025),at,.013 if step%2 else .020, .23)
    for beat in range(16):
        at = beat*.5
        if at > 7.5:
            break
        t = np.arange(round(.21*SR))/SR
        if beat%2 == 0:
            freq = 58+57*np.exp(-36*t)
            phase = 2*np.pi*np.cumsum(freq)/SR
            kick = fade(np.sin(phase)*np.exp(-22*t),.003,.06)
            add(music,kick,at,.11)
        else:
            brush = noise(.21,650,5200)*np.exp(-29*t)
            add(music,fade(brush,.005,.05),at,.038,-.14)

    # Resolve exactly with the final theme, leaving a natural decay.
    for i,m in enumerate([55,62,67,71,74]):
        add(music,instrument(m,2.3,'key'),13.84+.025*i,.070, (i-2)*.12)
    add(music,instrument(43,2.0,'bass'),13.84,.11)
    add(music,instrument(79,1.3,'wood'),14.62,.045,.12)
    music = soft_room(music,.11)
    times = np.arange(N)/SR
    gain = np.interp(times,[0,.04,7.30,7.88,8.95,9.10,11.15,11.4,13.65,13.84,15.65,16.2],
                     [.65,1,1,.32,.32,.18,.18,.48,.55,.85,.72,0])
    music *= gain[:,None]
    # Gentle music-only transient control. The original key attacks overlap on
    # downbeats; smooth look-ahead gain prevents those from dominating the mix.
    detector=maximum_filter1d(np.max(np.abs(music),axis=1),size=601)
    reduction=np.minimum(1,(.12/np.maximum(detector,1e-9))**(1-1/3))
    b,a=signal.butter(1,55,fs=SR)
    reduction=np.clip(signal.filtfilt(b,a,reduction),.20,1)
    music*=reduction[:,None]
    cue(0,'background music',16.2,'Original 120 BPM G-major muted keys, wood plucks, bass and brushes','background','rhythmic')

    # Finger-on-glass swipes. Variation avoids mechanical identical repeats.
    for i,at in enumerate([.12,.64,2.67,3.12,4.15,4.65,5.35,5.85,6.36,6.82]):
        dur=.085+(i%3)*.009
        t=np.arange(round(dur*SR))/SR
        x=noise(dur,1100,5800)*np.sin(np.pi*t/dur)**1.6
        x+=.08*np.sin(2*np.pi*(1500*t-2600*t*t))*np.exp(-65*t)
        add(fx,fade(x,.004,.018),at,.041 if i<4 else .034,-.06)
        cue(at,'finger swipe',dur,'Close soft fingertip friction on glass')

    # Plastic connector click and original tiny confirmation chime.
    t=np.arange(round(.085*SR))/SR
    click=(noise(.085,550,6500)*.65 + .28*np.sin(2*np.pi*1050*t))*np.exp(-110*t)
    add(fx,fade(click,.0008,.025),1.60,.17,-.12)
    for at,m,g in [(1.64,79,.100),(1.75,83,.080)]:
        add(fx,instrument(m,.38,'key'),at,g,-.06)
    cue(1.60,'charging connector and confirmation',.55,'Dry plastic click and original soft two-note UI tone','foreground')

    # Cloth/body movement anchors. No footsteps: the character never walks here.
    for at,dur,level in [(1.00,.31,.017),(1.80,.37,.015),(3.40,.48,.018),
                         (5.15,.54,.023),(6.98,.55,.025),(7.64,.32,.029),
                         (10.00,.64,.032),(10.62,.44,.020),(11.23,.35,.024),(12.16,.45,.020)]:
        t=np.arange(round(dur*SR))/SR
        x=noise(dur,180,2500)*np.sin(np.pi*t/dur)**1.4
        x*=.68+.32*np.sin(2*np.pi*12*t)
        add(fx,fade(x,.025,.065),at,level,-.06)
        cue(at,'quilt and clothing rustle',dur,'Soft cotton, close perspective','background','loose sync')

    # Phone lands on a quilt, with a small fabric rebound rather than hard clack.
    t=np.arange(round(.26*SR))/SR
    thud=.8*np.sin(2*np.pi*(125*t-70*t*t))*np.exp(-32*t)
    thud+=noise(.26,140,1900)*.55*np.exp(-23*t)
    add(fx,fade(thud,.002,.065),7.74,.20,-.04)
    add(fx,fade(noise(.12,250,1400),.008,.05),7.86,.022,-.04)
    cue(7.74,'phone lands on quilt',.26,'Small padded low thud, cotton compression','foreground')
    t=np.arange(round(.06*SR))/SR
    add(fx,fade(noise(.06,500,2200)*np.exp(-95*t),.001,.02),8.06,.025)
    cue(8.06,'screen turns off',.06,'Quiet editorial dry tick','background')

    # Ringtone is original, not a brand or OS sound. Two short phrases.
    for base in [9.10,10.12]:
        for off,m,v in [(0,74,.16),(.19,79,.15),(.39,83,.13),(.65,81,.115)]:
            add(fx,instrument(m,.30,'key'),base+off,v,.03)
    t=np.arange(round(2.05*SR))/SR
    motor=(np.sin(2*np.pi*176*t)+.30*np.sin(2*np.pi*352*t))
    motor*=np.maximum(0,np.sin(2*np.pi*8*t))**1.3
    motor=fade(motor,.045,.055)
    add(fx,motor,9.10,.035,.02)
    cue(9.10,'incoming phone call',2.05,'Original four-note mobile ringtone and muffled 8 Hz vibration on quilt','foreground')

    # Call ends before the character touches it; a dry descending UI response.
    for at,m,v in [(11.15,71,.093),(11.31,67,.075)]:
        add(fx,instrument(m,.32,'key'),at,v)
    cue(11.15,'missed-call notification',.48,'Soft descending two-note UI motif','foreground')
    t=np.arange(round(.12*SR))/SR
    touch=noise(.12,400,2300)*np.exp(-30*t)
    add(fx,fade(touch,.008,.04),11.18,.033)
    cue(11.18,'hand touches phone',.12,'Soft skin and fabric contact')
    fx=soft_room(fx,.045)

    # Very low bedroom air; subtly opens in the morning, no distracting street FX.
    for channel in range(2):
        room=noise(DURATION,180,1050)
        room=fade(room,.45,.7)
        ambience[:,channel]=room*.0014
    cue(0,'bedroom room tone',16.2,'Low filtered indoor air, no recorded location samples','background','background')
    return {'music':music,'effects':fx,'ambience':ambience}


def run(args):
    return subprocess.run(args,check=True,capture_output=True,text=True)


def measure(path):
    r=run(['ffmpeg','-hide_banner','-nostats','-i',str(path),'-af',
           'loudnorm=I=-16:TP=-2:LRA=11:print_format=json','-f','null','-'])
    return json.loads(re.findall(r'\{[^{}]+\}',r.stderr)[-1])


def pcm24(path, data):
    # Use ffmpeg for true 24-bit PCM, with negligible triangular dither.
    proc=subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2',
                         '-i','pipe:0','-c:a','pcm_s24le','-af','aresample=dither_method=triangular',str(path)],
                        input=data.astype('<f4').tobytes(),capture_output=True)
    if proc.returncode:
        raise RuntimeError(proc.stderr.decode())


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--picture',type=Path,default=ROOT.parent/'two-room-smooth-v13/one-more-video-9x16-v13.mp4')
    args=parser.parse_args()
    audio=ROOT/'audio';audio.mkdir(exist_ok=True)
    stems=compose()
    raw=sum(stems.values())
    rawpath=audio/'premaster.wav'
    wavfile.write(rawpath,SR,raw.astype(np.float32))
    stats=measure(rawpath)
    # Linear mastering preserves stem summing and all synchronization.
    gain_db=min(-16-float(stats['input_i']), -2.25-float(stats['input_tp']))
    gain=10**(gain_db/20)
    for name,stem in stems.items():
        pcm24(audio/f'{name}.wav',stem*gain)
    master=raw*gain
    pcm24(audio/'final-mix.wav',master)
    output=ROOT/'one-more-video-9x16-v14.mp4'
    run(['ffmpeg','-hide_banner','-y','-i',str(args.picture.resolve()),'-i',str(audio/'final-mix.wav'),
         '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','256k','-ar',str(SR),
         '-ac','2','-t',str(DURATION),'-movflags','+faststart',str(output)])
    payload={'duration_seconds':DURATION,'sample_rate':SR,'samples':N,
             'picture':str(args.picture.resolve()),'score':{'bpm':120,'key':'G major','bars':8,'composition':'Original'},
             'cues':sorted(CUES,key=lambda x:x['start']),
             'mastering':{'type':'Linear gain, no limiter','gain_db':gain_db,'premaster_measurement':stats,
                          'master_measurement':measure(audio/'final-mix.wav'),'encoded_measurement':measure(output)},
             'provenance':'All musical notes, rhythms, noise textures and effects synthesized locally by this script. No sampled third-party recordings, branded tones or copied reference melody.',
             'stems':'Post-gain stems sum to master, within 24-bit dither/quantization noise.'}
    (ROOT/'audio-cues.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n')
    rawpath.unlink()
    print(json.dumps({'output':str(output),'gain_db':round(gain_db,3),
                      'master_lufs':payload['mastering']['master_measurement']['input_i'],
                      'encoded_lufs':payload['mastering']['encoded_measurement']['input_i'],
                      'encoded_true_peak':payload['mastering']['encoded_measurement']['input_tp'],
                      'cues':len(CUES)},ensure_ascii=False))


if __name__=='__main__':
    main()
