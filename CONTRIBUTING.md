# Contributing

Thanks for helping build the unofficial Rune Factory 4 Special wiki. By contributing you
agree to the terms below. Read `POLICY.md` first — it is the rulebook for what can be
published here.

## Licensing of contributions

- **Code** (site, scripts, components) is contributed under the **MIT License**
  (`LICENSE`).
- **Original text and other original content** is contributed under
  **CC-BY-SA-4.0** (`LICENSE-CONTENT`).
- **Game-derived data and excerpts** remain © Marvelous Inc. / their respective owners.
  You do not grant a license over them, and game-derived assets are only accepted if they
  are allowlisted in `assets.manifest.json` with an allowed status.

Only contribute content you have the right to submit. If you use free-licensed or
permitted third-party material (for example fan art with written permission), record the
author, source URL, and license in the asset manifest and in `NOTICE.md`.

## Not accepted

- Raw or extracted game files: `.bin`, `.rf4m`, `.sav`, scripts, `.eng`/`.strings` dumps,
  textures, raw `.model`/`.bfskl`, audio, video, archives, or "download the rip" links.
- Text, tables, or images copied from Fandom or any other wiki.
- Quest/NPC/shop dialogue copied verbatim. Summarize or paraphrase; short exact quotes
  only where wording matters.
- Unofficial audio/video uploads (YouTube reuploads, fan Spotify playlists). Use official
  sources from `OFFICIAL-SOURCES.md`.
- Game fonts, official logos, title/key art, UI chrome, or cutscene illustrations.

## Asset rules (summary)

- Every public asset must have an `assets.manifest.json` entry and pass
  `npm run validate:assets`.
- Assets must be web-optimized derivatives with responsive variants where relevant.
- Icons: 32–64 px. Portraits/maps/minimaps: downscaled display images. 3D: optimized GLB
  for a chosen model/clip subset only.
- Public game-derived assets are hosted separately from this repository and recorded in
  `assets.manifest.json`; never commit them here. The site must reference them through a
  configurable public base URL and fall back to a neutral placeholder when missing.
- `game-excerpt` entries need `source` (a non-public provenance reference) and
  `width`/`height`.

## Generated data

- Committed generated datasets live under `data/`; see `data/README.md`.
- Only whitelisted fields may be exported. Never commit raw localization files, full
  string dumps, or quest/NPC/shop dialogue. New datasets or fields require updating
  `scripts/lib/data-schema.mjs`.
- Generators write to the gitignored `staging/data/` review folder first; see
  `scripts/generate/README.md`. `npm run validate:data` checks schemas, fields, metadata,
  and dataset hashes.
- Size budget: no single data file over 5 MiB and no more than 50 MiB total under `data/`.
  `npm run check:data-size` enforces the budget; split a dataset if it approaches the limit.
- Generated pages must set `editUrl` explicitly to an absolute URL pointing at the dataset
  in `data/` or the generator script in `scripts/generate/` (for example
  `editUrl: https://github.com/tinyloom/rf4s-wiki/blob/main/data/items.json`), or set
  `editUrl: false`. Do not rely on the default `editLink` fallback for generated pages; it
  points at the page's own source file, which may be generated output or absent for dynamic
  routes.
- Generated data and game-derived assets are not covered by the code or content licenses;
  see `NOTICE.md`.

## Performance for every page

Every route must load efficiently, not just the landing page. `npm run check:performance`
(run by `npm run build` and `npm run verify`) enforces these budgets on every built HTML
page:

- HTML: at most 128 KiB raw and 32 KiB brotli-compressed.
- Initial payload: at most 128 KiB brotli-compressed for HTML plus referenced or
  transitively imported local CSS/JS assets and CSS `url()` assets such as self-hosted fonts.
- Initial requests: at most 16 (local CSS/JS/assets plus non-lazy external resources).
- `dist/_headers` must keep immutable caching for hashed `/_astro/*` assets. Check your
  header rules when adding a new hashed asset directory.

Keep pages small by default:

- Put facts in server-rendered HTML or semantic tables for accessibility and agents, but
  paginate or split by category so each page contains only the facts it needs.
- Do not embed full game datasets into static HTML or hydrate everything at once. Render
  a small page shell and load one category or page of data on demand.
- Batch or incrementally render long lists; lazy-load detail drawers, maps, models, and
  media only when opened.
- Keep filters and search scoped to the needed dataset where possible, and avoid shipping
  duplicate copies of the same data.
- Before shipping a data-heavy page, check initial HTML size, transferred JSON, request
  count, and DOM size in a production preview (`npm run build && npm run preview`).

## Agent-friendly site

The site should be usable by people and by automated agents (search crawlers, assistants,
scripts). Rules for pages, especially generated data pages:

- **Facts live in HTML.** Item stats, recipes, monster drops, quest steps, prices and
  similar lookup data must be present as server-rendered text or semantic tables. Filters,
  drawers, maps and 3D viewers may enhance a page, but the underlying facts must still be
  readable without JavaScript and at a stable URL.
- **Stable URLs.** Page slugs and dataset paths are public interfaces. Do not rename or
  move them without a redirect, and do not make data reachable only through a query
  parameter or client-side state. Document dataset paths and schemas in
  `data/README.md` and `scripts/lib/data-schema.mjs`.
- **Machine-readable metadata.** Use descriptive page titles and meta descriptions, real
  heading hierarchy, semantic lists and tables, and `alt` text on informative images.
  Prefer plain text over image-only data. Add JSON-LD only where it matches visible page
  content.
- **Crawler policy is explicit.** Keep `robots.txt` (generated by
  `src/pages/robots.txt.ts`) intentional and pointing at the sitemap. If `llms.txt`
  exists, it must link only to canonical public pages and datasets. Do not block
  crawlers from factual content while exposing it to users.
- **No cloaking or hidden text.** What agents read must match what visitors see. Do not
  add keyword stuffing, hidden facts or crawler-only pages.
- **Accessibility is part of this.** Use keyboard-operable controls, visible focus,
  sufficient contrast and labelled form fields.
- Verify with `npm run build && npm run preview`: check the page HTML in the built
  `dist/` output, confirm the facts and canonical URL are present without running
  JavaScript, and confirm the dataset URL used by the page is stable and documented.

## Workflow

1. Open an issue or pull request describing the change.
2. Keep pages original and data-backed; generated data pages come from `scripts/`.
3. Run `npm run verify` before requesting review. See "Verification and tests" in
   `README.md` for what it checks and targeted commands; for page or visual changes, also
   inspect the built HTML in `dist/` and check the result in `npm run preview`.
4. All changes are reviewed by a maintainer before publishing. Do not commit directly to
   the production branch.
5. Do not upload media through forms or issue attachments; link to approved sources.

## Reporting a problem

- Content corrections: open a normal issue.
- Copyright/removal requests: follow `TAKEDOWN.md` and use the removal request issue
  form; do not paste copyrighted files or confidential information into public issues.
