#!/usr/bin/env python3
"""Rebuild the 16-second video locally, preserving the supplied AAC audio."""
import argparse
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT=Path(__file__).resolve().parent

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=ROOT/'one-more-video-9x16-v20.mp4')
    args=parser.parse_args()
    ffmpeg=shutil.which('ffmpeg')
    if not ffmpeg:raise SystemExit('Install ffmpeg first.')
    args.output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='stickman-v20-') as tmp:
        picture=Path(tmp)/'picture.mp4'
        subprocess.run([sys.executable,'-B',str(ROOT/'animation/render.py'),
                        '--output',str(picture)],check=True)
        subprocess.run([ffmpeg,'-hide_banner','-y','-i',str(picture),
                        '-i',str(ROOT/'audio.m4a'),'-map','0:v:0','-map','1:a:0',
                        '-c','copy','-t','16','-movflags','+faststart',str(args.output)],check=True)
    print(args.output)

if __name__=='__main__':main()
