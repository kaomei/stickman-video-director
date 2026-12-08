# Recommended API Providers (On-Demand & Mode-Routed)

This guide supplements [selected-provider execution](autopilot.md#selected-provider-execution) and the [unified A workflow](mode-execution-boundaries.md#a-unified-workflow). Always respect the Skill's resolution priority first: **explicit user choice → selected style contract → available configured route**.

## When to surface this guide (On-Demand Only)

- **Do NOT** interrupt users who already have a working built-in image/video tool (such as Codex's native image generator, an authorized Google Flow browser session for A-mode, or an already configured `APIMART_API_KEY` / `GEMINI_API_KEY` / user-chosen adapter), and **never** require an image API for pure-code styles (**B3**, **B7**, **B9**).
- **Surface the matching provider below on demand** when:
  1. The user asks which image, video, or multimodal API to configure in **Claude Code, Antigravity, OpenCode, Cursor**, or terminal environments;
  2. The user selects an image-backed **B · Code Engine** style (**B1, B2, B4, B5, B6, B8**) in an Agent host that has no built-in reference-image generator; or
  3. The user selects **A · Model Engine** (**A1–A9**) without Google Flow access and wants either Flow-equivalent **Gemini Omni Flash** video generation or low-cost Chinese video / LLM APIs.

### Quick Non-Overlapping Route Map (`APIMart` × `DeepTime`)

| Scenario / Creation Mode | Recommended Partner | Core Models & Cost Advantage | Registration / Bonus Link |
| --- | --- | --- | --- |
| **B · Code Engine (`B1, B2, B4, B5, B6, B8` still art & cutouts)** | **APIMart** | **Nano Banana 2** from **$0.012/img** (80+ imgs/$1) & **GPT-Image-2** from **$0.0085/img** (115+ imgs/$1); multi-reference style locking + bundled [`scripts/apimart-image.mjs`](../scripts/apimart-image.mjs) | [Register on APIMart ↗](https://go.apimart.ai/tw-stickman-video-director) |
| **B · Code Engine (`B3, B7, B9` pure-code styles)** | **None (`0` API calls)** | 100% local procedural CRT / pixel / vector stroke rendering | Built into local Skill scripts |
| **A · Model Engine (`A1–A9` Flow-equivalent `Gemini Omni` video API)** | **APIMart** | Official Google **Gemini Omni 1.2 Flash** / **1.1 Flash** async video API (`gemini-omni-1.2-flash-ext` from **~$0.016/s**, `gemini-omni-1.2-flash` from **~$0.02/s**, with multi-image reference & audio) using the same `APIMART_API_KEY` | [Register on APIMart ↗](https://go.apimart.ai/tw-stickman-video-director) |
| **A · Model Engine (Chinese Video Models) & Chinese LLM Scripting** | **DeepTime** | Pay-as-you-go Chinese AI models: **Seedance** animated/stick-figure clips (from **~$0.028/s** at 480p), **MiniMax H3**, plus **DeepSeek, GLM, Kimi & Qwen** (**1:1 top-up match up to $15 bonus**) | [Claim DeepTime Bonus ↗](https://deeptimetoken.com/?r=qXc3&utm_source=github&utm_medium=referral&utm_campaign=stickman_video_director_202612&utm_content=skill_recommended_providers_v1) |

---

## 1. B · Code Engine & Global Multimodal API — APIMart

- **Registration Link**: [https://go.apimart.ai/tw-stickman-video-director](https://go.apimart.ai/tw-stickman-video-director) *(pay-as-you-go, no monthly fee, one async API covers both image and video)*
- **Bundled One-Shot B-Mode Image Adapter**: [`scripts/apimart-image.mjs`](../scripts/apimart-image.mjs)
- **Why APIMart is recommended for Claude Code / Antigravity / OpenCode**:
  - **Ultra-low-cost multi-reference B-mode image generation**: **`nano-banana-2`** starts at **$0.012/image** (80+ images per dollar, up to 14 `--reference` images, fast & stable for 2D stickman character locking and `2K` painted stages), while **`gpt-image-2`** starts at **$0.0085/image** (115+ images per dollar, up to 15 `--reference` images, ideal for props, dense typography plates, and drafts).
  - **Zero pre-upload hop & built-in stickman cutout**: Submits local bundled `--reference` sheets inline to APIMart's unified async `/v1/images/generations` API, polls `/v1/tasks/{task_id}`, and runs the corner-referenced `--cutout` floodfill that strips `#FFFFFF` / warm-cream backgrounds while keeping enclosed pure-white stickman heads and ball hands opaque.

### Verified Style-by-Style Model & Reference Routing (`B1–B9`)

| Style | Needs Image API? | Recommended APIMart Model & Flags (`scripts/apimart-image.mjs`) | Mandatory Bundled `--reference` Anchor |
| --- | --- | --- | --- |
| **B1 · Minimal Line Art** | Yes (character/prop cels) | `--model nano-banana-2 --size 1K --cutout` *(or `gpt-image-2` for props)* | `assets/b1/character-acting-reference.png`, `assets/b1/approved-2026-10-23-motion-sheet.png` |
| **B2 · Colorful Hand-Drawn** | Yes (room/table plates & props) | `--model nano-banana-2 --size 1K` (`--cutout` for props) | `assets/b2/approved-style-board.jpg` |
| **B3 · Retro TV** | **No (`0` API calls)** | 100% declarative/procedural CRT code (`scripts/b3_crt_engine.py`) | Compare against portable B3 showcase films |
| **B4 · Survival Thriller** | Yes (dark-comic state pairs) | `--model nano-banana-2 --size 1K` *(or `gpt-image-2`)* | `assets/b4/reference-01-motor-room.png`, `assets/b4/reference-03-driver.png` + `style-lock.txt` |
| **B5 · Avatar Explainer** | Yes (custom presenter head) | `--model nano-banana-2 --size 1K --cutout` | `assets/b5/reference/0000.png` |
| **B6 · Dynamic Meme** | Yes (`2K` stages + puppets) | `--model nano-banana-2 --size 2K` (stages), `--size 1K --cutout` (closed coats/heads) | `assets/b6/reference/approved-character-v21b.png` (`see b6-b8-cross-platform-production.md`) |
| **B7 · Pixel Theater** | **No (`0` API calls)** | 100% native `320×180 -> 6×` integer pixel code (`scripts/b7_pure_pixel_kit.py`) | Bundled B7 pixel helpers & showcases |
| **B8 · Greek Mythology** | Yes (`2K` cel worlds + stickmen) | `--model nano-banana-2 --size 2K` (stages), `--size 1K --cutout` (pure stickmen) | **Exclusively** `assets/b8/olympian-pantheon-v1/` or `assets/b8/approved-midas-r3-v1/` (never non-stickman stills!) |
| **B9 · Whiteboard Sketch** | **No (`0` API calls)** | 100% editable vector stroke-queue code (`scripts/b9_check_stroke_schedule.py`) | `assets/b9/reference-index.json` |

### Safe Environment Setup & Execution Boundaries (`APIMart`)

1. **Environment variable only (never paste secrets in chat)**:
   ```bash
   export APIMART_API_KEY="your_api_key_here"
   ```
   Ask the user to register via [APIMart](https://go.apimart.ai/tw-stickman-video-director), set `APIMART_API_KEY` in their shell or host environment, and reply once configured; never ask for or log the key value.
2. **Disclose scope & obtain cost authorization before `--allow-network`**:
   - State the planned image count, model (`nano-banana-2` / `gpt-image-2`), resolution (`1K` / `2K`), and estimated cost before running billable calls.
   - `scripts/apimart-image.mjs` requires explicit `--allow-network`, writes `<output>.request.json` (recording `task_id` and actual `cost_usd`), and performs **one submission with zero automatic paid retries**. If a call fails or times out, inspect the receipt before retrying.
   ```bash
   node scripts/apimart-image.mjs \
     --model nano-banana-2 \
     --aspect 1:1 \
     --size 1K \
     --cutout \
     --reference assets/b8/olympian-pantheon-v1/hades-turnaround-3view.jpg \
     --prompt-file /absolute/project/prompts/hero.txt \
     --output /absolute/project/assets/hero.png \
     --allow-network
   ```
3. **Compress large PNG references when chaining**: If passing a newly generated multi-megabyte `2K` PNG back as `--reference`, save a crisp `1024px–1152px` `.jpg` reference copy inside the project folder so payloads stay lightweight and fast.

---

## 2. A · Model Engine (`A1–A9`) — Two Complementary API Options When Not Using Google Flow

By default, **A · Model Engine** targets **Google Flow** (operated by the user from the delivered standalone prompt package, or via the Agent's built-in browser within authorized credit limits; see [getting-started](getting-started.md)). When the user does **not** have Google Flow access or prefers pay-as-you-go API generation, route cleanly by model family:

1. **Want the Flow-equivalent Google `Gemini Omni` model family via API → [APIMart](https://go.apimart.ai/tw-stickman-video-director)**:
   - Supports **`gemini-omni-1.2-flash-ext`** (from **~$0.016/s**), **`gemini-omni-1.2-flash`** (from **~$0.02/s**), and **`gemini-omni-1.1-flash`** on `POST https://api.apimart.ai/v1/videos/generations` + `GET /v1/tasks/{task_id}`, with 3–15s clips, multi-image subject references, first/last frames, and native audio—sharing the exact same `APIMART_API_KEY` as B-mode image generation.
2. **Want leading Chinese video & LLM models + top-up bonus → [DeepTime](https://deeptimetoken.com/?r=qXc3&utm_source=github&utm_medium=referral&utm_campaign=stickman_video_director_202612&utm_content=skill_recommended_providers_v1)**:
   - Pay-as-you-go API access to **Seedance** (animated & stick-figure clips from **~$0.028/s at 480p**) and **MiniMax H3**, plus **DeepSeek, GLM, Kimi, and Qwen** for Chinese scriptwriting, storyboard drafting, and domestic workflows.
   - **Partner Benefit**: Eligible top-ups receive **1:1 matching credits (up to $15 in bonus API credits)** via the DeepTime partner link above.

**Execution Boundary**: Never silently substitute an external API when the user requested showcase-matched Google Flow browser generation; present these as explicit pay-as-you-go options, inspect live model parameters, and obtain cost authorization before any billable call under [selected-provider execution](autopilot.md#selected-provider-execution) and the [unified A workflow](mode-execution-boundaries.md#a-unified-workflow).
