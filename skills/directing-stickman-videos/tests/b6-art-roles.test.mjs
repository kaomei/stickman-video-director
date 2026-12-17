import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {artBrief} from '../scripts/b-art-direction.mjs';
import {ROOT,hashFile} from '../scripts/autopilot-core.mjs';

test('B6 separates the V44 environment pair from the character board in both tools',()=>{
  const expected={};
  const guides={
    plate:['paint/hotel-panorama.png','paint/paris-panorama.png'],
    character:['reference/approved-character-v21b.png']
  };
  for(const [asset,sources] of Object.entries(guides)){
    const job={style:'B6',asset,prompt:'A daytime station.'};
    const wrongRole=guides[asset==='plate'?'character':'plate'][0];
    assert.throws(()=>artBrief({...job,suggest:true,references:[path.join(ROOT,'assets/b6',wrongRole)]}),/required reference roles/);
    const brief=artBrief({...job,suggest:true});
    const refs=sources.map(file=>path.join(ROOT,'assets/b6',file));
    assert.deepEqual(brief.references,refs);
    expected[asset]=Object.fromEntries(refs.map(ref=>[path.relative(ROOT,ref).split(path.sep).join('/'),hashFile(ref)]));
    assert.doesNotMatch(brief.prompt,/indigo night|wet reflections|neon night/i);
    assert.throws(()=>artBrief({...job,references:refs.slice(1)}),/required/i);
  }
  const call=spawnSync('python3',['-B','-c','import json,b6_production as p;print(json.dumps(p.B6_ART_ANCHORS))'],{cwd:path.join(ROOT,'scripts'),encoding:'utf8'});
  assert.equal(call.status,0,call.stderr);
  assert.deepEqual(JSON.parse(call.stdout),expected);
});
