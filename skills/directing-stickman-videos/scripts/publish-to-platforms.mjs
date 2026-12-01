#!/usr/bin/env node
// Optional, user-requested publishing of a finished video through the Upload-Post API.
// See references/publishing-to-platforms.md. Without --confirm nothing is sent (preview only).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const API = 'https://api.upload-post.com';
export const PLATFORMS = ['youtube', 'tiktok', 'instagram', 'facebook', 'linkedin', 'x', 'threads', 'pinterest', 'bluesky'];
const FINAL_REJECTION = new Set([400, 401, 403, 422]);
const THUMBNAIL_PLATFORMS = new Set(['youtube', 'linkedin']);
const YOUTUBE_THUMBNAIL_LIMIT = 2 * 1024 * 1024;
const DO_NOT_REPEAT = 'Do not publish again. Check the result with --status before doing anything else.';

const list = value => String(value || '').split(',').map(s => s.trim()).filter(Boolean);

export function parseArgs(argv) {
  const out = {platforms: [], tags: []};
  const flags = new Set(['--confirm', '--ai-generated']);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) throw new Error(`Unexpected argument: ${arg}`);
    const key = arg.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (flags.has(arg)) { out[key] = true; continue; }
    const value = argv[++i];
    if (value === undefined || value.startsWith('--')) throw new Error(`${arg} needs a value`);
    out[key] = key === 'platforms' || key === 'tags' ? list(value) : value;
  }
  return out;
}

async function sha256File(file) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

// Same video + same text + same targets => same request_id, so a repeated command is recognized
// by the API (Idempotency-Key) instead of creating a second post.
export async function buildPlan(options, env = process.env) {
  const errors = [];
  const platforms = [...new Set(options.platforms.map(p => p.toLowerCase()))];
  if (!options.video) errors.push('--video is required');
  else if (!fs.existsSync(options.video)) errors.push(`Video not found: ${options.video}`);
  if (!platforms.length) errors.push('--platforms is required, e.g. youtube,tiktok');
  for (const p of platforms) if (!PLATFORMS.includes(p)) errors.push(`Unsupported platform: ${p}`);
  if (!options.title) errors.push('--title is required (the title the user chose)');
  if (platforms.includes('youtube') && options.title && options.title.length > 100) errors.push('YouTube titles are limited to 100 characters');
  const description = options.descriptionFile ? fs.readFileSync(options.descriptionFile, 'utf8').trim() : options.description || '';
  let thumbnail = null;
  if (options.thumbnail && platforms.some(p => THUMBNAIL_PLATFORMS.has(p))) {
    if (!fs.existsSync(options.thumbnail)) errors.push(`Thumbnail not found: ${options.thumbnail}`);
    else if (platforms.includes('youtube') && fs.statSync(options.thumbnail).size > YOUTUBE_THUMBNAIL_LIMIT) errors.push('YouTube accepts thumbnails up to 2 MB; export the cover as JPEG or leave it out');
    else thumbnail = options.thumbnail;
  }
  if (options.timezone && !options.schedule) errors.push('--timezone only applies with --schedule');
  if (errors.length) return {errors};
  const user = options.user || env.UPLOAD_POST_USER || '';
  const videoHash = await sha256File(options.video);
  const requestId = 'svd-' + crypto.createHash('sha256').update(JSON.stringify([
    videoHash, user, platforms, options.title, description, options.tags, options.schedule || '', options.timezone || '',
  ])).digest('hex').slice(0, 32);
  const fields = [['user', user], ...platforms.map(p => ['platform[]', p]), ['title', options.title], ['async_upload', 'true'], ['request_id', requestId]];
  if (description) fields.push(['description', description]);
  for (const tag of options.tags) fields.push(['tags[]', tag]);
  if (options.schedule) fields.push(['scheduled_date', options.schedule]);
  if (options.timezone) fields.push(['timezone', options.timezone]);
  if (options.aiGenerated) fields.push(['is_ai_generated', 'true']);
  if (options.firstComment) fields.push(['first_comment', options.firstComment]);
  if (options.youtubePrivacy && platforms.includes('youtube')) fields.push(['privacyStatus', options.youtubePrivacy]);
  if (options.tiktokPrivacy && platforms.includes('tiktok')) fields.push(['privacy_level', options.tiktokPrivacy]);
  return {errors: [], requestId, user, platforms, video: options.video, thumbnail, fields};
}

export function preview(plan, apiKey) {
  const shown = {};
  for (const [key, value] of plan.fields) shown[key] = key in shown ? [].concat(shown[key], value) : value;
  const missing = [!apiKey && 'UPLOAD_POST_API_KEY', !plan.user && 'UPLOAD_POST_USER'].filter(Boolean);
  return {status: 'preview', sent: false, request_id: plan.requestId, video: plan.video, thumbnail: plan.thumbnail, fields: shown, missing,
    note: 'Nothing was sent. Show this to the user and rerun with --confirm only after they approve it.'};
}

async function fileBlob(file) {
  return fs.openAsBlob ? fs.openAsBlob(file) : new Blob([await fs.promises.readFile(file)]);
}

async function readJson(response) {
  try { return await response.json(); } catch { return null; }
}

function summarize(body) {
  return (body?.results || []).map(r => ({platform: r.platform, success: r.success, status: r.status, post_url: r.post_url || r.url, error: r.error_message || r.error || (r.success === false ? r.message : undefined)}));
}

export async function checkStatus({requestId, jobId, apiKey, fetchImpl = fetch, api = API}) {
  const query = jobId ? `job_id=${encodeURIComponent(jobId)}` : `request_id=${encodeURIComponent(requestId)}`;
  try {
    const response = await fetchImpl(`${api}/api/uploadposts/status?${query}`, {headers: {Authorization: `Apikey ${apiKey}`}});
    const body = await readJson(response);
    if (response.status === 404) return {status: 'not_found', body};
    if (!response.ok || !body) return {status: 'unreadable', http_status: response.status, body};
    return {status: body.status, body};
  } catch (error) {
    return {status: 'unreadable', error: error.message};
  }
}

// Sends one upload. Only 400/401/403/422 are a definite rejection; anything uncertain (5xx, network,
// unreadable 2xx) is resolved by checking the status of the same request_id, never by resending.
export async function publish(plan, {apiKey, fetchImpl = fetch, sleep = ms => new Promise(r => setTimeout(r, ms)), pollSeconds = 10, waitSeconds = 900, api = API} = {}) {
  if (!apiKey) return {status: 'not_configured', sent: false, message: 'UPLOAD_POST_API_KEY is not set. Nothing was sent.'};
  if (!plan.user) return {status: 'not_configured', sent: false, message: 'Set UPLOAD_POST_USER (or --user) to the Upload-Post profile name. Nothing was sent.'};
  const form = new FormData();
  for (const [key, value] of plan.fields) form.append(key, value);
  form.append('video', await fileBlob(plan.video), path.basename(plan.video));
  if (plan.thumbnail) form.append('thumbnail', await fileBlob(plan.thumbnail), path.basename(plan.thumbnail));
  const base = {request_id: plan.requestId, platforms: plan.platforms};
  let response, body = null, networkError = null;
  try {
    response = await fetchImpl(`${api}/api/upload`, {method: 'POST', headers: {Authorization: `Apikey ${apiKey}`, 'Idempotency-Key': plan.requestId}, body: form});
    body = await readJson(response);
  } catch (error) { networkError = error.message; }
  if (response && FINAL_REJECTION.has(response.status)) return {...base, status: 'rejected', http_status: response.status, message: body?.message || body?.error || `HTTP ${response.status}`};
  if (response?.status === 429) return {...base, status: 'limit_reached', http_status: 429, message: body?.message || body?.error || 'Plan limit reached', upgrade_url: body?.upgrade_url};
  const accepted = response?.ok && body;
  const scheduledDate = plan.fields.find(([k]) => k === 'scheduled_date')?.[1];
  // Immediate async uploads also return a job_id; only a post sent with scheduled_date is "scheduled".
  if (accepted && scheduledDate && body.job_id) return {...base, status: 'scheduled', job_id: body.job_id, scheduled_date: scheduledDate, message: 'Scheduled. Check later with --job.'};
  // Poll the same request_id. If the response was lost, a few not_found answers are tolerated before giving up as unknown.
  let lastSeen = null, misses = 0;
  for (let waited = 0; waited <= waitSeconds; waited += pollSeconds) {
    if (waited) await sleep(pollSeconds * 1000);
    const state = await checkStatus({requestId: plan.requestId, apiKey, fetchImpl, api});
    if (state.status === 'completed' || state.status === 'failed') {
      // 'completed' means every platform has a result, not that every one succeeded.
      const results = summarize(state.body), failed = results.filter(r => r.success === false && r.status !== 'skipped');
      const status = state.status === 'failed' ? 'failed' : failed.length ? 'partially_failed' : 'completed';
      return {...base, status, results, message: state.body?.message};
    }
    if (state.status === 'not_found' || state.status === 'unreadable') {
      if (!accepted && ++misses >= 3) break;
      continue;
    }
    lastSeen = state.status;
    if (scheduledDate) return {...base, status: 'scheduled', job_id: state.body?.job_id, scheduled_date: scheduledDate, message: 'Scheduled. Check later with --status.'};
    if (state.status === 'pending_approval') return {...base, status: 'pending_approval', message: 'Waiting for approval in Upload-Post.'};
  }
  if (lastSeen) return {...base, status: 'pending', last_status: lastSeen, message: `Still processing. ${DO_NOT_REPEAT}`};
  return {...base, status: 'unknown', http_status: response?.status, error: networkError || undefined, message: `The upload may or may not have been received. ${DO_NOT_REPEAT}`};
}

// Records the outcome in an existing project checkpoint (never creates one).
export function recordCheckpoint(file, result) {
  if (!file || !fs.existsSync(file)) return false;
  const checkpoint = JSON.parse(fs.readFileSync(file, 'utf8'));
  const {request_id, job_id, status, platforms, scheduled_date, results} = result;
  checkpoint.platform_publishing = {request_id, job_id, status, platforms, scheduled_date, results, updated_at: new Date().toISOString()};
  fs.writeFileSync(file, JSON.stringify(checkpoint, null, 2) + '\n');
  return true;
}

const ACTIVE = new Set(['submitted', 'scheduled', 'pending', 'pending_approval', 'unknown', 'completed']);
const USAGE = `Usage:
  node scripts/publish-to-platforms.mjs --video final.mp4 --platforms youtube,tiktok --title "Chosen title"
    [--description-file description.txt] [--tags a,b] [--first-comment "..."] [--thumbnail cover.jpg]
    [--schedule 2026-12-24T18:00:00 --timezone Europe/Madrid] [--ai-generated]
    [--youtube-privacy public|unlisted|private] [--tiktok-privacy SELF_ONLY|...] [--user profile]
    [--checkpoint project/checkpoint.json] [--confirm]
  node scripts/publish-to-platforms.mjs --status REQUEST_ID | --job JOB_ID
Without --confirm it only prints a preview. Needs UPLOAD_POST_API_KEY (and UPLOAD_POST_USER) to send.`;

export async function main(argv, {env = process.env, fetchImpl = fetch, sleep, log = console.log} = {}) {
  const options = parseArgs(argv);
  const apiKey = env.UPLOAD_POST_API_KEY;
  if (options.status || options.job) {
    if (!apiKey) { log(JSON.stringify({status: 'not_configured', message: 'UPLOAD_POST_API_KEY is not set.'})); return 1; }
    const state = await checkStatus({requestId: options.status, jobId: options.job, apiKey, fetchImpl});
    log(JSON.stringify({request_id: options.status, job_id: options.job, status: state.status, results: summarize(state.body), message: state.body?.message}, null, 2));
    return 0;
  }
  const plan = await buildPlan(options, env);
  if (plan.errors.length) { log(JSON.stringify({status: 'invalid', errors: plan.errors, usage: USAGE}, null, 2)); return 1; }
  if (!options.confirm) { log(JSON.stringify(preview(plan, apiKey), null, 2)); return 0; }
  const previous = options.checkpoint && fs.existsSync(options.checkpoint) ? JSON.parse(fs.readFileSync(options.checkpoint, 'utf8')).platform_publishing : null;
  if (previous?.request_id === plan.requestId && ACTIVE.has(previous.status)) {
    log(JSON.stringify({status: 'already_sent', request_id: plan.requestId, previous_status: previous.status, message: 'This exact post was already sent. Use --status to check it.'}, null, 2));
    return 1;
  }
  if (apiKey && plan.user) recordCheckpoint(options.checkpoint, {request_id: plan.requestId, status: 'submitted', platforms: plan.platforms});
  const result = await publish(plan, {apiKey, fetchImpl, ...(sleep ? {sleep} : {})});
  if (result.request_id) recordCheckpoint(options.checkpoint, result);
  log(JSON.stringify(result, null, 2));
  return ['completed', 'scheduled', 'pending_approval'].includes(result.status) ? 0 : result.status === 'unknown' || result.status === 'pending' ? 3 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }, error => { console.error(error.message); process.exitCode = 1; });
}
