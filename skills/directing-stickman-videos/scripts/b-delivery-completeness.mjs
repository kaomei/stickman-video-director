#!/usr/bin/env node
import {hashFile as hash} from './file-sha256.mjs';
// Evidence completeness, not an automatic judge of meaning, audibility or aesthetics.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const requireThat = (ok, message) => { if (!ok) throw Error(message); };
const text = value => typeof value === 'string' && value.trim().length > 0;
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const components = ['captions', 'sfx', 'music'];
const within = (item, duration) => Number.isFinite(item.start) && Number.isFinite(item.end) && item.start >= 0 && item.end > item.start && item.end <= duration + .01;

function boundFile(item, label) {
  requireThat(item && text(item.file) && path.isAbsolute(item.file), `${label}: absolute file required`);
  requireThat(fs.existsSync(item.file) && fs.statSync(item.file).isFile() && fs.statSync(item.file).size > 0, `${label}: real nonempty file required`);
  requireThat(item.sha256 === hash(item.file), `${label}: missing/stale SHA-256`);
  return item.file;
}
export function fileEvidence(file) { const full = path.resolve(file); return {file: full, sha256: hash(full)}; }
function inspectMedia(file) {
  const run = spawnSync(process.env.FFPROBE || 'ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file], {encoding: 'utf8'});
  requireThat(run.status === 0, 'FFprobe could not inspect the actual candidate');
  const result = JSON.parse(run.stdout), video = result.streams.find(s => s.codec_type === 'video');
  const duration = Number(result.format.duration);
  requireThat(video && result.streams.some(s => s.codec_type === 'audio') && duration > 0, 'Candidate must contain actual video and audio streams');
  return {duration, width: video.width, height: video.height};
}
function inspectAudioSource(file, label) {
  const run = spawnSync(process.env.FFPROBE || 'ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', file], {encoding: 'utf8'});
  requireThat(run.status === 0, `${label}: used source must be inspectable audio, not a placeholder/link file`);
  requireThat(JSON.parse(run.stdout).streams.some(stream => stream.codec_type === 'audio'), `${label}: used source has no audio stream`);
}
function covers(ranges, duration, label) {
  requireThat(Array.isArray(ranges) && ranges.length > 0, `${label}: full-scope original-speed review ranges required`);
  let end = 0;
  for (const range of [...ranges].sort((a, b) => a.start - b.start)) {
    requireThat(within(range, duration) && range.speed === 1 && text(range.observation), `${label}: invalid range, original speed or observation`);
    requireThat(range.start <= end + .01, `${label}: unreviewed interval`);
    end = Math.max(end, range.end);
  }
  requireThat(end >= duration - .01, `${label}: review misses the ending`);
}
// This validates truthful recorded evidence, not the appearance of the film.
// A B10 native report is deliberately independent of its eventual display name.
function checkSceneStorytellingReview(review, report, info) {
  const label = 'style-specific acceptance B10';
  const requirePass = (value, field) => requireThat(value === 'pass', `${label}: ${field} pending/failed`);
  const observed = value => text(value) && !['not_checked', 'pending', 'template'].includes(value.trim().toLowerCase());
  const reviewRanges = (rows, duration, field) => {
    requireThat(Array.isArray(rows) && rows.length > 0 && rows.every(row => observed(row.observation)), `${label}: ${field} actual range observations missing`);
    covers(rows, duration, `${label} ${field}`);
  };
  const observations = (rows, duration, field) => {
    requireThat(Array.isArray(rows) && rows.length > 0 && rows.every(row => observed(row.observation)), `${label}: ${field} actual observations missing`);
    covers(rows.map(row => ({...row, speed: 1})), duration, `${label} ${field}`);
  };
  // Timed evidence may be the encoded movie itself, or a real captured artifact
  // explicitly tied to that movie. A path/claim alone is not a fingerprint.
  const evidence = (rows, owner, field) => {
    requireThat(Array.isArray(rows) && rows.length > 0, `${label}: ${field} actual evidence missing`);
    for (const row of rows) {
      const file = boundFile(row, `${label} ${field}`);
      requireThat(within(row, owner.duration) && observed(row.observation), `${label}: ${field} invalid timed observation`);
      requireThat((file === owner.file && row.sha256 === owner.sha256) || row.output_sha256 === owner.sha256, `${label}: ${field} evidence belongs to another output/reference`);
    }
  };
  const applicability = (record, field) => {
    requireThat(record && ['pass', 'not_applicable'].includes(record.status) && observed(record.observation), `${label}: ${field} applicability/actual observation missing`);
    evidence(record.evidence, report.output, field);
    if (record.status === 'not_applicable') requireThat(observed(record.reason), `${label}: ${field} inapplicability needs an actual-scope reason`);
  };
  // Recorded motion judgments must cover the interval actually being judged.
  // Geometry/constant bone lengths cannot substitute for this normal-speed review.
  const motionEvidence = (rows, interval, field) => {
    evidence(rows, report.output, field);
    requireThat(rows.every(row => row.speed === 1), `${label}: ${field} original-speed evidence required`);
    const clipped = rows.filter(row => row.start < interval.end && row.end > interval.start).map(row => ({
      start: Math.max(row.start, interval.start) - interval.start,
      end: Math.min(row.end, interval.end) - interval.start,
      speed: row.speed, observation: row.observation
    }));
    covers(clipped, interval.end - interval.start, `${label} ${field}`);
  };
  const phoneViewport = (viewport, field) => {
    requireThat(viewport && ['width', 'height'].every(key => Number.isInteger(viewport[key]) && viewport[key] > 0) && Math.min(viewport.width, viewport.height) <= 480 && Math.abs(viewport.width / viewport.height - info.width / info.height) < .025, `${label}: ${field} actual phone-size viewport dimensions/ratio required`);
  };
  // Bounds describe the visible glyph/information content across its animation,
  // measured in this viewing viewport, rather than a font size or container box.
  const visibleBounds = (bounds, viewport, field) => {
    requireThat(bounds && ['x', 'y', 'width', 'height'].every(key => Number.isFinite(bounds[key])) && bounds.x >= 0 && bounds.y >= 0 && bounds.width > 0 && bounds.height > 0 && bounds.x + bounds.width <= viewport.width && bounds.y + bounds.height <= viewport.height, `${label}: ${field} actual visible-content bounds outside viewing viewport/missing`);
  };
  const audioDetails = (file, field) => {
    const run = spawnSync(process.env.FFPROBE || 'ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file], {encoding: 'utf8'});
    requireThat(run.status === 0, `${label}: ${field} must be actual inspectable audio`);
    const data = JSON.parse(run.stdout), stream = data.streams.find(item => item.codec_type === 'audio');
    requireThat(stream && Number(data.format?.duration) > 0 && Number(stream.sample_rate) > 0, `${label}: ${field} actual audio metadata missing`);
    return {duration: Number(data.format.duration), sample_rate: Number(stream.sample_rate)};
  };
  const audioFingerprint = (file, method) => {
    const codec = method === 'encoded_audio_payload_sha256' ? ['-c:a', 'copy'] : ['-c:a', 'pcm_s24le', '-ar', '48000', '-ac', '2'];
    const run = spawnSync(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-i', file, '-map', '0:a:0', '-vn', ...codec, '-f', 'hash', '-hash', 'sha256', '-'], {encoding: 'utf8'});
    const match = run.status === 0 && run.stdout.trim().match(/^SHA256=([a-f0-9]{64})$/i);
    requireThat(match, `${label}: could not fingerprint actual reused audio`);
    return match[1].toLowerCase();
  };
  requireThat(review?.schema === 'b10-native-review/1' && review.template_only === false && review.style === 'B10' && review.status === 'ready_for_user_review', `${label}: native review missing, template or not passed`);
  requireThat(boundFile(review.output, `${label} output`) === report.output.file && review.output.sha256 === report.output.sha256, `${label}: native report belongs to another output`);
  requireThat(review.ratio === report.ratio && review.output.width === info.width && review.output.height === info.height && Number.isFinite(review.output.duration) && Math.abs(review.output.duration - info.duration) < .02, `${label}: native ratio/dimensions/duration mismatch`);
  requireThat(within(review.scope || {}, info.duration) && Math.abs(review.scope.start) < .01 && Math.abs(review.scope.end - info.duration) < .02, `${label}: native review omits current output scope`);
  const referenceFile = boundFile(review.reference, `${label} reference`);
  requireThat(referenceFile === report.reference.file && review.reference.sha256 === report.reference.sha256, `${label}: selected reference fingerprint mismatch`);
  const referenceInfo = inspectMedia(referenceFile), reference = {...review.reference, ...referenceInfo};
  requireThat(observed(review.reference.id) && observed(review.reference.reference_format_status) && ['16:9', '9:16'].includes(review.reference.ratio) && Math.abs(referenceInfo.width / referenceInfo.height - (review.reference.ratio === '16:9' ? 16 / 9 : 9 / 16)) < .025, `${label}: actual reference identity/ratio study missing`);
  const study = review.reference.study;
  requireThat(observed(study?.method), `${label}: reference study not checked`);
  reviewRanges(study.ranges, referenceInfo.duration, 'reference study');
  observations(study.observations, referenceInfo.duration, 'reference study');
  evidence(study.evidence, reference, 'reference study');
  const gateIds = ['story_progress', 'character_contact', 'scene_native_layout', 'caption_language_motion', 'audio_sync_mix', 'encoded_continuous_review'];
  requireThat(Array.isArray(review.checks) && review.checks.length === gateIds.length && gateIds.every(id => review.checks.filter(gate => gate.id === id).length === 1), `${label}: six-gate review missing/duplicate`);
  for (const gate of review.checks) {
    requirePass(gate.verdict, `${gate.id} gate`);
    requireThat(Array.isArray(gate.findings) && gate.findings.length > 0 && gate.findings.every(observed), `${label}: ${gate.id} findings missing`);
    evidence(gate.evidence, report.output, `${gate.id} gate`);
  }
  const layout = review.native_layout, canvas = layout?.logical_canvas;
  requireThat(Array.isArray(canvas) && canvas.length === 2 && canvas.every(value => Number.isFinite(value) && value > 0) && Math.abs(canvas[0] / canvas[1] - info.width / info.height) < .025 && observed(layout.method), `${label}: native layout canvas/method missing or wrong ratio`);
  requireThat(Array.isArray(layout.safe_areas) && layout.safe_areas.length > 0 && layout.safe_areas.every(area => observed(area.id) && ['x', 'y', 'width', 'height'].every(key => Number.isFinite(area[key])) && area.x >= 0 && area.y >= 0 && area.width > 0 && area.height > 0 && area.x + area.width <= canvas[0] && area.y + area.height <= canvas[1]), `${label}: native layout safe-area review missing/invalid`);
  evidence(layout.evidence, report.output, 'native layout');
  applicability(review.contact_review, 'contact review');
  requireThat(Array.isArray(review.contacts), `${label}: actual contact inventory missing`);
  if (review.contact_review.status === 'not_applicable') requireThat(review.contacts.length === 0, `${label}: no-contact exception cannot hide actual declared contacts`);
  else {
    requireThat(review.contacts.length > 0 && new Set(review.contacts.map(contact => contact.id)).size === review.contacts.length, `${label}: unique actual contacts required`);
    for (const contact of review.contacts) {
      requireThat(within(contact, info.duration) && Number.isFinite(contact.contact_time) && contact.contact_time >= contact.start && contact.contact_time <= contact.end && ['id', 'actor_object', 'before', 'contact', 'after'].every(key => observed(contact[key])), `${label}: contact needs actual timing, ownership and before/contact/after states`);
      requirePass(contact.verdict, `contact ${contact.id}`);
      evidence(contact.evidence, report.output, `contact ${contact.id}`);
      requireThat(contact.evidence.some(item => item.start <= contact.contact_time && item.end >= contact.contact_time), `${label}: contact evidence misses actual contact time`);
    }
  }
  const camera = review.camera_review;
  requireThat(camera?.status === 'pass' && observed(camera.observation), `${label}: camera review actual observation missing/failed`);
  motionEvidence(camera.evidence, review.scope, 'camera review');
  requireThat(Array.isArray(camera.shots) && camera.shots.length > 0 && new Set(camera.shots.map(shot => shot?.id)).size === camera.shots.length, `${label}: camera review unique actual shot inventory required`);
  for (const shot of camera.shots) {
    requireThat(within(shot || {}, info.duration) && ['id', 'framing', 'motivation', 'readable_detail', 'contact_continuity'].every(key => observed(shot[key])), `${label}: camera shot actual timing/framing/motivation/detail/contact observations required`);
    requirePass(shot.verdict, `camera shot ${shot.id}`);
    const contacts = review.contacts.filter(contact => contact.start < shot.end && contact.end > shot.start);
    requireThat(Array.isArray(shot.contact_ids) && new Set(shot.contact_ids).size === shot.contact_ids.length && shot.contact_ids.length === contacts.length && contacts.every(contact => shot.contact_ids.includes(contact.id)), `${label}: camera shot ${shot.id} must account for every intersecting actual contact`);
    motionEvidence(shot.evidence, shot, `camera shot ${shot.id}`);
  }
  const shots = [...camera.shots].sort((a, b) => a.start - b.start);
  requireThat(shots.every((shot, index) => index === 0 || shot.start >= shots[index - 1].end - .01), `${label}: camera shot inventory has overlapping intervals`);
  covers(shots.map(shot => ({...shot, speed: 1, observation: shot.motivation})), info.duration, `${label} camera shot inventory`);
  const plans = Object.fromEntries(components.map(name => [name, report.components[name].verdict === 'user_waived' ? [] : read(report.components[name].plan.file).items]));
  const captionEvents = review.captions?.events;
  const matchesPlan = (rows, planned, field) => {
    requireThat(Array.isArray(rows) && rows.length === planned.length && rows.every(row => within(row, info.duration) && observed(row.id)) && new Set(rows.map(row => row.id)).size === planned.length && planned.every(item => rows.some(row => row.id === item.id && Math.abs(row.start - item.start) < .01 && Math.abs(row.end - item.end) < .01)), `${label}: ${field} must match every actual planned item exactly once`);
  };
  matchesPlan(captionEvents, plans.captions, 'caption events');
  if (plans.captions.length) {
    requireThat(Number.isInteger(review.captions.maximum_lines) && review.captions.maximum_lines >= 1 && review.captions.maximum_lines <= 2, `${label}: captions must declare a maximum of one or two actual lines`);
    const fonts = review.captions.font_sources;
    requireThat(Array.isArray(fonts) && fonts.length > 0 && fonts.every(font => observed(font.id) && observed(font.source)) && new Set(fonts.map(font => font.id)).size === fonts.length, `${label}: actual unique font sources required`);
    for (const font of fonts) {
      const fontFile = boundFile(font, `${label} caption font ${font.id}`), signature = fs.readFileSync(fontFile).subarray(0, 4).toString('latin1');
      requireThat(['\x00\x01\x00\x00', 'OTTO', 'ttcf', 'true', 'typ1', 'wOFF', 'wOF2'].includes(signature), `${label}: caption font must be an actual font file`);
      boundFile(font.license_evidence, `${label} caption font ${font.id} license`);
    }
    requirePass(review.captions.semantic_break_review, 'caption semantic breaks');
    requirePass(review.captions.glyph_review, 'caption glyph review');
    evidence(review.captions.motion_evidence, report.output, 'caption motion');
    const readability = review.captions.readability_review;
    requireThat(readability?.status === 'pass' && observed(readability.observation), `${label}: caption phone-size readability review missing/failed`);
    phoneViewport(readability.viewport, 'caption readability');
    motionEvidence(readability.evidence, review.scope, 'caption readability review');
    for (const event of captionEvents) {
      requireThat(event.text === plans.captions.find(item => item.id === event.id).text && observed(event.language), `${label}: actual caption text/language mismatch`);
      requireThat(Number.isInteger(event.rendered_line_count) && event.rendered_line_count >= 1 && event.rendered_line_count <= review.captions.maximum_lines && event.text.split(/\r?\n/).length <= event.rendered_line_count, `${label}: caption ${event.id} exceeds the actual line limit`);
      requireThat(Array.isArray(event.font_ids) && event.font_ids.length > 0 && new Set(event.font_ids).size === event.font_ids.length && event.font_ids.every(id => fonts.some(font => font.id === id)), `${label}: caption ${event.id} must identify its actual font sources`);
      requirePass(event.motion?.verdict, `caption ${event.id} motion`);
      requireThat(observed(event.motion.observation), `${label}: caption ${event.id} motion observation missing`);
      evidence(event.motion.evidence, report.output, `caption ${event.id} motion`);
      requireThat(['entry', 'settle'].every(field => within(event.motion[field] || {}, info.duration) && event.motion[field].start >= event.start && event.motion[field].end <= event.end) && event.motion.entry.end <= event.motion.settle.start, `${label}: caption ${event.id} finite entry then readable settled interval required`);
      motionEvidence(event.motion.evidence, event, `caption ${event.id} motion`);
      requirePass(event.readability?.verdict, `caption ${event.id} readability`);
      requireThat(observed(event.readability.observation) && observed(event.readability.hierarchy), `${label}: caption ${event.id} actual phone-size legibility/hierarchy observations required`);
      visibleBounds(event.readability.bounds, readability.viewport, `caption ${event.id} readability`);
      motionEvidence(event.readability.evidence, event, `caption ${event.id} readability`);
    }
  }
  const timePassage = review.time_passage_review;
  applicability(timePassage, 'time-passage review');
  motionEvidence(timePassage.evidence, review.scope, 'time-passage review');
  requireThat(Array.isArray(timePassage.segments), `${label}: actual narrative time-passage inventory missing`);
  if (timePassage.status === 'not_applicable') requireThat(timePassage.segments.length === 0, `${label}: no-time-passage exception cannot hide declared segments`);
  else {
    requireThat(timePassage.segments.length > 0 && new Set(timePassage.segments.map(segment => segment?.id)).size === timePassage.segments.length, `${label}: time-passage unique actual segments required`);
    for (const segment of timePassage.segments) {
      requireThat(within(segment || {}, info.duration) && ['id', 'legibility', 'environment_correlation', 'consequence_correlation', 'overlap_review'].every(key => observed(segment[key])), `${label}: time-passage timing/legibility/environment/consequence/overlap observations required`);
      requirePass(segment.verdict, `time-passage segment ${segment.id}`);
      phoneViewport(segment.viewport, `time-passage ${segment.id}`);
      requireThat(Array.isArray(segment.states) && segment.states.length >= 2 && segment.states.every((state, index) => state && Number.isFinite(state.at) && state.at >= segment.start && state.at <= segment.end && observed(state.text) && observed(state.unit) && (index === 0 || state.at > segment.states[index - 1].at)), `${label}: time-passage ordered actual states and meaningful localized units required`);
      for (const state of segment.states) visibleBounds(state.bounds, segment.viewport, `time-passage ${segment.id} state`);
      const transition = segment.transition;
      requireThat(within(transition || {}, info.duration) && transition.start >= segment.start && transition.end <= segment.end && transition.start >= segment.states[0].at && transition.end <= segment.states.at(-1).at && observed(transition.observation), `${label}: time-passage finite transition between readable states required`);
      motionEvidence(segment.evidence, segment, `time-passage segment ${segment.id}`);
    }
  }
  requireThat(typeof review.audio?.voice_over === 'boolean', `${label}: voice-over choice must be explicit; no voice-over never waives other components`);
  if (review.audio.voice_over) {
    requireThat(observed(review.audio.voice_override_user_instruction), `${label}: adding voice-over requires the user's explicit instruction`);
    boundFile(review.audio.voice_override_evidence, `${label} voice-over user instruction`);
  }
  const audioCues = review.audio.cues, plannedAudio = ['sfx', 'music'].flatMap(component => plans[component].map(item => ({...item, component})));
  // IDs are scoped by component in the common contract; do not conflate a
  // music cue and an effect that happen to share an ID.
  requireThat(Array.isArray(audioCues) && audioCues.length === plannedAudio.length && audioCues.every(cue => within(cue, info.duration)) && plannedAudio.every(item => audioCues.filter(cue => cue.component === item.component && cue.id === item.id && Math.abs(cue.start - item.start) < .01 && Math.abs(cue.end - item.end) < .01).length === 1), `${label}: audio cues must match actual SFX/music plans`);
  for (const cue of audioCues) {
    requirePass(cue.verdict, `${cue.component}/${cue.id} audio cue`);
    requireThat(observed(cue.observation), `${label}: audio cue actual observation missing`);
    evidence(cue.evidence, report.output, `${cue.component}/${cue.id} audio cue`);
  }
  const audio = review.audio;
  applicability(audio.ambience_review, 'ambience review');
  if (audio.ambience_review.status === 'pass') requireThat(Array.isArray(audio.ambience_review.cue_ids) && audio.ambience_review.cue_ids.length > 0 && new Set(audio.ambience_review.cue_ids).size === audio.ambience_review.cue_ids.length && audio.ambience_review.cue_ids.every(id => plans.sfx.some(item => item.id === id)), `${label}: used ambience must identify its actual SFX-plan cues and rights records`);
  applicability(audio.preservation_review, 'audio preservation review');
  requireThat(Array.isArray(audio.preserved_audio_fingerprints), `${label}: reused-audio fingerprint inventory missing`);
  if (audio.preservation_review.status === 'not_applicable') requireThat(audio.preserved_audio_fingerprints.length === 0, `${label}: new audio cannot hide declared reused audio`);
  else {
    requireThat(audio.preserved_audio_fingerprints.length > 0, `${label}: reused audio needs actual source/output fingerprints`);
    for (const item of audio.preserved_audio_fingerprints) {
      const source = boundFile(item.source, `${label} preserved audio source`);
      requireThat(['encoded_audio_payload_sha256', 'decoded_pcm_s24le_48k_stereo_sha256'].includes(item.method) && item.output_sha256 === report.output.sha256 && observed(item.observation), `${label}: audio preservation method/output binding missing`);
      requirePass(item.verdict, 'audio preservation fingerprint');
      const sourceHash = audioFingerprint(source, item.method), outputHash = audioFingerprint(report.output.file, item.method);
      requireThat(item.source_audio_sha256 === sourceHash && item.output_audio_sha256 === outputHash && sourceHash === outputHash, `${label}: actual reused audio differs or its fingerprint is stale`);
    }
  }
  applicability(audio.stems_review, 'aligned stems review');
  requireThat(Array.isArray(audio.aligned_stems), `${label}: aligned stem inventory missing`);
  if (audio.stems_review.status === 'not_applicable') {
    requireThat(audio.stems_review.mode === 'preserved_original_mix' && audio.preservation_review.status === 'pass' && audio.aligned_stems.length === 0, `${label}: only a fingerprint-verified unchanged original mix may lack editable aligned stems`);
  } else {
    const roles = [...['sfx', 'music'].filter(component => plans[component].length), ...(audio.ambience_review.status === 'pass' ? ['ambience'] : []), ...(audio.voice_over ? ['voice'] : [])];
    requireThat(audio.aligned_stems.length > 0 && roles.every(role => audio.aligned_stems.some(stem => stem.role === role)), `${label}: all actually used sound roles need aligned stems`);
    let sampleRate;
    for (const stem of audio.aligned_stems) {
      const file = boundFile(stem, `${label} aligned ${stem.role} stem`), details = audioDetails(file, 'aligned stem');
      requireThat(['sfx', 'music', 'ambience', 'voice'].includes(stem.role) && stem.start === 0 && Number.isFinite(stem.end) && Math.abs(stem.end - info.duration) < .02 && Math.abs(details.duration - info.duration) < .05 && details.sample_rate === stem.sample_rate && (sampleRate === undefined || details.sample_rate === sampleRate), `${label}: stems must share actual start, full duration and sample rate`);
      sampleRate = details.sample_rate;
    }
  }
  requireThat(Array.isArray(audio.measurements) && audio.measurements.length > 0, `${label}: final encoded audio measurements missing`);
  for (const measurement of audio.measurements) {
    boundFile(measurement, `${label} encoded audio measurement`);
    requireThat(measurement.output_sha256 === report.output.sha256 && measurement.source === 'final_encoded_output' && observed(measurement.method) && observed(measurement.observation) && Number.isFinite(measurement.values?.integrated_lufs) && Number.isFinite(measurement.values?.true_peak_dbtp), `${label}: measurements must describe this encoded output's actual loudness/true peak`);
  }
  const beats = review.semantic_beats;
  requireThat(Array.isArray(beats) && beats.length > 0 && beats.every(beat => observed(beat.id)) && new Set(beats.map(beat => beat.id)).size === beats.length, `${label}: nonempty unique semantic beats required`);
  covers(beats.map(beat => ({...beat, speed: 1, observation: beat.action})), info.duration, `${label} semantic beats`);
  let previousEnd = 0;
  for (const beat of [...beats].sort((a, b) => a.start - b.start)) {
    requireThat(beat.start >= previousEnd - .01, `${label}: semantic beats overlap/duplicate scope`);
    previousEnd = beat.end;
    requirePass(beat.verdict, `beat ${beat.id}`);
    requireThat(['trigger', 'action', 'consequence'].every(key => observed(beat[key])), `${label}: beat ${beat.id} concrete trigger/action/consequence required`);
    evidence(beat.picture_progress_evidence, report.output, `beat ${beat.id} picture progress`);
    requireThat(beat.picture_progress_evidence.some(item => item.start < beat.end && item.end > beat.start), `${label}: beat ${beat.id} evidence misses its action`);
    const intersects = item => item.start < beat.end && item.end > beat.start;
    requireThat(Array.isArray(beat.caption_ids) && new Set(beat.caption_ids).size === beat.caption_ids.length && beat.caption_ids.every(id => plans.captions.some(item => item.id === id && intersects(item))) && plans.captions.filter(intersects).every(item => beat.caption_ids.includes(item.id)), `${label}: beat ${beat.id} caption links missing/stale`);
    requireThat(Array.isArray(beat.audio_cue_ids) && new Set(beat.audio_cue_ids).size === beat.audio_cue_ids.length && beat.audio_cue_ids.every(id => plannedAudio.some(item => item.id === id && intersects(item))) && plannedAudio.filter(intersects).every(item => beat.audio_cue_ids.includes(item.id)), `${label}: beat ${beat.id} audio links missing/stale`);
  }
  const performance = review.performance_review;
  requireThat(performance?.status === 'pass' && observed(performance.observation), `${label}: performance review actual observation missing/failed`);
  motionEvidence(performance.evidence, review.scope, 'performance review');
  requireThat(Array.isArray(performance.events) && performance.events.length > 0 && new Set(performance.events.map(event => event?.id)).size === performance.events.length, `${label}: performance review unique actual events required`);
  for (const event of performance.events) {
    requireThat(within(event || {}, info.duration) && ['id', 'preparation', 'action', 'consequence', 'recovery'].every(key => observed(event[key])), `${label}: performance event needs actual timing and preparation/action/consequence/recovery observations`);
    requirePass(event.verdict, `performance event ${event.id}`);
    motionEvidence(event.evidence, event, `performance event ${event.id}`);
  }
  for (const beat of beats) requireThat(performance.events.some(event => event.start < beat.end && event.end > beat.start), `${label}: beat ${beat.id} missing actual performance event review`);
  // A justified no-walking film can pass without invented gait segments. When
  // locomotion is present, every declared segment needs the complete review.
  const locomotion = review.locomotion_review;
  applicability(locomotion, 'locomotion review');
  motionEvidence(locomotion.evidence, review.scope, 'locomotion review');
  requireThat(Array.isArray(locomotion.segments), `${label}: actual locomotion segment inventory missing`);
  if (locomotion.status === 'not_applicable') requireThat(locomotion.segments.length === 0, `${label}: no-locomotion exception cannot hide declared walking segments`);
  else {
    requireThat(locomotion.segments.length > 0 && new Set(locomotion.segments.map(segment => segment?.id)).size === locomotion.segments.length, `${label}: locomotion review unique actual segments required`);
    for (const segment of locomotion.segments) {
      requireThat(within(segment || {}, info.duration) && ['id', 'support_transfer', 'foot_roll', 'root_continuity', 'limb_naturalness', 'start_stop'].every(key => observed(segment[key])), `${label}: locomotion segment needs actual timing and support_transfer/foot_roll/root_continuity/limb_naturalness/start_stop observations`);
      requirePass(segment.verdict, `locomotion segment ${segment.id}`);
      motionEvidence(segment.evidence, segment, `locomotion segment ${segment.id}`);
    }
  }
  for (const field of ['playback', 'listening']) {
    const channel = review[field];
    requireThat(channel?.status === 'pass' && channel.output_sha256 === report.output.sha256 && channel.normal_speed === true && observed(channel.method) && observed(channel.reviewer), `${label}: ${field} actual original-speed review missing/failed`);
    requireThat(field !== 'listening' || channel.source === 'final_encoded_output', `${label}: listening must inspect final encoded output`);
    reviewRanges(channel.ranges, info.duration, field);
    observations(channel.observations, info.duration, field);
    evidence(channel.evidence, report.output, field);
  }
  requireThat(Array.isArray(review.issues) && review.issues.every(issue => ['resolved', 'closed', 'fixed'].includes(issue.status) && observed(issue.resolution)), `${label}: open/unresolved issues`);
  requireThat(Array.isArray(review.blocking_items) && review.blocking_items.length === 0, `${label}: blocking items missing or unresolved`);
}
// A scope label on the completeness report cannot turn an opaque/old file into
// a style pass. Read the original native review, its gate receipt and media
// ledger instead; the index only locates those different native formats.
function checkStyleAcceptance(report, info) {
  const index = read(boundFile(report.style_specific_acceptance.evidence, 'style-specific acceptance evidence'));
  const label = 'style-specific acceptance';
  requireThat(index.schema === 'b-style-acceptance-index/1' && index.verdict === 'pass', `${label}: checked native-report index required`);
  requireThat(index.style === report.style && index.ratio === report.ratio && index.output_sha256 === report.output.sha256, `${label}: inner index scope is stale`);
  const required = {B1: ['reference'], B2: ['reference'], B3: ['reference'], B4: ['picture', 'typography'], B5: ['visual'], B6: ['motion'], B7: ['pixel'], B8: ['greek'], B9: ['live-sketch'], B10: ['scene-storytelling']}[report.style];
  requireThat(Array.isArray(index.reports) && index.reports.length === required.length && new Set(index.reports.map(row => row.kind)).size === required.length && required.every(kind => index.reports.some(row => row.kind === kind)), `${label}: missing/duplicate native style gates`);
  const scope = range => requireThat(range && Math.abs(range.start) < .02 && Math.abs(range.end - info.duration) < .15, `${label}: native review omits current output scope`);
  const dimensions = meta => requireThat(meta && meta.width === info.width && meta.height === info.height, `${label}: native ratio/dimensions mismatch`);
  const current = digest => requireThat(digest === report.output.sha256, `${label}: native report belongs to another output`);
  const noIssues = (value, field) => requireThat(Array.isArray(value) && value.length === 0, `${label}: ${field} missing or unresolved`);
  const checks = value => {
    requireThat(value && typeof value === 'object' && Object.keys(value).length > 0, `${label}: native checks missing`);
    let checked = 0;
    const visit = node => {
      if (!node || typeof node !== 'object') return;
      if (Object.hasOwn(node, 'status')) { checked++; requireThat(['pass', 'accepted', 'not_applicable'].includes(node.status), `${label}: native check pending/failed`); }
      if (Object.hasOwn(node, 'verdict')) { checked++; requireThat(node.verdict === 'pass', `${label}: native verdict pending/failed`); }
      for (const child of Object.values(node)) if (child && typeof child === 'object') visit(child);
    };
    visit(value);
    requireThat(checked > 0, `${label}: native check verdicts missing`);
  };
  for (const entry of index.reports) {
    const load = key => read(boundFile(entry[key], `${label} ${entry.kind}/${key}`));
    const nativeReview = load('review');
    if (entry.kind === 'scene-storytelling') {
      checkSceneStorytellingReview(nativeReview, report, info);
      continue;
    }
    if (entry.kind === 'live-sketch') {
      requireThat(nativeReview.template_only === false && /^B9(?:\s|·|:|$)/.test(nativeReview.style || '') && nativeReview.status === 'ready_for_user_review', `${label}: B9 review is missing, a template or not passed`);
      requireThat(path.resolve(nativeReview.output_video || '') === report.output.file, `${label}: B9 output path mismatch`);
      current(nativeReview.output_sha256); dimensions({width: nativeReview.format?.output_size_pixels?.[0], height: nativeReview.format?.output_size_pixels?.[1]});
      requireThat(nativeReview.format?.aspect_ratio === report.ratio, `${label}: B9 native ratio mismatch`);
      scope({start: nativeReview.scope_seconds?.[0], end: nativeReview.scope_seconds?.[1]});
      const ids = ['drawing_process', 'narration_and_picture', 'composition_and_richness', 'character_and_pen_shape', 'contact_and_live_editing', 'technical_and_preservation'];
      requireThat(Array.isArray(nativeReview.checks) && nativeReview.checks.length === ids.length && ids.every(id => nativeReview.checks.filter(row => row.id === id && row.verdict === 'pass').length === 1), `${label}: B9 six-gate review missing/failed`);
      for (const key of ['format_layout_review', 'single_pen_review', 'editor_drag_review']) requireThat(nativeReview[key]?.verdict === 'pass', `${label}: B9 ${key} pending/failed`);
      requireThat(nativeReview.continuous_review?.normal_speed_playback_observed === true, `${label}: B9 normal-speed review missing`);
      covers((nativeReview.continuous_review.covered_intervals_seconds || []).map(range => ({start: range[0], end: range[1], speed: 1, observation: nativeReview.continuous_review.method})), info.duration, `${label} B9 playback`);
      noIssues(nativeReview.unresolved_limitations, 'B9 limitations');
      requireThat(Array.isArray(nativeReview.issues) && nativeReview.issues.every(issue => ['resolved', 'closed', 'fixed'].includes(issue.status)), `${label}: B9 open issues`);
      if (nativeReview.cross_format_review?.applicable === true) requireThat(nativeReview.cross_format_review.verdict === 'pass', `${label}: B9 cross-format review pending/failed`);
      continue;
    }
    let acceptance = load('acceptance');
    if (entry.acceptance_key !== undefined) {
      const key = {reference: 'reference_acceptance', picture: 'picture_acceptance', typography: 'typography_acceptance'}[entry.kind];
      requireThat(entry.acceptance_key === key && acceptance[key], `${label}: unsupported embedded preview receipt`);
      acceptance = acceptance[key];
    }
    if (entry.kind === 'motion') {
      const render = load('render_report');
      requireThat(acceptance.status === 'reviewer_passed_not_automatic_aesthetic_judgment' && acceptance.sha256 === entry.review.sha256, `${label}: B6 native check-review receipt missing/stale/failed`);
      requireThat(nativeReview.schema_version === 3 && nativeReview.ratio === report.ratio && nativeReview.report_sha256 === entry.render_report.sha256 && text(nativeReview.fingerprint) && nativeReview.fingerprint === render.fingerprint && render.ratio === report.ratio && render.technical_fixture === false && render.purpose === 'production' && render.technical_status === 'pass' && ['preview', 'render'].includes(render.kind), `${label}: B6 native render/review scope mismatch`);
      current(nativeReview.preview?.sha256); current(render.video_sha256);
      requireThat(nativeReview.review?.status === 'pass' && nativeReview.full_playback?.preview_sha256 === report.output.sha256 && nativeReview.full_playback.speed === 1, `${label}: B6 actual playback/review pending/failed`);
      requireThat(Math.abs(nativeReview.preview.end - nativeReview.preview.start - info.duration) < .15 && nativeReview.full_playback.start === nativeReview.preview.start && nativeReview.full_playback.end === nativeReview.preview.end, `${label}: B6 native scope mismatch`);
      requireThat(render.time_range?.start === nativeReview.preview.start && render.time_range?.end === nativeReview.preview.end, `${label}: B6 native render range mismatch`);
      checks(nativeReview.checks); checks(nativeReview.shots); checks(nativeReview.regressions?.length ? nativeReview.regressions : {status: 'pass'});
      noIssues(nativeReview.remaining_gaps, 'B6 remaining gaps');
      requireThat(!nativeReview.supplemental_audit?.known_confirmed_defect, `${label}: B6 confirmed defect`);
      continue;
    }
    if (entry.kind === 'greek') {
      requireThat(acceptance.ok === true && Array.isArray(acceptance.errors) && acceptance.errors.length === 0 && acceptance.review_manifest === entry.review.file, `${label}: B8 native review receipt missing/failed`);
      requireThat(['b8_encoded_sample', 'b8_encoded_film'].includes(nativeReview.kind), `${label}: B8 actual encoded report required`);
      dimensions(nativeReview.quality_review); requireThat(nativeReview.quality_review?.stage === (nativeReview.kind === 'b8_encoded_film' ? 'film' : 'sample'), `${label}: B8 native review stage mismatch`);
      requireThat(Array.isArray(nativeReview.artifacts) && nativeReview.artifacts.some(item => item.sha256 === report.output.sha256 && /\.(mp4|mov)$/i.test(item.path)), `${label}: B8 report has no current encoded output`);
      requireThat(Math.abs(nativeReview.range?.[1] - nativeReview.range?.[0] - info.duration) < .15, `${label}: B8 native scope mismatch`);
      const rows = nativeReview.quality_review.items, shots = Object.keys(nativeReview.shot_digests || {});
      // Match b8_visual_review.template for encoded samples and full films.
      const film=nativeReview.kind==='b8_encoded_film';
      requireThat(film || report.delivery_classification!=='final_delivery', label+': B8 final delivery needs the encoded film review');
      const once=(check,shot)=>rows.filter(r=>r.check===check && r.shot_id===shot).length===1;
      requireThat(nativeReview.quality_review.version===2 && shots.length>0 && Array.isArray(rows) &&
        once('cast_style','__cast__') && (!film || once('causal_readability','__film__')) &&
        shots.every(id=>['composition','shot_language','arm_direction','spatial_motion'].every(key=>once(key,id))),
        label+': B8 native style checks missing or stale, use visual review v2');
      for (const row of rows) {
        const maySkip = row.check === 'arm_direction' || (row.check === 'cast_style' && Array.isArray(row.character_ids) && row.character_ids.length === 0);
        requireThat(row.status === 'accepted' || (row.status === 'not_applicable' && maySkip), `${label}: B8 native check pending/failed`);
        requireThat(text(row.reviewer) && text(row.notes) && Array.isArray(row.evidence) && row.evidence.length > 0 && row.evidence.every(item => nativeReview.artifacts.some(artifact => artifact.path === item.path && artifact.sha256 === item.sha256)) && (row.check === 'cast_style' || row.evidence.some(item => item.sha256 === report.output.sha256 && /\.(mp4|mov)$/i.test(item.path))), `${label}: B8 native actual-output evidence missing`);
      }
      for (const key of ['visual_review', 'actual_listening', 'user_acceptance', 'approval']) requireThat(!['failed', 'fail', 'rejected', 'blocked'].includes(nativeReview[key]?.status || nativeReview[key]), `${label}: B8 ${key} failed`);
      requireThat(nativeReview.technical?.ok !== false && !['failed', 'fail', 'rejected', 'blocked'].includes(nativeReview.technical?.status), `${label}: B8 technical check failed`);
      continue;
    }
    const evidence = load('evidence');
    if (entry.kind === 'pixel') {
      requireThat(acceptance.review_sha256 === entry.review.sha256 && nativeReview.evidence_sha256 === entry.evidence.sha256, `${label}: B7 native hash chain is stale`);
      requireThat(acceptance.schema === 1 && evidence.schema === 1 && nativeReview.schema === 1 && acceptance.style === 'B7' && acceptance.technical_status === 'pass' && acceptance.creative_review_status === 'recorded_pass' && acceptance.delivery_ready === true && evidence.style === 'B7' && nativeReview.style === 'B7', `${label}: B7 native gate missing/failed`);
      current(acceptance.media_sha256); current(evidence.video?.sha256); dimensions(evidence.video);
      requireThat(nativeReview.full_playback?.status === 'pass' && nativeReview.full_listening?.status === 'pass', `${label}: B7 playback/listening pending/failed`);
      for (const key of ['full_playback', 'full_listening']) {
        const playback = nativeReview[key];
        requireThat(Array.isArray(playback.observations) && playback.observations.length > 0 && playback.observations.every(item => text(item.detail)), `${label}: B7 actual observations missing`);
        covers((playback.ranges || []).map(range => ({start: range[0], end: range[1], speed: playback.speed, observation: playback.observations[0].detail})), info.duration, `${label} B7 ${key}`);
      }
      checks(nativeReview.checks); continue;
    }
    requireThat(acceptance.evidence_sha256 === entry.evidence.sha256 && acceptance.review_sha256 === entry.review.sha256 && nativeReview.evidence_sha256 === entry.evidence.sha256, `${label}: native acceptance/evidence/review hash chain is stale`);
    current(acceptance.output_sha256);
    requireThat(acceptance.schema === 1 && evidence.schema === 1 && nativeReview.schema === 1, `${label}: native schema missing`);
    current(nativeReview.output_sha256 || nativeReview.video_sha256);
    noIssues(nativeReview.blocking_issues, 'native blocking issues');
    checks(nativeReview.full_playback);
    if (entry.kind === 'reference') {
      requireThat(acceptance.style === report.style && evidence.style === report.style && nativeReview.style === report.style && acceptance.status === 'sample_target_review_passed', `${label}: native reference review missing/failed/limited`);
      current(evidence.output_sha256); dimensions(evidence.metadata); scope(acceptance.scope); checks(nativeReview.shots);
    } else if (entry.kind === 'visual') {
      requireThat(acceptance.style === 'B5' && evidence.style === 'B5' && ['independent_visual_review_pass', 'visual_review_passed'].includes(acceptance.status), `${label}: B5 native visual review missing/failed`);
      requireThat(['silent_stage', 'complete_mix', 'captions_with_audio'].every(key => nativeReview.full_playback[key]?.status === 'pass'), `${label}: B5 native playback channel missing/failed`);
      current(evidence.source?.sha256); dimensions(evidence.config); requireThat(Math.abs(evidence.config.duration - info.duration) < .15, `${label}: B5 native scope mismatch`); checks(nativeReview.actions); checks(nativeReview.captions);
    } else {
      requireThat(acceptance.status === (entry.kind === 'picture' ? 'independent_picture_review_pass' : 'independent_visual_review_pass'), `${label}: B4 native ${entry.kind} review missing/failed`);
      current(evidence.output_sha256); dimensions(evidence.metadata); scope(acceptance.range || acceptance.scope);
      requireThat(entry.kind !== 'picture' || acceptance.scope === 'picture only', `${label}: B4 picture scope mismatch`);
      checks(nativeReview[entry.kind === 'picture' ? 'shots' : 'moments']);
    }
  }
}
export function createCompletenessTemplate({style, ratio, media}) {
  requireThat(/^B(?:[1-9]|10)$/.test(style), 'Choose B1–B10');
  requireThat(['16:9', '9:16'].includes(ratio), 'Choose one native ratio');
  const output = fileEvidence(media), info = inspectMedia(output.file);
  requireThat(Math.abs(info.width / info.height - (ratio === '16:9' ? 16 / 9 : 9 / 16)) < .025, 'Media dimensions do not match the selected ratio');
  return {
    schema_version: 1, style, ratio, delivery_classification: 'not_checked', output: {...output, ...info},
    reference: {file: '', sha256: '', study_observations: ''},
    approved_script: {file: '', sha256: ''},
    reviewer: {id: '', inspected_at: '', actual_picture_playback: false, actual_encoded_audio_listening: false},
    full_scope_review: {verdict: 'not_checked', ranges: []},
    components: Object.fromEntries(components.map(name => [name, {
      verdict: 'not_checked', plan: {file: '', sha256: ''}, items: [],
      ...(name==='captions' ? {comparison:{file:'',sha256:'',appearance:'',phrasing:'',timing:'',warning_review:''}} : {}),
      all_planned_items_checked: false, rendered_in_candidate: false,
      encoded_review: {verdict: 'not_checked', observation: ''},
      user_override: null, ...(name === 'music' ? {intentional_silence: []} : {})
    }])),
    style_specific_acceptance: {verdict: 'not_checked', style: '', ratio: '', output_sha256: '', evidence: {file: '', sha256: ''}},
    unresolved_issues: [],
    note: 'All fields start unchecked. Populate only after actual playback/listening. This gate never substitutes for style-specific visual/motion/text/audio, rights or user-approval gates.'
  };
}

export function checkCompleteness(report) {
  requireThat(report.schema_version === 1 && /^B(?:[1-9]|10)$/.test(report.style), 'Unsupported schema/style');
  requireThat(['local_preview', 'final_delivery'].includes(report.delivery_classification), 'Declare local_preview or final_delivery scope');
  let unresolvedRights = false;
  const inspectedSources = new Set();
  requireThat(['16:9', '9:16'].includes(report.ratio), 'One native ratio required');
  const output = boundFile(report.output, 'output'), info = inspectMedia(output);
  requireThat(Math.abs(info.duration - report.output.duration) < .02 && info.width === report.output.width && info.height === report.output.height, 'Output metadata changed');
  requireThat(Math.abs(info.width / info.height - (report.ratio === '16:9' ? 16 / 9 : 9 / 16)) < .025, 'Wrong output ratio');
  boundFile(report.reference, 'reference');
  requireThat(text(report.reference.study_observations), 'Actual selected-style sample study required');
  boundFile(report.approved_script, 'approved_script');
  const reviewer = report.reviewer;
  requireThat(text(reviewer?.id) && text(reviewer.inspected_at) && Number.isFinite(Date.parse(reviewer.inspected_at)) && reviewer.actual_picture_playback === true && reviewer.actual_encoded_audio_listening === true, 'Real picture playback and encoded-audio listening must be recorded');
  requireThat(report.full_scope_review?.verdict === 'pass', 'Full-scope review not passed');
  covers(report.full_scope_review.ranges, info.duration, 'full_scope_review');
  for (const name of components) {
    const entry = report.components?.[name];
    requireThat(entry, `${name}: missing required component`);
    if (entry.verdict === 'user_waived') {
      requireThat(entry.user_override?.kind === 'explicit_user_instruction' && text(entry.user_override.instruction), `${name}: only an explicit user instruction can waive this component`);
      boundFile(entry.user_override.evidence, `${name} user instruction`);
      requireThat(!entry.items?.length, `${name}: a waived component cannot hide used assets`);
      continue;
    }
    requireThat(entry.verdict === 'pass' && entry.all_planned_items_checked === true && entry.rendered_in_candidate === true, `${name}: missing, unchecked or not rendered in candidate`);
    requireThat(entry.user_override === null || entry.user_override === undefined, `${name}: unexpected override on passed component`);
    const planFile = boundFile(entry.plan, `${name} plan`), plan = read(planFile);
    requireThat(plan.component === name && plan.style === report.style && plan.ratio === report.ratio, `${name}: plan scope mismatch`);
    requireThat(plan.output_sha256 === report.output.sha256, `${name}: plan belongs to another encoded candidate`);
    requireThat(Array.isArray(plan.items) && plan.items.length > 0, `${name}: nonempty final cue/track plan required`);
    const ids = plan.items.map(item => item.id);
    requireThat(ids.every(text) && new Set(ids).size === ids.length, `${name}: unique planned item IDs required`);
    requireThat(Array.isArray(entry.items) && entry.items.length === ids.length && new Set(entry.items.map(item => item.id)).size === ids.length && entry.items.every(item => ids.includes(item.id)), `${name}: every planned item must be reviewed exactly once`);
    requireThat(entry.encoded_review?.verdict === 'pass' && text(entry.encoded_review.observation), `${name}: encoded-output review missing`);
    for (const item of plan.items) {
      requireThat(within(item, info.duration) && text(item.purpose), `${name}/${item.id}: invalid timing or semantic purpose`);
      if (name === 'captions') requireThat(text(item.text), `captions/${item.id}: exact semantic text required`);
      else {
        const source = boundFile(item.source, `${name}/${item.id} used source`);
        if (!inspectedSources.has(source)) { inspectAudioSource(source, `${name}/${item.id}`); inspectedSources.add(source); }
        boundFile(item.license_evidence, `${name}/${item.id} rights evidence`);
        requireThat(['cleared_for_declared_use', 'unresolved'].includes(item.rights_status) && text(item.declared_use), `${name}/${item.id}: actual use and rights status required`);
        if (item.rights_status === 'unresolved') unresolvedRights = true;
      }
      const observation = entry.items.find(row => row.id === item.id);
      requireThat(observation.verdict === 'pass' && observation.present_in_candidate === true && text(observation.observation), `${name}/${item.id}: final encoded presence/quality not reviewed`);
    }
    if (name === 'music') {
      const silence = entry.intentional_silence;
      requireThat(Array.isArray(silence), 'music: explicit silence inventory required');
      for (const interval of silence) requireThat(within(interval, info.duration) && text(interval.story_reason) && text(interval.return_or_ending_cue), 'music: silence needs story reason and return/ending cue');
      const intervals = [...plan.items, ...silence].map(item => ({...item, speed: 1, observation: item.purpose || item.story_reason}));
      covers(intervals, info.duration, 'music plus intentional silence');
    }
  }
  requireThat(report.style_specific_acceptance?.verdict === 'pass', 'Original style-specific acceptance remains required');
  requireThat(report.style_specific_acceptance.style === report.style && report.style_specific_acceptance.ratio === report.ratio && report.style_specific_acceptance.output_sha256 === report.output.sha256, 'Style-specific acceptance is stale or belongs to another style/ratio/output');
  checkStyleAcceptance(report, info);
  requireThat(Array.isArray(report.unresolved_issues) && report.unresolved_issues.length === 0, 'Unresolved omissions/findings block delivery acceptance');
  requireThat(!unresolvedRights || report.delivery_classification === 'local_preview', 'Unresolved applicable rights block final-delivery acceptance');
  return {ok: true, style: report.style, ratio: report.ratio, output_sha256: report.output.sha256, completeness_review_status: 'recorded_pass', rights_status: unresolvedRights ? 'unresolved' : 'recorded_cleared_for_declared_use', delivery_status: report.delivery_classification === 'local_preview' ? 'local_preview_not_final' : 'recorded_complete_pending_separate_required_gates', release_ready: false, style_and_aesthetic_certification: 'Not automated: original style gates and truthful actual-media review remain required', publication_authorized: false};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [command, ...args] = process.argv.slice(2), option = flag => args[args.indexOf(flag) + 1];
    if (command === 'init') {
      for (const flag of ['--style', '--ratio', '--media', '--output']) requireThat(args.includes(flag) && text(option(flag)), `Missing ${flag}`);
      const out = path.resolve(option('--output'));
      requireThat(!fs.existsSync(out), 'Will not overwrite a review');
      const template = createCompletenessTemplate({style: option('--style'), ratio: option('--ratio'), media: option('--media')});
      fs.mkdirSync(path.dirname(out), {recursive: true}); fs.writeFileSync(out, JSON.stringify(template, null, 2) + '\n');
      console.log(JSON.stringify({template: out, status: 'not_checked'}));
    } else if (command === 'check' && args[0]) console.log(JSON.stringify({...checkCompleteness(read(path.resolve(args[0]))),record_only:true,delivery_ready:false,next:'Use autopilot.mjs verify-delivery to bind the intended file, scope and comparison.'}, null, 2));
    else throw Error('Usage: init --style B1..B10 --ratio 16:9|9:16 --media FILE --output FILE | check REVIEW_JSON');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
