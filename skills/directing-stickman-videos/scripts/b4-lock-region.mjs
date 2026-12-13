#!/usr/bin/env node
// Standalone offline helper to composite an edited B4 state image's changed region
// cleanly back onto the exact unchanged pixels of the before image (preventing outside-region drift).
import path from 'node:path';
import { lockRegionOntoBefore } from './apimart-image.mjs';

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
const [x, y, w, h] = regionStr.split(',').map(Number);
const [pw, ph] = (get('--plane') || '1280x720').split('x').map(Number);
const feather = Number(get('--feather') || '18');
const res = await lockRegionOntoBefore(path.resolve(before), path.resolve(after), path.resolve(output), {
  region: { x, y, w, h },
  plane: { width: pw || 1280, height: ph || 720 },
  feather: Number.isFinite(feather) ? feather : 18,
  overwrite: true,
});
console.log(JSON.stringify(res));
