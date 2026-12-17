import {test} from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {artBrief} from '../scripts/b-art-direction.mjs';
import {ROOT,hashFile} from '../scripts/autopilot-core.mjs';
import {wordAt,relWordAt,withB2Action} from '../scripts/b-code-motion-kit.mjs';

const prompt='Rain behind a station window.';
const b2={style:'B2',asset:'plate',prompt};
test('Only applicable asset tasks. Required guides cannot be silently omitted or substituted',()=>{
  const brief=artBrief({...b2,suggest:true});
  assert.equal(brief.references.length,1);
  assert.match(brief.prompt,/unoccupied/);
  assert.throws(()=>artBrief(b2),/required/);
  assert.throws(()=>artBrief({...b2,references:[path.join(ROOT,'assets/b1/character-acting-reference.png')]}),/required/);
  assert.equal(artBrief({...b2,...brief}).prompt,brief.prompt);
  const character={style:'B1',asset:'character',prompt};
  const refs=artBrief({...character,suggest:true}).references;
  assert.equal(refs.length,2);
  assert.throws(()=>artBrief({...character,references:refs.slice(1)}),/required/);
  assert.throws(()=>artBrief({...b2,style:'B4'}),/relevant/);
  assert.throws(()=>artBrief({...character,style:'B8'}),/turnaround/);
  for(const style of ['B3','B7','B9','B10']) assert.throws(()=>artBrief({...b2,style}),/native/);
});
for (const adapter of ['apimart-image','gemini-media']) test(adapter+' offline payload and missing-reference stop',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'b-local-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const stub=path.join(dir,'offline.mjs'), shot=path.join(dir,'shot.txt'), info=path.join(dir,'payload.json');
  fs.writeFileSync(shot,prompt);
  fs.writeFileSync(stub,[
    "import fs from 'node:fs';import crypto from 'node:crypto';",
    "globalThis.fetch=async (url,opt)=>{const body=JSON.parse(opt.body),parts=body.contents?.[0].parts;",
    "const data=parts?parts[1]?.inlineData.data:body.image_urls?.[0]?.split(',')[1];",
    "const hash=data&&crypto.createHash('sha256').update(Buffer.from(data,'base64')).digest('hex');",
    "fs.writeFileSync(process.env.LOCAL_INFO,JSON.stringify({prompt:parts?parts[0].text:body.prompt,hash}));",
    "throw Error('offline capture');};"
  ].join('\n'));
  const out=path.join(dir,'candidate.png');
  const invoke=extra=>spawnSync(process.execPath,['--import',stub,path.join(ROOT,'scripts',adapter+'.mjs'),
    ...(adapter==='gemini-media'?['image','--model','local','--prompt',shot]:['--prompt-file',shot]),
    '--allow-network','--output',out,'--b-style','B2','--asset','plate',...extra],
    {encoding:'utf8',env:{PATH:process.env.PATH,LOCAL_INFO:info,GEMINI_API_KEY:'local',APIMART_API_KEY:'local'}});
  const brief=artBrief({...b2,suggest:true});
  const fail=invoke([]);
  assert.notEqual(fail.status,0);
  assert.match(fail.stderr,/required --reference/);
  assert.ok(!fs.existsSync(out+'.request.json') && !fs.existsSync(info));
  const mock=invoke(['--reference',brief.references[0]]);
  assert.match(mock.stderr,/offline capture/);
  assert.deepEqual(JSON.parse(fs.readFileSync(info)),{prompt:brief.prompt,hash:hashFile(brief.references[0])});
  assert.deepEqual(JSON.parse(fs.readFileSync(out+'.request.json')).direction,brief.direction);
});
test('Word clock preserves multilingual text and silence and detects ambiguous or out-of-shot cues',()=>{
  const w=[{word:'进',start:.1},{text:'空隙',start:.4},{text:'空隙',start:1.5},{word:'gap.',start:11.463}];
  assert.equal(wordAt(w,'进'),.1);
  assert.equal(wordAt(w,'空隙',{occurrence:1}),1.5);
  assert.throws(()=>wordAt(w,'空隙'),/repeated/);
  assert.throws(()=>wordAt(w,'!'));
  assert.equal(wordAt(w,'gap',{lead:.32}),11.783);
  assert.equal(relWordAt(w,11.5,'gap',{lead:.32,shotEnd:12}),.283);
  assert.throws(()=>relWordAt(w,11.5,'gap',{lead:.32,shotEnd:11.7}));
});
test('B2 shared camera covers plate and action, leaving captions in screen space',()=>{
  const log=[];
  const ctx={save(){},translate(){},scale(k){log.push(k)},drawImage(){log.push('plate')},restore(){log.push('restore')}};
  withB2Action(ctx,{},1,{duration:2},t=>log.push(t));
  assert.ok(log[0]>1);
  assert.deepEqual(log.slice(1),['plate',1,'restore']);
  assert.throws(()=>withB2Action(ctx,{},0,{duration:1,panY:50},()=>{}),/edge/);
});

import {checkWordCues} from '../scripts/b-word-cues.mjs';
test('B1/B2 compare declared layers to the intended word including lead, even when another word is nearby',()=>{
  for(const [style,word,lead,start,from,at] of [['B1','gap',.32,10.02,.26,11.463],['B2','empty',.85,8.45,0,8.5]]){
    const p={style,fps:30,shots:[{start,end:start+3,layers:[{id:'ink',from}]}],
      word_cues:{lead,items:[{shot:0,layer:'ink',word}]}};
    const words=[{word:'another',start:start+from-lead},{word,start:at}];
    assert.throws(()=>checkWordCues(p,words),/Align to/);
    p.shots[0].layers[0].from=at+lead-start;
    assert.equal(checkWordCues(p,words).checked.length,1);
    assert.equal(checkWordCues({...p,word_cues:null},words).status,'not_measured');
  }
});

test('B4 style lock and mode-specific B5 B6 B8 artwork travel with the brief',()=>{
  const b4=artBrief({style:'B4',asset:'scene',prompt,references:[path.join(ROOT,'assets/b4/reference-03-driver.png')]});
  assert.match(b4.prompt,/WHITE-GLOVE/);
  assert.match(b4.prompt,/rounded WHITE cartoon glove/);
  for(const style of ['B5','B6']) assert.equal(artBrief({style,asset:'character',prompt,suggest:true}).references.length,1);
  const refs=[path.join(ROOT,'assets/b8/olympian-pantheon-v1/hades-turnaround-3view.jpg')];
  const b8=artBrief({style:'B8',asset:'character',prompt,references:refs,suggest:true});
  assert.equal(b8.references.length,2);
  assert.ok(b8.references[1].endsWith('character-style-board.jpg'));
});
