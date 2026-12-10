"""Continuous single-character action: late scrolling leads to a missed call."""
import math
from drawing import ease,mix,color,GREEN,GOLD
from poses import point,polar,ik
from locomotion import arm_joint
from room import paint_actor
from scene_assets import draw_phone

DURATION=16.0
FPS=60
SWIPES=(.12,.64,2.67,3.12,4.15,4.65,5.35,5.85,6.36,6.82)
RELEASE=7.40
CONTACT=7.74
SCREEN_OFF=8.06
CALL_START=9.10
CALL_END=11.15
HAND_CONTACT=11.18
PICKUP_START=11.23
PICKUP_END=11.94

# hip, torso/head angle, head distance, phone/angle, bracing hand, burial, sit
REST=((264,682),-164,-153,39,(205,580),-7,(274,684),0.,0.)
RECLINE=((271,679),-163,-155,37,(212,567),-6,(270,681),0.,0.)
CURL=((274,680),-165,-154,39,(212,596),-11,(275,680),0.,0.)
BURIED=((269,684),-176,-166,36.5,(187,553),-3,(279,684),1.,0.)
SIT=((244,670),-104,-102,41.5,(270,514),7,(184,675),0.,1.)
SLOUCH=((246,670),-112,-70,41.5,(270,535),8,(184,675),0.,1.)


def blend(a,b,q):
    return tuple(point(x,y,q) if isinstance(x,tuple) else mix(x,y,q) for x,y in zip(a,b))


def mode(t):
    s=REST
    for start,end,target in [(3.25,4.08,RECLINE),(5.10,6.15,CURL),
                              (6.90,7.92,BURIED),(9.95,11.67,SIT),
                              (12.05,12.95,SLOUCH)]:
        if t<start:return s
        if t<end:return blend(s,target,ease((t-start)/(end-start)))
        s=target
    return s


def day_amount(t):
    return ease((t-5.45)/3.65)


def story_pose(t):
    hip,body,head_angle,head_distance,phone,phone_angle,farhand,bury,sit=mode(t)
    breath=.42*math.sin(t*2.0)
    hip=(hip[0],hip[1]+breath)
    shoulder=polar(hip,102,body)
    head=polar(shoulder,head_distance,head_angle)
    neck=point(head,shoulder,.74)
    if 1.00<t<1.42:
        q=ease((t-1.00)/.42);phone=point(REST[4],(235,596),q);phone_angle=-7.
    elif 1.42<=t<1.88:phone=(235,596);phone_angle=-7.
    elif 1.88<=t<2.38:
        phone=point((235,596),REST[4],ease((t-1.88)/.50));phone_angle=-7.
    pulse=sum(math.sin(math.pi*(t-a)/.34)**2 if 0<t-a<.34 else 0 for a in SWIPES)
    phone=(phone[0]+pulse*.8,phone[1]-pulse*1.15);phone_angle+=pulse*1.7
    release=(230.,617.);resting=(247.,647.)
    held=True
    if 6.96<=t<RELEASE:
        q=ease((t-6.96)/(RELEASE-6.96))
        phone=point(phone,release,q);phone_angle=mix(phone_angle,45,q)
    elif RELEASE<=t<PICKUP_START:
        held=False
        if t<CONTACT:
            q=(t-RELEASE)/(CONTACT-RELEASE)
            phone=(mix(release[0],resting[0],q),release[1]+30*q*q)
            phone_angle=mix(45,90,ease(q))
        else:
            age=t-CONTACT
            bounce=1.5*math.sin(math.pi*age/.16)**2 if age<.16 else 0.
            phone=(resting[0],resting[1]-bounce);phone_angle=90.
    elif PICKUP_START<=t<PICKUP_END:
        q=ease((t-PICKUP_START)/(PICKUP_END-PICKUP_START))
        phone=point(resting,phone,q);phone_angle=mix(90,phone_angle,q)
    phone_on=1.
    if CONTACT<=t<CALL_START:phone_on=1-ease((t-CONTACT)/(SCREEN_OFF-CONTACT))
    elif CALL_START<=t<CALL_START+.10:phone_on=ease((t-CALL_START)/.10)
    if CALL_START<t<CALL_END:
        envelope=ease((t-CALL_START)/.12)*(1-ease((t-(CALL_END-.12))/.12))
        phone=(phone[0]+.9*math.sin((t-CALL_START)*math.tau*8)*envelope,phone[1])
    a=math.radians(phone_angle)
    hand=(phone[0]-math.sin(a)*19,phone[1]+math.cos(a)*19)
    if not held:
        release_hand=(release[0]-math.sin(math.pi/4)*19,release[1]+math.cos(math.pi/4)*19)
        hand=point(release_hand,(270.,640.),ease((t-RELEASE)/.24))
        if t>=RELEASE+.24:hand=point((270.,640.),(279.,675.),ease((t-RELEASE-.24)/.30))
        if t>=10.57:hand=point((279.,675.),(270.,635.),ease((t-10.57)/.29))
        if t>=10.86:hand=point((270.,635.),(228.,647.),ease((t-10.86)/(HAND_CONTACT-10.86)))
    elbow=arm_joint(shoulder,hand,60,1)
    # The far hand reaches out from under the quilt, grips the loose connector,
    # inserts it, then returns under the same natural blanket occlusion.
    # Keep the original elbow side: do not raise both arms above the face.
    farbend=1
    original_farhand=farhand
    if .90<=t<1.22:
        tip,axis=charging_connector(t,phone,phone_angle)
        grip=(tip[0]+axis[0]*15,tip[1]+axis[1]*15)
        farhand=point(original_farhand,grip,ease((t-.90)/.32))
    elif 1.22<=t<1.80:
        tip,axis=charging_connector(t,phone,phone_angle)
        farhand=(tip[0]+axis[0]*15,tip[1]+axis[1]*15)
    elif 1.80<=t<2.38:
        tip,axis=charging_connector(1.80,(235,596),-7.)
        grip=(tip[0]+axis[0]*15,tip[1]+axis[1]*15)
        farhand=point(grip,original_farhand,ease((t-1.80)/.58))
    farelbow=arm_joint(shoulder,farhand,60,farbend)
    foot=point((373,682),(306,741),sit);farfoot=point((369,680),(320,741),sit)
    curl=ease((t-5.10)/1.05)*(1-ease((t-6.90)/1.02))
    return dict(time=t,hip=hip,shoulder=shoulder,head=head,neck=neck,elbow=elbow,hand=hand,
                farelbow=farelbow,farhand=farhand,knee=ik(hip,foot,55,55,-1),foot=foot,
                farknee=ik(hip,farfoot,55,55,-1),farfoot=farfoot,phone=phone,
                phone_angle=phone_angle,turn=sit,awake=sit,rise=0.,pull=.55*sit,
                burial=bury,sit=sit,curl=curl,swipe=pulse,screen_power=.85*phone_on,
                phone_held=held,phone_on=phone_on,
                call_state='ringing' if CALL_START<=t<CALL_END else 'missed' if t>=CALL_END else 'idle')


def story_quilt(p,t,day,s):
    bury=s['burial'];pull=s['pull'];curl=s['curl'];left=177-67*bury+65*pull;top=651-32*bury
    c=color('#1d3042','#304b63',day)
    p.path([('M',left,707),('L',left,top+16),
            ('C',left-7,top-4,left+24,top-14,left+46,top+2),
            ('C',230,top-9,245,664,267,658),('C',289,651-38*curl,307,673-38*curl,329,660),
            ('C',352,650,372,669,394,660),('C',414,655,432,666,433,681),
            ('L',433,705),('C',407,716,395,700,373,709),
            ('C',351,716,333,700,310,709),('C',287,717,269,702,246,710),
            ('C',222,716,left+18,710,left,707)],fill=c,stroke='#0a1019',width=1.65)
    for xx,dy in [(left+22,0),(255,2),(308,-1),(374,1),(418,0)]:
        if xx>left+3:
            p.path([('M',xx,top+16+dy if xx<left+44 else 672+dy),
                    ('C',xx-5,684,xx+7,696,xx+2,703)],stroke=color(c,'#101a25',.48),width=1.25)
    p.path([('M',left+2,704),('C',239,716,337,704,429,708)],stroke='#5c7890',width=.65,a=.24)


def charging_connector(t,phone,phone_angle):
    # The cable is present from the opening frame; the loose plug is not connected.
    a=math.radians(-7. if t<1.62 else phone_angle)
    axis=(-math.sin(a),math.cos(a))
    port=(phone[0]+axis[0]*24,phone[1]+axis[1]*24)
    target=(235+math.sin(math.radians(7))*24,596+math.cos(math.radians(7))*24)
    pre=(target[0]+axis[0]*14,target[1]+axis[1]*14)
    if t<1.22:tip=(269.,621.)
    elif t<1.42:tip=point((269.,621.),pre,ease((t-1.22)/.20))
    elif t<1.62:tip=point(pre,target,ease((t-1.42)/.20))
    else:tip=port
    return tip,axis


def draw_story_character(p,t,day,s):
    if t>=2.38:
        # Exact original drawing resumes after the local repair interval.
        a=math.radians(s['phone_angle']);x,y=s['phone'];port=(x-math.sin(a)*24,y+math.cos(a)*24)
        p.path([('M',235,547),('C',238,589,281,650,*port)],stroke='#aabcb8',width=1.6)
        p.line([port,(port[0]-math.sin(a)*3,port[1]+math.cos(a)*3)],'#c2cdc7',2.1)
        tip=port
    else:
        tip,axis=charging_connector(t,s['phone'],s['phone_angle'])
        port=(s['phone'][0]+axis[0]*24,s['phone'][1]+axis[1]*24)
        end=(tip[0]+axis[0]*12,tip[1]+axis[1]*12) if t<1.62 else port
        p.path([('M',235,547),('C',238,589,281,650,*end)],stroke='#aabcb8',width=1.6)
        # The distinct connector is needed at approach/contact; it settles into
        # the original small connected-phone detail before the untouched suffix.
        normal=(axis[1],-axis[0])
        def cp(along,side):
            return (tip[0]+axis[0]*along+normal[0]*side,
                    tip[1]+axis[1]*along+normal[1]*side)
        q=1-ease((t-2.02)/.36)
        p.poly([cp(3,-2.5),cp(11,-2.5),cp(11,2.5),cp(3,2.5)],'#bdc9c4','#52646b',.7,a=q)
        p.line([cp(0,0),cp(3,0)],'#e3e6df',2.8,a=q)
        if t>=1.62:p.line([port,(port[0]+axis[0]*3,port[1]+axis[1]*3)],'#c2cdc7',2.1,a=1-q)
    actor_mask=paint_actor(p,s,day);story_quilt(p,t,day,s)
    draw_phone(p,*s['phone'],s['phone_angle'],s['phone_on'],day)
    theta=math.radians(s['phone_angle'])
    def pt(x,y):return (s['phone'][0]+x*math.cos(theta)-y*math.sin(theta),s['phone'][1]+x*math.sin(theta)+y*math.cos(theta))
    age=next((t-a for a in SWIPES if 0<t-a<.34),None)
    if age is not None:
        yy=mix(10,-12,ease(age/.34));xx,yy=pt(0,yy)
        p.ellipse((xx-2.1,yy-2.1,xx+2.1,yy+2.1),'#eff7ee',a=.85*math.sin(math.pi*age/.34))
    if 1.62<t<1.97:
        p.glow(*tip,28,GREEN,.20*math.sin(math.pi*(t-1.62)/.35))
    if s['call_state']!='idle' and s['phone_on']:
        ringing=s['call_state']=='ringing';c=GREEN if ringing else '#ef7974'
        p.poly([pt(-7,-15),pt(7,-15),pt(7,14),pt(-7,14)],'#14262e',a=s['phone_on'])
        p.poly([pt(math.cos(a)*2.1,-8+math.sin(a)*2.1) for a in [i*math.tau/16 for i in range(16)]],c)
        p.poly([pt(-3.6,-3),pt(3.6,-3),pt(4,0),pt(-4,0)],c)
        p.line([pt(-4,8),pt(-2,10),pt(2,10),pt(4,8)],c,1.7,caps=True)
        if not ringing:p.line([pt(-4,5),pt(4,12)],c,1.1)
        if ringing:
            pulse=.5+.25*math.sin((t-CALL_START)*math.tau*3)
            for sign in [-1,1]:
                x,y=pt(sign*23,0)
                p.path([('M',x,y-10),('Q',x+sign*7,y,x,y+10)],stroke=GOLD,width=1.4,a=pulse)
    if t>13.65:
        # Preserve only the visible body when the ending background is dimmed.
        # The blanket and phone must still cover the body in exactly their order.
        from PIL import Image,ImageChops
        cover=Image.new('RGBA',p.im.size)
        cp=p.clone(cover)
        story_quilt(cp,t,day,s)
        draw_phone(cp,*s['phone'],s['phone_angle'],s['phone_on'],day)
        return ImageChops.subtract(actor_mask,cover.getchannel('A'))
    return None


CLOCK_KEYS=((0.,'23:00'),(3.35,'23:05'),(4.95,'02:30'),(6.80,'06:59'),(CALL_START,'07:30'),(10.05,'07:31'),(CALL_END,'07:32'),(12.30,'07:33'))

def clock_value(t):
    return next(value for start,value in reversed(CLOCK_KEYS) if t>=start)


def battery_level(t):
    return round(mix(1,100,ease((t-1.60)/7.20)))
