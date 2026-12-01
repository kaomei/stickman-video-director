// Adds the two named house styles to the skill and the README (2026-12-02).
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..', '..');
const SK = path.join(ROOT, '.claude/skills/desi-stickman-shorts/SKILL.md'), RD = path.join(ROOT, 'README.md');
let sk = fs.readFileSync(SK, 'utf8'), rd = fs.readFileSync(RD, 'utf8');

const styles = `## ★★ Two house styles (user, 2026-12-02: "keep both, make them different and unique, give them names")
Every Raazdan Short uses ONE of these two styles. Never mix them in one video, and keep their looks apart so the channel has two recognisable series.

| | **Raazdan Paint** (AI-painted layered 2D) | **Raazdan 3D** (three.js toon 3D) |
|---|---|---|
| Engine | \`lib/layered.mjs\` + \`lib/motion.mjs\`, AI images from the Cloudflare worker (\`scripts/gen-image.mjs\`) | \`three3d/c3d/kit.js\` + one scene file per video, \`three3d/render.mjs\` |
| Hero | AI sprite poses from \`ref/h_master.jpg\` (round cream head, green-and-white scarf, magenta key) | Rigged Xbot cast via \`makeHero()\` (cream head, cream kurta, green-and-white scarf) |
| Look | Warm painterly storybook plates, dark-brown ink, soft paper texture, gentle parallax and camera drift | Lit 3D sets with real materials, ACES cinematic grade, bloom, DOF, AO; brightness ~100–130 |
| Text | Big rounded pill tags (\`M.tag\`) and \`title()\` cards, colourful | Small one-word captions (Inter Black, 70 % height) + Anton number cards; labels pinned in 3D |
| Motion | Pose swaps with squash, map routes, counters, sparkles | Real camera moves (crane, push-in, orbit), rigged acting (point, laugh, cheer, crouch), blinks |
| Best for | History and people stories, maps, journeys, legends (Mansa Musa, Ibn Battuta, Al-Jazari, Kohinoor) | Science and "how is that possible" stories with objects, places and cut-aways (Kola hole, Iron Pillar) |
| Script | §0 simple + engaging rules (put the viewer inside the scene, guesses, a choice at the end) | Story formula: odd act → doubter's quoted joke → stubborn reply → time passes → twist → number + everyday comparison → loop line |
| Title tag in UPLOAD.md | \`Raazdan Paint\` | \`Raazdan 3D\` |
| Thumbnail | AI prompt in the painterly look | AI prompt with \`ref_hero.jpg\` + \`ref_site.jpg\` cut from the video, plus a two-part Anton hook (white top, yellow bottom) |

**Choosing:** if the story needs a real object you can turn around, cut open or zoom into, or a place with depth, use Raazdan 3D. If it is a journey, a portrait of a person or a legend told across eras, use Raazdan Paint. Alternate the two on the schedule so the feed has variety.

`;
const anchor = '## ★ DEFAULT METHOD';
if (!sk.includes('## ★★ Two house styles')) { if (!sk.includes(anchor)) throw new Error('anchor'); sk = sk.replace(anchor, styles + anchor); }

const v4 = `
### Raazdan 3D — v4 lessons (user review 2026-12-02, then "it's perfect now")
- **No glasses.** Glasses rings cover the drawn eyes, so give scientists a tie, hat or coat colour instead. The kit's \`lidEyes\` now draws the eyes at eye level with a flat lid line above (the old high eyes vanished).
- **Nothing in front of faces.** Steam, spoons, arms and props must not cross a face. Put steam beside or behind objects, and reach with the arm on the far side, below the chin.
- **Earth cut-away:** build sphere shells with a quarter removed (\`SphereGeometry(r, …, phiStart, 1.5π)\`) and close the cut with painted half-discs, one per layer: ocean/continents texture, crust, mantle, outer core, inner core. Never use clipping planes (they made a broken blob). Shoot it at a 3/4 angle, so both the surface and the layers show.
- **Endings and backgrounds:** no blotchy noise textures on big walls. Use clean concrete, buildings with dark windows, and pines. Rust is \`#9a5a34\`, not near-black.
- **9:16 crowds:** the frame is only about 2 m wide at 5 m. Keep group shots to 4 people within ±1 m, turn them mostly toward the camera (blend ≤0.2 toward the object), and put the hero in front.
- **Grammar:** oblique case: "lohe ka khamba", "lohe ka dhakkan", "is lohe mein" ("loha" only as the subject: "loha hai").
- **Voice check:** after any re-record, compare its length and pause count with the previous take. If transcription is available (Gemini \`gemini-3.8-flash\`, retry on 503 with both keys), confirm every line is present. If not, ask the user to listen once before uploading.
- **The renderer refuses to overwrite** an existing \`narration.wav\`, so move the old take aside first. On a 429, retry with \`GEMINI_API_KEY2\`.
- Final approved examples: \`ozone-project/kola-hole/\` (58 s) and \`ozone-project/iron-pillar/\` (65 s). These are local only; the folders are git-ignored.
`;
if (!sk.includes('v4 lessons')) sk += v4;
fs.writeFileSync(SK, sk);

const readme = `## 🇵🇰 Raazdan fork: two house styles

This fork adds two named production styles for the Raazdan Shorts channel (simple Hindustani, 9:16, 60 fps, off-screen Gemini voice). Both are made fully in code from a script and a voice file. The hero never speaks.

| Style | How it is made | Looks like | Use it for |
|---|---|---|---|
| **Raazdan Paint** | AI-painted background plates and hero pose sprites (Cloudflare FLUX worker), layered and animated in code (\`.claude/skills/desi-stickman-shorts/lib/layered.mjs\`, \`lib/motion.mjs\`) | Warm painterly storybook 2D with parallax, pose swaps, maps, counters and colourful pill tags | Journeys, people and legends |
| **Raazdan 3D** | three.js scenes on a shared kit (\`three3d/c3d/kit.js\`): rigged stick characters, real-material sets, cinematic grade, bloom, depth of field and ambient occlusion, rendered frame by frame in headless Chrome (\`three3d/render.mjs\`) | Toon-shaded 3D with drawn faces, small word captions and bold number cards | Science and "how is that possible" stories with objects to cut open or zoom into |

**Raazdan 3D quick start**
\`\`\`bash
cd three3d && npm install                     # three, postprocessing, n8ao, puppeteer-core
# download the rig once: three.js examples/models/gltf/Xbot.glb -> three3d/c3d/assets/rigs/Xbot.glb
PAGE=c3d/<topic>.html node render.mjs <projectDir> --preview   # stills + brightness and face checks
PAGE=c3d/<topic>.html node render.mjs <projectDir>             # final MP4 with voice and music
\`\`\`
A project folder needs \`script.txt\` (voice header + paragraphs) and \`narration.wav\`. One shot function per paragraph goes in \`c3d/<topic>.js\`.

The full rules (looks, faces, brightness, script formula, thumbnails) are in \`.claude/skills/desi-stickman-shorts/SKILL.md\`.

**Credits:**
- The 3D character rig and post chain come from [claude-3d-animated-shorts](https://github.com/thuann-vn/claude-3d-animated-shorts) (MIT; licence kept in \`three3d/c3d/\`).
- The 3D props are from Kenney and KayKit (CC0).
- Music: Kevin MacLeod (CC BY 4.0).

`;
const ra = '## 🧭 Get started';
if (!rd.includes('## 🇵🇰 Raazdan fork')) { if (!rd.includes(ra)) throw new Error('readme anchor'); rd = rd.replace(ra, readme + ra); }
fs.writeFileSync(RD, rd);
console.log('skill + README updated');
