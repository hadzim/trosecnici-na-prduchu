import { isCarrier, key, landingCells, type Settler } from './settlers';
import { generateWorld } from './world';

export function prepareLanding(seed: number, passengers: Settler[]) {
  const world = generateWorld(seed, true);
  const blocked = new Set(
    world.objects
      .filter((object) => object.category !== 'animals' && object.category !== 'predators')
      .map(key),
  );
  const crew = passengers.filter(
    (person) => person.lives !== 0 && (person.health > 0 || !isCarrier(person)),
  );
  const cells = landingCells(world, blocked, crew.length, true);
  if (!cells) return null;
  const people = crew.map((person, i): Settler => {
    const spawn = { x: cells[i].x, y: cells[i].y };
    return {
      ...person,
      ...spawn,
      spawn,
      path: [],
      tower: undefined,
      towerExit: undefined,
      sheltered: undefined,
      study: undefined,
      waitingForAnimal: undefined,
      workStatus: undefined,
      action: isCarrier(person) ? 'carry' : person.action === 'auto' ? 'auto' : 'move',
    };
  });
  return { world, people };
}

export type VoyageLanding = NonNullable<ReturnType<typeof prepareLanding>> & {
  islandNumber: number;
  elapsed: number;
  lastArrivalYear: number;
  campaignStep?: number;
  cargo: Record<string, number>;
  reserveTargets: Record<string, number>;
};
