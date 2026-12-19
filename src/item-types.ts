export const ITEM_IDS = [
  'wood',
  'stone',
  'meat',
  'berries',
  'iron',
  'coal',
  'gold',
  'axe',
  'pickaxe',
  'hammer',
  'spade',
  'rope',
  'steel',
  'sword',
  'shield',
  'bow',
  'armor',
] as const;
export type ItemKind = (typeof ITEM_IDS)[number];
export type ItemAmounts = Partial<Record<ItemKind, number>>;
export const isFood = (kind: string) => kind === 'meat' || kind === 'berries';
