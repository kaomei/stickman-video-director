"""Build the local B10 preview from code and original audio. Never publishes."""
import argparse
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--render', action='store_true', help='Explicitly rebuild picture frames')
    ap.add_argument('--audio', action='store_true', help='Explicitly rebuild synthesized audio')
    a = ap.parse_args()
    if a.render or not (ROOT / 'picture.mp4').exists():
        subprocess.run([sys.executable, str(ROOT/'source/render.py'), '--output', str(ROOT/'picture.mp4')], check=True)
    if a.audio or not (ROOT / 'audio/mix.wav').exists():
        subprocess.run([sys.executable, str(ROOT/'source/make_audio.py')], cwd=ROOT, check=True)
    out = ROOT/'B10-先种下再等待-V3-竖屏预览.mp4'
    # V3 changes picture only: retain the exact already encoded V2 AAC packets.
    saved_aac=ROOT/'audio/final-audio.m4a'
    audio=saved_aac if saved_aac.exists() and not a.audio else ROOT/'audio/mix.wav'
    audio_codec=['-c:a','copy'] if audio==saved_aac else ['-c:a','aac','-b:a','256k','-ar','48000','-ac','2']
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','warning','-y',
                    '-i',str(ROOT/'picture.mp4'),'-i',str(audio),
                    '-map','0:v:0','-map','1:a:0','-c:v','copy',*audio_codec,
                    '-t','18','-movflags','+faststart',
                    '-metadata','title=Start Before You Feel Ready',
                    '-metadata','comment=B10 local code preview; no narration; unpublished',str(out)], check=True)
    print(out)

if __name__ == '__main__':
    main()
