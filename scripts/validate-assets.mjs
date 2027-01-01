#!/usr/bin/env node
// Validates assets.manifest.json: every public site/game-derived asset must be explicitly
// allowlisted with a permitted status. See POLICY.md §5.
import { readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isLocalPathLike, normalizeRelativePath } from './lib/relative-path.mjs';

const MANIFEST = new URL('../assets.manifest.json', import.meta.url);
const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const ALLOWED_STATUS = new Set(['original', 'licensed', 'game-excerpt']);
// Non-asset files allowed under public/ without a manifest entry.
const PUBLIC_NON_ASSET_FILES = new Set([
  '_headers',
  'fonts/Bitter-OFL.txt',
  'fonts/NunitoSans-OFL.txt',
]);

const errors = [];
let manifest;
try {
  manifest = JSON.parse(await readFile(MANIFEST, 'utf8'));
} catch (error) {
  console.error(`Cannot read assets.manifest.json: ${error.message}`);
  process.exit(1);
}

if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
  console.error('assets.manifest.json validation failed:');
  console.error('  - root must be a JSON object');
  process.exit(1);
}
if (manifest.version !== 1) errors.push('version must be 1');
if (!Array.isArray(manifest.assets)) errors.push('assets must be an array');

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

const invalidPublicEntries = [];

function listPublicFiles(dir, prefix = '') {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...listPublicFiles(path.join(dir, entry.name), relative));
    else if (entry.isFile()) files.push(relative);
    else invalidPublicEntries.push(relative);
  }
  return files;
}

const publicFiles = new Set(listPublicFiles(PUBLIC_DIR));
for (const entry of invalidPublicEntries) {
  errors.push(`public/${entry}: symlinks and non-regular files are not allowed`);
}

const assets = Array.isArray(manifest.assets) ? manifest.assets : [];
const ids = new Set();
for (const [index, asset] of assets.entries()) {
  const where = `assets[${index}]`;
  if (!asset || typeof asset !== 'object' || Array.isArray(asset)) {
    errors.push(`${where}: must be an object`);
    continue;
  }
  if (!isNonEmptyString(asset.id)) errors.push(`${where}: missing string id`);
  else if (ids.has(asset.id.trim())) errors.push(`${where}: duplicate id "${asset.id}"`);
  else ids.add(asset.id.trim());

  let normalizedFile = null;
  if (!isNonEmptyString(asset.file)) errors.push(`${where}: missing string file`);
  else {
    normalizedFile = normalizeRelativePath(asset.file);
    if (!normalizedFile) errors.push(`${where}: file must be a safe POSIX relative path`);
  }

  if (!ALLOWED_STATUS.has(asset.status)) {
    errors.push(`${where}: status must be one of ${[...ALLOWED_STATUS].join(', ')}`);
  }

  if (asset.status === 'original' && !isNonEmptyString(asset.source)) {
    errors.push(`${where}: original asset requires a source description`);
  }
  if (asset.status === 'game-excerpt') {
    if (!isNonEmptyString(asset.source)) {
      errors.push(`${where}: game-excerpt requires a non-public source reference`);
    }
    if (normalizedFile && publicFiles.has(normalizedFile)) {
      errors.push(`${where}: game-excerpt asset must not be committed under public/${normalizedFile}`);
    }
    for (const key of ['width', 'height']) {
      if (!Number.isInteger(asset[key]) || asset[key] <= 0) {
        errors.push(`${where}: ${key} must be a positive integer`);
      }
    }
  }

  if (
    (asset.status === 'original' || asset.status === 'game-excerpt') &&
    isLocalPathLike(asset.source)
  ) {
    errors.push(`${where}: source must not contain local paths`);
  }

  if (asset.status === 'licensed') {
    for (const key of ['author', 'source', 'license']) {
      if (!isNonEmptyString(asset[key])) {
        errors.push(`${where}: licensed asset requires string ${key}`);
      }
    }
    if (isNonEmptyString(asset.source) && !/^https?:\/\//i.test(asset.source.trim())) {
      errors.push(`${where}: licensed source must be a source URL`);
    }
  }

  if (
    (asset.status === 'original' || asset.status === 'licensed') &&
    normalizedFile &&
    !publicFiles.has(normalizedFile)
  ) {
    errors.push(`${where}: local asset public/${normalizedFile} does not exist`);
  }

  let variants = [];
  if (asset.variants !== undefined) {
    if (!Array.isArray(asset.variants)) {
      errors.push(`${where}: variants must be an array`);
    } else {
      variants = asset.variants;
    }
  }

  for (const [variantIndex, variant] of variants.entries()) {
    const vwhere = `${where}.variants[${variantIndex}]`;
    if (!variant || typeof variant !== 'object' || Array.isArray(variant)) {
      errors.push(`${vwhere}: must be an object`);
      continue;
    }
    let variantFile = null;
    if (!isNonEmptyString(variant.file)) {
      errors.push(`${vwhere}: missing string file`);
    } else {
      variantFile = normalizeRelativePath(variant.file);
      if (!variantFile) errors.push(`${vwhere}: file must be a safe POSIX relative path`);
    }
    if (!Number.isInteger(variant.w) || variant.w <= 0) {
      errors.push(`${vwhere}: w must be a positive integer`);
    }
    if (asset.status === 'game-excerpt' && variantFile && publicFiles.has(variantFile)) {
      errors.push(`${vwhere}: game-excerpt variant must not be committed under public/${variantFile}`);
    }
    if (
      (asset.status === 'original' || asset.status === 'licensed') &&
      variantFile &&
      !publicFiles.has(variantFile)
    ) {
      errors.push(`${vwhere}: local asset public/${variantFile} does not exist`);
    }
  }
}

if (Array.isArray(manifest.assets)) {
  const manifestFiles = new Set();
  for (const asset of assets) {
    if (!asset || (asset.status !== 'original' && asset.status !== 'licensed')) continue;
    const file = normalizeRelativePath(asset.file);
    if (file) manifestFiles.add(file);
    if (!Array.isArray(asset.variants)) continue;
    for (const variant of asset.variants) {
      const variantFile = normalizeRelativePath(variant?.file);
      if (variantFile) manifestFiles.add(variantFile);
    }
  }
  for (const file of publicFiles) {
    if (PUBLIC_NON_ASSET_FILES.has(file)) continue;
    if (!manifestFiles.has(file)) {
      errors.push(`public/${file}: missing from assets.manifest.json`);
    }
  }
}

if (errors.length > 0) {
  console.error('assets.manifest.json validation failed:');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(`assets.manifest.json OK (${assets.length} assets)`);
