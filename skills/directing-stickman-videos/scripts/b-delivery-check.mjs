// Connect existing review records to the selected file and the current installed references.
// No approvals are issued here. Never import a project's renderer to validate its data.
import {verifyCaptionReview} from './b-caption-check.mjs';
import {testRoot} from './b-simulation.mjs';
import path from 'node:path';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {ROOT,hashFile} from './autopilot-core.mjs';
import {styleCheck,comparisonInputs,inspectVideo} from './b-style-check.mjs';
import {checkCompleteness} from './b-delivery-completeness.mjs';

const need=(ok,message)=>{if(!ok)throw Error(message);};
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const inside=(dir,name)=>{
  const f=fs.realpathSync(path.resolve(dir,name));
  need(f.startsWith(dir+path.sep)&&fs.statSync(f).isFile(),'Expected a current project file: '+name);
  return f;
};
const matches=(file,digest,label)=>need(typeof file==='string' && fs.existsSync(file) &&
  hashFile(file)===digest,'Missing or changed '+label);

export function checkProject(style,ratio,project) {
  need(project,'Provide --project for the actual '+style+' production');
  const input=fs.realpathSync(project);
  const dir=fs.statSync(input).isDirectory()?input:path.dirname(input);
  const file=inside(dir,'project.json'),p=read(file);
  need(p.style===style,'Project style mismatch');
  if(style==='B6') {
    need(p.renderer==='b6-production-v1' && p.stage==='authored' && p.purpose==='production' &&
      p.duration>0 && p.voice?.path && p.formats?.[ratio],'B6 needs an authored production project, timed voice and selected layout');
    matches(inside(dir,p.voice.path),p.voice.sha256,'B6 voice');
  } else if(style==='B8') {
    need(p.title?.trim() && p.script?.trim() && p.duration>0 && p.characters?.length && p.shots?.length,
      'B8 requires the current script, cast, duration and authored shots');
    const [w,h]=ratio.split(':').map(Number);
    need(Math.abs(p.width/p.height-w/h)<.025,'B8 project layout mismatch');
  }
  return {dir,file,p};
}

function nativeProject(style,project,report) {
  const index=read(report.style_specific_acceptance.evidence.file);
  const row=index.reports[0];
  const {dir,file,p}=project;
  if(style==='B6') {
    const render=read(row.render_report.file);
    for(const f of ['project.json',p.scene,p.story,p.captions,p.voice.path,p.formats[report.ratio]])
      need(render.inputs?.[f],'B6 render lacks current inputs: '+f);
    for(const [name,digest] of Object.entries(render.inputs)) matches(inside(dir,name),digest,'B6 input '+name);
    matches(inside(dir,render.video),report.output.sha256,'B6 encoded output');
  } else {
    // Installed B8 validator recomputes global and per-shot digests and verifies all artifacts.
    const validate=spawnSync(process.env.B8_PYTHON||'python3',['-B',path.join(ROOT,'scripts/b8_workflow.py'),
      'validate',file,'--review',row.review.file],{cwd:ROOT,encoding:'utf8',timeout:120000});
    need(validate.status===0,'B8 current project validation failed: '+(validate.stderr||validate.error||validate.stdout).toString().slice(0,400));
    need(JSON.parse(validate.stdout).ok===true,'B8 review is stale for current project');
  }
}

export function musicSources(dir,report) {
  const sources=path.join(dir,'music-provenance.json'), plan=path.join(dir,'sound-plan.json');
  if (!fs.existsSync(sources)) return;
  const tracks=read(sources).tracks_actually_used;
  if(!Array.isArray(tracks)||!tracks.length) return;
  if(fs.existsSync(plan) && tracks.some(t=>t.artist && t.source)) {
    const source=read(plan).source||'';
    need(!/original procedural sound and music/i.test(source),'B9 sound plan calls credited music procedural. Reconcile actual track and credits.');
  }
  if(report) {
    const music=report.components.music;
    need(music.verdict==='pass','B9 recorded music cannot be waived');
    const used=read(music.plan.file).items.map(x=>x.source.sha256);
    for(const t of tracks) if(t.sha256) need(used.includes(t.sha256),'B9 credited source differs from music plan');
  }
}

export function verifyComparison(proof,current,media,digest) {
  need(proof.style===current.style && proof.ratio===current.ratio &&
    proof.candidate?.sha256===digest && proof.candidate.file===media,'Wrong candidate, style or layout in comparison');
  need(proof.inputs_sha256===comparisonInputs(current) && proof.inputs_sha256===comparisonInputs(proof),
    'Reference or drawing direction changed. Compare this encode again.');
  matches(proof.board,proof.board_sha256,'comparison board');
  for(const event of proof.action_frames??[]){
    need(event.at?.length===3 && event.at.every((n,j)=>Number.isFinite(n)&&n>=0&&n<proof.candidate.duration&&(!j||event.at[j-1]<n)),'Invalid action window');
    matches(event.image,event.sha256,'action strip');
  }
  const native=current.references.filter(r=>r.ratio===current.ratio);
  const sources=current.style==='B10'?native:[...native,...current.references.filter(r=>r.ratio!==current.ratio)];
  need(proof.rows?.length===sources.length+1,'Incomplete comparison rows');
  for(const [i,row] of proof.rows.entries()){
    const expected=sources[i]?.sha256??digest;
    need(row.source_sha256===expected && row.role===(sources[i]?'reference':'candidate'),'Wrong comparison source');
    matches(row.image,row.image_sha256,'comparison strip');
    if(current.style==='B3'){
      need(row.full_resolution?.length===3,'B3 needs native light detail');
      for(const detail of row.full_resolution) matches(detail.image,detail.sha256,'B3 native frame');
    }
  }
}

export function verifyDelivery({style,ratio,media,scope,report,comparison,project,strictB5=false}) {
  need(['local_preview','final_delivery'].includes(scope),'Use explicit --scope local_preview or final_delivery');
  need(media,'Select current --media');
  if(scope==='final_delivery')need(![media,project,report,comparison].some(testRoot),'Simulation files are local previews only');
  const current=styleCheck({style,ratio});
  const file=fs.realpathSync(media),digest=hashFile(file);
  const candidate=inspectVideo(file);
  const [w,h]=ratio.split(':').map(Number);
  need(Math.abs(candidate.width*h-candidate.height*w)<=Math.max(w,h),'Encoded aspect ratio mismatch');
  need(!current.references.some(r=>r.sha256===digest),'Reference cannot be a new candidate');
  const native=['B6','B8'].includes(style)?checkProject(style,ratio,project):null;
  const dir=project?fs.realpathSync(project):path.dirname(file);
  if(style==='B9') {
    need(project && fs.statSync(dir).isDirectory(),'Provide --project pointing to the B9 sound-plan directory');
    musicSources(dir);
  }
  if(comparison) {
    const proof=read(comparison);
    verifyComparison(proof,current,file,digest);
  }
  if(style==='B5' && scope==='local_preview' && !strictB5 && !report){
    need(candidate.audio,'B5 preview needs the actual soundtrack');
    return {style,ratio,output_sha256:digest,scope,status:'actual_preview_review_required',
      next:current.next,record_checked:false,delivery_ready:false,release_ready:false,publication_authorized:false};
  }
  need(report,'Missing --report for '+style+' '+scope+'. Keep as an unreviewed candidate.');
  const data=read(report);
  if(scope==='final_delivery')need(!data.test_only && !data.simulation,'Test-only record');
  need(data.style===style && data.ratio===ratio && data.delivery_classification===scope,'Review belongs to a different style, ratio or scope');
  need(data.output?.file===file && data.output.sha256===digest,'Review belongs to another encoded candidate');
  need(comparison,'Missing --comparison <style-check output>/review.json');
  need(data.reference?.sha256!==digest,'Choose a different study. An output cannot serve as its own reference.');
  if(scope==='final_delivery'&&current.checks.performance)
    need(read(comparison).action_frames?.length>0,'Include real story times via style-check --beats for final delivery. See references/b-action-review.md');
  const checked=checkCompleteness(data);
  if(scope==='final_delivery' && data.components.captions.verdict!=='user_waived'){
    const captions=data.components.captions;
    verifyCaptionReview(captions.comparison,current,digest,captions.plan,data.approved_script);
  }
  if(native) nativeProject(style,native,data);
  if(style==='B9') musicSources(dir,data);
  return {...checked,scope,record_checked:true,comparison_checked:true,delivery_ready:false,
    note:'Checked linked records only. Actual visual judgment and user approval are separate.'};
}
