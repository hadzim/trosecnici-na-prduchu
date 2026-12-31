import { canTame, animalTraits as rawAnimalTraits } from './animal-rules';
import { ITEMS, targetSize, type Storage } from './definitions';
import { isEquipment } from './equipment';
import { calendarLifeCycle } from './game-time';
import { isFood } from './item-types';
import { factoryInputs } from './production';
import { TOOL_KINDS, type Cell, type WorkAction } from './settlers';
import type { WorldObject } from './world';
export const animalTraits = (kind: Parameters<typeof rawAnimalTraits>[0]) =>
  calendarLifeCycle(rawAnimalTraits(kind));
export const toolFor = (action: WorkAction) =>
  action === 'chop'
    ? 'axe'
    : action === 'mine' || action === 'stone'
      ? 'pickaxe'
      : action === 'build'
        ? 'hammer'
        : action === 'terrain'
          ? 'spade'
          : action === 'catch'
            ? 'rope'
            : undefined;
export const toolName = (tool: string) =>
  tool === 'axe'
    ? 'sekeru'
    : tool === 'hammer'
      ? 'kladivo'
      : tool === 'rope'
        ? 'lano'
        : tool === 'spade'
          ? 'rýč'
          : (ITEMS[tool]?.toLocaleLowerCase('cs') ?? tool);
export const isTool = (kind: string) =>
  (TOOL_KINDS as readonly string[]).includes(kind) || isEquipment(kind);
export const count = (items: Record<string, number>) =>
  Object.values(items).reduce((a, b) => a + b, 0);
export function storageRoom(storage: Storage, kind: string) {
  if (storage.factory)
    return factoryInputs(storage.factory).includes(kind)
      ? Math.max(0, 5 - (storage.items[kind] ?? 0))
      : 0;
  if (storage.pantry && !isFood(kind)) return 0;
  return Math.max(0, storage.capacity - count(storage.items));
}
export const dist = (a: Cell, b: Cell) => {
  const size = targetSize(b);
  return Math.hypot(
    a.x - Math.max(b.x, Math.min(a.x, b.x + size - 1)),
    a.y - Math.max(b.y, Math.min(a.y, b.y + size - 1)),
  );
};
export function isHuntTarget(
  object: WorldObject | null | undefined,
): object is WorldObject & { category: 'animals' | 'predators' } {
  return (
    !!object &&
    object.kind !== 'queen' &&
    !object.tamedBy &&
    (object.category === 'animals' || object.category === 'predators') &&
    !object.ledBy &&
    (object.health ?? 1) > 0
  );
}
export const matches = (action: WorkAction, object: WorldObject) =>
  object.ledBy
    ? false
    : action === 'gather'
      ? object.category === 'berries' && (object.berries ?? 0) >= 1
      : action === 'chop'
        ? object.category === 'trees'
        : action === 'stone'
          ? object.category === 'rocks'
          : action === 'hunt'
            ? false
            : action === 'catch'
              ? (object.kind === 'queen' && !object.tamedBy) ||
                (object.category === 'animals' && canTame(object.kind))
              : action === 'mine'
                ? object.category === 'minerals'
                : false;
export const TREE_WORK_RADIUS = 6;
export const resourceProduct = (object: WorldObject) =>
  object.category === 'trees' ? 'wood' : object.category === 'rocks' ? 'stone' : object.kind;
export const productionAction = (kind: string): WorkAction | undefined =>
  kind === 'wood'
    ? 'chop'
    : kind === 'stone'
      ? 'stone'
      : kind === 'berries'
        ? 'gather'
        : ['iron', 'coal', 'gold', 'poison'].includes(kind)
          ? 'mine'
          : undefined;
