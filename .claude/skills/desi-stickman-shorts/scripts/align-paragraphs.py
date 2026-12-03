# Exact paragraph start times from local Whisper word timestamps -> para_starts.json (seconds into narration.wav)
import re, json, difflib, subprocess, numpy as np
from faster_whisper import WhisperModel
norm = lambda s: re.findall(r"[a-z0-9']+", s.lower())
paras = [p.strip() for p in open('script.txt', encoding='utf8').read().split('#### TRANSCRIPT')[-1].split('\n\n') if p.strip()]
ref, pidx = [], []
for i, p in enumerate(paras):
    w = norm(p); ref += w; pidx += [i] * len(w)
audio = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', 'narration.wav', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
m = WhisperModel('small.en', device='cpu', compute_type='int8')
segs, _ = m.transcribe(audio, beam_size=1, word_timestamps=True)
hw, ht = [], []
for s in segs:
    for w in s.words:
        for t in norm(w.word): hw.append(t); ht.append(w.start)
sm = difflib.SequenceMatcher(None, ref, hw, autojunk=False)
r2h = {}
for a, b, n in sm.get_matching_blocks():
    for k in range(n): r2h[a + k] = b + k
starts = []
for i in range(len(paras)):
    ws = [j for j, p in enumerate(pidx) if p == i]
    hit = next((r2h[j] for j in ws[:6] if j in r2h), None)
    starts.append(round(ht[hit] - 0.08, 3) if hit is not None else None)
print(len(paras), 'paras, unmatched:', [i for i, s in enumerate(starts) if s is None])
json.dump(starts, open('para_starts.json', 'w'))
print(starts)
