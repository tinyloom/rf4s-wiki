import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { DATASETS, FORBIDDEN_KEYS } from './data-schema.mjs';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const META_KEYS = new Set(['schemaVersion', 'gameVersion', 'build', 'datasets']);
const META_DATASET_KEYS = new Set([
  'file',
  'count',
  'sha256',
  'generator',
  'generatorVersion',
]);

export function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function checkForbiddenKeys(value, location, errors) {
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      checkForbiddenKeys(item, `${location}[${index}]`, errors);
    }
    return;
  }
  if (!isPlainObject(value)) return;
  for (const [key, nested] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key.toLowerCase())) {
      errors.push(`${location}: forbidden field "${key}"`);
    }
    checkForbiddenKeys(nested, `${location}.${key}`, errors);
  }
}

function validateField(value, field, location, errors) {
  switch (field.type) {
    case 'string':
      if (typeof value !== 'string') {
        errors.push(`${location}: must be a string`);
      } else if (field.minLength !== undefined && value.length < field.minLength) {
        errors.push(`${location}: must be at least ${field.minLength} character(s)`);
      }
      break;
    case 'integer':
      if (!Number.isInteger(value)) {
        errors.push(`${location}: must be an integer`);
      } else if (field.min !== undefined && value < field.min) {
        errors.push(`${location}: must be >= ${field.min}`);
      }
      break;
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        errors.push(`${location}: must be a finite number`);
      } else if (field.min !== undefined && value < field.min) {
        errors.push(`${location}: must be >= ${field.min}`);
      }
      break;
    case 'boolean':
      if (typeof value !== 'boolean') errors.push(`${location}: must be a boolean`);
      break;
    case 'array':
      if (!Array.isArray(value)) errors.push(`${location}: must be an array`);
      break;
    case 'object':
      if (!isPlainObject(value)) errors.push(`${location}: must be an object`);
      break;
    default:
      errors.push(`${location}: unsupported schema type "${field.type}"`);
  }
}

export function validateDataset(name, records) {
  const schema = DATASETS[name];
  if (!schema) {
    return [`${name}: unknown dataset (add a schema in scripts/lib/data-schema.mjs)`];
  }
  if (!Array.isArray(records)) return [`${name}: dataset must be a JSON array`];

  const errors = [];
  const seenIds = new Set();
  let previousId = null;

  for (const [index, record] of records.entries()) {
    const location = `${name}[${index}]`;
    if (!isPlainObject(record)) {
      errors.push(`${location}: record must be an object`);
      continue;
    }

    checkForbiddenKeys(record, location, errors);

    for (const key of Object.keys(record)) {
      if (!(key in schema.fields)) {
        errors.push(`${location}: field "${key}" is not allowlisted for ${name}`);
      }
    }

    for (const [field, definition] of Object.entries(schema.fields)) {
      const value = record[field];
      if (value === undefined) {
        if (definition.required) errors.push(`${location}: missing required field "${field}"`);
        continue;
      }
      validateField(value, definition, `${location}.${field}`, errors);
    }

    if (typeof record.id === 'string') {
      if (!record.id.startsWith(schema.idPrefix)) {
        errors.push(`${location}.id: must start with "${schema.idPrefix}"`);
      } else if (!SLUG_PATTERN.test(record.id.slice(schema.idPrefix.length))) {
        errors.push(`${location}.id: must be ${schema.idPrefix}<lowercase-slug>`);
      }
      if (seenIds.has(record.id)) {
        errors.push(`${location}.id: duplicate id "${record.id}"`);
      }
      seenIds.add(record.id);
      if (previousId !== null && record.id < previousId) {
        errors.push(`${location}.id: records must be sorted by id ("${record.id}" after "${previousId}")`);
      }
      previousId = record.id;
    }
  }

  return errors;
}

function validateMeta(meta, fileData, errors) {
  if (!isPlainObject(meta)) {
    errors.push('_meta.json: must be a JSON object');
    return;
  }
  checkForbiddenKeys(meta, '_meta.json', errors);
  for (const key of Object.keys(meta)) {
    if (!META_KEYS.has(key)) errors.push(`_meta.json: unknown field "${key}"`);
  }
  if (meta.schemaVersion !== 1) errors.push('_meta.json: schemaVersion must be 1');
  if (typeof meta.gameVersion !== 'string' || !meta.gameVersion.trim()) {
    errors.push('_meta.json: gameVersion must be a non-empty string');
  }
  if (meta.build !== undefined && typeof meta.build !== 'string') {
    errors.push('_meta.json: build must be a string');
  }
  if (!isPlainObject(meta.datasets)) {
    errors.push('_meta.json: datasets must be an object');
    return;
  }

  const metadataNames = new Set(Object.keys(meta.datasets));
  for (const name of fileData.keys()) {
    if (!metadataNames.has(name)) {
      errors.push(`_meta.json: missing metadata entry for dataset "${name}"`);
    }
  }

  for (const [name, info] of Object.entries(meta.datasets)) {
    const location = `_meta.json.datasets.${name}`;
    if (!(name in DATASETS)) {
      errors.push(`_meta.json: unknown dataset "${name}"`);
      continue;
    }
    if (!isPlainObject(info)) {
      errors.push(`${location}: must be an object`);
      continue;
    }
    checkForbiddenKeys(info, location, errors);
    for (const key of Object.keys(info)) {
      if (!META_DATASET_KEYS.has(key)) errors.push(`${location}: unknown field "${key}"`);
    }
    if (info.file !== `${name}.json`) {
      errors.push(`${location}.file: must be "${name}.json"`);
    }
    if (!Number.isInteger(info.count) || info.count < 0) {
      errors.push(`${location}.count: must be a non-negative integer`);
    }
    if (typeof info.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(info.sha256)) {
      errors.push(`${location}.sha256: must be a 64-character lowercase hex digest`);
    }
    if (info.generator !== undefined && (typeof info.generator !== 'string' || !info.generator.trim())) {
      errors.push(`${location}.generator: must be a non-empty string when present`);
    }
    if (
      info.generatorVersion !== undefined &&
      (typeof info.generatorVersion !== 'string' || !info.generatorVersion.trim())
    ) {
      errors.push(`${location}.generatorVersion: must be a non-empty string when present`);
    }

    const data = fileData.get(name);
    if (!data) {
      errors.push(`_meta.json: dataset "${name}" file data is missing or invalid`);
      continue;
    }
    if (Array.isArray(data.records) && info.count !== data.records.length) {
      errors.push(
        `_meta.json: count mismatch for "${name}" (metadata ${info.count}, file ${data.records.length})`,
      );
    }
    if (typeof info.sha256 === 'string' && info.sha256 !== sha256(data.raw)) {
      errors.push(`_meta.json: sha256 mismatch for "${name}"`);
    }
  }
}

export async function validateDataDirectory(dir) {
  const errors = [];
  const datasets = [];
  let meta = null;
  let entries;

  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') {
      return { errors: [`data directory not found: ${dir}`], datasets, meta };
    }
    throw error;
  }

  const jsonFiles = [];
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    if (entry.name === 'README.md' || entry.name.startsWith('.')) continue;
    if (entry.isDirectory()) {
      errors.push(`data directory must be flat; found directory "${entry.name}"`);
      continue;
    }
    if (!entry.isFile()) continue;
    if (!entry.name.endsWith('.json')) {
      errors.push(`unexpected file "${entry.name}"; only README.md and JSON datasets are allowed`);
      continue;
    }
    jsonFiles.push(entry.name);
  }

  const datasetFiles = jsonFiles.filter((file) => file !== '_meta.json').sort();
  const hasMeta = jsonFiles.includes('_meta.json');
  if (datasetFiles.length > 0 && !hasMeta) {
    errors.push('_meta.json is required when dataset files exist');
  }

  const fileData = new Map();
  for (const file of datasetFiles) {
    const name = file.slice(0, -'.json'.length);
    if (!(name in DATASETS)) {
      errors.push(`${file}: unknown dataset; add a schema in scripts/lib/data-schema.mjs`);
      continue;
    }
    let raw;
    try {
      raw = await readFile(path.join(dir, file));
    } catch (error) {
      errors.push(`${file}: cannot read (${error.message})`);
      continue;
    }
    let records;
    try {
      records = JSON.parse(raw.toString('utf8'));
    } catch (error) {
      errors.push(`${file}: invalid JSON (${error.message})`);
      continue;
    }
    errors.push(...validateDataset(name, records));
    fileData.set(name, { file, raw, records });
    datasets.push(name);
  }

  if (hasMeta) {
    try {
      const raw = await readFile(path.join(dir, '_meta.json'), 'utf8');
      meta = JSON.parse(raw);
    } catch (error) {
      errors.push(`_meta.json: invalid JSON (${error.message})`);
      meta = null;
    }
    if (meta !== null) validateMeta(meta, fileData, errors);
  }

  return { errors, datasets, meta };
}
