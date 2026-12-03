# Stickman Video Director: Raazdan + Rook Survive fork

Make finished YouTube videos fully in code with Claude Code: script → voice → animation → render → upload pack.
This fork runs two channels:

| Channel | Format | Language | Voice | Hero |
|---|---|---|---|---|
| **Raazdan** | Shorts, 9:16, 1080×1920, 60 fps, 45–70 s | Simple Hindustani (understood in Pakistan, India, Bangladesh) | Gemini TTS **Achernar**, off-screen | Round cream head, green-and-white scarf, never speaks |
| **Rook Survive** | Long videos, 16:9, 1920×1080, 24 fps, **over 8 min** (mid-roll ads) | English, US audience | Gemini TTS **Charon** (locked header) | Rook: white face, bright green hoodie, white gloves, brown backpack |

Raazdan = strange places, Islamic history, everyday Pakistani things with a hidden secret.
Rook Survive = fiction survival stories built on real survival science, with a full backstory.

---

## 1. Folder map

```
.
├── README.md                     ← this file (the only top-level guide)
├── CHANNELS.md                   channel notes
├── .claude/skills/
│   ├── desi-stickman-shorts/     ★ OUR SKILL: all channel rules, pipelines and tools (start here)
│   │   ├── SKILL.md              the rulebook Claude follows for every video
│   │   ├── script-framework.md   hook / story / beat-sheet rules
│   │   ├── voice-guide.md        Gemini TTS headers and settings
│   │   ├── rook-voice-header.txt LOCKED Rook voice header (never edit)
│   │   ├── lib/layered.mjs       2D engine: AI layers, sprites, camera, timeline, compositor
│   │   ├── lib/motion.mjs        maps, routes, graphs, counters, tags (text always level)
│   │   ├── scripts/gen-image.mjs AI images from the Cloudflare worker (refs, batch, cache)
│   │   ├── scripts/trim-pauses.py      cut every pause to a maximum (no dead air, never clips words)
│   │   ├── scripts/check-voice.py      local Whisper: confirm every script line is in the audio
│   │   ├── scripts/align-paragraphs.py Whisper paragraph start times → exact cuts (no drift)
│   │   ├── scripts/word-timing.py      Whisper word times → caption timing
│   │   ├── scripts/ins3d-render.mjs    render three.js 3D inserts to frame sequences
│   │   └── templates/            starter render files
│   └── 3d-animated-shorts/       upstream 3D Shorts skill (reference, MIT)
├── skills/directing-stickman-videos/   upstream Stickman Video Director skill (engines, audio library, TTS tool)
├── three3d/                      three.js renderer for Raazdan 3D Shorts
│   ├── render.mjs                headless Chrome → frames → ffmpeg (+ timing.json support)
│   └── c3d/kit.js                3D kit: rig, post chain, faces, cast, camera, captions, number cards
│       c3d/<topic>.js/.html      one scene file per video
├── cloudflare-worker/            the FLUX image worker (deploy notes in DEPLOY.md)
├── docs/audio-license-archive/   licence proof for the bundled audio library
├── tests/                        upstream checks
├── ozone-project/                Raazdan video projects (git-ignored, local only)
├── rook-survive/                 Rook Survive video projects (git-ignored, local only)
└── ricksclips-style/             optional third-party Blender kit (git-ignored, see §6)
```

---

## 2. Skills in this repo (and where they come from)

| Skill | Path | What it does | Source |
|---|---|---|---|
| **desi-stickman-shorts** | `.claude/skills/desi-stickman-shorts/` | Our production skill for Raazdan and Rook Survive: rules, voice, image, timing, render and upload-pack steps | This repo |
| **directing-stickman-videos** | `skills/directing-stickman-videos/` | Original Stickman Video Director: Code Engine and Model Engine styles, Gemini media tool, audio library | [kaomei/stickman-video-director](https://github.com/kaomei/stickman-video-director) (MIT) |
| **3d-animated-shorts** | `.claude/skills/3d-animated-shorts/` | 3D cartoon Shorts engine (rigged stick characters, post chain); our `three3d/c3d` kit is built on it | [thuann-vn/claude-3d-animated-shorts](https://github.com/thuann-vn/claude-3d-animated-shorts) (MIT) |

Also used: motion helpers ported from *claude-animation-skills* (map-route, graph, minimalistic-graphics), Kenney and KayKit 3D props (CC0), Kevin MacLeod music (CC BY 4.0).

---

## 3. Setup

1. Install **Node.js 18+**, **Python 3.10+**, **ffmpeg**, and **Google Chrome**.
2. `cd skills/directing-stickman-videos && npm install` (canvas, sharp, TTS tool).
3. `cd three3d && npm install` (three, postprocessing, n8ao, puppeteer-core). Download the rig `Xbot.glb` from the three.js examples into `three3d/c3d/assets/rigs/`.
4. `pip install faster-whisper` (local voice checks and timing).
5. Create a `.env` in the repo root (never commit it):
   - `GEMINI_API_KEY`, `GEMINI_API_KEY2` (TTS; the second key is the fallback on 429)
   - `IMAGE_WORKER_URL`, `IMAGE_WORKER_KEY` (+ `IMAGE_WORKER_URL2`, `IMAGE_WORKER_KEY2`) for the Cloudflare FLUX worker
6. Open the repo in Claude Code and ask for a video. Claude reads `.claude/skills/desi-stickman-shorts/SKILL.md` first.

---

## 4. The house styles

| Style | Used for | Engine |
|---|---|---|
| **Raazdan Paint** | Journeys, people, legends | AI-painted backgrounds + hero pose sprites, animated with `lib/layered.mjs` + `lib/motion.mjs` |
| **Raazdan 3D** | Science and "how is that possible" stories | three.js toon 3D (`three3d/c3d/kit.js` + a scene file), rendered by `three3d/render.mjs` |
| **Rook Survive v5** | Long survival stories | AI backgrounds + pose sprites + three.js 3D inserts streamed into the 2D compositor |

---

## 5. How to make a video (what Claude does, step by step)

1. **Topic + facts.** Check the channel's existing titles first (no repeats). Pick a story with a person, a trick or danger, and a twist. Check facts and hedge disputed ones.
2. **Script** (`script-framework.md`). Raazdan: hook in the first line, mocked underdog, time markers, twist, everyday comparison, one-word comment ask. Rook: hook → backstory with a money reason → base tour with planted objects → mistake → wrong first instinct → science explained → payoff of every planted object → lingering detail. Plot-hole pass. **The user approves the script before anything is made.**
3. **Voice.** Gemini TTS with the channel's locked header (Raazdan: `gemini-3.1-flash-tts-preview` + Achernar; Rook: `rook-voice-header.txt` + `gemini-2.5-flash-preview-tts` + Charon, in 8 parts). Then:
   - `check-voice.py`: every line must be present (regenerate any part with missing lines);
   - `trim-pauses.py` (max pause 0.25–0.3 s): no dead air, a slightly faster feel, never time-stretched;
   - `align-paragraphs.py` / `word-timing.py`: exact cut and caption times.
4. **Shot list.** One row per sentence: what is shown, where, in what state, the character's pose. **Every sentence gets a literal image of what is being said.**
5. **Art.** AI backgrounds and sprites from `gen-image.mjs` (Rook master as reference; new cast "in the same art style as image 1"; magenta key for Rook, green for others), three.js scenes for science shots and cut-aways.
6. **Preview.** Contact sheet of every shot; fix framing, size, clipped text and empty frames.
7. **Render** in the background, then check length, dead air (silencedetect) and loudness (−14 LUFS).
8. **Upload pack** (`UPLOAD.md` in the project): 3 titles, description with credits (and chapters for long videos), tags, category, pinned comment, thumbnail prompt with reference frames, facts check, schedule.

### Hard rules (from user feedback)
- **No sound effects.** Voice + quiet music only; a different music track every video.
- **No walking or running characters.** Acting poses only; motion comes from the camera, cuts and effects.
- **Text is always level** (no tilted tags or cards).
- **No on-screen talking narrator.** The narrator is an off-screen voice; the hero never speaks.
- Never change the locked voice headers. Never time-stretch the voice.
- No glasses on 3D characters (they hide the eyes); nothing in front of faces.
- Secrets live only in `.env`; never in code, docs or commits.

---

## 6. Optional: Ricks-style Blender kit

`ricksclips-style/` (by @caesarscales, MIT, not part of this repo) renders 2D `rick.js` character cards inside inked Blender 3D sets. It worked for the Raazdan "Al-Biruni" Short (Blender 5.3, about 3 s per frame on integrated graphics, so roughly 1.5–2.5 hours per Short). Use it only when asked; the default styles above are faster. Its rules live in its own folder.

---

## 7. Credits and licences

- Original project: [kaomei/stickman-video-director](https://github.com/kaomei/stickman-video-director) by Avery & Kaomei (MIT).
- 3D engine: [thuann-vn/claude-3d-animated-shorts](https://github.com/thuann-vn/claude-3d-animated-shorts) (MIT; licence kept in `three3d/c3d/`).
- 3D props: Kenney and KayKit (CC0). Music: Kevin MacLeod, incompetech.com (CC BY 4.0; credit in every description). Voice: Google Gemini TTS.
- Licence: MIT (see `LICENSE`).
