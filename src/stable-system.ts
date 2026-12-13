import { corralCapacity, corralConnected, corralRing } from './corral-layout';
import { CorralSimulation } from './corral-simulation';
import { animalTraits, dist } from './settlement-helpers';

import { bodySize } from './body-size';
import { animalJuvenileAge as juvenileAge } from './game-time';
import {
  advanceSettler,
  findPath,
  findPathToAny,
  isCarrier,
  walkable,
  type Cell,
  type InventoryItem,
  type Settler,
} from './settlers';
import type { World, WorldObject } from './world';

import {
  Building,
  CORRAL_COST,
  DONKEY_TRAINING_TIME,
  Job,
  stableBase,
  Storage,
} from './definitions';

export interface StableSystemHost {
  cellFree(x: number, y: number): boolean;
  buildings: Building[];
  corralWood: number;
  storages: Storage[];
  blocked: Set<string>;
  world: World;
  corrals: Map<string, CorralSimulation>;
  people: Settler[];
  released: WorldObject[];
  carrierSerial: number;
  dropItems(position: Cell, items: InventoryItem[], ownerId: string): void;
  jobs: Map<string, Job>;
  nextScan: Map<string, number>;
  resourceTargets: Map<string, string>;
  harvestPiles: Map<string, number>;
  groundTargets: Map<string, number>;
  buildingTargets: Map<string, string>;
}
export class StableSystem {
  private escorts = new Map<string, { animal: WorldObject; stable: Building; follower: Settler }>();
  constructor(private host: StableSystemHost) {}
  snapshotEscorts() {
    return [...this.escorts].map(([personId, { animal, stable, follower }]) => ({
      personId,
      animalId: animal.id,
      stableId: stable.id,
      follower,
    }));
  }

  restoreEscorts(saved: ReturnType<StableSystem['snapshotEscorts']>) {
    for (const { personId, animalId, stableId, follower } of saved) {
      const animal = this.host.world.objects.find((object) => object.id === animalId);
      const stable = this.host.buildings.find((building) => building.id === stableId);
      if (animal && stable) this.escorts.set(personId, { animal, stable, follower });
    }
  }
  corralNextCell(building: Building) {
    return this.nextCorralBlock(building)?.[0] ?? null;
  }
  nextCorralBlock(building: Building) {
    if (building.kind !== 'stable' || !building.corral || building.progress < 1) return null;
    const occupied = new Set(building.corral.map((c) => `${c.x},${c.y}`));
    // A connected extension can reach at most one ring beyond the existing pen.
    const rings =
      1 +
      Math.ceil(
        Math.max(
          ...building.corral.map((c) =>
            Math.max(Math.abs(c.x - building.x - 1), Math.abs(c.y - building.y)),
          ),
        ) / 2,
      );
    for (let ring = 1; ring <= rings; ring++) {
      for (const direction of [1, -1] as const) {
        for (const block of corralRing(building.x, building.y, direction, ring)) {
          if (!corralConnected(block, occupied)) continue;
          if (block.every((c) => this.host.cellFree(c.x, c.y))) return block;
        }
      }
    }
    return null;
  }
  canExpandCorral(building: Building) {
    return this.nextCorralBlock(building) !== null;
  }
  expandCorral(id: string) {
    const building = this.host.buildings.find((b) => b.id === id);
    if (!building || !building.corral) return false;
    const next = this.nextCorralBlock(building);
    if (!next) return false;
    if (this.host.corralWood < CORRAL_COST) return false;
    let remaining = CORRAL_COST;
    for (const store of this.host.storages.filter((s) => !s.factory)) {
      const take = Math.min(store.items.wood ?? 0, remaining);
      if (take > 0) {
        store.items.wood = (store.items.wood ?? 0) - take;
        remaining -= take;
      }
      if (!remaining) break;
    }
    if (remaining > 0) return false;
    for (const cell of next) this.host.blocked.add(`${cell.x},${cell.y}`);
    building.corral.push(...next);
    building.materials.wood = (building.materials.wood ?? 0) + CORRAL_COST;
    return true;
  }
  captureStable(person: Settler) {
    return this.availableStables(person)[0];
  }
  private availableStables(person: Settler) {
    return this.host.buildings
      .filter(
        (b) =>
          b.kind === 'stable' &&
          b.progress >= 1 &&
          b.corral &&
          (b.incomingAnimals ?? 0) +
            (b.animals?.length ?? 0) +
            (b.animals ?? []).filter((a) => a.pregnancy != null).length <
            corralCapacity(b),
      )
      .sort((a, b) => dist(person, a) - dist(person, b));
  }
  capture(person: Settler, object: WorldObject) {
    if (object.ledBy || this.escorts.has(person.id)) return false;
    const size = Math.max(bodySize(person), bodySize(object));
    const start = { x: Math.round(person.x), y: Math.round(person.y) };
    const animalStart = { x: Math.round(object.x), y: Math.round(object.y) };
    const approach = findPath(this.host.world, this.host.blocked, animalStart, start, size);
    if (!approach) return false;
    for (const stable of this.availableStables(person)) {
      const gates = new Map<string, { outside: Cell; entry: Cell }>();
      for (const entry of stable.corral ?? []) {
        for (const [dx, dy] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]) {
          const outside = { x: entry.x + dx, y: entry.y + dy };
          gates.set(`${outside.x},${outside.y}`, { outside, entry });
        }
      }
      const entrances = [...gates.values()].map(({ outside }) => outside);
      const route = findPathToAny(this.host.world, this.host.blocked, start, entrances, size);
      if (!route) continue;
      const destination = route.at(-1) ?? start;
      const { entry } = gates.get(`${destination.x},${destination.y}`)!;
      person.path = route;
      object.ledBy = person.id;
      stable.incomingAnimals = (stable.incomingAnimals ?? 0) + 1;
      const follower: Settler = {
        ...person,
        x: object.x,
        y: object.y,
        health: object.health ?? 100,
        size: bodySize(object),
        equipment: [],
        inventory: [],
        path: [animalStart, ...approach, ...route, { ...entry }],
      };
      this.escorts.set(person.id, { animal: object, stable, follower });
      person.workStatus = 'Vede zvíře do stáje';
      return true;
    }
    return false;
  }
  isEscorting(person: Settler) {
    return this.escorts.has(person.id);
  }
  cancelEscort(person: Settler) {
    person.waitingForAnimal = false;
    const escort = this.escorts.get(person.id);
    if (!escort) return;
    delete escort.animal.ledBy;
    escort.stable.incomingAnimals = Math.max(0, (escort.stable.incomingAnimals ?? 0) - 1);
    this.escorts.delete(person.id);
  }
  updateEscorts(dt: number) {
    for (const [id, escort] of this.escorts) {
      const person = this.host.people.find((p) => p.id === id),
        { animal, stable, follower } = escort;
      if (
        !person ||
        person.health <= 0 ||
        person.action !== 'catch' ||
        !this.host.buildings.includes(stable) ||
        !this.host.world.objects.includes(animal) ||
        (animal.health ?? 1) <= 0 ||
        !person.inventory.some((i) => i.kind === 'rope' && i.quantity > 0)
      ) {
        if (person) person.path = [];
        this.cancelEscort(person ?? ({ id } as Settler));
        continue;
      }
      if (
        [...person.path, ...follower.path].some(
          (c) =>
            !stable.corral?.some((t) => t.x === c.x && t.y === c.y) &&
            !walkable(
              this.host.world,
              this.host.blocked,
              c,
              Math.max(bodySize(person), bodySize(animal)),
            ),
        )
      ) {
        this.cancelEscort(person);
        person.path = [];
        person.workStatus = 'Cesta do stáje je zablokovaná';
        continue;
      }
      if (!person.path.length || Math.hypot(person.x - animal.x, person.y - animal.y) > 0.9) {
        advanceSettler(follower, dt, this.host.world);
        animal.x = follower.x;
        animal.y = follower.y;
      }
      person.workStatus = 'Vede zvíře do stáje';
      person.waitingForAnimal = Math.hypot(person.x - animal.x, person.y - animal.y) > 2;
      if (!person.path.length && !follower.path.length) {
        this.cancelEscort(person);
        this.arrive(stable, animal);
        person.workStatus = 'Zvíře je v ohradě';
      }
    }
  }
  private arrive(stable: Building, object: WorldObject) {
    stable.animals ??= [];
    stable.animals.push({
      id: object.id,
      kind: object.kind,
      sex: object.sex ?? 'female',
      age: object.age ?? juvenileAge(object.kind),
      health: object.health ?? animalTraits(object.kind).maxHealth,
      variant: object.variant ?? 0,
      x: object.x,
      y: object.y,
      hunger: 10,
      thirst: 10,
      fear: 0,
      fatigue: 0,
      pregnancy: null,
      breedingCooldown: 0,
    });
    this.host.world.objects = this.host.world.objects.filter((o) => o.id !== object.id);
  }
  corralSimulation(building: Building) {
    let corral = this.host.corrals.get(building.id);
    if (!corral) {
      corral = new CorralSimulation(
        building,
        this.host.world.seed + building.x * 71 + building.y * 19,
      );
      this.host.corrals.set(building.id, corral);
    }
    return corral;
  }
  releaseAnimal(id: string, animalId: string) {
    const building = this.host.buildings.find(
      (b) => b.id === id && b.kind === 'stable' && b.progress >= 1,
    );
    const animal = building?.animals?.find((a) => a.id === animalId && a.health > 0);
    if (!building || !animal) return false;
    const origin = { x: animal.x ?? building.x + 3, y: animal.y ?? building.y };
    const spots = new Map<string, Cell>();
    for (const cell of [...stableBase(building.x, building.y), ...(building.corral ?? [])]) {
      for (const [dx, dy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        const next = { x: cell.x + dx, y: cell.y + dy };
        spots.set(`${next.x},${next.y}`, next);
      }
    }
    const spot = [...spots.values()]
      .sort((a, b) => dist(a, origin) - dist(b, origin))
      .find(
        (c) =>
          walkable(this.host.world, this.host.blocked, c, bodySize(animal)) &&
          !this.host.people.some((p) => dist(p, c) < 0.8) &&
          !this.host.world.objects.some((o) => dist(o, c) < 0.8) &&
          !this.host.released.some((o) => dist(o, c) < 0.8),
      );
    if (!spot) return false;
    this.host.released.push({
      ...animal,
      ...spot,
      category: 'animals',
      variant: animal.variant ?? 0,
    });
    building.animals = building.animals!.filter((a) => a.id !== animalId);
    if (building.donkeyTraining?.animalId === animalId) building.donkeyTraining = undefined;
    this.host.corrals.get(id)?.sync();
    return true;
  }
  updateLivestock(dt: number) {
    for (const building of this.host.buildings)
      if (building.kind === 'stable' && building.progress >= 1)
        this.corralSimulation(building).update(dt);
  }
  trainingCandidate(building: Building) {
    return building.animals?.find(
      (animal) =>
        animal.kind === 'donkey' &&
        animal.health > 0 &&
        animal.age >= juvenileAge('donkey') &&
        animal.pregnancy == null,
    );
  }
  canTrainDonkey(id: string) {
    const building = this.host.buildings.find((b) => b.id === id);
    return (
      !!building &&
      building.kind === 'stable' &&
      building.progress >= 1 &&
      !building.donkeyTraining &&
      !!this.trainingCandidate(building)
    );
  }
  trainDonkey(id: string) {
    if (!this.canTrainDonkey(id)) return false;
    const building = this.host.buildings.find((b) => b.id === id)!;
    building.donkeyTraining = {
      animalId: this.trainingCandidate(building)!.id,
      remaining: DONKEY_TRAINING_TIME,
    };
    return true;
  }
  updateDonkeyTraining(dt: number) {
    for (const building of this.host.buildings) {
      const job = building.donkeyTraining;
      if (!job) continue;
      const animal = building.animals?.find(
        (a) => a.id === job.animalId && a.kind === 'donkey' && a.health > 0,
      );
      if (!animal) {
        building.donkeyTraining = undefined;
        continue;
      }
      job.remaining = Math.max(0, job.remaining - Math.max(0, dt));
      if (job.remaining > 0) continue;
      const entrance = { x: building.x + 1, y: building.y + 2 },
        spots: Cell[] = [];
      for (let dx = -4; dx <= 4; dx++)
        for (let dy = -4; dy <= 4; dy++) spots.push({ x: entrance.x + dx, y: entrance.y + dy });
      spots.sort(
        (a, b) =>
          Math.hypot(a.x - entrance.x, a.y - entrance.y) -
          Math.hypot(b.x - entrance.x, b.y - entrance.y),
      );
      const spot = spots.find(
        (cell) =>
          walkable(this.host.world, this.host.blocked, cell, 1.4) &&
          !this.host.people.some((p) => Math.hypot(p.x - cell.x, p.y - cell.y) < 0.8) &&
          !this.host.world.objects.some((o) => Math.hypot(o.x - cell.x, o.y - cell.y) < 0.8),
      );
      if (!spot) continue;
      const serial = ++this.host.carrierSerial;
      this.host.people.push({
        kind: 'donkey-carrier',
        id: `donkey-carrier-${serial}`,
        name: serial === 1 ? 'Oslík nosič' : `Oslík nosič ${serial}`,
        description:
          'Vytrvalý pomocník s brašnami. Sám nosí předměty, nepotřebuje jíst ani pít. Pozor na šelmy!',
        appearance: 'donkey',
        color: 0x96948a,
        size: 1.4,
        ...spot,
        spawn: { ...spot },
        health: Math.min(75, animal.health),
        inventory: [],
        equipment: [],
        path: [],
        action: 'carry',
      });
      building.animals = building.animals!.filter((a) => a.id !== animal.id);
      building.donkeyTraining = undefined;
    }
  }
  removeCarrier(id: string) {
    const index = this.host.people.findIndex((p) => p.id === id && isCarrier(p));
    if (index < 0) return false;
    const person = this.host.people[index];
    this.host.dropItems(person, person.inventory, person.id);
    person.inventory = [];
    this.host.jobs.delete(id);
    this.host.nextScan.delete(id);
    this.host.resourceTargets.delete(id);
    this.host.harvestPiles.delete(id);
    this.host.groundTargets.delete(id);
    this.host.buildingTargets.delete(id);
    this.host.people.splice(index, 1);
    return true;
  }
}
