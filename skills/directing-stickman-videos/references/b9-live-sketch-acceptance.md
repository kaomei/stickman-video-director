# B9 · Whiteboard Animation — mandatory acceptance

Record the actual MP4 digest as `output_sha256`. Reconcile the final music plan with the used track, credits, rights and source file. Use [the linked review command](b-style-check.md#复核实际文件) with `--project` set to the directory holding the actual sound plan.

Use with [production](b9-live-sketch.md), the [reference index](../assets/b9/reference-index.json) and [review template](b9-live-sketch-review-template.json). V29 is the user-approved complete 16:9 baseline; V30 is the user-approved complete 9:16 baseline. Compare drawing processes as well as finished compositions. New-script subject matter, coordinates and absolute times are not copied from the samples.

## Six gates; no average score

| Gate / template ID | Pass condition | Actual evidence required |
| --- | --- | --- |
| Drawing and accumulation / `drawing_process` | One global writing sequence: one growing path at a time across all people/props/text/arrows, readable pen speed/lifts/travel/pauses; useful old ink supports continued explanation. Serial-within-group but parallel-between-groups fails. No finished-picture scanning, asset transforms or deletion/redraw padding. | Per-stroke global schedule check plus each semantic beat's process evidence; early and late continuous sequences showing the actual visible writing front and readable rhythm. A path-count or schedule pass alone is insufficient. |
| Voice-picture meaning / `narration_and_picture` | Picture explains the spoken action, quantity or relationship; action/contact established promptly; clear starting state, relation and outcome. | Beat-to-drawing ledger; times for action onset, state establishment and readable result. |
| Composition and richness / `composition_and_richness` | Necessary subject, support, context and causal relationship are complete. New content aids understanding; no later downgrade to isolated silhouettes or decorative waiting. | Functional comparison with a reference process, plus output process/end frames and explanation of what the new elements clarify. |
| Character and pen shape / `character_and_pen_shape` | Consistent identity, face/contour grammar, pen ends and apparent weight across people/objects and early/late sequences. | Actual-size output crops versus the appropriate reference; numeric stroke width alone is insufficient. |
| Contact and live editing / `contact_and_live_editing` | Grip/support/landing and before/after states make sense. New complete films/tests include a meaningful, perceptible select → actual continuous owner drag → align/land → release operation. Writing pauses during it; UI follows the owner; no stale copy, ghost or obstructed text. | Source, intermediate and destination owner bounds, cursor/UI ownership, times and continuous encoded sequence with semantic reason and reference comparison. A selection flash, in-place straightening, erase or tap is not a drag. Mark other absent operation types inapplicable; do not waive this required drag by doing so. Partial revisions inspect their relevant established scope. |
| Technical and preservation / `technical_and_preservation` | Clean decoding/cuts/end, no flashes/ghosts/crossfades/black tail; semantic single-line captions correctly timed; approved unaffected audio/assets/regions preserved within revision scope. | Decode/duration checks, boundary/end frames, full caption coverage/layout checks, and affected-range frame/audio/asset comparisons as applicable. Record listening separately from numeric audio checks. |

Each gate is `pass`, `fail` or `not_checked`, with specific time-indexed evidence, reference version/interval, observed detail and reason. Every required gate **and that output's native-layout review** must pass; no open blocking issue or incomplete coverage may remain before `ready_for_user_review`. Missing evidence stays `not_checked`; failures stay `needs_revision`. Never fill the template with invented playback/listening or aesthetic approval. Technical, static and behavioral observations retain their actual scope.

## Inspect process, late sequences and ending

1. Cover every spoken semantic beat's onset, middle and outcome. A one-second storyboard locates issues; it does not prove continuous motion was inspected. Watch the actual encoded affected interval at normal speed; if playback is unavailable, inspect sequences covering **all frames** of the interval and truthfully record that method. Check sound/listening separately; visual frame review cannot establish audible quality.
2. Recheck action, selection, deletion, edit, contact and transition risks across their continuous operation and at least 0.5 seconds on either side where present. Local revisions include their joins, not an unnecessary full remake.
3. Cover later portions and the final 6–8 seconds of a full film, or the available ending of a shorter film. Compare process quality with the opening and functionally similar sample passages; no collapsing into disconnected icons, decorative lines or narration waiting. V29/V30's 16–24s and 42–48.71s are helpful examples, not mandatory timestamps for all scripts.
4. About two seconds with no explanatory progress triggers inspection, not an automatic cut rule. Record the purpose of legitimate reading, breathing or reaction pauses; do not manufacture meaningless motion. B4's three-second shot rule and kinetic subtitles do not apply. Principal-picture progress includes meaningful new strokes and semantic edits, not camera/noise/subtitle changes masking inactivity.
5. For cumulative canvases, mechanical missing-ink detection can aid review. Authorized current-object edits need bounded, declared regions/objects and reasons; never exempt a whole canvas as “editing.” Zero removed pixels does not prove a rich explanation.
6. Record each defect's interval, object, cause, correction and recheck evidence. Repair the affected original strokes/events and joints; reuse valid unaffected media and checks. Review the actual re-encoded result before handoff.

## Specific regression checks: serial drawing and editor drag

- Fill `single_pen_review` in the review record. Include the actual global ledger/report, peak simultaneous writing count, any overlap intervals and continuous early/late evidence. Run `scripts/b9_check_stroke_schedule.py` on every authored growing path. More than one active path in a current canvas fails production preflight; do not suppress text/arrow events or relabel a group as one stroke to pass. Then inspect the encoded output: one visible writing front, complete stroke then lift/travel, readable lettering and natural variable cadence. Rendering dozens of serial paths in a tiny burst still fails the visible rhythm check.
- Fill `editor_drag_review` for a new complete film/test. Name the meaning of the move and show the same completed owner selected, carried across visible intermediate positions, landed/aligned and released; record cursor, handles, ownership and result retained into the next beat. Include the entire operation ±0.5s where available at delivery size. When normal-speed playback is unavailable, inspect every frame and mark normal-speed perceptual timing **not_checked** rather than inferring readability from a before/after collage. A clearly missing move is **fail**, not not_checked.
- The Ctrl+Z v1 feedback is a known counterexample: growing paths were serialized only within each group, allowing different groups to draw together; a short successes selection/straightening was credited as editing without an actual owner drag. Do not reuse that implementation or its earlier visual-pass judgments as a passing regression baseline. Retain its historical record and append the new feedback/recheck separately; the original V29/V30 approvals are unchanged.
- Ctrl+Z landscape v2 is the user-approved positive regression in the reference index: compare its global sequential drawing and three completed-owner operations (about 17s, 26s and 28s) by function. Inspect early and late process, plus select/move/land/release at delivery size. Its three-operation count, exact seconds and coordinates are examples, not fixed requirements for future scripts; V29/V30 and per-format gates remain in force. Preserve the separate user acceptance and honest frame-review method.
- These observations feed the existing `drawing_process` and `contact_and_live_editing` gates. Both subreviews must pass within the relevant scope before a new complete output can be `ready_for_user_review`; missing timing evidence stays `not_checked`. No extra user reminder is required to activate them.

## Music rights and credit evidence

Apply the [B9 automatic Tiptoes mix and delivery notice](b9-live-sketch.md#default-background-music-and-delivery-notice) plus the shared [automatic music workflow](music-sourcing-and-license.md) without a user reminder. For a new film without an explicit override, verify the actual encoded output contains the intended music at a voice-safe level, with narration/SFX preserved, and that the delivery message includes the source, permission basis, actual publication-use limits and ready-to-paste attribution. A source-only link is not completion of the default mix. An unavailable authorized source or unresolved intended-use license must be reported honestly; label a permitted local preview separately from a release-ready film. A disclaimer does not clear an otherwise unauthorized mix or allow a generic music-rights pass. Fill `music_rights_review` with the actual provenance/credits paths, tracks used and declared-use decision; feed it into `technical_and_preservation`. New music must be cleared for its declared use with complete required credits before final handoff. No music may be recorded as `not_used` only when that is the actual mix. A scope-limited revision reuses unaffected audio evidence honestly; new rules do not clear existing sample rights or authorize changing approved sound. License verification and listening are separate checks.

## Per-format and paired acceptance

Every delivered ratio has its own `format`, `format_layout_review`, six-gate results and output evidence. Check native editable-stroke composition, reading order, readable before/after relationships, visible contact/support, pen weight, actual glyph bounds/safe area and correct arrow/UI ownership. A landscape pass never stands in for portrait, or vice versa.

When both ratios of one script are delivered, link each independent completed record in `cross_format_review`, compare corresponding semantic beats and meaningful operations, and verify the accepted full audio and full caption wording/order/timing are preserved. Spatial arrangements may differ; missing information must be corrected. For a single requested ratio, mark the paired comparison inapplicable; do not make an extra version solely to fill the template.

## Immediate return for repair

- Main subjects erased/redrawn for display, finished objects moved/scanned as new drawing, or useful previous ink cleared without semantic cause.
- Two or more writing fronts at once across groups; simultaneous object/label/arrow reveal; rigid tracing or imperceptible bursts substituted for the sample's sequential hand-drawn rhythm.
- New complete film/test lacks an actual meaningful owner drag, or presents selection flashes, box straightening, object teleporting or tiny unreadable jitter as a successful editor operation.
- Missing action, floating prop, broken support/contact, stale duplicates or unclear state ownership.
- Later/ending process reduced to unrelated small icons, static waiting, number swapping or decorative pen marks.
- Actual pen/identity drift despite nominally identical parameters; opposite-ratio crop/padding/global shrink, missing relationships or unreadable captions.
- Undeclared audio/caption changes, crossfade/flash/ghost/black ending, or required evidence missing behind a generic “self-check passed.”

The maker performs repair without adding a user approval stage. Tool limitations are recorded honestly and do not convert a failed or uninspected required gate to pass. User acceptance is a separate field with exact quote and scope; keep accepted historical records unchanged rather than retrofitting checks that were never performed.

## Default audiovisual completeness

Selecting B9 automatically requires the [B1–B10 final delivery completeness gate](b-delivery-completeness.md) together with the existing B9 style/creative gates. Produce sample-directed captions, causal SFX and suitable background music by default, then verify each in the actual final MP4. Missing components, unchecked review or unavailable tools block a complete/pass claim. Sidecar captions, downloaded audio or successful encoding are insufficient. Keep the single-pen drawing/edit-drag process, static gray handwritten semantic captions, restrained action cues, and the existing automatic Tiptoes mix plus written permission/credit notice. Document explicit user exemptions and narrative local silence under the shared gate; production difficulty is not an exemption.

```sh
node scripts/b-delivery-completeness.mjs init --style B9 --ratio 16:9 --media /absolute/candidate.mp4 --output /absolute/completeness-review.json
node scripts/b-delivery-completeness.mjs check /absolute/completeness-review.json
```

Use the actual requested ratio and output path. New records start unchecked. The script verifies evidence completeness; truthful full-output watching/listening and the existing style acceptance remain necessary. Existing sample approvals and rights decisions retain their original scope.

## Separate publication readiness

The [sample acceptance record](../assets/b9/release-readiness.json) identifies the three approved reference files by SHA-256. Apply the native and shared review requirements above to each newly rendered film.
