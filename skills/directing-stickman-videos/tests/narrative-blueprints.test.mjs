import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

test('narrative-blueprints.md stays compact, clean, and strictly on-demand', () => {
  const rel = 'references/narrative-blueprints.md';
  const abs = path.join(root, rel);
  assert.ok(fs.existsSync(abs), 'Missing references/narrative-blueprints.md');
  const size = fs.statSync(abs).size;
  assert.ok(size > 8000 && size < 20000, `Expected compact 8–20 KB blueprint card, got ${size} bytes`);

  const text = read(rel);
  assert.ok(!text.includes('/Users/'), 'Must not contain local host paths');
  assert.match(text, /on demand only/i);
  assert.match(text, /Zero preload \/ skip when copy exists/);
  assert.match(text, /Style contracts always win/);
  assert.match(text, /never invent unsupported facts, statistics/i);

  const headings = [...text.matchAll(/^### \d+\.\d+ /gm)];
  assert.equal(headings.length, 36, 'Expected 36 distilled blueprints across 7 proven tracks');
});

test('SKILL.md does not preload narrative-blueprints on Turn 1 while A/B topic planning routes link it on demand', () => {
  assert.ok(
    !read('SKILL.md').includes('narrative-blueprints.md'),
    'SKILL.md must not preload narrative-blueprints.md on Turn 1'
  );
  for (const rel of [
    'references/a1-a5-direction.md',
    'references/storyboard-template.md',
    'references/autopilot.md',
    'references/autopilot-production-qa.md',
  ]) {
    assert.ok(read(rel).includes('narrative-blueprints.md'), `${rel} should link narrative-blueprints.md on demand`);
  }
});
