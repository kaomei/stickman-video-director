#!/usr/bin/env python3
"""Rebuild picture, original music/Foley and the no-voice-over video locally."""
import argparse
from pathlib import Path
import subprocess
import sys

ROOT=Path(__file__).resolve().parent


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--reuse-picture',action='store_true')
    ap.add_argument('--reuse-audio',action='store_true')
    a=ap.parse_args()
    if not a.reuse_picture:
        subprocess.run([sys.executable,str(ROOT/'animation/render.py'),
                        '--output',str(ROOT/'picture.mp4')],check=True)
    if not a.reuse_audio:
        subprocess.run([sys.executable,str(ROOT/'make_audio.py')],check=True)
    if not all((ROOT/p).is_file() for p in ['picture.mp4','audio.wav']):
        raise FileNotFoundError('Requested reusable picture or audio does not exist')
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','warning','-y',
                    '-i',str(ROOT/'picture.mp4'),'-i',str(ROOT/'audio.wav'),
                    '-map','0:v:0','-map','1:a:0','-c:v','copy',
                    '-c:a','aac','-b:a','256k','-ar','48000','-t','16',
                    '-movflags','+faststart',str(ROOT/'warm-dinner-no-vo-16s.mp4')],check=True)
    print(ROOT/'warm-dinner-no-vo-16s.mp4')


if __name__=='__main__':main()
