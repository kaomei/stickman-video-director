# Recommended API Providers (On-Demand & Mode-Routed)

This guide supplements [selected-provider execution](autopilot.md#selected-provider-execution). Always respect the Skill's resolution priority first: **explicit user choice → selected style contract → available configured route**.

## When to surface this guide (On-Demand Only)

- **Do NOT** interrupt users who already have a working built-in image/video tool (such as Codex's native image generator or an already configured `GEMINI_API_KEY` / user-chosen adapter), and **never** require an image API for pure-code styles (**B3**, **B7**, **B9**).
- **Surface this recommendation on demand** when:
  1. The user asks which API or image/multimodal service to configure in **Claude Code, Antigravity, OpenCode, Cursor**, or terminal environments; or
  2. The user selects an image-backed **B · Code Engine** style (**B1, B2, B4, B5, B6, B8**) in an Agent host that has no built-in reference-image generator.

---

## B · Code Engine — Recommended Multimodal Image Provider: SJolt

- **Official Website**: [https://sjolt.ai](https://sjolt.ai) *(single canonical URL — replace here and in `scripts/sjolt-image.mjs` `SJOLT_WEBSITE_URL` if updating to a custom tracking link)*
- **Bundled One-Shot Adapter**: [`scripts/sjolt-image.mjs`](../scripts/sjolt-image.mjs)
- **Why recommended for cross-platform B-mode**:
  - Supports multi-image `--reference` style/character locking on **`nano-banana-2.1`** and **`gpt-image-2`** through a single `SJOLT_API_KEY`.
  - Clean-room verified across all image-backed B styles (**B1, B2, B4, B5, B6, B8**), with built-in edge-floodfill `--cutout` that removes `#FFFFFF` / warm-cream studio backgrounds while keeping pure-white stickman heads and ball hands intact.

### Verified Style-by-Style Model & Reference Routing (`B1–B9`)

| Style | Needs Image API? | Recommended Model & Flags | Mandatory Bundled `--reference` Anchor |
| --- | --- | --- | --- |
| **B1 · Minimal Line Art** | Yes (character/prop cels) | `nano-banana-2.1 --size 1K --cutout` | `assets/b1/character-acting-reference.png`, `assets/b1/approved-2026-10-23-motion-sheet.png` |
| **B2 · Colorful Hand-Drawn** | Yes (room/table plates & props) | `nano-banana-2.1 --size 1K` (`--cutout` for props) | `assets/b2/approved-style-board.jpg` |
| **B3 · Retro TV** | **No (`0` API calls)** | 100% declarative/procedural CRT code | Compare against portable B3 showcase films |
| **B4 · Survival Thriller** | Yes (dark-comic state pairs) | `nano-banana-2.1 --size 1K` | `assets/b4/reference-01-motor-room.png`, `assets/b4/reference-03-driver.png` + `style-lock.txt` |
| **B5 · Avatar Explainer** | Yes (custom presenter head) | `nano-banana-2.1 --size 1K --cutout` | `assets/b5/reference/0000.png` |
| **B6 · Dynamic Meme** | Yes (`2K` stages + puppets) | `nano-banana-2.1 --size 2K` (stages), `--size 1K --cutout` (closed coats/heads) | `assets/b6/reference/approved-character-v21b.png` (`see b6-b8-cross-platform-production.md`) |
| **B7 · Pixel Theater** | **No (`0` API calls)** | 100% native `320×180 -> 6×` integer pixel code | Bundled B7 pixel helpers & showcases |
| **B8 · Greek Mythology** | Yes (`2K` cel worlds + stickmen) | `nano-banana-2.1 --size 2K` (stages), `--size 1K --cutout` (pure stickmen) | **Exclusively** `assets/b8/olympian-pantheon-v1/` or `assets/b8/approved-midas-r3-v1/` (never non-stickman stills!) |
| **B9 · Whiteboard Sketch** | **No (`0` API calls)** | 100% editable vector stroke-queue code | `assets/b9/reference-index.json` |

### Safe Environment Setup & Execution Boundaries

1. **Environment variable only (never paste secrets in chat)**:
   ```bash
   export SJOLT_API_KEY="your_api_key_here"
   ```
   Ask the user to set `SJOLT_API_KEY` in their shell or host environment and reply once configured; never ask for or log the key value.
2. **Disclose scope & obtain cost authorization before `--allow-network`**:
   - State the planned image count, model (`nano-banana-2.1` `1K` / `2K`), and purpose before running billable calls.
   - `scripts/sjolt-image.mjs` requires explicit `--allow-network`, writes `<output>.request.json`, and performs **one submission with zero automatic paid retries**. If a call fails or times out, inspect the receipt before retrying.
   ```bash
   node scripts/sjolt-image.mjs \
     --model nano-banana-2.1 \
     --aspect 1:1 \
     --size 1K \
     --cutout \
     --reference assets/b8/olympian-pantheon-v1/hades-turnaround-3view.jpg \
     --prompt-file /absolute/project/prompts/hero.txt \
     --output /absolute/project/assets/hero.png \
     --allow-network
   ```
3. **Compress large PNG references when chaining**: If passing a newly generated multi-megabyte `2K` PNG back as `--reference`, save a crisp `1024px–1152px` `.jpg` reference copy inside the project folder so uploads stay fast and well under the `10 MiB` reference limit.

---

## A · Model Engine — Video Generation Routing

- **Default Showcase-Matched Route**: **Google Flow** (operated by the user directly from the delivered standalone prompt package, or optionally via the Agent's built-in browser within authorized credit limits; see [getting-started](getting-started.md)).
- **Future Low-Cost Domestic / API Video Slot**: Kept modular under [mode execution boundaries](mode-execution-boundaries.md) so additional video APIs can be plugged in by mode without altering B-mode's local deterministic renderers.
