# Our channels: Raazdan and Rook Survive

This fork of [stickman-video-director](https://github.com/kaomei/stickman-video-director) is how we make two YouTube channels. It records what we make, how we make it, and what we've learnt works. The full production rules live in the skill at `.claude/skills/desi-stickman-shorts/SKILL.md`. This page is the overview.

## The two channels

| | **Raazdan** | **Rook Survive** |
|---|---|---|
| What | Urdu Shorts about the world's strange places, hidden history and secrets | English survival stories: fiction built on real survival science |
| Audience | Pakistan / Urdu speakers | US and international English speakers (never mention Pakistan) |
| Format | 9:16 vertical Short, 720x1280 canvas rendered at 1.5x (1080x1920), 60 fps, 45–70 s | 16:9 long video, 1920x1080, 24 fps, over 8 minutes (allows mid-roll ads) |
| Voice | Gemini TTS **Achernar**: soft, warm, like a friend telling you something amazing. Off-screen only. | Gemini TTS **Charon**, with a locked header file (`rook-voice-header.txt`). Never rewrite it; viewers notice. |
| Hero | Stick figure, round cream head, dot eyes, green-and-white striped scarf | **Rook**: round white face in an olive hood, white gloves, brown backpack |
| On-screen text | No subtitles. Big 1–3 word callouts (Roman Urdu / English) on the key word | Minimal titles and labels |
| Sound | Voice + quiet music (Kevin MacLeod, CC BY 4.0). **No sound effects.** | Same |

## Raazdan: what content works

Taken from the channel's real view counts (checked 2026-11-30):

- **Winners:** strange places on Earth (Socotra blood trees, Point Nemo, Lake Natron, Darvaza, Kawah Ijen, Snake Island), Islamic history (Fatima al-Fihri), and everyday Pakistani things with a hidden secret (Khewra pink salt).
- **Flops:** business and brand stories (Rolex, Lamborghini), foreign biographies and sport stories with no Pakistani or Islamic hook.
- **Rule:** pick 1) strange places, 2) Islamic history, 3) Pakistani secrets. **Check every title on both channel tabs (`/shorts` and `/videos`) before writing**, because the RSS feed only shows the latest 15 and repeats have happened.

## Rook Survive: what content works

- Fiction with a little real science. Don't turn it into a documentary.
- The story must feel lived-in: a hook (0–20 s), then a backstory before the danger (who Rook is, why he goes, what it pays), a tour of the base, then a slow build to the reveal (what he notices, the wrong first guess, the proof, the plain-English why), and a payoff of the backstory at the end.
- **Plot-hole pass before recording:** read every line as a sceptic and ask "why? how? how does he know?".

## How we write (both channels)

Skills used: `viral-video-writing` + `script-framework.md`.

1. **Hook in line 1** with a name and a reason ("Is jazeere par jaana mana hai… wajah: saanp" – "going to this island is forbidden… reason: snakes"). Clarity plus curiosity, no slow intro.
2. **"But / therefore" links** between beats, never "and then".
3. **Re-hook every 5–8 seconds.** The strongest fact lands at 60–80 % of the video.
4. **Hedge legends and disputed facts** ("kaha jata hai…", "scientists think…"). Verify every fact.
5. **Ending:** one easy **one-word comment ask** tied to the story ("Comment karein: HAAN ya NAHI"). No "subscribe" anywhere.
6. Every spoken line has an on-screen action (beat sheet).

## How we animate

No AI video. Three methods, all in code with Node canvas + ffmpeg:

1. **Code-drawn (newest, `ozone-project/snake-island/render_code.mjs`):** every character, creature, place and effect is drawn procedurally with our kit (`lib/stickfx.mjs`): the hero rig with a spring-physics scarf, cel shading, painterly foliage, water, clouds, light rays and fog. It needs no image quota and gives a look that is fully our own.
2. **Layered AI images (`lib/layered.mjs`):** empty backgrounds plus key-coloured character sprites from our Cloudflare image worker (`cloudflare-worker/`, FLUX.2 klein with reference images for consistent characters), cut out and animated in code: breathing "alive" warp, walk and run cycles, mouth-swap lip-sync for story characters who speak.
3. **Shared polish:** voice-timed cuts snapped to pauses, whip transitions with motion blur, handheld camera drift, impact = burst + shake + flash, contact sheet check before every full render.

**Shot grammar** (upstream B8): wide shot → close-up of the action → result → reaction face. Change the viewpoint every shot. Hold the payoff for 0.5–1 s.

## Design and style

- Bright, saturated cartoon. Dark-brown ink outlines, soft contact shadows, cool purple-blue shadows (never black), warm rim light.
- Atmospheric depth: far layers lighter and cooler, fog between layers, blurred foreground.
- **Frame 1 = the thumbnail:** the hero's face filling the screen, already reacting, with a 2-line title from frame 0. No establishing wide shot first.
- Titles use the kit's `title()`, which shrinks and slides inside the safe margins, so text never clips. Keep the bottom 18 % and the right 12 % clear for the phone UI.
- Last frame loops back to the hook face.
- **Thumbnail series look (Raazdan):** deep purple background, the hero's shocked face on the right, 2 lines of big text on the left (gold line 1, white line 2).

## Posting playbook

Adapted from Matheus Celtic's "Vida de Bloco" article; we use his method and ignore the hype and the sales pitch.

- Title: 50 characters or fewer, hook first, one CAPS word, **no hashtags**. Give 3 options (one in Urdu script).
- Every `UPLOAD.md` has: titles, a 1–2 line description with credits, **Category**, a pinned comment with the one-word ask, the thumbnail prompt, AI disclosure (No for stylised cartoons) and a schedule.
- Schedule, never publish instantly. Raazdan: **1 Short a day at 8 pm Pakistan time**. Rook: 12 pm US Eastern.
- After 48 h check **viewed vs swiped away** (target 75 % or more). If it's lower, fix frame 1 and the first 3 seconds. Find the exact second retention drops and change that beat next time. Never delete a stalled Short.
- YouTube doesn't punish AI; it punishes mass-produced near-copies ("inauthentic content"). Our own characters and new stories keep us original.

## What we learnt from the upstream authors' guide (Avery and Kaomei)

- Our layered method is their **Code Engine (B)**, customised.
- Approval gates: script → contact sheet + a short preview with audio → full render.
- Lock images that passed review; only regenerate the ones that failed (saves quota).
- For truly fluid motion (fights, dancing), their Model Engine (A) uses a video model. We stay code-only.

## Repo layout (our additions)

```
CHANNELS.md                              this page
.claude/skills/desi-stickman-shorts/     our production skill
  SKILL.md                               every rule, correction and lesson
  lib/stickfx.mjs                        v2/v3 drawing kit (hero, scarf, cel, canopy, water, title)
  lib/layered.mjs                        shared engine (sprites, cycles, lip-sync, timeline, compositor)
  scripts/gen-image.mjs                  Cloudflare worker client (batch, references, quota stop)
  templates/short-template.mjs           starting point for a new Short
  script-framework.md, voice-guide.md    writing and voice rules
cloudflare-worker/                       image worker (FLUX.2 klein + reference images) and deploy notes
ozone-project/<topic>/                   Raazdan Shorts: script.txt, render code, assets.json, UPLOAD.md
rook-survive/<topic>/                    Rook Survive long videos
```

Media (mp4, wav, generated images) is not committed; every video can be rebuilt from its script and render code. API keys live only in `.env` (`GEMINI_API_KEY`, `IMAGE_WORKER_URL`, `IMAGE_WORKER_KEY`), which git ignores.
