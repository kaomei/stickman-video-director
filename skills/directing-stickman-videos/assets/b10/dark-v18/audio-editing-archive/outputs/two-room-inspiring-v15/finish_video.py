#!/usr/bin/env python3
"""Keep V14 sound, add only an original gentle score tail, and mux V15 picture.

Usage: python3 finish_video.py --picture ../../work/v15-picture.mp4
The V14 sibling folder supplies the original aligned PCM stems.
"""
import argparse,importlib.util,json,subprocess
from pathlib import Path
import numpy as np
from scipy.io import wavfile

ROOT=Path(__file__).resolve().parent
SR=48000
DURATION=17.0
N=round(SR*DURATION)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--picture',type=Path,required=True)
    p.add_argument('--base',type=Path,default=ROOT.parent/'two-room-audio-v14')
    args=p.parse_args()
    spec=importlib.util.spec_from_file_location('audio_base',ROOT/'audio_base_v14.py')
    base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
    base.N=N;base.DURATION=DURATION
    stems={}
    for name in ['music','effects','ambience']:
        sr,x=wavfile.read(args.base/'audio'/f'{name}.wav')
        assert sr==SR and len(x)==round(16.2*SR)
        y=np.zeros((N,2));y[:len(x)]=x.astype(np.float64)/2**31
        stems[name]=y
    # A quiet, original G6 pad under the existing final cadence. It begins after
    # all story actions and decays into the longer title, without shifting cues.
    for i,midi in enumerate([55,62,67,71,76]):
        sound=base.instrument(midi,3.16,'pad')
        base.add(stems['music'],sound,13.84+i*.012,.022,(i-2)*.12)
    t=np.arange(N)/SR
    q=np.clip((t-16.26)/.74,0,1)
    gain=1-q*q*(3-2*q)
    folder=ROOT/'audio';folder.mkdir(exist_ok=True)
    # All pre-existing samples are copied through a 24-bit integer roundtrip.
    # No global normalization or timing change is applied to the accepted mix.
    for name,x in stems.items():
        stems[name]=x*gain[:,None]
        base.pcm24(folder/f'{name}.wav',stems[name])
    base.pcm24(folder/'final-mix.wav',sum(stems.values()))
    dst=ROOT/'one-more-video-9x16-v15.mp4'
    subprocess.run(['ffmpeg','-v','warning','-y','-i',str(args.picture),'-i',str(folder/'final-mix.wav'),
                    '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','256k',
                    '-ar','48000','-ac','2','-t','17.0','-movflags','+faststart',str(dst)],check=True)
    data=json.loads((args.base/'audio-cues.json').read_text())
    data.update({'version':15,'duration_seconds':DURATION,'samples':N,
                 'v15_edit':{'title':'A better tomorrow begins with one small choice tonight.',
                    'title_start':13.9,'title_end':16.9,'title_fade_in_seconds':.32,
                    'title_fade_out_start':16.26,'picture_fades_to_black_at':17.0,
                    'audio_reused_unchanged_until':13.65,'score_tail':'Original soft G6 pad, no new action effects',
                    'final_audio_fade':[16.26,17.0]},
                 'mastering':{'type':'No new global normalization; V14 levels retained, only ending edited',
                    'master_measurement':base.measure(folder/'final-mix.wav'),
                    'encoded_measurement':base.measure(dst)}})
    for cue in data['cues']:
        if cue['name'] in ['background music','bedroom room tone']:
            cue['end']=17.0
    (ROOT/'audio-cues.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'output':str(dst),'duration':DURATION,
        'encoded_lufs':data['mastering']['encoded_measurement']['input_i'],
        'encoded_true_peak':data['mastering']['encoded_measurement']['input_tp']},ensure_ascii=False))

if __name__=='__main__':main()
