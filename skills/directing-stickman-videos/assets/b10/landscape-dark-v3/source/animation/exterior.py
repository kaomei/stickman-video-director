"""Reference-style exterior: dark sky, low-contrast distance and compact roof."""
import functools
import math
import random
import numpy as np
from PIL import Image
from drawing import Painter, clamp, cloud, color, rgb

ROOM_SCALE = 1.
ROOM_X = 55.
FLOOR_Y = 493
ROOM_TOP = 228
ROOM_BOTTOM = 524
HOUSE_LEFT = ROOM_X
HOUSE_RIGHT = 960-ROOM_X
ROOF_TOP = 169
STARS = [(random.Random(i*31).uniform(8,952),random.Random(i*47).uniform(4,410),
          random.Random(i*73).uniform(.35,.8)) for i in range(120)]


@functools.lru_cache(maxsize=4)
def sky(width,height,day):
    y=np.arange(height)[:,None,None]/height
    a=np.array(rgb('#050811' if not day else '#3f6386'))
    b=np.array(rgb('#19172d' if not day else '#b9a4a1'))
    q=np.clip(y/.92,0,1)
    return Image.fromarray(np.broadcast_to(a+(b-a)*q,(height,width,3)).astype(np.uint8).copy())


def atmosphere(p,t,day):
    for i,(x,y,r) in enumerate(STARS):
        if day<1:
            p.ellipse((x-r,y-r,x+r,y+r),'#dce4ee',a=(1-day)*(.36+.08*math.sin(t*1.4+i)))
    cloud(p,167+t*1.2,63,.82,day,.66)
    cloud(p,806-t*.8,175,.88,day,.58)
    cloud(p,42+t*.6,304,.75,day,.35)
    if day:
        p.glow(790,72,92,'#ffdfad',.39*day)
        p.ellipse((776,57,804,85),'#e3c987',a=.82*day)
    # These silhouettes stay dim so the single room remains the subject.
    p.path([('M',-20,437),('C',74,421,93,427,153,441),
            ('C',251,425,336,422,445,444),('C',570,427,661,427,765,439),
            ('C',855,415,925,418,980,434),('L',980,541),('L',-20,541)],
           fill=color('#101624','#697780',day))
    distant=color('#0b121e','#6d7a7d',day)
    for x,w,h in ((8,28,48),(41,18,60),(67,30,37),(879,23,50),(909,18,66),(932,31,40)):
        p.rect((x,472-h,x+w,493),distant)
        if day:
            p.line([(x+3,475-h),(x+3,489)],'#8d9997',.7,a=.3*day)
    ground=color('#080c13','#343b38',day)
    p.rect((-20,493,980,560),ground)
    for y in range(494,560,2):
        p.rect((-20,y,980,y+2),color(ground,'#06090f',clamp((y-493)/77)))
    for x,scale in ((22,.8),(938,.9)):
        trunk=color('#0a111b','#3e4b47',day)
        p.line([(x,491),(x+2,424)],trunk,3)
        for yy,rr in ((418,20),(438,27),(457,31)):
            p.poly([(x,yy-rr),(x-rr*.58,yy+rr*.46),(x+rr*.6,yy+rr*.48)],trunk)
    # Thin ground shadows anchor the building without extra foreground decoration.
    p.ellipse((HOUSE_LEFT-38,516,HOUSE_RIGHT+38,540),'#04070c',a=.53)


def shell(p,t,day):
    left,right=HOUSE_LEFT,HOUSE_RIGHT
    p.rect((left-5,ROOM_TOP,right+5,ROOM_BOTTOM+5),color('#0b1019','#293039',day),'#060a11',1.8)
    p.rect((left-8,ROOM_BOTTOM,right+8,ROOM_BOTTOM+7),'#0b0e14','#05080d',1.2)
    roofleft,roofright=left-23,right+23
    p.poly([(roofleft,ROOM_TOP),(480,ROOF_TOP),(roofright,ROOM_TOP)],'#11121c','#070a11',2)
    for yy in (181,195,210,224):
        half=(yy-ROOF_TOP)/(ROOM_TOP-ROOF_TOP)*(roofright-480)
        p.line([(480-half,yy),(480+half,yy)],'#21212d',.8)
    # The chimney and smoke are part of the reference's exterior atmosphere.
    cx=774
    p.rect((cx,185,cx+18,225),'#191822','#0a0c13',.8)
    p.rect((cx-3,181,cx+21,188),'#090b12')
    for i in range(6):
        q=(t*.45+i*.16)%1;r=2+8*q
        x=cx+8+7*q+2*math.sin(q*6);y=181-41*q
        p.ellipse((x-r,y-r,x+r,y+r),'#a0a6b5',a=(1-q)*(1-day)*.15)
    p.rect((roofleft-2,ROOM_TOP-3,roofright+2,ROOM_TOP+4),'#252630','#090c13',.8)


def trim(p,day):
    for x in (HOUSE_LEFT-4,HOUSE_RIGHT-1):
        p.rect((x,ROOM_TOP+4,x+5,FLOOR_Y+1),color('#141923','#343a40',day),'#080b12',.7)
    p.line([(HOUSE_LEFT,FLOOR_Y),(HOUSE_RIGHT,FLOOR_Y)],'#080b10',1.1)
    p.line([(HOUSE_LEFT,ROOM_BOTTOM),(HOUSE_RIGHT,ROOM_BOTTOM)],'#06090f',1)
