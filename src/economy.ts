import type { ItemKind } from './item-types';
/** Lower numbers win when the number of requested pieces is equal. */
export const ITEM_PRIORITY: Record<string, number> = {
  meat: 6,
  berries: 6,
  wood: 1,
  stone: 2,
  axe: 3,
  pickaxe: 3,
  hammer: 3,
  spade: 3,
  rope: 3,
  sword: 4,
  shield: 4,
  bow: 4,
  arrow: 4,
  poisonArrow: 4,
  quiver: 4,
  poison: 5,
  snakeSkin: 5,
  crossbow: 4,
  armor: 4,
  iron: 5,
  coal: 5,
  gold: 5,
  goldBrick: 5,
  steel: 5,
} satisfies Record<ItemKind, number>;
export const RESERVE_TARGETS: Record<string, number> = { wood: 20, stone: 20 };
export const MAX_RESERVE_TARGET = 10_000;
export const TRADE_RATE = 10;
export function compareDemand(
  a: string,
  b: string,
  demand: Record<string, number>,
  reserve: Record<string, number> = {},
) {
  const amounts = (demand[a] ?? 0) || (demand[b] ?? 0) ? demand : reserve;
  return (amounts[b] ?? 0) - (amounts[a] ?? 0) || (ITEM_PRIORITY[a] ?? 6) - (ITEM_PRIORITY[b] ?? 6);
}
export function compareEconomicDemand(
  a: string,
  b: string,
  construction: Record<string, number>,
  factory: Record<string, number>,
  reserve: Record<string, number> = {},
) {
  if ((construction[a] ?? 0) || (construction[b] ?? 0)) return compareDemand(a, b, construction);
  return compareDemand(a, b, factory, reserve);
}
