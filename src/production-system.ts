import { compareDemand } from './economy';
import {
  FACTORY_INPUT_CAPACITY,
  FOUNDRY_ORDER_BATCH,
  factoryEntrance,
  factoryInputs,
  isFactory,
  RECIPES,
} from './production';
import { type Cell, type InventoryItem } from './settlers';

import { Building, FOOTPRINTS, Storage } from './definitions';

export interface ProductionSystemHost {
  produced?(item: string): void;
  allowsItem?(item: string): boolean;
  buildings: Building[];
  storages: Storage[];
  demand: Record<string, number>;
  dropItems(position: Cell, items: InventoryItem[], ownerId: string): void;
}
export class ProductionSystem {
  constructor(private host: ProductionSystemHost) {}
  updateProduction(dt: number) {
    for (const building of this.host.buildings)
      if (building.progress >= 1 && isFactory(building.kind)) {
        const capacity =
          factoryInputs(building.kind).filter((item) => this.host.allowsItem?.(item) ?? true)
            .length * FACTORY_INPUT_CAPACITY;
        let store = this.host.storages.find((s) => s.id === building.id);
        if (!store) {
          store = {
            id: building.id,
            x: building.x,
            y: building.y,
            size: FOOTPRINTS[building.kind],
            capacity,
            items: {},
            factory: building.kind,
          };
          this.host.storages.push(store);
        } else store.capacity = capacity;
        building.production ??= [];
        let current = building.production.find((job) => !job.waiting);
        if (!current) {
          const demand = this.host.demand;
          current = building.production
            .filter((job) => job.waiting && this.canProduce(building.id, job.item))
            .sort((a, b) => compareDemand(a.item, b.item, demand))[0];
          if (!current) continue;
          for (const [kind, n] of Object.entries(RECIPES[current.item].inputs))
            store.items[kind] -= n;
          current.waiting = false;
        }
        const index = building.production.indexOf(current);
        if (index > 0) {
          building.production.splice(index, 1);
          building.production.unshift(current);
        }
        current.remaining = Math.max(0, current.remaining - dt);
        if (current.remaining === 0) {
          const position = factoryEntrance(building);
          this.host.dropItems(position, [{ kind: current.item, quantity: 1 }], building.id);
          this.host.produced?.(current.item);
          building.production.shift();
        }
      }
  }
  canProduce(id: string, item: string, quantity = 1) {
    const recipe = RECIPES[item],
      store = this.host.storages.find((s) => s.id === id);
    return (
      this.canQueueProduction(id, item) &&
      !!store &&
      Object.entries(recipe.inputs).every(([kind, n]) => (store.items[kind] ?? 0) >= n * quantity)
    );
  }
  canQueueProduction(id: string, item: string) {
    const b = this.host.buildings.find((b) => b.id === id),
      recipe = RECIPES[item];
    return !!b && b.progress >= 1 && !!recipe && recipe.building === b.kind;
  }
  queueProduction(id: string, item: string, quantity = 1) {
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > FOUNDRY_ORDER_BATCH ||
      !this.canQueueProduction(id, item)
    )
      return false;
    const b = this.host.buildings.find((b) => b.id === id)!,
      store = this.host.storages.find((s) => s.id === id)!,
      recipe = RECIPES[item];
    const jobs = (b.production ??= []);
    for (let i = 0; i < quantity; i++) {
      const ready = this.canProduce(id, item);
      if (ready) for (const [kind, n] of Object.entries(recipe.inputs)) store.items[kind] -= n;
      jobs.push({ item, remaining: recipe.seconds, waiting: !ready });
    }
    return true;
  }
  cancelProduction(id: string, item: string) {
    const building = this.host.buildings.find((b) => b.id === id);
    const jobs = building?.production;
    if (!building || !jobs) return false;
    let index = jobs.length - 1;
    while (index >= 0 && jobs[index].item !== item) index--;
    if (index < 0) return false;
    const [job] = jobs.splice(index, 1);
    if (!job.waiting) {
      const store = this.host.storages.find((s) => s.id === id);
      for (const [kind, quantity] of Object.entries(RECIPES[item].inputs)) {
        const returned = store
          ? Math.min(quantity, Math.max(0, FACTORY_INPUT_CAPACITY - (store.items[kind] ?? 0)))
          : 0;
        if (store && returned) store.items[kind] = (store.items[kind] ?? 0) + returned;
        if (returned < quantity)
          this.host.dropItems(
            factoryEntrance(building),
            [{ kind, quantity: quantity - returned }],
            id,
          );
      }
    }
    return true;
  }
}
