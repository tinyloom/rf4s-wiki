# Rune Factory 4 Special Wiki

Unofficial, fast, static fan wiki for **Rune Factory 4 Special**, built with
[Astro Starlight](https://starlight.astro.build/). No ads, no Fandom.

Live site: <https://rf4s-wiki.tinyloom.workers.dev>

## Project documents

- [`DESIGN.md`](DESIGN.md) — visual direction, tokens, typography, and components
- [`POLICY.md`](POLICY.md) — content, asset, licensing, and takedown policy
- [`OFFICIAL-SOURCES.md`](OFFICIAL-SOURCES.md) — verified official trailers/stores/accounts
- [`NOTICE.md`](NOTICE.md) — ownership and disclaimer
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — contribution rules
- [`TAKEDOWN.md`](TAKEDOWN.md) — removal requests and policy
- [`LICENSE`](LICENSE) (MIT, code) and [`LICENSE-CONTENT`](LICENSE-CONTENT) (CC-BY-SA-4.0, original text)

## Project layout

```text
src/content/docs/       Markdown/MDX wiki pages (standard Markdown links, no [[wikilinks]])
src/content/i18n/       Starlight UI string overrides
src/components/         Astro components (theme overrides and wiki components)
src/styles/theme.css    Colour, type, and component styles from DESIGN.md
src/pages/robots.txt.ts Generates robots.txt from the configured site URL
public/fonts/           Self-hosted Bitter and Nunito Sans woff2 subsets and licenses
.env.example            Copy to .env for SITE_URL, PUBLIC_ASSET_BASE, takedown email
scripts/                Data/asset validators, tests, and link/performance/metadata checks
scripts/generate/       Generator workflow docs (output goes to gitignored staging/data/)
scripts/lib/            Data schema allowlists, validation, and staging output helper
data/                   Generated game datasets (JSON, size-budgeted)
assets.manifest.json    Allowlist of public site and game-derived assets + provenance
public/                 Static site files (fonts, icons, _headers)
```

## Where things live (and where they don't)

| Thing | Location | Public? |
|---|---|---|
| Raw game rip | private source, not included in this repo | **No** — never in Git or published |
| Wiki pages + original content | this repo | Yes |
| Generated facts (JSON/pages) | this repo | Yes |
| Original and licensed site assets (favicon, site mark, web fonts) | `public/` in this repo, listed in `assets.manifest.json` | Yes |
| Optimized game-derived assets (icons, portraits, maps, GLBs) | separate public asset host | Yes, via configured asset base URL |

Generator scripts never modify private source material. Published game-derived assets
are allowlisted in `assets.manifest.json` so they can be regenerated or removed quickly.

## Development

Requires Node `>=22.23.4` (`.node-version` pins 24).

```bash
npm ci
npm run dev              # http://localhost:4321
npm run preview          # serve the production build
npm run verify           # full check before finishing
```

`predev` and `prebuild` run `validate:assets`, `validate:data`, and `check:data-size`;
`postbuild` runs `check:links`, `check:performance`, and `check:metadata`. `npm run build` outputs `dist/`.

## Verification and tests

Run `npm run verify` before opening a pull request. It chains asset/data validation,
data-size checks, the test suite, the build, and the postbuild link, performance, and
metadata checks. Automated tests cover the data pipeline, asset manifest validator, and data-size budget; for page, UI, or visual changes, also
inspect the built HTML in `dist/` and check the result in `npm run preview`. For
generated data, validate and review the staged output before promoting it to `data/`.

| Command | Purpose |
|---|---|
| `npm run validate:assets` | Check `assets.manifest.json` for missing/duplicate IDs, unsafe paths, allowed statuses, licensed provenance, local file existence, and unlisted files under `public/` |
| `npm run validate:data` | Check committed `data/` schemas, field allowlists, record IDs and ordering, `_meta.json` counts, and SHA-256 hashes |
| `npm run validate:data -- staging/data` | Validate generated data in the review folder |
| `npm run check:data-size` | Enforce the `data/` budget (5 MiB per file, 50 MiB total) |
| `npm run check:data-size -- staging/data` | Check the review folder size budget |
| `npm test` | Run `scripts/*.test.mjs` data/asset validator, data-size budget, and staging writer tests |
| `npm run build` | Build `dist/`, then run the built-link, performance, and metadata checks |
| `npm run check:links` | Check local links and nested `<p>` markup in an existing `dist/` build |
| `npm run check:performance` | Check per-page HTML, initial payload (including CSS `url()` assets), and request budgets in `dist/` |
| `npm run check:metadata` | Check built page titles, descriptions, canonicals, and 404 `noindex` in `dist/` |
| `npm run preview` | Serve the production build for manual page checks |
| `npm run verify` | Run all validation, tests, build, and postbuild checks |

## Data & assets

- Only whitelisted fields become public JSON: names, stats, prices, recipes, and similar
  facts. Quest/NPC/shop dialogue is never dumped; see `POLICY.md` §2.
- Datasets under `data/` stay within the 5 MiB per-file and 50 MiB total budget; see
  `data/README.md`. Generated data is staged and reviewed first
  (`scripts/generate/README.md`).
- Public game-derived assets are listed in `assets.manifest.json` and hosted separately
  from this repository; they are never committed here. See `POLICY.md` and
  `CONTRIBUTING.md`.
- `npm run build` fails on missing internal page or asset links, invalid page metadata,
  or when a built page exceeds the per-page performance budgets in
  `scripts/check-page-performance.mjs`.

## Takedown contact

Rights holders use the public `/takedown/` page, which opens a GitHub removal request
issue form. Do not include confidential information in the public issue; see
`TAKEDOWN.md`.
