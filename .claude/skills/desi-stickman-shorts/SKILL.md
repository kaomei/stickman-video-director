---

## ★★★ START HERE — current way of working (2026-12-03; newest rules win over anything older below)
1. Script first, user approves it. Rook: story rules + plot-hole pass; Raazdan: hook + formula + one-word comment ask.
2. Voice: locked header per channel → `scripts/check-voice.py` on every part → `scripts/trim-pauses.py` (max pause 0.25–0.3 s) → `scripts/align-paragraphs.py` (cuts) / `scripts/word-timing.py` (captions). Never time-stretch.
3. Shot list sentence by sentence; **every sentence gets a literal image** of what is said (see "Straight text + literal visuals").
4. Art: AI images via `scripts/gen-image.mjs` (Rook master as ref, new cast "same art style as image 1"), three.js 3D inserts via `scripts/ins3d-render.mjs` for science/cut-aways.
5. **No walking/running. No SFX. No tilted text. No on-screen narrator.**
6. Contact sheet of every shot → fix → background render → check length, dead air, −14 LUFS → `UPLOAD.md`.
Reference projects: `rook-survive/solar-storm/` (Rook v5), `ozone-project/matka-fridge/` (Raazdan 3D), `ozone-project/al-jazari/` (Raazdan Paint).
name: desi-stickman-shorts
description: Make Desi Stickman (Urdu, vertical Shorts) and Rook Survive (English, 16:9 survival stories) videos fully in code with the v2 animation kit — tapered limbs, rim light, contact shadows, spring-physics scarf, anticipation/overshoot, squash & stretch, depth fog, light rays, loop endings. Use when the user asks for a new Desi Stickman short, a Rook Survive video, upload packs, or thumbnail prompts.
---

# Desi Stickman / Rook Survive — production skill (v2)

Builds on `skills/directing-stickman-videos` (B2 colourful hand-drawn grammar, audio library, Gemini TTS script). This skill adds our channel rules and the upgraded animation kit.

## Channels
| | Raazdan (formerly Desi Stickman) | Rook Survive |
|---|---|---|
| Format | 9:16 Short, 1080x1920, 60 fps, 45–70 s | 16:9, 1920x1080, 24 fps, over 8 min (mid-roll ads) |
| Language | **Simple Hindustani** (understood in Pakistan, India and Bangladesh — see script-framework.md §0) narration, **no subtitles** (big 1–3 word English callouts only) | English narration |
| Voice | Gemini TTS **Achernar** (soft sweet female — user-approved; Kore sounded angry) | Gemini TTS **Charon** (male) |
| Hero | round cream head, dot eyes, **green-white scarf** | **Rook**: round white face in olive hood, white gloves, brown backpack |
| Topics | unique world mysteries / places / history (not average social topics) | fictional survival story built on real survival science; unusual settings |

## ★★ Two house styles (user, 2026-12-02: "keep both, make them different and unique, give them names")
Every Raazdan Short uses ONE of these two styles. Never mix them in one video, and keep their looks apart so the channel has two recognisable series.

| | **Raazdan Paint** (AI-painted layered 2D) | **Raazdan 3D** (three.js toon 3D) |
|---|---|---|
| Engine | `lib/layered.mjs` + `lib/motion.mjs`, AI images from the Cloudflare worker (`scripts/gen-image.mjs`) | `three3d/c3d/kit.js` + one scene file per video, `three3d/render.mjs` |
| Hero | AI sprite poses from `ref/h_master.jpg` (round cream head, green-and-white scarf, magenta key) | Rigged Xbot cast via `makeHero()` (cream head, cream kurta, green-and-white scarf) |
| Look | Warm painterly storybook plates, dark-brown ink, soft paper texture, gentle parallax and camera drift | Lit 3D sets with real materials, ACES cinematic grade, bloom, DOF, AO; brightness ~100–130 |
| Text | Big rounded pill tags (`M.tag`) and `title()` cards, colourful | Small one-word captions (Inter Black, 70 % height) + Anton number cards; labels pinned in 3D |
| Motion | Pose swaps with squash, map routes, counters, sparkles | Real camera moves (crane, push-in, orbit), rigged acting (point, laugh, cheer, crouch), blinks |
| Best for | History and people stories, maps, journeys, legends (Mansa Musa, Ibn Battuta, Al-Jazari, Kohinoor) | Science and "how is that possible" stories with objects, places and cut-aways (Kola hole, Iron Pillar) |
| Script | §0 simple + engaging rules (put the viewer inside the scene, guesses, a choice at the end) | Story formula: odd act → doubter's quoted joke → stubborn reply → time passes → twist → number + everyday comparison → loop line |
| Title tag in UPLOAD.md | `Raazdan Paint` | `Raazdan 3D` |
| Thumbnail | AI prompt in the painterly look | AI prompt with `ref_hero.jpg` + `ref_site.jpg` cut from the video, plus a two-part Anton hook (white top, yellow bottom) |

**Choosing:** if the story needs a real object you can turn around, cut open or zoom into, or a place with depth, use Raazdan 3D. If it is a journey, a portrait of a person or a legend told across eras, use Raazdan Paint. Alternate the two on the schedule so the feed has variety.

## ★ DEFAULT METHOD (user, 2026-12-01: "this was the best way to make Shorts")
Every new Raazdan Short and Rook video is made like `ozone-project/al-jazari/` (Short) and `rook-survive/slot-canyon/` (long):
1. **Script** in simple Hindustani with the engagement devices in `script-framework.md` §0 (viewer is inside the story, mid-video guess, everyday comparisons). Facts checked, hedged.
2. **Voice**: Achernar (Raazdan, header copied from the last Short) / locked Charon header (Rook). Check every file for dead air with silencedetect.
3. **Art = layered AI**: 5–7 EMPTY backgrounds + our hero as AI-drawn pose sprites (master from the reference image → ~10 poses + 2 face close-ups, magenta key) from the Cloudflare workers. The hero acts in poses that swap on the voice beat; he never speaks.
4. **Code on top** (`lib/layered.mjs` + `lib/motion.mjs`): one shared camera per shot, pose swaps with squash, alive warp, tags/pills, counters, map routes, graphs, diagrams, rising water, whip/fade cuts.
5. **Gates**: contact sheet of every shot → fix → full render in the background → UPLOAD.md (titles, teaser description + channel line, 15–20 tags, category, pinned comment, thumbnail prompt, schedule).

## Workflow
1. **Topic + facts**: pick something visual and little-covered; verify facts (web search). Hedge disputed facts ("kaha jata hai").
2. **Script**: follow `script-framework.md` exactly — facts sheet → shape (mystery/survival/before-after) → 5 hooks scored → 8-beat structure with BUT/THEREFORE links, re-hook every 5–8 s, strongest fact at 60–80 %, callback + loop ending, no outro → beat sheet (every line has an on-screen action) → stopwatch checklist. Optionally score the draft with the `viral-video-writing` skill's `scripts/score.py`.
3. **Voice**: follow `voice-guide.md` — script.txt uses the AUDIO PROFILE / SCENE / DIRECTOR'S NOTES / TRANSCRIPT format, model `gemini-3.1-flash-tts-preview`, voice **Achernar** (Raazdan default — user loves it; NOT Kore) / Charon (Rook):
   `set -a; . ./.env; set +a; node skills/directing-stickman-videos/scripts/gemini-media.mjs speech --allow-network --model gemini-3.1-flash-tts-preview --voice Achernar --text script.txt --output narration.wav`
   Check duration + pauses; tighten pauses > 0.8 s. On 429, switch model or wait. The script refuses to overwrite — use a new filename per attempt.
4. **Timing**: `ffmpeg -i narration.wav -af silencedetect=n=-35dB:d=0.3 -f null -` → cut scenes on real pauses (`CUTS`).
5. **Render**: copy `templates/short-template.mjs` → `ozone-project/<topic>/render.mjs`; import `lib/stickfx.mjs`. Preview with `PREVIEW=t1,t2,... node render.mjs`, build a contact sheet with ffmpeg `xstack`, look at it, fix, then full render (background).
6. **Audio**: voice 1.0, music 0.04–0.05, SFX 0.2–0.35, max 2–3 SFX (user wants little background sound). `AUDIO_ONLY=1` remixes without re-rendering.
7. **Deliver**: mp4 + `UPLOAD.md` (3 titles incl. one Urdu-script, description with credits, tags, pinned comment, category, thumbnail prompt). Report honestly: say you did not listen to audio.

## Quality checklist (v2 kit — use every time)
- **Anticipation → action → overshoot → settle**: use `keys(lt, [[t,pose],[t,pose,backOut]...])` for every big action (crouch before reach, recoil overshoot).
- **Squash & stretch 5–12%** on impacts/landings/reactions (`squash`, `headPop`); text pops with `backOut`/`elastic`.
- **Follow-through**: scarf is a verlet spring chain (`scarfSim`, pass a stable `id` per character); it lags and settles automatically.
- **Moving holds**: never freeze — `hero` has breathing noise, eye saccades, blinks, micro head tilt. Don't add pointless fidgeting.
- **Lighting**: set `light` (-1/+1) and `rim` colour to match the scene's key light; `contact` shadow under feet; `rays` for sun/sunset; `glow` for fire/lamps; `vignette`; `paper` grain.
- **Depth**: 3+ parallax layers, `fog` between them, blurred foreground (`reeds(...blur)`), camera `cam` push/pull with `eio`, `shake` only on impacts.
- **Composition**: change viewpoint every shot (map card, wide, close-up, cross-section, top-down). Keep bottom 18 % / right 12 % clear (phone UI). Hand must touch held props.
- **Pacing**: visual change every 1.5–3 s; frame 1 already has motion + title.
- **v3 graphics (every object/nature element)**: atmospheric perspective via `atmos(col, depth)` — far = lighter, cooler, desaturated, softer edges; `cel()` two-tone shading on all props (lit side + cool shadow side + rim band); shadows are `shadeOf()` cool purple/blue, never black; foliage with `canopy()` painterly dabs (lit/mid/shadow tones + wind sway); skies with `cloud()` (shaded flat bottoms, drift); seas with `water()` (sun glitter, ripples); near layer `grass()` sway; finish with `wash()` + `paper()`.
- **Beat sheet + kinetic text** (see `script-framework.md` §5–6): every spoken line has an on-screen action; animate only the key word, on the voice beat; motion matches meaning (slam / elastic / slow fade); pattern break at 40–60 %.
- **Loop**: last ~1 s re-draws the hook frame; no spoken outro; CTA lives in the pinned comment.
- Fire: `flames()` tongues + small additive particles (big particles alone look like bokeh blobs).
- **Text must never clip**: always use the kit's `title()` (auto-shrinks to 88 % width and slides inside 5 %/7 % margins). Never hand-roll fillText near edges. `title()` works in SCREEN coordinates — never call it inside a translated/scaled sub-transform (e.g. inside a phone mock-up); map the position to screen coords first. On every contact sheet, check each title's first and last letters are fully visible.
- Emoji/✔/⚠ glyphs do not render in the canvas font — draw shapes instead.

## Thumbnail prompts
Lead with a strange/contradictory image (curiosity gap), hero face brightest point, **0–2 words** of text added later by the user (AI garbles text, esp. Urdu). Shorts 9:16; Rook 16:9. Give 2 options for YouTube Test & Compare.

## Credits
Kevin MacLeod tracks: `"<Title>" Kevin MacLeod (incompetech.com), licensed under CC BY 4.0`. Voice: Google Gemini TTS. SFX: CC0 (check catalog.json for CC-BY items).

## Rules
Never print or write the API key; it lives in `.env` as `GEMINI_API_KEY`. British spelling, metric units, ISO dates in docs.

## Lessons from upstream B8 (pulled 2026-11-24) — apply to every video
Reference: `skills/directing-stickman-videos/references/b8-*.md`, sample board `assets/b8/approved-midas-r3-v1/shot-language-board.jpg`.
- **Shot grammar beats limb wiggle.** Build each beat as: establishing wide → **contact insert** (big close-up of the hand/object/action) → **result** (object changed) → **reaction close-up** of the hero's face. Every cut must add information; richness comes from information change, scale change and stillness, not constant arm movement.
- **Close-ups are allowed and needed.** Our videos are mostly full-body wides — add hero face close-ups (head + shoulders, scale 3–4) and object inserts (hand touching jar/rock/phone filling the frame).
- **Painted layered backgrounds** (B8 uses AI-painted scenes + separate character layers, animated in code): if image generation is available, generate each location as a clean background plate with NO characters, then draw our stickman on top in code. Move all layers with ONE shared camera transform; never slide a background alone; feet + contact shadow stay registered to the ground.
- **Hold the payoff.** After a camera move, let it settle and hold 0.5–1 s on the result/reaction.
- **Quality gates per shot** (check first / middle / last / max-movement frame): full-body shots show head-to-feet inside safe area; no foot sliding or floating; held props actually touch the hand; the hero's own left/right hand stays consistent across cuts; titles never clipped.
- **Delivery check**: voice, music, SFX and on-screen text actually present in the final MP4 (`skills/directing-stickman-videos/scripts/b-delivery-completeness.mjs` exists for formal checks).

## Painted background plates (user's Cloudflare image worker — FLUX.2 Klein, 720x1280)
- Endpoint + key come ONLY from `.env`: `IMAGE_WORKER_URL`, `IMAGE_WORKER_KEY` (never write them into code, docs or chat). Request = GET `<url>?key=<key>&prompt=<url-encoded prompt>` → JPEG.
- Per video: `plates.json` (shared style suffix + one prompt per location) and `fetch_plates.mjs` → `plates/*.jpg` (see `ozone-project/derinkuyu/`). Load with `loadImage` from @napi-rs/canvas and draw full-frame, moved by ONE shared camera transform; stickman + contact shadow drawn on top in code.
- Plate prompts: describe an EMPTY location (no people/animals/text), same style suffix every time: "Painterly 2D cartoon background plate, dark-brown ink contours, grouped cel shading with painterly texture, rich warm directional light, cinematic depth, vertical 9:16 composition. Empty scene, no people, no characters, no animals, no text, no letters, no watermark."
- Keep key action readable in code on top of plates (rolling stone, hammer, counters) — the plate is the set, code is the acting. Add B8 inserts (zoomed plate crop + action) and reaction close-ups (hero scale ~4.2 from bottom).

## Rook Survive — AI-image-only production (tested 2026-11-24, deleted folder)
- Worker supports `ratio=16:9|9:16|1:1|4:5|3:2|2:3|21:9`, `width/height`, `seed` (code in `cloudflare-worker/worker.js`). Rook videos: `ratio=16:9`, fixed `seed=4242`.
- **Rook character lock** (paste into every image prompt): "Rook, a cute stick-figure character: round plain white face with two black dot eyes and a small mouth, olive-green hooded cloak, white gloves, white shoes, thin black stick legs, small brown leather backpack, small headlamp on the hood". Style lock: "Painterly 2D cartoon illustration, dark ink contours, cel shading with painterly texture, cinematic lighting, rich atmosphere, wide 16:9 composition. No text, no letters, no watermark." → consistent Rook across 23 images.
- One image per script paragraph; code adds only motion: Ken Burns (alternate push/pull + small pan), crossfade 0.6 s, FX overlays (rain, drips, water shimmer, ripples, flicker, glow), short captions for rules/days.
- Voice: Charon. `gemini-3.1-flash-tts-preview` returned NO audio for this survival script (likely safety filter on "die/kill") → use `gemini-2.5-flash-preview-tts` with the same profile/notes header. Split long scripts into ~200-word parts (TTS ~4,000-byte limit), join with 0.6 s gaps.
- Failed image (HTTP 500)? re-run `ONLY=s04 node fetch_plates.mjs`. If the error says "daily free allocation of 10,000 neurons", the Cloudflare free quota is used up (~35–40 images/day); it resets at 00:00 UTC — no retrying helps.
- **Rook character (current)**: "a smart athletic stick-figure man with a confident posture… fitted bright green hoodie with the hood up, white gloves, white snow boots, small brown backpack" (replaces the olive cloak).

## Rook Survive — story detail rules (user feedback 2026-11-25: "details are missing, explain properly")
Rook Survive is for a **US / international English audience** — no Pakistan references, use US-friendly details (dollars, US upload times ~ 12–3 pm ET), but keep metric units in docs.
Rook stories are **FICTION with a little real science** — don't over-research or turn them into documentaries. But the story must feel lived-in:
1. **Hook (0–20 s)** — the mystery/danger tease.
2. **Backstory before the danger (~60–90 s)**: who Rook is (his job back home, his problem — e.g. a broke mechanic), **why he goes** (the advert/offer), **what it pays** and what he'll do with the money, what he had to pass to get it (tests/interview), **what his job there is**.
3. **Show the home/base**: tour the place (buildings, his room size, food, radio, gear) and plant objects that pay off later ("Remember that whiteboard").
4. **Never jump straight to the reveal.** Build to it: what he notices, what he thinks first (wrong explanation), what he checks, then the proof, then **explain the why** in plain words.
5. **Pay off the backstory at the end** (he goes home with the money / opens the workshop) + one lingering detail.
6. **Plot-hole pass before TTS (mandatory)**: read every line as a sceptical viewer and ask "why? / how? / how does he know? / how did he see it? / how did he survive that?". Every event needs its cause in the script (e.g. *why* the last plane is the last one, *why* a dead generator matters = no heat, *how* footprints survived a storm, *how* he sees in polar night). The Short and long video must not contradict each other.
7. Example: `rook-survive/antarctica/transcript.txt` (v2, ~8:40 — over 8 min allows mid-roll ads).

## Layered AI-image animation (default since 2026-11-26) — B4 layers + B8 poses, no AI video
Examples: `ozone-project/hachiko/render.mjs` (9:16, 60 fps), `rook-survive/air-pocket/render.mjs` (16:9 long, 24 fps).
- Generate **empty backgrounds** + **separate sprites** (each character pose / object) via `fetch.mjs` + `assets.json` (bg 720x1280 or 1280x720, sprites 768x768, seed 4242). Sprites on a flat key colour; code keys them out, trims them, and animates them.
- **Key colour:** green `#00FF00` by default. **Rook = magenta `#FF00FF`** (his hoodie is green, and a green key erases it). List those sprites in `assets.magenta`.
- **Poses = drawn whole frames (B8):** generate A/B frames for walks (`r_walk1/2`), actions (stitch1/2, run/kick), and alternate them at 4–6 Hz with a step bob. Swap poses on story beats (happy → angry → shocked) with a small squash.
- **"Alive" strip-warp:** draw idle sprites in 24–28 horizontal strips with a top-weighted sine sway and 1.5% breathing, so nothing ever freezes.
- **Depth:** weather in back + front layers (rain, snow, leaves, petals, bubbles, motes), darkness overlay with soft glow holes (torch, watch), water-level overlay with a wavy surface, flips and tilts of the whole background (capsize).
- **Science as code-drawn diagrams** (glass in sink, depth/pressure gauge, CO2 bar, soda fizz), with counters for money, hours, metres and years.
- Map each sprite's native facing in `FACE` and ask for `face:'L'|'R'`.
- **No SFX** (the user hated the audio-library effects). Voice + quiet music only; loudnorm `I=-14` at the end.
- Check a contact sheet of every shot before the full render; render long videos in the background.

## Reference images (worker v2, 2026-11-27) — consistent characters + more animation frames
Worker: `cloudflare-worker/worker.js` v2 — **deployed and tested 2026-11-27** (the response header `x-refs-used` confirms the refs were used; the pose kept the face, glasses and outfit). It accepts POST multipart with `ref0..ref3` (≤512 px each, max 4) and forwards them to FLUX.2 klein as `input_image_0..3`. Optional `model=9b` (sharper, but uses more of the free quota). GET text-only still works.
Client: `scripts/gen-image.mjs` (auto-resizes refs to 512, PNG; stops on quota error). Single use: `--prompt --out --ref ... --ref ...`; batch use: `--batch assets.json` where an entry can be `{ "p": "...", "refs": ["spr/r_master.jpg"] }`.

**Workflow for "perfect" animation:**
1. **Master first:** generate ONE approved character master per character (full body, neutral pose, flat key background). Show it to the user if it's new. Save as `spr/<char>_master.jpg`.
2. **Every pose uses the master as ref0** and the prompt says "the same character as in image 1, now <pose>, same proportions, same colours, same outfit". This keeps face, hood and outfit identical across all poses.
3. **More frames (in-betweens):** to smooth an action, send pose A as ref0 and pose B as ref1: "the same character, halfway between the pose in image 1 and the pose in image 2". Walk = 4 frames (contact, down, passing, up); reach / turn / kick = 3 frames (start, middle, end). Play them at 6–8 Hz.
4. **Same place, new state:** send the background as ref0: "the same room as image 1, now flooded / at night / upside down". This keeps continuity between shots.
5. **Style match:** a finished frame from the previous video as ref1 keeps the channel look consistent.
6. **Budget:** about 35–40 images a day on the free quota. A long video = ~13 backgrounds + 1 master + ~16 poses. Make in-betweens only for the actions that are on screen longest.
7. Always check a contact sheet: same face, hood up, same colours, and no extra limbs. Regenerate only the failures (`--only name --force`).

## Walking / running and camera — v3 rules (user: "running has a bug, use more frames", 2026-11-27)
Example: `ozone-project/qarawiyyin/render.mjs` (`walker()`, `cam()`, `WALKTEST=1`).
- **8-frame cycle minimum**: contact → down → passing → up for each leg. Generate the frames in a chain: frame i uses refs `[master, frame i-1]` and the prompt "Frame i of 8 of a smooth walk cycle… strict side view facing RIGHT, <phase>". Check the strip, then set the playback order (`WALK = [...]`) so the phases flow. Running = the same method with "running" phases (contact, push off, flight, landing) at a faster cycle (~0.6 s).
- **No jumping**: each AI frame is cropped differently, so NEVER scale frames by their own height. Use ONE shared scale (the tallest frame of the cycle), align on the **head anchor** (centre of the top 15% of opaque pixels), and put the feet on the ground line.
- **No foot sliding**: travel speed = 2 × stride ÷ cycle time (stride ≈ 0.42 × figure height). If you slow the clip, slow the frame rate AND the speed by the same factor. Characters without walk frames must NOT glide; they stand still (or get their own cycle).
- **Arriving**: when a walker reaches its mark, switch to the "passing" (legs together) frame, then to an idle pose.
- **One shared camera per shot (B8)**: draw the background and characters inside the same `cam()` transform. Ease in, then settle and **hold** on the payoff (settle at ~75% of the shot). Clamp the focus point so the frame never shows past the background (no black edges).
- **B8 shot grammar per story beat**: wide establishing → contact insert (hands/object, generated as its own sprite) → result → close-up reaction (a head-and-shoulders sprite from the master). Every cut adds new information.
- **Key colour check**: if the character wears green (Rook's hoodie, Fatima's hijab), use magenta; anything else uses green.
- Before the full render, run `WALKTEST=1` (a 3 s, 60 fps clip of the walk shot) and look at a strip of every 8th frame.
- **Islamic topics**: never depict prophets or companions. Show historical Muslims respectfully (modest dress), hedge traditions with "kaha jata hai", and cite the record source (e.g. Guinness).

## LOCKED Rook voice (user, 2026-11-27: "the voice got changed, fix it")
Every Rook part file = `rook-voice-header.txt` (copy it EXACTLY, never rewrite it) + the paragraphs. Model `gemini-2.5-flash-preview-tts`, voice `Charon`. This is the Antarctica voice. The air-pocket video used a different header ("American man in his forties…"), and the user noticed the change. Never edit the header per video, and never change the model or voice.

## lib/layered.mjs — shared engine (2026-11-30). USE IT for every new video.
Examples: `ozone-project/bikila/render.mjs` (run cycle + talking), `ozone-project/arfa/render.mjs` (walk-in + talking).
- `loadAssets(dir, isMagenta)`, `spr()` (alive, face, squash), `FACE` map, `timeline(voice, script, lead, perPara)` (cuts snapped to pauses).
- **Talking (lip-sync):** cast folder `ozone-project/_cast/<name>/` holds master + `m_half`, `m_open`, `m_oo`, `blink`, all generated from the master with the prompt "same character… ONLY the mouth changes". `makeTalker()` finds the mouth and eye patches automatically (from the pixel diff) and swaps only those, feathered. `envelope(voice, lead, fps)` drives the mouth from loudness. **Always pass `L.clock.t` (absolute film time) to `talker.draw`, never the shot-local t** (that bug desyncs every shot after the first). Sana = Raazdan's on-screen narrator (`_cast/sana`).
- **Run/walk cycles:** `makeCycle(frames, period, strideK, bob)`: one scale (tallest frame), head anchor, ground speed = `cycle.speed(h)`. For running shots, hold the runner on screen and scroll the ground with `bgScroll(bg, speed*t)` (mirrored tiles, no seam), plus `dustKick` and `speedLines`.
- **Making run/walk frames:** chaining "frame i + previous frame" made ALL frames identical (the reference dominates). Instead, generate each key pose from the **master only** with a very explicit leg description (contact / passing / push-off / flight), at different seeds. If legs look identical (same colour), reuse the 4 keys for both legs. If one pose comes out wrong (e.g. a full crouch, or front view instead of side), regenerate it with a good side-view frame as the single reference.
- **Polish from claude-animation-skills `/stick-figure`:** `compositor(shots)` with `tr: 'whip'` (0.2 s motion-blur slide), `'cut'` or `'fade'`; `cam()` has a handheld drift and clamps to the frame; `impact()` + `shakeAt()` = burst + shake + flash on hits and wins.
- **Workflow:** PREVIEW sheet of every shot → `TEST=a,b node render.mjs` (a few seconds at 60 fps around the run/walk/talk) → check a strip → full render **detached** (`nohup node render.mjs > render.log 2>&1 &`) so it survives the session closing.
- Clean up intermediates after delivery (silent `*_video.mp4`, `raw*.wav`, `voice.wav`, preview folders). Keep finals, assets and scripts.

## Posting & retention playbook (from Matheus Celtic's "Vida de Bloco" article, checked 2026-11-30) — APPLY TO EVERY SHORT
Verified facts: YouTube does not punish AI. Since July 2025 the "repetitious content" monetisation rule is called "inauthentic content" and targets mass-produced near-copies. The AI-disclosure box is only for realistic altered content (a real person saying things they didn't, real places altered); our cartoons answer "No". "Viewed vs swiped away" is the key Shorts metric. His view counts are unverified, and the article ends in a sales pitch. Use the method, not the hype.
**Originality test:** if this Short could appear on someone else's channel unnoticed, it's replaceable. Keep our own characters (Sana, Rook, hero), new stories, and a script reviewed before production.

### In the video (render rules)
1. **Frame 1 = the thumbnail.** The first shot is ALWAYS a face filling the screen (Sana talking, or the story's hero close-up), already reacting (shocked, curious), with the **title written on it from frame 0** (big, 2 lines, inside the safe area). No wide establishing shot first; that comes second. His retention went 63.8% → 82.2% with this.
2. **No "subscribe"/"follow" anywhere in the middle** (it caused his retention drop at second 21).
3. **End with a one-word comment ask**, spoken in the last line + shown big on screen: e.g. "Comment karein: BINA" / "Comment: DEZ". One easy word tied to the story's question. (This replaces "no spoken CTA" for Raazdan; still no subscribe ask.) Rook long videos keep their own ending.
4. Keep the loop: the last frame can return to the hook face.

### UPLOAD.md format (every Short)
- **Title:** max 50 characters, the hook in the first words (who + the strange fact), one CAPS word if natural, **no hashtags in the title**. Give 3 options (one in Urdu script).
- **Thumbnail:** a real custom thumbnail in ONE recurring series look. **Raazdan series look:** deep purple background, Sana's (or the hero's) shocked face on the right, 2 lines of big text on the left (gold line 1, white line 2). Same layout every Short so viewers recognise it. Upload it in Studio → Thumbnail.
- **Description/tags:** story Shorts live on the feed, so keep the description to 1–2 short lines + credits, with no tag list needed. Only tutorial/how-to Shorts get a full description and tags (search traffic).
- **Related video:** always set it to a long video on the same channel if one exists.
- **AI disclosure:** "No" for our stylised cartoons; "Yes" only if a Short shows a realistic fake of a real person or place.
- **Schedule:** never publish instantly. Schedule every Short at ONE fixed time (Raazdan: 8:00 pm Pakistan time daily; Rook long: 12:00 pm US Eastern).
- **Pinned comment:** repeat the one-word ask.

### After posting (48 h check; ask the user for these numbers)
- **Viewed vs swiped away:** target ≥ 75%. Below that → fix frame 1 and the first 3 seconds.
- **Average view duration** ≈ video length → good. Much lower → find the drop.
- **Retention graph:** find the exact second it drops, then change that beat in the next Short (and remove whatever was there).
- **Never delete a stalled Short**; a later hit pulls old ones up.
- Frequency: 1 a day (2 max) at the fixed time. Posting more doesn't fix weak Shorts; fixing the opening and the drop does.

## Notes from the Stickman Video Director authors' guide (Avery & Kaomei, read 2026-11-30)
`skills/directing-stickman-videos` IS their repo (github.com/kaomei/stickman-video-director, MIT). Our layered method = their **Code Engine (B)**, customised (B4 layers + B8 poses + worker-v2 references + lib/layered.mjs).
- **Keep it updated:** `git pull` in the project root before a new style. Upstream since 2026-11-24 added A9 Voxel Sandbox, a chat style picker, enforced B8 shot structure + visual review, and B4 "cap QA repair loops and **lock valid images**" (never regenerate an image that already passed review; it wastes quota and tokens). Follow that: approved assets are locked; regenerate only the ones that failed.
- **Approval gates (their workflow, adopt it for new formats and long videos):** 1) script, 2) a contact sheet + a **~20 s preview clip with audio** (`TEST=a,b`), and only then the full render. For routine Shorts in an approved style, the preview sheet + motion test are enough.
- **When motion must be truly fluid** (running, fights, dancing), their **Model Engine (A)** uses a video model (Google Flow / Omni Flash, about 30 credits per 10 s clip, with free credits available). Give it our character master as the reference image in every clip. **Flow refuses real people's names**, so describe the person instead. Use A only for the hero motion shots and keep everything else Code Engine.
- **Voice:** they recommend ElevenLabs; we keep Gemini (Achernar for Raazdan; locked Charon for Rook). The free Gemini key returns 429 for IMAGE models (we confirmed this); images come from our Cloudflare worker.
- **Built-in SFX library:** available, but the user rejected it. Keep voice + music only.
- **"Ship it" pack** = our UPLOAD.md (thumbnail, titles, description, pinned comment), following the posting playbook above.
- **Viral script structure:** their 5-beat template (from 500 viral Shorts) matches our `script-framework.md` (hook → stakes → turn → proof → payoff). Keep using ours plus `viral-video-writing`.

## User corrections 2026-11-30
- **No on-screen talking narrator.** Do NOT show Sana (or any presenter) speaking on screen. The narration stays an off-screen voice (Achernar), like the earlier videos. Lip-sync talking (`makeTalker`) is ONLY for story characters who have dialogue (e.g. Sheru Bhai, Cheetah Seth). Frame 1 = the story's hero/character face reacting + the title, never a narrator.
- **Every UPLOAD.md must include `## Category`** (YouTube category): Raazdan facts/history → Education; sport stories → Sports; animal stories → Pets & Animals; cars → Autos & Vehicles; comedy/meme series (Sheru Bhai) → Comedy; Rook Survive → Film & Animation.
- **Multi-voice dialogue Shorts:** generate each line separately (narrator Achernar; each character its own Gemini voice), assemble with short gaps, and build one voice track per speaker so each character's mouth moves only on his own lines.

## Sheru Bhai series (Raazdan comedy) — locked look (user screenshot, 2026-11-30)
The reference image is `ozone-project/_cast/sheru/ref_original.png`. Sheru Bhai = a **realistic white lion** (cream-white mane), **cream-white suit with ornate gold embroidery, gold buttons and trim**, cream waistcoat, **thick gold chain with a lion medallion**, NO sunglasses. Style = **high-quality realistic 3D animated render** (NOT our flat cartoon). The whole Sheru video (other characters, kid, guests, backgrounds) must use the same realistic 3D style.
Cast: `_cast/sheru/` (full.jpg = full-body master, master.jpg = close-up + mouth frames), `_cast/cheetah/` (realistic cheetah, yellow silk shalwar kameez, maroon embroidered waistcoat, gold watch). Voices: Sheru = Gemini `Algenib` (deep, cool boss at NORMAL pace; user said slow was too slow), Cheetah = `Fenrir` (fast, excitable), narrator = Achernar off-screen.
Lessons: a style reference can leak clothes (Cheetah's close-up copied Sheru's suit), so generate each character's close-up from **his own** full-body pose. Always demand "ONE completely flat uniform pure bright green background, no gradient, no floor" for realistic renders (they tend to add lit floors). Gemini TTS rate-limits after ~6 quick requests: pause 20–40 s between lines and retry on 429.

## Raazdan channel performance (checked 2026-11-30 via the channel RSS feed; the channel ID is kept locally, not in the repo)
Winners: Socotra blood trees 1,333 · Fatima al-Fihri 925 · pink salt (Khewra) 796 · Point Nemo 439 · 12-hour driver 313 · Lake Natron 232. Losers (2–48 views): Rolex, Lamborghini, Hachiko, Sialkot football, Yamaguchi, Oymyakon, Derinkuyu.
**Content rule:** prioritise 1) **strange places / nature on Earth** ("Duniya mein ek jagah…", a shock emoji in the title), 2) **Islamic history**, 3) **everyday Pakistani things with a hidden secret**. Avoid business/brand stories and foreign biographies unless they have a strong Pakistani/Islamic hook.
**Posting rule:** the channel was uploading 2–4 Shorts within an hour, and they compete with each other. Post **1 a day at 8 pm** Pakistan time.
Re-check the feed every few days, update this list, and let the numbers pick the next topics.

## Code-drawn mode (2026-11-30): no AI images, everything procedural
Example: `ozone-project/snake-island/render_code.mjs` (Snake Island, 16 shots, 71 s). Use it when the image quota is used up or for a fully original look.
- Characters: `K.hero()` (the hero, the scarf spring, moods, helmet, lamp), plus new code creatures written per video (snake with tapered body, diamond pattern, slit eye, strike lunge; bird with flapping wings and an X-eyed fall).
- Places: islands with `cel()` + `canopy()`, `water()` seas, jungle with trunks, vines, rays and fog, a lighthouse with a rotating beam, a dusk sky with stars, a map card with a self-drawing route and a bouncing pin (from claude-animation-skills `/map-route`).
- Frame 1: the hero's face at scale 6 (head fills the screen), trembling, sweat drops, the threat creeping in, and the title from frame 0.
- Timing still comes from `L.timeline()` on the real voice; `L.compositor()` gives whip cuts; `L.impact()` + `shakeAt()` + a white flash for hits.
- Preview without a voice: the script falls back to placeholder 3.2 s shots so the art can be checked while waiting for the TTS limit.

## Topic check before writing (user, 2026-11-30: "I already covered that")
The RSS feed shows only the latest 15 videos. Before choosing a topic, fetch BOTH channel tabs (`/shorts` and `/videos`) and read every title. Already covered (2026-11-30): Socotra blood trees, Point Nemo, Lake Natron, Oymyakon, Derinkuyu, Darvaza, Kawah Ijen blue fire, Khewra pink salt, a 5,000-year-old Pakistani city, Fatima al-Fihri, Snake Island, Hachiko, Rolex, Lamborghini/tractor, Sialkot football, Yamaguchi, Arfa Karim, Bikila, Europe boat dream, cigarettes, degree vs abbu's phone, the 12-hour driver, Sheru Bhai. Made since then (do not repeat): Waitomo glowworm cave, Eye of the Sahara (Richat), Mansa Musa's Hajj.

## Human-sounding scripts, not AI slop (user, 2026-11-30: "it feels a little like AI slop")
Research summary (YouTube renamed "repetitious" to **"inauthentic content"** on 2025-07-15: mass-produced, template-like videos with only the place name changed lose monetisation). Each Short must vary the hook type, the structure, the person at the centre and the visual devices.
- **No label lines** ("Ye hai X ka Y"). Name the thing inside a sentence. **"Lekin" at most once** per script.
- **Open with a moment, not a mystery voice:** a year, a place, a person doing something ("Saal 1324. Cairo ke bazaar mein ek mehmaan aaya…"). No "kya aap jaante hain".
- **A person at the centre** (a king, an astronaut, a nomad), not just a place.
- **Not every line is a cliffhanger:** 2–3 re-hooks per minute; let other lines breathe.
- **Relatable numbers:** "chaar hazaar kilometer, Karachi se Dhaka jitna". Never a bare number.
- **One opinion or aside** in the narrator's voice ("Mujhe sab se achhi baat ye lagti hai…"). One small joke at most.
- **Vary the rhythm:** a long line, then a two-word line ("Sach mein, sirf sona."). Lines under ~14 words.
- **Payoff at 70–80 %**, then a one-word comment ask that follows from the story. No moral lecture, no "hairat angez".
- **Visual every 2–3 s matched to the noun being spoken.** Write the last line first so the ending loops to the hook.

## lib/motion.mjs — ported from claude-animation-skills (2026-11-30). Use for maps, graphs, labels, walking.
Source skills: `claude-animation-skills/skills/{map-route,graph,minimalistic-graphics,kurzgesagt,stick-figure}`.
- **Map route:** `makePath(points, r, step)` rounds corners and resamples evenly (constant marker speed). `route(c, P, p, t)` draws a white casing + accent line revealed to p, with a pulsing head marker (1.6 Hz). `pinDrop(c, x, y, t, t0)` falls, bounces once and squashes (volume-preserving). `card()` is the white ETA/destination card (title = live distance counter, subtitle = relatable comparison). `placeLabel()` has a white halo. Camera starts zoomed on the head (z≈1.6) and pulls back to the overview by ~85 %.
- **Graph:** `graph(c, box, values, vmax, p, t, {tEnd})` = Catmull-Rom line reveal, tip dot with a cut-out ring, landing halo + dotted drop line. `counter()` for one big number that snaps to the final value. Taste: one line, one number, no clutter.
- **Labels:** `tag()` = kurzgesagt pill, pops with back.out(2.2) and keeps a small hand-placed tilt (−3° / +4°). Use pills for names and key facts instead of plain titles sometimes, so videos don't all look the same.
- **Motion feel:** `kf()` keyframes; `walk(t)` + `walkBob(t)` give the hero a proper walk (knee bends only on the forward swing); `punch()` 3.5 % payoff pulse; `burst()` / `sparkle()` for coins and sparkles. Anticipation 0.05 s, stagger 0.03–0.29 s, labels trail their object by 0.2 s, hold the payoff ~1 s, the hero never stands still (bob, sway, blink).
- **Hybrid art (default when the worker has quota):** 5–7 AI backgrounds from the Cloudflare worker (no people needed), and everything that moves or explains — hero, crowd, map, graph, tags, coins — drawn in code. Example: `ozone-project/mansa-musa/render.mjs`.

## UPLOAD.md description + tags (user, 2026-11-30)
Description = (1) a 1–2 line teaser that does NOT give away the ending (Roman Urdu + Urdu script), (2) the fixed channel line: "Raazdan par har roz duniya ke ajeeb raaz, Islami tareekh ke chhupe qissay aur Pakistan ki anokhi baatein, aasaan Urdu mein. 🔍" + its Urdu-script version, (3) credits. Then a **Tags** section: 15–20 comma-separated tags (topic name, "<topic> in Urdu", the Pakistani hook, niche words like Islamic history / Islami tareekh / history in Urdu / Urdu shorts, Raazdan, ajeeb raaz).

## Raazdan hero as AI sprites (user, 2026-12-01: "our stickman inside the AI images, frames, not speaking")
Example: `ozone-project/al-jazari/render.mjs`. Reference = `ozone-project/Gemini_Generated_Image_4bld494bld494bld.jpg` (hero with the green-white scarf). Master: ref → "FULL BODY, small in frame, arms down, holding nothing, entire background flat magenta #FF00FF" (the ref dominates otherwise: same pose, yellow circle). Then ~10 poses + 2 face close-ups from the master (`sprStyleM`, magenta list). In code: `hero(c, t, [[t0,'h_a'],[t1,'h_b']], x, y, h)` swaps poses on the beat with a 0.18 s squash; alive strip-warp; never lip-sync.
- `keyOut` now also keys by distance to the corner-sampled background colour (AI "magenta" drifts to dark red-pink and left a box).
- `.env` may name extra keys `IMAGE_WORKER_URL2`/`IMAGE_WORKER_KEY2` (no underscore); `gen-image.mjs` accepts both. `GEMINI_API_KEY2` = fallback TTS key on 429/failure.
- Rook long videos: Gemini 2.5 TTS sometimes stops after one paragraph and pads minutes of silence (part 1 was 186 s with 18 s of speech). Always check each part with silencedetect (d=1.5) and regenerate broken parts. Join parts with 0.8 s gaps into `narration.wav` and build `script.txt` (header + all paragraphs) so `L.timeline` can cut per paragraph. Example: `rook-survive/slot-canyon/render.mjs` (37 paragraphs, 74 shots, ~8:13).

## 3D method (three.js) — added 2026-12-01
Reference look: 3D toon-shaded characters with big round heads and drawn faces (e.g. "Why They Put Tires on a Train" Shorts), warm light, one bold white word caption at the bottom.
- Engine: `three3d/` (run `npm i` there once: three + puppeteer-core). `comp.html` builds scenes and exposes `setup(data)` + `renderFrame(t)`; `render.mjs <projectDir> [--preview]` serves it, steps headless Chrome frame by frame, pipes screenshots to ffmpeg and mixes voice + music (same pattern as claude-animate-3js / HyperFrames).
- Kit inside comp.html: `toon()` (3-step MeshToonMaterial), `ol()` inverted-hull outline, `person({scarf,coat,hair,skin})` with face-texture expressions (normal/smile/happy/shock/wow/think) and poses (idle/point/shock/cheer/think/hold/peek), `drive(p,t,track)` pose+squash track, `label()` sprites, snow, pines, rig, strata cross-section, earth cutaway (clipping planes).
- Hero in 3D = cream sphere head + green/white striped scarf. Never speaks (mouth static).
- Shots per paragraph via `SHOTS[i](u,d)`; captions are word timings spread by character length.
- Always run `--preview` first and look at a contact sheet. Watch: vertical 9:16 frames are narrow, so keep the camera ≥12 units from characters; keep labels away from the caption line (y≈1330 px).
- First video: `ozone-project/kola-hole/`.
- **v2 (2026-12-01, user-approved direction "improve graphics like Ricks Clips / Timeless moments"):** `three3d/c3d/` uses the MIT engine from thuann-vn/claude-3d-animated-shorts (stickrig.js on the Xbot rig, post.js: ACES grade, bloom, DOF, SMAA, n8ao AO; licence file kept). Scene file `c3d/kola.js` (faces block + pose helpers copied from its main.js). Render: `PAGE=c3d/kola.html node render.mjs <projectDir> [--preview]`. Frames come from `window.frame(t)` (canvas → JPEG), never page screenshots (those cost ~1 s/frame).
- Reference style: white/cream round heads with drawn deadpan faces, bean bodies, noodle limbs, mittens; PBR sets with real lighting; small 1–3 word captions at 70 % height (Inter Black), Anton cards for numbers.
- Script formula (story-first): odd act as fact in line 1 → why there → a doubter's funny quoted line → stubborn reply → time passes → twist → science + number + everyday comparison → last line cut mid-sentence to loop.
- In 9:16 the horizontal view is narrow (about ±11° at fov 38). Keep two-person shots within about 2 m of each other, or pull the camera back. Characters must face the camera side, because faces are decals on the front.

## ★ 3D kit v3 (2026-12-01) — the default for 3D Shorts
- Full upstream skill copied to `.claude/skills/3d-animated-shorts/` (SKILL.md, engine, tools, references, upstream-2d; MIT). Props copied to `three3d/c3d/assets/props/` (Kenney furniture 141 .glb, KayKit 53 .gltf, CC0). Rig: `c3d/assets/rigs/Xbot.glb`. Fonts: `c3d/film/`.
- **Engine = `three3d/c3d/kit.js`** (generated by `tools/mkkit.cjs` from Kola v2). It holds the renderer, post chain, LOOKs, faces, cast (`person()`, `makeHero()` with scarf), pose helpers (`place, idle, pointAt, chin, cheer, handsUp, crouch, laughPose, headTurn, arm, leg`), materials (`std, mk, G, noiseTex`), sky (`setSky`), camera (`look, dof, shake`), overlay (`lab, bangAt, cardAt`, small Inter captions, Anton cards) and `run({shots, groups, reset, pre, thumb})`.
- **A scene file** (`c3d/<topic>.js` + `<topic>.html`) only builds sets and `SHOTS[i](u, d, t)`, one per script paragraph. Example: `c3d/kola.js`.
- Render: `PAGE=c3d/<topic>.html node render.mjs <projectDir> --preview`. The preview prints **luma per shot** and **face warnings**. Fix everything before the full render.

### Fixes learned from the Kola review (user: "faces off, colours extra light")
- **Brightness:** the reference channels average luma about 100–130. Snow/white sets ran at 186–202. The kit LOOKs now use exposure about 0.7, contrast 1.2, saturation 1.18 and vignette 0.55, with darker skies. Keep large surfaces mid-grey or blue (snow `#b9c4d1`, walls `#b89f84`), so the white heads stay the brightest thing in frame.
- **Faces:** faces are decals on the front of the head, so a character turned away shows no face. Turn characters toward the camera (use `yawCam` or a blend between their target and the camera, about 25–45 %) and keep `FACEWARN` empty. The old "calm" face (lid-only eyes) read as blank, so it now uses visible dot eyes. Characters blink automatically (0.12 s every ~3.7 s).
- **Occlusion:** check that props (pots, caps, desks) don't hide heads. Crouches deeper than 0.2 hide the face behind foreground props.
- **Thumbnail:** cut `ref_hero.jpg` and `ref_site.jpg` from the video (crop above the captions). Write an AI prompt that uses them as references, and add a two-part hook in Anton text afterwards (white top "...", yellow bottom "...?").

### Raazdan 3D — v4 lessons (user review 2026-12-02, then "it's perfect now")
- **No glasses.** Glasses rings cover the drawn eyes, so give scientists a tie, hat or coat colour instead. The kit's `lidEyes` now draws the eyes at eye level with a flat lid line above (the old high eyes vanished).
- **Nothing in front of faces.** Steam, spoons, arms and props must not cross a face. Put steam beside or behind objects, and reach with the arm on the far side, below the chin.
- **Earth cut-away:** build sphere shells with a quarter removed (`SphereGeometry(r, …, phiStart, 1.5π)`) and close the cut with painted half-discs, one per layer: ocean/continents texture, crust, mantle, outer core, inner core. Never use clipping planes (they made a broken blob). Shoot it at a 3/4 angle, so both the surface and the layers show.
- **Endings and backgrounds:** no blotchy noise textures on big walls. Use clean concrete, buildings with dark windows, and pines. Rust is `#9a5a34`, not near-black.
- **9:16 crowds:** the frame is only about 2 m wide at 5 m. Keep group shots to 4 people within ±1 m, turn them mostly toward the camera (blend ≤0.2 toward the object), and put the hero in front.
- **Grammar:** oblique case: "lohe ka khamba", "lohe ka dhakkan", "is lohe mein" ("loha" only as the subject: "loha hai").
- **Voice check:** after any re-record, compare its length and pause count with the previous take. If transcription is available (Gemini `gemini-3.8-flash`, retry on 503 with both keys), confirm every line is present. If not, ask the user to listen once before uploading.
- **The renderer refuses to overwrite** an existing `narration.wav`, so move the old take aside first. On a 429, retry with `GEMINI_API_KEY2`.
- Final approved examples: `ozone-project/kola-hole/` (58 s) and `ozone-project/iron-pillar/` (65 s). These are local only; the folders are git-ignored.

## Rook Survive v4 lessons (2026-12-02, "Three Lights" cave video, `rook-survive/lost-cave/`)
- **Walks = AI torso + code legs, frame by frame** (user: "what kind of walk is this… frame by frame"). The 2-frame AI walk looked stiff and the boots bent backwards; AI walk keys come out as the same wide stride, sometimes facing left, and helmet versions lose the white gloves. `walker()` in `lost-cave/render.mjs` cuts the AI sprite at the hoodie hem (row where opaque width < 30 % of the top-60 % max), centres the hips under the body, and draws two-bone IK legs + white boots every frame: 60 % planted stance (no foot sliding), arc swing with toe-up heel strike, step bob, tiny torso sway. Speed = stride ÷ stance time. Check with `WALKTEST=1 node render.mjs` (8-frame strip) before rendering.
- **Reuse `.imgcache` and old sprites** (same seed + prompt = free). Copy `ref/r_master.jpg` and generic poses from the last Rook video; generate only new poses (helmet variants use refs `[r_master, a helmet pose]`).
- **Dead air:** Gemini 2.5 TTS hid ~32 s of silence inside one part. After TTS always run `python scripts/trim-pauses.py vN.wav tN.wav` (caps every pause at 0.4 s, trims ends) and join parts with 0.35 s gaps. Target: no pause > 0.6 s except joins.
- **Word check without Gemini:** `python scripts/check-voice.py t1.wav …` (local faster-whisper `small.en`, compares with `partN.txt`; numbers written as digits show up as harmless "missing"). Fix the TTS retry loop to delete `vN.wav.request.json` after a 429, or every retry is refused.
- **Darkness shots:** never leave a frame pure black; add faint phosphenes (`ghosts()`), a light icon row, or a torch hole (`blackout()` with holes).
- **Sync after trimming pauses (user: "video a little slower, audio a little faster"):** once pauses are capped, paragraph breaks look like sentence breaks, and `L.timeline`'s length-proportional cuts drift by up to ~4 s. Always run `python align.py` (Whisper word timestamps → `para_starts.json`, see `lost-cave/`) and pass it as the 6th argument of `L.timeline(...)`, so every paragraph cuts exactly on its first word.

## ★ NO WALKING / RUNNING (user, 2026-12-03 — overrides every walk/run section above)
Never show Rook or the Raazdan hero walking or running in AI-sprite videos: no walk/run cycles, no code-leg walker, no `r_walk*` / `r_run*` / `r_w*` sprites. Use acting poses (holding props, radio, map, sitting, driving, reacting, close-ups) and get motion from camera moves, cuts, environment FX and 3D inserts. Show travel with vehicles, maps or cutaways.

## ★ Straight text + literal visuals (user, 2026-12-03 — applies to every Short and long video from now on)
1. **No tilted text, ever.** Tags, pills, cards, titles and captions are always level (0°). `lib/motion.mjs` `tag()` no longer rotates (the old −3°/+4° hand-placed tilt is gone) and `three3d/c3d/kit.js` cards no longer rotate. Never pass `tilt`/`rot` to text.
2. **Show exactly what the narrator says.** Every sentence gets a picture of the thing being said, in the right place and state, not a reused background with a text label on it. Examples: "her old furnace was dying" → an old furnace rattling with a dim flame; "gas station pumps run on electricity" → a dark pump with a dead screen; "he counted mile markers" → a snowy green mile-marker sign in the headlights; "Walt was relaying messages" → Walt at the radio with a notepad of names.
   - Build the shot list from the script first: one row per sentence → subject, place, state, Rook's pose → then the image prompt. Aim for ~1 new image per 1–2 sentences (a long Rook video ≈ 45–60 images; spread generation over two days of worker quota, reuse locked approved images).
   - Text on screen only adds a number or a name; it never replaces the picture.
   - Contact sheet check: for every shot, read its sentence and ask "would a viewer with the sound off know what's being said?". If not, make the image.

## Rook Survive v5 pipeline (2026-12-03, "The Night America Went Dark", `rook-survive/solar-storm/`, 8:09, user-approved)
- **Idea:** user asked for "something like end times" → a grounded catastrophe with real science (solar storm / grid down), not zombies or religion. Keep the Rook story rules: backstory with a money reason, planted objects (atlas, CB radio, inverter) that pay off, wrong first instinct, explain the why, payoff + lingering detail.
- **Voice:** 8 parts × 4 paragraphs, locked header + `gemini-2.5-flash-preview-tts` + Charon. `scripts/check-voice.py` on every part (Gemini once dropped two sentences from a part; regenerate that part only). `trim-pauses.py` with **MAXP 0.3** (user: "a little faster, no dead air"; 0.25 made it fall under 8:00). Join with 0.3 s gaps. Never time-stretch.
- **Timing:** `scripts/align-paragraphs.py` → `para_starts.json` → 6th argument of `L.timeline`.
- **Images:** one master (Rook, magenta key) + new cast generated with `refs: [r_master]` and the prompt "A different character in the same art style as image 1 (do NOT copy the green hoodie): …" on a green key (`sprStyle`). Consistent style, no leaked hoodie.
- **No walking** (see the rule above). Characters drawn 25 % bigger than the old default (`R()` scales h×1.25 and clamps feet at y≤715).
- **three.js inserts:** `ins3d.js` + `ins3d.mjs` render 8 s, 24 fps JPEG sequences (`ins/<scene>/f###.jpg`) at 1920×1080 with UnrealBloom (strength 0.35, threshold 0.75 — higher bloom washed everything out). In `render.mjs` a shot built with `ins3d('<scene>', overlay)` streams the matching frame from disk (`prep(t)` before each frame), stretched over the shot length.
- Music: a different Kevin MacLeod track every video (this one `bgm-decisions.mp3`), volume 0.04, loudnorm −14.
