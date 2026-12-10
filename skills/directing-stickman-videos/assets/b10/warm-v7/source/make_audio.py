#!/usr/bin/env python3
"""Original local score and Foley, timed from timeline.json; no voices or samples.

Instrument timbres reuse the project's V14/V15 procedural score vocabulary.
The arrangement, dynamics and Foley are fitted to this dinner sequence.
"""
from pathlib import Path
import json
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d

ROOT=Path(__file__).resolve().parent
PLAN=json.loads((ROOT/'timeline.json').read_text())
SYNC=PLAN['sync_cues']
SR=48000
N=round(PLAN['duration_seconds']*SR)
RNG=np.random.default_rng(611122026)
CUES=[]


def fade(x,a=.005,r=.05):
    x=np.asarray(x,dtype=np.float64).copy()
    na=min(len(x),round(a*SR));nr=min(len(x),round(r*SR))
    if na:x[:na]*=np.sin(np.linspace(0,np.pi/2,na))**2
    if nr:x[-nr:]*=np.cos(np.linspace(0,np.pi/2,nr))**2
    return x


def noise(d,lo=200,hi=4500):
    return signal.sosfilt(signal.butter(2,[lo,hi],btype='bandpass',fs=SR,output='sos'),
                          RNG.normal(0,1,round(d*SR)))


def instrument(midi,d=1.,kind='key'):
    t=np.arange(round(d*SR))/SR;f=440*2**((midi-69)/12)
    if kind=='key':
        y=np.sin(2*np.pi*f*t+.42*np.exp(-12*t)*np.sin(2*np.pi*2*f*t))*np.exp(-3.2*t)
        y+=.23*np.sin(2*np.pi*2*f*t)*np.exp(-7*t)
        y+=.10*np.sin(2*np.pi*3*f*t)*np.exp(-10*t)
        y+=.05*noise(d,900,4200)*np.exp(-65*t)
        return fade(y,.003,.10)
    if kind=='wood':
        y=np.sin(2*np.pi*f*t)*np.exp(-5.3*t)
        y+=.25*np.sin(2*np.pi*2.758*f*t)*np.exp(-17*t)
        y+=.07*np.sin(2*np.pi*5.404*f*t)*np.exp(-30*t)
        return fade(y,.002,.08)
    if kind=='bass':
        y=np.sin(2*np.pi*f*t)*np.exp(-3.7*t)
        y+=.30*np.sin(2*np.pi*2*f*t)*np.exp(-5*t)
        y+=.12*np.sin(2*np.pi*3*f*t)*np.exp(-8*t)
        return fade(y,.012,.09)
    if kind=='pad':
        return fade((np.sin(2*np.pi*f*t)+.2*np.sin(2*np.pi*2*f*t))*np.exp(-.75*t),.10,.55)
    raise ValueError(kind)


def add(bus,x,at,gain=1,pan=0):
    start=round(at*SR)
    if start<0:x=x[-start:];start=0
    x=x[:max(0,min(len(x),N-start))]*gain
    a=(np.clip(pan,-.65,.65)+1)*np.pi/4
    bus[start:start+len(x),0]+=x*np.cos(a)
    bus[start:start+len(x),1]+=x*np.sin(a)


def cue(at,name,duration,role,material,sync='frame-locked'):
    CUES.append(dict(start=round(at,6),end=round(at+duration,6),name=name,
                     role=role,material=material,sync=sync,
                     source='Original local procedural synthesis'))


def room(bus,wet=.07):
    result=bus.copy()
    for delay,level in [(.039,.75),(.061,.56),(.094,.32),(.143,.18)]:
        n=round(delay*SR)
        result[n:,0]+=wet*level*bus[:-n,1]
        result[n:,1]+=wet*level*bus[:-n,0]
    return result


def ceramic(d=.23,f=1200):
    t=np.arange(round(d*SR))/SR
    y=np.sin(2*np.pi*f*t)*np.exp(-28*t)
    y+=.23*np.sin(2*np.pi*f*2.67*t)*np.exp(-60*t)
    return fade(y,.001,.09)


def compose():
    music,fx,amb=[np.zeros((N,2),dtype=np.float64) for _ in range(3)]
    beat=SYNC['music']['bar_seconds']/4
    # Pick-up begins with the action, then one bar separates each escalation.
    for at,m,g in [(0.0,74,.070),(.22,78,.045),(.50,79,.075)]:
        add(music,instrument(m,.65,'wood'),at,g,.10)
    chords=[[55,59,62,66],[50,57,62,64],[52,55,59,62],
            [48,55,59,64],[50,57,60,66]]
    for bar,chord in enumerate(chords):
        start=SYNC['music']['first_bar']+bar*4*beat
        for offset,vel in [(0,.095),(1.5,.055),(3,.070)]:
            for j,note in enumerate(chord[1:]):
                add(music,instrument(note+12,.92),start+offset*beat+j*.008,
                    vel*(1-.12*j),(j-1)*.22)
        for offset,note,vel in [(0,chord[0],.17),(2,chord[0]+7,.10)]:
            add(music,instrument(note,.65,'bass'),start+offset*beat,vel)
        for eighth in range(8):
            at=start+eighth*beat/2
            t=np.arange(round(.065*SR))/SR
            shaker=fade(noise(.065,4000,8500)*np.exp(-52*t),.003,.024)
            add(music,shaker,at,.012 if eighth%2 else .021,.25)
        for b in range(4):
            at=start+b*beat
            if b%2==0:
                t=np.arange(round(.18*SR))/SR
                phase=2*np.pi*np.cumsum(62+42*np.exp(-35*t))/SR
                add(music,fade(np.sin(phase)*np.exp(-25*t),.003,.055),at,.09)
            else:
                t=np.arange(round(.12*SR))/SR
                add(music,fade(noise(.12,650,4800)*np.exp(-32*t),.004,.05),at,.035,-.13)
        melody=[74,76,71,72,74][bar]
        for off,m,g in [(0.3,melody,.075),(1.2,melody+3,.045),(2.6,melody+5,.06)]:
            add(music,instrument(m,.72,'wood'),start+off*beat,g,.12)
    music=room(music,.10)
    times=np.arange(N)/SR
    # Arrangement stop: leave room for the cold-bowl discovery and the landing.
    stop=np.interp(times,[0,.02,7.98,8.20,8.40,16],[.82,1,1,.15,0,0])
    music*=stop[:,None]
    # A warm return after the decisive table contact, resolving on the final text.
    for at,chord,vel in [(10.60,[55,59,64],.055),(11.48,[57,62,67],.045),
                         (12.80,[55,59,62,67,71],.065)]:
        for j,m in enumerate(chord):
            add(music,instrument(m,2.9 if at==12.8 else 1.25,'key'),at+j*.010,
                vel*(1-.075*j),(j-(len(chord)-1)/2)*.15)
        add(music,instrument(43 if at==12.8 else 48,1.65,'bass'),at,.09)
    for at,m,g in [(12.84,79,.050),(13.35,74,.042),(14.05,71,.038),(14.55,67,.035)]:
        add(music,instrument(m,1.1,'wood'),at,g,.1)
    for j,m in enumerate([55,62,67]):
        add(music,instrument(m,3.15,'pad'),12.80+j*.02,.025,(j-1)*.2)
    # Music-only peak levelling preserves effects transients and foreground contrast.
    det=maximum_filter1d(np.max(np.abs(music),axis=1),size=601)
    gain=np.minimum(1,(.15/np.maximum(det,1e-8))**(1-1/3))
    b,a=signal.butter(1,45,fs=SR)
    music*=np.clip(signal.filtfilt(b,a,gain),.25,1)[:,None]
    cue(0,'original background score',16,'music','Muted keys, wood plucks, bass and brushes; arrangement follows the scene','rhythmic')

    for i,event in enumerate(SYNC['swipes']):
        at=event['start'];d=event['end']-at
        t=np.arange(round(d*SR))/SR
        # Friction peaks as the finger moves fastest; pitch/density vary per repeat.
        env=np.sin(np.pi*t/d)**2
        y=noise(d,1000,5100)*env
        y+=.09*np.sin(2*np.pi*((1550+i*75)*t-500*t*t))*env
        add(fx,fade(y,.012,.04),at,.095+i*.012,-.05)
        cue(at,'fingertip swipe',d,'Foley foreground','Close fingertip friction on glass','gesture-locked')
        # Soft editorial sweep plus a muted note reinforces the frame accent.
        d2=.22;t=np.arange(round(d2*SR))/SR
        air=noise(d2,250,2300)*np.sin(np.pi*t/d2)**1.8
        add(fx,fade(air,.03,.09),event['accent']-.07,.04+i*.005,.06)
        add(fx,instrument([79,79,81,83][i],.28,'wood'),event['accent'],.033+i*.005,.02)
        cue(event['accent'],'swipe motion-mark accent',.28,'editorial','Soft wood pluck and restrained air','rhythmic')
        if i:
            # A short accelerating clock run, never a warning alarm.
            for j,u in enumerate(np.linspace(.09,d-.025,2*i+1)):
                tt=np.arange(round(.032*SR))/SR
                tick=(noise(.032,1200,4400)*.5+np.sin(2*np.pi*(1700+j*43)*tt)*.25)*np.exp(-120*tt)
                add(fx,fade(tick,.001,.012),at+float(u),.035,.0)
            cue(at+.09,'time passage ticks',d-.09,'designed FX','Short dry clock-like ticks','rhythmic')
    # Caption entries use a related, quiet wood palette rather than random swooshes.
    for at,m,g in [(2.,74,.034),(3.8,76,.026),(5.55,78,.026),(9.8,71,.030)]:
        add(fx,instrument(m,.22,'wood'),at,g)
        cue(at,'caption entrance',.22,'editorial','Quiet muted wood punctuation','rhythmic')
    d=.45;t=np.arange(round(d*SR))/SR
    air=fade(noise(d,400,2200)*np.sin(np.pi*t/d),.08,.18)
    add(fx,air,2.80,.025,.0)
    cue(2.8,'camera push air',d,'editorial background','Soft filtered air','loose sync')
    # Downward punctuation and a restrained cooling accent at the consequence.
    for at,m,g in [(8.,74,.065),(8.15,69,.055)]:
        add(fx,instrument(m,.45,'wood'),at,g,.0)
    d=.32;t=np.arange(round(d*SR))/SR
    add(fx,fade(noise(d,800,3500)*np.sin(np.pi*t/d)**1.8,.035,.10),8.20,.045,.05)
    cue(8.,'cold meal consequence',.52,'editorial foreground','Descending original two-note wood punctuation and light air','rhythmic')
    add(fx,ceramic(.22,1150),SYNC['notice']['contact'],.035,.07)
    cue(SYNC['notice']['contact'],'fingers touch cold bowl',.22,'Foley','Small ceramic resonance')
    for at,d,g in [(9.60,.52,.026),(10.56,.50,.020),(11.38,.55,.022)]:
        t=np.arange(round(d*SR))/SR
        cloth=fade(noise(d,250,2700)*np.sin(np.pi*t/d)**1.6,.035,.09)
        add(fx,cloth,at,g,-.06)
        cue(at,'sleeve and body movement',d,'Foley background','Soft cotton and seated movement','loose sync')
    d=.14;t=np.arange(round(d*SR))/SR
    tap=(.40*noise(d,180,2500)+.65*np.sin(2*np.pi*176*t))*np.exp(-56*t)
    add(fx,fade(tap,.001,.05),SYNC['phone']['contact'],.255,.0)
    cue(SYNC['phone']['contact'],'phone lands face-down',d,'Foley foreground','Dry plastic/glass contact on wooden table')
    add(fx,ceramic(.22,1287),SYNC['bowl']['contact'],.030,.07)
    add(fx,ceramic(.26,943),SYNC['bowl']['lift'],.040,.07)
    cue(SYNC['bowl']['contact'],'two hands grip bowl',.22,'Foley','Soft ceramic contact')
    cue(SYNC['bowl']['lift'],'bowl lifts from plate',.26,'Foley','Quiet ceramic separation')
    fx=room(fx,.055)
    # Low unobtrusive indoor air, with no busy exterior traffic or unrelated events.
    for channel in range(2):
        amb[:,channel]=noise(16,100,700)*.0023
    # Subtle music ducking gives each important action a clear foreground.
    duck=np.ones(N)
    for event in SYNC['swipes']:
        duck*=1-.24*np.exp(-((times-event['accent'])/.15)**2)
    duck*=1-.60*np.exp(-((times-SYNC['phone']['contact'])/.20)**2)
    music*=duck[:,None]
    endgain=np.interp(times,[0,.025,15.35,15.98,16],[0,1,1,0,0])
    for bus in [music,fx,amb]:bus*=endgain[:,None]
    return music,fx,amb


def pcm24(path,data):
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y',
                    '-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0',
                    '-c:a','pcm_s24le',str(path)],input=data.astype('<f4').tobytes(),check=True)


def main():
    audio=ROOT/'audio';audio.mkdir(exist_ok=True)
    music,fx,amb=compose()
    stems={'music':music,'effects':fx,'ambience':amb}
    for name,data in stems.items():pcm24(audio/f'{name}.wav',data)
    pcm24(audio/'mix-unmastered.wav',music+fx+amb)
    target='loudnorm=I=-16:TP=-2.2:LRA=7'
    result=subprocess.run(['ffmpeg','-hide_banner','-i',str(audio/'mix-unmastered.wav'),
                           '-af',target+':print_format=json','-f','null','-'],capture_output=True,text=True,check=True)
    values=json.JSONDecoder().raw_decode(result.stderr[result.stderr.rfind('{'):])[0]
    filt=target+':linear=true:print_format=json:'+':'.join(f'{key}={values[src]}' for key,src in [
        ('measured_I','input_i'),('measured_TP','input_tp'),('measured_LRA','input_lra'),
        ('measured_thresh','input_thresh'),('offset','target_offset')])
    result=subprocess.run(['ffmpeg','-hide_banner','-y','-i',str(audio/'mix-unmastered.wav'),
                           '-af',filt,'-ar',str(SR),'-c:a','pcm_s24le',str(ROOT/'audio.wav')],
                          capture_output=True,text=True,check=True)
    report={'voice_over':False,'sample_rate':SR,'samples':N,'duration_seconds':16,
            'channels':2,'music_bpm':SYNC['music']['bpm'],
            'stems':'Pre-master; equal start and length, sum to mix-unmastered.wav; final master normalized separately',
            'normalization':json.JSONDecoder().raw_decode(result.stderr[result.stderr.rfind('{'):])[0],
            'sources':'Original procedural instruments reused from project V14/V15; new scene-fitted arrangement and Foley; no external samples',
            'monitoring':'Numerical QA only; acoustic playback checks unavailable'}
    (audio/'audio-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    (ROOT/'audio-cues.json').write_text(json.dumps(sorted(CUES,key=lambda x:x['start']),ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(report,ensure_ascii=False,indent=2))


if __name__=='__main__':main()
