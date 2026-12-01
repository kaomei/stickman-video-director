# Optional Publishing to Platforms

An optional step after the [Thumbnail & Publishing Kit](thumbnail-publishing-kit.md), shared by A and B, not a new mode. It sends the approved video and the kit's text to the user's own YouTube, TikTok, Instagram and other accounts through [Upload-Post](https://www.upload-post.com), a third-party publishing API, with `scripts/publish-to-platforms.mjs`. Use the conversation language for guidance.

## When to use it

- Only when the user explicitly asks to publish, upload or schedule a video they have approved. Delivering the kit, approving a cover or choosing a title is not that request. Do not offer this step during production, do not start it after a render, and never publish from a batch or on resume without a new request.
- Without `UPLOAD_POST_API_KEY` everything else works as before. If it is missing, say that publishing needs an Upload-Post account (free and paid plans; disclose this before setup) with the target accounts connected to a profile, then set `UPLOAD_POST_API_KEY` and `UPLOAD_POST_USER` (the profile name) in the user's local `.env` and run the script with `node --env-file=.env`. Never ask for the key in the chat, never print, log or commit it.

## Ask once, then show what will be sent

Ask together, once, only what is not already settled: target platforms; now or a scheduled date/time with time zone; which of the five titles; whether to send the pinned-comment text as a first comment; YouTube/TikTok visibility if the user wants other than their account default. Reuse earlier answers; do not ask again on resume.

Build the post from what the kit already saved, not new copy:

- **Video:** the approved final file, not a preview or a rejected version.
- **Title:** the user's chosen title, unchanged. YouTube allows 100 characters.
- **Description and tags:** the paste-ready description and tags from `publishing/metadata.md`. Write the description to a text file in the project (for example `publishing/description.txt`) for `--description-file`. Include the optional project credit only if the user accepted it.
- **Cover:** the kit's 16:9 thumbnail, sent to YouTube and LinkedIn only. YouTube accepts up to 2 MB; convert a larger PNG to JPEG or leave the cover out. Custom YouTube thumbnails require a verified channel.
- **First comment:** the kit's pinned comment if the user wants it. It is posted, not pinned; the user pins it in the app.
- **AI label:** pass `--ai-generated` when the film used generated images, video or voices (A and B normally do). It sets each platform's own label, such as YouTube's altered or synthetic content declaration and TikTok's AI-generated label. Show it in the summary so the user can turn it off.

Run the script without `--confirm` first. It sends nothing and prints the exact fields and `request_id`. Show the user the platforms, title, schedule, visibility, cover, first comment and AI label from that preview, then wait for an explicit yes. A change means a new preview.

```bash
node --env-file=.env scripts/publish-to-platforms.mjs \
  --video /project/final.mp4 --platforms youtube,tiktok --title "Chosen title" \
  --description-file /project/publishing/description.txt --tags "tag one,tag two" \
  --thumbnail /project/publishing/cover.jpg --ai-generated \
  --checkpoint /project/checkpoint.json
```

After approval, rerun the same command with `--confirm`. Add `--schedule 2026-12-24T18:00:00 --timezone Europe/Madrid` for a scheduled post, `--youtube-privacy private|unlisted|public` or `--tiktok-privacy SELF_ONLY|...` for visibility, and `--first-comment "..."`.

## Results and retries

The script prints one JSON result. Report it as it is:

- `completed`: give each platform's link. `partially_failed` or `failed`: give each platform's error; retry only the failed platforms, after fixing the cause, as a new confirmed post.
- `scheduled`: report the date and `job_id`; check later with `--job JOB_ID`.
- `rejected` (HTTP 400/401/403/422): show the message; nothing was published. `limit_reached` (429): show the message and any `upgrade_url`; do not retry.
- `pending` or `unknown`: the upload may already be live. **Never send it again.** Check with `--status REQUEST_ID` and tell the user to look at their accounts before any new attempt.

The `request_id` is derived from the video, profile, text, platforms and schedule, and is also sent as `Idempotency-Key`, so the service recognizes a repeated command instead of posting twice. The script never resends on its own: a server error, a dropped connection or an unreadable reply is resolved by checking the status of the same `request_id`.

## Checkpoint

With `--checkpoint`, the script records `platform_publishing` (request ID, job ID, platforms, status and per-platform results) in an existing project checkpoint, next to `publishing_kit`. It never creates a checkpoint, and it refuses to send the same post again while that record shows it as sent, scheduled, pending or unknown. Do not create a second state system in a plain conversation.
