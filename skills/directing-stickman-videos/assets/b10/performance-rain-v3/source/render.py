import argparse,sys,subprocess,time,json,hashlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from scenes import SCENES

def file_sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(256 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()

def render(key,width,fps,draft=False):
    root=Path(__file__).resolve().parents[1];out=root/key;out.mkdir(exist_ok=True)
    path=out/('draft.mp4' if draft else 'preview.mp4');log=out/('draft-render.log' if draft else 'render.log')
    w=width;h=round(width*16/9);scene=SCENES[key]
    cmd=['ffmpeg','-y','-hide_banner','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r',str(fps),'-i','pipe:0']
    audio=out/'stems/mix.wav'
    if audio.exists():cmd+=['-i',str(audio)]
    cmd+=['-c:v','libx264','-threads','2','-preset','veryfast','-crf','19' if not draft else '22','-pix_fmt','yuv420p']
    if audio.exists():cmd+=['-c:a','aac','-b:a','192k']
    cmd+=['-t','10','-movflags','+faststart',str(path)];start=time.time()
    with log.open('w') as f:
        p=subprocess.Popen(cmd,stdin=subprocess.PIPE,stderr=f)
        for i in range(fps*10):
            p.stdin.write(scene.frame(i/fps,w).tobytes())
            if i%(fps*2)==0:print(f'{key} {i/fps:.1f}/10 {time.time()-start:.1f}s',flush=True)
        p.stdin.close();status=p.wait()
    if status:raise RuntimeError(str(log))
    result={'title':scene.title,'video':str(path.resolve()),'sha256':file_sha256(path),'width':w,'height':h,'fps':fps,'duration':10,'voice_over':False,'captions':[{'start':a,'end':b,'lines':ls,'highlight':word} for a,b,ls,word in scene.captions],'sound_cues':[{'time':t,'event':e} for t,e in scene.cues],'beats':[{'start':a,'end':b,'action_consequence':s} for a,b,s in scene.beats],'status':'local_portrait_revision_pending_user_review','normal_speed_visual':'not_checked','final_encoded_listening':'not_checked'}
    (out/('draft.json' if draft else 'metadata.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(f'{key} complete {path}',flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('key',choices=SCENES);p.add_argument('--width',type=int,default=1080);p.add_argument('--fps',type=int,default=60);p.add_argument('--draft',action='store_true');a=p.parse_args();render(a.key,a.width,a.fps,a.draft)
