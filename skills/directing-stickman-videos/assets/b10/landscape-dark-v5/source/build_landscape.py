"""Rebuild this local 16:9 sample, retaining the exact source AAC."""
from pathlib import Path
import subprocess,sys,argparse
root=Path(__file__).resolve().parent
p=argparse.ArgumentParser();p.add_argument('--output',type=Path,default=root/'one-more-video-16x9-v5.mp4');a=p.parse_args();a.output.parent.mkdir(parents=True,exist_ok=True)
picture=root/'landscape-picture.mp4'
subprocess.run([sys.executable,str(root/'animation/render_landscape.py'),'--output',str(picture)],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',str(picture),'-i',str(root/'audio.m4a'),'-map','0:v:0','-map','1:a:0','-c','copy','-t','16','-movflags','+faststart',str(a.output)],check=True)
print(a.output)
