# B6 (`@RicksClips3000`) & B8 (`@HeyHistorically`) Cross-Platform YouTube Replication Guide

When an AI Agent on **Claude Code, Antigravity, OpenCode, or Codex** produces a new **B6 (Dynamic Meme)** or **B8 (Greek Mythology)** story via external still-image APIs ([APIMart](recommended-api-providers.md) `scripts/apimart-image.mjs` / Gemini `nano-banana-2` / `nano-banana-2.1` or `gpt-image-2`), use the empirically verified **2K Multi-Plane Stage + Stickman Puppet Rig Architecture** in [`scripts/b6_b8_youtube_stage_engine.py`](../scripts/b6_b8_youtube_stage_engine.py).

---

## 1. Model & Prompt Selection (Empirical A/B Shootout Result)

1. **Default Image Model: `nano-banana-2.1` (`--size 2K` for Stages, `--size 1K --cutout` for Sprites)**:
   - In blind head-to-head testing against `@RicksClips3000` (`B6.1–B6.4`) and `@HeyHistorically` (`B8.1`), **`nano-banana-2.1` scored `96/100` vs `82/100` (`gpt-image-2`) on 2D inked cel-shaded Greek worlds** and **`94/100` vs `85/100` on B6 matte-gouache street stages**.
   - Generating full-bleed multi-character scenes with `gpt-image-2` causes severe oil/photo-bash background drift and mutates stickmen into `1:7` flesh-skinned Western comic-book humans.
   - Always generate persistent wide stage backgrounds at **`2K` (`2752×1536` for `16:9` or `1536×2752` for `9:16`)** so `2.1x–2.25x` camera push-ins stay `1:1` native crisp with zero upscaling blur.
2. **Mandatory Closed-Silhouette Sprite Prompt Rule (`ZERO Armholes / ZERO Limbs`)**:
   - Generate character torsos/tunics with **solid closed outer contours from collar straight to hem** (`"solid closed conical/trapezoid poncho-like tunic/coat silhouette with unbroken outer ink contour — STRICTLY NO armholes, NO sleeve openings, NO arms, NO hands, NO legs, NO feet"`).
   - Chain expression variants (`scheming`, `wink`, `greedy`, `shock`, `sweat`, `triumph`, `strain`) by passing the generated neutral head/sprite as `--reference` so hats, monocles, mustaches, curls, and crowns stay 100% locked.
   - Sanitize every cutout via `sanitize_cutout_sprite()` (`cv2.MORPH_CLOSE` + `scipy.ndimage.binary_fill_holes` for `#FAF6F0`/`#F6F1EC` white faces + `connectedComponentsWithStats` keeping only the largest component to strip stray floating squiggles).

---

## 2. B6 · `@RicksClips3000` Multi-Plane Accordion Camera (`镜头推拉感`) Contract

Why static single-plane plates fail B6: cutting every 2 seconds to a locked `1.00 -> 1.03x` medium shot feels flat and lifeless. Real `@RicksClips3000` films (`max_zoom_per_s ≈ 0.80/s`) build **2–4 persistent `2K` 2D hand-inked matte gouache stages** and drive a **hyperbolic 3D Z-plane virtual camera (`StageCamera25D`)** *inside* each stage:

1. **Hyperbolic Multi-Plane Depth (`Z_BG = 1850`, `Z_EXTRA = 1420`, `Z_ACTOR = 1000`, `Z_TABLE = 835`, `Z_FG = 450`)**:
   - Parameterize camera depth via `cam_z = Z_ACTOR * (1 - 1 / actor_zoom)` so pushing `actor_zoom` from `1.00x -> 2.20x` scales the `2K` background by `1.42x`, the puppets by `2.20x`, and foreground tables/lamps by `3.3x+` with true spatial parallax.
2. **Intra-Scene Accordion Camera Grammar (`推-拉-甩` + `swish` Foley)**:
   - **Wide Establish (`0.96x–1.06x`)**: Puppets occupy `30%–38%` of frame height on an open sidewalk/parquet floor with independent miniature background passersby.
   - **Whip Push-In (`推`, `0.36s–0.58s` `easeOutBack` / `easeInOutCubic` to `1.95x–2.26x`)**: Rocket directly onto a dripping canvas corner, shocked `O`-mouth reaction, or **onto a prop on the foreground table (`wax seal`, `gold coin stacks`) INSIDE the same room** — keeping the puppets' chins and `#2B1D19` stick-arms in frame (**never** cut away to detached photorealistic macro B-roll!).
   - **Accordion Pull-Back & Whip-Pan (`拉` / `甩`, `0.45s–1.40s`)**: Whip-pan across the table to the partner's reaction (`1.74x`) with `180°` shutter motion blend + subtle `swish` Foley (`gain 0.14–0.16`), or execute a dramatic `1.40s` continuous pull-back (`2.10x -> 1.00x`) from a close-up sign (`POLICE`) out to the full street.
3. **Chin-Pivot Rotation Lock & Head-on-Top Layer Order (CRITICAL)**:
   - Use `paste_anchored_sprite(..., anchor_xy=(0.5, 0.96))` which rotates the `(0.5 - ax, 0.5 - ay)` offset vector whenever `angle_deg != 0` — never center-paste rotated heads (which drops heads `90px` onto chests!).
   - **Always composite the neckless meme head AFTER both Sample-1 `#2B1D19` stick-arms** (`legs -> back_arm -> coat_torso -> front_arm -> head`) so gesturing arms never draw black lines across white faces or mustaches.
   - For background signs (`POLICE`), generate the glowing glass box **blank** and composite `4×` supersampled perspective-rotated TrueType text in code (guaranteed zero `POLLICE`/`POILICE` typos).

---

## 3. B8 · 6-Beat Cinema Presentation Structure & Earless/Noseless Stickman Pantheon Contract

*(Bundled references: `assets/b8/olympian-pantheon-v1/` [`zeus-palace-sheet.jpg`, `zeus-action-sheet.jpg`, `poseidon-palace-sheet.jpg`, `poseidon-states-sheet.jpg`, `hades-palace-sheet.jpg`, `hades-turnaround-3view.jpg`, `athena-palace-sheet.jpg`, `prometheus-turnaround-3view.jpg`, `olympian-pantheon-board.jpg`] for Olympian stickman pantheon; `assets/b8/approved-midas-r3-v1/` for Midas R3.)*

1. **Mandatory Character Library Stickman Purity & Reference Isolation Gate (`先审人物素材库，严禁非火柴人混入`)**:
   - **NEVER** pass external structure-benchmark screenshots (whose characters wear cloth sleeves or have flesh/cartoon arms) into `--reference` when generating ANY B8 character, villager/extra, OTS rear figure, close-up, or macro hand! External videos inform **shot/editing structure ONLY**; character & hand `--reference` inputs MUST come **100% exclusively** from `assets/b8/olympian-pantheon-v1/` (`zeus-palace-sheet.jpg`, `zeus-action-sheet.jpg`, `poseidon-states-sheet.jpg`, `hades-turnaround-3view.jpg`, `athena-palace-sheet.jpg`) or `assets/b8/approved-midas-r3-v1/`.
   - **Before rendering frame 0**, assemble ALL generated cast assets (`protagonist, villagers/extras, OTS backs, waist-up close-ups, and macro prop-hands`) onto a single **Cast Library Audit Board** next to `athena-palace-sheet.jpg` & `hades-turnaround-3view.jpg`, and reject/regenerate any asset that violates ANY of these 5 rules:
     1. **Mature Subtly Longer/Oval Pale-White (`#FFFFFF`) Face (`Athena / Hades` geometry)**: Decisive lower jaw contour with clean angular grey-taupe cel shadow plane on one side — **NEVER a wide inflated round baby/doll pancake ball**! Small horizontal solid black oval/almond eyes with calm focused lids, clear dark eyebrows, no rendered nose, short closed neutral/grim ink mouth (**no comic `[===]` teeth grids, no cute anime `O`-mouths**; Zeus keeps 1 tiny white pinpoint dot inside his dark oval eyes).
     2. **100% Sleeveless Knee-Length Greek Tunics Across ALL Cast (Including Villagers & Elders)**: Plain sleeveless V-neck chiton/peplos leaving arms completely uncovered — **STRICTLY `0%` cloth sleeves, `0%` shawls/cloaks hiding the arms**!
     3. **Genuine Thin (`4–5px`) Solid Black Single-Line Stickman Arms & Legs + SMALL Round White Ball Hands (`Zero Fingers!`)**: Every character AND every macro hand+prop insert MUST use a thin solid black single-line stickman arm ending in a **small compact round pure-white (`#FFFFFF`) ball fist** (at most 1 tiny curved inner grip stroke — **STRICTLY `0%` individual fingers, `0%` enlarged 4-finger Mickey gloves, `0%` white flesh forearms**!).
     4. **Minimum Waist/Thigh-Up Framing on Close Shots (`poseidon-states-sheet.jpg` rule)**: Never crop a character so tight at the collar that their thin black stickman arms and small round white ball hands are cut off! Keep the sleeveless tunic + both thin black stick arms + small round white ball hands visible in waist/thigh-up framing so every shot unmistakably reads as a **B8 stickman**.
     5. **Surgical Cutout Hygiene**: Use [`scripts/b8_cinema_presentation_engine.py`](../scripts/b8_cinema_presentation_engine.py) `extend_offscreen_stick_arm()` so macro stick-arms enter cleanly from off-screen (`x < 0`), and `load_cel_surgical()` to strip enclosed `#FFFFFF` background loops inside stick-arms, leaf fronds, or iron chain links.
   - **Chiaroscuro Cel Backgrounds (ZERO Comic Brick Crosshatching)**: Broad clean flat/soft-graded cel shadow blocks (`#121B26` deep slate / `#1E130F` umber vs `#FFB340` torch gold / `#B64837` terracotta), diagonal volumetric light shafts, and subtle `2.2px–3.2px` optical Depth-of-Field blur behind close-ups.

2. **Mandatory 6-Beat Cinema Presentation Structure (`0%` Scissor-Leg Horizontal Stick-Walking, [`scripts/b8_cinema_presentation_engine.py`](../scripts/b8_cinema_presentation_engine.py))**:
   - **NEVER** stage B8 as full-body stick dolls standing on a flat wide floor in `80%+` of shots or sliding horizontally with a 2-frame scissor-leg walk! Across a `20–30s` sequence (`ASL ≈ 1.8s–2.4s`, cutting on half-sentences), alternate these **6 benchmark shot types**:
     1. **World-Before-Faces Opener (`0–3s`)**: Parting cel-painted clouds / map / architecture revealing the key landmark (`brazier`, `throne`, `sealed gate`) with zero walking dolls, keeping subtle cloud wind drift visible between stone balusters even after foreground settles.
     2. **Tip-Registered Macro Hand + Prop Contact Inserts (`25%–32%` of shots, NO body)**: Anchor the unified dark stick-arm + white cartoon hand unit directly by its **measured prop contact tip (`stalk_tip_anchor`)** so `reach = 1.0` lands with `0.0px` gap inside the glowing coals/logs, and drive **pre-multiplied RGBA `material_wave(unlit, lit, p, origin_xy)`** (`0%` dark soot fringe!).
     3. **Tight Chest-Up / Waist-Up Close-Ups (`35%–42%` of shots, NO floor/legs)**: Character fills `60%–75%` of height with a `15–20%` cel cheek-shadow crescent, anchored **flush below `y = H` (NEVER exposing a flat horizontal bust cut edge!)** or behind a foreground stone balustrade (`1.18×` parallax), animated via **`WhiteMaskActor` zero-drift pixel-registered eye glances (`±4px`) and `140ms` closed-arc blinks** (ensure eyebrows are separated cleanly above eyes!). Paint lightning/fire rim-highlights as **crisp hard-edged cel bands INSIDE the hair/shoulder contour** (`0%` outer CSS blur).
     4. **Registered Portal Push-Through & Scene-Level Cold->Warm OTS 2-Shots (`12%–18%` of shots)**: Split a painted Greek stone-and-bronze doorway via `extract_registered_portal_doors()` and push `project_near_plane(zoom 1.6 -> 5.6)` physically through the `warp_quad` swinging bronze leaves (`zero fake opacity fade!`). For room illumination changes, composite complete opaque `scene_cold` and `scene_warm` frames first and run **`material_wave(scene_cold, scene_warm)` at the scene level** (eliminating sprite silhouette alpha-fringe halos!).
     5. **Snappy Pose-to-Pose Climax + Matched-Action Noseless Extreme Close-Up**: Hold poised anticipation (`1.0s`), snap into overhead power pose (`0.25s` `ease_out_back` + lightning/impact shake at `~54%` body height), then cut on action into a tight **strictly noseless** `CU` of eyes & weapon (`B8.1 #12 -> #13`).
     6. **Grand Landscape Pull-Back Finale (`tiny 10%–14% rear silhouette`)**: Finite pull-back (`ease_in_out_cubic`) preserving story continuity on the cliff silhouette (e.g., Prometheus remaining bound by taut chains to cliff rocks) while verified painted hillside cottages progressively light up, settling into a rock-steady hold.
