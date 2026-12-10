"""An authored B10 balcony story. Coordinates are native 540 x 960.

The shared approved B10 silhouette and joint interpolation are reused; the
location, whole-body poses, contact ownership, props and story are new.
"""
import math
import sys
from pathlib import Path
from functools import lru_cache

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'common'))
from drawing import Painter, caption, text_sprite, color, clamp, ease, mix, WHITE, GOLD
from typography import draw_titles, CARDS
from actor import composite_actor
from poses import point, limb, ik
from actor import THIGH, SHIN
from performance import aimed, sample

FPS, DURATION = 60, 18
FEET = ((218, 818), (248, 818))
TIME_START, DAY_SECONDS, TIME_END = 10.55, 1.05, 13.70
TIME_CARD = (180, 262, 493, 336)


def time_passage(t):
    """One shared calendar controls two nights, three dates and the plant beat.

    Night has a readable hold, followed by dawn before the next date appears.
    Day 3 stays in daylight; there is no endless bright/dark oscillation.
    """
    elapsed = max(0, t-TIME_START)
    day = min(3, 1+int(elapsed/DAY_SECONDS))
    phase = (elapsed/DAY_SECONDS) % 1
    night = 0 if day == 3 else ease((phase-.12)/.22)*(1-ease((phase-.67)/.31))
    return day, phase, night


def key(hip=(230, 675), torso=-84, hand=(291, 590), far=(300, 615), head=9):
    return aimed(hip, torso, hand, far, FEET, head=head, bend=(1, 1))


# Keyframes are complete support/torso/head/arm poses, not free wrist tweens.
KEYS = [
    # A real aborted reach: eyes/head lead, the seed comes back, knees take weight.
    (0, key((229, 680), -86, (298, 602), (295, 633), 22)),
    (.38, key((220, 682), -98, (275, 586), (286, 637), 26)),
    (.83, key((220, 682), -98, (275, 586), (286, 637), 26)),
    (1.28, key((231, 680), -84, (312, 596), (295, 637), 28)),
    (1.56, key((231, 680), -84, (312, 596), (295, 637), 28)),
    (2.02, key((217, 683), -98, (281, 593), (285, 638), 26)),
    (2.34, key((217, 683), -98, (281, 593), (285, 638), 26)),
    (2.76, key((227, 688), -86, (299, 607), (294, 640), 31)),
    (2.93, key((227, 688), -86, (299, 607), (294, 640), 31)),
    # Commit briskly, then let seed flight and pressure read before recovering.
    (3.35, key((247, 679), -77, (343, 591), (299, 638), 26)),
    (4.10, key((249, 680), -75, (343, 591), (299, 638), 25)),
    (4.38, key((249, 680), -75, (343, 591), (299, 638), 31)),
    (4.65, key((252, 682), -73, (350, 606), (300, 641), 33)),
    (4.80, key((252, 683), -73, (350, 615), (300, 641), 33)),
    (4.96, key((252, 683), -73, (350, 615), (300, 641), 33)),
    (5.20, key((242, 681), -81, (321, 600), (307, 645), 22)),
    (5.50, key((232, 683), -89, (273, 641), (310, 650), 24)),
    (5.65, key((232, 683), -89, (268, 644), (310, 650), 24)),
    (5.98, key((226, 685), -92, (255, 637), (221, 682), 26)),
    (6.40, key((226, 685), -92, (255, 637), (221, 682), 26)),
    (6.62, key((224, 688), -91, (255, 637), (220, 683), 26)),
    # The lift is led by legs/shoulder; the can is not an independently floating prop.
    (6.92, key((232, 680), -85, (264, 609), (220, 682), 14)),
    (7.15, key((238, 680), -80, (285, 591), (222, 682), 8)),
    (7.40, key((238, 680), -80, (285, 591), (222, 682), 8)),
    (8.10, key((241, 682), -79, (286, 592), (225, 683), 11)),
    (8.92, key((238, 680), -80, (285, 591), (222, 682), 8)),
    (9.25, key((232, 683), -85, (274, 605), (220, 683), 16)),
    (9.75, key((226, 685), -92, (255, 637), (220, 682), 26)),
    (10.05, key((226, 685), -92, (255, 637), (220, 682), 26)),
    # Release, uncoil, look away and then inspect: time changes the performance too.
    (10.38, key((220, 680), -98, (231, 683), (207, 683), 33)),
    (10.82, key((220, 679), -98, (231, 683), (207, 683), 0)),
    (11.28, key((224, 683), -89, (244, 686), (211, 683), 31)),
    (11.55, key((224, 683), -89, (244, 686), (211, 683), 31)),
    (12.00, key((238, 692), -74, (305, 670), (225, 690), 35)),
    (12.50, key((238, 692), -74, (305, 670), (225, 690), 35)),
    (12.78, key((225, 684), -94, (270, 660), (213, 685), 27)),
    (13.02, key((225, 684), -94, (270, 660), (213, 685), 27)),
    (13.40, key((238, 690), -76, (305, 670), (225, 688), 28)),
    (13.85, key((238, 690), -76, (305, 670), (225, 688), 28)),
    # A gentle leaf touch has a target; the arm subsequently returns to rest.
    (14.18, key((234, 681), -82, (300, 623), (221, 684), 23)),
    (14.65, key((238, 684), -77, (326, 574), (225, 687), 23)),
    (15.12, key((238, 684), -77, (326, 574), (225, 687), 23)),
    (15.62, key((230, 682), -87, (283, 648), (219, 685), 21)),
    (16.10, key((226, 680), -93, (240, 684), (213, 683), 24)),
    (16.72, key((226, 680), -93, (240, 684), (213, 683), 32)),
    (17.12, key((226, 680), -93, (240, 684), (213, 683), 18)),
    (18, key((226, 680), -93, (240, 684), (213, 683), 18)),
]


def support_step(t, start, end, x0, x1):
    """One deliberate step, with grounded toe/heel pivots and airborne clearance.

    Actor feet use ankle coordinates and a sole at y+9. The pivot is an actual
    sole point in local foot space, rather than rotating the whole foot in air.
    """
    q=clamp((t-start)/(end-start))
    forward=x1>x0
    off=(14,9) if forward else (-7,9)
    land=(-7,9) if forward else (14,9)
    off_pitch=12 if forward else -10
    land_pitch=-8 if forward else 8

    def pivot(x, local, pitch):
        a=math.radians(pitch);dx,dy=local
        return (x+dx-(dx*math.cos(a)-dy*math.sin(a)),
                827-(dx*math.sin(a)+dy*math.cos(a)))

    if q<.18:
        pitch=off_pitch*ease(q/.18)
        return pivot(x0,off,pitch),pitch
    if q>.82:
        pitch=land_pitch*(1-ease((q-.82)/.18))
        return pivot(x1,land,pitch),pitch
    u=(q-.18)/.64
    a=pivot(x0,off,off_pitch);b=pivot(x1,land,land_pitch)
    return (mix(a[0],b[0],ease(u)),mix(a[1],b[1],ease(u))-12*math.sin(math.pi*u)),mix(off_pitch,land_pitch,ease(u))


def state(t):
    s = sample(t, KEYS)
    # Advance toward the pot; later step back only after the can is supported.
    if t<2.76:
        foot,pitch=FEET[1],0
    elif t<3.35:
        foot,pitch=support_step(t,2.76,3.35,248,276)
    elif t<10.05:
        foot,pitch=(276,818),0
    elif t<10.48:
        foot,pitch=support_step(t,10.05,10.48,276,248)
    else:
        foot,pitch=FEET[1],0
    if not abs(THIGH-SHIN)+.01 < math.dist(s['hip'],foot) < THIGH+SHIN-.01:
        raise ValueError(f'Unreachable support step at {t}: {s["hip"]} -> {foot}')
    s['farfoot']=foot;s['farfoot_pitch']=pitch
    s['farknee']=ik(s['hip'],foot,THIGH,SHIN,-1)
    # The can is rigidly bound to the drawn palm until it rests on the table.
    held = 6.4 <= t < 10.05
    tilt = 0
    if held:
        tilt = 16 * ease((t - 7.15) / .25) * (1 - ease((t - 8.92) / .33))
        grip = s['hand']
    else:
        grip = (255, 637)
    s.update(can_grip=grip, can_tilt=tilt, can_held=held)
    s['packet_grip'] = s['farhand'] if t < 5.65 else (310, 650)
    s['soil_wet'] = ease((t - 7.4) / 1.3)
    return s


def leaf(p, x, y, dx, dy, fill, a=1):
    p.path([('M', x, y), ('Q', x + dx*.06 - dy*.32, y + dy*.06 + dx*.32, x+dx, y+dy),
            ('Q', x + dx*.60 + dy*.27, y + dy*.60 - dx*.27, x, y)], fill, a=a)
    p.line([(x,y), (x+dx*.83,y+dy*.83)], '#76947a', .65, a=a*.65)


def tree(p, x, y, scale, a=.8):
    p.line([(x,y),(x+3*scale,y-90*scale)], '#637969', 4*scale, a)
    for dx,dy,r in [(-18,-56,24),(16,-67,27),(-7,-94,23),(30,-38,19)]:
        p.ellipse((x+(dx-r)*scale,y+(dy-r)*scale,x+(dx+r)*scale,y+(dy+r)*scale), '#78937b', a=a)


@lru_cache(maxsize=3)
def backdrop(width):
    h = round(width*16/9)
    yy = np.linspace(0,1,h)[:,None,None]
    top=np.array([112,139,124]);bot=np.array([168,174,143])
    arr=np.repeat(top[None,None,:]*(1-yy)+bot[None,None,:]*yy,width,axis=1)
    noise=np.random.default_rng(52).normal(0,.70,(h,width,1))
    im=Image.fromarray(np.uint8(np.clip(arr+noise,0,255)))
    p=Painter(im)
    # Quiet panel texture continues behind the caption, with no dark header box.
    for x in range(18,540,45):
        p.line([(x,0),(x,819)],'#c5cfb4',.7,.10)
        p.line([(x+2,0),(x+2,819)],'#526a5d',.6,.13)
    p.rect((25,242,515,652),'#617b68',radius=15)
    p.rect((37,253,503,637),'#b5c4ac',radius=11)
    p.rect((45,263,495,626),'#c8d6bd',radius=5)
    # Distant skyline and garden establish a complete space, at low contrast.
    for x,y,w in [(52,504,45),(114,492,29),(166,525,53),(254,497,55),(334,511,42),(410,478,76)]:
        p.rect((x,y,x+w,613),'#a7b5a0')
        for j in range(2):
            p.rect((x+8+j*13,y+13,x+14+j*13,y+21),'#c5cbb0',a=.62)
    tree(p,95,620,.9,.76);tree(p,452,625,1.04,.67)
    p.poly([(45,591),(137,563),(228,594),(344,558),(495,588),(495,626),(45,626)],'#80977b',a=.78)
    p.rect((35,619,507,632),'#738875')
    p.line([(270,260),(270,623)],'#6c846f',6)
    p.line([(46,428),(494,428)],'#798d77',4)
    p.line([(46,430),(494,430)],'#d0d4b7',.7,.7)
    p.rect((24,633,517,646),'#b0b391',stroke='#6e816a',width=2)
    # Window reveal and a single folded linen curtain.
    p.poly([(43,262),(58,263),(58,618),(46,624)],'#dce0c5',a=.32)
    p.path([('M',470,253),('L',500,253),('L',500,609),('Q',480,599,464,613),('Q',477,452,470,253)],'#a3af8d')
    for x in (476,485,495):
        p.path([('M',x,259),('Q',x+9,435,x-1,603)],stroke='#677f68',width=1,a=.28)
    # Tiny ceramic vase and trailing ivy remain behind the story prop.
    p.path([('M',67,614),('L',61,586),('L',89,586),('L',84,614)],'#967963',stroke='#776b55',width=1)
    for dx,dy in [(-8,-39),(13,-48),(1,-61)]:
        p.line([(75,585),(75+dx,585+dy)],'#5d795d',1.5)
        leaf(p,75+dx,585+dy,dx*.6+13,-12,'#638662')
    p.line([(74,589),(59,636),(65,661)],'#57745a',1.5)
    for y in (613,635,652):leaf(p,62,y,-15,-7,'#718f65')
    # A low ledge, baseboards and warm terracotta floor anchor the actor's feet.
    p.rect((0,757,540,819),'#809079')
    p.line([(0,765),(540,765)],'#9ea989',2)
    p.rect((0,811,540,823),'#5f745f')
    p.rect((0,823,540,960),'#b39c7a')
    for y in (839,872,914,959):
        p.line([(0,y),(540,y)],'#8d8469',1.4,.7)
    for x in range(-220,800,85):
        p.line([(270+(x-270)*.68,823),(x,960)],'#8f8568',1.2,.7)
    p.poly([(0,835),(182,823),(443,960),(255,960)],'#cfbd92',a=.2)
    return im


def atmosphere(im,t):
    p=Painter(im)
    active = TIME_START <= t < TIME_END
    day, phase, night = time_passage(t)
    if active:
        # Only the outdoors darkens: the white actor and working props remain
        # legible, with two finite dusk/night/dawn transitions, not a flash loop.
        p.rect((45,263,495,619),'#172d40',a=.73*night)
        # Recognizable lit windows reinforce that the outdoor state is night.
        for x,y in ((60,520),(135,509),(272,514),(353,529),(428,495),(454,508)):
            p.rect((x,y,x+6,y+8),'#edd49a',a=.70*night)
        for x,y in ((154,382),(248,362),(350,398),(408,346)):
            p.ellipse((x-1.1,y-1.1,x+1.1,y+1.1),'#e2e4d2',a=.78*night)
    sunx=83+102*ease(min(t/12,1))
    suny=326-12*math.sin(t*.3)
    if not active:
        p.glow(sunx,suny,50,'#eadcb0',.08)
        p.ellipse((sunx-18,suny-18,sunx+18,suny+18),'#e3d7ac',a=.6)
    # Slow cloud movement is an environmental cue, not the main performance.
    for x,y,sc in [(125,355,.8),(374,302,1.1)]:
        xx=x+11*math.sin(t*.15+x)
        p.path([('M',xx-25*sc,y),('Q',xx-20*sc,y-17*sc,xx-5*sc,y-12*sc),
                ('Q',xx+9*sc,y-31*sc,xx+24*sc,y-10*sc),('Q',xx+44*sc,y-8*sc,xx+38*sc,y+2*sc),
                ('L',xx-25*sc,y)],'#e1e6ce',a=.38*(1-.70*night) if active else .38)
    if active:
        # A large sun / crescent occupies the clear area left of the calendar,
        # above the actor. Both use the same night state as the window lighting.
        cx,cy=213,457
        icon_alpha=ease((t-TIME_START)/.10)*(1-ease((t-(TIME_END-.13))/.13))
        sun_alpha=(1-ease((night-.12)/.50))*icon_alpha
        moon_alpha=ease((night-.27)/.45)*icon_alpha
        p.glow(cx,cy,36,'#f3d587',.10*sun_alpha)
        p.ellipse((cx-17,cy-17,cx+17,cy+17),'#efcf7f',a=sun_alpha)
        for k in range(8):
            a=k*math.pi/4
            p.line([(cx+22*math.cos(a),cy+22*math.sin(a)),
                    (cx+27*math.cos(a),cy+27*math.sin(a))],
                   '#efcf7f',1.7,sun_alpha,caps=True)
        p.path([('M',cx+8,cy-21),
                ('C',cx-15,cy-26,cx-30,cy-2,cx-15,cy+16),
                ('C',cx-4,cy+31,cx+21,cy+21,cx+22,cy+5),
                ('C',cx+2,cy+17,cx-12,cy-6,cx+8,cy-21)],
               '#eee8c8',a=moon_alpha)
    p.poly([(55,439),(205,438),(430,818),(254,818)],'#f7e6b6',a=.042+.025*ease((t-13.3)/1.5))


def draw_time_card(im,t):
    """Screen-space date, 2.7x the old type size, with explicit three-day order."""
    if not TIME_START <= t < TIME_END:
        return
    day,phase,night=time_passage(t)
    age=t-TIME_START
    opacity=ease(age/.10)*(1-ease((t-(TIME_END-.13))/.13))
    layer=Image.new('RGBA',im.size)
    p=Painter(layer)
    y_shift=6*(1-ease(age/.14))
    x0,y0,x1,y1=TIME_CARD
    p.rect((x0,y0+y_shift,x1,y1+y_shift),'#365847',
           stroke='#98ad8b',width=.8,radius=12,a=.96)
    local_age=t-(TIME_START+(day-1)*DAY_SECONDS)
    z=mix(1.035,1,ease(local_age/.16))
    text=text_sprite((('DAY ',WHITE),(str(day),'#f1cc78')),round(46*p.scale),False)
    text=text.resize((round(text.width*z),round(text.height*z)),Image.Resampling.LANCZOS)
    px,py=p.p((336.5,293+y_shift+3*(1-ease(local_age/.13))))
    layer.paste(text,(round(px-text.width/2),round(py-text.height/2)),text)
    # Three permanent slots make progress legible even during a date change.
    for i in range(3):
        x=220+i*81
        p.rect((x,323+y_shift,x+70,327+y_shift),'#91a88d',radius=2,a=.42)
        if i<day:
            p.rect((x,323+y_shift,x+70,327+y_shift),'#edcb7d',radius=2)
    if opacity<.999:
        layer.putalpha(layer.getchannel('A').point(lambda v:round(v*opacity)))
    im.paste(layer,(0,0),layer)


def bench(im):
    p=Painter(im)
    p.ellipse((259,800,513,839),'#4d5e4c',a=.17)
    p.rect((275,685,288,830),'#795f47',stroke='#64523d',width=1)
    p.rect((473,685,486,830),'#795f47',stroke='#64523d',width=1)
    p.rect((281,772,483,782),'#82664b')
    p.rect((263,675,505,690),'#806346',stroke='#5e503b',width=1.4)
    p.poly([(263,675),(274,664),(501,664),(505,675)],'#ba9769',stroke='#705c42',width=1)
    for x in (280,317,365,410,464):p.line([(x,666),(x+31,672)],'#e3c391',.8,.24)
    p.path([('M',270,679),('C',336,676,375,684,500,680)],stroke='#c29f71',width=.8,a=.28)


def pot(im,t,s):
    p=Painter(im)
    p.ellipse((313,667,394,681),'#584f39',a=.2)
    p.path([('M',315,615),('L',325,671),('Q',351,680,378,671),('L',388,615)],'#b97552',stroke='#865f43',width=1.5)
    p.poly([(319,621),(328,668),(339,672),(332,621)],'#cf956b',a=.42)
    p.path([('M',377,620),('L',369,673),('Q',375,673,378,670),('L',386,620)],'#805e43',a=.26)
    p.ellipse((312,607,390,627),'#d29a70',stroke='#936b4c',width=1.4)
    p.ellipse((320,611,382,622),'#624c36')
    if s['soil_wet']:
        p.ellipse((325,612,378,621),'#37392c',a=.68*s['soil_wet'])
    for i in range(15):
        x=325+(i*17)%52;y=614+(i*11)%5
        p.ellipse((x,y,x+1.5,y+1),'#b29b65',a=.55)
    # The seed is visible during its fall and on the soil before the press.
    if 4.1<=t<4.8:
        q=clamp((t-4.1)/.22)
        x=mix(348,350,q);y=mix(587,616,q*q)
        p.ellipse((x-2.2,y-1.7,x+2.2,y+1.7),'#e5c181',stroke='#8f7349',width=.6)
    # Light cycles and day labels disambiguate growth from instant magic.
    grow=ease((t-11.55)/2.5)
    if grow>0:
        tip=(351+3*math.sin(t*1.3)*grow,617-59*grow)
        p.path([('M',351,617),('Q',342,592,tip[0],tip[1])],stroke='#5d794a',width=3)
        leaf(p,350,617-35*grow,-29*grow,-14*grow,'#67945b')
        leaf(p,tip[0],tip[1]+11*grow,29*grow,-18*grow,'#7da963')
        if grow>.6:leaf(p,349,584, -14*(grow-.6)/.4,-21*(grow-.6)/.4,'#86ab67')


def packet(im,s,t):
    p=Painter(im)
    x,y=s['packet_grip'];y+=3
    # The package is one local object with a single palm/bench ownership change.
    p.path([('M',x-15,y-21),('L',x+14,y-21),('L',x+16,y+22),('L',x-15,y+22)],'#e3d5ab',stroke='#8c9675',width=1)
    p.rect((x-13,y-16,x+12,y-8),'#6c8562')
    p.line([(x,y+12),(x,y-2)],'#78935f',1.5)
    leaf(p,x,y+6,-9,-5,'#75955f');leaf(p,x,y+1,9,-5,'#75955f')
    p.line([(x-11,y+18),(x+12,y+18)],'#ada680',.8)


def can_transform(s,xy):
    a=math.radians(s['can_tilt']);x,y=xy
    # Palm anchor (-25,-10) is fixed in can-local space.
    x+=25;y+=10
    return (s['can_grip'][0]+x*math.cos(a)-y*math.sin(a),
            s['can_grip'][1]+x*math.sin(a)+y*math.cos(a))


def watering_can(im,s):
    p=Painter(im)
    tr=lambda pts:[can_transform(s,pt) for pt in pts]
    p.line(tr([(-21,-13),(-37,-20),(-44,-5),(-35,10),(-21,6)]),'#597c74',5,caps=True)
    p.poly(tr([(-21,-8),(18,-8),(21,26),(-20,26)]),'#719a8d',stroke='#446f66',width=1.1)
    p.poly(tr([(15,-4),(38,-35),(49,-33),(49,-27),(19,11)]),'#7aa393',stroke='#446f66',width=1)
    p.poly(tr([(-16,-5),(-7,-5),(-7,22),(-17,22)]),'#a1b4a0',a=.4)
    p.line(tr([(-19,-9),(18,-9)]),'#b3c3ad',2)
    p.poly(tr([(45,-35),(52,-34),(51,-26),(45,-28)]),'#567c70')


def water(im,s,t):
    if not 7.4<=t<8.92:return
    p=Painter(im);start=can_transform(s,(50,-28));end=(351,617)
    for i in range(3):
        dx=(i-1)*2
        p.path([('M',start[0]+dx,start[1]),('Q',start[0]+dx+4,(start[1]+end[1])/2,end[0]+dx,end[1])],stroke='#c0d5b5',width=.8,a=.85)
    for i in range(4):
        ph=(t*3.5+i*.23)%1
        q=ph*ph
        x=mix(start[0],end[0]+(i-1.5)*2.5,ph)
        y=mix(start[1],end[1],q)
        p.ellipse((x-1,y-1.7,x+1,y+1.7),'#e2e9d2',a=.8)
    for i in (-1,1):
        p.line([(351,616),(351+i*5,612)],'#c0d5b5',.8,.6)


def camera(t):
    """Authored shot sizes. Centers are WORLD centers mapped to screen (270,480).

    Inserts retain shoulder, elbow, hand, object and the established left/right
    direction. Cuts precede/ follow complete contact events, never hide them.
    """
    if t < 3.50:
        # Opening: a clearly readable full figure; one small decision push.
        return 1.34+.10*ease((t-2.34)/.59),(292,558)
    if t < 5.50:
        return 2.06,(307,570)  # seed, falling trajectory and gentle soil press
    if t < 7.08:
        return 1.48,(292,568)  # packet rests, hand transfers, legs lead can lift
    if t < 10.50:
        # Pour is held steady. A finite pull-back reveals the supported set-down.
        q=ease((t-9.08)/.6)
        return mix(1.86,1.40,q),(mix(307,291,q),mix(572,560,q))
    if t < 13.82:
        return 1.82,(309,576)  # time / new leaf and the character noticing it
    q=ease((t-15.8)/1.2)
    return mix(1.50,1.58,q),(295,564)


def screen_point(t,xy):
    z,center=camera(t)
    return (270+(xy[0]-center[0])*z,480+(xy[1]-center[1])*z)


def frame(t,width=1080):
    im=backdrop(width).copy();atmosphere(im,t);bench(im)
    s=state(t);p=Painter(im)
    p.ellipse((184,813,298,833),'#3c5947',a=.18)
    # The figure stays in front of the window, with all props in their own space.
    composite_actor(im,s,halo=(245,247,218),strength=.70)
    pot(im,t,s);packet(im,s,t);watering_can(im,s);water(im,s,t)
    if t<4.1:
        hx,hy=s['hand']
        p.ellipse((hx+2,hy-5,hx+6,hy-2),'#e7ca91',stroke='#8a7550',width=.5)
    # The near forearm must remain above the soil during the press. Drawing the
    # entire pot over the arm would hide the contact and erase the story beat.
    if 4.1<=t<5.35:
        limb(p,[s['elbow'],s['hand']],[7.9,7.0],'#f7f7f4')
    # Small palm patches preserve explicit hand ownership over held handles.
    if s['can_held']:
        x,y=s['hand'];p.ellipse((x-5,y-5,x+5,y+5),'#f7f7f4')
    if t<5.65:
        x,y=s['farhand'];p.ellipse((x-4,y-3,x+4,y+4),'#f7f7f4')
    z,center=camera(t)
    if z>1.001:
        w,h=im.size;cx,cy=tuple(q*width/540 for q in center)
        left=cx-w/(2*z);top=cy-h/(2*z)
        im=im.crop((round(left),round(top),round(left+w/z),round(top+h/z))).resize((w,h),Image.Resampling.LANCZOS)
    draw_titles(im,t)
    draw_time_card(im,t)
    return im.convert('RGB')

