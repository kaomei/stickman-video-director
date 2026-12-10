"""Native 960x540 two-room composition; latest V18 contact rig and story clock."""
import math
from PIL import Image
from drawing import Painter,WHITE,GREEN,GOLD,caption,font,ease,text_sprite
from exterior import sky,atmosphere,shell
from house import wall,room_backdrop,foreground
from scenery import outside_back,outside_front,interior_details
from room import furniture
from locomotion import ACTOR_SCALE,ACTOR_OFFSET,world_xy
from story import story_pose,draw_story_character,day_amount,clock_value,battery_level,CLOCK_KEYS,CALL_START,CALL_END
from pacing import scene_time

RED='#ef7974'

def badge(p,x,y,label,c,width):
    p.glow(x,y,35,c,.06)
    p.rect((x-width/2,y-15,x+width/2,y+15),'#101823',c,.7,6)
    p.d.text(p.p((x,y)),label,font=font(round(17*p.scale)),fill=c,anchor='mm')

def project(pt,t):
    z=1+.10*ease((t-3.0)/.7)*(1-ease((t-12.6)/.7))
    return ((pt[0]-460)*z+460,(pt[1]-356)*z+356)

def typography(p,t,s):
    events=[(0,1.55,[('Last ',WHITE),('one.',GOLD)]),
      (1.62,3.50,[('Just ',WHITE),('charging.',GREEN)]),
      (3.65,5.28,[('One more.',WHITE)]),(5.40,7.51,[('Still ',WHITE),('scrolling.',GOLD)]),
      (7.88,8.96,[('Zzz...',WHITE)]),(9.10,11.12,[('7:30 AM. ',WHITE),('The call.',GOLD)]),
      (11.30,13.60,[('Missed call.',RED)])]
    for start,end,spans in events:caption(p,480,54,spans,30,t,start,end,pop=.035)
    badge(p,422,108,clock_value(t),WHITE,104)
    for i,(start,value) in enumerate(CLOCK_KEYS):
        if i and start<=t<start+.18:
            p.rect((374,96,470,121),'#101823')
            q=ease((t-start)/.18)
            for label,a in [(CLOCK_KEYS[i-1][1],1-q),(value,q)]:
                p.d.text(p.p((422,108)),label,font=font(round(17*p.scale)),fill=p.alpha(WHITE,a),anchor='mm')
    n=battery_level(t);c=RED if n<10 else GREEN if n>=90 else GOLD
    badge(p,541,108,f'{n}%',c,86)
    if 1.62<t<2.25:
        x,y=project(world_xy((235,644)),t);caption(p,x+30,y-25,[('click',GREEN)],12,t,1.62,2.25)
    if CALL_START<t<CALL_END:
        x,y=project(world_xy(s['phone']),t);caption(p,x+40,y-24,[('BZZZ',GOLD)],13,t,9.15,10.85)

def frame(t,width=1920,antialias=1):
    # The house is drawn across the landscape stage, never resized from portrait.
    w=width*antialias;h=round(w*9/16);st=scene_time(t);day=day_amount(st)
    im=Image.blend(sky(w,h,False),sky(w,h,True),day);p=Painter(im)
    atmosphere(p,st,day);outside_back(p,st,day);shell(p,st,day)
    room=wall(w,h,day).copy();rp=Painter(room)
    room_backdrop(rp,day,st);interior_details(rp,st,day)
    ap=Painter(room,ACTOR_SCALE,ACTOR_OFFSET);furniture(ap,day)
    s=story_pose(st);draw_story_character(ap,st,day,s)
    # Paste only the authored interior. Windows and furniture retain native sizes.
    box=tuple(round(v*p.scale) for v in (55,232,905,524))
    im.paste(room.crop(box),box[:2]);foreground(p,day);outside_front(p,day)
    # Gentle native camera increase during escalation, no abrupt switches/crops.
    z=1+.10*ease((t-3.0)/.7)*(1-ease((t-12.6)/.7))
    cx,cy=460*p.scale,356*p.scale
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
