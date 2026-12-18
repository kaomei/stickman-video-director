import {requiredArt} from './b-required-art.mjs';
// Local preparation only. Never upload references or select a provider here.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {ROOT,hashFile} from './autopilot-core.mjs';
import {verifyReference} from './b-style-check.mjs';
const profiles = JSON.parse(fs.readFileSync(path.join(ROOT,'references/b-style-profiles.json'),'utf8'));

export function artBrief({style,asset,prompt,references=[],suggest=false}) {
  if (!Object.hasOwn(profiles,style)) throw Error('Expected a B style');
  const {asset_prompts: prompts={},artwork=[],repair} = profiles[style];
  if (!Object.hasOwn(prompts,asset)) throw Error(style+' has no such image task. Follow its native workflow.');
  if (typeof prompt!=='string' || !prompt.trim() || prompt.startsWith('--')) throw Error('Describe this shot or asset');
  const anchors = artwork.map(verifyReference);
  const files = references.map(file=>{
    if (!file || file.startsWith('--') || !/\.(png|jpe?g|webp)$/i.test(file) || !fs.statSync(file).isFile())
      throw Error('Expected --reference IMAGE');
    return fs.realpathSync(file);
  });
  const hashes = files.map(hashFile);
  const has = ref=>hashes.includes(ref.sha256);
  if (style==='B8' && asset==='character' && !hashes.some(h=>!anchors.some(r=>r.sha256===h)))
    throw Error('Supply this character’s project turnaround via --reference and verify its identity');
  const required=requiredArt(style,asset,anchors,hashes);
  for (const ref of required) {
    if (has(ref)) continue;
    if (!suggest) throw Error('Missing required --reference '+ref.file);
    files.push(ref.file);
    hashes.push(ref.sha256);
  }
  if (style==='B4' && !anchors.some(has)) throw Error('Choose a relevant B4 drawing via --reference from style-check artwork');
  const lock=profiles[style].style_lock;
  const prefix = (lock?fs.readFileSync(verifyReference(lock).file,'utf8').trim()+'\n\n':'')+prompts[asset]+'\n\n'+(profiles[style].asset_study?.[asset] ?? profiles[style].study.art)+'\n\n'
    +(profiles[style].asset_guards?.[asset]?profiles[style].asset_guards[asset]+'\n\n':'');
  const task = prompt.trim();
  const text = task.startsWith(prefix) ? task : prefix+task;
  return {prompt:text, references:files, source_policy:profiles[style].source_policy, output_state:'brief_only', direction:{style,asset,
    prompt_sha256:crypto.createHash('sha256').update(text).digest('hex'),reference_sha256:hashes},
    repair, visual_acceptance:'not_reviewed'};
}
