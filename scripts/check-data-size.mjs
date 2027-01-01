#!/usr/bin/env node
// Enforces size budgets for committed generated datasets under data/.
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const targetArg = process.argv[2];
const DATA_DIR = targetArg ? path.resolve(process.cwd(), targetArg) : path.join(ROOT, 'data');
const LABEL = targetArg ?? 'data/';
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 50 * 1024 * 1024;

const files = [];
const errors = [];

async function walk(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full);
    } else if (entry.isFile()) {
      const relative = path.relative(DATA_DIR, full).split(path.sep).join('/');
      if (relative === 'README.md') continue;
      const info = await stat(full);
      const fromRoot = path.relative(ROOT, full).split(path.sep).join('/');
      files.push({ path: fromRoot.startsWith('..') ? full : fromRoot, bytes: info.size });
    } else {
      const relative = path.relative(DATA_DIR, full).split(path.sep).join('/');
      errors.push(`${relative}: symlinks and non-regular files are not allowed`);
    }
  }
}

try {
  await stat(DATA_DIR);
} catch {
  console.error(`Data directory not found: ${LABEL}`);
  process.exit(1);
}

await walk(DATA_DIR);

let total = 0;

for (const file of files) {
  total += file.bytes;
  if (file.bytes > MAX_FILE_BYTES) {
    errors.push(
      `${file.path}: ${formatBytes(file.bytes)} exceeds per-file limit ${formatBytes(MAX_FILE_BYTES)}; split the dataset`,
    );
  }
}

if (total > MAX_TOTAL_BYTES) {
  errors.push(
    `${LABEL}: ${formatBytes(total)} exceeds total budget ${formatBytes(MAX_TOTAL_BYTES)}`,
  );
}

if (errors.length > 0) {
  console.error(`Data size budget check failed for ${LABEL}:`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(
  `Data size budget OK for ${LABEL} (${files.length} file${files.length === 1 ? '' : 's'}, ${formatBytes(total)} of ${formatBytes(MAX_TOTAL_BYTES)})`,
);

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}
