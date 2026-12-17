# B10 · 生活哲思风 — installed production workflow

Use [the sample caption check](b-caption-simulation.md) with the native layout, palette and actual timeline. For new code use `scripts/b10_captions.py` and review entry, settle and the full semantic text.

开工先读[动作检查 B10](b-action-review.md)。先试[窗口动作例程](../examples/b10-window/README.md)，移植走停、接触和反应方法。

Give each caption, action, sound and music cue a stable ID before rendering. Reuse those IDs in the native review and final plans. State the calculated frame count, retained frame numbers and actual playback coverage separately. Keep the original order of the approved script.

B10 is a project-local production module of this Skill, not another installation. Read [production](b10-scene-storytelling.md), the mandatory [performance/gait contract](b10-performance-direction.md), [acceptance](b10-scene-storytelling-acceptance.md) and [reference index](../assets/b10/reference-index.json). Choose a palette appropriate to the story; dark/cool and warm-life are equal existing reference branches, not an exhaustive palette list. Honor an existing choice rather than asking again. Defaults: no narration; semantic animated captions, music, Foley and ambience.

## Inputs and available execution

Use the user's brief/script, requested ratio(s), language and scope. Resolve only missing decisions that change the result; keep known choices. In the index, each actual reference has a file, fingerprint, approval scope and editable source folder. Inspect the source before executing it. The bundled picture renderers need Python 3, Pillow and NumPy; video/audio assembly needs FFmpeg and FFprobe, and audio synthesis also needs SciPy; no image service or paid voice call is required by the reference implementation. A new story can use other authorized tools if it preserves the effect.

The shared `autopilot.mjs init --style B10` / manifest renderer has **no B10 dispatch**. Do not fake that command or fall back to B1. Use inspected project-local drawing/animation code, with one semantic cue timeline for acting, props, captions and sound. Bundled code demonstrates reference stories, not an arbitrary-script generator. The [reference README](../assets/b10/README.md) lists exact replay commands and audio limitations.

## Produce the authorized new story

1. Create a project **outside the installed Skill**. Save brief, script, palette/ratio choice, source study and checkpoint. Plan each beat as trigger → bodily/prop action → visible consequence, with text and sound cues. Use the actual reference effect; do not merely paraphrase its description.
2. Author new story scenes and poses. Source modules may be studied/reused where appropriate, but replaying the dinner/phone story is not a new film. Use fixed bone lengths, shared contact transforms, grounded supports, correct foreground occlusion and scene-specific layered light. Design complete body poses before solving reachable hand/foot contacts; never silently clamp an unreachable target or flip joint branches. Build a continuous root trajectory through walking steps, with grounded support transfer, foot roll and a motivated start/settle. Do not restart easing at every half-step. Study the approved supplemental Rain V3 for method, then author the new scene; its numeric stride and timing are examples, not universal settings. For an accepted local revision, retain its approved assets/audio and change only the requested ranges.
The four bundled references completed full-speed picture and final-audio review and were accepted for publication on 2026-12-10. See [release readiness](../assets/b10/release-readiness.json) for the four file fingerprints and reviews.
4. Plan motivated establishing/detail/reaction shots with legible contact continuity. For story-critical time or state changes, author large readable units/states plus finite environmental transitions and visible consequences; do not use a tiny badge as the sole explanation. Study the supplemental Seed V3 method without copying its story or numeric settings. Build prominent semantic captions from the action timeline (up to two lines), verify actual glyph coverage and font terms for the chosen language, and render a clear body/keyword hierarchy with finite entry, emphasis and settled reading. Inspect actual animated glyph bounds at phone size; do not shrink a long phrase into unreadability. With requested narration, use the real approved recording and speech pauses. No narration is otherwise required.
5. Automatically produce the style-directed BGM, physical SFX and justified ambience. Follow the B-wide [sound system](autopilot-sound-system.md), [music/rights workflow](music-sourcing-and-license.md) and the chosen variant's reference mood. Preserve accepted audio when applicable; output aligned stems/cues/provenance. The dark replay preserves its final AAC; see its separate editable-audio provenance before claiming stem-level reproducibility.
6. Render a representative authorized scope, inspect the exact encoded picture and listen to its final audio; repair observed defects. Then finish the authorized full duration, with fresh full-scope evidence. Do not add a new user approval stage when valid approval and remaining-production authorization already exist. Do not infer approval from a successful render.

## Review and handoff

Copy [the unchecked template](b10-scene-storytelling-review-template.json) into the external project and bind it to the actual output. Fill `performance_review` with full-film 1× evidence and causal events covering every semantic beat; fill `locomotion_review` with every actual walking segment and the five concrete gait observations, or evidenced no-walking rationale. Record `camera_review` with motivated timed shots and readable contact continuity; add actual phone-size `captions.readability_review` and per-event ink bounds, hierarchy, finite entry and settle. Inventory `time_passage_review`: when applicable, record large readable states/units, finite transitions and matching environmental/consequence changes; otherwise document real absence with full-film evidence. Complete all six gates with real time-ranged observations, hash-bound evidence, all semantic beats and complete independent picture playback / encoded listening records. If a required observation cannot be performed, keep it `not_checked`; automated metadata and source checks alone do not establish finished quality.

Run the [common completeness gate](b-delivery-completeness.md) **as well as** the B10 native review. Its style index uses `kind: "scene-storytelling"` with `review: {file, sha256}` pointing to that completed native report. Init starts unchecked:

```sh
node scripts/b-delivery-completeness.mjs init --style B10 --ratio 9:16 --media /absolute/project/output.mp4 --output /absolute/project/completeness-review.json
node scripts/b-delivery-completeness.mjs check /absolute/project/completeness-review.json
```

Use the actual requested ratio. All caption and music/SFX plan IDs must agree with the native report. No-voice status waives neither captions nor the other sound layers. The validator checks evidence completeness, not artistic truth; actual review remains necessary. Preserve separate technical, creative, user-acceptance and publication states.

Deliver the video and verified containing-folder link, editable project, cues, stems, font/source/credit records and current review. A clearly labeled local candidate may remain pending sensory or user review; do not call it final/pass or publish it.
