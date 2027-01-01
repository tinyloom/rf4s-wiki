import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATASETS } from './data-schema.mjs';
import { isLocalPathLike, normalizeRelativePath } from './relative-path.mjs';
import { sha256, validateDataset } from './data-validation.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const STAGING_ROOT = path.resolve(ROOT, 'staging');

export function resolveStagingOutputDir(outputDir = 'staging/data') {
  const resolved = path.resolve(ROOT, outputDir);
  const relative = path.relative(STAGING_ROOT, resolved);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(
      'Generator output must be inside staging/ (for example staging/data); never write directly to data/',
    );
  }
  return resolved;
}

export async function writeDataset({
  name,
  records,
  outputDir = 'staging/data',
  gameVersion,
  build,
  generator,
  generatorVersion,
}) {
  if (!Object.hasOwn(DATASETS, name)) {
    throw new Error(`Unknown dataset "${name}"; add a schema in scripts/lib/data-schema.mjs`);
  }
  if (!Array.isArray(records)) throw new Error('records must be an array');
  if (typeof gameVersion !== 'string' || !gameVersion.trim()) {
    throw new Error('gameVersion is required so committed data records its game build');
  }
  if (isLocalPathLike(gameVersion)) {
    throw new Error('gameVersion must not contain local paths');
  }
  if (build !== undefined && (typeof build !== 'string' || !build.trim())) {
    throw new Error('build must be a non-empty string when provided');
  }
  if (typeof build === 'string' && isLocalPathLike(build)) {
    throw new Error('build must not contain local paths');
  }
  if (generator !== undefined && !normalizeRelativePath(generator)) {
    throw new Error('generator must be a safe repo-relative path when provided');
  }
  if (
    generatorVersion !== undefined &&
    (typeof generatorVersion !== 'string' || !generatorVersion.trim())
  ) {
    throw new Error('generatorVersion must be a non-empty string when provided');
  }
  if (typeof generatorVersion === 'string' && isLocalPathLike(generatorVersion)) {
    throw new Error('generatorVersion must not contain local paths');
  }

  const sorted = [...records].sort((left, right) => {
    const a = typeof left?.id === 'string' ? left.id : '';
    const b = typeof right?.id === 'string' ? right.id : '';
    return a < b ? -1 : a > b ? 1 : 0;
  });

  const errors = validateDataset(name, sorted);
  if (errors.length > 0) {
    throw new Error(`Dataset "${name}" failed validation:\n  - ${errors.join('\n  - ')}`);
  }

  const dir = resolveStagingOutputDir(outputDir);
  await mkdir(dir, { recursive: true });

  const metaPath = path.join(dir, '_meta.json');
  let meta;
  try {
    meta = JSON.parse(await readFile(metaPath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw new Error(`Cannot read existing staging _meta.json: ${error.message}`);
    }
  }

  if (meta === undefined) {
    meta = {
      schemaVersion: 1,
      gameVersion,
      ...(build !== undefined ? { build } : {}),
      datasets: {},
    };
  } else {
    if (
      !meta ||
      typeof meta !== 'object' ||
      Array.isArray(meta) ||
      meta.schemaVersion !== 1 ||
      !meta.datasets ||
      typeof meta.datasets !== 'object' ||
      Array.isArray(meta.datasets)
    ) {
      throw new Error('Existing staging _meta.json is invalid; clear the staging output and regenerate');
    }
    if (meta.gameVersion !== gameVersion || (meta.build ?? undefined) !== build) {
      throw new Error(
        'Staging output already contains a different gameVersion/build; clear the staging output before generating a new snapshot',
      );
    }
  }

  const file = `${name}.json`;
  const content = `${JSON.stringify(sorted, null, 2)}\n`;
  await writeFile(path.join(dir, file), content);

  meta.datasets[name] = {
    file,
    count: sorted.length,
    sha256: sha256(content),
    ...(generator !== undefined ? { generator } : {}),
    ...(generatorVersion !== undefined ? { generatorVersion } : {}),
  };
  await writeFile(metaPath, `${JSON.stringify(meta, null, 2)}\n`);

  return { file: path.join(dir, file), metaFile: metaPath, count: sorted.length };
}
