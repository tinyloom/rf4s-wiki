# Data generators

Generator scripts placed in this folder must read private local source material from
their local environment and emit public datasets only into the gitignored `staging/data/`
review folder. They must not write directly to `data/`.

Use `writeDataset` from `../lib/data-output.mjs`:

```js
import { writeDataset } from '../lib/data-output.mjs';

await writeDataset({
  name: 'items',
  records: [
    { id: 'item-bread', name: 'Bread', buy: 20 },
  ],
  outputDir: 'staging/data',
  gameVersion: 'the game version being extracted',
  build: 'optional build identifier',
  generator: 'scripts/generate/items.mjs',
  generatorVersion: '1',
});
```

`writeDataset` sorts records by `id`, validates them against the allowlisted schema in
`scripts/lib/data-schema.mjs`, writes `<dataset>.json`, and updates `staging/data/_meta.json`
with counts and SHA-256 hashes. Add or update a dataset schema there before emitting a new
dataset. Existing fields are intentionally narrow; expand them only when needed.

## Review and promotion

1. Run the generator into `staging/data/`.
2. Validate and size-check the staged output:
   `npm run validate:data -- staging/data` and
   `npm run check:data-size -- staging/data`.
3. Compare staged and committed data (`diff -ur data staging/data`), including counts, field
   names, and `_meta.json`.
4. Copy the approved JSON files from `staging/data/` into `data/`.
5. Run `npm run verify` and submit the change for review.

Clear `staging/` before generating data for a different game version or build. Only the
current snapshot is committed under `data/`.
