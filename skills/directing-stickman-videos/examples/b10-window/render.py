"""Build the local B10 motion study. Each segment is reusable if the source signature is unchanged."""
import subprocess as sp,json,hashlib,sys,os,concurrent.futures
from pathlib import Path
here=Path(__file__).resolve().parent
import argparse
parser=argparse.ArgumentParser(description='Render the B10 sample to a separate project folder')
parser.add_argument('--out',type=Path,required=True)
parser.add_argument('--test',action='store_true',help='12–17.5 second contact study')
args=parser.parse_args()
dst=args.out.resolve()
if dst==here or here in dst.parents or (here.parents[1]/'scripts/autopilot.mjs').exists() and here.parents[1] in dst.parents:parser.error('Choose a new folder outside the skill')
dst.mkdir(parents=True,exist_ok=False)
os.chdir(here)
work=dst/'cache'
work.mkdir(exist_ok=True,parents=True)
skill=Path(os.environ.get('B10_SKILL',here.parents[1]))
os.environ['NODE_PATH']=os.pathsep.join([str(skill/'node_modules'),os.environ.get('NODE_PATH','')])
output=dst/'window.mp4'
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def call(*args):sp.run([str(i) for i in args],check=True)
chunks=[(0,360),(360,720),(720,1050),(1050,1200)]
def render(bounds):
 a,b=bounds;dst=work/f'{a}.mp4'
 sig=hashlib.sha256(('|'.join(sha(p) for p in ['motion.cjs','stage.cjs','Poppins-Bold.ttf','timing-plan.json',__file__])+str((a,b))).encode()).hexdigest()
 side=work/f'{a}.sig'
 if side.exists() and side.read_text()==sig and dst.is_file() and (work/f'captions{a}.json').is_file():
  print('Reusing',a,b,flush=True)
  return
 print('Drawing',a,b,flush=True)
 with (work/f'{a}.log').open('wb') as log:
  n=sp.Popen(['node','stage.cjs','pixels',str(a),str(b),str(work/f'captions{a}.json')],stderr=log,stdout=sp.PIPE)
  v=sp.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-video_size','1080x1920','-pix_fmt','rgba','-framerate','60','-i','-','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','15','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-g','60','-threads','3','-an','-video_track_timescale','60000',str(dst)],stdin=n.stdout,stderr=log)
  n.stdout.close();nr=n.wait();vr=v.wait()
  if nr or vr:raise RuntimeError(str(log.name))
 if int(sp.check_output(['ffprobe','-loglevel','error','-show_entries','stream=nb_frames','-of','csv=p=0',str(dst)]))!=b-a:raise RuntimeError(str(dst))
 side.write_text(sig);print('Encoded',a,b,flush=True)
if __name__=='__main__':
 call('node','motion.cjs',work/'joints.json')
 if args.test:
  render(chunks[2]);call('ffmpeg','-loglevel','error','-y','-i',work/'720.mp4','-ss','12','-i','audio/original.m4a','-map','0:v','-map','1:a','-c','copy','-t','5.5',dst/'contact-preview.mp4');print(dst/'contact-preview.mp4')
 else:
  with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:list(pool.map(render,chunks))
  (work/'parts.txt').write_text(''.join("file '%s.mp4'\n"%a for a,b in chunks))
  call('ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',work/'parts.txt','-i','audio/original.m4a','-map','0:v:0','-map','1:a:0','-c','copy','-video_track_timescale','60000','-metadata','title=The Last Window | B10','-movflags','+faststart',output)
  print(sha(output),output)

