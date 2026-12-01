// Cloudflare Worker v3 — FLUX.2 klein (+ cheap schnell + draft scale) image generator WITH REFERENCE IMAGES, for Raazdan / Rook Survive.
// Deploy: Cloudflare dashboard -> Workers -> your worker -> Edit code -> paste this whole file -> Deploy.
// The worker needs the Workers AI binding named "AI" (already set up for v1).
// Optional: add a secret WORKER_KEY (Settings -> Variables -> Secret). If set, every request must send the
// same value as ?key=... (our .env already sends IMAGE_WORKER_KEY that way).
//
// 1) TEXT ONLY (unchanged from v1) — GET
//    ?prompt=...&ratio=16:9|9:16|1:1|4:5|3:2|2:3|21:9   or  &width=1280&height=720
//    &seed=1234   &model=4b|9b|schnell   (9b = sharper but costs more; schnell = cheapest, text only, square output, use &steps=1..8)
//    &scale=0.5   v3: generate at half size to save quota (cost grows with pixels); the client upscales afterwards.
//    Quota errors now return HTTP 429 with {error:"quota"} so the client can switch to the next worker.
//
// 2) WITH REFERENCES — POST multipart/form-data
//    fields: prompt, ratio | width+height, seed, model
//    files:  ref0, ref1, ref2, ref3   (up to 4 images, PNG/JPEG, each 512x512 or smaller — resize before sending)
//    Use refs for: the same character in a new pose, in-between frames (ref0 = pose A, ref1 = pose B),
//    the same location at another time (day -> night, dry -> flooded), or style matching.
//    In the prompt, refer to them by order: "the character from image 1", "in the style of image 2".

const MODELS = { "4b": "@cf/black-forest-labs/flux-2-klein-4b", "9b": "@cf/black-forest-labs/flux-2-klein-9b", "schnell": "@cf/black-forest-labs/flux-1-schnell" };
const PRESETS = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [1024, 1024], "4:5": [896, 1120], "3:2": [1152, 768], "2:3": [768, 1152], "21:9": [1536, 656] };
const fix = (n) => Math.min(1536, Math.max(256, Math.round(n / 16) * 16));

const fail = (err) => {
  const d = String(err?.message || err);
  const quota = /4006|neurons|daily|quota|rate/i.test(d);
  return Response.json({ error: quota ? "quota" : "generation failed", detail: d }, { status: quota ? 429 : 500 });
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let p = Object.fromEntries(url.searchParams);
    const refs = [];

    if (request.method === "POST") {
      const ct = request.headers.get("content-type") || "";
      if (ct.includes("multipart/form-data")) {
        const fd = await request.formData();
        for (const [k, v] of fd.entries()) {
          if (/^ref[0-3]$/.test(k) && typeof v === "object") refs[Number(k[3])] = v;
          else if (typeof v === "string") p[k] = v;
        }
      } else if (ct.includes("application/json")) {
        p = { ...p, ...(await request.json()) };
      }
    }

    if (env.WORKER_KEY && p.key !== env.WORKER_KEY) return Response.json({ error: "unauthorised" }, { status: 401 });
    if (!p.prompt) return Response.json({ error: "missing prompt" }, { status: 400 });

    let [width, height] = PRESETS[p.ratio] || [Number(p.width) || 720, Number(p.height) || 1280];
    const sc = Math.min(1, Math.max(0.25, Number(p.scale) || 1));
    width = fix(width * sc); height = fix(height * sc);
    const model = MODELS[p.model] || MODELS["4b"];

    if (model === MODELS.schnell) {
      try {
        const r = await env.AI.run(model, { prompt: p.prompt, steps: Math.min(8, Math.max(1, Number(p.steps) || 4)), ...(p.seed ? { seed: Number(p.seed) } : {}) });
        const b = Uint8Array.from(atob(r.image), (c) => c.charCodeAt(0));
        return new Response(b, { headers: { "content-type": "image/jpeg", "x-refs-used": "0", "x-model": model } });
      } catch (err) { return fail(err); }
    }

    const form = new FormData();
    form.append("prompt", p.prompt);
    form.append("width", String(width));
    form.append("height", String(height));
    if (p.seed) form.append("seed", String(p.seed));
    refs.filter(Boolean).slice(0, 4).forEach((file, i) => form.append(`input_image_${i}`, file));

    try {
      const fr = new Request("http://dummy", { method: "POST", body: form });
      const result = await env.AI.run(model, { multipart: { body: fr.body, contentType: fr.headers.get("content-type") } });
      const bytes = Uint8Array.from(atob(result.image), (c) => c.charCodeAt(0));
      return new Response(bytes, { headers: { "content-type": "image/jpeg", "x-refs-used": String(refs.filter(Boolean).length), "x-model": model } });
    } catch (err) {
      return fail(err);
    }
  },
};
