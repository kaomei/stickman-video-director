"""Established two-room house layout, shared by all five story beats."""

import functools

import numpy as np

from PIL import Image

from drawing import clamp,color,rgb

from exterior import ROOM_TOP,ROOM_BOTTOM,FLOOR_Y,HOUSE_LEFT,HOUSE_RIGHT,trim

DIVIDER_X=474

DOOR_TOP=290

@functools.lru_cache(maxsize=4)
def wall(width,height,day):
    y=np.arange(height)[:,None,None]/height
    a=np.array(rgb('#121b28' if not day else '#253140'))
    b=np.array(rgb('#0a111b' if not day else '#152030'))
    return Image.fromarray(np.broadcast_to(a+(b-a)*y,(height,width,3)).astype(np.uint8).copy())

def window(p,day,x,y,w,h):
    p.rect((x,y,x+w,y+h),color('#080e1b','#9eb9cb',day),'#080c13',1.4)
    if day<.7:
        for dx,dy,r in ((.18,.16,.7),(.42,.39,.6),(.78,.22,.8),(.87,.57,.6)):
            xx=x+dx*w;yy=y+dy*h
            p.ellipse((xx-r,yy-r,xx+r,yy+r),'#bac6df',a=.62*(1-day))
    p.poly([(x,y+h-8),(x+w*.25,y+h-21),(x+w*.52,y+h-14),
            (x+w*.79,y+h-24),(x+w,y+h-16),(x+w,y+h),(x,y+h)],
           color('#0c1420','#7e997d',day))
    for j,(bw,bh) in enumerate(((.14,.32),(.16,.44),(.18,.35),(.14,.4),(.12,.29))):
        xx=x+w*(.03+j*.2)
        p.rect((xx,y+h-bh*h,xx+bw*w,y+h-6),color('#0a1422','#81939e',day))
        for iy in range(2):
            for ix in range(2):
                lx=xx+3+ix*5;ly=y+h-bh*h+5+iy*9
                if (j+iy+ix)%3:
                    p.rect((lx,ly,lx+2,ly+3),'#d2b47d',a=.56*(1-day))
    f=color('#737c80','#bbc6c3',day)
    p.rect((x-2,y-2,x+w+2,y+1),f)
    p.rect((x-3,y+h-1,x+w+3,y+h+4),f)
    p.line([(x+w/2,y+1),(x+w/2,y+h-1)],f,2.1)
    p.line([(x,y+h*.51),(x+w,y+h*.51)],f,2.1)
    p.line([(x+4,y+5),(x+w*.28,y+5)],'#edf3e8',1,a=.15+.10*day)
    p.poly([(x+w*.66,y+3),(x+w*.77,y+3),(x+w*.31,y+h-4),(x+w*.23,y+h-4)],
           '#e5ede6',a=.025+.04*day)
    curtain=color('#202a38','#394854',day)
    for cx in (x-18,x+w-1):
        p.poly([(cx,y-10),(cx+20,y-10),(cx+20,482),(cx+14,479),
                (cx+10,483),(cx+5,480),(cx,482)],curtain,'#0b1019',.8)
        for dx in (3,7,12,16):
            p.line([(cx+dx,y-8),(cx+dx,478)],color(curtain,'#0b1018',.3),.8)
    p.line([(x-21,y-12),(x+w+23,y-12)],color('#555d62','#929891',day),2)
    for xx in (x-21,x+w+23):
        p.ellipse((xx-2.6,y-14.6,xx+2.6,y-9.4),color('#69736e','#a0a38f',day))

def floor(p,day):
    p.rect((HOUSE_LEFT,FLOOR_Y,HOUSE_RIGHT,ROOM_BOTTOM),'#211a16')
    for yy in range(FLOOR_Y,ROOM_BOTTOM,2):
        p.rect((HOUSE_LEFT,yy,HOUSE_RIGHT,yy+2),color('#2c241e','#111115',clamp((yy-FLOOR_Y)/44)))
    for yy in (501,516):
        p.line([(HOUSE_LEFT,yy),(HOUSE_RIGHT,yy)],'#121114',.8)
    for xx,yy in ((173,501),(349,516),(474,501),(630,516),(825,501)):
        p.line([(xx,yy),(xx-4,yy+13)],'#16151a',.8)
    p.line([(HOUSE_LEFT,FLOOR_Y),(HOUSE_RIGHT,FLOOR_Y)],'#070b11',1.2)
    if day:
        p.poly([(690,494),(832,494),(809,521),(648,521)],'#d8cfa0',a=.10*day)

def shelf(p,x,y,day):
    p.rect((x,y,x+85,y+5),'#514b43','#11151d',.8)
    for dx,bh,c in ((6,21,'#617492'),(20,28,'#8d6659'),(35,24,'#66896c'),(49,29,'#c4ba7c')):
        p.rect((x+dx,y-bh,x+dx+9,y),color('#303644',c,.60+.40*day),'#141923',.7)
    p.rect((x+69,y-4,x+80,y),'#9b9e97','#141923',.6,1)

def pendant(p,x,day):
    p.line([(x,232),(x,261)],color('#333b48','#616a70',day),1)
    p.poly([(x-7,261),(x+7,261),(x+15,277),(x-15,277)],'#2c3440','#0c121b',.8)
    p.line([(x-12,277),(x+12,277)],color('#525b66','#9a9b89',day),1)

def room_backdrop(p,day,t=0):
    # The two rooms share a level floor and a real, open passage below the header.
    p.rect((DIVIDER_X,232,HOUSE_RIGHT,FLOOR_Y),color('#141b27','#28313c',day))
    p.line([(DIVIDER_X,DOOR_TOP+1),(DIVIDER_X,FLOOR_Y)],'#0b1017',.7,a=.12)
    floor(p,day)
    from scenery import light_and_wall
    light_and_wall(p,t,day)
    window(p,day,81,294,104,144)
    window(p,day,696,291,136,98)
    shelf(p,242,294,day)
    p.rect((376,317,430,367),'#a6afa5','#090d14',1.1)
    p.rect((380,321,426,363),'#20382e','#b9c5b2',.6)
    p.poly([(384,358),(403,327),(422,358)],color('#397a52','#5eb97c',day))
    pendant(p,426,day)
    pendant(p,595,day)
    # Living-room rug, sofa and lamp remain present for the entire shot.
    p.path([('M',553,486),('L',850,486),('L',869,510),('L',539,510),('Z',)],
           fill=color('#252a30','#41484a',day),stroke='#151a22',width=.8)
    p.line([(553,506),(854,506)],color('#343b40','#626763',day),1)
    for xx in (690,837):
        p.poly([(xx,452),(xx+9,452),(xx+8,493),(xx+2,493)],'#4b3f35','#0b1017',.9)
    p.path([('M',683,438),('L',683,405),('Q',682,391,696,391),
            ('L',840,391),('Q',854,390,855,404),('L',855,439),('Z',)],
           fill=color('#303747','#526278',day),stroke='#0a101b',width=1.4)
    p.path([('M',692,410),('Q',690,401,699,400),('L',760,400),('Q',767,401,767,410),
            ('L',766,437),('L',693,437),('Z',)],
           fill=color('#3b4354','#69788b',day),stroke='#1b2330',width=.8)
    p.path([('M',771,409),('Q',771,401,779,400),('L',836,400),('Q',845,401,845,411),
            ('L',844,437),('L',772,437),('Z',)],
           fill=color('#343f50','#61738a',day),stroke='#1b2330',width=.8)
    p.rect((685,437,855,457),color('#2b3443','#4d5b70',day),'#0b111b',1.1,5)
    for xx in (676,847):
        p.path([('M',xx,422),('Q',xx,417,xx+6,417),('L',xx+8,417),
                ('Q',xx+15,418,xx+15,425),('L',xx+14,457),('L',xx,457),('Z',)],
               fill=color('#40485a','#667184',day),stroke='#101725',width=1.1)
    p.poly([(812,410),(833,406),(842,430),(820,434)],color('#6a5544','#9a8065',day),'#202531',.8)
    p.line([(818,413),(833,429)],color('#8a725c','#ba9d7d',day),.7)
    p.line([(875,353),(875,485)],'#59594f',2.5)
    p.ellipse((860,485,890,492),'#3e4141','#0a111a',1)
    p.poly([(863,330),(886,330),(895,354),(855,354)],color('#616765','#a6ada0',day),'#0d151e',1)
    p.line([(858,354),(892,354)],'#303b43',1.3)

def foreground(p,day):
    # Table is placed in front of the sofa, clear of the walking corridor.
    for xx in (714,800):
        p.poly([(xx,456),(xx+5,456),(xx+7,493),(xx+2,493)],'#4e4237','#11151c',.8)
    p.rect((706,451,812,458),color('#5d5143','#8b775e',day),'#0c1118',1.1,2)
    p.rect((771,435,784,451),color('#8c9691','#c0c5b6',day),'#111721',.9,2)
    p.path([('M',784,439),('C',794,436,794,449,784,447)],
           stroke=color('#8c9691','#c0c5b6',day),width=2)
    p.ellipse((771,434,784,438),'#adb5ac','#111721',.7)
    p.ellipse((773,435,782,437),'#4d4033')
    # Upper cutaway wall and the connecting doorway never obstruct the actor.
    p.rect((468,232,480,284),color('#252c35','#465059',day),'#0b1119',1)
    p.rect((460,282,488,DOOR_TOP),color('#3e4247','#64675f',day),'#0d131b',1)
    trim(p,day)
