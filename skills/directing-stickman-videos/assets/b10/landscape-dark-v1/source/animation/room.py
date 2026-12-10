"""Reusable bedroom assets and character layers at the shared actor scale."""
import math
import numpy as np
from PIL import Image, ImageFilter
from drawing import Painter, GREEN, GOLD, color, ease, mix
from poses import pose, limb, fast
from scene_assets import quilt, draw_phone, head
from locomotion import ACTOR_SCALE, ACTOR_OFFSET


def actor_painter(im):
    return Painter(im, ACTOR_SCALE, ACTOR_OFFSET)


def furniture(p, day):
    # Coordinates in the actor rig, uniformly placed into the landscape room.
    p.rect((77, 718, 90, 751), '#463b32', '#0c0f15', 1)
    p.rect((416, 718, 429, 751), '#463b32', '#0c0f15', 1)
    p.rect((177, 718, 291, 751), '#302922', '#0c0f15', 1.3, 2)
    p.rect((67, 690, 433, 723), color('#51483f', '#716451', day), '#0a0d12', 1.7)
    p.rect((73, 683, 427, 705), '#bbc0bf', '#10141b', 1.4)
    p.rect((68, 600, 81, 723), color('#574a40', '#77664f', day), '#0a0d13', 1.7, 5)
    p.rect((424, 666, 435, 723), color('#574a40', '#77664f', day), '#0a0d13', 1.7, 4)
    p.ellipse((89, 665, 169, 691), '#d6dbd7', '#10141b', 1.4)
    p.path([('M', 102, 674), ('C', 117, 683, 145, 684, 156, 675)], stroke='#a3aaa9', width=1.4)
    p.rect((25, 648, 91, 659), '#6a5c4d', '#10131a', 1.4, 2)
    p.rect((31, 659, 85, 697), '#3c3530', '#11141a', 1.4)
    p.rect((35, 664, 81, 691), '#4c4238', '#18191c', .7, 1)
    p.line([(52, 676), (64, 676)], '#97816a', 1.8, caps=True)
    for xx in (33, 77):
        p.rect((xx, 696, xx+6, 751), '#40372f')
    p.rect((224, 522, 246, 555), '#a8afae', '#0b1017', 1.4, 4)
    p.rect((229, 529, 241, 547), '#161d25', radius=3)
    p.rect((232, 532, 238, 545), '#c1c9c4', radius=1)


def paint_actor(p, s, day):
    layer=Image.new('RGBA', p.im.size)
    a=p.clone(layer)
    limb(a, [s['shoulder'], s['farelbow'], s['farhand']], [9.4, 9.8, 8.4], '#ffffff')
    if s['turn']>.01:
        limb(a, [s['hip'], s['farknee'], s['farfoot']], [11.5, 10, 9.5], '#ffffff')
        limb(a, [s['hip'], s['knee'], s['foot']], [12, 10.5, 10], '#ffffff')
    limb(a, [s['neck'], s['shoulder'], s['hip']], [9.5, 12, 12.5], '#ffffff', .18)
    limb(a, [s['shoulder'], s['elbow'], s['hand']], [10, 10.5, 8.8], '#ffffff')
    head(a, *s['head'], 31.5, '#ffffff', tilt=mix(3, -4, s['awake']))
    bbox=layer.getbbox()
    silhouette=layer.getchannel('A')
    mask=silhouette.crop(bbox)
    # Keep the core luminous white; night tint comes from a restrained cyan rim.
    # Blur only the padded silhouette bounds, rather than the entire stage.
    unit=p.scale*p.zoom
    pad=math.ceil(34*unit)
    glow_box=(max(0,bbox[0]-pad),max(0,bbox[1]-pad),
              min(p.im.width,bbox[2]+pad),min(p.im.height,bbox[3]+pad))
    local=silhouette.crop(glow_box)
    for radius,strength in ((10,.16),(4,.38)):
        halo=local.filter(ImageFilter.GaussianBlur(radius*unit))
        halo=halo.point(lambda v:round(v*strength*(1-.30*day)))
        p.im.paste((126,236,226),glow_box,halo)
    base=np.array(color('#e3f7f3', '#effaf5', day), dtype=np.float32)
    yy, xx=np.mgrid[bbox[1]:bbox[3], bbox[0]:bbox[2]]
    sx, sy=p.p(s['phone']); radius=109*p.scale*p.zoom
    light=np.exp(-((xx-sx)**2+(yy-sy)**2)/(2*radius*radius))
    power=s.get('screen_power',1-ease((s['time']-1.96)/.17))*(1-day)
    arr=np.clip(base+light[:, :, None]*np.array([9, 6, 12])*power, 0, 255).astype(np.uint8)
    p.im.paste(Image.fromarray(arr), bbox, mask)
    return silhouette


def character(p, t, day, s=None):
    s=pose(t) if s is None else s
    if t<5.86:
        paint_actor(p, s, day)
    quilt(p, t*1.4, day, s['pull'])
    if t>=5.86:
        paint_actor(p, s, day)
    # Cord connects to the actual charging socket, then drops to the mattress.
    if t<6.27:
        connected=fast((t-1.88)/.12)
        if connected:
            p.path([('M', 235, 547), ('C', 236, 589, 265, 629, 237, 666)],
                   stroke='#b6c5bf', width=1.6, a=connected)
    else:
        p.path([('M', 235, 547), ('C', 236, 590, 256, 628, 246, 644)],
               stroke='#b6c5bf', width=1.6)
    pos=s['phone']; angle=s['phone_angle']
    if 4.94<t<5.24:
        pos=(pos[0]+1.8*math.sin(t*90), pos[1]); angle+=3*math.sin(t*90)
    screen_on=1-ease((t-1.96)/.17)
    if 4.94<t<6.85:
        screen_on=max(screen_on, .75)
    draw_phone(p, *pos, angle, screen_on, day)
    if 1.94<t<2.28:
        q=(t-1.94)/.34
        for angle in (-100, -55, -15, 25):
            theta=math.radians(angle)
            p.line([(235+math.cos(theta)*(28+q*12), 644+math.sin(theta)*(28+q*12)),
                    (235+math.cos(theta)*(34+q*18), 644+math.sin(theta)*(34+q*18))],
                   GREEN, 1.8, a=(1-q))
    if 4.94<t<5.24:
        pulse=.55+.35*math.sin((t-4.94)*52)
        for direction in (-1,1):
            xx=pos[0]+direction*22
            p.path([('M',xx,pos[1]-12),('Q',xx+direction*7,pos[1],xx,pos[1]+12)],
                   stroke=GOLD,width=1.6,a=pulse)
    return s

