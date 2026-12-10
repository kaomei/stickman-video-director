"""B10 native portrait performances. Logical stage 540x960, not a landscape crop.
Actions lead camera, caption and Foley; contact targets are shared with props.
"""
import math,sys
from pathlib import Path
from functools import lru_cache
sys.path.insert(0,str(Path(__file__).resolve().parent/'common'))
from PIL import Image,ImageDraw
from drawing import Painter,ease,mix,clamp,color,caption,font,WHITE
from poses import point,fast,ik
from actor import rig,composite_actor,CORE
from finish import material

DURATION=10

def kf(t,keys):
    if t<=keys[0][0]:return keys[0][1]
    for (a,x),(b,y) in zip(keys,keys[1:]):
        if t<=b:
            q=fast((t-a)/(b-a))
            return point(x,y,q) if isinstance(x,tuple) else mix(x,y,q)
    return keys[-1][1]

def pulse(t,at,dur=.28):
    return math.sin(math.pi*clamp((t-at)/dur)) if at<t<at+dur else 0

def camera(im,z=1,cx=270,cy=560):
    w,h=im.size;cw=w/z;ch=h/z
    left=clamp(cx/540*w-cw/2,0,w-cw);top=clamp(cy/960*h-ch/2,0,h-ch)
    return im.transform((w,h),Image.Transform.EXTENT,(left,top,left+cw,top+ch),Image.Resampling.BICUBIC)

def captions(p,t,items,accent):
    for a,b,lines,word in items:
        for j,line in enumerate(lines):
            pre,sep,post=line.partition(word)
            spans=tuple((s,c) for s,c in [(pre,WHITE),(sep,accent),(post,WHITE)] if s)
            caption(p,270,108+j*41,spans,30,t,a,b,pop=.045)

def ticks(p,x,y,t,at,c='#e7d99c',direction=-1):
    age=t-at
    if not 0<=age<.27:return
    q=age/.27
    for i in range(3):
        a=math.radians(-55+i*35);r=13+q*11
        p.line([(x+direction*r*math.cos(a),y+r*math.sin(a)),(x+direction*(r+8*(1-q))*math.cos(a),y+(r+8*(1-q))*math.sin(a))],c,1.8,a=1-q,caps=True)

def leaf(p,x,y,angle=0,c='#c9a666',s=1):
    r=math.radians(angle)
    def tr(a,b):return(x+(a*math.cos(r)-b*math.sin(r))*s,y+(a*math.sin(r)+b*math.cos(r))*s)
    p.poly([tr(-10,0),tr(-3,-6),tr(7,-5),tr(12,0),tr(4,5),tr(-5,4)],c,'#657452',.65)
    p.line([tr(-10,0),tr(10,0)],'#7e8050',.65);p.line([tr(-10,0),tr(-15,2)],'#7e8050',.8)

def tree(p,x,y,s,c='#5c8064',trunk='#7b7761'):
    p.path([('M',x-11*s,y+130*s),('L',x-7*s,y+20*s),('L',x-30*s,y-15*s),('L',x-23*s,y-18*s),('L',x+3*s,y+10*s),('L',x+30*s,y-22*s),('L',x+34*s,y-17*s),('L',x+9*s,y+24*s),('L',x+12*s,y+130*s)],trunk,'#536455',.9)
    for xx,yy,rr in [(-45,-25,49),(0,-51,60),(45,-22,49),(-55,13,37),(26,13,46),(-3,15,54)]:
        p.ellipse((x+(xx-rr)*s,y+(yy-rr)*s,x+(xx+rr)*s,y+(yy+rr)*s),c)
    for xx,yy,rr in [(-30,-42,29),(7,-62,40),(44,-22,26),(-42,2,27)]:
        p.ellipse((x+(xx-rr)*s,y+(yy-rr)*s,x+(xx+rr)*s,y+(yy+rr)*s),'#a1b995',a=.15)
    for j in range(27):
        dx=math.sin(j*8.31)*67;dy=math.cos(j*4.82)*39-20
        p.path([('M',x+dx*s,y+dy*s),('Q',x+(dx+3)*s,y+(dy-3)*s,x+(dx+7)*s,y+dy*s)],stroke='#bbcca1',width=.6,a=.21)

def foot_steps(t,initial,steps):
    f=[list(v) for v in initial]
    for a,b,i,x0,x1,y in steps:
        if t<a:continue
        q=fast((t-a)/(b-a));f[i][0]=mix(x0,x1,q)
        f[i][1]=y-17*math.sin(math.pi*q) if a<t<b else y
    return tuple(map(tuple,f))

class Rain:
    key='01-rain';title='雨天候车 · The First Step'
    captions=[(0,1.65,["Waiting won't stop it."],'stop it.'),(1.8,3.65,['Take the first step.'],'first step.'),(3.85,6.3,['Okay. A smaller one.'],'smaller one.'),(6.55,9.95,['Make your own shelter.'],'shelter.')]
    cues=[(.22,'rain_flinch'),(.67,'runner_slide'),(1.27,'canopy_snap'),(2.88,'wet_step'),(3.22,'puddle_splash'),(3.72,'back_step'),(5.22,'small_step'),(5.87,'wet_step'),(6.76,'wet_step'),(7.39,'wet_step'),(8.16,'palm_rain')]
    beats=[(0,1.55,'Rain lands; shoulders flinch; both hands drive the runner, canopy snaps and settles.'),(1.55,3.4,'Commit to first step; planted foot splashes the puddle.'),(3.4,4.6,'Recoil, look down and recover the planted balance.'),(4.6,7.55,'Smaller steps around the puddle, with alternating support feet.'),(7.55,10,'Open palm catches rain while the umbrella and body settle.')]
    @staticmethod
    @lru_cache(maxsize=2)
    def bg(w):
        im=Image.new('RGB',(w,round(w*16/9)),'#a5b3ae');p=Painter(im)
        for y in range(0,690):p.rect((0,y,540,y+1),color('#8fa5a3','#c1c5b3',y/690))
        for x,h,c in [(-20,275,'#849b97'),(96,213,'#8b9e97'),(203,315,'#7f9792'),(325,260,'#8ba39d'),(433,309,'#809990')]:
            p.rect((x,676-h,x+96,676),c)
            p.line([(x+3,676-h+8),(x+93,676-h+8)],'#bac2ae',1,a=.5)
            for xx in range(x+14,x+90,24):
                for yy in range(700-h,657,36):p.rect((xx,yy,xx+9,yy+15),'#aeb6a5',a=.56)
        p.rect((0,673,540,757),'#7a8c86');p.line([(0,678),(540,678)],'#b1b5a6',2)
        for x in (40,320):p.poly([(x,720),(x+97,720),(x+114,724),(x+17,724)],'#c1c8b3',a=.5)
        # Tall, narrow shelter. The action corridor remains in front of it.
        p.poly([(-35,310),(205,310),(226,325),(-35,325)],'#4c6c68','#395653',1.5)
        p.line([(9,326),(9,751)],'#486964',5);p.line([(204,326),(204,751)],'#486964',5)
        p.rect((16,335,197,707),'#a7c2b8','#688c82',1,a=.62)
        p.line([(104,338),(104,706)],'#78988b',1.8)
        p.poly([(21,342),(68,342),(31,700),(21,700)],'#d7dfc5',a=.15)
        p.rect((30,682,177,694),'#997d69','#5e6d60',1.1)
        for xx in (41,163):p.rect((xx,695,xx+7,750),'#566c60')
        for xx in range(38,177,24):p.line([(xx,685),(xx,691)],'#bca18a',.8)
        p.rect((449,307,454,754),'#536d65');p.rect((426,271,479,331),'#d8a08a','#60786c',1.3,5)
        p.rect((436,285,468,309),'#f0e1c4','#6b7e6b',1,3)
        p.line([(439,294),(465,294)],'#7f9b8a',1)
        p.ellipse((439,307,445,313),'#627568');p.ellipse((459,307,465,313),'#627568')
        p.rect((0,754,540,960),'#788b82');p.rect((0,754,540,768),'#bec2ab','#617b70',1)
        for y in (805,856,925):p.line([(0,y),(540,y)],'#58756d',.9,a=.5)
        for x in range(-100,700,110):p.line([(270+(x-270)*.55,768),(x,960)],'#5d7a70',.8,a=.5)
        for x,y,rx in [(311,821,73),(453,912,61),(72,870,55),(230,942,68)]:
            p.ellipse((x-rx,y-6,x+rx,y+6),'#afc2b1',a=.48)
            p.line([(x-rx*.7,y+1),(x+rx*.6,y+1)],'#d1d6bf',.8,a=.5)
        p.poly([(474,705),(541,705),(534,758),(483,758)],'#9e8c73','#5c7365',1.2)
        for dx,dy in [(-19,-2),(-7,-24),(14,-13),(26,2),(4,-4)]:
            p.path([('M',508,706),('Q',508+dx,671+dy,508+dx*1.8,661+dy)],stroke='#4d735c',width=3)
            p.ellipse((492+dx,662+dy,512+dx,678+dy),'#5e8063')
        return material(im,815)
    @staticmethod
    def state(t):
        hx=kf(t,[(0,235),(2.5,235),(3.2,264),(3.6,253),(4.6,253),(5.3,274),(5.95,293),(6.85,320),(7.5,342)])
        dip=3*pulse(t,.13,.26)+4*pulse(t,1.23,.24)+5*pulse(t,3.18,.22)
        hip=(hx,672+dip)
        angle=kf(t,[(0,-90),(.27,-96),(.55,-89),(2.5,-89),(3.18,-83),(3.52,-101),(4.18,-93),(4.65,-87),(7.55,-90),(8.25,-85),(9.1,-90)])
        feet=foot_steps(t,((223,816),(246,816)),[(2.52,3.18,0,223,292,816),(3.43,3.72,0,292,248,816),(4.75,5.22,1,246,286,816),(5.40,5.87,0,248,309,816),(6.30,6.76,1,286,337,816),(6.95,7.39,0,309,355,816)])
        grip=(hx+45,612-9*fast((t-.52)/.52)+3*pulse(t,1.27,.25))
        far=kf(t,[(0,(hx-16,677)),(.42,(hx+27,633)),(.95,(hx+45,539)),(1.19,(hx+45,531)),(1.43,(hx+72,604)),(1.65,(hx+50,650)),(1.9,(hx-18,674)),(2.9,(hx-18,674)),(3.18,(hx-26,650)),(3.52,(hx-55,625)),(4.18,(hx-18,674)),(7.6,(hx-18,674)),(8.15,(hx-76,600)),(8.7,(hx-76,600)),(9.3,(hx-19,673))])
        s=rig(hip,angle,hands=(grip,far),feet=feet,head_tilt=kf(t,[(0,0),(3.15,0),(3.65,-15),(4.3,-10),(4.7,0),(8.15,-7),(9.1,0)]),bend=(1,-1))
        return s,s['hand'],fast((t-.89)/.38)
    @staticmethod
    def frame(t,w=1080):
        im=Rain.bg(w).copy();p=Painter(im);s,g,q=Rain.state(t);x,gy=g
        # Lift the folded fabric clear of the head before the ribs spread.
        lift=fast((t-.89)/.19);ribs=fast((t-1.07)/.20)
        tip=gy-227;edge=gy-54-137*lift-5*pulse(t,1.27,.32);spread=5+121*ribs+5*pulse(t,1.27,.32)
        for i in range(116):
            xx=(i*87.23+t*34)%600-30;yy=(i*89.71+t*470)%1030-30
            p.line([(xx,yy),(xx-3,yy+14)],'#dce6d5',.85,a=.33)
        p.ellipse((s['hip'][0]-44,819,s['hip'][0]+51,830),'#354f45',a=.24)
        p.line([(x,tip),(x,gy+10)],'#40564c',2.6,caps=True)
        p.path([('M',x,gy+6),('Q',x,gy+20,x-9,gy+20),('Q',x-15,gy+19,x-15,gy+13)],stroke='#40564c',width=3)
        composite_actor(im,s,halo=(235,249,230),strength=.7)
        p.path([('M',x-spread,edge),('Q',x-spread*.7,tip+9,x,tip),('Q',x+spread*.75,tip+9,x+spread,edge),('Q',x+spread*.5,edge-12*q,x+spread*.46,edge+3*q),('Q',x+spread*.23,edge-9*q,x,edge+4*q),('Q',x-spread*.22,edge-9*q,x-spread*.48,edge+3*q),('Q',x-spread*.75,edge-9*q,x-spread,edge)],'#c9937e','#526a5e',1.4)
        for k in (-.48,0,.46):p.path([('M',x,tip+2),('Q',x+spread*k*.6,tip+30,x+spread*k,edge+3*q)],stroke='#8c7563',width=.85)
        p.line([(x,tip-4),(x,tip)],'#425d50',2,caps=True)
        # Wet foot contacts have short ballistic droplets and a decaying surface ripple.
        for at,xx,big in [(2.88,246,False),(3.22,292,True),(3.72,248,False),(5.22,286,False),(5.87,309,False),(6.76,337,False),(7.39,355,False)]:
            age=t-at
            if 0<=age<.55:
                rr=age*85;alpha=(1-age/.55)*.6
                p.ellipse((xx-rr,820-rr*.1,xx+rr,820+rr*.1),'#d4e3ce',width=.9,a=alpha)
                for i in range(7 if big else 3):
                    vx=(i-3)*52 if big else (i-1)*32;vy=-105-i%3*24 if big else -60
                    dx=xx+vx*age;dy=816+vy*age+235*age*age
                    if dy<823:p.ellipse((dx-1.5,dy-3,dx+1.5,dy+2),'#dbe7d4',a=alpha)
        for i in range(40):
            xx=(i*153.7+t*45)%580-20;yy=(i*113.1+t*520)%1040-20
            if q>.5 and x-spread<xx<x+spread and edge-6<yy<822:continue
            p.line([(xx,yy),(xx-3,yy+14)],'#e3e9da',.9,a=.4)
        ticks(p,x,edge,t,1.27,'#e7c79d');ticks(p,*s['head'],t,3.48,'#ede6bd')
        z=kf(t,[(0,1),(1.02,1),(1.28,1.13),(1.7,1.13),(2.2,1),(3.12,1),(3.34,1.24),(4.28,1.24),(4.65,1.06),(7.6,1.06),(8.1,1.13),(10,1.13)])
        im=camera(im,z,cx=kf(t,[(0,270),(4.65,270),(7.6,320)]),cy=590)
        captions(Painter(im),t,Rain.captions,'#f0c18c');return im

class Park:
    key='02-park';title='公园一页 · An Unplanned Moment'
    captions=[(0,1.55,['One more thing.'],'more thing.'),(1.75,3.8,['Then the day interrupted.'],'interrupted.'),(4.05,6.4,["You don't have to",'finish everything.'],'everything.'),(6.7,9.95,["Some moments", "aren't tasks."],"aren't tasks.")]
    cues=[(.31,'pen_check'),(.88,'pen_check'),(1.55,'leaf_land'),(2.31,'brush_leaf'),(2.69,'leaf_return'),(3.22,'pen_put_down'),(3.79,'leaf_pickup'),(5.44,'book_close'),(6.67,'leaf_release')]
    beats=[(0,1.6,'Quick list checks; falling leaf lands on the working page.'),(1.6,2.95,'Head follows interruption; brush it away, but it returns.'),(2.95,4.75,'Put pen down; deliberately pick up leaf and inspect it.'),(4.75,6.7,'Far hand closes notebook; open the leaf hand.'),(6.7,10,'Leaf catches breeze; head tracks it; hand rests and body relaxes.')]
    @staticmethod
    @lru_cache(maxsize=2)
    def bg(w):
        im=Image.new('RGB',(w,round(w*16/9)),'#c0ceb2');p=Painter(im)
        for y in range(0,700):p.rect((0,y,540,y+1),color('#b5cbb9','#e2ddbb',y/700))
        for x,y,s,c in [(-20,490,1.2,'#91a68a'),(132,520,.92,'#a1b192'),(425,500,1.3,'#8fa98a'),(540,490,1.1,'#819f83')]:tree(p,x,y,s,c,'#91a08a')
        p.path([('M',0,680),('Q',230,645,540,690),('L',540,960),('L',0,960)],'#8fa77b')
        p.path([('M',0,732),('C',155,660,353,703,540,749),('L',540,794),('C',315,741,180,740,0,799)],'#c9c4a3')
        p.path([('M',0,740),('C',155,671,353,715,540,758)],stroke='#e3ddbc',width=2)
        p.path([('M',0,805),('C',190,738,354,788,540,817),('L',540,960),('L',0,960)],'#91a36e')
        p.poly([(110,668),(156,680),(397,960),(212,960)],'#c2be7e',a=.2)
        p.poly([(428,681),(455,690),(540,853),(540,928)],'#d8ca91',a=.16)
        # Native long bench, with actor sitting on the real front edge at y=666.
        for x in (140,414):
            p.poly([(x,623),(x+10,623),(x+14,774),(x+5,774)],'#5d6956','#4e5c4b',1.1)
            p.line([(x+6,689),(x-13,777)],'#4e604f',4,caps=True)
        for y in (563,589,615):
            p.rect((125,y,441,y+19),'#a18b5f','#62745a',1,2)
            p.line([(130,y+3),(435,y+3)],'#c0a778',.9)
            for x in (139,425):p.ellipse((x-1,y+7,x+1,y+9),'#5a674f')
        p.poly([(119,650),(439,650),(456,666),(124,671)],'#aa9467','#596b51',1.2)
        p.line([(125,667),(449,663)],'#ccb17b',1)
        p.poly([(124,671),(452,666),(449,680),(127,682)],'#756c4e','#53604a',1)
        tree(p,-22,238,2.62,'#4f755a','#7c7b5d');tree(p,548,230,1.8,'#638260','#7c7b5d')
        p.path([('M',-8,506),('Q',5,635,24,721),('L',62,721),('Q',32,613,31,506)],'#7c7b5d','#5d6a50',1)
        p.path([('M',16,513),('Q',17,634,40,701)],stroke='#a1a17a',width=1.2,a=.6)
        for x,y in [(65,815),(180,875),(428,844),(491,912),(290,935)]:
            for j in range(5):p.path([('M',x+j*6,y+7),('Q',x+j*6-3,y-3-j%3*3,x+j*6+2,y-6)],stroke='#657f58',width=.8)
        for x,y,r in [(83,839,20),(193,920,-18),(451,835,35),(476,943,-9)]:leaf(p,x,y,r,'#b9a369',.6)
        return material(im,816)
    @staticmethod
    def state(t):
        angle=kf(t,[(0,-81),(.26,-78),(.48,-81),(.81,-78),(1.06,-81),(1.72,-87),(2.15,-80),(2.5,-88),(3.0,-84),(3.22,-68),(3.48,-68),(3.79,-84),(4.25,-87),(4.7,-87),(5.45,-82),(6.05,-89),(7.0,-96),(8.0,-96),(9,-94)])
        hip=(241,661+1.5*pulse(t,2.66,.23))
        check=3*pulse(t,.2,.2)+3*pulse(t,.77,.2)
        near=kf(t,[(0,(305,627)),(.22,(312,630)),(.35,(322,635)),(.56,(306,628)),(.8,(313,634)),(.94,(322,637)),(1.18,(306,630)),(1.65,(306,630)),(2.05,(315,635)),(2.3,(348,619)),(2.53,(308,626)),(3.0,(308,626)),(3.22,(339,649)),(3.48,(339,649)),(3.79,(316,632)),(4.14,(330,571)),(4.7,(330,571)),(5.9,(330,571)),(6.42,(345,564)),(6.67,(353,561)),(7.1,(345,581)),(8,(285,658)),(10,(285,658))])
        far=kf(t,[(0,(337,650)),(4.85,(337,650)),(5.18,(344,630)),(5.44,(314,642)),(5.72,(329,652)),(8,(329,652))])
        s=rig(hip,angle,hands=(near,far),feet=((314,771),(292,768)),head_tilt=kf(t,[(0,5),(1.65,-8),(2.7,-12),(3.2,3),(4.2,9),(5,9),(6.8,17),(7.4,27),(8.6,12)]),bend=(1,1))
        # Solve seated knees with fixed bone lengths, instead of drawing an arbitrary right angle.
        s['knee']=ik(s['hip'],s['foot'],60.9,86.1,-1);s['farknee']=ik(s['hip'],s['farfoot'],60.9,86.1,-1)
        if t<1.55:
            q=clamp(t/1.55);lp=(mix(424,316,q)+17*math.sin(q*math.pi*2),mix(314,634,q));la=-75+300*q
        elif t<2.18:lp=(316,634-4*pulse(t,1.55,.3));la=22
        elif t<2.69:
            q=clamp((t-2.18)/.51);lp=(316+77*math.sin(math.pi*q),634-52*math.sin(math.pi*q));la=22+290*q
        elif t<3.79:lp=(316,634-3*pulse(t,2.69,.25));la=-12
        elif t<6.67:lp=(s['hand'][0]+2,s['hand'][1]-5);la=kf(t,[(3.79,-12),(4.25,-32),(4.7,-18),(6.67,0)])
        else:
            q=clamp((t-6.67)/2.7);lp=(355+172*q,556-157*q+16*math.sin(q*math.pi*3));la=260*q
        return s,lp,la,fast((t-5.12)/.32)
    @staticmethod
    def frame(t,w=1080):
        im=Park.bg(w).copy();p=Painter(im);s,l,la,closed=Park.state(t)
        composite_actor(im,s,halo=(247,248,222),strength=.62)
        x,y=314,649
        p.poly([(x-30,y-10),(x,y-15),(x+33,y-7),(x+31,y+11),(x,y+5),(x-30,y+10)],'#637f73','#465f50',1.2)
        # Closing cover pivots over the spine; pages remain supported on the lap.
        right=33*(1-closed);left=-30*closed
        p.poly([(x-29,y-12),(x,y-16),(x,y+2),(x-28,y+7)],'#ede6c9','#8c9b77',.65)
        if closed<.99:
            p.poly([(x,y-16),(x+right,y-9-18*math.sin(math.pi*closed)),(x+right,y+7-18*math.sin(math.pi*closed)),(x,y+2)],'#e5dfbf','#8c9b77',.65)
            for j in range(3):p.line([(x-22,y-6+j*4),(x-6,y-8+j*4)],'#9b9f87',.7)
            for yy in (636,641):p.line([(294,yy),(297,yy+2),(302,yy-3)],'#718d70',1)
        if closed>0:p.poly([(x,y-16),(x+left,y-11-18*math.sin(math.pi*closed)),(x+left,y+7-18*math.sin(math.pi*closed)),(x,y+2)],'#638476','#465f50',1)
        # Pen belongs to the actual hand until its explicit release on the bench.
        if t<3.22:
            hx,hy=s['hand'];p.line([(hx-2,hy-9),(hx+4,hy+7)],'#6a6960',2.6,caps=True)
        else:p.line([(337,649),(350,651)],'#6a6960',2.6,caps=True)
        for key in ('hand','farhand'):
            if key=='hand' and t>3.22:continue
            hx,hy=s[key];p.ellipse((hx-4,hy-4,hx+4,hy+4),CORE)
        leaf(p,*l,la,s=1.05)
        ticks(p,*l,t,1.55,'#ecdc9c');ticks(p,*l,t,2.69,'#ecdc9c');ticks(p,314,639,t,5.44,'#d8d6a8')
        swing=2*math.sin(t*1.9)
        p.path([('M',484,0),('Q',488,263,434+swing,323),('Q',410+swing,349,397+swing,360)],stroke='#6b7d55',width=2.4)
        for xx,yy,a in [(438,321,-25),(414,345,25),(397,359,-18)]:leaf(p,xx+swing,yy,a,'#82965b',1.1)
        z=kf(t,[(0,1.03),(1.35,1.03),(1.73,1.18),(3.15,1.18),(3.45,1.09),(3.82,1.09),(4.15,1.32),(5.5,1.32),(6.3,1.12),(7,1.08),(10,1.08)])
        im=camera(im,z,cx=290,cy=577)
        captions(Painter(im),t,Park.captions,'#ebcd84');return im

class Laundry:
    key='03-laundry';title='洗衣间隙 · Let It Finish'
    captions=[(0,1.6,['Faster. Faster.'],'Faster.'),(1.85,3.85,["It won't finish sooner."],'sooner.'),(4.05,6.8,['Then, a little warmth.'],'warmth.'),(7,9.95,['Let some things','take their time.'],'their time.')]
    cues=[(.48,'locked_latch'),(1.1,'button_press'),(1.48,'impatient_tap'),(1.83,'impatient_tap'),(2.35,'cycle_chime'),(2.87,'latch_release'),(2.94,'door_hinge'),(3.89,'cloth_grip'),(4.46,'cloth_tension'),(4.92,'cloth_release'),(5.25,'back_step'),(6.22,'cloth_settle'),(7.7,'cloth_fold'),(8.25,'cloth_settle')]
    beats=[(0,1.3,'Pull locked handle, recoil and try a button; the machine continues.'),(1.3,2.55,'Tap foot impatiently; drum decelerates and chime redirects head.'),(2.55,3.55,'Lean before hand reaches latch, open door then release to its stop.'),(3.55,5.55,'Two-hand cloth grip, anticipation, brief resistance and quick pull with backward weight shift.'),(5.55,7.1,'Cloth follows through; hands bring it close.'),(7.1,10,'Hands fold the cloth; arms lower and shoulders relax into a short final hold.')]
    @staticmethod
    @lru_cache(maxsize=2)
    def bg(w):
        im=Image.new('RGB',(w,round(w*16/9)),'#c7c6d4');p=Painter(im)
        for y in range(0,740):p.rect((0,y,540,y+1),color('#d4ced9','#c9c4d2',y/740))
        for y in range(287,741,37):
            for x in range(-20,541,56):p.rect((x,y,x+54,y+35),'#bbbfd0','#929ab4',.6)
        p.rect((0,727,540,746),'#858cac','#6e789b',1)
        # Daylight window and shelf occupy vertical depth, no stretched lateral wall.
        p.rect((340,274,519,486),'#718e95','#5c7d80',2)
        p.rect((347,282,511,478),'#c5dbe0')
        p.poly([(348,284),(421,284),(375,476),(348,476)],'#e8e9c9',a=.42)
        p.path([('M',348,425),('L',381,405),('L',405,431),('L',443,392),('L',471,419),('L',510,406),('L',510,477),('L',348,477)],'#a1bfb5')
        p.line([(430,283),(430,477)],'#6e9293',4);p.line([(348,375),(511,375)],'#6e9293',3)
        p.rect((332,486,528,494),'#e0e2c4','#7d9a8c',1.2)
        p.rect((43,344,266,353),'#9a9c8a','#728982',1.1)
        for k,(c,ww) in enumerate([('#c09d9e',79),('#b9b48f',85),('#829da3',80)]):
            p.rect((104,335-k*13,104+ww,348-k*13),c,'#738c86',.8,3)
            p.line([(111,339-k*13),(172,339-k*13)],'#e5dec2',.7,a=.5)
        p.line([(270,0),(270,183)],'#7e7c89',1.2)
        p.poly([(248,182),(292,182),(308,211),(232,211)],'#a9a29e','#7e7f8e',1.1)
        p.ellipse((232,204,308,218),'#e7dfbc','#929387',1)
        p.rect((21,396,77,474),'#d7ceaf','#84988b',1.2)
        p.rect((27,402,71,468),'#e9e5cf');p.ellipse((42,412,57,427),'#b4c8a7')
        for j in range(4):p.line([(33,440+j*6),(65-j%2*7,440+j*6)],'#97a998',.9)
        p.rect((0,746,540,960),'#b0a9b7')
        for y in (774,813,865,938):p.line([(0,y),(540,y)],'#888397',1,a=.65)
        for x in range(-100,700,95):p.line([(270+(x-270)*.57,746),(x,960)],'#89859d',.9,a=.65)
        p.poly([(53,753),(294,753),(341,841),(88,841)],'#5c7670',a=.16)
        p.rect((40,492,292,777),'#d8c7c5','#7a798c',1.8,7)
        p.rect((49,502,283,551),'#e6d7d0','#a4969e',1,3)
        p.rect((56,514,109,531),'#c7b6b8','#a397a5',.8,2)
        p.ellipse((244,511,268,535),'#a2939c','#777185',1.1)
        p.line([(257,515),(257,521)],'#d2dac7',1.3)
        p.rect((55,764,278,777),'#7a9790');p.rect((60,778,78,790),'#5f7b75');p.rect((252,778,270,790),'#5f7b75')
        p.ellipse((70,568,264,756),'#748e8a','#546d68',1.5)
        p.ellipse((79,577,255,747),'#aebfba','#5f7c73',1)
        p.ellipse((88,586,246,738),'#3c555d','#324c53',1.2)
        p.rect((448,715,555,728),'#a7aa91','#6f8b7d',1.2,2)
        p.rect((455,728,465,813),'#7f9485')
        p.poly([(472,678),(509,678),(504,714),(478,714)],'#a9a18a','#6f8a7a',1)
        for dx,dy in [(-14,-8),(-4,-22),(12,-12),(17,0)]:
            p.path([('M',491,678),('Q',490+dx,650+dy,490+dx*1.2,642+dy)],stroke='#648572',width=2)
            p.ellipse((483+dx,636+dy,498+dx,649+dy),'#819d79')
        return material(im,817)
    @staticmethod
    def door(t):return kf(t,[(0,0),(2.87,0),(3.22,.52),(3.58,1),(10,1)])
    @staticmethod
    def state(t):
        hx=kf(t,[(0,356),(.48,352),(.66,363),(1.04,356),(2.58,356),(3.12,340),(3.7,339),(4.43,328),(4.7,325),(5.12,365),(5.45,370),(6.2,367)])
        hip=(hx,669+3*pulse(t,.46,.25)+4*pulse(t,4.52,.28))
        angle=kf(t,[(0,-102),(.3,-107),(.56,-94),(1.01,-112),(1.3,-94),(2.35,-94),(2.51,-99),(3.1,-118),(3.45,-110),(3.88,-122),(4.44,-126),(4.66,-128),(5.06,-88),(5.3,-92),(6.22,-92),(7,-90),(7.8,-95),(8.5,-90),(9.1,-90)])
        door=Laundry.door(t);handle=(75+190*math.cos(math.radians(78*door)),657)
        near=kf(t,[(0,(264,657)),(.48,(270,653)),(.7,(331,667)),(.88,(278,627)),(1.02,(261,558)),(1.1,(255,524)),(1.25,(278,598)),(1.42,(302,651)),(1.55,(336,665)),(2.55,(336,665)),(2.87,(265,657)),(3.22,(handle[0],657)),(3.48,(267,653)),(3.89,(221,657)),(4.45,(221,657)),(4.67,(226,652)),(5.02,(329,624)),(5.42,(345,635)),(6.22,(342,591)),(7,(347,602)),(7.6,(348,625)),(8.25,(348,637)),(9.1,(350,641)),(10,(350,641))])
        if 2.87<t<3.22:near=handle
        far=kf(t,[(0,(370,670)),(3.61,(370,670)),(4.1,(238,681)),(4.7,(242,676)),(5.1,(353,650)),(5.5,(371,650)),(6.22,(375,616)),(7,(376,625)),(7.6,(365,625)),(8.25,(384,639)),(9.1,(385,643)),(10,(385,643))])
        feet=foot_steps(t,((370,813),(341,813)),[(2.63,2.93,1,341,320,813),(4.86,5.25,0,370,386,813),(5.22,5.56,1,320,352,813)])
        # An impatient toe tap pivots from a planted heel; it is not a sliding whole foot.
        s=rig(hip,angle,hands=(near,far),feet=feet,head_tilt=kf(t,[(0,0),(2.35,0),(2.51,-11),(2.85,-5),(4.7,0),(5.08,-8),(6.22,-13),(7,-4)]),bend=(-1,-1))
        return s,door
    @staticmethod
    def frame(t,w=1080):
        im=Laundry.bg(w).copy();p=Painter(im);s,door=Laundry.state(t)
        spin=420*t if t<1.8 else 756+115*ease((t-1.8)/.55)
        for i,c in enumerate(('#8daaa3','#bfaaa0','#c9ccae')):
            aa=math.radians(spin+i*120);xx=167+30*math.cos(aa);yy=662+26*math.sin(aa)
            if t<4.92:p.ellipse((xx-22,yy-17,xx+22,yy+17),c,'#637e7c',.8)
        # Control belongs to the machine; the countdown and physical drum agree.
        p.rect((133,511,220,535),'#48615f','#829c91',.8,3)
        txt='00:02' if t<1.05 else '00:01' if t<2.35 else '00:00'
        p.d.text(p.p((146,513)),txt,font=font(round(13*p.scale)),fill='#e5e6cb')
        if t>2.35:p.ellipse((226,520,231,525),'#e4c68e')
        cx=75+95*math.cos(math.radians(78*door));rx=95*math.cos(math.radians(78*door))
        p.ellipse((cx-rx,568,cx+rx,756),'#9fb5b1','#526f6c',1.8)
        p.ellipse((cx-rx+6,576,cx+rx-6,748),'#516e77','#d4d9c8',1)
        if door<.08:
            for i,c in enumerate(('#8daaa3','#bfaaa0','#c9ccae')):
                aa=math.radians(spin+i*120);xx=167+30*math.cos(aa);yy=662+26*math.sin(aa)
                p.ellipse((xx-22,yy-17,xx+22,yy+17),c,'#637e7c',.8)
            p.poly([(120,585),(144,581),(106,726),(95,704)],'#e7e9d6',a=.1)
        hx=75+190*math.cos(math.radians(78*door));p.rect((hx-6,645,hx+1,671),'#d9d8c3','#5f7c76',1,2)
        p.line([(49,558),(283,558)],'#f0ddd3',.8,a=.7)
        composite_actor(im,s,halo=(247,246,240),strength=.65)
        # Near/far hands define top corners of one cloth, not independently animated floats.
        if t>=3.89:
            h1=s['hand'];h2=s['farhand'] if t>=4.1 else (238,681);appear=fast((t-3.89)/.18)
            length=kf(t,[(3.89,14),(4.7,28),(5.05,87),(5.25,74),(5.52,81),(6.22,64),(7.6,42),(8.25,24)])*appear
            lag=9*pulse(t,4.92,.44)-5*pulse(t,5.28,.35)
            p.path([('M',*h1),('Q',(h1[0]+h2[0])/2,h1[1]+5,*h2),('L',h2[0]+4+lag,h2[1]+length),('Q',(h1[0]+h2[0])/2,h1[1]+length+9,h1[0]-8+lag,h1[1]+length-3),('L',*h1)],'#d8cbb1','#8d9e92',1.1)
            for q in (.2,.48,.76):
                xx=mix(h1[0],h2[0],q);yy=mix(h1[1],h2[1],q)
                p.path([('M',xx,yy+5),('Q',xx-5+lag,yy+length*.55,xx+lag*.6,yy+length-3)],stroke='#eee3c9',width=1.1,a=.7)
            for xx,yy in ((h1,h2) if t>=4.1 else (h1,)):p.ellipse((xx-5,yy-5,xx+5,yy+5),CORE)
            if t>5.9:
                for i in range(3):
                    age=(t*.55+i*.27)%1;xx=mix(h1[0],h2[0],(i+1)/4)
                    p.path([('M',xx,h1[1]-5-age*42),('Q',xx-4,h1[1]-16-age*42,xx+2,h1[1]-28-age*42)],stroke='#eee4d1',width=.85,a=.3*(1-age))
        for at in (1.48,1.83):
            a=pulse(t,at,.22)
            if a:p.line([(383,814),(392,810-8*a)],CORE,5,caps=True)
        ticks(p,267,653,t,.48,'#f0c49b');ticks(p,227,523,t,2.35,'#e5d8a5',1);ticks(p,*s['head'],t,4.98,'#e4d5ac')
        z=kf(t,[(0,1.05),(.43,1.05),(.63,1.21),(1.18,1.21),(1.5,1.05),(2.32,1.05),(2.54,1.17),(3.4,1.17),(4.4,1.29),(5.1,1.29),(5.6,1.12),(10,1.12)])
        im=camera(im,z,cx=275,cy=581)
        captions(Painter(im),t,Laundry.captions,'#efd0a0');return im

SCENES={s.key:s for s in (Rain,Park,Laundry)}
