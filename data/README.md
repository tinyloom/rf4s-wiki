# Generated data

Game-derived datasets, when committed, live in this directory, split by entity or data table.

## Format

Each dataset is a JSON array of objects with stable `id` values, sorted by `id`. Allowed
fields are defined in `scripts/lib/data-schema.mjs`; unknown datasets and fields fail
validation. `_meta.json` records the snapshot version and per-dataset counts and SHA-256
hashes:

```json
{
  "schemaVersion": 1,
  "gameVersion": "example-version",
  "build": "optional-build-id",
  "datasets": {
    "items": {
      "file": "items.json",
      "count": 2,
      "sha256": "64-character-lowercase-hex",
      "generator": "scripts/generate/items.mjs",
      "generatorVersion": "1"
    }
  }
}
```

## Rules

- Only whitelisted fields may be exported: names, stats, prices, recipes, drops, spawn
  tables, and similar facts. Never commit raw localization files or dialogue dumps; see
  `POLICY.md` §2.
- Never store game assets (icons, portraits, maps, models, audio, textures) here. Those
  require an `assets.manifest.json` entry and live on the separate asset host.
- Size budget: at most 5 MiB per file and 50 MiB total under `data/`.
  `npm run check:data-size` enforces it (pass a directory such as `staging/data` to check
  staged output); split a dataset if it approaches the limit.
- Keep only the current snapshot here. Generators write to the gitignored `staging/`
  folder first; see `scripts/generate/README.md` for the review and promotion workflow.
  Validate committed data with `npm run validate:data`, or staged data with
  `npm run validate:data -- staging/data`.
