# Cross-Platform Code Animation & Audio Playbook (B1–B9 — Clean-Room Verified Standard)

> **CRITICAL GLOBAL RULES FOR ALL AGENTS (Claude Code / Antigravity / OpenCode / Codex):**
> 1. **TRUE CODE ANIMATION — NEVER AN IMAGE SLIDESHOW**: Generating one flat full-screen image per shot and applying Ken Burns zoom/pan is **strictly forbidden** (except B4's intentional illustration-first dark-comic frames paired with animated lighting/HUD/reveal layers). Every B-series film MUST combine style-authentic multi-layer rigs or native vector/pixel primitives, deterministic `30fps` (`60fps` for B8) code choreography, multi-plane camera grammar, and 3-layer sound design (100% dry speech + ducked licensed BGM where appropriate + frame-accurate Foley/Cartoon SFX).
> 2. **MANDATORY FULL `.MP4` VIDEO & AUDIO PLAYBACK AUDIT**: Contact-sheet thumbnails alone **NEVER** certify completion. Every rendered `.mp4` MUST be watched end-to-end as decoded video + audio and audited frame-by-frame against the corresponding reference showcase (`B1–B9`) for limb geometry, text overlap, glyph coverage, layer ordering, and sound balance before delivery.
> 3. **STRICT WATERMARK BAN (ZERO `@CrazyKaomei` OR DEFAULT `@HANDLE`)**: **NEVER render `@CrazyKaomei` or any creator/account `@handle`, watermark, or test label anywhere on screen** unless the user explicitly provides their own handle and requests a watermark.
> 4. **MANDATORY OFFICIAL `--reference` STYLE/CHARACTER ANCHORS (ZERO FINISHED SHOT REUSE)**:
>    - **ALWAYS pass the Skill's official bundled `--reference` character/style anchor sheets** when generating new story assets (for example via [APIMart](recommended-api-providers.md) `scripts/apimart-image.mjs --model nano-banana-2`), while generating **100% fresh story poses and environments** (never pasting finished showcase video shots into a user's new topic):
>      - **B1**: `--reference assets/b1/character-acting-reference.png --reference assets/b1/approved-2026-10-23-motion-sheet.png` (locks the slender single-line stickman, modest round white head, **two tiny curved hair tufts on top**, and **close-set vertical black oval eyes**).
>      - **B2**: `--reference assets/b2/approved-style-board.jpg` (locks `#EFE9DC` matte cream walls, uniform `#2B2622` thin ink contours, and flat muted sage/terracotta/slate tones — zero blotchy watercolor drift).
>      - **B4**: `--reference assets/b4/reference-01-motor-room.png` / `reference-03-driver.png` + `assets/b4/style-lock.txt` (locks dark-comic black ink contours and **rounded white cartoon gloves** on every visible hand).
>      - **B5**: `--reference assets/b5/reference/0000.png` (locks oversized expressive bold-outline cartoon presenter head, mounted onto a black stickman spine + discrete red-mitten gesturing arms).
>      - **B6**: `--reference assets/b6/reference/approved-character-v21b.png` (`nano-banana-2.1 --size 2K` matte-gouache stages + `--size 1K --cutout` closed-contour coats & neckless meme heads driven by `StageCamera25D` intra-scene `0.95x↔2.26x` accordion whip push/pull in [`b6-b8-cross-platform-production.md`](b6-b8-cross-platform-production.md)).
>      - **B8**: **Exclusively** `--reference` from `assets/b8/olympian-pantheon-v1/` (`zeus`, `poseidon`, `hades`, `athena`, `prometheus`) or `assets/b8/approved-midas-r3-v1/` (**NEVER** pass external non-stickman benchmark frames into character/hand `--reference`!). Enforce the **Pre-Render Cast Library Stickman Audit Gate** (mature oval `#FFFFFF` face + sleeveless Greek tunic + `4–5px` thin solid black single-line stickman arms + zero-finger small round white ball hands across ALL cast & macro hands) and the **6-Beat Cinema Presentation Structure (`0%` flat-floor scissor-walking)** in [`scripts/b8_cinema_presentation_engine.py`](../scripts/b8_cinema_presentation_engine.py).
>      - **B3, B7, B9**: **100% deterministic procedural code rendering** — `0` AI raster image calls.
> 5. **SNAPPY `1.2–1.9s` SHORT-PHRASE PACING & PHYSICAL METAPHORS**:
>    - Split narration into crisp short semantic phrases (`1.2–2.2s` per caption) across brisk motivated cuts rather than static 5-second essay slides.
>    - Stage **physical visual metaphors** rather than generic programmer flowchart boxes.
> 6. **SAFE UNICODE & VERBATIM SUBTITLE DISCIPLINE**: Bundle and register style-exact TTF fonts (`Caveat`, `Nunito`, `Poppins`, `ArchivoBlack`, `Instrument-Sans-1`, `NotoSans`). Always align bottom captions verbatim to spoken narration, and verify full glyph coverage before encoding.

---

## 1. Cross-Platform Helper Scripts (`scripts/`)

| Asset / Script | Purpose |
| --- | --- |
| [`scripts/apimart-image.mjs`](../scripts/apimart-image.mjs) | One-shot APIMart async image adapter (`nano-banana-2` from `$0.012/img`, `gpt-image-2` from `$0.0085/img`, `nano-banana-2.1`, `--allow-network`, `.request.json` receipt, inline `--reference` style lock, and corner-referenced `--cutout` preserving interior white stickman faces & ball hands). |
| [`scripts/b6_b8_youtube_stage_engine.py`](../scripts/b6_b8_youtube_stage_engine.py) | Hyperbolic 2.5D multi-plane accordion camera (`StageCamera25D`), chin-pivot head rotation lock, and `2K` background coordinate projection (`project_bg_px`). |
| [`scripts/b8_cinema_presentation_engine.py`](../scripts/b8_cinema_presentation_engine.py) | Portable `60fps` B8 cinema presentation engine: surgical cutout loop cleaner (`load_cel_surgical`), `WhiteMaskActor` pixel-registered eye gaze/blink, pre-multiplied RGBA `material_wave()`, and `warp_quad()` 3D hinged bronze portal push-through. |
| [`scripts/b6_b8_plate_compositor.py`](../scripts/b6_b8_plate_compositor.py) | Deterministic full-bleed `State A -> State B` plate compositor & `p=0.50` midpoint QA grid builder. |
| [`scripts/b6_caption.py`](../scripts/b6_caption.py) | Official B6 `CaptionRenderer`: `3×` supersampled `ArchivoBlack.ttf` (`#ffffff` fill, `#171319` stroke), Lanczos downsampled. |
| [`scripts/b7_pixel_primitives.py`](../scripts/b7_pixel_primitives.py) & [`scripts/b7_reflective_ending.py`](../scripts/b7_reflective_ending.py) | Official B7 bitmap `GLYPHS`, `BAYER` sky dithering, 2-bone pixel actor, `upscale(img, 6)` (`320×180 -> 1920×1080`), and `EndingPlan` mechanical-key sky typewriter. |
| [`scripts/b8_midas_replay.py`](../scripts/b8_midas_replay.py) | Reference `60fps` whole-cel compositor helpers (`stamp`, `camera`, `shadow`, `gold`, `material`). |

---

## 2. Locked Style-by-Style Cross-Platform Execution Summary (B1–B9)

- **B1 · Minimal Hand-Drawn Explainer**: Official `autopilot.mjs` (`#FDFDFC` paper + faint `64px` grid), `--reference`-locked two-hair-tuft vertical-oval-eye slender stickman sprites, hand-drawn step icons, whisper-quiet audio (`bgmGain <= 0.018` + soft `cloth`/`book_flip` Foley; zero harsh synthetic pop beeps).
- **B2 · Colorful Hand-Drawn Story**: Flat-color `#EFE9DC` hand-drawn room plates (`approved-style-board.jpg`, crisp `#2B2622` thin ink lines) alternating with `#F4EFE4` tabletop/map inserts, local prop physics, rounded ivory caption pills.
- **B3 · Retro TV Psychological Horror**: Monochrome white/slate/red psychological horror rendered through declarative CRT bloom/scanline layers + clinical broadcast ambience (only story-motivated SFX; never click on shot cuts).
- **B4 · Survival Thriller**: Illustration-first dark-comic white-glove state pairs (`<= 3.0s` per shot/state), official `b4-hook-v1` / `b4-portrait-poster-v1` opening helper (`scripts/b4-opening.mjs`), local `0.3s` picture state reveals, dual independent text & picture reviews.
- **B5 · Avatar Slapstick Explainer**: Zero `@handle` watermark, real `paper.png` texture, `0.0px`-drift presenter head mounted onto black stickman spine + red-mitten gesturing arms, official `Instrument-Sans-1.ttf` short-card word-onset flash captions, pure physical slapstick gags on the left stage.
- **B6 · Dynamic Meme Animation**: Persistent `2K` matte-gouache stages (`nano-banana-2.1`) + `StageCamera25D` intra-scene `0.95x↔2.26x` accordion whip push-ins, whip-pans (`swish` Foley), and pull-backs; closed-contour coats + rotation-safe chin-anchored heads composited **above** Sample-1 `#2B1D19` stick-arms; deterministic TrueType signage on blank lanterns.
- **B7 · 16-Bit Pixel Theater**: 100% pure integer `320×180` pixel grid (`px_line`, `px_circle`, `NEAREST` sub-canvas zooms, zero anti-aliased vector shapes) upscaled `6×` to `1920×1080`, ending with `EndingPlan` sky typewriter epilogue.
- **B8 · Greek Mythology**: `100%` Olympian Stickman Pantheon character lock (`mature oval #FFFFFF face + sleeveless Greek tunic + thin solid black single-line stickman arms + zero-finger small round white ball hands`, verified on a pre-render Cast Audit Board) staged inside the **6-Beat Cinema Presentation Structure** (`World-Before-Faces cloud opener -> Tip-registered macro stick-arm contact -> Waist-up stickman DoF MCU with gaze/blink -> Registered bronze portal 3D push-through -> Scene-level cold->warm OTS hall -> Tiny chained-cliff landscape pull-back`).
- **B9 · Whiteboard Sketch**: Pure `#FEFEFC` canvas at `2×` supersampling, strict sequential single-pen stroke queue (`b9_check_stroke_schedule.py` `peak_simultaneous_writing == 1`), and mandatory paused-pen live mouse marquee selection + 8-handle drag/resize editing.
