# Cut every pause longer than MAXP down to MAXP (keeps half on each side). Usage: python trim.py in.wav out.wav
import sys, re, subprocess, numpy as np, wave
MAXP = 0.4
src, dst = sys.argv[1:3]
log = subprocess.run(['ffmpeg', '-i', src, '-af', 'silencedetect=n=-42dB:d=0.2', '-f', 'null', '-'], capture_output=True, text=True).stderr
st = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', log)]; en = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]
pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', '24000', '-f', 's16le', '-'], capture_output=True).stdout, np.int16); sr = 24000
keep, pos = [], 0
dur = len(pcm) / sr
for a, b in zip(st, en + [dur] * (len(st) - len(en))):
    if a < 0.01: a = 0; b2 = max(a, b - 0.08); keep.append((pos, int(a * sr))); pos = int(b2 * sr); continue   # lead-in
    if b >= dur - 0.01: keep.append((pos, int((a + 0.15) * sr))); pos = len(pcm); break                          # tail
    if b - a > MAXP: keep.append((pos, int((a + MAXP / 2) * sr))); pos = int((b - MAXP / 2) * sr)
keep.append((pos, len(pcm)))
out = np.concatenate([pcm[x:y] for x, y in keep if y > x])
with wave.open(dst, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(out.tobytes())
print(src, round(dur, 1), '->', round(len(out) / sr, 1))
