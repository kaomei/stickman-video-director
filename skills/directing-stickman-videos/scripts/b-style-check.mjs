// Offline style routing and evidence only. Never approves artwork or edits projects.
import {captionProfile} from './b-caption-check.mjs';
import {acting,parseTimes,sampleActions} from './b-action-review.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {inspectEdges,lightingReview} from './b3-edge-study.mjs';
import {ROOT, FFMPEG, probe, hashFile, run} from './autopilot-core.mjs';
export function verifyReference(ref) {
  const file = path.resolve(ROOT, ref.file);
  if (!file.startsWith(path.join(ROOT, 'assets') + path.sep) || !fs.existsSync(file) || hashFile(file) !== ref.sha256)
    throw Error('Missing or changed style reference: ' + ref.file);
  return {...ref, file};
}
export {video as inspectVideo};
import {createHash} from 'node:crypto';
export function comparisonInputs({style,ratio,checks,references,artwork}) {
  const anchors=[...references,...artwork].map(({sha256,role,ratio,scope})=>({sha256,role,ratio,scope}));
  return createHash('sha256').update(JSON.stringify({style,ratio,checks,anchors})).digest('hex');
}
function video(file) {
  const data = probe(file);
  const v = data.streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const duration = Number(v?.duration || data.format.duration);
  if (!v || !(duration > 0) || !Number.isFinite(duration)) throw Error('Expected a timed video');
  let {width, height} = v;
  if (Math.abs(v.side_data_list?.find(s => s.rotation)?.rotation || 0) % 180 === 90) [width, height] = [height, width];
  return {file, duration, width, height, audio: data.streams.some(s => s.codec_type === 'audio')};
}
function strip(v, dest, ratio) {
  const [w, h] = ratio === '16:9' ? [320,180] : [180,320];
  run(FFMPEG, ['-v','error','-i',v.file,'-an','-vf',
    ['fps=' + 6 / v.duration, 'scale=' + w + ':' + h + ':force_original_aspect_ratio=decrease',
     'pad=' + w + ':' + h + ':(ow-iw)/2:(oh-ih)/2','setsar=1','tile=6x1:padding=2'].join(','),
    '-frames:v','1','-q:v','2',dest]);
  if (!fs.existsSync(dest)) throw Error('Unable to sample video: ' + v.file);
}
// Exclude subtitle band. Report persistent surrounding scenery separately from
// activity within the shot. Low variation can be intentional, e.g. a whiteboard.
export function scenery(v) {
  const w = 48, h = 30, n = w * h;
  const result = spawnSync(FFMPEG, ['-v','error','-i',v.file,'-an','-vf',
    'fps=' + 20 / v.duration + ',scale=48:36:flags=area,crop=48:30:0:0,format=gray',
    '-frames:v','20','-f','rawvideo','-']);
  const data = result.stdout;
  if (result.status || !data || data.length < n*2) throw Error('Unable to inspect decoded scene changes');
  let steady = 0, total = 0, stillPairs = 0;
  for (let i=0; i<n; ++i) {
    if (i >= 7*w && i % w >= 10 && i % w < 38) continue;
    let match = 0, frames = 0;
    for (let j=i+n; j<data.length; j+=n) {
      ++frames;
      if (Math.abs(data[j]-data[i]) < 12) ++match;
    }
    if (match >= .75*frames) ++steady;
    ++total;
  }
  for (let j=n; j+n<=data.length; j+=n) {
    let diff = 0;
    for (let i=j; i<j+n; ++i) diff += Math.abs(data[i]-data[i-n]);
    if (diff < 1.2*n) ++stillPairs;
  }
  return {persistent_surround_fraction: +(steady/total).toFixed(3), low_change_pairs: stillPairs, samples: data.length/n};
}
export function styleCheck({style, ratio, media, output, beats}) {
  const performance=acting(style);
  if(beats!=null && !(performance&&media&&output))throw Error('--beats requires a performance style, --media and --output');
  const profiles = JSON.parse(fs.readFileSync(path.join(ROOT, 'references/b-style-profiles.json'), 'utf8'));
  if (!Object.hasOwn(profiles,style) || !['16:9','9:16'].includes(ratio))
    throw Error('Choose B1–B10 and an explicit 16:9 or 9:16 ratio');
  if (output && !media) throw Error('Use --output only with --media');
  const {references, artwork = [], guides, ...checks} = profiles[style];
  if (!['characters','code','check'].every(k=>checks.source_policy?.[k]?.trim()))
    throw Error('Missing source policy for '+style);
  checks.captions=captionProfile(style,ratio);
  if(performance)checks.performance=performance;
  const anchors = artwork.map(verifyReference);
  if (checks.style_lock) verifyReference(checks.style_lock);
  const documents = guides.map(name => fs.realpathSync(path.join(ROOT, 'references', name)));
  const compareAcross = ['B3','B6','B8'].includes(style);
  const refs = references.map(verifyReference).map(ref => ({...ref,
    scope: ref.ratio === ratio ? 'native' : compareAcross ? 'lighting, drawing and acting only' : 'style and acting only'}));
  const native = refs.filter(r => r.ratio === ratio);
  const report = {style, ratio, checks, references: refs, artwork: anchors, documents, warnings: [], visual_acceptance:'not_reviewed',
    delivery_ready:false, next:'Inspect actual poses, motion, timed captions and audio against the references at normal speed.'};
  const study=checks.study;
  const points=study?.variants?.filter(p=>p.ratio===ratio) ?? [study];
  if (!points.length || !study?.appearance || !study?.action) throw Error('Missing style study for '+style);
  report.study_frames=points.map(point=>{
    const ref=refs.find(a=>a.file===path.join(ROOT,point.source));
    if (!ref || !point.times?.length || !point.times.every(t=>Number.isFinite(t)&&t>=0))
      throw Error('Study must use a checked film and valid times for '+style);
    return {file:ref.file,scope:ref.scope,times:point.times,source_sha256:ref.sha256};
  });
  if (!native.length) report.warnings.push('No native reference. Design for this canvas and inspect safe areas manually.');
  if (style === 'B5') report.next = 'Compare Mei relay, CrazyMei and Spider. In one normal-speed review with sound inspect rest, word gesture and return on the actual presenter. Record a short note.';
  if (style === 'B3') {
    report.next = 'Inspect the original if privately available, both public films for light and the native sample for layout. Compare decoded frames at 100% and play the movie at phone size with sound.';
  }
  if(performance||style==='B4')report.documents.push(path.join(ROOT,'references/b-story-transfer.md'));
  if(style==='B4')report.next='Keep the poster separate. Check the cut into the first narrative illustration and the first body cue. '+report.next;
  if(performance){
    report.documents.push(path.join(ROOT,'references/b-action-review.md'));
    report.next=performance.direction+' '+report.next;
  }
  report.inputs_sha256=comparisonInputs(report);
  const cli=[process.execPath,path.join(ROOT,'scripts/autopilot.mjs')];
  const flags=['--style',style,'--ratio',ratio];
  const projectArgs=['B6','B8','B9'].includes(style)?['--project','<CURRENT_PROJECT_DIR>']:[];
  const target=media?fs.realpathSync(media):'<ENCODED_MP4>';
  report.caption_guide=fs.realpathSync(path.join(ROOT,'references/b-caption-simulation.md'));
  report.delivery={
    captions:[...cli,'caption-check',...flags,'--media',target,'--script','<CURRENT_TEXT_FILE>','--cues','<CAPTION_PLAN_JSON>','--output','<NEW_CAPTION_DIR>'],
    compare:[...cli,'style-check',...flags,'--media',target,'--output','<NEW_DIRECTORY>'],
    verify:[...cli,'verify-delivery',...flags,'--media',target,'--scope','<local_preview|final_delivery>',
      '--report','<COMPLETED_COMPLETENESS_JSON>','--comparison',output?path.resolve(output,'review.json'):'<COMPARISON_DIR>/review.json',...projectArgs],
    note:style==='B5'?'Ordinary preview: one actual review with sound and short note. Use verify with records only for strict QA or final.':'Retain pending status until actual review and linked records pass.'};
  if(performance)report.delivery.motion='Use --beats with comma-separated event times in seconds on delivery.compare. Check the ordered approach, contact and recovery against the actual playback.';
  if(checks.asset_prompts) report.prepare_art=[...cli,'art-brief','--style',style,'--asset','<'+Object.keys(checks.asset_prompts).join('|')+'>','--prompt-file','<SHOT_DIRECTION>'];
  report.artwork_source_guide=fs.realpathSync(path.join(ROOT,'references/b-art-results.md'));
  if(checks.asset_prompts) {
    const role='<'+Object.keys(checks.asset_prompts).join('|')+'>';
    const common=['--project','<DIR>','--style',style,'--asset',role,'--image','<ACTUAL_IMAGE>','--receipt','<RELATIVE_JSON>'];
    report.record_art=[...cli,'record-art',...common,'--brief','<SAVED_BRIEF>','--tool','<IMAGE_TOOL>','--result-id','<JOB_OR_FILE_ID>'];
    report.verify_art=[...cli,'verify-art',...common];
    if(checks.asset_guards) report.art_preparation={
      guide:report.artwork_source_guide,check:checks.source_policy.check,
      offline:style==='B4'?[process.execPath,path.join(ROOT,'scripts/b4-lock-region.mjs'),'--before','<BEFORE>','--after','<RAW>','--region','<x,y,w,h>','--plane','<WxH>','--output','<READY.png>']:
        [process.execPath,path.join(ROOT,'scripts/b-cutout.mjs'),'--b-style',style,'--asset',style==='B6'?'character':'<character|prop>','--input','<RAW>','--output','<READY.png>'],
      scope:style==='B4'?'Local state changes only. Include the before frame as an authorized reference. Check contact and feather at native resolution.':'Isolated artwork only. Inspect on a dark backing and the final scene.',
      binding:'For prepared artwork, record-art --image <RAW> --prepared <READY.png>. Use READY as the layer. New B1 generated characters and props require preparation. Stop on review flags.'};
    if(style==='B8') report.character_source={
      record:'Append --character ID for each visible person to record-art for a character result.',
      bind:[...cli,'bind-art','<DIR>','--asset','<ASSET_ID>','--receipt','<RELATIVE_JSON>'],
      stop:'Never draw substitute characters in code, including proposals. Save and check actual image files.'};
  }
  if (!media) return report;
  const file = fs.realpathSync(media);
  const v = video(file), [a,b] = ratio.split(':').map(Number);
  if (Math.abs(v.width*b - v.height*a) > Math.max(a,b)) throw Error('Encoded aspect ratio mismatch');
  const digest = hashFile(file);
  if (refs.some(ref => ref.sha256 === digest)) throw Error('Use new candidate footage, not a reference file');
  const events=beats==null?[]:parseTimes(beats,v.duration);
  report.candidate = {...v, sha256:digest, ...scenery(v)};
  if (style==='B9') {
    const guide=native.find(r=>r.file===path.join(ROOT,study.source)) ?? native[0];
    if (guide) {
      report.pen_review=penStudy(v,video(guide.file));
      if (report.pen_review.note) report.warnings.push(report.pen_review.note);
    }
  }
  if (!v.audio) report.warnings.push('No audio stream');
  if (['B2','B3'].includes(style) && report.candidate.persistent_surround_fraction > .55)
    report.warnings.push('Check repeated composition against changes in story beat and subject scale.');
  if (report.candidate.low_change_pairs >= 6) report.warnings.push('Inspect holds and local motion near cuts.');
  if (output) {
    const dir = path.resolve(output);
    let ancestor = dir;
    while (!fs.existsSync(ancestor)) ancestor = path.dirname(ancestor);
    const real = fs.realpathSync(ancestor), root = fs.realpathSync(ROOT);
    if (real === root || real.startsWith(root + path.sep)) throw Error('Write evidence outside the Skill');
    if (fs.existsSync(dir)) throw Error('Use a fresh evidence directory');
    fs.mkdirSync(dir, {recursive:true});
    if(events.length)report.action_frames=sampleActions(events,v,dir);
    else if(performance)report.warnings.push('No --beats supplied. Inspect actual action intervals before delivery.');
    // A native layout reference can lack the approved lighting treatment.
    // Retain each study's aspect ratio and keep the candidate in the last row.
    const studies = style === 'B10' ? native : [...native, ...refs.filter(r => r.ratio !== ratio)];
    const rows = [...studies.map(x => video(x.file)), v];
    report.rows = rows.map((row,i) => {
      const dest = path.join(dir,'row-'+i+'.jpg');
      const sourceRatio = row.width > row.height ? '16:9' : '9:16';
      strip(row, dest, sourceRatio);
      const item = {source:row.file, source_sha256:studies[i]?.sha256??digest, image:dest, image_sha256:hashFile(dest), role:i===rows.length-1?'candidate':'reference',
        ratio:sourceRatio, scope:studies[i]?.scope ?? 'candidate'};
      if (style === 'B3') {
        // No JPG scaling or secondary grading for optical edge review.
        item.full_resolution = [1/6, .5, 5/6].map((at, j) => {
          const time = row.duration * at, image = path.join(dir, 'native-'+i+'-'+j+'.png');
          run(FFMPEG, ['-v','error','-ss',String(time),'-i',row.file,'-an','-frames:v','1','-update','1',image]);
          if (!fs.existsSync(image)) throw Error('Unable to extract native detail: '+row.file);
          return {time, image, sha256:hashFile(image), light:inspectEdges(image,row.width,row.height)};
        });
      }
      return item;
    });
    if (style==='B3') {
      report.lighting_review=lightingReview(report.rows);
      report.warnings.push(...report.lighting_review.indicators);
    }
    report.board = path.join(dir,'compare.jpg');
    const different = report.rows.some(r => r.ratio !== ratio);
    const pad = different ? rows.map((_,i) => '['+i+':v]pad=1930:ih:(ow-iw)/2:0[p'+i+']').join(';')
      + ';' + rows.map((_,i) => '[p'+i+']').join('') : '';
    run(FFMPEG, ['-v','error', ...report.rows.flatMap(row => ['-i',row.image]),
      '-filter_complex',pad+'vstack=inputs='+rows.length,'-frames:v','1','-q:v','2',report.board]);
    report.board_sha256=hashFile(report.board);
    fs.writeFileSync(path.join(dir,'review.json'),JSON.stringify(report,null,2)+'\n');
  }
  return report;
}


// Whiteboard-only comparison of apparent ink at equal display size.
// Search for an isolated cross-section through a near-neutral dark core.
// Ignore the caption band. Lettering, scale, blur and adjacent marks can
// influence the estimate. A matching result never implies approval.
export function penSections(rgb,w,h) {
  if (rgb.length!==3*w*h) throw Error('Expected one RGB frame');
  const values=[], a=new Float32Array(w*h);
  for (let n=0; n<a.length; n++) {
    const r=rgb[3*n],g=rgb[3*n+1],b=rgb[3*n+2];
    a[n]=Math.min(1,Math.max(0,(254-(r+g+b)/3)/232));
  }
  const rays=[];
  for(let i=0;i<8;i++){
    const t=i*Math.PI/8, d=[];
    for(let j=-8;j<=8;j++){
      const x=j*Math.cos(t), y=j*Math.sin(t),u=Math.floor(x),v=Math.floor(y);
      const k=x-u,l=y-v;
      d.push([u+w*v,(1-k)*(1-l),k*(1-l),(1-k)*l,k*l]);
    }
    rays.push(d);
  }
  for(let y=10;y<h-10;y++)for(let x=10;x<w-10;x++){
    const n=x+y*w;
    if(a[n]<.53)continue;
    const r=rgb[3*n],g=rgb[3*n+1],b=rgb[3*n+2];
    if(Math.max(r,g,b)-Math.min(r,g,b)>26)continue;
    let best=Infinity;
    for(const ray of rays){
      let left=0,right=0,clean=true;
      for(let j=0;j<17;j++){
        const p=ray[j],m=n+p[0],s=a[m]*p[1]+a[m+1]*p[2]+a[m+w]*p[3]+a[m+w+1]*p[4];
        if((j<=1||j>=15)&&s>.12){clean=false;break;}
        if(j<8)left+=s;
        if(j>8)right+=s;
      }
      if(clean&&Math.abs(left-right)<1.15)best=Math.min(best,left+a[n]+right);
    }
    if(Number.isFinite(best))values.push(best);
  }
  return values;
}
function readPen(v) {
  const [w,h]=v.width>v.height?[1280,720]:[720,1280];
  const top=Math.floor(h*.82),size=w*top*3;
  const result=spawnSync(FFMPEG,['-v','error','-i',v.file,'-an','-vf',
    'fps='+6/v.duration+',scale='+w+':'+h+':flags=bicubic,format=rgb24,crop='+w+':'+top+':0:0',
    '-frames:v','6','-pix_fmt','rgb24','-f','rawvideo','-'],{maxBuffer:size*7});
  const raw=result.stdout;
  if(result.status!==0 || !raw?.length || raw.length%size)
    return {frames:0,sections:0,median_px:null};
  const all=[];
  for(let i=0;i<raw.length;i+=size)
    for(const s of penSections(raw.subarray(i,i+size),w,top))all.push(s);
  all.sort((a,b)=>a-b);
  return {frames:raw.length/size,sections:all.length,
    median_px:all.length>=50?+all[Math.floor(all.length/2)].toFixed(2):null};
}
function penStudy(v,guide) {
  const reference=readPen(guide),candidate=readPen(v);
  const relative=candidate.median_px&&reference.median_px?+(candidate.median_px/reference.median_px).toFixed(3):null;
  const note=relative==null?'Not enough isolated ink. Compare decoded details manually.':
    Math.abs(relative-1)>=.25?'Compare the main contours, pen ends and lettering at matched size. The line weights differ.':null;
  return {source:guide.file,display_long_side:1280,reference,candidate,relative,note,
    interpretation:'Approximate ink on white, upper 82% only. The 25% prompt is advisory. Never use as a style pass.'};
}

