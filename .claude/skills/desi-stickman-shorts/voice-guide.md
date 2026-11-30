# Human-like Gemini voice (tested 2026-11-24)

**Model:** `gemini-3.1-flash-tts-preview`. **Voice: Achernar (soft) — the approved Raazdan voice** (Sulafat warm = backup) — user found Kore 'angry / AI slop' (Kore is a *firm* voice). Other gentle female options: Vindemiatrix (gentle), Despina (smooth). Fallbacks: `gemini-2.5-flash-preview-tts`, `gemini-2.5-pro-preview-tts` (separate quotas). One request per script; quota is per key per day — on HTTP 429 wait or switch key/model.

## Script file format (put this in script.txt — the whole file is sent)
```
# AUDIO PROFILE: Sana
A young Pakistani woman with a soft, sweet, warm voice, chatting naturally with a close friend in Urdu.

## THE SCENE: A cosy evening at home
She is relaxed and smiling, telling her friend something interesting she just learned. Gentle and sincere, not performing.

### DIRECTOR'S NOTES
Style: Soft, sweet and warm, like a real person talking — not a narrator, not an announcer. Gentle smile in the voice. No exaggerated drama, no stretched words.
Pace: Relaxed, natural everyday speed with smooth flow between sentences.
Accent: Natural Pakistani Urdu.

#### TRANSCRIPT
<Urdu paragraphs, blank line between beats>
```
**Do NOT** write "dramatic", "intrigue", "gripping", "tense" for Raazdan — it makes the voice sound angry/over-acted. Keep it a friend talking, not a performance.
Change the SCENE + Style emotion per video (tense for danger, gentle empathy for human stories). Rook Survive: male Charon, English, "calm survival documentary narrator".

## Rules (from Google's prompting guide + tests)
- Vivid, specific direction beats one-word labels ("vocal smile, intimate, slowing on reveals" not "dramatic"). Vague prompts make the model read the notes aloud or refuse.
- NEVER ask for "dramatic pauses" — it produced 11 min of noise / 27 s silences on 2.5 Flash.
- Pacing inside the transcript: commas, em-dashes (—) and "..." for natural hesitation; only where a reveal follows. Optional inline tags in English even for Urdu text: `<short pause>`, `<breath>`, `<sigh>` (3.1) — max 1–2 per script.
- Keep style, text and tags pointing at the same emotion.
- Sanity check after generation: duration ≈ transcript only (Urdu ≈ 2.2–2.6 words/s). If much longer, it read the notes or produced junk → regenerate to a NEW filename.
- Check pauses with silencedetect; if any > 0.8 s, tighten: `ffmpeg -i in.wav -af "silenceremove=stop_periods=-1:stop_duration=0.42:stop_threshold=-35dB:stop_silence=0.32" narration.wav`.
- Scene cuts: split the TRANSCRIPT section by blank lines, place cuts by character share, snap to nearest real pause (see ozone-project/khewra/render.mjs).

## Locked Raazdan voice (user-approved, 2026-11-25)
- Copy the director header EXACTLY from `ozone-project/derinkuyu/script.txt` (Sana, "cosy evening at home… amazing true story… quiet wonder, not performing"). Do not add extra moods (e.g. "playful humour") — the user noticed the difference.
- **Never speed up the voice with atempo** — even 1.06x made it sound worse. To shorten a video, shorten the script instead.
