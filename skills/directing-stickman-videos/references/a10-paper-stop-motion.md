# A10 · 纸艺定格风

Use the [shared Model Engine workflow](mode-execution-boundaries.md#a-unified-workflow) and [production and review contract](a-production-and-review.md) when A10 is selected. Apply the A10 gates below to the actual candidate before presenting it.

## Style and performance

Build a tabletop diorama from matte colored cardstock with visible cut edges, paper fibers, overlapping flat pieces and soft shadows between layers. Props and effects share the cardstock construction. Use clear hand-posed actions and reactions. Scene, palette and props can vary with the story. With the default no-dialogue, no-text and no-music setup, use action-synced paper Foley and ambience where appropriate.

## Story and shot planning

Start with a familiar task and one paper prop that does something unexpected. Write what the character is trying to do, what changes when they handle the prop, and how they react to that specific result. The character's action should be necessary to the outcome. Put the prop to work in the story, as the towel shake releases the hidden cloud in the approved 9-second short. Use the paper's folds, stiffness or movement to help sell the surprise. Revise pitches that rely on pretty scenery or an effect that would play out the same way without the character.

Open during the action. In a 15-second short the first three or four seconds should already show the task and an unexpected change or a reason to watch the next action. Give a longer version an additional action, complication or reaction that follows from the original story. Keep the approved pace and avoid idle gaps between cause and effect.

Write two or three broad story beats for a 15-second prompt and describe camera changes at visible action cues. Use a view that establishes the task, a closer view that shows how the prop works and a result or reaction view when it adds information. Within a shot, each pose or prop movement advances the action. Across shots, keep the same action phase, hand contact, prop state, screen direction and landmarks. A fixed camera can still cover several distinct actions. Shot count and shot length follow the story and the brief.

## Fixed character and prompt preflight

Copy the [original rain-cloud character sentence](a10-character.txt) verbatim into each A10 prompt. Use that same sentence for new stories and revisions, even when the rest of the prompt is in another language. Leave the character sentence unchanged when editing the setting, story or action. Keep the wording the same in the submitted prompt and omit separate face, body or costume descriptions.

For a revision of the same scene, compare against the approved take's character before writing. Use a clean approved frame as an identity reference when the generation route permits it. For a text-only request, use the same fixed text and compare with the approved take during review. Specify each action using the same flat cardstock figure, with the operating paper hand visibly connected to the puppet's own arm during contact. Resolve wording such as “fingers enter from above” before submission.

Save and check the **final text that will be sent**. Run this command from the Skill directory:

```sh
python3 scripts/a10-prompt-preflight.py /path/to/final-prompt.txt
```

Submit only the checked text. Repeat preflight after any edit, including changes made after pasting in a browser. The script checks that the original character sentence occurs exactly once. Read the rest of the submitted text for added character descriptions and check the story beats before submission. Compare character appearance against an approved take during playback.

## Preserve the approved take in a local revision

1. Before writing the revision prompt, identify the exact approved take or range. Record the target defect and the elements to retain, including character identity, camera angle and motion, subject scale and placement, set landmarks and prop positions, acting and reaction beats, and the timing of cuts and payoffs.
2. Keep usable approved footage on the timeline. Change the affected shot, range or continuation only. If an edit or extension is suitable and authorized, use the actual approved clip or a boundary frame as the tool's input and check the resulting join. For a pure text-to-video request, carry the same composition, blocking and beat order into the standalone prompt. Treat the result as a new take and explicitly compare it with the approved baseline.
3. If the brief calls for a fixed shot, keep the camera and layout fixed through the key action. Recheck the entire cut against the baseline. A revision that fixes the target defect while losing approved composition, performance or rhythm fails.

## Readable cause and effect

Frame the character's hand, contact points, the prop's starting state and the immediate result together in one uninterrupted shot for each story-critical interaction. Choose an angle that keeps the operating hand and the prop's moving part separately readable at playback speed. Describe the action in ordered beats and leave enough screen time for each cause and effect to register.

For **《他把乌云晾了起来》**, keep the same cloud, clothespin and single pot with the original wilted flowers in view. Align the pot under the cloud so the route to the soil is visible. Show this sequence:

1. The puppet visibly squeezes the clothespin handle, positions the cloud, then lets the jaws close on it.
2. The puppet releases the handle and takes its hands away. The same cloud stays clipped to the line.
3. Only then do the paper raindrops fall from that cloud and visibly land inside the original pot.
4. After the drops reach the pot, the same wilted stems rise and their blooms open. Keep every bloom attached to a stem already visible at the start. Give the puppet a readable reaction or hold the payoff briefly.

Fail the sequence if the hand is hidden at contact, a separate or live-action hand operates the clip, the jaws move without visible hand operation, the cloud changes or shifts without cause, drops miss the pot, any original bud stays closed, flowers open early or an extra clump appears. For new stories, test the equivalent setup, physical operation, state change and visible consequence.

## Review before delivery

The producing agent watches the complete candidate at **1× speed**, from the opening action through the closing reaction, with the final sound when present. Check legibility at the intended viewing size. Replay and step through suspect passages to locate defects. The action chain must still be clear at 1× on a complete playback.

| Required gate | Pass condition |
| --- | --- |
| Character identity | Check the first visible frame, a clear full-body pose, the contact action and the ending against the original character sentence and the approved take, then verify continuity throughout. Compare the flat round ivory head, ink-dot eyes, tiny smile, slim dark stick body, limb proportions and attached paper hands. Simple eyebrows pass when consistent. A broad body panel, clothing, a sculpted or folded head, a visible nose, a duplicate figure, a detached hand or a live-action hand fails. |
| Composition | The intended framing, set geography and prop count remain consistent. A revision preserves the approved composition outside the targeted change. |
| Story, performance and pace | At 1×, the viewer can identify the task and the hook in the opening, follow the action that causes the surprise and see the character's reaction. Each cut reveals useful information or follows the action into its next phase. Reject an opening that spends several seconds on one slow setup, a repeated action across a cut or a long hold that adds nothing. An intentional reaction hold may pass. A revision retains the approved beats outside the targeted change. |
| Physical cause and effect | Each critical action and its consequence are visible in the correct order. In the cloud story, verify hand contact, release, rain entering the original pot and those same flowers opening. |
| Complete playback | The exact candidate was watched end to end at 1× before delivery. Record the checked range and timecoded observations. |

Mark each gate `pass`, `fail` or `not_checked`. Reject the candidate if any gate fails. Keep it pending if any gate is unverified. Delivery requires a pass on every gate. Use stills, prompt compliance and render checks for diagnosis. Keep rejected footage internal, record what failed and where, and repair the affected scope within the existing authorization. When playback is unavailable, report the blocker and leave the candidate pending. Follow the shared retry limits and the user's current budget. Saving this contract or recording a failed gate does not authorize another generation.
