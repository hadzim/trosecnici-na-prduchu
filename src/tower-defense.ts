import { bodySize } from './body-size';
import type { Building } from './settlement';
import { key, walkable, type Cell, type Settler } from './settlers';
import { tileBoundary } from './tile-boundary';
import type { World, WorldObject } from './world';
export interface TowerZone extends Cell {
  radius: number;
  id: string;
}
export const TOWER_RADIUS = 12;
export const TOWER_CAPACITY = 1;
export function towerCoverage(world: World, center: Cell) {
  return world.tiles.filter(
    (tile) => Math.hypot(tile.x - center.x, tile.y - center.y) <= TOWER_RADIUS,
  );
}
export const hasBow = (person: Settler) =>
  person.inventory.some((i) => i.kind === 'bow' && i.quantity > 0);
export function towerZones(buildings: Building[], people: Settler[]): TowerZone[] {
  return buildings
    .filter((b) => b.kind === 'tower' && b.progress >= 1)
    .flatMap((b) => {
      const guards = people.filter((p) => p.health > 0 && p.tower === b.id && hasBow(p)).length;
      return guards ? [{ id: b.id, x: b.x, y: b.y, radius: TOWER_RADIUS }] : [];
    });
}
export const inTowerZone = (cell: Cell, zones: TowerZone[]) =>
  zones.some((z) => Math.hypot(cell.x - z.x, cell.y - z.y) <= z.radius);
export const towerPerimeter = (world: World, zones: TowerZone[]) =>
  tileBoundary(world.tiles.filter((tile) => inTowerZone(tile, zones)));
export function blockTowerZones(blocked: Set<string>, world: World, zones: TowerZone[]) {
  for (const zone of zones)
    for (
      let y = Math.floor(zone.y - zone.radius - 1);
      y <= Math.ceil(zone.y + zone.radius + 1);
      y++
    )
      for (
        let x = Math.floor(zone.x - zone.radius - 1);
        x <= Math.ceil(zone.x + zone.radius + 1);
        x++
      ) {
        if (Math.hypot(x - zone.x, y - zone.y) <= zone.radius + 0.75) blocked.add(`${x},${y}`);
      }
}
export function leaveTower(person: Settler) {
  if (person.towerExit) {
    person.x = person.towerExit.x;
    person.y = person.towerExit.y;
  }
  person.tower = undefined;
  person.towerExit = undefined;
}
interface FleeingAnimal {
  object: WorldObject;
  path: Cell[];
  state: string;
  targetId: string | null;
  think: number;
  sleeping: number;
  eating: number;
  hearts: number;
}
/** Newly protected ground is evacuated along walkable tiles, never by teleporting. */
export function fleeTower(
  agent: FleeingAnimal,
  world: World,
  blocked: Set<string>,
  zones: TowerZone[],
  dt: number,
) {
  if (
    agent.object.category !== 'predators' ||
    agent.object.health! <= 0 ||
    !inTowerZone(agent.object, zones)
  )
    return false;
  agent.state = 'fleeing';
  agent.targetId = null;
  agent.think = 0;
  agent.sleeping = 0;
  agent.eating = 0;
  agent.hearts = 0;
  if (
    !agent.path.length ||
    inTowerZone(agent.path.at(-1)!, zones) ||
    !walkable(world, blocked, agent.path[0], bodySize(agent.object))
  ) {
    const start = { x: Math.round(agent.object.x), y: Math.round(agent.object.y) },
      queue = [start],
      parents = new Map<string, Cell | null>([[key(start), null]]);
    agent.path = [];
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      if (!inTowerZone(current, zones)) {
        let step = current;
        while (parents.get(key(step))) {
          agent.path.unshift(step);
          step = parents.get(key(step))!;
        }
        break;
      }
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const next = { x: current.x + dx, y: current.y + dy };
        if (!parents.has(key(next)) && walkable(world, blocked, next, bodySize(agent.object))) {
          parents.set(key(next), current);
          queue.push(next);
        }
      }
    }
  }
  let distance = Math.max(0, dt) * 2.5;
  while (agent.path.length && distance > 0) {
    const next = agent.path[0],
      dx = next.x - agent.object.x,
      dy = next.y - agent.object.y,
      length = Math.hypot(dx, dy);
    if (length <= distance) {
      agent.object.x = next.x;
      agent.object.y = next.y;
      agent.path.shift();
      distance -= length;
    } else {
      agent.object.x += (dx / length) * distance;
      agent.object.y += (dy / length) * distance;
      break;
    }
  }
  return true;
}
