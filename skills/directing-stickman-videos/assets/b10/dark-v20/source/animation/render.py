#!/usr/bin/env python3
"""Render the V20 16-second portrait story with a luminous cool-white character."""
import argparse,math,shutil,subprocess,time
from pathlib import Path
from PIL import Image,ImageDraw
from drawing import WHITE,GREEN,GOLD,caption,font,clamp,ease,mix,text_sprite
from story import FPS,clock_value,battery_level,CLOCK_KEYS,CALL_START,CALL_END
from pacing import DURATION,scene_time
from portrait import StagePainter,scene,camera,project,actor_xy

ROOT=Path(__file__).resolve().parent
RED='#ef7974'

def badge(p,x,y,text,c,width=96):
    p.glow(x,y,42,c,.09)
    p.rect((x-width/2,y-17,x+width/2,y+17),'#101823',c,.8,7)
    p.d.text(p.p((x,y)),text,font=font(round(19*p.scale)),fill=p.alpha(c,1),anchor='mm')


def typography(p,t,s):
    caption(p,270,183,[('Last ',WHITE),('one.',GOLD)],33,t,0.,1.55,pop=.035)
    caption(p,270,183,[('Just ',WHITE),('charging.',GREEN)],31,t,1.62,3.50,pop=.035)
    caption(p,270,183,[('One more.',WHITE)],33,t,3.65,5.28,pop=.035)
    caption(p,270,183,[('Still ',WHITE),('scrolling.',GOLD)],31,t,5.40,7.51,pop=.035)
    caption(p,270,183,[('Zzz...',WHITE)],33,t,7.88,8.96,pop=.025)
    caption(p,270,183,[('7:30 AM. ',WHITE),('The call.',GOLD)],28,t,9.10,11.12,pop=.035)
    caption(p,270,183,[('Missed call.',RED)],33,t,11.30,13.60,pop=.035)
    badge(p,207,266,clock_value(t),WHITE,112)
    # Cross-fade clock digits locally; the frame and character never jump.
    for i,(start,value) in enumerate(CLOCK_KEYS):
        if i and start<=t<start+.18:
            p.rect((157,253,257,279),'#101823')
            q=ease((t-start)/.18)
            for label,alpha in [(CLOCK_KEYS[i-1][1],1-q),(value,q)]:
                p.d.text(p.p((207,266)),label,font=font(round(19*p.scale)),fill=p.alpha(WHITE,alpha),anchor='mm')
    amount=battery_level(t);c=RED if amount<10 else GREEN if amount>=90 else GOLD
    badge(p,340,266,f'{amount}%',c,94)
    if 1.62<t<2.25:
        a=math.radians(s['phone_angle'])
        port=(s['phone'][0]-math.sin(a)*24,s['phone'][1]+math.cos(a)*24)
        x,y=project(actor_xy(port),t)
        caption(p,x+37,y-25,[('click',GREEN)],14,t,1.62,2.25,pop=.02)
    if CALL_START<t<CALL_END:
        x,y=project(actor_xy(s['phone']),t)
        caption(p,min(455,x+48),y-25,[('BZZZ',GOLD)],15,t,9.15,10.85,pop=.02)


CLOSING_START=13.90
CLOSING_END=16.0
CLOSING_LINES=(
    (("A better tomorrow begins",WHITE),),
    (("with ",WHITE),("one small choice tonight.",GOLD)),
)


def closing_alpha(t):
    return ease((t-CLOSING_START)/.32)


def closing_title(p,t):
    alpha=closing_alpha(t)
    if alpha<=0:return
    drift=9*(1-ease((t-CLOSING_START)/.45))
    for y,spans in zip((196.5,237.5),CLOSING_LINES):
        src=text_sprite(spans,round(28*p.scale),True).copy()
        src.putalpha(src.getchannel('A').point(lambda v:round(v*alpha)))
        px,py=p.p((270,y+drift))
        p.im.paste(src,(round(px-src.width/2),round(py-src.height/2)),src)


def frame(t,width=1080,antialias=2):
    source_t=scene_time(t);im,s=scene(source_t,width,antialias)
    z,cx,cy=camera(t);scale=im.width/540;vw=540/z;vh=960/z
    crop=((cx-vw/2)*scale,(cy-vh/2)*scale,(cx+vw/2)*scale,(cy+vh/2)*scale)
    im=im.resize((width,round(width*16/9)),Image.Resampling.LANCZOS,box=crop)
    ui=im.copy();typography(StagePainter(ui),t,s)
    # Clear the clock/battery UI before the two-line closing title floats in.
    opacity=1-ease((t-13.65)/.25)
    im=Image.blend(im,ui,opacity)
    dim=.28*ease((t-13.65)/.90)
    if dim:
        undimmed=im
        im=Image.blend(im,Image.new('RGB',im.size,'#070b14'),dim)
        mask=s['_actor_mask'].resize(im.size,Image.Resampling.LANCZOS,box=crop)
        im.paste(undimmed,(0,0),mask)
    closing_title(StagePainter(im),t)
    return im


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=ROOT/'one-more-video-9x16-v20-picture.mp4')
    parser.add_argument('--width',type=int,default=1080)
    parser.add_argument('--antialias',type=int,choices=(1,2),default=2)
    parser.add_argument('--frame',type=float)
    parser.add_argument('--start',type=float,default=0.)
    parser.add_argument('--end',type=float,default=DURATION)
    parser.add_argument('--contact',action='store_true')
    args=parser.parse_args();args.output.parent.mkdir(parents=True,exist_ok=True)
    if args.width%18:parser.error('--width must be divisible by 18 for an even 9:16 raster')
    if args.frame is not None:
        dst=args.output.with_suffix('.png');frame(args.frame,args.width,args.antialias).save(dst);print(dst);return
    if args.contact:
        ts=[.25,1.8,3.9,5.7,7.5,8.5,9.5,10.8,11.3,12.3,14.4,15.9]
        sheet=Image.new('RGB',(4*270,3*502),'#1b222c');d=ImageDraw.Draw(sheet)
        for i,t in enumerate(ts):
            x=i%4*270;y=i//4*502
            sheet.paste(frame(t,540,1).resize((270,480),Image.Resampling.LANCZOS),(x,y+22))
            d.text((x+8,y+5),f'{t:.2f}s',fill='white')
        dst=args.output.with_suffix('.jpg');sheet.save(dst,quality=95);print(dst);return
    ffmpeg=shutil.which('ffmpeg')
    if not ffmpeg:raise SystemExit('ffmpeg is required')
    cmd=[ffmpeg,'-hide_banner','-loglevel','warning','-y','-f','rawvideo','-pix_fmt','rgb24',
         '-s',f'{args.width}x{round(args.width*16/9)}','-r',str(FPS),'-i','pipe:0','-an',
         '-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(args.output)]
    start=time.time();first=round(args.start*FPS);last=round(args.end*FPS);count=last-first
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
        for i in range(count):
            proc.stdin.write(frame((first+i)/FPS,args.width,args.antialias).tobytes())
            if i%120==0:print(f'frame {i}/{count}, elapsed {time.time()-start:.1f}s',flush=True)
        proc.stdin.close();proc.wait()
        if proc.returncode:raise SystemExit(proc.returncode)
    print(f'Finished {args.output}, {time.time()-start:.1f}s',flush=True)


if __name__=='__main__':main()
