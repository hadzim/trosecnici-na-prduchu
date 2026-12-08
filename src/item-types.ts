export const ITEM_IDS = [
  'wood',
  'stone',
  'meat',
  'iron',
  'coal',
  'gold',
  'axe',
  'pickaxe',
  'hammer',
  'rope',
  'steel',
  'sword',
  'shield',
  'bow',
  'armor',
] as const;
export type ItemKind = (typeof ITEM_IDS)[number];
export type ItemAmounts = Partial<Record<ItemKind, number>>;
