// Offline, synthetic masks. No model calls or private character files.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {spawnSync} from 'node:child_process';
import {ROOT} from '../scripts/autopilot-core.mjs';
import {artBrief} from '../scripts/b-art-direction.mjs';
import {recordArt} from '../scripts/b-art-result.mjs';
import {cutoutOuterBackground} from '../scripts/apimart-image.mjs';

function folder(t){
  const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'b6-matte-')));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}
async function paper({flip=false,native=false,jpeg=false}={}){
  const width=360,height=440,d=Buffer.alloc(width*height*4,255);
  const ink=[58,33,44],face=[252,241,238];
  const rect=(x,y,w,h,c)=>{
    for(let b=y;b<y+h;b++)for(let a=x;a<x+w;a++)d.set(c,4*(b*width+a));
  };
  // A 40% covered ink edge, a closed light face and separate white detail.
  rect(59,40,1,150,[176,166,171]);
  rect(60,40,220,150,ink);rect(70,50,200,130,face);
  rect(140,90,8,6,ink);rect(164,116,4,6,[255,255,255]);
  rect(122,190,100,215,ink);rect(133,214,55,60,[255,255,255]);
  // Small irregular gap close to the outside, with a fully inked barrier.
  rect(275,65,17,34,ink);
  for(let j=0;j<10;j++)rect(281+Math.floor(j/2),73+j,3,1,[255,255,255]);
  if(native){rect(0,0,55,height,[255,255,255,0]);rect(59,40,1,150,[58,33,44,102]);}
  const a=sharp(d,{raw:{width,height,channels:4}});
  if(flip)a.flop();
  return (jpeg?a.jpeg({quality:94,chromaSubsampling:'4:4:4'}):a.png()).toBuffer();
}
async function pixels(r){
  const d=await sharp(r.file).ensureAlpha().raw().toBuffer();
  return (x,y)=>{
    const i=4*((y-r.top)*r.w+x-r.left);
    return [...d.subarray(i,i+4)];
  };
}

for(const flip of [false,true])test('B6 recovers ink coverage and preserves enclosed whites, mirrored='+flip,async t=>{
  const raw=await paper({flip}),file=path.join(folder(t),'out.png');
  const r=await cutoutOuterBackground(raw,file,{style:'B6',evidence:true});
  const pixel=await pixels(r),at=(x,y)=>pixel(flip?359-x:x,y);
  const [red,green,blue,a]=at(59,100);
  assert.ok(Math.abs(a-102)<=2);
  assert.deepEqual([red,green,blue],[58,33,44]);
  assert.deepEqual(at(60,100),[58,33,44,255]);
  assert.deepEqual(at(110,77),[252,241,238,255]);
  assert.deepEqual(at(141,93),[58,33,44,255]);
  for(const [x,y] of [[165,118],[143,230]])assert.deepEqual(at(x,y),[255,255,255,255]);
  assert.equal(at(284,77)[3],0);
  assert.equal(r.edge_checks.strand_gaps.length,1);
  assert.ok(r.edge_checks.ink_pixels>=148);
  assert.equal(r.visual_acceptance,'pending');
});

test('B6 with existing alpha uses the previous transparent path byte for byte',async t=>{
  const dir=folder(t),raw=await paper({native:true});
  const old=await cutoutOuterBackground(raw,path.join(dir,'old.png'),{cleanHoles:true});
  const result=await cutoutOuterBackground(raw,path.join(dir,'now.png'),{style:'B6'});
  assert.equal(result.edge_checks,undefined);
  assert.deepEqual(fs.readFileSync(old.file),fs.readFileSync(result.file));
  assert.deepEqual((await pixels(result))(59,100),[58,33,44,102]);
});

test('B6 JPEG rejects an issue-free old white rim before registration and accepts the repaired pair',async t=>{
  const project=folder(t),file=name=>path.join(project,name);
  const bytes=await paper({jpeg:true}),image=file('test.jpg'),brief=file('test.json');
  fs.writeFileSync(image,bytes);
  const opts={project,style:'B6',asset:'character',image,brief,receipt:'art.json',resultId:'synthetic-test',tool:'other_image_model'};
  fs.writeFileSync(brief,JSON.stringify(artBrief({...opts,prompt:'A new messenger.',suggest:true})));
  const old=await cutoutOuterBackground(bytes,file('old.png'),{cleanHoles:true,evidence:true});
  const proof=old.file+'.prep.json';
  fs.writeFileSync(proof,JSON.stringify({...JSON.parse(fs.readFileSync(proof)),style:'B6'}));
  const check=f=>spawnSync(process.execPath,[path.join(ROOT,'scripts/b-cutout.mjs'),'--check-b6-edges','--input',image,'--prepared',f],{encoding:'utf8'});
  assert.deepEqual(old.issues,[]);
  assert.equal(check(old.file).status,2);
  assert.throws(()=>recordArt({...opts,prepared:old.file}),/B6_EDGE_CHECK/);
  const r=await cutoutOuterBackground(bytes,file('new.png'),{style:'B6',evidence:true});
  const [red,green,blue,a]= (await pixels(r))(59,100);
  assert.ok(a>70&&a<140&&Math.max(red,green,blue)<90);
  assert.equal(check(r.file).status,0);
  recordArt({...opts,prepared:r.file});
});
