import test from 'node:test';
import assert from 'node:assert/strict';
import {styleCheck,inspectVideo} from '../scripts/b-style-check.mjs';
import {artBrief} from '../scripts/b-art-direction.mjs';

const channels=[null,'PsychToonsHQ','BradikininVideos','BeanieSurvives',null,'RicksClips3000',null,'HeyHistorically','abettermind',null];
test('Each public attribution and film moment belongs to this mode',()=>{
 for (const ratio of ['16:9','9:16']) for (const [i,name] of channels.entries()) {
  const r=styleCheck({style:'B'+(i+1),ratio});
  assert.equal(r.checks.study.channel,name?'https://www.youtube.com/@'+name:null);
  for(const row of r.study_frames){
   const duration=inspectVideo(row.file).duration;
   assert(r.references.some(a=>a.sha256===row.source_sha256));
   assert(row.times.every(t=>t>=0 && t<duration));
   if(i===9)assert.equal(row.scope,'native');
  }
  if(i===7){
   assert(r.study_frames[0].file.endsWith('kingdom-without-dawn.mp4'));
   assert(r.references.some(a=>a.file.endsWith('dawn-s04-s08-motion-v1.mp4')));
  }
  assert.equal(r.visual_acceptance,'not_reviewed');
 }
});
test('A character-only guide cannot substitute for a painted room or court',()=>{
 for (const style of ['B6','B8']) {
  const r=styleCheck({style,ratio:'16:9'});
  const p={style,asset:'plate',prompt:'A new location for this story.'};
  const art=artBrief({...p,suggest:true});
  assert.deepEqual(art.references,r.artwork.filter(a=>a.role==='environment study').map(a=>a.file));
  assert.ok(art.prompt.includes(r.checks.study.art));
  assert.throws(()=>artBrief({...p,references:[r.artwork[0].file]}),/Missing required/);
  assert.equal(artBrief({...p,...art}).prompt,art.prompt);
 }
});
