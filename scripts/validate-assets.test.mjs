import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const SCRIPT = path.join(ROOT, 'scripts/validate-assets.mjs');
const homeRipPath = ['', 'home', 'user', 'rip'].join('/');
const tildeSourcePath = ['~', 'Documents', 'source'].join('/');

async function makeFixture(manifest, publicFiles = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'rf4s-assets-'));
  await mkdir(path.join(dir, 'scripts', 'lib'), { recursive: true });
  await cp(SCRIPT, path.join(dir, 'scripts', 'validate-assets.mjs'));
  await cp(
    path.join(ROOT, 'scripts', 'lib', 'relative-path.mjs'),
    path.join(dir, 'scripts', 'lib', 'relative-path.mjs'),
  );
  await mkdir(path.join(dir, 'public'), { recursive: true });
  await writeFile(path.join(dir, 'assets.manifest.json'), JSON.stringify(manifest));
  for (const [relative, content] of Object.entries(publicFiles)) {
    const full = path.join(dir, 'public', relative);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content);
  }
  return dir;
}

function runFixture(dir) {
  return spawnSync(process.execPath, ['scripts/validate-assets.mjs'], {
    cwd: dir,
    encoding: 'utf8',
  });
}

test('accepts a licensed asset with provenance and a local variant', async () => {
  const dir = await makeFixture(
    {
      version: 1,
      assets: [
        {
          id: 'font/a',
          file: 'fonts/a.woff2',
          status: 'licensed',
          license: 'SIL OFL 1.1',
          author: 'Authors',
          source: 'https://example.com/a',
          variants: [{ file: 'fonts/a-32.woff2', w: 32 }],
        },
      ],
    },
    { 'fonts/a.woff2': 'a', 'fonts/a-32.woff2': 'b' },
  );
  try {
    const result = runFixture(dir);
    assert.equal(result.status, 0, result.stderr);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('rejects game-excerpts in public and unlisted files', async () => {
  const dir = await makeFixture(
    {
      version: 1,
      assets: [
        {
          id: 'game/icon',
          file: 'secret.txt',
          status: 'game-excerpt',
          source: 'private',
          width: 32,
          height: 32,
        },
        {
          id: 'game/other',
          file: './favicon.svg',
          status: 'game-excerpt',
          source: 'private',
          width: 32,
          height: 32,
        },
      ],
    },
    { 'secret.txt': 'x', 'favicon.svg': '<svg/>', 'clip.mp4': 'x' },
  );
  try {
    const result = runFixture(dir);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /game-excerpt asset must not be committed under public\/secret\.txt/);
    assert.match(result.stderr, /file must be a safe POSIX relative path/);
    assert.match(result.stderr, /public\/clip\.mp4: missing from assets\.manifest\.json/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('rejects null manifest root, symlinks, and local provenance paths', async () => {
  const nullDir = await makeFixture(null);
  try {
    const result = runFixture(nullDir);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /root must be a JSON object/);
  } finally {
    await rm(nullDir, { recursive: true, force: true });
  }

  const dir = await makeFixture(
    {
      version: 1,
      assets: [
        {
          id: 'site/favicon',
          file: 'favicon.svg',
          status: 'original',
          source: 'Original mark',
        },
        {
          id: 'game/x',
          file: 'remote.png',
          status: 'game-excerpt',
          source: '/private/rip',
          width: 32,
          height: 32,
        },
        {
          id: 'game/y',
          file: 'remote2.png',
          status: 'game-excerpt',
          source: `Generated from ${homeRipPath}`,
          width: 32,
          height: 32,
        },
        {
          id: 'game/z',
          file: 'remote3.png',
          status: 'game-excerpt',
          source: `from ${tildeSourcePath}`,
          width: 32,
          height: 32,
        },
      ],
    },
    { 'favicon.svg': '<svg/>' },
  );
  try {
    await symlink(path.join(dir, 'public', 'favicon.svg'), path.join(dir, 'public', 'link.svg'));
    const result = runFixture(dir);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /symlinks and non-regular files are not allowed/);
    assert.match(result.stderr, /assets\[1\]: source must not contain local paths/);
    assert.match(result.stderr, /assets\[2\]: source must not contain local paths/);
    assert.match(result.stderr, /assets\[3\]: source must not contain local paths/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('rejects malformed variants, backslash paths, and blank provenance', async () => {
  const dir = await makeFixture({
    version: 1,
    assets: [
      {
        id: 'font/bad',
        file: 'fonts/a.woff2',
        status: 'licensed',
        license: ' ',
        author: ' ',
        source: ' ',
        variants: 'not-an-array',
      },
      {
        id: 'site/bad-path',
        file: 'sub\\..\\a.svg',
        status: 'original',
      },
    ],
  });
  try {
    const result = runFixture(dir);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /variants must be an array/);
    assert.match(result.stderr, /licensed asset requires string author/);
    assert.match(result.stderr, /file must be a safe POSIX relative path/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
