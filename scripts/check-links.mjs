#!/usr/bin/env node
// Checks internal page/asset references in the built dist/ directory.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const DIST = path.join(ROOT, 'dist');

const files = new Set();
const htmlFiles = [];

async function walk(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.error('dist/ not found; run npm run build first');
      process.exit(1);
    }
    throw error;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full);
    } else if (entry.isFile()) {
      const relative = path.relative(DIST, full).split(path.sep).join('/');
      files.add(relative);
      if (relative.endsWith('.html')) htmlFiles.push(relative);
    }
  }
}

await walk(DIST);

const errors = [];
let checked = 0;

for (const page of htmlFiles) {
  const source = await readFile(path.join(DIST, page), 'utf8');
  if (/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*<p\b/i.test(source)) {
    errors.push(`${page}: nested <p> elements in built HTML`);
  }
  const pageUrl =
    page === 'index.html'
      ? '/'
      : page.endsWith('/index.html')
        ? `/${page.slice(0, -'index.html'.length)}`
        : `/${page}`;
  const base = `https://site.local${pageUrl}`;

  const withoutComments = source.replace(/<!--[\s\S]*?-->/g, '');
  const tagPattern = /<([a-zA-Z][\w:-]*)\b([^>]*)>/g;
  for (const tagMatch of withoutComments.matchAll(tagPattern)) {
    const attrs = tagMatch[2];
    const attrPattern = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
    for (const attrMatch of attrs.matchAll(attrPattern)) {
      const name = attrMatch[1].toLowerCase();
      const rawValue = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';
      if (!['href', 'src', 'poster', 'action', 'srcset'].includes(name)) continue;

      const values =
        name === 'srcset'
          ? rawValue.split(',').map((part) => part.trim().split(/\s+/)[0])
          : [rawValue];

      for (const raw of values) {
        const value = raw.replaceAll('&amp;', '&').trim();
        if (!value || value.startsWith('#')) continue;
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) continue;

        checked += 1;
        let urlPath;
        try {
          urlPath = decodeURIComponent(new URL(value, base).pathname);
        } catch {
          errors.push(`${page}: invalid URL "${value}"`);
          continue;
        }

        const clean = urlPath.replace(/^\/+/, '');
        const candidates = urlPath.endsWith('/')
          ? [`${clean}index.html`]
          : [clean, `${clean}/index.html`];

        if (!candidates.some((candidate) => files.has(candidate))) {
          errors.push(`${page}: missing target "${value}"`);
        }
      }
    }
  }
}

if (errors.length > 0) {
  console.error('Built link check failed:');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(
  `Built link check OK (${htmlFiles.length} HTML page${htmlFiles.length === 1 ? '' : 's'}, ${checked} local references)`,
);
