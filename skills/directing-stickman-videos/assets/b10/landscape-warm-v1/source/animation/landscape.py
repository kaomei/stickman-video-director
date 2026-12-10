"""Native 960x540 warm dining set. V7 story, contact transforms and cue timing."""
from functools import lru_cache
import math
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from drawing import Painter,ease,mix,font,text_sprite
import setpiece as art
import scene as story

class ActorPainter(Painter):
    def __init__(self,im,zoom=1.05,offset=(180,-365)):
        super().__init__(im,zoom,offset)
    def clone(self,im):return ActorPainter(im,self.zoom,self.offset)

# These renderers evaluate the same rig into a native landscape coordinate system.
art.StagePainter=ActorPainter

def chair(p):
    p.ellipse((140,793,273,814),'#644f35',a=.17)
    p.poly([(148,620),(171,616),(179,722),(153,727)],'#78836a',art.INK,1.3)
    for x in (155,163):p.line([(x,626),(x+5,713)],'#58694e',.9)
    p.poly([(153,720),(246,718),(255,728),(158,734)],'#84916f',art.INK,1.25)
    p.poly([(157,734),(166,734),(161,804),(153,804)],'#726c50',art.INK,1.2)
    p.poly([(244,731),(253,731),(258,806),(250,806)],'#726c50',art.INK,1.2)

@lru_cache(maxsize=3)
def background(width):
    im=Image.new('RGB',(width,round(width*9/16)),'#ead4a7');p=Painter(im)
    # Wallpaper, paneling and perspective floor are authored at the full width.
    for x in range(-8,961,33):
        p.rect((x,0,x+12,441),'#d5b579',a=.22)
        p.line([(x+15,0),(x+15,441)],'#f9e8c2',1,a=.5)
    for j,y in enumerate(range(28,435,65)):
        for x in range(20+j%2*38,960,77):
            for dx,dy in [(-3,0),(3,0),(0,-3),(0,3)]:p.ellipse((x+dx-1.7,y+dy-1.7,x+dx+1.7,y+dy+1.7),'#bc9471',a=.20)
    p.rect((0,385,960,440),'#b89564')
    for x in range(10,960,65):p.rect((x,397,x+48,433),'#b28c5a','#9d7c53',.8)
    p.rect((0,383,960,391),'#d0ad79',art.INK,.8)
    p.rect((0,436,960,443),'#8d6b47',art.INK,1)
    p.rect((0,443,960,540),'#a87b50')
    for y in (464,496,526):p.line([(0,y),(960,y)],'#7e5d40',.8,a=.6)
    for x in range(-100,1100,85):p.line([(480+(x-480)*.65,443),(x,540)],'#86613f',.8,a=.5)
    # Reuse individual drawn window assets, placing the opening to the right.
    art.window(Painter(im,.95,(450,-115)))
    # A framed landscape balances the window; the clock remains close to dinner.
    q=Painter(im,.95,(30,-100))
    q.rect((54,315,151,397),'#9c7248',art.INK,1.5);q.rect((60,321,145,391),'#f0e1bb',art.INK,.7)
    q.rect((66,327,139,385),'#b1c7bc');q.ellipse((116,336,129,349),'#e8c478')
    q.path([('M',66,368),('C',89,351,112,362,139,368),('L',139,385),('L',66,385)],'#84976c')
    q.path([('M',66,379),('C',94,367,118,376,139,374),('L',139,385),('L',66,385)],'#6f855c')
    cp=Painter(im,.95,(160,-100));cp.ellipse((72,428,127,483),'#92724f',art.INK,1.2);cp.ellipse((77,433,122,478),'#f3e8cb',art.INK,.8)
    art.plant(Painter(im,.75,(35,-155)))
    # Low sideboard and vase use the same warm wood and understated green.
    p.rect((786,411,920,480),'#a47b4f',art.INK,1.3,2);p.rect((780,402,925,414),'#c19a65',art.INK,1,1)
    for x in (794,855):p.rect((x,422,x+54,474),'#b18958',art.INK,.7);p.ellipse((x+41,446,x+44,449),'#e8c99b')
    p.path([('M',848,401),('C',839,386,842,378,850,374),('L',851,364),('L',863,364),('L',864,374),('C',874,387,868,397,862,401)],'#c1c29b',art.INK,.9)
    for x,y in [(845,344),(861,337),(874,350)]:
        p.line([(857,369),(x,y)],'#6c7a51',1)
        for a in range(0,360,72):
            dx=3.8*math.cos(math.radians(a));dy=3.8*math.sin(math.radians(a));p.ellipse((x+dx-3,y+dy-3,x+dx+3,y+dy+3),'#dcae6c',art.INK,.3)
    chair(ActorPainter(im))
    # The pendant is moved as a complete fixture, leaving captions unobstructed.
    p.glow(485,258,180,'#fff2bc',.07);p.line([(485,0),(485,160)],'#605748',1.5)
    p.poly([(466,160),(504,160),(519,190),(450,190)],'#bd9e65',art.INK,1.2)
    p.ellipse((450,185,519,195),'#f4dda0',art.INK,.9);p.ellipse((466,188,503,193),'#fff1bb')
    a=np.asarray(im).astype(np.float32);yy,xx=np.mgrid[:im.height,:im.width]
    shade=.025+.07*(abs(xx/im.width-.5)/.5)**1.8+.06*np.maximum(0,(yy/im.height-.7)/.3)
    grain=np.random.default_rng(120611).normal(0,.65,(im.height,im.width,1))
    a=(a+grain)*(1-shade[:,:,None])+np.array([45,39,29])*shade[:,:,None]
    return Image.fromarray(np.clip(a,0,255).astype('uint8'))

def composite_actor(im,s):
    layer=art.actor_layer(im.size,s);box=layer.getbbox();pad=round(im.width/960*23)
    box=(max(0,box[0]-pad),max(0,box[1]-pad),min(im.width,box[2]+pad),min(im.height,box[3]+pad))
    crop=layer.crop(box);mask=crop.getchannel('A')
    for radius,strength in [(9,.12),(3.5,.24)]:
        halo=mask.filter(ImageFilter.GaussianBlur(radius*im.width/960*1.05)).point(lambda x:round(x*strength))
        im.paste((255,248,229),box[:2],halo)
    im.paste(crop,box[:2],mask)

def typography(p,t,s):
    for i,e in enumerate(story.CAPTIONS):
        if not e['start']<=t<e['end']:continue
        age=t-e['start'];enter=1 if i==0 else ease(age/.055)
        stop=15.5 if i==len(story.CAPTIONS)-1 else e['end']-.065
        alpha=enter*(1-ease((t-stop)/(e['end']-stop)))
        z=mix(.965,1.022,ease(age/.08)) if age<.08 else mix(1.022,1,ease((age-.08)/.11))
        z+=.022*max(story.hit(t,at,.32) for at in [e['accent'] for e in story.SYNC['swipes']]+[story.SYNC['phone']['contact']])
        for j,(lead,emphasis) in enumerate(e['lines']):
            spans=tuple((a,c) for a,c in [(lead,story.WHITE),(emphasis,story.COLORS[e['color']])] if a)
            src=text_sprite(spans,round(30*p.scale),True).copy()
            src=src.resize((round(src.width*z),round(src.height*z)),Image.Resampling.LANCZOS)
            src.putalpha(src.getchannel('A').point(lambda a:round(a*alpha)))
            y=(54 if len(e['lines'])==1 else 42+j*35)+2*(1-enter)
            x,y=p.p((480,y));p.im.paste(src,(round(x-src.width/2),round(y-src.height/2)),src)

def frame(t,width=1920,antialias=1):
    w=width*antialias;im=background(w).copy();p=ActorPainter(im);s=story.pose(t)
    story.wall_clock(Painter(im,.95,(160,-100)),s)
    art.table(p);composite_actor(im,s);art.phone(p,s);story.screen(p,s);art.bowl(p,s)
    story.action_marks(p,s)
    z=1+.10*ease((t-2.8)/.65)*(1-ease((t-9.7)/.65))
    scale=w/960;cx,cy=475*scale,355*scale
    im=im.transform(im.size,Image.Transform.AFFINE,(1/z,0,cx*(1-1/z),0,1/z,cy*(1-1/z)),Image.Resampling.BICUBIC)
    p=Painter(im);typography(p,t,s)
    story.information(Painter(im,1,(210,-104)),s)
    if antialias>1:im=im.resize((width,round(width*9/16)),Image.Resampling.LANCZOS)
    return im
