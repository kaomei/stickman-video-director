// Cloudflare Worker — FLUX.2 klein 4B image generator for Raazdan / Rook Survive.
// Deploy: Cloudflare dashboard -> Workers -> your worker -> Edit code -> paste this whole file -> Deploy.
//
// Usage:
//   ?prompt=...&ratio=16:9        (Rook Survive landscape)
//   ?prompt=...&ratio=9:16        (Shorts / Reels; also the default)
//   ?prompt=...&width=1280&height=720
//   &seed=1234                    (same seed = more consistent look)

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const q = (k) => url.searchParams.get(k);

    const prompt = q("prompt") || "a cat astronaut, digital art";

    // Size: ?ratio=... preset, or explicit ?width=&height=
    const presets = {
      "16:9": [1280, 720],   // YouTube landscape
      "9:16": [720, 1280],   // Shorts / Reels
      "1:1": [1024, 1024],   // profile picture, posts
      "4:5": [896, 1120],    // Instagram portrait
      "3:2": [1152, 768],
      "2:3": [768, 1152],
      "21:9": [1536, 656],   // ultra-wide / banner strip
    };
    let [width, height] = presets[q("ratio")] || [Number(q("width")) || 720, Number(q("height")) || 1280];

    // Keep sizes safe for the model: 256–1536 px, multiples of 16
    const fix = (n) => Math.min(1536, Math.max(256, Math.round(n / 16) * 16));
    width = fix(width);
    height = fix(height);

    const form = new FormData();
    form.append("prompt", prompt);
    form.append("width", String(width));
    form.append("height", String(height));
    if (q("seed")) form.append("seed", q("seed"));

    try {
      const formRequest = new Request("http://dummy", { method: "POST", body: form });
      const result = await env.AI.run("@cf/black-forest-labs/flux-2-klein-4b", {
        multipart: { body: formRequest.body, contentType: formRequest.headers.get("content-type") },
      });
      const bytes = Uint8Array.from(atob(result.image), (c) => c.charCodeAt(0));
      return new Response(bytes, { headers: { "content-type": "image/jpeg" } });
    } catch (err) {
      return Response.json({ error: "generation failed", detail: String(err?.message || err) }, { status: 500 });
    }
  },
};
