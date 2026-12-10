"""Native close-bedroom 16:9 composition. Original V18 acting and sound timing."""
import functools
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
    im=Image.new('RGB',(w,h));p=Painter(im)
    for y in range(540):
        q=y/540
        c=color('#101b2b','#182733',q) if not morning else color('#24313c','#34424a',q)
        p.rect((0,y,960,y+1),c)
    return im

def bedroom(p,t,day):
    # One low-contrast window establishes night/morning. No roof or second room.
    p.rect((0,498,960,540),color('#171c23','#333735',day))
    p.rect((0,493,960,500),color('#1d2831','#3d494d',day),'#101a23',.7)
    for y in (516,537):p.line([(0,y),(960,y)],color('#212831','#434742',day),.6,a=.5)
    for x in (110,350,590,830):p.line([(x,500),(x-34,540)],'#101720',.6,a=.38)
    p.poly([(900,140),(960,155),(960,498),(900,498)],'#0b1521',a=.24)
    p.line([(900,140),(900,498)],'#0b1520',.8,a=.32)
    p.rect((84,166,271,408),color('#28313e','#4c585e',day),'#0c1521',2)
    p.rect((91,173,264,397),color('#0b172a','#7b91a0',day))
    for x,y,r in [(116,192,.7),(201,205,.6),(243,181,.7),(161,224,.55),(222,267,.6)]:
        p.ellipse((x-r,y-r,x+r,y+r),'#a1aeba',a=.45*(1-day))
    p.glow(220,219,29,'#9eb5cc',.08*(1-day))
    p.ellipse((209,208,229,228),'#a4b4c5',a=.55*(1-day))
    p.ellipse((217,205,232,220),'#0b172a',a=.9*(1-day))
    for x,y,bw in [(92,348,35),(130,325,37),(170,340,42),(214,317,49)]:
        p.rect((x,y,x+bw,397),color('#152338','#5b7180',day))
        for yy in range(y+12,387,22):
            p.rect((x+10,yy,x+14,yy+6),'#8b8064',a=.38*(1-day))
    p.line([(177,174),(177,397)],color('#354551','#77878a',day),3)
    p.line([(92,290),(264,290)],color('#354551','#77878a',day),2.5)
    p.rect((80,398,276,408),color('#39434b','#667071',day),'#101c27',1)
    for x in (70,264):
        p.path([('M',x,160),('L',x+19,160),('L',x+16,427),('L',x+8,423),('L',x,426),('Z',)],
               fill=color('#1e2a3a','#465463',day),stroke='#111e2b',width=.9)
        for dx in (5,11):p.line([(x+dx,164),(x+dx,421)],'#152233',.8,a=.5)
    p.line([(66,158),(289,158)],color('#3a4650','#707b7c',day),2,caps=True)
    p.ellipse((300,494,842,531),'#060d16',a=.34)
    p.poly([(292,500),(815,500),(854,537),(270,537)],color('#222c38','#41494b',day),a=.65)
    p.line([(293,503),(816,503)],'#53616b',.7,a=.24)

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
