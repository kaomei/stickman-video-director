import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {recordArt} from '../scripts/b-art-result.mjs';
import {artBrief} from '../scripts/b-art-direction.mjs';
import {validateB5Production, checkB5Motion} from '../scripts/b5-production-quality.mjs';

const require = createRequire(import.meta.url), sharp = require('sharp');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pack = path.join(root, 'assets/b5'), cli = path.join(root, 'scripts/character-explainer.mjs');
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const write = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
const svg = t => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#eee8df"/><rect x="${20 + 12*t}" y="35" width="24" height="40" fill="#202020"/></svg>`);
const run = args => spawnSync(process.execPath, [cli, ...args], {encoding:'utf8', maxBuffer:2e6});
async function fixture(t) {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'b5-quality-')));
  t.after(() => fs.rmSync(tmp, {recursive:true, force:true}));
  const dir = path.join(tmp, 'project'), scene = path.join(dir, 'scene');
  fs.mkdirSync(scene, {recursive:true});
  const c = {width:320, height:180, fps:12, duration:4};
  write(path.join(dir, 'project.json'), {style:'B5', renderer:'character-explainer-code-v1'});
  write(path.join(scene, 'config.json'), c);
  await sharp(svg(0)).png().toFile(path.join(scene, 'presenter.png'));
  for (const f of ['Instrument-Sans-1.ttf', 'Anton-0.ttf']) fs.copyFileSync(path.join(pack, 'example/assets/fonts', f), path.join(scene, f));
  const mixed = spawnSync(process.env.FFMPEG || 'ffmpeg', ['-v','error','-f','lavfi','-i','sine=frequency=440:duration=4','-c:a','pcm_s16le',path.join(scene,'mix.wav')], {encoding:'utf8'});
  assert.equal(mixed.status, 0, mixed.stderr);
  const lock = name => ({path:name, sha256:sha(path.join(scene, name))});
  const q = {
    presenter:{kind:'real_person', ...lock('presenter.png'), identity_anchor:'Synthetic test identity, not celebrity likeness', style_anchor:'Synthetic B5 gate fixture, not creative acceptance', static_approval:'Engineering fixture only; no human/creative approval claimed', source:{type:'image_tool', tool:'other-agent-image-tool', model:'user-selected-model', prompt:'Synthetic recorded fixture; no real generation occurred', references:[]}},
    captions:{preset:'b5-instrument-anton-v1', font:lock('Instrument-Sans-1.ttf'), title_font:lock('Anton-0.ttf'), semantic_review:'Synthetic engineering fixture only; no real caption review claimed'},
    sound:[{kind:'ambience', start:0, end:4, reason:'Synthetic coverage fixture', ...lock('mix.wav'), rights:'Locally synthesized test tone'}],
    sound_review:'Engineering fixture only; no physical listening claimed', mix:lock('mix.wav'),
    motion:[{start:0, end:4, role:'prop', reason:'Test square shifts locally', region:[10,20,100,100]}]
  };
  const brief=artBrief({style:'B5',asset:'character',prompt:q.presenter.source.prompt,suggest:true});
  write(path.join(tmp,'test-brief.json'),brief);
  Object.assign(q.presenter.source,{prompt:brief.prompt,art_receipt:'test-receipt.json'});
  recordArt({project:scene,style:'B5',asset:'character',image:path.join(scene,'presenter.png'),brief:path.join(tmp,'test-brief.json'),
    tool:'other_image_model',resultId:'TEST-ONLY',receipt:q.presenter.source.art_receipt});
  const save = () => write(path.join(scene, 'production.json'), q);
  save();
  const render = {qualityFrame:svg, frame:svg, productionAssets:[lock('presenter.png')]};
  return {tmp,dir,scene,c,q,save,lock,render,validate:() => validateB5Production({dir,c},pack)};
}

test('only the byte-identical historical example bypasses the new-story manifest', async t => {
  const f = await fixture(t);
  fs.rmSync(f.scene, {recursive:true}); fs.cpSync(path.join(pack,'example'),f.scene,{recursive:true});
  assert.equal(f.validate().mode, 'exact_approved_legacy');
  fs.appendFileSync(path.join(f.scene,'renderer.cjs'), '\n// changed story\n');
  assert.throws(f.validate, /new stories require scene\/production.json/);
});

test('B5 accepts provider-neutral generated or supplied rasters without a Codex requirement', async t => {
  const f = await fixture(t);
  assert.equal(f.validate().presenter.source, 'image_tool');
  await checkB5Motion(f.validate(), f.render, sharp);
  for (const type of ['user_supplied','approved_reuse']) {
    f.q.presenter.source = {type, origin:'Accepted project asset; fixture only', references:[]}; f.save();
    assert.equal(f.validate().presenter.source, type);
  }
});

test('B5 rejects missing approval, fake provider metadata, changed hashes and new code likenesses', async t => {
  const f = await fixture(t), original = structuredClone(f.q);
  for (const key of ['identity_anchor','style_anchor','static_approval']) {
    f.q.presenter[key] = ''; f.save(); assert.throws(f.validate, /anchor|approval/);
    Object.assign(f.q, structuredClone(original));
  }
  for (const key of ['tool','model','prompt']) {
    f.q.presenter.source[key] = ''; f.save(); assert.throws(f.validate, /tool\/model/);
    Object.assign(f.q, structuredClone(original));
  }
  f.q.presenter.source.type = 'original_code'; f.save(); assert.throws(f.validate, /not SVG\/Canvas/);
  Object.assign(f.q, structuredClone(original));
  f.q.presenter.sha256 = '0'.repeat(64); f.save(); assert.throws(f.validate, /hash changed/);
  fs.writeFileSync(path.join(f.scene,'code-face.svg'),svg(0));
  Object.assign(f.q, structuredClone(original)); Object.assign(f.q.presenter,f.lock('code-face.svg')); f.save();
  assert.throws(f.validate, /not SVG\/Canvas/);
  f.q.presenter.source = {type:'approved_reuse',origin:'Not the bundled accepted rig',references:[]}; f.save();
  assert.throws(f.validate, /not SVG\/Canvas/);
  f.q.presenter.kind = 'original_simple'; f.q.presenter.source.type = 'original_code'; f.save();
  assert.equal(f.validate().presenter.kind, 'original_simple');
});

test('B5 preserves only the exact approved code-native Spider-Man identity exception', async t => {
  const f = await fixture(t);
  fs.copyFileSync(path.join(pack,'example/assets/rig/spider-approved.svg'),path.join(f.scene,'accepted.svg'));
  Object.assign(f.q.presenter,f.lock('accepted.svg'),{kind:'complex_character',source:{type:'approved_reuse',origin:'Exact existing bundled identity; engineering reuse',references:[]}}); f.save();
  const evidence = f.validate(); assert.equal(evidence.presenter.approvedRigReuse,true);
  await checkB5Motion(evidence,{...f.render,productionAssets:[f.lock('accepted.svg')]},sharp);
  fs.appendFileSync(path.join(f.scene,'accepted.svg'),'\n'); Object.assign(f.q.presenter,f.lock('accepted.svg')); f.save();
  assert.throws(f.validate,/not SVG\/Canvas/);
});

test('B5 requires continuous quiet bed coverage, causal sound notes and default typography without an override', async t => {
  const f = await fixture(t), original = structuredClone(f.q);
  f.q.sound = []; f.save(); assert.throws(f.validate,/sound ledger/);
  Object.assign(f.q,structuredClone(original)); f.q.sound[0].kind = 'dialogue'; f.save(); assert.throws(f.validate,/background gaps/);
  Object.assign(f.q,structuredClone(original)); f.q.sound[0].end = 1; f.save(); assert.throws(f.validate,/background gaps/);
  f.q.sound.push({kind:'quiet',start:1,end:4,reason:'Deliberate test pause'}); f.save(); assert.equal(f.validate().mode,'new_story');
  f.q.sound[1].reason = ''; f.save(); assert.throws(f.validate,/cue\/time\/reason/);
  Object.assign(f.q,structuredClone(original)); f.q.captions.preset='generic-default'; f.save(); assert.throws(f.validate,/Instrument Sans\/Anton/);
  Object.assign(f.q,structuredClone(original)); f.q.captions.font=f.lock('Anton-0.ttf'); f.save(); assert.throws(f.validate,/font changed/);
});

test('B5 permits an explicit user font/effect treatment without a second approval prompt', async t => {
  const f = await fixture(t), before = f.validate().manifest_sha256;
  f.q.captions.preset = 'fixture-user-editorial';
  f.q.captions.font = f.lock('Anton-0.ttf');
  f.q.captions.title_font = f.lock('Instrument-Sans-1.ttf');
  f.q.captions.override = {kind:'user_choice', reason:'Fixture requests a different font/effect', user_approval:'Synthetic user request fixture, not actual creative approval', treatment:'Anton captions, Instrument Sans titles, red emphasis; maintain readable safe bounds'};
  f.save();
  const evidence = f.validate();
  assert.equal(evidence.captions.override.kind,'user_choice');
  assert.equal(evidence.captions.preset,'fixture-user-editorial');
  assert.equal(evidence.captions.font_sha256,f.lock('Anton-0.ttf').sha256);
  assert.notEqual(evidence.manifest_sha256,before);
  await checkB5Motion(evidence,f.render,sharp);
});

test('B5 language fallback changes font assets but does not silently choose another design preset', async t => {
  const f = await fixture(t);
  fs.copyFileSync(path.join(root,'assets/fonts/NotoSans.ttf'),path.join(f.scene,'localized.ttf'));
  f.q.captions.font = f.lock('localized.ttf');
  f.q.captions.title_font = f.lock('localized.ttf');
  f.q.captions.override = {kind:'language_fallback', language:'tr', reason:'Synthetic localization fixture, not glyph-coverage certification', treatment:'Use the supplied localized font; preserve headline/caption hierarchy and semantic layout'};
  f.save();
  assert.equal(f.validate().captions.override.language,'tr');
  f.q.captions.preset = 'unrequested-design'; f.save();
  assert.throws(f.validate,/Instrument Sans\/Anton/);
});

test('B5 rejects unscoped typography bypasses and retains font, semantic, sound and motion gates', async t => {
  const f = await fixture(t), valid = {kind:'user_choice', reason:'Synthetic scoped test', user_approval:'Synthetic request fixture only', treatment:'Alternate fixture font'};
  for (const override of [null, {}, {kind:'anything',reason:'x'}, {...valid,reason:''}, {...valid,user_approval:''}, {...valid,treatment:''}, {kind:'language_fallback',reason:'x',treatment:'x'}, {kind:'language_fallback',reason:'x',language:'zh-CN'}]) {
    f.q.captions.override = override; f.save(); assert.throws(f.validate,/override|request|treatment|language/);
  }
  f.q.captions.override = valid; f.q.captions.font = f.lock('Anton-0.ttf'); f.save();
  assert.equal(f.validate().mode,'new_story');
  const original = structuredClone(f.q);
  f.q.captions.semantic_review=''; f.save(); assert.throws(f.validate,/semantic/);
  Object.assign(f.q,structuredClone(original)); f.q.captions.font.sha256='0'.repeat(64); f.save(); assert.throws(f.validate,/hash changed/);
  Object.assign(f.q,structuredClone(original)); f.q.captions.title_font.path='../outside.ttf'; f.save(); assert.throws(f.validate,/local-only/);
  Object.assign(f.q,structuredClone(original)); f.q.sound=[]; f.save(); assert.throws(f.validate,/sound ledger/);
  Object.assign(f.q,structuredClone(original)); f.q.motion=[]; f.save(); assert.throws(f.validate,/inactive/);
  Object.assign(f.q,structuredClone(original)); f.q.presenter.static_approval=''; f.save(); assert.throws(f.validate,/approval/);
});

test('B5 rejects static/fake raster/missing render-path evidence and samples real local pixels', async t => {
  const f = await fixture(t), q = f.validate();
  await assert.rejects(checkB5Motion(q,{...f.render,qualityFrame:undefined},sharp),/qualityFrame/);
  await assert.rejects(checkB5Motion(q,{...f.render,productionAssets:[]},sharp),/actual locked presenter/);
  await assert.rejects(checkB5Motion(q,{...f.render,qualityFrame:()=>svg(0)},sharp),/no visible pixel change/);
  const result = await checkB5Motion(q,f.render,sharp); assert(result.motion_samples[0].changed_pixels>8);
  f.q.motion=[]; f.save(); assert.throws(f.validate,/inactive/);
  f.q.motion=[{start:0,end:4,role:'caption',reason:'Not local picture',region:[10,20,100,100]}]; f.save(); assert.throws(f.validate,/actor\/prop\/information/);
  f.q.motion[0].role='prop'; f.q.motion[0].region=[0,0,320,180]; f.save(); assert.throws(f.validate,/local picture region/);
  fs.writeFileSync(path.join(f.scene,'fake.png'),Buffer.from([137,80,78,71,13,10,26,10]));
  Object.assign(f.q.presenter,f.lock('fake.png')); f.q.motion=[{start:0,end:4,role:'prop',reason:'Test motion',region:[10,20,100,100]}]; f.save();
  assert.throws(f.validate,/wrong image|changed output/);
  f.q.presenter.source={type:'user_supplied',references:[]}; f.save();
  await assert.rejects(checkB5Motion(f.validate(),{...f.render,productionAssets:[f.lock('fake.png')]},sharp),/corrupt|invalid|pngload|header|input/i);
});

test('B5 allows a named, explained readable hold while rejecting unexplained inactivity and hold metadata disguised as motion', async t => {
  // Synthetic timing/provenance fixture only: this does not assert that an
  // artistic hold has been watched or accepted by a person or agent reviewer.
  const f = await fixture(t);
  const motion = [
    {start:0, end:.4, role:'prop', reason:'Synthetic pattern enters its reading position', region:[10,20,100,100]},
    {start:3.6, end:4, role:'prop', reason:'Synthetic pattern leaves for the next event', region:[10,20,100,100]}
  ];
  f.q.motion = structuredClone(motion); f.save();
  assert.throws(f.validate, /inactive.*without a planned readable hold/);
  const transcript = {language:'en', words:[{text:'Pattern.', start:0, end:4}]};
  write(path.join(f.scene,'word-timings.json'), transcript);
  const event = (id, start, end, after) => ({id, kind:'visual', start, end, event_region:[10,20,100,100],
    intent:'Synthetic event timing fixture only; no creative approval is asserted.',
    movement:'The synthetic pattern moves to a new reading position.',
    visual_change:{before:'The synthetic pattern has its preceding position.', after:'The synthetic pattern occupies its next position.'},
    visual_phases:[{label:'before',at:start},{label:'after',at:after}]});
  const plan = {schema:1, author_id:'synthetic-hold-fixture', transcript:f.lock('word-timings.json'),
    stage_region:[0,0,180,180], actions:[event('reading_result',0,3.6,3.5), event('handoff',3.6,4,3.9)],
    captions:{language:'en', region:[190,0,130,80], groups:[{id:'words',start:0,end:4,
      units:[{text:'Pattern.',start:0,end:4,emphasis:true,word_indices:[0]}]}]}};
  const planFile = path.join(f.scene,'visual-plan.json'); write(planFile,plan);
  const hold = {start:.4, end:3.6, event_id:'reading_result', reason:'Read the completed pattern before it exits.',
    next_change:'The pattern leaves its region as the handoff event starts.'};
  f.q.holds = [structuredClone(hold)]; f.save();
  // The entire 3.2 second hold is actually identical; motion exists only on
  // either side. A passing sample here must not depend on added idle wobble.
  const heldFrame = t => svg(t < .4 ? t : t <= 3.6 ? .4 : t - 3.2);
  assert(heldFrame(.5).equals(heldFrame(3.5)));
  const renderer = {...f.render, qualityFrame:heldFrame, frame:heldFrame};
  const evidence = f.validate(), result = await checkB5Motion(evidence,renderer,sharp);
  assert.equal(evidence.holds.length,1);
  assert(Math.abs(evidence.holds[0].end-evidence.holds[0].start-3.2)<1e-7);
  assert.equal(evidence.visual_plan_sha256,sha(planFile));
  assert.equal(result.motion_samples.length,2);
  assert(result.motion_samples.every(sample => sample.changed_pixels>=8));
  assert.match(evidence.limits,/still require actual continuous review/);
  const reject = (change, message) => {f.q.holds=[structuredClone(hold)]; change(f.q.holds[0]); f.save(); assert.throws(f.validate,message);};
  reject(h=>{h.reason='';},/concrete reason\/next_change/);
  reject(h=>{h.reason='hold';},/concrete reason\/next_change/);
  reject(h=>{h.next_change='';},/concrete reason\/next_change/);
  reject(h=>{h.next_change='next';},/concrete reason\/next_change/);
  reject(h=>{delete h.event_id;},/start\/end\/event_id/);
  reject(h=>{h.event_id='nonexistent';},/missing from the actual visual plan/);
  reject(h=>{h.end=3.7;},/within its named visual-plan event/);
  reject(h=>{h.start=-.1;},/valid start\/end/);
  reject(h=>{h.end=4.1;},/valid start\/end/);
  for (const holds of [null,{}]) {f.q.holds=holds; f.save(); assert.throws(f.validate,/holds must be an array/);}
  f.q.holds=[structuredClone(hold)]; f.q.motion=[]; f.save();
  assert.throws(f.validate,/holds alone cannot replace/);
  f.q.motion=structuredClone(motion); f.save();
  fs.renameSync(planFile,planFile+'.saved');
  assert.throws(f.validate,/require the corresponding scene\/visual-plan/);
  fs.renameSync(planFile+'.saved',planFile);
  // Renaming the still interval to motion must fail its actual pixel check.
  f.q.holds=[]; f.q.motion.splice(1,0,{start:.4,end:3.6,role:'prop',reason:'Synthetic still hold falsely declared as motion',region:[10,20,100,100]}); f.save();
  await assert.rejects(checkB5Motion(f.validate(),renderer,sharp),/no visible pixel change/);
});

test('B5 samples return-to-rest and quarter-phase motion without changing the evidence contract', async t => {
  const f = await fixture(t), q = f.validate();
  const quarterPeaks=t=>svg(Math.max(0,1-Math.abs(t-1)/.3)+Math.max(0,1-Math.abs(t-3)/.3));
  for (const picture of [t=>svg(5*t*(1-t/4)), quarterPeaks]) {
    // The old early/late comparison cannot distinguish either action from rest.
    const early=await sharp(picture(.4)).raw().toBuffer(), late=await sharp(picture(3.6)).raw().toBuffer();
    assert.deepEqual(early,late);
    if(picture===quarterPeaks)assert.deepEqual(await sharp(picture(2)).raw().toBuffer(),early,'adding only the midpoint would still miss these quarter-phase actions');
    const r=await checkB5Motion(q,{...f.render,qualityFrame:picture},sharp), sample=r.motion_samples[0];
    assert(sample.changed_pixels>=8);
    assert.equal(typeof sample.changed_pixels,'number','preserve existing motion_samples consumers');
    for(const key of ['start','end','role','reason','region'])assert.deepEqual(sample[key],q.motion[0][key]);
    assert(sample.sample_times.length>=5);
    assert(sample.sample_times.every((v,i,a)=>v>q.motion[0].start&&v<q.motion[0].end&&(!i||v>a[i-1])));
    assert.equal(sample.changed_between.length,2);
    assert(sample.changed_between.every(v=>sample.sample_times.includes(v)));
  }
  // Sampling must stay inside a short declared interval, rather than discover
  // unrelated picture changes before/after it.
  q.motion=[{...q.motion[0],start:1,end:1.01}];
  const times=[];
  const r=await checkB5Motion(q,{...f.render,qualityFrame:t=>{times.push(t);assert(t>1&&t<1.01);return svg(1000*(t-1));}},sharp);
  assert.deepEqual(r.motion_samples[0].sample_times,times);
});

test('B5 multi-phase evidence retains per-pair pixel and RGB thresholds and the local ROI', async t => {
  const f=await fixture(t),q=f.validate();
  const image=async (count,level)=>{
    const pixels=Buffer.alloc(320*180*3);
    for(let x=0;x<count;x++)for(let c=0;c<3;c++)pixels[((30*320+20+x)*3)+c]=level;
    return sharp(pixels,{raw:{width:320,height:180,channels:3}}).png().toBuffer();
  };
  const blank=await image(0,0), seven=await image(7,255), eightAt12=await image(8,12), eightAt13=await image(8,13);
  for(const bright of [seven,eightAt12])await assert.rejects(checkB5Motion(q,{...f.render,qualityFrame:t=>t<2?blank:bright},sharp),/no visible pixel change/);
  const pass=await checkB5Motion(q,{...f.render,qualityFrame:t=>t<2?blank:eightAt13},sharp);
  assert.equal(pass.motion_samples[0].changed_pixels,8);
  // Different sub-threshold pixel sets cannot be added together to reach 8.
  const phases=[];
  for(let k=0;k<5;k++){
    const pixels=Buffer.alloc(320*180*3);
    for(let x=0;x<3;x++)for(let c=0;c<3;c++)pixels[((30*320+20+3*k+x)*3)+c]=255;
    phases.push(await sharp(pixels,{raw:{width:320,height:180,channels:3}}).png().toBuffer());
  }
  await assert.rejects(checkB5Motion(q,{...f.render,qualityFrame:t=>phases[Math.min(4,Math.floor(t/4*5))]},sharp),/no visible pixel change/);
  const outside=t=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#eee8df"/><rect x="${200+t*12}" y="35" width="24" height="40" fill="#202020"/></svg>`);
  await assert.rejects(checkB5Motion(q,{...f.render,qualityFrame:outside},sharp),/no visible pixel change/);
});

test('B5 CLI permits a return gesture candidate and monotonic motion but rejects static or camera-only pictures', async t => {
  const cases=[
    {name:'return-to-rest',picture:'t=>svg(5*t*(1-t/4))',pass:true,encode:true},
    {name:'monotonic',picture:'t=>svg(t)',pass:true},
    {name:'static',picture:'t=>svg(0)',pass:false},
    {name:'global-camera-only',picture:'t=>svg(t)',quality:'t=>svg(0)',pass:false}
  ];
  for(const item of cases)await t.test(item.name,async st=>{
    const f=await fixture(st),frameDir=path.join(f.tmp,'frames');
    fs.writeFileSync(path.join(f.scene,'renderer.cjs'),`const svg=${svg.toString()};module.exports={productionAssets:${JSON.stringify([f.lock('presenter.png')])},frame:${item.picture},qualityFrame:${item.quality||item.picture}};`);
    const r=run(['frames',f.dir,'--output',frameDir,...(item.pass?['--all']:['--frames','0,24,47']),'--trusted-code']);
    if(!item.pass){assert.notEqual(r.status,0);assert.match(r.stderr,/no visible pixel change/);assert(!fs.existsSync(frameDir));return;}
    assert.equal(r.status,0,r.stderr);
    const ledger=JSON.parse(fs.readFileSync(path.join(frameDir,'frames.json')));
    assert.equal(ledger.frames.length,48);assert.equal(ledger.visual_acceptance,'not_reviewed');
    assert(ledger.production.motion_samples[0].changed_pixels>=8);
    if(item.encode){
      const candidateDir=path.join(f.tmp,'candidate');
      const encoded=run(['encode',f.dir,'--frames-dir',frameDir,'--audio',path.join(f.scene,'mix.wav'),'--output',candidateDir]);
      assert.equal(encoded.status,0,encoded.stderr);
      const candidate=JSON.parse(fs.readFileSync(path.join(candidateDir,'candidate.json')));
      assert.equal(candidate.status,'pending_visual_review');assert.equal(candidate.visual_acceptance,'not_reviewed');
      assert(!fs.existsSync(path.join(candidateDir,'delivery.json')),'a sampling repair must not grant final acceptance');
    }
  });
});

test('B5 technical custom-font render cannot bypass final PNG two-stage review', async t => {
  const f = await fixture(t);
  fs.copyFileSync(path.join(root,'assets/fonts/NotoSans.ttf'),path.join(f.scene,'custom.ttf'));
  f.q.captions.font=f.lock('custom.ttf');
  f.q.captions.preset='fixture-user-noto';
  f.q.captions.override={kind:'user_choice',reason:'Synthetic end-to-end font customization test',user_approval:'Synthetic request fixture, not actual creative approval',treatment:'Noto Sans caption tile with red emphasis, original picture motion retained'};
  f.save();
  const {createCanvas,GlobalFonts}=require('@napi-rs/canvas');
  assert(GlobalFonts.registerFromPath(path.join(f.scene,'custom.ttf'),'B5CustomFixture'));
  const tile=createCanvas(160,35),ctx=tile.getContext('2d');
  ctx.font='18px B5CustomFixture';ctx.fillStyle='#D7372C';ctx.fillText('Custom caption',1,24);
  fs.writeFileSync(path.join(f.scene,'caption.png'),tile.toBuffer('image/png'));
  fs.writeFileSync(path.join(f.scene,'renderer.cjs'),`const fs=require('node:fs'),path=require('node:path');const picture=${svg.toString()};const tile=fs.readFileSync(path.join(__dirname,'caption.png')).toString('base64');module.exports={productionAssets:${JSON.stringify([f.lock('presenter.png')])},frame:t=>Buffer.from(picture(t).toString().replace('</svg>','<image x="150" y="130" width="160" height="35" href="data:image/png;base64,'+tile+'"/></svg>')),qualityFrame:picture};`);
  let r=run(['validate',f.dir]); assert.equal(r.status,0,r.stderr);
  const frameDir=path.join(f.tmp,'frames');
  r=run(['frames',f.dir,'--output',frameDir,'--all']); assert.notEqual(r.status,0); assert.match(r.stderr,/trusted-code/);
  r=run(['frames',f.dir,'--output',frameDir,'--all','--trusted-code']); assert.equal(r.status,0,r.stderr);
  const ledger=JSON.parse(fs.readFileSync(path.join(frameDir,'frames.json'))); assert.equal(ledger.frames.length,48); assert(ledger.production.motion_samples[0].changed_pixels>8);
  assert.equal(ledger.production.captions.override.kind,'user_choice');
  assert.equal(ledger.production.captions.font_sha256,f.lock('custom.ttf').sha256);
  const printed=await sharp(path.join(frameDir,'000000.png')).extract({left:150,top:130,width:160,height:35}).removeAlpha().raw().toBuffer();
  let red=0;for(let i=0;i<printed.length;i+=3)if(printed[i]>130&&printed[i+1]<110&&printed[i+2]<110)red++;
  assert(red>20,'custom-font caption tile must appear in the rendered frame');
  const args=['encode',f.dir,'--frames-dir',frameDir,'--audio',path.join(f.scene,'mix.wav'),'--output',path.join(f.tmp,'candidate'),'--strict-review'];
  r=run(args); assert.notEqual(r.status,0); assert.match(r.stderr,/Strict review encode requires --png-evidence/);
  assert(!fs.existsSync(path.join(f.tmp,'candidate')),'missing PNG review must be rejected before candidate output or encoding');
  fs.copyFileSync(path.join(f.scene,'mix.wav'),path.join(f.tmp,'other.wav')); fs.appendFileSync(path.join(f.tmp,'other.wav'),'different bytes');
  const wrong=[...args]; wrong[wrong.indexOf('--audio')+1]=path.join(f.tmp,'other.wav'); wrong[wrong.indexOf('--output')+1]=path.join(f.tmp,'wrong');
  r=run(wrong); assert.notEqual(r.status,0); assert.match(r.stderr,/reviewed final mix/);
  fs.appendFileSync(path.join(f.scene,'renderer.cjs'),'\n// stale\n');
  r=run(args); assert.notEqual(r.status,0); assert.match(r.stderr,/Project changed/);
  fs.appendFileSync(path.join(f.scene,'custom.ttf'),'changed font');
  r=run(['validate',f.dir]); assert.notEqual(r.status,0); assert.match(r.stderr,/hash changed/);
});

test('B5 checks recorded presenter result and actual reference list', async t => {
  const f = await fixture(t);
  const source=f.q.presenter.source;
  const saved=source.art_receipt;
  delete source.art_receipt; f.save();
  assert.throws(f.validate, /art_receipt/);
  source.art_receipt=saved;
  source.references=[{role:'identity',...f.lock('presenter.png')}]; f.save();
  assert.throws(f.validate, /declared production reference missing/);
  source.references=[];
  source.prompt+=' unrelated'; f.save();
  assert.throws(f.validate, /prompt does not match/);
});
