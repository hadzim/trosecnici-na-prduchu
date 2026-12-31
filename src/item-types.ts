export const ITEM_IDS = [
  'wood',
  'stone',
  'meat',
  'berries',
  'iron',
  'coal',
  'gold',
  'goldBrick',
  'axe',
  'pickaxe',
  'hammer',
  'spade',
  'rope',
  'steel',
  'sword',
  'shield',
  'bow',
  'arrow',
  'poison',
  'poisonArrow',
  'snakeSkin',
  'quiver',
  'crossbow',
  'armor',
] as const;
export type ItemKind = (typeof ITEM_IDS)[number];
export type ItemAmounts = Partial<Record<ItemKind, number>>;
export const isFood = (kind: string) => kind === 'meat' || kind === 'berries';
export const RESOURCE_KINDS = [
  'wood',
  'stone',
  'coal',
  'iron',
  'gold',
  'goldBrick',
  'steel',
  'rope',
  'meat',
  'berries',
] as const satisfies readonly ItemKind[];
export type ResourceKind = (typeof RESOURCE_KINDS)[number];
export const isResource = (kind: string): kind is ResourceKind =>
  (RESOURCE_KINDS as readonly string[]).includes(kind);
