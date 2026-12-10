"""B10 V2: held key poses, visible consequences, native portrait compositions."""
import math,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent/'common'))
from PIL import Image
from drawing import Painter,font,WHITE,clamp,mix
from poses import fast,point,polar
from actor import composite_actor,CORE
from performance import pose,aimed,sample
import walk
from backgrounds import Rain as RainBG,Park as ParkBG,Laundry as LaundryBG,kf,camera,captions,leaf,pulse

def text(p,xy,s,size,c,anchor=None):
    p.d.text(p.p(xy),s,font=font(round(size*p.scale)),fill=c,anchor=anchor)

def phone(p,hand,angle=0):
    a=math.radians(angle)
    def tr(x,y):return(hand[0]+x*math.cos(a)-y*math.sin(a),hand[1]+x*math.sin(a)+y*math.cos(a))
    p.poly([tr(-11,-41),tr(11,-41),tr(11,3),tr(-11,3)],'#344e59','#233f47',1)
    p.poly([tr(-8,-36),tr(8,-36),tr(8,-4),tr(-8,-4)],'#a9cfcc')
    p.line([tr(-4,-39),tr(4,-39)],'#91aca6',.8)
    p.ellipse((*tr(-2,-1),*tr(2,2)),'#bac7b8') if abs(angle)<.01 else None

def bird(p,x,y,flap=0,side=-1,s=1):
    # Same bird can be tracked through perch, flight, landing and quiet contact.
    p.ellipse((x-10*s,y-17*s,x+10*s,y-2*s),'#ddbf77','#7e8062',.7)
    p.ellipse((x+side*2*s-6*s,y-23*s,x+side*2*s+6*s,y-11*s),'#d7b16d','#7e8062',.7)
    ex=x+side*5*s;p.ellipse((ex-1*s,y-19*s,ex+1*s,y-17*s),'#3e5c51')
    p.poly([(x+side*8*s,y-19*s),(x+side*16*s,y-16*s),(x+side*8*s,y-14*s)],'#a78155')
    p.poly([(x-side*8*s,y-10*s),(x-side*22*s,y-7*s),(x-side*9*s,y-3*s)],'#978e69')
    if flap:
        p.path([('M',x-5*s,y-9*s),('Q',x-29*s,y-14*s-24*s*flap,x-20*s,y-30*s*flap),('L',x+4*s,y-7*s)],'#b3a771','#768265',.7)
    else:p.path([('M',x-7*s,y-13*s),('Q',x+11*s,y-13*s,x+3*s,y-4*s)],'#b2a26f','#7e8062',.7)
    for xx in (x-4*s,x+3*s):p.line([(xx,y-3*s),(xx,y),(xx+4*s,y)],'#7d7257',.8)

def umbrella(p,g):
    x,y=g;tip=y-217;edge=y-164;r=115
    p.line([(x,tip),(x,y+10)],'#40584c',2.5,caps=True)
    p.path([('M',x,y+6),('Q',x,y+19,x-9,y+19),('Q',x-15,y+19,x-15,y+13)],stroke='#40584c',width=2.8)
    p.path([('M',x-r,edge),('Q',x-82,tip+10,x,tip),('Q',x+82,tip+10,x+r,edge),('Q',x+80,edge-11,x+55,edge+3),('Q',x+25,edge-10,x,edge+4),('Q',x-29,edge-10,x-55,edge+3),('Q',x-83,edge-10,x-r,edge)],'#c9937e','#526a5e',1.3)
    for dx in (-55,0,55):p.path([('M',x,tip+2),('Q',x+dx*.6,tip+27,x+dx,edge+3)],stroke='#8c7563',width=.8)

class Rain:
    key='01-rain';title='错过的车 · The Bus Didn’t Wait'
    captions=[(0,2.1,["Can't get my shoes wet."],'shoes wet.'),(2.5,4.8,["The bus didn't wait."],"didn't wait."),(5.5,7.25,['Twenty more minutes.'],'Twenty'),(7.6,9.95,['Or one wet step.'],'one wet step.')]
    cues=[(.95,'test_step'),(1.57,'back_step'),(2.32,'bus_departure'),(4.30,'display_beep'),(6.62,'wet_step'),(7.48,'wet_step'),(8.32,'wet_step'),(9.12,'wet_step')]
    beats=[(0,1.9,'Sheltered actor tests a wet step, then pulls the foot back under the roof.'),(1.9,4.4,'Bus pulls away while the actor hesitates; empty road reveals NEXT 20 MIN.'),(4.4,6.0,'Actor looks toward the stop display, then slumps briefly.'),(6,10,'Weight moves before the first committed step; four planted wet contacts carry the actor out of the shelter.')]
    @staticmethod
    def keys():
        rest=pose((201,670),arms=(85,-8,94,85),feet=((209,816),(193,816)))
        test=pose((207,673),-84,(85,-8,101,83),((237,816),(193,816)),head=9)
        recoil=pose((197,672),-97,(85,-8,98,85),((209,816),(193,816)),head=-5)
        watch=pose((201,670),-86,(85,-8,94,85),((209,816),(193,816)),head=13)
        slump=pose((201,675),-83,(89,-5,97,88),((209,816),(193,816)),head=25)
        ready=pose((201,670),-90,(85,-8,94,85),((209,816),(193,816)))
        return [(0,rest),(.42,rest),(.7,pose((204,671),-86,(85,-8,98,85),((227,805),(193,816)))),(.95,test),(1.18,test),(1.38,pose((202,671),-96,(85,-8,98,85),((225,805),(193,816)))),(1.57,recoil),(1.9,rest),(2.2,rest),(2.65,watch),(4.45,watch),(4.9,slump),(5.45,slump),(5.8,ready)]
    @staticmethod
    def state(t):return walk.state(t) if t>=5.8 else sample(t,Rain.keys())
    @staticmethod
    def frame(t,w=1080):
        im=RainBG.bg(w).copy();p=Painter(im);s=Rain.state(t)
        # Vehicle travels on the road behind the standing character, not in the foreground.
        bx=95+650*fast((t-2.32)/1.75)
        p.rect((bx,602,bx+373,741),'#d7b989','#5e7e73',1.6,12)
        p.rect((bx+12,614,bx+359,677),'#5f8e8c','#4f736e',1,4)
        for xx in (bx+77,bx+143,bx+210,bx+277):p.line([(xx,616),(xx,677)],'#b9c4a6',2)
        p.rect((bx+305,681,bx+359,730),'#c3a577','#718575',1,2)
        p.line([(bx+332,683),(bx+332,730)],'#7e8f7a',1)
        p.rect((bx+305,616,bx+359,735),'#4e746d','#b7c4a7',1)
        close=fast((t-1.94)/.33)
        p.rect((bx+307,618,bx+307+25*close,733),'#a4bba6','#718d7e',.7)
        p.rect((bx+357-25*close,618,bx+357,733),'#a4bba6','#718d7e',.7)
        p.rect((bx+18,686,bx+92,707),'#456c66',radius=3);text(p,(bx+55,696),'12',14,'#e5e5c5','mm')
        for xx in (bx+61,bx+312):
            p.ellipse((xx-20,716,xx+20,756),'#426058','#7a8c77',1.3);p.ellipse((xx-9,727,xx+9,745),'#9caa92')
        # The existing shelter posts stay between bus and character.
        for xx in (9,204):p.line([(xx,326),(xx,751)],'#486964',5)
        p.rect((385,346,511,410),'#456b62','#96ad91',1.2,4)
        text(p,(448,362),'NEXT BUS',11,'#c1d4b9','mm')
        text(p,(448,389),'20 MIN' if t>=4.30 else 'DUE',19,'#efd2a0','mm')
        p.ellipse((s['hip'][0]-34,820,s['hip'][0]+37,830),'#354f45',a=.2)
        composite_actor(im,s,halo=(235,249,230),strength=.55)
        umbrella(p,s['hand']);hx,hy=s['hand'];p.ellipse((hx-5,hy-5,hx+5,hy+5),CORE)
        for i in range(82):
            xx=(i*87.23+t*34)%600-30;yy=(i*89.71+t*470)%1030-30
            gx,gy=s['hand']
            if gx-113<xx<gx+113 and gy-168<yy<820:continue
            if xx<204 and 325<yy<756:continue
            p.line([(xx,yy),(xx-3,yy+13)],'#e0e7d7',.8,a=.36)
        for at,xx in ((.95,237),(1.57,209),*walk.CONTACTS):
            age=t-at
            if 0<=age<.55:
                rr=age*74;p.ellipse((xx-rr,819-rr*.1,xx+rr,819+rr*.1),'#dce6cb',width=.9,a=(1-age/.55)*.7)
                for i in range(5):
                    dx=xx+(i-2)*35*age;dy=815-(70+i%2*25)*age+220*age*age
                    if dy<821:p.ellipse((dx-1.5,dy-3,dx+1.5,dy+1),'#dce6cb',a=1-age/.55)
        z=kf(t,[(0,1),(4.1,1),(4.55,1.10),(5.45,1.10),(6,1),(10,1)])
        im=camera(im,z,cx=285,cy=565);captions(Painter(im),t,Rain.captions,'#f2cf99');return im

class Park:
    key='02-park';title='错过的瞬间 · Look Up'
    captions=[(0,2.05,['One more picture.'],'picture.'),(2.5,4.05,['One missed moment.'],'missed moment.'),(4.35,6.3,['Put it down.'],'down.'),(7.1,9.95,['Be here for this one.'],'Be here')]
    cues=[(.62,'phone_raise'),(2.28,'bird_takeoff'),(2.55,'shutter'),(4.82,'phone_set_down'),(6.20,'bird_landing'),(8.38,'bird_hop')]
    beats=[(0,2.15,'A perched bird is visible; actor raises a phone toward it.'),(2.15,3.5,'Bird leaves just before the shutter. Phone remains aimed at an empty perch.'),(3.5,5.3,'Actor lowers the phone and sets it on the bench before releasing it.'),(5.3,7.2,'Bird returns onto the bench while actor turns toward the real encounter.'),(7.2,10,'Actor offers a still palm; bird hops onto it, then both settle.')]
    @staticmethod
    def keys():
        feet=((311,772),(287,772));h=(238,661)
        def a(tr,n,head=0):
            sh=polar(h,107.1,tr);fs=(sh[0]-3,sh[1]+2)
            f=polar(polar(fs,54.6,88),60.9,100)
            return aimed(h,tr,n,f,feet,head,bend=(1,1))
        rest=a(-82,(298,617));raise_=a(-78,(318,558),head=1)
        lower=a(-82,(297,618),head=15);set_=a(-76,(304,638),head=13)
        empty=a(-82,(278,653),head=0);notice=a(-80,(279,652),head=13)
        offer=a(-80,(326,611),head=12)
        return[(0,rest),(.22,rest),(.75,raise_),(1.9,raise_),(2.55,raise_),(3.15,raise_),(3.7,lower),(4.1,lower),(4.82,set_),(4.96,set_),(5.35,empty),(5.65,empty),(6.25,notice),(6.8,notice),(7.55,offer),(8.38,offer),(9.15,offer),(10,offer)]
    @staticmethod
    def state(t):return sample(t,Park.keys())
    @staticmethod
    def frame(t,w=1080):
        im=ParkBG.bg(w).copy();p=Painter(im);s=Park.state(t)
        # A single clear perch provides an empty-state comparison after the missed shot.
        p.path([('M',540,445),('Q',462,477,374,486)],stroke='#7d7c59',width=4)
        p.path([('M',462,470),('Q',445,449,429,447)],stroke='#7d7c59',width=2)
        leaf(p,429,445,-22,'#91a165',1)
        if t<2.28:bird(p,389,485,s=1.12,side=1 if t>=2.08 else -1)
        elif t<2.95:
            q=clamp((t-2.28)/.67);bird(p,389+185*q,485-125*math.sin(q*1.35),flap=.25+.75*abs(math.sin(q*math.pi*4)),s=1.12,side=1)
        elif 5.35<=t<6.2:
            q=fast((t-5.35)/.85);bird(p,mix(540,371,q),mix(445,650,q)-45*math.sin(math.pi*q),flap=.3+.7*abs(math.sin(q*math.pi*5)),s=1.12)
        elif 6.2<=t<8.08:bird(p,371,650-2*pulse(t,6.2,.25),s=1.12)
        elif t>=8.08:
            q=fast((t-8.08)/.3);x=mix(371,s['hand'][0],q);y=mix(650,s['hand'][1]-3,q)-34*math.sin(math.pi*q)
            bird(p,x,y,flap=.6*math.sin(math.pi*q),s=1.12)
        composite_actor(im,s,halo=(247,248,222),strength=.5)
        if t<4.96:
            pa=kf(t,[(0,-7),(3.7,-7),(4.82,90)]);phone(p,s['hand'],pa)
            hx,hy=s['hand'];p.ellipse((hx-4,hy-4,hx+4,hy+4),CORE)
        else:phone(p,(304,638),90)
        if 2.55<=t<2.68:
            q=(t-2.55)/.13;hx,hy=s['hand'];p.ellipse((hx-19,hy-50,hx+19,hy-12),'#f5edd1',width=2,a=1-q)
        if t>=7.4:
            hx,hy=s['hand'];p.line([(hx-2,hy),(hx+9,hy)],CORE,5,caps=True)
        if t>=8.08:
            q=fast((t-8.08)/.3);x=mix(371,s['hand'][0],q);y=mix(650,s['hand'][1]-3,q)-34*math.sin(math.pi*q)
            bird(p,x,y,flap=.6*math.sin(math.pi*q),s=1.12)
        # One motivated insert, then return to the entire seated pose and real contact.
        z=kf(t,[(0,1),(2.4,1),(2.8,1.12),(3.4,1.12),(4,1),(7.0,1),(7.5,1.13),(10,1.13)])
        im=camera(im,z,cx=297,cy=565);captions(Painter(im),t,Park.captions,'#ebcd84');return im

class Laundry:
    key='03-laundry';title='提前结束 · Stopped Isn’t Finished'
    captions=[(0,1.75,['Close enough.'],'enough.'),(2.05,4.0,['It stopped.'],'stopped.'),(4.6,6.7,["It wasn't finished."],"wasn't finished."),(7.35,9.95,['Some things take time.'],'take time.')]
    cues=[(1.0,'cancel_button'),(1.85,'unlock'),(2.62,'latch'),(2.8,'hinge'),(3.72,'cloth_grip'),(4.45,'cloth_pull'),(4.75,'recovery_step'),(5.1,'recovery_step'),(5.12,'first_drip'),(5.55,'wet_shoe'),(8.55,'basket_set_down')]
    beats=[(0,1.5,'Actor reaches and cancels a remaining eight-minute cycle; drum stops.'),(1.5,3.3,'Hand contacts latch, pulls briefly, releases; door continues to its hinge stop.'),(3.3,5.0,'Whole body leans with both grips, then weight shifts back while extracting a wet garment.'),(5,7.3,'Garment drips onto shoe and floor; head and shoulders respond to the growing wet patch.'),(7.3,10,'Actor bends knees and lowers the garment into the basket before releasing both hands. A wet garment remains unfinished.')]
    @staticmethod
    def keys():
        feet=((338,816),(322,816))
        def a(h,tr,n,f,head=0,fs=feet):return aimed(h,tr,n,f,fs,head,bend=(-1,-1))
        rest=pose((330,670),-97,(95,102,90,100),feet)
        button=a((330,675),-103,(255,524),(324,676),head=-6)
        button['arms']=button['arms'][:2]+(90,100)
        fold=pose((330,675),-101,(95,210,90,100),feet,head=-4)
        look=pose((330,670),-97,(95,102,90,100),feet,head=-4)
        latch=a((327,684),-106,(263,657),(342,680),head=-7)
        tug=a((326,685),-106,(246.5,657),(341,681),head=-7)
        release=a((326,685),-106,(288,673),(341,681),head=-5)
        for resting_far in (latch,tug,release):resting_far['arms']=resting_far['arms'][:2]+(90,100)
        grip=a((320,686),-108,(242,636),(221,659),head=-4)
        load=a((317,689),-110,(241,637),(220,659),head=-6)
        held=pose((345,670),-94,(80,105,110,140),((353,816),(337,816)),head=-9)
        wet=pose((345,674),-101,(70,115,105,150),((353,816),(337,816)),head=-20)
        lower=a((345,687),-109,(285,680),(255,680),head=-13,fs=((353,816),(337,816)))
        done=pose((345,670),-96,(95,102,90,100),((353,816),(337,816)),head=-12)
        return[(0,rest),(.15,rest),(.58,fold),(1,button),(1.13,button),(1.5,fold),(1.85,look),(2.05,look),(2.62,latch),(2.8,tug),(3,release),(3.22,release),(3.72,grip),(4.05,grip),(4.25,load),
          (4.55,pose((333,680),-100,(80,105,110,140),((353,799),(322,816)),head=-9)),
          (4.75,pose((341,675),-96,(80,105,110,140),((353,816),(322,816)),head=-9)),
          (4.9,pose((345,673),-94,(80,105,110,140),((353,816),(337,799)),head=-9)),
          (5.1,held),(5.65,wet),(6.9,wet),(7.3,wet),(8.45,lower),(8.6,lower),(9.1,done),(10,done)]
    @staticmethod
    def state(t):
        s=sample(t,Laundry.keys(),knee_bend=1);s['facing']=-1;return s
    @staticmethod
    def door(t):
        if 2.62<t<2.8:
            hx=Laundry.state(t)['hand'][0]
            return math.degrees(math.acos(clamp((hx-75)/190,-1,1)))/78
        return kf(t,[(0,0),(2.62,0),(2.8,.327),(3.18,1),(10,1)])
    @staticmethod
    def cloth(p,h1,h2,length=102,lag=0):
        p.path([('M',*h1),('Q',(h1[0]+h2[0])/2,h1[1]+7,*h2),('L',h2[0]+5+lag,h2[1]+length),('Q',(h1[0]+h2[0])/2,h1[1]+length+10,h1[0]-5+lag,h1[1]+length),('L',*h1)],'#d2b798','#7d9189',1.1)
        for q in (.2,.5,.8):
            xx=mix(h1[0],h2[0],q);yy=mix(h1[1],h2[1],q)
            p.path([('M',xx,yy+8),('Q',xx-5+lag,yy+length*.5,xx+lag,yy+length-3)],stroke='#e9d2b0',width=1)
        # Dark hem and saturated folds make wetness visible even before the first drip.
        p.path([('M',h2[0]+5+lag,h2[1]+length-12),('Q',(h1[0]+h2[0])/2,h1[1]+length-4,h1[0]-5+lag,h1[1]+length-12)],stroke='#a49b85',width=5,a=.7)
    @staticmethod
    def frame(t,w=1080):
        im=LaundryBG.bg(w).copy();p=Painter(im);s=Laundry.state(t);door=Laundry.door(t)
        spin=340*min(t,1)+60*fast((t-1)/.5)
        for i,c in enumerate(('#8daaa3','#bfaaa0','#c9ccae')):
            aa=math.radians(spin+i*120);xx=167+30*math.cos(aa);yy=662+26*math.sin(aa)
            if t<4.6:p.ellipse((xx-22,yy-17,xx+22,yy+17),c,'#637e7c',.8)
        p.rect((129,509,224,537),'#48615f','#829c91',.8,3)
        text(p,(176,523),'DRY 08:00' if t<1 else 'STOP',11,'#e9d4a2','mm')
        cx=75+95*math.cos(math.radians(78*door));rx=95*math.cos(math.radians(78*door))
        p.ellipse((cx-rx,568,cx+rx,756),'#9fb5b1','#526f6c',1.8)
        p.ellipse((cx-rx+6,576,cx+rx-6,748),'#516e77','#d4d9c8',1)
        if door<.1:
            for i,c in enumerate(('#8daaa3','#bfaaa0','#c9ccae')):
                aa=math.radians(spin+i*120);xx=167+30*math.cos(aa);yy=662+26*math.sin(aa)
                p.ellipse((xx-22,yy-17,xx+22,yy+17),c,'#637e7c',.8)
        hx=75+190*math.cos(math.radians(78*door));p.rect((hx-6,645,hx+1,671),'#d9d8c3','#5f7c76',1,2)
        # Dry basket is introduced in the setup; later becomes the support for release.
        p.ellipse((237,773,318,790),'#6d8d86','#69877d',1)
        if t>=5.1:
            grow=fast((t-5.1)/1.9)
            p.ellipse((316-26*grow,819,316+35*grow,825+5*grow),'#6c9395',a=.65)
        p.ellipse((s['hip'][0]-32,820,s['hip'][0]+37,830),'#777b87',a=.16)
        composite_actor(im,s,halo=(247,246,240),strength=.5)
        if 3.72<=t<8.6:
            length=kf(t,[(3.72,29),(4.2,34),(4.75,80),(7.3,80),(8.45,100)])
            lag=9*pulse(t,4.4,.65)
            Laundry.cloth(p,s['hand'],s['farhand'],length,lag)
            for xx,yy in (s['hand'],s['farhand']):p.ellipse((xx-4.5,yy-4.5,xx+4.5,yy+4.5),CORE)
            if 5.1<=t<7.55:
                for i in range(7):
                    age=(t-5.1+i*.13)%.68
                    xx=mix(s['hand'][0],s['farhand'][0],.2+(i%3)*.29)
                    yy=mix(s['hand'][1],s['farhand'][1],.2+(i%3)*.29)+length+340*age*age
                    if yy<821:p.ellipse((xx-1.6,yy-5,xx+1.6,yy+2),'#648f99',a=.9)
        elif t>=8.6:
            q=clamp((t-8.6)/.43);drop=q*q
            Laundry.cloth(p,(285+10*q,680+96*drop),(255-3*q,680+96*drop),mix(100,10,drop))
        if 5.55<=t<7.8:
            p.path([('M',318,813),('Q',330,808,343,817),('L',343,825),('L',318,824)],'#a8bfbb',a=.75)
        p.poly([(237,784),(318,784),(310,829),(246,829)],'#a6b49b','#69877d',1.1)
        for j in range(5):p.line([(246+j*14,788),(252+j*12,824)],'#d0d3b4',1.2)
        for yy in (795,808,821):p.line([(244,yy),(312,yy)],'#7d9e8a',1)
        # Floor consequence is enlarged briefly, while preserving the whole pose in view.
        z=kf(t,[(0,1),(4.95,1),(5.45,1.13),(6.9,1.13),(7.4,1),(10,1)])
        im=camera(im,z,cx=283,cy=610);captions(Painter(im),t,Laundry.captions,'#efd0a0');return im

SCENES={s.key:s for s in (Rain,Park,Laundry)}
