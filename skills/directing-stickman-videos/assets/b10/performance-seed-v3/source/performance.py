"""Authored whole-body poses; continuous angle interpolation, no arm reach clamp."""
import math
from bisect import bisect_right
from actor import TORSO,UPPER,FORE,THIGH,SHIN
from poses import polar,ik,point,fast

def aimed(hip,torso,hand,farhand,feet,head=0,bend=(1,1)):
    sh=polar(hip,TORSO,torso);fs=(sh[0]-3,sh[1]+2)
    angles=[]
    for origin,target,b in zip((sh,fs),(hand,farhand),bend):
        distance=math.dist(origin,target)
        if not abs(UPPER-FORE)+.1<distance<UPPER+FORE-.1:
            raise ValueError(f'Unreachable authored arm: {origin} -> {target}, {distance}')
        elbow=ik(origin,target,UPPER,FORE,b)
        angles.extend((math.degrees(math.atan2(elbow[1]-origin[1],elbow[0]-origin[0])),math.degrees(math.atan2(target[1]-elbow[1],target[0]-elbow[0]))))
    return dict(hip=hip,torso=torso,arms=tuple(angles),feet=feet,head=head)

def pose(hip,torso=-90,arms=(100,65,87,105),feet=None,head=0):
    if feet is None:feet=((hip[0]+13,816),(hip[0]-13,816))
    return dict(hip=hip,torso=torso,arms=arms,feet=feet,head=head)

def angle(a,b,q):
    return a+((b-a+180)%360-180)*q

def sample(t,keys,knee_bend=-1):
    """Keys are deliberately held by duplicate poses; interpolation is joint based."""
    if t<=keys[0][0]:a=b=keys[0][1];q=0
    elif t>=keys[-1][0]:a=b=keys[-1][1];q=0
    else:
        i=bisect_right([x[0] for x in keys],t)-1
        start,a=keys[i];end,b=keys[i+1];q=fast((t-start)/(end-start))
    hip=point(a['hip'],b['hip'],q);tr=angle(a['torso'],b['torso'],q)
    sh=polar(hip,TORSO,tr);fs=(sh[0]-3,sh[1]+2)
    aa=[angle(x,y,q) for x,y in zip(a['arms'],b['arms'])]
    el=polar(sh,UPPER,aa[0]);hand=polar(el,FORE,aa[1])
    fel=polar(fs,UPPER,aa[2]);fh=polar(fel,FORE,aa[3])
    feet=tuple(point(x,y,q) for x,y in zip(a['feet'],b['feet']))
    for foot in feet:
        if math.dist(hip,foot)>THIGH+SHIN+.02:raise ValueError(f'Unreachable foot {hip} -> {foot}')
    knees=[ik(hip,f,THIGH,SHIN,knee_bend) for f in feet]
    head=polar(sh,46.2,tr+angle(a['head'],b['head'],q))
    return dict(hip=hip,shoulder=sh,farshoulder=fs,head=head,neck=point(head,sh,.73),elbow=el,hand=hand,farelbow=fel,farhand=fh,knee=knees[0],farknee=knees[1],foot=feet[0],farfoot=feet[1])
