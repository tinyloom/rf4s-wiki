import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDataset, validateDataDirectory } from './lib/data-validation.mjs';
import { writeDataset } from './lib/data-output.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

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
  ]);
  assert.ok(errors.some((error) => error.includes('must start with "item-"')));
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
