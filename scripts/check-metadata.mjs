#!/usr/bin/env node
// Checks built page metadata invariants: titles, descriptions, canonicals, and 404 noindex.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const DIST = path.join(ROOT, 'dist');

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
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      htmlFiles.push({
        full,
        relative: path.relative(DIST, full).split(path.sep).join('/'),
      });
    }
  }
}

function attrValue(tag, name) {
  const pattern = new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const match = tag.match(pattern);
  return match ? (match[1] ?? match[2] ?? match[3] ?? '') : null;
}

function decodeEntities(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");
}

await walk(DIST);
if (htmlFiles.length === 0) {
  console.error('No built HTML pages found in dist/; run npm run build first');
  process.exit(1);
}

const errors = [];
const siteTitles = new Set();

for (const file of htmlFiles) {
  const source = await readFile(file.full, 'utf8');
  const head = source.match(/<head\b[\s\S]*?<\/head>/i)?.[0] ?? '';
  const is404 = file.relative === '404.html';
  const prefix = `${file.relative}:`;

  const titleMatch = head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  if (!titleMatch) {
    errors.push(`${prefix} missing <title>`);
  } else {
    const title = decodeEntities(titleMatch[1].trim());
    const segments = title
      .split(' | ')
      .map((part) => part.trim())
      .filter(Boolean);
    if (segments.length === 0) errors.push(`${prefix} empty <title>`);
    if (new Set(segments).size !== segments.length) {
      errors.push(`${prefix} <title> repeats a segment: "${title}"`);
    }
    for (let i = 0; i < segments.length; i += 1) {
      for (let j = 0; j < segments.length; j += 1) {
        if (i === j) continue;
        if (segments[i].toLowerCase().includes(segments[j].toLowerCase())) {
          errors.push(`${prefix} <title> repeats the site name inside a segment: "${title}"`);
        }
      }
    }
    const siteTitle = segments[segments.length - 1];
    if (siteTitle) siteTitles.add(siteTitle);
  }

  const metaTags = [...head.matchAll(/<meta\b[^>]*>/gi)].map((match) => match[0]);
  const linkTags = [...head.matchAll(/<link\b[^>]*>/gi)].map((match) => match[0]);
  const description = metaTags.find((tag) => attrValue(tag, 'name')?.toLowerCase() === 'description');
  if (!description || !attrValue(description, 'content')?.trim()) {
    errors.push(`${prefix} missing meta description`);
  }

  const canonical = linkTags.find((tag) => attrValue(tag, 'rel')?.toLowerCase() === 'canonical');
  const ogUrl = metaTags.find((tag) => attrValue(tag, 'property')?.toLowerCase() === 'og:url');
  const robots = metaTags.find((tag) => attrValue(tag, 'name')?.toLowerCase() === 'robots');

  if (is404) {
    if (canonical) errors.push(`${prefix} 404 page must not declare a canonical URL`);
    if (ogUrl) errors.push(`${prefix} 404 page must not declare og:url`);
    if (!/noindex/i.test(attrValue(robots ?? '', 'content') ?? '')) {
      errors.push(`${prefix} 404 page must include <meta name="robots" content="noindex">`);
    }
  } else {
    if (!canonical) {
      errors.push(`${prefix} missing canonical link`);
    } else {
      const href = attrValue(canonical, 'href') ?? '';
      if (!/^https?:\/\//i.test(href)) errors.push(`${prefix} canonical URL is not absolute: "${href}"`);
    }
  }
}

if (siteTitles.size > 1) {
  errors.push(`inconsistent site title across pages: ${[...siteTitles].join(' | ')}`);
}

if (errors.length > 0) {
  console.error('Built metadata check failed:');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(
  `Built metadata check OK (${htmlFiles.length} HTML page${htmlFiles.length === 1 ? '' : 's'})`,
);
