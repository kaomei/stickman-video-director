"""Local deterministic B10 picture renderer. No external generation service."""
import argparse
import json
import subprocess
import time
from pathlib import Path
from PIL import Image, ImageDraw
from scene import frame, state, FPS, DURATION

ROOT=Path(__file__).resolve().parent


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--output',type=Path,default=ROOT.parent/'picture.mp4')
    ap.add_argument('--width',type=int,default=1080)
    ap.add_argument('--fps',type=int,default=FPS)
    ap.add_argument('--board',action='store_true')
    ap.add_argument('--frame',type=float)
    a=ap.parse_args();a.output.parent.mkdir(parents=True,exist_ok=True)
    # Evaluate every pose first; unreachable contacts abort before encoding.
    for i in range(round(FPS*DURATION)):state(i/FPS)
    if a.frame is not None:
        out=a.output.with_suffix('.png');frame(a.frame,a.width).save(out);print(out);return
    if a.board:
        ts=[0.2,1.3,2.4,3.8,4.32,4.8,5.65,6.4,7.65,8.6,9.75,10.5,11.7,13.1,14.8,17.6]
        board=Image.new('RGB',(4*270,4*502),'#34463c');d=ImageDraw.Draw(board)
        for i,t in enumerate(ts):
            x=i%4*270;y=i//4*502
            board.paste(frame(t,540).resize((270,480),Image.Resampling.LANCZOS),(x,y+22))
            d.text((x+6,y+5),f'{t:.2f}s',fill='white')
        out=a.output.with_suffix('.jpg');board.save(out,quality=93);print(out);return
    cmd=['ffmpeg','-hide_banner','-loglevel','warning','-y','-f','rawvideo','-pix_fmt','rgb24',
         '-s',f'{a.width}x{round(a.width*16/9)}','-r',str(a.fps),'-i','pipe:0','-an',
         '-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(a.output)]
    start=time.monotonic()
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
        for i in range(round(a.fps*DURATION)):
            proc.stdin.write(frame(i/a.fps,a.width).tobytes())
            if i%a.fps==0:print(f'{i/a.fps:4.0f}/{DURATION}s {time.monotonic()-start:.1f}s elapsed',flush=True)
        proc.stdin.close();proc.wait()
        if proc.returncode:raise RuntimeError(f'ffmpeg exited {proc.returncode}')
    print(a.output,flush=True)


if __name__=='__main__':main()
