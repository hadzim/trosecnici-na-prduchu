import { dist } from './settlement-helpers';

import { isEquipment } from './equipment';
import {
  actorMaxHealth,
  isCarrier,
  type Cell,
  type DeathSite,
  type InventoryItem,
  type Settler,
  type WorkAction,
} from './settlers';

import { Job, Storage } from './definitions';

export interface EquipmentSystemHost {
  clean(person: Settler): void;
  has(person: Settler, kind: string): boolean;
  storages: Storage[];
  drops: DeathSite[];
  stores(person: Settler): Storage[];
  setAction(person: Settler, action: WorkAction): void;
  assign(
    person: Settler,
    kind:
      | 'build'
      | 'resource'
      | 'supply'
      | 'deposit'
      | 'shelter'
      | 'loot'
      | 'withdraw'
      | 'tool'
      | 'equip',
    target: string,
    position: Cell,
  ): boolean;
  jobs: Map<string, Job>;
  add(person: Settler, kind: string, quantity: number): number;
  dropItems(position: Cell, items: InventoryItem[], ownerId: string): void;
  free(person: Settler): number;
}
export class EquipmentSystem {
  constructor(private host: EquipmentSystemHost) {}
  equip(person: Settler, kind: string) {
    if (isCarrier(person) || kind !== 'armor' || (person.equipment ?? []).length) return false;
    const item = person.inventory.find((i) => i.kind === kind && i.quantity > 0);
    if (!item) return false;
    item.quantity--;
    this.host.clean(person);
    this.putOnArmor(person);
    return true;
  }
  putOnArmor(person: Settler) {
    const oldMax = actorMaxHealth(person);
    person.equipment = [{ kind: 'armor', quantity: 1 }];
    person.health = Math.max(
      0,
      Math.min(actorMaxHealth(person), (person.health * actorMaxHealth(person)) / oldMax),
    );
  }
  canWearArmor(person: Settler) {
    return (
      !isCarrier(person) &&
      person.health > 0 &&
      !person.equipment?.length &&
      (this.host.has(person, 'armor') ||
        this.host.storages.some((s) => !s.factory && (s.items.armor ?? 0) > 0) ||
        this.host.drops.some((d) => d.items.some((i) => i.kind === 'armor' && i.quantity > 0)))
    );
  }
  requestArmor(person: Settler) {
    if (!this.canWearArmor(person)) return false;
    if (this.host.has(person, 'armor')) return this.equip(person, 'armor');
    const sources = [
      ...this.host
        .stores(person)
        .filter((s) => (s.items.armor ?? 0) > 0)
        .map((store) => ({ position: store, target: store.id, source: 'storage' as const })),
      ...this.host.drops.flatMap((drop, index) =>
        drop.items.some((i) => i.kind === 'armor' && i.quantity > 0)
          ? [{ position: drop, target: String(index), source: 'ground' as const }]
          : [],
      ),
    ].sort((a, b) => dist(person, a.position) - dist(person, b.position));
    this.host.setAction(person, 'move');
    for (const source of sources)
      if (this.host.assign(person, 'equip', source.target, source.position)) {
        this.host.jobs.get(person.id)!.source = source.source;
        person.workStatus = 'Jde si obléct brnění';
        return true;
      }
    return false;
  }
  unequip(person: Settler, kind: string) {
    if (isCarrier(person)) return false;
    const items = person.equipment ?? [],
      index = items.findIndex((i) => i.kind === kind);
    if (index < 0) return false;
    const oldMax = actorMaxHealth(person);
    if (this.host.add(person, kind, 1) === 0)
      this.host.dropItems(person, [{ kind, quantity: 1 }], person.id);
    items.splice(index, 1);
    person.health = Math.max(
      0,
      Math.min(actorMaxHealth(person), (person.health * actorMaxHealth(person)) / oldMax),
    );
    return true;
  }
  takeEquipment(person: Settler, kind: string) {
    if (isCarrier(person) || !isEquipment(kind) || this.host.free(person) < 1) return false;
    for (const store of this.host.stores(person))
      if ((store.items[kind] ?? 0) > 0) {
        this.host.setAction(person, 'move');
        if (this.host.assign(person, 'withdraw', store.id, store)) {
          this.host.jobs.get(person.id)!.item = kind;
          return true;
        }
      }
    return false;
  }
  dropHeld(person: Settler, kind: string) {
    const item = person.inventory.find((i) => i.kind === kind && i.quantity > 0);
    if (!item) return;
    item.quantity--;
    this.host.dropItems(person, [{ kind, quantity: 1 }], person.id);
    this.host.clean(person);
  }
}
