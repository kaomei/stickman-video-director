"""Native 540 x 960 stage: compact bedroom/living room and layered exterior."""
import math
import random
from PIL import Image,ImageChops
from drawing import Painter,cloud,color,ease,mix
from exterior import sky
from house import wall,room_backdrop
from room import furniture
from scenery import interior_details,plant
from locomotion import ACTOR_SCALE,ACTOR_OFFSET,world_xy
from story import story_pose,draw_story_character,day_amount,clock_value

STAGE=(540,960)
LEFT,RIGHT=26.,514.
TOP,FLOOR,BOTTOM=405.,624.24,650.28
ROOM_SCALE=.84
ROOM_OFFSET=(LEFT-55*ROOM_SCALE,TOP-232*ROOM_SCALE)
DIVIDER=474*ROOM_SCALE+ROOM_OFFSET[0]
STARS=[(random.Random(i*31).uniform(7,533),random.Random(i*47).uniform(15,565),
        random.Random(i*73).uniform(.35,.85)) for i in range(92)]

class StagePainter(Painter):
    def __init__(self,im,zoom=1.,offset=(0.,0.)):
        super().__init__(im,zoom,offset)
        self.scale=im.width/STAGE[0]

    def clone(self,im):
        return StagePainter(im,self.zoom,self.offset)


def room_xy(xy):
    return tuple(xy[i]*ROOM_SCALE+ROOM_OFFSET[i] for i in (0,1))


def actor_xy(xy):
    return room_xy(world_xy(xy))


def camera(t):
    # Every move shares its endpoint with the next: no instantaneous zoom cuts.
    keys=((0.,1.44,239.,440.),(.72,1.44,239.,440.),
          (2.30,1.10,262.,470.),(8.75,1.48,238.,440.),
          (12.95,1.48,238.,440.),(15.45,1.08,264.,478.))
    for a,b in zip(keys,keys[1:]):
        if t<b[0]:
            q=ease((t-a[0])/(b[0]-a[0]))
            return tuple(mix(a[i],b[i],q) for i in range(1,4))
    return keys[-1][1:]


def project(xy,t):
    z,cx,cy=camera(t)
    return (xy[0]-cx)*z+270,(xy[1]-cy)*z+480


def outside(p,t,day):
    for i,(x,y,r) in enumerate(STARS):
        if day<1:p.ellipse((x-r,y-r,x+r,y+r),'#dce4ee',a=(1-day)*(.36+.08*math.sin(t*1.4+i)))
    cloud(p,78+t*.55,83,.57,day,.58)
    cloud(p,444-t*.35,302,.61,day,.54)
    cloud(p,15+t*.2,411,.48,day,.36)
    if day:
        p.glow(430,120,73,'#ffdfad',.39*day)
        p.ellipse((418,108,442,132),'#e3c987',a=.82*day)
    if day<1:
        p.glow(96,117,45,'#b9c6df',.12*(1-day))
        p.ellipse((88,108,105,125),'#c6d0d6',a=.64*(1-day))
        p.ellipse((95,106,108,119),'#0c101d',a=.90*(1-day))
    p.path([('M',-20,580),('Q',74,531,174,579),('Q',302,537,414,580),
            ('Q',486,552,560,577),('L',560,694),('L',-20,694)],fill=color('#101624','#697780',day))
    distant=color('#0b121e','#6d7a7d',day)
    for x,w,h in [(-18,40,120),(17,25,97),(501,22,130),(526,25,105)]:
        p.rect((x,626-h,x+w,654),distant)
        for yy in range(round(637-h),620,16):
            p.rect((x+7,yy,x+10,yy+5),color('#79704d','#8a999b',day),a=.5)
    far=color('#141c2d','#7a8c94',day)
    for x in [-67,512]:
        p.poly([(x,553),(x+44,525),(x+86,553),(x+86,645),(x,645)],far)
        p.rect((x+20,565,x+32,588),color('#4a473d','#a4afa4',day))
    ground=color('#080c13','#343b38',day)
    p.rect((-40,641,580,980),ground)
    for yy in range(644,980,3):
        p.rect((-40,yy,580,yy+3),color(ground,'#06090f',min(1,(yy-644)/300)))
    p.poly([(174,656),(356,656),(474,960),(30,960)],color('#141a21','#55554b',day),a=.43)
    for yy in [689,740,806,890]:
        q=(yy-656)/304
        p.line([(mix(174,30,q),yy),(mix(356,474,q),yy)],color('#252a2e','#727060',day),.8,a=.46)
    for x,side in [(11,1),(531,-1)]:
        c=color('#0c1420','#56675d',day)
        p.path([('M',x,655),('Q',x-side*2,451,x+side*5,337)],stroke=c,width=3)
        for dx,yy in [(23,451),(30,389),(17,355)]:
            p.line([(x+side*5,yy+35),(x+side*dx,yy)],c,1.4)
            p.line([(x+side*dx,yy),(x+side*(dx+13),yy-6)],c,.8)
    p.ellipse((LEFT-16,BOTTOM-8,RIGHT+16,BOTTOM+20),'#04070c',a=.53)


def shell(p,t,day):
    p.rect((LEFT-5,TOP,RIGHT+5,BOTTOM+5),color('#0b1019','#293039',day),'#060a11',1.8)
    p.rect((LEFT-8,BOTTOM,RIGHT+8,BOTTOM+7),'#0b0e14','#05080d',1.2)
    p.poly([(8,TOP),(270,315),(532,TOP)],'#11121c','#070a11',2)
    for yy in [330,348,367,387,400]:
        half=(yy-315)/90*262
        p.line([(270-half,yy),(270+half,yy)],'#21212d',.8)
        for xx in range(round(270-half+10),round(270+half-8),35):
            p.line([(xx,yy-6),(xx+2,yy)],'#31303b',.65,a=.65)
    p.rect((441,350,457,402),'#191822','#0a0c13',.8)
    p.rect((438,346,460,353),'#090b12')
    for i in range(6):
        q=(t*.45+i*.16)%1;r=2+7*q
        x=449+7*q+2*math.sin(q*6);y=346-35*q
        p.ellipse((x-r,y-r,x+r,y+r),'#a0a6b5',a=(1-q)*(1-day)*.15)
    p.rect((6,TOP-3,534,TOP+4),'#252630','#090c13',.8)


def living_room(p,t,day):
    x=DIVIDER
    p.rect((x,TOP+4,RIGHT,FLOOR),color('#141b27','#28313c',day))
    p.rect((x,578,RIGHT,FLOOR),color('#151c26','#2e383f',day))
    p.line([(x,578),(RIGHT,578)],color('#202a35','#4a5355',day),1)
    for xx in range(round(x)+12,513,24):
        p.line([(xx,583),(xx,620)],color('#0c1520','#202d35',day),.6,a=.5)
    p.rect((x,FLOOR,RIGHT,BOTTOM),'#241d19')
    for yy in [632,646]:p.line([(x,yy),(RIGHT,yy)],'#111318',.8)
    # A compact, independently laid-out lounge keeps all proportions consistent.
    p.rect((404,461,490,552),color('#080e1b','#9eb9cb',day),'#080c13',1.3)
    for j,(xx,h) in enumerate([(408,25),(426,38),(446,31),(467,43)]):
        p.rect((xx,550-h,xx+15,552),color('#0a1422','#81939e',day))
        for iy in range(2):
            p.rect((xx+4,554-h+iy*10,xx+7,558-h+iy*10),'#d2b47d',a=.55*(1-day))
    p.line([(447,462),(447,551)],color('#737c80','#bbc6c3',day),1.7)
    p.line([(404,505),(490,505)],color('#737c80','#bbc6c3',day),1.7)
    p.rect((402,551,492,555),color('#737c80','#bbc6c3',day))
    for xx in [394,489]:
        p.poly([(xx,450),(xx+12,450),(xx+12,614),(xx+7,611),(xx,613)],
               color('#202a38','#394854',day),'#0b1019',.7)
        for dx in [3,7]:p.line([(xx+dx,452),(xx+dx,610)],'#17212d',.65)
    p.line([(391,448),(506,448)],color('#555d62','#929891',day),1.5)
    p.line([(454,409),(454,431)],'#47505b',1)
    p.poly([(448,431),(460,431),(467,444),(441,444)],'#2c3440','#0c121b',.8)
    p.glow(454,463,70,'#d6aa70',.19*(1-day))
    p.poly([(443,445),(465,445),(496,621),(408,621)],'#d3b27e',a=.024*(1-day))
    p.poly([(389,618),(501,618),(510,641),(383,641)],color('#252a30','#41484a',day),'#151a22',.8)
    for xx in [404,488]:p.rect((xx,609,xx+5,624),'#4b3f35','#0b1017',.6)
    p.rect((400,561,495,609),color('#303747','#526278',day),'#0a101b',1.3,7)
    for xx in [406,450]:
        p.rect((xx,567,xx+39,593),color('#3b4354','#69788b',day),'#1b2330',.7,4)
    p.rect((400,592,495,611),color('#2b3443','#4d5b70',day),'#0b111b',1,4)
    for xx in [394,491]:p.rect((xx,582,xx+9,612),color('#40485a','#667184',day),'#101725',.8,4)
    p.poly([(468,574),(481,570),(488,588),(474,593)],color('#6a5544','#9a8065',day),'#202531',.7)
    p.path([('M',405,579),('Q',410,577,416,581),('L',422,612),('L',417,615),
            ('L',412,612),('L',408,614),('Z',)],fill=color('#374a4a','#7e9b8b',day),stroke='#23343b',width=.6)
    for xx in [427,477]:p.rect((xx,615,xx+4,635),'#4e4237','#11151c',.6)
    p.rect((420,611,485,616),color('#5d5143','#8b775e',day),'#0c1118',.9,1)
    p.rect((460,600,469,611),color('#8c9691','#c0c5b6',day),'#111721',.6,1)
    p.path([('M',469,603),('Q',477,600,469,609)],stroke=color('#8c9691','#c0c5b6',day),width=1.3)
    p.rect((429,607,448,611),color('#3c4c58','#7e969e',day),'#202933',.5)
    plant(p,386,614,23,day)
    p.rect((DIVIDER-3,TOP+4,DIVIDER+3,449),color('#252c35','#465059',day),'#0b1119',.8)
    p.rect((DIVIDER-7,447,DIVIDER+7,453),color('#3e4247','#64675f',day),'#0d131b',.8)


def front(p,day):
    for x in [-2,15,526,545]:
        c=color('#0a1320','#435c4c',day)
        p.path([('M',x-16,672),('C',x-26,658,x-16,647,x-7,651),
                ('C',x-7,635,x+13,634,x+14,651),('C',x+29,645,x+32,663,x+18,672)],
               fill=c,stroke=color('#080e16','#2b4036',day),width=.8)
    for x in [22,43,501,524]:
        p.line([(x,688),(x-3,680),(x+1,683),(x+4,676)],color('#1b2930','#73816a',day),.9)
    for x in [LEFT-4,RIGHT-1]:p.rect((x,TOP+4,x+5,FLOOR+1),color('#141923','#343a40',day),'#080b12',.7)
    p.line([(LEFT,FLOOR),(RIGHT,FLOOR)],'#080b10',1)
    p.line([(LEFT,BOTTOM),(RIGHT,BOTTOM)],'#06090f',1)


def scene(source_t,width,antialias=2):
    w=width*antialias;h=round(w*16/9);day=day_amount(source_t)
    im=Image.blend(sky(w,h,False),sky(w,h,True),day)
    p=StagePainter(im);outside(p,source_t,day);shell(p,source_t,day)
    room_im=Image.blend(wall(w,h,False),wall(w,h,True),day)
    p=StagePainter(room_im,ROOM_SCALE,ROOM_OFFSET)
    room_backdrop(p,day,source_t);interior_details(p,source_t,day)
    actor_scale=ACTOR_SCALE*ROOM_SCALE
    actor_offset=tuple(ACTOR_OFFSET[i]*ROOM_SCALE+ROOM_OFFSET[i] for i in (0,1))
    a=StagePainter(room_im,actor_scale,actor_offset)
    furniture(a,day)
    p.rect((153,418,173,429),'#17232a','#6f7c7b',.6,2)
    from drawing import font
    p.d.text(p.p((163,423)),clock_value(source_t),font=font(round(4.4*p.scale*p.zoom)),
             anchor='mm',fill=p.alpha(color('#93a996','#d5d4b6',day),1))
    s=story_pose(source_t)
    a.glow(*s['phone'],135,'#86b5f0',.22*(1-day)*s['phone_on'])
    a.glow(*s['phone'],65,'#b1d4f4',.08*(1-day)*s['phone_on'])
    actor_mask=draw_story_character(a,source_t,day,s)
    # Reuse authored vector-like bedroom layers, then clip at the new passage.
    scale=w/540
    box=tuple(round(v*scale) for v in (LEFT,TOP+4,DIVIDER,FLOOR+26.04))
    im.paste(room_im.crop(box),box)
    p=StagePainter(im);living_room(p,source_t,day);front(p,day)
    if actor_mask is not None:
        visible=Image.new('L',im.size)
        visible.paste(actor_mask.crop(box),box)
        cover=Image.new('RGBA',im.size)
        front(StagePainter(cover),day)
        s['_actor_mask']=ImageChops.subtract(visible,cover.getchannel('A'))
    return im,s
