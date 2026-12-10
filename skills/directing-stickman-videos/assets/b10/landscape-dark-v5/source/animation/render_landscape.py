"""Render a self-contained native 16:9 picture; preserves the 60fps source timing."""
import argparse,subprocess,time
from pathlib import Path
from PIL import Image,ImageDraw
from landscape import frame
p=argparse.ArgumentParser();p.add_argument('--output',type=Path,required=True);p.add_argument('--width',type=int,default=1920);p.add_argument('--contact',action='store_true');p.add_argument('--frame',type=float);p.add_argument('--start',type=float,default=0.);p.add_argument('--end',type=float,default=16.);a=p.parse_args();a.output.parent.mkdir(parents=True,exist_ok=True)
if a.frame is not None:
 frame(a.frame,a.width).save(a.output);raise SystemExit()
if a.contact:
 ts=[.3,1.8,4.5,6.2,8.9,10.3,11.4,12.3,15.6];sheet=Image.new('RGB',(1440,870),'#222731');d=ImageDraw.Draw(sheet)
 for i,t in enumerate(ts):
  x=i%3*480;y=i//3*290;sheet.paste(frame(t,960).resize((480,270),Image.Resampling.LANCZOS),(x,y+20));d.text((x+8,y+4),f'{t:.2f}s',fill='white')
 sheet.save(a.output,quality=94);raise SystemExit()
cmd=['ffmpeg','-hide_banner','-loglevel','warning','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{a.width}x{round(a.width*9/16)}','-r','60','-i','pipe:0','-an','-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(a.output)]
if not 0<=a.start<a.end<=16.:p.error('Require 0 <= start < end <= 16 seconds.')
first=round(a.start*60);last=round(a.end*60);count=last-first
start=time.time()
with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
 for i in range(count):
  proc.stdin.write(frame((first+i)/60,a.width).tobytes())
  if i%120==0:print(f'frame {i}/{count}; elapsed {time.time()-start:.1f}s',flush=True)
 proc.stdin.close();proc.wait()
 if proc.returncode:raise SystemExit(proc.returncode)
print(f'Finished {a.output}; elapsed {time.time()-start:.1f}s',flush=True)
