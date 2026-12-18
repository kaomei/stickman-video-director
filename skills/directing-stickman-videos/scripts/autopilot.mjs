#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {ROOT, STYLES, FFMPEG, FFPROBE, run, probe, loadProject, outputDir, save, json, hashFile, sha, groupWords} from './autopilot-core.mjs';
import {BRIAN} from './b4-runtime.mjs';
import {B4_HOOK, B4_PORTRAIT} from './b4-opening.mjs';
import {installedWorkflow, workflowHint, checkB4InstalledSamples} from './b-style-workflow.mjs';
import {canonicalJson} from './canonical-json.mjs';

const [command, ...args] = process.argv.slice(2);
const option = (flag, fallback) => args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback;
async function main() {
  if (command==='simulate') {
    const {simulate}=await import('./b-simulation.mjs');
    console.log(JSON.stringify(simulate(args[0],{style:option('--style'),ratio:option('--ratio'),script:option('--script'),request:option('--request')}),null,2));
    return;
  }
  if (command==='caption-check') {
    const {checkCaptions}=await import('./b-caption-check.mjs');
    console.log(JSON.stringify(checkCaptions({style:option('--style'),ratio:option('--ratio'),media:option('--media'),
      script:option('--script'),cues:option('--cues'),words:option('--words'),output:option('--output')}),null,2));
    return;
  }
  if (args[0] && ['approve','render','deliver','preview','validate','proposal','keyposes','test-review'].includes(command)) {
    const {testRoot,testState}=await import('./b-simulation.mjs');
    const dir=testRoot(args[0]);
    if(dir) {
      if (['approve','render','deliver'].includes(command)) throw Error('Simulation supports local previews only. No real approval, full render or delivery');
      const file=path.join(dir,'project.json');
      const p=fs.existsSync(file)?json(file):null;
      testState(dir,p && ['B1','B2','B3','B4','B8'].includes(p.style)?p:null);
    }
  }
  // B8 owns drawn-cel production; never alias it to the generic still-image painter.
  const b8Commands=['doctor','init','proposal','keyposes','prompts','bind-art','validate','approve','test-review','preview','render','deliver','demo'];
  let b8Project=false;
  if (args[0] && ['proposal','keyposes','prompts','bind-art','validate','approve','test-review','preview','render','deliver'].includes(command)) {
    const candidate=path.resolve(args[0]);
    if (fs.existsSync(candidate)) { const file=fs.statSync(candidate).isDirectory()?path.join(candidate,'project.json'):candidate; if(fs.existsSync(file)) b8Project=json(file).style==='B8'; }
  }
  if ((option('--style')==='B8' && b8Commands.includes(command)) || b8Project) {
    const {runB8}=await import('./b8-workflow.mjs');process.exitCode=runB8(command,args);return;
  }
  if (command === 'verify-delivery') {
    const {verifyDelivery}=await import('./b-delivery-check.mjs');
    for (const flag of ['--style','--ratio','--media','--scope','--report','--comparison','--project']) {
      if (args.includes(flag) && (!option(flag) || option(flag).startsWith('--'))) throw Error('Missing value for '+flag);
    }
    console.log(JSON.stringify(verifyDelivery({style:option('--style'),ratio:option('--ratio'),media:option('--media'),
      scope:option('--scope'),report:option('--report'),comparison:option('--comparison'),project:option('--project'),
      strictB5:args.includes('--strict-b5')}),null,2));
  } else if (command === 'record-art' || command === 'verify-art') {
    const {recordArt,verifyArt}=await import('./b-art-result.mjs');
    const cast=args.flatMap((v,i)=>v==='--character'?[args[i+1]]:[]);
    const opts={project:option('--project'),brief:option('--brief'),receipt:option('--receipt'),
      image:option('--image'),prepared:args.includes('--prepared')?option('--prepared'):undefined,tool:option('--tool'),resultId:option('--result-id'),
      style:option('--style'),asset:option('--asset'),cast};
    if(command==='verify-art')opts.forLayer=args.includes('--for-layer');
    if(args.includes('--prepared') && (!opts.prepared || opts.prepared.startsWith('--') || command!=='record-art'))throw Error('Use record-art --prepared READY.png');
    for (const k of ['project','receipt','image','style','asset',...(command==='record-art'?['brief','tool','resultId']:[])])
      if(!opts[k] || opts[k].startsWith('--'))throw Error('Missing value for '+k);
    console.log(JSON.stringify(command==='record-art'?recordArt(opts):verifyArt(opts),null,2));
  } else if (command === 'art-brief') {
    const {artBrief}=await import('./b-art-direction.mjs');
    const prompt=option('--prompt-file') ? fs.readFileSync(option('--prompt-file'),'utf8') : option('--prompt');
    const references=args.flatMap((flag,i)=>flag==='--reference'?[args[i+1]]:[]);
    console.log(JSON.stringify(artBrief({style:option('--style'),asset:option('--asset'),prompt,references,suggest:true}),null,2));
  } else if (command === 'style-check') {
    const {styleCheck} = await import('./b-style-check.mjs');
    for (const flag of ['--style', '--ratio', '--media', '--output', '--beats']) {
      if (args.includes(flag) && (!option(flag) || option(flag).startsWith('--'))) throw Error('Missing value for ' + flag);
    }
    console.log(JSON.stringify(styleCheck({beats: args.includes('--beats')?option('--beats'):undefined, style: option('--style'), ratio: option('--ratio'), media: option('--media'), output: option('--output')}), null, 2));
  } else if (command === 'workflow') {
    console.log(JSON.stringify(installedWorkflow({style: option('--style'), ratio: option('--ratio', '16:9'), project: option('--project')}), null, 2));
  } else if (command === 'doctor') {
    const checks = {node: Number(process.versions.node.split('.')[0]) >= 20};
    for (const [name, exe] of [['ffmpeg', FFMPEG], ['ffprobe', FFPROBE]]) try { run(exe, ['-version']); checks[name] = true; } catch { checks[name] = false; }
    try { await import('@napi-rs/canvas'); checks.canvas = true; } catch { checks.canvas = false; }
    try { await import('sharp'); checks.sharp = true; } catch { checks.sharp = false; }
    checks.fonts = ['Caveat.ttf', 'NotoSans.ttf', 'Nunito.ttf'].every(f => { const file = path.join(ROOT, 'assets/fonts', f); return fs.existsSync(file) && fs.statSync(file).size > 10000; });
    checks.b4_hook_font = fs.existsSync(path.join(ROOT, 'assets/fonts/Nunito.ttf')) && hashFile(path.join(ROOT, 'assets/fonts/Nunito.ttf')) === B4_HOOK.font_sha256;
    if (option('--style') === 'B4') {
      try { checks.b4_approved_effect_samples = checkB4InstalledSamples(); } catch { checks.b4_approved_effect_samples = false; }
    }
    if (option('--style') === 'B6') {
      const r = spawnSync(option('--python', process.env.B6_PYTHON || 'python3'), ['-c', 'import sys,numpy,PIL,cv2; assert sys.version_info >= (3,9); print("ok")'], {encoding: 'utf8'});
      checks.b6_python_paint_dependencies = r.status === 0;
      const {checkPublicCaptionFont} = await import('./b6-fonts.mjs');
      try { checks.b6_public_caption_font = checkPublicCaptionFont(ROOT).ok; } catch { checks.b6_public_caption_font = false; }
      const {checkPack} = await import('./b6-dynamic-meme.mjs');
      try { checks.b6_complete_pack = checkPack().ok; } catch { checks.b6_complete_pack = false; }
    }
    console.log(JSON.stringify({checks, ...(!checks.canvas || !checks.sharp ? {setup: 'From this Skill directory with Node 20+ run npm ci --prefer-offline --no-audit, then repeat doctor. Installation may need network access.'} : {}), gemini_key_present: Boolean(process.env.GEMINI_API_KEY), network_checked: false, note: 'Key presence is not quota/billing verification'}, null, 2));
    if (Object.values(checks).some(v => !v)) process.exitCode = 1;
  } else if (command === 'probe') console.log(JSON.stringify(probe(path.resolve(args[0])), null, 2));
  else if (command === 'init') {
    if (!args[0]) throw new Error('Project directory required');
    const style = option('--style', 'B1');
    if (style === 'B6') { const {initB6} = await import('./b6-dynamic-meme.mjs'); const result = initB6(args[0], option('--ratio'), option('--example')); console.log(JSON.stringify({...result, next_workflow: workflowHint(style, option('--ratio'))})); return; }
    if (style === 'B5') {
      if (args.includes('--ratio')) throw new Error('B5 init has no ratio conversion; author native scene/config.json and scene code, then use workflow --style B5 --ratio 16:9 or 9:16');
      const {initB5} = await import('./character-explainer.mjs');
      console.log(JSON.stringify({...initB5(args[0]), next_workflow: workflowHint(style)})); return;
    }
    if (!STYLES.includes(style)) throw new Error('Choose style B1, B2, B3, B4, B5 or B6');
    const ratio = option('--ratio', '16:9');
    if (!['16:9', '9:16'].includes(ratio)) throw new Error('B1–B4 init requires --ratio 16:9 or 9:16; use separate projects for both native formats');
    const dir = path.resolve(args[0]); if (fs.existsSync(dir)) throw new Error('Project directory already exists; will not overwrite');
    if (dir.startsWith(ROOT + path.sep)) throw new Error('Create projects outside the installed Skill');
    fs.mkdirSync(dir, {recursive: true});
    save(path.join(dir, 'project.json'), {version: 1, style, captionProfile: 'sample-v2', width: ratio === '9:16' ? 720 : 1280, height: ratio === '9:16' ? 1280 : 720, fps: 30, voice: {path: 'narration.wav', lead: 0, tail: 0, ...(style === 'B4' ? BRIAN : {})}, captions: [], shots: [], sfx: [], ...(['B1', 'B2', 'B3'].includes(style) ? {reference_review: {author_id: '', capability: {mode: 'sample_target', environment: '', limitations: []}}} : {}), ...(style === 'B3' ? {television: {enabled: true, intensity: 0.37}} : {}), ...(style === 'B4' ? {ambience: [], dialogue: [], audio_cuts: [], picture_motion: {author_id: '', shots: []}, opening: {version: 1, preset: ratio === '9:16' ? B4_PORTRAIT.id : B4_HOOK.id, shadow: '', setup: '', payoff: '', picture: {before: '', after: '', meaning: '', region: {}}}} : {})});
    console.log(JSON.stringify({project: path.join(dir, 'project.json'), word_cue_guide:['B1','B2'].includes(style)?path.join(ROOT,'references/b-style-check.md'):undefined, stage: 'scaffold; add approved narration, aligned captions and authored native scenes before rendering', next_workflow: workflowHint(style, ratio)}));
  } else if (command === 'captions') {
    if (!args[0] || !args[1]) throw new Error('Aligned word input and output file required');
    if (fs.existsSync(args[1])) throw new Error('Caption output exists; will not overwrite');
    save(args[1], groupWords(json(args[0]), Number(option('--lead', 0))));
    console.log(JSON.stringify({output: path.resolve(args[1])}));
  } else if (['validate', 'preview', 'approve', 'render', 'accept-text', 'accept-picture', 'accept-visual', 'review-pack', 'check-review', 'draft', 'preflight', 'plan-iteration'].includes(command)) {
    const possibleProject = args[0] && path.resolve(args[0]);
    const possibleB6 = possibleProject && (fs.statSync(possibleProject).isDirectory() ? path.join(possibleProject, 'project.json') : possibleProject);
    if (possibleB6 && json(possibleB6).style === 'B6') { const {runB6} = await import('./b6-dynamic-meme.mjs'); console.log(JSON.stringify(await runB6(command, args), null, 2)); return; }
    if (['draft', 'preflight', 'plan-iteration'].includes(command)) throw new Error('Fast iteration commands apply to the B6 production renderer only');
    if (['review-pack', 'check-review'].includes(command)) throw new Error('Motion review commands currently apply to the B6 production renderer only');
    if (args[0] && json(path.resolve(args[0])).style === 'B5') throw new Error('B5 uses the code-authored route: node scripts/character-explainer.mjs --help; not the B1–B4 manifest renderer');
    const scoped = command === 'preview' || command === 'validate' && args.includes('--seconds');
    const seconds = scoped ? Number(option('--seconds', 20)) : undefined;
    if (scoped && (!Number.isFinite(seconds) || seconds <= 0 || seconds > 60)) throw new Error('Preview length must be greater than 0 and at most 60 seconds');
    let p;
    if (command !== 'approve') p = loadProject(args[0], scoped ? {seconds} : {});
    if (command === 'validate') {
      const {painter} = await import('./autopilot-render.mjs'); const draw = await painter(p, {boundedAssets: true});
      for (const cue of p.captions) {
        const time = Math.min(p.rangeEnd - 0.001, (cue.start + cue.end) / 2);
        await draw.prepare([time]);
        draw(time);
      }
      const picture = p.style === 'B4' ? await painter(p, {pictureOnly: true, boundedAssets: true}) : undefined;
      const opening_visual = p.style === 'B4' ? await (await import('./b4-opening-visual-check.mjs')).checkB4OpeningPaint(p, {draw, picture}) : undefined;
      const typography = p.style === 'B4' ? await (await import('./b4-typography-review.mjs')).checkB4TypographyPaintAsync(p, {draw}) : undefined;
      const picture_motion = p.style === 'B4' ? await (await import('./b4-picture-review.mjs')).checkB4PicturePaintAsync(p, {draw, picture}) : undefined;
      const portrait = await (await import('./b-style-portrait-paint.mjs')).checkBStylePortraitPaint(p, draw);
      const b3_semantics = p.style === 'B3' ? (await import('./b3-semantic-motion.mjs')).planB3Semantics(p) : undefined;
      console.log(JSON.stringify({word_cue_review:p.word_cue_review,typography, ...(picture_motion ? {picture_motion} : {}), ...(portrait ? {portrait} : {}), ...(b3_semantics ? {b3_semantics} : {}), valid: true, ...(['B1', 'B2', 'B3', 'B4'].includes(p.style) ? {status: 'technical_only', visual_acceptance: 'not_reviewed', delivery_ready: false} : {}), fingerprint: p.fingerprint, duration: p.duration, checked_seconds: p.rangeEnd, shots: p.shots.length, ...(opening_visual ? {opening_visual} : {})})); return;
    }
    const base = p?.base ?? path.dirname(fs.realpathSync(path.resolve(args[0])));
    const out = outputDir(p ?? {base, inputs: []}), approvalPath = path.join(out, 'approval.json'), reportPath = path.join(out, 'preview-report.json');
    if (command === 'accept-visual') {
      if (!['B1', 'B2', 'B3'].includes(p.style)) throw new Error('accept-visual is the B1/B2/B3 sample-effect review gate');
      if (!option('--review')) throw new Error('accept-visual requires --review REVIEW_JSON');
      const reviewFile = fs.realpathSync(path.resolve(option('--review'))), filmReport = json(path.join(out, 'film-report.json'));
      if (filmReport.fingerprint !== p.fingerprint || filmReport.output !== path.join(out, 'film.mp4') || hashFile(filmReport.output) !== filmReport.output_sha256) throw new Error('Film changed; render current reference evidence again');
      const acceptance = await (await import('./b-style-reference-review.mjs')).verifyBStyleReferenceReview(p, {file: filmReport.output, evidenceDir: path.join(out, 'film-reference'), reviewFile, projectFingerprint: p.fingerprint, ffmpeg: FFMPEG, ffprobe: FFPROBE});
      const acceptedPath = path.join(out, 'film-reference-acceptance.json'); save(acceptedPath, acceptance);
      console.log(JSON.stringify({reference_acceptance: acceptedPath, ...acceptance})); return;
    }
    if (command === 'accept-text') {
      if (p.style !== 'B4') throw new Error('accept-text is the B4 typography review gate');
      if (!option('--review')) throw new Error('accept-text requires --review REVIEW_JSON');
      const reviewFile = fs.realpathSync(path.resolve(option('--review')));
      const filmReport = json(path.join(out, 'film-report.json'));
      if (filmReport.fingerprint !== p.fingerprint || filmReport.output !== path.join(out, 'film.mp4') || hashFile(filmReport.output) !== filmReport.output_sha256) throw new Error('Film changed; render current evidence again');
      const {painter} = await import('./autopilot-render.mjs');
      const acceptance = await (await import('./b4-typography-review.mjs')).verifyB4TypographyReview(p, {file: filmReport.output, draw: await painter(p, {boundedAssets: true}), evidenceDir: path.join(out, 'film-typography'), reviewFile, projectFingerprint: p.fingerprint, ffmpeg: FFMPEG, ffprobe: FFPROBE});
      const acceptedPath = path.join(out, 'film-typography-acceptance.json'); save(acceptedPath, acceptance);
      console.log(JSON.stringify({typography_acceptance: acceptedPath, scope: 'typography only; other visual/audio and user acceptance remain required'})); return;
    }
    if (command === 'accept-picture') {
      if (p.style !== 'B4') throw new Error('accept-picture is the B4 picture animation review gate');
      if (!option('--review')) throw new Error('accept-picture requires --review REVIEW_JSON');
      const reviewFile = fs.realpathSync(path.resolve(option('--review'))), filmReport = json(path.join(out, 'film-report.json'));
      if (filmReport.fingerprint !== p.fingerprint || filmReport.output !== path.join(out, 'film.mp4') || hashFile(filmReport.output) !== filmReport.output_sha256) throw new Error('Film changed; render current picture evidence again');
      const {painter} = await import('./autopilot-render.mjs');
      const acceptance = await (await import('./b4-picture-review.mjs')).verifyB4PictureReview(p, {file: filmReport.output, draw: await painter(p, {boundedAssets: true}), picture: await painter(p, {pictureOnly: true, boundedAssets: true}), evidenceDir: path.join(out, 'film-picture'), reviewFile, projectFingerprint: p.fingerprint, ffmpeg: FFMPEG, ffprobe: FFPROBE});
      const acceptedPath = path.join(out, 'film-picture-acceptance.json'); save(acceptedPath, acceptance);
      console.log(JSON.stringify({picture_acceptance: acceptedPath, ...acceptance})); return;
    }
    let report, reviewed, textAcceptance, textReviewFile, pictureAcceptance, pictureReviewFile, referenceAcceptance, visualReviewFile;
    if (command === 'approve' || command === 'render') {
      if (command === 'render' && (!fs.existsSync(approvalPath) || !fs.existsSync(reportPath))) throw new Error('Full production requires user-approved preview');
      if (!fs.existsSync(reportPath)) throw new Error('Render and review a preview first');
      report = json(reportPath);
      const error = command === 'render' ? 'Approval invalidated; preview and user approval required again' : 'Preview changed; render/review it again';
      if (!Number.isFinite(report.preview_seconds) || report.preview_seconds <= 0 || report.preview_seconds > 60) throw new Error(error);
      reviewed = loadProject(args[0], {seconds: report.preview_seconds});
      outputDir(reviewed);
      if (report.fingerprint !== reviewed.fingerprint || report.output !== path.join(out, 'preview.mp4') || !fs.existsSync(report.output) || hashFile(report.output) !== report.output_sha256) throw new Error(error);
      if (['B1', 'B2', 'B3'].includes(reviewed.style)) {
        visualReviewFile = command === 'approve' ? option('--visual-review') : json(approvalPath).visual_review_file;
        if (!visualReviewFile) throw new Error('B1/B2/B3 preview requires independent sample-effect review: approve --visual-review REVIEW_JSON');
        visualReviewFile = fs.realpathSync(path.resolve(visualReviewFile));
        if (command === 'render') {
          const a = json(approvalPath);
          const semantic = a.visual_review_hash_schema === 'canonical-json-v1' && a.visual_review_semantic_sha256 === sha(canonicalJson(json(visualReviewFile)));
          // Old approvals contain only a byte hash; never infer their old JSON
          // content after a change. Unknown/incomplete hash schemas fail closed.
          const legacy = a.visual_review_hash_schema === undefined && a.visual_review_semantic_sha256 === undefined && hashFile(visualReviewFile) === a.visual_review_sha256;
          if (!semantic && !legacy) throw new Error('Sample-effect review changed; review and approve current preview again');
        }
        referenceAcceptance = await (await import('./b-style-reference-review.mjs')).verifyBStyleReferenceReview(reviewed, {file: report.output, evidenceDir: path.join(out, 'preview-reference'), reviewFile: visualReviewFile, projectFingerprint: reviewed.fingerprint, ffmpeg: FFMPEG, ffprobe: FFPROBE});
      }
      if (reviewed.style === 'B4' && report.opening_audio?.status !== 'diagnostic_pass' &&
        !(typeof reviewed.opening_audio_override === 'string' && reviewed.opening_audio_override.trim())) throw new Error('B4 opening audio needs review; repair it or record a story-motivated opening_audio_override before approval');
      if (reviewed.style === 'B4') {
        if (report.opening_visual?.output_sha256 !== report.output_sha256 || !['diagnostic_pass', 'user_exception'].includes(report.opening_visual?.status)) throw new Error('B4 opening visual evidence missing; render and review the current preview again');
        const {painter} = await import('./autopilot-render.mjs');
        // Recheck the actual MP4; an edited report must not waive the gate.
        await (await import('./b4-opening-visual-check.mjs')).checkB4OpeningFile(reviewed, report.output, {draw: await painter(reviewed, {boundedAssets: true}), picture: await painter(reviewed, {pictureOnly: true, boundedAssets: true})});
        textReviewFile = command === 'approve' ? option('--text-review') : json(approvalPath).text_review_file;
        if (!textReviewFile) throw new Error('B4 preview requires independent typography review: approve --text-review REVIEW_JSON');
        textReviewFile = fs.realpathSync(path.resolve(textReviewFile));
        if (command === 'render' && hashFile(textReviewFile) !== json(approvalPath).text_review_sha256) throw new Error('Typography review changed; review and approve current preview again');
        textAcceptance = await (await import('./b4-typography-review.mjs')).verifyB4TypographyReview(reviewed, {file: report.output, draw: await painter(reviewed, {boundedAssets: true}), evidenceDir: path.join(out, 'preview-typography'), reviewFile: textReviewFile, projectFingerprint: reviewed.fingerprint, ffmpeg: FFMPEG, ffprobe: FFPROBE});
        pictureReviewFile = command === 'approve' ? option('--picture-review') : json(approvalPath).picture_review_file;
        if (!pictureReviewFile) throw new Error('B4 preview requires independent picture animation review: approve --picture-review REVIEW_JSON');
        pictureReviewFile = fs.realpathSync(path.resolve(pictureReviewFile));
        if (command === 'render' && hashFile(pictureReviewFile) !== json(approvalPath).picture_review_sha256) throw new Error('Picture animation review changed; review and approve current preview again');
        pictureAcceptance = await (await import('./b4-picture-review.mjs')).verifyB4PictureReview(reviewed, {file: report.output, draw: await painter(reviewed, {boundedAssets: true}), picture: await painter(reviewed, {pictureOnly: true, boundedAssets: true}), evidenceDir: path.join(out, 'preview-picture'), reviewFile: pictureReviewFile, projectFingerprint: reviewed.fingerprint, ffmpeg: FFMPEG, ffprobe: FFPROBE});
      }
    }
    if (command === 'approve') {
      const note = option('--note', ''); if (!note.trim()) throw new Error('A note recording genuine user approval is required');
      save(approvalPath, {...(referenceAcceptance ? {visual_review_file: visualReviewFile, visual_review_sha256: hashFile(visualReviewFile), visual_review_hash_schema: 'canonical-json-v1', visual_review_semantic_sha256: sha(canonicalJson(json(visualReviewFile))), reference_acceptance: referenceAcceptance} : {}), ...(textAcceptance ? {text_review_file: textReviewFile, text_review_sha256: hashFile(textReviewFile), typography_acceptance: textAcceptance} : {}), ...(pictureAcceptance ? {picture_review_file: pictureReviewFile, picture_review_sha256: hashFile(pictureReviewFile), picture_acceptance: pictureAcceptance} : {}), preview_fingerprint: reviewed.fingerprint, preview_seconds: report.preview_seconds, preview_sha256: report.output_sha256, note, approved_at: new Date().toISOString()});
      console.log(JSON.stringify({approval: approvalPath})); return;
    }
    if (command === 'render') {
      const a = json(approvalPath);
      if (a.preview_fingerprint !== reviewed.fingerprint || a.preview_seconds !== report.preview_seconds || a.preview_sha256 !== report.output_sha256) throw new Error('Approval invalidated; preview and user approval required again');
    }
    const {render} = await import('./autopilot-render.mjs'); console.log(JSON.stringify(await render(p, {full: command === 'render', seconds, replace: args.includes('--replace')}), null, 2));
  } else throw new Error('Commands: simulate NEW_DIR --style B1..B10 --ratio R --script FILE | caption-check --style B1..B10 --ratio R --script FILE --cues JSON --media FILE --output DIR [--words JSON] | style-check --style B1..B10 --ratio 16:9|9:16 [--media FILE --output DIR] | workflow --style B1..B6 [--ratio 16:9|9:16] [--project PATH] | doctor | probe FILE | init DIR | preflight B6_PROJECT --ratio R | draft B6_PROJECT --ratio R --trusted-code [--draft-scale 0.5|0.75] [--output PATH] | plan-iteration B6_PROJECT --ratio R --report FILE | review-pack B6_PROJECT --ratio R --report FILE --output outputs/review | check-review B6_PROJECT --ratio R --review FILE | captions WORDS OUTPUT [--lead N] | validate PROJECT [--seconds N] | preview PROJECT [--seconds N] [--replace] | approve PROJECT --note TEXT [--visual-review REVIEW_JSON] [--text-review REVIEW_JSON] [--picture-review REVIEW_JSON] | render PROJECT [--replace] | accept-text PROJECT --review REVIEW_JSON | accept-picture PROJECT --review REVIEW_JSON | accept-visual PROJECT --review REVIEW_JSON');
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
