import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import staging from '../scripts/b-staging.cjs';
import {painter} from '../scripts/autopilot-render.mjs';
import {checkText} from '../scripts/b-caption-check.mjs';
import {computeSpeechLevels,drawB5PresenterRig} from '../scripts/b5-caption-rig-kit.mjs';
import {installedWorkflow} from '../scripts/b-style-workflow.mjs';

test('study callbacks are synchronous in-memory functions bound to existing empty groups',async()=>{
  const project={style:'B1',captionProfile:'sample-v2',shots:[{layers:[{type:'group',children:[],id:'story'}]}]};
  const opts={storyLayers:new Map([['story',()=>{}]])};
  await assert.rejects(painter(project,{storyLayers:{story:'file.js'}}),/named story groups/);
  await assert.rejects(painter(project,{...opts,pictureOnly:true}),/picture-only/);
  await assert.rejects(painter({...project,style:'B4'},opts),/opening/);
  await assert.rejects(painter({...project,shots:[]},opts),/Missing/);
  project.shots[0].layers[0].children.push({type:'pose'});
  await assert.rejects(painter(project,opts),/empty group/);
});
test('B2 same shot projection for art, attachments and masks, even on draw failure',()=>{
  const camera=staging.shotView({focus:[4,6],center:[12,10],zoom:2});
  assert.deepEqual(camera.project([5,5]),[14,8]);
  const ctx=createCanvas(24,24).getContext('2d');
  assert.throws(()=>camera.draw(ctx,c=>{c.fillRect(5,5,1,1);throw Error('stop')}),/stop/);
  assert.equal(ctx.getImageData(14,8,1,1).data[3],255);
  assert.equal(ctx.getTransform().a,1);
  assert.throws(()=>staging.shotView({focus:[0,0],center:[0,0],zoom:0}));
});
test('B3 preserve world heading across close-ups and distinguish a real mirror',()=>{
  assert.deepEqual(staging.heading({from:3,to:1}),{facing:-1,scaleX:-1});
  assert.equal(staging.heading({from:3,to:1,art:-1}).scaleX,1);
  assert.equal(staging.heading({from:3,to:1,backwards:true}).facing,1);
  assert.equal(staging.heading({from:1,to:1,held:-1,mirror:true}).scaleX,1);
  assert.throws(()=>staging.heading({from:3,to:3}),/held/);
});
test('B5 independent mouth, blink and lead-in reject mismatches',()=>{
  assert.throws(()=>computeSpeechLevels('',1,30,-1),/timing/);
  const head=createCanvas(8,8);
  assert.throws(()=>drawB5PresenterRig(null,0,0,{closed:head,open:head,mid:head,
    blinking:true,blinkHeads:{closed:createCanvas(9,8)}}),/blinking/);
});
test('short phrase review leaves adjacent speech, cue contents and timing unchanged',()=>{
  const script='A bell rang.';
  const cues=[{text:'A bell',start:.2,end:.73},{text:'rang.',start:.73,end:1.6}];
  const words=[{word:'A',start:.2,end:.29},{word:'bell',start:.33,end:.72},{word:'rang.',start:.73,end:1.2}];
  const check=()=>checkText(script,cues,words,1.6,1).reading_review;
  const [r]=check();
  assert.ok(r.suggestion && r.suggestion.start>=.05 && r.suggestion.start<=.08);
  assert.equal(r.suggestion.end,.73); assert.equal(cues[0].start,.2);
  assert.equal(checkText(script,cues,null,1.6,1).reading_review[0].suggestion,null);
  cues[0].end=.6;cues[1].start=.6;words[1].end=.6;words[2].start=.6;
  assert.equal(check()[0].suggestion,null);
});
test('B6 production guide checks real cast and camera before native preview',()=>{
  const steps=installedWorkflow({style:'B6',ratio:'9:16'}).commands;
  const order=steps.map(x=>x.id);
  const probe=order.indexOf('camera-probe');
  assert.ok(order.indexOf('cast-preflight')>=0&&order.indexOf('cast-preflight')<probe&&probe<order.indexOf('preview'));
  assert.ok(steps[probe].argv.includes('--events')&&steps[probe].argv.includes('--trusted-code'));
});
test('B10 detect a one-frame float, a sunken foot and a missed grip',()=>{
  const sample={first:8,last:9,frames:[8,9].map(frame=>({frame,floor:9,
    soles:[[[1,8],[3,9]],[[4,6],[6,6]]],palm:[5,4],grip:[5,4]})),grips:[{first:9,last:9}]};
  assert.equal(staging.stance(sample).grips[0].frames,1);
  const p=sample.frames[1];
  for(const y of [6,12]){
    p.soles[0]=[[1,y],[3,y]];
    assert.throws(()=>staging.stance(sample),/foot at frame 9/);
  }
  p.soles[0]=[[1,9],[3,9]];p.grip=[6,7];
  assert.throws(()=>staging.stance(sample),/detached/);
  sample.frames.pop();assert.throws(()=>staging.stance(sample),/continuous/);
});

