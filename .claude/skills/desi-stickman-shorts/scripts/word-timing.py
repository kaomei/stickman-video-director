# Exact timing from local Whisper: paragraph starts + every script word -> timing.json  (run inside a project folder)
# usage: python word-timing.py [narration.wav] [script.txt]
import sys, re, json, difflib, subprocess, numpy as np
from faster_whisper import WhisperModel
wav = sys.argv[1] if len(sys.argv) > 1 else 'narration.wav'; scr = sys.argv[2] if len(sys.argv) > 2 else 'script.txt'
norm = lambda s: re.findall(r"[a-z0-9']+", s.lower())
paras = [p.strip() for p in open(scr, encoding='utf8').read().split('#### TRANSCRIPT')[-1].split('\n\n') if p.strip()]
ref, disp, pidx = [], [], []
for i, p in enumerate(paras):
    for tok in p.replace('...', ' ').split():
        n = norm(tok)
        if not n: continue
        ref.append(''.join(n)); disp.append(re.sub(r'[.,?!:;"]', '', tok).upper()); pidx.append(i)
audio = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', wav, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
segs, _ = WhisperModel('small.en', device='cpu', compute_type='int8').transcribe(audio, beam_size=5, word_timestamps=True)
hw, hs, he = [], [], []
for s in segs:
    for w in s.words:
        n = ''.join(norm(w.word))
        if n: hw.append(n); hs.append(w.start); he.append(w.end)
sm = difflib.SequenceMatcher(None, ref, hw, autojunk=False); r2h = {}
for a, b, n in sm.get_matching_blocks():
    for k in range(n): r2h[a + k] = b + k
T = [None] * len(ref)
for i in range(len(ref)):
    if i in r2h: T[i] = [hs[r2h[i]], he[r2h[i]]]
known = [i for i in range(len(ref)) if T[i]]
for i in range(len(ref)):            # interpolate unmatched words (numbers etc.) between neighbours
    if T[i] is None:
        a = max([k for k in known if k < i], default=None); b = min([k for k in known if k > i], default=None)
        s = T[a][1] if a is not None else 0; e = T[b][0] if b is not None else s + .4
        T[i] = [s + (e - s) * .1, e - (e - s) * .1]
starts = [round(next(T[j][0] for j in range(len(ref)) if pidx[j] == i) - .05, 3) for i in range(len(paras))]
json.dump({'starts': starts, 'words': [[round(T[i][0], 3), round(T[i][1], 3), disp[i]] for i in range(len(ref))], 'matched': len(r2h), 'total': len(ref)}, open('timing.json', 'w'))
print('words matched', len(r2h), '/', len(ref), 'paragraph starts', starts)
