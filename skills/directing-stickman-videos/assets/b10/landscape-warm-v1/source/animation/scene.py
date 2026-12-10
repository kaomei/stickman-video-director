"""No-VO story: music, Foley, gestures and local marks share one cue timeline."""
from functools import lru_cache
from pathlib import Path
import json, math
import numpy as np
from PIL import Image
import setpiece as art
from drawing import ease, clamp, mix, font, text_sprite
from poses import point, ik, fast

PLAN=json.loads((Path(__file__).resolve().parent.parent/'timeline.json').read_text())
FPS=PLAN['fps']
DURATION=PLAN['duration_seconds']
SWIPES=PLAN['swipe_events']
CAPTIONS=PLAN['caption_events']
SYNC=PLAN['sync_cues']
WHITE='#f7f7f4'
COLORS={'gold':'#f2c35e','red':'#ef8267','green':'#91d5b4'}


def hit(t,at,duration=.44):
    age=t-at
    if age<-.08 or age>duration:return 0.
    return ease((age+.08)/.08)*(1-ease(max(age,0)/duration))


def progress(t,event):
    return fast((t-event['start'])/(event['end']-event['start']))


def dinner_state(t):
    minutes=0.;temperature=72.;cards=0.
    old_minutes=0.;old_temp=72.
    for i,event in enumerate(SWIPES):
        q=progress(t,event)
        minutes+=(event['target_minutes']-old_minutes)*q
        temperature+=(event['temperature_c']-old_temp)*q
        cards+=(1 if i<2 else i)*q
        old_minutes=event['target_minutes'];old_temp=event['temperature_c']
    return dict(minutes=minutes,temperature=temperature,cards=cards,
                heat=clamp((temperature-28)/44))


def choice_time(t):
    # The retained contact sequence now takes 2.68s rather than all five seconds.
    knots=[(9.60,.82),(10.24,1.65),(10.50,1.96),(11.18,2.70),
           (11.38,2.88),(12.28,3.85),(16.,4.80)]
    for (a,x),(b,y) in zip(knots,knots[1:]):
        if t<=b:return mix(x,y,clamp((t-a)/(b-a)))
    return 4.8


def pose(t):
    if t>=9.60:
        s=art.pose(choice_time(t))
    else:
        s=art.pose(0)
        # A touch and a short reaction break the three swipes, before phone release.
        notice=ease((t-8.60)/.30)*(1-ease((t-9.20)/.40))
        glance=ease((t-2.10)/.20)*(1-ease((t-2.48)/.40))
        breathing=mix(.20*math.sin(t*2.5),.20*math.sin(.82*2.5),ease((t-9.20)/.40))
        nod=sum(math.sin(math.pi*progress(t,e))*.90 for e in SWIPES)
        scroll_lean=9*clamp(dinner_state(t)['cards']/7)*(1-ease((t-8.65)/.95))
        angle=-86+breathing+scroll_lean+14*notice+4*glance+2.3*nod
        shoulder=(190+102*math.cos(math.radians(angle)),708+102*math.sin(math.radians(angle)))
        hd=(shoulder[0]+44*math.cos(math.radians(angle-8)),
            shoulder[1]+44*math.sin(math.radians(angle-8)))
        s.update(shoulder=shoulder,farshoulder=(shoulder[0]-3,shoulder[1]+2),
                 head=hd,neck=point(hd,shoulder,.73),
                 phone=(270+31*notice,573+2.0*nod+8*notice),phone_angle=7.-4*nod)
        s['hand']=art.phone_transform(s,-5.5,16)
        # One free hand scrolls, then returns to the table and touches the bowl.
        first=ease((t-.12)/.30)*(1-ease((t-1.03)/.42))
        repeated=ease((t-3.74)/.30)*(1-ease((t-8.28)/.35))
        engaged=max(first,repeated)
        current=next((e for e in SWIPES if e['start']<=t<=e['end']),None)
        # Between gestures the fingertip lifts and returns along a continuous arc.
        finger_local=(-.5,9.)
        for event in SWIPES:
            if event['start']<=t<=event['end']+.34:
                if t<=event['end']:
                    finger_local=(-.5,9-20*progress(t,event))
                else:
                    restore=ease((t-event['end'])/.34)
                    finger_local=(-.5+4*math.sin(math.pi*restore),mix(-11,9,restore))
        finger=art.phone_transform(s,*finger_local)
        s['farhand']=point((279,620),finger,engaged)
        s['farhand']=point(s['farhand'],(280,630),glance*.65)
        touch=ease((t-8.63)/.24)*(1-ease((t-9.12)/.42))
        s['farhand']=point(s['farhand'],(280,630),touch)
        s['touching_screen']=bool(current and engaged>.95)
        s['finger_point']=finger
        s['elbow']=ik(s['shoulder'],s['hand'],52,58,1)
        s['farelbow']=ik(s['farshoulder'],s['farhand'],52,58,1)
    s.update(t=t,**dinner_state(t))
    s.setdefault('touching_screen',False)
    return s


@lru_cache(maxsize=3)
def story_background(width):
    return art.background(width)


@lru_cache(maxsize=3)
def top_shade(width):
    # Approved lighter warm gradient keeps wallpaper and pendant visible.
    height=round(220*width/540)
    a=np.empty((height,width,4),dtype=np.uint8);a[:,:,:3]=(45,39,29)
    a[:,:,3]=(90*(1-np.linspace(0,1,height,dtype=np.float32))**1.15)[:,None]
    return Image.fromarray(a)


def wall_clock(p,s):
    # Keep the physical wall clock and the readable clock display consistent.
    fill=p.im.getpixel(tuple(round(v) for v in p.p((100,442))))
    p.ellipse((78,434,121,477),fill)
    for a in range(0,360,30):
        r=math.radians(a);x=99.5+18*math.sin(r);y=455.5-18*math.cos(r)
        p.ellipse((x-.65,y-.65,x+.65,y+.65),'#74674f')
    for angle,length,width in [(s['minutes']*6,17,1.05),((19+s['minutes']/60)*30,11,1.7)]:
        r=math.radians(angle)
        p.line([(99.5,455.5),(99.5+length*math.sin(r),455.5-length*math.cos(r))],
               '#3b372e',width,caps=True)


def screen(p,s):
    if s['flip']>=.49:return
    def poly(box,c):
        x,y,xx,yy=box
        p.poly([art.phone_transform(s,*pt) for pt in [(x,y),(xx,y),(xx,yy),(x,yy)]],c)
    poly((-7,-16,7,14),'#213544')
    scroll=s['cards']*15
    colors=['#b8d2d7','#b68d73','#8eb1aa','#c8b989']
    base=math.floor(scroll/15)
    for index in range(base-1,base+4):
        y=-14+index*15-scroll
        low,high=max(-14,y),min(13,y+13)
        if high<=low:continue
        poly((-6,low,6,high),colors[index%4])
        for dy,w in [(8,9),(10,6)]:
            yy=y+dy
            if -14<=yy and yy+1<=13:poly((-4.5,yy,-4.5+w,yy+1),'#e9eee8')
    if s['touching_screen']:
        x,y=s['finger_point']
        p.ellipse((x-2.2,y-2.2,x+2.2,y+2.2),WHITE)


def camera(im,t):
    zoom=1+.38*ease((t-2.8)/.65)*(1-ease((t-9.7)/.65))+.04*ease((t-10.35)/.5)
    # Continuous crop on the whole set; character and held objects transform together.
    width=im.width;scale=width/540;cx=270*scale;cy=610*scale
    return im.transform(im.size,Image.Transform.AFFINE,
        (1/zoom,0,cx*(1-1/zoom),0,1/zoom,cy*(1-1/zoom)),Image.Resampling.BICUBIC)


def action_marks(p,s):
    """Restrained hand-drawn movement cues; no whole-frame flash or shake."""
    t=s['t']
    for index,event in enumerate(SYNC['swipes']):
        alpha=hit(t,event['accent'],.35)
        if not alpha:continue
        c='#e9e6cf' if index==0 else '#edc97b'
        drift=5*ease((t-event['accent']+.08)/.43)
        for dx,dy in [(16,0),(22,5)]:
            points=[art.phone_transform(s,dx,-4-drift+dy),
                    art.phone_transform(s,dx+3,-11-drift+dy),
                    art.phone_transform(s,dx+2,-17-drift+dy)]
            p.path([('M',*points[0]),('Q',*points[1],*points[2])],stroke=c,width=1.15,a=.65*alpha)
        if index:
            r=32+8*ease((t-event['accent']+.08)/.43)
            box=(*p.p((99.5-r,455.5-r)),*p.p((99.5+r,455.5+r)))
            p.d.arc(box,start=205,end=338,fill=p.alpha(c,.50*alpha),width=max(1,round(p.scale*1.1)))
    alpha=hit(t,SYNC['notice']['contact'],.50)
    if alpha:
        x,y=s['bowl']
        for sign in [-1,1]:
            p.path([('M',x+sign*38,y+3),('Q',x+sign*46,y+8,x+sign*42,y+18)],
                   stroke='#8cb9d1',width=1.4,a=.65*alpha)
    alpha=hit(t,SYNC['phone']['contact'],.25)
    if alpha:
        x,y=s['phone'];spread=3*ease((t-SYNC['phone']['contact']+.08)/.33)
        for sign in [-1,1]:
            p.line([(x+sign*(28+spread),y-1),(x+sign*(33+spread),y-4)],
                   '#e6d8b5',1.25,a=.75*alpha,caps=True)


def caption_sprite(event,scale):
    lines=[]
    for lead,emphasis in event['lines']:
        spans=tuple((txt,c) for txt,c in [(lead,WHITE),(emphasis,COLORS[event['color']])] if txt)
        size=round(42*scale)
        # Fit the whole semantic phrase, preserving its internal word groups.
        while sum(font(size).getlength(txt) for txt,c in spans)>456*scale:size-=1
        lines.append(text_sprite(spans,size,True))
    return lines


@lru_cache(maxsize=24)
def caption_assets(index,width):
    return caption_sprite(CAPTIONS[index],width/540)


def captions(p,t):
    for i,event in enumerate(CAPTIONS):
        if not event['start']<=t<event['end']:continue
        age=t-event['start']
        entrance=1. if i==0 else ease(age/.055)
        exit_start=15.5 if i==len(CAPTIONS)-1 else event['end']-.065
        alpha=entrance*(1-ease((t-exit_start)/(event['end']-exit_start)))
        z=mix(.965,1.022,ease(age/.08)) if age<.08 else mix(1.022,1,ease((age-.08)/.11))
        accents=[e['accent'] for e in SYNC['swipes']]+[SYNC['phone']['contact']]
        z+=.022*max(hit(t,at,.32) for at in accents)
        sprites=caption_assets(i,p.im.width)
        for j,sprite in enumerate(sprites):
            src=sprite.copy()
            if abs(z-1)>.001:
                src=src.resize((round(src.width*z),round(src.height*z)),Image.Resampling.LANCZOS)
            src.putalpha(src.getchannel('A').point(lambda a:round(a*alpha)))
            y=(129 if len(sprites)==1 else 115+49*j)+mix(2,0,entrance)
            x,y=p.p((270,y));p.im.paste(src,(round(x-src.width/2),round(y-src.height/2)),src)


def information(p,s):
    t=s['t'];alpha=1-ease((t-12.6)/.20)
    if alpha<=0:return
    p.rect((149,206,391,247),'#111d26','#59636a',.7,7,a=.92*alpha)
    for index,event in enumerate(SYNC['swipes'][1:]):
        pulse=hit(t,event['accent'],.42)
        if pulse:
            c='#8cb9d1' if index==2 else '#edc97b'
            p.d.rounded_rectangle((*p.p((149,206)),*p.p((391,247))),radius=7*p.scale,
                                  outline=p.alpha(c,.75*pulse*alpha),width=max(1,round(1.1*p.scale)))
    p.line([(269,213),(269,239)],'#53616a',.7,a=.65*alpha)
    minutes=math.floor(s['minutes']+1e-5)
    time=f'19:{minutes:02d}'
    temperature=round(s['temperature'])
    color='#f2c35e' if temperature>=52 else '#e89c6e' if temperature>=32 else '#8cb9d1'
    for label,x,c in [(time,209,WHITE),(f'{temperature}°C',329,color)]:
        p.d.text(p.p((x,224)),label,font=font(round(23*p.scale)),anchor='mm',fill=p.alpha(c,alpha))
    p.line([(286,241),(373,241)],'#344652',2,a=alpha)
    if s['heat']>.001:p.line([(286,241),(286+87*s['heat'],241)],color,2,a=alpha)


def frame(t,width=1080,antialias=2):
    im=story_background(width*antialias).copy();p=art.StagePainter(im);s=pose(t)
    wall_clock(p,s)
    art.table(p)
    art.composite_actor(im,art.actor_layer(im.size,s))
    art.phone(p,s);screen(p,s);art.bowl(p,s)
    action_marks(p,s)
    im=camera(im,t);p=art.StagePainter(im)
    shade=top_shade(im.width);im.paste(shade,(0,0),shade)
    captions(p,t);information(p,s)
    if antialias>1:im=im.resize((width,round(width*16/9)),Image.Resampling.LANCZOS)
    return im
