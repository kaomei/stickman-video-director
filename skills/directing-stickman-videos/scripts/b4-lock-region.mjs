#!/usr/bin/env node
// Standalone offline helper to composite an edited B4 state image's changed region
// cleanly back onto the exact unchanged pixels of the before image (preventing outside-region drift).
import path from 'node:path';
import { lockRegionOntoBefore, parseLock } from './apimart-image.mjs';

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node scripts/b4-lock-region.mjs --before before.png --after after.png --output locked.png --region x,y,w,h [--plane 1280x720] [--feather 18]');
  process.exit(0);
}
const get = flag => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
};
const before = get('--before'), after = get('--after'), output = get('--output'), regionStr = get('--region');
if (!before || !after || !output || !regionStr) {
  throw new Error('Required: --before, --after, --output, --region x,y,w,h');
}
for(const flag of ['--plane','--feather'])if(args.includes(flag)&&!get(flag))throw Error('Missing value for '+flag);
const spec=parseLock(regionStr,get('--plane')??undefined,get('--feather')??undefined);
const res = await lockRegionOntoBefore(path.resolve(before),path.resolve(after),path.resolve(output),
  {...spec,overwrite:false,evidence:true});
console.log(JSON.stringify(res));
