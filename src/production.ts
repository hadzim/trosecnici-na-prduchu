import { days } from './game-time';
export const FACTORIES = {
  foundry: 'Slévárna',
  toolshop: 'Výrobna nástrojů',
  smithy: 'Kovárna',
} as const;
export type FactoryKind = keyof typeof FACTORIES;
export interface Recipe {
  building: FactoryKind;
  inputs: Record<string, number>;
  seconds: number;
}
export const RECIPES: Record<string, Recipe> = {
  steel: { building: 'foundry', inputs: { iron: 1, coal: 1 }, seconds: days(1) },
  axe: { building: 'toolshop', inputs: { wood: 1, steel: 1 }, seconds: days(1) },
  pickaxe: { building: 'toolshop', inputs: { wood: 1, steel: 2 }, seconds: days(2) },
  hammer: { building: 'toolshop', inputs: { wood: 1, steel: 1 }, seconds: days(1) },
  spade: { building: 'toolshop', inputs: { wood: 1, steel: 1 }, seconds: days(1) },
  rope: { building: 'toolshop', inputs: { wood: 2 }, seconds: days(1) },
  sword: { building: 'smithy', inputs: { steel: 2, wood: 1 }, seconds: days(2) },
  shield: { building: 'smithy', inputs: { wood: 2, steel: 1, rope: 1 }, seconds: days(2) },
  bow: { building: 'smithy', inputs: { wood: 2, rope: 1 }, seconds: days(1) },
  armor: { building: 'smithy', inputs: { steel: 3, rope: 1 }, seconds: days(2) },
};
export const factoryInputs = (kind: string) =>
  kind === 'foundry'
    ? ['iron', 'coal']
    : kind === 'toolshop'
      ? ['wood', 'steel']
      : ['rope', 'wood', 'steel'];
export const isFactory = (kind: string): kind is FactoryKind => kind in FACTORIES;
/** Tile immediately outside the left/front doorway of the 3×3 workshops. */
export const factoryEntrance = (building: { x: number; y: number }) => ({
  x: building.x + 1,
  y: building.y + 3,
});
