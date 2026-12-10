"""Readable phone-arm arcs, planted steps and a relaxed separated stop pose."""
import math
from drawing import clamp,ease,mix
from poses import pose,point,polar,ik

ACTOR_SCALE=.62
ACTOR_OFFSET=(118.,493-751*ACTOR_SCALE)
ANSWER_START=6.29
ANSWER_END=6.90
WALK_START=7.85
STEP_DURATION=.27
WALK_END=WALK_START+7*STEP_DURATION
FOOTPRINTS=(('foot',366.),('farfoot',418.),('foot',470.),('farfoot',522.),
            ('foot',574.),('farfoot',632.),('foot',608.))
ROOT_X=(310.2,340.89,392.,444.,496.,548.,603.,620.)
TANGENTS=(0.,40.9,51.555,52.,52.,53.5,36.,0.)
POINT_KEYS=('hip','shoulder','head','neck','elbow','hand','farelbow','farhand',
            'knee','foot','farknee','farfoot','phone')


def world_xy(p):
    return tuple(p[i]*ACTOR_SCALE+ACTOR_OFFSET[i] for i in (0,1))


def local_xy(p):
    return tuple((p[i]-ACTOR_OFFSET[i])/ACTOR_SCALE for i in (0,1))


def angle(a,b):
    return math.degrees(math.atan2(b[1]-a[1],b[0]-a[0]))


def arm_joint(origin,target,length,bend):
    """Two-bone elbow, including the exact straight-arm pose used to change plane."""
    dx=target[0]-origin[0];dy=target[1]-origin[1]
    distance=max(.00001,math.hypot(dx,dy))
    assert distance<=2*length+1e-6,(distance,2*length)
    h=math.sqrt(max(0,length*length-distance*distance/4))
    return (origin[0]+dx/2-bend*h*dy/distance,
            origin[1]+dy/2+bend*h*dx/distance)


def call_pose(t):
    s=pose(t)
    if t<ANSWER_START:return s
    start=pose(ANSWER_START)
    q=ease((t-ANSWER_START)/(ANSWER_END-ANSWER_START))
    # Lift out in front of the body, then fold toward the ear. The elbow stays below it.
    end_hand=(s['head'][0]+35,s['head'][1]+24)
    end_elbow=arm_joint(s['shoulder'],end_hand,60,1)
    upper=mix(angle(start['shoulder'],start['elbow']),angle(s['shoulder'],end_elbow),q)
    fore_start=angle(start['elbow'],start['hand'])
    fore_end=angle(end_elbow,end_hand)
    while fore_end>fore_start:fore_end-=360
    fore=mix(fore_start,fore_end,q)
    elbow=polar(s['shoulder'],60,upper)
    hand=polar(elbow,60,fore)
    phone_angle=mix(start['phone_angle'],0,q)
    a=math.radians(phone_angle)
    phone=(hand[0]+math.sin(a)*19,hand[1]-math.cos(a)*19)
    s.update(elbow=elbow,hand=hand,phone=phone,phone_angle=phone_angle)
    return s


def root_position(step,q):
    a,b=ROOT_X[step:step+2];va,vb=TANGENTS[step:step+2]
    return (2*q**3-3*q*q+1)*a+(q**3-2*q*q+q)*va+(-2*q**3+3*q*q)*b+(q**3-q*q)*vb


def walking_pose(t):
    if t<WALK_START:return call_pose(t)
    source=call_pose(WALK_START)
    s=dict(source)
    world={k:world_xy(source[k]) for k in POINT_KEYS}
    elapsed=clamp(t-WALK_START,0,WALK_END-WALK_START)
    phase=elapsed/STEP_DURATION
    step=min(6,int(phase));q=clamp(phase-step)
    feet={k:world[k] for k in ('foot','farfoot')}
    for k,target in FOOTPRINTS[:step]:
        feet[k]=(target,493-(10 if k=='foot' else 9.5)*ACTOR_SCALE)
    k,target=FOOTPRINTS[step];start=feet[k]
    target_y=493-(10 if k=='foot' else 9.5)*ACTOR_SCALE
    feet[k]=(mix(start[0],target,ease(q)),mix(start[1],target_y,ease(q))-8*math.sin(math.pi*q))
    if t>=WALK_END:
        feet={'foot':(608.,493-10*ACTOR_SCALE),'farfoot':(632.,493-9.5*ACTOR_SCALE)}
    stop=ease((t-(WALK_END-.22))/.22)
    weight=ease((t-WALK_START)/.22)*(1-stop)
    compression=1.4*ease((t-(WALK_START+4.8*STEP_DURATION))/.20)*(1-stop)
    root_x=root_position(step,q) if t<WALK_END else 620.
    hip=(root_x,world['hip'][1]+weight*(3.4+.8*math.sin(q*math.pi)**2)+compression-.98*stop)
    tilt=-90+2*weight
    shoulder=polar(hip,102*ACTOR_SCALE,tilt)
    head=polar(shoulder,41.5*ACTOR_SCALE,tilt)
    nominal=polar(world['shoulder'],41.5*ACTOR_SCALE,-90)
    blend=1-ease((t-WALK_START)/.20)
    head=tuple(head[i]+(world['head'][i]-nominal[i])*blend for i in (0,1))
    neck=point(head,shoulder,.74)
    phone=(head[0]+35*ACTOR_SCALE,head[1]+5*ACTOR_SCALE)
    hand=(phone[0],phone[1]+19*ACTOR_SCALE)
    elbow=arm_joint(shoulder,hand,60*ACTOR_SCALE,1)
    # Lower the waving arm outside the torso, through a straight-arm key pose.
    pendulum=math.radians(16+math.sin(phase*math.pi)*10*weight)
    free=(shoulder[0]-72*math.sin(pendulum),shoulder[1]+72*math.cos(pendulum))
    raised=tuple(shoulder[i]+world['farhand'][i]-world['shoulder'][i] for i in (0,1))
    extension=(shoulder[0]-math.sqrt((120*ACTOR_SCALE)**2-44**2),shoulder[1]+44)
    lower=clamp((t-WALK_START)/.38)
    if lower<.5:
        farhand=point(raised,extension,ease(lower*2));bend=-1
    else:
        farhand=point(extension,free,ease((lower-.5)*2));bend=1
    farelbow=arm_joint(shoulder,farhand,60*ACTOR_SCALE,bend)
    world.update(hip=hip,shoulder=shoulder,head=head,neck=neck,phone=phone,hand=hand,
                 elbow=elbow,farhand=farhand,farelbow=farelbow,**feet)
    world['knee']=ik(hip,feet['foot'],55*ACTOR_SCALE,55*ACTOR_SCALE,-1)
    world['farknee']=ik(hip,feet['farfoot'],55*ACTOR_SCALE,55*ACTOR_SCALE,-1)
    for k in POINT_KEYS:s[k]=local_xy(world[k])
    s.update(time=t,phone_angle=0.,wave=0.,turn=1.,awake=1.,rise=1.,pull=1.)
    return s
