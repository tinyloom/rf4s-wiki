#!/usr/bin/env node
// Validates committed or staged generated datasets against schema allowlists and
// _meta.json snapshots. Usage: node scripts/validate-data.mjs [dataDir]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDataDirectory } from './lib/data-validation.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const arg = process.argv[2];
const dir = arg ? path.resolve(process.cwd(), arg) : path.join(ROOT, 'data');
const label = arg ?? 'data/';

const { errors, datasets, meta } = await validateDataDirectory(dir);

if (errors.length > 0) {
  console.error(`Data validation failed for ${label}:`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

const metaNote = meta?.gameVersion ? `, gameVersion ${meta.gameVersion}` : '';
console.log(
  `Data validation OK (${datasets.length} dataset${datasets.length === 1 ? '' : 's'}${metaNote})`,
);
