import { days } from './game-time';
export const FOUNDRY_ORDER_BATCH = 5;
export const FACTORIES = {
  armory: 'Zbrojírna',
  tailor: 'Krejčovna',
  foundry: 'Slévárna',
  toolshop: 'Výrobna nástrojů',
  smithy: 'Kovárna',
  charcoal: 'Uhlíř',
} as const;
export type FactoryKind = keyof typeof FACTORIES;
export interface Recipe {
  building: FactoryKind;
  inputs: Record<string, number>;
  seconds: number;
}
export const RECIPES: Record<string, Recipe> = {
  steel: { building: 'foundry', inputs: { iron: 1, coal: 1 }, seconds: days(1) },
  goldBrick: { building: 'foundry', inputs: { gold: 1, coal: 1 }, seconds: days(1) },
  coal: { building: 'charcoal', inputs: { wood: 3 }, seconds: days(1) },
  axe: { building: 'toolshop', inputs: { wood: 1, steel: 1 }, seconds: days(1) },
  pickaxe: { building: 'toolshop', inputs: { wood: 1, steel: 2 }, seconds: days(2) },
  hammer: { building: 'toolshop', inputs: { wood: 1, steel: 1 }, seconds: days(1) },
  spade: { building: 'toolshop', inputs: { wood: 1, steel: 1 }, seconds: days(1) },
  rope: { building: 'toolshop', inputs: { wood: 2 }, seconds: days(1) },
  sword: { building: 'smithy', inputs: { steel: 2, wood: 1 }, seconds: days(2) },
  shield: { building: 'smithy', inputs: { wood: 2, steel: 1, rope: 1 }, seconds: days(2) },
  bow: { building: 'smithy', inputs: { wood: 2, rope: 1 }, seconds: days(1) },
  poisonArrow: { building: 'smithy', inputs: { wood: 1, poison: 1 }, seconds: days(0.5) },
  quiver: { building: 'tailor', inputs: { snakeSkin: 1 }, seconds: days(1) },
  arrow: { building: 'smithy', inputs: { wood: 1 }, seconds: days(0.25) },
  crossbow: { building: 'smithy', inputs: { wood: 2, rope: 1, steel: 1 }, seconds: days(2) },
  armor: { building: 'smithy', inputs: { steel: 3, rope: 1 }, seconds: days(2) },
};
const FACTORY_INPUTS: Record<FactoryKind, readonly string[]> = {
  armory: ['sword'],
  tailor: ['snakeSkin'],
  foundry: ['iron', 'coal', 'gold'],
  toolshop: ['wood', 'steel'],
  smithy: ['rope', 'wood', 'steel', 'poison'],
  charcoal: ['wood'],
};
export const isFactory = (kind: string): kind is FactoryKind =>
  Object.prototype.hasOwnProperty.call(FACTORIES, kind);
export const factoryInputs = (kind: FactoryKind) => FACTORY_INPUTS[kind];
export const FACTORY_INPUT_CAPACITY = 5;

export function factoryInputTarget(
  kind: FactoryKind,
  item: string,
  orders: { item: string; waiting?: boolean }[] = [],
) {
  if (kind === 'smithy' && item === 'poison')
    return Math.min(
      FACTORY_INPUT_CAPACITY,
      orders.filter((order) => order.waiting && order.item === 'poisonArrow').length,
    );
  // Gold is reserved for brick orders. Existing foundries keep their ordinary steel supply targets.
  return kind === 'foundry' && item === 'gold'
    ? Math.min(
        FACTORY_INPUT_CAPACITY,
        orders.filter((order) => order.waiting && order.item === 'goldBrick').length *
          RECIPES.goldBrick.inputs.gold,
      )
    : FACTORY_INPUT_CAPACITY;
}
/** Tile immediately outside the left/front doorway of the 3×3 workshops. */
export const factoryEntrance = (building: { x: number; y: number }) => ({
  x: building.x + 1,
  y: building.y + 3,
});
