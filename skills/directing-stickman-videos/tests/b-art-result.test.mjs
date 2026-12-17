// Synthetic file fixtures for integrity checks only, no model calls or visual claims.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {ROOT} from '../scripts/autopilot-core.mjs';
import {styleCheck} from '../scripts/b-style-check.mjs';
import {artBrief} from '../scripts/b-art-direction.mjs';
import {recordArt,verifyArt} from '../scripts/b-art-result.mjs';

const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const write=(f,data)=>fs.writeFileSync(f,JSON.stringify(data));
const profiles=read(path.join(ROOT,'references/b-style-profiles.json'));
const gods=path.join(ROOT,'assets/b8/olympian-pantheon-v1');
const refFor=s=>path.join(ROOT,profiles[s].artwork[0].file);

async function fixture(t,style,asset) {
  const project=fs.mkdtempSync(path.join(os.tmpdir(),'b-art-fixture-'));
  t.after(()=>fs.rmSync(project,{recursive:true,force:true}));
  const image=path.join(project,'synthetic.png');
  await sharp({create:{width:28,height:28,channels:3,background:'#7f755a'}}).png().toFile(image);
  const brief=path.join(project,'draft.json');
  const references=[];
  if(style==='B8') {
    const reference=path.join(project,'identity.jpg');
    fs.copyFileSync(path.join(gods,'poseidon-states-sheet.jpg'),reference);
    references.push(reference);
  }
  if(style==='B4')references.push(refFor('B4'));
  const direction=artBrief({style,asset,references,prompt:'Test fixture only, no model call.',suggest:true});
  assert.equal(direction.output_state,'brief_only');
  write(brief,direction);
  return {style,asset,project,image,brief,tool:'imagegen',resultId:'synthetic-test-only',
    cast:style==='B8'?['poseidon']:[],receipt:'record.json'};
}

test('All 20 mode and aspect entries describe drawing, code and repair without auto-approval',()=>{
  for(let i=1;i<=10;i++)for(const ratio of ['16:9','9:16']){
    const style='B'+i;
    const check=styleCheck({style,ratio});
    for (const field of ['characters','code','check'])assert.ok(check.checks.source_policy[field]);
    assert.ok(fs.existsSync(check.artwork_source_guide));
    assert.equal(check.visual_acceptance,'not_reviewed');
    assert.equal(check.delivery_ready,false);
    if([3,7,9,10].includes(i)){
      assert.equal(check.record_art,undefined);
      assert.throws(()=>artBrief({style,asset:'character',prompt:'test'}),/native workflow/);
    }else assert.ok(check.record_art.includes('record-art') && check.verify_art.includes('verify-art'));
  }
});

for(const [style,asset] of [['B1','prop'],['B2','plate'],['B4','scene'],['B5','character'],['B6','character'],['B8','character']]){
  test(style+' records the linked input and output, never a visual acceptance',async t=>{
    const args=await fixture(t,style,asset);
    const result=recordArt(args);
    assert.equal(result.visual_acceptance,'not_reviewed');
    assert.equal(verifyArt(args).user_acceptance,'pending');
    assert.equal(verifyArt(args).output_sha256,result.output_sha256);
    assert.throws(()=>recordArt(args),/EEXIST/);
    fs.appendFileSync(args.image,'changed');
    assert.throws(()=>verifyArt(args),/changed output/);
  });
}

test('A B1 guide cannot serve as a B2 output or a B2 reference',async t=>{
  const a=await fixture(t,'B2','plate');
  const original=fs.readFileSync(a.image);
  fs.copyFileSync(refFor('B1'),a.image);
  assert.throws(()=>recordArt(a),/reference used as output/);
  fs.writeFileSync(a.image,original);
  write(a.brief,artBrief({style:'B2',asset:'plate',references:[refFor('B1')],prompt:'synthetic',suggest:true}));
  assert.throws(()=>recordArt(a),/another drawing style/);
});

test('B8 verifies the named god and the individual reference even after a successful record',async t=>{
  const a=await fixture(t,'B8','character');
  assert.throws(()=>recordArt({...a,cast:['zeus']}),/character sheet/);
  assert.throws(()=>recordArt({...a,cast:[]}),/character ID/);
  recordArt(a);
  assert.throws(()=>verifyArt({...a,cast:['athena']}),/cast mismatch/);
  fs.copyFileSync(path.join(gods,'zeus-action-sheet.jpg'),path.join(a.project,'identity.jpg'));
  assert.throws(()=>verifyArt(a),/changed attachment/);
});

test('Prompt, role, receipt path, tool and decoded bytes are checked before writing',async t=>{
  const a=await fixture(t,'B5','character');
  assert.throws(()=>recordArt({...a,asset:'prop'}),/wrong brief/);
  assert.throws(()=>recordArt({...a,receipt:'../elsewhere.json'}),/project-relative/);
  assert.throws(()=>recordArt({...a,tool:'canvas'}),/actual image model/);
  const b=read(a.brief);
  write(a.brief,{...b,prompt:b.prompt+'tampered'});
  assert.throws(()=>recordArt(a),/prompt changed/);
  write(a.brief,b);
  fs.writeFileSync(a.image,'Not real PNG bytes');
  assert.throws(()=>recordArt(a),/unreadable image/);
  assert.equal(fs.existsSync(path.join(a.project,a.receipt)),false);
});

