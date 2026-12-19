import { constructionWork, type Building, type Storage } from './definitions';
import type { DeathSite, Settler } from './settlers';

export interface ItemTotals {
  hands: number;
  equipped: number;
  storage: number;
  ground: number;
  total: number;
}
export function storageStock(storages: Pick<Storage, 'items'>[]) {
  const stock: Record<string, number> = {};
  for (const storage of storages)
    for (const [kind, quantity] of Object.entries(storage.items))
      stock[kind] = (stock[kind] ?? 0) + quantity;
  return stock;
}
/** Count physical items once, including deliveries still lying at unfinished sites. */
export function inventoryTotals(
  people: Pick<Settler, 'inventory' | 'equipment'>[],
  storages: Pick<Storage, 'items'>[],
  piles: Pick<DeathSite, 'items'>[],
  buildings: Pick<Building, 'progress' | 'materials' | 'upgrade' | 'ship' | 'shipCargo'>[],
) {
  const totals: Record<string, ItemTotals> = {};
  const add = (kind: string, quantity: number, location: Exclude<keyof ItemTotals, 'total'>) => {
    if (!Number.isFinite(quantity) || quantity <= 0) return;
    const item = (totals[kind] ??= { hands: 0, equipped: 0, storage: 0, ground: 0, total: 0 });
    item[location] += quantity;
    item.total += quantity;
  };
  for (const person of people) {
    for (const item of person.inventory) add(item.kind, item.quantity, 'hands');
    for (const item of person.equipment ?? []) add(item.kind, item.quantity, 'equipped');
  }
  for (const store of storages)
    for (const [kind, quantity] of Object.entries(store.items)) add(kind, quantity, 'storage');
  for (const pile of piles) for (const item of pile.items) add(item.kind, item.quantity, 'ground');
  for (const building of buildings) {
    const work = constructionWork(building);
    if (work)
      for (const [kind, quantity] of Object.entries(work.materials)) add(kind, quantity, 'ground');
    for (const [kind, quantity] of Object.entries(building.shipCargo ?? {}))
      add(kind, quantity, 'storage');
  }
  return totals;
}
