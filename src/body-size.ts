import type { World, WorldObject } from './world';
const treeIndexes = new WeakMap<
  World,
  { objects: WorldObject[]; length: number; trees: Map<string, WorldObject> }
>();
export function fitsUnderTree(world: World, cell: { x: number; y: number }, size: number) {
  let index = treeIndexes.get(world);
  if (!index || index.objects !== world.objects || index.length !== world.objects.length) {
    index = {
      objects: world.objects,
      length: world.objects.length,
      trees: new Map(
        world.objects.filter((o) => o.category === 'trees').map((o) => [`${o.x},${o.y}`, o]),
      ),
    };
    treeIndexes.set(world, index);
  }
  const tree = index.trees.get(`${cell.x},${cell.y}`);
  return !!tree && trunkHeight(tree) >= size;
}
/** Metres; gameplay clearance stays constant throughout an animal's lifetime. */
export const BODY_SIZES: Record<string, number> = {
  camel: 1.9,
  fennec: 0.4,
  vulture: 0.7,
  snake: 0.25,
  bandit: 1.55,
  wizard: 1.85,
  polarBear: 1.9,
  cobra: 0.6,
  queen: 0.9,
  horse: 1.8,
  donkey: 1.4,
  hare: 0.3,
  sheep: 0.8,
  boar: 0.9,
  deer: 1.6,
  wolf: 0.95,
  bear: 1.8,
  tiger: 1.1,
  jaguar: 1,
};
export function bodySize(actor: { size?: number; kind?: string }) {
  return actor.size ?? BODY_SIZES[actor.kind ?? ''] ?? 1.5;
}
export function trunkHeight(tree: { trunkHeight?: number; kind?: string; variant?: number }) {
  return (
    tree.trunkHeight ??
    (tree.kind === 'pine' ? [0.5, 1.2, 1.9] : [0.7, 1.4, 2.1])[tree.variant ?? 0]
  );
}
