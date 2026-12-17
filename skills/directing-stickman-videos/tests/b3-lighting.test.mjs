import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import {televisionFinish} from '../scripts/b3-graphics.mjs';
import {FFMPEG, run} from '../scripts/autopilot-core.mjs';
import {styleCheck} from '../scripts/b-style-check.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

for (const [w,h] of [[720,1280],[1280,720]]) test('B3 optical finish and clean bypass '+w+'x'+h, () => {
  const image = createCanvas(w,h), ctx = image.getContext('2d');
  const small = () => createCanvas(Math.ceil(w/3),Math.ceil(h/3));
  const work = {screen:createCanvas(w,h), reduced:small(), diffusion:small()};
  const y=h/2, x=w/2-64;
  function source() {
    ctx.resetTransform();
    ctx.fillStyle='#060607'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#efefef'; ctx.fillRect(x,y-64,128,128);
    ctx.fillStyle='#76777a'; ctx.fillRect(x,y+130,128,108);
    ctx.scale(w/1280,w/1280);
  }
  source(); const raw=Buffer.from(image.data());
  televisionFinish(ctx, work, w,h,0);
  assert.deepEqual(Buffer.from(image.data()),raw);
  televisionFinish(ctx,work,w,h);
  const finished=Buffer.from(image.data());
  const rgb=(u,v=y)=>[...finished.subarray((v*w+u)*4,(v*w+u)*4+3)];
  assert.ok(rgb(x+64)[1]>234 && rgb(x-72)[1]<10);
  assert.ok(rgb(x-4)[1]>rgb(x-12)[1] && rgb(x-12)[1]>rgb(x-72)[1]+5);
  assert.ok(rgb(x)[2]>rgb(x)[0]+25);
  assert.ok(rgb(x+127)[0]>rgb(x+127)[2]+25);
  assert.ok(rgb(x+60,y+170)[1]>105 && rgb(x+60,y+170)[1]<192);
  assert.ok(rgb(x+60,y+170)[1]>rgb(x+60,y+171)[1]);
  source(); televisionFinish(ctx,work,w,h);
  assert.ok(finished.equals(Buffer.from(image.data())), 'No optical flicker or stale scratch pixels');
});

test('portrait B3 includes both lighting studies and native decoded details',t=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'b3-light-'));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const media=path.join(temp,'check.mp4');
  run(FFMPEG,['-v','error','-f','lavfi','-i','color=c=gray:s=180x320:r=12:d=1','-c:v','libx264',media]);
  const report=styleCheck({style:'B3',ratio:'9:16',media,output:path.join(temp,'review')});
  assert.deepEqual(report.rows.map(r=>r.ratio),['9:16','16:9','16:9','9:16']);
  assert.equal(report.rows.at(-1).role,'candidate');
  assert.ok(report.rows.every(row=>row.full_resolution.length===3 && row.full_resolution.every(f=>fs.existsSync(f.image))));
  const header=fs.readFileSync(report.rows.at(-1).full_resolution[1].image);
  assert.equal(header.readUInt32BE(16),180); assert.equal(header.readUInt32BE(20),320);
  assert.equal(report.delivery_ready,false);
});
