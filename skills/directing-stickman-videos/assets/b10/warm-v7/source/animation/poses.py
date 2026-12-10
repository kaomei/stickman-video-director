"""Contact-aware key poses with short actions and explicit holds.

The actor's local coordinates are independent of the landscape composition.
The phone remains fixed on the bed after release, and both feet are locked
to the floor throughout the standing and answering gesture.
"""
import math
from drawing import ease, mix, clamp


def point(a, b, q):
    return tuple(mix(x, y, q) for x, y in zip(a, b))


def fast(x):
    """Accelerate quickly, brake firmly; holds happen outside the action window."""
    x = clamp(x)
    return 4*x*x*x if x < .5 else 1-(-2*x+2)**3/2


def reach(origin, target, a, b):
    dx, dy = target[0]-origin[0], target[1]-origin[1]
    d = math.hypot(dx, dy) or 1
    q = min(1, (a+b-.02)/d)
    return origin[0]+dx*q, origin[1]+dy*q


def ik(origin, target, a, b, bend=1):
    target = reach(origin, target, a, b)
    dx, dy = target[0]-origin[0], target[1]-origin[1]
    d = max(.001, math.hypot(dx, dy))
    along = (a*a-b*b+d*d)/(2*d)
    h = math.sqrt(max(0, a*a-along*along))
    return (origin[0]+along*dx/d-bend*h*dy/d,
            origin[1]+along*dy/d+bend*h*dx/d)


def polar(origin, length, angle):
    a = math.radians(angle)
    return origin[0]+length*math.cos(a), origin[1]+length*math.sin(a)


def pose(t):
    lower = fast((t-1.45)/.48)
    release = fast((t-1.99)/.28)
    awake = fast((t-5.24)/.54)
    turn = fast((t-5.49)/.48)
    plant = fast((t-5.87)/.20)
    lean = fast((t-6.12)/.22)
    rise = fast((t-6.34)/.36)
    pickup = fast((t-6.02)/.22)
    answer = fast((t-6.29)/.52)
    wave = fast((t-7.12)/.30)
    # Brief anticipation before the push, then a small landing compression.
    dip = math.sin(math.pi*clamp((t-6.10)/.28))*3 if 6.10<t<6.38 else 0
    settle = math.sin(math.pi*clamp((t-6.70)/.18))*2.0 if 6.70<t<6.88 else 0
    breath = .50*math.sin(t*2.4)*(1-awake)
    hip = point((264, 682+breath), (244, 670), awake)
    hip = point(hip, (278, 662+dip), lean)
    hip = point(hip, (310, 635+settle), rise)
    angle = mix(-175.5, -100.5, awake)
    angle = mix(angle, -82, lean)
    angle = mix(angle, -90, rise)
    shoulder = polar(hip, 102, angle)
    head_angle = mix(-157, angle, awake)
    head = polar(shoulder, mix(36.5, 41.5, awake), head_angle)
    if t>7.0:
        nod = 2.1*math.sin((t-7)*10)*math.exp(-(t-7)*3.8)
        head = (head[0]+nod*.4, head[1]+nod)
    neck = point(head, shoulder, .74)

    phone = point((177+.6*math.sin(t*5), 555), (235, 644), lower)
    phone_angle = mix(-2*math.sin(t*2), -7, lower)
    a = math.radians(phone_angle)
    grip = (phone[0]-math.sin(a)*19, phone[1]+math.cos(a)*19)
    hand = point(grip, (224, 685), release)
    elbow = point(ik(shoulder, grip, 60, 60, 1), (199, 682), release)
    if t<5.19:
        # The lower arm settles onto the bedding rather than passing through it.
        elbow = (elbow[0], min(elbow[1], 678))
    brace = fast((t-5.19)/.16)
    hand = point(hand, (277, 675), brace)
    elbow = point(elbow, ik(shoulder, hand, 60, 60, -1), brace)
    farhand = point((224, 683), (184, 675), brace)
    farelbow = point((207, 683), ik(shoulder, farhand, 60, 60, 1), brace)
    if t>=6.02:
        # Take the phone while seated, then carry it with the rising torso.
        idle_phone = (235, 644)
        ear_phone = (head[0]+35, head[1]+5)
        phone = point(idle_phone, ear_phone, answer)
        phone_angle = mix(-7, 0, answer)
        a = math.radians(phone_angle)
        grip = (phone[0]-math.sin(a)*19, phone[1]+math.cos(a)*19)
        hand = point((277, 675), grip, pickup)
        hand = reach(shoulder, hand, 60, 60)
        elbow = ik(shoulder, hand, 60, 60, -1)
    if t>=6.12:
        farhand = point((184, 675), (284, 657), fast((t-6.12)/.24))
        farhand = reach(shoulder, farhand, 60, 60)
        farelbow = ik(shoulder, farhand, 60, 60, 1)
    if wave:
        target = (head[0]-66, head[1]-8)
        if 7.42<t<8.15:
            target = (target[0]+4*math.sin((t-7.42)*19), target[1])
        farhand = point(farhand, target, wave)
        farelbow = ik(shoulder, farhand, 60, 60, -1)

    foot = point(point((373, 682), (306, 735), turn), (289, 741), plant)
    farfoot = point(point((369, 680), (328, 737), turn), (319, 741), plant)
    foot = reach(hip, foot, 55, 55)
    farfoot = reach(hip, farfoot, 55, 55)
    knee = ik(hip, foot, 55, 55, -1)
    farknee = ik(hip, farfoot, 55, 55, -1)
    return dict(time=t, hip=hip, shoulder=shoulder, head=head, neck=neck,
                elbow=elbow, hand=hand, farelbow=farelbow, farhand=farhand,
                knee=knee, foot=foot, farknee=farknee, farfoot=farfoot,
                phone=phone, phone_angle=phone_angle, awake=awake,
                turn=turn, plant=plant, lean=lean, rise=rise, pickup=pickup,
                answer=answer, wave=wave, pull=fast((t-5.38)/.48))


def limb(p, points, radii, c, rounding=.12):
    """Filled limbs: straight bone segments, small rounded joints, round ends."""
    samples = [(points[0], radii[0])]
    for i in range(1, len(points)-1):
        a, b, d = points[i-1], points[i], points[i+1]
        start = point(b, a, rounding); end = point(b, d, rounding)
        r0 = mix(radii[i], radii[i-1], rounding)
        r1 = mix(radii[i], radii[i+1], rounding)
        samples.append((start, r0))
        for j in range(1, 10):
            q = j/9; u = 1-q
            xy = tuple(u*u*start[k]+2*u*q*b[k]+q*q*end[k] for k in (0, 1))
            samples.append((xy, mix(r0, r1, q)))
    samples.append((points[-1], radii[-1]))
    left = []; right = []
    for i, (xy, r) in enumerate(samples):
        a = samples[max(0, i-1)][0]; b = samples[min(i+1, len(samples)-1)][0]
        dx, dy = b[0]-a[0], b[1]-a[1]; length = math.hypot(dx, dy) or 1
        nx, ny = -dy/length, dx/length
        left.append((xy[0]+nx*r, xy[1]+ny*r))
        right.append((xy[0]-nx*r, xy[1]-ny*r))
    p.poly(left+right[::-1], c)
    for (x, y), r in (samples[0], samples[-1]):
        p.ellipse((x-r, y-r, x+r, y+r), c)
