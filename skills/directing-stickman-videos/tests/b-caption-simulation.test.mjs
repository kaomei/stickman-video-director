import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {captionProfile,checkText,verifyCaptionReview} from '../scripts/b-caption-check.mjs';
import {simulate,testState} from '../scripts/b-simulation.mjs';
import {installedWorkflow} from '../scripts/b-style-workflow.mjs';
import {checkB4Production} from '../scripts/b4-production-check.mjs';
import {verifyDelivery} from '../scripts/b-delivery-check.mjs';
import {prepareB4} from '../scripts/b4-runtime.mjs';
import {hashFile} from '../scripts/file-sha256.mjs';

test('every B style maps to a renderer and a native reference or an explicit gap',()=>{
 for(let i=1;i<=10;i++)for(const ratio of ['16:9','9:16']){
  const p=captionProfile('B'+i,ratio);
  assert.equal(p.renderer[0].sha256.length,64);
  assert.equal(p.lines,i===5?3:i===10?2:1);
  assert.equal(p.reference_second===null,i===5&&ratio==='9:16');
 }
});
test('actual word pauses take precedence over padding when checking phrases',()=>{
 const story='We found the key.';
 const plan=[{text:'We found',start:0,end:1},{text:'the key.',start:1,end:2}];
 const words=['We','found','the','key.'].map((word,i)=>({word,start:i/2,end:i/2+.46}));
 const check=()=>checkText(story,plan,words,2,1);
 assert.match(JSON.stringify(check().warnings),/phrase/);
 words[1].end=.72;
 assert.deepEqual(check().warnings,[]);
 words[3].word='lock';assert.throws(check,/another script/);
 for(const s of ['We found the.', 'We found found the key.', 'The key we found.'])
   assert.throws(()=>checkText(s,plan,null,2,1),/wording/);
 plan[0].end=1.001;assert.throws(check,/overlap/);
 plan[0].end=1;plan[0].text='We\nfound';assert.throws(check,/lines/);
 assert.doesNotThrow(()=>checkText('海风停了。',[{text:'海风',start:0,end:1},{text:'停了。',start:1,end:2}],null,2,1));
});
test('B4 simulated script and free track work independently of real production decisions',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'b4-story-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const dir=path.join(root,'session'),script=path.join(root,'story.txt');
 fs.writeFileSync(script,'A bird called.');
 const args={style:'B4',ratio:'9:16',script};
 const record=simulate(dir,args);
 const file=path.join(dir,'project.json'), p=JSON.parse(fs.readFileSync(file));
 assert.equal(record.production_authorized,false);
 assert.equal(p.voice.user_override,undefined);
 assert.throws(()=>simulate(dir,args),/new directory/);
 const w=installedWorkflow({...args,project:dir});
 assert.ok(w.commands.some(cmd=>cmd.id==='preview'));
 assert.ok(!w.templates.items.some(item=>item.phase==='film'));
 assert.ok(!w.commands.some(cmd=>cmd.id.includes('approve')));
 p.openingCaption={text:'A bird',start:0,end:.5};
 p.captions=[{text:'called.',start:.5,end:1}];
 p.voice.contains_sfx=true;
 const context={base:dir,assets:new Set(),duration:1,rangeEnd:1};
 assert.doesNotThrow(()=>prepareB4(p,context));
 assert.throws(()=>prepareB4({...p,test_only:false},context),/verified Brian/);
 assert.throws(()=>testState(dir,{...p,script:'New.'}),/story/);
 assert.throws(()=>testState(dir,{...p,voice:{...p.voice,user_override:'invented'}}),/without user/);
 assert.throws(()=>checkB4Production(file),/not production/);
 assert.throws(()=>verifyDelivery({...args,media:file,scope:'final_delivery'}),/previews only/);
 fs.writeFileSync(path.join(dir,'test-script.txt'),'New.');
 assert.throws(()=>testState(dir,p),/stale/);
});
test('caption delivery checks current bytes, profile, review notes, warnings and scope',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'caption-proof-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'captions.json'),source=path.join(dir,'crop.png');
 fs.writeFileSync(source,'test fixture');
 const item={file:source,sha256:hashFile(source)};
 const info={style:'B1',ratio:'16:9',inputs_sha256:'profile',references:[{ratio:'16:9',sha256:'approved'}]};
 const r={schema:'b-caption-review-v2',...info,media:item,plan:item,script:item,crops:[item],reference:{...item,source_sha256:'approved'},warnings:['short']};
 const proof={file,appearance:'fixture',phrasing:'fixture',timing:'fixture'};
 const check=()=>{fs.writeFileSync(file,JSON.stringify(r));proof.sha256=hashFile(file);verifyCaptionReview(proof,info,item.sha256,item,item);};
 assert.throws(check,/warning/);proof.warning_review='fixture';assert.doesNotThrow(check);
 r.script={...item,sha256:'another script'};assert.throws(check,/mismatched/);r.script=item;
 r.test_only=true;assert.throws(check,/simulated/);r.test_only=false;
 proof.phrasing='';assert.throws(check,/phrase/);proof.phrasing='fixture';
 fs.writeFileSync(source,'modified');assert.throws(check,/changed/);
});
