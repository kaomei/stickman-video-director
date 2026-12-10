"""Shared B10 silhouette: proportions taken from the approved warm landscape rig.
One filled silhouette, one halo; fixed bones and explicit prop contact targets.
"""
import math
from PIL import Image, ImageFilter
from drawing import Painter, ease, mix
from poses import limb, ik, reach, point

TORSO, UPPER, FORE = 107.1, 54.6, 60.9
THIGH, SHIN = 60.9, 86.1
CORE = '#f7f7f4'

def rig(hip, angle=-90, hands=None, feet=None, knees=None, head_tilt=0, bend=(1,1)):
    r=math.radians(angle)
    shoulder=(hip[0]+TORSO*math.cos(r),hip[1]+TORSO*math.sin(r))
    farshoulder=(shoulder[0]-3,shoulder[1]+2)
    head=(shoulder[0]+46.2*math.cos(r+math.radians(head_tilt)),shoulder[1]+46.2*math.sin(r+math.radians(head_tilt)))
    if hands is None: hands=((hip[0]+22,hip[1]-9),(hip[0]-17,hip[1]-6))
    near=reach(shoulder,hands[0],UPPER,FORE);far=reach(farshoulder,hands[1],UPPER,FORE)
    if feet is None:feet=((hip[0]+12,510),(hip[0]-14,510))
    feet=tuple(reach(hip,f,THIGH,SHIN) for f in feet)
    if knees is None:knees=(ik(hip,feet[0],THIGH,SHIN,-1),ik(hip,feet[1],THIGH,SHIN,-1))
    return dict(hip=hip,shoulder=shoulder,farshoulder=farshoulder,head=head,
                neck=point(head,shoulder,.73),hand=near,farhand=far,
                elbow=ik(shoulder,near,UPPER,FORE,bend[0]),farelbow=ik(farshoulder,far,UPPER,FORE,bend[1]),
                foot=feet[0],farfoot=feet[1],knee=knees[0],farknee=knees[1])

def actor_layer(size,s):
    im=Image.new('RGBA',size);p=Painter(im)
    limb(p,[s['farshoulder'],s['farelbow'],s['farhand']],[7.45,7.45,6.6],CORE)
    limb(p,[s['hip'],s['farknee'],s['farfoot']],[10.6,8.9,7.98],CORE)
    limb(p,[s['hip'],s['knee'],s['foot']],[11.34,9.55,8.4],CORE)
    for (x,y),pitch in ((s['farfoot'],s.get('farfoot_pitch',0)),(s['foot'],s.get('foot_pitch',0))):
        sign=s.get('facing',1)
        a=math.radians(pitch)
        def tr(dx,dy):return x+dx*sign*math.cos(a)-dy*math.sin(a),y+dx*sign*math.sin(a)+dy*math.cos(a)
        p.path([('M',*tr(-7,-3)),('Q',*tr(3,-3),*tr(7,0)),('Q',*tr(17,1),*tr(18,7)),('Q',*tr(18,9),*tr(14,9)),('L',*tr(-7,9)),('Q',*tr(-11,5),*tr(-7,-3))],CORE)
    limb(p,[s['neck'],s['shoulder'],s['hip']],[9.2,11.0,11.34],CORE,rounding=.18)
    limb(p,[s['shoulder'],s['elbow'],s['hand']],[8.2,7.9,7.0],CORE)
    x,y=s['head'];p.ellipse((x-35.2,y-35.2,x+35.2,y+35.2),CORE)
    return im

def composite_actor(im,s,halo=(242,248,237),strength=1):
    layer=actor_layer(im.size,s);box=layer.getbbox()
    pad=round(im.width/540*21)
    box=(max(0,box[0]-pad),max(0,box[1]-pad),min(im.width,box[2]+pad),min(im.height,box[3]+pad))
    crop=layer.crop(box);mask=crop.getchannel('A')
    for radius,alpha in [(9,.12),(3.5,.24)]:
        glow=mask.filter(ImageFilter.GaussianBlur(radius*im.width/540)).point(lambda v:round(v*alpha*strength))
        im.paste(halo,box[:2],glow)
    im.paste(crop,box[:2],mask)
