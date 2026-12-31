import {
  count,
  dist,
  matches,
  productionAction,
  resourceProduct,
  toolFor,
  toolName,
  TREE_WORK_RADIUS,
} from './settlement-helpers';

import { compareDemand } from './economy';
import { isEquipment } from './equipment';
import {
  isCarrier,
  type Cell,
  type DeathSite,
  type InventoryItem,
  type Settler,
  type WorkAction,
} from './settlers';
import type { World } from './world';

import { Building, constructionCost, constructionWork, Job, Storage } from './definitions';

export interface WorkerSystemHost {
  canApproach(person: Settler, target: Cell): boolean;
  deliverDemandCargo(person: Settler): boolean;
  returnTools(person: Settler, keep?: string | undefined): boolean;
  groundTargets: Map<string, number>;
  drops: DeathSite[];
  free(person: Settler): number;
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
  fetchDemand(person: Settler, kind?: string | undefined, tier?: boolean | undefined): boolean;
  constructionDemand: Record<string, number>;
  factoryDemand: Record<string, number>;
  demand: Record<string, number>;
  canDeliver(kind: string, person?: Settler): boolean;
  canStoreReserve(kind: string, person: Settler): boolean;
  canSupplyDemand(person: Settler, kind: string, construction: boolean): boolean;
  canGetTool(person: Settler, kind: string): boolean;
  fetchTool(person: Settler, kind: string): boolean;
  availableSupply(kind: string): number;
  incomingReserveSupply(kind: string): number;
  world: World;
  sites(person: Settler): Building[];
  missing(building: Building, kind: string): number;
  reserveDemand: Record<string, number>;
  fetchReserve(person: Settler, kind: string): boolean;
  fetchProductionOutput(person: Settler): boolean;
  fetchFood(person: Settler): boolean;
  assignTerrain(person: Settler): void;
  needsCargo(building: Building, person: Settler): boolean;
  stores(person: Settler): Storage[];
  jobs: Map<string, Job>;
  putDown(person: Settler, predicate: (item: InventoryItem) => boolean): void;
  captureStable(person: Settler): Building;
  has(person: Settler, kind: string): boolean;
  fetchGround(person: Settler, kind?: string | undefined, goal?: Building | undefined): boolean;
  fetchForSite(person: Settler): boolean;
  buildingTargets: Map<string, string>;
  resourceTargets: Map<string, string>;
  storages: Storage[];
  buildings: Building[];
}
export class WorkerSystem {
  constructor(private host: WorkerSystemHost) {}
  choose(person: Settler) {
    person.workStatus = undefined;
    if (isCarrier(person)) person.action = 'carry';
    const action = person.action ?? 'move';
    if (action === 'move' && person.inventory.every((i) => isEquipment(i.kind))) return;
    let effective: WorkAction = action,
      product: string | undefined,
      forReserve = false;
    if (action === 'gather' && this.host.deliverDemandCargo(person)) return;
    if (action === 'auto' || action === 'carry') {
      if (this.host.deliverDemandCargo(person)) return;
      if (action === 'carry') {
        if (!isCarrier(person) && this.host.returnTools(person)) return;
        const index = this.host.groundTargets.get(person.id),
          drop = index === undefined ? undefined : this.host.drops[index];
        if (drop?.items.some((i) => i.quantity > 0)) {
          if (this.host.free(person) && this.host.assign(person, 'loot', String(index), drop))
            return;
        } else this.host.groundTargets.delete(person.id);
        if (this.host.fetchDemand(person)) return;
      } else {
        effective = 'move';
        for (const construction of [true, false]) {
          const demand = construction ? this.host.constructionDemand : this.host.factoryDemand;
          const kinds = Object.keys(demand).sort((a, b) => compareDemand(a, b, demand));
          for (const kind of kinds) {
            if (this.host.fetchDemand(person, kind, construction)) return;
            const task = productionAction(kind);
            const tool = task && toolFor(task);
            const needed = construction ? demand[kind] : (this.host.demand[kind] ?? 0);
            if (
              task &&
              this.host.availableSupply(kind) < needed &&
              this.host.world.objects.some(
                (o) => matches(task, o) && resourceProduct(o) === kind,
              ) &&
              (!tool || this.host.canGetTool(person, tool)) &&
              this.host.canSupplyDemand(person, kind, construction)
            ) {
              effective = task;
              product = kind;
              break;
            }
          }
          if (
            effective === 'move' &&
            construction &&
            this.host
              .sites(person)
              .some(
                (b) =>
                  Object.keys(constructionCost(b)).every((kind) => !this.host.missing(b, kind)) &&
                  this.host.canApproach(person, b),
              ) &&
            this.host.canGetTool(person, 'hammer')
          )
            effective = 'build';
          if (effective !== 'move') break;
        }
        if (effective === 'move') {
          if (this.host.fetchFood(person) || this.host.fetchProductionOutput(person)) return;
          const reserve = this.host.reserveDemand;
          for (const kind of Object.keys(reserve).sort((a, b) =>
            compareDemand(a, b, {}, reserve),
          )) {
            if (this.host.fetchReserve(person, kind)) return;
            const task = productionAction(kind);
            const tool = task && toolFor(task);
            if (
              task &&
              this.host.incomingReserveSupply(kind) < reserve[kind] &&
              this.host.world.objects.some(
                (o) => matches(task, o) && resourceProduct(o) === kind,
              ) &&
              (!tool || this.host.canGetTool(person, tool)) &&
              this.host.canStoreReserve(kind, person)
            ) {
              effective = task;
              product = kind;
              forReserve = true;
              break;
            }
          }
        }
      }
    }
    const required = toolFor(effective);
    for (const site of this.host.sites(person).filter((b) => this.host.needsCargo(b, person)))
      if (this.host.assign(person, 'supply', site.id, site)) {
        person.workStatus = 'Nese materiál na stavbu';
        return;
      }
    if (action !== 'carry' && this.host.returnTools(person, required)) return;
    const cargo = person.inventory.filter((i) => i.kind !== required);
    if (cargo.length) {
      for (const store of this.host.stores(person))
        if (
          count(store.items) < store.capacity &&
          this.host.assign(person, 'deposit', store.id, store)
        ) {
          this.host.jobs.get(person.id)!.tool = required;
          return;
        }
      if (action === 'auto' || effective === 'build')
        this.host.putDown(person, (i) => i.kind !== required);
      else {
        person.workStatus = 'Čeká na místo ve skladu nebo na stavbu';
        return;
      }
    }
    const preferredQueen =
      effective === 'catch' &&
      this.host.world.objects.find(
        (o) => o.kind === 'queen' && o.id === this.host.resourceTargets.get(person.id),
      );
    if (effective === 'catch' && !preferredQueen && !this.host.captureStable(person)) {
      person.workStatus = 'Čeká na volnou ohradu ve stáji';
      return;
    }
    if (effective === 'gather' && !this.host.canDeliver('berries', person)) {
      person.workStatus = 'Čeká na místo pro bobule';
      return;
    }
    if (required && !this.host.has(person, required)) {
      person.workStatus = this.host.fetchTool(person, required)
        ? `Jde pro ${toolName(required)}`
        : `Čeká na ${toolName(required)}`;
      return;
    }
    if (effective === 'build') {
      if (this.host.fetchForSite(person)) return;
    }
    if (action === 'carry') {
      if (this.host.fetchGround(person)) return;
      person.workStatus = 'Čeká na předměty k přenesení';
      return;
    }
    if (effective === 'move') return;
    if (effective === 'terrain') {
      this.host.assignTerrain(person);
      return;
    }
    if (effective === 'build') {
      const sites = this.host.sites(person),
        preferred = sites.find((b) => b.id === this.host.buildingTargets.get(person.id));
      for (const site of preferred ? [preferred] : sites)
        if (
          Object.entries(constructionCost(site)).every(
            ([k, n]) => (constructionWork(site)!.materials[k] ?? 0) >= n,
          ) &&
          this.host.assign(person, 'build', site.id, site)
        )
          return;
      person.workStatus = 'Čeká na stavební materiál';
      return;
    }
    const explicit = this.host.world.objects.find(
      (o) => o.id === this.host.resourceTargets.get(person.id),
    );
    if (explicit && matches(effective, explicit)) {
      if (!this.host.assign(person, 'resource', explicit.id, explicit))
        person.workStatus = 'K cíli není cesta';
      return;
    }
    this.host.resourceTargets.delete(person.id);
    const kinds = [
      ...new Set(
        this.host.drops.flatMap((d) =>
          d.items
            .filter(
              (i) =>
                i.quantity > 0 &&
                this.productMatches(effective, i.kind) &&
                (!product || i.kind === product),
            )
            .map((i) => i.kind),
        ),
      ),
    ];
    for (const kind of kinds) if (this.host.fetchGround(person, kind)) return;
    if (kinds.length && !kinds.some((kind) => this.host.canDeliver(kind, person))) {
      person.workStatus = 'Čeká na místo ve skladu nebo na stavbu';
      return;
    }
    const claimed = new Set(
      [...this.host.jobs.values()]
        .filter((job) => job.kind === 'resource')
        .map((job) => job.target),
    );
    for (const object of this.resourceCandidates(person, effective, product))
      if (
        !((object.category === 'trees' || object.category === 'rocks') && claimed.has(object.id)) &&
        this.host.assign(person, 'resource', object.id, object)
      ) {
        const job = this.host.jobs.get(person.id)!;
        job.item = product;
        if (forReserve) job.reserve = true;
        return;
      }
  }
  resourceCandidates(person: Settler, action: WorkAction, product?: string) {
    const objects = this.host.world.objects.filter(
      (o) =>
        o.kind !== 'queen' && matches(action, o) && (!product || resourceProduct(o) === product),
    );
    if (action !== 'chop') {
      const demand = this.host.demand;
      return objects
        .sort(
          (a, b) =>
            compareDemand(resourceProduct(a), resourceProduct(b), demand) ||
            dist(person, a) - dist(person, b),
        )
        .slice(0, 15);
    }
    const stores = this.host.storages.filter((s) => !s.factory);
    const ranked = objects
      .map((object) => {
        const storageDistance = Math.min(...stores.map((store) => dist(object, store)));
        const buildingDistance = Math.min(
          ...this.host.buildings.map((building) => dist(object, building)),
        );
        const tier =
          storageDistance <= TREE_WORK_RADIUS ? 0 : buildingDistance <= TREE_WORK_RADIUS ? 1 : 2;
        return {
          object,
          tier,
          proximity: tier === 0 ? storageDistance : tier === 1 ? buildingDistance : 0,
          distance: dist(person, object),
        };
      })
      .sort((a, b) => a.tier - b.tier || a.proximity - b.proximity || a.distance - b.distance);
    // Keep pathfinding bounded, but try the next priority if nearby trees are unreachable.
    return [0, 1, 2].flatMap((tier) =>
      ranked
        .filter((candidate) => candidate.tier === tier)
        .slice(0, 15)
        .map((candidate) => candidate.object),
    );
  }
  productMatches(action: WorkAction, kind: string) {
    return action === 'chop'
      ? kind === 'wood'
      : action === 'stone'
        ? kind === 'stone'
        : action === 'hunt'
          ? kind === 'meat'
          : action === 'mine'
            ? ['iron', 'coal', 'gold', 'poison'].includes(kind)
            : false;
  }
}
