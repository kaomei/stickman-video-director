import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {buildPlan, main, parseArgs, publish} from '../scripts/publish-to-platforms.mjs';

// No test touches the network: every HTTP call goes through this recorder.
function fakeFetch(...replies) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({url, init});
    const reply = replies.length > 1 ? replies.shift() : replies[0];
    if (reply instanceof Error) throw reply;
    const {status = 200, body} = reply;
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), {status});
  };
  fn.calls = calls;
  return fn;
}
const posts = fetch => fetch.calls.filter(c => c.init.method === 'POST');
const statusChecks = fetch => fetch.calls.filter(c => c.url.includes('/api/uploadposts/status'));

function project() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svd-publish-'));
  fs.writeFileSync(path.join(dir, 'final.mp4'), 'fake video bytes');
  fs.mkdirSync(path.join(dir, 'publishing'));
  fs.writeFileSync(path.join(dir, 'publishing/description.txt'), 'A stickman explains compound interest.\n');
  return dir;
}
const env = {UPLOAD_POST_API_KEY: 'test-key', UPLOAD_POST_USER: 'my-channel'};
async function plan(dir, extra = []) {
  return buildPlan(parseArgs(['--video', path.join(dir, 'final.mp4'), '--platforms', 'youtube,tiktok',
    '--title', 'Why Your Savings Shrink', '--description-file', path.join(dir, 'publishing/description.txt'),
    '--tags', 'finance,stickman', '--ai-generated', ...extra]), env);
}
const noSleep = async () => {};

test('without --confirm it only previews, needs no key and sends nothing', async () => {
  const dir = project(), fetch = fakeFetch({body: {}}), lines = [];
  const code = await main(['--video', path.join(dir, 'final.mp4'), '--platforms', 'youtube', '--title', 'T'],
    {env: {}, fetchImpl: fetch, log: line => lines.push(line)});
  const out = JSON.parse(lines[0]);
  assert.equal(code, 0);
  assert.equal(out.status, 'preview');
  assert.equal(out.sent, false);
  assert.equal(out.fields['platform[]'], 'youtube');
  assert.deepEqual(out.missing, ['UPLOAD_POST_API_KEY', 'UPLOAD_POST_USER']);
  assert.equal(fetch.calls.length, 0);
});

test('confirmed upload sends Apikey auth, idempotency key, platforms, title and AI label', async () => {
  const dir = project(), p = await plan(dir, ['--youtube-privacy', 'private', '--tiktok-privacy', 'SELF_ONLY']);
  const fetch = fakeFetch({body: {success: true, request_id: p.requestId, job_id: 'async-job'}}, {body: {status: 'completed', results: [
    {platform: 'youtube', success: true, post_url: 'https://youtu.be/x'}, {platform: 'tiktok', success: true}]}});
  const result = await publish(p, {apiKey: 'test-key', fetchImpl: fetch, sleep: noSleep});
  assert.equal(result.status, 'completed');
  const [post] = posts(fetch), form = post.init.body;
  assert.equal(post.url, 'https://api.upload-post.com/api/upload');
  assert.equal(post.init.headers.Authorization, 'Apikey test-key');
  assert.equal(post.init.headers['Idempotency-Key'], p.requestId);
  assert.deepEqual(form.getAll('platform[]'), ['youtube', 'tiktok']);
  assert.equal(form.get('user'), 'my-channel');
  assert.equal(form.get('title'), 'Why Your Savings Shrink');
  assert.equal(form.get('description'), 'A stickman explains compound interest.');
  assert.deepEqual(form.getAll('tags[]'), ['finance', 'stickman']);
  assert.equal(form.get('request_id'), p.requestId);
  assert.equal(form.get('async_upload'), 'true');
  assert.equal(form.get('is_ai_generated'), 'true');
  assert.equal(form.get('privacyStatus'), 'private');
  assert.equal(form.get('privacy_level'), 'SELF_ONLY');
  assert.equal(form.get('video').name, 'final.mp4');
  assert.match(statusChecks(fetch)[0].url, new RegExp(`request_id=${p.requestId}$`));
});

test('request_id is stable for the same post and changes with the content', async () => {
  const dir = project();
  assert.equal((await plan(dir)).requestId, (await plan(dir)).requestId);
  assert.notEqual((await plan(dir)).requestId, (await plan(dir, ['--schedule', '2030-01-01T10:00:00'])).requestId);
});

test('without an API key nothing is sent and the message is clear', async () => {
  const dir = project(), fetch = fakeFetch({body: {}}), lines = [];
  const code = await main(['--video', path.join(dir, 'final.mp4'), '--platforms', 'youtube', '--title', 'T', '--confirm'],
    {env: {}, fetchImpl: fetch, log: line => lines.push(line)});
  assert.equal(code, 1);
  assert.equal(JSON.parse(lines[0]).status, 'not_configured');
  assert.equal(fetch.calls.length, 0);
});

for (const status of [400, 401, 403, 422]) {
  test(`HTTP ${status} is a final rejection without status polling`, async () => {
    const fetch = fakeFetch({status, body: {message: 'Bad thing'}});
    const result = await publish(await plan(project()), {apiKey: 'k', fetchImpl: fetch, sleep: noSleep});
    assert.equal(result.status, 'rejected');
    assert.equal(result.message, 'Bad thing');
    assert.equal(fetch.calls.length, 1);
  });
}

test('429 shows the plan-limit message and does not retry', async () => {
  const fetch = fakeFetch({status: 429, body: {message: 'Monthly limit reached', upgrade_url: 'https://example.test/up'}});
  const result = await publish(await plan(project()), {apiKey: 'k', fetchImpl: fetch, sleep: noSleep});
  assert.equal(result.status, 'limit_reached');
  assert.equal(result.upgrade_url, 'https://example.test/up');
  assert.equal(fetch.calls.length, 1);
});

test('a 5xx is resolved by checking the same request_id, never by posting again', async () => {
  const fetch = fakeFetch({status: 502, body: '<html>Bad gateway</html>'}, {body: {status: 'in_progress'}},
    {body: {status: 'completed', results: [{platform: 'youtube', success: true}, {platform: 'tiktok', success: true}]}});
  const result = await publish(await plan(project()), {apiKey: 'k', fetchImpl: fetch, sleep: noSleep});
  assert.equal(result.status, 'completed');
  assert.equal(posts(fetch).length, 1);
  assert.equal(statusChecks(fetch).length, 2);
});

test('a network failure with no trace of the upload ends as unknown and says not to repost', async () => {
  const fetch = fakeFetch(new Error('socket hang up'), {status: 404, body: {status: 'not_found'}});
  const result = await publish(await plan(project()), {apiKey: 'k', fetchImpl: fetch, sleep: noSleep});
  assert.equal(result.status, 'unknown');
  assert.match(result.message, /Do not publish again/);
  assert.equal(posts(fetch).length, 1);
  assert.equal(statusChecks(fetch).length, 3);
});

test('a 2xx without readable JSON is uncertain, not a failure', async () => {
  const fetch = fakeFetch({status: 200, body: 'OK'}, {body: {status: 'completed', results: [{platform: 'youtube', success: true}]}});
  const result = await publish(await plan(project()), {apiKey: 'k', fetchImpl: fetch, sleep: noSleep});
  assert.equal(result.status, 'completed');
  assert.equal(posts(fetch).length, 1);
});

test('a scheduled post returns its job_id without waiting', async () => {
  const fetch = fakeFetch({status: 202, body: {job_id: 'job_1'}});
  const result = await publish(await plan(project(), ['--schedule', '2030-01-01T10:00:00', '--timezone', 'Europe/Madrid']),
    {apiKey: 'k', fetchImpl: fetch, sleep: noSleep});
  assert.equal(result.status, 'scheduled');
  assert.equal(result.job_id, 'job_1');
  assert.equal(fetch.calls.length, 1);
});

test('an immediate async upload that returns a job_id is still followed to completion', async () => {
  const fetch = fakeFetch({body: {success: true, job_id: 'async-job'}}, {body: {status: 'completed', results: [{platform: 'youtube', success: true}]}});
  const result = await publish(await plan(project()), {apiKey: 'k', fetchImpl: fetch, sleep: noSleep});
  assert.equal(result.status, 'completed');
  assert.equal(statusChecks(fetch).length, 1);
});

test('a scheduled post whose reply was lost is confirmed through its request_id', async () => {
  const fetch = fakeFetch({status: 504, body: 'Gateway timeout'}, {body: {status: 'pending', job_id: 'job_2'}});
  const result = await publish(await plan(project(), ['--schedule', '2030-01-01T10:00:00']), {apiKey: 'k', fetchImpl: fetch, sleep: noSleep});
  assert.equal(result.status, 'scheduled');
  assert.equal(result.job_id, 'job_2');
  assert.equal(posts(fetch).length, 1);
});

test('one failed platform is reported as a partial failure', async () => {
  const fetch = fakeFetch({body: {success: true}}, {body: {status: 'completed', results: [
    {platform: 'youtube', success: true}, {platform: 'tiktok', success: false, error_message: 'Not connected'}]}});
  const result = await publish(await plan(project()), {apiKey: 'k', fetchImpl: fetch, sleep: noSleep});
  assert.equal(result.status, 'partially_failed');
  assert.equal(result.results[1].error, 'Not connected');
});

test('records the outcome in an existing checkpoint and refuses to send the same post twice', async () => {
  const dir = project(), checkpoint = path.join(dir, 'checkpoint.json');
  fs.writeFileSync(checkpoint, JSON.stringify({stage: 'delivered', publishing_kit: {status: 'accepted'}}));
  const args = ['--video', path.join(dir, 'final.mp4'), '--platforms', 'youtube', '--title', 'T', '--checkpoint', checkpoint, '--confirm'];
  const fetch = fakeFetch({body: {success: true}}, {body: {status: 'completed', results: [{platform: 'youtube', success: true}]}});
  assert.equal(await main(args, {env, fetchImpl: fetch, sleep: noSleep, log: () => {}}), 0);
  const saved = JSON.parse(fs.readFileSync(checkpoint, 'utf8'));
  assert.equal(saved.publishing_kit.status, 'accepted');
  assert.equal(saved.platform_publishing.status, 'completed');
  const again = fakeFetch({body: {}}), lines = [];
  assert.equal(await main(args, {env, fetchImpl: again, log: line => lines.push(line)}), 1);
  assert.equal(JSON.parse(lines[0]).status, 'already_sent');
  assert.equal(again.calls.length, 0);
  const missing = path.join(dir, 'no-checkpoint.json');
  await main(args.map(a => a === checkpoint ? missing : a), {env, fetchImpl: fakeFetch({body: {success: true}}, {body: {status: 'completed', results: []}}), sleep: noSleep, log: () => {}});
  assert.equal(fs.existsSync(missing), false);
});

test('rejects an oversized YouTube thumbnail and a missing title before sending', async () => {
  const dir = project(), cover = path.join(dir, 'cover.png');
  fs.writeFileSync(cover, Buffer.alloc(2 * 1024 * 1024 + 1));
  const p = await buildPlan(parseArgs(['--video', path.join(dir, 'final.mp4'), '--platforms', 'youtube', '--thumbnail', cover]), env);
  assert.ok(p.errors.some(e => e.includes('--title is required')));
  assert.ok(p.errors.some(e => e.includes('2 MB')));
});
