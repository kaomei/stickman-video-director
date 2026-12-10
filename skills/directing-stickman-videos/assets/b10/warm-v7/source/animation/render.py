#!/usr/bin/env python3
"""Render the sixteen-second no-VO dinner picture locally; build_video.py adds audio."""
import argparse, json, shutil, subprocess, time
from pathlib import Path
from PIL import Image,ImageDraw
from scene import frame, pose, FPS,DURATION

ROOT=Path(__file__).resolve().parent


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--output',type=Path,default=ROOT.parent/'picture.mp4')
    ap.add_argument('--width',type=int,default=1080)
    ap.add_argument('--antialias',type=int,default=2,choices=(1,2))
    ap.add_argument('--frame',type=float)
    ap.add_argument('--contact',action='store_true')
    a=ap.parse_args();a.output.parent.mkdir(parents=True,exist_ok=True)
    if a.frame is not None:
        dst=a.output.with_suffix('.png');frame(a.frame,a.width,a.antialias).save(dst);print(dst);return
    if a.contact:
        ts=[.2,2.4,4.4,6.2,7.95,8.9,9.9,10.6,11.2,12.4,14.4,15.75]
        sheet=Image.new('RGB',(4*270,3*502),'#3d342a');d=ImageDraw.Draw(sheet)
        for i,t in enumerate(ts):
            x=i%4*270;y=i//4*502
            sheet.paste(frame(t,540,1).resize((270,480),Image.Resampling.LANCZOS),(x,y+22))
            d.text((x+8,y+5),f'{t:.2f}s',fill='white')
        dst=a.output.with_suffix('.jpg');sheet.save(dst,quality=94);print(dst);return
    cmd=[shutil.which('ffmpeg'),'-hide_banner','-loglevel','warning','-y',
         '-f','rawvideo','-pix_fmt','rgb24','-s',f'{a.width}x{round(a.width*16/9)}',
         '-r',str(FPS),'-i','pipe:0','-an','-c:v','libx264','-preset','medium',
         '-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(a.output)]
    start=time.time()
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
        for i in range(round(FPS*DURATION)):
            proc.stdin.write(frame(i/FPS,a.width,a.antialias).tobytes())
            if i%60==0:print(f'Frame {i}/{round(FPS*DURATION)} — {time.time()-start:.1f}s',flush=True)
        proc.stdin.close();proc.wait()
        if proc.returncode:raise SystemExit(proc.returncode)
    print(f'Finished in {time.time()-start:.1f}s: {a.output}',flush=True)


if __name__=='__main__':main()
