import { days } from './game-time';
import type { WorldObject } from './world';
export const MINERAL_MAX = 10;
export const MINERAL_MINING_SECONDS = days(1);
export const mineralRemaining = (object: WorldObject) =>
  Math.max(0, Math.min(MINERAL_MAX, Math.floor(object.ore ?? MINERAL_MAX)));
export function extractMineral(object: WorldObject) {
  if (object.category !== 'minerals') return null;
  const kind = object.kind,
    count = mineralRemaining(object);
  object.ore = Math.max(0, count - 1);
  if (object.ore === 0) {
    object.kind = 'stone';
    object.category = 'rocks';
  }
  return count > 0 ? kind : null;
}
