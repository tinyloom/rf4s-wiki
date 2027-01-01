#!/usr/bin/env node
// Enforces per-page initial payload and request budgets for built HTML pages.
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync } from 'node:zlib';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const DIST = path.join(ROOT, 'dist');

const BUDGETS = {
  htmlRawBytes: 128 * 1024,
  htmlCompressedBytes: 32 * 1024,
  initialCompressedBytes: 128 * 1024,
  initialRequests: 16,
};

const htmlFiles = [];
const compressedCache = new Map();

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
      const relative = path.relative(DIST, full).split(path.sep).join('/');
      htmlFiles.push({ full, relative });
    }
  }
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function parseAttrs(attrText) {
  const attrs = {};
  const attrPattern = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  for (const match of attrText.matchAll(attrPattern)) {
    attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return attrs;
}

function localPath(value) {
  if (!value || value.startsWith('#')) return null;
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) return null;
  try {
    const url = new URL(value, 'https://site.local/');
    if (url.origin !== 'https://site.local') return null;
    return decodeURIComponent(url.pathname);
  } catch {
    return null;
  }
}

async function compressedSize(relativePath) {
  if (compressedCache.has(relativePath)) return compressedCache.get(relativePath);
  const buffer = await readFile(path.join(DIST, relativePath));
  const size = brotliCompressSync(buffer).length;
  compressedCache.set(relativePath, size);
  return size;
}

async function collectJsDependencies(relativePath, dependencies) {
  if (dependencies.has(relativePath)) return;
  dependencies.add(relativePath);
  let source;
  try {
    source = await readFile(path.join(DIST, relativePath), 'utf8');
  } catch {
    return;
  }

  const specs = new Set();
  const patterns = [
    /(?:from|import)\s*\(?\s*["']\.\/([^"']+)["']/g,
    /import\s*\(\s*[`"']\.\/([^`"']+)[`"']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      if (!match[1].includes('${')) specs.add(match[1]);
    }
  }

  for (const spec of specs) {
    const target = path.posix.join(path.posix.dirname(relativePath), spec);
    const normalized = path.posix.normalize(target);
    if (normalized.startsWith('..')) continue;
    await collectJsDependencies(normalized, dependencies);
  }
}

async function collectCssDependencies(relativePath, dependencies) {
  if (dependencies.has(relativePath)) return;
  dependencies.add(relativePath);
  let source;
  try {
    source = await readFile(path.join(DIST, relativePath), 'utf8');
  } catch {
    return;
  }
  const cleaned = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const specs = new Set();
  for (const match of cleaned.matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?/gi)) {
    specs.add(match[1]);
  }
  for (const match of cleaned.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"\s]+))\s*\)/gi)) {
    specs.add(match[1] ?? match[2] ?? match[3] ?? '');
  }
  for (const spec of specs) {
    if (!spec || spec.startsWith('#') || spec.startsWith('data:')) continue;
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(spec)) continue;
    let pathname;
    try {
      const url = new URL(spec, `https://site.local/${relativePath}`);
      if (url.origin !== 'https://site.local') continue;
      pathname = decodeURIComponent(url.pathname);
    } catch {
      continue;
    }
    const normalized = path.posix.normalize(pathname.replace(/^\/+/, ''));
    if (!normalized || normalized.startsWith('..')) continue;
    if (normalized.endsWith('.css')) {
      await collectCssDependencies(normalized, dependencies);
    } else {
      dependencies.add(normalized);
    }
  }
}

async function analyzePage(file) {
  const source = await readFile(file.full, 'utf8');
  const htmlRawBytes = Buffer.byteLength(source);
  const htmlCompressedBytes = brotliCompressSync(source).length;

  const localDependencies = new Set();
  const externalRequests = new Set();
  let initialRequests = 1;
  const withoutComments = source.replace(/<!--[\s\S]*?-->/g, '');
  const tagPattern = /<([a-zA-Z][\w:-]*)\b([^>]*)>/g;

  for (const tagMatch of withoutComments.matchAll(tagPattern)) {
    const tag = tagMatch[1].toLowerCase();
    const attrs = parseAttrs(tagMatch[2]);

    if (tag === 'img' && attrs.loading === 'lazy') continue;
    if (tag === 'source' && attrs.loading === 'lazy') continue;

    const urls = [];
    const srcsetUrls = (value) =>
      typeof value === 'string'
        ? value
            .split(',')
            .map((part) => part.trim().split(/\s+/)[0])
            .filter(Boolean)
        : [];
    if (tag === 'link') {
      const rel = (attrs.rel || '').toLowerCase();
      if (/(?:^|\s)(stylesheet|icon|shortcut|apple-touch-icon|mask-icon|modulepreload|preload)(?:\s|$)/.test(rel)) {
        if (attrs.href) urls.push(attrs.href);
        if (attrs.imagesrcset) urls.push(...srcsetUrls(attrs.imagesrcset));
      }
    } else if (['script', 'img', 'source', 'video', 'audio', 'iframe', 'embed'].includes(tag)) {
      if (attrs.src) urls.push(attrs.src);
      if (attrs.poster) urls.push(attrs.poster);
      if (attrs.srcset) urls.push(...srcsetUrls(attrs.srcset));
    }

    for (const raw of urls) {
      const value = raw.replaceAll('&amp;', '&').trim();
      const pathname = localPath(value);
      if (pathname) {
        localDependencies.add(pathname.replace(/^\/+/, ''));
      } else if (/^(?:https?:)?\/\//i.test(value)) {
        externalRequests.add(value);
      }
    }
  }

  const assetDependencies = new Set();
  for (const dep of localDependencies) {
    if (dep.endsWith('.js')) {
      await collectJsDependencies(dep, assetDependencies);
    } else if (dep.endsWith('.css')) {
      await collectCssDependencies(dep, assetDependencies);
    }
  }

  // Count unique initial subresources: non-_astro local files, transitive
  // local JS/CSS assets, and external resources (except lazy-loaded images).
  let localInitial = new Set();
  for (const dep of localDependencies) {
    if (dep.startsWith('_astro/')) continue;
    localInitial.add(dep);
  }
  for (const dep of assetDependencies) localInitial.add(dep);

  let assetCompressedBytes = 0;
  const missing = [];
  for (const dep of localInitial) {
    if (!existsSync(path.join(DIST, dep))) {
      missing.push(dep);
      continue;
    }
    assetCompressedBytes += await compressedSize(dep);
  }

  const requests = 1 + localInitial.size + externalRequests.size;
  const totalCompressedBytes = htmlCompressedBytes + assetCompressedBytes;

  return {
    page: `/${file.relative.replace(/(?:^|\/)index\.html$/, '')}`.replace(/\/$/, '') || '/',
    htmlRawBytes,
    htmlCompressedBytes,
    assetCompressedBytes,
    totalCompressedBytes,
    requests,
    dependencies: [...localInitial].sort(),
    missing: missing.sort(),
  };
}

async function checkHeaders() {
  const errors = [];
  let headers;
  try {
    headers = await readFile(path.join(DIST, '_headers'), 'utf8');
  } catch {
    return ['dist/_headers is missing; hashed /_astro/* assets need immutable caching'];
  }
  const blocks = headers.split(/\n\s*\n/);
  const hasImmutableAstro = blocks.some((block) => {
    const lines = block.split('\n').filter((line) => line.trim() && !line.trim().startsWith('#'));
    const route = lines[0]?.trim();
    return (
      route === '/_astro/*' &&
      lines.slice(1).some((line) => /cache-control:/i.test(line) && /immutable/i.test(line))
    );
  });
  if (!hasImmutableAstro) {
    errors.push('dist/_headers must set an immutable Cache-Control rule for /_astro/*');
  }
  return errors;
}

await walk(DIST);
if (htmlFiles.length === 0) {
  console.error('No built HTML pages found in dist/; run npm run build first');
  process.exit(1);
}

const results = [];
const errors = await checkHeaders();

for (const file of htmlFiles) {
  const page = await analyzePage(file);
  results.push(page);
  const prefix = `${page.page}:`;
  for (const missing of page.missing) {
    errors.push(`${prefix} missing local dependency ${missing}`);
  }
  if (page.htmlRawBytes > BUDGETS.htmlRawBytes) {
    errors.push(
      `${prefix} HTML ${formatBytes(page.htmlRawBytes)} exceeds ${formatBytes(BUDGETS.htmlRawBytes)} raw budget; paginate/filter server-rendered content instead of dumping a full dataset`,
    );
  }
  if (page.htmlCompressedBytes > BUDGETS.htmlCompressedBytes) {
    errors.push(
      `${prefix} HTML ${formatBytes(page.htmlCompressedBytes)} brotli exceeds ${formatBytes(BUDGETS.htmlCompressedBytes)} budget`,
    );
  }
  if (page.totalCompressedBytes > BUDGETS.initialCompressedBytes) {
    errors.push(
      `${prefix} initial payload ${formatBytes(page.totalCompressedBytes)} brotli exceeds ${formatBytes(BUDGETS.initialCompressedBytes)} budget`,
    );
  }
  if (page.requests > BUDGETS.initialRequests) {
    errors.push(
      `${prefix} ${page.requests} initial requests exceeds ${BUDGETS.initialRequests} budget; lazy-load or split assets`,
    );
  }
}

if (errors.length > 0) {
  console.error('Page performance budget check failed:');
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

const largest = results.reduce((a, b) => (b.totalCompressedBytes > a.totalCompressedBytes ? b : a));
const largestHtml = results.reduce((a, b) => (b.htmlRawBytes > a.htmlRawBytes ? b : a));
console.log(
  `Page performance budgets OK (${results.length} page${results.length === 1 ? '' : 's'}; largest HTML ${largestHtml.page} ${formatBytes(largestHtml.htmlRawBytes)} raw; largest initial ${largest.page} ${formatBytes(largest.totalCompressedBytes)} brotli, ${largest.requests} requests)`,
);
