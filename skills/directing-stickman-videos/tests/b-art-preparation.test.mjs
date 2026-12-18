// Synthetic geometric masks and existing local assets only. No generation or network.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {createCanvas} from '@napi-rs/canvas';
import {ROOT} from '../scripts/autopilot-core.mjs';
import {styleCheck} from '../scripts/b-style-check.mjs';
import {artBrief} from '../scripts/b-art-direction.mjs';
import {recordArt,verifyArt} from '../scripts/b-art-result.mjs';
import {cutoutOuterBackground,parseLock,lockRegionOntoBefore} from '../scripts/apimart-image.mjs';

function folder(t){
  const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'offline-matte-')));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}
function mask(scale=1,flip=false){
  const c=createCanvas(300*scale,480*scale),g=c.getContext('2d');
  g.scale(scale,scale);
  if(flip){g.translate(300,0);g.scale(-1,1);}
  g.fillStyle='#fff';g.fillRect(0,0,300,480);
  g.lineWidth=5;g.strokeStyle='#161412';
  g.strokeRect(60,20,150,149);
  g.fillStyle='#121110';g.fillRect(110,80,12,13);
  g.strokeRect(90,169,81,160);
  g.beginPath();g.moveTo(171,184);g.lineTo(245,239);g.lineTo(171,293);g.stroke();
  g.beginPath();g.arc(194,289,13,0,Math.PI*2);g.stroke();
  g.fillRect(93,328,8,130);
  return c.toBuffer('image/png');
}
async function pixels(r){
  const bytes=await sharp(r.file).ensureAlpha().raw().toBuffer();
  return (x,y)=>{const i=((y-r.top)*r.w+x-r.left)*4;return [...bytes.subarray(i,i+4)];};
}
for(const [scale,flip] of [[1,false],[2,true]]){
  test('B6 removes only the side gap at scale '+scale,async t=>{
    const dir=folder(t),src=mask(scale,flip);
    const r=await cutoutOuterBackground(src,path.join(dir,'out.png'),{style:'B6'});
    const at=await pixels(r);
    const color=(x,y)=>at((flip?300-x:x)*scale,y*scale);
    assert.equal(r.holes.length,1);
    assert.equal(color(200,239)[3],0);
    assert.deepEqual(color(90,59),[255,255,255,255]);
    assert.deepEqual(color(115,85),[18,17,16,255]);
    assert.equal(color(121,243)[3],255);
    assert.equal(color(194,289)[3],255);
    const p=await cutoutOuterBackground(src,path.join(dir,'prop.png'),{style:'B1',asset:'prop',cleanHoles:true});
    assert.equal((await pixels(p))((flip?100:200)*scale,239*scale)[3],255);
  });
}

function lines(extra){
  const c=createCanvas(320,410),g=c.getContext('2d');
  g.strokeStyle='#171411';g.lineWidth=4;
  g.beginPath();g.arc(98,86,60,0,Math.PI*2);g.stroke();
  g.fillStyle='#111';g.fillRect(116,80,6,12);
  g.beginPath();g.moveTo(98,146);g.lineTo(98,390);g.stroke();
  for(const y of extra?[164,206,248]:[164,206]){
    g.beginPath();g.moveTo(98,y);g.lineTo(247,206);g.stroke();
  }
  return c.toBuffer('image/png');
}
test('B1 backs the closed head only, isolates stacked paths, and binds the usable image',async t=>{
  const project=folder(t),image=path.join(project,'input.png'),prepared=path.join(project,'ready.png');
  fs.writeFileSync(image,lines(false));
  const r=await cutoutOuterBackground(fs.readFileSync(image),prepared,{style:'B1',evidence:true});
  const at=await pixels(r);
  assert.deepEqual(r.issues,[]);
  assert.deepEqual(at(96,68),[255,255,255,255]);
  assert.equal(at(119,86)[0],17);
  assert.equal(at(150,191)[3],0);
  const bad=path.join(project,'bad.png');
  const flagged=await cutoutOuterBackground(lines(true),bad,{style:'B1',evidence:true});
  assert.deepEqual(flagged.issues,['B1_EXTRA_STROKE_CHECK']);
  assert.ok(!fs.existsSync(bad)&&fs.existsSync(bad+'.review.png'));
  const brief=path.join(project,'brief.json');
  const config={style:'B1',asset:'character',project,brief,image,receipt:'receipt.json',resultId:'synthetic-test-only',tool:'imagegen'};
  fs.writeFileSync(brief,JSON.stringify(artBrief({...config,prompt:'Synthetic test',suggest:true})));
  assert.throws(()=>recordArt({...config,prepared:flagged.file}),/prepared path/);
  recordArt({...config,prepared});
  const layer={...config,image:prepared,forLayer:true};
  assert.equal(verifyArt(layer).visual_acceptance,'not_reviewed');
  assert.throws(()=>verifyArt({...config,forLayer:true}),/wrong image/);
  fs.appendFileSync(prepared+'.prep.json',' ');
  assert.throws(()=>verifyArt(layer),/changed preparation/);
});
test('B4 original PNG decodes, composites locally and refuses broken or empty regions',async t=>{
  const before=path.join(ROOT,'assets/b4/reference-01-motor-room.png');
  const output=path.join(folder(t),'locked.png');
  const after=await sharp(before).negate({alpha:false}).png().toBuffer();
  const spec=parseLock('915,124,201,308','1280x720','11');
  for(const value of ['10,10,0,4','1250,50,40,50','-1,0,4,4','0,,4,4'])assert.throws(()=>parseLock(value));
  await assert.rejects(lockRegionOntoBefore(before,before,output,spec),/no visible/);
  await assert.rejects(lockRegionOntoBefore(before,after,before,spec),/separate/);
  const r=await lockRegionOntoBefore(before,after,output,{...spec,evidence:true,overwrite:false});
  assert.equal(r.changedOutside,0);assert.ok(r.changedInside>0);
  await assert.rejects(lockRegionOntoBefore(before,after,output,{...spec,evidence:true,overwrite:false}),/fresh output/);
});
test('Style routing provides offline preparation and role-specific directions',()=>{
  for(const style of ['B1','B4','B6']){
    const {checks,art_preparation}=styleCheck({style,ratio:'16:9'});
    assert.ok(fs.existsSync(art_preparation.offline[1]));
    for(const [asset,guard] of Object.entries(checks.asset_guards)){
      const config={style,asset,suggest:true,references:style==='B4'?[path.join(ROOT,'assets/b4/reference-01-motor-room.png')]:[]};
      const b=artBrief({...config,prompt:'Test scope'});
      assert.ok(b.prompt.includes(guard));
      assert.equal(artBrief({...config,prompt:b.prompt}).prompt,b.prompt);
    }
  }
});


test('B1 isolated prop flags a pair of loose ink strokes without deleting them',async t=>{
  const dir=folder(t),c=createCanvas(360,360),g=c.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,360,360);
  g.lineWidth=3;g.strokeRect(60,65,220,245);
  const prep=async name=>cutoutOuterBackground(c.toBuffer('image/png'),path.join(dir,name+'.png'),{style:'B1',asset:'prop'});
  assert.deepEqual((await prep('alone')).issues,[]);
  for(const y of [34,43]){
    g.beginPath();g.moveTo(118,y);g.lineTo(142,y-12);g.stroke();
  }
  const r=await prep('pair');
  assert.deepEqual(r.issues,['B1_DETACHED_MARKS_CHECK']);
  assert.ok(!fs.existsSync(path.join(dir,'pair.png')));
  assert.equal((await pixels(r))(130,28)[3],255);
});

// Synthetic closed regions only. No client artwork, remote calls or model fixtures.
function supportMask({paper=false,scale=1,flip=false,card=false,open=false}={}){
  const c=createCanvas(395*scale,540*scale),g=c.getContext('2d');
  g.scale(scale,scale);
  if(flip){g.translate(395,0);g.scale(-1,1);}
  g.fillStyle='#fff';
  if(paper)g.fillRect(0,0,395,540);
  g.strokeStyle='#121212';g.lineWidth=4;
  const line=(...points)=>{
    g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.stroke();
  };
  const oval=(x,y,w,h)=>{
    g.beginPath();g.ellipse(x,y,w,h,0,0,2*Math.PI);g.stroke();
  };
  oval(166,85,63,63);
  line([159,148],[107,320],[65,482]);
  line([107,320],[198,475]);
  oval(65,490,23,8);oval(198,483,23,8);
  if(card)g.strokeRect(159,148,149,115);
  else line([235,264],[153,225],[159,148],[253,203],[297,264]);
  oval(235,275,12,12);oval(297,275,12,12);
  if(!open)line([247,275],[285,275]);
  g.strokeRect(262,275,8,108);
  return c.toBuffer('image/png');
}
for(const [paper,flip,scale] of [[false,false,1],[true,true,2],[true,false,1],[false,true,2]]){
  test('B1 checks solids and a near-square arm gap '+JSON.stringify({paper,flip,scale}),async t=>{
    const input=supportMask({paper,flip,scale}),file=path.join(folder(t),'prepared.png');
    const r=await cutoutOuterBackground(input,file,{style:'B1',evidence:true});
    assert.deepEqual(r.issues,[]);
    const at=await pixels(r),xy=(x,y)=>at(scale*(flip?395-x:x),scale*y);
    for(const [x,y] of [[166,75],[235,275],[297,275],[65,490],[198,483],[266,340]])
      assert.deepEqual(xy(x,y),[255,255,255,255]);
    assert.equal(xy(202,209)[3],0);
    assert.equal(xy(253,275)[3],255);
    assert.equal(r.alpha_checks.filter(x=>x.role==='hand').length,2);
    assert.ok(r.alpha_checks.some(x=>x.role==='arm_gap'&&!x.opaque));
    assert.ok(r.alpha_checks.every(x=>x.bad===0));
    assert.equal(r.visual_acceptance,'pending');
  });
}

test('B1 isolates missing grip contact and preserves an ambiguous solid white card',async t=>{
  const dir=folder(t);
  for(const [id,input,issue] of [['card',supportMask({paper:true,card:true}),'B1_ARM_GAP_CHECK'],
    ['open',supportMask({open:true}),'B1_HAND_ALPHA_CHECK']]){
    const file=path.join(dir,id+'.png');
    const r=await cutoutOuterBackground(input,file,{style:'B1',evidence:true});
    assert.ok(r.issues.includes(issue),id+JSON.stringify(r.issues));
    assert.equal(r.file,file+'.review.png');assert.ok(!fs.existsSync(file));
    if(id==='card')assert.deepEqual((await pixels(r))(202,209),[255,255,255,255]);
  }
});

test('B1 rejects stale masks with valid fingerprints even after another pair passed',async t=>{
  const {createHash}=await import('node:crypto');
  const sha=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const project=folder(t),image=path.join(project,'raw.png'),prepared=path.join(project,'out.png');
  const input=supportMask({paper:true}),brief=path.join(project,'brief.json');
  fs.writeFileSync(image,input);
  const r=await cutoutOuterBackground(input,prepared,{style:'B1',evidence:true});
  const args={style:'B1',asset:'character',project,image,brief,prepared,receipt:'receipt.json',
    resultId:'synthetic-test-only',tool:'imagegen'};
  fs.writeFileSync(brief,JSON.stringify(artBrief({...args,prompt:'Synthetic test',suggest:true})));
  recordArt(args);
  const layer={...args,image:prepared,forLayer:true};
  assert.ok(verifyArt(layer).ok);
  const receipt=path.join(project,args.receipt),proof=prepared+'.prep.json';
  const info=JSON.parse(fs.readFileSync(proof)),data=JSON.parse(fs.readFileSync(receipt));
  const png=fs.readFileSync(prepared);
  delete info.alpha_checks;
  for(const [x,y,width,height,alpha,issue] of [
    [232,272,6,6,0,/B1_HAND_ALPHA_CHECK/],[55,488,18,4,0,/B1_FOOT_ALPHA_CHECK/],
    [265,290,2,60,0,/B1_SHAFT_ALPHA_CHECK/],[184,192,30,24,255,/B1_ARM_GAP_ALPHA_CHECK/]
  ]){
    const raw=await sharp(png).ensureAlpha().raw().toBuffer();
    for(let j=0;j<height;j++)for(let i=0;i<width;i++)raw[4*((y+j-r.top)*r.w+x+i-r.left)+3]=alpha;
    fs.writeFileSync(prepared,await sharp(raw,{raw:{width:r.w,height:r.h,channels:4}}).png().toBuffer());
    info.sha256=data.prepared.sha256=sha(prepared);
    fs.writeFileSync(proof,JSON.stringify(info));data.prepared.evidence_sha256=sha(proof);
    fs.writeFileSync(receipt,JSON.stringify(data));
    assert.throws(()=>verifyArt(layer),issue);
    assert.throws(()=>recordArt({...args,receipt:'retry.json'}),issue);
  }
});
