# Deploying worker v2 (reference images)

1. Open the Cloudflare dashboard, then go to **Workers & Pages** and open your image worker.
2. Click **Edit code**, select everything, and paste the whole of `worker.js`.
3. Click **Deploy**.
4. Optional, for extra security: go to **Settings → Variables and Secrets → Add**, choose type **Secret**, name it `WORKER_KEY`, and give it the same value as `IMAGE_WORKER_KEY` in your `.env`. Without it, anyone who knows the URL can use your quota.
5. Tell Claude "worker deployed" and it will run a test with a reference image.

Nothing changes for old videos: GET requests with `?prompt=` work exactly as before.
