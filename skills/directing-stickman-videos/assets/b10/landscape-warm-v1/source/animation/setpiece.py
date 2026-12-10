"""Native 540 × 960 dining room; recurring authored white character.

Every pose and prop is evaluated from continuous time. Contact constraints,
rather than free arm keyframes, drive the phone release and two-handed lift.
"""
from functools import lru_cache
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from drawing import Painter, ease, mix, clamp, font
from poses import point, ik, limb
from scene_assets import head

FPS, DURATION = 60, 5.0
TORSO_LENGTH, UPPER_ARM, FOREARM = 102., 52., 58.
INK = '#574735'
CORE = '#f7f7f4'


class StagePainter(Painter):
    def __init__(self, im, zoom=1., offset=(0., 0.)):
        super().__init__(im, zoom, offset)
        self.scale = im.width / 540

    def clone(self, im):
        return StagePainter(im, self.zoom, self.offset)


def night_exterior(p):
    """A clipped outside world: atmosphere, distant roofs, street, near silhouettes."""
    layer=Image.new('RGB',p.im.size,'#101923');q=p.clone(layer)
    # The horizon lifts gently; no pale beige ground plane inside the night sky.
    for y in range(314,502):
        t=(y-314)/187
        c=tuple(round(a+(b-a)*t) for a,b in zip((14,23,36),(50,65,76)))
        q.rect((325,y,475,y+1),c)
    q.glow(441,346,28,'#b9ced5',.17)
    q.ellipse((435,340,447,352),'#d6ddd3')
    q.ellipse((438,342,440,344),'#a5b6bb',a=.35)
    for x,y in [(340,336),(372,351),(417,326),(465,374),(355,374)]:
        q.ellipse((x-.45,y-.45,x+.45,y+.45),'#bdcbd0',a=.55)
    q.path([('M',325,368),('C',348,360,362,373,383,366),
            ('C',400,362,410,364,425,361),('C',408,368,397,367,382,371),
            ('C',361,376,346,366,325,372)],'#728596',a=.09)
    q.path([('M',420,379),('C',439,373,456,385,475,378),
            ('L',475,383),('C',456,389,438,379,420,383)],'#728596',a=.08)
    # Far hillside and a low skyline share a blue atmospheric veil.
    q.path([('M',325,424),('C',347,409,359,418,379,409),
            ('C',403,399,415,411,435,405),('C',450,401,462,410,475,404),
            ('L',475,501),('L',325,501)],'#344550')
    for x,y,w,h in [(329,419,12,29),(348,407,16,43),(370,416,11,34),
                     (389,409,19,40),(413,401,12,50),(431,411,15,40),(453,414,18,39)]:
        q.rect((x,y,x+w,y+h),'#293945')
        q.poly([(x-1,y),(x+w*.53,y-5),(x+w+1,y)],'#24333e')
        for dx,dy in [(3,8),(w-5,20)]:
            q.rect((x+dx,y+dy,x+dx+1.7,y+dy+2.5),'#c5b282',a=.48)
    # A narrow street recedes between unequal houses rather than three icons.
    q.poly([(405,444),(413,444),(437,501),(369,501)],'#34434b')
    q.poly([(409,446),(410,446),(410,501),(400,501)],'#6a6f67',a=.28)
    q.poly([(327,445),(350,432),(375,446),(375,501),(327,501)],'#1c292f')
    q.poly([(325,446),(350,427),(379,444),(374,449),(350,434),(329,450)],'#101a22')
    q.poly([(372,451),(391,439),(405,449),(405,501),(372,501)],'#22313a')
    q.poly([(368,451),(391,435),(409,448),(405,453),(391,441),(373,455)],'#131f29')
    for x,y,c in [(340,453,'#ddb67c'),(359,455,'#aa9b75'),(382,457,'#d8bc87'),
                  (395,474,'#b49d72'),(342,480,'#bba578')]:
        q.glow(x+2,y+3,8,c,.12)
        q.rect((x,y,x+4,y+7),c)
        q.line([(x+2,y),(x+2,y+7)],'#413d32',.5)
    # Nearest building cuts into the view in almost black, with one warm room.
    q.poly([(437,432),(459,414),(475,424),(475,501),(437,501)],'#10191e')
    q.poly([(432,432),(459,408),(475,419),(475,428),(459,416),(439,437)],'#080f16')
    q.poly([(459,416),(475,428),(475,501),(459,501)],'#0b131a')
    q.rect((446,446,455,458),'#b28a57')
    q.rect((447,447,454,457),'#dfb77b')
    q.line([(450.5,447),(450.5,457)],'#3d3930',.8)
    q.line([(447,452),(454,452)],'#3d3930',.7)
    q.rect((447,474,454,485),'#1b292f')
    # Irregular foliage and branches at the nearest left edge anchor the depth.
    q.path([('M',331,501),('C',335,468,332,441,338,414),
            ('L',340,413),('C',338,447,341,475,338,501)],'#0a141a')
    for pts in [[(337,455),(326,438),(325,429)],[(337,439),(349,421),(352,419)],
                [(335,469),(325,454)],[(338,429),(331,416)]]:
        q.line(pts,'#0a141a',1.9,caps=True)
    for x,y,rx,ry in [(327,416,13,14),(341,409,12,13),(352,416,10,12),
                       (329,434,12,13),(345,428,12,13),(327,450,8,14)]:
        q.ellipse((x-rx,y-ry,x+rx,y+ry),'#101f24')
    # Glass reflections are restrained and remain within the opening.
    q.poly([(326,315),(339,315),(326,380)],'#a4bbc5',a=.045)
    q.line([(328,321),(350,321)],'#a4bbc5',.65,a=.16)
    box=tuple(round(v) for pt in ((325,314),(475,501)) for v in p.p(pt))
    p.im.paste(layer.crop(box),box[:2])


def window(p):
    # Deep reveal and a cast wall shadow make this an opening, not a wall print.
    p.rect((315,305,496,523),'#322923',radius=2,a=.27)
    p.rect((312,301,488,516),'#5d4936','#282723',1.5,2)
    p.rect((317,306,483,510),'#1c2426','#282723',1)
    p.rect((320,309,480,507),'#c1ad84','#262c2b',1)
    p.rect((323,312,477,504),'#111c24')
    night_exterior(p)
    p.rect((397,314,404,502),'#161e23')
    p.rect((397,314,401,502),'#c5ba9a','#594f3e',.6)
    p.line([(398,315),(398,500)],'#f0d6a2',.8,a=.65)
    p.rect((325,399,475,407),'#111a20')
    p.rect((325,399,475,403),'#c3b797','#594f3e',.65)
    p.line([(326,400),(474,400)],'#e4cea5',.7,a=.65)
    p.rect((308,515,493,523),'#352d26',a=.6)
    p.rect((310,506,491,516),'#ccb389','#342f28',1.2,1)
    p.line([(313,507),(489,507)],'#f2dba8',1.2)
    p.line([(303,295),(496,295)],'#785a3e',3,caps=True)
    for x in (303,496):
        p.ellipse((x-3,292,x+3,298),'#866348')
    p.path([('M',307,300),('L',335,300),('C',332,343,333,378,321,409),
            ('L',328,508),('L',302,513),('L',304,300)],'#a56452','#49362e',1.1)
    p.path([('M',469,300),('L',492,300),('L',497,512),('L',472,508),
            ('L',480,407),('C',467,376,473,336,469,300)],'#955541','#49332c',1.1)
    p.path([('M',327,301),('L',335,300),('C',332,343,333,378,321,409),
            ('L',328,508),('L',318,509),('L',315,410),('C',326,372,325,335,327,301)],'#5c3831',a=.58)
    p.path([('M',469,301),('L',477,301),('C',480,340,474,379,485,408),
            ('L',480,509),('L',472,508),('L',480,407),('C',467,376,473,336,469,301)],'#4d302c',a=.63)
    for x in (309,316,324):
        p.path([('M',x,304),('C',x-1,346,x+2,380,x-3,410)],stroke='#df9672',width=.8,a=.42)
    for x in (478,485,490):
        p.path([('M',x,304),('C',x-3,345,x,379,x+2,409)],stroke='#d58b65',width=.8,a=.4)
    p.line([(303,410),(322,407)],'#dfb37b',3)
    p.line([(478,407),(496,411)],'#dfb37b',3)


def plant(p):
    p.ellipse((29,818,105,833),'#172021',a=.32)
    for x,y,dx in [(65,757,-19),(62,737,21),(60,779,-26),(64,707,11),(64,770,27)]:
        p.line([(65,811),(x,y)],'#263a2d',1.6)
        p.path([('M',x,y+10),('C',x+dx*1.5,y+2,x+dx*1.3,y-19,x+dx,y-23),
                ('C',x,y-20,x-3,y-3,x,y+10)], '#344b36', '#1c2d25', .7)
        p.path([('M',x,y+4),('L',x+dx*.65,y-12)],stroke='#79845a',width=.7,a=.4)
    p.poly([(45,794),(84,794),(78,824),(51,824)],'#875238','#342e26',1)
    p.poly([(69,799),(84,799),(78,824),(66,824)],'#4e392d',a=.62)
    p.rect((42,792,87,799),'#ac7551','#3d3329',1,2)


def room_lighting(im):
    """Broad light falloff, keeping the drawn paper palette and the outside sky."""
    a=np.asarray(im).astype(np.float32)
    x=np.linspace(0,1,im.width,dtype=np.float32)[None,:]
    y=np.linspace(0,1,im.height,dtype=np.float32)[:,None]
    pool=np.exp(-((x-.49)/.42)**2-((y-.45)/.40)**2)
    sides=(np.abs(x-.49)/.57)**1.6
    lower=np.clip((y-.66)/.34,0,1)
    ceiling=np.exp(-y/.075)
    shade=np.clip(.075+.16*sides+.19*lower+.075*ceiling-.065*pool,0,.44)
    # Preserve the independently designed atmospheric distance outside the glass.
    x0,y0,x1,y1=(round(n*im.width/540) for n in (325,314,475,501))
    shade[y0:y1,x0:x1]=0
    a=a*(1-shade[:,:,None])+np.array([22,29,33],dtype=np.float32)*shade[:,:,None]
    return Image.fromarray(np.clip(a,0,255).astype(np.uint8))


@lru_cache(maxsize=3)
def background(width):
    im=Image.new('RGB',(width,round(width*16/9)),'#e7cf9e')
    p=StagePainter(im)
    # Wallpaper is an illustration material, not a moving grain filter.
    p.rect((0,0,540,770),'#ead4a7')
    for x in range(-8,541,33):
        p.rect((x,0,x+12,770),'#d5b579',a=.22)
        p.line([(x+15,0),(x+15,770)],'#f9e8c2',1,a=.5)
    for j,y in enumerate(range(48,735,78)):
        for x in range(20+(j%2)*38,540,77):
            for dx,dy in [(-3,0),(3,0),(0,-3),(0,3)]:
                p.ellipse((x+dx-1.7,y+dy-1.7,x+dx+1.7,y+dy+1.7),'#bc9471',a=.23)
            p.ellipse((x-1,y-1,x+1,y+1),'#9b8261',a=.21)
    # Framed picture and clock balance the large window.
    p.rect((54,315,151,397),'#9c7248',INK,1.5)
    p.rect((60,321,145,391),'#f0e1bb',INK,.7)
    p.rect((66,327,139,385),'#b1c7bc')
    p.ellipse((116,336,129,349),'#e8c478')
    p.path([('M',66,368),('C',89,351,112,362,139,368),('L',139,385),('L',66,385)],'#84976c')
    p.path([('M',66,379),('C',94,367,118,376,139,374),('L',139,385),('L',66,385)],'#6f855c')
    p.ellipse((72,428,127,483),'#92724f',INK,1.2)
    p.ellipse((77,433,122,478),'#f3e8cb',INK,.8)
    for a in range(0,360,30):
        r=math.radians(a);x=99.5+18*math.sin(r);y=455.5-18*math.cos(r)
        p.ellipse((x-.65,y-.65,x+.65,y+.65),'#88785a')
    p.line([(99.5,455.5),(91,460),(99.5,455.5),(112,449)],INK,1.6,caps=True)
    window(p)
    # Wainscot, skirting, floor and drawn wood joints.
    p.rect((0,674,540,774),'#b89564')
    for x in range(8,541,54):
        p.rect((x,687,x+37,757),'#b28c5a','#9d7c53',.8)
        p.line([(x+2,689),(x+35,689)],'#cfad78',.8)
    p.rect((0,671,540,682),'#d0ad79',INK,.8)
    p.rect((0,765,540,777),'#8d6b47',INK,1.2)
    p.rect((0,778,540,960),'#a87b50')
    for y in (801,837,879,927):
        p.line([(0,y),(540,y)],'#7e5d40',1,a=.65)
        p.line([(0,y+2),(540,y+2)],'#d4a46b',1,a=.33)
    for x in range(-100,700,90):
        p.line([(270+(x-270)*.65,778),(x,960)],'#86613f',.9,a=.5)
    for x,y in [(41,825),(153,900),(373,850),(455,939),(311,915)]:
        p.path([('M',x-18,y),('C',x-5,y-3,x+9,y+2,x+24,y-1)],stroke='#d2a369',width=.8,a=.4)
    # Furniture interrupts the light; connected floor shadows avoid a flat stage.
    p.poly([(155,784),(242,784),(279,854),(117,850)],'#202827',a=.11)
    p.poly([(430,774),(506,774),(527,810),(425,806)],'#252622',a=.16)
    # Sideboard with one vase and a folded cloth.
    p.ellipse((404,777,522,788),'#624e39',a=.16)
    p.rect((420,626,513,757),'#a47b4f',INK,1.3,2)
    p.rect((415,617,517,630),'#c19a65',INK,1.2,1)
    for x in (427,467):
        p.rect((x,639,x+37,749),'#b18958',INK,.7,1)
        p.ellipse((x+27,691,x+30,694),'#e8c99b',INK,.4)
    p.rect((425,757,434,777),'#76563b',INK,1)
    p.rect((496,757,505,777),'#76563b',INK,1)
    p.path([('M',448,613),('C',438,602,439,592,447,586),('L',448,576),
            ('L',459,576),('L',460,586),('C',470,598,465,608,460,613)],'#c1c29b',INK,.9)
    for x,y in [(451,552),(466,562),(438,563)]:
        p.path([('M',454,579),('C',456,569,x,570,x,y)],stroke='#6c7a51',width=1.1)
        for a in range(0,360,72):
            r=math.radians(a);dx=3.8*math.cos(r);dy=3.8*math.sin(r)
            p.ellipse((x+dx-3,y+dy-3,x+dx+3,y+dy+3),'#dcae6c',INK,.35)
        p.ellipse((x-1.4,y-1.4,x+1.4,y+1.4),'#876e44')
    plant(p)
    # Profile chair: the back is behind the spine, the seat meets the underside
    # of the horizontal thighs, and the shorter legs fit the actor's shins.
    p.ellipse((140,793,273,814),'#644f35',a=.17)
    p.ellipse((216,791,250,800),'#6e5437',a=.18)
    p.ellipse((236,796,270,805),'#6e5437',a=.18)
    p.poly([(148,620),(171,616),(179,722),(153,727)],'#78836a',INK,1.3)
    for x in (155,163):
        p.line([(x,626),(x+5,713)],'#58694e',.9)
    p.poly([(153,720),(246,718),(255,728),(158,734)],'#84916f',INK,1.25)
    p.poly([(157,734),(166,734),(161,804),(153,804)],'#726c50',INK,1.2)
    p.poly([(244,731),(253,731),(258,806),(250,806)],'#726c50',INK,1.2)
    # Pendant light: explicitly cast warm pool instead of a uniform yellow wash.
    p.glow(271,344,204,'#fff2bc',.09)
    p.line([(271,0),(271,236)],'#605748',2.1)
    p.poly([(249,236),(292,236),(311,275),(230,275)],'#bd9e65',INK,1.25)
    p.ellipse((230,269,311,281),'#f4dda0',INK,1)
    p.ellipse((250,272,291,278),'#fff1bb')
    p.line([(253,240),(287,240)],'#e0c690',1,a=.7)
    # Quiet paper texture, fixed seed and fixed position, no frame-to-frame flicker.
    a=np.asarray(im).astype(np.int16)
    rng=np.random.default_rng(120611)
    grain=rng.normal(0,.72,(im.height,im.width,1))
    yy,xx=np.mgrid[:im.height,:im.width]
    vignette=1-.047*((xx/im.width-.5)**2*2+(yy/im.height-.48)**2)
    a=np.clip((a+grain)*vignette[:,:,None],0,255).astype(np.uint8)
    im=room_lighting(Image.fromarray(a))
    return im


@lru_cache(maxsize=3)
def table_ground_shadow(width):
    scale=width/960*1.05
    patch=Image.new('RGBA',(round(302*scale),round(47*scale)))
    d=ImageDraw.Draw(patch)
    d.ellipse(tuple(round(n*scale) for n in (6,6,296,40)),fill=(18,25,27,77))
    return patch.filter(ImageFilter.GaussianBlur(3*scale))


def table(p):
    shadow=table_ground_shadow(p.im.width)
    p.im.paste(shadow,tuple(round(v) for v in p.p((224,823))),shadow)
    for x,yy in [(276,828),(480,847)]:
        p.poly([(x,655),(x+12,655),(x+8,yy),(x+1,yy)],'#51422f','#252924',1.3)
        p.line([(x+3,666),(x+4,yy-5)],'#b78c59',.9,a=.7)
    p.poly([(236,644),(509,644),(503,670),(240,670)],'#715033','#342c24',1.2)
    p.poly([(242,661),(504,657),(503,670),(243,670)],'#352e25',a=.66)
    p.poly([(236,629),(484,625),(511,649),(240,653)],'#cda36a',INK,1.3)
    p.line([(243,647),(502,644)],'#e2bd82',.8,a=.65)
    for x,y in [(284,638),(395,631),(464,643)]:
        p.path([('M',x-15,y),('C',x,y-2,x+9,y+2,x+24,y)],stroke='#ab8151',width=.75,a=.55)
    p.line([(241,654),(505,650)],'#ecc18a',1,a=.5)
    p.ellipse((264,634,362,651),'#876542',a=.15)
    p.ellipse((266,631,359,647),'#e4ddbf',INK,.9)
    p.ellipse((274,633,352,644),'#f4ebd1','#b6a68b',.6)
    # Small dinner details kept away from the moving arms and bowl.
    p.poly([(385,636),(414,634),(424,648),(394,651)],'#e8dfbb',INK,.65)
    for x in (393,402):
        p.line([(x,639),(x+5,647)],'#9f775a',.6,a=.5)
    p.line([(397,636),(405,647)],'#9b9b87',1.7,caps=True)
    p.ellipse((394,633,399,639),'#c2c1a4',INK,.5)
    p.line([(411,635),(419,646)],'#9b9b87',1.5,caps=True)
    p.ellipse((428,635,480,649),'#e9dfbd',INK,.7)
    p.path([('M',436,642),('C',435,628,451,624,464,631),('C',472,636,469,643,465,644),
            ('L',437,645)],'#bd8652',INK,.8)
    for x in (444,454,462):
        p.line([(x,632),(x-3,639)],'#e0b17a',1.4,caps=True)
    p.poly([(452,594),(475,594),(472,632),(455,632)],'#d4d9c4',INK,.8,a=.8)
    p.poly([(456,614),(472,614),(470,629),(458,629)],'#9db7b2',a=.8)
    p.line([(456,597),(458,609)],'#faf0ce',1.6,a=.8)
    p.ellipse((452,590,475,596),'#e4dfbf',INK,.65,a=.85)


def phone_transform(s,a,b):
    # Front/back flip around the handset's own long axis; orientation and
    # foreshortening remain shared by geometry and grip point.
    face=math.cos(math.pi*s['flip'])
    xx=a*face; yy=b
    q=math.radians(s['phone_angle'])
    x=xx*math.cos(q)-yy*math.sin(q)
    y=(xx*math.sin(q)+yy*math.cos(q))*s['phone_squash']
    return s['phone'][0]+x,s['phone'][1]+y


def pose(t):
    lower=ease((t-.82)/.83)
    reach=ease((t-1.96)/.74)
    lift=ease((t-2.88)/.97)
    settle=math.sin(math.pi*clamp((t-3.85)/.4))*.45 if t>3.85 else 0
    # Pelvis and feet stay on their supports. A fixed-length torso rotates at
    # the seated hip; it never stretches to meet a remote hand target.
    hip=(190.,708.)
    angle=mix(-86,-64,reach)
    angle=mix(angle,-77.5,lift)+.20*math.sin(t*2.5)+settle
    rad=math.radians(angle)
    shoulder=(hip[0]+TORSO_LENGTH*math.cos(rad),hip[1]+TORSO_LENGTH*math.sin(rad))
    head_angle=math.radians(angle-8-6*reach*(1-lift))
    hd=(shoulder[0]+44*math.cos(head_angle),shoulder[1]+44*math.sin(head_angle))
    nod=1.1*math.sin(math.pi*clamp((t-.2)/.55)) if t<.75 else 0
    hd=(hd[0]+nod,hd[1]+nod*.5)
    bowl=point((312,623),(287,600),lift)
    s=dict(phone=point((270,573),(266,641.2),lower),
           phone_angle=mix(7,90,lower),phone_squash=mix(1,.29,lower),flip=lower)
    grip=phone_transform(s,-5.5,16)
    release=ease((t-1.73)/.23)
    hand=point(grip,(266,615),release)
    farhand=(279,620)
    # Hands reach before the prop moves. There is an 0.18s contact hold.
    hand=point(hand,(285,637),reach)
    # The other hand already rests at the table edge. A small forward reach
    # reads more naturally than folding it from the lap past the chest.
    farhand=point(farhand,(339,637),reach)
    if t>=2.7:
        hand=(bowl[0]-27,bowl[1]+14)
        farhand=(bowl[0]+27,bowl[1]+14)
    elbow=ik(shoulder,hand,UPPER_ARM,FOREARM,1)
    farshoulder=(shoulder[0]-3,shoulder[1]+2)
    farelbow=ik(farshoulder,farhand,UPPER_ARM,FOREARM,1)
    s.update(t=t,hip=hip,shoulder=shoulder,farshoulder=farshoulder,head=hd,
             neck=point(hd,shoulder,.73),hand=hand,elbow=elbow,
             farhand=farhand,farelbow=farelbow,bowl=bowl,
             foot=(248,792),farfoot=(228,788),knee=(248,710),farknee=(228,708),
             lift=lift,reach=reach,phone_contact=t>=1.65,phone_released=t>=1.96,
             bowl_contact=t>=2.7)
    return s


def actor_layer(size,s,part='whole'):
    im=Image.new('RGBA',size);p=StagePainter(im)
    # Composite one silhouette before applying the edge/glow. Separate glowing
    # pieces previously drew seams across shoulders and made the body look cut up.
    limb(p,[s['farshoulder'],s['farelbow'],s['farhand']],[7.1,7.1,6.3],CORE)
    limb(p,[s['hip'],s['farknee'],s['farfoot']],[10.1,8.5,7.6],CORE)
    limb(p,[s['hip'],s['knee'],s['foot']],[10.8,9.1,8],CORE)
    for x,y in (s['farfoot'],s['foot']):
        p.path([('M',x-7,y-3),('Q',x+3,y-3,x+7,y),
                ('Q',x+17,y+1,x+18,y+7),('Q',x+18,y+9,x+14,y+9),
                ('L',x-7,y+9),('Q',x-11,y+5,x-7,y-3)],CORE)
    limb(p,[s['neck'],s['shoulder'],s['hip']],[8.8,10.5,10.8],CORE,rounding=.18)
    limb(p,[s['shoulder'],s['elbow'],s['hand']],[7.8,7.5,6.7],CORE)
    head(p,*s['head'],33.5,CORE,tilt=mix(3,-2,s['lift']))
    return im


def composite_actor(im,layer):
    box=layer.getbbox()
    if box is None:return
    pad=round(im.width/540*20)
    box=(max(0,box[0]-pad),max(0,box[1]-pad),min(im.width,box[2]+pad),min(im.height,box[3]+pad))
    crop=layer.crop(box);mask=crop.getchannel('A');scale=im.width/540
    # Neutral soft-white core with a restrained warm-white halo. No green cast.
    for radius,strength in [(9,.12),(3.5,.24)]:
        halo=mask.filter(ImageFilter.GaussianBlur(radius*scale)).point(lambda x:round(x*strength))
        im.paste((255,248,229),box[:2],halo)
    expanded=mask.filter(ImageFilter.MaxFilter(2*max(1,round(scale*.55))+1))
    outline=ImageChops.subtract(expanded,mask).point(lambda x:round(x*.30))
    im.paste((117,110,100),box[:2],outline)
    im.paste(crop,box[:2],mask)


def phone(p,s):
    pts=[]
    # Rounded corners in local coordinates before perspective transform.
    for cx,cy,start in [(7,-18,-90),(7,18,0),(-7,18,90),(-7,-18,180)]:
        for i in range(7):
            a=math.radians(start+i*90/6)
            pts.append(phone_transform(s,cx+4*math.cos(a),cy+4*math.sin(a)))
    if s['phone_contact']:
        p.ellipse((241,641,292,647),'#715636',a=.22)
    p.poly(pts,'#343b39' if s['flip']>.5 else '#202c32','#28302c',1.05)
    def poly(coords,c):p.poly([phone_transform(s,*pt) for pt in coords],c)
    if s['flip']<.49:
        poly([(-7,-16),(7,-16),(7,14),(-7,14)],'#a7c2ca')
        lit=ease((s['t']-.23)/.10)
        if lit:
            poly([(-7,-16),(7,-16),(7,14),(-7,14)],'#b7d4dc')
            poly([(-5,-5),(5,-5),(5,5),(-5,5)],'#e3ead7')
            poly([(-3,-2),(3,-2),(3,-.5),(-3,-.5)],'#82a6a6')
            poly([(-3,1),(1,1),(1,2),(-3,2)],'#a9c0b6')
    elif s['flip']>.51:
        poly([(-8,-17),(-3,-17),(-3,-12),(-8,-12)],'#202a2b')
        poly([(-6.5,-15.5),(-4.7,-15.5),(-4.7,-13.7),(-6.5,-13.7)],'#7d8d84')


def bowl(p,s):
    x,y=s['bowl']
    if s['lift']<1:
        p.ellipse((x-32,y+20,x+32,y+25),'#6d5739',a=.13*(1-s['lift']))
    p.path([('M',x-35,y),('C',x-31,y+14,x-25,y+22,x-12,y+24),
            ('L',x+13,y+24),('C',x+26,y+21,x+31,y+14,x+35,y)],
           '#b6c1a1',INK,.95)
    p.path([('M',x-29,y+7),('C',x-24,y+17,x-19,y+20,x-10,y+21)],
           stroke='#dbe1c0',width=2,a=.65)
    p.ellipse((x-35,y-8,x+35,y+8),'#dce1bd',INK,1)
    p.ellipse((x-29,y-4.5,x+29,y+5),'#bf864b','#9a784b',.65)
    for dx,dy in [(-15,-1),(4,1),(17,0),(-3,-2)]:
        p.ellipse((x+dx-2,y+dy-1,x+dx+2,y+dy+1),'#d7b272')
    for dx,dy in [(-9,1),(10,-1),(20,2)]:
        p.line([(x+dx-2,y+dy),(x+dx+2,y+dy+1)],'#658354',1.4,caps=True)
    # Two continuously drifting steam wisps. No repeated opacity pops.
    for i,dx in enumerate((-12,9)):
        ph=s['t']*2.1+i*1.3
        sway=2.2*math.sin(ph)
        p.path([('M',x+dx,y-11),('C',x+dx-5+sway,y-20,x+dx+8+sway,y-29,x+dx+1,y-39),
                ('C',x+dx-6,y-46,x+dx+2,y-52,x+dx+4,y-57)],
               stroke='#f9efcf',width=1.6,a=(.32+.08*math.sin(ph))*s.get('heat',1.))


def frame(t,width=1080,antialias=2):
    im=background(width*antialias).copy();p=StagePainter(im);s=pose(t)
    table(p)
    composite_actor(im,actor_layer(im.size,s))
    phone(p,s)
    bowl(p,s)
    if antialias>1:
        im=im.resize((width,round(width*16/9)),Image.Resampling.LANCZOS)
    return im
