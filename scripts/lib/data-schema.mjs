// Allowlisted generated-data schemas. Add or update a dataset schema here when a
// generator starts emitting a new public dataset; unknown files and fields fail validation.

const nonNegativeInteger = { type: 'integer', min: 0 };

const itemStats = {
  type: 'object',
  fields: {
    hp: nonNegativeInteger,
    rp: nonNegativeInteger,
    attack: nonNegativeInteger,
    defense: nonNegativeInteger,
    magic: nonNegativeInteger,
    magicDefense: nonNegativeInteger,
    strength: nonNegativeInteger,
    vitality: nonNegativeInteger,
    intelligence: nonNegativeInteger,
    luck: nonNegativeInteger,
  },
};

const monsterDrops = {
  type: 'array',
  items: {
    type: 'object',
    fields: {
      item: { type: 'string', required: true, minLength: 1 },
      chance: { type: 'number', min: 0 },
      quantity: { type: 'integer', min: 1 },
    },
  },
};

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
      effects: { type: 'array', items: { type: 'string', minLength: 1 } },
      stats: itemStats,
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
      drops: monsterDrops,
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
