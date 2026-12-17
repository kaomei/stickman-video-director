# B9 · 白板图解风 · Whiteboard Animation

Use `paint_b9_caption(image, text)` for new native exports. It applies the original pen paths and compensates for antialiasing when resizing the ink to the final frame. Compare [decoded caption crops](b-caption-simulation.md) and keep captions separate from live writing.

开工先读[动作检查 B9](b-action-review.md)。先画出完整的一个想法，手写小字紧贴所指物。笔尖沿线条前进，编辑时才换箭头。松手撤框留白，下一层意思可以另起一页。鼠标操作只服务故事。同画幅看成片与样片的主轮廓、细节、字和落笔。长短笔段按弧长推进，保留自然转折。查看 pen_review 提示后再对照原图，勿整页等比压细。

Use for the user's selected B9 / 白板图解风 / Whiteboard Animation. This is one style with native 16:9 and 9:16 layouts, not two styles. Read this guide, [six-part acceptance](b9-live-sketch-acceptance.md) and the [approved reference index](../assets/b9/reference-index.json); inspect the exact V29 landscape and V30 portrait drawing processes before planning. Their accepted effect is the target for capable code agents such as Codex and Claude Code, not merely successful encoding. Genuine tool limitations must be stated; they do not establish sample equivalence or waive a required check.

The two current gallery films demonstrate mouse editing at normal speed. In [Bridging the Gap](../assets/b9/b9-bridge.mp4), follow the copied plank from paste to alignment. In [One Umbrella for Two](../assets/b9/b9-umbrella.mp4), follow the grouped umbrella through dragging and resizing.

## Visual identity and explanatory method

- White canvas, organic black pen contours with lighter internal detail, simple expressive round-headed stick figures, handwritten labels and restrained red/gray emphasis. Match visible pen ends, irregularity, face/contour shapes and apparent line weight to the approved references; one width parameter is insufficient.
- The drawing process is the main action: authored strokes grow along their actual paths with semantic onset, within-stroke speed changes, pen lifts and deliberate pauses. Apply the single-pen scheduling rule below across the entire current canvas. Do not scan/reveal a finished picture or animate a completed icon as a substitute for drawing.
- Build one coherent explanation across adjacent semantic beats when appropriate. Retain useful ink, then add the action, support, comparison, cause and result. New content must explain something; ink count, filled space and continuous decorative lines do not prove richness.
- Independently draw new story/shot objects. Reuse renderer code, curve algorithms, pen grammar and lettering methods; do not move completed people, phones, beds, brains or icons from another shot/story into the new shot. A same-script ratio adaptation may recompose that shot's original editable strokes and rerender its authored events.
- Choose people, close-ups, objects, quantities, relationships or steps according to the narration. Do not begin every phrase by redrawing the same head and body. Action clauses should establish the relevant action/contact before peripheral details.

## One pen, across all drawing groups

New B9 work must visibly feel drawn **one stroke after another**, not like several invisible pens working together. Use one global writing queue for the current canvas, including people, props, lettering, arrows, boxes and late additions. Complete the active path, lift/travel, then begin the next. Serial paths inside each group are insufficient when different groups overlap. Static captions and already-completed ink do not consume the writing queue.

Plan semantic order before assigning times: establish the relevant contour/action, complete its necessary details, then add its label/relation. Give handwriting a readable letter/stroke sequence. Preserve changes of speed and deliberate pen lifts; a rigid constant-speed trace or a complex object completed in an imperceptible burst does not establish the required hand-drawn rhythm. Fit the work to the actual speech through simpler meaningful geometry or a better sequence, not by drawing more groups simultaneously. Do not blindly serialize an already crowded schedule without checking narration timing and explanatory order again.

Keep an inspectable stroke ledger with `scene`, unique stroke identity, `gid` (owner), `start` and `end` in seconds. Before rendering, run [the scheduling check](../scripts/b9_check_stroke_schedule.py):

```sh
python3 scripts/b9_check_stroke_schedule.py /absolute/project/strokes.json --report /absolute/project/stroke-schedule-review.json
```

Input is a stroke list or an object containing `strokes`; each event represents one real growing path, not an object/group summary. The checker detects concurrent scheduled writing within a scene. Adapt other renderer schemas faithfully; do not omit text/arrow events, merge several simultaneous paths into one event, or invent scene IDs to hide overlap. Its pass proves scheduling only: inspect the encoded process at normal speed, or complete frame sequences when playback is unavailable, for actual visible tip count, pen rhythm and readable letter formation. A fade, selection/drag operation or other scene action must not mask concurrent writing. Erasing/revision is a separate bounded operation, never a second hidden drawing lane.

## Live editing is part of the expression

Plan meaningful text entry/revision, freehand-box straightening, lasso/selection, component dragging/alignment and release where they help explain the current beat. Examples in the references include increasing a quantity, arranging a growing information stream, aligning before/after states and changing play to pause. These are methods, not mandatory old-story props or operations to force into every shot.

Record the object, semantic reason, interval, expected change and continuation after each edit. Selection boxes, handles, cursor and text caret appear only during their operation and share the object's coordinate mapping. Keep one clear moving object, readable pre/post states and unobstructed labels. Do not delete a main subject and redraw it to pad time; a changed physical state may need independently drawn before/after states linked by a meaningful direction.

For each new complete B9 film/test, plan at least one **actual, meaningful editor-like drag**: show the completed source object → cursor/selection acquire it → move that same object continuously through visible intermediate positions → land/align → release the UI and keep the result. Moving a freshly drawn label/component into its causal layout is suitable; unrelated wobbling is not. Short partial revisions need only preserve/review the relevant established operations; this does not authorize extra production.

The displacement and selection/drag/release timing must be perceptible at the delivered viewing size. Record source, intermediate and destination coordinates/bounds, cursor ownership and frame times. Compare the readable operation with a corresponding V29/V30 passage (for example, V29 component placement around 21.77–22.44s), without copying its objects or mechanically copying its duration. A selection flash, a box straightening in place, a tap or bounded erase alone **does not satisfy this drag requirement**. The Ctrl+Z v1 test's successes box only straightened/released; it did not move the owner and cannot be counted as an editor drag.

Compare the cursor during contact with the plank in *Bridging the Gap*. Use the white arrow with its dark contour and a thin outer halo from `draw_cursor`. Check the tip directly on dark ink and in open space at both delivery size and a small playback size. Keep all eight square controls visible and center the resize cursor on the grabbed handle. Check the encoded drag for contrast where the pointer crosses dense strokes. Preserve the thin pen weight when adjusting controls.

Pause writing while acquiring, dragging, landing and releasing the selected object. Keep selection/handles/cursor attached throughout; move dependent labels/arrows with the owner or deliberately reconnect them afterward. No duplicated stationary original, teleport, disappearing/reappearing replacement or lingering UI. Do not add a human hand or cursor to all drawing merely to imitate editing; the actual selection, translation and release must carry the effect.

## Approved serial-drawing and drag regression

The user-approved **Ctrl+Z landscape v2** in the [reference index](../assets/b9/reference-index.json) supplements V29/V30 specifically for the corrected one-pen process and visible editor dragging. Inspect the early drawing and later causal-map construction, and the completed-owner operations around 17s (align a statement), 26s (place the trophy/label) and 28s (place a memory card). Match the observable process: sequential stroke completion across all groups; selection acquisition; continuous same-owner movement with attached UI; clear landing and release before writing resumes.

This is an accepted effect reference, not a fixed storyboard: plan the operation count, duration, displacement and location for the new narration and target viewing size. Preserve native portrait composition and recheck perceptibility there; landscape acceptance does not approve a portrait output. User approval is recorded separately from the agent's frame-based review; it does not retroactively establish playback/listening that was not performed.

## Plan and produce from the actual voice

For each spoken semantic unit record: actual speech interval and text → explanatory goal → first meaningful action/contact → newly drawn elements and relations → retained ink → authored stroke onset/speed/pause → necessary edit and why → readable result. Set each target ratio's reading order and layout before rendering. Do not divide speech into equal-time blocks or assign every group a duration solely by path length.

Use a project-local, inspected code renderer (importing [`scripts/b9_sketch_kit.py`](../scripts/b9_sketch_kit.py) for borderless `#FEFEFC` canvas, `build_rounded_glyph`/`layout_rounded_text` smooth rounded monoline pen lettering, `SerialPen` non-overlapping stroke queue, and `draw_handles`/`draw_cursor`/`draw_b9_caption` for paused-pen continuous 8-handle marquee drags — avoid outer border boxes, background grids, or angular polyline fonts) that consumes editable stroke/event data and verifies `peak_simultaneous_writing == 1` via [`scripts/b9_check_stroke_schedule.py`](../scripts/b9_check_stroke_schedule.py). The shared B1–B4 manifest painter/CLI does **not** implement B9; do not alias `--style B9` to B1, promise an existing generic B9 command, or present a V29 rerender as a new story. The original sample project renderer had historical local imports; `b9_sketch_kit.py` provides the portable drawing/lettering foundation for new stories. Author and verify the needed local implementation before making production claims.

Calibrate representative continuous processes from both early and later parts internally, then complete the authorized scope. Reuse valid prior approvals; this is not an extra user approval stage. If the environment cannot actually render the required process, report that specific limitation instead of delivering a static or different-style fallback as B9.

## Native landscape and portrait

| Explanatory task | 16:9 | 9:16 | Required relationship |
| --- | --- | --- | --- |
| Start → process → result | Lateral progression with nearby labels | Vertical progression or legible local pairs | Distinct states, clear direction and label ownership |
| Growing quantities/components | Meaningful horizontal/local groups | Downward accumulation with readable gaps | New components drawn individually; selection, move, alignment and release readable |
| Cause/input and outcome | Separate readable regions | Upper/lower regions | Redraw arrows and anchor labels to the actual objects |
| Physical action/contact | Space for action and supporting surfaces | Recompose close-up/action/result for narrow frame | Hands, props, supports and action direction remain visible |
| Cumulative ending | Keep start and build a complete outcome | Use vertical layers for start, support and result | Necessary earlier ink retained; complete explanation; white canvas ending |

Recompose **original editable geometry**, then rerender actual stroke events. Do not crop, pad, stretch or shrink a finished opposite-ratio picture/video. Preserve each stroke's designed rhythm; redraw relation/contact paths as needed. Calibrate visual pen weight separately from geometric scaling. Move arrows, hands, supports, labels and UI coordinates with their owners; inspect the actual encoded output. Do not shrink all objects to fit or impose identical centering on every scene. Only produce the requested ratio(s).

## Captions and on-canvas text

Captions are **gray handwritten, one static semantic line at a time**: no panel, outline, drop shadow, bounce or word-by-word pop. The on-canvas explanatory labels may be written/typed/edited as part of the diagram. Do not import B4/B5 kinetic subtitle rules into this style.

- Final references use **Animation pen alphabet / editable stroke paths**, not the earlier Avenir draft. V29 (1280×720): cap height 26 output px, stroke 1.45 px, baseline y=664. V30 (1080×1920 from 360×640 logical): cap height 39 output px, stroke 2 px, gray `#565656`; logical safe x=20…340 and text around y=527…548. These are reference layout anchors; scale for actual output and verify phone-size readability instead of transplanting raw numbers.
- Break by meaning and actual speech pauses, keeping phrases, names and numbers/units intact. When too wide, choose a new semantic breakpoint; do not mechanically split by word/character count, compress the font or reduce it until it fits. Preserve full wording/order and align to the actual recording; no omissions, repeats, overlaps or unreadable flashes.
- Reserve breathing space between diagram and caption. Inspect actual glyph bounds, line count, safe area and critical action visibility in each output. The Latin reference alphabet does not imply Chinese or other-script coverage: verify real glyphs and a matching handwritten treatment before rendering, then inspect the chosen language independently. Obtain/confirm a suitable glyph source if unavailable; never silently substitute boxes or another style.

## Voice, music, effects and clean ending

Brian is the approved sample/source-project voice. Preserve accepted audio for that story and ratio adaptations. For a new story, honor explicit language/voice choices before the style's Brian reference/default; use authorized audio suited to that language. Never copy old-story speech into a new script or automatically regenerate an approved recording.

Plan restrained short taps, meaningful state cues and soft contact sounds under the voice, with natural breathing when required by the story. Avoid scratchy pencil beds, long scrolling friction and cloth rustle; do not score every pen stroke. Keep useful action feedback and intentional quiet. Preserve approved reference audio and its separate rights records; the new-film default below does not alter existing sample permissions.

### Default background music and delivery notice

For a new B9 film, **automatically obtain and mix Tiptoes by Myuu (Nicolas Gasparini)** as the default background music, rather than only recommending a link or asking the user to add it. Do this without a repeated reminder, unless the user explicitly chooses different music or no music. Keep narration intelligible and the restrained story-led SFX above; edit/loop/fade the music for the actual story and clean ending. Match the reference's musical character without copying its speech or effects stem. Ratio adaptations reuse accepted full audio where applicable. Do not silently substitute the rejected Sneaky Snitch alternative or regenerate accepted narration.

Automatically follow [music sourcing, license verification and credits](music-sourcing-and-license.md) before obtaining/mixing the actual recording. Use the official [track/source page](https://www.youtube.com/watch?v=lJKeIzPzrWE), [artist music page](https://www.thedarkpiano.com/music) and [usage/credit guidance](https://www.thedarkpiano.com/faq). The saved official track description identifies YouTube Audio Library; verify the actual entry/file and its applicable terms or another artist-authorized download. Source links are not necessarily direct downloads. Do not invent a download URL, bypass platform restrictions, extract music from the sample MP4, or bundle a raw music file with the Skill without an applicable redistribution basis. Reuse a verified authorized local asset when available; record its fingerprint and source.

**Always deliver a short written music notice with the actual video**, including track/artist, source, applicable permission basis, attribution text, relevant public-use restrictions and the checked-at date. The current artist FAQ permits credited noncommercial projects and directs commercial users to seek permission; do not convert this into a blanket commercial grant. Explain that public posting itself is not the same as commercial use: a covered noncommercial post must satisfy attribution and other actual terms; monetized, advertising or client uses require a license covering that intended use. Where an authorized library has different track-specific terms, preserve and apply those exact terms instead of assuming either broader or narrower rights. Do not guarantee freedom from Content ID claims. Credits are handoff text, not evidence that a description was posted externally.

Example handoff wording, adapted to the verified source and the user's language: “This video includes Tiptoes by Myuu. For public posting, follow the applicable music license and include the supplied attribution. The artist's general guidance permits credited noncommercial use; commercial use needs appropriate permission unless the actual authorized source provides a license covering it. The music is separately licensed from the Skill's code.” Supply ready-to-paste title/artist/source/license text and disclose actual music edits where required. Do not use a warning, credit line, free Skill or user responsibility statement as a substitute for authorization.

Use the user's already stated project purpose; do not repeatedly ask or invent a noncommercial declaration. For a covered noncommercial film, mix automatically and deliver with the notice. If the intended publication use remains unknown or rights are unresolved, the shared workflow permits a clearly labeled **local preview**, with the actual limitation and notice recorded; it must not be called cleared for publication or a commercially licensed final. If the stated use is commercial and only noncommercial permission is available, resolve the applicable right before a release-ready mix: preserve the requested track preference, explain the specific missing permission, and offer an appropriately licensed version. Do not silently replace the original track, claim a disclaimer clears it, contact the artist, buy a license or publish without the relevant user authorization. If an authorized file cannot be obtained with available tools, disclose that concrete limitation instead of claiming a music-bearing delivery.

Save actual-used track evidence in `music-provenance.json` and ready-to-paste notice/credits in `music-credits.md` (or existing equivalents). A mixed track belongs in `tracks_actually_used`, never `recommended_only` or `not_used`. Record whether the delivery is a local preview or cleared for the declared use, preserve unresolved limitations and listen to the actual encoded mix independently of license checks.

Use clean cuts between explanation canvases, starting the new drawing when its first mark is visible; no crossfade, transparent duplicate, ghost trail or mixed canvases. End on the story's completed white-canvas explanation, without an automatic fade-to-black. Do not impose the old battery/bed objects on new topics.

## Required handoff

Apply the [acceptance contract](b9-live-sketch-acceptance.md) to **each actual encoded ratio**, using [the review template](b9-live-sketch-review-template.json). Check every semantic unit, later sequences and ending, repair internally, and preserve the recorded review method honestly. Technical success is one of six checks. `ready_for_user_review` means internally checked, not user accepted. Deliver video, verified containing-folder link, the actual review record and the written music notice/credits above; local standards updates alone authorize no generation, publication or installation.

## Default audiovisual completeness

Selecting B9 automatically requires the [B1–B10 final delivery completeness gate](b-delivery-completeness.md) together with the existing B9 style/creative gates. Produce sample-directed captions, causal SFX and suitable background music by default, then verify each in the actual final MP4. Missing components, unchecked review or unavailable tools block a complete/pass claim. Sidecar captions, downloaded audio or successful encoding are insufficient. Keep the single-pen drawing/edit-drag process, static gray handwritten semantic captions, restrained action cues, and the existing automatic Tiptoes mix plus written permission/credit notice. Document explicit user exemptions and narrative local silence under the shared gate; production difficulty is not an exemption.

```sh
node scripts/b-delivery-completeness.mjs init --style B9 --ratio 16:9 --media /absolute/candidate.mp4 --output /absolute/completeness-review.json
node scripts/b-delivery-completeness.mjs check /absolute/completeness-review.json
```

Use the actual requested ratio and output path. New records start unchecked. The script verifies evidence completeness; truthful full-output watching/listening and the existing style acceptance remain necessary. Existing sample approvals and rights decisions retain their original scope.


## Current-output acceptance and shared audio baseline

Keep this style’s approved drawing, motion, caption treatment and reference soundtrack direction. Use the [current B-mode audio library](b-audio-library.md) and [music license workflow](music-sourcing-and-license.md) when a new project needs sound assets; do not silently replace an approved sample’s soundtrack. Before calling a new film complete, bind this style’s native review and the [caption/SFX/music completeness review](b-delivery-completeness.md) to the actual final encoded output and selected reference hashes. Missing semantic captions, meaningful synchronized effects, suitable music, full-scope normal-speed picture review or final encoded listening leaves the output incomplete. A valid installation, successful render, historical reference approval or limited preview approval does not pass a different film. Keep unresolved rights and user decisions pending; a technical check cannot clear them.
