"""Reusable code-drawn quilt, phone and head contours."""
import math
from drawing import color, clamp, mix

def quilt(p,t,day,pull):
    c=color('#1d3042','#304b63',day)
    breath=.45*math.sin(t*1.65)*(1-pull)
    def qpath(commands,**kwargs):
        def x(value):
            if value>342:return 342+(value-342)*83/119
            return value+113*pull*clamp((342-value)/165)
        commands=[tuple([cmd[0]]+[
            x(value) if i%2==0 else value
            for i,value in enumerate(cmd[1:])]) for cmd in commands]
        p.path(commands,**kwargs)
    qpath([('M',177,707),('L',178,665),
           ('C',189,658,198,662,213,651+breath),
           ('C',230,644+breath,241,666,257,659),
           ('C',271,654,279,657,292,664),
           ('C',307,674,319,652,338,658),
           ('C',354,664,367,667,385,661),
           ('C',405,655,417,666,433,661),
           ('C',450,654,460,663,461,680),('L',461,705),
           ('C',448,710,437,709,424,706),
           ('C',408,701,398,713,383,710),
           ('C',369,708,361,703,346,708),
           ('C',333,713,320,715,305,709),
           ('C',289,703,278,713,264,711),
           ('C',246,708,233,706,219,711),
           ('C',202,716,188,710,177,707)],
           fill=c,stroke='#0a0e15',width=1.65)
    for xx,dx,dy in [(203,5,1),(255,-4,-1),(309,7,3),(374,3,0),(431,-5,2)]:
        qpath([('M',xx,669+dy),('C',xx+dx,680,xx+dx+2,691,xx+2,703)],
              stroke=color(c,'#101721',.43),width=1.35)
    if pull:
        left=177+113*pull
        p.path([('M',left+3,666),('C',left+7,681,left-1,696,left+4,708)],
               stroke=color(c,'#101721',.5),width=1.2,a=pull)


def draw_phone(p,x,y,angle,on,day):
    def pt(a,b):
        q=math.radians(angle)
        return (x+a*math.cos(q)-b*math.sin(q),y+a*math.sin(q)+b*math.cos(q))
    outer=[]
    for cx,cy,start in [(7,-18,-90),(7,19,0),(-7,19,90),(-7,-18,180)]:
        for i in range(9):
            a=math.radians(start+i*90/8)
            outer.append(pt(cx+4*math.cos(a),cy+4*math.sin(a)))
    p.poly(outer,'#161b27','#080b12',1.6)
    p.poly([pt(-7.5,-17),pt(7.5,-17),pt(7.5,15),pt(-7.5,15)],'#151d2a')
    if on:
        p.poly([pt(-7,-15),pt(7,-15),pt(7,6),pt(-7,6)],'#7faef3',a=on)
        p.poly([pt(-7,8),pt(7,8),pt(7,14),pt(-7,14)],'#a18bd1',a=on)
        p.poly([pt(-7,-19),pt(7,-19),pt(7,-17),pt(-7,-17)],'#b6c4a4',a=on)


def head(p,x,y,r,c,tilt=0):
    # A gently imperfect round head, a tiny side bump, no face or hair.
    def pt(a,b):
        q=math.radians(tilt)
        return (x+a*math.cos(q)-b*math.sin(q),y+a*math.sin(q)+b*math.cos(q))
    pts=[]
    for i in range(72):
        a=i*math.tau/72
        rr=r*(1+.016*math.sin(3*a)+.012*math.cos(5*a))
        pts.append(pt(math.cos(a)*rr,math.sin(a)*rr*.96))
    p.poly(pts,c)
    xx,yy=pt(-r*.92,r*.28)
    p.ellipse((xx-3.5,yy-4.5,xx+3.5,yy+4.5),c)


