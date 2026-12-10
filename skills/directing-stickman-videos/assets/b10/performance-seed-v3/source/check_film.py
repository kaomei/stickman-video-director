"""Mechanical checks and decoded-frame evidence; never substitutes for listening."""
import hashlib
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from scene import state, can_transform, DURATION, FPS, screen_point, camera, TIME_CARD, TIME_START, TIME_END, time_passage
from actor import TORSO, UPPER, FORE, THIGH, SHIN
from drawing import text_sprite, WHITE, GOLD
from typography import CARDS, title_transform

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT/'review'
FILM = ROOT/'B10-先种下再等待-V3-竖屏预览.mp4'

def file_sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(256 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()

def decoded_frame(t, width=540):
    b = subprocess.check_output(['ffmpeg','-v','error','-ss',str(t),'-i',str(FILM),
                                 '-frames:v','1','-vf',f'scale={width}:-1','-f','rawvideo','-pix_fmt','rgb24','pipe:1'])
    return Image.frombytes('RGB',(width,round(width*16/9)),b)

def board(times, dest, detail=False):
    w,h = (360,345) if detail else (270,480)
    out = Image.new('RGB',(w*4,(h+24)*math.ceil(len(times)/4)),'#34463c')
    d = ImageDraw.Draw(out)
    for i,t in enumerate(times):
        im = decoded_frame(t)
        if detail:
            # Crop the action in decoded screen space after the authored camera.
            cx,cy=screen_point(t,(310,620))
            im = im.crop((round(cx-150),round(cy-144),round(cx+150),round(cy+144))).resize((w,h),Image.Resampling.LANCZOS)
        else: im = im.resize((w,h),Image.Resampling.LANCZOS)
        x=i%4*w;y=i//4*(h+24)
        out.paste(im,(x,y+24));d.text((x+5,y+5),f'{t:.3f}s',fill='white')
    out.save(dest,quality=95)

def main():
    OUT.mkdir(exist_ok=True)
    probe = json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(FILM)]))
    (OUT/'ffprobe.json').write_text(json.dumps(probe,indent=2)+'\n')
    vs = next(x for x in probe['streams'] if x['codec_type']=='video')
    aus = next(x for x in probe['streams'] if x['codec_type']=='audio')
    assert (vs['width'],vs['height'],vs['r_frame_rate'],int(vs['nb_frames'])) == (1080,1920,'60/1',1080)
    assert aus['sample_rate']=='48000' and aus['channels']==2
    assert abs(float(probe['format']['duration'])-18)<.03
    decode = subprocess.run(['ffmpeg','-v','error','-i',str(FILM),'-f','null','-'],capture_output=True,text=True)
    (OUT/'decode.log').write_text(decode.stderr)
    assert decode.returncode==0 and not decode.stderr.strip(), decode.stderr
    specs = [('hip','shoulder',TORSO),('shoulder','elbow',UPPER),('elbow','hand',FORE),
             ('farshoulder','farelbow',UPPER),('farelbow','farhand',FORE),
             ('hip','knee',THIGH),('knee','foot',SHIN),('hip','farknee',THIGH),('farknee','farfoot',SHIN)]
    errors={f'{a}/{b}':0.0 for a,b,_ in specs}
    signs=[];sole_max=0;support_pivot_max=0
    for i in range(FPS*DURATION):
        s=state(i/FPS)
        for a,b,length in specs: errors[f'{a}/{b}']=max(errors[f'{a}/{b}'],abs(math.dist(s[a],s[b])-length))
        for sh,el,ha in [('shoulder','elbow','hand'),('farshoulder','farelbow','farhand')]:
            a=np.array(s[el])-s[sh];b=np.array(s[ha])-s[el]
            signs.append(float(a[0]*b[1]-a[1]*b[0]))
        if s['can_held']: assert math.dist(s['hand'],s['can_grip'])<1e-8
        assert s['foot']==(218.0,818.0)
        fx,fy=s['farfoot'];a=math.radians(s.get('farfoot_pitch',0))
        sole=max(fy+x*math.sin(a)+y*math.cos(a) for x,y in [(-7,9),(14,9),(18,7)])
        sole_max=max(sole_max,sole);assert sole<=827.02
        t=i/FPS
        in_step=False
        for start,end,x0,x1 in [(2.76,3.35,248,276),(10.05,10.48,276,248)]:
            if not start<=t<=end:continue
            in_step=True;q=(t-start)/(end-start);forward=x1>x0
            if q<=.18 or q>=.82:
                local=((14,9) if forward else (-7,9)) if q<=.18 else ((-7,9) if forward else (14,9))
                x= x0 if q<=.18 else x1
                actual=(fx+local[0]*math.cos(a)-local[1]*math.sin(a),fy+local[0]*math.sin(a)+local[1]*math.cos(a))
                err=math.dist(actual,(x+local[0],827));support_pivot_max=max(support_pivot_max,err)
                assert err<1e-6
        if not in_step:
            assert s['farfoot']==((276,818) if 3.35<t<10.05 else (248,818))
    assert max(errors.values())<1e-6
    assert min(signs)>0 or max(signs)<0, 'Arm branch flips'
    contacts={}
    for label,t,a,b in [('can_pickup',6.4,'hand','can_grip'),('can_set_down',9.75,'hand','can_grip'),
                         ('packet_set_down',5.65,'farhand','packet_grip')]:
        s=state(t);contacts[label]={'time':t,'palm_anchor_error_native_px':math.dist(s[a],s[b])}
        assert contacts[label]['palm_anchor_error_native_px']<1e-6
    for t in [7.4,8.0,8.9]:
        x,y=can_transform(state(t),(50,-28)); assert 320<x<382 and y<600
    # Measure the actual caption sprites at every encoded frame, including
    # entrance overshoot, event-linked pulse, outline and halo.
    bounds=[]
    for card in CARDS:
        for j,(y,size,spans) in enumerate(card['lines']):
            sprite=text_sprite(tuple(spans),round(size*2),True)
            transforms=[title_transform(i/FPS,card,j) for i in range(math.floor(card['start']*FPS),math.ceil(card['end']*FPS))]
            transforms=[tr for tr in transforms if tr and tr[2]>.02]
            margin=min((1080-round(sprite.width*z))/2 for z,dy,alpha in transforms)
            top=min((y+dy)*2-round(sprite.height*z)/2 for z,dy,alpha in transforms)
            bottom=max((y+dy)*2+round(sprite.height*z)/2 for z,dy,alpha in transforms)
            # Declared title area: y=54..270 native. This includes the large
            # keyword glow/entrance, with the actor below the title area.
            assert margin>=86 and top>=108 and bottom<=540
            bounds.append({'line':''.join(s for s,_ in spans),'range_s':[card['start'],card['end']],
                           'font_size_1080_px':size*2,'minimum_horizontal_margin_px':round(margin,2),
                           'ink_vertical_range_px':[round(top,2),round(bottom,2)]})
    clearances=[];days=[];date_ink=[]
    for i in range(math.ceil(TIME_START*FPS),math.ceil(TIME_END*FPS)):
        t=i/FPS;x,y=screen_point(t,state(t)['head']);x0,y0,x1,y1=TIME_CARD;z,_=camera(t)
        gap=math.hypot(max(x0-x,0,x-x1),max(y0-y,0,y-y1))-35.2*z
        clearances.append(gap)
        day,phase,night=time_passage(t);days.append(day)
        sprite=text_sprite((('DAY ',WHITE),(str(day),'#f1cc78')),92,False)
        # Include the maximum finite overshoot of the date label.
        date_ink.append([673-sprite.width*1.035/2,586-sprite.height*1.035/2,
                         673+sprite.width*1.035/2,586+sprite.height*1.035/2])
    assert min(clearances)>8, 'Time card covers the head'
    assert sorted(set(days))==[1,2,3] and days==sorted(days)
    assert min(b[0] for b in date_ink)>86 and max(b[2] for b in date_ink)<994
    assert time_passage(11.08)[2]>.99 and time_passage(12.18)[2]>.99
    assert time_passage(12.70)[0]==3 and time_passage(12.70)[2]==0
    time_checks={'range_s':[TIME_START,TIME_END],'native_card_box':TIME_CARD,
                 'font_size_1080_px':92,'previous_font_size_1080_px':34,
                 'minimum_head_clearance_native_px':min(clearances),
                 'ordered_days':sorted(set(days)),'finite_nights':2}
    board([10.533,10.633,10.72,11.08,11.58,11.78,12.18,12.70,13.30,13.65,13.70,13.833],OUT/'encoded-time-passage.jpg')
    board([.2,1.28,2.4,3.35,4.32,4.8,5.65,6.4,7.65,8.6,9.75,10.48,11.7,13.1,14.8,17.6],OUT/'encoded-storyboard.jpg')
    board([3.9,4.1,4.217,4.333,4.63,4.8,5.5,5.65,6.3,6.4,7.15,7.4,8.0,8.9,9.75,10.05],OUT/'encoded-contacts.jpg',True)
    board([2.76,2.87,3.03,3.24,3.35,10.05,10.13,10.26,10.41,10.48,14.65,15.12],OUT/'encoded-support-reaction.jpg')
    board([3.467,3.5,5.467,5.5,7.05,7.083,10.483,10.5,13.8,13.833,14.183,16.267],OUT/'encoded-shot-cuts.jpg')
    decoded_frame(7.8,1080).save(ROOT/'poster.jpg',quality=95)
    decoded_frame(17.7,1080).save(OUT/'ending.jpg',quality=95)
    result={'scope':'mechanical and sampled-frame checks only',
            'video_sha256':file_sha256(FILM),
            'decode_errors':0,'frames':1080,'duration_s':18,'resolution':[1080,1920],'fps':60,
            'audio_channels':2,'audio_sample_rate':48000,'caption_ink_bounds':bounds,
            'time_passage':time_checks,
            'bone_max_errors_native_px':errors,'contacts':contacts,
            'arm_branch_flip':False,'near_foot_is_fixed_support':True,
            'far_foot_steps_s':[[2.76,3.35],[10.05,10.48]],
            'foot_sole_max_world_y':sole_max,'toe_heel_pivot_max_error_native_px':support_pivot_max,
            'full_1x_sensory_review':'pending','final_audio_listening':'pending',
            'release_status':'unpublished local preview'}
    (OUT/'checks.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'checks':'pass within mechanical scope','video_sha256':result['video_sha256'],'full_sensory':'pending','audio_listening':'pending'},ensure_ascii=False))

if __name__=='__main__':main()
