"""Rain-only authored gait. World-space planted soles, continuous body travel.

The gesture sampler still owns deliberate holds elsewhere. It must not ease
the walking root to a stop at every foot contact or swing apex.
"""
import math
from performance import pose, sample

GROUND = 816.0
CONTACTS = ((6.62, 247.0), (7.48, 289.0), (8.32, 331.0), (9.12, 373.0))

def smooth(q):
    q=max(0.,min(1.,q))
    return q*q*q*(10+q*(-15+6*q))

def hermite(t,a,b,x0,x1,v0,v1):
    q=max(0.,min(1.,(t-a)/(b-a)));d=b-a
    return (2*q**3-3*q*q+1)*x0+(q**3-2*q*q+q)*d*v0+(-2*q**3+3*q*q)*x1+(q**3-q*q)*d*v1

def root_x(t):
    if t<=5.8:return 201.
    if t<6.62:return hermite(t,5.8,6.62,201.,224.,0.,50.)
    if t<9.12:return 224.+50*(t-6.62)
    return hermite(t,9.12,9.6,349.,361.,50.,0.)

def roll(x,degrees,pivot):
    # Sole points: heel=(-7,9), toe=(15,9). Roll about an actual ground point.
    a=math.radians(degrees);px,py=pivot
    rx=px*math.cos(a)-py*math.sin(a);ry=px*math.sin(a)+py*math.cos(a)
    return (x+px-rx,GROUND+py-ry),degrees

def foot(t,initial,steps):
    x=initial
    for lift,leave,hit,next_x in steps:
        if t<lift:return (x,GROUND),0.
        if t<leave:return roll(x,18*smooth((t-lift)/(leave-lift)),(15,9))
        if t<hit:
            q=(t-leave)/(hit-leave);u=smooth(q)
            a,_=roll(x,18,(15,9));b,_=roll(next_x,-12,(-7,9))
            # One uninterrupted low arc; no velocity reset at its highest point.
            return ((a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u-12*math.sin(math.pi*q)**2),18-30*u)
        if t<hit+.12:return roll(next_x,-12*(1-smooth((t-hit)/.12)),(-7,9))
        x=next_x
    return (x,GROUND),0.

def pelvis_y(t):
    keys=((5.8,670.),(6.18,670.4),(6.62,673.6),(7.06,670.8),
          (7.48,672.8),(7.90,670.8),(8.32,672.8),(8.74,670.8),
          (9.12,672.8),(9.6,673.0),(10.,673.0))
    for (a,y0),(b,y1) in zip(keys,keys[1:]):
        if t<=b:
            u=.5-.5*math.cos(math.pi*max(0,min(1,(t-a)/(b-a))))
            return y0+(y1-y0)*u
    return keys[-1][1]

def state(t):
    near,na=foot(t,209.,((5.8,5.95,6.62,247.),(7.50,7.65,8.32,331.)))
    far,fa=foot(t,193.,((6.63,6.78,7.48,289.),(8.30,8.45,9.12,373.)))
    start=smooth((t-5.8)/.5);stop=1-smooth((t-9.12)/.48)
    swing=start*stop*math.cos(math.pi*(t-6.62)/.84)
    torso=-90+3*start*stop
    p=pose((root_x(t),pelvis_y(t)),torso,
           (85,-8,94-17*swing,85-10*swing),(near,far))
    s=sample(0,[(0,p)])
    s['foot_pitch']=na;s['farfoot_pitch']=fa
    return s
