# B6 (`@RicksClips3000`) & B8 (`@HeyHistorically`) Cross-Platform YouTube Replication Guide

When an AI Agent on **Claude Code, Antigravity, OpenCode, or Codex** produces a new **B6 (Dynamic Meme)** or **B8 (Greek Mythology)** story via an external still-image API (e.g., Codex native image generation or [APIMart](recommended-api-providers.md) `scripts/apimart-image.mjs` prioritizing `gpt-image-2` by default, with optional `nano-banana-2` / `2.1` / `3`), use the empirically verified **2K Multi-Plane Stage + Stickman Puppet Rig Architecture** in [`scripts/b6_b8_youtube_stage_engine.py`](../scripts/b6_b8_youtube_stage_engine.py).

---

## 1. Model & Prompt Selection (Flexible Model Choice + Architectural Lock)

Before batching, choose one actual approved environment frame and the corresponding character sheet as distinct references. Log their roles and the observed time. In the stage prompt describe the approved value range, saturation, brush texture, light direction, contact shadows and distance haze. Use B6 Eiffel V44 for its acting and an approved B6 setting for the palette. Use B8 Midas for light and depth and the Olympian sheet for anatomy. Compare one composited pose at delivery size and at the strongest push-in. A character sheet alone cannot establish scene lighting. Preserve the original anchors across batches and record only provider/model identifiers actually returned by the tool.

1. **Prioritize `gpt-image-2` by Default (`--size 2K` Stages, `--size 1K --cutout` Sprites)**:
   - Recommend **`gpt-image-2`** first (`$0.0085/1K`, `$0.015/2K`, up to `15` reference slots; CLI default when `--model` is omitted) because controlled benchmarks show it holds the strongest `--reference` adherence (preserving costumes, lighting, props, and lineweight) at the lowest cost; **`nano-banana-2` / `nano-banana-2.1`** (`$0.012/img`, up to `14` reference slots) and **`nano-banana-3`** remain available if explicitly requested. Keep person-free `--size 2K` matte-gouache stages separate from `--size 1K --cutout` closed-contour character sprites paired with bundled `--reference` sheets. Never generate full-bleed multi-character comic-book scenes in a single shot.
   - Always generate persistent wide stage backgrounds at **`2K` (`2752×1536` for `16:9` or `1536×2752` for `9:16`)** so `2.1x–2.25x` camera push-ins stay `1:1` native crisp with zero upscaling blur.
2. **B6 puppet parts only**. Closed tunic silhouettes without attached limbs apply only to a B6 part rig. B8 always uses complete drawn poses, including hands and limbs.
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
   - For every figure including proposals, extras and inserts, use the [saved result workflow](b-art-results.md). Attach the shared drawing board and each depicted character’s own sheet. External video frames guide staging, timing and lighting only.
   - Compare each pose to its own identity sheet on the cast board. Use that sheet as the authority on proportions and costume. Check all visible cast against the current shot, including rear views and hands.
     1. **Identity**. Preserve the exact face, expression family, hair and beard silhouette of this individual. Compare like angles and poses. Never import another god’s facial template.
     2. **Costume**. Preserve the approved outfit, readable shoulders and bare thin stick arms.
     3. **Limbs**. Follow the reference at the same scale. Check continuous narrow black arms, round white hands and contact. Never use a fixed pixel width across zooms.
     4. **Framing**. Keep the acting hand and its contact visible. Use a real matching close pose or a crop of one. Check where each arm exits the frame.
     5. **Cutout**. Preserve visible RGB pixels. Reframe a cropped wrist or generate a complete matching pose. Never draw an extension. Keep the original image and mask evidence.
   - Use broad light and shadow shapes, low-detail edges, clear depth and a quieter background than the actor. Match the agreed palette. Reserve strong contrast for the story beat.

2. **Six examples of cinematic beats** ([camera helpers](../scripts/b8_cinema_presentation_engine.py))
   - Select only beats that serve the action. Timings, cuts, framing percentages and colors below illustrate one sequence. Let the script, speech and readable contact set the timing. Avoid horizontal two-frame scissor walking.
     1. **World-Before-Faces Opener (`0–3s`)**: Parting cel-painted clouds / map / architecture revealing the key landmark (`brazier`, `throne`, `sealed gate`) with zero walking dolls, keeping subtle cloud wind drift visible between stone balusters even after foreground settles.
     2. **Tip-Registered Macro Hand + Prop Contact Inserts (`25%–32%` of shots, NO body)**: Anchor the unified dark stick-arm + white cartoon hand unit directly by its **measured prop contact tip (`stalk_tip_anchor`)** so `reach = 1.0` lands with `0.0px` gap inside the glowing coals/logs, and drive **pre-multiplied RGBA `material_wave(unlit, lit, p, origin_xy)`** (`0%` dark soot fringe!).
     3. **Tight Chest-Up / Waist-Up Close-Ups (`35%–42%` of shots, NO floor/legs)**: Character fills `60%–75%` of height with a `15–20%` cel cheek-shadow crescent, anchored **flush below `y = H` (NEVER exposing a flat horizontal bust cut edge!)** or behind a foreground stone balustrade (`1.18×` parallax), animated via **`WhiteMaskActor` zero-drift pixel-registered eye glances (`±4px`) and `140ms` closed-arc blinks** (ensure eyebrows are separated cleanly above eyes!). Paint lightning/fire rim-highlights as **crisp hard-edged cel bands INSIDE the hair/shoulder contour** (`0%` outer CSS blur).
     4. **Registered Portal Push-Through & Scene-Level Cold->Warm OTS 2-Shots (`12%–18%` of shots)**: Split a painted Greek stone-and-bronze doorway via `extract_registered_portal_doors()` and push `project_near_plane(zoom 1.6 -> 5.6)` physically through the `warp_quad` swinging bronze leaves (`zero fake opacity fade!`). For room illumination changes, composite complete opaque `scene_cold` and `scene_warm` frames first and run **`material_wave(scene_cold, scene_warm)` at the scene level** (eliminating sprite silhouette alpha-fringe halos!).
     5. **Snappy Pose-to-Pose Climax + Matched-Action Noseless Extreme Close-Up**: Hold poised anticipation (`1.0s`), snap into overhead power pose (`0.25s` `ease_out_back` + lightning/impact shake at `~54%` body height), then cut on action into a tight **strictly noseless** `CU` of eyes & weapon (`B8.1 #12 -> #13`).
     6. **Grand Landscape Pull-Back Finale (`tiny 10%–14% rear silhouette`)**: Finite pull-back (`ease_in_out_cubic`) preserving story continuity on the cliff silhouette (e.g., Prometheus remaining bound by taut chains to cliff rocks) while verified painted hillside cottages progressively light up, settling into a rock-steady hold.
