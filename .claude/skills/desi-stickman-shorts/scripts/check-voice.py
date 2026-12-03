# usage: python stt.py v1.wav v2.wav ... -> prints word-diff ratio vs partN.txt
import sys, re, difflib, subprocess, numpy as np
from faster_whisper import WhisperModel
m = WhisperModel('small.en', device='cpu', compute_type='int8')
norm = lambda s: re.findall(r"[a-z0-9']+", s.lower())
for f in sys.argv[1:]:
    n = re.findall(r'\d+', f)[0]; ref = open(f'part{n}.txt', encoding='utf8').read().split('#### TRANSCRIPT')[1]
    segs, _ = m.transcribe(np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32), beam_size=1); hyp = ' '.join(s.text for s in segs)
    a, b = norm(ref), norm(hyp); sm = difflib.SequenceMatcher(None, a, b)
    miss = [' '.join(a[i1:i2]) for op, i1, i2, j1, j2 in sm.get_opcodes() if op in ('delete', 'replace') and i2 - i1 > 2]
    print(f, len(a), 'ref words', len(b), 'heard', 'match %.2f' % sm.ratio(), 'MISSING:', miss, flush=True)
