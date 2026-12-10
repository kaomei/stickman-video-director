"""Native textured close-bedroom 16:9 composition. Original V18 acting and sound timing."""
import functools
import math
import numpy as np
from PIL import Image
from drawing import Painter, WHITE, GREEN, GOLD, caption, font, ease, text_sprite, color
from room import furniture
from story import story_pose, draw_story_character, day_amount, clock_value, battery_level, CLOCK_KEYS, CALL_START, CALL_END
from pacing import scene_time

RED = '#ef7974'
ACTOR_SCALE = 1.35
ACTOR_OFFSET = (230., -510.)

def actor_xy(pt):
    return tuple(pt[i]*ACTOR_SCALE+ACTOR_OFFSET[i] for i in (0,1))

def camera(t):
    return 1+.045*ease((t-3.)/1.0)*(1-ease((t-12.6)/1.0))

def project(pt,t):
    z=camera(t)
    return ((pt[0]-500)*z+500,(pt[1]-342)*z+342)

@functools.lru_cache(maxsize=4)
def room_base(w,h,morning):
    # Stable woven-paper texture: fixed in room space, never animated noise.
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
    x=xx/w*960;y=yy/h*540
    q=np.clip(y/500,0,1)[...,None]
    top=np.array((18,29,44) if not morning else (37,51,62))
    bottom=np.array((30,46,59) if not morning else (67,81,86))
    arr=top*(1-q)+bottom*q
    wash=np.exp(-((x-225)/420)**2-((y-315)/250)**2)
    arr+=wash[...,None]*np.array((5,8,10) if not morning else (9,13,13))
    vignette=np.clip(((x-470)/650)**2+((y-330)/650)**2,0,1)
    arr-=vignette[...,None]*np.array((3,4,5))
    # A pair of very fine irregular threads gives the flat drawing a paper finish.
    weave=.40*np.sin(x*2.8)+.32*np.sin(y*3.6)+.25*np.sin(x*.67+y*1.2)
    rng=np.random.default_rng(910)
    arr+=(weave+rng.normal(0,.42,(h,w)))[...,None]
    return Image.fromarray(np.uint8(np.clip(arr,0,255)))

def bedroom(p,t,day):
    # Quiet upper band for captions; the illustrated wall begins below the HUD.
    p.rect((0,136,960,142),color('#142332','#303f48',day))
    p.line([(0,135),(960,135)],color('#415465','#71838b',day),.8,a=.36)
    p.line([(0,143),(960,143)],'#0c1824',1.4,a=.45)
    # Desaturated wallpaper: fabric bands and small botanical stencils, not props.
    for x in range(12,960,34):
        p.rect((x,145,x+10,385),'#75858c',a=.025)
        p.line([(x+11,145),(x+11,385)],'#a1afb0',.5,a=.045)
    for row,y in enumerate(range(173,370,49)):
        for x in range(22+(row%2)*24,960,57):
            p.path([('M',x,y+7),('Q',x-5,y+1,x,y-7),('Q',x+5,y+1,x,y+7)],
                   stroke=color('#81929a','#a5b4b7',day),width=.6,a=.12)
            p.path([('M',x,y),('Q',x-8,y-1,x-6,y-6),('M',x,y+1),('Q',x+8,y,x+6,y-5)],
                   stroke='#87999f',width=.55,a=.09)
    # Lower wall has inset painted panels and a thin worn timber rail.
    p.rect((0,383,960,497),color('#192b36','#344b53',day))
    p.rect((0,380,960,385),color('#36414a','#67746f',day),'#111f2a',.7)
    p.line([(0,381),(960,381)],'#9b9b87',.6,a=.20)
    for x in range(-14,960,116):
        p.rect((x+10,397,x+104,480),color('#1b2d38','#38515a',day),
               color('#31434c','#516971',day),.7)
        p.line([(x+12,479),(x+103,479),(x+103,399)],'#0f202b',.7,a=.48)
    p.rect((0,491,960,500),color('#26343c','#566466',day),'#101c27',.8)
    p.line([(0,492),(960,492)],'#71807f',.6,a=.20)
    # Timber boards in the narrow visible foreground, with irregular fine grain.
    p.rect((0,500,960,540),color('#292b2d','#57574e',day))
    for y in (514,535):
        p.line([(0,y),(960,y)],'#121e26',.9,a=.7)
        p.line([(0,y+1),(960,y+1)],'#8b8070',.6,a=.10)
    for x in (83,264,465,670,864):
        p.line([(x,500),(x-16,514)],'#111b24',.7,a=.55)
        p.line([(x+74,515),(x+52,535)],'#111b24',.7,a=.55)
    for i in range(35):
        x=(i*137)%960;y=503+(i*11)%36
        p.path([('M',x,y),('Q',x+16,y-1.5,x+34,y),('Q',x+48,y+1.4,x+62,y+.3)],
               stroke='#8e8371',width=.5,a=.065)
    # Soft light reaches the wall from the one window; the right side stays quiet.
    p.glow(247,329,220,'#65879c',.10*(1-day)+.15*day)
    p.glow(140,439,114,'#9ab8c6',.04+.07*day)
    # Recessed window with wood trim and a softly weathered sill.
    p.rect((79,161,277,409),color('#26323e','#52616a',day),'#0c1724',2)
    p.rect((85,167,271,402),color('#3c4a53','#78878a',day),'#111e2a',.8)
    p.rect((92,174,264,397),color('#0d1b2f','#8a9fac',day),'#111c29',1)
    for x,y,r in [(116,192,.7),(201,205,.6),(243,181,.7),(161,224,.55),(222,267,.6)]:
        p.ellipse((x-r,y-r,x+r,y+r),'#bac6cd',a=.45*(1-day))
    p.glow(220,219,32,'#adc3d5',.10*(1-day))
    p.ellipse((209,208,229,228),'#afbfce',a=.6*(1-day))
    p.ellipse((217,205,232,220),'#0d1b2f',a=.95*(1-day))
    for x,y,bw in [(92,348,35),(130,325,37),(170,340,42),(214,317,49)]:
        p.rect((x,y,x+bw,397),color('#182b40','#627b89',day))
        for yy in range(y+12,387,22):
            p.rect((x+10,yy,x+14,yy+6),'#a69b77',a=.35*(1-day))
    p.line([(177,174),(177,397)],color('#465766','#829397',day),3)
    p.line([(92,290),(264,290)],color('#465766','#829397',day),2.5)
    p.line([(93,176),(262,176)],'#aab9bc',.7,a=.18)
    p.rect((76,399,280,408),color('#48525a','#82908f',day),'#17232e',.9)
    p.line([(79,400),(277,400)],'#acb5ac',.6,a=.25)
    # Tied curtains have a visible silhouette and broad, restrained fabric folds.
    for left in (True,False):
        if left:
            shape=[('M',61,157),('L',99,157),('Q',96,220,83,286),('Q',77,311,81,339),('L',86,431),('Q',71,426,59,432),('L',61,157)]
            folds=[[(67,164),(68,237),(74,302),(67,424)],[(81,164),(79,228),(77,292),(78,427)],[(93,164),(87,234),(80,295),(84,421)]]
            band=(72,299,85,306)
        else:
            shape=[('M',260,157),('L',297,157),('L',299,432),('Q',286,427,271,431),('L',276,339),('Q',280,311,274,286),('Q',263,220,260,157)]
            folds=[[(266,164),(272,237),(279,302),(273,424)],[(279,164),(281,228),(283,292),(283,427)],[(292,164),(290,234),(286,295),(294,426)]]
            band=(273,299,287,306)
        p.path(shape,fill=color('#2c3c4e','#5a6d79',day),stroke='#142332',width=.9)
        for k,pts in enumerate(folds):
            p.path([('M',*pts[0]),('C',*pts[1],*pts[2],*pts[3])],stroke='#728697' if k%2==0 else '#132435',width=1.2,a=.20 if k%2==0 else .5)
        p.rect(band,color('#4d534f','#8d927c',day),radius=1,a=.8)
    p.line([(54,153),(304,153)],color('#53616b','#84918e',day),2.4,caps=True)
    for x in (58,300):p.ellipse((x-3,150,x+3,156),'#596875',a=.8)
    # A tiny shaded bedside lamp gives a muted warm accent, below the white actor.
    p.glow(298,323,82,'#c8a475',.09*(1-day))
    p.ellipse((283,360,311,365),color('#4c463e','#7c7566',day),'#1b252c',.7)
    p.line([(297,331),(297,361)],color('#746657','#afa08a',day),2)
    p.path([('M',286,307),('L',306,307),('L',314,332),('Q',297,336,279,332),('Z',)],
           fill=color('#777465','#a9aa97',day),stroke='#26313a',width=.9)
    p.line([(283,332),(311,332)],'#bea984',.8,a=.6)
    p.ellipse((300,494,842,531),'#060d16',a=.34)
    p.poly([(292,500),(815,500),(854,537),(270,537)],color('#263440','#536165',day),a=.75)
    p.line([(293,503),(816,503)],'#71808a',.7,a=.24)
    p.line([(272,534),(850,534)],'#7e8b8e',.7,a=.15)

def badge(p,x,y,label,c,width):
    p.rect((x-width/2,y-14,x+width/2,y+14),'#101a28',c,.5,5)
    p.d.text(p.p((x,y)),label,font=font(round(16*p.scale)),fill=c,anchor='mm')

def typography(p,t,s):
    events=[(0,1.55,[('Last ',WHITE),('one.',GOLD)]),
      (1.62,3.50,[('Just ',WHITE),('charging.',GREEN)]),
      (3.65,5.28,[('One more.',WHITE)]),(5.40,7.51,[('Still ',WHITE),('scrolling.',GOLD)]),
      (7.88,8.96,[('Zzz...',WHITE)]),(9.10,11.12,[('7:30 AM. ',WHITE),('The call.',GOLD)]),
      (11.30,13.60,[('Missed call.',RED)])]
    for start,end,spans in events:caption(p,480,49,spans,30,t,start,end,pop=.035)
    badge(p,422,102,clock_value(t),WHITE,104)
    for i,(start,value) in enumerate(CLOCK_KEYS):
        if i and start<=t<start+.18:
            p.rect((374,90,470,115),'#101a28')
            q=ease((t-start)/.18)
            for label,a in [(CLOCK_KEYS[i-1][1],1-q),(value,q)]:
                p.d.text(p.p((422,102)),label,font=font(round(16*p.scale)),fill=p.alpha(WHITE,a),anchor='mm')
    n=battery_level(t);c=RED if n<10 else GREEN if n>=90 else GOLD
    badge(p,541,102,f'{n}%',c,86)
    if 1.62<t<2.25:
        x,y=project(actor_xy((235,644)),t);caption(p,x+40,y-25,[('click',GREEN)],12,t,1.62,2.25)
    if CALL_START<t<CALL_END:
        x,y=project(actor_xy(s['phone']),t);caption(p,x+44,y-24,[('BZZZ',GOLD)],13,t,9.15,10.85)

def frame(t,width=1920,antialias=1):
    w=width*antialias;h=round(w*9/16);st=scene_time(t);day=day_amount(st)
    im=Image.blend(room_base(w,h,False),room_base(w,h,True),day);p=Painter(im)
    bedroom(p,st,day)
    ap=Painter(im,ACTOR_SCALE,ACTOR_OFFSET);furniture(ap,day)
    s=story_pose(st)
    ap.glow(*s['phone'],75,'#88baf2',.12*(1-day)*s['phone_on'])
    draw_story_character(ap,st,day,s)
    z=camera(t);cx,cy=500*p.scale,342*p.scale
    im=im.transform(im.size,Image.Transform.AFFINE,(1/z,0,cx*(1-1/z),0,1/z,cy*(1-1/z)),Image.Resampling.BICUBIC)
    ui=im.copy();typography(Painter(ui),t,s)
    im=Image.blend(im,ui,1-ease((t-13.65)/.25))
    if t>=13.90:
        p=Painter(im);a=ease((t-13.90)/.32)
        lines=[(('A better tomorrow begins with ',WHITE),('one small',GOLD)),(('choice tonight.',GOLD),)]
        for y,spans in zip((55,91),lines):
            src=text_sprite(tuple(spans),round(25*p.scale),True).copy()
            src.putalpha(src.getchannel('A').point(lambda v:round(v*a)))
            x,yy=p.p((480,y+5*(1-a)));im.paste(src,(round(x-src.width/2),round(yy-src.height/2)),src)
    if antialias>1:im=im.resize((width,round(width*9/16)),Image.Resampling.LANCZOS)
    return im
