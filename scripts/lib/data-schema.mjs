// Allowlisted generated-data schemas. Add or update a dataset schema here when a
// generator starts emitting a new public dataset; unknown files and fields fail validation.

export const DATASETS = {
  items: {
    idPrefix: 'item-',
    fields: {
      id: { type: 'string', required: true },
      name: { type: 'string', required: true, minLength: 1 },
      category: { type: 'string' },
      description: { type: 'string' },
      buy: { type: 'integer', min: 0 },
      sell: { type: 'integer', min: 0 },
      effects: { type: 'array' },
      stats: { type: 'object' },
    },
  },
  monsters: {
    idPrefix: 'monster-',
    fields: {
      id: { type: 'string', required: true },
      name: { type: 'string', required: true, minLength: 1 },
      category: { type: 'string' },
      description: { type: 'string' },
      hp: { type: 'integer', min: 0 },
      rp: { type: 'integer', min: 0 },
      attack: { type: 'integer', min: 0 },
      defense: { type: 'integer', min: 0 },
      drops: { type: 'array' },
    },
  },
};

export const FORBIDDEN_KEYS = new Set([
  'dialogue',
  'script',
  'rawtext',
  'strings',
  'localization',
  'loc',
]);
