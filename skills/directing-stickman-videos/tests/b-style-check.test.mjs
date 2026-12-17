import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {styleCheck, verifyReference} from '../scripts/b-style-check.mjs';
import {writeContactSheet,sidecarCues} from '../scripts/autopilot-render.mjs';
import {FFMPEG, run} from '../scripts/autopilot-core.mjs';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {drawB3Silhouette,drawB2Stickman} from '../scripts/b-code-motion-kit.mjs';
import {CAPTION_PRESETS} from '../scripts/b-style-quality.mjs';
import {bStyleCaptionLayout} from '../scripts/b-style-portrait.mjs';
test('installed anchors for all ten styles, each orientation, scoped evidence only',()=>{
 for(let i=1;i<=10;++i) for(const ratio of ['16:9','9:16']) {
  const r=styleCheck({style:'B'+i,ratio});
  assert.ok(r.references.length>=2);
  assert.equal(r.references.some(ref=>ref.scope==='native'),!(i===5 && ratio==='9:16'));
  assert.equal(r.delivery_ready,false);
 }
 assert.throws(()=>styleCheck({style:'B11',ratio:'16:9'}));
 assert.throws(()=>styleCheck({style:'B2',ratio:'1:1'}));
 assert.throws(()=>verifyReference({file:'assets/b1/approved-2026-10-23.mp4',sha256:'bad'}),/changed/);
});
test('B2 eyes stay separate, B3 has a solid blank head, landscape presets follow the samples',()=>{
 const c=createCanvas(240,260).getContext('2d');
 drawB2Stickman(c,{x:110,footY:240,gaze:0});
 const red=(x,y)=>c.getImageData(x,y,1,1).data[0];
 assert.ok(red(104,38)<80 && red(116,38)<80 && red(110,38)>220);
 drawB3Silhouette(c,{head:[110,42],neck:[110,95],hip:[110,145],arms:[],legs:[]});
 assert.ok(red(104,38)>225 && red(110,38)>225);
 assert.deepEqual(CAPTION_PRESETS,{B1:28,B2:27,B3:34});
 assert.equal(bStyleCaptionLayout({style:'B2',width:1280,height:720}).box_height,48);
});
test('B4 accessibility cue includes poster narration exactly once, no body mutation or overlap',()=>{
 const p={style:'B4',fps:30,shots:[{end:2}],openingCaption:{start:0,end:2,text:'Open.'},captions:[{start:2,end:3,text:'Close.'}]};
 assert.equal(sidecarCues(p,1)[0].end,1);
 assert.equal(sidecarCues(p,3).length,2);assert.equal(p.captions.length,1);
 p.openingCaption.end=2.01;assert.throws(()=>sidecarCues(p,3),/openingCaption/);
});
test('nine different encoded frames stay distinct on the actual sheet, wrong ratio rejected',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'style-board-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const movie=path.join(dir,'sample.mp4'), sheet=path.join(dir,'frames.png');
 run(FFMPEG,['-v','error','-f','lavfi','-i','nullsrc=s=160x90:r=9:d=1,geq=lum=20+N*23:cb=128:cr=128','-c:v','libx264',movie]);
 writeContactSheet(movie,sheet,9,9,180);
 const img=await loadImage(sheet),c=createCanvas(960,540).getContext('2d');
 c.drawImage(img,0,0);
 const red=Array.from({length:9},(_,i)=>c.getImageData(160+i%3*320,90+Math.floor(i/3)*180,1,1).data[0]);
 assert.equal(new Set(red).size,9);
 assert.throws(()=>styleCheck({style:'B3',ratio:'9:16',media:movie}),/mismatch/);
 const opts={style:'B2',ratio:'16:9',media:movie,output:path.join(dir,'check')};
 const r=styleCheck(opts);
 assert.ok(fs.existsSync(r.board));assert.equal(r.rows.at(-1).role,'candidate');
 assert.throws(()=>styleCheck(opts),/fresh/);
});
