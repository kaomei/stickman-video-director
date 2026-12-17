import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
import {initB5} from '../scripts/character-explainer.mjs';
import {checkProject,verifyComparison,musicSources,verifyDelivery} from '../scripts/b-delivery-check.mjs';
import {styleCheck} from '../scripts/b-style-check.mjs';
import {FFMPEG,hashFile,run} from '../scripts/autopilot-core.mjs';
const require=createRequire(import.meta.url);
function setup(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'linked-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return fs.realpathSync(dir);
}
function save(file,obj) {fs.writeFileSync(file,JSON.stringify(obj));}
test('B5 fresh project: a two-word story uses its own timing, relaxes, rejects stale anchors and diagnoses missing return', t=>{
  const project=path.join(setup(t),'project');
  const init=initB5(project), scene=path.join(project,'scene');
  const words=[{word:'Open',start:.1},{word:'tabs',start:1}];
  const cue={word_index:1,word:'tabs',meaning:'point to tabs',right:[790,651],rightStyle:'point'};
  save(path.join(scene,'word-timings.json'),{words});
  assert.deepEqual(JSON.parse(fs.readFileSync(init.presenter_cues)),[]);
  save(init.presenter_cues,[cue]);
  const gesture=require(path.join(scene,'presenter-gestures.cjs'));
  assert.equal(gesture.trace().status,'track_unused');
  assert.equal(gesture.pose(.5).activity,0);
  assert.equal(gesture.trace().status,'no_gesture');
  assert.equal(gesture.pose(1.15).rightStyle,'point');
  assert.equal(gesture.trace().status,'no_return');
  assert.deepEqual(gesture.pose(1.9).right,gesture.rest.right);
  assert.equal(gesture.trace().status,'motion_sampled');
  const {build}=require(path.join(scene,'runtime/b5-gesture-track.cjs'));
  assert.throws(()=>build(words,[{...cue,word_index:66}]),/recording/);
  assert.throws(()=>build(words,[{...cue,word:'incorrect'}]),/recording/);
  assert.throws(()=>build(words,[cue,cue]),/Overlapping/);
});
test('B6 and B8 initial scaffolds cannot be submitted as actual projects. B9 music conflict is surfaced',t=>{
  const dir=setup(t);
  for(const style of ['B6','B8']){
    save(path.join(dir,'project.json'),{style,title:'',stage:'needs_authoring',shots:[]});
    assert.throws(()=>checkProject(style,'16:9',dir),/authored/);
  }
  save(path.join(dir,'sound-plan.json'),{source:'original procedural sound and music'});
  save(path.join(dir,'music-provenance.json'),{tracks_actually_used:[{artist:'example',source:'fixture.wav'}]});
  assert.throws(()=>musicSources(dir),/procedural/);
});
test('Comparison pins the actual board and inputs. B5 standard preview stays pending and never satisfies strict QA',t=>{
  const dir=setup(t), media=path.join(dir,'fixture.mp4');
  run(FFMPEG,['-v','error','-f','lavfi','-i','testsrc2=s=160x90:r=10:d=1','-f','lavfi','-i','sine=frequency=440:duration=1','-c:v','libx264','-c:a','aac',media]);
  const style='B5',ratio='16:9',output=path.join(dir,'study');
  const args={style,ratio,media,scope:'local_preview'};
  assert.equal(verifyDelivery(args).record_checked,false);
  assert.throws(()=>verifyDelivery({...args,scope:'final_delivery'}),/Missing --report/);
  assert.throws(()=>verifyDelivery({...args,strictB5:true}),/Missing --report/);
  assert.throws(()=>verifyDelivery({...args,style:'B9'}),/--project/);
  const study=styleCheck({style,ratio,media,output});
  const proof=path.join(output,'review.json');
  assert.equal(verifyDelivery({...args,comparison:proof}).delivery_ready,false);
  assert.throws(()=>verifyComparison(study,styleCheck({style,ratio}),media,'corrupt'),/candidate/);
  const temp=path.join(dir,'report.json');
  save(temp,{style,ratio,delivery_classification:'local_preview',output:{file:media,sha256:hashFile(media)}});
  assert.throws(()=>verifyDelivery({...args,comparison:proof,report:temp,scope:'final_delivery'}),/scope/);
  const record=JSON.parse(fs.readFileSync(temp));
  save(temp,{...record,reference:record.output});
  assert.throws(()=>verifyDelivery({...args,comparison:proof,report:temp}),/own reference/);
  study.checks.appearance='wrong';
  assert.throws(()=>verifyComparison(study,styleCheck({style,ratio}),media,hashFile(media)),/direction/);
  fs.appendFileSync(study.board,'changed');
  assert.throws(()=>verifyDelivery({...args,comparison:proof}),/board/);
});

import {edgeProfile,lightingReview} from '../scripts/b3-edge-study.mjs';
test('B3 native optical study flags flat edges, ignores subtitles and leaves insufficient evidence open',()=>{
  const sample=n=>{
    const data=Buffer.alloc(720*720,10);
    for(let y=0;y<720;y++) {
      data.fill(232,y*720,y*720+60);
      data.fill(y>570?76:10+n,y*720+60,y*720+76);
    }
    return edgeProfile(data,720,720);
  };
  const row=(light,role='reference')=>({ratio:'16:9',role,full_resolution:[{light}]});
  assert.equal(sample(0).near_luma_delta,0);
  const report=lightingReview([row(sample(30)),row(sample(18)),row(sample(0),'candidate')]);
  assert.ok(report.indicators.every(i=>i.includes('below both'))&&report.indicators.length===2);
  assert.equal(report.source_study.source_sha256,require('../assets/b3/reference-manifest.json').source.sha256);
  assert.ok(report.source_study.near_luma_delta>report.source_study.outer_luma_delta);
  assert.equal(report.source_study.times_seconds.length,6);
  const empty=edgeProfile(Buffer.alloc(720*720),720,720);
  assert.equal(empty.near_luma_delta,null);
  assert.match(lightingReview([row(empty,'candidate')]).indicators[0],/insufficient/);
});

import {fileURLToPath} from 'node:url';
test('New B3 projects start at the calibrated strength in either layout without editing older projects',t=>{
  const base=setup(t),cli=fileURLToPath(new URL('../scripts/autopilot.mjs',import.meta.url));
  for (const ratio of ['16:9','9:16']) {
    const project=path.join(base,ratio.replace(':','x'));
    run(process.execPath,[cli,'init',project,'--style','B3','--ratio',ratio]);
    const data=JSON.parse(fs.readFileSync(path.join(project,'project.json')));
    assert.deepEqual(data.television,{enabled:true,intensity:.37});
    assert.equal(data.width>data.height,ratio==='16:9');
  }
});
