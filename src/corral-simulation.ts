import { corralCapacity, wateringCells } from './corral-layout';
import type { Building, Livestock } from './settlement';
import { WildlifeSimulation, type AnimalState, type WildlifeAgent } from './wildlife';
import type { Tile, World, WorldObject } from './world';

const NEEDS = ['hunger', 'thirst', 'fear', 'fatigue', 'pregnancy', 'breedingCooldown'] as const;
/** A bounded habitat runs the same animal rules as the island, without immigration. */
export class CorralSimulation {
  readonly world: World;
  readonly simulation: WildlifeSimulation;
  private tiles = new Map<string, Tile>();
  private layout = '';
  constructor(
    private building: Building,
    seed: number,
  ) {
    this.world = { seed, tiles: [], objects: [], tileAt: (x, y) => this.tiles.get(`${x},${y}`) };
    this.refresh();
    this.simulation = new WildlifeSimulation(this.world, [], new Set(), undefined, {
      immigration: false,
      capacity: () =>
        Math.max(0, corralCapacity(this.building) - (this.building.incomingAnimals ?? 0)),
      idPrefix: `${building.id}-young`,
      canBreed: (object) => this.building.donkeyTraining?.animalId !== object.id,
    });
  }
  private refresh() {
    const signature = (this.building.corral ?? []).map((c) => `${c.x},${c.y}`).join(';');
    if (signature === this.layout) return;
    this.layout = signature;
    const water = new Set(wateringCells(this.building).map((c) => `${c.x},${c.y}`));
    this.world.tiles = (this.building.corral ?? []).map((c) => ({
      ...c,
      variant: 0,
      terrain: water.has(`${c.x},${c.y}`) ? 'shallows' : 'grass',
    }));
    this.tiles = new Map(this.world.tiles.map((t) => [`${t.x},${t.y}`, t]));
    this.simulation?.refreshHabitat();
  }
  sync() {
    this.refresh();
    const animals = this.building.animals ?? [],
      live = new Set(animals.map((a) => a.id));
    this.simulation.agents = this.simulation.agents.filter((a) => live.has(a.object.id));
    this.world.objects = this.simulation.agents.map((a) => a.object);
    for (const animal of animals) {
      if (this.simulation.agents.some((a) => a.object.id === animal.id)) continue;
      const spots = this.world.tiles.filter((t) => t.terrain === 'grass');
      const spot =
        spots.find(
          (t) => !this.world.objects.some((a) => Math.hypot(a.x - t.x, a.y - t.y) < 0.8),
        ) ??
        spots[0] ??
        this.world.tiles[0];
      if (!spot) continue;
      const inside =
        animal.x !== undefined &&
        animal.y !== undefined &&
        this.world.tileAt(Math.round(animal.x), Math.round(animal.y));
      Object.assign(animal, {
        category: 'animals',
        x: inside ? animal.x : spot.x,
        y: inside ? animal.y : spot.y,
        variant: animal.variant ?? 0,
      });
      const object = animal as WorldObject;
      this.world.objects.push(object);
      const agent = this.simulation.adopt(object);
      for (const field of NEEDS)
        if (animal[field] !== undefined) (agent as any)[field] = animal[field];
      agent.pregnancy = animal.pregnancy ?? null;
      agent.breedingCooldown = animal.breedingCooldown ?? 0;
    }
    return this.simulation.agents;
  }
  update(dt: number) {
    this.sync();
    this.simulation.update(dt);
    this.building.animals = this.simulation.agents.map((agent) => {
      const animal = agent.object as Livestock;
      for (const field of NEEDS) (animal as any)[field] = agent[field];
      animal.state = agent.state;
      animal.hearts = agent.hearts;
      return animal;
    });
  }
}
export type CorralAnimalState = AnimalState;
export type CorralAgent = WildlifeAgent;
