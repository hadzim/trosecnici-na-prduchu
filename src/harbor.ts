import { key, type Cell } from './settlers';
import type { World } from './world';

export const HARBOR_SIZE = 2;
export const SHIP_COST: Readonly<Record<string, number>> = { wood: 20, rope: 6, steel: 4 };
export const VOYAGE_SUPPLIES: Readonly<Record<string, number>> = {
  goldBrick: 50,
  berries: 20,
  wood: 10,
  axe: 5,
  bow: 5,
  pickaxe: 5,
  hammer: 5,
  rope: 5,
  stone: 10,
};

function perimeter({ x, y }: Cell) {
  return Array.from({ length: HARBOR_SIZE }, (_, offset) => [
    { x: x + offset, y: y - 1 },
    { x: x + offset, y: y + HARBOR_SIZE },
    { x: x - 1, y: y + offset },
    { x: x + HARBOR_SIZE, y: y + offset },
  ]).flat();
}

export function harborShore(world: World, harbor: Cell) {
  return perimeter(harbor).filter(({ x, y }) => {
    const terrain = world.tileAt(x, y)?.terrain;
    return terrain === 'grass' || terrain === 'sand';
  });
}

export function harborAccess(world: World, blocked: Set<string>, harbor: Cell) {
  return harborShore(world, harbor).filter((cell) => !blocked.has(key(cell)));
}

export function facesOpenSea(world: World, harbor: Cell, footprint: Cell[]) {
  return [...footprint, ...perimeter(harbor)].some(
    ({ x, y }) => world.tileAt(x, y)?.terrain === 'sea',
  );
}
