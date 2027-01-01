import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDataset, validateDataDirectory } from './lib/data-validation.mjs';
import { writeDataset } from './lib/data-output.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const homeRipPath = ['', 'home', 'user', 'rip'].join('/');
const tildeBuildPath = ['~', 'local-build'].join('/');
const tildeShortBuildPath = ['~', 'build'].join('/');
const usersDevPath = `built in ${['', 'Users', 'dev'].join('/')}`;

test('accepts an allowlisted, sorted dataset', () => {
  const records = [
    { id: 'item-bread', name: 'Bread', buy: 20 },
    { id: 'item-grass', name: 'Grass', sell: 1 },
  ];
  assert.deepEqual(validateDataset('items', records), []);
});

test('rejects unknown fields, forbidden keys, wrong types, and bad order', () => {
  const errors = validateDataset('items', [
    { id: 'item-grass', name: 'Grass', unknownField: true, stats: { dialogue: 'hi' } },
    { id: 'item-bread', name: 'Bread', buy: '20' },
  ]);
  assert.ok(errors.some((error) => error.includes('not allowlisted')));
  assert.ok(errors.some((error) => error.includes('forbidden field "dialogue"')));
  assert.ok(errors.some((error) => error.includes('must be an integer')));
  assert.ok(errors.some((error) => error.includes('sorted by id')));
});

test('rejects wrong prefixes and duplicate ids', () => {
  const errors = validateDataset('items', [
    { id: 'bread', name: 'Bread' },
    { id: 'item-bread', name: 'Bread' },
    { id: 'item-bread', name: 'Bread copy' },
  ]);
  assert.ok(errors.some((error) => error.includes('must start with "item-"')));
  assert.ok(errors.some((error) => error.includes('duplicate id "item-bread"')));
});

test('rejects prototype-named datasets and fields', async () => {
  assert.ok(
    validateDataset('constructor', []).some((error) => error.includes('unknown dataset')),
  );
  assert.ok(
    validateDataset('items', [{ id: 'item-bread', name: 'Bread', toString: 'x' }]).some((error) =>
      error.includes('not allowlisted'),
    ),
  );
  await assert.rejects(
    () =>
      writeDataset({
        name: 'constructor',
        records: [],
        outputDir: 'staging/data',
        gameVersion: 'test-1.0',
      }),
    /Unknown dataset/,
  );
});

test('rejects unknown or mistyped nested fields', () => {
  const errors = validateDataset('items', [
    {
      id: 'item-x',
      name: 'X',
      stats: { secretNote: 1, hp: -2 },
      effects: ['ok', 5],
    },
  ]);
  assert.ok(errors.some((error) => error.includes('secretNote') && error.includes('not allowlisted')));
  assert.ok(errors.some((error) => error.includes('stats.hp') && error.includes('>= 0')));
  assert.ok(errors.some((error) => error.includes('effects[1]') && error.includes('must be a string')));
  assert.deepEqual(
    validateDataset('items', [
      {
        id: 'item-bread',
        name: 'Bread',
        stats: { hp: 10 },
        effects: ['Restores a little HP.'],
      },
    ]),
    [],
  );
  assert.deepEqual(
    validateDataset('monsters', [
      {
        id: 'monster-goblin',
        name: 'Goblin',
        drops: [{ item: 'item-bread', chance: 50, quantity: 1 }],
      },
    ]),
    [],
  );
});

test('rejects hidden and symlinked entries in the data directory', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'rf4s-data-'));
  try {
    await writeFile(path.join(dir, 'README.md'), '# Data\n');
    await writeFile(path.join(dir, '.hidden.json'), '[]\n');
    await writeFile(path.join(dir, 'items.json'), '[]\n');
    await mkdir(path.join(dir, '.secret'));
    await symlink(path.join(dir, 'README.md'), path.join(dir, 'linked.json'));
    const result = await validateDataDirectory(dir);
    assert.ok(result.errors.some((error) => error.includes('hidden entry ".hidden.json"')));
    assert.ok(result.errors.some((error) => error.includes('hidden entry ".secret"')));
    assert.ok(result.errors.some((error) => error.includes('symlinks and non-regular files')));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('rejects null metadata and unsafe generator paths', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'rf4s-data-'));
  try {
    await writeFile(path.join(dir, 'items.json'), '[]\n');
    await writeFile(path.join(dir, '_meta.json'), 'null\n');
    let result = await validateDataDirectory(dir);
    assert.ok(result.errors.some((error) => error.includes('_meta.json: must be a JSON object')));
    await writeFile(
      path.join(dir, '_meta.json'),
      JSON.stringify({
        schemaVersion: 1,
        gameVersion: 'test-1.0',
        datasets: {
          items: {
            file: 'items.json',
            count: 0,
            sha256: '0'.repeat(64),
            generator: '/private/gen.mjs',
          },
        },
      }),
    );
    result = await validateDataDirectory(dir);
    assert.ok(result.errors.some((error) => error.includes('generator') && error.includes('repo-relative')));
    await writeFile(
      path.join(dir, '_meta.json'),
      JSON.stringify({
        schemaVersion: 1,
        gameVersion: `dump from ${homeRipPath}`,
        build: tildeBuildPath,
        datasets: {
          items: {
            file: 'items.json',
            count: 0,
            sha256: '0'.repeat(64),
            generator: 'scripts/generate/items.mjs',
            generatorVersion: usersDevPath,
          },
        },
      }),
    );
    result = await validateDataDirectory(dir);
    assert.ok(result.errors.some((error) => error.includes('gameVersion') && error.includes('local paths')));
    assert.ok(result.errors.some((error) => error.includes('build') && error.includes('local paths')));
    assert.ok(result.errors.some((error) => error.includes('generatorVersion') && error.includes('local paths')));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('writeDataset rejects unsafe generator paths and non-string build', async () => {
  const base = {
    name: 'items',
    records: [{ id: 'item-bread', name: 'Bread' }],
    outputDir: 'staging/data',
    gameVersion: 'test-1.0',
  };
  await assert.rejects(
    () => writeDataset({ ...base, generator: '/private/gen.mjs' }),
    /repo-relative path/,
  );
  await assert.rejects(() => writeDataset({ ...base, build: 42 }), /build must be/);
  await assert.rejects(
    () => writeDataset({ ...base, gameVersion: homeRipPath }),
    /local paths/,
  );
  await assert.rejects(
    () => writeDataset({ ...base, build: tildeShortBuildPath }),
    /local paths/,
  );
  await assert.rejects(
    () => writeDataset({ ...base, generatorVersion: usersDevPath }),
    /local paths/,
  );
});

test('staged output validates with metadata and detects tampering', async () => {
  const outputDir = path.join('staging', `_test-${process.pid}-${Date.now()}`);
  const absolute = path.resolve(ROOT, outputDir);
  try {
    const result = await writeDataset({
      name: 'items',
      records: [
        { id: 'item-grass', name: 'Grass' },
        { id: 'item-bread', name: 'Bread' },
      ],
      outputDir,
      gameVersion: 'test-1.0',
      generator: 'scripts/generate/items.mjs',
      generatorVersion: '1',
    });
    assert.equal(result.count, 2);

    const written = JSON.parse(await readFile(result.file, 'utf8'));
    assert.equal(written[0].id, 'item-bread');

    const valid = await validateDataDirectory(absolute);
    assert.deepEqual(valid.errors, []);
    assert.deepEqual(valid.datasets, ['items']);

    await writeFile(path.join(absolute, 'items.json'), '[]\n');
    const bad = await validateDataDirectory(absolute);
    assert.ok(bad.errors.some((error) => error.includes('count mismatch')));
    assert.ok(bad.errors.some((error) => error.includes('sha256 mismatch')));
  } finally {
    await rm(absolute, { recursive: true, force: true });
  }
});

test('dataset files without _meta.json fail validation', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'rf4s-data-'));
  try {
    await writeFile(
      path.join(dir, 'items.json'),
      `${JSON.stringify([{ id: 'item-bread', name: 'Bread' }], null, 2)}\n`,
    );
    const result = await validateDataDirectory(dir);
    assert.ok(result.errors.some((error) => error.includes('_meta.json is required')));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('generator output cannot target data/ or outside staging/', async () => {
  const base = {
    name: 'items',
    records: [{ id: 'item-bread', name: 'Bread' }],
    gameVersion: 'test-1.0',
    generator: 'scripts/generate/items.mjs',
  };
  await assert.rejects(() => writeDataset({ ...base, outputDir: 'data' }), /staging/);
  await assert.rejects(() => writeDataset({ ...base, outputDir: os.tmpdir() }), /staging/);
});

test('rejects mixed game versions in staged output', async () => {
  const outputDir = path.join('staging', `_test-version-${process.pid}-${Date.now()}`);
  const absolute = path.resolve(ROOT, outputDir);
  try {
    await writeDataset({
      name: 'items',
      records: [{ id: 'item-bread', name: 'Bread' }],
      outputDir,
      gameVersion: 'test-1.0',
      generator: 'scripts/generate/items.mjs',
    });
    await assert.rejects(
      () =>
        writeDataset({
          name: 'monsters',
          records: [{ id: 'monster-goblin', name: 'Goblin' }],
          outputDir,
          gameVersion: 'test-2.0',
          generator: 'scripts/generate/monsters.mjs',
        }),
      /different gameVersion\/build/,
    );
  } finally {
    await rm(absolute, { recursive: true, force: true });
  }
});
