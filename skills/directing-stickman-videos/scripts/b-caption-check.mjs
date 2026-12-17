// Read actual media, never execute project-supplied code. Crops are evidence,
// not an OCR, semantic, alignment or visual-quality verdict.
import fs from 'node:fs';
import path from 'node:path';
import {ROOT,FFMPEG,run,hashFile} from './autopilot-core.mjs';
import {styleCheck,inspectVideo} from './b-style-check.mjs';
import {testRoot,testState} from './b-simulation.mjs';
const need=(condition,message)=>{if(!condition)throw Error(message);};
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const file=f=>({file:fs.realpathSync(f),sha256:hashFile(f)});
const presets={
 B1:['Handwriting, gray, stationary on paper','autopilot-render.mjs',3.95,3],
 B2:['Bold charcoal on a cream rounded card','autopilot-render.mjs',16.094,3],
 B3:['Uppercase white picture lettering with CRT finish','autopilot-render.mjs',3,2.6],
 B4:['Rounded warm body text with a short lift, separate from poster type','autopilot-render.mjs',3,2.59],
 B5:['Instrument Sans, left aligned word builds and red keyword','b5-caption-rig-kit.mjs',3.15,null],
 B6:['Locked heavy white face, dark outline, fixed baseline, hard cuts','b6_caption.py',3,3.1],
 B7:['Native pixel grid with a contrasting offset shadow','b7_pixel_primitives.py',10.4,3],
 B8:['Midas Georgia, warm fill, dark outline and lower shade','b8_scene.py',14.55,3],
 B9:['Static mixed-case pen paths, gray, no box','b9_sketch_kit.py',25.815,7],
 B10:['Poppins, timed accent and restrained scale settle','b10_captions.py',3,4.3]
};
export function captionProfile(style,ratio) {
 const portrait=ratio==='9:16', [treatment,source,wide,tall]=presets[style];
 const region=style==='B5'?[.57,0,1,.41]:style==='B10'?[0,0,1,.26]:
    [0,portrait ? (style==='B6'?.61:.69) : .78,1,1];
 const files=[source,'b-caption-check.mjs'];
 if(['B1','B2','B3','B4'].includes(style))files.push('b-style-quality.mjs','b-style-portrait.mjs');
 const renderer=files.map(name=>({name,sha256:hashFile(path.join(ROOT,'scripts',name))}));
 if(style==='B9')renderer.push({name:'pen-alphabet.json',sha256:hashFile(path.join(ROOT,'assets/b9/pen-alphabet.json'))});
 return {version:2,treatment,renderer,region,reference_second:portrait?tall:wide,
  lines:style==='B5'?3:style==='B10'?2:1,
  compare:'Check the reference against decoded cue crops. Review actual speech pauses, neighboring phrases, safe area, legibility and action overlap at playback size.'};
}
function tokens(s){
 return s.normalize('NFKC').toLowerCase().replace(/[’‘']/gu,'').match(/[\p{L}\p{M}\p{N}]+|[%+−=$€£¥]/gu)??[];
}
function same(a,b){
 const x=tokens(a),y=tokens(b);
 if(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(a))return x.join('')===y.join('');
 return JSON.stringify(x)===JSON.stringify(y);
}
function rows(data){return Array.isArray(data)?data:data.items??data.captions??data.words;}
export function checkText(script,data,words,duration,limit){
 const cues=rows(data), warnings=[], boundaries=[];
 need(typeof script==='string' && tokens(script).length,'Missing current text');
 need(Array.isArray(cues)&&cues.length,'Missing cues');
 const gaps=[], spans=[];
 let end=0,previous='';
 for(const [i,c] of cues.entries()){
  const label='Cue '+(i+1);
  gaps[i]=c.start-end;
  need(Number.isFinite(c.start)&&Number.isFinite(c.end)&&c.start>=end&&c.end>c.start&&c.end<=duration+.01,label+' invalid order, overlap or duration');
  need(typeof c.text==='string'&&c.text.trim()&&c.text.split(/\r?\n/).length<=limit,label+' empty text or too many lines');
  if(previous && !/[.!?。？！…]$/u.test(previous.trim()) &&
      (/\b(a|an|the|of|to|my|your|his|her|their|our|and|or|with|for|saw|found|heard|picked|turned|looked|\d+)$/i.test(previous.trim()) ||
       /^(the|a|an|my|your|our|their|fills?|is|are|was|were|up|out|off|down|into|km|kg|hours?|seconds?)\b/i.test(c.text.trim())))
   boundaries.push(i);
  end=c.end;previous=c.text;
 }
 need(same(script,cues.map(c=>c.text).join(' ')),'Cues and current script differ in wording or order');
 if(words){
  const aligned=rows(words);
  need(Array.isArray(aligned)&&aligned.length,'Empty word alignment');
  let at=0;
  for(const w of aligned){
   need(typeof (w.word??w.text)==='string' && Number.isFinite(w.start)&&Number.isFinite(w.end)&&w.start>=at && w.end>=w.start&&w.end<=duration+.01,'Check word timing order and scope');
   at=w.start;
  }
  need(same(script,aligned.map(w=>w.word??w.text).join(' ')),'Word alignment belongs to another script');
  let n=0;
  for(const [i,c] of cues.entries()){
   const start=n;
   if(start>0 && aligned[start])gaps[i]=aligned[start].start-aligned[start-1].end;
   let joined='';
   while(n<aligned.length && !same(c.text,joined)) {
    const w=aligned[n++];joined+=' '+(w.word??w.text);
    if(tokens(joined).join('').length>tokens(c.text).join('').length)break;
   }
   need(n>start && same(c.text,joined),'Cue '+(i+1)+' cuts through an aligned word');
   spans.push({start:aligned[start].start,end:aligned[n-1].end});
   if(Math.abs(c.start-aligned[start].start)>.18 || c.end<aligned[n-1].end-.12)
    warnings.push([i+1,'Inspect cue against actual voice timing']);
  }
 }
 for(const i of boundaries)if(gaps[i]<.18)warnings.push([i,i+1,'Check the phrase across this short gap. Keep the verb, object, name or unit together.']);
 // Reading time is a review signal. Never rewrite a phrase or move a cue here.
 const reading_review=[];
 let previousEnd=0;
 for(const [i,c] of cues.entries()){
  let start=c.start,end=c.end;
  if(end-start<.65-1e-6){
   const voice=spans[i];
   if(voice && Math.abs(start-voice.start)<=.18 && end>=voice.end-.12){
    const earliest=Math.max(previousEnd,spans[i-1]?.end??0,voice.start-.15,start-.15);
    start=Math.min(start,Math.ceil(earliest*1000)/1000);
    const latest=Math.min(cues[i+1]?.start??duration,spans[i+1]?.start??duration,duration,end+.15,start+.70);
    end=Math.max(end,Math.floor(latest*1000)/1000);
   }
   const suggestion=end-start>=.65-1e-6?{start,end}:null;
   reading_review.push({cue:i+1,seconds:+(c.end-c.start).toFixed(3),suggestion});
   warnings.push([i+1,suggestion?'Inspect reading time and try the available speech gap. Check the cut and adjacent meaning.':
     'Inspect reading time and neighboring phrases at normal speed. No automatic retiming.']);
  }
  previousEnd=end;
 }
 return {cues,warnings,reading_review};
}
function crop(source,second,region,dest){
 const [x,y,right,bottom]=region;
 const vf='crop=iw*'+(right-x)+':ih*'+(bottom-y)+':iw*'+x+':ih*'+y;
 run(FFMPEG,['-v','error','-nostdin','-ss',String(second),'-i',source,'-an','-frames:v','1','-vf',vf,'-update','1',dest]);
 need(fs.existsSync(dest),'No encoded frame at '+second);
 return {...file(dest),second};
}
export function checkCaptions({style,ratio,media,script,cues,words,output}){
 need(media&&script&&cues&&output,'Supply --media FILE --script FILE --cues FILE --output NEW_DIR');
 const info=styleCheck({style,ratio}),preset=info.checks.captions;
 const video=inspectVideo(fs.realpathSync(media)), [a,b]=ratio.split(':').map(Number);
 need(Math.abs(video.width*b-video.height*a)<=Math.max(a,b),'Wrong encoded ratio');
 const digest=hashFile(media);
 need(!info.references.some(r=>r.sha256===digest),'Use the current encode');
 const plan=read(cues);
 const roots=[media,script,cues,words].map(testRoot).filter(Boolean);
 if(roots.length) {
   need(new Set(roots).size===1,'Do not mix simulation stories');
   const test=testState(roots[0]);
   need(test.style===style && test.ratio===ratio && test.script_sha256===hashFile(script),'Use this simulation’s current test-script.txt and format');
 }
 if(plan.output_sha256)need(plan.output_sha256===digest,'Caption plan belongs to different media');
 const result=checkText(fs.readFileSync(script,'utf8'),plan,words?read(words):null,video.duration,preset.lines);
 const dir=path.resolve(output);
 need(!fs.existsSync(dir),'Choose a fresh evidence directory');
 let parent=dir;while(!fs.existsSync(parent))parent=path.dirname(parent);
 const real=fs.realpathSync(parent);
 need(real!==ROOT&&!real.startsWith(ROOT+path.sep),'Keep evidence outside installed Skill');
 fs.mkdirSync(dir,{recursive:true});
 const native=info.references.filter(r=>r.ratio===ratio);
 const ref=style==='B8'&&ratio==='16:9'?native.find(r=>r.file.endsWith('kingdom-without-dawn.mp4')):
    style==='B10'&&ratio==='9:16'?native.find(r=>r.file.includes('warm-v7')):native[0];
 const reference=ref && preset.reference_second!=null ?
    {...crop(ref.file,preset.reference_second,preset.region,path.join(dir,'reference.png')),source_sha256:ref.sha256}:null;
 const selected=[...new Set([0,Math.floor(result.cues.length/2),result.cues.length-1,
   ...[...result.reading_review].sort((a,b)=>a.seconds-b.seconds).slice(0,2).map(r=>r.cue-1),
   result.cues.reduce((long,c,i,all)=>c.text.length>all[long].text.length?i:long,0)])].sort((a,b)=>a-b);
 const crops=selected.map(i=>{
  const c=result.cues[i];
  const at=c.start+(c.end-c.start)*(style==='B5'?.85:.55);
  return {cue:i+1,text:c.text,...crop(video.file,at,preset.region,path.join(dir,'cue-'+(i+1)+'.png'))};
 });
 const report={schema:'b-caption-review-v2',style,ratio,inputs_sha256:info.inputs_sha256,media:file(media),
   test_only:!!roots.length || !!testRoot(output),script:file(script),plan:file(cues),words:words?file(words):null,
   preset,reference,crops,count:result.cues.length,reading_review:result.reading_review,warnings:result.warnings,
   alignment:words?'word_boundaries_checked':'no_word_file',visual_review:'pending',delivery_ready:false};
 if(!reference)report.warnings.push('No native caption study. Review the native composition separately.');
 const target=path.join(dir,'captions.json');
 fs.writeFileSync(target,JSON.stringify(report,null,2)+'\n');
 return {file:target,...report};
}
export function verifyCaptionReview(proof,info,digest,plan,approvedScript){
 need(proof?.file && proof.sha256===hashFile(proof.file),'Bind components.captions.comparison to the current captions.json and SHA-256');
 const r=read(proof.file);
 need(r.schema==='b-caption-review-v2' && !r.test_only && !testRoot(proof.file) &&
    approvedScript?.sha256 && r.script?.sha256===approvedScript.sha256 &&
    r.inputs_sha256===info.inputs_sha256 && r.media.sha256===digest && r.plan.sha256===plan.sha256 &&
    r.style===info.style && r.ratio===info.ratio,'Stale, simulated or mismatched caption comparison');
 need(r.crops?.length && (r.reference || info.checks.captions.reference_second===null),'Missing encoded caption evidence');
 for(const obj of [r.media,r.plan,r.script,r.words,r.reference,...r.crops].filter(Boolean))
   need(!testRoot(obj.file) && hashFile(obj.file)===obj.sha256,'Caption comparison inputs or crops changed');
 if(r.reference)need(info.references.some(f=>f.sha256===r.reference.source_sha256 && f.ratio===r.ratio),'Reference does not match this profile');
 need(!r.warnings?.length || (typeof proof.warning_review==='string' && proof.warning_review.trim()),
   'Explain each warning and verify corrected phrasing and timing before delivery');
 need([proof.appearance,proof.phrasing,proof.timing].every(x=>typeof x==='string'&&x.trim().length>0),
   'Record observed appearance, phrase breaks and timing against the actual encode');
}

