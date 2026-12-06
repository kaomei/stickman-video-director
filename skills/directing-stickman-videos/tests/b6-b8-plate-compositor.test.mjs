import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('B6 & B8 cross-platform plate compositor guardrails and docs are wired and pass unit tests', () => {
  for (const rel of [
    'SKILL.md',
    'references/b6-installed-production.md',
    'references/b8-installed-workflow.md',
    'references/b6-b8-cross-platform-production.md',
    'scripts/b6_b8_plate_compositor.py',
    'scripts/b6_b8_youtube_stage_engine.py',
  ]) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing ${rel}`);
  }
  const b6Doc = fs.readFileSync(path.join(root, 'references/b6-dynamic-meme.md'), 'utf8');
  const b8Doc = fs.readFileSync(path.join(root, 'references/b8-greek-mythology.md'), 'utf8');
  assert.match(b6Doc, /b6-b8-cross-platform-production\.md/);
  assert.match(b6Doc, /b6_b8_youtube_stage_engine\.py/);
  assert.match(b8Doc, /b6-b8-cross-platform-production\.md/);
  assert.match(b8Doc, /b8_cinema_presentation_engine\.py/);

  const py = process.env.B8_PYTHON || 'python3';
  const res = spawnSync(py, ['-m', 'unittest', 'tests/b6_b8_plate_compositor_test.py'], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(res.status, 0, res.stderr || res.stdout);
});
