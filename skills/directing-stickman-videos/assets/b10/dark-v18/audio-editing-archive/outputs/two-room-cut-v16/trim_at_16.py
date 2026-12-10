#!/usr/bin/env python3
"""Trim at 16 seconds; retain the existing opening and remove the black tail.

Requires the sibling two-room-inspiring-v15 project, numpy, scipy and ffmpeg.
"""
import argparse,json,subprocess,sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile

ROOT=Path(__file__).resolve().parent
PREVIOUS=ROOT.parent/'two-room-inspiring-v15'
WORK=ROOT.parents[1]/'work/v16-build'

def run(args):
    subprocess.run([str(x) for x in args],check=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reuse-ending',type=Path)
    args=parser.parse_args()
    WORK.mkdir(parents=True,exist_ok=True)
    ending=args.reuse_ending.resolve() if args.reuse_ending else WORK/'ending.mp4'
    if not args.reuse_ending:
        run([sys.executable,'-B',PREVIOUS/'animation/render.py','--start','12.5',
             '--end','16.0','--output',ending])
    source=PREVIOUS/'one-more-video-9x16-v15.mp4'
    run(['ffmpeg','-v','warning','-y','-i',source,'-map','0:v:0','-c:v','copy',
         '-f','segment','-segment_times','12.5','-reset_timestamps','1',WORK/'part-%02d.mp4'])
    run(['ffmpeg','-v','warning','-y','-i',WORK/'part-00.mp4','-map','0:v:0',
         '-c:v','copy','-movflags','+faststart',WORK/'head.mp4'])
    concat=WORK/'concat.txt'
    concat.write_text(f"file '{(WORK/'head.mp4').as_posix()}'\nduration 12.5\nfile '{ending.as_posix()}'\nduration 3.5\n")
    run(['ffmpeg','-v','warning','-y','-f','concat','-safe','0','-i',concat,
         '-map','0:v:0','-c:v','copy',WORK/'picture.mp4'])
    sr,pcm=wavfile.read(PREVIOUS/'audio/final-mix.wav')
    assert sr==48000
    audio=pcm[:16*sr].astype(np.float64)/2**31
    # A 20 ms audio-only edge ramp avoids a click; picture stays fully visible.
    r=round(.020*sr)
    audio[-r:]*=np.cos(np.linspace(0,np.pi/2,r))[:,None]**2
    subprocess.run(['ffmpeg','-v','warning','-y','-f','f32le','-ar','48000','-ac','2',
        '-i','pipe:0','-c:a','pcm_s24le',str(WORK/'mix.wav')],
        input=audio.astype('<f4').tobytes(),check=True)
    video=ROOT/'one-more-video-9x16-v16.mp4'
    run(['ffmpeg','-v','warning','-y','-i',WORK/'picture.mp4','-i',WORK/'mix.wav',
         '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','256k',
         '-ar','48000','-ac','2','-t','16.0','-movflags','+faststart',video])
    print(json.dumps({'output':str(video),'duration':16,'black_tail':False}))

if __name__=='__main__':main()
