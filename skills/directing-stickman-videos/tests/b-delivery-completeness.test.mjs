import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createCompletenessTemplate, checkCompleteness, fileEvidence} from '../scripts/b-delivery-completeness.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'b-completeness-'));
const save = (file, value) => fs.writeFileSync(file, JSON.stringify(value));
function ffmpeg(args) { const r = spawnSync(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', ...args], {encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr); }
const media = path.join(root, 'candidate.mp4'), silent = path.join(root, 'silent.mp4'), portrait = path.join(root, 'portrait.mp4');
ffmpeg(['-f', 'lavfi', '-i', 'color=c=white:s=160x90:r=10:d=1', '-f', 'lavfi', '-i', 'sine=frequency=400:duration=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', media]);
ffmpeg(['-f', 'lavfi', '-i', 'color=c=white:s=160x90:r=10:d=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', silent]);
ffmpeg(['-f', 'lavfi', '-i', 'color=c=white:s=90x160:r=10:d=1', '-f', 'lavfi', '-i', 'sine=frequency=400:duration=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', portrait]);
const source = path.join(root, 'self-created.wav'), script = path.join(root, 'script.txt'), rights = path.join(root, 'rights.txt'), authority = path.join(root, 'actual-user-instruction.txt'), voiceAuthority = path.join(root, 'voice-user-instruction.txt'), measurements = path.join(root, 'audio-measurements.json');
const font = fileURLToPath(new URL('../assets/b10/dark-v18/source/animation/assets/fonts/Poppins-Bold.ttf', import.meta.url)), fontLicense = fileURLToPath(new URL('../assets/b10/dark-v18/source/animation/assets/fonts/OFL-Poppins.txt', import.meta.url));
ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=400:duration=1', source]);
fs.writeFileSync(script, 'Test narration.'); fs.writeFileSync(rights, 'Test-only author-owned fixture.'); fs.writeFileSync(authority, 'User explicitly asked for no music.');
fs.writeFileSync(voiceAuthority, 'Synthetic user instruction fixture: add narration.'); save(measurements, {note: 'Synthetic schema fixture, not a measured B10 style film.'});
let serial = 0;
// Native-schema fixtures exercise binding and recorded verdicts only. They are
// deliberately not claims that this synthetic one-second movie is a style sample.
function nativeProof(report, mutate = () => {}) {
  const {style, ratio, output} = report, range = {start: 0, end: output.duration};
  const pass = () => ({status: 'pass', observations: ['Test-only recorded observation.']});
  const full = () => ({...pass(), viewed_ranges: [range]});
  const record = (kind, acceptance, evidence, review, render_report) => ({kind, acceptance, evidence, review, render_report});
  const kinds = {B1: ['reference'], B2: ['reference'], B3: ['reference'], B4: ['picture', 'typography'], B5: ['visual'], B6: ['motion'], B7: ['pixel'], B8: ['greek'], B9: ['live-sketch'], B10: ['scene-storytelling']}[style];
  const reports = kinds.map(kind => {
    const acceptance = {schema: 1, output: output.file, output_sha256: output.sha256};
    const evidence = {schema: 1, output: output.file, output_sha256: output.sha256, metadata: {width: output.width, height: output.height}};
    const review = {schema: 1, output_sha256: output.sha256, full_playback: full(), blocking_issues: []};
    if (kind === 'reference') {
      Object.assign(acceptance, {style, status: 'sample_target_review_passed', scope: range});
      evidence.style = style; review.style = style; review.shots = [{id: 'shot-1', checks: {reference_match: pass()}}];
    } else if (kind === 'picture' || kind === 'typography') {
      Object.assign(acceptance, kind === 'picture' ? {status: 'independent_picture_review_pass', scope: 'picture only', range} : {status: 'independent_visual_review_pass', scope: range});
      review[kind === 'picture' ? 'shots' : 'moments'] = [{checks: {actual_picture: pass()}}];
    } else if (kind === 'visual') {
      Object.assign(acceptance, {style, status: 'independent_visual_review_pass'});
      Object.assign(evidence, {style, source: {path: output.file, sha256: output.sha256}, config: {width: output.width, height: output.height, duration: output.duration}});
      review.video_sha256 = output.sha256; delete review.output_sha256;
      review.full_playback = Object.fromEntries(['silent_stage', 'complete_mix', 'captions_with_audio'].map(key => [key, full()]));
      review.actions = [{checks: {arm_pose: pass()}}]; review.captions = [{checks: {actual_animation: pass()}}];
    } else if (kind === 'motion') {
      const fingerprint = 'native-project-test-fingerprint';
      return record(kind, {status: 'reviewer_passed_not_automatic_aesthetic_judgment'}, undefined,
        {schema_version: 3, ratio, fingerprint, preview: {path: output.file, sha256: output.sha256, ...range}, review: pass(), full_playback: {preview_sha256: output.sha256, ...range, speed: 1}, checks: {body_action: pass()}, shots: [pass()], regressions: [], remaining_gaps: [], supplemental_audit: {known_confirmed_defect: false}},
        {kind: 'render', technical_fixture: false, purpose: 'production', technical_status: 'pass', ratio, fingerprint, video: output.file, video_sha256: output.sha256, time_range: range});
    } else if (kind === 'pixel') {
      const playback = () => ({status: 'pass', speed: 1, ranges: [[0, output.duration]], observations: [{time: 0, detail: 'Test-only observation.', evidence_ids: ['beat-1']}]});
      return record(kind, {schema: 1, style, delivery_ready: true, technical_status: 'pass', creative_review_status: 'recorded_pass', media_sha256: output.sha256},
        {schema: 1, style, video: {...output}}, {schema: 1, style, full_playback: playback(), full_listening: playback(), checks: {reference_match: pass()}});
    } else if (kind === 'greek') {
      const artifact = {path: output.file, sha256: output.sha256};
      return record(kind, {ok: true, errors: []}, undefined,
        {kind: 'b8_encoded_film', range: [0, output.duration], shot_digests: {'shot-1': 'native-shot-fingerprint'}, artifacts: [artifact], technical: {ok: true}, quality_review: {version: 2, stage: 'film', width: output.width, height: output.height, items: ['cast_style', 'composition', 'shot_language', 'arm_direction', 'spatial_motion', 'causal_readability'].map(check => ({check, shot_id: check === 'cast_style' ? '__cast__' : check === 'causal_readability' ? '__film__' : 'shot-1', character_ids: ['hero'], asset_ids: [], status: 'accepted', reviewer: 'test-fixture', notes: 'Test-only recorded native check.', evidence: [artifact]}))}, visual_review: 'recorded_pass', actual_listening: 'recorded_pass', user_acceptance: 'pending'});
    } else if (kind === 'scene-storytelling') {
      const observed = (observation = 'Synthetic fixture only: a drawn hand reaches the phone, then it rests on the table.', start = 0, end = output.duration) => ({start, end, observation});
      const proof = (observation, start, end) => ({...output, ...observed(observation, start, end), speed: 1});
      const viewport = ratio === '9:16' ? {width: 360, height: 640} : {width: 640, height: 360};
      const planned = component => JSON.parse(fs.readFileSync(report.components[component].plan.file)).items;
      const captions = planned('captions'), cues = ['sfx', 'music'].flatMap(component => planned(component).map(item => ({id: item.id, component, start: item.start, end: item.end, verdict: 'pass', observation: 'Synthetic audio cue is declared present in encoded fixture.', evidence: [proof()]})));
      const beat = (id, start, end, action, consequence) => ({id, start, end, trigger: 'Synthetic story trigger.', action, consequence, caption_ids: captions.filter(item => item.start < end && item.end > start).map(item => item.id), audio_cue_ids: [...new Set(cues.filter(item => item.start < end && item.end > start).map(item => item.id))], picture_progress_evidence: [proof(`${action} ${consequence}`, start, end)], verdict: 'pass'});
      const playback = () => ({status: 'pass', output_sha256: output.sha256, method: 'Synthetic-fixture declaration; no real style approval.', reviewer: 'test-fixture-not-a-real-review', normal_speed: true, ranges: [{...observed(), speed: 1}], observations: [observed()], evidence: [proof()]});
      return record(kind, undefined, undefined, {
        schema: 'b10-native-review/1', template_only: false, style, status: 'ready_for_user_review', ratio, scope: range, output: {...output},
        reference: {...report.reference, id: 'synthetic-fixture-not-style-sample', ratio, reference_format_status: 'recorded_reference_study', study: {method: 'Synthetic fixture only.', ranges: [{...observed(), speed: 1}], observations: [observed()], evidence: [proof()]}},
        checks: ['story_progress', 'character_contact', 'scene_native_layout', 'caption_language_motion', 'audio_sync_mix', 'encoded_continuous_review'].map(id => ({id, verdict: 'pass', findings: ['Synthetic recorded finding, not an aesthetic certification.'], evidence: [proof()]})),
        native_layout: {logical_canvas: [output.width, output.height], method: 'Native synthetic fixture canvas.', safe_areas: [{id: 'story', x: 0, y: 0, width: output.width, height: output.height}], evidence: [proof()]},
        semantic_beats: [beat('reach', 0, output.duration / 2, 'The hand reaches the phone.', 'The phone leaves the table.'), beat('rest', output.duration / 2, output.duration, 'The phone returns to the table.', 'The arm relaxes beside the body.')],
        performance_review: {status: 'pass', observation: 'Synthetic staged reach and return, including recovery; no actual performance approval.', evidence: [proof()], events: [
          {id: 'reach-phone', start: 0, end: output.duration / 2, preparation: 'The wrist turns toward the phone before the reach.', action: 'The elbow extends and the hand closes around the phone.', consequence: 'The phone rises with the supporting hand.', recovery: 'The elbow settles into a supported holding pose.', verdict: 'pass', evidence: [proof(undefined, 0, output.duration / 2)]},
          {id: 'return-phone', start: output.duration / 2, end: output.duration, preparation: 'The elbow lowers toward the table.', action: 'The hand places the phone and releases it.', consequence: 'The phone remains on the table after release.', recovery: 'The empty hand rests beside the body so the result can be read.', verdict: 'pass', evidence: [proof(undefined, output.duration / 2, output.duration)]}
        ]},
        locomotion_review: {status: 'not_applicable', observation: 'Synthetic seated reach-and-return fixture contains no travel or steps.', reason: 'The actor stays seated in the same place for this entire fixture.', evidence: [proof()], segments: []},
        contact_review: {status: 'pass', observation: 'Synthetic contact inventory declaration only.', evidence: [proof()]},
        contacts: [{id: 'grip', start: 0, end: output.duration / 2, contact_time: output.duration / 4, actor_object: 'Synthetic hand/phone.', before: 'Phone on table.', contact: 'Hand closes on phone.', after: 'Phone supported in hand.', verdict: 'pass', evidence: [proof()]}],
        camera_review: {status: 'pass', observation: 'Synthetic motivated seated insert inventory; no actual camera-quality approval.', evidence: [proof()], shots: [{id: 'seated-insert', start: 0, end: output.duration, framing: 'Synthetic seated medium close-up keeps the hand and table visible.', motivation: 'The insert isolates the phone pickup and return.', readable_detail: 'Synthetic phone ownership and finger contact remain readable.', contact_continuity: 'Synthetic hand and phone stay visible across approach, grip and release.', contact_ids: ['grip'], verdict: 'pass', evidence: [proof()]}]},
        captions: {maximum_lines: 2, font_sources: [{id: 'font-1', ...fileEvidence(font), source: 'Bundled Poppins font; synthetic fixture does not claim actual glyph/render review.', license_evidence: fileEvidence(fontLicense)}], events: captions.map(item => ({id: item.id, start: item.start, end: item.end, text: item.text, language: 'en', font_ids: ['font-1'], rendered_line_count: item.text.split(/\r?\n/).length, motion: {verdict: 'pass', observation: 'Synthetic entrance and keyword emphasis declaration.', entry: {start: item.start, end: item.start + (item.end - item.start) * .2}, settle: {start: item.start + (item.end - item.start) * .2, end: item.end}, evidence: [proof()]}, readability: {verdict: 'pass', bounds: {x: 20, y: 20, width: 300, height: 48}, observation: 'Synthetic visible glyph bounds at the declared phone viewport; no actual legibility verdict.', hierarchy: 'Synthetic key phrase has the leading visual emphasis after entry settles.', evidence: [proof()]}})), readability_review: {status: 'pass', viewport, observation: 'Synthetic original-speed phone-size viewing declaration; no actual style approval.', evidence: [proof()]}, semantic_break_review: 'pass', glyph_review: 'pass', motion_evidence: [proof()]},
        time_passage_review: {status: 'not_applicable', observation: 'Synthetic seated reach and return depict one continuous moment.', reason: 'No narrative elapsed-time indicator or time skip occurs in this fixture.', evidence: [proof()], segments: []},
        audio: {
          voice_over: false, cues,
          ambience_review: {status: 'not_applicable', reason: 'Synthetic isolated contact insert; no portrayed continuous location bed.', observation: 'Schema fixture only, no actual B10 ambience verdict.', evidence: [proof()]},
          preservation_review: {status: 'not_applicable', reason: 'Synthetic new-mix fixture uses no prior accepted soundtrack.', observation: 'No historical soundtrack preservation claimed.', evidence: [proof()]}, preserved_audio_fingerprints: [],
          stems_review: {status: 'pass', observation: 'Synthetic aligned-source fixture only.', evidence: [proof()]}, aligned_stems: ['sfx', 'music'].map(role => ({role, ...fileEvidence(source), start: 0, end: output.duration, sample_rate: 44100})),
          measurements: [{...fileEvidence(measurements), output_sha256: output.sha256, source: 'final_encoded_output', method: 'Synthetic recorded measurement fixture only.', observation: 'Not a real B10 measurement or listening pass.', values: {integrated_lufs: -20, true_peak_dbtp: -3}}]
        }, playback: playback(), listening: {...playback(), source: 'final_encoded_output'}, issues: [], blocking_items: []
      });
    } else if (kind === 'live-sketch') {
      return record(kind, undefined, undefined,
        {template_only: false, style: 'B9 · 白板图解风 · Live Sketch', status: 'ready_for_user_review', output_video: output.file, output_sha256: output.sha256, scope_seconds: [0, output.duration], format: {aspect_ratio: ratio, output_size_pixels: [output.width, output.height]}, checks: ['drawing_process', 'narration_and_picture', 'composition_and_richness', 'character_and_pen_shape', 'contact_and_live_editing', 'technical_and_preservation'].map(id => ({id, verdict: 'pass', findings: ['Test-only recorded native check.']})), format_layout_review: {verdict: 'pass'}, single_pen_review: {verdict: 'pass'}, editor_drag_review: {verdict: 'pass'}, continuous_review: {method: 'Test-only normal-speed declaration.', normal_speed_playback_observed: true, covered_intervals_seconds: [[0, output.duration]]}, unresolved_limitations: [], issues: []});
    }
    return record(kind, acceptance, evidence, review);
  });
  const references = reports.map(native => {
    mutate(native.kind, native);
    const entry = {kind: native.kind};
    const write = key => { const file = path.join(root, `native-${serial++}-${key}.json`); save(file, native[key]); entry[key] = fileEvidence(file); };
    if (native.evidence) { write('evidence'); native.review.evidence_sha256 = entry.evidence.sha256; if (native.kind !== 'pixel') native.acceptance.evidence_sha256 = entry.evidence.sha256; }
    if (native.render_report) { write('render_report'); native.review.report_sha256 = entry.render_report.sha256; }
    write('review');
    if (native.acceptance) {
      if (native.kind === 'motion') native.acceptance.sha256 = entry.review.sha256;
      else if (native.kind === 'greek') native.acceptance.review_manifest = entry.review.file;
      else native.acceptance.review_sha256 = entry.review.sha256;
      write('acceptance');
    }
    return entry;
  });
  const index = path.join(root, `style-index-${serial++}.json`);
  save(index, {schema: 'b-style-acceptance-index/1', verdict: 'pass', style, ratio, output_sha256: output.sha256, reports: references});
  report.style_specific_acceptance = {verdict: 'pass', style, ratio, output_sha256: output.sha256, evidence: fileEvidence(index)};
}
function complete(style = 'B1', mutateNative, {ratio = '16:9', candidate = media, captionText = 'Test narration.'} = {}) {
  const report = createCompletenessTemplate({style, ratio, media: candidate});
  report.delivery_classification = 'final_delivery';
  report.reference = {...fileEvidence(candidate), study_observations: 'Test-only reference fixture, not a creative review.'};
  report.approved_script = fileEvidence(script);
  report.reviewer = {id: 'test-fixture-not-a-real-review', inspected_at: '2026-11-14T00:00:00Z', actual_picture_playback: true, actual_encoded_audio_listening: true};
  report.full_scope_review = {verdict: 'pass', ranges: [{start: 0, end: report.output.duration, speed: 1, observation: 'Fixture exercises declared full coverage only.'}]};
  for (const name of ['captions', 'sfx', 'music']) {
    const item = {id: `${name}-1`, start: 0, end: report.output.duration, purpose: 'Test-only semantic item', ...(name === 'captions' ? {text: captionText} : {source: fileEvidence(source), license_evidence: fileEvidence(rights), rights_status: 'cleared_for_declared_use', declared_use: 'Local test fixture'})};
    const plan = path.join(root, `plan-${serial++}.json`); save(plan, {component: name, style, ratio, output_sha256: report.output.sha256, items: [item]});
    Object.assign(report.components[name], {verdict: 'pass', plan: fileEvidence(plan), all_planned_items_checked: true, rendered_in_candidate: true, encoded_review: {verdict: 'pass', observation: 'Fixture declaration, not proof of actual quality.'}, items: [{id: item.id, verdict: 'pass', present_in_candidate: true, observation: 'Fixture checks report binding.'}]});
  }
  nativeProof(report, mutateNative);
  return report;
}
function changePlan(report, name, fn) { const item = report.components[name]; const plan = JSON.parse(fs.readFileSync(item.plan.file)); fn(plan); save(item.plan.file, plan); item.plan = fileEvidence(item.plan.file); }
function changeIndex(report, fn) { const item = report.style_specific_acceptance.evidence; const index = JSON.parse(fs.readFileSync(item.file)); fn(index); save(item.file, index); report.style_specific_acceptance.evidence = fileEvidence(item.file); }

test.after(() => fs.rmSync(root, {recursive: true, force: true}));
for (let n = 1; n <= 10; n++) test(`B${n} uses the same evidence gate without replacing its style gate`, () => {
  const report = complete(`B${n}`); assert.equal(checkCompleteness(report).completeness_review_status, 'recorded_pass'); report.style_specific_acceptance.verdict = 'not_checked'; assert.throws(() => checkCompleteness(report), /style-specific acceptance/);
});
test('generated report starts unchecked; no audio stream or wrong ratio is rejected', () => {
  const report = createCompletenessTemplate({style: 'B9', ratio: '16:9', media});
  assert.equal(report.components.music.verdict, 'not_checked'); assert.equal(report.reviewer.actual_encoded_audio_listening, false);
  assert.throws(() => checkCompleteness(report), /Declare/);
  assert.throws(() => createCompletenessTemplate({style: 'B9', ratio: '16:9', media: silent}), /audio streams/);
  assert.throws(() => createCompletenessTemplate({style: 'B9', ratio: '9:16', media}), /dimensions/);
});
test('missing music, sidecar-only captions and unrendered effects cannot pass', () => {
  for (const name of ['captions', 'sfx', 'music']) {
    const report = complete(); report.components[name].rendered_in_candidate = false; assert.throws(() => checkCompleteness(report), /not rendered/);
    delete report.components[name]; assert.throws(() => checkCompleteness(report), /missing required/);
  }
});
test('all actual planned IDs must be inspected, not an abbreviated review list', () => {
  const report = complete(); changePlan(report, 'captions', plan => plan.items.push({...plan.items[0], id: 'caption-2'})); assert.throws(() => checkCompleteness(report), /exactly once/);
});
test('stale output, source and plan fingerprints block reuse', () => {
  for (const mutate of [r => {r.output.sha256 = 'stale';}, r => {r.components.sfx.plan.sha256 = 'stale';}, r => changePlan(r, 'sfx', p => {p.items[0].source.sha256 = 'stale';}), r => changePlan(r, 'music', p => {p.output_sha256 = 'old-output';})]) {
    const report = complete(); mutate(report); assert.throws(() => checkCompleteness(report), /stale|another encoded/);
  }
});
test('a nonempty placeholder or video without audio cannot stand in for an actual used source', () => {
  for (const fakeSource of [script, silent]) {
    const report = complete(); changePlan(report, 'sfx', plan => {plan.items[0].source = fileEvidence(fakeSource);});
    assert.throws(() => checkCompleteness(report), /used source.*audio/);
  }
});
test('missing original-speed watching/listening or ending review blocks acceptance', () => {
  for (const mutate of [r => {r.reviewer.actual_encoded_audio_listening = false;}, r => {r.full_scope_review.ranges[0].speed = 2;}, r => {r.full_scope_review.ranges[0].end = .5;}]) {
    const report = complete(); mutate(report); assert.throws(() => checkCompleteness(report), /listening|original speed|ending/);
  }
});
test('whole-component omission requires bound actual explicit user instruction', () => {
  const report = complete(); report.components.music = {verdict: 'user_waived', items: [], user_override: {kind: 'story_silence', instruction: 'Agent decided it was fine.', evidence: fileEvidence(authority)}};
  assert.throws(() => checkCompleteness(report), /explicit user/);
  report.components.music.user_override.kind = 'explicit_user_instruction'; assert.equal(checkCompleteness(report).ok, true);
  report.components.music.user_override.evidence.sha256 = 'invented'; assert.throws(() => checkCompleteness(report), /stale/);
});
test('music must cover the scope or have timed narrative silence, not an unexplained token cue', () => {
  const report = complete(); changePlan(report, 'music', plan => {plan.items[0].end = .2;}); assert.throws(() => checkCompleteness(report), /ending/);
  report.components.music.intentional_silence = [{start: .2, end: report.output.duration, story_reason: 'Fixture records a motivated ending cut.', return_or_ending_cue: 'End of this fixture.'}]; assert.equal(checkCompleteness(report).ok, true);
  report.components.music.intentional_silence[0].story_reason = ''; assert.throws(() => checkCompleteness(report), /story reason/);
});
test('unresolved music rights can describe a local preview but cannot become a final or release-ready pass', () => {
  const report = complete('B9'); changePlan(report, 'music', p => {p.items[0].rights_status = 'unresolved';}); assert.throws(() => checkCompleteness(report), /rights block/);
  report.delivery_classification = 'local_preview'; const result = checkCompleteness(report); assert.equal(result.rights_status, 'unresolved'); assert.equal(result.delivery_status, 'local_preview_not_final'); assert.equal(result.release_ready, false);
});

test('style-specific evidence must bind the current style, ratio and encoded output', () => {
  for (const field of ['style', 'ratio', 'output_sha256']) { const report = complete(); report.style_specific_acceptance[field] = 'stale'; assert.throws(() => checkCompleteness(report), /another style\/ratio\/output/); }
});

test('an opaque evidence file or a relabeled stale inner index cannot grant a style pass', () => {
  const opaque = complete(); save(opaque.style_specific_acceptance.evidence.file, {fixture: true}); opaque.style_specific_acceptance.evidence = fileEvidence(opaque.style_specific_acceptance.evidence.file);
  assert.throws(() => checkCompleteness(opaque), /native-report index/);
  for (const field of ['style', 'ratio', 'output_sha256']) {
    const report = complete(); changeIndex(report, index => {index[field] = 'stale';}); assert.throws(() => checkCompleteness(report), /inner index scope/);
  }
});
test('current outer labels cannot reuse another movie native report in any B route', () => {
  for (let n = 1; n <= 9; n++) {
    const report = complete(`B${n}`, (kind, native) => {
      if (kind === 'motion') native.review.preview.sha256 = 'old-movie';
      else if (kind === 'pixel') native.acceptance.media_sha256 = 'old-movie';
      else if (kind === 'greek') native.review.artifacts[0].sha256 = 'old-movie';
      else if (kind === 'live-sketch') native.review.output_sha256 = 'old-movie';
      else native.acceptance.output_sha256 = 'old-movie';
    });
    assert.throws(() => checkCompleteness(report), /another output|no current encoded output/, `B${n} accepted old native media`);
  }
});
test('current outer ratio cannot conceal the wrong native ratio or dimensions', () => {
  for (let n = 1; n <= 9; n++) {
    const report = complete(`B${n}`, (kind, native) => {
      if (kind === 'motion') native.review.ratio = '9:16';
      else if (kind === 'pixel') native.evidence.video.width = 90;
      else if (kind === 'greek') native.review.quality_review.width = 90;
      else if (kind === 'live-sketch') native.review.format.aspect_ratio = '9:16';
      else if (kind === 'visual') native.evidence.config.width = 90;
      else native.evidence.metadata.width = 90;
    });
    assert.throws(() => checkCompleteness(report), /ratio|dimensions|scope mismatch/, `B${n} accepted wrong native aspect`);
  }
});
test('a failed, limited or pending native acceptance cannot be promoted by a current index', () => {
  for (let n = 1; n <= 9; n++) {
    const report = complete(`B${n}`, (kind, native) => {
      if (kind === 'pixel') native.acceptance.creative_review_status = 'pending';
      else if (kind === 'greek') native.acceptance.ok = false;
      else if (kind === 'live-sketch') native.review.status = 'not_checked';
      else native.acceptance.status = kind === 'reference' ? 'best_effort_limited' : 'failed';
    });
    assert.throws(() => checkCompleteness(report), /missing.*failed|not passed/, `B${n} accepted failed native gate`);
  }
});
test('actual failed native review checks are rejected even with freshly consistent file hashes', () => {
  for (let n = 1; n <= 9; n++) {
    const report = complete(`B${n}`, (kind, native) => {
      if (kind === 'reference' || kind === 'picture') native.review.shots[0].checks = {observed: {status: 'failed'}};
      else if (kind === 'typography') native.review.moments[0].checks.actual_picture.status = 'failed';
      else if (kind === 'visual') native.review.full_playback.complete_mix.status = 'failed';
      else if (kind === 'motion') native.review.review.status = 'failed';
      else if (kind === 'pixel') native.review.checks.reference_match.status = 'failed';
      else if (kind === 'greek') native.review.quality_review.items[1].status = 'failed';
      else native.review.single_pen_review.verdict = 'failed';
    });
    assert.throws(() => checkCompleteness(report), /failed/, `B${n} accepted failed native review`);
  }
});
test('missing native checks, files and stale hash-chain links cannot count as review', () => {
  const unchecked = complete('B1', (_kind, native) => {native.review.shots = [{fixture: true}];});
  assert.throws(() => checkCompleteness(unchecked), /verdicts missing/);
  const missing = complete(); changeIndex(missing, index => {delete index.reports[0].review;});
  assert.throws(() => checkCompleteness(missing), /reference\/review.*file required/);
  const stale = complete(); changeIndex(stale, index => {
    const row = index.reports[0], review = JSON.parse(fs.readFileSync(row.review.file)); review.revision = 'changed after receipt'; save(row.review.file, review); row.review = fileEvidence(row.review.file);
  });
  assert.throws(() => checkCompleteness(stale), /hash chain is stale/);
});
test('B4 retains both independent picture and typography gates, including native picture-only range', () => {
  assert.equal(checkCompleteness(complete('B4')).ok, true);
  for (const kind of ['picture', 'typography']) {
    const report = complete('B4'); changeIndex(report, index => {index.reports = index.reports.filter(row => row.kind !== kind);});
    assert.throws(() => checkCompleteness(report), /missing\/duplicate native style gates/);
  }
  const report = complete('B4', (kind, native) => {if (kind === 'typography') native.review.moments[0].checks.actual_picture.status = 'not_checked';});
  assert.throws(() => checkCompleteness(report), /pending\/failed/);
});
test('native preview receipts may be read from their actual approval envelope keys', () => {
  for (const style of ['B1', 'B4']) {
    const report = complete(style); changeIndex(report, index => {
      for (const row of index.reports) {
        const key = {reference: 'reference_acceptance', picture: 'picture_acceptance', typography: 'typography_acceptance'}[row.kind];
        const acceptance = JSON.parse(fs.readFileSync(row.acceptance.file)); save(row.acceptance.file, {[key]: acceptance}); row.acceptance = fileEvidence(row.acceptance.file); row.acceptance_key = key;
      }
    });
    assert.equal(checkCompleteness(report).ok, true);
  }
});
test('B5 native review needs every playback channel rather than a failed complete mix', () => {
  const report = complete('B5', (_kind, native) => {native.review.full_playback.silent_stage.status = 'pending';});
  assert.throws(() => checkCompleteness(report), /pending\/failed/);
  const delivery = complete('B5', (_kind, native) => {native.acceptance.status = 'visual_review_passed';});
  assert.equal(checkCompleteness(delivery).ok, true);
  const missing = complete('B5', (_kind, native) => {delete native.review.full_playback.silent_stage;});
  assert.throws(() => checkCompleteness(missing), /channel missing\/failed/);
});
test('pending-style native coverage and B9 encoded hash remain actual inner requirements', () => {
  const pixel = complete('B7', (_kind, native) => {native.review.full_listening.ranges[0][1] = .5;});
  assert.throws(() => checkCompleteness(pixel), /ending/);
  const greek = complete('B8', (_kind, native) => {native.review.quality_review.items[1].status = 'not_applicable';});
  assert.throws(() => checkCompleteness(greek), /pending\/failed/);
  for(const check of ['shot_language','causal_readability','old_version']) {
    const incomplete=complete('B8', (_kind,native)=>{
      const q=native.review.quality_review;
      if(check==='old_version') q.version=1;
      else q.items=q.items.filter(r=>r.check!==check);
    });
    assert.throws(()=>checkCompleteness(incomplete),/visual review v2/);
  }
  const short=complete('B8', (_k,n)=>{n.review.kind='b8_encoded_sample';n.review.quality_review.stage='sample';});
  assert.throws(()=>checkCompleteness(short),/encoded film review/);
  const sketch = complete('B9', (_kind, native) => {delete native.review.output_sha256;});
  assert.throws(() => checkCompleteness(sketch), /another output/);
});


// These are schema/consistency fixtures, never a claim that an actual B10 sample
// was watched, approved, or visually improved by this test run.
test('B10 native report cannot reuse another file, reference, dimensions or partial scope', () => {
  const mutations = [
    r => {r.schema = 'b9-native-review/1';},
    r => {r.template_only = true;},
    r => {r.status = 'not_checked';},
    r => {r.status = 'ready';},
    r => {r.output.sha256 = 'another-output';},
    r => {r.output.file = silent;},
    r => {r.output.width = 90;},
    r => {r.output.duration = .5;},
    r => {r.output.duration = '1';},
    r => {r.scope.start = '0';},
    r => {r.ratio = '9:16';},
    r => {r.scope.end = .5;},
    r => {r.reference = {...r.reference, ...fileEvidence(script)};},
    r => {r.reference.sha256 = 'another-reference';},
    r => {r.reference.ratio = '9:16';},
    r => {r.reference.study.ranges[0].end = .5;},
    r => {r.reference.study.observations = [];},
    r => {r.reference.study.ranges[0].observation = 'not_checked';},
    r => {r.reference.study.evidence[0].sha256 = 'stale';}
  ];
  for (const mutate of mutations) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10|another output/);
});
test('B10 requires every distinct gate with concrete findings and current actual evidence', () => {
  for (const id of ['story_progress', 'character_contact', 'scene_native_layout', 'caption_language_motion', 'audio_sync_mix', 'encoded_continuous_review']) {
    for (const mutate of [r => {r.checks = r.checks.filter(g => g.id !== id);}, r => {r.checks.find(g => g.id === id).verdict = 'not_checked';}, r => {r.checks.find(g => g.id === id).findings = [];}, r => {r.checks.find(g => g.id === id).evidence = [];}, r => {r.checks.find(g => g.id === id).evidence[0].sha256 = 'stale';}]) {
      assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10/);
    }
  }
  const duplicate = complete('B10', (_kind, native) => {native.review.checks[1] = native.review.checks[0];});
  assert.throws(() => checkCompleteness(duplicate), /six-gate/);
  const unbound = complete('B10', (_kind, native) => {Object.assign(native.review.checks[0].evidence[0], fileEvidence(script));});
  assert.throws(() => checkCompleteness(unbound), /evidence belongs/);
});
test('B10 story beats cover the whole film and record specific action and consequence', () => {
  const mutations = [
    r => {r.semantic_beats = [];},
    r => {r.semantic_beats[1].start = .75;},
    r => {r.semantic_beats[1].end = .75;},
    r => {r.semantic_beats[1].start = .25;},
    r => {r.semantic_beats[1].id = 'reach';},
    r => {r.semantic_beats[1].action = '';},
    r => {r.semantic_beats[1].consequence = '';},
    r => {r.semantic_beats[1].verdict = 'not_checked';},
    r => {r.semantic_beats[1].picture_progress_evidence = [];},
    r => {r.semantic_beats[1].picture_progress_evidence[0].end = .4; r.semantic_beats[1].picture_progress_evidence[0].start = 0;},
    r => {r.semantic_beats[1].caption_ids = [];},
    r => {r.semantic_beats[1].audio_cue_ids = ['invented-cue'];}
  ];
  for (const mutate of mutations) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10/);
});
test('B10 requires independent complete original-speed picture watching and encoded-audio listening', () => {
  for (const field of ['playback', 'listening']) {
    const mutations = [
      r => {delete r[field];},
      r => {r[field].status = 'not_checked';},
      r => {r[field].normal_speed = false;},
      r => {r[field].output_sha256 = 'previous-film';},
      r => {r[field].ranges[0].end = .5;},
      r => {r[field].ranges[0].speed = 2;},
      r => {r[field].ranges[0].observation = 'not_checked';},
      r => {r[field].observations = [];},
      r => {r[field].observations[0].end = .5;},
      r => {r[field].evidence = [];}
    ];
    for (const mutate of mutations) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10/);
  }
  const stemsOnly = complete('B10', (_kind, native) => {native.review.listening.source = 'source_stems_only';});
  assert.throws(() => checkCompleteness(stemsOnly), /final encoded output/);
});
test('B10 no-VO choice preserves captions, animated typography, SFX and background music requirements', () => {
  const positive = complete('B10'); assert.equal(checkCompleteness(positive).ok, true);
  for (const name of ['captions', 'sfx', 'music']) {
    const omitted = complete('B10'); delete omitted.components[name]; assert.throws(() => checkCompleteness(omitted), /missing required/);
    const unchecked = complete('B10'); unchecked.components[name].verdict = 'not_checked'; assert.throws(() => checkCompleteness(unchecked), /unchecked/);
  }
  const mutations = [
    r => {r.captions.events = [];},
    r => {r.captions.events[0].text = 'Different words.';},
    r => {r.captions.events[0].language = '';},
    r => {r.captions.events[0].motion.verdict = 'not_checked';},
    r => {r.captions.events[0].motion.evidence = [];},
    r => {r.captions.semantic_break_review = 'not_checked';},
    r => {r.captions.glyph_review = 'not_checked';},
    r => {r.captions.motion_evidence = [];},
    r => {r.audio.cues = r.audio.cues.filter(cue => cue.component !== 'sfx');},
    r => {r.audio.cues[0].verdict = 'not_checked';},
    r => {r.audio.cues[0].evidence = [];},
    r => {delete r.audio.voice_over;}
  ];
  for (const mutate of mutations) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10/);
});
test('B10 native layout and issue closure are concrete requirements, without granting publication', () => {
  const mutations = [
    r => {r.native_layout.logical_canvas = [90, 160];},
    r => {r.native_layout.safe_areas = [];},
    r => {r.native_layout.safe_areas[0].width = 999;},
    r => {r.native_layout.method = 'not_checked';},
    r => {r.native_layout.evidence = [];},
    r => {r.issues = [{status: 'open', resolution: 'Still wrong.'}];},
    r => {r.issues = [{status: 'fixed', resolution: ''}];},
    r => {r.blocking_items = ['Arm contact is still wrong.'];}
  ];
  for (const mutate of mutations) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10/);
  const local = complete('B10'); local.delivery_classification = 'local_preview'; const result = checkCompleteness(local);
  assert.equal(result.delivery_status, 'local_preview_not_final'); assert.equal(result.release_ready, false); assert.equal(result.publication_authorized, false);
});

test('B10 portrait and localized captions use the same native evidence contract', () => {
  const report = complete('B10', (_kind, native) => {native.review.captions.events[0].language = 'zh-Hans';}, {ratio: '9:16', candidate: portrait, captionText: '再看一条，就睡。'});
  const result = checkCompleteness(report); assert.equal(result.ok, true); assert.equal(result.ratio, '9:16');
  const untouched = createCompletenessTemplate({style: 'B10', ratio: '9:16', media: portrait});
  assert.equal(untouched.delivery_classification, 'not_checked'); assert.equal(untouched.components.captions.verdict, 'not_checked'); assert.equal(untouched.style_specific_acceptance.verdict, 'not_checked');
});
test('B10 respects an actual explicit component waiver without treating no VO as that waiver', () => {
  const report = complete('B10');
  report.components.music = {verdict: 'user_waived', items: [], user_override: {kind: 'explicit_user_instruction', instruction: 'User explicitly asked for no music.', evidence: fileEvidence(authority)}};
  changeIndex(report, index => {
    const row = index.reports[0], review = JSON.parse(fs.readFileSync(row.review.file));
    review.audio.cues = review.audio.cues.filter(cue => cue.component !== 'music');
    for (const beat of review.semantic_beats) beat.audio_cue_ids = beat.audio_cue_ids.filter(id => id !== 'music-1');
    save(row.review.file, review); row.review = fileEvidence(row.review.file);
  });
  assert.equal(checkCompleteness(report).ok, true);
  report.components.music.user_override.kind = 'no_voice_over'; assert.throws(() => checkCompleteness(report), /explicit user instruction/);
});

test('B10 added narration requires actual instruction evidence and an aligned voice stem', () => {
  const addVoice = r => {
    r.audio.voice_over = true;
    r.audio.voice_override_user_instruction = 'Synthetic user instruction: add narration.';
    r.audio.voice_override_evidence = fileEvidence(voiceAuthority);
    r.audio.aligned_stems.push({...r.audio.aligned_stems[0], role: 'voice'});
  };
  assert.equal(checkCompleteness(complete('B10', (_kind, native) => addVoice(native.review))).ok, true);
  for (const mutate of [r => {r.audio.voice_override_user_instruction = '';}, r => {delete r.audio.voice_override_evidence;}, r => {r.audio.voice_override_evidence.sha256 = 'stale';}, r => {r.audio.aligned_stems = r.audio.aligned_stems.filter(stem => stem.role !== 'voice');}]) {
    assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => {addVoice(native.review); mutate(native.review);})), /B10/);
  }
});

test('B10 actual caption font, license, event font usage and rendered line count are required', () => {
  assert.equal(checkCompleteness(complete('B10', undefined, {captionText: 'One semantic line\nthen another.'})).ok, true);
  for (const mutate of [
    r => {r.captions.font_sources = [];},
    r => {r.captions.font_sources[0].sha256 = 'stale';},
    r => {Object.assign(r.captions.font_sources[0], fileEvidence(script));},
    r => {r.captions.font_sources[0].source = '';},
    r => {delete r.captions.font_sources[0].license_evidence;},
    r => {r.captions.events[0].font_ids = ['unused-font'];},
    r => {r.captions.maximum_lines = 3;},
    r => {r.captions.events[0].rendered_line_count = 3;},
    r => {r.captions.events[0].rendered_line_count = '1';}
  ]) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10/);
  assert.throws(() => checkCompleteness(complete('B10', undefined, {captionText: 'One\nTwo\nThree'})), /line limit/);
});

test('B10 contact inventory records actual contact time and state or a supported no-contact scope', () => {
  const noContact = r => {
    r.contacts = [];
    r.camera_review.shots[0].contact_ids = [];
    r.contact_review = {...r.contact_review, status: 'not_applicable', reason: 'Synthetic face close-up contains no visible contact or support boundary.'};
    for (const beat of r.semantic_beats) {beat.action = 'The head turns within the close-up.'; beat.consequence = 'The viewing direction changes.';}
  };
  assert.equal(checkCompleteness(complete('B10', (_kind, native) => noContact(native.review))).ok, true);
  for (const mutate of [
    r => {delete r.contact_review;},
    r => {r.contacts = [];},
    r => {r.contacts[0].contact_time = 2;},
    r => {r.contacts[0].before = '';},
    r => {r.contacts[0].evidence[0].start = .5;},
    r => {r.contacts[0].verdict = 'not_checked';},
    r => {r.contact_review.status = 'not_applicable'; r.contact_review.reason = 'No actual contact.';}
  ]) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10/);
  assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => {noContact(native.review); native.review.contact_review.reason = '';})), /reason/);
});

test('B10 ambience applicability uses the same actual SFX-plan and stems contract', () => {
  const ambience = r => {
    r.audio.ambience_review = {...r.audio.ambience_review, status: 'pass', cue_ids: ['sfx-1']};
    r.audio.aligned_stems.push({...r.audio.aligned_stems[0], role: 'ambience'});
  };
  assert.equal(checkCompleteness(complete('B10', (_kind, native) => ambience(native.review))).ok, true);
  for (const mutate of [r => {r.audio.ambience_review.cue_ids = ['unplanned-bed'];}, r => {r.audio.aligned_stems = r.audio.aligned_stems.filter(stem => stem.role !== 'ambience');}]) {
    assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => {ambience(native.review); mutate(native.review);})), /B10/);
  }
  assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => {native.review.audio.ambience_review.reason = '';})), /reason/);
});

test('B10 new mixes require actual aligned sound roles and final-output-bound measurements', () => {
  for (const mutate of [
    r => {r.audio.aligned_stems = [];},
    r => {r.audio.aligned_stems[0].start = .1;},
    r => {r.audio.aligned_stems[0].end = .5;},
    r => {r.audio.aligned_stems[0].sample_rate = 48000;},
    r => {Object.assign(r.audio.aligned_stems[0], fileEvidence(script));},
    r => {r.audio.stems_review = {...r.audio.stems_review, status: 'not_applicable', mode: 'preserved_original_mix', reason: 'Attempt to avoid exporting stems.'};},
    r => {r.audio.measurements = [];},
    r => {r.audio.measurements[0].output_sha256 = 'old-film';},
    r => {r.audio.measurements[0].source = 'source_stems_only';},
    r => {r.audio.measurements[0].sha256 = 'stale';},
    r => {r.audio.measurements[0].values.true_peak_dbtp = null;}
  ]) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10/);
});

test('B10 unchanged-original replay exception recomputes the actual audio fingerprint', () => {
  const fingerprint = file => {
    const run = spawnSync(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-i', file, '-map', '0:a:0', '-c:a', 'copy', '-f', 'hash', '-hash', 'sha256', '-'], {encoding: 'utf8'});
    assert.equal(run.status, 0, run.stderr); return run.stdout.trim().split('=')[1].toLowerCase();
  };
  const reuse = r => {
    const audioHash = fingerprint(r.output.file);
    r.audio.preservation_review = {...r.audio.preservation_review, status: 'pass'};
    r.audio.preserved_audio_fingerprints = [{source: fileEvidence(r.output.file), output_sha256: r.output.sha256, method: 'encoded_audio_payload_sha256', source_audio_sha256: audioHash, output_audio_sha256: audioHash, verdict: 'pass', observation: 'Synthetic same-file unchanged-audio replay fixture.'}];
    r.audio.stems_review = {...r.audio.stems_review, status: 'not_applicable', mode: 'preserved_original_mix', reason: 'Original encoded mix reused without edits; no editable-stem reproduction claimed.'};
    r.audio.aligned_stems = [];
  };
  const candidate = complete('B10', (_kind, native) => reuse(native.review));
  assert.equal(checkCompleteness(candidate).ok, true);
  for (const mutate of [
    r => {r.audio.preserved_audio_fingerprints = [];},
    r => {r.audio.preserved_audio_fingerprints[0].source_audio_sha256 = 'declared-but-not-real';},
    r => {r.audio.preserved_audio_fingerprints[0].source = fileEvidence(source);},
    r => {r.audio.preserved_audio_fingerprints[0].output_sha256 = 'old-output';},
    r => {r.audio.stems_review.mode = 'new_mix';},
    r => {r.audio.preservation_review.status = 'not_applicable';}
  ]) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => {reuse(native.review); mutate(native.review);})), /B10/);
});

// These synthetic records exercise evidence completeness, never actual gait quality.
function declareWalking(r) {
  const proof = {...r.performance_review.evidence[0]};
  const segment = (id, start, end) => ({
    id, start, end,
    support_transfer: 'Synthetic observation: the planted leg accepts weight before the trailing foot lifts.',
    foot_roll: 'Synthetic observation: the heel contacts, the sole supports weight, and the toe releases.',
    root_continuity: 'Synthetic observation: the pelvis advances continuously above the supporting foot without a root jump.',
    limb_naturalness: 'Synthetic observation: knees flex in stance, feet clear the floor, and arms counter-swing without a raised-arm hold.',
    start_stop: 'Synthetic observation: weight shifts before the first step and settles after the last step.',
    verdict: 'pass', evidence: [{...proof, start, end}]
  });
  r.locomotion_review = {status: 'pass', observation: 'Synthetic two-part walking inventory; not an aesthetic verdict.', evidence: [proof], segments: [segment('walk-out', 0, r.output.duration / 2), segment('walk-stop', r.output.duration / 2, r.output.duration)]};
}

test('B10 accepts supported no-walking scope and fully observed walking segments', () => {
  assert.equal(checkCompleteness(complete('B10')).ok, true);
  assert.equal(checkCompleteness(complete('B10', (_kind, native) => declareWalking(native.review))).ok, true);
  assert.equal(checkCompleteness(complete('B10', (_kind, native) => declareWalking(native.review), {ratio: '9:16', candidate: portrait})).ok, true);
});

test('B10 requires an actual performance review and phase observations for every event', () => {
  const mutations = [
    r => {delete r.performance_review;},
    r => {r.performance_review.status = 'not_checked';},
    r => {r.performance_review.status = 'not_applicable';},
    r => {r.performance_review.observation = 'pending';},
    r => {r.performance_review.events = [];},
    r => {r.performance_review.events[1].id = r.performance_review.events[0].id;},
    r => {r.performance_review.events[0].start = -.1;},
    r => {r.performance_review.events[1].end = 2;},
    r => {r.performance_review.events[0].verdict = 'not_checked';},
    ...['preparation', 'action', 'consequence', 'recovery'].map(field => r => {r.performance_review.events[0][field] = '';})
  ];
  for (const mutate of mutations) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10.*performance/);
});

test('B10 performance events must intersect every actual semantic beat', () => {
  const missingEnding = complete('B10', (_kind, native) => {native.review.performance_review.events.pop();});
  assert.throws(() => checkCompleteness(missingEnding), /beat rest missing actual performance event/);
  const resting = complete('B10', (_kind, native) => {
    const event = native.review.performance_review.events[1];
    event.action = 'The hand deliberately remains at rest while the actor watches the placed phone.';
    event.consequence = 'The unobstructed view lets the viewer register that the phone has been put down.';
    event.recovery = 'The settled wrist remains relaxed until the scene ends.';
  });
  assert.equal(checkCompleteness(resting).ok, true);
});

test('B10 performance review requires full-film and complete per-event original-speed evidence', () => {
  const mutations = [
    r => {r.performance_review.evidence = [];},
    r => {r.performance_review.evidence[0].end = .5;},
    r => {r.performance_review.evidence[0].speed = 2;},
    r => {r.performance_review.evidence[0].sha256 = 'stale';},
    r => {r.performance_review.events[0].evidence = [];},
    r => {r.performance_review.events[0].evidence[0].speed = 2;},
    r => {r.performance_review.events[0].evidence[0].start = .1;},
    r => {r.performance_review.events[1].evidence[0].end = .75;},
    r => {r.performance_review.events[0].evidence[0].start = .5; r.performance_review.events[0].evidence[0].end = 1;},
    r => {const row = r.performance_review.evidence[0]; r.performance_review.evidence = [{...row, end: .25}, {...row, start: .5}];}
  ];
  for (const mutate of mutations) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10.*performance/);
  const widerEvidence = complete('B10', (_kind, native) => {
    for (const event of native.review.performance_review.events) event.evidence = [{...native.review.performance_review.evidence[0]}];
  });
  assert.equal(checkCompleteness(widerEvidence).ok, true);
});

test('B10 no-walking exception needs actual whole-scope evidence, a reason and an empty inventory', () => {
  const mutations = [
    r => {delete r.locomotion_review;},
    r => {r.locomotion_review.reason = '';},
    r => {r.locomotion_review.reason = 'not_checked';},
    r => {r.locomotion_review.observation = 'pending';},
    r => {r.locomotion_review.evidence = [];},
    r => {r.locomotion_review.evidence[0].end = .5;},
    r => {delete r.locomotion_review.evidence[0].speed;},
    r => {delete r.locomotion_review.segments;},
    r => {r.locomotion_review.segments = [{id: 'hidden-walk'}];}
  ];
  for (const mutate of mutations) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10.*locomotion/);
});

test('B10 walking requires nonempty timed segments with every gait observation independently recorded', () => {
  const mutations = [
    r => {r.locomotion_review.status = 'not_checked';},
    r => {r.locomotion_review.segments = [];},
    r => {r.locomotion_review.segments[1].id = 'walk-out';},
    r => {r.locomotion_review.segments[0].end = r.locomotion_review.segments[0].start;},
    r => {r.locomotion_review.segments[1].end = 2;},
    r => {r.locomotion_review.segments[0].verdict = 'fail';},
    ...['support_transfer', 'foot_roll', 'root_continuity', 'limb_naturalness', 'start_stop'].map(field => r => {delete r.locomotion_review.segments[0][field];})
  ];
  for (const mutate of mutations) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => {declareWalking(native.review); mutate(native.review);})), /B10.*locomotion/);
});

test('B10 walking evidence covers each complete segment at original speed and matches the output', () => {
  const mutations = [
    r => {r.locomotion_review.evidence[0].end = .5;},
    r => {r.locomotion_review.evidence[0].speed = 2;},
    r => {r.locomotion_review.segments[0].evidence = [];},
    r => {r.locomotion_review.segments[0].evidence[0].start = .1;},
    r => {r.locomotion_review.segments[1].evidence[0].end = .75;},
    r => {r.locomotion_review.segments[1].evidence[0].speed = .5;},
    r => {r.locomotion_review.segments[1].evidence[0].sha256 = 'stale';},
    r => {Object.assign(r.locomotion_review.segments[0].evidence[0], fileEvidence(source));}
  ];
  for (const mutate of mutations) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => {declareWalking(native.review); mutate(native.review);})), /B10.*locomotion/);
});

test('B10 motivated shot inventory covers the complete output in either format', () => {
  const split = r => {
    const shot = r.camera_review.shots[0], half = r.output.duration / 2;
    r.camera_review.shots = [{...shot, id: 'contact-insert', end: half}, {...shot, id: 'result-hold', start: half, contact_ids: [], motivation: 'The result hold reveals the relaxed arm and returned phone.'}];
  };
  assert.equal(checkCompleteness(complete('B10', (_kind, native) => split(native.review))).ok, true);
  assert.equal(checkCompleteness(complete('B10', (_kind, native) => split(native.review), {ratio: '9:16', candidate: portrait})).ok, true);
});

test('B10 camera review cannot omit shots, motivation, readable detail or intersecting contacts', () => {
  for (const mutate of [
    r => {delete r.camera_review;},
    r => {r.camera_review.status = 'not_checked';},
    r => {r.camera_review.shots = [];},
    r => {r.camera_review.shots[0].verdict = 'fail';},
    r => {r.camera_review.shots[0].motivation = '';},
    r => {r.camera_review.shots[0].readable_detail = 'pending';},
    r => {r.camera_review.shots[0].contact_continuity = '';},
    r => {r.camera_review.shots[0].contact_ids = [];},
    r => {r.camera_review.shots[0].end = .5;},
    r => {const shot = r.camera_review.shots[0]; r.camera_review.shots.push({...shot, id: 'overlap'});}
  ]) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10.*camera/);
});

test('B10 camera evidence must match the output and cover the film and every complete shot at 1x', () => {
  for (const mutate of [
    r => {r.camera_review.evidence = [];},
    r => {r.camera_review.evidence[0].end = .5;},
    r => {r.camera_review.evidence[0].sha256 = 'stale';},
    r => {r.camera_review.shots[0].evidence[0].speed = 2;},
    r => {r.camera_review.shots[0].evidence[0].start = .1;},
    r => {Object.assign(r.camera_review.shots[0].evidence[0], fileEvidence(source));}
  ]) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10.*camera/);
});

test('B10 caption legibility uses actual phone viewport and visible glyph bounds with hierarchy observations', () => {
  for (const mutate of [
    r => {delete r.captions.readability_review;},
    r => {r.captions.readability_review.status = 'not_checked';},
    r => {r.captions.readability_review.viewport = {width: 1920, height: 1080};},
    r => {r.captions.readability_review.viewport = {width: 360, height: 640};},
    r => {r.captions.events[0].readability.verdict = 'fail';},
    r => {r.captions.events[0].readability.hierarchy = '';},
    r => {r.captions.events[0].readability.observation = 'not_checked';},
    r => {r.captions.events[0].readability.bounds = {font_size: 40};},
    r => {r.captions.events[0].readability.bounds.x = -1;},
    r => {r.captions.events[0].readability.bounds.width = 700;}
  ]) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10.*caption/);
});

test('B10 caption entry must finish before a finite readable settle and have complete current-output evidence', () => {
  for (const mutate of [
    r => {delete r.captions.events[0].motion.entry;},
    r => {r.captions.events[0].motion.settle.end = r.captions.events[0].motion.settle.start;},
    r => {r.captions.events[0].motion.settle.start = .1;},
    r => {r.captions.events[0].motion.entry.end = 2;},
    r => {r.captions.events[0].motion.evidence[0].end = .5;},
    r => {r.captions.readability_review.evidence[0].speed = .5;},
    r => {r.captions.events[0].readability.evidence[0].start = .1;},
    r => {r.captions.events[0].readability.evidence[0].sha256 = 'stale';}
  ]) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10.*caption/);
});

test('B10 an explicit no-caption instruction still waives caption-only review requirements', () => {
  const report = complete('B10');
  report.components.captions = {verdict: 'user_waived', items: [], user_override: {kind: 'explicit_user_instruction', instruction: 'Synthetic user instruction: no captions.', evidence: fileEvidence(authority)}};
  changeIndex(report, index => {
    const row = index.reports[0], review = JSON.parse(fs.readFileSync(row.review.file));
    review.captions = {events: []};
    for (const beat of review.semantic_beats) beat.caption_ids = [];
    save(row.review.file, review); row.review = fileEvidence(row.review.file);
  });
  assert.equal(checkCompleteness(report).ok, true);
});

function declareTimePassage(r) {
  const duration = r.output.duration, proof = {...r.performance_review.evidence[0]};
  r.time_passage_review = {status: 'pass', observation: 'Synthetic localized elapsed-time indicator and room-light response inventory; not a real film review.', evidence: [proof], segments: [{
    id: 'elapsed-interval', start: 0, end: duration,
    viewport: {...r.captions.readability_review.viewport},
    states: [{at: 0, text: '两', unit: '小时', bounds: {x: 20, y: 90, width: 100, height: 28}}, {at: duration, text: '三', unit: '小时', bounds: {x: 20, y: 90, width: 100, height: 28}}],
    legibility: 'Synthetic number and localized unit remain readable together at the declared phone viewport.',
    environment_correlation: 'Synthetic outside light changes during the elapsed interval.',
    consequence_correlation: 'Synthetic object state changes in step with the elapsed interval.',
    transition: {start: duration * .2, end: duration * .4, observation: 'Synthetic short transition finishes and the final state holds.'},
    overlap_review: 'Synthetic state content stays clear of the caption and hand-object contact.',
    verdict: 'pass', evidence: [{...proof}]
  }]};
}

test('B10 conditional time passage supports localized meaningful states and units in both formats', () => {
  assert.equal(checkCompleteness(complete('B10', (_kind, native) => declareTimePassage(native.review))).ok, true);
  assert.equal(checkCompleteness(complete('B10', (_kind, native) => declareTimePassage(native.review), {ratio: '9:16', candidate: portrait})).ok, true);
});

test('B10 no-time-passage exception requires an explicit inventory, reason and full-scope evidence', () => {
  for (const mutate of [
    r => {delete r.time_passage_review;},
    r => {r.time_passage_review.status = 'not_checked';},
    r => {r.time_passage_review.reason = '';},
    r => {delete r.time_passage_review.segments;},
    r => {r.time_passage_review.segments = [{id: 'undeclared-jump'}];},
    r => {r.time_passage_review.evidence[0].end = .5;},
    r => {r.time_passage_review.evidence[0].sha256 = 'stale';}
  ]) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => mutate(native.review))), /B10.*time-passage/);
});

test('B10 time passage needs legible states, units, correlated consequences and a finite unobstructed transition', () => {
  for (const mutate of [
    r => {r.time_passage_review.segments = [];},
    r => {r.time_passage_review.segments[0].verdict = 'fail';},
    r => {r.time_passage_review.segments[0].states.pop();},
    r => {r.time_passage_review.segments[0].states[0].unit = '';},
    r => {r.time_passage_review.segments[0].states[1].at = 0;},
    r => {r.time_passage_review.segments[0].states[0].bounds = {font_size: 28};},
    r => {r.time_passage_review.segments[0].environment_correlation = '';},
    r => {r.time_passage_review.segments[0].consequence_correlation = 'pending';},
    r => {r.time_passage_review.segments[0].overlap_review = '';},
    r => {r.time_passage_review.segments[0].transition.end = 2;},
    r => {r.time_passage_review.segments[0].transition.end = .2;}
  ]) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => {declareTimePassage(native.review); mutate(native.review);})), /B10.*time-passage/);
});

test('B10 time-passage evidence must cover full scope and each event at original speed without stale output links', () => {
  for (const mutate of [
    r => {r.time_passage_review.evidence[0].end = .5;},
    r => {r.time_passage_review.evidence[0].speed = 2;},
    r => {r.time_passage_review.segments[0].evidence = [];},
    r => {r.time_passage_review.segments[0].evidence[0].start = .1;},
    r => {r.time_passage_review.segments[0].evidence[0].sha256 = 'stale';},
    r => {Object.assign(r.time_passage_review.segments[0].evidence[0], fileEvidence(source));}
  ]) assert.throws(() => checkCompleteness(complete('B10', (_kind, native) => {declareTimePassage(native.review); mutate(native.review);})), /B10.*time-passage/);
});
