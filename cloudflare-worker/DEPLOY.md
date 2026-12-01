# Deploying worker v3 (reference images, draft scale, schnell, quota signal)

1. Open the Cloudflare dashboard, then go to **Workers & Pages** and open your image worker.
2. Click **Edit code**, select everything, and paste the whole of `worker.js` (`worker_v2.js` is the previous version, kept as a backup).
3. Click **Deploy**.
4. Optional, for extra security: go to **Settings → Variables and Secrets → Add**, choose type **Secret**, name it `WORKER_KEY`, and give it the same value as `IMAGE_WORKER_KEY` in your `.env`. Without it, anyone who knows the URL can use your quota.
5. Tell Claude "worker deployed" and it will run a test with a reference image.

Nothing changes for old videos: GET requests with `?prompt=` work exactly as before.

## A second worker (more daily images)
The free quota (10,000 neurons a day) is per Cloudflare **account**, so deploy the second worker on a **different account**: create a worker there, add the Workers AI binding named `AI`, paste `worker.js`, deploy, and add a `WORKER_KEY` secret.
Then add these to `.env` (never commit it): `IMAGE_WORKER_URL_2` and `IMAGE_WORKER_KEY_2`. `gen-image.mjs` uses worker 1 until it hits its quota, then switches to worker 2 automatically. You can add `_3`, `_4` and `_5` the same way.
