import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const SCRIPT = path.join(ROOT, 'scripts/check-data-size.mjs');

function run(dir) {
  return spawnSync(process.execPath, [SCRIPT, dir], { cwd: ROOT, encoding: 'utf8' });
}

test('counts hidden files and rejects symlinks', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'rf4s-size-'));
  try {
    await writeFile(path.join(dir, 'README.md'), '# Data\n');
    await writeFile(path.join(dir, 'items.json'), '[]\n');
    await writeFile(path.join(dir, '.hidden.json'), '[]\n');
    let result = run(dir);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /2 files/);
    await symlink(path.join(dir, 'README.md'), path.join(dir, 'linked.json'));
    result = run(dir);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /symlinks and non-regular files are not allowed/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
