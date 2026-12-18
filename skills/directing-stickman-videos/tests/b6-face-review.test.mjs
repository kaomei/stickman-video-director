import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import sharp from 'sharp';
import {spawnSync} from 'node:child_process';
import {ROOT} from '../scripts/autopilot-core.mjs';
import {artBrief} from '../scripts/b-art-direction.mjs';
import {recordArt,verifyArt} from '../scripts/b-art-result.mjs';
import {faceReview} from '../scripts/b6-face-review.mjs';

async function fixture(t,task='New messenger.',repeat=false){
  const project=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'b6-review-')));
  t.after(()=>fs.rmSync(project,{recursive:true,force:true}));
  const name=f=>path.join(project,f);
  const image=name('test.png'),receipt='art.json',brief=name('brief.json');
  const args={style:'B6',asset:'character',project,receipt,image};
  // Synthetic bytes test the evidence contract only.
  await sharp({create:{width:96,height:144,channels:3,background:'#773351'}}).png().toFile(image);
  if(repeat)await sharp(image).resize(64).png().toFile(name('actor.png'));
  const b=artBrief({...args,prompt:task,suggest:true,references:repeat?[name('actor.png')]:[]});
  assert.match(b.prompt,/V21b character construction/);
  assert.doesNotMatch(b.prompt,/V44 art|architecture/);
  assert.equal(artBrief({...args,prompt:b.prompt,references:b.references}).prompt,b.prompt);
  fs.writeFileSync(brief,JSON.stringify(b));
  recordArt({...args,tool:'imagegen',resultId:'synthetic-test',brief});
  const check=()=>verifyArt({...args,forLayer:true});
  const read=()=>JSON.parse(fs.readFileSync(name(receipt+'.face.json')));
  const save=r=>fs.writeFileSync(name(receipt+'.face.json'),JSON.stringify(r));
  const approve=()=>{
    const r=read();
    r.decision='pass';r.reviewer='unit-test';
    for(const [k,v] of Object.entries(r.checks))Object.assign(v,{result:'pass',observed:'synthetic observation '+k});
    save(r);return r;
  };
  return {args,check,save,read,approve,name,face:'12,24,60,53'};
}

test('B6 receipt integrity does not grant permission to layer an unreviewed face',async t=>{
  const {args,face,check,approve,save,name}=await fixture(t);
  assert.equal(verifyArt(args).face_review,'required_before_layer');
  assert.throws(check,/review missing/);
  await assert.rejects(faceReview({...args,partOnly:true}),/FACELESS/);
  await assert.rejects(faceReview({...args,face:'44,80,95,95'}),/inside/);
  await faceReview({...args,face});
  assert.throws(check,/pending/);
  await assert.rejects(faceReview({...args,face}),/archive/);
  const r=approve();
  const v=check();
  assert.equal(v.face_review,'review_record_verified');
  assert.equal(v.user_acceptance,'pending');
  assert.ok(v.inputs.includes(name('art.json.face.png')));
  for(const k of Object.keys(r.checks)){
    const broken=structuredClone(r);broken.checks[k].result='revise';save(broken);
    assert.throws(check,new RegExp(k));
  }
  save({...r,source_sha256:'other'});
  assert.throws(check,/evidence changed/);
  save(r);fs.appendFileSync(name('art.json.face.png'),'changed');
  assert.throws(check,/evidence changed/);
});

test('B6 portable renderer rejects pending and stale evidence for current character inputs',async t=>{
  const {args,face,approve,name}=await fixture(t);
  const py="import b6_production as b,sys; p={'version':2,'art_results':[{'role':'character','path':'test.png','receipt':'art.json'}]}; print(b.art_inputs(b.Path(sys.argv[1]),p,{'test.png'}))";
  const run=()=>spawnSync('python3',['-B','-c',py,args.project],{cwd:path.join(ROOT,'scripts'),encoding:'utf8'});
  assert.match(run().stderr,/face review missing/);
  await faceReview({...args,face});
  assert.match(run().stderr,/pending/);
  approve();
  assert.match(run().stdout,/art.json.face.png/);
  fs.appendFileSync(name('art.json'),' ');
  assert.match(run().stderr,/evidence changed/);
});

test('B6 later views require their actual identity attachment and visual comparison',async t=>{
  const {args,face,check,save,approve}=await fixture(t,'Turning left.',true);
  await assert.rejects(faceReview({...args,face}),/attached project design/);
  await faceReview({...args,face,identity:'actor.png',identityFace:'5,8,44,42'});
  const r=approve();assert.ok(check().ok);
  save({...r,mode:'design'});assert.throws(check,/repeat review/);
  save({...r,identity_sha256:'other'});assert.throws(check,/same-character/);
});

test('B6 separate garment does not need an imaginary face and still needs review',async t=>{
  const {args,check,approve}=await fixture(t,'FACELESS PART: isolated coat');
  await faceReview({...args,partOnly:true});
  assert.throws(check,/pending/);
  const r=approve();assert.ok(r.checks.part_scope);assert.ok(check().ok);
});
