import {
  count,
  dist,
  isTool,
  productionAction,
  resourceProduct,
  storageRoom,
  toolFor,
} from './settlement-helpers';

import { compareDemand, compareEconomicDemand } from './economy';
import { factoryInputs, factoryInputTarget, isFactory, RECIPES } from './production';
import {
  CARRY_CAPACITY,
  inventoryCount,
  type Cell,
  type DeathSite,
  type InventoryItem,
  type Settler,
} from './settlers';
import type { World } from './world';

import {
  Building,
  constructionWork,
  deliveryCost,
  deliveryMaterials,
  Job,
  Storage,
} from './definitions';
import { isFood } from './item-types';

export interface LogisticsSystemHost {
  canApproach(person: Settler, target: Cell): boolean;
  sortedRequests(
    person: Settler,
    kind?: string | undefined,
    construction?: boolean | undefined,
  ): { building: Building; kind: string; quantity: number }[];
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
  corralWoodDemand: number;
  reserveDemand: Record<string, number>;
  jobs: Map<string, Job>;
  people: Settler[];
  drops: DeathSite[];
  storages: Storage[];
  corralWood: number;
  corralWoodRequired(): number;
  world: World;
  demand: Record<string, number>;
  buildingTargets: Map<string, string>;
  buildings: Building[];
  constructionDemand: Record<string, number>;
  factoryDemand: Record<string, number>;
  harvestPiles: Map<string, number>;
}
export class LogisticsSystem {
  constructor(private host: LogisticsSystemHost) {}
  deliverDemandCargo(person: Settler) {
    for (const construction of [true, false]) {
      for (const { building, kind } of this.host.sortedRequests(person, undefined, construction)) {
        if (!this.has(person, kind)) continue;
        const factory = building.progress >= 1 && isFactory(building.kind);
        if (this.host.assign(person, factory ? 'deposit' : 'supply', building.id, building)) {
          person.workStatus = factory
            ? 'Nese suroviny do výrobny'
            : building.shipCargo
              ? 'Nese zásoby na loď'
              : 'Nese materiál na stavbu';
          return true;
        }
      }
      if (
        construction &&
        this.host.corralWoodDemand &&
        this.deliverStockCargo(person, { wood: this.host.corralWoodDemand })
      )
        return true;
    }
    return (
      this.depositFood(person) ||
      this.deliverStockCargo(person, { goldBrick: 1, ...this.host.reserveDemand })
    );
  }
  private depositFood(person: Settler) {
    for (const pantry of this.stores(person, true))
      if (person.inventory.some((item) => item.quantity > 0 && storageRoom(pantry, item.kind) > 0))
        if (this.host.assign(person, 'deposit', pantry.id, pantry)) {
          person.workStatus = 'Nese jídlo do spižírny';
          return true;
        }
    return false;
  }
  fetchFood(person: Settler) {
    if (
      !this.free(person) ||
      person.inventory.some((item) => item.quantity > 0 && !isTool(item.kind))
    )
      return false;
    if (
      !this.host.drops.some((drop) =>
        drop.items.some((item) => item.quantity > 0 && isFood(item.kind)),
      )
    )
      return false;
    if (
      !this.stores(person, true).some(
        (pantry) => storageRoom(pantry, 'meat') > 0 && this.host.canApproach(person, pantry),
      )
    )
      return false;
    return this.fetchGround(person, 'meat') || this.fetchGround(person, 'berries');
  }
  deliverStockCargo(person: Settler, requests: Record<string, number>) {
    for (const kind of Object.keys(requests).sort((a, b) => compareDemand(a, b, requests)))
      if (this.has(person, kind)) {
        for (const store of this.stores(person))
          if (
            count(store.items) < store.capacity &&
            this.host.assign(person, 'deposit', store.id, store)
          ) {
            const keep = toolFor(productionAction(kind)!);
            if (person.action === 'auto' && keep && this.has(person, keep))
              this.host.jobs.get(person.id)!.tool = keep;
            person.workStatus = 'Doplňuje zásobu ve skladu';
            return true;
          }
      }
    return false;
  }
  canSupplyDemand(person: Settler, kind: string, construction: boolean) {
    return (
      (construction &&
        kind === 'wood' &&
        this.host.corralWoodDemand > 0 &&
        this.canStoreReserve(kind, person)) ||
      this.host
        .sortedRequests(person, kind, construction)
        .some(({ building }) => this.host.canApproach(person, building))
    );
  }
  fetchDemand(person: Settler, kind?: string, tier?: boolean) {
    if (person.inventory.some((i) => i.quantity > 0 && !isTool(i.kind))) return false;
    for (const construction of [true, false]) {
      if (tier !== undefined && tier !== construction) continue;
      for (const { building, kind: product, quantity } of this.host.sortedRequests(
        person,
        kind,
        construction,
      )) {
        const incoming = this.host.people
          .filter((p) => p.id !== person.id && p.health > 0)
          .reduce((sum, p) => {
            const job = this.host.jobs.get(p.id);
            if (job?.target === building.id && (job.kind === 'supply' || job.kind === 'deposit'))
              return (
                sum +
                p.inventory.filter((i) => i.kind === product).reduce((n, i) => n + i.quantity, 0)
              );
            if (
              job?.goal === building.id &&
              job.item === product &&
              (job.kind === 'withdraw' || job.kind === 'loot')
            )
              return sum + Math.min(quantity, this.free(p));
            return sum;
          }, 0);
        if (incoming >= quantity) continue;
        const ground = this.host.drops.some((d) =>
          d.items.some((i) => i.kind === product && i.quantity > 0),
        );
        const stores = (
          isFood(product)
            ? [...this.stores(person, true), ...this.stores(person)]
            : this.stores(person)
        ).filter((store) => this.withdrawableStock(store, product, building) > 0);
        if ((!ground && !stores.length) || !this.host.canApproach(person, building)) continue;
        if (!this.free(person)) {
          if (this.returnTools(person)) return true;
          continue;
        }
        if (ground && this.fetchGround(person, product, building)) return true;
        for (const store of stores)
          if (this.host.assign(person, 'withdraw', store.id, store)) {
            const job = this.host.jobs.get(person.id)!;
            job.item = product;
            job.goal = building.id;
            return true;
          }
      }
      if (
        construction &&
        (!kind || kind === 'wood') &&
        this.host.corralWoodDemand &&
        this.host.drops.some((d) => d.items.some((i) => i.kind === 'wood' && i.quantity > 0)) &&
        this.canStoreReserve('wood', person)
      ) {
        if (!this.free(person)) return this.returnTools(person);
        if (this.fetchGround(person, 'wood')) return true;
      }
    }
    if (!kind) {
      if (this.fetchFood(person) || this.fetchProductionOutput(person)) return true;
      for (const product of Object.keys(this.host.reserveDemand).sort((a, b) =>
        compareDemand(a, b, {}, this.host.reserveDemand),
      ))
        if (this.fetchReserve(person, product)) return true;
    }
    return false;
  }
  withdrawableStock(store: Storage, kind: string, goal?: Building) {
    const stored = store.items[kind] ?? 0;
    if (stored <= 0 || kind !== 'wood' || !goal || goal.progress < 1 || !isFactory(goal.kind))
      return stored;
    return Math.min(stored, Math.max(0, this.host.corralWood - this.host.corralWoodRequired()));
  }
  fetchProductionOutput(person: Settler) {
    if (
      !this.free(person) ||
      person.inventory.some((i) => i.quantity > 0 && !isTool(i.kind)) ||
      !this.host.storages.some((s) => !s.factory && count(s.items) < s.capacity)
    )
      return false;
    const sources = new Map(
      this.host.buildings
        .filter(
          (building) =>
            building.progress >= 1 &&
            (building.kind === 'market' || building.kind === 'mine' || isFactory(building.kind)),
        )
        .map((building) => [building.id, building.kind]),
    );
    if (!sources.size) return false;
    const claimed = new Set(
      [...this.host.jobs.values()].filter((job) => job.kind === 'loot').map((job) => job.target),
    );
    const destinations = new Map<string, boolean>();
    const canStoreOutput = (kind: string) => {
      if (!destinations.has(kind)) destinations.set(kind, this.canStoreReserve(kind, person));
      return destinations.get(kind);
    };
    return this.fetchGround(person, undefined, undefined, (drop, index) => {
      const source = sources.get(drop.ownerId);
      return (
        !!source &&
        !claimed.has(String(index)) &&
        drop.items.some(
          (i) =>
            i.quantity > 0 &&
            (source === 'market' || RECIPES[i.kind]?.building === source) &&
            canStoreOutput(i.kind),
        )
      );
    });
  }
  fetchReserve(person: Settler, kind: string) {
    if (
      person.inventory.some((i) => i.quantity > 0 && !isTool(i.kind)) ||
      !this.host.reserveDemand[kind]
    )
      return false;
    if (!this.host.drops.some((d) => d.items.some((i) => i.kind === kind && i.quantity > 0)))
      return false;
    if (!this.canStoreReserve(kind, person)) return false;
    if (!this.free(person)) return this.returnTools(person);
    if (!this.fetchGround(person, kind)) return false;
    this.host.jobs.get(person.id)!.reserve = true;
    return true;
  }
  availableSupply(kind: string) {
    let total = this.host.storages
      .filter((s) => !s.factory)
      .reduce((n, s) => n + (s.items[kind] ?? 0), 0);
    // Expansion demand is already reduced by the wood reserved in ordinary stores.
    if (kind === 'wood') total -= Math.min(this.host.corralWood, this.host.corralWoodRequired());
    total += this.host.drops.reduce(
      (n, d) => n + d.items.filter((i) => i.kind === kind).reduce((n, i) => n + i.quantity, 0),
      0,
    );
    total += this.host.people
      .filter((p) => p.health > 0)
      .reduce(
        (n, p) =>
          n + p.inventory.filter((i) => i.kind === kind).reduce((n, i) => n + i.quantity, 0),
        0,
      );
    return total + this.pendingHarvest(kind);
  }
  incomingReserveSupply(kind: string) {
    let incoming = this.pendingHarvest(kind, true);
    for (const person of this.host.people) {
      const job = this.host.jobs.get(person.id);
      if (person.health <= 0 || job?.kind !== 'deposit' || job.onlyTools || job.tool === kind)
        continue;
      const store = this.host.storages.find((s) => s.id === job.target);
      if (!store || store.factory) continue;
      const carried = person.inventory.find((item) => item.kind === kind)?.quantity ?? 0;
      incoming += Math.min(carried, storageRoom(store, kind));
    }
    return Math.max(0, incoming - (this.host.demand[kind] ?? 0));
  }
  private pendingHarvest(kind: string, reserve = false) {
    let total = 0;
    const claimed = new Set<string>();
    for (const job of this.host.jobs.values())
      if (job.kind === 'resource') {
        if (reserve && !job.reserve) continue;
        if ((kind === 'wood' || kind === 'stone') && claimed.has(job.target)) continue;
        const object = this.host.world.objects.find((o) => o.id === job.target);
        if (object && resourceProduct(object) === kind) {
          claimed.add(job.target);
          total += kind === 'wood' ? 5 : kind === 'stone' ? 3 : 1;
        }
      }
    return total;
  }
  needsCargo(building: Building, person: Settler) {
    return (
      !!deliveryCost(building) &&
      person.inventory.some((item) => item.quantity > 0 && this.missing(building, item.kind) > 0)
    );
  }
  missing(building: Building, kind: string) {
    if (
      building.progress >= 1 &&
      isFactory(building.kind) &&
      factoryInputs(building.kind).includes(kind)
    )
      return Math.max(
        0,
        factoryInputTarget(building.kind, kind, building.production) -
          (this.host.storages.find((s) => s.id === building.id)?.items[kind] ?? 0),
      );
    const cost = deliveryCost(building);
    return cost && Object.prototype.hasOwnProperty.call(cost, kind)
      ? Math.max(0, cost[kind] - (deliveryMaterials(building)?.[kind] ?? 0))
      : 0;
  }
  has(person: Settler, kind: string) {
    return person.inventory.some((i) => i.kind === kind && i.quantity > 0);
  }
  free(person: Settler) {
    return Math.max(0, CARRY_CAPACITY - inventoryCount(person));
  }
  add(person: Settler, kind: string, quantity: number) {
    const amount = Math.max(0, Math.min(quantity, this.free(person)));
    if (amount) {
      const item = person.inventory.find((i) => i.kind === kind);
      if (item) item.quantity += amount;
      else person.inventory.push({ kind, quantity: amount });
    }
    return amount;
  }
  clean(person: Settler) {
    person.inventory = person.inventory.filter((i) => i.quantity > 0);
  }
  dropItems(position: Cell, items: InventoryItem[], ownerId: string) {
    const present = items.filter((i) => i.quantity > 0).map((i) => ({ ...i }));
    if (!present.length) return;
    this.host.drops.push({ ownerId, x: position.x, y: position.y, items: present });
  }
  putDown(person: Settler, predicate: (item: InventoryItem) => boolean) {
    this.dropItems(person, person.inventory.filter(predicate), person.id);
    person.inventory = person.inventory.filter((i) => !predicate(i));
  }
  enforceCapacity(person: Settler) {
    let free = CARRY_CAPACITY;
    const excess: InventoryItem[] = [];
    for (const item of person.inventory) {
      const keep = Math.min(item.quantity, free);
      if (item.quantity > keep) excess.push({ kind: item.kind, quantity: item.quantity - keep });
      item.quantity = keep;
      free -= keep;
    }
    this.clean(person);
    this.dropItems(person, excess, person.id);
  }
  sites(person: Settler) {
    const preferred = this.host.buildingTargets.get(person.id);
    return this.host.buildings
      .filter((b) => !!constructionWork(b))
      .sort(
        (a, b) =>
          Number(b.id === preferred) - Number(a.id === preferred) ||
          dist(person, a) - dist(person, b),
      );
  }
  stores(person: Settler, pantry = false) {
    return this.host.storages
      .filter((s) => !s.factory && Boolean(s.pantry) === pantry)
      .sort((a, b) => dist(person, a) - dist(person, b));
  }
  canDeliver(kind: string, person?: Settler) {
    return (
      this.canStoreReserve(kind, person) ||
      this.host.buildings.some(
        (b) => this.missing(b, kind) > 0 && (!person || this.host.canApproach(person, b)),
      )
    );
  }
  canStoreReserve(kind: string, person?: Settler) {
    return this.host.storages.some(
      (s) =>
        !s.factory && storageRoom(s, kind) > 0 && (!person || this.host.canApproach(person, s)),
    );
  }
  private *toolSources(person: Settler, kind: string) {
    for (const store of this.stores(person)) {
      const reserved = [...this.host.jobs].filter(
        ([id, job]) =>
          id !== person.id &&
          job.target === store.id &&
          ((job.kind === 'tool' && job.source !== 'ground' && job.tool === kind) ||
            (job.kind === 'withdraw' && job.item === kind)),
      ).length;
      if ((store.items[kind] ?? 0) > reserved)
        yield { id: store.id, position: store, source: 'storage' as const };
    }
    const drops = this.host.drops
      .map((drop, index) => ({ drop, id: String(index) }))
      .filter(({ drop }) => drop.items.some((item) => item.kind === kind && item.quantity > 0))
      .sort((a, b) => dist(person, a.drop) - dist(person, b.drop));
    for (const { drop, id } of drops) {
      const reserved = [...this.host.jobs].filter(
        ([worker, job]) =>
          worker !== person.id &&
          job.target === id &&
          ((job.kind === 'tool' && job.source === 'ground' && job.tool === kind) ||
            (job.kind === 'loot' && (!job.item || job.item === kind))),
      ).length;
      if (
        drop.items.filter((item) => item.kind === kind).reduce((n, item) => n + item.quantity, 0) >
        reserved
      )
        yield { id, position: drop, source: 'ground' as const };
    }
  }
  canGetTool(person: Settler, kind: string) {
    if (this.has(person, kind)) return true;
    for (const { position } of this.toolSources(person, kind))
      if (this.host.canApproach(person, position)) return true;
    return false;
  }
  fetchTool(person: Settler, kind: string) {
    for (const { id, position, source } of this.toolSources(person, kind)) {
      if (!this.host.assign(person, 'tool', id, position)) continue;
      Object.assign(this.host.jobs.get(person.id)!, { tool: kind, source });
      return true;
    }
    return false;
  }
  fetchGround(
    person: Settler,
    kind?: string,
    goal?: Building,
    eligible?: (drop: DeathSite, index: number) => boolean,
  ) {
    const construction = this.host.constructionDemand,
      factory = this.host.factoryDemand,
      reserve = this.host.reserveDemand;
    const compare = (a: string, b: string) =>
      compareEconomicDemand(a, b, construction, factory, reserve);
    const priority = (drop: DeathSite) =>
      drop.items
        .filter((i) => i.quantity > 0 && (!kind || i.kind === kind))
        .map((i) => i.kind)
        .sort(compare)[0] ?? '';
    const destinations = new Map<string, boolean>();
    const canDeliver = (product: string) => {
      if (!destinations.has(product)) destinations.set(product, this.canDeliver(product, person));
      return destinations.get(product);
    };
    const candidates = this.host.drops
      .map((drop, index) => ({ drop, index }))
      .filter(
        ({ drop, index }) =>
          (!eligible || eligible(drop, index)) &&
          drop.items.some(
            (i) =>
              i.quantity > 0 &&
              (!kind || i.kind === kind) &&
              (goal ? this.missing(goal, i.kind) > 0 : canDeliver(i.kind)),
          ),
      );
    candidates.sort(
      (a, b) =>
        compare(priority(a.drop), priority(b.drop)) ||
        Number(b.index === this.host.harvestPiles.get(person.id)) -
          Number(a.index === this.host.harvestPiles.get(person.id)) ||
        dist(person, a.drop) - dist(person, b.drop),
    );
    for (const { drop, index } of candidates)
      if (this.host.assign(person, 'loot', String(index), drop)) {
        const job = this.host.jobs.get(person.id)!;
        job.item = kind;
        job.goal = goal?.id;
        person.workStatus = 'Jde vyzvednout předměty';
        return true;
      }
    return false;
  }
  fetchForSite(person: Settler) {
    if (!this.free(person)) return false;
    for (const site of this.sites(person)) {
      const missing = ['wood', 'stone'].filter((kind) => this.missing(site, kind));
      if (!missing.length || !this.host.canApproach(person, site)) continue;
      for (const kind of missing) {
        if (this.fetchGround(person, kind, site)) return true;
        for (const store of this.stores(person))
          if (
            (store.items[kind] ?? 0) > 0 &&
            this.host.assign(person, 'withdraw', store.id, store)
          ) {
            const job = this.host.jobs.get(person.id)!;
            job.item = kind;
            job.goal = site.id;
            person.workStatus = 'Jde pro materiál do skladu';
            return true;
          }
      }
    }
    return false;
  }
  returnTools(person: Settler, keep?: string) {
    if (!person.inventory.some((i) => isTool(i.kind) && i.kind !== keep)) return false;
    for (const store of this.stores(person))
      if (
        count(store.items) < store.capacity &&
        this.host.assign(person, 'deposit', store.id, store)
      ) {
        const job = this.host.jobs.get(person.id)!;
        job.tool = keep;
        job.onlyTools = true;
        person.workStatus = 'Vrací nástroje do skladu';
        return true;
      }
    this.putDown(person, (i) => isTool(i.kind) && i.kind !== keep);
    return false;
  }
}
