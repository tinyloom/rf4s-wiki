#!/usr/bin/env node
// Validates assets.manifest.json: every public game-derived asset must be explicitly
// allowlisted with a permitted status. See POLICY.md §5.
import { readFile } from 'node:fs/promises';

const MANIFEST = new URL('../assets.manifest.json', import.meta.url);
const ALLOWED_STATUS = new Set(['original', 'licensed', 'game-excerpt']);

const errors = [];
let manifest;
try {
  manifest = JSON.parse(await readFile(MANIFEST, 'utf8'));
} catch (error) {
  console.error(`Cannot read assets.manifest.json: ${error.message}`);
  process.exit(1);
}

if (manifest.version !== 1) errors.push('version must be 1');
if (!Array.isArray(manifest.assets)) errors.push('assets must be an array');

const ids = new Set();
for (const [index, asset] of (manifest.assets ?? []).entries()) {
  const where = `assets[${index}]`;
  if (!asset || typeof asset !== 'object' || Array.isArray(asset)) {
    errors.push(`${where}: must be an object`);
    continue;
  }
  if (!asset.id || typeof asset.id !== 'string') errors.push(`${where}: missing string id`);
  else if (ids.has(asset.id)) errors.push(`${where}: duplicate id "${asset.id}"`);
  else ids.add(asset.id);

  if (!asset.file || typeof asset.file !== 'string') errors.push(`${where}: missing string file`);
  else if (asset.file.startsWith('/') || asset.file.split('/').includes('..')) {
    errors.push(`${where}: file must be a safe relative path`);
  }

  if (!ALLOWED_STATUS.has(asset.status)) {
    errors.push(`${where}: status must be one of ${[...ALLOWED_STATUS].join(', ')}`);
  }

  if (asset.status === 'game-excerpt') {
    if (!asset.source || typeof asset.source !== 'string') {
      errors.push(`${where}: game-excerpt requires a non-public source reference`);
    }
    for (const key of ['width', 'height']) {
      if (!Number.isInteger(asset[key]) || asset[key] <= 0) {
        errors.push(`${where}: ${key} must be a positive integer`);
      }
    }
  }

  for (const [variantIndex, variant] of (asset.variants ?? []).entries()) {
    const vwhere = `${where}.variants[${variantIndex}]`;
    if (!variant?.file || typeof variant.file !== 'string') {
      errors.push(`${vwhere}: missing string file`);
    } else if (variant.file.startsWith('/') || variant.file.split('/').includes('..')) {
      errors.push(`${vwhere}: file must be a safe relative path`);
    }
    if (!Number.isInteger(variant?.w) || variant.w <= 0) {
      errors.push(`${vwhere}: w must be a positive integer`);
    }
  }
}

if (errors.length > 0) {
  console.error('assets.manifest.json validation failed:');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(`assets.manifest.json OK (${manifest.assets.length} assets)`);
