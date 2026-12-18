import {requiredArt} from './b-required-art.mjs';
// Offline integrity for saved outputs. A result is neither a provider attestation
// nor a visual pass. Never send files, start generation or overwrite evidence.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {hashFile} from './file-sha256.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
function policies() {
  const profiles=read(path.join(root,'references/b-style-profiles.json'));
  const referenceHashes=new Set(Object.values(profiles).flatMap(p=>(p.artwork||[]).map(a=>a.sha256)));
  const identities=new Map();
  for(const row of read(path.join(root,'assets/b8/olympian-pantheon-v1/pantheon-manifest.json')).files) {
    referenceHashes.add(row.sha256);
    if(row.character_id)identities.set(row.sha256,row.character_id);
  }
  return {profiles,referenceHashes,identities};
}
const digest=text=>crypto.createHash('sha256').update(text).digest('hex');
const need=(v,why)=>{if(!v)throw Error('Art result: '+why);};
const tools=new Set(['imagegen','openai','gemini','apimart','comfyui','other_image_model']);
const seen=new Map();
const auditedLayers=new Set();
// Recheck the actual pair, including older issue-free receipts. Cache only
// successful checks of identical original/prepared bytes within this process.
function checkInkLayer(style,output,ready,key){
  const b6=style==='B6';
  if(auditedLayers.has(key))return;
  const result=spawnSync(process.execPath,[path.join(root,'scripts/b-cutout.mjs'),
    b6?'--check-b6-edges':'--check-b1-alpha','--input',output,'--prepared',ready],{encoding:'utf8',timeout:30000});
  need(result.status===0,(b6?'B6 edge':'B1 alpha')+' review required. Reprocess the saved original. '+(result.stderr||result.error?.message||'').trim());
  auditedLayers.add(key);
}
const relative=(base,file)=>path.relative(base,file).split(path.sep).join('/');
function local(base,name,create=false) {
  need(typeof name==='string' && name.trim() && !path.isAbsolute(name) && !name.split(/[\\/]/).includes('..'),'expected a project-relative file');
  const file=path.resolve(base,name);
  need(file.startsWith(base+path.sep) && fs.realpathSync(path.dirname(file))===path.dirname(file),'unsafe path '+name);
  if(!create)need(fs.realpathSync(file)===file && fs.statSync(file).isFile(),'missing file or symlink '+name);
  return file;
}
function decode(file,sha) {
  if (seen.has(sha))return;
  need(/\.(png|jpe?g|webp)$/i.test(file),'expected a still image');
  const probe=spawnSync(process.env.FFMPEG||'ffmpeg',['-nostdin','-v','error','-xerror','-protocol_whitelist','file,pipe',
    '-f','image2pipe','-i','pipe:0','-frames:v','1','-vf','scale=1:1','-f','rawvideo','-pix_fmt','rgb24','pipe:1'],
    {input:fs.readFileSync(file),timeout:30000});
  need(!probe.error && probe.status===0 && probe.stdout?.length===3,'unreadable image '+path.basename(file));
  seen.set(sha,true);
}

function check(data,base,{style,asset,image,cast,recording=false,forLayer=false}) {
  const {profiles,referenceHashes,identities}=policies();
  const profile=profiles[style];
  need(profile?.asset_prompts && Object.hasOwn(profile.asset_prompts,asset),'unsupported role for '+style);
  need(data?.schema==='b-image-result-v1' && data.style===style && data.asset===asset,'expected matching style and asset result');
  need(tools.has(data.tool) && typeof data.result_id==='string' && data.result_id.trim(),'missing actual image model tool or job/artifact ID');
  // Only a saved, pre-upgrade B6/B8 result may use the former exact instruction.
  const prior=!recording && ['B6','B8'].includes(style) && asset==='character' && typeof data.prompt==='string' &&
    digest(data.prompt.split('\n\n')[0])===profile.previous_character_prompt_sha256;
  need(typeof data.prompt==='string' && digest(data.prompt)===data.prompt_sha256 && (prior || data.prompt.includes(profile.asset_prompts[asset])),'prompt changed or missing direction');
  if(style==='B6' && asset==='character' && !prior)
    need(data.prompt.startsWith([profile.asset_prompts.character,profile.asset_study.character,profile.asset_guards.character,''].join('\n\n')),
      'missing B6 face or isolation direction');
  const output=local(base,data.output?.path);
  const used=fs.realpathSync(image);
  need(hashFile(output)===data.output.sha256,'wrong image or changed output');
  if(style==='B1'){
    need(!/\.review\.png$/i.test(output),'review candidate cannot be used');
    if(recording)need(!fs.existsSync(output+'.prep.json'),'use the original model output as --image and the cutout as --prepared');
  }
  const inputs=[output];
  let ready;
  if(data.prepared){
    const p=data.prepared;
    ready=local(base,p.path);
    const proof=local(base,p.evidence);
    need(ready!==output && !/\.review\.png$/i.test(ready) && proof===ready+'.prep.json','invalid prepared path');
    need(hashFile(ready)===p.sha256 && hashFile(proof)===p.evidence_sha256,'changed preparation');
    const info=read(proof);
    need(info.schema==='b-prep-v1' && info.style===style && info.asset===asset &&
      info.source_sha256===data.output.sha256 && info.sha256===p.sha256 &&
      Array.isArray(info.issues) && info.issues.length===0,'unmatched or flagged preparation');
    need(style==='B4' ? info.operation==='lock' && info.changedOutside===0 && info.changedInside>0
      && /^[0-9a-f]{64}$/.test(info.before_sha256) && data.reference_sha256.includes(info.before_sha256) :
      ['B1','B6'].includes(style) && (asset==='character'||style==='B1'&&asset==='prop') &&
      info.operation==='cutout','unexpected preparation');
    need(!referenceHashes.has(p.sha256)&&!data.reference_sha256.includes(p.sha256),'reference used as prepared output');
    decode(ready,p.sha256);
    if(asset==='character'&&(style==='B1'||(style==='B6'&&(recording||forLayer))))
      checkInkLayer(style,output,ready,style+':'+data.output.sha256+':'+p.sha256);
    inputs.push(ready,proof);
  }
  if(forLayer && style==='B1' && data.prompt.includes(profile.asset_guards[asset]))
    need(ready,'prepare this B1 asset with b-cutout.mjs and record-art --prepared');
  need((!forLayer||!ready)&&used===output || used===ready,'wrong image or changed output');
  const hashes=data.reference_sha256;
  need(Array.isArray(hashes) && Array.isArray(data.references) && hashes.length===data.references.length,'attachment record mismatch');
  for(const [i,ref] of data.references.entries()) {
    const installed=ref.scope==='skill';
    need(installed || ref.scope==='project','invalid attachment origin');
    if(installed)need(ref.path.startsWith('assets/'),'expected installed artwork');
    const f=local(installed?fs.realpathSync(root):base,ref.path);
    need(hashFile(f)===hashes[i],'missing or changed attachment '+ref.path);
    decode(f,hashes[i]);inputs.push(f);
  }
  const anchors=profile.artwork||[];
  for(const h of hashes) {
    if(referenceHashes.has(h))need(anchors.some(a=>a.sha256===h) || style==='B8' && identities.has(h),
      'attachment belongs to another drawing style');
  }
  const required=requiredArt(style,asset,anchors,hashes);
  need(required.every(a=>hashes.includes(a.sha256)),'missing required reference');
  if(style==='B4')need(anchors.some(a=>hashes.includes(a.sha256)),'missing B4 drawing');
  if(style==='B8' && asset==='character'){
    need(hashes.some(h=>!anchors.some(a=>a.sha256===h)),'missing project turnaround');
    need(Array.isArray(data.character_ids) && data.character_ids.length && data.character_ids.every(id=>typeof id==='string' && id.trim() && !id.startsWith('--')) && new Set(data.character_ids).size===data.character_ids.length,'missing --character ID');
    const owners=hashes.filter(h=>identities.has(h)).map(h=>identities.get(h));
    const known=new Set(identities.values());
    need(owners.every(id=>data.character_ids.includes(id)) &&
        data.character_ids.every(id=>!known.has(id)||owners.includes(id)), 'wrong or missing character sheet');
    if(cast?.length) need(JSON.stringify([...cast].sort())===JSON.stringify([...data.character_ids].sort()),'cast mismatch');
  }
  need(!hashes.includes(data.output.sha256) && !referenceHashes.has(data.output.sha256),'reference used as output');
  decode(output,data.output.sha256);
  return {ok:true,style,asset,inputs,output_sha256:data.output.sha256,visual_acceptance:'not_reviewed',user_acceptance:'pending'};
}

export function verifyArt({project,receipt,...args}) {
  const base=fs.realpathSync(project);
  const file=local(base,receipt);
  const data=read(file);
  const result=check(data,base,args);
  if(args.prompt!==undefined)need(args.prompt===data.prompt,'prompt does not match production record');
  if(args.references!==undefined)need(args.references.every(d=>data.reference_sha256.includes(d)),
    'declared production reference missing in image result');
  if(data.style==='B6' && data.asset==='character'){
    result.face_review='required_before_layer';
    if(args.forLayer){
      // Use the same validator as standalone B6 preflight. Never import project code.
      const code=[
        'import sys,json',
        'from pathlib import Path',
        'sys.path.insert(0,sys.argv[1])',
        'import b6_production as b',
        'base=Path(sys.argv[2])',
        'receipt=sys.argv[3]',
        'print(json.dumps(b.check_face_review(base,receipt,b.read(b.local(base,receipt)))))'
      ].join('\n');
      const run=spawnSync('python3',['-I','-B','-c',code,path.join(root,'scripts'),base,receipt],
        {encoding:'utf8',timeout:30000});
      need(run.status===0,run.error?.message || run.stderr?.trim().split('\n').at(-1) || 'B6 face review failed');
      result.inputs.push(...JSON.parse(run.stdout).map(f=>local(base,f)));
      result.face_review='review_record_verified';
    }
  }
  result.inputs.push(file);
  return result;
}

export function recordArt({project,brief,receipt,tool,resultId,cast=[],image,prepared,style,asset}) {
  const base=fs.realpathSync(project);
  const file=local(base,receipt,true);
  need(/\.json$/i.test(file),'use a new receipt.json');
  const b=read(brief);
  need(b.direction?.style===style && b.direction.asset===asset,'wrong brief');
  const output=local(base,relative(base,fs.realpathSync(image)));
  const refs=b.references.map(f=>{
    const actual=fs.realpathSync(f);
    const installed=actual.startsWith(path.join(fs.realpathSync(root),'assets')+path.sep) && !actual.startsWith(base+path.sep);
    const dir=installed ? fs.realpathSync(root) : base;
    return {scope:installed?'skill':'project',path:relative(dir,actual)};
  });
  const data={schema:'b-image-result-v1',style,asset,tool,result_id:resultId,character_ids:cast,
    prompt:b.prompt,prompt_sha256:b.direction.prompt_sha256,reference_sha256:b.direction.reference_sha256,
    references:refs,output:{path:relative(base,output),sha256:hashFile(output)}};
  if(prepared!==undefined){
    const ready=local(base,relative(base,fs.realpathSync(prepared)));
    const proof=local(base,relative(base,ready+'.prep.json'));
    data.prepared={path:relative(base,ready),sha256:hashFile(ready),
      evidence:relative(base,proof),evidence_sha256:hashFile(proof)};
  }
  const result=check(data,base,{style,asset,image,cast,recording:true});
  fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
  return {...result,receipt:file};
}
